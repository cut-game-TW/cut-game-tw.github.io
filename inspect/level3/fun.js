/* 第三關的道具和緊急煞車：把規則（ride.js、things.js）、畫面（antics.js、gadgets.js、brake.js）和按鈕（play.js）接在一起。單人和多人共用
   F：{W 地圖的工具, R（makeRide）, G(), role(), now(), act(指令, x, y), playing(), idle(), walk(k) 三個人在哪裡, t, say, nm(角色), who(i), el, hand, shut(), human(k), bright(開不開), extra?, swung?, solo 是不是單人, keys 道具按哪兩個鍵} */
self.makeRideFun = F => {
const {W, R, t, el, keys = [1, 2]} = F, {T, V3, me, cam, scene, heads, coarse, MEN} = W, TH = R.TH, KEYS = ['t', 'i', 'c'], G = () => F.G(), role = () => F.role(), calmQ = matchMedia('(prefers-reduced-motion: reduce)'), calm = () => calmQ.matches, under = document.getElementById('c'), root = new T.Group(); scene.add(root); let beat = 0;
const near3 = (x, y, z, d = 15) => { const a = x - me.x, b = y - me.y, r = Math.hypot(a, b); return r > d || W.mode() !== 'walk' ? null : {vol:1/(1 + r/4), pan:Math.max(-.8, Math.min(.8, (a*Math.cos(me.yaw) + b*Math.sin(me.yaw))/Math.max(r, 1.5)))}; };
const X = self.makeActors({T, scene:root, V3, col:W.col, cam, heads, me, coarse, who:role, kit:() => null, SOLID:W.solids, men:[], away:() => null, holder:() => '', swap(){}});
const seat = MEN.map(id => heads.find(h => h.name === id)), posOf = q => { if(q[1]){ const h = seat[+q[1]]; return h ? {k:q, x:h.x, y:h.y, z:0, yaw:h.face + Math.PI} : null; } if(q === role()) return {k:q, x:me.x, y:me.y, z:me.z, yaw:me.yaw, h:1}; const w = F.walk(q); return w && w.x < 900 ? {k:q, x:w.x, y:w.y, z:w.z || 0, yaw:w.yaw, h:F.human(q) ? 1 : 0} : null; }, faceOf = q => { const y = posOf(q)?.yaw || 0; return [-Math.sin(y), Math.cos(y)]; }, tall = q => q[1] ? (seat[+q[1]]?.top || 1.65) - .15 : {t:1.62, i:1.6, c:1.35}[q], name = q => q[1] ? F.who(+q[1]) : F.nm(q);
R.env.eyes = () => KEYS.map(posOf).filter(Boolean);
const NX = self.makeAntics({T, scene:root, V3, col:W.col, tex:W.tex, FONT:W.FONT, cam, me, posOf, X, who:role, calm, el, under, eye:W.EYE});
const GD = self.makeGadgets({T, scene:root, V3, col:W.col, tex:W.tex, FONT:W.FONT, cam, me, get role(){ return role(); }, posOf, faceOf, G, now:F.now, LOUD:TH.LOUD, landed(){}, kinds:'bshclwp', make:NX.MAKE, view:NX.VIEW});
const BR = self.makeBrake({T, root, scene, V3, col:W.col, tex:W.tex, FONT:W.FONT, cam, heads, X, calm, el, under, sight:R.sight, WAIT:R.WAIT, beat:() => beat, word:[t('ring'), t('ring.how'), t('ring.skid')]});
const PL = self.makePlay({G, role, now:F.now, act:F.act, TH, posOf, near3, say:F.say, t, el, coarse, me, sight:R.sight, playing:() => F.playing(), idle:F.idle, walking:() => W.mode() === 'walk', busy:() => false, nm:name, W:GD, N:NX, under, swung:() => { F.hand()?.go('swing'); F.swung?.(); }, glow:F.bright, helium:F.extra, tall, shut:F.shut, keys});
const u0 = () => { const g = G(); return g?.brk ? F.now() - g.brk[1] : -1; }, slip = q => { const s = G()?.slip[q]; return s && F.now() < s[2] ? s : null; };
/* 把人擺好。g 是整組模型（會轉），p 是 cast.js 的角色。p.update 以後叫 */
function actor(q, g, p){ const s = G(); if(!s) return; const T0 = F.now(), y = g.rotation.y; g.rotation.set(0, y, 0); if(NX.pose(q, g, p, null, s, T0)) return; const o = slip(q); if(o?.[0] === 'j'){ BR.fall(q, g, p, o, T0, !F.solo && !F.human(q)); g.userData.brake = 1; return; } if(g.userData.brake){ g.userData.brake = 0; g.scale.setScalar(1); X.shade(p, true); } if(o) GD.fall(q, g); }
// 煞車的那一刻：站著的人往車頭滑一步，跳到一半的人先落地
function jerk(b){ document.getElementById('say').hidden = true; SFX.play('it_brake'); SFX.play('it_slip', .55, {vol:.6}); told = [1.3, t(b[2] === role() ? 'brake.me' : 'brake.by', {x:F.nm(b[2])})]; Object.assign(me, {vx:0, vy:0, vz:0, go:0, want:0, kx:6, ky:0, z:Swing.floorAt(me.x, me.y, me.z, W.solids()), ground:true}); if(F.solo) for(const k of KEYS){ const w = F.walk(k); if(k !== role() && w) Object.assign(w, {kx:6, ky:0}); } }
let told = null, live = false;   // told：大字收起來以後才說是誰拉的
 const napping = id => { const g = G(), i = MEN.indexOf(id); return !!g && i >= 0 && TH.fx(g, 's' + i, 'p', F.now()); };
// 每一格
function frame(dt){ beat += dt; const g = G(), walk = W.mode() === 'walk'; root.visible = !!g && walk; X.frame(g); if(!g){ if(live){ live = false; PL.tick(dt); BR.frame(null, 0, () => false); } return; } live = true; const b = BR.frame(g, F.now(), napping); if(b) jerk(b); if(told && (told[0] -= dt) <= 0){ F.say(told[1]); told = null; } if(F.solo && walk) Swing.slide(me, dt, W.solids()); PL.tick(dt); if(locked()) Object.assign(me, {vx:0, vy:0, go:0}); }
const view = dt => { if(!G() || W.mode() !== 'walk') return; PL.view(dt); BR.view(slip(role()), F.now(), me, u0()); };
const stuck = () => !!G() && F.playing() && !!PL.trapped(), locked = () => !!G() && W.mode() === 'walk' && F.playing() && (PL.still() || !!slip(role()));
/* 緊急煞車：按 E 或大按鈕 */
const wait = () => { const g = G(); return g ? Math.ceil(R.wait(g, F.now())) : 0; }; function pull(){ if(!G() || !F.playing() || wait() || locked()) return; F.hand()?.go('open'); F.act('brake'); }
// 打開的東西裡有道具：在小視窗下面加一列
function gift(s, box, foot){ if(!F.playing()) return; const g = PL.gift(s, F.shut); if(!g) return; box.append(g.row, ...(g.note ? [el('p', 'dim', g.note)] : [])); if(g.btn) foot.replaceChildren(g.btn); }
const NUM = {...PL.NUM, wait:R.WAIT, mash:t(coarse ? 'mash.t' : 'mash.k')}, rules = (list, kinds) => [el('h3', '', t('rule.h.brake')), el('ul', 'plain', ...list[0].map(k => el('li', '', t('rule.' + k, NUM)))), el('h3', '', t('rule.h.item')), PL.list(kinds), el('ul', 'plain', ...list[1].map(k => el('li', '', t('rule.' + k, NUM))))];
// 分層：東西在玩家這一節車廂就畫在第 1 層，跟 index.html 的 cull 一樣。k 是玩家在第幾節
const layers = (k, car) => { if(!root.visible) return; for(const c of root.children){ if(!c.visible) continue; const n = car(c.position.x) === k ? 1 : 0; if(c.userData.lay === n) continue; c.userData.lay = n; c.traverse(o => o.layers.set(n)); } };
return {R, TH, X, NX, GD, BR, PL, root, posOf, actor, frame, view, stuck, locked, pull, wait, gift, rules, layers, mash:PL.mash, item:PL.item, slot:c => keys.findIndex(k => c === 'Digit' + k || c === 'Numpad' + k), boost:() => G() && F.playing() ? PL.boost() : 1, speed:() => G() ? BR.speed : 1, down:q => !!slip(q) || !!G() && !!TH.trap(G(), q), bot:k => G() ? R.pace(G(), k) : 1, reset(){ told = null; X.reset(); PL.reset(); BR.reset(); }};
};
/* 單人：狀態放在 S.fun，跟著存檔。時間、抓到誰直接讀 S。三個身體各帶各的道具 */
self.rideSolo = ({W, SL, bright, idle}) => {
const S = () => SL.S, t = W.word, sight = self.rideSight(W.solids), KIND = 'pwcp', free = () => SL.CAN.filter(s => !(s in S().box));
const R = self.makeRide({n:SL.SPOTS.length, sight, pack:KIND, can:(G, k, s) => S()?.found[s] === 'seen' && !(s in S().box), spots:free}); let G = null, own = null, acc = 0; const state = () => { const s = S(); return s && own === s ? G : null; };
const FUN = self.makeRideFun({W, R, solo:true, keys:[4, 5], G:state, role:() => SL.role, now:() => S()?.time ?? 0, act:(...q) => { const g = state(); if(g) R.apply(g, SL.role, q); }, t, el:W.el, hand:() => SL.hand, bright, say:SL.say, playing:() => !!S() && !S().end, idle:() => idle() || !!SL.pop, walk:k => S()?.bodies[k], nm:k => W.text.role[k].name, who:i => W.text.who[i], human:() => true, shut:() => { if(SL.pop && SL.pop !== 'end') SL.hidePop(); }});
// 開始或讀檔。舊的存檔沒有這些，補上就能玩
function start(){ const s = own = S(), look = {t:() => s.time, phase:() => s.end ? 'end' : 'play', got:() => s.caught.map(i => [i]), bots:() => []}; G = s.fun = {...s.fun}; for(const k in look) Object.defineProperty(G, k, {get:look[k], enumerable:false, configurable:true}); R.fix(G); FUN.reset(); R.free(G); acc = 0; }
return Object.assign(FUN, {start, step(dt){ if(!state() || (acc += dt) < .1) return; R.tick(G, acc); acc = 0; }, home:() => FUN.rules([['ring', 'ring2'], ['item1', W.coarse ? 'item3T' : 'item3', 'shield']], 'pwc')});
};
