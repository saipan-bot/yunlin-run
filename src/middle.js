// 西螺與虎尾之間：吳厝聚落（三合院）、灌溉水圳、虎尾農博生態公園、高鐵特區路牌
import * as THREE from 'three';
import { Colliders, PARK, inPark, rng } from './geo.js';
import { Kit, M, gable } from './meshkit.js';
import { Ribbon } from './ribbon.js';
import { signMaterial } from './fallbacks.js';
import { lotClear } from './town.js';

/** 三合院預定位置 [x, z, 朝向]：正身背對道路、埕口向南或向北 */
const FARMS = [[-288, 389, 0], [-226, 389, 0], [-150, 389, 0], [-86, 389, 0], [-14, 390, 0], [30, 390, 0], [92, 390, 0], [150, 390, 0], [-286, 431, Math.PI], [-222, 429, Math.PI], [92, 428, Math.PI], [146, 428, Math.PI]];
/** 灌溉水圳（中心線） */
const CANALS = [[[-172, 503], [94, 503]], [[-199, 378], [-196.5, 440]], [[206, 420], [330, 420]], [[132, 495.5], [330, 495.5]]];
/** 園區步道 */
const PATHS = [[[-161, 414.5], [-120, 415], [-92, 413], [-40, 412.8], [0, 416], [30, 414], [61, 415]], [[-161, 437], [-120, 434], [-92, 438], [-30, 438.4], [4, 433], [61, 437]], [[-92, 413], [-99, 425], [-92, 438]], [[-30, 438.4], [-24, 425], [-34, 413]], [[-161, 465], [-130, 456], [-100, 461], [-60, 466], [-20, 456], [20, 463], [61, 458]], [[-161, 487], [-80, 485], [0, 489], [61, 486]]];

/** 聚落密度（街屋補白用）：回傳 [保留機率, 可用房型] */
export function middleLot(x, z) {
  if (inPark(x, z, 3)) return null;
  if (x < -190 && z > 436) return [0.6, [1, 3, 5, 0, 6]]; // 高鐵特區：三、四樓透天
  if (z > 497) return [0.55, [0, 4, 1, 7]]; // 虎尾北環路
  const near = Math.min(...[[-185, 400], [-112, 392], [58, 392], [120, 402], [188, 404]].map(([a, b]) => Math.hypot(x - a, (z - b) * 1.2)));
  return [near < 34 ? 0.86 : near < 62 ? 0.5 : z < 385 ? 0.34 : 0.14, ['w0', 'w4', 'w7', 0, 4, 'w4']];
}

/** 園內與池畔的樹：[種類, x, z, 大小] */
export function parkTrees() {
  const r = rng(531), out = [], [px, pz, a, b] = PARK.pond;
  for (let i = 0; i < 26; i++) { const t = (i / 26) * 6.283; out.push([i % 4 ? 3 : 1, px + Math.cos(t) * (a + 3.4), pz + Math.sin(t) * (b + 2.6), 0.7 + r() * 0.35]); }
  for (let x = PARK.x0 + 6; x < PARK.x1; x += 9.5) for (const z of [453.4, 468.6, 481.5, 493]) if (r() < 0.8) out.push([[0, 2, 1, 0][(r() * 4) | 0], x + r() * 3, z + (r() - 0.5) * 1.4, 0.8 + r() * 0.5]);
  for (let i = 0; i < 40; i++) out.push([[0, 3, 2, 3][i % 4], PARK.x0 + 4 + r() * 222, 412 + r() * 28, 0.7 + r() * 0.5]);
  return out.filter(([, x, z]) => ((x - px) / (a + 2)) ** 2 + ((z - pz) / (b + 1.6)) ** 2 > 1 && !PATHS.some((l) => l.some((p, i) => i && segDist(l[i - 1], p, x, z) < 2)));
}
const segDist = (a, b, x, z) => { const ux = b[0] - a[0], uz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz))); return Math.hypot(a[0] + ux * t - x, a[1] + uz * t - z); };

