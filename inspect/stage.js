/* 選角色的舞台：三個主角站在量身高的牆前面，可以拖曳轉身。單人選角色和多人房間共用。
   STAGE.show({mode:'role'|'room', on:{t,i,c}（誰站出來）, pick:k => {}})，STAGE.hide()。
   網頁上 data-spot="t" 的元素會跟著那個角色的左右位置走 */
{
const {T, renderer, PAT, col, tex} = LOBBY, KEYS = ['t', 'i', 'c'], WHO = {t:'translator', i:'inspector', c:'monitor'}, INK = {t:'#ee7a2b', i:'#2f7bd0', c:'#7d53ab'};
const FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei","Hiragino Sans",sans-serif', coarse = matchMedia('(pointer: coarse)').matches, still = matchMedia('(prefers-reduced-motion: reduce)');
const scene = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, .5, 60), men = {}, now = {mode:'role', on:{}, pick:null}; scene.background = col(Film.on ? '#0f1b3c' : '#cfe0d3'); const film = Film.on ? Film.make({renderer, scene, cam, coarse, kind:'stage', reflect:false}) : null;
const add = (geo, mat, x, y, z, o = {}) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.receiveShadow = true; Object.assign(m, o); scene.add(m); return m; }, flat = (c, o = {}) => new T.MeshLambertMaterial({color:col(c), ...o}), dusk = (c, k) => film ? col(c).multiplyScalar(k) : col(c);   // 電影感：牆和地板暗下來，人才會跳出來

