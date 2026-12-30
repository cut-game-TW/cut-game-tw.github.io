/* 第一關多人版的新玩法（2026-12-30，試玩版）：旅客走動、犯人換行李、停電和廣播、把隊友塞進行李箱。
   只有規則，沒有畫面。房主的電腦在算，所有狀態都放在 G 裡，所以會自動存檔、換房主也接得上。畫面在 lively.js
   A 多給這些：STOPS 旅客會站的地方 [x, y, 面向]、route(a, b) 兩個地方中間的路 {len, at(d) → [x, y, 面向]}、LIVE_ENV.eyes(G) 每個玩家在哪裡看哪裡、sight(ax, ay, bx, by) 中間有沒有牆
   人和行李分開記：線索和手冊說的永遠是「行李 i」和「登記的主人 i 號旅客」，換行李只改 own（行李 i 現在誰拿著），所以紀錄不會互相矛盾
   G.w    五位旅客 [從哪一站, 到哪一站, 走了幾公尺, 那時候是幾秒, 在不在走, 幾秒以前不再停下來等人]。站著時兩站一樣，第四個數字是幾秒要出發
   G.own  行李 i 現在在幾號手上；G.sw 換過的 [幾秒, 犯人, 旅客]；G.sp 每個人親眼看到哪幾件換了主人（位元）；G.pn 正打算換的 [犯人, 旅客, 站, 幾秒放棄, 從幾秒開始沒人看]
   G.dk   停電到幾秒；G.tl 內鬼還能用幾次和幾秒以後能再用；G.ev 機場自己的停電和廣播排在幾秒；G.pa 最近一次廣播 [第幾次, 幾秒, 哪一種, 幾號, 房間]
   塞人的代號：t i c 是玩家，s0 到 s4 是五位旅客，w0 到 w8 是路人。旅客被塞時行李留在原地，照樣查得到
   G.lag  路人被塞過幾秒，行程往後延
   G.dr   抓在手上的 {誰抓的:[抓著誰, 從幾秒, 幾秒掙脫]}，旅客、路人和隊友都能抓。真人隊友最多 MATE 秒，電腦隊友 MATEBOT 秒，狂按會更快，放開後 SAFE 秒內不能再被抓或被塞；G.bk 被放開或從箱子出來以後走回原位的 {誰:[x, y, 幾秒開始走, 每秒幾公尺（0 是站著不動，已經被抓到的犯人）]}
   人被抓走時行李留在原地，照樣查得到
   G.mt   開著的空行李箱；G.stuf 誰被塞著 {誰:[哪個箱子, 誰塞的, 幾秒出來, 幾秒進去]}；G.im 幾秒以前不能再被塞；G.sf 誰塞過誰幾次；G.gr 電腦隊友記得是誰塞他 */
/* 逃跑：找到違禁品、揮到旅客、隊友同意都照舊。抓對了，犯人才拔腿就跑，追上才算抓到
   G.run  正在逃的 [幾號, 誰動手, 誰同意, 從幾秒開始, 現在每秒幾公尺, 幾秒以前不再改主意]；G.fled 跟丟的 [幾號, 誰動手, 誰同意, 逃過幾次]，再揮到他就再追一次，不用再問 */