/** 地坪：聚落水泥地、公園草坪與步道（畫在地面貼圖上） */
export function paintMiddle(g, X, Z, S) {
  const r = rng(77), blob = (x, z, a, b, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(X(x), Z(z), a * S, b * S, 0, 0, 7); g.fill(); };
  g.save(); g.beginPath(); g.rect(X(-470), Z(368), X(420) - X(-470), Z(520) - Z(368)); g.clip();
  for (const [x, z, a, b] of [[-112, 388, 48, 15], [60, 388, 46, 15], [122, 402, 44, 24], [-186, 402, 34, 26], [188, 402, 34, 20], [-255, 482, 70, 42], [-290, 440, 46, 40]]) { blob(x, z, a, b, 'rgba(176,168,150,.42)'); blob(x, z, a * 0.72, b * 0.72, 'rgba(176,168,150,.45)'); for (let i = 0; i < 9; i++) blob(x + (r() - 0.5) * a * 1.7, z + (r() - 0.5) * b * 1.7, 4 + r() * 9, 3 + r() * 5, 'rgba(116,142,82,.5)'); }
  g.restore();
  g.fillStyle = '#7fb257'; g.beginPath(); g.roundRect(X(PARK.x0), Z(PARK.z0), (PARK.x1 - PARK.x0) * S, (PARK.z1 - PARK.z0) * S, 8 * S); g.fill();
  for (let i = 0; i < 90; i++) blob(PARK.x0 + 6 + r() * 218, PARK.z0 + 4 + r() * 78, 3 + r() * 9, 2 + r() * 4, r() < 0.5 ? 'rgba(150,196,98,.35)' : 'rgba(92,140,66,.3)');
  g.strokeStyle = '#d8cdb2'; g.lineWidth = 2.6 * S; g.lineJoin = g.lineCap = 'round'; for (const l of PATHS) { g.beginPath(); l.forEach(([x, z]) => g.lineTo(X(x), Z(z))); g.stroke(); }
}

