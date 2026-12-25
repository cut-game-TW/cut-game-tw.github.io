/* 揮手、打隊友、認出打到誰。三關和多人版共用，要放在 three.min.js 後面。座標用地圖座標：x 向東、y 向北、z 向上（公尺）
   const hand = Swing.hand(cam);            cam 要先 scene.add(cam)，手才看得到。手只給 cam 看，監視器拍不到
   hand.wear('t' | 'i' | 'c');              換成那個角色的手：翻譯官橘色大衣、安檢員淺藍手套、監控員紫色帽T
   hand.go('open' | 'swing', then)          伸手打開、空揮。0.12 秒後手揮到底，才呼叫 then（打到人的事寫在這裡）。還在冷卻就回傳 false，不要做事
   hand.update(dt);                         每一格呼叫
   Swing.aim(me, 眼睛高度, 名單, SOLID)     看準星前面打得到誰。名單是 [{id, x, y, z 腳底, h 身高}]，回傳 {id, d 距離, off 準星偏左右幾弧度} 或 null。隔著牆打不到
   Swing.angle(me, x, y)                    準星偏離那個點幾弧度（只看左右）
   Swing.knock(人, 打的人x, 打的人y)        讓人開始後退。人是任何有 x、y、z 的東西。3 秒內被打過就回傳 false，不會再退
   Swing.slide(人, dt, SOLID)               每一格呼叫，把人推開。碰到牆會停，不會掉下樓，也不會推出地圖
   Swing.shove(人, dx, dy, SOLID)           直接推一點點，規則同上
   Swing.sound('swing' | 'hit' | 'catch')   hand.go 會自己播 swing；打到人和抓到人的聲音，在 then 裡播 */
