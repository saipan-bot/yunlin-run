// 街區補白：沿真實道路兩側生成台灣街屋（騎樓、鐵窗、直招、水塔、鐵皮加蓋）
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { middleLot } from './middle.js';
import { freewayLand, Colliders, NORTH_END, RAIL, SOUTH_START, rng, riverDepth, townEdge } from './geo.js';
import { ATLAS, facadeAtlas, uvRect } from './textures.js';

export const STYLES = [
  { floors: 2, bays: 2, wall: '#d9cdb4', trim: '#efe7d6', grille: '#8d9a94', sign: ['#1f6b4a', '#fff7dc', '#b3261e'], shop: '老街麻糬', vsign: '麻糬' },
  { floors: 3, bays: 2, wall: '#c7b8a6', trim: '#e6ddcf', grille: '#f0f0ea', sign: ['#b3261e', '#ffe9a8', '#1c4f8f'], shop: '阿嬤碗粿', vsign: '碗粿' },
  { floors: 3, bays: 3, wall: '#dcb9a8', trim: '#f4e6dc', grille: '#7f8d99', sign: ['#1c4f8f', '#ffffff', '#1c4f8f'], shop: '平安藥局', vsign: '藥局' },
  { floors: 4, bays: 2, wall: '#aeb4b6', trim: '#d9dddd', sign: ['#37393d', '#ffd66b', '#e07b1a'], shop: '濁水溪米行', vsign: '米行' },
  { floors: 2, bays: 3, wall: '#a65a42', trim: '#e0d3bd', brick: true, sign: ['#4a2616', '#ffd978', '#4a2616'], shop: '百年醬油伴手禮', vsign: '醬油' },
  { floors: 3, bays: 2, wall: '#e4dfd2', trim: '#a9b8ae', grille: '#5f7a6b', sign: ['#e07b1a', '#fffdf2', '#0d7a63'], shop: '西螺果菜行', vsign: '蔬果' },
  { floors: 4, bays: 3, wall: '#cbd2c8', trim: '#eef1ea', grille: '#9aa79d', sign: ['#6b2a6e', '#fff', '#6b2a6e'], shop: '文昌書局', vsign: '書局' },
  { floors: 1, bays: 1, wall: '#9fb0b4', trim: '#d5dcdc', shutter: true, sign: ['#264653', '#ffffff', '#264653'], shop: '建興機車行', vsign: '機車' },
];
/** 虎尾街上的招牌（房型相同、店家不同） */
const HUWEI_SIGNS = { 0: ['虎尾毛巾行', '毛巾', ['#0d6a8a', '#ffffff', '#c23b22']], 2: ['掌中戲偶坊', '布袋戲', ['#8d1f1f', '#ffe08a', '#8d1f1f']], 4: ['糖廠枝仔冰', '冰品', ['#1f5f8b', '#fff7dc', '#1f5f8b']], 5: ['虎尾花生行', '花生', ['#7a4a1e', '#ffeab0', '#b3261e']] };
/** 吳厝聚落的店家（兩層街屋、紅磚屋與鐵皮屋） */
const VILLAGE_SIGNS = { 0: ['吳厝柑仔店', '雜貨', ['#1f6b4a', '#fff7dc', '#b3261e']], 4: ['庄頭古早味麵店', '麵店', ['#7a2e1c', '#ffe9b0', '#7a2e1c']], 7: ['吳厝農機行', '農機', ['#2f5d3a', '#ffffff', '#2f5d3a']] };
export const LOT = { w: 5.7, d: 9 };
const FH = 3.1;

