/* 道具細節：在原本的地圖上多加一層小零件（把手、螺絲、縫線、鍵盤、飲料罐…）。模型是 detail/build.py 做出來的 detail.glb，只有電影感的畫風會載入。
   零件掛在原本那一組（props、upper…）裡面，光影貼圖、停電、進山洞、俯瞰都跟著原本的規矩走，所以要在關卡換材質之前加進去。
   遠的不畫：電腦 13 公尺、手機 8 公尺以外整塊不畫，快到邊界時一點一點淡掉（film.js 的 FILM_NEAR）。 */
var Detail = {ready:null, async load(url, bytes){ if(!Film.on) return null; try { const b = await (bytes ? (await bytes(url)).arrayBuffer() : fetch(url).then(r => { if(!r.ok) throw Error(r.status); return r.arrayBuffer(); })); return await new Promise((ok, no) => new THREE.GLTFLoader().parse(b, '', ok, no)); } catch(e){ console.warn('細節沒載到，用原本的', e); return null; } },
  add(g, d){ if(!d) return; const T = THREE, host = {}; for(const o of g.scene.children){ o.updateMatrixWorld(true); host[o.name] = o; }
    // 原本的蛋糕櫃玻璃是實心的，看不到裡面：把那幾片拿掉，換成新做的
    const v = new T.Vector3(); for(const h of d.scene.userData.hide || []) host[h.node]?.traverse(m => { if(!m.isMesh || m.material.name !== h.mat) return; const [x0, x1, y0, y1, z0, z1] = h.box, p = m.geometry.attributes.position, k = p.normalized ? 1/32767 : 1, ix = m.geometry.index, keep = [], inside = i => { v.fromBufferAttribute(p, i).multiplyScalar(k).applyMatrix4(m.matrixWorld); return v.x > x0 && v.x < x1 && -v.z > y0 && -v.z < y1 && v.y > z0 && v.y < z1; }; for(let i = 0; i < ix.count; i += 3){ const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; if(!t.every(inside)) keep.push(...t); } m.geometry.setIndex(keep); });
    for(const m of d.scene.children.slice()){ const o = host[m.userData.host]; if(!o) continue; m.updateMatrixWorld(true); o.attach(m); m.updateMatrixWorld(true); } }};
