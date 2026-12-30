/* 第三關的道具和緊急煞車規則，單人和多人共用。沒有畫面。道具在 ../multi/fun/things.js，畫面在 fun.js 和 ../multi/fun/brake.js
   第三關沒有抓人和塞人，所以 G.stuf 永遠是空的（畫面共用同一份程式，要有這一格）
   G.brk  上一次拉緊急煞車 [第幾次, 幾秒, 誰拉的]，還沒拉過是 0
   G.br   每個人用煞車整到隊友幾次（算進「最會搞人」）
   G.slip 裡的 j 是煞車害的跌倒：每個人都會，拉的人自己也會。不會給保護，也不看保護，因為全車 90 秒才能拉一次
   A：n、can、spots(G)、pack、sight */
self.RINGS = [0, 1, 2, 3, 4, 5, 6, 7].map(k => k ? [-79.085 + 20*k, -1.42, 'e'] : [-60.915, -1.42, 'w']);   // 每節車廂一個，裝在門旁邊的牆上
self.makeRide = A => {
const KEYS = ['t', 'i', 'c'], MEN = ['s0', 's1', 's2', 's3', 's4'], SEATS = [[-35.02, 1.7], [-29.5, 1.7], [-17.78, -1.55], [-10.5, 1.55], [8.06, -1.75]], env = {eyes:() => []}, r1 = v => Math.round(v*10)/10;   // SEATS 是五位旅客坐的地方
const WAIT = 90, FALL = 2.4, NEAR = 3.2;   // 隔幾秒才能再拉、跌倒幾秒、離拉環多近（房主看到的位置會慢一點，所以放寬）
const men = G => MEN.filter(q => !G.got.some(g => g[0] === +q[1])), at = (G, q) => q[1] ? {k:q, x:SEATS[+q[1]][0], y:SEATS[+q[1]][1], z:0} : env.eyes(G).find(e => e.k === q);
const TH = self.makeThings({n:A.n, can:A.can, men, at, busy:() => false, sight:A.sight || (() => true), walkers:G => env.eyes(G).filter(e => !e.h)});
const wait = (G, t = G.t) => G.brk ? Math.max(0, G.brk[1] + WAIT - t) : 0;
function pull(G, k){ const p = at(G, k); if(!p || wait(G) > 0 || G.slip[k] || TH.trap(G, k) || !RINGS.some(r => Math.hypot(r[0] - p.x, r[1] - p.y) < NEAR)) return; G.brk = [(G.brk?.[0] || 0) + 1, r1(G.t), k]; for(const q of KEYS){ G.slip[q] = ['j', r1(G.t), r1(G.t + FALL)]; if(G.fx[q]) delete G.fx[q].p; if(q !== k) G.br[k]++; } }   // 睡著的人也會被震醒
const FREE = /^(vote|post|check|acc|hit|wig)$/;
// 回傳 true 就是這裡處理掉了。睡著、滑倒、愣住的時候不能動手做事。煞車跌倒的時候照樣能按密碼、接線、投票，不會害人解不開
const apply = (G, k, [c, x, y]) => { if(G.phase !== 'play') return false; if(c === 'brake'){ pull(G, k); return true; } if((G.slip[k] && G.slip[k][0] !== 'j' || TH.trap(G, k)) && !FREE.test(c)) return true; return TH.apply(G, k, c, x, y); };
const tick = (G, dt) => { if(G.phase !== 'play') return void TH.free(G); TH.tick(G); const o = G.jobs?.[0]; if(o?.at && G.bots.includes('i')) o.at = Math.round((o.at + dt*(1 - TH.pace(G, 'i')))*1000)/1000; };   // 電腦隊友被整的時候，手上的工作往後延
const none = () => ({stuf:{}, brk:0, br:{t:0, i:0, c:0}}), good = b => b === 0 || Array.isArray(b) && b.length === 3 && b.slice(0, 2).every(Number.isFinite);
return {TH, env, men, at, wait, WAIT, FALL, SEATS, apply, tick, sight:A.sight, make:G => Object.assign(G, none(), TH.make(A.spots(G), A.pack)), fix:G => { if(!G.br || !good(G.brk) || !KEYS.every(k => Number.isFinite(G.br[k]))) Object.assign(G, none()); G.stuf = {}; return TH.fix(G, A.spots(G), A.pack); }, jump:(G, n) => { TH.jump(G, n); if(G.brk) G.brk[1] += n; }, free:TH.free, pace:TH.pace};
};
// 兩點之間有沒有牆擋住
self.rideSight = solids => (ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay; return !solids().some(s => { if(s[4] > 1.2 || s[5] < 1.35 || s[5] === 1.6 || bx > s[0] - .05 && bx < s[1] + .05 && by > s[2] - .05 && by < s[3] + .05) return false; let a = 0, b = 1; for(const [p, d, lo, hi] of [[ax, dx, s[0], s[1]], [ay, dy, s[2], s[3]]]){ if(Math.abs(d) < 1e-6){ if(p < lo || p > hi) return false; continue; } const m = (lo - p)/d, n = (hi - p)/d; a = Math.max(a, Math.min(m, n)); b = Math.min(b, Math.max(m, n)); } return a <= b; }); };