/** 帶 UV 的盒子：各面可指定圖集區塊 */
function addBox(out, cx, cy, cz, w, h, d, color, { front, back, side } = {}) {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), uv = g.attributes.uv, n = uv.count, plain = uvRect(ATLAS.plain);
  const faces = [side, side, null, null, front, back], c = new THREE.Color(color), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const r = faces[(i / 6) | 0], q = r ? uvRect(r) : plain;
    uv.setXY(i, q[0] + uv.getX(i) * (q[2] - q[0]), q[1] + uv.getY(i) * (q[3] - q[1]));
    const m = r ? null : c; col[i * 3] = m ? m.r : 1; col[i * 3 + 1] = m ? m.g : 1; col[i * 3 + 2] = m ? m.b : 1;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.translate(cx, cy, cz); out.push(g);
}
function addGeo(out, g, color, x, y, z) {
  g = g.toNonIndexed(); const p = uvRect(ATLAS.plain), n = g.attributes.position.count, c = new THREE.Color(color), col = new Float32Array(n * 3);
  const uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) { uv[i * 2] = (p[0] + p[2]) / 2; uv[i * 2 + 1] = (p[1] + p[3]) / 2; col.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.translate(x, y, z); out.push(g);
}
function houseGeometry(s, i) {
  const o = [], { w, d } = LOT, H = s.floors * FH + (s.floors === 1 ? 1.2 : 0.3), r = rng(100 + i), z0 = d / 2;
  if (s.floors === 1) { // 鐵皮屋
    addBox(o, 0, H / 2, 0, w, H, d, s.wall, { front: ATLAS.shop, back: ATLAS.side, side: ATLAS.side });
    const roof = new THREE.BoxGeometry(w + 0.5, 0.14, d + 1.2); roof.rotateX(0.07); addGeo(o, roof, '#3f7f8c', 0, H + 0.2, 0.2);
    addBox(o, 0, H - 0.45, z0 + 0.12, w * 0.9, 0.85, 0.16, '#fff', { front: ATLAS.sign });
    return { geo: mergeGeometries(o), h: H };
  }
  addBox(o, 0, FH + (H - FH) / 2, 0, w, H - FH, d, s.wall, { front: ATLAS.facade, back: ATLAS.side, side: ATLAS.side });
  addBox(o, 0, FH / 2, -0.95, w, FH, d - 1.9, s.wall, { front: ATLAS.shop, back: ATLAS.side, side: ATLAS.side }); // 騎樓內縮
  for (const x of [-1, 1]) addBox(o, x * (w / 2 - 0.2), FH / 2, z0 - 0.2, 0.4, FH, 0.4, s.trim);
  addBox(o, 0, 0.06, z0 - 0.7, w, 0.12, 1.9, '#a79f93');
  addBox(o, 0, FH + 0.12, z0 + 0.1, w * 0.94, 0.82, 0.18, '#fff', { front: ATLAS.sign });
  addBox(o, (i % 2 ? -1 : 1) * (w / 2 - 0.3), FH + 1.85, z0 + 0.55, 0.14, 2.5, 0.85, '#fff', { side: ATLAS.vsign, front: null });
  addBox(o, 0, H + 0.4, z0 - 0.1, w, 0.8, 0.2, s.trim); // 女兒牆
  for (const x of [-1, 1]) addBox(o, x * (w / 2 - 0.08), H + 0.3, 0, 0.16, 0.6, d, s.trim);
  for (let f = 2; f < s.floors; f++) if (i % 3 !== 0) { addBox(o, 0, f * FH + 0.12, z0 + 0.35, w * 0.92, 0.12, 0.7, s.trim); addBox(o, 0, f * FH + 0.95, z0 + 0.68, w * 0.92, 0.07, 0.06, '#8a9390'); }
  addBox(o, w * 0.18, H + 1.1, -d * 0.28, 2.3, 2.2, 2.6, s.trim); // 樓梯間
  if (i % 2) { const roof = new THREE.BoxGeometry(w + 0.2, 0.1, d * 0.52); roof.rotateX(-0.09); addGeo(o, roof, ['#4d8f6d', '#a8493a', '#4a7fa5', '#b9bcb8'][i % 4], 0, H + 2.7, -d * 0.16); for (const x of [-1, 1]) addBox(o, x * w * 0.46, H + 1.3, d * 0.08, 0.1, 2.6, 0.1, '#888'); }
  else { addGeo(o, new THREE.CylinderGeometry(0.62, 0.62, 1.35, 10), '#cfd6da', -w * 0.24, H + 1.5, -d * 0.24); addGeo(o, new THREE.ConeGeometry(0.64, 0.3, 10), '#b7c0c5', -w * 0.24, H + 2.32, -d * 0.24); addBox(o, -w * 0.24, H + 0.42, -d * 0.24, 1, 0.84, 1, '#7d8184'); }
  for (let k = 0; k < 2; k++) addBox(o, (r() - 0.5) * w * 0.5, FH * (1.35 + k * Math.max(0, s.floors - 2)), z0 + 0.22, 0.8, 0.5, 0.4, '#e4e6e3'); // 冷氣
  return { geo: mergeGeometries(o), h: H };
}

/** 檢查矩形地塊是否壓到任何道路 */
export function lotClear(map, box, margin = 0.7) {
  for (const s of map.segsNear(box.x, box.z, box.r + 8)) {
    const need = s.road.hw + margin;
    const n = Math.max(1, Math.ceil(s.len / 2)); // 沿線取樣，做點對盒距離
    for (let i = 0; i <= n; i++) {
      const x = s.a[0] + ((s.b[0] - s.a[0]) * i) / n, z = s.a[1] + ((s.b[1] - s.a[1]) * i) / n;
      if (Math.abs(x - box.x) > box.r + need || Math.abs(z - box.z) > box.r + need) continue;
      const [lx, lz] = Colliders.local(box, x, z);
      if (Math.hypot(Math.max(0, Math.abs(lx) - box.hw), Math.max(0, Math.abs(lz) - box.hd)) < need) return false;
    }
  }
  return true;
}