export function buildMiddle(W) {
  const { map, colliders, root } = W, night = W.nightMats, add = (o) => (root.add(o), o), up = new THREE.Vector3(0, 1, 0);
  const sign = (text, o, w, h, x, y, z, rot, n = 0.8) => { const m = signMaterial(text, o), b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), m); b.position.set(x, y, z); b.rotation.y = rot; add(b); night.push([m, 0.1, n]); };
  const water = new THREE.MeshStandardMaterial({ color: '#3d7f86', roughness: 0.1, metalness: 0.35 }), offRoad = (x, z, p = 0.4) => { const n = map.nearest(x, z, 10); return !n || n.dist > n.seg.road.hw + p; };

  function farmhouses() { // 紅磚三合院：正身、左右護龍、曬穀埕
    const k = new Kit(), key = {}, brick = '#a9563c', roof = '#8d4a35', wood = '#5b3a24', lime = '#e8dcc4';
    k.box(key, '#c6b99e', 15, 0.07, 12.6, 0, 0.035, 0.4); // 埕
    k.box(key, brick, 13, 2.9, 4.2, 0, 1.45, -4); k.add(gable(14, 1.7, 5.4), key, roof, 0, 2.9, -4); k.box(key, lime, 13.9, 0.16, 0.34, 0, 4.62, -4);
    for (const s of [-1, 1]) { k.box(key, brick, 3.6, 2.5, 7.2, s * 5.6, 1.25, 1.8); k.add(gable(8, 1.3, 4.6), key, roof, s * 5.6, 2.5, 1.8, 0, Math.PI / 2, 0); k.box(key, wood, 0.08, 1.9, 1.1, s * 3.78, 0.98, 1.4); for (const z of [-0.4, 3.6]) k.box(key, '#2f4a4a', 0.08, 0.8, 0.9, s * 3.78, 1.5, z); k.box(key, '#cfe0d8', 0.12, 0.05, 0.05, s * 3.7, 2.1, 1.4); }
    k.box(key, wood, 1.7, 2.1, 0.1, 0, 1.08, -1.88); k.box(key, '#b3261e', 2.1, 0.34, 0.1, 0, 2.38, -1.88); for (const s of [-1, 1]) { k.box(key, '#b3261e', 0.26, 1.7, 0.1, s * 1.1, 1.2, -1.86); for (const x of [2.4, 3.6]) k.box(key, '#2f4a4a', 0.85, 0.85, 0.1, s * x, 1.55, -1.88); }
    k.box(key, '#d9b45a', 3.2, 0.1, 2.4, -1, 0.12, 3.2); k.cyl(key, '#8b8f8a', 0.55, 0.6, 0.9, 3, 0.45, 5.4, 10); k.box(key, '#4c7a3c', 2.6, 0.5, 0.5, 0.6, 0.3, 6.4); // 曬穀、水缸、菜畦
    const geo = k.geometry(key), list = [];
    for (const [x, z, rot] of FARMS) { const b = Colliders.box(x, z, 15, 13.4, rot, 4.6); if (!lotClear(map, b, 0.4) || colliders.hits(b, 0.3)) continue; const c = Math.cos(rot); list.push([x, z, rot]); colliders.add(Colliders.box(x - Math.sin(rot) * 4, z - c * 4, 13.4, 4.6, rot, 4.4)); for (const s of [-1, 1]) colliders.add(Colliders.box(x + c * s * 5.6 + Math.sin(rot) * 1.8, z - Math.sin(rot) * s * 5.6 + c * 1.8, 3.8, 7.4, rot, 3.6)); }
    const im = new THREE.InstancedMesh(geo, M.matte, list.length), q = new THREE.Quaternion(); list.forEach(([x, z, rot], i) => im.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(up, rot), new THREE.Vector3(1, 1, 1)))); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); add(im);
    W.farmhouses = list; W.farmYards = list.map(([x, z]) => [x, z, 9.4]);
  }

  function canals() { // 灌溉水圳：水面＋兩側混凝土溝緣，遇到道路改走箱涵
    const rib = new Ribbon(), lip = new Kit(); let n = 0;
    for (const [a, b] of CANALS) {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, rot = Math.atan2(ux, uz); let from = null;
      const flush = (e) => { if (from !== null && e - from > 5) { const m = (from + e) / 2, x = a[0] + ux * m, z = a[1] + uz * m, len = e - from; rib.strip([[a[0] + ux * from, a[1] + uz * from], [a[0] + ux * e, a[1] + uz * e]], 1.3, 1.3, 0.05); for (const s of [-1, 1]) lip.box(M.matte, '#b9b4a6', 0.32, 0.5, len, x + uz * s * 1.45, 0.25, z - ux * s * 1.45, 0, rot); for (const t of [from, e]) lip.box(M.matte, '#a9a496', 3.3, 0.6, 0.4, a[0] + ux * t, 0.3, a[1] + uz * t, 0, rot); colliders.add(Colliders.box(x, z, 3.2, len, rot, 0.55)); n += len; } from = null; };
      for (let s = 0; s <= L; s += 1) { const x = a[0] + ux * s, z = a[1] + uz * s; if (offRoad(x, z, 2.4) && !colliders.inside(x, z, 0, 1.7)) { if (from === null) from = s; } else flush(s - 1); } flush(L);
    }
    add(rib.mesh(water, 2)); if (lip.parts.size) add(lip.build()); W.canalLength = Math.round(n);
  }

  function park() {
    const [px, pz, a, b] = PARK.pond, k = new Kit(), pond = new THREE.Mesh(new THREE.CircleGeometry(1, 56).rotateX(-Math.PI / 2), water), bed = new THREE.Mesh(new THREE.CircleGeometry(1, 56).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#8d8464', roughness: 0.95 }));
    bed.scale.set(a + 1.3, 1, b + 1.1); bed.position.set(px, 0.04, pz); pond.scale.set(a, 1, b); pond.position.set(px, 0.07, pz); pond.receiveShadow = bed.receiveShadow = true; add(bed); add(pond);
    const r = rng(41), pos = (t, m = 0) => [px + Math.cos(t) * (a + m), pz + Math.sin(t) * (b + m)];
    for (let i = 0; i < 64; i++) { const t = (i / 64) * 6.283, [x, z] = pos(t, 0.5); if (Math.abs(x - px) < 5 && z > pz) continue; k.sph(M.matte, i % 3 ? '#8f8f87' : '#a7a294', 0.5 + r() * 0.35, x, 0.16, z, 1.2, 0.6, 1, 7); if (i % 3 === 0) for (let j = 0; j < 4; j++) k.cyl(M.matte, '#6e8f3f', 0.03, 0.05, 1.1 + r() * 0.6, x + (r() - 0.5), 0.6, z + (r() - 0.5), 4, (r() - 0.5) * 0.3, 0, (r() - 0.5) * 0.3); }
    for (let i = 0; i < 24; i++) { const t0 = (i / 24) * 6.283, t1 = ((i + 1) / 24) * 6.283, p = pos(t0, 0.5), q = pos(t1, 0.5); colliders.add(Colliders.box((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0.8, Math.hypot(q[0] - p[0], q[1] - p[1]), Math.atan2(q[0] - p[0], q[1] - p[1]), 0.6)); }
    for (let i = 0; i < 22; i++) { const t = r() * 6.283, d = 0.35 + r() * 0.55; k.cyl(M.matte, '#5d9a4c', 0.55, 0.55, 0.03, px + Math.cos(t) * a * d, 0.1, pz + Math.sin(t) * b * d, 12); if (i % 3 === 0) k.sph(M.matte, '#efb6cb', 0.2, px + Math.cos(t) * a * d, 0.26, pz + Math.sin(t) * b * d, 1, 0.8, 1, 7); }
    k.box(M.matte, '#8a6a48', 8.4, 0.16, 5.2, px, 0.3, pz + b - 0.6); for (const x of [-4.1, 0, 4.1]) k.box(M.matte, '#6f5237', 0.14, 1, 0.14, px + x, 0.85, pz + b - 3.1); k.box(M.matte, '#6f5237', 8.4, 0.12, 0.12, px, 1.3, pz + b - 3.1); // 親水平台
    // 涼亭（六角）
    for (const [x, z] of [[-100, 461.4], [20, 425]]) { k.cyl(M.matte, '#c9c0ac', 3.7, 3.9, 0.24, x, 0.12, z, 6); for (let i = 0; i < 6; i++) { const t = (i / 6) * 6.283 + 0.52; k.cyl(M.matte, '#7a4a2c', 0.14, 0.16, 2.9, x + Math.cos(t) * 3, 1.65, z + Math.sin(t) * 3, 8); colliders.add(Colliders.box(x + Math.cos(t) * 3, z + Math.sin(t) * 3, 0.4, 0.4, 0, 3)); } k.cyl(M.matte, '#94503a', 0.2, 4.4, 1.7, x, 3.9, z, 6, 0, 0.52); k.sph(M.gloss, '#d9a93c', 0.24, x, 4.85, z, 1, 1.2, 1, 8); k.cyl(M.matte, '#b3aa98', 0.75, 0.75, 0.1, x, 0.95, z, 14); k.cyl(M.matte, '#9b9382', 0.18, 0.24, 0.75, x, 0.55, z, 8); W.lamps.push([x, 3, z]); }
    // 花圃、長椅、園燈
    const flower = ['#d95b78', '#f0c04a', '#f3efe4', '#b56bc0', '#e8804a']; for (const [x, z, w, d] of [[-140, 462, 12, 5], [-48, 459, 14, 4], [44, 464, 12, 5], [-120, 489.5, 20, 3], [-20, 483, 18, 3], [36, 491, 16, 3]]) { k.box(M.matte, '#6b4f38', w, 0.16, d, x, 0.08, z); for (let i = 0; i < w * d * 0.9; i++) k.sph(M.matte, flower[(i * 7 + (x | 0) + 500) % 5], 0.26, x + (r() - 0.5) * (w - 0.7), 0.34, z + (r() - 0.5) * (d - 0.7), 1, 0.9, 1, 5); }
    for (const [x, z, rot] of [[-120, 416.8, 0], [-10, 417, 0], [-92, 440, Math.PI], [40, 439, Math.PI], [-60, 463.6, 0], [0, 461.5, 0], [-40, 488.6, 0]]) { k.box(M.matte, '#8a6a48', 2.2, 0.1, 0.6, x, 0.5, z, 0, rot); k.box(M.matte, '#8a6a48', 2.2, 0.5, 0.08, x, 0.85, z + (rot ? 0.3 : -0.3), 0, rot); for (const s of [-1, 1]) k.box(M.matte, '#55595b', 0.1, 0.5, 0.5, x + s * 0.9, 0.25, z); }
    for (const [x, z] of [[-140, 436.5], [-75, 439.6], [10, 435.4], [50, 417], [-130, 458.4], [-40, 463.5], [40, 457], [-100, 487.5], [-20, 490], [40, 488.6]]) { k.cyl(M.metal, '#4d565b', 0.07, 0.1, 3.4, x, 1.7, z, 8); k.sph(M.glow, '#ffe7b0', 0.26, x, 3.5, z, 1, 1, 1, 10); W.lamps.push([x, 3.4, z]); }
    // 園名石：學府路北側入口、清雲路口各一
    for (const [x, z, rot] of [[-146, 452.8, Math.PI], [-162.4, 424, -Math.PI / 2], [50, 439.4, 0]]) { const s = Math.sin(rot), c = Math.cos(rot); k.box(M.matte, '#8b8578', 9, 0.5, 1.6, x, 0.25, z, 0, rot); k.box(M.matte, '#a8a090', 8.4, 2, 0.7, x, 1.4, z, 0, rot); sign('虎尾農博生態公園', { bg: '#2f5d3a', fg: '#f6efd6' }, 7.8, 1.45, x + s * 0.36, 1.5, z + c * 0.36, rot, 0.7); colliders.add(Colliders.box(x, z, 9, 1.6, rot, 2.4)); }
    add(k.build());
  }

  function boards() { // 地名牌
    const at = (name, x, z, text, bg, side = 1) => { const n = map.nearest(x, z, 40, (r) => r.name.startsWith(name)); if (!n) return; const o = (n.seg.road.hw + 1.6) * side, px = n.x + n.uz * o, pz = n.z - n.ux * o; if (colliders.inside(px, pz, 0, 0.3) || !offRoad(px, pz, 0.2)) return; const k = new Kit(), rot = Math.atan2(n.ux, n.uz); for (const s of [-1, 1]) k.cyl(M.metal, '#a8afb3', 0.06, 0.06, 3, px + Math.cos(rot) * s * 0.9, 1.5, pz - Math.sin(rot) * s * 0.9, 6); add(k.build()); for (const f of [0, Math.PI]) sign(text, { bg, fg: '#ffffff' }, 2.5, 0.72, px + Math.sin(rot + f) * 0.1, 2.75, pz + Math.cos(rot + f) * 0.1, rot + f, 0.5); colliders.add(Colliders.box(px, pz, 2.2, 0.3, rot, 3)); };
    at('清雲路', -186, 388, '西螺鎮 吳厝', '#0b5d8a'); at('縣道145線', 212, 384, '西螺鎮 吳厝', '#0b5d8a'); at('吳厝街', -300, 412, '吳厝街 雲44線', '#0b5d8a', -1); at('吳厝街', 90, 408, '吳厝街 雲44線', '#0b5d8a'); at('學府西路', -230, 447, '虎尾高鐵特區', '#8a4a16'); at('學府東路', 96, 446, '學府東路', '#0b7a4b', -1); at('永興路', -80, 519, '永興路 虎尾北環路', '#0b7a4b'); at('永興路', 250, 520, '永興路 虎尾北環路', '#0b7a4b'); at('興農西路', -80, 373, '興農西路', '#0b7a4b'); at('興農西路', 170, 368, '興農西路', '#0b7a4b', -1);
  }
  return { solid() { farmhouses(); canals(); park(); }, build() { boards(); } };
}
