// 虎尾南城：圓環噴泉、五分車鐵道、虎尾鐵橋、高鐵高架、縣道 145 線景物、保修改裝廠
import * as THREE from 'three';
import { PARK, Colliders, IRON, NORTH_END, RAIL, SOUTH_START, bridgePoint, heightAt, rng } from './geo.js';
import * as T from './textures.js';
import { Kit, M } from './meshkit.js';
import { signMaterial } from './fallbacks.js';
import { SHOPS } from './places.js';
import { Ribbon } from './ribbon.js';

export const VIADUCT_X = -359; // 高鐵高架橋（南北向）
/** 不能蓋街屋、種樹的地方：[x0,z0,x1,z1] 或圓形 [x,z,r] */
export const SOUTH_RESERVED = [[PARK.x0, PARK.z0, PARK.x1, PARK.z1], [144.3, 660, 19], [-51, 696, 8], [-73, 736, 7], [98, 1015, 17], [128, 999, 22], [-324, 470, 22], [-342, 470, 28], [VIADUCT_X - 7, 200, VIADUCT_X + 7, 830], ...SHOPS.flatMap((s) => [[...s.pos, 11], [...s.ring, 8]]), [115, 1086, 14]];

const mat4 = (x, y, z, rot = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot), new THREE.Vector3(s, s, s));
const tube = (c, i = 2) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i, roughness: 0.3 });

/** 折線：弧長 → 位置與方向 */
export class Track {
  constructor(pts) { this.pts = pts; this.cum = [0]; for (let i = 1; i < pts.length; i++) this.cum.push(this.cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); this.length = this.cum[this.cum.length - 1]; }
  at(s) {
    s = Math.max(0, Math.min(this.length - 1e-3, s)); let i = 1; while (this.cum[i] < s) i++;
    const a = this.pts[i - 1], b = this.pts[i], l = this.cum[i] - this.cum[i - 1], t = (s - this.cum[i - 1]) / l, ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
    return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, ux, uz };
  }
}

