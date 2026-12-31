/* 夜晚電影感：三關、大廳、選角色的舞台共用。只改畫面，不碰規則。index.html 在 three.min.js 後面馬上載入，這樣大家的材質都會換到。
   每個場景用 Film.make({renderer, scene, cam, kind}) 做一份，kind 是 l1 機場、l2 碼頭、l3 夜車、lobby 大廳、stage 舞台，差別都在下面的 KIND。
   接到各關的地方在 film_play.py；大廳和舞台直接寫在 site/lobby/lobby.js 和 site/stage.js。公開版用的是空的 Film，所以維持舊畫風。
   Film.on 是 false（網址加 ?look=old）時，什麼都不做，畫面和以前完全一樣。
   做法：地圖的光本來就烤好在 lightMap 裡，這裡把暗部調藍、亮部調暖，再加上金屬和濕地板的反光；主角跟道具改成有質感的材質，
   一盞暖色主燈加兩盞藍色逆光，跟著鏡頭轉，所以從哪邊看都有輪廓光。最後一道工序加光暈、調色、四角變暗。
   地板的倒影是把場景倒過來多畫一次。電腦畫全部、半解析度；手機只畫貨櫃、房子、吊車和燈，三分之一解析度。設定裡選「低」就不畫。
   畫面不順時 slower() 會先關倒影，再關光暈，都關了才降解析度。 */
