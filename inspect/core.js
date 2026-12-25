/* 共用：語言、設定、闖關進度。其他檔案都從 CORE 拿，不要自己讀 localStorage */
{
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const LANGS = {'zh-TW':'繁體中文', 'zh-CN':'简体中文', en:'English', ja:'日本語'}, LEVELS = 3;
const guess = () => { const n = (navigator.language || '').toLowerCase(); return n.startsWith('ja') ? 'ja' : /^zh-(cn|sg|hans)/.test(n) ? 'zh-CN' : n.startsWith('en') ? 'en' : 'zh-TW'; };
const BASE = {lang:'zh-TW', master:80, music:60, sfx:80, voice:100, mic:100, micOn:false, talk:'hold', inDev:'', outDev:'', sens:1, quality:'mid', name:''};
const set = {...BASE}, old = read('cutInspect.settings', {}); for(const k in BASE) if(typeof old[k] === typeof BASE[k]) set[k] = old[k]; if(!LANGS[set.lang]) set.lang = 'zh-TW';
const hear = new Set(); let text = {}, spare = {};
const load = l => fetch(`lang/${l}.json`, {cache:'no-cache'}).then(r => { if(!r.ok) throw new Error(l + ' ' + r.status); return r.json(); });

/* 測試版：三關全部開放。正式版改成 false，就會恢復破一關開一關 */
const OPEN_ALL = true;

/* 進度：done 是破完的最高一關。單人和多人共用同一份，破完第 n 關就能玩第 n + 1 關 */
let done = Math.max(0, Math.min(LEVELS, read('cutInspect.progress', {}).done | 0));

/* 多人存檔：同一群人一份，每個人的瀏覽器都存一份，所以誰都能打開。
   {id, at, lv, left 剩幾秒, crew:[{p 這台瀏覽器的代號, n 名字, d 進度, k 角色}], g 沒玩完的那一局，玩完就是 null} */
const KEEP = 8, SAVE = 'cutInspect.saves'; let pid = read('cutInspect.pid', ''); if(typeof pid !== 'string' || pid.length !== 10){ pid = (Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2) + '0000000000').slice(0, 10); write('cutInspect.pid', pid); }
const saves = {list(){ const a = read(SAVE, []); return Array.isArray(a) ? a.filter(s => s && typeof s.id === 'string' && Array.isArray(s.crew) && s.crew.length).sort((a, b) => b.at - a.at) : []; }, get(id){ return this.list().find(s => s.id === id); }, drop(id){ write(SAVE, this.list().filter(s => s.id !== id)); }, put(s){ return write(SAVE, [s, ...this.list().filter(o => o.id !== s.id)].slice(0, KEEP)); }};

self.CORE = {
  pid, saves,
  LANGS, LEVELS, set, MULTI:[1, 2, 3],   // 做好多人版的關卡
  get done(){ return done; }, OPEN_ALL, open:(n, d = done) => n <= (OPEN_ALL ? LEVELS : Math.min(LEVELS, d + 1)),
  win(n){ if(n > done && n <= done + 1){ done = n; write('cutInspect.progress', {done}); return true; } return false; },
  // 各關自己的轉頭靈敏度存在這三個地方，一起改
  put(k, v){ set[k] = v; write('cutInspect.settings', set); if(k === 'sens') for(let i = 1; i <= LEVELS; i++) try { localStorage.setItem(`cutInspect.level${i}.sens`, v); } catch {} hear.forEach(f => f(k, v)); },
  on:f => hear.add(f),
  // 文字：t('room.code', {n:3})。目前的語言沒有這一句，就用繁體中文
  t:(k, v = {}) => (text[k] ?? spare[k] ?? k).replace(/\{(\w+)\}/g, (m, i) => v[i] ?? m),
  async speak(l){ spare = Object.keys(spare).length ? spare : await load('zh-TW'); text = l === 'zh-TW' ? spare : await load(l).catch(() => spare); document.documentElement.lang = l === 'zh-TW' ? 'zh-Hant' : l === 'zh-CN' ? 'zh-Hans' : l; },
  clean:(s, n) => typeof s === 'string' ? s.replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, '').trim().slice(0, n) : '',
  el(tag, cls, ...c){ const e = document.createElement(tag); if(cls) e.className = cls; e.append(...c); return e; },
};
}
