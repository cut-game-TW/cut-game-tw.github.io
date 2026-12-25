/* 第二關的出題程式：案件、燈號、吊車、秤重。不碰畫面，node 也跑得起來。規則在 case-design/level2-v4/第二關規則_v4.md */
var GEN2 = (() => {
  const ATTR = ['目的地', '貼紙', '黑影'], VAL = [['東京', '巴黎', '雪梨'], ['星星', '愛心', '閃電'], ['圓形', '長條', '瓶子']], R = Math.random, one = a => a[R()*a.length | 0], mix = a => { a = [...a]; for(let i = a.length - 1; i > 0; i--){ const j = R()*(i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }, upto = n => [...Array(n).keys()];
  /* 案件：五個人、兩位犯人、五條線索，五條都有才只剩一份名單 */
  const PAIRS = []; for(let a = 0; a < 5; a++) for(let b = a + 1; b < 5; b++) PAIRS.push([a, b]);
  const holds = ([k, i, v], x, y) => k === 'some' ? x[i] === v || y[i] === v : k === 'none' ? x[i] !== v && y[i] !== v : k === 'same' ? x[i] === y[i] : x[i] !== y[i], LIB = i => [0, 1, 2].flatMap(v => [['some', i, v], ['none', i, v]]).concat([['same', i, -1], ['diff', i, -1]]);
  const text = ([k, i, v]) => k === 'some' ? `至少一位犯人的${ATTR[i]}是${VAL[i][v]}` : k === 'none' ? `兩位犯人的${ATTR[i]}都不是${VAL[i][v]}` : k === 'same' ? `兩位犯人的${ATTR[i]}一樣` : `兩位犯人的${ATTR[i]}不一樣`, remain = (people, clues) => PAIRS.filter(([a, b]) => clues.every(c => holds(c, people[a], people[b])));
  const people = () => { for(;;){ const p = mix(upto(27)).slice(0, 5).map(i => [i/9 | 0, (i/3 | 0) % 3, i % 3]), bad = one(PAIRS), [a, b] = bad.map(i => p[i]), T = i => one(LIB(i).filter(c => holds(c, a, b))), item = one([a[2], b[2]]), clues = [T(0), T(1), T(0), T(1), ['some', 2, item]]; if(remain(p, clues).length === 1 && clues.every((_, i) => remain(p, clues.filter((_, j) => j !== i)).length > 1)) return {people:p, bad, clues, item}; } };
  /* 燈號：1 = 長、0 = 短。閃法固定，旗子每局重新配 */
  const BLINK = ['1100', '1011', '1110', '0001', '0100', '0011'], FLAGS = ['紅圓', '藍橫條', '黃叉', '綠方塊', '白三角', '黑直條'], signal = () => ({chart:mix(upto(6)), code:mix(upto(6)).slice(0, 3)});   // chart[i] = 第 i 種閃法是哪一面旗
  /* 吊車 */
  const HOME = ['hook', 'h1', 'h2', 'h3'], fits = i => i === 3 ? ['h3', 'p3'] : ['h1', 'h2', 'p1', 'p2'], COVER = {B5:'h1', D3:'p1', A3:'h3', A7:'p3'}, nexts = s => { const h = s.indexOf('hook'), put = (i, p) => s.map((q, k) => k === i ? p : q); return h < 0 ? s.map((_, i) => put(i, 'hook')) : fits(h).filter(p => !s.includes(p)).map(p => put(h, p)); }, clear = (s, doors) => doors.every(d => !s.includes(COVER[d]));
  function solve(s, doors){ const from = new Map([[s.join(), null]]), q = [s]; for(const c of q){ if(clear(c, doors)){ const path = []; for(let k = c; k; k = from.get(k.join())) path.unshift(k); return path; } for(const n of nexts(c)) if(!from.has(n.join())){ from.set(n.join(), c); q.push(n); } } return null; }
  const crane1 = () => one(['B5', 'A3']), crane2 = s => { const doors = ['B5', 'D3', s.includes('p3') ? 'A7' : s.includes('h3') ? 'A3' : one(['A3', 'A7'])]; return {doors, hide:one(doors)}; };
  /* 秤重 */
  const EXTRA = [.3, .5, .8], tenth = x => Math.round(x*10)/10, scale = () => ({empty:mix([2.1, 2.3, 2.4, 2.6, 2.7, 2.9]).slice(0, 4), cargo:mix(upto(12)).slice(0, 4).map(i => tenth(6.2 + i*.9)), bad:R()*4 | 0}), total = (w, item, a, b) => tenth(w.empty[a] + w.empty[b] + w.cargo[a] + w.cargo[b] + (a === w.bad || b === w.bad ? EXTRA[item] : 0));
  return {ATTR, VAL, holds, LIB, PAIRS, text, remain, people, mix, one, BLINK, FLAGS, signal, HOME, fits, COVER, nexts, clear, solve, crane1, crane2, EXTRA, tenth, scale, total}; })();
if(typeof module !== 'undefined') module.exports = GEN2;