var Film = (() => {
  const T = THREE, on = new URLSearchParams(location.search).get('look') !== 'old' && !self.LOOK_OLD;
  if(!on) return {on};
  // ---- 材質：Lambert 和 Phong 都換成有粗糙度的材質。名字一樣，原本的程式不用改 ----
  const Std = T.MeshStandardMaterial, pick = (o, k) => { const q = {...o}; for(const x of k) delete q[x]; return q; };
  T.MeshLambertMaterial = function(o = {}){ return new Std({roughness:.6, metalness:0, envMapIntensity:.6, ...o}); };
  // 烤漆的東西：灰色的當金屬，深色的當橡膠，其他是有光澤的漆
  function paint(hex, color){ const h = {}; color.getHSL(h); const metal = h.s < .12 && h.l > .3; return new Std({color, vertexColors:true, roughness:metal ? .32 : h.l < .05 ? .7 : .4, metalness:metal ? .55 : 0, envMapIntensity:metal ? 1.1 : .7}); }
  T.MeshPhongMaterial = function(o = {}){ if(o.name === 'glass') return new Std({...pick(o, ['shininess', 'specular']), roughness:.08, metalness:0, envMapIntensity:.35, color:'#223', opacity:.13});   // 眼鏡：鏡片只留一點點反光，不然整張臉像蒙了一層灰
    const metal = o.name === 'metal'; return new Std({roughness:metal ? .3 : .24, metalness:metal ? .75 : 0, envMapIntensity:metal ? 1.2 : .9, ...pick(o, ['shininess', 'specular'])}); };

  // ---- 烤好的光：每個 MeshBasicMaterial 有 lightMap 的才會多這一段 ----
  // three.js 不會把 cameraPosition 給 MeshBasicMaterial（會是原點），所以鏡頭位置從 viewMatrix 算
  const B = T.ShaderLib.basic, need = (s, a, b) => { if(!s.includes(a)) throw Error('film：找不到 ' + a); return s.replace(a, b); };
  B.vertexShader = need(need(B.vertexShader, '#include <common>', '#include <common>\n#ifdef USE_LIGHTMAP\nvarying vec3 fP, fN, fC;\n#endif'), '#include <fog_vertex>', '#include <fog_vertex>\n#ifdef USE_LIGHTMAP\nfP = ( modelMatrix * vec4( transformed, 1. ) ).xyz; fN = mat3( modelMatrix ) * normal; fC = - transpose( mat3( viewMatrix ) ) * viewMatrix[3].xyz;\n#endif');
  B.fragmentShader = need(need(need(B.fragmentShader, '#include <common>', `#include <common>
#ifdef USE_LIGHTMAP
#ifndef FILM_KEEP
#define FILM_KEEP 0.
#endif
#ifndef FILM_SHEEN
#define FILM_SHEEN .06
#define FILM_RIM .06
#endif
varying vec3 fP, fN, fC; float fL, fK;
vec3 filmSky(vec3 r){ float a = atan(r.z, r.x); vec3 c = mix(vec3(.05, .10, .24), vec3(.012, .02, .06), clamp(r.y*1.6, 0., 1.)); c += vec3(1., .62, .30)*exp(-(r.y - .24)*(r.y - .24)/.0072)*(.45 + .55*sin(a*3. + 1.)*sin(a*7.)); return c + vec3(.25, .5, 1.)*exp(-(r.y - .5)*(r.y - .5)/.0144)*max(0., sin(a*2.))*.55; }
#endif
#ifdef FILM_WET
uniform sampler2D fMir; uniform mat4 fMat; uniform float fOn;
float fh(vec2 p){ p = fract(p*vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y)*p.x); }
float fn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(fh(i), fh(i + vec2(1, 0)), f.x), mix(fh(i + vec2(0, 1)), fh(i + vec2(1, 1)), f.x), f.y); }
#endif`), '#include <aomap_fragment>', `#include <aomap_fragment>
#ifdef USE_LIGHTMAP

#ifdef FILM_NEAR
  { float d = length(fP - fC)/FILM_NEAR; if(d > .82 && fract(52.98*fract(dot(floor(gl_FragCoord.xy), vec2(.0671, .00584)))) < (d - .82)/.18) discard; }
#endif
{ vec3 q = reflectedLight.indirectDiffuse; fL = dot(q, vec3(.3, .55, .15)); fK = min(1., lightMapIntensity*.5); float dk = .76;
#ifdef FILM_LO
  dk = mix(.76, .98, FILM_KEEP); { float g = FILM_GAIN*mix(FILM_LO, 1., smoothstep(FILM_A, FILM_B, fL/max(fK, .02))); q *= g; fL *= g; }
#endif
 float w = smoothstep(.12, 1.05, fL); q *= mix(mix(vec3(.50, .70, 1.16), vec3(.92, .86, .92), FILM_KEEP), vec3(1.14, 1.0, .82), w)*mix(dk, 1.1, w); reflectedLight.indirectDiffuse = q + mix(vec3(.022, .038, .085), vec3(.03, .028, .036), FILM_KEEP)*fK; }
#endif`), '#include <envmap_fragment>', `#include <envmap_fragment>
#ifdef USE_LIGHTMAP
{ vec3 n = dot(fN, fN) > .01 ? normalize(fN) : normalize(cross(dFdx(fP), dFdy(fP))), v = normalize(fP - fC); if(dot(n, v) > 0.) n = -n; float fr = pow(clamp(1. + dot(n, v), 0., 1.), 4.), open = smoothstep(.0, .55, fL)*fK; { float m = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)); if(m > .62) outgoingLight *= (.62 + .30*(1. - exp(-(m - .62)/.45)))/m; }
#ifdef FILM_WET
#ifdef FILM_POLISH
  float d = .5, pool = FILM_WET*(.86 + .14*fn(fP.xz*1.3))*step(abs(fP.y), .06)*step(.5, n.y), k =
#else
  float d = fn(fP.xz*.42)*.62 + fn(fP.xz*1.7)*.26 + fn(fP.xz*7.)*.12, pool = smoothstep(.42, .66, d)*FILM_WET, k =
#endif
 mix(.30*FILM_WET*FILM_SPILL, .95, pool)*(FILM_BASE + (1. - FILM_BASE)*pow(clamp(1. + v.y, 0., 1.), 2.2)); outgoingLight *= FILM_DARK - .36*pool; vec3 rf = vec3(0.);
#ifdef FILM_MIRROR
  { vec4 m = fMat*vec4(fP, 1.); vec2 u = m.xy/m.w, s = vec2(.0022, .0085)*mix(2.4, .55, pool); u += (vec2(fn(fP.xz*9.), fn(fP.zx*9. + 7.)) - .5)*.006; for(int i = 0; i < FILM_TAPS; i++){ float t = float(i)*2.399, q = sqrt(float(i)/float(FILM_TAPS - 1)); rf += min(texture2D(fMir, u + vec2(cos(t), sin(t))*s*q).rgb, vec3(3.)); } rf /= float(FILM_TAPS); outgoingLight += rf*k*fOn*.8; }
#endif
#ifndef FILM_MIRROR
  outgoingLight += vec3(.03, .05, .11)*k*fK;
#endif
#else
  vec3 own = mix(vec3(1.), diffuseColor.rgb*2. + .03, FILM_KEEP); outgoingLight += own*(filmSky(reflect(v, n))*(FILM_SHEEN*(.26 + .74*fr))*(.25 + .75*open) + mix(vec3(1.), own, .5)*vec3(.10, .24, .62)*fr*FILM_RIM*fK);
#endif
}
#endif`);
  // 每種材質多亮：貨櫃和鋼鐵有烤漆的反光，木頭、布、牆只有一點點。people 是站著的旅客，輪廓光要強
  const SHEEN = {steel:.9, dark:.16, black:.14, hull:.6, rust:.3, white:.35, concrete:.06, wall:.05, oak:.22, oakdark:.2, carpet:0, office:0, grass:0, road:.1, rubber:.1, detail:.32}, PAINT = /^(red|blue|yellow|purple|green|orange|cream|teal|navy|clay)$/, KIND = {
    // wet 哪些地板會反光；lamp 照人和道具的燈多亮；lo、gain、a、b 把烤好的光拉出明暗：架子、書、行李這些物品壓得比牆少，暗處也看得清楚；比 a 暗的乘 lo，比 b 亮的不變，全部再乘 gain。沒寫就照原本的光
    l1:{wet:{floor:'.62', floor2:'.5', cafe:'.6', wood:'.42', tile:'.4'}, node:/^arch$/, polish:1, curve:n => /^props/.test(n) ? [.86, .98, .2, 1.2] : [.52, .93, .45, 1.45], lamp:.9, far:/^outside$/, farCurve:[1, .24, 0, 1], leave:/^(outside|cast|p\d.*)$/},
    l2:{wet:null, node:/^ground$/, leave:/^(props|outside|upper|cast|team|p\d.*)$/},
    l3:{wet:{floor:'.55', floor2:'.45', cafe:'.55', wood:'.4'}, node:/^arch$/, polish:1, curve:n => /^props/.test(n) ? [.88, 1.03, .2, 1.1] : [.58, 1, .35, 1.25], lamp:.74, leave:/^$/},
    lobby:{wet:{floor:'.6', tile:'.4'}, node:/^room$/, polish:1, curve:() => [.42, .95, .5, 1.4], leave:/^$/},
    stage:{leave:/^$/, node:/^$/},
  }, WET = {asphalt:'1.', concrete:'.7', road:'.8', steel:'.6', floor2:'.34', rubber:'.3'};
  // 小零件（detail.js）只在近處畫，手機再近一點
  const NEAR = matchMedia('(pointer: coarse)').matches ? 8 : 13;
  const share = {fMir:{value:null}, fMat:{value:new T.Matrix4()}, fOn:{value:0}};
  const dec = x => Number(x).toFixed(3), sheen = (m, id, node) => m.defines = {...m.defines, FILM_SHEEN:dec(node === 'ground' ? .03 : SHEEN[id] ?? (PAINT.test(id) ? .75 : .12)), FILM_KEEP:dec(id === 'detail' ? .7 : id === 'dark' || id === 'black' ? .6 : PAINT.test(id) || /^(cast|p\d)/.test(node) ? .85 : /^(oak|oakdark|wood|brown|sk\d)$/.test(id) ? .6 : 0), FILM_RIM:dec(node === 'ground' ? 0 : /^(cast|p\d)/.test(node) ? .6 : PAINT.test(id) || id === 'steel' ? .3 : .06), ...(id === 'detail' ? {FILM_NEAR:dec(NEAR)} : {})};

  function make({renderer, scene, cam, coarse, quality = 1, kind = 'l2', paint = c => renderer.render(scene, c), ghost = null, layers = true, reflect = true}){
    const K = KIND[kind];
    const gl2 = renderer.capabilities.isWebGL2, lite = coarse || quality < 1, half = gl2 && !!renderer.extensions.get('EXT_color_buffer_float'); let mirrorOn = reflect && quality >= 1 && half, bloomOn = half, wet = [], floor = [], size = new T.Vector2(), key, rims = [], n = 0, dead = false;
    // 深度要 24 位元（帶 stencil 才有），16 位元的話遠處貼著的兩片會閃條紋
    const opt = {type:half ? T.HalfFloatType : T.UnsignedByteType, minFilter:T.LinearFilter, magFilter:T.LinearFilter, stencilBuffer:true}, RT = (o = {}) => new T.WebGLRenderTarget(4, 4, {...opt, ...o}), full = gl2 ? new T.WebGLMultisampleRenderTarget(4, 4, opt) : RT(), b1 = RT({depthBuffer:false, stencilBuffer:false}), b2 = RT({depthBuffer:false, stencilBuffer:false}), mir = RT(); if(gl2) full.samples = 4;
    // 給主角和道具反射的小環境：深藍的夜，一盞暖燈，兩盞藍燈
    const envOf = (dim = 1) => { const e = new T.Scene(), b = (c, i, x, y, z, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(i*dim), side:T.DoubleSide})); m.position.set(x, y, z); m.lookAt(0, 1, 0); e.add(m); }; e.add(new T.Mesh(new T.SphereGeometry(20, 16, 12), new T.MeshBasicMaterial({color:new T.Color('#101b36').multiplyScalar(dim), side:T.BackSide}))); b('#ffd6a0', 6, -4, 5, 4, 3, 2); b('#6fa8ff', 6, 5, 3, -4, 2, 4); b('#5ad0ff', 3, -6, 2, -3, 1.5, 4); b('#ffffff', 2, 0, 7, 0, 5, 2); const g = new T.PMREMGenerator(renderer), t = g.fromScene(e, .03).texture; g.dispose(); return t; };
    const STEP = [1, .55, .25, .04]; let envs = [], bright = 1; const env = () => scene.environment = envs[STEP.findIndex((s, i) => bright >= s*.8 || i === 3)] ||= envOf(STEP.find((s, i) => bright >= s*.8 || i === 3)); env();
    renderer.domElement.addEventListener('webglcontextrestored', () => setTimeout(() => { envs = []; env(); }, 0));
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad);
    const pass = (f, u) => new T.ShaderMaterial({uniforms:Object.fromEntries(Object.entries(u).map(([k, v]) => [k, {value:v}])), vertexShader:'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader:'varying vec2 vUv;\n' + f, depthTest:false, depthWrite:false});
    const cut = pass('uniform sampler2D a; uniform vec2 px; void main(){ vec3 s = vec3(0.); for(int x = 0; x < 2; x++) for(int y = 0; y < 2; y++) s += min(texture2D(a, vUv + (vec2(float(x), float(y)) - .5)*2.*px).rgb, vec3(5.)); s *= .25; if(!(s.r + s.g + s.b < 100.)) s = vec3(0.); float l = max(s.r, max(s.g, s.b)); gl_FragColor = vec4(s*smoothstep(.92, 1.5, l), 1.); }', {a:null, px:new T.Vector2()});
    const blur = pass('uniform sampler2D a; uniform vec2 dir; void main(){ vec3 s = vec3(0.); float w = 0.; for(int i = -5; i <= 5; i++){ float k = exp(-float(i*i)/11.); s += texture2D(a, vUv + dir*float(i)).rgb*k; w += k; } gl_FragColor = vec4(s/w, 1.); }', {a:null, dir:new T.Vector2()});
    // 最後調色。0.55 以下完全不壓，白字白牌子才不會變灰
    const end = pass(`uniform sampler2D a, b; uniform float bloom, vig, asp, t;
      float h(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
      void main(){ vec3 c = max(texture2D(a, vUv).rgb, 0.) + texture2D(b, vUv).rgb*bloom; c = mix(c, .55 + .45*(1. - exp(-(c - .55)/.45)), step(.55, c));
        c = mix(12.92*c, 1.055*pow(c, vec3(1./2.4)) - .055, step(.0031308, c)); c = mix(c, c*c*(3. - 2.*c), .22); float l = dot(c, vec3(.3, .59, .11)); c += mix(vec3(-.010, .002, .026), vec3(.016, .004, -.016), smoothstep(.12, .7, l));
        vec2 v = (vUv - .5)*vec2(mix(1., asp, .35), 1.); c *= 1. - vig*smoothstep(.34, .95, length(v)); c += (h(gl_FragCoord.xy + t) - .5)*.012; gl_FragColor = vec4(c, 1.); }`, {a:full.texture, b:b1.texture, bloom:.55, vig:.42, asp:1, t:0});
    const run = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(qs, qc); };
    function fit(){ renderer.getDrawingBufferSize(size); if(full.width === size.x && full.height === size.y) return; full.setSize(size.x, size.y); const x = Math.max(2, size.x >> 2), y = Math.max(2, size.y >> 2); b1.setSize(x, y); b2.setSize(x, y); mir.setSize(Math.max(2, size.x/(lite ? 3 : 2) | 0), Math.max(2, size.y/(lite ? 3 : 2) | 0)); cut.uniforms.px.value.set(1/size.x, 1/size.y); }

    // ---- 地圖材質 ----
    function dress(root){ root.traverse(m => { if(!m.isMesh || !m.material.lightMap) return; const node = nodeOf(m, root), id = m.material.name || ''; plainN(m.geometry); if(m.material.userData.film) return; m.material.userData.film = 1;
        const far = K.far?.test(node), c = far ? K.farCurve : /^(cast|p\d)/.test(node) && K.curve ? [.8, 1.05, .2, .9] : K.curve?.(node); if(c) m.material.defines = {...m.material.defines, FILM_LO:dec(c[0]), FILM_GAIN:dec(c[1]), FILM_A:dec(c[2]), FILM_B:dec(c[3])};
        if(K.node.test(node)){ const w = (K.wet || WET)[id]; if(w || !K.wet) floor.push(m); if(w && id !== 'yellow'){ soak(m.material, w); return; } } sheen(m.material, id, node); });
      small.length = 0; root.traverse(m => { if(m.isMesh && m.material.name === 'detail' && m.material.lightMap){ if(!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); m.updateWorldMatrix(true, false); small.push({m, c:m.geometry.boundingSphere.center.clone().applyMatrix4(m.matrixWorld), r:m.geometry.boundingSphere.radius*m.matrixWorld.getMaxScaleOnAxis()}); } });
      // 同一種材質可能分給很多塊（夜車每節一塊），每一塊地板都要記
      root.traverse(m => { if(m.isMesh && m.material.defines?.FILM_WET && !floor.includes(m)) floor.push(m); }); }
    // 遠的小零件整塊不畫。夜車由關卡自己的 cull 管（一節一節）
    const small = []; function few(walk){ if(kind === 'l3') return; for(const o of small) o.m.visible = walk && o.c.distanceTo(cam.position) < o.r + NEAR; }
    // 模型檔裡的法線是和別的資料交錯存放的小整數，有幾個人的身體會讀成 0，反光就算壞了，所以先換成一般的小數
    function plainN(g){ const a = g.attributes.normal; if(!a?.isInterleavedBufferAttribute) return; const o = new Float32Array(a.count*3), k = a.normalized ? 127 : 1; for(let i = 0; i < a.count; i++){ o[i*3] = a.getX(i)/k; o[i*3 + 1] = a.getY(i)/k; o[i*3 + 2] = a.getZ(i)/k; } g.setAttribute('normal', new T.BufferAttribute(o, 3)); }
    const nodeOf = (m, root) => { let o = m; while(o.parent && o.parent !== root && o.parent !== scene) o = o.parent; return o.name || m.name; };
    function soak(m, w){ const old = m.onBeforeCompile, tag = old.toString(); m.defines = {...m.defines, FILM_WET:w, FILM_KEEP:'0.', FILM_DARK:w === '1.' ? '.80' : '.94', FILM_SPILL:K.polish ? '0.' : '1.', FILM_BASE:K.polish ? '.25' : '.55', ...(K.polish ? {FILM_POLISH:1} : {}), ...(mirrorOn ? {FILM_MIRROR:1, FILM_TAPS:lite ? 5 : 9} : {})}; m.onBeforeCompile = (s, r) => { old.call(m, s, r); Object.assign(s.uniforms, share); }; m.customProgramCacheKey = () => tag + 'wet'; wet.push(m); }
    function glow(m, id){ const k = {gwarm:1.9, gwhite:1.8, gcold:1.9, gred:2, ggreen:1.6, gyellow:1.5, gwin:1.15}[id] || 1.12; m.color.multiplyScalar(k); }

    // ---- 照主角的燈，跟著鏡頭轉 ----
    function lights(team){ team.name = 'team'; team.add(new T.HemisphereLight(new T.Color('#8fa9e6').convertSRGBToLinear(), new T.Color('#4a3a44').convertSRGBToLinear(), .85)); const d = (c, i) => { const l = new T.DirectionalLight(new T.Color(c).convertSRGBToLinear(), i); team.add(l, l.target); return l; }; key = d('#ffd6a4', 1.18); rims = [d('#4f8dff', 1.8), d('#59c8ff', 1.2), d('#ffe3c8', .42)]; all = team.children.filter(l => l.isLight); for(const l of all) l.intensity *= K.lamp || 1; full0 = all.map(l => l.intensity); }
    // 進山洞：燈和反射一起暗下去，f 是 0 到 1
    let all = [], full0 = []; function dim(f){ bright = f; env(); all.forEach((l, i) => { l.intensity = full0[i]*f; }); }
    const dirs = [[-.75, .85, .95], [1.1, .55, -1], [-1.1, .45, -.9], [.25, .05, 1]],   // 最後一盞是從鏡頭這邊打過去的淡補光，臉才不會灰
      q = new T.Vector3(), fw = new T.Vector3();
    function aim(){ if(!key) return; cam.getWorldDirection(fw); const a = Math.atan2(-fw.x, -fw.z), s = Math.sin(a), c = Math.cos(a); [key, ...rims].forEach((l, i) => { const [x, y, z] = dirs[i]; l.position.set(x*c + z*s, y, z*c - x*s).multiplyScalar(10); }); }

    // 機場窗外的夜景：星星、月亮、遠處城市的燈。只是背景，走不到
    function night(){ let s = 11; const rnd = () => (s = s*16807 % 2147483647)/2147483647, dots = (n, size, put) => { const p = new Float32Array(n*3), c = new Float32Array(n*3); for(let i = 0; i < n; i++) put(p, c, i*3); const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('color', new T.BufferAttribute(c, 3)); const m = new T.Points(g, new T.PointsMaterial({size, sizeAttenuation:false, vertexColors:true, fog:false})); m.name = 'outside'; m.frustumCulled = false; scene.add(m); };
      dots(500, 1.8, (p, c, i) => { const a = rnd()*6.283, e = Math.asin(.05 + rnd()*.9), k = .25 + rnd()*.75; p.set([220*Math.cos(e)*Math.cos(a), 220*Math.sin(e), 220*Math.cos(e)*Math.sin(a)], i); c.set([.8*k, .88*k, k], i); });
      dots(420, 3, (p, c, i) => { const a = rnd()*6.283, k = .5 + rnd()*1.1; p.set([190*Math.cos(a), 1 + rnd()**2*13*(.4 + .6*Math.abs(Math.sin(a*5))), 190*Math.sin(a)], i); c.set(rnd() < .75 ? [1.2*k, .72*k, .3*k] : [.45*k, .7*k, 1.2*k], i); });
      const m = new T.Mesh(new T.CircleGeometry(9, 32), new T.MeshBasicMaterial({color:new T.Color('#fff0cc').multiplyScalar(1.3), fog:false})); m.position.set(-90, 62, -170); m.lookAt(0, 0, 0); m.name = 'outside'; scene.add(m); }

    // ---- 倒影 ----
    const LEAVE = K.leave, vc = new T.PerspectiveCamera(), pl = new T.Plane(), cp = new T.Vector4(), qq = new T.Vector4(), look = new T.Vector3(), up = new T.Vector3();
    function mirror(){ const h = .02; vc.matrixAutoUpdate = false; cam.updateMatrixWorld(); vc.position.setFromMatrixPosition(cam.matrixWorld); vc.position.y = 2*h - vc.position.y; cam.getWorldDirection(look); look.y *= -1; up.set(0, 1, 0).transformDirection(cam.matrixWorld); up.y *= -1; up.negate(); 
      vc.updateMatrix(); vc.matrixWorld.copy(vc.matrix); vc.up.copy(up); vc.lookAt(q.copy(vc.position).add(look)); vc.updateMatrix(); vc.matrixWorld.copy(vc.matrix); vc.matrixWorldInverse.copy(vc.matrixWorld).invert(); vc.projectionMatrix.copy(cam.projectionMatrix);
      share.fMat.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
      // 地板以下的東西不要倒映進來：把近的那一面切在地板上
      pl.setFromNormalAndCoplanarPoint(q.set(0, 1, 0), fw.set(0, h, 0)).applyMatrix4(vc.matrixWorldInverse); cp.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const p = vc.projectionMatrix.elements; qq.set((Math.sign(cp.x) + p[8])/p[0], (Math.sign(cp.y) + p[9])/p[5], -1, (1 + p[10])/p[14]); cp.multiplyScalar(2/cp.dot(qq)); p[2] = cp.x; p[6] = cp.y; p[10] = cp.z + 1; p[14] = cp.w; vc.projectionMatrixInverse.copy(vc.projectionMatrix).invert();
      ghost?.(); const off = lite && kind !== 'l3' ? scene.children.filter(o => o.visible && (LEAVE.test(o.name) || !o.isSprite && o.position.lengthSq() > 1 && kind === 'l2' && (d => d > 20 && d < 100)(o.position.distanceTo(cam.position)))) : []; const gone = [...floor, ...off, ...tagS, ...small.map(o => o.m)].filter(m => m.visible); for(const m of gone) m.visible = false; vc.layers.mask = ghost ? 2 : 1; const auto = scene.autoUpdate; renderer.setRenderTarget(mir); renderer.render(scene, vc); scene.autoUpdate = auto; for(const m of gone) m.visible = true; }
    // 走動的旅客是後來才做的，沒有經過 dress，這裡補上
    function late(m){ const q = m.material; q.userData.film = 1; q.defines = {...q.defines, FILM_SHEEN:'.12', FILM_KEEP:'.85', FILM_RIM:'.6', ...(K.curve ? {FILM_LO:'.8', FILM_GAIN:'1.05', FILM_A:'.2', FILM_B:'.9'} : {})}; q.needsUpdate = true; }
    // 手和名牌不要出現在倒影裡
    let tagS = []; function scan(){ if(layers){ cam.layers.enable(1); cam.traverse(o => { if(o !== cam) o.layers.set(1); }); } tagS = []; scene.traverse(o => { if(o.isSprite && o.renderOrder >= 5){ if(layers) o.layers.set(1); else tagS.push(o); } const m = o.material; if(o.isMesh && m.isMeshBasicMaterial && m.lightMap && !m.userData.film) late(o); if(o.isMesh && m.isMeshBasicMaterial && m.blending === T.AdditiveBlending && !m.userData.film){ m.userData.film = 1; m.color.multiplyScalar(.5); }   // 光束：新的算法疊起來比較亮，減半才和以前一樣淡
      }); }

    // 監視器的畫面沒有自己的倒影，拍之前先關掉
    function feed(){ share.fOn.value = 0; }
    function draw(mode){ if(dead) return paint(cam);
      fit(); aim(); if(n++ % 40 === 0) scan(); const walk = mode === 'walk'; few(walk); const low = cam.position.y < 3.4 && cam.position.y > .1; 
      if(mirrorOn){ const go = walk && low; share.fOn.value = go ? 1 : 0; share.fMir.value = go ? mir.texture : b2.texture; if(go) mirror(); share.fMir.value = go ? mir.texture : b2.texture; }
      renderer.setRenderTarget(full); paint(cam); 
      if(bloomOn){ cut.uniforms.a.value = full.texture; run(cut, b1); for(const s of lite ? [1.6] : [1, 2.6]){ const d = blur.uniforms.dir.value; blur.uniforms.a.value = b1.texture; d.set(s/b1.width, 0); run(blur, b2); blur.uniforms.a.value = b2.texture; d.set(0, s/b1.height); run(blur, b1); } }
      const u = end.uniforms; u.bloom.value = bloomOn ? .55 : 0; u.vig.value = walk ? .42 : .2; u.asp.value = size.x/size.y; u.t.value = n % 61; run(end, null); }
    // 畫面不順：先關倒影，再關光暈。沒有東西可以關了就回傳 false，由外面降解析度
    function slower(){ if(mirrorOn){ mirrorOn = false; mir.setSize(2, 2); for(const m of wet){ const {FILM_MIRROR, FILM_TAPS, ...d} = m.defines; m.defines = d; m.needsUpdate = true; } return true; } if(bloomOn){ bloomOn = false; return true; } return false; }
    return {draw, dress, glow, lights, night, dim, feed, slower, plain(){ dead = true; }, get state(){ return {mirror:mirrorOn, bloom:bloomOn, lite, half}; }};
  }
  return {on, make, paint, NIGHT:'#0f1b3c', SHEEN, WET};
})();
