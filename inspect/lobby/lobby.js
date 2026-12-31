
{
/* 大廳場景：從 lobby-v1-keep/index.html 複製過來，場景、動作都沒有改。Film.on 的時候畫面走夜晚電影感（../../film.js），不然和以前一樣。只拿掉導覽列和名牌，換成選單。原檔不要動 */
const T = THREE, $ = id => document.getElementById(id), stage = $('stage'), still = matchMedia('(prefers-reduced-motion: reduce)');
/* ---------- 可以點的地方：要改文字、鏡頭就改這裡 ----------
   at 看著哪一點、from 從哪個方向看、w 畫面要裝下幾公尺寬、tag 名牌的位置（x 右、y 上、z 靠近你） */
const VIEWS = [
  {id:'all', name:'全景', k:'#17343a', at:[0, .9, -.2], from:[.42, .82, 1], w:17.5, text:'<b>海關大廳。</b>後面的飛機就是犯人要搭的那一班。在他走進登機門之前，大家要合力找出是誰。'},
  {id:'who', name:'嫌疑人', k:'#a8322a', at:[.1, 1.5, .1], from:[.06, .36, 1], w:8.7, text:'<b>6 位旅客，1 位帶了違禁品。</b>1、2、3、5 號拉行李箱，4、6 號背背包。站位編號寫在地上，討論時說號碼就好。'},
  {id:'t', name:'翻譯官', k:'#c9520f', at:[-6, .95, 1.4], from:[.5, .42, 1], w:3.7, tag:[-6.1, 2.05, .95], text:'<b>只有他看得懂紙上的線索，</b>但不知道紙上說的是哪一件行李，要靠大家對照。'},
  {id:'i', name:'安檢員', k:'#2467b4', at:[1.2, 1.3, -2.6], from:[.42, .72, 1], w:5.2, tag:[2.75, 2.0, -2.1], text:'<b>用 X 光機看包裝裡面，</b>但只看得到模糊的形狀。螢幕上的圓形黑影是籃球，還是違禁品？'},
  {id:'c', name:'切割員', k:'#8a6200', at:[5.2, .95, 2.0], from:[-.25, .62, 1], w:3.9, tag:[5.55, 2.12, 1.4], text:'<b>切開行李拿證物，</b>但刀數有限，切錯要賠錢。桌上這一箱切開來，裡面只是一顆籃球。'},
  {id:'d', name:'緝毒犬', k:'#2f7a48', at:[.75, .6, 2.6], from:[1, .5, .52], w:3.8, tag:[1.2, 1.35, 2.7], text:'<b>聞得出東西被誰碰過，</b>但只能汪汪叫和用鼻子指。牠現在指著誰？'},
  {id:'m', name:'監控員', k:'#7044a0', at:[-5.8, 1.35, -4], from:[.35, .5, 1], w:4.6, tag:[-5.85, 2.25, -3.85], text:'<b>從監視器看誰在流汗、搓手，</b>但不能離開監控室，只能用說的告訴大家。'},
];
const renderer = new T.WebGLRenderer({antialias:true, alpha:true}); renderer.outputEncoding = T.sRGBEncoding; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); stage.prepend(renderer.domElement);
const cv = renderer.domElement, scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, .3, 120), ctl = new T.OrbitControls(camera, cv);
Object.assign(ctl, {enableDamping:true, dampingFactor:.09, minPolarAngle:.25, maxPolarAngle:1.42, minAzimuthAngle:-.7, maxAzimuthAngle:1.15, minDistance:3, maxDistance:70, rotateSpeed:.7});
const col = h => new T.Color(h).convertSRGBToLinear(); let film = null; if(Film.on){ scene.background = col('#0c1630'); film = Film.make({renderer, scene, cam:camera, coarse:matchMedia('(pointer: coarse)').matches, kind:'lobby'}); }
function tex(w, h, draw, repeat){ const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; if(repeat){ t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.setScalar(1/repeat); } return t; }
let seed = 7; const rnd = () => (seed = seed*16807 % 2147483647)/2147483647;

