/* 語音。麥克風 → 16 kHz 單聲道 → 4 位元 ADPCM → 每 0.1 秒一包（約 1.1 KB），跟位置一起送。每包都附上前一包，掉一包也聽不出來。
   距離 12 公尺內是原音，更遠就變成對講機的聲音，所以大地圖上隨時都能說話 */
{
const RATE = 16000, SIZE = 1600, NEAR = 12, STEP = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767], MOVE = [-1, -1, -1, -1, 2, 4, 6, 8];
const cap = (v, a, b) => v < a ? a : v > b ? b : v;
function walk(s, n){ const st = STEP[s.i]; let d = st >> 3; if(n & 4) d += st; if(n & 2) d += st >> 1; if(n & 1) d += st >> 2; s.p = cap(s.p + (n & 8 ? -d : d), -32768, 32767); s.i = cap(s.i + MOVE[n & 7], 0, 88); return s.p; }
// 每包開頭記下目前的狀態，所以每一包都能自己解開
function pack(f, s){ const out = new Uint8Array(3 + f.length/2); out[0] = s.p & 255; out[1] = s.p >> 8 & 255; out[2] = s.i; for(let k = 0; k < f.length; k++){ let d = cap(Math.round(f[k]*32767), -32768, 32767) - s.p, n = 0, st = STEP[s.i]; if(d < 0){ n = 8; d = -d; } if(d >= st){ n |= 4; d -= st; } st >>= 1; if(d >= st){ n |= 2; d -= st; } st >>= 1; if(d >= st) n |= 1; walk(s, n); out[3 + (k >> 1)] |= k & 1 ? n << 4 : n; } let b = ''; for(const v of out) b += String.fromCharCode(v); return btoa(b); }
function unpack(t){ const b = atob(t); if(b.length !== 3 + SIZE/2) return null; const c = i => b.charCodeAt(i), s = {p:(c(0) | c(1) << 8) << 16 >> 16, i:cap(c(2), 0, 88)}, f = new Float32Array(SIZE); for(let k = 0; k < SIZE; k++) f[k] = walk(s, k & 1 ? c(3 + (k >> 1)) >> 4 : c(3 + (k >> 1)) & 15)/32768; return f; }

const S = CORE.set, V = {on:false, held:false, level:0, err:'', test:false, others:new Map(), out:null}; let ctx = null, main = null, mic = null, buf = new Float32Array(SIZE), at = 0, pos = 0, prev = 0, code = {p:0, i:0}, seq = 0, last = '', tail = 0;
const gain = () => S.master/100*S.voice/100;
function audio(){ if(!ctx){ ctx = new (self.AudioContext || self.webkitAudioContext)(); main = ctx.createGain(); main.gain.value = gain(); main.connect(ctx.destination); route(); } if(ctx.state === 'suspended') ctx.resume().catch(() => 0); return ctx; }
function route(){ if(ctx?.setSinkId) ctx.setSinkId(S.outDev || '').catch(() => 0); }
CORE.on((k) => { if(main && (k === 'master' || k === 'voice')) main.gain.value = gain(); if(k === 'outDev') route(); if(k === 'mic' && mic) mic.vol.gain.value = S.mic/100; if(k === 'inDev' && mic) start(); });

async function start(){ stop(); V.err = ''; const md = navigator.mediaDevices; if(!md?.getUserMedia){ V.err = 'none'; return false; }
  const want = {echoCancellation:true, noiseSuppression:true, autoGainControl:true}; let st;
  try { st = await md.getUserMedia({audio:S.inDev ? {...want, deviceId:{exact:S.inDev}} : want}); } catch(e){ if(S.inDev && /NotFound|Overconstrained/.test(e.name)) try { st = await md.getUserMedia({audio:want}); } catch(e2){ e = e2; } if(!st){ V.err = e.name === 'NotAllowedError' ? 'denied' : e.name === 'NotFoundError' ? 'missing' : 'busy'; return false; } }
  audio(); const src = ctx.createMediaStreamSource(st), vol = ctx.createGain(), low = ctx.createBiquadFilter(), sink = ctx.createGain(); vol.gain.value = S.mic/100; low.type = 'lowpass'; low.frequency.value = 7000; sink.gain.value = 0; let tap;
  try { await ctx.audioWorklet.addModule('mic-worklet.js'); tap = new AudioWorkletNode(ctx, 'mic', {numberOfOutputs:1}); tap.port.onmessage = e => feed(e.data); } catch { tap = ctx.createScriptProcessor(1024, 1, 1); tap.onaudioprocess = e => feed(e.inputBuffer.getChannelData(0)); }
  src.connect(vol).connect(low).connect(tap).connect(sink).connect(ctx.destination); mic = {st, src, vol, low, tap, sink}; at = pos = 0; st.getTracks().forEach(t => t.onended = () => { if(mic?.st === st){ stop(); V.err = 'missing'; V.change?.(); } }); V.on = true; return true; }
