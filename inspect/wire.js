/* 公開網頁的連線，不用登入。介面和 net.js 的 Wire 一樣：fast、slow、up、lost、peers、leave。
   先用 Supabase Realtime 廣播找到同房間的人（不存任何資料），再用 WebRTC 讓玩家的瀏覽器直接互傳。
   直接互傳不通的人（有些公司網路、行動網路）改走 Supabase 轉送，次數減少，免費額度才夠：每秒 100 則、每月 200 萬則。
   訊息 {k 誰, to 給誰, t 種類}：hi 剛進來、s 房間和要求 d、f 位置和聲音 d、b 還在（n 是 s 的編號，發現漏收就用 q 要一份）、x 離開、o 和 a 是 WebRTC 的牽線 */
{
const URL_ = 'wss://dqskygbnqseqyafscalb.supabase.co/realtime/v1/websocket', KEY = 'sb_publishable_XpH0MueRSL4m2ShpcZyEEQ_o5Kfdzvq';
const ICE = [{urls:['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302']}, {urls:'stun:stun.cloudflare.com:3478'}];
const GONE = 4500, MOST = 8, now = () => performance.now(), relayOnly = /[?&]relay\b/.test(location.search), merge = (o, p) => { for(const i in p) if(p[i] === null) delete o[i]; else o[i] = p[i]; };

self.publicWire = code => new Promise(done => {
  const me = {k:Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 6), fast:{}, slow:{}}, all = new Map(), topic = 'realtime:cut-inspect-1-' + code;
  let ws = null, up = false, dead = false, tries = 0, ref = 0, timer = 0, ns = 0, nf = 0, heard = now(), asked = 0, beat = now(), pinged = 0, fastAt = 0, spot = '', voice = 0, looked = now(), hi = 0, hiAt = 0, met = false, answered = false;
  const finish = v => { if(!answered){ answered = true; done(v); } };

  /* ---------- Supabase ---------- */
  const raw = (event, payload, to = topic) => { if(ws?.readyState === 1) ws.send(JSON.stringify({topic:to, event, payload, ref:String(++ref), join_ref:'1'})); };
  const cast = m => { if(up) raw('broadcast', {type:'broadcast', event:'m', payload:{k:me.k, ...m}}); };
  function link(){ if(dead || ws) return; let w; try { w = new WebSocket(`${URL_}?apikey=${KEY}&vsn=1.0.0`); } catch { return again(); } ws = w; const slow = setTimeout(() => { if(ws === w && !up) w.close(); }, 8000);
    w.onopen = () => raw('phx_join', {config:{broadcast:{self:false, ack:false}, presence:{key:''}, postgres_changes:[], private:false}});
    w.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } if(w !== ws) return; heard = now(); asked = 0;
      if(m.topic !== topic) return; if(m.event === 'phx_reply' && !up){ if(m.payload?.status !== 'ok') return w.close(); up = true; tries = 0; clearTimeout(slow); hi = 4; hello(); finish(api); } else if(m.event === 'phx_error' || m.event === 'phx_close') w.close(); else if(m.event === 'broadcast') take(m.payload?.payload, null); };
    w.onclose = w.onerror = () => { clearTimeout(slow); if(w !== ws) return; ws = null; up = false; try { w.close(); } catch {} again(); }; }
  function again(){ clearTimeout(timer); if(!dead) timer = setTimeout(link, Math.min(8000, 500*2**tries++)); }
  const hello = () => { hiAt = now(); cast({t:'hi', n:ns, d:me.slow}); };

  /* ---------- 收 ---------- */
  function take(m, via){ if(dead || !m || typeof m.k !== 'string' || !m.k || m.k.length > 20 || m.k === me.k || m.to && m.to !== me.k) return; let p = all.get(m.k);
    if(m.t === 'x'){ if(p){ shut(p); all.delete(m.k); } return; }
    if(!p){ if(all.size >= MOST) return; all.set(m.k, p = {k:m.k, fast:{}, slow:{}, ns:-1, nf:-1, tries:0, next:0}); if(m.t !== 'hi') cast({t:'hi', n:ns, d:me.slow}); }
    p.at = now(); if(m.t === 'hi') tell(p);
    if((m.t === 's' || m.t === 'hi') && m.d && typeof m.d === 'object' && m.n >= p.ns){ p.ns = m.n; p.slow = m.d; p.said = true; met = true; hi = 0; }
    if(m.t === 'b' && m.n > p.ns && p.at - (p.q || 0) > 400){ p.q = p.at; cast({t:'q', to:p.k}); } if(m.t === 'q') tell(p);
    if(m.t === 'f' && m.d && typeof m.d === 'object' && m.n > p.nf){ p.nf = m.n; p.fast = m.d; }
    if(m.t === 'o') answer(p, m); if(m.t === 'a' && p.pc && p.try === m.i && p.pc.signalingState === 'have-local-offer') p.pc.setRemoteDescription({type:'answer', sdp:String(m.sdp)}).catch(() => shut(p)); }

  /* ---------- 直接互傳：代號小的那一邊負責牽線，斷了也由他重來 ---------- */
  const direct = p => p.S?.readyState === 'open', flows = p => p.F?.readyState === 'open';
  function shut(p){ const pc = p.pc; p.pc = p.S = p.F = null; if(pc){ pc.onconnectionstatechange = null; pc.close(); } }
  function begin(p){ shut(p); const pc = p.pc = new RTCPeerConnection({iceServers:ICE}); pc.onconnectionstatechange = () => { if(p.pc === pc && /failed|closed/.test(pc.connectionState)) shut(p); };
    const hook = (c, n) => { p[n] = c; c.onmessage = e => { try { take({...JSON.parse(e.data), k:p.k}, p); } catch {} }; c.onopen = () => { if(n === 'S'){ p.tries = 0; tell(p); } }; c.onclose = () => { if(p[n] === c) shut(p); }; };
    hook(pc.createDataChannel('s', {negotiated:true, id:1}), 'S'); hook(pc.createDataChannel('f', {negotiated:true, id:2, ordered:false, maxRetransmits:0}), 'F'); return pc; }
  // 等瀏覽器找好所有路徑再一次送出，最多等 1.5 秒
  const ready = pc => new Promise(r => { if(pc.iceGatheringState === 'complete') return r(); setTimeout(r, 1500); pc.onicegatheringstatechange = () => pc.iceGatheringState === 'complete' && r(); });
  async function offer(p){ p.next = now() + (++p.tries < 4 ? 10000 : 60000); const id = p.try = Math.random().toString(36).slice(2, 10), pc = begin(p); try { await pc.setLocalDescription(await pc.createOffer()); await ready(pc); if(p.pc === pc) cast({t:'o', to:p.k, i:id, sdp:pc.localDescription.sdp}); } catch { if(p.pc === pc) shut(p); } }
  async function answer(p, m){ if(relayOnly || !self.RTCPeerConnection) return; const pc = begin(p); try { await pc.setRemoteDescription({type:'offer', sdp:String(m.sdp)}); await pc.setLocalDescription(await pc.createAnswer()); await ready(pc); if(p.pc === pc) cast({t:'a', to:p.k, i:m.i, sdp:pc.localDescription.sdp}); } catch { if(p.pc === pc) shut(p); } }

  /* ---------- 送 ---------- */
  const post = (c, m) => { try { c.send(JSON.stringify(m)); } catch {} };
  const tell = p => { const m = {t:'s', n:ns, d:me.slow}; if(direct(p)) post(p.S, m); else cast({...m, to:p.k}); };
  function slow(o){ merge(me.slow, o); ns++; const m = {t:'s', n:ns, d:me.slow}; me.b = now() - 1000; let miss = false; for(const p of all.values()) if(direct(p)) post(p.S, m); else miss = true; if(miss) cast(m); }
  function fast(o){ merge(me.fast, o); nf++; const m = {t:'f', n:nf, d:me.fast}, t = now(); let miss = false; for(const p of all.values()) if(flows(p)){ if(p.F.bufferedAmount < 65536) post(p.F, m); } else miss = true; if(!miss) return;
    // 轉送：說話時每包都送；走動一秒 4 次；站著一秒 1 次
    const v = me.fast.v?.[0] || 0, s = JSON.stringify([me.fast.p?.slice(0, 7), me.fast.s, me.fast.p?.[8]]); if(v === voice && t - fastAt < (s === spot ? 1000 : 250)) return; voice = v; spot = s; fastAt = t; cast(m); }

  const tick = setInterval(() => { const t = now(); peers();
    if(hi && !met && up && t - hiAt > 1200){ hi--; hello(); }
    if(t - beat > 25000){ beat = t; raw('heartbeat', {}, 'phoenix'); }
    // 隊友沒有聲音時，先問伺服器在不在，才分得出是他斷線還是我斷線
    if([...all.values()].some(p => t - p.at > 2500) && t - pinged > 2000){ pinged = t; asked ||= t; raw('heartbeat', {}, 'phoenix'); }
    let miss = false; for(const p of all.values()){ if(direct(p)){ if(t - (p.b || 0) > 1000){ p.b = t; post(p.S, {t:'b'}); } } else { miss = true; if(!relayOnly && self.RTCPeerConnection && up && me.k < p.k && t > p.next) offer(p); } }
    if(miss && t - (me.b || 0) > 1500){ me.b = t; cast({t:'b', n:ns}); } }, 250);
  // 手機切到別的 App 再回來，中間沒有在跑，不能當成大家都斷線
  function peers(){ const t = now(), gap = t - looked; looked = t; if(gap > 2000) for(const p of all.values()) p.at = Math.max(p.at, t - 500); for(const [k, p] of all) if(t - p.at > GONE){ shut(p); all.delete(k); } return [...all.values()].filter(p => p.said).map(p => ({slow:p.slow, fast:p.fast})); }
  const bye = () => { cast({t:'x'}); for(const p of all.values()) if(direct(p)) post(p.S, {t:'x'}); };
  function leave(){ if(dead) return; bye(); dead = true; clearInterval(tick); clearTimeout(timer); removeEventListener('pagehide', bye); setTimeout(() => { for(const p of all.values()) shut(p); all.clear(); const w = ws; ws = null; w?.close(); }, 200); }
  addEventListener('pagehide', bye);
  const api = {fast, slow, peers, leave, up:() => up, lost:() => met && asked > 0 && now() - asked > 4000 && now() - heard > 4000 && ![...all.values()].some(p => direct(p) && now() - p.at < 2500), how:() => [...all.values()].map(p => direct(p) ? 'direct' : 'relay')};
  link(); setTimeout(() => { if(!answered){ leave(); finish(null); } }, 15000);
});
}
