/* 第二關三人版的規則。只有房主的電腦在算，其他人只看結果。抓人、內鬼、線索板在 ../multi/court.js
   A：GEN（dock_gen.js）、SPOTS CAN TRAV SK YK ROOMS roomOf（solo.js 整理好的）、decoys 假東西有幾種
   k 是角色：t 翻譯官、i 安檢員、c 監控員、x 海關支援（系統）。技能永遠不外借
   三個人都能：走路、打開東西、看工具箱外面、看空櫃重、打開四個秤的貨櫃、打人、抓人 */
self.makeRules = A => {
const {GEN, SPOTS, CAN, TRAV, SK, YK, ROOMS, roomOf, decoys} = A, V = 22, LIMIT = 2100, C = makeCourt({GEN, LIMIT}), {KEYS, note, bot, once} = C;
const WAIT = 20, EMPTY = 10, SCAN = 3, TAKE = 90, BOX3 = 3, SLIPS = 3, MOVE = 6.2;   // 按錯停幾秒、打開空的等幾秒、掃描幾秒、卡多久能請海關支援、每區幾個密封盒、一張磅單秤幾次、吊車動一步幾秒
// 抓人、空貨櫃和道具：stuff.js 和 ../multi/fun/things.js。道具只藏在沒有密封盒的箱子裡
const F = makeDockFun({SPOTS, nav:A.nav, sight:A.sight, solids:A.solids, pack:'bfnshwclfnbw', can:(G, k, s) => G.op[k].includes(s) && !(s in G.box), spots:G => SPOTS.map((q, s) => s).filter(s => /^(box|cargo)$/.test(SPOTS[s][1]) && !(s in G.box))});
const BIT = {t:1, i:2, c:4}, BILL = -1, ITEM = -2, YARD = Object.fromEntries(Object.entries(YK).map(([n, k]) => [k, n])), int = (x, n) => Number.isInteger(x) && x >= 0 && x < n;
/* 出題。sig 燈號、w 秤重、t1 信在哪個貨櫃、S 四個米白色貨櫃的位置、two 換櫃單上的三個門。box 密封盒 {地方:BILL 貨單、ITEM 違禁品，或第幾種假東西} */
function make(seats){ const each = f => ({t:f(), i:f(), c:f()}), box = {}, room = C.one(ROOMS), bill = C.one(CAN.filter(k => roomOf(k) === room)); box[bill] = BILL; for(const r of ROOMS) for(const k of C.some(CAN.filter(k => roomOf(k) === r && k !== bill), BOX3 - (r === room ? 1 : 0))) box[k] = Math.random()*decoys | 0;
  return F.make({v:V, ...C.start(seats), sn:'sig', sig:GEN.signal(), w:GEN.scale(), t1:GEN.crane1(), S:[...GEN.HOME], cr:0, mv:0, two:null, box, at2:bill, letter:0, bill:0, open3:0, shd:[0, 0, 0, 0, 0], em:[0, 0, 0, 0], met:[0, 0, 0, 0, 0], tried:[], slips:[], sheet:0, tell:null,
    wait:{flag:0, door:0, slip:0}, bad:{flag:0, t:0, i:0, c:0}, op:each(() => []), mess:each(() => 0), miss:each(() => 0), need:{}, sc:[], scan:null, did:{}, jobs:[], ip:[-34.4, -6.7]}); }
const step = G => !G.a1 ? 'sig' : !G.letter ? 'c1' : !G.bill ? 'bl' : !G.a2 ? 'sc' : !G.open3 ? 'c2' : !G.it ? 'it' : 'who', busy = (G, t = G.t) => G.cr > t, covered = (G, n, t) => G.S.includes(GEN.COVER[n]) || busy(G, t);
const letterIn = (G, n) => !!G.a1 && !G.letter && n === G.t1, inTwo = (G, n) => !!G.two && G.two.doors.includes(n), spare = G => G.sheet >= SLIPS && G.wait.slip <= G.t ? 0 : G.sheet;   // 這張磅單用了幾次

/* ---------- 打開東西 ---------- */
function open(G, k, s){ if(!SPOTS[s]) return; const i = TRAV.indexOf(s), e = SK.indexOf(s), n = YARD[s]; if(i >= 0){ G.met[i] |= BIT[k]; if(k === 'i') man(G, k, i); return; } if(e >= 0){ G.em[e] |= BIT[k]; return; }
  if(n){ if(covered(G, n)) return; if(letterIn(G, n)){ G.letter = 1; note(G, k, 'found.letter', {s}); return; } if(!inTwo(G, n) || !G.open3) return; }
  const calm = SPOTS[s][1] !== 'box'; if(!calm && G.mess[k] > G.t || G.op[k].includes(s)){ if(k === 'i' && s in G.box && !G.sc.includes(s) && !G.scan) G.scan = [s, G.t + SCAN]; return; }
  G.op[k].push(s); if(s in G.box){ if(G.sc.includes(s)) return; if(k === 'i') G.scan = [s, G.t + SCAN]; else if(!G.need[s]){ G.need[s] = [k, Math.round(G.t), 0]; note(G, k, 'need', {s}); } return; } if(!calm){ G.miss[k]++; G.mess[k] = G.t + EMPTY; } }
// 看到密封盒裡面。貨單和違禁品一看到就全隊公告，所以內鬼不能說裡面沒東西
function reveal(G, k, s){ if(G.sc.includes(s)) return; G.sc.push(s); delete G.need[s]; const n = G.box[s]; if(n === BILL){ G.bill = 1; note(G, k, 'found.bill', {s}); } else if(n === ITEM){ G.it = 1; G.itAt = G.t; note(G, k, 'found.it', {s}); } else if(k === 'x' || bot(G, k)) note(G, k, 'inside', {s, n}); }
function man(G, k, i){ if(G.shd[i]) return; G.shd[i] = 1; note(G, k, 'man', {i, h:G.c.people[i][2]}); }

/* ---------- 機關 ---------- */
function flags(G, k, code){ if(G.a1 || G.wait.flag > G.t) return; if(code.join() === G.sig.code.join()){ G.a1 = 1; note(G, k, 'flagok'); } else { G.bad.flag++; G.wait.flag = G.t + WAIT; note(G, k, 'flagno', {c:code}); } }
function crane(G, k, i, q){ if(!G.a1 || busy(G)) return; const S = G.S; if(!GEN.nexts(S).some(n => n[i] === q && n.every((v, j) => j === i || v === S[j]))) return; G.S = S.map((v, j) => j === i ? q : v); G.cr = G.t + MOVE; G.mv++; moved(G, k); }
function reset(G, k){ if(!G.a1 || busy(G) || G.S.join() === GEN.HOME.join()) return; G.S = [...GEN.HOME]; G.mv++; moved(G, k); }
function moved(G, k){ if(G.two && !G.open3 && GEN.clear(G.S, G.two.doors)){ G.open3 = 1; note(G, k, 'unlock'); } }
function weigh(G, k, a, b){ if(!G.bill || G.a2 || a === b) return false; G.sheet = spare(G); if(G.sheet >= SLIPS) return false; if(++G.sheet >= SLIPS) G.wait.slip = G.t + WAIT; const t = GEN.total(G.w, G.c.item, a, b); G.slips.push([a, b, t]); if(k !== 'i' || bot(G, 'i')) note(G, k, 'weigh', {a, b, t}); return true; }
// 覺得哪一個貨櫃有問題，誰都可以打開
function crack(G, k, i){ if(!G.bill || G.a2 || G.wait.door > G.t || G.tried.includes(i)) return; if(i !== G.w.bad){ G.tried.push(i); G.bad[k]++; G.wait.door = G.t + WAIT; note(G, k, 'crackno', {n:i}); return; }
  G.a2 = 1; G.two = GEN.crane2(G.S); for(const n of G.two.doors){ G.box[YK[n]] = n === G.two.hide ? ITEM : Math.random()*decoys | 0; for(const w of KEYS) G.op[w] = G.op[w].filter(s => s !== YK[n]); } note(G, k, 'found.bad', {n:i}); moved(G, k); }

function apply(G, k, q){ if(F.apply(G, k, q) || q[0] === 'grab' && F.S.stuck(G, 's' + q[1])) return; const t0 = G.t, did = C.apply(G, k, q); if(G.t !== t0) F.jump(G, G.t - t0); if(did) return; const [c, x, y] = q, asC = k === 'c' || bot(G, 'c');
  if(c === 'open') open(G, k, x);
  else if(c === 'lamp' && k === 'c') G.did.wlamp = 1;                            // 監控員用望遠鏡看完一整輪
  else if(c === 'chart' && k === 't') G.did.wchart = 1;                          // 翻譯官看了對照表
  else if(c === 'clip' && k === 'c' && G.a1) G.did.wclip = 1;                    // 監控員看了錄影
  else if(c === 'flags' && Array.isArray(x) && x.length === 3 && x.every(f => int(f, 6))){ if(k === 'c') flags(G, k, x); else if(bot(G, 'c') && !G.a1 && !G.tell && G.wait.flag <= G.t){ G.tell = {code:x.slice(), at:G.t + 6}; note(G, 'c', 'press'); } }
  else if(c === 'crane' && asC && int(x, 4) && typeof y === 'string') crane(G, 'c', x, y);
  else if(c === 'reset' && asC) reset(G, 'c');
  else if(c === 'weigh' && int(x, 4) && int(y, 4) && x !== y){ if(k === 'i') weigh(G, k, x, y); else if(bot(G, 'i') && G.bill && !G.a2 && !G.jobs.some(j => j.weigh)) job(G, {weigh:[x, y]}); }
  else if(c === 'room' && k !== 'i' && bot(G, 'i') && G.letter && !G.bill && ROOMS.includes(x) && !G.jobs.some(j => j.room === x)) job(G, {room:x});
  else if(c === 'crack' && int(x, 4)) crack(G, k, x);
  else if(c === 'call' && Object.hasOwn(G.need, x) && k !== 'i'){ const n = G.need[x]; if(!n[2]){ n[2] = 1; if(bot(G, 'i')) job(G, {spot:+x}); else note(G, k, 'call', {s:+x}); } }
  else if(c === 'help') help(G, k, x, y); }

/* 探測器格數。找貨單的時候才會響。不在那一區：看直線距離，最多 3 格；在那一區：4 格，靠近還沒看過的密封盒就 5 格，真的假的都會響 */
const unseen = (G, r) => CAN.filter(k => roomOf(k) === r && k in G.box && !G.sc.includes(k));
function bars(G, x, y, r){ if(!G.letter || G.bill) return -1; const far = k => Math.hypot(SPOTS[k][3] - x, SPOTS[k][4] - y); if(r !== roomOf(G.at2)){ const d = far(G.at2); return d <= 14 ? 3 : d <= 28 ? 2 : 1; } return Math.min(...unseen(G, r).map(far)) <= 3 ? 5 : 4; }

/* ---------- 請海關支援：同一步卡 90 秒，隊友就能請系統做那一件本分。說的一定是真的。不能拿來做自己的事 ---------- */
const HELP = {sig:[['chart', 't'], ['lamp', 'c'], ['flags', 'c']], c1:[['clip', 'c'], ['crane', 'c']], bl:[['riddle', 't']], sc:[['cargo', 't'], ['weigh', 'i']], c2:[['swap', 't'], ['crane', 'c']], it:[], who:[['shade', 'i']]};
const WORDS = {chart:G => ({c:G.sig.chart}), lamp:G => ({c:G.sig.code.map(f => GEN.BLINK[G.sig.chart.indexOf(f)])}), clip:G => ({x:G.t1}), riddle:G => ({r:roomOf(G.at2)}), cargo:G => ({w:G.w.cargo}), swap:G => ({d:G.two.doors})};
const can = (G, key) => key in WORDS ? !G.did['x' + key] : key === 'crane' ? !busy(G) && !GEN.clear(G.S, G.two ? G.two.doors : [G.t1]) : key === 'weigh' ? !G.did.xweigh : key === 'shade' ? G.shd.some(s => !s) : true;
const helps = (G, k, t = G.t) => G.phase !== 'play' ? [] : [...(t - G.st > TAKE ? HELP[G.sn] : []).filter(([key, w]) => w !== k && !bot(G, w) && can(G, key)), ...(bot(G, 'i') || k === 'i' ? [] : Object.keys(G.need).filter(s => t - G.need[s][1] > TAKE).map(s => ['scan', 'i', +s]))];
function help(G, k, key, y){ if(!helps(G, k).some(q => q[0] === key && (q[2] === undefined || q[2] === y))) return; if(key === 'scan') return reveal(G, 'x', y); if(key === 'flags'){ G.wait.flag = 0; return flags(G, 'x', G.sig.code); } if(key === 'shade'){ for(let i = 0; i < 5; i++) man(G, 'x', i); return; }
  if(key === 'crane'){ const p = GEN.solve(G.S, G.two ? G.two.doors : [G.t1]); G.S = p[p.length - 1]; G.mv++; note(G, 'x', 'craned'); return moved(G, 'x'); } if(key === 'weigh'){ G.did.xweigh = 1; for(const b of [1, 2, 3]){ const t = GEN.total(G.w, G.c.item, 0, b); G.slips.push([0, b, t]); note(G, 'x', 'weigh', {a:0, b, t}); } return; }
  G.did['x' + key] = 1; note(G, 'x', key, WORDS[key](G)); }

/* ---------- 電腦：只做自己的本分，只說看到什麼，不說答案。不會自己翻東西，也不會自己揮人 ---------- */
const center = r => { const a = CAN.filter(k => roomOf(k) === r).map(k => SPOTS[k]); return [a[0][6], a[0][7], a[0][5]]; }, goal = (G, j) => j.room ? center(j.room) : j.weigh ? [22, -20.9, 0] : (s => [s[6], s[7], s[5]])(SPOTS[j.man !== undefined ? TRAV[j.man] : j.spot]);
function job(G, j){ const n = G.jobs.findIndex(q => q.man !== undefined && !q.at); n < 0 ? G.jobs.push(j) : G.jobs.splice(n, 0, j); if(G.jobs[0] === j || G.jobs.length < 3) note(G, 'i', 'come'); }
function inspector(G){ if(!G.jobs.length && G.t > 25){ const n = G.shd.indexOf(0); if(n >= 0) G.jobs.push({man:n}); } const j = G.jobs[0]; if(!j) return; if(!j.at){ const g = goal(G, j); j.at = Math.round((G.t + SCAN + Math.min(25, Math.hypot(g[0] - G.ip[0], g[1] - G.ip[1])*1.3/3.5 + (g[2] > 3 ? 6 : 0)))*10)/10; G.ip = [g[0], g[1]]; return; } if(G.t < j.at) return;
  if(j.weigh){ if(!G.a2 && spare(G) >= SLIPS) return; weigh(G, 'i', ...j.weigh); } else if(j.room){ const g = center(j.room), n = bars(G, g[0], g[1], j.room); if(n >= 0) note(G, 'i', 'bars', {r:j.room, n:n > 3 ? 4 : n, a:n > 3 ? unseen(G, j.room) : []}); } else if(j.man !== undefined) man(G, 'i', j.man); else reveal(G, 'i', j.spot); G.jobs.shift(); }
const SAY = {t:[['chart', 'sig', 10], ['riddle', 'bl', 8], ['cargo', 'sc', 8], ['swap', 'c2', 8]], c:[['lamp', 'sig', 14], ['clip', 'c1', 10]], i:[]};
function robot(G, k){ for(const [key, sn, sec] of SAY[k]) if((G.sn === sn || key === 'swap' && G.two) && !G.did['x' + key] && !G.did[key] && once(G, key, sec)){ G.did[key] = 1; note(G, k, key, WORDS[key](G)); }
  if(k === 'c' && G.tell && G.t >= G.tell.at){ const c = G.tell.code; G.tell = null; flags(G, 'c', c); } if(k === 'i') inspector(G); C.botPost(G, k); }

/* 每 0.1 秒左右叫一次。有重要的改變就回傳 true，房主馬上送給大家 */
const mark = G => JSON.stringify([G.sn, G.ln, G.phase, G.ask, G.acc, G.board.length, G.jobs, G.sc.length, G.scan, G.S, G.mv, G.slips.length, G.em, G.shd, G.tell, G.dr, G.stuf, G.ct?.by, G.ct?.q, G.ct?.t, Object.keys(G.fly || {}), G.hk?.by, G.hk?.q, G.slip, G.fx, G.inv, G.fl.length, G.us.length]);
function tick(G, dt){ if(G.phase === 'end') return false; const was = mark(G); G.t += dt; F.tick(G, dt); if(G.phase === 'acc') C.accTick(G); else if(G.t >= LIMIT) C.end(G, 'time');
  else { for(const k of G.bots) if(F.pace(G, k)) robot(G, k); if(G.scan && G.t >= G.scan[1]){ const s = G.scan[0]; G.scan = null; reveal(G, 'i', s); } C.askTick(G); if(G.phase === 'play'){ const s = step(G); if(s !== G.sn){ G.sn = s; G.st = G.t; } } } return was !== mark(G); }
function left(G, k){ F.left(G, k); if(!C.left(G, k)) return; if(k === 'i') for(const s in G.need) if(G.need[s][2]) job(G, {spot:+s}); }
const blame = G => ({joker:F.TH.joker(G), ...C.blame(G, [...KEYS.map(k => ({key:'miss', who:[k], sec:G.miss[k]*EMPTY, n:G.miss[k]})), ...KEYS.map(k => ({key:'door', who:[k], sec:G.bad[k]*WAIT, n:G.bad[k]})), {key:'flag', who:['t', 'c'], sec:G.bad.flag*WAIT, n:G.bad.flag}])});
// 12 月 30 日以前的存檔沒有抓人和道具：補上就能接著玩
const fix = G => { if(G.v === 21) G.v = V; if(G.v !== V) return null; return F.fix(G); };
return {...C, V, LEVEL:2, F, fix, make, tick, apply, left, step, helps, goal, blame, busy, covered, letterIn, inTwo, spare, bars, time:G => Math.max(0, LIMIT - G.t), LIMIT, WAIT, EMPTY, SCAN, TAKE, SLIPS, BIT, BILL, ITEM, YARD};
};
