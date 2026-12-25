/* 揮手給別人看的樣子。自己看到的手在 act/swing.js，這裡是隊友畫面上的人。三關的多人版共用，放在 cast.js 後面
   Punch.go(p)     p 是 cast.js 的角色。右手往後拉、往前揮過去、放回來，0.7 秒。走路、跑步、跳的時候也能疊上去
   角色的骨頭和動作檔都不用改：每一格先讓原本的動作算完，再把右手轉過去 */
var Punch = (() => {
  const T = THREE, LONG = .7, on = new WeakMap(), q0 = new T.Quaternion(), q1 = new T.Quaternion(), a = new T.Vector3(), b = new T.Vector3(), up = new T.Vector3(0, 1, 0);
  // [時間, 上手臂的方向 x y z, 前臂的方向 x y z（角色面向 +z，右手在 -x）, 身體轉多少]。手先舉到頭旁邊，再往前打下去，不穿過身體
  const KEY = [[0, -.8, .1, -.1, -.5, .8, .3, -.1], [.17, -.8, .55, -.3, -.35, 1, -.15, -.45], [.31, -.5, .3, 1, -.25, .15, 1, .3], [.42, -.4, -.05, 1, .05, -.3, 1, .45], [LONG, -.6, -.6, .5, -.3, -.7, .7, .1]];
  function add(p){ const root = p.g, arm = p.bone('arm_r'), fore = p.bone('fore_r'), hand = p.bone('hand_r'), chest = p.bone('spine'), bones = [chest, arm, fore].map(o => [o, o.quaternion.clone()]), s = {t:9, keep(){ for(const [o, q] of bones) q.copy(o.quaternion); }}, old = p.update;
    // 把骨頭轉到那個方向（骨頭的方向是往下一節骨頭），k 是轉多少
    const aim = (o, next, k) => { o.updateWorldMatrix(true, false); root.getWorldQuaternion(q0); o.getWorldQuaternion(q1); b.copy(next.position).normalize().applyQuaternion(q1); const to = a.clone().applyQuaternion(q0).normalize(), turn = new T.Quaternion().setFromUnitVectors(b, to), want = turn.multiply(q1), par = o.parent.getWorldQuaternion(new T.Quaternion()).invert(); o.quaternion.slerp(par.multiply(want), k); };
    p.update = dt => { if(s.t > LONG) return old(dt); for(const [o, q] of bones) o.quaternion.copy(q); old(dt); for(const [o, q] of bones) q.copy(o.quaternion); s.t += dt; if(s.t > LONG) return;
      let i = 0; while(i < KEY.length - 2 && KEY[i + 1][0] < s.t) i++; const [t0, ...m] = KEY[i], [t1, ...n] = KEY[i + 1], f = (s.t - t0)/(t1 - t0), e = f*f*(3 - 2*f), v = m.map((x, j) => x + (n[j] - x)*e), k = Math.min(1, s.t/.09, (LONG - s.t)/.18);
      root.updateWorldMatrix(true, false); chest.quaternion.multiply(q0.setFromAxisAngle(up, v[6]*k)); a.set(v[0], v[1], v[2]); aim(arm, fore, k); a.set(v[3], v[4], v[5]); aim(fore, hand, k); };
    return s; }
  return {go(p){ if(!p) return; let s = on.get(p); if(!s) on.set(p, s = add(p)); if(s.t > LONG) s.keep(); if(s.t > .3) s.t = 0; }, on:p => { const s = on.get(p); return !!s && s.t <= LONG; }};
})();
