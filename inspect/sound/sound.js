/* 遊戲音效。試聽頁和遊戲用同一支。
   SND.base = 'snd/';  await SND.ready();            讀 sounds.json
   聲音分六包：air、dock、train、step、ui、multi，用到才載；SND.pack('air') 可以先載
   SND.wake()                                        第一次點擊時呼叫，瀏覽器才准出聲
   SND.play('air_key', {vol, pan, rate, at})         播一次，回傳 {stop()}
   SND.loop('dock_amb', {vol, fade})                 循環，同名只會有一個；SND.end('dock_amb') 淡出停止；SND.tune('air_belt', .3) 改它的大小聲
   SND.step('tile', 't')                             腳步；地板 tile/stone/iron/wood/rug，角色 t 翻譯官、i 安檢員、c 監控員
   SND.set('music', 60)                              master、music、sfx 0~100，voice 0~200，名稱和大廳設定相同
   SND.talk(true)                                    有人說話：音樂和環境聲自動變小，機關聲小一點
   SND.enter('dock')                                 進關：環境聲加音樂；SND.leave() 離開
   SND.walk(dt, 速度, 地板, 角色)                    每一格呼叫，自己算什麼時候踩一步；跳起來或站著就傳速度 0
   SND.mute(true)                                    全部靜音，不改音量設定
   SND.voiceOut()                                    語音可以接到這個節點 */
{
const SET = {master:80, music:60, sfx:80, voice:100}, BUS = {ui:'ui', fx:'act', step:'act', sting:'act', amb:'amb', music:'music', voice:'voice'};
const DUCK = {music:.3, amb:.35, act:.6, ui:.8, voice:1};
let ctx = null, out, info = null, talking = false, still = false; const bus = {}, files = new Map(), packs = new Map(), loops = new Map(), live = new Set(), last = {};
const level = b => (b === 'music' ? SET.music : b === 'voice' ? SET.voice : SET.sfx)/100*(b === 'voice' ? 1 : 1.4)*(talking ? DUCK[b] : 1);
function wake(){
  if(!ctx){
    ctx = new (self.AudioContext || self.webkitAudioContext)(); out = ctx.createGain(); out.gain.value = still ? 0 : SET.master/100;
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -8; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = .003; lim.release.value = .2; out.connect(lim).connect(ctx.destination);
    for(const b in DUCK){ bus[b] = ctx.createGain(); bus[b].gain.value = level(b); bus[b].connect(out); }
  }
  return ctx.state === 'running' ? Promise.resolve() : ctx.resume();
}
const turn = (p, v, s) => { p.cancelScheduledValues(ctx.currentTime); p.setTargetAtTime(v, ctx.currentTime, s); };
function levels(s = .03){ if(!ctx) return; turn(out.gain, still ? 0 : SET.master/100, .03); for(const b in bus) turn(bus[b].gain, level(b), s); }
const ready = () => info ? Promise.resolve(info) : fetch(SND.base + 'sounds.json').then(r => { if(!r.ok) throw Error('sounds.json ' + r.status); return r.json(); }).then(j => info = j);
function pack(p){ if(!packs.has(p)){ const j = fetch(`${SND.base}${p}.json`).then(r => { if(!r.ok) throw Error(p + ' ' + r.status); return r.json(); }); j.catch(() => packs.delete(p)); packs.set(p, j); } return packs.get(p); }
function load(name){
  if(!files.has(name)){
    const p = ready().then(i => { if(!i[name]) throw Error('沒有這個聲音：' + name); return pack(i[name].pack); }).then(k => Uint8Array.from(atob(k[name]), c => c.charCodeAt(0)).buffer)
      .then(b => new Promise((ok, no) => { wake().catch(() => 0); ctx.decodeAudioData(b, ok, no); }));
    p.catch(() => files.delete(name)); files.set(name, p);
  }
  return files.get(name);
}
function begin(name, buf, o, loop){
  const s = ctx.createBufferSource(), g = ctx.createGain(), i = info[name], t = Math.max(ctx.currentTime, o.at || 0), v = o.vol ?? 1; s.buffer = buf; s.playbackRate.value = o.rate || 1;
  if(loop){ s.loop = true; s.loopStart = i.loop; s.loopEnd = i.loop + i.len; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + (o.fade ?? .4)); } else g.gain.value = v;
  s.connect(g); let end = g; if(o.pan && ctx.createStereoPanner){ end = ctx.createStereoPanner(); end.pan.value = o.pan; g.connect(end); } end.connect(bus[BUS[i.kind]]);
  s.start(t, loop ? i.loop : 0); const h = {name, vol(x){ g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setTargetAtTime(x, ctx.currentTime, .12); }, stop(f = .06){ g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setTargetAtTime(0, ctx.currentTime, f/3); try { s.stop(ctx.currentTime + f*2); } catch {} }}; live.add(h); s.onended = () => { live.delete(h); end.disconnect(); }; return h;
}
/* 聲音還沒載好就被停掉時，載好也不會再響 */
function play(name, o = {}){ let h = null, dead = false; const r = {stop(f){ dead = true; h?.stop(f); }}; live.add(r); r.done = load(name).then(b => { live.delete(r); if(!dead) h = begin(name, b, o, false); }, e => { live.delete(r); console.warn(e); throw e; }); r.done.catch(() => 0); return r; }
function loop(name, o = {}){ if(loops.has(name)) return loops.get(name); o = {...o}; let h = null, dead = false; const r = {stop(f){ dead = true; h?.stop(f); }, vol(v){ if(v === o.vol) return; o.vol = v; h?.vol(v); }}; r.done = load(name).then(b => { if(!dead) h = begin(name, b, o, true); }, e => { loops.delete(name); console.warn(e); throw e; }); r.done.catch(() => 0); loops.set(name, r); return r; }
const tune = (name, v) => loops.get(name)?.vol(v);   // 循環聲在響的時候改大小聲
const end = (name, f = .5) => { loops.get(name)?.stop(f); loops.delete(name); };
function step(floor, who, o = {}){ const k = floor + who; let n; do n = 1 + Math.floor(Math.random()*4); while(n === last[k]); last[k] = n; return play(`step_${floor}_${who}${n}`, o); }  // 不連續播同一個
let place = '', gone = 0; const GAIT = {t:.42, i:.47, c:.31};
function enter(k){ if(place === k) return; leave(); place = k; loop(k + '_amb', {vol:1.2, fade:1}); loop('music_' + k, {vol:.8, fade:2}); pack('step').catch(() => 0); pack('ui').catch(() => 0); }
function leave(){ if(place) for(const n of [place + '_amb', 'music_' + place, 'train_tunnel', 'dock_crane', 'air_belt']) end(n, .8); place = ''; }
function walk(dt, v, floor, who, o){ if(v < .4){ gone = .7; return; } gone += dt/(GAIT[who]*(2.6/v)**.7); if(gone >= 1){ gone %= 1; step(floor, who, o); } }
function mute(v){ still = !!v; levels(); }
self.SND = {base:'snd/', wake, ready, pack, load, play, loop, tune, end, step, enter, leave, walk, mute, SET, talk(v){ if(talking === !!v) return; talking = !!v; levels(talking ? .06 : .35); }, set(k, v){ if(k in SET){ SET[k] = v; levels(); } },
  stopAll(f = .15){ for(const h of [...live]) h.stop(f); live.clear(); for(const n of [...loops.keys()]) end(n, f); }, voiceOut(){ wake().catch(() => 0); return bus.voice; }, now:() => ctx ? ctx.currentTime : 0, ctx:() => ctx, info:() => info, out:() => out};
}