const ruler = [];
/* ---------- 場景：跟大廳同一套地板、磁磚和木頭 ---------- */
{ const rep = (m, x, y) => { const c = m.clone(); c.image = m.image; c.wrapS = c.wrapT = T.RepeatWrapping; c.repeat.set(x, y); c.needsUpdate = true; return c; };
  add(new T.PlaneGeometry(24, 12), new T.MeshLambertMaterial({color:dusk('#e3d5bb', .2), map:rep(PAT.floor, 17, 8.5), ...(film ? {roughness:.38, envMapIntensity:.7} : {})}), 0, 0, 4, {}).rotation.x = -Math.PI/2;
  add(new T.PlaneGeometry(24, 7), new T.MeshLambertMaterial({color:dusk('#cfe0d3', .3)}), 0, 3.5, -1.5);
  add(new T.PlaneGeometry(24, .84), new T.MeshLambertMaterial({color:dusk('#1f8576', .7), map:rep(PAT.tile, 21, .73)}), 0, .42, -1.49);
  add(new T.BoxGeometry(24, .09, .09), new T.MeshLambertMaterial({color:col('#b9814c'), map:rep(PAT.oak, 26, .1)}), 0, .88, -1.46, {castShadow:true});
  // 身高尺：三個人差很多，一眼就看得出來
  ruler.push(add(new T.BoxGeometry(5.5, 2.36, .06), flat('#17343a'), 0, 1.22, -1.44, {castShadow:true}));
  ruler.push(add(new T.PlaneGeometry(5.38, 2.24), new T.MeshLambertMaterial({color:film ? new T.Color(.5, .5, .5) : new T.Color(1, 1, 1), map:tex(1536, 640, (x, w, h) => { x.fillStyle = '#fff6df'; x.fillRect(0, 0, w, h); const Y = m => h - (m - .1)/2.24*h; for(let c = 20; c <= 220; c += 10){ const y = Y(c/100), big = c % 20 === 0; x.fillStyle = big ? '#1f8576' : 'rgba(31,133,118,.28)'; x.fillRect(0, y - (big ? 2 : 1), w, big ? 4 : 2); if(big && c < 220){ x.font = `800 40px Barlow,${FONT}`; x.textBaseline = 'bottom'; x.fillStyle = '#17343a'; x.textAlign = 'left'; x.fillText(c, 22, y - 5); x.textAlign = 'right'; x.fillText(c, w - 22, y - 5); } } })}), 0, 1.22, -1.405));
  const suit = (x, z, c, h, w, ry) => { const g = new T.Group(), b = new T.Mesh(new T.BoxGeometry(w, h, .24), flat(c)); b.position.y = h/2 + .07; g.add(b); for(let i = -2; i <= 2; i++){ const r = new T.Mesh(new T.BoxGeometry(.025, h - .08, .262), flat(c)); r.position.set(i*w/5.6, h/2 + .07, 0); g.add(r); } for(const k of [-1, 1]){ const p = new T.Mesh(new T.CylinderGeometry(.012, .012, .34), flat('#2a3538')); p.position.set(k*w*.22, h + .22, -.05); g.add(p); const q = new T.Mesh(new T.CylinderGeometry(.045, .045, .05, 14), flat('#2a3538')); q.rotation.z = Math.PI/2; q.position.set(k*w*.36, .045, 0); g.add(q); } const t = new T.Mesh(new T.BoxGeometry(w*.5, .035, .035), flat('#2a3538')); t.position.set(0, h + .39, -.05); g.add(t); g.traverse(m => { if(m.isMesh) m.castShadow = m.receiveShadow = true; }); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); };
  suit(-3.55, -.75, '#f6c02f', .72, .5, .35); suit(-4.2, -.5, '#c8432f', .56, .42, -.2); suit(3.6, -.8, '#2f9a8c', .66, .48, -.3); suit(4.25, -.45, '#d97b9a', .5, .4, .25);
}
const disc = {}, glow = tex(128, 128, (x, w) => { const g = x.createRadialGradient(64, 64, 20, 64, 64, 64); g.addColorStop(0, 'rgba(255,226,130,.95)'); g.addColorStop(.6, 'rgba(255,214,90,.5)'); g.addColorStop(1, 'rgba(255,214,90,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); });
for(const k of KEYS){ const g = new T.Group(), base = new T.Mesh(new T.CylinderGeometry(.56, .6, .07, 48), new T.MeshLambertMaterial({color:dusk('#fff6df', .22)})), ring = new T.Mesh(new T.CylinderGeometry(.6, .64, .045, 48), flat(INK[k])), halo = new T.Mesh(new T.PlaneGeometry(2.1, 2.1), new T.MeshBasicMaterial({map:glow, transparent:true, depthWrite:false, opacity:0})); base.position.y = .035; ring.position.y = .0225; halo.rotation.x = -Math.PI/2; halo.position.y = .006; for(const m of [base, ring]) m.receiveShadow = true; g.add(base, ring, halo); scene.add(g); disc[k] = {g, halo}; }
scene.add(film ? new T.HemisphereLight(col('#8fa9e6'), col('#4a3a44'), .75) : new T.HemisphereLight(col('#ffffff'), col('#d9bd90'), .86)); const sun = new T.DirectionalLight(col(film ? '#ffd6a4' : '#fff3e0'), film ? 1.05 : .56); sun.position.set(-3, 6, 5.4); sun.castShadow = true; sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048); Object.assign(sun.shadow.camera, {left:-5, right:5, top:4, bottom:-3, near:1, far:16}); sun.shadow.bias = -.0006; sun.shadow.normalBias = .012; sun.shadow.radius = 3; scene.add(sun); const rim = new T.DirectionalLight(col(film ? '#4f8dff' : '#ffffff'), film ? 1.9 : .3); rim.position.set(film ? 5 : 3, 3, -4); scene.add(rim); if(film){ const l = new T.DirectionalLight(col('#59c8ff'), 1.3); l.position.set(-5, 2.4, -3.6); const f = new T.DirectionalLight(col('#ffe3c8'), .32); f.position.set(.8, 1.2, 6); scene.add(l, f); }

/* ---------- 三個主角 ---------- */
let kit = null, loading = null; const load = () => loading ||= Cast.load(coarse ? 'level1/cast/lite/' : 'level1/cast/').then(k => { kit = k; for(const i of KEYS){ const p = k.make(WHO[i]), g = new T.Group(); g.add(p.g); scene.add(g); men[i] = {p, g, yaw:0, spin:0, out:0, idle:3 + Math.random()*6, until:0, turned:0}; if(now.on[i]) men[i].out = 1; } STAGE.change?.(); }).catch(e => { console.error('角色載入失敗', e); loading = null; });

/* ---------- 鏡頭：把三個人排進網頁留給舞台的那一塊 ---------- */
let W = 1, H = 1, gap = 1.5, px = 0, py = 0, focus = 0; const v = new T.Vector3();
const X = k => (KEYS.indexOf(k) - 1)*gap;
function rect(){ const tall = W/H < .95, low = H < 560; if(now.mode === 'role') return tall ? {l:0, r:W, t:76, b:H*.5, w:2.5} : {l:0, r:W - Math.min(460, W*.44), t:low ? 8 : Math.max(96, H*.15), b:H - (low ? 58 : 118), w:low ? 4.5 : 4.8}; return {l:0, r:W, t:tall ? 168 : low ? 50 : 88, b:H - (tall ? 300 : low ? 150 : 236), w:tall ? 3.5 : low ? 6 : 4.6}; }
function size(w, h){ W = w; H = h; aim(1); }
function aim(k){ const R = rect(), tall = W/H < .95; gap = tall ? now.mode === 'role' ? 1.12 : 1.14 : now.mode === 'room' && H < 560 ? 2.35 : 1.5; for(const m of ruler) m.scale.x = gap > 2 ? 1.28 : 1; const goal = tall && now.mode === 'role' ? X(KEYS.find(i => now.on[i]) || 'i') : 0; focus += (goal - focus)*k; const y0 = -.08, y1 = 2.0, scale = Math.min((R.r - R.l)/R.w, (R.b - R.t)/(y1 - y0)), d = H/2/Math.tan(cam.fov*Math.PI/360)/scale, a = .13; cam.aspect = W/H;
  cam.position.set(focus - px*.12, (y0 + y1)/2 + d*Math.sin(a) + py*.06, d*Math.cos(a)); cam.lookAt(focus, (y0 + y1)/2, 0); cam.setViewOffset(W, H, W/2 - (R.l + R.r)/2, H/2 - R.b + (y1 - y0)/2*scale, W, H); cam.updateMatrixWorld(); }
function spots(){ for(const e of document.querySelectorAll('[data-spot]')){ v.set(X(e.dataset.spot), 0, 0).project(cam); e.style.left = ((v.x*.5 + .5)*W).toFixed(1) + 'px'; } }

let time = 0; function frame(dt){ time += dt; aim(1 - Math.exp(-7*dt));
  for(const k of KEYS){ const on = !!now.on[k], m = men[k], D = disc[k]; const out = m ? m.out += ((on ? 1 : 0) - m.out)*(1 - Math.exp(-7*dt)) : 0, z = -.35 + out*.5; D.g.position.set(X(k), 0, z); D.halo.material.opacity = out*(.72 + Math.sin(time*2.6)*.12); if(!m) continue;
    m.g.position.set(X(k), .07, z); if(grab?.k !== k){ m.yaw += m.spin*dt; m.spin *= Math.exp(-3*dt); if((m.turned += dt) > 5) m.yaw += (Math.round(m.yaw/Math.PI/2)*Math.PI*2 - m.yaw)*(1 - Math.exp(-2*dt)); } m.g.rotation.y = m.yaw - X(k)*.09;
    if(m.until && time > m.until){ m.until = 0; m.p.stop(); } if(!m.until && (m.idle -= dt) < 0){ m.idle = 9 + Math.random()*9; m.p.play('idle2'); }
    const face = Math.cos(m.yaw) > .5; m.p.look(face ? px*.55 - X(k)*.12 : 0, face ? -py*.25 : 0); m.p.voice(now.voice ? now.voice(k) : 0); if(!still.matches || m.fresh !== 1){ m.p.update(still.matches ? 0 : dt); m.fresh = 1; } }
  spots(); film ? film.draw('walk') : renderer.render(scene, cam); }

/* ---------- 拖曳轉身，點一下選人 ---------- */
let grab = null; const cv = renderer.domElement, live = () => shown, near = x => { let best = 'i', d = 1e9; for(const k of KEYS){ v.set(X(k), 1, 0).project(cam); const q = Math.abs((v.x*.5 + .5)*W - x); if(q < d){ d = q; best = k; } } return best; };
cv.addEventListener('pointerdown', e => { if(!live()) return; const k = near(e.clientX); grab = {k, x:e.clientX, x0:e.clientX, t:performance.now(), id:e.pointerId}; cv.setPointerCapture(e.pointerId); });
addEventListener('pointermove', e => { if(e.pointerType === 'mouse'){ px = e.clientX/innerWidth*2 - 1; py = e.clientY/innerHeight*2 - 1; } if(!grab || !men[grab.k]) return; const m = men[grab.k], d = (e.clientX - grab.x)*.011; grab.x = e.clientX; m.yaw += d; m.spin = d*28; m.turned = 0; });
const drop = e => { if(!grab) return; const g = grab; grab = null; if(e.type === 'pointerup' && Math.abs(e.clientX - g.x0) < 7 && performance.now() - g.t < 500){ if(men[g.k]) men[g.k].spin = 0; now.pick?.(g.k); } }; addEventListener('pointerup', drop); addEventListener('pointercancel', drop);

if(film){ const s = document.createElement('style'); s.textContent = 'body .hint{color:#d9e4ff}body .seat>b{color:#fff8e6}body .seat>span{color:#e6ecff}body .seat>b,body .seat>span{text-shadow:0 1px 3px #0b1330,0 0 8px #0b1330}'; document.head.append(s); }   // 暗的地板上，提示字改成淺色
let shown = false; const me = {frame, size};
self.STAGE = {load, ready:() => !!kit, men, me, spots,
  show(o){ const was = shown && now.mode === o.mode ? now.on : null; Object.assign(now, {voice:null, pick:null}, o); load(); shown = true; LOBBY.swap(me); if(!was){ for(const k of KEYS) if(men[k]) men[k].yaw = men[k].spin = 0; focus = 0; aim(1); } else for(const k of KEYS) if(now.on[k] && !was[k] && men[k] && !still.matches){ men[k].p.play('cheer'); men[k].until = time + 1.9; men[k].yaw = 0; } spots(); },
  hide(){ if(!shown) return; shown = false; grab = null; LOBBY.swap(null); }};
}
