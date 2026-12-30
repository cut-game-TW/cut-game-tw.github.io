/* 第一關多人版的道具（2026-12-30，試玩版）。只有規則，沒有畫面，房主的電腦在算。畫面在 gadgets.js
   六種，一個字母一種：b 香蕉皮、s 臭襪子、h 氦氣球、c 咖啡、l 手電筒、w 哨子
   G.gf   每個地方藏著哪一種，一個地方一個字，. 是沒有。第一張紙、第二張紙、違禁品的位置和旅客的行李永遠是 .
   G.inv  每個人帶著的 {t:'bs', i:'', c:''}，最多兩個。電腦隊友不翻東西，所以不會有道具，但是會被整
   G.fl   地上的香蕉皮 [編號, x, y, 誰放的, 幾秒放的]
   G.slip 正在滑倒或愣住的 {誰:[b 滑倒｜w 愣住, 從幾秒, 到幾秒]}，誰的代號和塞人一樣
   G.fx   作用中的 {t:{s: 臭到幾秒, h: 聲音尖到幾秒, c: 跑快到幾秒, l: 手電筒亮到幾秒}}
   G.pi   幾秒以前不能再被整；G.us 最近用過的 [第幾次, 幾秒, 哪一種, 誰用的, 用在誰]；G.pk 每個人整到隊友幾次
   被整只有一種保護時間：不管被什麼整，結束後 SAFE 秒內都不會再被別的道具整到 */