/* ---------- 材質：顏色來自 Blender，花紋在這裡畫，光影用算好的貼圖 ---------- */
const PAT = {
  floor: tex(512, 512, (x, w) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, w); for(let i = 0; i < 900; i++){ x.fillStyle = ['rgba(150,110,70,.22)', 'rgba(60,110,105,.18)', 'rgba(255,255,255,.7)', 'rgba(190,90,60,.16)'][i % 4]; x.beginPath(); x.ellipse(rnd()*w, rnd()*w, 1.5 + rnd()*4, 1 + rnd()*3, rnd()*3, 0, 7); x.fill(); } x.fillStyle = 'rgba(120,95,60,.3)'; x.fillRect(0, 0, w, 3); x.fillRect(0, 0, 3, w); }, 1.4),
  tile: tex(256, 256, (x, w) => { for(let i = 0; i < 4; i++) for(let j = 0; j < 4; j++){ const v = 226 + rnd()*29 | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(i*64, j*64, 64, 64); } x.fillStyle = 'rgba(240,255,250,1)'; x.globalAlpha = .5; for(let i = 0; i < 4; i++){ x.fillRect(i*64, 0, 3, w); x.fillRect(0, i*64, w, 3); } }, 1.15),
  oak: tex(256, 256, (x, w) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, w); for(let i = 0; i < 60; i++){ x.strokeStyle = `rgba(90,50,20,${.06 + rnd()*.16})`; x.lineWidth = .6 + rnd()*2; const y = rnd()*w; x.beginPath(); for(let u = 0; u <= w; u += 16) x.lineTo(u, y + Math.sin(u*Math.PI/64 + i)*3); x.stroke(); } }, .9),
};
PAT.oakdark = PAT.oak;
const env = (() => { const r = new T.Scene(), p = (c, k, w, h, x, y, z) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({side:T.DoubleSide, color:col(c).multiplyScalar(k)})); m.position.set(x, y, z); m.lookAt(0, 0, 0); r.add(m); };
  r.add(new T.Mesh(new T.BoxGeometry(20, 12, 20), new T.MeshBasicMaterial({side:T.BackSide, color:col('#8f9a94')}))); p('#fff3d8', 4, 8, 4, 5, 5, 6); p('#d9efff', 2.5, 6, 6, -9, 2, 2); const g = new T.PMREMGenerator(renderer), t = g.fromScene(r, .04).texture; g.dispose(); return t; })();
const cache = {};
function material(name, lm, key){ const id = name + key; if(cache[id]) return cache[id]; const o = {color:col(COLORS[name] || '#ffffff'), lightMap:lm, lightMapIntensity:2, map:PAT[name] || null};
  return cache[id] = name === 'steel' || name === 'gold' ? new T.MeshStandardMaterial({...o, ...(film ? {lightMapIntensity:1.2} : {}), metalness:.55, roughness:.3, envMap:env, envMapIntensity:.55}) : new T.MeshBasicMaterial({name, ...o}); }
const COLORS = {};

