/* 連線，分兩層。
   Wire：把「我的狀態」給同房間的人，拿到「大家的狀態」。每人兩份：fast（位置、聲音，一秒約 10 次）和 slow（房間、遊戲進度、我的要求，有變才送）。
         在 Claude 的頁面用 room 功能；在自己電腦測試（網址加 ?local）用 BroadcastChannel，同一個瀏覽器開三個分頁就是三個人。以後換成 Steam 或別的連線，只要重寫 Wire。
   Room：六碼房間。房主算房間和遊戲進度，其他人只送要求。房主不見 6 秒，由最早進來的人接手。 */
{
const WAIT = 180000, now = () => performance.now(), copy = o => JSON.parse(JSON.stringify(o)), KEYS = ['t', 'i', 'c'], local = /[?&]local\b/.test(location.search);
const roomApi = !local && self.claude && claude.use ? claude.use('room').catch(() => null) : Promise.resolve(null);

async function claudeWire(code){
  const api = await Promise.race([roomApi, new Promise(r => setTimeout(r, 15000, null))]); if(!api) return null;
  const a = await api.join('p-' + code), b = await api.join('g-' + code); let dead = false; b.onPeers(() => 0, () => dead = true);
  return {fast:o => a.presence(o).catch(() => 0), slow:o => b.presence(o).catch(() => 0), up:() => b.connected() && !dead, lost:() => dead,
    peers(){ const f = new Map(a.peers().map(p => [p.peer, p.presence])); return b.peers().filter(p => !p.sameTab && p.kind === 'viewer').map(p => ({slow:p.presence, fast:f.get(p.peer) || {}})); },
    leave(){ a.leave().catch(() => 0); b.leave().catch(() => 0); }}; }

function localWire(code){
  const ch = new BroadcastChannel('cut-' + code), me = {k:Math.random().toString(36).slice(2), fast:{}, slow:{}}, all = new Map(), send = part => ch.postMessage({k:me.k, ...part}), merge = (o, p) => { for(const i in p) if(p[i] === null) delete o[i]; else o[i] = p[i]; };
  ch.onmessage = ({data:d}) => { if(d.bye) return all.delete(d.k); let p = all.get(d.k); if(!p){ all.set(d.k, p = {fast:{}, slow:{}}); send({slow:me.slow, fast:me.fast}); } p.at = now(); if(d.slow) p.slow = d.slow; if(d.fast) p.fast = d.fast; };
  const beat = setInterval(() => { send({slow:me.slow}); for(const [k, p] of all) if(now() - p.at > 3500) all.delete(k); }, 1000); send({slow:{}});
  return {fast(o){ merge(me.fast, o); send({fast:me.fast}); }, slow(o){ merge(me.slow, o); send({slow:me.slow}); }, up:() => true, lost:() => false, peers:() => [...all.values()], leave(){ clearInterval(beat); send({bye:1}); ch.close(); }}; }

/* 存檔：R.sv 是存檔代號，R.crew 是這一局的真人和角色，R.load 是「等原班人馬到齊」（g 有沒有沒玩完的一局、lv、left）。
   大家都在的時候才存，所以有人先走，存檔會停在他離開前的那一刻。
   R：h 房主、ep 換過幾次房主、order 進來的順序、who 名字和進度、seats 角色、ph 在房間 room／選地圖 map／遊戲中 play、G 遊戲進度、ack 處理到誰的第幾個要求 */
class Room {
  constructor(wire, code, me, make, save){ Object.assign(this, {wire, code, me, R:null, host:false, game:null, list:[], n:0, asks:[], seen:new Map(), dirty:true, gAt:0, sent:0, born:now(), open:Date.now(), lost:0, end:'', on:() => 0, last:now()});
    if(make){ this.R = {ep:1, h:me.id, order:[me.id], who:{[me.id]:[me.name, me.done, me.pid]}, seats:{t:null, i:null, c:null}, out:[], ph:'room', lv:0, G:null, ack:{}, no:1}; this.host = true; if(save){ const R = this.R; R.sv = save.id; R.crew = copy(save.crew); R.load = {g:save.g ? 1 : 0, lv:save.lv, left:save.left}; for(const k of KEYS) if(!R.crew.some(c => c.k === k)) R.seats[k] = {bot:1}; } }
    this.quit = new Set(); this.push(true); this.timer = setInterval(() => this.tick(), 100); }
  get seat(){ return this.R ? KEYS.find(k => this.R.seats[k]?.id === this.me.id) || '' : ''; }
  person(id){ return this.list.find(p => p.id === id); }
  name(k){ const s = this.R.seats[k]; return !s ? '' : s.bot ? CORE.t('bot') : this.R.who[s.id]?.[0] || CORE.t('someone'); }
  // 進度最落後的真人。電腦不算
  behind(){ return Object.entries(this.R.who).filter(([id]) => KEYS.some(k => this.R.seats[k]?.id === id)).map(([id, [name, done]]) => ({id, name, done:Math.max(done, this.R.crew?.find(c => this.R.seats[c.k]?.id === id)?.d || 0)})).sort((a, b) => a.done - b.done)[0] || {name:'', done:0}; }
  // 存檔裡還沒回來的人
  away(k){ return this.R.load && !this.R.seats[k] ? this.R.crew.find(c => c.k === k) : null; }
  // 認人：先看瀏覽器代號，同一台有兩個人就看名字；換了瀏覽器的人，名字一樣也算
  home(id){ const R = this.R, [n, , p] = R.who[id] || [], free = R.crew.filter(c => !R.seats[c.k]); return free.find(c => c.p === p && c.n === n) || free.find(c => c.p === p) || free.find(c => c.n === n); }
  store(){ const R = this.R, G = R?.G; if(!G || !this.game || R.ph !== 'play' || !R.sv || !this.seat || G.bots.length !== 3 - R.crew.length) return; const g = G.phase === 'end' ? null : copy(G), key = R.sv + JSON.stringify(g); if(key === this.kept) return; this.kept = key; CORE.saves.put({id:R.sv, at:Date.now(), lv:R.lv, left:this.game.time(G), crew:R.crew.map(c => ({...c, d:Math.max(c.d, R.who[R.seats[c.k]?.id]?.[1] || 0)})), g}); }
  full(){ return !!this.R && KEYS.every(k => this.R.seats[k]); }
  // 還沒選角色的人。可以開始：位子都滿、至少一個是真人、房間裡每個人都有角色（沒角色的人進不了關卡）
  idle(){ return this.R.order.filter(id => !KEYS.some(k => this.R.seats[k]?.id === id)); }
  bots(){ return KEYS.every(k => this.R.seats[k]?.bot); }
  set(){ return this.full() && !this.bots() && !this.idle().length; }
  ask(...c){ if(!this.R) return; if(this.host){ this.obey(this.me.id, c); this.on(); } else { this.asks.push([++this.n, c]); if(this.asks.length > 20) this.asks.shift(); this.push(true); } }
  // 開局先等每個人看完漫畫，時間才開始走。R.hold 是還沒看完的人；空的或 null 就是開始了。電腦不用等，最多等 WAIT
  hold(){ const R = this.R; R.hold = KEYS.map(k => R.seats[k]?.id).filter(Boolean); this.holdAt = now(); }
  ready(){ if(this.R?.hold?.includes(this.me.id)) this.ask('ready', this.R.no); }
  get waiting(){ const R = this.R; return (R?.hold || []).map(id => R.who[id]?.[0] || CORE.t('someone')); }
  fast(o){ this.wire.fast(o); }
  push(force){ if(!force && !this.dirty) return; this.dirty = false; this.sent = now(); this.wire.slow({id:this.me.id, b:this.open, n:this.me.name, d:this.me.done, p:this.me.pid, a:this.asks.length ? copy(this.asks) : null, r:this.host ? this.slim() : null}); }
  // 送來的只有最近的紀錄，跟自己手上的合起來，整局才翻得到。接著玩存檔時，前面的從自己的存檔拿
  whole(old){ const G = this.R.G; if(!G) return; this.spread(G, old?.no === this.R.no ? old.G : null); const kept = old?.G && old.no === this.R.no ? null : CORE.saves.get(this.R.sv)?.g, L = old?.G && old.no === this.R.no ? old.G.log : kept && (this.R.re || JSON.stringify(kept.c) === JSON.stringify(G.c)) ? kept.log : null; if(!L?.length) return; const have = new Set(G.log.map(l => l[4])); G.log = [...L.filter(l => !have.has(l[4]) && l[4] <= G.ln), ...G.log].sort((a, b) => a[4] - b[4]); }
  // 第一關新玩法：op 翻過的地方（每人一串位元）、box 密封盒、gf 道具，壓短再送
  squeeze(G){ if(typeof G?.gf !== 'string' || G.zz) return; const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', K = '.bshclw', n = G.gf.length; G.zz = [n, ['t', 'i', 'c'].map(k => { let s = ''; for(let i = 0; i < n; i += 6){ let v = 0; for(let j = 0; j < 6; j++) if(G.op[k].includes(i + j)) v |= 1 << j; s += A[v]; } return s; }), Object.entries(G.box).map(([k, v]) => A[k >> 6] + A[k & 63] + A[v + 2]).join(''), G.gf.match(/..?/g).map(p => A[K.indexOf(p[0])*7 + (p[1] ? K.indexOf(p[1]) : 0)]).join('')]; delete G.op; delete G.box; delete G.gf; }
  spread(G, old){ if(!G?.zz) return; const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', K = '.bshclw', [n, op, box, gf] = G.zz; delete G.zz; G.op = {}; ['t', 'i', 'c'].forEach((k, q) => { const a = []; for(let i = 0; i < n; i++) if(A.indexOf(op[q][i/6 | 0]) >> i % 6 & 1) a.push(i); const was = (old?.op?.[k] || []).filter(i => a.includes(i)); G.op[k] = [...was, ...a.filter(i => !was.includes(i))]; }); G.box = {}; for(let i = 0; i < box.length; i += 3) G.box[A.indexOf(box[i])*64 + A.indexOf(box[i + 1])] = A.indexOf(box[i + 2]) - 2; G.gf = [...gf].map(c => K[A.indexOf(c)/7 | 0] + K[A.indexOf(c) % 7]).join('').slice(0, n); }
  // 一次最多送 4 KB（平台規定），太長就先丟掉最舊的紀錄
  slim(){ const r = copy(this.R); if(r.G) { r.G.log = r.G.log.slice(-40); this.squeeze(r.G); } const big = () => new TextEncoder().encode(JSON.stringify(r)).length > 3600; while(r.G?.log.length > 3 && big()) r.G.log.shift(); return r; }
  leave(why = ''){ if(this.end) return; if(!why) this.store(); this.end = why || 'left'; clearInterval(this.timer); this.wire.slow({id:this.me.id, bye:1, r:null, a:null}); setTimeout(() => this.wire.leave(), 150); this.on(); }

  tick(){ const t = now(), dt = Math.min(5, (t - this.last)/1000); this.last = t; if(this.end) return;
    const had = this.list.length, L = new Map(); for(const p of this.wire.peers()){ const s = p.slow; if(typeof s.id === 'string' && s.id.length < 40 && s.id !== this.me.id && !((L.get(s.id)?.slow.b || 0) >= (s.b || 0) && L.has(s.id))) L.set(s.id, {id:s.id, slow:s, fast:p.fast}); } this.list = [...L.values()]; for(const p of this.list) if(p.slow.bye) this.quit.add(p.id); else { this.quit.delete(p.id); this.seen.set(p.id, t); }
    // 同一個人有兩條連線（剛重新整理，舊的那條還沒消失）：聽新的那條（b 是打開的時間）
    // 看誰是房主：換過比較多次的優先，一樣就看代號，所以大家的答案會一樣
    let best = null; for(const p of this.list){ const r = p.slow.r; if(r && !p.slow.bye && r.h === p.id && Number.isInteger(r.ep) && r.seats && Array.isArray(r.order) && (!best || r.ep > best.ep || r.ep === best.ep && r.h < best.h)) best = r; }
    if(best && this.host && (best.ep > this.R.ep || best.ep === this.R.ep && best.h < this.me.id)) this.host = false;
    if(best && !this.host && best !== this.raw && !(this.R && best.ep < this.R.ep)){ this.raw = best; const old = this.R; this.R = copy(best); this.whole(old); this.gotAt = t; const a = this.R.ack[this.me.id] || 0; if(!old && this.n < a + this.asks.length){ this.asks.forEach((q, i) => q[0] = a + i + 1); this.n = a + this.asks.length; this.dirty = true; }   // 重新整理過的人從頭編號，房主會以為是做過的事，所以接著房主記得的號碼往下編
      if(this.asks.length && this.asks[0][0] <= a){ this.asks = this.asks.filter(q => q[0] > a); this.dirty = true; } this.lost = 0; this.on(); }
    if(this.host) this.rule(t, dt); else if(this.R){ if(best) this.lost = t; if(this.R.out.includes(this.me.id)) return this.leave('kicked'); if(!this.R.order.includes(this.me.id)){ if(t - this.born > 5000) return this.leave('full'); } else if(!best && t - (this.lost || t) > (this.quit.has(this.R.h) ? 200 : 6000)){ const next = this.R.order.find(id => id === this.me.id || !this.quit.has(id) && t - (this.seen.get(id) ?? -1e9) < 3000); if(next === this.me.id){ this.R.ep++; this.R.h = this.me.id; this.R.ack = this.R.ack || {}; this.host = true; this.dirty = true; this.R.order = [this.me.id, ...this.R.order.filter(i => i !== this.me.id)]; const mine = this.asks.filter(q => q[0] > (this.R.ack[this.me.id] || 0)); this.asks = []; for(const [n, c] of mine){ this.R.ack[this.me.id] = n; try { this.obey(this.me.id, c); } catch(e){ console.warn(e); } } this.on('host'); } } if(!this.lost) this.lost = t; }
    else if(t - this.born > 6000) return this.leave('none');
    if(this.wire.lost()) return this.leave('lost'); if(had !== this.list.length) this.on(); if(t - (this.keptAt || 0) > 3000){ this.keptAt = t; this.store(); } this.push(t - this.sent > 4000 && this.host); }

  rule(t, dt){ const R = this.R, was = JSON.stringify([R.order, R.who, R.seats, R.ph, R.lv, R.out, R.ack]);
    for(const p of this.list){ const s = p.slow; if(R.out.includes(p.id)) continue; if(s.bye){ if(R.order.includes(p.id)) this.gone(p.id); continue; } if(!R.order.includes(p.id)){ if(R.order.length >= 3 || R.ph === 'play' && !KEYS.some(k => R.seats[k]?.id === p.id)) continue; R.order.push(p.id); if(R.ph === 'map') R.ph = 'room'; }
      R.who[p.id] = [CORE.clean(s.n, 8) || CORE.t('someone'), Math.max(0, Math.min(CORE.LEVELS, s.d | 0)), CORE.clean(s.p, 10)]; const a = R.ack[p.id] || 0; if(Array.isArray(s.a)) for(const q of s.a.slice(0, 20)) if(Array.isArray(q) && q[0] > (R.ack[p.id] || 0) && Array.isArray(q[1])){ if(q[1][0] === 'g' && !this.game) break; R.ack[p.id] = q[0]; try { this.obey(p.id, q[1]); } catch(e){ console.warn(e); } } }
    for(const id of R.order.slice()) if(id !== this.me.id && t - (this.seen.get(id) ?? this.born) > (this.quit.has(id) ? -1 : R.ph === 'play' ? 60000 : 5000)) this.gone(id);
    R.who[this.me.id] = [this.me.name || CORE.t('someone'), this.me.done, this.me.pid]; if(R.load && R.ph === 'room') for(const id of R.order) if(!KEYS.some(k => R.seats[k]?.id === id)){ const c = this.home(id); if(c) R.seats[c.k] = {id}; }
    if(R.ph === 'play' && this.game && R.G?.v !== this.game.V) { const up = R.re && R.G && this.game.fix?.(R.G); if(!up){ R.G = this.game.make(R.seats); R.re = 0; } this.dirty = true; } if(R.ph === 'play' && this.game && R.G) for(const k of KEYS) if(R.seats[k]?.bot && !R.G.bots.includes(k)){ this.game.left(R.G, k); if(!R.G.bots.includes(k)) R.G.bots.push(k); this.dirty = true; }   // 舊版的存檔先試著補上新玩法，補不了才開新的一局
    if(R.ph === 'play' && R.hold && (R.hold = R.hold.filter(id => KEYS.some(k => R.seats[k]?.id === id)), !R.hold.length || t - (this.holdAt ??= t) > WAIT)){ R.hold = null; this.dirty = true; }
    if(R.ph === 'play' && this.game && R.G && !R.hold && this.game.tick(R.G, dt)) this.dirty = true; if(R.ph === 'play' && R.G && t - this.sent > 2000) this.dirty = true;
    if(was !== JSON.stringify([R.order, R.who, R.seats, R.ph, R.lv, R.out, R.ack])) this.dirty = true; if(this.dirty) this.on(); }
  // 房主還在載入時有人離開也要換成電腦，不然這一局永遠開不了
  gone(id){ const R = this.R; R.order = R.order.filter(i => i !== id); delete R.who[id]; delete R.ack[id]; this.seen.delete(id); for(const k of KEYS) if(R.seats[k]?.id === id){ if(R.ph === 'play'){ R.seats[k] = {bot:1}; if(R.G && this.game) this.game.left(R.G, k); } else R.seats[k] = null; if(R.ph === 'map') R.ph = 'room'; } this.dirty = true; }
  // 房主處理要求。host 才能做的事，在這裡檢查，不相信別人送來的
  obey(id, [c, x, ...rest]){ const R = this.R, host = id === this.me.id, mine = KEYS.find(k => R.seats[k]?.id === id); this.dirty = true;
    if(c === 'ready'){ if(R.hold && x === R.no) R.hold = R.hold.filter(i => i !== id); return; }
    if(c === 'g'){ if(mine && this.game && R.G) this.game.apply(R.G, mine, [x, ...rest]); return; }
    if(R.load?.g && /^(seat|stand|bot|map)$/.test(c)) return;
    if(c === 'seat' && R.ph === 'room' && KEYS.includes(x) && (!R.seats[x] || host && R.seats[x].bot)){ if(mine) R.seats[mine] = null; R.seats[x] = {id}; }
    if(c === 'stand' && R.ph === 'room' && mine) R.seats[mine] = null;
    if(!host) return; if(c === 'resume' && R.load?.g && R.ph === 'room' && this.set()){ const s = CORE.saves.get(R.sv); if(s?.g){ R.ph = 'play'; R.lv = s.lv; R.G = copy(s.g); R.re = 1; R.no++; } R.load = null; return; }
    if(c === 'bot' && R.ph === 'room' && KEYS.includes(x)){ if(!R.seats[x]) R.seats[x] = {bot:1}; else if(R.seats[x].bot) R.seats[x] = null; }
    if(c === 'kick' && x !== this.me.id && R.order.includes(x)){ R.out.push(x); this.gone(x); }
    if(c === 'map' && R.ph === 'room' && this.set()){ R.ph = 'map'; R.load = null; } if(c === 'back'){ R.ph = 'room'; R.G = null; }
    if(c === 'go' && R.ph === 'map' && this.set() && CORE.MULTI.includes(x) && CORE.open(x, this.behind().done)){ R.ph = 'play'; R.lv = x; R.G = null; R.re = 0; R.no++; this.hold(); const old = R.crew, who = c => c.p + c.n; R.crew = KEYS.filter(k => R.seats[k].id).map(k => { const [n, d, p] = R.who[R.seats[k].id]; return {p, n, d, k}; }); if(!R.sv || !old || old.map(who).sort().join() !== R.crew.map(who).sort().join()) R.sv = Math.random().toString(36).slice(2, 10); }
    if(c === 'again' && R.ph === 'play'){ R.G = null; R.re = 0; R.no++; this.hold(); } }
}
self.NET = {KEYS, local, Room, async open(code, me, make, save){ const wire = local ? localWire(code) : await publicWire(code); return wire && new Room(wire, code, me, make, save); }, able:async () => true};
}
