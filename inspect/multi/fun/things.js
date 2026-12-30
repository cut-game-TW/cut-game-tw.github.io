/* 第二、三關的道具規則，單人和多人共用。沒有畫面。第一關的六種照搬（level1/items.js），多了三種。畫面在 play.js、gadgets.js 和 antics.js
   一個字母一種：b 香蕉皮、s 臭襪子、h 氦氣球、c 咖啡、l 手電筒、w 哨子、f 小魚乾（海鷗追著啄）、n 漁網（蓋住，只能慢慢爬）、p 瞌睡頸枕（站著睡著）
   G.hid  每個地方藏著哪一種，一個地方一個字，. 是沒有。線索、違禁品、密封盒和嫌犯的行李裡永遠沒有
   G.inv  每個人帶著的，最多兩個；G.fl 地上的香蕉皮 [編號, x, y, 誰放的, 幾秒放的]；G.slip 滑倒或愣住的 {誰:[b｜w, 從幾秒, 到幾秒]}
   G.fx   作用中的 {誰:{哪一種:到幾秒}}；G.pi 幾秒以前不能再被整；G.us 最近用過的 [第幾次, 幾秒, 哪一種, 誰用的, 用在誰]；G.pk 每個人整到隊友幾次
   A：n 幾個地方、can(G, k, s) 這個人看得到那個地方的裡面嗎、men(G) 還在場的嫌犯或旅客代號、at(G, q) 那個人在哪裡、busy(G, q) 被抓著或關著、sight、walkers(G) 房主要幫誰算踩到香蕉皮、up?(G, q, 秒) 滑倒的人爬起來 */
