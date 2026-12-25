/* 第二、三關三人版共用的規則：犯人線索、線索板、抓人要隊友同意、內鬼、指認、有人離開。做法和第一關 level1/rules.js 一樣。沒有畫面，node 也能跑
   G 裡要有：a1、a2（第一、二條線索解開了嗎）、it（找到違禁品）、itAt、t、phase、bots、spy、c、board、left、ask、no、idle、hits、got、acc、at、log、ln、bt、gone */
self.makeCourt = ({GEN, LIMIT}) => {
const KEYS = ['t', 'i', 'c'], ASK = 20, AGAIN = 60, COST = 30, CHECKS = 2, CALMGAME = .25;   // 抓人等幾秒、被拒絕後幾秒不能再提、複查扣幾秒、複查次數、沒有內鬼的機率
const one = a => a[Math.random()*a.length | 0], mix = a => { a = [...a]; for(let i = a.length - 1; i > 0; i--){ const j = Math.random()*(i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }, some = (a, n) => mix(a).slice(0, n);
const bot = (G, k) => G.bots.includes(k), note = (G, who, key, v = {}) => { G.log.push([Math.round(G.t), who, key, v, ++G.ln]); }, truth = (G, q) => GEN.holds(q, G.c.people[G.c.bad[0]], G.c.people[G.c.bad[1]]), caught = G => G.got.map(g => g[0]);
// 每人兩條線索，都是自己那一項（翻譯官：目的地、安檢員：貼紙、監控員：黑影）。任兩個人的線索合起來就只剩一份名單，只靠一個人不夠
function people(){ for(;;){ const p = some([...Array(27).keys()], 5).map(i => [i/9 | 0, (i/3 | 0) % 3, i % 3]), bad = one(GEN.PAIRS), [a, b] = bad.map(i => p[i]), S = [0, 1, 2].map(i => some(GEN.LIB(i).filter(c => GEN.holds(c, a, b)), 2)); if(S.some(q => q.length < 2)) continue; const left = w => GEN.remain(p, w.flatMap(i => S[i])).length; if([[1, 2], [0, 2], [0, 1]].every(w => left(w) === 1) && [0, 1, 2].every(i => left([i]) > 1)) return {people:p, bad, say:{t:S[0], i:S[1], c:S[2]}, item:one([a[2], b[2]])}; } }
// 只有一個真人時，內鬼一定是電腦：電腦不會自己揮人，真人當內鬼站著不動就贏了
function start(seats){ const each = v => ({t:v, i:v, c:v}); return {bots:KEYS.filter(q => seats[q].bot), spy:Math.random() < CALMGAME ? '' : one(KEYS.filter(k => seats[k].bot || KEYS.filter(q => !seats[q].bot).length > 1)), c:people(), a1:0, a2:0, it:0, t:0, st:0, board:[], left:CHECKS, got:[], ask:null, no:each(0), idle:each(0), hits:{}, acc:{}, at:0, phase:'play', result:'', log:[], ln:0, bt:{}, gone:''}; }
function end(G, r){ G.phase = 'end'; G.result = r; G.ask = null; G.scan = null; }
// 做得到的事。處理了就回傳 true，剩下的由各關自己處理
function apply(G, k, [c, x, y]){ if(G.phase === 'end') return true; if(G.phase === 'acc'){ if(c === 'acc' && (x === 'none' || KEYS.includes(x)) && x !== k && !G.acc[k]){ G.acc[k] = x; judge(G); } return true; }
  if(c === 'post') post(G, k, x, y); else if(c === 'check'){ const b = G.board[x]; if(b && !b.chk && G.left){ G.left--; G.t = Math.min(LIMIT, G.t + COST); G.st += COST; if(G.ask) G.ask.at += COST; b.chk = truth(G, b.q) ? 't' : 'f'; note(G, k, 'check', {n:x}); } }
  else if(c === 'hit'){ if(KEYS.includes(x) && x !== k) (G.hits[k] ??= {})[x] = Math.min(999, (G.hits[k][x] || 0) + 1); } else if(c === 'grab') grab(G, k, x); else if(c === 'vote'){ if(G.ask && G.ask.by !== k){ G.idle[k] = 0; answer(G, k, x ? 1 : 0); } } else return false; return true; }
function post(G, k, n, q){ const i = KEYS.indexOf(k); if(!(n === 0 && G.a1 || n === 1 && G.a2) || G.board.some(b => b.w === k && b.n === n)) return; const s = GEN.LIB(i).find(c => JSON.stringify(c) === JSON.stringify(q)); if(!s) return; G.board.push({w:k, n, q:s, chk:''}); note(G, k, 'post'); }
/* 抓人：先找到違禁品，揮到旅客，再有一位隊友同意 */
const grabNo = (G, k, i, t = G.t) => !G.it ? 'early' : caught(G).includes(i) ? 'done' : G.ask ? 'busy' : G.no[k] > t ? 'wait' : '';
function grab(G, k, i){ if(!(i >= 0 && i < 5) || grabNo(G, k, i)) return; G.ask = {by:k, i:i | 0, at:G.t, no:[], why:''}; note(G, k, 'grab', {i:i | 0}); }
function answer(G, k, yes, why = ''){ const a = G.ask; if(!a || a.no.includes(k)) return; if(yes){ G.ask = null; G.got.push([a.i, a.by, k]); note(G, a.by, 'got', {i:a.i, y:k}); if(!G.c.bad.includes(a.i)) return end(G, 'miss'); if(G.got.length > 1){ G.phase = 'acc'; G.at = G.t; } } else { a.no.push(k); if(why) a.why = why; if(a.no.length > 1) refuse(G); } }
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
// 貼出來的線索對得起來嗎？對不起來就想「如果某人說謊」，回傳每種說得通的情況
function think(G, k){ const all = G.board.map(b => ({...b})).filter(b => b.chk !== 'f'); for(const n of [0, 1]) if(k && G['a' + (n + 1)] && !all.some(b => b.w === k && b.n === n)) all.push({w:k, n, q:G.c.say[k][n]}); const L = w => GEN.remain(G.c.people, all.filter(b => b.w !== w).map(b => b.q)).map(p => p.join()), caught = G.board.find(b => b.chk === 'f' && b.w !== k); if(caught) return [[caught.w, L(caught.w)]]; const a = L('');
  return a.length ? [['none', a]] : KEYS.filter(w => w !== k).map(w => [w, L(w)]).filter(o => o[1].length); }
const once = (G, tag, wait) => { if(G.bt[tag] === undefined) G.bt[tag] = Math.round(G.t + wait); if(G.bt[tag] < 0 || G.t < G.bt[tag]) return false; G.bt[tag] = -1; return true; };
// 電腦貼線索。電腦當內鬼時，第二條貼假的
function botPost(G, k){ const spy = G.spy === k; for(const n of [0, 1]) if(G['a' + (n + 1)] && once(G, k + 'p' + n, 15 + 5*KEYS.indexOf(k))) post(G, k, n, spy && n ? one(GEN.LIB(KEYS.indexOf(k)).filter(q => !truth(G, q) && GEN.remain(G.c.people, [G.c.say[k][0], q]).length)) || G.c.say[k][1] : G.c.say[k][n]); }
// 指認的時候每一格叫一次
function accTick(G){ for(const k of G.bots) if(!G.acc[k] && G.t > G.at + 4){ const o = think(G, k), w = G.bt['s' + k], e = o.find(q => q[0] === w) || o[0] && one(o); G.acc[k] = G.spy === k ? one(KEYS.filter(q => q !== k)) : e ? e[0] : 'none'; } judge(G, G.t > G.at + 60); }
// 有人離開：電腦接手。內鬼離開就變成沒有內鬼的一局，好人離開就多一次複查
function left(G, k){ if(G.phase === 'end') return false; if(!G.bots.includes(k)) G.bots.push(k); if(G.spy === k){ G.spy = ''; G.gone = 'spy'; note(G, k, 'spygone'); } else { G.left++; note(G, k, 'gone'); } return true; }
/* 雷包：比哪一種失誤害大家多等最久。內鬼不列入，他的失誤另外列。打隊友只列次數。kinds：[{key, who:[...], sec, n}] */
function blame(G, list){ const kinds = list.filter(x => x.sec).map(x => ({...x, who:x.who.filter(k => k !== G.spy), spy:x.who.length === 1 && x.who[0] === G.spy})), fair = kinds.filter(x => x.who.length), most = Math.max(0, ...fair.map(x => x.sec)), top = fair.filter(x => x.sec === most);
  return {kinds, top, worst:[...new Set(top.flatMap(x => x.who))], hits:KEYS.flatMap(k => Object.entries(G.hits[k] || {}).map(([w, n]) => [k, w, n]))}; }
return {KEYS, ASK, AGAIN, COST, CHECKS, one, some, mix, bot, note, truth, caught, start, end, apply, grabNo, agree, askTick, think, once, botPost, accTick, left, blame};
};