export function buildTown(map, colliders, reserved) {
  const r = rng(20260), group = new THREE.Group(), styles = [...STYLES], alt = {};
  for (const [i, [shop, vsign, sign]] of Object.entries(HUWEI_SIGNS)) { alt[i] = styles.length; styles.push({ ...STYLES[i], shop, vsign, sign, base: +i }); }
  for (const [i, [shop, vsign, sign]] of Object.entries(VILLAGE_SIGNS)) { alt['w' + i] = styles.length; styles.push({ ...STYLES[i], shop, vsign, sign, base: +i }); }
  const lots = styles.map(() => []), rm = rng(531), NEW = /^(興農西路|吳厝|學府|永興路|清雲路)/; // 中間段用自己的亂數，原有街屋排列不受影響
  const isReserved = (x, z) => reserved.some((q) => (q.length === 3 ? Math.hypot(x - q[0], z - q[1]) < q[2] : x > q[0] && x < q[2] && z > q[1] && z < q[3]));
  const nearRail = (x, z) => { for (let i = 1; i < RAIL.length; i++) { const [ax, az] = RAIL[i - 1], [bx, bz] = RAIL[i], l2 = (bx - ax) ** 2 + (bz - az) ** 2, t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l2)); if (Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z) < 7.6) return true; } return false; };
  const order = map.roads.filter((q) => !q.decorative && !q.bridge && !q.highway && !q.freeway && q.name !== '溪南堤防路').sort((a, b) => b.hw - a.hw);
  for (const road of order) {
    let carry = 0;
    const service = road.cls === 'service', gap = road.hw + (service ? 0.9 : 1.6);
    for (let i = 0; i < road.pts.length - 1; i++) {
      const a = road.pts[i], b = road.pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len;
      for (let t = carry; t < len; t += LOT.w + 0.12) {
        const px = a[0] + ux * t, pz = a[1] + uz * t;
        if (px < -446 || px > 404 || pz > 1214 || pz < -170) continue;
        const middle = NEW.test(road.name) || (pz > NORTH_END + 24 && pz < SOUTH_START - 4);
        for (const side of [-1, 1]) {
          const nx = uz * side, nz = -ux * side, dist = gap + LOT.d / 2, x = px + nx * dist, z = pz + nz * dist;
          if (z < townEdge(x) + 9 || riverDepth(x, z) > -14 || freewayLand(x, z, 8) || isReserved(x, z) || (road.city && nearRail(x, z))) continue;
          if (middle) {
            const m = middleLot(x, z); if (!m || rm() > m[0]) continue; const pick = m[1][(rm() * m[1].length) | 0], si = alt[pick] ?? pick, st = styles[si], rot = Math.atan2(-nx, -nz), sy = 0.94 + rm() * 0.14, box = Colliders.box(x, z, LOT.w, LOT.d, rot, (st.floors * FH + 0.8) * sy);
            if (colliders.hits(box, -0.06) || !lotClear(map, box)) continue; colliders.add(box); lots[si].push({ x, z, rot, sy, tint: rm() }); continue;
          }
          const centre = road.city ? Math.hypot(x - 10, z - 740) * 0.9 : Math.hypot(x + 60, z - 60), keep = centre < 190 ? 0.96 : centre < 300 ? 0.8 : 0.5;
          if (r() > keep) continue;
          let si = (r() * 7) | 0; if (centre > 170 && r() < 0.16) si = 7; if (service && STYLES[si].floors > 3) si = 0;
          if (road.city && alt[si] && r() < 0.75) si = alt[si];
          const st = styles[si], rot = Math.atan2(-nx, -nz), sy = 0.94 + r() * 0.14, h = (st.floors * FH + 0.8) * sy;
          const box = Colliders.box(x, z, LOT.w, LOT.d, rot, h);
          if (colliders.hits(box, -0.06) || !lotClear(map, box)) continue;
          colliders.add(box); lots[si].push({ x, z, rot, sy, tint: r() });
        }
      }
      carry = 0;
    }
  }
  // 依區塊分批，讓視錐剔除有效
  const mats = [], C = 170, m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
  styles.forEach((st, i) => {
    const { geo } = houseGeometry(st, st.base ?? i), at = facadeAtlas(st, 300 + i * 7);
    const mat = new THREE.MeshStandardMaterial({ map: at.map, emissiveMap: at.emissive, emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true, roughness: 0.82 });
    mats.push(mat);
    const chunks = new Map();
    for (const l of lots[i]) { const k = Math.floor(l.x / C) + ':' + Math.floor(l.z / C); if (!chunks.has(k)) chunks.set(k, []); chunks.get(k).push(l); }
    for (const list of chunks.values()) {
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((l, j) => { im.setMatrixAt(j, m.compose(new THREE.Vector3(l.x, 0, l.z), q.setFromAxisAngle(up, l.rot), new THREE.Vector3(1, l.sy, 1))); im.setColorAt(j, col.setHSL(0.08 + l.tint * 0.06, 0.1 + 0.1 * l.tint, 0.84 + 0.14 * ((l.tint * 7) % 1))); });
      im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); group.add(im);
    }
  });
  return { group, mats, count: lots.reduce((s, l) => s + l.length, 0) };
}
