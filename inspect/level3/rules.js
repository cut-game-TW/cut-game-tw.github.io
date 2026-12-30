/* 第三關三人版的規則。只有房主的電腦在算，其他人只看結果。抓人、內鬼、線索板在 ../multi/court.js
   A：GEN（gen.js）、SPOTS CAN TRAV RACK（places.js）、decoys 假東西有幾種
   k 是角色：t 翻譯官、i 安檢員、c 監控員、x 海關支援（系統）。技能永遠不外借
   三個人都能：走路、打開東西、看旅客的行李箱、抄時刻表、看牆上的記號、打人、抓人 */
self.makeRules = A => {
const {GEN, SPOTS, CAN, TRAV, RACK, decoys} = A, V = 32, LIMIT = 2100, C = makeCourt({GEN, LIMIT}), {KEYS, note, bot, once} = C;
const WAIT = 20, EMPTY = 10, SCAN = 3, TAKE = 90, CYCLE = 80, DARK = 25, FIRST = 30;   // 按錯停幾秒、打開空的等幾秒、掃描幾秒、卡多久能請海關支援、過山洞多久一輪、暗幾秒、接好第二盤後幾秒第一次進山洞
const BIT = {t:1, i:2, c:4}, SHAPE = 8, full = w => !w.includes(-1);
// 道具和緊急煞車：ride.js 和 ../multi/fun/things.js。道具只藏在沒有密封盒的東西裡，旅客的行李和座位上方的行李都沒有
const F = makeRide({n:SPOTS.length, sight:A.sight, pack:'pbshwclpshpb', can:(G, k, s) => G.op[k].includes(s) && !(s in G.box), spots:G => CAN.filter(s => !(s in G.box))});
/* 出題。w 兩個電路盤；tk 票 [站, 時間]、late 晚幾分、fakes 假票；tun 記號 [左, 右] 四節、book 記號變數字、side 哪邊是真的
   prize 兩張假票的行李：slip 寄物單、more 多一次複查。box 密封盒 {地方:-1 保險絲 或第幾種假東西} */
function make(seats){ const w = [GEN.makeWire(4, 0), GEN.makeWire(4, 1)].map(({lamps, to, rules}) => ({lamps, to, rules})), t = GEN.makeTickets(), u = GEN.makeTunnel(), b = GEN.makeBoxes(SPOTS, CAN, decoys), box = {}, each = f => ({t:f(), i:f(), c:f()}); for(const k in b.box) box[k] = b.box[k] === 'fuse' ? -1 : b.box[k];
  return F.make({v:V, ...C.start(seats), sn:'w0', w, tk:{late:t.late, tickets:t.tickets.map(q => [q.station, q.time]), fakes:t.fakes}, tun:{book:u.book, side:u.side === '左' ? 0 : 1, marks:u.marks.map(m => [m['左'], m['右']])}, prize:C.mix(['slip', 'more']), box, hide:b.fuse,
    power:[1, 0], test:-1, fuse:0, wire:[[-1, -1, -1, -1], [-1, -1, -1, -1]], wired:0, tix:[], rack:[], slip:0, rd:0, tb:0, lam:[0, 0, 0, 0], sh:0, wait:{w:0, bag:0, safe:0}, bad:{w:0, safe:0, t:0, i:0, c:0},
    op:each(() => []), mess:each(() => 0), miss:each(() => 0), need:{}, sc:[], scan:null, met:[0, 0, 0, 0, 0], did:{}, jobs:[], ip:[-69, 0], tt:CYCLE - FIRST}); }
const step = G => !G.a1 ? 'w0' : !G.fuse ? G.slip ? 'fz' : 'tk' : !G.a2 ? 'w1' : !G.it ? 'it' : 'who', codeOf = G => G.tun.marks.map(m => G.tun.book[m[G.tun.side]]), night = (G, tt = G.tt) => !!G.a2 && tt % CYCLE >= CYCLE - DARK;
const live = (G, n) => n ? G.test >= 0 : !!G.power[0], ready = (G, n) => !G['a' + (n + 1)] && (n ? G.a1 && G.fuse === 2 : true);   // 有電嗎、這一盤現在能不能接
// 看得懂的證據：站名（翻譯官、電腦或支援）和晚點（監控員、電腦或支援）都有了，列車長才准開座位的行李
const knows = (G, id) => !!(G.did[id] || G.did['x' + id] || G.did['w' + id]), proof = G => (G.rd || knows(G, 'stops')) && knows(G, 'late');

/* ---------- 打開東西 ---------- */
function open(G, k, s){ if(!SPOTS[s]) return; const i = TRAV.indexOf(s), r = RACK.indexOf(s); if(i >= 0){ G.met[i] |= BIT[k]; return; }
  if(r >= 0){ if(G.rack.includes(r)) return; if(!G.a1 || !proof(G) || G.wait.bag > G.t) return; const f = G.tk.fakes.indexOf(r); if(f < 0){ G.wait.bag = G.t + WAIT; G.bad[k]++; note(G, k, 'rackbad', {n:r}); return; } G.rack.push(r); if(G.prize[f] === 'slip') G.slip = 1; else G.left++; note(G, k, G.prize[f], {n:r}); return; }
  if(G.mess[k] > G.t || G.op[k].includes(s)){ if(k === 'i' && s in G.box && !G.sc.includes(s) && !G.scan) G.scan = [s, G.t + SCAN]; return; }
  G.op[k].push(s); if(s in G.box){ if(G.sc.includes(s)) return; if(k === 'i') G.scan = [s, G.t + SCAN]; else if(!G.need[s]){ G.need[s] = [k, Math.round(G.t), 0]; note(G, k, 'need', {s}); } return; } G.miss[k]++; G.mess[k] = G.t + EMPTY; }
// 看到密封盒裡面。保險絲一看到就全隊公告，所以內鬼不能說裡面沒東西
function reveal(G, k, s){ if(G.sc.includes(s)) return; G.sc.push(s); delete G.need[s]; const n = G.box[s]; if(n === -1){ G.fuse = 1; note(G, k, 'found.fuse', {s}); } else if(k === 'x' || bot(G, k)) note(G, k, 'inside', {s, n}); }

/* ---------- 機關 ---------- */
function power(G, k, n){ if(G['a' + (n + 1)] || n && !G.a1) return; G.test = -1; if(G.power[n]){ G.power[n] = 0; note(G, k, 'cut', {n}); return; } if(!ready(G, n) || !full(G.wire[n]) || G.wait.w > G.t) return;
  if(G.wire[n].every((p, i) => p === G.w[n].to[i])){ G.power[n] = 1; G['a' + (n + 1)] = 1; note(G, k, 'panel', {n}); } else { G.bad.w++; G.wait.w = G.t + WAIT; G.did.fail = n + G.wire[n].join(''); note(G, k, 'short', {n}); } }
function wire(G, n, a, p){ if(!ready(G, n) || live(G, n)) return false; const w = G.wire[n], b = w.indexOf(p); if(b >= 0) w[b] = -1; w[a] = p; G.wired = Math.round(G.t); return true; }
function install(G, k){ if(G.fuse !== 1) return; G.fuse = 2; G.power[1] = 0; note(G, k, 'fusein'); }
function safe(G, k, a){ if(G.it || !G.a2 || G.wait.safe > G.t || !Array.isArray(a) || a.length !== 4) return; if(a.map(Number).join() === codeOf(G).join()){ G.it = 1; G.itAt = G.t; note(G, k, 'found.it'); } else { G.bad.safe++; G.wait.safe = G.t + WAIT; note(G, k, 'safebad'); } }
function shade(G, k){ if(!G.it || G.sh) return; G.sh = 1; G.met = G.met.map(m => m | SHAPE); note(G, k, 'shade', {h:G.c.people.map(p => p[2])}); }

const four = (a, n) => Array.isArray(a) && a.length === 4 && a.every(p => Number.isInteger(p) && p >= 0 && p < n), int = (x, n) => Number.isInteger(x) && x >= 0 && x < n;
function apply(G, k, q){ if(F.apply(G, k, q)) return; const t0 = G.t, did = C.apply(G, k, q); if(G.t !== t0) F.jump(G, G.t - t0); if(did) return; const [c, x, y, z] = q;
  if(c === 'open') open(G, k, x);
  else if(c === 'read' && k === 't') G.rd = 1;                                  // 翻譯官看了書桌上的三本書
  else if(c === 'slip' && k === 't' && G.slip) G.did.wslip = 1;
  else if(c === 'times') G.tb |= BIT[k];                                        // 抄了時刻表，每個人自己記
  else if(c === 'late' && k === 'c') G.did.wlate = 1;                           // 監控員看了電報、看到畫面 8 的箭頭
  else if(c === 'side' && k === 'c' && night(G)) G.did.wside = 1;
  else if(c === 'shade' && k === 'c') shade(G, k);
  else if(c === 'power' && k === 'c' && int(x, 2)) power(G, k, x);
  else if(c === 'test' && (k === 'c' || bot(G, 'c')) && G.fuse === 2 && !G.a2 && (x === -1 || int(x, 4))) G.test = G.test === x ? -1 : x;
  else if(c === 'lamp' && int(x, 4) && G.test === x) G.lam[x] |= BIT[k];
  else if(c === 'wire' && k === 'i' && int(x, 2) && int(y, 4) && int(z, 4)) wire(G, x, y, z);
  else if(c === 'fuse' && k === 'i') install(G, k);
  else if(c === 'ticket' && k === 'i' && G.a1 && int(x, 8)){ if(!G.tix.includes(x)) G.tix.push(x); }
  else if(c === 'safe'){ if(k === 'i') safe(G, k, x); else if(bot(G, 'i') && G.a2 && !G.it && four(x, 10) && !G.jobs.some(j => j.safe)) job(G, {safe:x}); }
  else if(c === 'wires' && bot(G, 'i') && int(x, 2) && ready(G, x) && four(y, 4) && new Set(y).size === 4 && !G.jobs.some(j => j.to)) job(G, {wire:x, to:y});
  else if(c === 'call' && G.need[x] && k !== 'i'){ const n = G.need[x]; if(!n[2]){ n[2] = 1; if(bot(G, 'i')) job(G, {spot:x}); else note(G, k, 'call', {s:x}); } }
  else if(c === 'help') help(G, k, x, y); }

/* ---------- 請海關支援：同一步卡 90 秒，隊友就能請系統做那一件本分。說的一定是真的。不能拿來做自己的事 ---------- */
const HELP = {w0:[['cut', 'c'], ['book0', 't'], ['wire', 'i'], ['on', 'c']], tk:[['tix', 'i'], ['stops', 't'], ['late', 'c']], fz:[['slip', 't']], w1:[['fuse', 'i'], ['lamps', 'c'], ['book1', 't'], ['cut', 'c'], ['wire', 'i'], ['on', 'c']], it:[['side', 'c'], ['signs', 't'], ['safe', 'i']], who:[['shade', 'c']]}, SAYS = ['book0', 'book1', 'tix', 'stops', 'late', 'slip', 'lamps', 'side', 'signs'];
const can = (G, key, t) => { const n = G.a1 ? 1 : 0; return SAYS.includes(key) ? !G.did['x' + key] && (key !== 'lamps' || G.fuse === 2) : key === 'cut' ? live(G, n) : key === 'wire' ? ready(G, n) && !live(G, n) && G.wire[n].some((p, i) => p !== G.w[n].to[i]) : key === 'on' ? ready(G, n) && !live(G, n) && full(G.wire[n]) && G.wait.w <= t : key === 'fuse' ? G.fuse === 1 : key === 'safe' ? G.wait.safe <= t : key === 'shade' ? !G.sh : true; };
const helps = (G, k, t = G.t) => G.phase !== 'play' ? [] : [...(t - G.st > TAKE ? HELP[G.sn] || [] : []).filter(([key, w]) => w !== k && !bot(G, w) && can(G, key, t)), ...(bot(G, 'i') || k === 'i' ? [] : Object.keys(G.need).filter(s => t - G.need[s][1] > TAKE).map(s => ['scan', 'i', +s]))];
const WORDS = {book0:() => ({}), book1:() => ({}), tix:() => ({}), stops:() => ({}), late:G => ({l:G.tk.late}), slip:G => ({car:G.hide.car, side:G.hide.side}), lamps:G => ({c:G.w[1].lamps}), side:G => ({s:G.tun.side}), signs:() => ({})};
function help(G, k, key, y){ const h = helps(G, k).find(q => q[0] === key && (q[2] === undefined || q[2] === y)); if(!h) return; const n = G.a1 ? 1 : 0; if(key === 'scan') return reveal(G, 'x', y); if(key === 'shade') return shade(G, 'x'); if(key === 'fuse') return install(G, 'x'); if(key === 'safe') return safe(G, 'x', codeOf(G)); if(key === 'on') return power(G, 'x', n);
  if(key === 'cut'){ G.test = -1; if(!n) G.power[0] = 0; return note(G, 'x', 'cut', {n}); } if(key === 'wire'){ G.wire[n] = G.w[n].to.slice(); G.wired = Math.round(G.t); return note(G, 'x', 'wired', {n}); }
  G.did['x' + key] = 1; if(key === 'tix') G.tix = [0, 1, 2, 3, 4, 5, 6, 7]; note(G, 'x', key, WORDS[key](G)); }

/* ---------- 電腦：只做自己的本分，只說看到什麼，不說答案。不會自己翻東西，也不會自己揮人 ---------- */
const goal = (G, j) => j.to ? [j.wire ? -21.75 : -41.75, 1.15] : j.fuse ? [-21.75, 1.15] : j.safe ? [51, -.75] : j.tix ? [-31.3, 0] : [SPOTS[j.spot][3], SPOTS[j.spot][4]];
function job(G, j){ const n = G.jobs.findIndex(q => q.tix && !q.at); n < 0 ? G.jobs.push(j) : G.jobs.splice(n, 0, j); if(!j.tix && !j.fuse) note(G, 'i', 'come'); }
function inspector(G){ if(G.fuse === 1 && !G.jobs.some(j => j.fuse)) G.jobs.splice(G.jobs[0]?.at ? 1 : 0, 0, {fuse:1}); if(G.sn === 'tk' && G.tix.length < 8 && !G.jobs.some(j => j.tix)) G.jobs.push({tix:1});
  if(G.fuse === 2 && !G.a2){ if(bot(G, 'c')){ if(!G.did.lamps && once(G, 'i3', 12)){ G.did.lamps = 1; note(G, 'i', 'lamps', WORDS.lamps(G)); } } else if(G.test >= 0 && !(G.lam[G.test] & 2)){ if(G.bt.lp !== G.test){ G.bt.lp = G.test; G.bt.lt = Math.round(G.t + 3); } else if(G.t > G.bt.lt){ G.lam[G.test] |= 2; G.did.lamp = 1; note(G, 'i', 'lamp', {n:G.test, c:G.w[1].lamps[G.test]}); G.bt.lp = -1; } } }
  const j = G.jobs[0]; if(!j) return; if(!j.at){ const g = goal(G, j); j.at = Math.round((G.t + SCAN + Math.min(25, Math.hypot(g[0] - G.ip[0], g[1] - G.ip[1])*1.1/3.5) + (j.tix ? 12 : 0))*10)/10; G.ip = g; return; } if(G.t < j.at) return;
  if(j.to){ if(!ready(G, j.wire)) return void G.jobs.shift(); if(live(G, j.wire)){ if(!j.stop){ j.stop = 1; note(G, 'i', 'livewire', {n:j.wire}); } return; } G.wire[j.wire] = j.to.slice(); G.wired = Math.round(G.t); note(G, 'i', 'wired', {n:j.wire}); }
  else if(j.safe){ if(G.wait.safe > G.t) return; safe(G, 'i', j.safe); } else if(j.fuse) install(G, 'i'); else if(j.tix){ G.tix = [0, 1, 2, 3, 4, 5, 6, 7]; G.did.tix = 1; note(G, 'i', 'tix'); } else reveal(G, 'i', j.spot); G.jobs.shift(); }
function monitor(G, say){ const n = G.a1 ? 1 : 0; if(G.power[0] && !G.a1 && once(G, 'c0', 6)) power(G, 'c', 0); if(ready(G, n) && full(G.wire[n]) && !(n ? 0 : G.power[0]) && G.t > G.wired + 4 && G.wait.w <= G.t && G.did.fail !== n + G.wire[n].join('')) power(G, 'c', n);
  if(G.sn === 'tk' && once(G, 'c1', 12)) say('late'); if(night(G) && !G.it && once(G, 'c2', 4)) say('side'); if(G.it && !G.sh && once(G, 'c3', 12)) shade(G, 'c'); }
function robot(G, k){ const say = key => { if(!G.did[key]){ G.did[key] = 1; note(G, k, key, WORDS[key](G)); } };
  if(k === 't'){ if(G.sn === 'w0' && once(G, 't0', 8)) say('book0'); if(G.sn === 'tk' && once(G, 't1', 8)) say('stops'); if(G.slip && !G.fuse && once(G, 't2', 8)) say('slip'); if(G.fuse === 2 && !G.a2 && once(G, 't3', 8)) say('book1'); if(G.a2 && !G.it && once(G, 't4', 10)) say('signs'); }
  if(k === 'c') monitor(G, say); if(k === 'i') inspector(G); C.botPost(G, k); }

/* 每 0.1 秒左右叫一次。有重要的改變就回傳 true，房主馬上送給大家 */
const mark = G => JSON.stringify([G.sn, G.ln, G.phase, G.ask, G.acc, G.board.length, G.jobs, G.sc.length, G.scan, G.power, G.test, G.wire, G.slip, G.fx, G.inv, G.fl.length, G.us.length, G.brk]);
function tick(G, dt){ if(G.phase === 'end') return false; const was = mark(G); G.t += dt; F.tick(G, dt); if(G.phase === 'acc') C.accTick(G); else if(G.t >= LIMIT) C.end(G, 'time');
  else { if(G.a2) G.tt = (G.tt + dt) % CYCLE; for(const k of G.bots) if(F.pace(G, k)) robot(G, k); if(G.scan && G.t >= G.scan[1]){ const s = G.scan[0]; G.scan = null; reveal(G, 'i', s); } C.askTick(G); if(G.phase === 'play'){ const s = step(G); if(s !== G.sn){ G.sn = s; G.st = G.t; } } } return was !== mark(G); }
function left(G, k){ if(!C.left(G, k)) return; if(k === 'i') for(const s in G.need) if(G.need[s][2]) job(G, {spot:+s}); }
// 12 月 30 日以前的存檔沒有道具：補上就能接著玩
const fix = G => { if(G.v === 31) G.v = V; if(G.v !== V) return null; return F.fix(G); };
const blame = G => ({joker:F.TH.joker(G), ...C.blame(G, [...KEYS.map(k => ({key:'miss', who:[k], sec:G.miss[k]*EMPTY, n:G.miss[k]})), ...KEYS.map(k => ({key:'rack', who:[k], sec:G.bad[k]*WAIT, n:G.bad[k]})), {key:'short', who:['t', 'i'], sec:G.bad.w*WAIT, n:G.bad.w}, {key:'safe', who:KEYS, sec:G.bad.safe*WAIT, n:G.bad.safe}])});
return {...C, V, LEVEL:3, F, fix, make, tick, apply, left, step, helps, goal, blame, night, live, ready, proof, knows, codeOf, time:G => Math.max(0, LIMIT - G.t), LIMIT, WAIT, EMPTY, SCAN, TAKE, CYCLE, DARK, SHAPE, BIT};
};