self.makeLive = A => {
const {SPOTS, TRAV, CAN, STOPS, PAIR, route, sight, mix, roomOf} = A, KEYS = ['t', 'i', 'c'], any = a => a[Math.random()*a.length | 0], rnd = (a, b) => a + Math.random()*(b - a), r1 = v => Math.round(v*10)/10;
const PACE = 1.25, STAY = [22, 50], NEAR = 1.8, WAIT = 8, SEE = 12, SEEDARK = 3, CONE = 1.13, CALM = 2, SWAPS = 2;   // 走路每秒幾公尺、站多久、玩家多近會停下來、最多等幾秒、多遠算看著、停電時多遠、視線左右幾弧度、沒人看著幾秒才換、一局最多換幾次
const DARK = 15, DARKS = 3, DARKGAP = 90, PAS = 4, PAGAP = 45, WRONG = .25;   // 停電幾秒、內鬼能關幾次、隔多久、假廣播幾次、隔多久、機場自己報錯的機率
const STUFF = 5, KICK = .25, LEAST = 1.2, SAFE = 5, BY = 1.9, ARM = 2.4;   // 關幾秒、掙扎一下少幾秒、最少關幾秒、出來、掙脫或被放開後幾秒不能再抓或塞（每個人都一樣）、隊友離箱子多近、離隊友多近
const HOLD = 15, MATE = 8, MATEBOT = 12, LIGHT = .85, PULL = .15, MATEMIN = 2, CASEBY = 2.4, HEAVY = .7, BACK = 1.7, DASH = 3.6;   // 抓在手上：幾秒後掙脫、真人隊友幾秒後掙脫、電腦隊友幾秒後掙脫、抓著隊友時走路剩幾倍、隊友掙扎一下少幾秒、隊友最少被抓幾秒、空箱多近能塞、抓著人時走路剩幾倍、被放開後走回去每秒幾公尺、犯人從別的地方跑回自己的行李每秒幾公尺
const FAST = 4.1, SLOW = 2, TIRED = 7, LONG = 40, GRACE = 1.6, TOUCH = .95, REACH = 4.5;   // 逃跑：一開始每秒幾公尺（玩家跑步是 4.8）、最慢多慢、幾秒後開始累、最多跑幾秒、一開始幾秒碰到不算、多近算追上、在自己的畫面上揮到或碰到時，房主看到的距離最多差多遠
const env = {items:null, spot:() => [0, 0, 0], eyes:() => [], npc:() => null, arrest:() => 0}, CASES = CAN.filter(k => SPOTS[k][1] === 'bag' && !/推車/.test(SPOTS[k][0]));
const caught = G => G.got.map(g => g[0]), note = (G, key, v) => { G.log.push([Math.round(G.t), 'x', key, v, ++G.ln]); };
function make(pl, box){ const mt = more([], pl, box);
  return {w:TRAV.map((_, i) => [i, i, 0, 20 + 14*i, 0, 0]), own:[0, 1, 2, 3, 4], sw:[], sp:{t:0, i:0, c:0}, pn:null, sa:Math.round(rnd(130, 190)), dk:0, tl:{d:DARKS, p:PAS, dt:30, pt:30}, ev:{d:Math.round(rnd(260, 700)), p:Math.round(rnd(100, 160))}, pa:null, mt, stuf:{}, im:{t:0, i:0, c:0}, sf:{}, gr:{}, run:null, fled:[], lag:{}, dr:{}, bk:{}}; }
// 一開始就開著的空箱：每一區至少一個，再多開兩個。第一張紙和密封盒的位置不會開
function more(mt, pl, box, but = []){ const free = mix(CASES.length).map(i => CASES[i]).filter(k => !(k in box) && k !== pl.n1 && !mt.includes(k) && !but.includes(k)), out = mt.slice(), extra = []; for(const k of free) if(!out.some(q => roomOf(q) === roomOf(k))) out.push(k); else extra.push(k); return mt.length ? out : out.concat(extra.slice(0, 2)); }
const empty = (G, s) => { if(CASES.includes(s) && !G.mt.includes(s)) G.mt.push(s); };

/* ---------- 旅客在哪裡 ---------- */
const gone = (G, i, t) => { const w = G.w[i]; return w[2] + (w[4] ? Math.max(0, t - w[3])*(G.run?.[0] === i ? G.run[4] : PACE) : 0); };
const base = (G, i, t = G.t) => { const [a, b] = G.w[i]; if(a === b) return STOPS[a]; const r = route(a, b); return r.at(Math.min(r.len, gone(G, i, t))); };
// 現在被抓著、塞著、或正走回原位的人在哪裡 [x, y, 面向]。都不是就回傳 null
const holder = (G, q) => { for(const k in G.dr) if(G.dr[k][0] === q) return k; return ''; }, off = (G, q) => !!(G.stuf[q] || G.bk?.[q] || holder(G, q));
// 抓在手上的人放在哪裡：平常在身前，前面是牆或桌子就換旁邊
const ANG = [0, .5, -.5, 1, -1, 1.6, -1.6, 2.3, -2.3, 3.1]; function front(e, mate){ const n = A.nav(), zs = mate ? [0, .3, .6, .9].map(a => Math.max(0, (e.z || 0) - a)) : [0]; for(const d of [.72, .55]) for(const a of ANG){ const y = (e.yaw || 0) + a, x1 = e.x - Math.sin(y)*d, y1 = e.y + Math.cos(y)*d; if(!sight(e.x, e.y, x1, y1)) continue; for(const z of zs){ const f = n.floor(x1, y1, z); if(f !== null && (mate ? Math.abs(f - z) < .36 : f < .3)) return [x1, y1, Math.atan2(e.x - x1, -(e.y - y1)), f]; } } return [e.x, e.y, 0, mate ? e.z || 0 : 0]; }   // 隊友會被抓著上下樓梯，所以要照著地板的高度
const lines = new Map(); function line(G, q){ const b = G.bk[q], [x, y] = q[0] === 's' ? base(G, +q[1]) : env.spot(G, q), key = [q, b[0], b[1], x.toFixed(1), y.toFixed(1)].join(); let l = lines.get(key); if(!l){ const p = A.nav().path([b[0], b[1], 0], [x, y, 0]); l = p ? airLine(p, [x, y, 0]) : {len:0}; if(lines.size > 40) lines.clear(); lines.set(key, l); } return l; }
function away(G, q, t = G.t){ const k = holder(G, q); if(k){ const e = env.eyes(G).find(e => e.k === k); return e ? front(e, !q[1]) : last[k] || null; } const s = G.stuf[q]; if(s){ const S = SPOTS[s[0]]; return [S[6], S[7], Math.atan2(S[6] - S[3], -(S[7] - S[4]))]; } const b = G.bk?.[q]; if(!b) return null; if(!b[3]) return [b[0], b[1], 0]; const l = line(G, q), d = Math.max(0, (G.slip[q] ? Math.min(t, G.slip[q][1]) : t) - b[2])*b[3]; return d >= l.len ? null : l.at(d); }
const where = (G, i, t = G.t) => away(G, 's' + i, t) || base(G, i, t);
const taken = (G, s, but) => G.w.some((w, i) => i !== but && (w[0] === s && !w[4] && w[0] === w[1] || w[1] === s));
function leave(G, i, to){ G.w[i] = [G.w[i][1], to, 0, r1(G.t), 1, 0]; }
function walk(G, eyes){ const out = caught(G); for(let i = 0; i < 5; i++){ const w = G.w[i]; if(G.run?.[0] === i || G.slip['s' + i] && !G.stuf['s' + i]) continue; if(out.includes(i) || off(G, 's' + i)){ if(w[4]){ w[2] = r1(gone(G, i, G.t)); w[4] = 0; } continue; }
    const [x, y] = where(G, i), close = eyes.some(e => e.h && e.z < 1 && Math.hypot(e.x - x, e.y - y) < NEAR), asked = G.ask?.i === i || G.jobs[0]?.at && G.own[G.jobs[0].man] === i, plan = G.pn && G.pn.slice(0, 2).includes(i);
    if(w[0] === w[1]){ if(asked || G.t < w[3] || close && G.t < w[3] + 10) continue; if(plan){ if(G.pn[0] === i && G.pn[2] !== w[0]) leave(G, i, G.pn[2]); continue; } if(G.w.filter(q => q[4]).length > 2) continue;
      const to = mix(STOPS.length).filter(s => s > 4 && s !== w[0] && !taken(G, s, i) && route(w[0], s)).sort((a, b) => taken(G, PAIR(a), i) - taken(G, PAIR(b), i)); if(to.length) leave(G, i, to[Math.random()*Math.min(5, to.length) | 0]); continue; }
    if(w[4]){ const d = gone(G, i, G.t); if(d >= route(w[0], w[1]).len) G.w[i] = [w[1], w[1], 0, Math.round(G.t + rnd(...STAY)), 0, 0]; else if(asked || close && G.t > w[5]){ w[2] = r1(d); w[3] = r1(G.t); w[4] = 0; } }
    else if(!asked && (!close || G.t - w[3] > WAIT)){ w[5] = close ? r1(G.t + 6) : 0; w[3] = r1(G.t); w[4] = 1; } } }

/* ---------- 逃跑：往離大家最遠的地方跑，前面有人就掉頭，越跑越慢。只走旅客走得到的路，所以不會進牆裡 ---------- */
// 滑倒或愣住：停在現在的位置，到 end 秒才繼續走
function hold(G, i, end){ const w = G.w[i]; if(w[4]){ w[2] = r1(gone(G, i, G.t)); w[3] = end; } else if(w[0] === w[1]) w[3] = Math.max(w[3], end); }
function run(G, i, by, yes){ const n = G.fled.find(f => f[0] === i)?.[3] || 0; G.pn = null; const q = 's' + i, k = holder(G, q); if(k) drop(G, k); if(G.stuf[q]) out1(G, q); if(G.bk?.[q]){ const [x, y] = where(G, i); G.bk[q] = [r2(x), r2(y), r1(G.t + .6), DASH]; } G.run = [i, by, yes, r1(G.t), speed(0, n), 0]; const w = G.w[i]; w[2] = r1(w[4] ? gone(G, i, G.t) : w[2]); w[4] = 0; w[3] = r1(G.t); note(G, 'run', {i, n}); G.log[G.log.length - 1][1] = by; }
const speed = (s, n) => Math.max(SLOW - .2*n, r1(FAST - .4*n - Math.max(0, Math.floor((s - TIRED)/3))*.35)), near = (eyes, x, y) => Math.min(99, ...eyes.filter(e => e.z < 1).map(e => Math.hypot(e.x - x, e.y - y)));
function chase(G, k, i){ const f = G.fled.find(f => f[0] === i); if(!G.run) return f && run(G, i, k, f[2]); const p = env.eyes(G).find(e => e.k === k), [x, y] = where(G, i); if(G.t > G.run[3] + GRACE && p && Math.hypot(p.x - x, p.y - y) < REACH) stopRun(G, k); }
function stopRun(G, who){ const [i, by, yes] = G.run, w = G.w[i], q = 's' + i; if(G.bk?.[q]){ const [x, y] = where(G, i); G.bk[q] = [r2(x), r2(y), r1(G.t), 0]; } w[2] = r1(gone(G, i, G.t)); w[4] = 0; G.run = null; G.fled = G.fled.filter(f => f[0] !== i); env.arrest(G, i, by, yes, who); }
function flee(G, eyes){ const R = G.run; if(!R) return; const [i] = R, w = G.w[i], s = G.t - R[3], n = G.fled.find(f => f[0] === i)?.[3] || 0, [x, y] = where(G, i); if(s < .6) return;   // 先嚇一跳
  if(s > GRACE){ const e = eyes.find(e => e.z < 1 && !G.stuf[e.k] && !(G.bots.includes(e.k) && G.spy === e.k) && Math.hypot(e.x - x, e.y - y) < (e.h ? TOUCH : 1.2)); if(e) return stopRun(G, e.k); }
  if(G.slip['s' + i]) return;   // 滑倒了，追的人快上
  if(s > LONG){ const f = G.fled.find(f => f[0] === i); if(f) f[3]++; else G.fled.push([i, R[1], R[2], 1]); if(w[4]){ w[2] = r1(gone(G, i, G.t)); w[3] = r1(G.t); w[5] = r1(G.t + 10); } else w[3] = G.t; G.run = null; note(G, 'lost', {i}); return; }
  if(G.bk?.['s' + i]) return;   // 先跑回自己的行李旁邊，再拖著行李跑
  const v = speed(s, n), from = () => { w[2] = r1(gone(G, i, G.t)); w[3] = r1(G.t); }; if(v !== R[4]){ if(w[4]) from(); R[4] = v; }
  const L = w[0] === w[1] ? 0 : route(w[0], w[1]).len, d = gone(G, i, G.t); if(w[0] === w[1] || w[4] && d >= L){ const a = w[1], opts = STOPS.map((_, q) => q).filter(q => q !== a && route(a, q)).map(q => { const r = route(a, q), [px, py] = r.at(Math.min(3, r.len)), [ex, ey] = STOPS[q]; return [near(eyes, px, py)*2 + Math.min(20, near(eyes, ex, ey)) + Math.min(14, r.len)*.4 + Math.random()*3, q]; }).sort((p, q) => q[0] - p[0]); G.w[i] = [a, opts[0][1], 0, r1(G.t), 1, 0]; return; }
  if(!w[4]){ w[3] = r1(G.t); w[4] = 1; } if(G.t < R[5]) return; const r = route(w[0], w[1]), [ax, ay] = r.at(Math.min(L, d + 2.2)), [bx, by] = r.at(Math.max(0, d - 2.2)), front = near(eyes, ax, ay), back = near(eyes, bx, by); if(front < 2.6 && back > front + .5){ G.w[i] = [w[1], w[0], r1(L - d), r1(G.t), 1, 0]; R[5] = r1(G.t + 2.2); } }

/* ---------- 換行李：犯人走到旅客旁邊，兩秒都沒人看著才換。每位犯人一局最多一次，只跟旅客換，不跟另一位犯人換 ---------- */
const watched = (G, eyes, x, y) => eyes.some(e => { if(e.z > 1) return false; const d = Math.hypot(e.x - x, e.y - y), a = Math.atan2(-(x - e.x), y - e.y) - e.yaw; return d < (G.t < G.dk && !(G.fx[e.k]?.l > G.t) ? SEEDARK : SEE) && (d < 1.2 || Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < CONE) && sight(e.x, e.y, x, y); });
function swap(G, eyes){ const out = caught(G), p = G.pn; if(!p){ if(G.t < G.sa || G.sw.length >= SWAPS || G.ask || G.run) return; const did = G.sw.flatMap(s => s.slice(1)), i = any(G.c.bad.filter(i => !did.includes(i) && !out.includes(i) && !G.fled.some(f => f[0] === i) && !off(G, 's' + i))); if(i === undefined || G.w[i][0] !== G.w[i][1]) return;
    const j = [0, 1, 2, 3, 4].filter(j => !G.c.bad.includes(j) && !did.includes(j) && !out.includes(j) && !off(G, 's' + j) && G.w[j][0] === G.w[j][1] && G.w[j][0] > 4 && (!taken(G, PAIR(G.w[j][0]), i)) && (G.w[i][0] === PAIR(G.w[j][0]) || route(G.w[i][0], PAIR(G.w[j][0])))); if(!j.length) return; const k = any(j); G.pn = [i, k, PAIR(G.w[k][0]), Math.round(G.t + 80), 0]; if(G.w[i][0] !== G.pn[2]) G.w[i][3] = Math.min(G.w[i][3], G.t); return; }
  const [i, j, s] = p, stop = () => { G.pn = null; for(const q of [i, j]) if(G.w[q][0] === G.w[q][1]) G.w[q][3] = Math.max(G.w[q][3], Math.round(G.t + rnd(8, 20))); }; if(G.t > p[3] || out.includes(i) || out.includes(j) || G.ask || off(G, 's' + i) || off(G, 's' + j)){ stop(); G.sa = Math.round(G.t + 25); return; }
  if(G.w[i][0] !== s || G.w[i][1] !== s || G.w[j][0] !== G.w[j][1]) return; if([i, j].some(q => watched(G, eyes, ...where(G, q)))){ p[4] = 0; return; } if(!p[4]){ p[4] = r1(G.t); return; } if(G.t - p[4] < CALM) return;
  G.own = G.own.map(o => o === i ? j : o === j ? i : o); G.sw.push([Math.round(G.t), i, j]); stop(); G.sa = Math.round(G.t + rnd(100, 180)); }
const saw = (G, k, i) => { if(k in G.sp && G.own[i] !== i) G.sp[k] |= 1 << i; };

/* ---------- 停電和廣播：機場自己也會停電、也會報錯，所以發生了不代表一定有內鬼。畫面和聲音完全一樣 ---------- */
const HALL = () => [...new Set(STOPS.map(s => A.zoneAt(s[0], s[1])))];
function dark(G){ G.dk = r1(G.t + DARK); note(G, 'dark', {}); }
function call(G, kind, i, r){ G.pa = [(G.pa?.[0] || 0) + 1, r1(G.t), kind, i, r || '']; note(G, 'pa', {k:kind, i, r:r || ''}); }
const truth = (G, kind, i, r) => kind === 'swap' ? G.sw.some(s => s[1] === i || s[2] === i) : A.zoneAt(...where(G, i)) === r;
function airport(G){ if(G.t >= G.ev.d){ G.ev.d = 1e5; if(G.t > G.dk + 20) dark(G); } if(G.t < G.ev.p) return; G.ev.p = Math.round(G.t + rnd(130, 200)); const left = [0, 1, 2, 3, 4].filter(i => !caught(G).includes(i)), bad = Math.random() < WRONG, kind = G.sw.length || bad ? any(['swap', 'at']) : 'at', fit = left.filter(i => truth(G, 'swap', i) !== bad); if(kind === 'swap' && fit.length) return call(G, 'swap', any(fit)); const i = any(left), r = A.zoneAt(...where(G, i)); call(G, 'at', i, bad ? any(HALL().filter(q => q !== r)) : r); }
function trick(G, k, c, x, y){ if(k !== G.spy || G.phase !== 'play') return; if(c === 'dark'){ if(G.tl.d && G.t >= G.tl.dt && G.t > G.dk){ G.tl.d--; G.tl.dt = Math.round(G.t + DARKGAP); dark(G); } return; } if(G.tl.p && G.t >= G.tl.pt && x >= 0 && x < 5 && (y === '' || HALL().includes(y))){ G.tl.p--; G.tl.pt = Math.round(G.t + PAGAP); call(G, y ? 'at' : 'swap', x | 0, y); } }
// 電腦當內鬼：偶爾關燈，廣播說沒換過的人換過
function sly(G){ const k = G.spy; if(!k || !G.bots.includes(k)) return; G.bt.sly ??= Math.round(G.t + rnd(150, 260)); if(G.t < G.bt.sly) return; G.bt.sly = Math.round(G.t + rnd(150, 260)); if(Math.random() < .5) return trick(G, k, 'dark'); const i = [0, 1, 2, 3, 4].filter(i => !caught(G).includes(i) && !truth(G, 'swap', i)); if(i.length) trick(G, k, 'pa', any(i), ''); }

/* ---------- 塞行李箱 ---------- */
// 旅客和路人要先抓在手上，走到空箱旁邊再塞。at(k) 是那個人的位置
const last = {}, posAt = G => { const e = env.eyes(G); return k => e.find(o => o.k === k) || (k[0] === 's' && k[1] ? (([x, y]) => ({x, y, z:0}))(where(G, +k[1])) : k[1] ? env.npc(k) : null); }, r2 = v => Math.round(v*100)/100;
const canHold = (G, k, q, at, t = G.t, more = 0) => { if(G.phase !== 'play' || !/^([tic]|s[0-4]|w[0-8])$/.test(q) || q === k || G.dr?.[q] || holder(G, k) || G.stuf[k] || G.stuf[q] || G.slip[k] || G.dr?.[k] || holder(G, q) || G.im[q] > t || q[0] === 's' && (caught(G).includes(+q[1]) || G.ask?.i === +q[1])) return false; const a = at(k), b = at(q); return !!a && !!b && (q[1] ? a.z < .35 : Math.abs(a.z - b.z) < .7 + more/2) && Math.hypot(a.x - b.x, a.y - b.y) < ARM + more && (more > 0 || sight(a.x, a.y, b.x, b.y)); };
function back(G, q){ const b = G.bk[q]; if(!b) return; if(q[0] === 'w') G.lag[q] = r1((G.lag[q] || 0) + G.t - b[2]); delete G.bk[q]; }
function hold1(G, k, q){ if(!canHold(G, k, q, posAt(G), G.t, 2)) return; if(q[0] === 's' && G.run?.[0] === +q[1]) return chase(G, k, +q[1]); if(G.slip[q]) env.items.up(G, q); if(!q[1]){ delete last[k]; G.dr[k] = [q, r1(G.t), r1(G.t + (G.bots.includes(q) ? MATEBOT : MATE))]; if(q === 'i' && G.bots.includes(q) && G.jobs[0]?.at) G.jobs[0].at = r1(G.jobs[0].at + MATEBOT); return; } back(G, q); if(q[0] === 's'){ const w = G.w[+q[1]]; if(w[4]){ w[2] = r1(gone(G, +q[1], G.t)); w[3] = r1(G.t); w[4] = 0; } } delete last[k]; G.dr[k] = [q, r1(G.t), r1(G.t + HOLD)]; }
// 電腦安檢員被抓時，他的工作先往後延最多那麼久；提早放開就把沒用到的還回去，一直抓他也做得完
const less = (G, d) => { const j = G.jobs[0]; if(d[0] === 'i' && G.bots.includes('i') && j?.at) j.at = r1(Math.max(G.t + 1, j.at - Math.max(0, d[1] + MATEBOT - G.t))); };
// 放開、掙脫：站到地上，自己走回原位
function drop(G, k){ const d = G.dr[k], q = d[0]; if(!q[1]){ less(G, d); delete G.dr[k]; delete last[k]; G.im[q] = r1(G.t + SAFE); return; } const e = env.eyes(G).find(o => o.k === k), [x, y] = e && e.z < .3 ? front(e) : last[k] || (q[0] === 's' ? base(G, +q[1]) : env.spot(G, q)); if(q[0] === 'w') G.lag[q] = r1((G.lag[q] || 0) + G.t - d[1]); delete G.dr[k]; delete last[k]; G.bk[q] = [r2(x), r2(y), r1(G.t + .5), BACK]; G.im[q] = r1(G.t + SAFE); }
function holds(G){ G.dr ??= {}; G.bk ??= {}; const eyes = env.eyes(G); for(const k in G.dr){ const e = eyes.find(o => o.k === k); const q = G.dr[k][0]; if(e && (!q[1] || e.z < .3)) last[k] = front(e, !q[1]); if(!e || (q[1] ? e.z > .35 : !eyes.some(o => o.k === q)) || G.stuf[k] || G.slip[k] || G.t >= G.dr[k][2]) drop(G, k); }
  for(const q in G.bk){ const b = G.bk[q]; if(!b[3] || G.slip[q] || (G.t - b[2])*b[3] < line(G, q).len) continue; back(G, q); if(q[0] === 's'){ const w = G.w[+q[1]]; w[3] = r1(w[0] === w[1] ? Math.max(w[3], G.t + 5) : G.t); } } }
// 手邊最近、還沒人用的空箱
const caseBy = (G, a, more = 0) => { if(!a || a.z > .35) return -1; const used = Object.values(G.stuf).map(s => s[0]); let best = -1, low = CASEBY + more; for(const s of G.mt) if(!used.includes(s)){ const x = SPOTS[s][3], y = SPOTS[s][4], d = Math.hypot(x - a.x, y - a.y), g = Math.atan2(-(x - a.x), y - a.y) - (a.yaw || 0); if(d < low && (more || (d < 1 || Math.abs(Math.atan2(Math.sin(g), Math.cos(g))) < 1.2) && sight(a.x, a.y, x, y))){ low = d; best = s; } } return best; };
// 電腦隊友報仇用：那個人要剛好站在空箱旁邊。塞得進去就回傳箱子
const canStuff = (G, k, q, at, t = G.t) => { if(G.phase !== 'play' || k === q || !/^[tic]$/.test(q) || G.stuf[k] || G.stuf[q] || holder(G, q) || holder(G, k) || G.im[q] > t) return -1; const a = at(k), b = at(q); if(!a || !b || a.z > 1 || b.z > 1 || Math.hypot(a.x - b.x, a.y - b.y) > ARM) return -1; const used = Object.values(G.stuf).map(s => s[0]); let best = -1, low = BY; for(const s of G.mt) if(!used.includes(s)){ const d = Math.hypot(SPOTS[s][3] - b.x, SPOTS[s][4] - b.y); if(d < low){ low = d; best = s; } } return best; };
function stuff(G, k, q){ const at = posAt(G), d = G.dr?.[k]?.[0] === q && G.dr[k]; if(!d && (q[1] || !G.bots.includes(k) || G.gr[k] !== q)) return;   // 沒抓著就直接塞的，只有記仇的電腦隊友
  const s = d ? caseBy(G, at(k), 1.2) : canStuff(G, k, q, at); if(s < 0) return; if(d){ if(!q[1]) less(G, d); delete G.dr[k]; if(q[0] === 'w') G.lag[q] = r1((G.lag[q] || 0) + G.t - d[1]); } if(G.dr[q]) drop(G, q); if(G.slip[q]) env.items.up(G, q); G.stuf[q] = [s, k, r1(G.t + STUFF), r1(G.t)]; const who = q[1] ? 'n' : q; (G.sf[k] ??= {})[who] = Math.min(99, (G.sf[k][who] || 0) + 1); if(G.bots.includes(q)){ if(q === 'i' && G.jobs[0]?.at) G.jobs[0].at = r1(G.jobs[0].at + STUFF); if(!G.bots.includes(k)) G.gr[q] = k; } }
const out1 = (G, q) => { const s = G.stuf[q]; delete G.stuf[q]; G.im[q] = r1(G.t + SAFE); if(q[0] === 'w') G.lag[q] = r1((G.lag[q] || 0) + G.t - s[3]); if(q[1]){ const S = SPOTS[s[0]]; (G.bk ??= {})[q] = [r2(S[6]), r2(S[7]), r1(G.t + .9), BACK]; } };
const free = G => { for(const k in G.dr) drop(G, k); for(const q in G.stuf) out1(G, q); G.stuf = {}; if(G.run){ const i = G.run[0], w = G.w[i]; if(G.bk?.['s' + i]) G.bk['s' + i][3] = BACK; w[2] = r1(gone(G, i, G.t)); w[4] = 0; G.run = null; } };
function boxes(G){ for(const q in G.stuf) if(G.t >= G.stuf[q][2]){ out1(G, q); for(const n in G.im) if(n[1] && G.im[n] < G.t) delete G.im[n]; if(G.gr[q]) G.bt['gr' + q] = r1(G.t + 1.2); }
  // 電腦隊友被塞過會記仇：出來以後，那個人還站在空箱旁邊就塞回去。只報仇一次，八秒內沒機會就算了
  for(const q in G.gr){ const at = G.bt['gr' + q]; if(at === undefined || G.t < at || G.stuf[q]) continue; if(G.t > at + 8 || !G.bots.includes(q)){ delete G.gr[q]; delete G.bt['gr' + q]; continue; } const k = G.gr[q]; stuff(G, q, k); if(G.stuf[k]){ delete G.gr[q]; delete G.bt['gr' + q]; } } }

// 被塞著的時候只能掙扎、投票、貼線索。回傳 true 就是這裡處理掉了
function apply(G, k, c, x, y){ if(holder(G, k) && /^(stuff|hold)$/.test(c)) return true; if(c === 'stuff'){ if(typeof x === 'string') stuff(G, k, x); return true; } if(c === 'hold'){ if(typeof x === 'string') hold1(G, k, x); return true; } if(c === 'let'){ if(G.dr?.[k]) drop(G, k); return true; } if(c === 'wig'){ const s = G.stuf[k], h = !s && holder(G, k); if(h){ const d = G.dr[h]; d[2] = Math.min(d[2], Math.max(r1(d[1] + MATEMIN), Math.round((d[2] - PULL*Math.max(1, Math.min(6, x | 0)))*100)/100)); } if(s) s[2] = Math.max(r1(s[3] + LEAST), Math.round((s[2] - KICK*Math.max(1, Math.min(6, x | 0)))*100)/100); return true; } if(c === 'dark' || c === 'pa'){ trick(G, k, c, x, y); return true; } return (!!G.stuf[k] || !!holder(G, k)) && !/^(vote|post|check|saw)$/.test(c); }
// 複查會一次扣 30 秒：旅客、停電和塞人的時間一起往後移，大家才不會瞬間跳走
function jump(G, n){ for(const w of G.w) w[3] = r1(w[3] + n); G.sa += n; if(G.pn){ G.pn[3] += n; if(G.pn[4]) G.pn[4] += n; } if(G.dk > G.t - n) G.dk += n; if(G.pa) G.pa[1] += n; for(const q in G.stuf){ G.stuf[q][2] += n; G.stuf[q][3] += n; } for(const k in G.dr){ G.dr[k][1] += n; G.dr[k][2] += n; } for(const q in G.bk) G.bk[q][2] += n; for(let j = 0; j < 9; j++) G.lag['w' + j] = (G.lag['w' + j] || 0) + n; for(const q in G.im) G.im[q] += n; if(G.run){ G.run[3] += n; G.run[5] += n; } }
function tick(G){ holds(G); const eyes = env.eyes(G).filter(e => !G.stuf[e.k] && !holder(G, e.k)); walk(G, eyes); flee(G, eyes); if(G.phase !== 'play') return; swap(G, eyes); airport(G); sly(G); boxes(G); }
return {env, hold, make, more, base, away, holder, off, canHold, caseBy, HOLD, MATEBOT, slow:(G, k) => G.dr?.[k] ? G.dr[k][0][1] ? HEAVY : LIGHT : 1, MATE, PULL, HEAVY, tick, apply, run, chase, LONG, GRACE, TOUCH, jump, empty, saw, free, where, canStuff, watched, truth, rooms:HALL, CASES, PACE, STUFF, SAFE, DARK, DARKS, PAS, KICK, LEAST};
};
