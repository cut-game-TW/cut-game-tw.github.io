/* 劇情漫畫（開場、破關後）：三關共用。原始檔在 story/player/，用法在 story/用法.md。頁面清單在同一個資料夾的 pages.js（由 story/put.py 產生，不要手改）
   Story.play(done)  開新的一局時叫：播完或跳過就叫 done。沒有圖、圖都載不到、這次開網頁已經播過，就馬上叫 done
   Story.finale(done) 破關時，結算畫面打開以後叫：蓋在結算上面播破關後的漫畫，關掉就看到結算。done 可以不給，關掉時叫 done(true)，沒有圖時馬上叫 done(false)
   Story.again()     手冊「任務」頁用：回傳 [重看開場的按鈕]，沒有圖時是 []。破關後的會揭曉答案，手冊裡不放
   Story.html()      同上，回傳 HTML 字串
   Story.on          正在播
   Story.multi(room) 多人版用，每個人一份：{start, tick, end, held, reset}，說明在最下面 */
(() => {
const BASE = document.currentScript.src.replace(/[^/]*$/, ''), WAIT = 8000, GUARD = 350;   // 第一頁最多等幾毫秒；剛出現時多久內不理會點擊
const {text:TX = {}, pages:LIST = [], end:END = []} = self.STORY || {};
const still = matchMedia('(prefers-reduced-motion:reduce)');
const el = (t, c = '', ...kids) => { const e = document.createElement(t); if(c) e.className = c; e.append(...kids); return e; };
const button = (c, text, f) => { const b = el('button', c, text); b.type = 'button'; b.onclick = e => { e.stopPropagation(); f(); }; return b; };

/* 圖片：載不到的那一頁直接拿掉 */
const fresh = a => a.map(p => ({...p, state:'new'})), good = a => a.filter(p => p.state !== 'bad'), START = fresh(LIST), FIN = fresh(END);
let pages = [], last = false;   // 現在播的那一份；last：播的是破關後的
function load(p){
  return p.wait ||= new Promise(ok => {
    const img = p.img = new Image(); img.alt = p.alt || ''; img.draggable = false;
    img.onload = () => { p.state = 'ready'; ok(true); };
    img.onerror = () => { p.state = 'bad'; console.warn('漫畫圖片載不到', p.src); ok(false); };
    img.src = BASE + p.src;
  });
}
async function loadAll(){ for(const p of [...START, ...FIN]) await load(p); }
if(document.readyState === 'complete') loadAll(); else addEventListener('load', loadAll);   // 地圖先載入，漫畫排在後面

let box = null, view, prev, next, count, at = 0, done = null, played = false, opened = 0, from = null, turn = 0, round = 0;
function build(){
  view = el('div', 'st-view');
  prev = button('st-prev', TX.prev, () => step(-1)); next = button('st-next', '', forward); count = el('span', 'st-count');
  box = el('div', '', button('st-skip', TX.skip, close), view, el('div', 'st-bar', prev, count, next));
  box.id = 'story'; box.hidden = true; box.tabIndex = -1;
  for(const [k, v] of Object.entries({role:'dialog', 'aria-modal':'true', 'aria-label':TX.title})) box.setAttribute(k, v);
  count.setAttribute('aria-live', 'polite');
  view.onscroll = label;
  // 點圖或按下一頁：頁面還沒看完就先往下捲，看完了才翻頁
  view.onclick = () => { if(performance.now() - opened > GUARD) forward(); };
  document.body.append(box);
}
const rest = () => view.scrollHeight - view.scrollTop - view.clientHeight;
function forward(){ if(rest() > 12) view.scrollBy({top:view.clientHeight*.8, behavior:still.matches ? 'auto' : 'smooth'}), label(); else step(1); }
function step(d){ const to = at + d; if(to < 0) return; if(to >= pages.length) return close(); self.bookSound?.('page', 0); show(to, d); }
async function show(i, d = 0){
  at = i; const my = ++turn, p = pages[i];
  if(p.state !== 'ready'){ view.replaceChildren(el('p', 'st-load', TX.loading)); label(); await load(p); if(my !== turn || box.hidden) return; }
  if(p.state === 'bad'){ pages.splice(i, 1); if(!pages.length) return close(); if(i >= pages.length) return d > 0 ? close() : show(pages.length - 1, d); return show(d < 0 ? Math.max(0, i - 1) : i, d); }
  view.replaceChildren(p.img); view.scrollTop = 0; fit(); label();
  if(d && !still.matches) p.img.animate([{opacity:0, transform:`translateX(${d*36}px)`}, {opacity:1, transform:'none'}], {duration:220, easing:'ease-out'});
}
function label(){ count.textContent = `${at + 1} / ${pages.length}`; prev.disabled = !at; next.textContent = rest() > 12 ? TX.down : at === pages.length - 1 ? last ? TX.result : TX.end : TX.next; }
/* 整頁放得下、字也不會太小，就整頁顯示；不然放大到看得清楚，往下捲 */
function fit(){
  const img = view.firstChild; if(img?.tagName !== 'IMG') return;
  const w = view.clientWidth, h = view.clientHeight, whole = Math.min(w, h*img.naturalWidth/img.naturalHeight);
  img.style.width = Math.floor(whole >= Math.min(w*.86, 440) ? whole : Math.min(w, 640)) + 'px';
}
addEventListener('resize', () => { if(box && !box.hidden){ fit(); label(); } });

function open(list, f, fin = false){
  if(!box) build();
  pages = good(list); last = fin; box.classList.toggle('fin', fin); box.setAttribute('aria-label', fin ? TX.endTitle : TX.title);
  done = f; from = document.activeElement; box.hidden = false; opened = performance.now();
  if(document.pointerLockElement) document.exitPointerLock();
  box.focus({preventScroll:true}); show(0);
  // 第一頁還沒到時蓋一層「載入中」，太久就不等了
  const my = ++round; setTimeout(() => { if(my === round && !box.hidden && !at && view.querySelector('.st-load')) close(); }, WAIT);
}
function close(){
  if(box.hidden) return;
  turn++; box.hidden = true; view.replaceChildren(); const f = done; done = null;
  if(from?.isConnected) from.focus({preventScroll:true}); f?.();
}
// 播放時鍵盤只給漫畫用。放開按鍵不攔，免得遊戲以為還按著
addEventListener('keydown', e => {
  if(!box || box.hidden || e.code === 'KeyV') return; e.stopImmediatePropagation();   // V 是多人版的按住說話，看漫畫時也要能講話
  if(e.ctrlKey || e.metaKey || e.altKey) return;
  const all = [...box.querySelectorAll('button:not(:disabled)')], i = all.indexOf(document.activeElement);
  if(e.code === 'Tab'){ e.preventDefault(); all[(i + (e.shiftKey ? -1 : 1) + all.length) % all.length].focus(); return; }
  if(i >= 0 && /^(Enter|Space|NumpadEnter)$/.test(e.code)) return;
  const f = {Escape:close, ArrowRight:() => step(1), ArrowLeft:() => step(-1), Enter:forward, NumpadEnter:forward, Space:forward, KeyE:forward, ArrowDown:() => view.scrollBy(0, 90), ArrowUp:() => view.scrollBy(0, -90)}[e.code];
  if(f){ e.preventDefault(); if(!e.repeat || /^Arrow(Up|Down)$/.test(e.code)) f(); }
}, true);
// 進地圖時才剛要求鎖住滑鼠，漫畫打開以後才鎖上，會點不到按鈕：馬上放開。關卡收到放開或切換視窗會打開暫停選單，播放時先不讓它知道
// 這個檔比關卡先載入，所以會先收到
for(const [w, n] of [[document, 'pointerlockchange'], [self, 'blur']]) w.addEventListener(n, e => { if(!box || box.hidden) return; e.stopImmediatePropagation(); if(document.pointerLockElement) document.exitPointerLock(); });
// 手冊裡的「重看」按鈕，不管是節點還是 HTML 字串都從這裡接
addEventListener('click', e => { if(e.target.closest?.('[data-story]')){ e.preventDefault(); e.stopImmediatePropagation(); open(START, null); } }, true);

function play(f){
  if(played || !good(START).length) return f();
  played = true; open(START, f);
}
const finale = f => { if(good(FIN).length) open(FIN, () => f?.(true), true); else f?.(false); };
const again = () => { if(!good(START).length) return []; const b = el('button', 'go', TX.again); b.type = 'button'; b.dataset.story = ''; return [b]; };

/* 多人版：大家各看各的，全部看完（或跳過）才一起開始計時。先看完的人看手冊，手冊要等開始才關得掉
   計時停在 0 和「還有誰沒看完」由房主管：room.ready() 報告我看完了，room.waiting 是還沒看完的人的名字
   start(G, book, hark)  新的一局第一次拿到 G 時叫。book 打開手冊，hark 播身分的聲音（大家同一刻聽到）。回傳 false 表示這一局早就開始了，照原本的做
   tick(G)               每一格叫。開始的那一刻、有人要抓人、進入指認或結算時，會把還開著的漫畫關掉，不會擋住投票
   end(G, tell)          打開結算以後叫。只有贏了、而且這一局沒有內鬼才播（故事說三位主角是清白的）。tell(秒) 播內鬼和雷包的聲音，漫畫關掉才播，不會先洩漏
   held()                還沒開始       reset() 換一局 */
let bar = null;
function wait(s){ if(!bar){ if(!s) return; bar = el('div'); bar.id = 'storyWait'; bar.setAttribute('role', 'status'); document.body.append(bar); } if(bar.textContent !== s) bar.textContent = s; bar.hidden = !s;
  const r = s && document.querySelector('.bk-shut')?.getBoundingClientRect(); if(r?.width) Object.assign(bar.style, {left:r.x + r.width/2 + 'px', top:r.y + r.height/2 + 'px', minWidth:r.width + 'px', minHeight:r.height + 'px'}); }   // 正好蓋住「合上手冊」
const drop = () => { done = null; if(box) close(); };   // 關掉，但不要接著做原本的下一步
function multi(room){
  let begun = true, bell = null; const on = () => !!box && !box.hidden;
  return {
    start(G, book, hark){
      begun = !!room.R.re || G.phase !== 'play' || G.t >= 1; if(begun){ room.ready(); return false; }
      bell = hark; self.Story.play(() => { room.ready(); book(); }); return true; },
    tick(G){
      if(!begun){ if(G.t > 0 && !room.waiting.length || G.t > .5){ begun = true; if(on()) close(); wait(''); bell(); } else wait(on() || !room.waiting.length ? '' : TX.wait.replace('{who}', room.waiting.join('、'))); }
      else if(on() && !last && (G.phase !== 'play' || G.ask && G.ask.by !== room.seat)) drop(); },
    end(G, tell){ if(!/^(full|flee)$/.test(G.result)) return; if(G.spy || G.gone || self.Story.finale !== finale) tell(4.2); else finale(shown => tell(shown ? .4 : 4.2)); },
    held:() => !begun,
    reset(){ begun = true; wait(''); drop(); }};
}
self.Story = {play, finale, multi, again, html:() => again().map(b => b.outerHTML).join(''), close:() => box && close(), get on(){ return !!box && !box.hidden; }, get page(){ return at; }};
})();