export function buildHuwei(W) {
  const { map, models, colliders, root, places } = W, night = W.nightMats, add = (o) => (root.add(o), o);
  const sign = (text, o, w, h, x, y, z, rot, n = 0.9) => { const m = signMaterial(text, o), b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.18), m); b.position.set(x, y, z); b.rotation.y = rot; add(b); night.push([m, 0.12, n]); return b; };
  const inst = (geo, mat, list, shadow = false) => { const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = shadow; im.receiveShadow = shadow; im.computeBoundingSphere(); return add(im); };

  // ---------- 虎尾圓環：雙層噴泉＋戲偶俠客雕像 ----------
  function fountain() {
    const p = places.find((q) => q.id === 'circle'), [x, z] = p.pos, k = new Kit(), g = new THREE.Group(), white = '#f1efe8', gold = '#d9a93c';
    k.cyl(M.matte, '#cfc8b8', 6.3, 6.4, 0.34, 0, 0.17, 0, 48); k.cyl(M.matte, '#5f9a48', 6, 6, 0.1, 0, 0.36, 0, 48);
    k.cyl(M.matte, '#b9b2a2', 4.9, 5, 0.75, 0, 0.7, 0, 48); k.cyl(M.gloss, '#e6e0d2', 2.1, 2.5, 1.5, 0, 1.4, 0, 32); k.cyl(M.gloss, '#d8d1c0', 2.7, 1.5, 0.42, 0, 2.25, 0, 32);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; k.sph(M.matte, i % 2 ? '#c9486b' : '#e8b33c', 0.34, Math.cos(a) * 5.5, 0.62, Math.sin(a) * 5.5, 1, 0.8, 1, 8); }
    // 蓮座與白衣俠客（拂塵、蓮冠、長髮）
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; k.sph(M.gloss, '#f2c9d2', 0.42, Math.cos(a) * 1.05, 2.72, Math.sin(a) * 1.05, 1, 0.55, 0.7, 10); }
    k.cyl(M.gloss, white, 0.42, 1.02, 2.3, 0, 3.95, 0, 20); k.cyl(M.gloss, '#dfe6ee', 0.5, 0.44, 0.9, 0, 5.4, 0, 16); k.box(M.gloss, gold, 0.95, 0.16, 0.7, 0, 5.02, 0);
    for (const s of [-1, 1]) { k.add(new THREE.ConeGeometry(0.42, 1.5, 12), M.gloss, white, s * 0.72, 4.95, 0.12, 0.1, 0, s * 0.5); k.sph(M.gloss, gold, 0.3, s * 0.5, 5.78, 0, 1.2, 0.6, 1, 10); k.beam(M.gloss, '#e9e9ec', new THREE.Vector3(s * 0.34, 6.1, -0.12), new THREE.Vector3(s * 0.5, 4.6, 0.3), 0.12); }
    k.sph(M.gloss, '#f0d2b6', 0.36, 0, 6.25, 0.04, 0.9, 1.1, 0.95, 16); k.sph(M.gloss, '#e9e9ec', 0.4, 0, 6.32, -0.12, 1, 1.1, 0.9, 14); k.cyl(M.gloss, gold, 0.12, 0.36, 0.55, 0, 6.88, -0.02, 10); for (const s of [-1, 0, 1]) k.add(new THREE.ConeGeometry(0.13, 0.62, 8), M.gloss, gold, s * 0.2, 7.2, -0.02, 0, 0, -s * 0.35);
    k.beam(M.gloss, '#5a3a20', new THREE.Vector3(0.9, 4.5, 0.4), new THREE.Vector3(1.25, 6.3, 0.7), 0.07); k.beam(M.gloss, '#ffffff', new THREE.Vector3(1.25, 6.3, 0.7), new THREE.Vector3(1.75, 5.5, 0.9), 0.2, 0.12);
    g.add(k.build());
    const water = new THREE.MeshStandardMaterial({ color: '#58c6de', roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.85, emissive: '#1aa6d6', emissiveIntensity: 0.2 }); night.push([water, 0.12, 1.1]);
    for (const [r, y] of [[4.55, 1.09], [2.45, 2.48]]) { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2), water); m.position.y = y; g.add(m); }
    const ring = tube('#25e6ff'), pk = tube('#ff5fae'); night.push([ring, 0.35, 2.6], [pk, 0.35, 2.6]);
    for (const [r, y, m] of [[5.02, 1.04, ring], [2.74, 2.4, pk]]) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.05, 6, 60).rotateX(Math.PI / 2), m); t.position.y = y; g.add(t); }
    const N = 420, pos = new Float32Array(N * 3), pts = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), new THREE.PointsMaterial({ map: T.glow(), color: '#cdf3ff', size: 0.34, transparent: true, opacity: 0.75, depthWrite: false })); pts.frustumCulled = false; g.add(pts);
    W.updaters.push((dt, t) => { if (!W.focus || Math.hypot(W.focus.x - x, W.focus.z - z) > 170) return; for (let i = 0; i < N; i++) { const jet = i % 14, a = (jet / 14) * 6.283, u = (t * 0.75 + (i * 0.6180339)) % 1; const r = 4.2 - u * 2.7; pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = 1.1 + 9.2 * u * (1 - u) + u * 1.1; pos[i * 3 + 2] = Math.sin(a) * r; } pts.geometry.attributes.position.needsUpdate = true; });
    g.position.set(x, 0.02, z); g.rotation.y = 0.5; add(g); W.landmarkMeshes.circle = g;
    for (const r of [0, Math.PI / 4]) colliders.add(Colliders.box(x, z, 9.8, 9.8, r, 5));
  }

  // ---------- 保修改裝廠 ----------
  function shops() {
    W.shopRings = [];
    const cyan = tube('#25e6ff', 2.2), pink = tube('#ff4fb0', 2.2); night.push([cyan, 1.1, 3], [pink, 0.8, 3]);
    for (const s of SHOPS) {
      if (!s.bare) {
      const k = new Kit(), g = new THREE.Group();
      k.box(M.matte, '#39424d', 13, 5.4, 0.3, 0, 2.7, -4.85); for (const x of [-6.35, 0, 6.35]) k.box(M.matte, '#46515e', 0.3, 5.4, 9.7, x, 2.7, 0); k.box(M.metal, '#2b333c', 13.6, 0.3, 10.4, 0, 5.5, 0); k.box(M.matte, '#59626c', 13, 0.08, 9.8, 0, 0.05, 0);
      k.box(M.metal, '#e0a02c', 13.4, 1.5, 0.3, 0, 4.9, 4.9); k.box(M.glow, '#fff2cc', 10.8, 0.08, 0.4, 0, 5.28, 2); k.box(M.glow, '#fff2cc', 10.8, 0.08, 0.4, 0, 5.28, -2);
      for (const x of [-3.2, 3.2]) { for (const q of [-1.5, 1.5]) k.box(M.metal, '#c23b2c', 0.35, 2.4, 0.35, x + q, 1.2, -1.5); k.box(M.metal, '#c9ced3', 0.4, 0.18, 4.2, x - 0.8, 1.5, -1.5); k.box(M.metal, '#c9ced3', 0.4, 0.18, 4.2, x + 0.8, 1.5, -1.5); }
      for (const [i, c] of [[0, '#d4262f'], [1, '#2f7de0'], [2, '#e8b33c']]) k.box(M.gloss, c, 1.1, 1.5, 0.7, -5.4 + i * 1.3, 0.8, -4.3);
      for (let i = 0; i < 9; i++) k.add(new THREE.TorusGeometry(0.36, 0.15, 8, 14), M.matte, '#1c1c1e', 5.4, 0.2 + (i % 3) * 0.3, -4.2 + ((i / 3) | 0) * 0.95, Math.PI / 2);
      g.add(k.build());
      const t = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.15, 0.12), signMaterial('🔧 雲林保修改裝廠', { bg: '#101a24', fg: '#5ff0ff' })); t.position.set(0, 4.92, 5.1); g.add(t); night.push([t.material, 0.5, 1.3]);
      for (const [y, m] of [[5.72, cyan], [4.14, pink]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.09, 0.09), m); b.position.set(0, y, 5.12); g.add(b); }
      g.position.set(s.pos[0], 0.03, s.pos[1]); g.rotation.y = s.rot; add(g);
      colliders.add(Colliders.box(s.pos[0], s.pos[1], 13.2, 9.8, s.rot, 5.6));
      }
      // 青藍光圈
      const mat = new THREE.MeshBasicMaterial({ color: '#2fe9ff', transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }), h = new THREE.Group();
      h.add(new THREE.Mesh(new THREE.RingGeometry(2.7, 3.15, 48).rotateX(-Math.PI / 2), mat), new THREE.Mesh(new THREE.CylinderGeometry(2.95, 2.95, 2.4, 40, 1, true).translate(0, 1.2, 0), new THREE.MeshBasicMaterial({ map: fade(), color: '#2fe9ff', transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false })));
      h.position.set(s.ring[0], 0.16, s.ring[1]); add(h); W.shopRings.push(h);
      W.updaters.push((dt, t2) => { mat.opacity = 0.6 + 0.35 * Math.sin(t2 * 4); const q = 1 + 0.05 * Math.sin(t2 * 3); h.children[1].scale.set(q, 1, q); });
      W.lamps.push([s.ring[0], 4.2, s.ring[1]]);
    }
  }
  let fadeTex; const fade = () => { if (fadeTex) return fadeTex; const [c, g] = T.canvas(8, 64), q = g.createLinearGradient(0, 0, 0, 64); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = q; g.fillRect(0, 0, 8, 64); return (fadeTex = T.tex(c)); };

  // ---------- 五分車鐵道、平交道與小火車 ----------
  function railway() {
    const bed = new Ribbon(), steel = new Ribbon(), tr = new Track(RAIL), ties = []; bed.strip(RAIL, 1.7, 1.7, 0.04, 0.3); steel.strip(RAIL, 0.62, -0.5, 0.1); steel.strip(RAIL, -0.5, 0.62, 0.1);
    add(bed.mesh(new THREE.MeshStandardMaterial({ map: T.concrete('#8d8375'), roughness: 1 }), 3)); add(steel.mesh(new THREE.MeshStandardMaterial({ color: '#b8bcc0', metalness: 0.8, roughness: 0.3 }), 6));
    const cross = [];
    for (const sg of map.segs) {
      if (sg.road.cls === 'service' || sg.a[1] < 600) continue;
      for (let i = 1; i < RAIL.length; i++) { const a = RAIL[i - 1], b = RAIL[i], dx = b[0] - a[0], dz = b[1] - a[1], ex = sg.b[0] - sg.a[0], ez = sg.b[1] - sg.a[1], D = dx * ez - dz * ex; if (Math.abs(D) < 1e-6) continue; const t = ((sg.a[0] - a[0]) * ez - (sg.a[1] - a[1]) * ex) / D, v = ((sg.a[0] - a[0]) * dz - (sg.a[1] - a[1]) * dx) / D; if (t >= 0 && t <= 1 && v >= 0 && v <= 1) { const x = a[0] + dx * t, z = a[1] + dz * t; if (!cross.some((c) => Math.hypot(c.x - x, c.z - z) < 9)) cross.push({ x, z, ux: ex / sg.len, uz: ez / sg.len, hw: sg.road.hw, s: tr.cum[i - 1] + Math.hypot(dx, dz) * t }); } }
    }
    for (let s = 0.4; s < tr.length; s += 1.15) { const p = tr.at(s); if (!cross.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < c.hw + 1)) ties.push(mat4(p.x, 0.06, p.z, Math.atan2(p.ux, p.uz))); }
    inst(new THREE.BoxGeometry(2, 0.07, 0.34), new THREE.MeshStandardMaterial({ color: '#5b4636', roughness: 1 }), ties);
    // 平交道警示桿：黃黑桿、交叉警示牌、交替閃爍紅燈
    const pole = new Kit(), key = M.matte, poles = []; for (let i = 0; i < 7; i++) pole.cyl(key, i % 2 ? '#1f1f1f' : '#f2c21a', 0.09, 0.09, 0.46, 0, 0.23 + i * 0.46, 0, 8);
    for (const r of [0.7, -0.7]) pole.box(key, '#f4f4f0', 1.5, 0.2, 0.06, 0, 3.15, 0.06, 0, 0, r); pole.box(key, '#1c1c1c', 1.15, 0.34, 0.12, 0, 2.42, 0.05); pole.cyl(key, '#d8d8d0', 0.2, 0.24, 0.2, 0, 3.72, 0, 10);
    for (const c of cross) for (const q of [-1, 1]) { const x = c.x + c.ux * q * 3.6 - c.uz * q * (c.hw + 0.7), z = c.z + c.uz * q * 3.6 + c.ux * q * (c.hw + 0.7); if (colliders.inside(x, z, 0, 0.3)) continue; poles.push(mat4(x, 0, z, Math.atan2(c.ux * q, c.uz * q))); colliders.add(Colliders.box(x, z, 0.5, 0.5, 0, 3)); }
    inst(pole.geometry(key), M.matte, poles, true); const bulbs = [-0.36, 0.36].map((x) => { const m = tube('#ff2020', 0.2), g = new THREE.SphereGeometry(0.15, 10, 8).translate(x, 2.42, 0.14); inst(g, m, poles); return m; });
    // 糖廠小火車：機關車＋四節甘蔗車
    const loco = new Kit(); loco.box(M.gloss, '#d58a1f', 1.7, 1.1, 3.6, 0, 1.15, 0.2); loco.box(M.gloss, '#2f5d3a', 1.74, 0.35, 3.7, 0, 0.72, 0.2); loco.box(M.gloss, '#d58a1f', 1.7, 1.3, 1.5, 0, 2.1, -0.9); loco.box(M.gloss, '#22313b', 1.74, 0.6, 1.1, 0, 2.3, -0.9); loco.box(M.matte, '#3a3a3a', 1.9, 0.12, 1.8, 0, 2.82, -0.9); loco.cyl(M.matte, '#222', 0.12, 0.14, 0.7, 0.4, 1.95, 1.2, 8); loco.box(M.glow, '#fff2c0', 0.34, 0.24, 0.1, 0, 1.45, 2.02);
    const wag = new Kit(); wag.box(M.metal, '#6b5a4a', 1.7, 0.2, 3.3, 0, 0.72, 0); for (const z of [-1.6, 1.6]) wag.box(M.metal, '#6b5a4a', 1.7, 1.3, 0.1, 0, 1.4, z); for (const x of [-0.82, 0.82]) for (const z of [-1, 0, 1]) wag.box(M.metal, '#6b5a4a', 0.08, 1.2, 0.08, x, 1.35, z); for (let i = 0; i < 14; i++) wag.cyl(M.matte, i % 3 ? '#8a9a48' : '#7a4f5c', 0.1, 0.1, 3, -0.6 + (i % 5) * 0.3, 0.95 + ((i / 5) | 0) * 0.26, 0, 5, Math.PI / 2);
    for (const k of [loco, wag]) for (const z of [-1, 1]) for (const x of [-0.6, 0.6]) k.cyl(M.matte, '#1c1c1c', 0.32, 0.32, 0.16, x, 0.4, z, 12, 0, 0, Math.PI / 2);
    const cars = [loco, wag, wag, wag, wag].map((k) => add(k.build())); W.sugarTrain = { track: tr, s: tr.length - 90, v: -5.5, cars, cross };
    W.updaters.push((dt, t) => {
      const S = W.sugarTrain; S.s += S.v * dt; if (S.s < 22) S.v = 5.5; if (S.s > tr.length - 4) S.v = -5.5;
      cars.forEach((c, i) => { const p = tr.at(S.s - i * 3.95); c.position.set(p.x, 0.05, p.z); c.rotation.y = Math.atan2(p.ux, p.uz); });
      const near = W.focus && cross.some((c) => Math.abs(c.s - (S.s - 8)) < 34 && Math.hypot(W.focus.x - c.x, W.focus.z - c.z) < 130), on = (t * 2) % 1 < 0.5; bulbs[0].emissiveIntensity = near && on ? 4 : 0.15; bulbs[1].emissiveIntensity = near && !on ? 4 : 0.15;
    });
  }

  // ---------- 虎尾鐵橋 ----------
  function ironBridge() {
    const rot = Math.atan2(IRON.dir[0], IRON.dir[1]), list = []; for (let i = 0; i < IRON.spans; i++) { const [x, z] = bridgePoint((i + 0.5) * IRON.spanLen, 0, IRON); list.push(mat4(x, 0.06, z, rot)); }
    add(models.instanced(IRON.model, list, { chunk: 5 }));
    const c = new Kit(); for (const [s, d] of [[-0.6, 1], [IRON.length + 0.6, -1]]) for (const q of [-1, 1]) { const [x, z] = bridgePoint(s, q * 4.7, IRON); c.box(M.matte, '#b8b2a4', 1.3, 2.2, 1.5, x, 1.1, z, 0, rot); c.box(M.matte, '#3d5563', 1.5, 0.25, 1.7, x, 2.3, z, 0, rot); const [x2, z2] = bridgePoint(s + d * 5, q * 4.6, IRON); c.box(M.matte, '#a39d90', 0.6, 4.4, 10, x2, -2.3, z2, 0, rot); } add(c.build());
    for (const [s, f] of [[-1.2, Math.PI], [IRON.length + 1.2, 0]]) { const [x, z] = bridgePoint(s, 0, IRON); sign('虎尾鐵橋', { bg: '#2e4654', fg: '#f3ecd8' }, 5.2, 1.25, x, 7.6, z, rot + f, 0.8); for (const q of [-1, 1]) { const [px, pz] = bridgePoint(s, q * 4.7, IRON), p = new THREE.Mesh(new THREE.BoxGeometry(0.34, 8.4, 0.34), M.ironPaint ||= new THREE.MeshStandardMaterial({ color: '#4d6775', roughness: 0.5, metalness: 0.4 })); p.position.set(px, 4.2, pz); p.castShadow = true; add(p); } const b = new THREE.Mesh(new THREE.BoxGeometry(9.7, 0.34, 0.34), M.ironPaint); b.position.set(x, 8.35, z); b.rotation.y = rot; add(b); }
    const warm = tube('#ffb14a', 1.4); night.push([warm, 0.3, 2.4]); for (const t of [-3.75, 3.75]) { const [x, z] = bridgePoint(IRON.length / 2, t, IRON), b = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, IRON.length), warm); b.position.set(x, 1.35, z); b.rotation.y = rot; add(b); }
    for (let s = 14; s < IRON.length; s += 28) { const [x, , z] = [bridgePoint(s, 0, IRON)[0], 0, bridgePoint(s, 0, IRON)[1]]; W.lamps.push([x, 6, z]); }
  }

  // ---------- 高鐵高架橋與列車 ----------
  function viaduct() {
    const k = new Kit(), deck = new Ribbon(), X = VIADUCT_X, Y = 8.8, z0 = 60, z1 = 1000;
    for (let z = z0; z < z1; z += 27) { k.box(M.matte, '#c4c1b8', 7.4, 0.9, 26.9, X, Y - 0.5, z + 13.5); for (const s of [-1, 1]) k.box(M.matte, '#d3d0c8', 0.22, 1, 26.9, X + s * 3.6, Y + 0.4, z + 13.5); const n = map.nearest(X, z, 9), ok = !n || n.dist > n.seg.road.hw + 1.6; if (ok && Math.abs(z - 470) > 16) { k.box(M.matte, '#b8b5ac', 2.2, Y - 1.4, 2.4, X, (Y - 1.4) / 2, z); k.box(M.matte, '#bebbb2', 5.4, 0.9, 2.6, X, Y - 1.35, z); colliders.add(Colliders.box(X, z, 2.4, 2.6, 0, Y)); } }
    for (let z = z0; z < z1; z += 27) k.box(M.metal, '#8d959b', 0.16, 4.6, 0.16, X + 3.2, Y + 2.3, z);
    const g = k.build(); add(g); for (const q of [-1.8, 1.8]) for (const r of [-0.55, 0.55]) deck.strip([[X + q + r, z0], [X + q + r, z1]], 0.06, 0.06, Y + 0.03); add(deck.mesh(M.metal.clone(), 0));
    const car = (nose) => { const c = new Kit(); c.box(M.gloss, '#f4f4f1', 2.6, 1.9, 12.6, 0, 1.35, 0); c.box(M.gloss, '#e4702a', 2.64, 0.26, 12.62, 0, 0.92, 0); c.box(M.gloss, '#1d2730', 2.64, 0.5, 11, 0, 1.72, 0); c.box(M.gloss, '#dedede', 2.3, 0.3, 12.4, 0, 2.4, 0); if (nose) c.add(new THREE.SphereGeometry(1.3, 14, 10), M.gloss, '#f4f4f1', 0, 1.3, nose * 6.2, 0, 0, 0, 1, 0.72, 2.6); return c.build(); };
    const cars = [1, 0, 0, 0, 0, -1].map((n) => add(car(n))); W.hsr = { cars, t: 20, hold: false };
    W.updaters.push((dt) => { const H = W.hsr; H.t += dt; let z; if (H.hold) z = 505; else { const c = H.t % 46; z = c < 7 ? -200 + (505 + 200) * (1 - (1 - c / 7) ** 2) : c < 17 ? 505 : 505 + (c - 17) ** 2 * 5; } cars.forEach((o, i) => { const q = z - i * 12.9; o.position.set(X + 1.8, Y + 0.05, q); o.visible = q > z0 - 10 && q < z1; }); });
  }

  // ---------- 縣道 145：電線桿、跨城路牌、甘蔗 ----------
  function county() {
    const free = (x, z, p = 0.6) => { if (colliders.inside(x, z, 0, p)) return false; const n = map.nearest(x, z, 9); return !n || n.dist > n.seg.road.hw + 0.5; };
    const k = new Kit(), key = {}; k.cyl(key, '#b8b3a6', 0.13, 0.19, 8.6, 0, 4.3, 0, 8); for (const y of [7.5, 8.2]) k.box(key, '#7a7d7e', 2.3, 0.12, 0.12, 0, y, 0); for (const y of [7.5, 8.2]) for (const x of [-1, 0, 1]) k.cyl(key, '#e8ece8', 0.07, 0.09, 0.22, x, y + 0.17, 0, 6); k.cyl(key, '#9aa39f', 0.28, 0.28, 0.85, 0.42, 6.5, 0, 10);
    for (let i = 0; i < 4; i++) k.cyl(key, i % 2 ? '#1c1c1c' : '#f0c21c', 0.2, 0.2, 0.32, 0, 0.5 + i * 0.32, 0, 8);
    const poles = [], wire = [], roads = map.roads.filter((r) => r.highway || r.name === '溪南堤防路' || /^(清雲路|吳厝街)/.test(r.name) || (r.city && /^(林森路二段|復興路|文化路|光復路)$/.test(r.name)));
    for (const r of roads) { const tr = new Track(r.pts); let prev = null; for (let s = 6; s < tr.length; s += 23) { const p = tr.at(s), o = r.hw + 2.3, x = p.x + p.uz * o, z = p.z - p.ux * o; if (!free(x, z)) { prev = null; continue; } const rot = Math.atan2(p.ux, p.uz); poles.push(mat4(x, 0, z, rot)); colliders.add(Colliders.box(x, z, 0.5, 0.5, 0, 8)).tree = true; const ends = [-1, 0, 1].flatMap((q) => [7.72, 8.42].map((y) => [x + Math.cos(rot) * q, y, z - Math.sin(rot) * q])); if (prev) ends.forEach((e, i) => { const a = prev[i]; let u = a; for (let j = 1; j <= 5; j++) { const t = j / 5, v = [a[0] + (e[0] - a[0]) * t, a[1] + (e[1] - a[1]) * t - 0.75 * 4 * t * (1 - t) * 0.6, a[2] + (e[2] - a[2]) * t]; wire.push(...u, ...v); u = v; } }); prev = ends; } }
    inst(k.geometry(key), M.matte, poles, true); const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3)); add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: '#22252a' }))); W.powerPoles = poles.length;
    // 跨城大路牌（門架式）
    const gantry = (x, z, ux, uz, hw, top, bot, bg = '#0b7a4b') => { const rot = Math.atan2(-ux, -uz), c = new Kit(); for (const q of [-1, 1]) c.cyl(M.metal, '#9aa3a8', 0.16, 0.2, 7.4, q * (hw + 1.5), 3.7, 0, 10); c.box(M.metal, '#9aa3a8', hw * 2 + 3.2, 0.2, 0.2, 0, 7.3, 0); c.box(M.metal, '#9aa3a8', hw * 2 + 3.2, 0.16, 0.16, 0, 6.2, 0); const g = c.build(); g.position.set(x, 0, z); g.rotation.y = rot; add(g); for (const q of [-1, 1]) colliders.add(Colliders.box(x + Math.cos(rot) * q * (hw + 1.5), z - Math.sin(rot) * q * (hw + 1.5), 0.5, 0.5, rot, 7)); sign(top, { bg, fg: '#ffffff' }, hw * 1.9, 1.35, x + Math.sin(rot) * 0.16, 6.75, z + Math.cos(rot) * 0.16, rot, 0.55); if (bot) sign(bot, { bg, fg: '#ffffff' }, hw * 1.9, 1.35, x - Math.sin(rot) * 0.16, 6.75, z - Math.cos(rot) * 0.16, rot + Math.PI, 0.55); };
    const on = (name, x, z, top, bot, bg) => { const n = map.nearest(x, z, 60, (r) => r.name === name); if (!n) return; let { ux, uz } = n; if (uz < 0) { ux = -ux; uz = -uz; } gantry(n.x, n.z, ux, uz, n.seg.road.hw, top, bot, bg); }; // ux,uz 朝南：top 給往南的人看
    on('清雲路（雲71線）', -188, 362, '↑ 吳厝 高鐵特區', '↑ 西螺市區 大橋'); on('清雲路（雲71線）', -184, 484, '↑ 虎尾市區 圓環', '↑ 農博公園 西螺'); on('縣道145線', 200, 398, '↑ 往虎尾鎮', '↑ 往西螺鎮'); on('縣道145線', 100, 520, '↑ 虎尾市區 糖廠', '↑ 西螺 北上');
    on('高鐵大道', -320, 400, '↑ 高鐵雲林站', '↑ 西螺', '#8a4a16'); on('中山路', 82, 1005, '↑ 虎尾鐵橋', '↑ 虎尾市區');
    const shield = new Kit(); // 145 路線牌
    for (const [x, z] of [[226, 362], [170, 435], [120, 497]]) { const n = map.nearest(x, z, 60, (r) => r.name === '縣道145線'), o = n.seg.road.hw + 1.5, px = n.x + n.uz * o, pz = n.z - n.ux * o; if (!free(px, pz, 0.3)) continue; shield.cyl(M.metal, '#a8afb3', 0.06, 0.06, 3, px, 1.5, pz, 6); for (const f of [0, Math.PI]) sign('145', { bg: '#ffffff', fg: '#1b1b1b', w: 256, h: 256, size: 118 }, 0.95, 0.95, px + Math.sin(f) * 0.1, 3.1, pz + Math.cos(f) * 0.1, Math.atan2(n.ux, n.uz) + f, 0.5); } if (shield.parts.size) add(shield.build());
  }
  function cane() { // 甘蔗：每叢 5 枝帶葉
    const r = rng(9), k = new Kit(), key = {}; for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.28 + r(), d = 0.18 + r() * 0.3; k.cyl(key, i % 2 ? '#7d5a62' : '#8f9a4c', 0.04, 0.05, 1.9, Math.cos(a) * d, 0.95, Math.sin(a) * d, 3, (r() - 0.5) * 0.2, 0, (r() - 0.5) * 0.2); for (let j = 0; j < 2; j++) k.add(new THREE.ConeGeometry(0.1, 1.5, 3), key, j ? '#7fae4a' : '#5f9440', Math.cos(a + j * 2.4) * (d + 0.3), 2.1 + j * 0.25, Math.sin(a + j * 2.4) * (d + 0.3), Math.sin(a + j * 2.4) * 0.65, 0, -Math.cos(a + j * 2.4) * 0.65); }
    const geo = k.geometry(key), cells = new Map(); for (const p of W.cane || []) { const c = Math.floor(p[0] / 130) + ':' + Math.floor(p[1] / 130); if (!cells.has(c)) cells.set(c, []); cells.get(c).push(mat4(p[0], 0, p[1], p[2], p[3])); }
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }); for (const l of cells.values()) inst(geo, mat, l).receiveShadow = true; W.caneCount = (W.cane || []).length;
  }

  // ---------- 主要路口紅綠燈 ----------
  function trafficLights() {
    const k = new Kit(), key = {}, poles = [], main = map.junctions.filter((n) => n.x > -415 && n.x < 375 && n.z < 1100 && n.z > -160 && Math.hypot(n.x - 144, n.z - 660) > 30 && Math.hypot(n.x + 186, n.z + 160) > 45 && n.edges.filter((e) => e.road.hw >= 3.6 && !e.road.oldStreet && !e.road.bridge).length >= 3), used = [];
    k.cyl(key, '#4b5257', 0.1, 0.13, 5.6, 0, 2.8, 0, 8); k.beam(key, '#4b5257', new THREE.Vector3(0, 5.4, 0), new THREE.Vector3(3, 5.6, 0), 0.1); k.box(key, '#17191b', 1.5, 0.5, 0.26, 2.7, 5.5, 0); k.box(key, '#17191b', 0.44, 0.9, 0.24, 0, 2.7, 0.18);
    for (const n of main) { if (used.some((u) => Math.hypot(u.x - n.x, u.z - n.z) < 26)) continue; used.push(n); const wide = Math.max(...n.edges.map((e) => e.road.hw)); for (const e of n.edges) { if (e.road.hw < 3.4 || e.len < 6) continue; const o = map.nodes.get(e.to), ux = (o.x - n.x) / e.len, uz = (o.z - n.z) / e.len, x = n.x + ux * (wide + 1) - uz * (e.road.hw + 0.7), z = n.z + uz * (wide + 1) + ux * (e.road.hw + 0.7), c = map.nearest(x, z, 8); if (colliders.inside(x, z, 0, 0.2) || (c && c.dist < c.seg.road.hw + 0.35)) continue; poles.push({ m: mat4(x, 0, z, Math.atan2(ux, uz)), ph: Math.abs(uz) > Math.abs(ux) ? 0 : 1 }); colliders.add(Colliders.box(x, z, 0.4, 0.4, 0, 5)).tree = true; } }
    inst(k.geometry(key), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.3 }), poles.map((p) => p.m), true); W.trafficLights = poles.length;
    const lamp = (x, c) => new THREE.CircleGeometry(0.17, 12).translate(x, 5.5, 0.15), sets = [0, 1].map((ph) => { const l = poles.filter((p) => p.ph === ph).map((p) => p.m); return ['#22e06a', '#ffc021', '#ff3030'].map((c, i) => { const m = new THREE.MeshBasicMaterial({ color: c, toneMapped: false }); inst(lamp(2.2 + i * 0.5), m, l); return [m, new THREE.Color(c)]; }); });
    W.updaters.push((dt, t) => { sets.forEach((s, ph) => { const c = (t + ph * 12) % 24, on = c < 9.5 ? 0 : c < 12 ? 1 : 2; s.forEach(([m, col], i) => m.color.copy(col).multiplyScalar(i === on ? 1.6 : 0.12)); }); });
  }

  return {
    solid() { fountain(); shops(); viaduct(); }, // 先占位，街屋才會避開
    build() { ironBridge(); railway(); county(); trafficLights(); const f = W.fields; W.fields = () => { f.call(W); cane(); }; },
  };
}
