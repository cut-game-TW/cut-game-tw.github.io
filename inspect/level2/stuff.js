/* 第二關：抓人、塞進空貨櫃、監控員吊起來晃。只有規則，沒有畫面，單人和多人共用。畫面在 crates.js，按鈕在 grip.js
   抓人的按法和秒數照第一關（level1/live.js）。空貨櫃是另外放的，跟解謎用的貨櫃、大吊車完全分開，怎麼塞都不會影響謎題
   代號：t i c 是三個角色，s0 到 s4 是五位嫌犯。工具箱不會跟著人走，所以線索和手冊不會變
   G.dr   抓在手上的 {誰抓的:[抓著誰, 從幾秒, 幾秒掙脫]}
   G.stuf 關在貨櫃裡的 {誰:[哪個空貨櫃, 誰塞的, 幾秒出來, 幾秒進去, 吊起來的那一秒（0 沒有吊，負的是電腦打算幾秒吊）]}
   G.im   幾秒以前不能再被抓；G.bk 嫌犯自己走回原位 {誰:[x, y, 幾秒開始走, 每秒幾公尺]}；G.sf 誰塞過誰幾次；G.gr 電腦隊友記得是誰塞他 {誰:[誰, 幾秒報仇]}；G.nl 塞過幾次 */
// 空貨櫃放哪裡：[中心 x, y, 門朝哪個方向（0 北、往左轉是正的）]。位置用 t/verify.js 算過：每一區都有，不擋路、不擋謎題、不壓到東西
self.CRATES = [[23.5, -6, 0], [-20.5, -15.75, -1], [-23.5, 15.5, -1], [6.5, 17, -1], [33.5, -6, -1], [-30.5, -14.25, 1], [-10.5, -16, -1], [27, -15, 2], [39.5, 3, 1], [-29.2, -5, 1], [-41.5, 12.5, -1], [28.5, 17, 2]].map(([x, y, q]) => { const a = q*Math.PI/2, dx = Math.round(-Math.sin(a)), dy = Math.round(Math.cos(a)); return {x, y, a, dx, dy, door:[x + dx*1.45, y + dy*1.45], stand:[x + dx*2.45, y + dy*2.45]}; });
self.CRATE = {L:1.45, W:1.05, H:2.3, BACK:.42};   // 半長、半寬、高，後面小吊臂的柱子多佔多少
self.crateSolids = () => CRATES.map(c => { const {L, W, H, BACK} = CRATE, b = [c.x - (c.dx ? L : W), c.x + (c.dx ? L : W), c.y - (c.dy ? L : W), c.y + (c.dy ? L : W)]; if(c.dx > 0) b[0] -= BACK; if(c.dx < 0) b[1] += BACK; if(c.dy > 0) b[2] -= BACK; if(c.dy < 0) b[3] += BACK; return [...b, 0, H]; });
// 門的那一塊：門關著的時候在正面外側，打開後貼在兩邊，所以左右各多佔 12 公分、正面多佔 18 公分。門開或關都算有門，開關的時候才不會把人夾住
self.crateDoors = () => CRATES.map(({x, y, dx, dy}) => { const W = CRATE.W + .12, a = .6, b = CRATE.L + .18, X = [dx*a, dx*b], Y = [dy*a, dy*b]; return dx ? [x + Math.min(...X), x + Math.max(...X), y - W, y + W, 0, 2.2] : [x - W, x + W, y + Math.min(...Y), y + Math.max(...Y), 0, 2.2]; });
/* A：SEAT 五位嫌犯站的地方 [x, y, 面向]、nav() 找路、sight(ax, ay, bx, by) 中間有沒有牆。env.eyes(G) 每個角色現在在哪裡 [{k, x, y, z, yaw}] */
self.DOCK_SEAT = [[-23.2, -24.6, 3.142], [34, -11.6, -1.571], [-16.4, 17.6, -.5], [31.2, 5.4, 0], [-37.2, 17.4, .8]];   // 五位嫌犯站的地方 [x, y, 面向]
self.makeStuff = A => {
const SEAT = A.SEAT || DOCK_SEAT, nav = A.nav || (() => null), sight = A.sight || (() => true), KEYS = ['t', 'i', 'c'], WHO = [...KEYS, 's0', 's1', 's2', 's3', 's4'], r1 = v => Math.round(v*10)/10, r2 = v => Math.round(v*100)/100, turn = a => Math.atan2(Math.sin(a), Math.cos(a));
const STUFF = 5, KICK = .25, LEAST = 1.6, SAFE = 5, ARM = 2.4, HOLD = 15, MATE = 8, MATEBOT = 12, LIGHT = .85, HEAVY = .7, PULL = .15, MATEMIN = 2, NEAR = 2.3, BACK = 1.7;   // 關幾秒、狂按一下少幾秒、最少關幾秒、出來後幾秒不能再抓、多近抓得到、嫌犯幾秒掙脫、真人隊友幾秒、電腦隊友幾秒、抓隊友走路剩幾倍、抓嫌犯剩幾倍、被抓時狂按一下少幾秒、最少被抓幾秒、離門口多近能塞、走回去每秒幾公尺
const LIFT = 3.6, LAND = .8, HIGH = 1.15, MOST = 8.3, LUCK = .5;   // 吊起來總共幾秒、放下來幾秒、吊多高、加起來最多關幾秒、電腦監控員有多常吊
const env = {eyes:() => []}, last = {}, make = () => ({dr:{}, stuf:{}, im:{}, bk:{}, sf:{}, gr:{}, nl:0, ...TO.make()});
const bot = (G, k) => G.bots.includes(k), holder = (G, q) => { for(const k in G.dr) if(G.dr[k][0] === q) return k; return ''; }, stuck = (G, q) => !!(G.stuf[q] || holder(G, q) || TO.on(G, q)), off = (G, q) => !!(stuck(G, q) || G.bk[q]), done = (G, q) => !!q[1] && G.got.some(g => g[0] === +q[1]);

// 推車、拋人、吊鉤（toss.js）
const TO = self.makeToss({KEYS, WHO, SAFE, nav, sight, solids:A.solids, bot, done, stuck, eyes:G => env.eyes(G), at:(G, q) => at(G, q), net:(G, k) => net(G, k), used:G => Object.values(G.stuf).map(s => s[0]), put:(...a) => put(...a), up:(G, q) => env.up?.(G, q), walk:(G, q, x, y, d) => { G.bk[q] = [r2(x), r2(y), r1(G.t + d), BACK]; }});
/* ---------- 人在哪裡 ---------- */
// 抓在手上的人放在身前。前面是牆就換旁邊，所以不會被拖進牆裡或海裡
const ANG = [0, .5, -.5, 1, -1, 1.6, -1.6, 2.3, -2.3, 3.1];
function front(e, mate){ const n = nav(), z0 = e.z || 0; if(!n) return [e.x, e.y, 0, z0]; for(const d of [.72, .55]) for(const a of ANG){ const y = (e.yaw || 0) + a, x1 = e.x - Math.sin(y)*d, y1 = e.y + Math.cos(y)*d; if(!sight(e.x, e.y, x1, y1)) continue; for(const s of mate ? [0, .3, .6, .9] : [0]){ const z = Math.max(0, z0 - s), f = n.floor(x1, y1, z); if(f !== null && (mate ? Math.abs(f - z) < .36 : f < .3)) return [x1, y1, Math.atan2(e.x - x1, -(e.y - y1)), f]; } } return [e.x, e.y, 0, z0]; }
const lines = new Map(); function line(G, q){ const b = G.bk[q], [x, y] = SEAT[+q[1]], key = [q, b[0], b[1]].join(); let l = lines.get(key); if(!l){ const p = nav()?.path([b[0], b[1], 0], [x, y, 0]); if(!p) return {len:0}; const at = [0]; for(let i = 1; i < p.length; i++) at.push(at[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); l = {len:at[at.length - 1], at(d){ let i = 1; while(i < p.length - 1 && at[i] < d) i++; const u = (d - at[i - 1])/(at[i] - at[i - 1] || 1), [x0, y0] = p[i - 1], [x1, y1] = p[i]; return [x0 + (x1 - x0)*u, y0 + (y1 - y0)*u, Math.atan2(x1 - x0, -(y1 - y0))]; }}; if(lines.size > 30) lines.clear(); lines.set(key, l); } return l; }
// 不在原位的人在哪裡 [x, y, 面向, 高度]。在原位就回傳 null
function away(G, q, t = G.t){ const k = holder(G, q); if(k){ const e = env.eyes(G).find(e => e.k === k); return e ? front(e, !q[1]) : last[k] || null; } const o = TO.away(G, q, t); if(o) return o; const s = G.stuf[q]; if(s){ const c = CRATES[s[0]]; return [...c.stand, Math.atan2(c.dx, -c.dy), 0]; } const b = q[1] && G.bk[q]; if(!b) return null; const l = line(G, q), d = Math.max(0, t - b[2])*b[3]; return d >= l.len ? null : l.at(d); }
const where = (G, i, t = G.t) => away(G, 's' + i, t) || SEAT[i];

/* ---------- 抓、放、塞 ---------- */
const at = (G, q) => { if(q[1]){ const [x, y] = where(G, +q[1]); return {k:q, x, y, z:0}; } return env.eyes(G).find(e => e.k === q); };
const net = (G, k) => (G.fx?.[k]?.n || 0) > G.t || (G.fx?.[k]?.p || 0) > G.t;   // 被漁網蓋住或睡著了
const canHold = (G, k, q, pos = q => at(G, q), t = G.t, more = 0) => { if(G.phase !== 'play' || G.ask || k === q || !WHO.includes(q) || stuck(G, k) || stuck(G, q) || G.dr[k] || G.dr[q] || G.ct?.by === k || G.slip?.[k] || net(G, k) || G.im[q] > t || done(G, q)) return false; const a = pos(k), b = pos(q); return !!a && !!b && (q[1] ? a.z < .35 : Math.abs(a.z - b.z) < .7 + more/2) && Math.hypot(a.x - b.x, a.y - b.y) < ARM + more && (more > 0 || sight(a.x, a.y, b.x, b.y)); };
function hold(G, k, q){ if(!canHold(G, k, q, undefined, G.t, 2)) return; if(G.slip?.[q]) env.up?.(G, q); if(G.fx?.[q]) for(const e of 'npf') delete G.fx[q][e]; delete G.bk[q]; delete last[k]; G.dr[k] = [q, r1(G.t), r1(G.t + (q[1] ? HOLD : bot(G, q) ? MATEBOT : MATE))]; }
function drop(G, k){ const q = G.dr[k][0], e = env.eyes(G).find(o => o.k === k), p = e && (!q[1] || e.z < .3) ? front(e, !q[1]) : last[k]; delete G.dr[k]; delete last[k]; G.im[q] = r1(G.t + SAFE); if(q[1]) G.bk[q] = p ? [r2(p[0]), r2(p[1]), r1(G.t + .5), BACK] : [...SEAT[+q[1]].slice(0, 2), r1(G.t), BACK]; }
// 眼前最近、沒有人的空貨櫃
const crateBy = (G, a, more = 0) => { if(!a || a.z > .35) return -1; const used = TO.taken(G); let best = -1, low = NEAR + more; CRATES.forEach((c, i) => { if(used.includes(i)) return; const x = c.door[0] + c.dx*.4, y = c.door[1] + c.dy*.4, d = Math.hypot(x - a.x, y - a.y), g = turn(Math.atan2(-(c.x - a.x), c.y - a.y) - (a.yaw || 0)); if(d < low && (a.x - c.x)*c.dx + (a.y - c.y)*c.dy > CRATE.L - .1 && (more || Math.abs(g) < 1.25)){ low = d; best = i; } }); return best; };
function put(G, k, q, n){ G.stuf[q] = [n, k, r1(G.t + STUFF), r1(G.t), 0]; const who = q[1] ? 'n' : q; (G.sf[k] ??= {})[who] = Math.min(99, (G.sf[k][who] || 0) + 1); if(G.dr[q]) drop(G, q); if(bot(G, 'c') && q !== 'c' && (!G.nl || Math.random() < LUCK)) G.stuf[q][4] = -r1(G.t + 1.5); if(q !== 'c') G.nl = Math.min(99, G.nl + 1); if(bot(G, q) && !bot(G, k)) G.gr[q] = [k, 0]; }   // 第一次塞一定會吊給大家看，之後看運氣
function stuff(G, k){ const d = G.dr[k]; if(!d) return; const n = crateBy(G, at(G, k), 1.2); if(n < 0) return; const q = d[0]; delete G.dr[k]; delete last[k]; put(G, k, q, n); }
function out(G, q){ const s = G.stuf[q], c = CRATES[s[0]]; delete G.stuf[q]; G.im[q] = r1(G.t + SAFE); if(q[1]) G.bk[q] = [r2(c.stand[0]), r2(c.stand[1]), r1(G.t + 1.9), BACK]; if(G.gr[q]) G.gr[q][1] = r1(G.t + 1.8); }
// 監控員把關著人的貨櫃吊起來晃。一次只吊一回，總共不會超過 MOST 秒
const canLift = (G, k, q, t = G.t) => k === 'c' && G.phase === 'play' && !G.ask && !!G.stuf[q] && G.stuf[q][4] <= 0 && !stuck(G, 'c') && q !== 'c' && t - G.stuf[q][3] > .7 && G.stuf[q][2] - t > .25;
function lift(G, k, q){ if(!canLift(G, k, q)) return; const s = G.stuf[q]; s[4] = r1(G.t); s[2] = Math.min(r1(s[3] + MOST), Math.max(s[2], r1(G.t + LIFT))); }
const up = (s, t) => { if(!s || s[4] <= 0) return 0; const k = Math.max(0, Math.min(1, (t - s[4])/LAND, (s[2] - t)/LAND)); return HIGH*k*k*(3 - 2*k); };   // 現在離地幾公尺
// 全部放下來：結束、投票、有人斷線都用這個
function free(G){ for(const k in G.dr) drop(G, k); for(const q in G.stuf) out(G, q); TO.clear(G); G.gr = {}; }

const FREE = /^(vote|post|check|acc|lamp|chart|clip|hit)$/;   // 被抓、被關的時候還是能做的事
// 回傳 true 就是這裡處理掉了
function apply(G, k, c, x, y){ if(TO.apply(G, k, c, x, y)) return true; if(c === 'hold'){ if(typeof x === 'string') hold(G, k, x); return true; } if(c === 'let'){ if(G.dr[k]) drop(G, k); return true; } if(c === 'stuff'){ stuff(G, k); return true; } if(c === 'lift'){ if(typeof x === 'string') lift(G, k, x); return true; }
  if(c === 'wig'){ const n = Math.max(1, Math.min(6, x | 0)), s = G.stuf[k], h = !s && holder(G, k); if(h){ const d = G.dr[h]; d[2] = Math.min(d[2], Math.max(r1(d[1] + MATEMIN), r2(d[2] - PULL*n))); } if(s) s[2] = Math.min(s[2], Math.max(r1(s[4] > 0 ? s[4] + LIFT : s[3] + LEAST), r2(s[2] - KICK*n))); return true; }
  return stuck(G, k) && !FREE.test(c); }
function tick(G, dt){ if(G.phase !== 'play'){ if(Object.keys(G.dr).length || Object.keys(G.stuf).length || G.ct?.by || G.ct?.q || G.hk?.by || Object.keys(G.fly || {}).length) free(G); } const eyes = env.eyes(G);
  if(G.ask){ for(const k in G.dr) drop(G, k); for(const q in G.stuf){ const s = G.stuf[q]; s[2] = Math.min(s[2], r1(G.t + (s[4] > 0 ? LAND : 0))); if(s[4] < 0) s[4] = 0; } }   // 有人要抓犯人：大家都先放下來投票
  for(const k in G.dr){ const e = eyes.find(o => o.k === k), q = G.dr[k][0]; if(e && (!q[1] || e.z < .3)) last[k] = front(e, !q[1]); if(!e || (q[1] ? e.z > .35 : !eyes.some(o => o.k === q)) || G.stuf[k] || G.slip?.[k] || net(G, k) || done(G, q) || G.t >= G.dr[k][2]) drop(G, k); }
  for(const q in G.stuf){ const s = G.stuf[q]; if(s[4] < 0 && G.t >= -s[4]){ if(bot(G, 'c') && canLift(G, 'c', q)) lift(G, 'c', q); else s[4] = 0; } if(G.t >= s[2]) out(G, q); }
  TO.tick(G);
  for(const q in G.bk) if((G.t - G.bk[q][2])*G.bk[q][3] >= line(G, q).len) delete G.bk[q]; for(const q in G.im) if(G.im[q] < G.t) delete G.im[q];
  // 電腦隊友會記仇：出來以後，那個人還站在門口就把他塞回去。只報仇一次，八秒內沒機會就算了
  for(const q in G.gr){ const [k, t] = G.gr[q]; if(!t || G.t < t || stuck(G, q)) continue; if(G.t > t + 8 || !bot(G, q) || G.ask){ delete G.gr[q]; continue; } const n = crateBy(G, at(G, k), 1.4), a = at(G, q), b = at(G, k); if(n < 0 || !a || !b || a.z > 1 || Math.hypot(a.x - b.x, a.y - b.y) > ARM + .8 || stuck(G, k) || G.im[k] > G.t) continue; delete G.gr[q]; if(G.dr[k]) drop(G, k); put(G, q, k, n); }
  // 電腦被抓或被關的時候，手上的工作往後延，出來再接著做
  const j = G.jobs?.[0]; if(j?.at && bot(G, 'i') && stuck(G, 'i')) j.at = r2(j.at + dt); if(G.tell?.at && bot(G, 'c') && stuck(G, 'c')) G.tell.at = r2(G.tell.at + dt); }
// 複查會一次扣很多秒：大家的時間一起往後移，才不會瞬間跳走
function jump(G, n){ TO.jump(G, n); for(const q in G.stuf){ const s = G.stuf[q]; s[2] += n; s[3] += n; s[4] += Math.sign(s[4])*n; } for(const k in G.dr){ G.dr[k][1] += n; G.dr[k][2] += n; } for(const q in G.bk) G.bk[q][2] += n; for(const q in G.im) G.im[q] += n; for(const q in G.gr) if(G.gr[q][1]) G.gr[q][1] += n; }
// 有人離線：他抓著的人、抓著他的人都先放開
function left(G, k){ TO.left(G, k); if(G.dr[k]) drop(G, k); const h = holder(G, k); if(h) drop(G, h); delete G.gr[k]; }
// 舊的存檔沒有這些：補上就能接著玩。壞掉的就當作沒有人被抓
function fix(G){ const obj = o => !!o && typeof o === 'object' && !Array.isArray(o), who = q => WHO.includes(q), nums = (a, n) => Array.isArray(a) && a.length === n && a.every(Number.isFinite), ok = obj(G.dr) && obj(G.stuf) && obj(G.im) && obj(G.bk) && obj(G.sf) && obj(G.gr) && Object.values(G.dr).every(d => Array.isArray(d) && who(d[0])) && Object.entries(G.stuf).every(([q, s]) => who(q) && CRATES[s[0]] && nums(s.slice(2), 3)) && Object.entries(G.bk).every(([q, b]) => who(q) && q[1] && nums(b, 4)); if(!ok) Object.assign(G, make()); TO.fix(G); return G; }
return {env, TO, make, fix, hold, drop, holder, stuck, off, canHold, crateBy, canLift, up, away, where, apply, tick, jump, left, free, slow:(G, k) => G.dr[k] ? G.dr[k][0][1] ? HEAVY : LIGHT : 1, STUFF, KICK, SAFE, HOLD, MATE, MATEBOT, PULL, LIFT, LAND, HIGH, MOST, LEAST};
};
/* 第二關的抓人和道具合在一起。單人（fun.js）和多人（rules.js）都用這一份
   A：SEAT、nav、sight、SPOTS、can(G, k, s) 看得到那個地方的裡面嗎、spots(G) 可以藏道具的地方、pack 發哪些道具 */
self.makeDockFun = A => {
const S = self.makeStuff(A), KEYS = ['t', 'i', 'c'], MEN = ['s0', 's1', 's2', 's3', 's4'], men = G => MEN.filter(q => !G.got.some(g => g[0] === +q[1])), at = (G, q) => { if(q[1]){ const [x, y] = S.where(G, +q[1]); return {k:q, x, y, z:0}; } return S.env.eyes(G).find(e => e.k === q); };
const TH = self.makeThings({n:A.SPOTS.length, can:A.can, men, at, busy:(G, q) => S.stuck(G, q), sight:A.sight || (() => true), walkers:G => [...S.env.eyes(G).filter(e => !e.h && !S.stuck(G, e.k)), ...men(G).filter(q => G.bk[q] && G.t > G.bk[q][2]).map(q => at(G, q))], up:(G, q, sec, from) => { const b = G.bk[q]; if(b) b[2] = Math.round((b[2] + G.t - Math.max(from, b[2]))*10)/10; }});
S.env.up = TH.up = (G, q) => { delete G.slip[q]; };
const FREE = /^(vote|post|check|acc|lamp|chart|clip|hit|wig)$/;
// 回傳 true 就是這裡處理掉了。滑倒、睡著、被網住的時候不能動手做事
const apply = (G, k, [c, x, y]) => { if(G.phase !== 'play') return false; if(c === 'wig' && !S.stuck(G, k)) return TH.apply(G, k, c, x) || true; if(S.apply(G, k, c, x, y)) return true; if((G.slip[k] || TH.trap(G, k)) && !FREE.test(c)) return true; return TH.apply(G, k, c, x, y); };
// 電腦隊友被整的時候，手上的工作往後延
const tick = (G, dt) => { S.tick(G, dt); if(G.phase !== 'play') return void TH.free(G); TH.tick(G); for(const [k, o] of [['i', G.jobs?.[0]], ['c', G.tell]]) if(o?.at && G.bots.includes(k) && !S.stuck(G, k)) o.at = Math.round((o.at + dt*(1 - TH.pace(G, k)))*1000)/1000; };
return {sight:A.sight, S, TH, apply, tick, men, make:G => Object.assign(G, S.make(), TH.make(A.spots(G), A.pack)), fix:G => TH.fix(S.fix(G), A.spots(G), A.pack), jump:(G, n) => { S.jump(G, n); TH.jump(G, n); }, left:(G, k) => { S.left(G, k); }, free:G => { S.free(G); TH.free(G); }, pace:(G, q) => S.stuck(G, q) ? 0 : TH.pace(G, q)};
};
