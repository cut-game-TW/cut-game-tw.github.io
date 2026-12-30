/* 第一關三人版的規則（v4）。只有房主的電腦在算，其他人只看結果。沒有畫面，也不碰網頁。
   A 由 index.html 給：GEN 出題、SPOTS 藏東西的地方、HIDE、LAND、KS、TRAV、CALM、CAN、ROOMS、decoys 假東西有幾種、roomOf、sayOf、mix
   seats：{t:{id}|{bot:1}, i:…, c:…}。k 是角色：t 翻譯官、i 安檢員、c 監控員、x 海關支援（系統）
   技能永遠不外借：看不懂、掃不了、按不了的事，只有那個角色、補位的電腦和海關支援做得到
   旅客走動、換行李、停電、廣播、塞行李箱寫在 live.js（makeLive），這裡只在對的時候叫它 */
self.makeRules = A => {
const {GEN, SPOTS, HIDE, LAND, KS, TRAV, CALM, CAN, ROOMS, decoys, roomOf, sayOf, mix} = A, KEYS = ['t', 'i', 'c'], {one, some} = GEN, LIVE = self.makeLive(A), ITEMS = LIVE.env.items = self.makeItems(A, LIVE);
const V = 4, LIMIT = 1500, WAIT = 20, EMPTY = 10, SCAN = 3, BOX = 3, SLACK = 15, TAKE = 90, CARRY = 45, ASK = 20, AGAIN = 60, COST = 30, CHECKS = 2, CALMGAME = .25;   // 一局秒數、按錯停幾秒、打開空的等幾秒、掃描幾秒、一間幾個密封盒、翻譯官可以慢幾秒、卡多久能請海關支援、紙拿多久會自動送、抓人等幾秒、被拒絕後幾秒不能再提、複查扣幾秒、複查次數、沒有內鬼的機率
const BOOK = [r => r/3 | 0, r => r % 3, r => ((r/3 | 0) + r % 3) % 3], STEPS = ['n1', 'd1', 'a1', 'n2', 'd2', 'a2', 'it', 'who'], BIT = {t:1, i:2, c:4}, SHAPE = 8;   // met：誰看過這位旅客，8 是黑影已經公告

/* ---------- 出題 ---------- */
// 每人兩條線索，都是自己那一項（翻譯官：目的地、安檢員：貼紙、監控員：黑影）。任兩個人的線索合起來就只剩一份名單，只靠一個人不夠
function people(){ for(;;){ const p = mix(27).slice(0, 5).map(i => [i/9 | 0, (i/3 | 0) % 3, i % 3]), bad = one(GEN.PAIRS), [a, b] = bad.map(i => p[i]), S = [0, 1, 2].map(i => some(GEN.LIB(i).filter(c => GEN.holds(c, a, b)), 2)); if(S.some(q => q.length < 2)) continue; const left = w => GEN.remain(p, w.flatMap(i => S[i])).length; if([[1, 2], [0, 2], [0, 1]].every(w => left(w) === 1) && [0, 1, 2].every(i => left([i]) > 1)) return {people:p, bad, say:{t:S[0], i:S[1], c:S[2]}, item:one([a[2], b[2]])}; } }
// 密封盒：每間剛好三個，數量一樣才不會洩漏答案。真的只有第二張紙和違禁品，其他是好笑的東西（語言檔 decoy 的第幾個）
function boxes(pl){ const box = {[pl.n2]:-1, [pl.it]:-2}; for(const r of ROOMS){ const all = CAN.filter(k => roomOf(k) === r), have = all.filter(k => k in box).length; for(const k of some(all.filter(k => k !== pl.n1 && !(k in box)), BOX - have)) box[k] = Math.random()*decoys | 0; } return box; }
/* op 每個人打開過的東西；mess 每個人自己要等到什麼時候；need 打開過、還沒掃的密封盒 {地方:[誰, 什麼時候, 有沒有請安檢員]}；sc 掃過的；look 旅客第一次被看的時間
   got 抓到的 [旅客, 誰揮的, 誰同意]；ask 正在等同意的那一次；no 誰在什麼時候以前不能再提；idle 連續幾次沒回答；did 說過的本分；jobs 電腦安檢員要做的事，ip 他在哪裡 */
// 只有一個真人時，內鬼一定是電腦：電腦不會自己揮人，真人當內鬼站著不動就贏了
function make(seats){ const rooms = some([...new Set(HIDE.map(roomOf))], 9), hide = r => one(HIDE.filter(k => roomOf(k) === r)), r = Math.random()*9 | 0, rest = mix(9).map(i => rooms[i]).filter(q => q !== rooms[r]), [n2r, itr] = rest, clips = rest.slice(2, 5), k = GEN.locks(), each = v => ({t:v, i:v, c:v}), pl = {n1:hide(rooms[r]), n2:hide(n2r), it:hide(itr), clips:clips.map(q => one(KS.filter(k => !TRAV.includes(k) && roomOf(k) === q && LAND[q].test(SPOTS[k][0])))), maybe:some([itr, ...clips], 4)};
  const box = boxes(pl), live = LIVE.make(pl, box); return {v:V, ...live, ...ITEMS.make(pl, box, live.mt), bots:KEYS.filter(q => seats[q].bot), spy:Math.random() < CALMGAME ? '' : one(KEYS.filter(k => seats[k].bot || KEYS.filter(q => !seats[q].bot).length > 1)), c:people(), k:{l1:k.l1, l2:{code:k.l2.code, belt:k.l2.belt, back:k.l2.back, paper:k.l2.paper}}, lay:mix(9), pl, box,
    book:Object.fromEntries(KEYS.map((q, w) => [q, some(rooms.filter((_, i) => BOOK[w](i) === BOOK[w](r)), 3)])),
    n1:0, n2:0, a1:0, a2:0, it:0, t:0, st:0, sn:'n1', until:0, op:{t:[], i:[], c:[]}, mess:each(0), miss:each(0), need:{}, sc:[], scan:null, hold:null, rd:0, look:{}, codes:[], slow:0, desk:0, late:true, met:[0, 0, 0, 0, 0], board:[], left:CHECKS, got:[], ask:null, no:each(0), idle:each(0), hits:{}, did:{}, jobs:[], ip:[-3, -8], acc:{}, at:0, phase:'play', result:'', log:[], ln:0, bt:{}, gone:''}; }
const step = G => !G.a1 ? G.n1 < 1 ? 'n1' : G.n1 < 2 ? 'd1' : 'a1' : !G.a2 ? G.n2 < 1 ? 'n2' : G.n2 < 2 ? 'd2' : 'a2' : !G.it ? 'it' : 'who';
const can = (G, k, job) => k === job, bot = (G, k) => G.bots.includes(k), note = (G, who, key, v = {}) => { G.log.push([Math.round(G.t), who, key, v, ++G.ln]); }, left = G => Math.max(0, LIMIT - G.t);
const truth = (G, q) => GEN.holds(q, G.c.people[G.c.bad[0]], G.c.people[G.c.bad[1]]), caught = G => G.got.map(g => g[0]);

/* ---------- 打開東西、掃描、送紙 ---------- */
function open(G, k, s){ if(!SPOTS[s]) return; const i = TRAV.indexOf(s); if(i >= 0) return look(G, k, i); if(G.mt.includes(s)){ if(!G.op[k].includes(s)) G.op[k].push(s); return; } if(G.mess[k] > G.t || G.op[k].includes(s)){ if(k === 'i' && s in G.box && !G.sc.includes(s) && !G.scan) G.scan = [s, G.t + SCAN]; return; }
  G.op[k].push(s); if(s in G.box){ if(G.sc.includes(s)) return; if(k === 'i') G.scan = [s, G.t + SCAN]; else if(!G.need[s]){ G.need[s] = [k, Math.round(G.t), 0]; note(G, k, 'need', {s}); } return; }
  if(CALM.includes(s)) return; if(s === G.pl.n1 && !G.n1){ G.n1 = 1; note(G, k, 'found.n1'); if(k === 't'){ G.n1 = 2; G.rd |= 1; } else G.hold = [k, G.t]; LIVE.empty(G, s); return; }
  if(s === G.pl.n1) return; LIVE.empty(G, s); G.miss[k]++; G.mess[k] = G.t + EMPTY; }
function look(G, k, i){ G.met[i] |= BIT[k] || 0; LIVE.saw(G, k, i); G.look[i] ??= Math.round(G.t); if((k === 'i' || k === 'x') && !(G.met[i] & SHAPE)){ G.met[i] |= SHAPE; note(G, k, 'man', {n:i, h:G.c.people[i][2]}); } }
// 看到密封盒裡面。真的東西一看到就全隊公告，所以內鬼不能說裡面沒東西
function reveal(G, k, s){ if(G.sc.includes(s)) return; G.sc.push(s); delete G.need[s]; const n = G.box[s]; if(n === -1){ G.n2 = k === 'x' ? 2 : 1; note(G, k, 'found.n2'); if(k !== 'x') G.hold = [k, G.t]; else { G.desk = G.t; G.late = false; } } else if(n === -2){ G.it = 1; G.itAt = G.t; note(G, k, 'found.it'); } else if(k === 'x' || bot(G, k)) note(G, k, 'inside', {s, n}); }
function drop(G, who, key = 'desk'){ let n = 0; for(const p of ['n1', 'n2']) if(G[p] === 1){ G[p] = 2; n++; } G.hold = null; if(n){ G.desk = G.t; G.late = false; note(G, who, key); } }
function code(G, k, pad, a){ if(G.until > G.t || !Array.isArray(a) || a.length !== 4 || G['a' + pad]) return; if(a.every((g, i) => g === G.k['l' + pad].code[i])){ G['a' + pad] = 1; note(G, k, 'open' + pad); } else { G.until = G.t + WAIT; G.codes.push([pad, a.map(Number), k]); if(G.codes.length > 12) G.codes.shift(); note(G, k, 'wrong' + pad); } }
function end(G, r){ LIVE.free(G); ITEMS.free(G); G.phase = 'end'; G.result = r; G.ask = null; G.scan = null; }

/* ---------- 每個人能做的事 ---------- */
function apply(G, k, [c, x, y]){ if(G.phase === 'end') return;
  if(G.phase === 'acc'){ if(c === 'acc' && (x === 'none' || KEYS.includes(x)) && x !== k && !G.acc[k]){ G.acc[k] = x; judge(G); } return; }
  if(LIVE.apply(G, k, c, x, y) || ITEMS.apply(G, k, c, x, y)) return;
  if(c === 'open') open(G, k, x);
  else if(c === 'drop' && G.hold) drop(G, k);
  else if(c === 'read' && k === 't'){ for(const n of [1, 2]) if(G['n' + n] === 2) G.rd |= n; if(!G.late){ G.late = true; G.slow += Math.max(0, Math.round(G.t - G.desk - SLACK)); } }
  else if(c === 'saw' && k === 'c' && ['saw', 'belt', 'clips'].includes(x)) G.did['w' + x] = 1;   // 監控員真的看過那個畫面，才記進他自己的手冊
  else if(c === 'pad' && x === 1 && k === 'c' || c === 'pad' && x === 2 && k === 'i') code(G, k, x, y);
  else if(c === 'post') post(G, k, x, y);
  else if(c === 'check'){ const b = G.board[x]; if(b && !b.chk && G.left){ G.left--; G.t = Math.min(LIMIT, G.t + COST); G.st += COST; LIVE.jump(G, COST); ITEMS.jump(G, COST); if(G.ask) G.ask.at += COST; b.chk = truth(G, b.q) ? 't' : 'f'; note(G, k, 'check', {n:x}); } }
  else if(c === 'hit' && KEYS.includes(x) && x !== k) (G.hits[k] ??= {})[x] = Math.min(999, (G.hits[k][x] || 0) + 1);
  else if(c === 'grab') grab(G, k, x);
  else if(c === 'vote' && G.ask && G.ask.by !== k){ G.idle[k] = 0; answer(G, k, x ? 1 : 0); }
  else if(c === 'call' && G.need[x] && k !== 'i'){ const n = G.need[x]; if(!n[2]){ n[2] = 1; if(bot(G, 'i')) job(G, {spot:x}); else note(G, k, 'call', {s:x}); } }
  // 請電腦做事：去哪個房間探測、照顏色順序按保險櫃、照說的符號按鍵盤
  else if(c === 'send' && bot(G, 'i') && G.a2 && !G.it && ROOMS.includes(x)){ if(!G.jobs.some(j => j.room === x)) job(G, {room:x}); }
  else if(c === 'safe' && bot(G, 'i') && G.n2 && !G.a2 && Array.isArray(x) && x.length === 4 && !G.jobs.some(j => j.safe)) job(G, {safe:x.map(String)});
  else if(c === 'tell' && bot(G, 'c') && G.n1 && !G.a1 && !G.tell && G.until <= G.t && Array.isArray(x) && x.length === 4 && x.every(g => Number.isInteger(g) && g >= 0 && g < 9)){ G.tell = [x.slice(), G.t + 8]; note(G, 'c', 'heard'); }
  else if(c === 'help') help(G, k, x, y); }
function post(G, k, n, q){ const i = KEYS.indexOf(k); if(!(n === 0 && G.a1 || n === 1 && G.a2) || G.board.some(b => b.w === k && b.n === n)) return; const s = GEN.LIB(i).find(c => JSON.stringify(c) === JSON.stringify(q)); if(!s) return; G.board.push({w:k, n, q:s, chk:''}); note(G, k, 'post'); }

/* ---------- 請海關支援：同一步卡 90 秒，隊友就能請系統做那一件本分。說的一定是真的。不能拿來做自己的事 ---------- */
const HELP = {n1:[['saw', 'c'], ['book', 't'], ['book', 'i'], ['book', 'c']], a1:[['signs', 't'], ['press1', 'c']], n2:[['second', 't']], a2:[['belt', 'c'], ['colors', 't'], ['press2', 'i']], it:[['clips', 'c'], ['four', 't']]};
const helps = (G, k, t = G.t) => G.phase !== 'play' ? [] : [...(t - G.st > TAKE ? HELP[G.sn] || [] : []).filter(([key, w]) => w !== k && !bot(G, w) && !G.did['x' + key + w]), ...(bot(G, 'i') || k === 'i' ? [] : [...Object.keys(G.need).filter(s => t - G.need[s][1] > TAKE).map(s => ['scan', 'i', +s]), ...Object.keys(G.look).filter(i => !(G.met[i] & SHAPE) && t - G.look[i] > TAKE).map(i => ['man', 'i', +i])])];
const WORDS = {saw:G => ({thing:sayOf(G.pl.n1)}), signs:G => ({g:G.k.l1.code}), second:G => ({room:roomOf(G.pl.n2), thing:sayOf(G.pl.n2)}), belt:G => ({c:G.k.l2.belt}), colors:G => ({p:G.k.l2.paper, back:G.k.l2.back}), clips:G => ({s:G.pl.clips}), four:G => ({r:G.pl.maybe})};
function help(G, k, key, y){ const h = helps(G, k).find(q => q[0] === key && (key === 'book' ? q[1] === y : q[2] === undefined || q[2] === y)); if(!h) return; if(key === 'scan') return reveal(G, 'x', y); if(key === 'man') return look(G, 'x', y); G.did['x' + key + h[1]] = 1; if(key === 'book') note(G, 'x', 'xbook', {k:y, r:G.book[y]}); else if(key[0] === 'p'){ G.until = 0; const n = +key[5]; code(G, 'x', n, G.k['l' + n].code); } else note(G, 'x', key, WORDS[key](G)); }

/* ---------- 抓人：先找到違禁品，揮到旅客，再有一位隊友同意 ---------- */
const grabNo = (G, k, i, t = G.t) => !G.it ? 'early' : caught(G).includes(i) ? 'done' : G.run ? G.run[0] === i ? '' : 'busy' : G.fled.some(f => f[0] === i) ? '' : G.ask ? 'busy' : G.no[k] > t ? 'wait' : '';
function grab(G, k, i){ if(!(i >= 0 && i < 5) || grabNo(G, k, i)) return; if(G.run || G.fled.some(f => f[0] === i)) return LIVE.chase(G, k, i); G.ask = {by:k, i:i | 0, at:G.t, no:[], why:''}; note(G, k, 'grab', {i:i | 0}); }
function answer(G, k, yes, why = ''){ const a = G.ask; if(!a || a.no.includes(k)) return; if(yes){ G.ask = null; if(G.c.bad.includes(a.i)) return LIVE.run(G, a.i, a.by, k); G.got.push([a.i, a.by, k, a.by]); note(G, a.by, 'wrong', {i:a.i, y:k}); return end(G, 'miss'); } else { a.no.push(k); if(why) a.why = why; if(a.no.length > 1) refuse(G); } }
// 真的是犯人就會逃跑（live.js），追上了才叫這裡
LIVE.env.arrest = (G, i, by, yes, who) => { G.got.push([i, by, yes, who]); note(G, who, 'got', {i, y:yes}); if(G.got.length > 1){ LIVE.free(G); ITEMS.free(G); G.phase = 'acc'; G.at = G.t; } };
function refuse(G){ const a = G.ask; G.ask = null; G.no[a.by] = G.t + AGAIN; note(G, a.by, 'refuse', {i:a.i, w:a.why}); }
// 電腦（和代答的系統）要不要同意。回傳 [同意嗎, 不同意的原因]
function agree(G, k, spy){ const a = G.ask, n = [0, 1].filter(n => G['a' + (n + 1)]), posted = w => n.every(q => G.board.some(b => b.w === w && b.n === q)); if(!posted(a.by) || !n.length) return [0, 'post']; if(G.t < G.itAt + 60 && KEYS.some(w => w !== k && !posted(w))) return [0, 'post'];
  if(spy) return G.c.bad.includes(a.i) ? [0, 'sure'] : [1]; let E = think(G, k); if(E.length > 1 && !G.left){ const w = 's' + (k || 'x'); if(!E.some(e => e[0] === G.bt[w])) G.bt[w] = one(E)[0]; E = E.filter(e => e[0] === G.bt[w]); }
  // 大家都貼完、複查也用完，那種說法還剩好幾份名單：也挑一份相信到底，不然永遠抓不了人
  if(E.length === 1 && E[0][1].length > 1 && !G.left && G.board.length === 6){ const w = 'p' + (k || 'x'); if(!E[0][1].includes(G.bt[w])) G.bt[w] = one(E[0][1]); E = [[E[0][0], [G.bt[w]]]]; }
  return E.length && E.every(e => e[1].length && e[1].every(p => p.split(',').includes(String(a.i)))) ? [1] : [0, 'sure']; }
function askTick(G){ const a = G.ask; if(!a) return; for(const k of G.bots) if(G.ask === a && k !== a.by && !a.no.includes(k) && G.t > a.at + 4 + KEYS.indexOf(k)) answer(G, k, ...agree(G, k, G.spy === k)); if(G.ask !== a || G.t < a.at + ASK) return;
  // 在線上但連續兩次都沒回答的人，由系統照老實電腦的想法代答
  for(const k of KEYS) if(G.ask === a && k !== a.by && !a.no.includes(k) && !bot(G, k)){ if(G.idle[k]++) answer(G, k, ...agree(G, '', false)); } if(G.ask === a) refuse(G); }
function judge(G, force){ const a = Object.values(G.acc); if(a.length < 3 && !force) return; const pick = [...KEYS, 'none'].find(x => a.filter(y => y === x).length >= 2); G.pick = pick || ''; end(G, pick === (G.spy || 'none') ? 'full' : 'flee'); }

/* ---------- 電腦 ----------
   只做自己的本分，只說看到什麼，不說答案。不會自己翻東西找線索，也不會自己揮人。
   電腦也可能抽到內鬼（預設）：只在線索板貼一條假的，抓人時反過來 */
const once = (G, tag, wait) => { if(G.bt[tag] === undefined) G.bt[tag] = Math.round(G.t + wait); if(G.bt[tag] < 0 || G.t < G.bt[tag]) return false; G.bt[tag] = -1; return true; };
// 貼出來的線索對得起來嗎？對不起來就想「如果某人說謊」，回傳每種說得通的情況
function think(G, k){ const all = G.board.map(b => ({...b})).filter(b => b.chk !== 'f'); for(const n of [0, 1]) if(k && G['a' + (n + 1)] && !all.some(b => b.w === k && b.n === n)) all.push({w:k, n, q:G.c.say[k][n]}); const L = w => GEN.remain(G.c.people, all.filter(b => b.w !== w).map(b => b.q)).map(p => p.join()), caught = G.board.find(b => b.chk === 'f' && b.w !== k); if(caught) return [[caught.w, L(caught.w)]]; const a = L('');
  return a.length ? [['none', a]] : KEYS.filter(w => w !== k).map(w => [w, L(w)]).filter(o => o[1].length); }
const goal = (G, j) => { if(j.safe) return [33.4, -21.6]; if(j.drop) return [-6.4, -1.4]; if(j.room){ const s = CAN.filter(k => roomOf(k) === j.room); return [6, 7].map(a => s.reduce((v, k) => v + SPOTS[k][a], 0)/s.length); } const s = j.man !== undefined ? TRAV[j.man] : j.spot; return [SPOTS[s][6], SPOTS[s][7]]; };
// 隊友請他做的事，排在他自己的工作前面
function job(G, j){ const n = G.jobs.findIndex(q => q.man !== undefined && !q.at); n < 0 ? G.jobs.push(j) : G.jobs.splice(n, 0, j); if(!j.drop && j.man === undefined) note(G, 'i', 'come'); }
// 探測器：打開保險櫃後，走進對的房間才有反應，最近的密封盒不管真假都會響
const near = (G, x, y, room) => !G.a2 || G.it ? -1 : room !== roomOf(G.pl.it) ? 0 : Math.min(...CAN.filter(k => k in G.box && roomOf(k) === room && !G.sc.includes(k)).map(k => Math.hypot(SPOTS[k][3] - x, SPOTS[k][4] - y))) <= 3 ? 5 : 4;
function inspector(G){ if(G.hold?.[0] === 'i' && !G.jobs.some(j => j.drop)) G.jobs.splice(G.jobs[0]?.at ? 1 : 0, 0, {drop:1}); let j = G.jobs[0]; if(!j){ const n = [0, 1, 2, 3, 4].find(n => !(G.met[n] & SHAPE)); if(n === undefined || G.t < 30 + 15*n) return; G.jobs.push(j = {man:n}); }
  if(!j.at){ const g = goal(G, j); j.at = Math.round((G.t + SCAN + Math.min(25, Math.hypot(g[0] - G.ip[0], g[1] - G.ip[1])*1.35/3.5))*10)/10; G.ip = g.map(v => Math.round(v*10)/10); return; } if(G.t < j.at) return; G.jobs.shift();
  if(j.drop) drop(G, 'i'); else if(j.safe) code(G, 'i', 2, j.safe.map(c => G.k.l2.paper.find(p => p[0] === c)?.[1] ?? 0)); else if(j.man !== undefined) look(G, 'i', j.man); else if(j.spot !== undefined) reveal(G, 'i', j.spot); else { const n = near(G, 1e3, 0, j.room); if(n >= 0) note(G, 'i', 'bars', {room:j.room, n, s:n ? CAN.filter(k => k in G.box && roomOf(k) === j.room && !G.sc.includes(k)) : []}); } }
function robot(G, k){ const spy = G.spy === k, say = key => { if(!G.did[key]){ G.did[key] = 1; note(G, k, key, WORDS[key](G)); } };
  if(once(G, k + 'b', {t:4, i:2, c:6}[k])) note(G, k, 'book', {r:G.book[k]});
  if(k === 'c'){ if(!G.n1 && once(G, 'c1', 12)) say('saw'); if(G.a1 && !G.a2 && once(G, 'c2', 14)) say('belt'); if(G.a2 && !G.it && once(G, 'c3', 14)) say('clips'); if(G.tell && G.t >= G.tell[1]){ const a = G.tell[0]; G.tell = null; code(G, 'c', 1, a); } if(bot(G, 't') && G.n1 === 2 && !G.a1 && once(G, 'c4', 22)) code(G, 'c', 1, G.k.l1.code); }
  if(k === 't'){ if(G.n1 === 2 && !G.a1 && once(G, 't1', 10)){ apply(G, 't', ['read']); say('signs'); } if(G.a1 && !G.a2 && !G.n2 && once(G, 't2', 8)) say('second'); if(G.n2 === 2 && !G.a2 && once(G, 't3', 10)){ apply(G, 't', ['read']); say('colors'); } if(G.a2 && !G.it && once(G, 't4', 8)) say('four'); }
  if(k === 'i') inspector(G);
  for(const n of [0, 1]) if(G['a' + (n + 1)] && once(G, k + 'p' + n, 15 + 5*KEYS.indexOf(k))) post(G, k, n, spy && n ? one(GEN.LIB(KEYS.indexOf(k)).filter(q => !truth(G, q) && GEN.remain(G.c.people, [G.c.say[k][0], q]).length)) || G.c.say[k][1] : G.c.say[k][n]); }

/* 每 0.1 秒左右叫一次。有重要的改變就回傳 true，房主馬上送給大家 */
const mark = G => JSON.stringify([G.sn, G.ln, G.phase, G.ask, G.acc, G.board.length, G.jobs, G.sc.length, G.scan, G.w, G.own, G.stuf, G.dr, G.bk, G.dk, G.mt.length, G.run, G.fled, G.gf, G.inv, G.fl.length, G.fn, G.slip, G.fx]);
function tick(G, dt){ if(G.phase === 'end') return false; const was = mark(G); G.t += dt;
  if(G.phase === 'acc'){ for(const k of G.bots) if(!G.acc[k] && G.t > G.at + 4){ const o = think(G, k), w = G.bt['s' + k], e = o.find(q => q[0] === w) || o[0] && one(o); G.acc[k] = G.spy === k ? one(KEYS.filter(q => q !== k)) : e ? e[0] : 'none'; } judge(G, G.t > G.at + 60); }
  else if(G.t >= LIMIT) end(G, 'time');
  else { LIVE.tick(G, dt); ITEMS.tick(G); for(const k of G.bots) if(!G.stuf[k] && !LIVE.holder(G, k)) robot(G, k); if(G.scan && G.t >= G.scan[1]){ const s = G.scan[0]; G.scan = null; reveal(G, 'i', s); } if(G.hold && G.t > G.hold[1] + CARRY) drop(G, 'x', 'auto'); askTick(G); if(G.phase === 'play'){ const s = step(G); if(s !== G.sn){ G.sn = s; G.st = G.t; } } }
  return was !== mark(G); }
// 有人離開：電腦接手。內鬼離開就變成沒有內鬼的一局，好人離開就多一次複查
function leftGame(G, k){ if(G.phase === 'end') return; LIVE.apply(G, k, 'let'); const h = LIVE.holder(G, k); if(h) LIVE.apply(G, h, 'let'); delete G.stuf[k]; delete G.slip[k]; G.inv[k] = ''; if(!G.bots.includes(k)) G.bots.push(k); if(k === 'i') for(const s in G.need) if(G.need[s][2]) job(G, {spot:+s}); if(G.spy === k){ G.spy = ''; G.gone = 'spy'; note(G, k, 'spygone'); } else { G.left++; note(G, k, 'gone'); } }

/* ---------- 雷包：比哪一種失誤害大家多等最久。內鬼不列入，他的失誤另外列。打隊友只列次數 ---------- */
function blame(G){ const by = f => KEYS.filter(k => k !== G.spy && f(k)), c1 = G.codes.filter(c => c[0] === 1).length, c2 = G.codes.filter(c => c[0] === 2).length;
  const kinds = [...KEYS.filter(k => G.miss[k]).map(k => ({key:'miss', who:by(q => q === k), sec:G.miss[k]*EMPTY, n:G.miss[k], spy:k === G.spy})), {key:'code1', who:by(k => k !== 'i'), sec:c1*WAIT, n:c1}, {key:'code2', who:by(() => 1), sec:c2*WAIT, n:c2}, {key:'slow', who:by(k => k === 't'), sec:G.slow, n:G.slow, spy:G.spy === 't'}].filter(x => x.sec), fair = kinds.filter(x => x.who.length), most = Math.max(0, ...fair.map(x => x.sec)), top = fair.filter(x => x.sec === most);
  // 最會搞人：用道具整到隊友，加上把隊友塞進行李箱
  const pranks = KEYS.map(k => [k, G.pk[k] + Object.entries(G.sf[k] || {}).reduce((s, [w, n]) => s + (w === 'n' ? 0 : n), 0)]), best = Math.max(...pranks.map(p => p[1]));
  return {items:KEYS.filter(k => G.pk[k]).map(k => [k, G.pk[k]]), joker:best ? pranks.filter(p => p[1] === best).map(p => p[0]) : [], jokes:best, kinds, top, worst:[...new Set(top.flatMap(x => x.who))], hits:KEYS.flatMap(k => Object.entries(G.hits[k] || {}).map(([w, n]) => [k, w, n])), stuffs:KEYS.flatMap(k => Object.entries(G.sf[k] || {}).map(([w, n]) => [k, w, n]))}; }
/* 公開版第一次更新以前（v 2）的存檔：線索、進度都留著，補上走動的旅客、空箱和道具就能接著玩。補不了就回傳 false，開新的一局 */
function fix(G){ try { return lift(G); } catch { return false; } }
function lift(G){ if(G.v !== 2 || !G.pl || !G.box) return false; const big = SPOTS.findIndex(s => /巨大/.test(s[0])), seen = [...new Set(KEYS.flatMap(k => G.op[k]))]; G.pl.clips = G.pl.clips.map(k => TRAV.includes(k) ? big : k);
  const L = LIVE.make(G.pl, G.box); L.mt = LIVE.more(L.mt.filter(k => !seen.includes(k)), G.pl, G.box, seen); for(const w of L.w) w[3] += G.t; L.sa += G.t; for(const o of [L.ev, L.tl]) for(const k of o === L.ev ? ['d', 'p'] : ['dt', 'pt']) o[k] += G.t;
  Object.assign(G, L, ITEMS.make(G.pl, G.box, L.mt)); for(const g of G.got) g[3] ??= g[1]; G.v = V; return true; }
return {V, LIVE, ITEMS, make, fix, tick, apply:(G, k, c) => apply(G, k, c), left:leftGame, step, can, helps, grabNo, agree, near, goal, blame, truth, think, caught, time:left, STEPS, LIMIT, WAIT, EMPTY, SCAN, TAKE, CARRY, ASK, AGAIN, COST, CHECKS, KEYS, SHAPE, BIT};
};