function stop(){ if(mic){ mic.st.getTracks().forEach(t => t.stop()); for(const n of [mic.src, mic.vol, mic.low, mic.tap, mic.sink]) n.disconnect(); if(mic.tap.port) mic.tap.port.onmessage = null; } mic = null; V.on = false; V.level = 0; V.test = false; }

// 換成 16 kHz，湊滿 0.1 秒就包起來
function feed(f){ const r = ctx.sampleRate/RATE; for(; pos < f.length; pos += r){ const i = Math.floor(pos), a = i ? f[i - 1] : prev; buf[at++] = a + (f[i] - a)*(pos - i); if(at === SIZE){ at = 0; block(); } } pos -= f.length; prev = f[f.length - 1]; }
function block(){ let e = 0; for(const v of buf) e += v*v; e = Math.sqrt(e/SIZE); V.level = Math.min(1, e*6); if(V.test){ play('test', buf.slice(), 1); }
  // 一直開著時，太小聲就不送，省流量；說完再多送 0.4 秒，句尾才不會被切掉
  if(e > .008) tail = 4; else tail--; const live = !V.test && (S.talk === 'hold' ? V.held : tail > 0); if(!live){ if(last){ last = ''; V.send?.(null, 0); } V.talking = false; return; } V.talking = true; const p = pack(buf, code); V.send?.([++seq, last, p], Math.round(V.level*100)/100); last = p; }

function lane(id){ let o = V.others.get(id); if(o) return o; audio(); const inn = ctx.createGain(), near = ctx.createGain(), far = ctx.createGain(), hi = ctx.createBiquadFilter(), lo = ctx.createBiquadFilter(), dirt = ctx.createWaveShaper(); hi.type = 'highpass'; hi.frequency.value = 480; lo.type = 'lowpass'; lo.frequency.value = 2700; dirt.curve = Float32Array.from({length:257}, (_, i) => Math.tanh((i/128 - 1)*2.2)*.8); inn.connect(near).connect(main); inn.connect(hi).connect(lo).connect(dirt).connect(far).connect(main); far.gain.value = 0; o = {inn, near, far, next:0, seq:0, mute:false, lv:0}; V.others.set(id, o); return o; }
function play(id, f, loud){ const o = lane(id); if(ctx.state !== 'running') return; const b = ctx.createBuffer(1, f.length, RATE), n = ctx.createBufferSource(), t = ctx.currentTime; b.copyToChannel(f, 0); n.buffer = b; n.connect(o.inn); if(o.next < t + .02 || o.next > t + .7) o.next = t + .14; n.start(o.next); o.next += f.length/RATE; }
/* 收到一包 [編號, 前一包, 這一包]。同一包會看到很多次，用編號分辨 */
function take(id, v){ if(!Array.isArray(v) || !Number.isInteger(v[0])) return; const o = lane(id); if(v[0] === o.seq || o.mute) return; const gap = v[0] - o.seq; if(gap < 0 && gap > -20) return; try { if(gap === 2 && v[1]){ const f = unpack(String(v[1])); if(f) play(id, f); } const f = unpack(String(v[2])); if(f){ play(id, f); o.got = (o.got || 0) + 1; } } catch {} o.seq = v[0]; }
function where(id, d){ const o = V.others.get(id); if(!o) return; const k = d === null ? 0 : cap((d - NEAR + 2)/4, 0, 1), t = ctx.currentTime; o.near.gain.setTargetAtTime(1 - k, t, .08); o.far.gain.setTargetAtTime(k, t, .08); }
const drop = id => { const o = V.others.get(id); if(o){ o.inn.disconnect(); V.others.delete(id); } };
async function devices(){ try { const a = await navigator.mediaDevices.enumerateDevices(), of = k => a.filter(d => d.kind === k && d.deviceId && d.label); return {inn:of('audioinput'), out:self.AudioContext && 'setSinkId' in AudioContext.prototype ? of('audiooutput') : []}; } catch { return {inn:[], out:[]}; } }
self.VOICE = Object.assign(V, {start, stop, take, where, drop, devices, audio, pack, unpack, SIZE, ctx:() => ctx});
}
