/* 三關共用的聲音小幫手，放在 sound.js 後面。手冊、按鈕、時鐘、等待、腳步三關都一樣，寫在這裡；機關的聲音寫在各關自己的程式裡。
   SFX.play('air_key', 秒, {vol, pan})   幾秒後播一次，秒可以省略
   SFX.enter('air')  SFX.leave()        進關、離開；會把下面的時鐘和等待一起歸零
   SFX.foot(dt, me, 'tile', 't')        每一格呼叫，用真的走了多遠算腳步，頂著牆不會有腳步聲
   SFX.clock(剩幾秒)                    剩一分鐘響一次，最後十秒一秒一聲；不限時傳 null
   SFX.cool('safe', 還要等幾秒)         等完的那一刻響一聲
   SFX.near('air_belt', 距離, 半徑, 最大聲)   走近才聽得到的循環聲
   SFX.every('air_chime', dt, 第一次, 間隔)   隔一段時間響一次
   SFX.finish('air_win')                結算：音樂停下來，播一段結果
   SFX.late(.45)                        下一次打開手冊的聲音晚一點，讓拿到東西的聲音先響完
   SFX.quiet = '#nine button'           這些按鈕自己有聲音，不要再加「點一下」
   SFX.toggle()  SFX.muted              關掉、打開聲音，會記住
   SFX.solo = false                     多人版：切到別的分頁時不要靜音，不然聽不到隊友說話 */
{
SND.base = self.SOUND_BASE || 'sound/snd/';
const KEY = 'cutInspect.mute', around = new Set();
let wait = new Map(), beat = new Map(), muted = false, left = null, px = null, py = 0, hold = 0;
try { muted = localStorage.getItem(KEY) === '1'; } catch {}
const play = (name, s = 0, o = {}) => SND.play(name, s ? {...o, at:SND.now() + s} : o);
const hush = () => SND.mute(muted || SFX.solo && document.hidden);
function clear(){ left = px = null; wait = new Map(); beat = new Map(); for(const n of around) SND.end(n, .3); around.clear(); }
self.SFX = {quiet:'', solo:true, play, clear, get muted(){ return muted; },
  enter(k){ clear(); SND.enter(k); SND.loop('music_' + k, {vol:.8, fade:2}); },   // 再玩一局時，結算停掉的音樂要重新開始
  finish(n){ for(const k of ['air', 'dock', 'train']) SND.end('music_' + k, .3); left = null; play(n, .1); }, late(s){ hold = s; },
  leave(){ clear(); SND.leave(); },
  foot(dt, me, floor, who, o){ const d = px === null ? 0 : Math.hypot(me.x - px, me.y - py); px = me.x; py = me.y; SND.walk(dt, me.ground && d < 1 && dt ? d/dt : 0, floor, who, o); },
  clock(s){ if(s !== null && left !== null && s < left){ if(left > 60 && s <= 60) play('ui_minute'); if(s <= 10 && s > 0 && Math.ceil(s) < Math.ceil(left)) play('ui_tick'); } left = s; },
  cool(k, w){ if(wait.get(k) > 0 && w <= 0) play('ui_ready'); wait.set(k, w); },
  near(n, d, r, v = 1){ if(d >= r){ if(around.has(n)){ around.delete(n); SND.end(n, .4); } return; } const x = Math.round(v*(1 - d/r)**1.5*50)/50; if(around.has(n)) SND.tune(n, x); else { around.add(n); SND.loop(n, {vol:x, fade:.6}); } },
  every(n, dt, first, gap, o){ const t = (beat.get(n) ?? first) - dt; beat.set(n, t > 0 ? t : gap*(.8 + Math.random()*.4)); if(t <= 0) play(n, 0, o); },
  toggle(v = !muted){ muted = v; try { localStorage.setItem(KEY, v ? '1' : '0'); } catch {} hush(); return v; }};
hush(); document.addEventListener('visibilitychange', hush);
for(const e of ['pointerdown', 'pointerup', 'keydown']) addEventListener(e, () => { SND.wake().catch(() => 0); }, true);   // 瀏覽器要玩家先點一下才准出聲
document.addEventListener('click', e => { const b = e.target.closest?.('button'); if(b && !b.disabled && !b.closest('.bk-tabs, .bk-bar, .bk-cover') && !b.matches('.bk-go') && !(SFX.quiet && b.matches(SFX.quiet))) play('ui_tap'); }, true);
/* 手冊的四種動作由 book.js 告訴我們，ms 是動畫多長（系統設定不要動畫時是 0）。
   封面掀開 0.85 秒，木頭聲要落在封面攤平的時候；翻頁的唰一聲要落在紙立起來的時候 */
self.bookSound = (kind, ms) => { const s = hold; hold = 0; if(kind === 'lid') play('ui_open', ms ? .35 : 0); else if(kind === 'page') play('ui_page', ms > 500 ? .12 : ms ? .06 : 0); else play(kind === 'open' ? 'ui_open' : 'ui_close', kind === 'open' ? s : 0); };
}