/* ---------- 招牌和螢幕 ---------- */
const FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
function plane(w, h, x, y, z, t, rx = 0, rz = 0, o = {}){ const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({map:t, ...o})); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); scene.add(m); return m; }
const words = (s, w, h, bg, fg, px, font = 900) => tex(w, h, x => { if(bg){ x.fillStyle = bg; x.fillRect(0, 0, w, h); } x.fillStyle = fg; x.font = `${font} ${px}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, w/2, h/2 + px*.04); });
let clockCtx, clockTex;
function bag(x, X, Y, w, h, dark){ x.save(); x.translate(X, Y); const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#ffb45e'); g.addColorStop(1, '#57b7d8'); x.globalAlpha = .75; x.fillStyle = g; x.strokeStyle = '#1d5f8f'; x.lineWidth = 7; x.beginPath(); x.moveTo(22, 0); x.arcTo(w, 0, w, h, 22); x.arcTo(w, h, 0, h, 22); x.arcTo(0, h, 0, 0, 22); x.arcTo(0, 0, w, 0, 22); x.closePath(); x.fill(); x.stroke();
  x.globalAlpha = .45; x.fillStyle = '#2f8f6a'; x.fillRect(w*.14, h*.66, w*.7, h*.1); x.fillStyle = '#e8803a'; x.fillRect(w*.2, h*.8, w*.6, h*.09); x.globalAlpha = 1; if(dark){ x.fillStyle = '#132a52'; x.beginPath(); x.arc(w*.5, h*.36, h*.21, 0, 7); x.fill(); } x.restore(); }
function signs(){
  plane(1.96, .92, .3, 2.59, -2.94, tex(1024, 480, (x, w, h) => { x.fillStyle = '#eaf6f4'; x.fillRect(0, 0, w, h); bag(x, 90, 110, 210, 280, 0); bag(x, 400, 110, 220, 280, 1); bag(x, 730, 150, 200, 240, 0); x.strokeStyle = '#e8432d'; x.lineWidth = 9; x.strokeRect(378, 84, 264, 330); x.fillStyle = '#e8432d'; x.font = `900 50px ${FONT}`; x.fillText('？', 652, 136); x.fillStyle = '#17343a'; x.font = `900 38px ${FONT}`; x.fillText('X 光檢查', 34, 56); }));
  const SH = ['#e8432d', '#f6c02f', '#f3e3bd', '#3f9a5b', '#f29aa5', '#2f7bd0'], SK = ['#f6c9a2', '#94603f', '#ffdcbd', '#dc9f70', '#ffdcbd', '#f6c9a2'];
  for(let i = 0; i < 6; i++) plane(.9, .62, -7.01 + i % 3*1.06, 2.56 - (i/3 | 0)*.8, -5.145, tex(320, 220, (x, w, h) => { x.fillStyle = '#4d7f86'; x.fillRect(0, 0, w, h); x.fillStyle = '#8fb9b2'; x.fillRect(0, h*.62, w, h); x.fillStyle = SH[i]; x.beginPath(); x.ellipse(w/2, h*.95, 62, 70, 0, 0, 7); x.fill(); x.fillStyle = SK[i]; x.beginPath(); x.arc(w/2, h*.43, 50, 0, 7); x.fill(); x.fillStyle = '#17242a'; for(const s of [-1, 1]){ x.beginPath(); x.arc(w/2 + s*18, h*.43, 6, 0, 7); x.fill(); }
    x.fillStyle = 'rgba(10,30,40,.12)'; for(let y = 0; y < h; y += 6) x.fillRect(0, y, w, 2); x.fillStyle = '#fff'; x.font = `900 30px ${FONT}`; x.fillText(i + 1 + ' 號', 14, 38); x.fillStyle = '#ff4b36'; x.beginPath(); x.arc(w - 26, 27, 9, 0, 7); x.fill(); }));
  { const c = document.createElement('canvas'); c.width = 1024; c.height = 224; clockCtx = c.getContext('2d'); clockTex = new T.CanvasTexture(c); clockTex.encoding = T.sRGBEncoding; plane(2.36, .52, 6.25, 3.23, -5.27, clockTex); }
  plane(1.5, .44, -5.95, .5, -2.035, words('監控室', 512, 150, '#fff6df', '#54307c', 104));
  plane(.9, .23, -6.1, .6, 2.182, words('翻　譯', 512, 130, '#c9520f', '#fff6df', 92));
  plane(1.42, .17, .3, .38, -2.31, words('行李請平放', 1024, 122, '#f5f1e6', '#2467b4', 84));
  { const b = new T.Mesh(new T.BoxGeometry(5.6, .92, .16), new T.MeshBasicMaterial({color:col('#b98612')})); b.position.set(.5, 4.3, -5.55); scene.add(b); plane(5.6, .92, .5, 4.3, -5.465, tex(1536, 252, (x, w, h) => { x.fillStyle = '#f6c02f'; x.fillRect(0, 0, w, h); x.strokeStyle = '#17343a'; x.lineWidth = 9; x.strokeRect(18, 18, w - 36, h - 36); x.fillStyle = '#17343a'; x.textBaseline = 'middle'; x.font = `900 146px ${FONT}`; x.fillText('海關檢查', 74, h/2 + 8); x.font = `900 66px ${FONT}`; x.fillText('Customs', 790, h/2 + 6); x.lineWidth = 22; x.lineJoin = x.lineCap = 'round'; x.beginPath(); x.moveTo(1250, h/2); x.lineTo(1430, h/2); x.moveTo(1370, h/2 - 56); x.lineTo(1430, h/2); x.lineTo(1370, h/2 + 56); x.stroke(); }));
    for(const dx of [-2.2, 2.2]){ const p = new T.Mesh(new T.BoxGeometry(.1, .2, .1), new T.MeshBasicMaterial({color:col('#2f3a3d')})); p.position.set(.5 + dx, 3.82, -5.55); scene.add(p); } }
  for(let i = 0; i < 6; i++) plane(.46, .46, -3.15 + i*1.24, .012, 1.26, words(i + 1, 128, 128, '', '#1f7f7a', 116), -Math.PI/2, 0, {transparent:true, depthWrite:false});
  const glyph = tex(192, 256, (x, w, h) => { x.fillStyle = '#fbf6e4'; x.fillRect(0, 0, w, h); x.strokeStyle = '#3a2f28'; x.lineWidth = 5; x.lineCap = 'round'; for(let r = 0; r < 6; r++) for(let c = 0; c < 5; c++){ const X = 26 + c*32, Y = 30 + r*37; x.beginPath(); for(let k = 0; k < 3; k++){ x.moveTo(X + rnd()*18, Y + rnd()*20); x.quadraticCurveTo(X + rnd()*22, Y + rnd()*22, X + rnd()*18, Y + rnd()*20); } x.stroke(); } x.strokeStyle = '#e8432d'; x.beginPath(); x.ellipse(106, 122, 48, 22, 0, 0, 7); x.stroke(); });
  plane(.28, .38, -6.3, .832, 1.9, glyph, -Math.PI/2, .2); plane(.28, .38, -5.9, .832, 1.82, glyph, -Math.PI/2, -.25);
  const glass = new T.MeshStandardMaterial({color:col('#d9f2f5'), transparent:true, opacity:.13, roughness:.05, envMap:env, depthWrite:false, side:T.DoubleSide}), pane = (w, h, x, y, z, ry = 0) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), glass); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); };
  pane(3.85, 1.65, -5.95, 1.83, -2.12); pane(3.2, 1.65, -4, 1.83, -3.76, Math.PI/2); for(const x of [-2.02, .53, 3.08]) pane(2.35, 2.65, x, 1.83, -5.62);
}
let left = 300, shown = -1;
function clock(){ const s = Math.max(0, Math.ceil(left)); if(s === shown) return; shown = s; const x = clockCtx; x.fillStyle = '#101f26'; x.fillRect(0, 0, 1024, 224); x.textBaseline = 'middle'; x.fillStyle = '#fff6df'; x.font = `900 92px ${FONT}`; x.fillText('登機倒數', 40, 118); x.fillStyle = '#f6c02f'; x.font = `900 150px ${FONT}`; x.textAlign = 'right'; x.fillText(`${s/60 | 0}:${String(s % 60).padStart(2, '0')}`, 984, 120); x.textAlign = 'left'; clockTex.needsUpdate = true; }

/* ---------- 鏡頭 ---------- */
/* 其他頁面背後看到的地方，選單用 LOBBY.look('gate') 飛過去 */
VIEWS.push({id:'gate', at:[4.6, 1.7, -5], from:[-.12, .3, 1], w:9.5}, {id:'desk', at:[.4, 2.1, -4.6], from:[.1, .24, 1], w:9}, {id:'booth', at:[-5.6, 1.75, -4.6], from:[.3, .4, 1], w:11});
let view = VIEWS[0], fly = null, W = 1, H = 1; const v1 = new T.Vector3(), tags = [];
function goal(v){ const a = W/H, tall = a < .95, at = new T.Vector3(...v.at), dir = new T.Vector3(...v.from); if(v.id === 'all' && tall){ dir.set(.12, 1.05, 1); at.set(0, .3, 3.4); } else if(v.id === 'all') at.add(new T.Vector3(-1, 0, .42).multiplyScalar(2.5)); dir.normalize();
  const w = v.id === 'all' ? (tall ? 18 : 21) : v.w, hf = Math.tan(camera.fov*Math.PI/360), d = Math.max(w/2/(hf*a), w*(v.id === 'all' ? .66 : .72)/2/hf); return {at, pos:at.clone().addScaledVector(dir, d)}; }
function show(v, jump){ view = v; const g = goal(v); if(jump || still.matches){ ctl.target.copy(g.at); camera.position.copy(g.pos); fly = null; } else fly = {t:0, a0:ctl.target.clone(), p0:camera.position.clone(), g};
  }
ctl.addEventListener('start', () => fly = null);
function size(){ W = stage.clientWidth; H = stage.clientHeight; renderer.setSize(W, H, false); camera.aspect = W/H; camera.updateProjectionMatrix(); show(view, true); plant(); }

/* ---------- 選單立牌：真的站在場景裡，網頁按鈕照鏡頭算出位置貼在牌面上，轉動大廳時會一起動 ---------- */
let board = null, face = null; const rig = new T.Group(), O = new T.Matrix4(), M = new T.Matrix4(); rig.visible = false; scene.add(rig);
function plant(){ if(!face || !W) return; const a = W/H, tall = a < .95, w = face.offsetWidth, h = face.offsetHeight, v = VIEWS[0], g = goal(v), F = H/2/Math.tan(camera.fov*Math.PI/360), D = g.pos.distanceTo(g.at)*.5, s = D/F;
  const X = tall ? W/2 : Math.max(w/2 + 28, W*.055 + w/2), Y = tall ? H - h/2 - 34 : H*.5, c = new T.PerspectiveCamera(camera.fov, a, .3, 120); c.position.copy(g.pos); c.lookAt(g.at); c.updateMatrixWorld();
  board = {w, h, s, m:new T.Matrix4()}; const d = c.position.clone().sub(g.at), at = new T.Vector3((X - W/2)*s, (H/2 - Y)*s, -D).applyMatrix4(c.matrixWorld), q = new T.Quaternion().setFromEuler(new T.Euler(-Math.atan2(d.y, Math.hypot(d.x, d.z)) + (tall ? .1 : .16), Math.atan2(d.x, d.z) + (tall ? 0 : .09), 0, 'YXZ'));
  board.m.compose(at, q, new T.Vector3(s, s, s)); while(rig.children.length){ rig.children[0].geometry.dispose(); rig.remove(rig.children[0]); }
  const box = (bw, bh, bd, x, y, z, mat) => { const m = new T.Mesh(new T.BoxGeometry(bw, bh, bd), mat); m.position.set(x, y, z); rig.add(m); };
  box(w + 20, h + 20, 26, 0, 0, -14.5, INKM); for(const k of [-1, 1]) box(20, 2400, 20, k*(w/2 - 46), -1200, -40, POST); rig.matrixAutoUpdate = false; rig.matrix.copy(board.m); rig.matrixWorldNeedsUpdate = true; }
const INKM = new T.MeshStandardMaterial({color:col('#17343a'), roughness:.5, metalness:.1, envMap:env, envMapIntensity:.8}), POST = new T.MeshStandardMaterial({color:col('#aeb8b5'), roughness:.35, metalness:.6, envMap:env, envMapIntensity:.7});
function hang(){ if(!face || !board || other) return; camera.updateMatrixWorld(); const F = H/2/Math.tan(camera.fov*Math.PI/360), e = M.multiplyMatrices(camera.matrixWorldInverse, board.m).elements.slice(), k = 1/board.s; for(let i = 0; i < 16; i++) if(i % 4 < 3) e[i] *= k; for(const i of [1, 4, 6, 9, 13]) e[i] = -e[i]; e[14] += F;
  face.style.transform = `translate(${W/2 - board.w/2}px,${H/2 - board.h/2}px) perspective(${F}px) matrix3d(${e.map(n => n.toFixed(6)).join()})`; }

/* ---------- 載入與主迴圈 ---------- */
const cast = {}, heads = {}; let ready = false, last = 0, time = 0;
const image = u => new Promise((ok, no) => new T.TextureLoader().load(u, t => { t.encoding = T.sRGBEncoding; t.flipY = false; ok(t); }, undefined, no));
function bytes(u){ return fetch(u).then(async r => { if(!r.ok) throw new Error(u + ' ' + r.status); const rd = r.body.getReader(), out = []; let n = 0; for(;;){ const {done, value} = await rd.read(); if(done) break; out.push(value); n += value.length; $('load').textContent = `${(n/1048576).toFixed(1)} MB`; } const a = new Uint8Array(n); let o = 0; for(const c of out){ a.set(c, o); o += c.length; } return a.buffer; }); }
Promise.all([bytes('lobby/scene.glb').then(b => new Promise((ok, no) => new T.GLTFLoader().parse(b, '', ok, no))), image('lobby/light_room.jpg'), image('lobby/light_cast.jpg'), document.fonts.load(`900 40px "Noto Sans TC"`, '海關檢查').catch(() => 0)]).then(([g, lr, lc]) => {
  g.scene.traverse(o => { if(!o.isMesh) return; const n = o.material.name; const c = o.material.color; let top = o; while(top.parent && top.parent !== g.scene) top = top.parent; const isRoom = top.name === 'room'; const m = material(n, isRoom ? lr : lc, isRoom ? 'r' : 'c'); m.color.copy(c); o.material = m; });
  for(const o of g.scene.children){ if(/_h$/.test(o.name)) heads[o.name.slice(0, -2)] = o; else if(o.name !== 'room') cast[o.name] = o; o.userData.y = o.position.y; o.userData.q = o.quaternion.clone(); }
  scene.add(g.scene); film?.dress(g.scene); signs(); clock(); $('load').remove(); ready = true; tags.forEach(t => t.e.hidden = false);
}).catch(e => { $('load').textContent = '場景載入失敗，請重新整理再試一次。'; console.error(e); });
const qy = new T.Quaternion(), eu = new T.Euler();
function frame(dt){ if(other) return other.frame(dt);
  if(fly){ fly.t = Math.min(1, fly.t + dt/1.1); const k = fly.t, e = k*k*(3 - 2*k); ctl.target.lerpVectors(fly.a0, fly.g.at, e); camera.position.lerpVectors(fly.p0, fly.g.pos, e); if(k === 1) fly = null; }
  ctl.update();
  if(ready && !still.matches){ time += dt; left -= dt; if(left < 0) left = 300; clock(); let i = 0;
    for(const id in cast){ const b = cast[id], h = heads[id], p = i++*1.7, s = Math.sin(time*2.1 + p)*.009; b.scale.set(1 - s*.5, 1 + s, 1 - s*.5); if(!h) continue; h.position.y = h.userData.y + s*(h.userData.y - b.userData.y);
      const look = id === 'p3' ? Math.sign(Math.sin(time*1.7))*Math.min(1, Math.abs(Math.sin(time*1.7))*3)*.3 : Math.sin(time*.6 + p)*.13; eu.set(id === 'd' ? Math.sin(time*7)*.05 : Math.sin(time*.9 + p)*.03, look, 0); h.quaternion.copy(h.userData.q).multiply(qy.setFromEuler(eu)); } }
  camera.updateMatrixWorld(); hang(); for(const t of tags){ v1.copy(t.p).project(camera); t.e.style.transform = `translate(${((v1.x*.5 + .5)*W).toFixed(1)}px,${((.5 - v1.y*.5)*H).toFixed(1)}px) translate(-50%,-100%)`; t.e.style.visibility = v1.z < 1 && view.id === 'all' ? 'visible' : 'hidden'; }
  film ? film.draw('walk') : renderer.render(scene, camera);
}
let other = null; new ResizeObserver(() => { size(); other?.size(W, H); }).observe(stage); size();
/* 進到關卡時停下來，回大廳再繼續 */
let on = true, raf = 0; const loop = t => { frame(Math.min(.05, (t - last)/1000 || 0)); last = t; if(on) raf = requestAnimationFrame(loop); };
self.LOBBY = {run(v){ if(v === on) return; on = v; cancelAnimationFrame(raf); if(v) raf = requestAnimationFrame(loop); }, frame, ready:() => ready, T, renderer, env, PAT, col, tex, words,
  look(id, jump){ const v = VIEWS.find(v => v.id === id); ctl.enabled = id === 'all'; if(v !== view) show(v, jump); },
  // 立牌的牌面：一個網頁元素，或 null
  sign(e){ face = e; rig.visible = !!e; if(e) plant(); if(e && on) hang(); },
  // 換成另一個場景（選角色的舞台），null 就回大廳
  swap(o){ if(other === o) return; other = o; ctl.enabled = !o && view.id === 'all'; if(o) o.size(W, H); }};
if(!self.LOBBY_STILL) raf = requestAnimationFrame(loop);
}
