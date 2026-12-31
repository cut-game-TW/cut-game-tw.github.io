/* 電腦隊友走路：自己找路、會上下樓梯、不會穿牆。要放在 swing.js 後面
   const nav = Crew.nav(SOLID, [x0, x1, y0, y1]);       牆和家具的方塊。第三個參數是格子大小，樓梯很陡就給 .3
   const w = Crew.walker(nav, {x, y, z, yaw});
   w.send(x, y, z, 最多幾秒);  w.stop();                走到那裡。太遠就走快一點，在時間內到
   w.update(dt, me);                                    每一格呼叫。me 靠太近會讓開
   w.moving  w.go                                       還在走嗎、現在每秒幾公尺 */
var Crew = (() => {
  const R = .3, STEP = .35, TALL = 1.5, SPEED = 3.5, turn = a => Math.atan2(Math.sin(a), Math.cos(a));
  function nav(SOLID, [x0, x1, y0, y1], C = .4){ const W = Math.ceil((x1 - x0)/C), H = Math.ceil((y1 - y0)/C), B = 2, box = new Map(), cache = new Map();
    for(const s of SOLID) for(let i = Math.floor((s[0] - .4 - x0)/B); i <= Math.floor((s[1] + .4 - x0)/B); i++) for(let j = Math.floor((s[2] - .4 - y0)/B); j <= Math.floor((s[3] + .4 - y0)/B); j++){ const k = i*1000 + j; if(!box.has(k)) box.set(k, []); box.get(k).push(s); }
    const by = (x, y) => box.get(Math.floor((x - x0)/B)*1000 + Math.floor((y - y0)/B)) || [];
    // 從高度 z 走到這一點：走得過去就回傳那裡的地板高度，走不過去回傳 null
    function floor(x, y, z){ if(x < x0 + R || x > x1 - R || y < y0 + R || y > y1 - R) return null; const l = by(x, y); let f = 0; for(const s of l) if(s[5] <= z + STEP + .01 && x > s[0] - .12 && x < s[1] + .12 && y > s[2] - .12 && y < s[3] + .12) f = Math.max(f, s[5]); if(f < z - STEP - .01) return null; for(const s of l) if(s[4] < f + TALL && s[5] > f + STEP && x > s[0] - R && x < s[1] + R && y > s[2] - R && y < s[3] + R) return null; return f; }
    const at = (i, j) => [x0 + (i + .5)*C, y0 + (j + .5)*C];
    function near(x, y, z, N = 4){ const a = Math.floor((x - x0)/C), b = Math.floor((y - y0)/C); let best = null, low = 9; for(let i = a - N; i <= a + N; i++) for(let j = b - N; j <= b + N; j++){ const [p, q] = at(i, j), d = Math.hypot(p - x, q - y); if(d >= low) continue; const f = floor(p, q, z); if(f !== null && Math.abs(f - z) < .4){ low = d; best = [i, j, f]; } } return best; }
    // 兩點之間能不能直直走
    function clear(a, b){ const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d/.15); let z = a[2]; for(let i = 1; i <= n; i++){ z = floor(a[0] + (b[0] - a[0])*i/n, a[1] + (b[1] - a[1])*i/n, z); if(z === null) return false; } return Math.abs(z - b[2]) < .4; }
    function path(from, to){ const A = near(...from) || near(...from, 7), Z = near(...to); if(!A || !Z) return null; const key = (i, j, z) => (z > 1.5 ? W*H : 0) + j*W + i, goal = key(...Z), g = new Map(), prev = new Map(), pos = new Map(), heap = [], push = (k, f) => { let n = heap.push([f, k]) - 1; while(n){ const p = n - 1 >> 1; if(heap[p][0] <= heap[n][0]) break; [heap[p], heap[n]] = [heap[n], heap[p]]; n = p; } }, pop = () => { const t = heap[0], l = heap.pop(); if(heap.length){ heap[0] = l; let n = 0; for(;;){ let c = 2*n + 1; if(c >= heap.length) break; if(c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if(heap[c][0] >= heap[n][0]) break; [heap[c], heap[n]] = [heap[n], heap[c]]; n = c; } } return t[1]; };
      const h = (i, j) => Math.hypot(i - Z[0], j - Z[1])*C, s = key(...A), shut = new Set(); g.set(s, 0); pos.set(s, A); push(s, h(A[0], A[1])); let n = 0; while(heap.length && n++ < 60000){ const k = pop(); if(k === goal) break; if(shut.has(k)) continue; shut.add(k); const [i, j, z] = pos.get(k);
        for(let a = -1; a < 2; a++) for(let b = -1; b < 2; b++){ if(!a && !b) continue; const [x, y] = at(i + a, j + b), f = floor(x, y, z); if(f === null) continue; if(a && b && (floor(at(i + a, j)[0], at(i + a, j)[1], z) === null || floor(at(i, j + b)[0], at(i, j + b)[1], z) === null)) continue; const q = key(i + a, j + b, f), v = g.get(k) + Math.hypot(a, b)*C; if(shut.has(q) || v >= (g.get(q) ?? 1e9)) continue; g.set(q, v); prev.set(q, k); pos.set(q, [i + a, j + b, f]); push(q, v + h(i + a, j + b)); } }
      if(!g.has(goal)) return null; const raw = []; for(let k = goal; k !== undefined; k = prev.get(k)){ const [i, j, z] = pos.get(k); raw.unshift([...at(i, j), z]); } raw[0] = from.slice(); if(floor(...to) !== null) raw.push(to.slice()); const out = [raw[0]]; let i = 0; while(i < raw.length - 1){ let j = Math.min(raw.length - 1, i + 40); while(j > i + 1 && !clear(raw[i], raw[j])) j--; out.push(raw[j]); i = j; } return out; }
    return {path, floor, SOLID}; }
  const length = p => p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
  function walker(nav, o){ const w = {x:o.x, y:o.y, z:o.z, yaw:o.yaw || 0, go:0, goal:null, line:[], speed:SPEED, face:null, get moving(){ return !!w.goal; },
      send(x, y, z = 0, max = 25){ const p = nav.path([w.x, w.y, w.z], [x, y, z]); if(!p){ w.goal = null; w.line = []; return false; } w.goal = [x, y, z]; w.line = p.slice(1); w.speed = Math.max(SPEED, length(p)/max); return true; }, stop(){ w.goal = null; w.line = []; },
      update(dt, me){ if(Swing.slide(w, dt, nav.SOLID)){ w.go = 0; if(w.goal) w.late = true; return; } if(w.late){ w.late = false; const g = w.goal; w.send(...g); }
        const ox = w.x, oy = w.y; let left = w.speed*dt; while(left > 0 && w.line.length){ const [x, y, z] = w.line[0], d = Math.hypot(x - w.x, y - w.y); if(d <= left){ w.x = x; w.y = y; w.z = nav.floor(x, y, w.z) ?? z; left -= d; w.line.shift(); } else { w.x += (x - w.x)/d*left; w.y += (y - w.y)/d*left; w.z = nav.floor(w.x, w.y, w.z) ?? w.z; left = 0; } } if(w.goal && !w.line.length) w.goal = null;
        const dx = w.x - ox, dy = w.y - oy; w.go = dt ? Math.hypot(dx, dy)/dt : 0; if(!w.goal && me && Math.abs(me.z - w.z) < 1){ const d = Math.hypot(w.x - me.x, w.y - me.y); if(d < .62) Swing.shove(w, (w.x - me.x)/(d || 1)*Math.min(.62 - d, 3*dt), (w.y - me.y)/(d || 1)*Math.min(.62 - d, 3*dt), nav.SOLID); }
        const to = w.go > .2 ? Math.atan2(-dx, dy) : w.face === null ? w.yaw : w.face; w.yaw += turn(to - w.yaw)*Math.min(1, dt*9); }}; return w; }
  return {nav, walker, length, SPEED};
})();
