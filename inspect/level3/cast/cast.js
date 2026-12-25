/* 三個主角的載入與控制。three.js r128 用，要先載入 three.min.js 和 GLTFLoader.js。
   const kit = await Cast.load('資料夾/', (收到, 全部) => {});    // 三個角色一起載入，只要載一次
   const p = kit.make('translator');   scene.add(p.g);            // 要幾個就做幾個：translator 翻譯官、inspector 安檢員、monitor 監控員
   kit.make('translator', {blob:true}) 會多一片腳下的淡影子，給沒有即時影子的場景用（三關都用這個）
   每一格呼叫 p.update(秒數)
   p.move(公尺每秒)        站著、走、跑自動切換，腳步會配合速度；搬東西時先設 p.carrying = true
   p.play('point')         做一次動作再回到原本；會循環的動作（use、talk、sad…）一直做到 p.stop()
   p.look(左右, 上下)      頭跟著玩家的視線轉，單位是弧度，左轉和抬頭是正的
   p.voice(0~1)            嘴巴跟著麥克風音量開合
   角色正面朝 +Z，腳底在 y = 0，高度是真實公尺，不用再縮放。跳躍的高度由遊戲自己移動 p.g.position.y */
var Cast = (() => {
  const T = THREE, NAMES = ['translator', 'inspector', 'monitor'];
  const SPEED = {translator:{walk:1.6, run:3.79, carry_walk:.92}, inspector:{walk:.97, run:2.38, carry_walk:.66}, monitor:{walk:.87, run:2.12, carry_walk:.57}};   // 每個動作自然的前進速度（公尺/秒）
  const LOOP = ['idle', 'walk', 'run', 'use', 'carry', 'carry_walk', 'talk', 'cheer', 'sad'], HEIGHT = {translator:1.8, inspector:1.65, monitor:1.42};
  const skins = {}; function skin(name, morph){ const k = name + morph; if(skins[k]) return skins[k]; const o = {name, vertexColors:true, skinning:true, morphTargets:morph};
    return skins[k] = name === 'glow' ? new T.MeshBasicMaterial(o) : name === 'body' ? new T.MeshLambertMaterial(o) : name === 'glass' ? new T.MeshPhongMaterial({...o, shininess:120, specular:0x666666, transparent:true, opacity:.2, depthWrite:false}) : new T.MeshPhongMaterial({...o, shininess:name === 'metal' ? 40 : 90, specular:name === 'metal' ? 0x555555 : 0x3a3a3a}); }
  function copy(src){ const map = new Map(), out = src.clone(); (function walk(a, b){ map.set(a, b); a.children.forEach((c, i) => walk(c, b.children[i])); })(src, out); out.traverse(m => { if(!m.isSkinnedMesh) return; let s; map.forEach((v, k) => { if(v === m) s = k; }); m.bind(new T.Skeleton(s.skeleton.bones.map(b => map.get(b)), s.skeleton.boneInverses), s.bindMatrix); }); return out; }
  async function bytes(url, tick){ const r = await fetch(url); if(!r.ok) throw Error(url); if(!r.body) return r.arrayBuffer(); const rd = r.body.getReader(), parts = []; let n = 0; for(;;){ const {done, value} = await rd.read(); if(done) break; parts.push(value); n += value.length; tick(value.length); } const a = new Uint8Array(n); let o = 0; for(const p of parts){ a.set(p, o); o += p.length; } return a.buffer; }
  async function load(dir = '', tick = () => {}, names = NAMES){ const kit = {}; let got = 0;
    await Promise.all(names.map(async n => { const b = await bytes(dir + n + '.glb', k => tick(got += k, names.length*1.75e6)); const g = await new Promise((ok, no) => new T.GLTFLoader().parse(b, '', ok, no));
      g.scene.traverse(m => { if(!m.isMesh) return; m.material = skin(m.material.name, !!m.morphTargetInfluences); m.geometry.boundingSphere = new T.Sphere(new T.Vector3(0, .85, 0), 1.3); m.castShadow = m.material.name !== 'glass'; }); kit[n] = g; }));
    return {make:(n, o = {}) => { const p = person(n, kit[n]); if(o.blob) blob(p); return p; }}; }
  // 腳下的淡影子：關卡的光影是事先算好的，不會替會動的人畫影子
  let blobM = null; function blob(p){ if(!blobM){ const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, 'rgba(20,16,30,.5)'); g.addColorStop(.55, 'rgba(20,16,30,.28)'); g.addColorStop(1, 'rgba(20,16,30,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); blobM = new T.MeshBasicMaterial({map:new T.CanvasTexture(c), transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2}); } const w = p.name === 'inspector' ? 1.25 : 1, m = new T.Mesh(new T.PlaneGeometry(w, w*.85), blobM); m.rotation.x = -Math.PI/2; m.position.y = .012; p.g.add(m); }
  function person(name, g){
    const root = copy(g.scene), mx = new T.AnimationMixer(root), act = {}, find = n => root.getObjectByName(n), head = find('head'), neck = find('neck'), lips = [], q = new T.Quaternion(), e = new T.Euler(0, 0, 0, 'YXZ'), keep = [[head, new T.Quaternion()], [neck, new T.Quaternion()]];
    root.traverse(m => { if(m.isMesh && m.morphTargetInfluences) lips.push(m); }); keep.forEach(([b, k]) => k.copy(b.quaternion));
    for(const c of g.animations){ const a = act[c.name] = mx.clipAction(c); if(!LOOP.includes(c.name)){ a.setLoop(T.LoopOnce); a.clampWhenFinished = true; } }
    let now = null, busy = null, mv = 0, yaw = 0, pitch = 0, y1 = 0, p1 = 0, vol = 0, v1 = 0, lip0 = 0, rest = 0;
    function go(n, fade = .2, rate = 1){ const a = act[n]; a.timeScale = rate; if(now === n) return; const same = now && LOOP.includes(n) && /walk|run/.test(n) && /walk|run/.test(now), f = same ? act[now].time/act[now].getClip().duration : 0; a.reset(); a.timeScale = rate; if(same) a.time = f*a.getClip().duration; a.play(); if(now) a.crossFadeFrom(act[now], fade, false); now = n; }
    function base(){ const s = SPEED[name]; if(mv > .15){ const n = p.carrying ? 'carry_walk' : mv > s.walk*1.9 ? 'run' : 'walk'; go(n, .18, Math.min(2.6, Math.max(.6, mv/s[n]))); } else if(p.carrying) go('carry'); else if(now !== 'idle2') go('idle', .28); }
    mx.addEventListener('finished', () => { busy = null; if(now === 'idle2') go('idle', .3); base(); });
    const p = {g:root, name, height:HEIGHT[name], mixer:mx, actions:act, carrying:false, bone:find, get now(){ return now; },
      move(v){ mv = v; if(v > .15 && busy && busy !== 'jump') busy = null; if(!busy) base(); },
      play(n, fade = .15){ busy = n; if(now === n) act[n].reset().play(); else go(n, fade); }, stop(){ busy = null; base(); },
      look(a, b){ yaw = Math.max(-1.1, Math.min(1.1, a)); pitch = Math.max(-.7, Math.min(.7, b)); }, voice(v){ vol = Math.max(0, Math.min(1, v)); },
      update(dt){ keep.forEach(([b, k]) => b.quaternion.copy(k)); for(const m of lips) m.morphTargetInfluences[0] = lip0; mx.update(dt); keep.forEach(([b, k]) => k.copy(b.quaternion)); lip0 = lips.length ? lips[0].morphTargetInfluences[0] : 0;
        if(now === 'idle' && !busy){ if((rest += dt) > 11){ rest = 0; go('idle2', .3); } } else rest = 0;
        const k = 1 - Math.exp(-12*dt); y1 += (yaw - y1)*k; p1 += (pitch - p1)*k; v1 += (vol - v1)*(1 - Math.exp(-(vol > v1 ? 40 : 16)*dt)); if(Math.abs(y1) + Math.abs(p1) > .001) for(const [b, s] of [[neck, .4], [head, .6]]) b.quaternion.premultiply(q.setFromEuler(e.set(-p1*s, y1*s, 0))); if(v1 > .01) for(const m of lips) m.morphTargetInfluences[0] = Math.max(lip0, v1); },
      dispose(){ mx.stopAllAction(); if(root.parent) root.parent.remove(root); } };
    base(); act.idle.time = Math.random()*4; mx.update(0); keep.forEach(([b, k]) => k.copy(b.quaternion)); return p; }
  return {load, NAMES, SPEED};
})();