var Swing = (() => {
  const T = THREE, R = .3, STEP = .35, TALL = 1.5, REACH = 1.75, COOL = .42, SAFE = 3, POWER = 7.5, DRAG = 6;
  const turn = a => Math.atan2(Math.sin(a), Math.cos(a)), angle = (me, x, y) => Math.abs(turn(Math.atan2(-(x - me.x), y - me.y) - me.yaw));
  // 兩點中間有沒有比胸口高的東西擋住
  function wall(ax, ay, bx, by, z, SOLID){ const dx = bx - ax, dy = by - ay; return SOLID.some(s => { if(s[4] > z + 1 || s[5] < z + 1) return false; let a = 0, b = 1; for(const [p, d, lo, hi] of [[ax, dx, s[0], s[1]], [ay, dy, s[2], s[3]]]){ if(Math.abs(d) < 1e-6){ if(p < lo || p > hi) return false; continue; } const m = (lo - p)/d, n = (hi - p)/d; a = Math.max(a, Math.min(m, n)); b = Math.min(b, Math.max(m, n)); } return a <= b; }); }
  function aim(me, eye, list, SOLID){ let best = null; for(const o of list){ const d = Math.hypot(o.x - me.x, o.y - me.y); if(d > REACH || Math.abs(o.z - me.z) > 1.1) continue; const off = d < .35 ? 0 : angle(me, o.x, o.y), side = Math.max(0, off - Math.atan2(.3, d)); if(side > .12) continue;
      const up = z => Math.atan2(z - me.z - eye, Math.max(.35, d)), top = up(o.z + o.h) + .12, low = up(o.z) - .05; if(me.pitch > top || me.pitch < low) continue; const k = d < .8 ? 0 : (d - .55)/d; if(k && wall(me.x, me.y, me.x + (o.x - me.x)*k, me.y + (o.y - me.y)*k, me.z, SOLID)) continue; if(!best || side + d*.05 < best.v) best = {id:o.id, d, off, v:side + d*.05}; } return best; }
  const hitAt = (x, y, z, s) => s[4] < z + TALL && s[5] > z + STEP && x > s[0] - R && x < s[1] + R && y > s[2] - R && y < s[3] + R;
  const floorAt = (x, y, z, SOLID) => { let f = 0; for(const s of SOLID) if(s[5] <= z + STEP + .01 && x > s[0] - .12 && x < s[1] + .12 && y > s[2] - .12 && y < s[3] + .12) f = Math.max(f, s[5]); return f; };
  // 一次最多走 0.1 公尺，撞到東西就沿著牆滑。腳下突然變低就不走，所以不會掉下樓
  function shove(o, dx, dy, SOLID){ const n = Math.max(1, Math.ceil(Math.hypot(dx, dy)/.1)); let went = false; for(let i = 0; i < n; i++) for(const [a, b] of [[dx/n, 0], [0, dy/n]]){ const x = o.x + a, y = o.y + b; if(!a && !b) continue; const now = SOLID.filter(s => hitAt(o.x, o.y, o.z, s)); if(SOLID.some(s => hitAt(x, y, o.z, s) && !now.includes(s))) continue; const f = floorAt(x, y, o.z, SOLID); if(f < o.z - STEP) continue; o.x = x; o.y = y; o.z = f; went = true; } return went; }
  const clock = () => performance.now()/1000;
  function knock(o, fx, fy, t = clock()){ if(o.hitAt !== undefined && t - o.hitAt < SAFE) return false; o.hitAt = t; const d = Math.hypot(o.x - fx, o.y - fy) || 1; o.kx = (o.x - fx)/d*POWER; o.ky = (o.y - fy)/d*POWER; return true; }
  function slide(o, dt, SOLID){ if(!o.kx && !o.ky) return false; shove(o, o.kx*dt, o.ky*dt, SOLID); const k = Math.exp(-DRAG*dt); o.kx *= k; o.ky *= k; if(Math.hypot(o.kx, o.ky) < .35) o.kx = o.ky = 0; return true; }
  // 顏色和粗細照 cast/ 裡的三個模型。arm 手臂、cuff 大袖口、inner 裡面那一圈、hand 手；fat 手臂多粗，palm 手多大
  const WEAR = {t:{arm:'#ee7a2b', cuff:'#c8501a', inner:'#f7ecd2', hand:'#fbd3b4', fat:1, palm:1.25}, i:{arm:'#d3935f', cuff:'#4ea5e6', inner:'#3f92d6', hand:'#4ea5e6', fat:1.12, palm:1.42}, c:{arm:'#7d4fa8', cuff:'#5f3a8c', inner:'#7d4fa8', hand:'#8a5433', fat:1.1, palm:1.15}};
  /* 自己的手：手臂、袖口、手。最後才畫，而且先清掉深度，所以貼著牆也不會被牆切到 */
  function hand(cam){ const g = new T.Group(), arm = new T.Group(), mat = c => new T.MeshLambertMaterial({color:new T.Color(c).convertSRGBToLinear(), transparent:true}), sleeve = mat('#fff'), cuff = mat('#fff'), inner = mat('#fff'), skin = mat('#fff'); let n = 0;
    const put = (geo, m, x, y, z, rx = 0, rz = 0, s) => { const q = new T.Mesh(geo, m); q.position.set(x, y, z); q.rotation.set(rx, 0, rz); if(s) q.scale.set(...s); q.renderOrder = 1000 + n++; q.frustumCulled = false; q.layers.set(5); arm.add(q); return q; };
    const limb = put(new T.CylinderGeometry(.058, .078, .5, 24), sleeve, 0, 0, .43, Math.PI/2), wide = put(new T.CylinderGeometry(.071, .078, .1, 24), cuff, 0, 0, .2, Math.PI/2), ring = put(new T.CylinderGeometry(.05, .058, .1, 24), inner, 0, 0, .12, Math.PI/2); limb.onBeforeRender = r => r.clearDepth(); put(new T.SphereGeometry(.066, 18, 14), skin, 0, 0, 0, 0, 0, [1.05, .62, 1.15]);
    for(let i = 0; i < 4; i++) put(new T.SphereGeometry(.024, 12, 10), skin, -.047 + i*.031, .002, -.088 - (i === 1 || i === 2 ? .012 : 0), 0, 0, [.8, .85, 2]); put(new T.SphereGeometry(.024, 12, 10), skin, -.074, .012, -.02, 0, 0, [1, .9, 1.7]);
    g.add(arm); g.visible = false; cam.add(g); cam.layers.enable(5); let t = 9, kind = 'swing', len = .36, reach = null; const mix = (a, b, k) => a + (b - a)*k, ease = k => k*k*(3 - 2*k);
    const pose = k => { if(kind === 'open'){ const q = Math.sin(Math.PI*ease(k)); arm.position.set(mix(.34, .14, q), mix(-.46, -.2, q), mix(-.3, -.62, q)); arm.rotation.set(mix(.5, .15, q), mix(.1, .25, q), 0); return; }
      const q = ease(k), up = Math.sin(Math.PI*k); arm.position.set(mix(.52, -.46, q), -.44 + up*.3, -.42 - up*.24); arm.rotation.set(.2 + up*.1, mix(-.55, 1.15, q), mix(-.5, .6, q)); };
    return {group:g, wear(who){ const w = WEAR[who]; for(const [m, k] of [[sleeve, 'arm'], [cuff, 'cuff'], [inner, 'inner'], [skin, 'hand']]) m.color.set(w[k]).convertSRGBToLinear(); for(const q of arm.children){ if(q.material !== skin){ q.scale.set(w.fat, 1, w.fat); continue; } q.userData.s ||= [q.scale.clone(), q.position.clone()]; q.scale.copy(q.userData.s[0]).multiplyScalar(w.palm); q.position.copy(q.userData.s[1]).multiplyScalar(w.palm); } }, get busy(){ return t < COOL; }, go(k = 'swing', then = null){ if(t < COOL) return false; t = 0; kind = k; reach = then; g.visible = true; arm.scale.setScalar(Math.min(1, Math.max(.45, (cam.aspect || 1)*.9))); pose(0); sound('swing'); return true; }, update(dt){ if(t > 2) return; t += dt; if(reach && t >= .12){ const f = reach; reach = null; f(); } g.visible = t < len; if(g.visible) pose(t/len); }}; }
  const sound = k => { try { SFX.play('act_' + k); } catch {} };   // act_swing 揮手、act_hit 打到人、act_catch 抓人，在 ui 那一包
  return {hand, aim, angle, knock, slide, shove, sound, floorAt, REACH, COOL, SAFE};
})();