self.ITEM_KINDS = 'bshclw';
self.makeItems = (A, LIVE) => {
const {SPOTS, TRAV, mix} = A, KEYS = ['t', 'i', 'c'], r1 = v => Math.round(v*10)/10, env = LIVE.env;
const MAX = 2, DECK = 'bshbsclhw', SLIP = 1.8, DAZE = 1.6, STINK = 5, HIGH = 12, FAST = 8, BOOST = 1.35, SAFE = 20, FAR = 10, LOUD = 8, FLOOR = 8, STEPON = .5;   // 帶幾個、一輪發哪些、滑倒幾秒、愣住幾秒、臭幾秒、聲音尖幾秒、咖啡幾秒、快幾倍、保護幾秒、丟多遠、哨子多遠、地上最多幾塊、多近算踩到
function make(pl, box, mt, pack = DECK){ const no = [pl.n1, pl.n2, pl.it, ...TRAV, ...mt], d = mix(SPOTS.length).filter(k => !no.includes(k)), gf = Array(SPOTS.length).fill('.'); let deck = []; for(const k of d){ if(!deck.length) deck = mix(pack.length).map(i => pack[i]); gf[k] = deck.pop(); } return {gf:gf.join(''), inv:{t:'', i:'', c:''}, fl:[], fn:0, slip:{}, fx:{t:{}, i:{}, c:{}}, pi:{}, us:[], pk:{t:0, i:0, c:0}}; }
// 這個人現在看不看得到這個地方的道具：自己打開過，或已經是開著的空箱。密封盒要安檢員掃過
const seen = (G, k, s) => (G.op[k].includes(s) || G.mt.includes(s)) && (!(s in G.box) || G.sc.includes(s)) && G.gf[s] !== '.' ? G.gf[s] : '';
function take(G, k, s){ if(!Number.isInteger(s) || !SPOTS[s] || G.inv[k].length >= MAX) return; const g = seen(G, k, s); if(!g) return; G.inv[k] += g; G.gf = G.gf.slice(0, s) + '.' + G.gf.slice(s + 1); }
const fx = (G, k, e, t = G.t) => (G.fx[k]?.[e] || 0) > t, safe = (G, q, t = G.t) => (G.pi[q] || 0) > t || !!G.slip[q];
const at = (G, q) => q[1] ? q[0] === 's' ? (([x, y]) => ({x, y, z:0}))(LIVE.where(G, +q[1])) : env.npc(q) : env.eyes(G).find(e => e.k === q);
function fall(G, q, kind, by){ if(G.stuf[q] || LIVE.holder(G, q) || safe(G, q)) return false; const end = r1(G.t + (kind === 'b' ? SLIP : DAZE)); G.slip[q] = [kind, r1(G.t), end]; G.pi[q] = r1(end + SAFE); if(q[0] === 's' && q[1]) LIVE.hold(G, +q[1], end); if(!q[1]){ if(q !== by && by) G.pk[by]++; if(q === 'i' && G.bots.includes('i') && G.jobs[0]?.at) G.jobs[0].at = r1(G.jobs[0].at + end - G.t); } return true; }
function up(G, q){ const s = G.slip[q]; delete G.slip[q]; if(!s) return; if(q[0] === 'w') G.lag[q] = r1((G.lag[q] || 0) + G.t - s[1]); if(G.bk?.[q]) G.bk[q][2] = r1(G.bk[q][2] + G.t - Math.max(s[1], G.bk[q][2])); }
// 丟得到誰：同一層樓、十公尺內、中間沒有牆、沒有被塞著
const canHit = (G, k, q, pos) => { if(k === q || !KEYS.includes(q) || G.stuf[q]) return false; const a = pos(k), b = pos(q); return !!a && !!b && Math.abs(a.z - b.z) < 1.5 && Math.hypot(a.x - b.x, a.y - b.y) < FAR && A.sight(a.x, a.y, b.x, b.y); };
function use(G, k, g, y){ const n = G.inv[k].indexOf(g), me = at(G, k); if(n < 0 || !me || G.stuf[k] || G.slip[k]) return; let to = '';
  if(g === 'b'){ if(!Array.isArray(y) || !y.every(Number.isFinite) || me.z > 1 || Math.hypot(y[0] - me.x, y[1] - me.y) > 4) return; G.fl.push([++G.fn, Math.round(y[0]*100)/100, Math.round(y[1]*100)/100, k, r1(G.t)]); if(G.fl.length > FLOOR) G.fl.shift(); }
  else if(g === 's' || g === 'h'){ if(!canHit(G, k, y, q => at(G, q)) || safe(G, y)) return; to = y; const s = g === 's' ? STINK : HIGH; G.fx[y][g] = r1(G.t + s + .4); G.pi[y] = r1(G.t + s + .4 + SAFE); G.pk[k]++; }
  else if(g === 'c'){ if(fx(G, k, 'c')) return; G.fx[k].c = r1(G.t + FAST); }
  else if(g === 'l'){ if(G.dk <= G.t || fx(G, k, 'l')) return; G.fx[k].l = r1(G.dk); }
  else if(g === 'w'){ for(const q of [...KEYS, 's0', 's1', 's2', 's3', 's4', ...Array.from({length:9}, (_, i) => 'w' + i)]){ if(q === k || q[1] && q[0] === 's' && G.got.some(a => a[0] === +q[1])) continue; const p = at(G, q); if(p && Math.abs(p.z - me.z) < 1.5 && Math.hypot(p.x - me.x, p.y - me.y) < LOUD) fall(G, q, 'w', k); } }
  G.inv[k] = G.inv[k].slice(0, n) + G.inv[k].slice(n + 1); G.us.push([(G.us[G.us.length - 1]?.[0] || 0) + 1, r1(G.t), g, k, to]); if(G.us.length > 4) G.us.shift(); }
// 剛放下的香蕉皮：放的人兩秒半內踩到不算
const ripe = (G, f, q, t = G.t) => t > f[4] + (f[3] === q ? 2.5 : .5);
function step(G, f, q){ if(fall(G, q, 'b', f[3])) G.fl = G.fl.filter(o => o !== f); }
function apply(G, k, c, x, y){ if(c === 'take') take(G, k, x); else if(c === 'use'){ if(typeof x === 'string' && x.length === 1) use(G, k, x, y); } else if(c === 'trip'){ const f = G.fl.find(f => f[0] === x), p = at(G, k); if(f && p && p.z < 1 && ripe(G, f, k) && Math.hypot(p.x - f[1], p.y - f[2]) < 3) step(G, f, k); } else return false; return true; }
// 真人踩到，是在他自己的畫面上算（trip）。電腦隊友、旅客和路人由房主算
function tick(G){ for(const q in G.slip) if(G.t >= G.slip[q][2]) up(G, q); for(const q in G.pi) if(G.pi[q] < G.t) delete G.pi[q]; for(const k of KEYS) for(const e in G.fx[k]) if(G.fx[k][e] < G.t) delete G.fx[k][e]; if(!G.fl.length) return; const list = env.eyes(G).filter(e => !e.h && e.z < 1).map(e => [e.k, e.x, e.y]); for(let i = 0; i < 5; i++) if(!G.got.some(g => g[0] === i)){ const [x, y] = LIVE.where(G, i); list.push(['s' + i, x, y]); } for(let i = 0; i < 9; i++){ const p = env.npc('w' + i); if(p) list.push(['w' + i, p.x, p.y]); }
  for(const f of G.fl.slice()) for(const [q, x, y] of list) if(ripe(G, f, q) && Math.hypot(x - f[1], y - f[2]) < STEPON){ step(G, f, q); if(!G.fl.includes(f)) break; } }
function jump(G, n){ for(const q in G.slip){ G.slip[q][1] += n; G.slip[q][2] += n; } for(const f of G.fl) f[4] += n; for(const u of G.us) u[1] += n; for(const q in G.pi) G.pi[q] += n; for(const k of KEYS) for(const e in G.fx[k]) if(G.fx[k][e] > G.t - n) G.fx[k][e] += n; }
const free = G => { for(const q in G.slip) up(G, q); G.fx = {t:{}, i:{}, c:{}}; };
return {make, apply, tick, jump, free, up, seen, fx, safe, canHit, ripe, MAX, SLIP, DAZE, STINK, HIGH, FAST, BOOST, SAFE, FAR, LOUD, STEPON};
};
