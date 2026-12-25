/* 第三關單人版出題：案件來自 case-design/solo/solo_gen.js，機關來自 case-design/level3-solo/train_gen.js，內容沒有改 */
self.GEN = (() => {
let W = null, fill = (s, v) => s.replace(/\{(\w+)\}/g, (m, i) => v[i] ?? m);   // 字都在 lang/ 的語言檔（gen 那一段），先呼叫 GEN.use(text.gen) 再用
const ATTR = [], VAL = [], WIRE = [], FROM = [], put = (a, b) => a.splice(0, a.length, ...b);
const use = (w, f) => { W = w; if(f) fill = f; put(ATTR, w.attr); put(VAL, w.val); put(WIRE, w.wire); put(FROM, w.from.map((t, i) => [i, t])); STOPS.forEach((s, i) => s[0] = w.stops[i]); };   // FROM：[clues 的第幾條, 哪裡拿到]
const KEYS = ['book', 'screen5', 'letter', 'screen8', 'item'];   // 線索依序來自：手冊、畫面 5、保險櫃的信、畫面 8、違禁品
const PAIRS = []; for(let a = 0; a < 5; a++) for(let b = a + 1; b < 5; b++) PAIRS.push([a, b]);
const holds = ([k, i, v], x, y) => k === 'some' ? x[i] === v || y[i] === v : k === 'none' ? x[i] !== v && y[i] !== v : k === 'same' ? x[i] === y[i] : x[i] !== y[i];
const LIB = i => [0, 1, 2].flatMap(v => [['some', i, v], ['none', i, v]]).concat([['same', i, -1], ['diff', i, -1]]);
const text = ([k, i, v]) => fill(W.clue[i][k], {v:VAL[i][v]});
const left = (people, clues) => PAIRS.filter(([a, b]) => clues.every(c => holds(c, people[a], people[b])));
const pick = (a, R) => a[Math.floor(R()*a.length)], shuffle = (a, R) => { a = [...a]; for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(R()*(i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function makeCase(R = Math.random){ for(;;){ const people = shuffle([...Array(27).keys()], R).slice(0, 5).map(i => [i/9 | 0, (i/3 | 0) % 3, i % 3]), [a, b] = pick(PAIRS, R), T = i => LIB(i).filter(c => holds(c, people[a], people[b]));
    const item = pick([people[a][2], people[b][2]], R), clues = [pick(T(0), R), pick(T(1), R), pick(T(0), R), pick(T(1), R), ['some', 2, item]];
    if(left(people, clues).length !== 1 || clues.some((_, i) => left(people, clues.filter((_, j) => j !== i)).length < 2)) continue; return {people, bad:[a, b], clues, item}; } }
/* 第三關 夜行列車 單人版出題：一個人切換翻譯官、安檢員、監控員。沒有內鬼，線索全是真的。可以直接搬進遊戲。
   案件（五位旅客、兩位犯人、五條線索）用第一關的 makeCase，目的地是還沒到的三站 */
/* 機關 1、3：接電路。四條線各接一個燈。to[w] = 第 w 條線接的燈的位置（0 最左）；lamps[位置] = 燈的顏色 */
const PERM = []; for(let n = 0; n < 256; n++){ const p = [n >> 6, n >> 4 & 3, n >> 2 & 3, n & 3]; if(new Set(p).size === 4) PERM.push(p); }
const RULE = {   // 成立嗎。怎麼說寫在語言檔的 gen.rule
  not:(t, L, a, c) => L[t[a]] !== c, end:(t, L, a) => t[a] === 0 || t[a] === 3, mid:(t, L, a) => t[a] === 1 || t[a] === 2, left:(t, L, a, b) => t[a] < t[b], next:(t, L, a, b) => Math.abs(t[a] - t[b]) === 1, apart:(t, L, a, b) => Math.abs(t[a] - t[b]) > 1, same:(t, L) => t.every((p, a) => L[p] !== a) };
const ALL = Object.keys(RULE).flatMap(k => k === 'same' ? [[k]] : k === 'end' || k === 'mid' ? [0, 1, 2, 3].map(a => [k, a]) : [0, 1, 2, 3].flatMap(a => [0, 1, 2, 3].filter(b => k === 'not' || (k === 'left' ? a !== b : a < b)).map(b => [k, a, b])));
const ok = ([k, a, b], t, L) => RULE[k](t, L, a, b), say = ([k, a, b]) => fill(W.rule[k], {a:WIRE[a], b:WIRE[b]}), answers = (rules, L) => PERM.filter(t => rules.every(r => ok(r, t, L)));
function makeWire(n, blind, R = Math.random){ const pool = R() < .3 ? ALL : ALL.filter(r => r[0] !== 'same'); for(;;){ const lamps = shuffle([0, 1, 2, 3], R), to = pick(PERM, R), rules = shuffle(pool.filter(r => ok(r, to, lamps)), R).slice(0, n);
  if(new Set(rules.map(r => r[0])).size < 3 || answers(rules, lamps).length !== 1 || rules.some((_, i) => answers(rules.filter((_, j) => j !== i), lamps).length < 2)) continue;   // 剛好一個答案，每一句都用得到
  if(blind && new Set(PERM.flatMap(L => answers(rules, L)).map(String)).size < 5) continue;   // 沒測試燈的顏色，至少還有 5 種接法
  return {lamps, to, rules, blind}; } }

/* 機關 2：對時刻表。八張票有兩張假票。每張票有上車站（外國字）和開車章的時間；每站今晚各晚了幾分，只有電報知道。
   假票的那兩站各只有一張真票、一張假票，時間不同，所以沒看電報分不出哪張是真的 */
const STOPS = [['', 1300], ['', 1345], ['', 1410]], LATE = [0, 5, 10, 15, 20, 25], clock = m => `${String((m/60 | 0) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const real = (s, late) => STOPS[s][1] + late[s];
function makeTickets(R = Math.random){ const late = shuffle(LATE, R).slice(0, 3), [a, b, c] = shuffle([0, 1, 2], R), lie = s => STOPS[s][1] + pick(LATE.filter(m => m !== late[s]), R);
  const tickets = shuffle([a, b].flatMap(s => [{station:s, time:real(s, late)}, {station:s, time:lie(s), fake:true}]).concat([c, c, c, c].map(s => ({station:s, time:real(s, late)}))), R); return {late, tickets, fakes:tickets.map((t, i) => t.fake ? i : -1).filter(i => i >= 0)}; }
const wrong = ({tickets, late}) => tickets.map((t, i) => t.time === real(t.station, late) ? -1 : i).filter(i => i >= 0);

/* 機關 4：過山洞。四節車廂左右牆各一個發光記號，只有一邊是真的。記號查翻譯室的書變成數字，照車尾到車頭排 */
const TCARS = [3, 4, 6, 7];
function makeTunnel(R = Math.random){ const book = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], R), side = pick(['左', '右'], R), g = shuffle([...Array(9).keys()], R).slice(0, 8), marks = TCARS.map((car, i) => ({car, 左:g[i*2], 右:g[i*2 + 1]})); return {book, side, marks, code:marks.map(m => book[m[side]])}; }
/* 密封盒：每節車廂剛好 3 個，多半是無關的東西。保險絲藏在前三節其中一節的某一側，寄物單會說是哪裡。
   SPOTS 是 places.js 的清單，can 是可以放密封盒的編號。回傳 box[編號] = 'fuse' 或第幾種無關的東西 */
const EACH = 3;
function makeBoxes(SPOTS, can, kinds, R = Math.random){ const area = {}; for(const k of can){ const [, , , , y, , car] = SPOTS[k]; if(car < 3) (area[car + (y > 0 ? '左' : '右')] ||= []).push(k); }
  const at = pick(Object.keys(area).filter(q => area[q].length >= 4), R), spot = pick(area[at], R), car = +at[0], box = {}, bag = []; const joke = () => { if(!bag.length) bag.push(...shuffle([...Array(kinds).keys()], R)); return bag.pop(); };
  for(let c = 0; c < 8; c++){ const all = shuffle(can.filter(k => SPOTS[k][6] === c && k !== spot), R).slice(0, c === car ? EACH - 1 : EACH); for(const k of all) box[k] = joke(); } box[spot] = 'fuse'; return {box, fuse:{spot, car, side:at[1] === '左' ? 0 : 1}}; }
return {use, PAIRS, LIB, holds, remain:left, makeBoxes, makeCase, left, text, FROM, ATTR, VAL, makeWire, answers, say, WIRE, makeTickets, wrong, real, STOPS, clock, makeTunnel, TCARS};
})();