self.makeThings = A => {
const KEYS = ['t', 'i', 'c'], r1 = v => Math.round(v*10)/10, sight = A.sight;
const MAX = 2, SLIP = 1.8, DAZE = 1.6, STINK = 5, HIGH = 12, FAST = 8, BOOST = 1.35, LIGHT = 15, BIRD = 5, NET = 5, NAP = 5, KICK = .25, LEAST = 1.2, CRAWL = .3, SAFE = 20, FAR = 10, LOUD = 8, FLOOR = 8, STEPON = .5;   // 帶幾個、滑倒、愣住、臭、聲音尖、咖啡各幾秒、快幾倍、手電筒、海鷗、漁網、睡著各幾秒、狂按一下少幾秒、最少幾秒、爬的時候剩幾倍快、保護幾秒、丟多遠、哨子多遠、地上最多幾塊、多近算踩到
const LAST = {s:STINK, h:HIGH, f:BIRD, n:NET, p:NAP}, AIMED = 'shfnp', NPCS = 'fnp', TRAP = 'np';   // 要對準人丟的、嫌犯也丟得到的、可以狂按掙脫的
const mix = a => { a = [...a]; for(let i = a.length - 1; i > 0; i--){ const j = Math.random()*(i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
// spots 是可以藏的地方，pack 是一輪發哪些
function make(spots, pack){ const hid = Array(A.n).fill('.'); let deck = []; for(const k of mix(spots)){ if(!deck.length) deck = mix(pack); hid[k] = deck.pop(); } return {hid:hid.join(''), inv:{t:'', i:'', c:''}, fl:[], fn:0, slip:{}, fx:{}, pi:{}, us:[], pk:{t:0, i:0, c:0}}; }
const seen = (G, k, s) => G.hid[s] && G.hid[s] !== '.' && A.can(G, k, s) ? G.hid[s] : '';
function take(G, k, s){ if(!Number.isInteger(s) || G.inv[k].length >= MAX) return; const g = seen(G, k, s); if(!g) return; G.inv[k] += g; G.hid = G.hid.slice(0, s) + '.' + G.hid.slice(s + 1); }
const fx = (G, q, e, t = G.t) => (G.fx[q]?.[e] || 0) > t, trap = (G, q, t = G.t) => [...TRAP].find(e => fx(G, q, e, t)) || '', safe = (G, q, t = G.t) => (G.pi[q] || 0) > t || !!G.slip[q], at = (G, q) => A.at(G, q), set = (G, q, e, t) => { (G.fx[q] ??= {})[e] = r1(t); };
function fall(G, q, kind, by){ if(A.busy(G, q) || safe(G, q)) return false; const end = r1(G.t + (kind === 'b' ? SLIP : DAZE)); G.slip[q] = [kind, r1(G.t), end]; G.pi[q] = r1(end + SAFE); if(!q[1] && q !== by && by) G.pk[by]++; return true; }
function up(G, q){ const s = G.slip[q]; delete G.slip[q]; if(s) A.up?.(G, q, G.t - s[1], s[1]); }
// 丟得到誰：同一層樓、十公尺內、中間沒有牆、沒有被抓著或關著
const canHit = (G, k, q, g, pos) => { if(k === q || !AIMED.includes(g) || !KEYS.includes(q) && !(NPCS.includes(g) && A.men(G).includes(q)) || A.busy(G, q)) return false; const a = pos(k), b = pos(q); return !!a && !!b && Math.abs(a.z - b.z) < 1.5 && Math.hypot(a.x - b.x, a.y - b.y) < FAR && sight(a.x, a.y, b.x, b.y); };
const still = (G, k, g, t = G.t) => (g === 'c' || g === 'l') && fx(G, k, g, t);
function use(G, k, g, y){ const n = G.inv[k].indexOf(g), me = at(G, k); if(n < 0 || !me || A.busy(G, k) || G.slip[k] || trap(G, k)) return; let to = '';
  if(g === 'b'){ if(!Array.isArray(y) || y.length !== 2 || !y.every(Number.isFinite) || me.z > 1.4 || Math.hypot(y[0] - me.x, y[1] - me.y) > 4) return; G.fl.push([++G.fn, Math.round(y[0]*100)/100, Math.round(y[1]*100)/100, k, r1(G.t)]); if(G.fl.length > FLOOR) G.fl.shift(); }
  else if(AIMED.includes(g)){ if(typeof y !== 'string' || !canHit(G, k, y, g, q => at(G, q)) || safe(G, y)) return; to = y; const s = LAST[g] + .4; set(G, y, g, G.t + s); G.pi[y] = r1(G.t + s + SAFE); if(!y[1]) G.pk[k]++; }
  else if(g === 'c' || g === 'l'){ if(still(G, k, g)) return; set(G, k, g, G.t + (g === 'c' ? FAST : LIGHT)); }
  else if(g === 'w'){ for(const q of [...KEYS, ...A.men(G)]){ if(q === k) continue; const p = at(G, q); if(p && Math.abs(p.z - me.z) < 1.5 && Math.hypot(p.x - me.x, p.y - me.y) < LOUD) fall(G, q, 'w', k); } }
  G.inv[k] = G.inv[k].slice(0, n) + G.inv[k].slice(n + 1); G.us.push([(G.us[G.us.length - 1]?.[0] || 0) + 1, r1(G.t), g, k, to]); if(G.us.length > 4) G.us.shift(); }
// 剛放下的香蕉皮：放的人兩秒半內踩到不算
const ripe = (G, f, q, t = G.t) => t > f[4] + (f[3] === q ? 2.5 : .5);
const step = (G, f, q) => { if(fall(G, q, 'b', f[3])) G.fl = G.fl.filter(o => o !== f); };
// 狂按：漁網和頸枕提早結束
function wig(G, q, n){ const e = trap(G, q); if(!e) return false; const end = G.fx[q][e], from = end - LAST[e] - .4, to = Math.min(end, Math.max(r1(from + .4 + LEAST), Math.round((end - KICK*Math.max(1, Math.min(6, n | 0)))*100)/100)); if(to < end){ G.pi[q] = r1(G.pi[q] - end + to); G.fx[q][e] = to; } return true; }
function apply(G, k, c, x, y){ if(c === 'take') take(G, k, x); else if(c === 'use'){ if(typeof x === 'string' && x.length === 1) use(G, k, x, y); } else if(c === 'trip'){ const f = G.fl.find(f => f[0] === x), p = at(G, k); if(f && p && ripe(G, f, k) && p.z < 1.4 && Math.hypot(p.x - f[1], p.y - f[2]) < 3) step(G, f, k); } else if(c === 'wig') return wig(G, k, x); else return false; return true; }
// 真人踩到，是在他自己的畫面上算（trip）。電腦隊友和走回原位的嫌犯由房主算
function tick(G){ for(const q in G.slip) if(G.t >= G.slip[q][2]) up(G, q); for(const q in G.pi) if(G.pi[q] < G.t) delete G.pi[q]; for(const q in G.fx){ for(const e in G.fx[q]) if(G.fx[q][e] < G.t) delete G.fx[q][e]; if(!Object.keys(G.fx[q]).length) delete G.fx[q]; } if(G.fl.length) for(const f of G.fl.slice()) for(const p of A.walkers(G)) if(ripe(G, f, p.k) && p.z < 1 && Math.hypot(p.x - f[1], p.y - f[2]) < STEPON){ step(G, f, p.k); if(!G.fl.includes(f)) break; } }
// 電腦隊友現在能不能做事：幾成的速度（1 照常、0 停下來）
const pace = (G, q) => G.slip[q] || fx(G, q, 'p') ? 0 : fx(G, q, 'n') ? CRAWL : fx(G, q, 'f') ? .6 : 1;
function jump(G, n){ for(const q in G.slip){ G.slip[q][1] += n; G.slip[q][2] += n; } for(const f of G.fl) f[4] += n; for(const u of G.us) u[1] += n; for(const q in G.pi) G.pi[q] += n; for(const q in G.fx) for(const e in G.fx[q]) G.fx[q][e] += n; }
const free = G => { for(const q in G.slip) up(G, q); G.fx = {}; };
// 舊的存檔沒有道具，壞掉的重新發
function fix(G, spots, pack){ const obj = o => !!o && typeof o === 'object' && !Array.isArray(o), ok = typeof G.hid === 'string' && G.hid.length === A.n && obj(G.inv) && KEYS.every(k => typeof G.inv[k] === 'string' && G.inv[k].length <= MAX) && [G.fl, G.us].every(Array.isArray) && [G.slip, G.fx, G.pi, G.pk].every(obj) && Number.isFinite(G.fn); if(!ok) Object.assign(G, make(spots, pack)); return G; }
// 最會搞人：塞人加上道具整到隊友的次數。sf 是塞人的次數
const joker = G => { const n = Object.fromEntries(KEYS.map(k => [k, G.pk[k] + KEYS.reduce((a, q) => a + (G.sf?.[k]?.[q] || 0), 0) + (G.br?.[k] || 0)])), top = Math.max(...Object.values(n)); return {n, top, who:top ? KEYS.filter(k => n[k] === top) : []}; };
return {make, fix, apply, tick, jump, free, seen, fx, trap, safe, canHit, ripe, still, pace, joker, AIMED, NPCS, TRAP, LAST, MAX, SLIP, DAZE, STINK, HIGH, FAST, BOOST, LIGHT, BIRD, NET, NAP, KICK, LEAST, CRAWL, SAFE, FAR, LOUD, STEPON};
};
