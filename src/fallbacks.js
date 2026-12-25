// 程序化備援模型：任何 .glb 缺漏時立即頂上，尺寸與座標規範與正式模型一致
import * as THREE from 'three';
import { Kit, M, gable, swallowRoof } from './meshkit.js';
import { canvas, tex, FONT } from './textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export function signMaterial(text, { bg = '#7a1f12', fg = '#ffd978', vertical = false, w = 512, h = 128, size = 0 } = {}) {
  const [c, g] = canvas(vertical ? h : w, vertical ? w : h);
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(8, 8, c.width - 16, c.height - 16);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (vertical) { const t = [...text]; const s = Math.min(c.width * 0.7, (c.height - 40) / t.length); g.font = `800 ${s * 0.92}px ${FONT}`; t.forEach((ch, i) => g.fillText(ch, c.width / 2, 20 + (c.height - 40) * ((i + 0.5) / t.length))); }
  else { g.font = `800 ${size || h * 0.6}px ${FONT}`; g.fillText(text, c.width / 2, c.height / 2 + 4, c.width - 40); }
  const t = tex(c); return new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.12, roughness: 0.7 });
}
const sign = (root, text, w, h, x, y, z, opt = {}) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.14), signMaterial(text, opt)); m.position.set(x, y, z); if (opt.ry) m.rotation.y = opt.ry; root.add(m); };

function bridge() {
  const k = new Kit(), R = '#c22a1c', L = 24, H = 7.6, W = 5;
  k.box(M.matte, '#55585c', 8.6, 0.3, L, 0, -0.15, 0);
  for (const s of [-1, 1]) {
    k.box(M.matte, '#aaa79d', 1.1, 0.34, L, s * 4.85, -0.1, 0);
    k.box(M.metal, R, 0.42, 0.6, L, s * W, 0.15, 0); k.box(M.metal, R, 0.42, 0.45, L, s * W, H, 0);
    for (let i = 0; i <= 4; i++) { const z = -12 + i * 6; if (i < 4) k.beam(M.metal, R, V(s * W, 0.2, z + (i % 2 ? 6 : 0)), V(s * W, H, z + (i % 2 ? 0 : 6)), 0.3); if (i > 0) k.box(M.metal, R, 0.24, H, 0.24, s * W, H / 2, z - 0.12); }
    for (const y of [0.65, 1.1]) k.box(M.metal, '#d8d2c4', 0.07, 0.07, L, s * 4.25, y, 0);
    for (let i = 0; i < 12; i++) k.box(M.metal, '#d8d2c4', 0.07, 1.1, 0.07, s * 4.25, 0.55, -11 + i * 2);
  }
  for (let i = 0; i < 4; i++) { const z = -9 + i * 6; k.box(M.metal, R, W * 2, 0.32, 0.3, 0, H, z); k.beam(M.metal, R, V(-W, H, z - 3), V(W, H, z + 3), 0.16); k.beam(M.metal, R, V(W, H, z - 3), V(-W, H, z + 3), 0.16); k.box(M.metal, '#8c2016', W * 2, 0.5, 0.3, 0, -0.5, z); }
  k.box(M.metal, R, W * 2, 0.9, 0.3, 0, H - 0.8, -11.8);
  k.box(M.matte, '#a19c90', 10.4, 1, 2.6, 0, -1.2, -12 + 1.3); for (const s of [-1, 1]) k.cyl(M.matte, '#97928a', 1, 1.2, 8, s * 3.4, -5.6, -10.7, 14);
  return k.build();
}
function temple() {
  const k = new Kit(), red = '#a8231a', roof = '#d2622a';
  k.box(M.matte, '#c9c0ad', 24, 0.5, 21.6, 0, 0.25, 0);
  for (let i = 0; i < 3; i++) k.box(M.matte, '#d6cfbf', 9, 0.2, 0.5, 0, 0.1 + i * 0.16, 10.95 - i * 0.4);
  k.box(M.matte, '#b34a34', 20, 5, 8, 0, 3, -5.6); k.box(M.matte, '#9c3a2a', 21, 4.2, 6, 0, 2.6, 2);
  for (const x of [-9.6, -6.4, -3, 3, 6.4, 9.6]) { k.cyl(M.gloss, red, 0.34, 0.38, 4.6, x, 2.8, 6.6, 14); k.cyl(M.matte, '#cfc6b2', 0.52, 0.6, 0.4, x, 0.65, 6.6, 14); }
  k.box(M.gloss, '#7e1912', 4, 3.4, 0.2, 0, 2.2, 5.05); for (const x of [-7, 7]) k.box(M.gloss, '#7e1912', 2.6, 3, 0.2, x, 2, 5.05);
  k.box(M.gloss, '#c89632', 20.4, 0.7, 0.4, 0, 4.9, 6.6); k.box(M.gloss, '#2f7d6b', 20.4, 0.24, 0.44, 0, 4.4, 6.6);
  const rf = (w, h, d, y, z, l) => { k.add(swallowRoof(w, h, d, l), M.gloss, roof, 0, y, z); k.add(new THREE.BoxGeometry(w * 0.9, 0.36, 0.4), M.gloss, '#2f7d6b', 0, y + h + 0.1, z); for (const s of [-1, 1]) k.beam(M.gloss, '#c89632', V(s * w * 0.4, y + h + 0.1, z), V(s * w * 0.55, y + h + 1.5, z), 0.3, 0.42); };
  rf(9, 1.8, 6, 6.6, 2.6, 0.7); for (const s of [-1, 1]) k.add(swallowRoof(9, 1.6, 7.6, 0.7), M.gloss, roof, s * 7.4, 5.2, 2.8);
  k.box(M.matte, red, 7.4, 1.5, 4, 0, 6, 2.6); rf(23, 2.9, 10.5, 8, -5.6, 1.1); k.box(M.matte, red, 18, 3, 6.6, 0, 6.6, -5.6);
  for (const s of [-1, 1]) { k.sph(M.gloss, '#c89632', 0.42, s * 1.5, 9.6, 2.6); k.sph(M.gloss, '#2f7d6b', 0.4, s * 3.2, 11.4, -5.6, 2.4, 1, 1); }
  k.cyl(M.gloss, '#b98a34', 0.9, 0.7, 1, 0, 1.3, 9.2, 16); k.cyl(M.gloss, '#8a6424', 0.5, 0.7, 0.5, 0, 0.7, 9.2, 12); k.cyl(M.gloss, '#c89632', 1.2, 1.2, 0.12, 0, 2.7, 9.2, 6); for (const s of [-1, 1]) k.cyl(M.gloss, '#b98a34', 0.06, 0.06, 1, s * 0.7, 2.2, 9.2, 6);
  for (const x of [-8, -4.7, -1.6, 1.6, 4.7, 8]) k.sph(M.red, '#e0301c', 0.44, x, 4, 7.4, 1, 1.15, 1);
  const g = k.build(); sign(g, '福興宮', 3.6, 1.1, 0, 5.2, 6.95, { bg: '#1d2a5a', fg: '#ffd35c' }); return g;
}
function house(kind) {
  return () => {
    const k = new Kit(), A = kind === 'a', wall = A ? '#cbbfa9' : '#dfc489', brick = '#9a4a35', trim = A ? '#e2d8c4' : '#efe2c0';
    k.box(M.matte, '#bdb5a6', 9, 0.18, 12, 0, 0.09, 0); k.box(M.matte, brick, 8.9, 3.7, 9.4, 0, 1.95, -1.2); k.box(M.matte, wall, 9, 3.6, 11.7, 0, 5.5, 0); k.box(M.matte, trim, 9, 0.35, 12, 0, 3.8, 0); k.box(M.matte, trim, 9, 0.35, 12, 0, 7.3, 0);
    for (const x of [-4.1, -1.4, 1.4, 4.1]) { k.box(M.matte, wall, 0.6, 3.7, 0.6, x, 1.85, 5.5); k.box(M.matte, trim, 0.76, 0.24, 0.76, x, 3, 5.5); }
    if (A) for (const x of [-2.75, 0, 2.75]) k.add(new THREE.TorusGeometry(1.12, 0.17, 6, 14, Math.PI), M.matte, trim, x, 2.55, 5.7);
    for (const x of [-2.9, 0, 2.9]) { k.box(M.matte, brick, 2.3, 2.6, 0.12, x, 5.5, 5.88); k.box(M.matte, trim, 1.5, 2, 0.16, x, 5.5, 5.93); k.box(M.gloss, '#3b5560', 1.2, 1.7, 0.18, x, 5.5, 5.96); k.box(M.matte, '#5b3a25', 0.1, 1.7, 0.24, x, 5.5, 5.96); }
    k.box(M.glow, '#ffd9a0', 6.8, 2.3, 0.1, 0, 1.6, 3.55); k.box(M.matte, '#4c3322', 0.2, 2.6, 0.2, 0, 1.6, 3.62);
    k.box(M.matte, wall, 9, 1, 0.4, 0, 7.9, 5.75);
    if (A) { k.add(new THREE.CylinderGeometry(1.9, 1.9, 0.42, 20, 1, false, -Math.PI / 2, Math.PI), M.matte, trim, 0, 8.2, 5.75, Math.PI / 2, 0, 0, 1, 1, 0.62); k.cyl(M.matte, brick, 0.55, 0.55, 0.5, 0, 8.65, 5.76, 14, Math.PI / 2); for (const x of [-4.1, 4.1]) { k.box(M.matte, trim, 0.6, 1.5, 0.6, x, 8.2, 5.7); k.sph(M.matte, trim, 0.32, x, 9.1, 5.7); } }
    else { k.box(M.matte, brick, 2.8, 2.6, 2.4, 0, 8.6, 4.7); k.box(M.matte, trim, 3.2, 0.26, 2.8, 0, 9.95, 4.7); k.add(new THREE.ConeGeometry(2, 0.95, 4), M.matte, '#7a3b2a', 0, 10.5, 4.7, 0, Math.PI / 4, 0); k.cyl(M.gloss, '#f6f0dc', 0.75, 0.75, 0.12, 0, 9, 5.96, 20, Math.PI / 2); k.box(M.matte, '#222', 0.07, 0.55, 0.05, 0, 9.2, 6.04); k.box(M.matte, '#222', 0.4, 0.07, 0.05, 0.16, 9, 6.04); }
    const g = k.build(); sign(g, A ? '洋樓商行' : '金玉商號', 4.6, 0.8, 0, 3.4, 5.95, { bg: A ? '#1f4d3a' : '#5b2015' }); if (!A) sign(g, '老街布莊', 0.75, 2.6, 4.2, 5.4, 5.95, { vertical: true, bg: '#234', w: 420, h: 120 });
    return g;
  };
}
function market() {
  const k = new Kit(), wood = '#5e3b24';
  k.box(M.matte, '#b8ae9d', 20, 0.2, 16, 0, 0.1, 0);
  for (let i = 0; i < 6; i++) for (const z of [-7, 0, 7]) k.box(M.matte, wood, 0.34, z ? 4.2 : 6.4, 0.34, -9 + i * 3.6, z ? 2.2 : 3.3, z);
  k.add(gable(20, 2.7, 16), M.matte, '#4b3226', 0, 4.4, 0); for (let i = 0; i < 6; i++) k.box(M.matte, wood, 0.24, 0.3, 14, -9 + i * 3.6, 4.35, 0);
  k.add(gable(18, 0.9, 3), M.matte, '#3a261c', 0, 6.6, 0);
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const z = -5 + i * 7; k.box(M.matte, i ? '#a04c36' : '#e7dfcf', 3.8, 3, 5, s * 7.6, 1.7, z); k.box(M.glow, '#ffdba0', 0.1, 1.5, 3.8, s * 5.65, 1.9, z); k.box(M.matte, '#7c5436', 0.9, 0.9, 4.4, s * 5.2, 0.65, z); k.box(M.matte, ['#c0492f', '#3b7a57'][i], 1.4, 0.1, 4.8, s * 5.1, 3, z, 0, 0, s * 0.22); }
  for (const z of [-4, 0, 4]) for (let i = 0; i < 13; i++) k.sph(M.glow, '#ffe2a0', 0.12, -9 + i * 1.5, 3.9 - Math.sin((i / 12) * Math.PI) * 0.7, z, 1, 1, 1, 6);
  k.box(M.matte, wood, 7, 0.3, 0.3, 0, 4.9, 8); const g = k.build(); sign(g, '西螺東市場', 6, 1.3, 0, 4.4, 8, { bg: '#3d2415', fg: '#ffe6b0' }); return g;
}
function soy() {
  const k = new Kit(); k.box(M.matte, '#bcb5a7', 18, 0.14, 18, 0, 0.07, 0);
  k.box(M.matte, '#eee6d4', 16.5, 4.6, 7.6, 0, 2.4, -4.8); k.add(gable(17.8, 2.7, 9.4), M.matte, '#33363a', 0, 4.7, -4.8); k.box(M.matte, '#8c4a34', 16.6, 1.1, 7.7, 0, 0.65, -4.8);
  k.box(M.matte, '#5b3820', 3, 3.2, 0.2, 0, 1.7, -0.95); for (const x of [-5.6, 5.6]) { k.box(M.matte, '#5b3820', 2.2, 1.5, 0.2, x, 2.7, -0.95); k.box(M.glow, '#f6d59b', 1.8, 1.1, 0.24, x, 2.7, -0.95); }
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { const x = -7.4 + i * 2.6 + (i > 2 ? 1.8 : 0), z = 2.3 + j * 2.4; k.sph(M.gloss, '#4a2a18', 0.95, x, 0.95, z, 1, 0.92, 1, 14); k.cyl(M.gloss, '#5b341e', 0.62, 0.72, 0.24, x, 1.78, z, 14); k.add(new THREE.ConeGeometry(0.95, 0.42, 14), M.matte, '#8d7a5e', x, 2.1, z); }
  for (const x of [-8.6, 8.6]) k.box(M.matte, '#9a5138', 0.4, 1, 16, x, 0.5, 0.6);
  const g = k.build(); sign(g, '丸莊醬油', 6, 1.4, 0, 4.4, -0.8, { bg: '#1b1b1b', fg: '#ffcf5a' }); sign(g, '百年釀造', 0.9, 3.6, 8.3, 2.6, 8.4, { vertical: true, bg: '#8c1c13', w: 420, h: 110 }); return g;
}
function wingShape(s) { const p = new THREE.Shape(); p.moveTo(0, 0); p.bezierCurveTo(s * 1.4, 3.6, s * 6.4, 4.6, s * 6.6, 2.4); p.bezierCurveTo(s * 6.6, 0.6, s * 3, 0, 0, -0.1); p.bezierCurveTo(s * 3.6, -0.6, s * 5, -2, s * 3.8, -2.8); p.bezierCurveTo(s * 2.4, -3.2, s * 0.8, -1.8, 0, -0.4); return p; }
function butterfly() {
  const k = new Kit(); k.cyl(M.matte, '#c9bda4', 6.9, 7, 0.2, 0, 0.1, 0, 32); k.cyl(M.matte, '#a5744b', 3.8, 3.8, 0.12, 0, 0.26, 0, 24);
  for (const s of [-1, 1]) {
    const e = (sc, col, dz) => k.add(new THREE.ExtrudeGeometry(wingShape(s), { depth: 0.16, bevelEnabled: false, curveSegments: 10 }), M.gloss, col, 0, 3.2, -1.4 + dz, -0.12, s * -0.34, 0, sc, sc * 0.78, 1);
    e(0.98, '#f29a1f', 0); e(0.72, '#ffd257', 0.12); e(0.42, '#e8542f', 0.24);
    k.cyl(M.matte, '#6a4a30', 0.14, 0.18, 3, s * 2.8, 1.5, -1.8, 8); k.beam(M.metal, '#3c2a20', V(0, 4.9, -1.2), V(s * 1.1, 5.9, -0.8), 0.1);
    k.box(M.matte, '#8c623f', 2.8, 0.14, 0.7, s * 3.8, 0.75, 2.6, 0, s * -0.4, 0); k.box(M.matte, '#6f6a62', 2.2, 0.5, 0.4, s * 3.8, 0.45, 2.6, 0, s * -0.4, 0);
  }
  k.add(new THREE.CapsuleGeometry(0.36, 3.2, 4, 10), M.matte, '#4a3226', 0, 3, -1.3);
  for (let i = 0; i < 30; i++) { const a = (i / 30) * Math.PI * 2; if (Math.abs(Math.sin(a) - 1) < 0.12) continue; const x = Math.cos(a) * 6, z = Math.sin(a) * 6; k.sph(M.matte, '#4f8a3d', 0.55, x, 0.45, z, 1, 0.8, 1, 7); k.sph(M.matte, ['#ff6b8a', '#ffd84f', '#b48cff', '#ffffff'][i % 4], 0.2, x, 0.95, z, 1, 1, 1, 6); }
  return k.build();
}
function scooter() {
  const k = new Kit(), body = '#8fd0b8', dark = '#26282b';
  for (const z of [0.72, -0.68]) { k.cyl(M.matte, dark, 0.27, 0.27, 0.13, 0, 0.27, z, 18, 0, 0, Math.PI / 2); k.cyl(M.metal, '#c8ccd0', 0.14, 0.14, 0.15, 0, 0.27, z, 12, 0, 0, Math.PI / 2); }
  k.sph(M.gloss, body, 0.32, 0, 0.56, -0.55, 0.72, 0.8, 1.35); k.box(M.gloss, body, 0.36, 0.09, 0.7, 0, 0.32, 0.12); k.box(M.gloss, body, 0.42, 0.62, 0.1, 0, 0.62, 0.5, -0.25); k.sph(M.gloss, body, 0.2, 0, 0.52, 0.72, 0.6, 0.7, 1.2); k.box(M.matte, '#3a2d26', 0.32, 0.12, 0.74, 0, 0.84, -0.42);
  k.sph(M.gloss, body, 0.18, 0, 1, 0.52, 1.1, 0.85, 0.9); k.sph(M.glow, '#fff3cf', 0.1, 0, 1, 0.66); k.box(M.matte, dark, 0.66, 0.05, 0.05, 0, 1.08, 0.46); for (const s of [-1, 1]) { k.cyl(M.metal, '#ddd', 0.012, 0.012, 0.24, s * 0.27, 1.2, 0.46, 5); k.sph(M.metal, '#ccd', 0.07, s * 0.29, 1.33, 0.46, 1, 0.8, 0.4, 8); }
  k.box(M.gloss, '#d97b2a', 0.4, 0.34, 0.34, 0, 1.08, -0.86); k.box(M.red, '#e02a1a', 0.22, 0.07, 0.05, 0, 0.72, -1.02);
  const g = k.build(), r = new Kit(), skin = '#e3b48c', shirt = '#f2efe6', pants = '#3d5575';
  r.box(M.matte, shirt, 0.36, 0.48, 0.24, 0, 1.12, -0.36, 0.12); r.sph(M.matte, skin, 0.115, 0, 1.46, -0.31); r.sph(M.gloss, '#d8402c', 0.155, 0, 1.5, -0.33, 1, 0.94, 1.08); r.box(M.gloss, '#2d3944', 0.22, 0.08, 0.04, 0, 1.46, -0.19);
  for (const s of [-1, 1]) { r.beam(M.matte, shirt, V(s * 0.2, 1.28, -0.34), V(s * 0.27, 1.06, 0.02), 0.1); r.beam(M.matte, skin, V(s * 0.27, 1.06, 0.02), V(s * 0.27, 1.09, 0.42), 0.075); r.beam(M.matte, pants, V(s * 0.11, 0.92, -0.34), V(s * 0.15, 0.8, 0.12), 0.14); r.beam(M.matte, pants, V(s * 0.15, 0.8, 0.12), V(s * 0.13, 0.42, 0.16), 0.12); r.box(M.matte, '#eee', 0.1, 0.08, 0.24, s * 0.13, 0.4, 0.22); }
  const rider = r.build(); rider.name = 'rider'; g.add(rider); return g;
}
// ── 西螺在地人（節點：body / head / arm_l / arm_r / leg_l / leg_r，正面 +Z、左手在 +X）──
const part = (root, name, x, y, z, fn, carry) => { const k = new Kit(); fn(k); const g = k.build(); g.name = name; g.position.set(x, y, z); if (carry) g.userData.carry = true; root.add(g); return g; };
const dots = (k, cols, n, r, y0, y1, w, d) => { for (let i = 0; i < n; i++) { const a = i * 2.4, y = y0 + (y1 - y0) * ((i + 0.5) / n); k.sph(M.matte, cols[i % cols.length], r, Math.sin(a) * w, y, Math.cos(a) * d, 1, 1, 1, 6); } }; // 碎花
function folk({ skin, hair, torso, pants, shoe, w = 0.4, d = 0.25, legSplit = 0.5, calf }, dress) {
  const root = new THREE.Group();
  const body = (k) => { k.add(new THREE.CapsuleGeometry(0.19, 0.3, 5, 14), M.matte, torso, 0, 1.08, 0, 0, 0, 0, w / 0.38, 1, d / 0.36); k.cyl(M.matte, pants, 0.185, 0.17, 0.18, 0, 0.83, 0, 14); k.cyl(M.matte, skin, 0.055, 0.065, 0.12, 0, 1.38, 0, 10); };
  const head = (k) => { k.sph(M.matte, skin, 0.125, 0, 0.1, 0, 0.95, 1.12, 1, 16); k.sph(M.matte, skin, 0.022, 0, 0.09, 0.128, 1, 1.1, 1, 8); for (const s of [-1, 1]) { k.sph(M.matte, skin, 0.028, s * 0.12, 0.1, 0, 0.5, 1, 0.8, 8); k.sph(M.gloss, '#1d1512', 0.014, s * 0.046, 0.125, 0.115, 1, 1.1, 0.6, 8); k.box(M.matte, hair, 0.05, 0.011, 0.012, s * 0.046, 0.157, 0.118, 0, 0, s * -0.16); k.sph(M.matte, '#d98a73', 0.02, s * 0.07, 0.075, 0.1, 1, 0.7, 0.4, 7); } k.add(new THREE.TorusGeometry(0.035, 0.008, 5, 10, Math.PI), M.matte, '#8f3b2e', 0, 0.062, 0.112, 0, 0, Math.PI); };
  const leg = (k) => { const a = 0.76 * legSplit; k.cyl(M.matte, pants, 0.085, 0.074, a, 0, -a / 2, 0, 12); k.cyl(M.matte, calf || skin, 0.056, 0.046, 0.72 - a, 0, -a - (0.72 - a) / 2, 0, 10); k.sph(M.matte, shoe, 0.07, 0, -0.725, 0.035, 0.85, 0.7, 1.55, 10); };
  part(root, 'body', 0, 0, 0, (k) => { body(k); dress.body?.(k); }); part(root, 'head', 0, 1.42, 0, (k) => { head(k); dress.head(k); });
  for (const [n, s] of [['l', 1], ['r', -1]]) { part(root, `leg_${n}`, s * 0.095, 0.78, 0, (k) => { leg(k); dress.leg?.(k); }); part(root, `arm_${n}`, s * (w / 2 + 0.035), 1.3, 0, (k) => dress[`arm_${n}`](k), dress.carry === n); }
  return root;
}
const arm = (k, sleeve, cover, skin, sl = 0.22) => { k.sph(M.matte, sleeve, 0.068, 0, -0.01, 0); k.cyl(M.matte, sleeve, 0.064, 0.06, sl, 0, -sl / 2, 0, 10); k.cyl(M.matte, cover, 0.05, 0.042, 0.52 - sl, 0, -sl - (0.52 - sl) / 2, 0.01, 10); k.sph(M.matte, skin, 0.05, 0, -0.555, 0.015, 0.9, 1.15, 0.9, 8); };
function farmer() { // 斗笠菜農阿伯
  const skin = '#a9693f', shirt = '#a9cbe2', tw = '#fbfaf5';
  return folk({ skin, hair: '#6d625a', torso: shirt, pants: '#38424f', shoe: '#17191b', legSplit: 0.52, calf: '#17191b', w: 0.42, d: 0.29 }, {
    carry: 'r',
    head: (k) => { k.add(new THREE.ConeGeometry(0.335, 0.2, 28, 1, false), M.matte, '#d9b872', 0, 0.265, 0); for (const [r, y] of [[0.3, 0.19], [0.21, 0.244], [0.11, 0.304]]) k.add(new THREE.TorusGeometry(r, 0.008, 5, 28).rotateX(Math.PI / 2), M.matte, '#a97f3c', 0, y, 0); k.cyl(M.matte, '#b98d49', 0.335, 0.325, 0.018, 0, 0.166, 0, 28); for (const s of [-1, 1]) k.beam(M.matte, '#7a2f22', V(s * 0.115, 0.17, 0.02), V(0, -0.035, 0.07), 0.01); k.sph(M.matte, '#7d726a', 0.13, 0, 0.12, -0.022, 0.97, 1, 1, 12); },
    body: (k) => { k.add(new THREE.TorusGeometry(0.105, 0.036, 8, 18).rotateX(Math.PI / 2), M.matte, tw, 0, 1.355, 0.012, 0.18); for (const s of [-1, 1]) { k.box(M.matte, tw, 0.075, 0.3, 0.03, s * 0.085, 1.2, 0.152, -0.06); k.box(M.matte, '#5b8fc4', 0.077, 0.018, 0.032, s * 0.085, 1.09, 0.16, -0.06); } k.box(M.matte, '#ffffff', 0.014, 0.4, 0.012, 0, 1.08, 0.148); k.cyl(M.matte, '#2b2019', 0.192, 0.192, 0.04, 0, 0.92, 0, 14); },
    leg: (k) => { k.cyl(M.matte, '#4b5665', 0.09, 0.09, 0.05, 0, -0.39, 0, 12); k.cyl(M.gloss, '#17191b', 0.074, 0.066, 0.32, 0, -0.57, 0, 12); },
    arm_l: (k) => arm(k, shirt, skin, skin),
    arm_r: (k) => { arm(k, shirt, skin, skin); k.cyl(M.matte, '#c79a55', 0.185, 0.135, 0.18, -0.06, -0.86, 0.02, 18); for (const y of [-0.78, -0.86, -0.93]) k.add(new THREE.TorusGeometry(y > -0.8 ? 0.185 : y > -0.9 ? 0.164 : 0.145, 0.012, 5, 20).rotateX(Math.PI / 2), M.matte, '#8f6530', -0.06, y, 0.02); k.add(new THREE.TorusGeometry(0.175, 0.011, 6, 18, Math.PI).rotateY(Math.PI / 2), M.matte, '#8f6530', -0.06, -0.78, 0.02, 0, 0, 0, 1, 1.25, 1); for (const [x, y, z, c] of [[-0.12, -0.74, 0.07, '#79b84a'], [0.02, -0.74, 0.05, '#8cc95a'], [-0.06, -0.73, -0.07, '#6aa93f'], [-0.05, -0.665, 0.02, '#9ad56a']]) { k.sph(M.matte, c, 0.082, x, y, z, 1, 0.88, 1, 10); k.sph(M.matte, '#d3efb0', 0.05, x, y + 0.035, z, 1, 0.9, 1, 8); } },
  });
}
function auntie() { // 花布帽買菜阿嬤：袖套＋紅白藍茄芷袋
  const skin = '#e0ab82', top = '#e9836f', fl = ['#fff3d8', '#ffd257', '#fbd3df'], cuff = '#7d5bb0';
  const mk = folk({ skin, hair: '#4a3a34', torso: top, pants: '#3b3357', shoe: '#8a4b2f', legSplit: 0.72, w: 0.43, d: 0.3 }, {
    carry: 'l',
    head: (k) => { k.sph(M.matte, '#5a4b45', 0.138, 0, 0.1, -0.03, 1, 1.02, 0.98, 12); k.cyl(M.matte, '#f2c9d2', 0.115, 0.145, 0.12, 0, 0.225, -0.005, 18); k.cyl(M.matte, '#f2c9d2', 0.15, 0.27, 0.075, 0, 0.163, 0.02, 24); k.cyl(M.matte, '#c23f5c', 0.148, 0.15, 0.03, 0, 0.192, -0.002, 20); for (let i = 0; i < 14; i++) { const a = i * 0.45; k.sph(M.matte, ['#d5496a', '#4f8f5a', '#e8a53a'][i % 3], 0.02, Math.sin(a) * 0.215, 0.172, 0.02 + Math.cos(a) * 0.215, 1.2, 0.5, 1.2, 6); k.sph(M.matte, '#d5496a', 0.014, Math.sin(a) * 0.13, 0.245, Math.cos(a) * 0.13, 1, 1, 1, 6); } },
    body: (k) => { dots(k, fl, 34, 0.021, 0.9, 1.26, 0.217, 0.152); k.box(M.matte, '#fff3d8', 0.012, 0.36, 0.012, 0, 1.08, 0.152); },
    arm_r: (k) => { arm(k, top, cuff, skin, 0.17); dots(k, ['#ffd257', '#f6b3c8', '#ffffff'], 14, 0.014, -0.2, -0.5, 0.046, 0.05); },
    arm_l: (k) => { arm(k, top, cuff, skin, 0.17); dots(k, ['#ffd257', '#f6b3c8', '#ffffff'], 14, 0.014, -0.2, -0.5, 0.046, 0.05); const cols = ['#c8342c', '#f6f2e8', '#2d5fa8', '#f6f2e8']; for (let i = 0; i < 8; i++) k.box(M.matte, cols[i % 4], 0.018, 0.3, 0.32, 0.03 + (i - 3.5) * 0.018, -0.87, 0.02); for (let i = 0; i < 12; i++) for (const s of [-1, 1]) k.box(M.matte, cols[i % 4], 0.006, 0.3, 0.0268, 0.03 + s * 0.075, -0.87, -0.127 + i * 0.0268); for (const s of [-1, 1]) k.add(new THREE.TorusGeometry(0.075, 0.009, 5, 14, Math.PI).rotateY(Math.PI / 2), M.matte, '#c8342c', 0.03 + s * 0.05, -0.72, 0.02, 0, 0, 0, 1, 2, 1); for (let i = 0; i < 5; i++) { k.beam(M.matte, '#f1f5df', V(0.03, -0.74, 0.08 + i * 0.012), V(0.03 + (i - 2) * 0.02, -0.6, 0.12 + i * 0.012), 0.014); k.beam(M.matte, '#3f9a45', V(0.03 + (i - 2) * 0.02, -0.6, 0.12 + i * 0.012), V(0.03 + (i - 2) * 0.05, -0.4, 0.17 + i * 0.03), 0.016); } k.cyl(M.gloss, '#4a2312', 0.036, 0.036, 0.16, 0.03, -0.68, -0.07, 12); k.cyl(M.gloss, '#4a2312', 0.014, 0.034, 0.05, 0.03, -0.575, -0.07, 10); k.cyl(M.gloss, '#c8342c', 0.017, 0.017, 0.03, 0.03, -0.54, -0.07, 10); k.cyl(M.matte, '#f3d27a', 0.0365, 0.0365, 0.05, 0.03, -0.66, -0.07, 12); },
  });
  mk.scale.setScalar(0.95); const w = new THREE.Group(); w.add(mk); return w;
}
function elder() { // 福興宮廟公：朱紅背心、香火袋、線香
  const skin = '#dba57c', white = '#f7f4ec', red = '#b8221a', gold = '#f0b93a';
  return folk({ skin, hair: '#eceae6', torso: white, pants: '#4a4640', shoe: '#2c211c', legSplit: 0.94, w: 0.41, d: 0.27 }, {
    head: (k) => { k.sph(M.matte, '#eceae6', 0.134, 0, 0.128, -0.025, 0.98, 0.98, 0.98, 16); k.box(M.matte, '#eceae6', 0.07, 0.014, 0.012, 0, 0.068, 0.122); k.box(M.matte, '#eceae6', 0.2, 0.04, 0.05, 0, 0.215, 0.07, 0.4); for (const s of [-1, 1]) k.add(new THREE.TorusGeometry(0.03, 0.004, 5, 14), M.metal, '#6b5b3a', s * 0.046, 0.125, 0.126); },
    body: (k) => { for (const s of [-1, 1]) { k.box(M.matte, red, 0.125, 0.44, 0.03, s * 0.115, 1.09, 0.136, 0, s * 0.3); k.box(M.matte, gold, 0.02, 0.45, 0.034, s * 0.048, 1.09, 0.152, 0, s * 0.3); k.box(M.matte, red, 0.03, 0.42, 0.24, s * 0.206, 1.07, 0); } k.box(M.matte, red, 0.38, 0.46, 0.03, 0, 1.09, -0.136); k.box(M.matte, gold, 0.42, 0.02, 0.29, 0, 0.87, 0); k.cyl(M.matte, gold, 0.1, 0.1, 0.012, 0, 1.12, -0.153, 20, Math.PI / 2); k.beam(M.matte, '#e02a1a', V(-0.07, 1.35, 0.08), V(0, 1.12, 0.17), 0.01); k.beam(M.matte, '#e02a1a', V(0.07, 1.35, 0.08), V(0, 1.12, 0.17), 0.01); k.box(M.matte, '#e02a1a', 0.085, 0.1, 0.024, 0, 1.07, 0.178); k.box(M.matte, gold, 0.045, 0.05, 0.028, 0, 1.07, 0.179); },
    arm_l: (k) => arm(k, white, skin, skin, 0.3),
    arm_r: (k) => { k.sph(M.matte, white, 0.068, 0, -0.01, 0); k.cyl(M.matte, white, 0.064, 0.06, 0.28, 0, -0.14, 0, 10); k.beam(M.matte, skin, V(0, -0.27, 0), V(0.03, -0.2, 0.26), 0.085); k.sph(M.matte, skin, 0.052, 0.03, -0.19, 0.28); for (let i = 0; i < 3; i++) { const x = 0.03 + (i - 1) * 0.02; k.beam(M.matte, '#c0392b', V(x, -0.24, 0.29), V(x + (i - 1) * 0.02, 0.13, 0.34), 0.009); k.sph(M.red, '#ff5a2a', 0.013, x + (i - 1) * 0.021, 0.14, 0.342, 1, 1.5, 1, 6); } k.beam(M.matte, '#8a5a2b', V(-0.02, -0.3, 0.28), V(-0.07, 0.3, 0.3), 0.014); k.add(new THREE.ConeGeometry(0.15, 0.3, 3).rotateZ(Math.PI / 2).scale(1, 1, 0.05), M.matte, '#e0301c', -0.18, 0.19, 0.3); k.box(M.matte, gold, 0.012, 0.25, 0.02, -0.078, 0.19, 0.3); },
  });
}
function warden() { // 巡守里長伯：螢光背心、指揮棒、大聲公
  const skin = '#c98f63', shirt = '#9fc4e6', vest = '#d8f02a', gray = '#dfe3e6', navy = '#1b2a50';
  return folk({ skin, hair: '#3a322e', torso: shirt, pants: '#2a3142', shoe: '#1b1b1d', legSplit: 0.94, w: 0.43, d: 0.29 }, {
    head: (k) => { k.sph(M.matte, '#3a322e', 0.132, 0, 0.11, -0.022, 0.98, 1, 0.98, 14); k.add(new THREE.SphereGeometry(0.145, 18, 8, 0, 6.3, 0, 1.5), M.matte, navy, 0, 0.165, -0.008); k.box(M.matte, navy, 0.2, 0.018, 0.13, 0, 0.18, 0.17, 0.14); k.box(M.matte, '#f0b93a', 0.06, 0.05, 0.01, 0, 0.235, 0.13, -0.35); },
    body: (k) => { for (const s of [-1, 1]) { k.box(M.gloss, vest, 0.165, 0.44, 0.034, s * 0.1, 1.09, 0.142, 0, s * 0.22); k.box(M.metal, gray, 0.032, 0.445, 0.038, s * 0.115, 1.09, 0.148, 0, s * 0.22); k.box(M.gloss, vest, 0.034, 0.42, 0.25, s * 0.216, 1.07, 0); } k.box(M.gloss, vest, 0.4, 0.45, 0.034, 0, 1.09, -0.142); for (const s of [-1, 1]) k.box(M.metal, gray, 0.032, 0.455, 0.036, s * 0.115, 1.09, -0.146); for (const y of [0.99, 1.1]) k.box(M.metal, gray, 0.468, 0.035, 0.325, 0, y, 0); k.cyl(M.matte, '#22252a', 0.192, 0.192, 0.045, 0, 0.88, 0, 14); k.box(M.matte, '#22252a', 0.06, 0.13, 0.045, 0.2, 0.87, 0.09); k.cyl(M.matte, '#22252a', 0.008, 0.008, 0.12, 0.215, 0.99, 0.09, 6); k.box(M.glow, '#9dff8a', 0.036, 0.025, 0.004, 0.2, 0.9, 0.114); },
    arm_r: (k) => { k.sph(M.matte, shirt, 0.07, 0, -0.01, 0); k.cyl(M.matte, shirt, 0.066, 0.06, 0.26, 0, -0.13, 0, 10); k.beam(M.matte, skin, V(0, -0.25, 0), V(-0.04, -0.08, 0.24), 0.085); k.sph(M.matte, skin, 0.054, -0.04, -0.06, 0.26); k.cyl(M.matte, '#22252a', 0.02, 0.02, 0.13, -0.04, -0.03, 0.27, 10); k.cyl(M.red, '#ff3b22', 0.024, 0.03, 0.34, -0.04, 0.2, 0.27, 12); k.sph(M.red, '#ff3b22', 0.026, -0.04, 0.37, 0.27, 1, 1, 1, 8); },
    arm_l: (k) => { arm(k, shirt, skin, skin, 0.24); k.add(new THREE.CylinderGeometry(0.045, 0.125, 0.24, 18).rotateX(-Math.PI / 2), M.matte, '#f7f7f4', 0.03, -0.56, 0.16); k.add(new THREE.TorusGeometry(0.125, 0.012, 6, 20), M.matte, '#d8402c', 0.03, -0.56, 0.28); k.cyl(M.matte, '#d8402c', 0.055, 0.055, 0.07, 0.03, -0.56, 0.02, 14, Math.PI / 2); k.box(M.matte, '#d8402c', 0.03, 0.1, 0.035, 0.03, -0.62, 0.06); },
  });
}
export function coneGeo(k, x, z, y = 0) { // 橘白三角錐
  k.box(M.matte, '#22252a', 0.52, 0.05, 0.52, x, y + 0.025, z); const h = 0.78, r = (q) => 0.035 + 0.185 * (1 - q); for (const [a, b, c] of [[0, 0.32, '#f2641f'], [0.32, 0.5, '#fbfbf7'], [0.5, 0.68, '#f2641f'], [0.68, 0.82, '#fbfbf7'], [0.82, 1, '#f2641f']]) k.cyl(M.gloss, c, r(b), r(a), h * (b - a), x, y + 0.05 + h * (a + b) / 2, z, 16);
}
function roadblock() { // 9.4 m 紅白斜紋拒馬
  const root = new THREE.Group(), k = new Kit(), R = '#d3281c', W = '#f8f6f0';
  for (const [y, h] of [[0.52, 0.2], [1.02, 0.2]]) { k.box(M.gloss, W, 8, h, 0.09, 0, y, 0); for (let i = 0; i < 12; i++) k.add(new THREE.BoxGeometry(0.3, h * 1.02, 0.1), M.gloss, R, -3.7 + i * 0.672, y, 0, 0, 0, -0.5); }
  k.cyl(M.metal, W, 0.05, 0.05, 8, 0, 1.42, 0, 10, 0, 0, Math.PI / 2); for (let i = 0; i < 8; i++) k.cyl(M.metal, R, 0.053, 0.053, 0.5, -3.5 + i, 1.42, 0, 10, 0, 0, Math.PI / 2);
  for (const x of [-3.9, -1.95, 1.95, 3.9]) { for (const s of [-1, 1]) k.beam(M.metal, '#6b7078', V(x, 1.5, 0), V(x, 0.03, s * 0.7), 0.075); k.box(M.metal, '#6b7078', 0.12, 0.06, 1.55, x, 0.05, 0); }
  for (let i = 0; i < 9; i++) { const x = -3.2 + i * 0.8; for (const s of [-1, 1]) k.beam(M.metal, '#8b9097', V(x, 0.1, s * 0.4), V(x + 0.28, 1.3, -s * 0.12), 0.035); }
  for (const s of [-1, 1]) { coneGeo(k, s * 4.42, 0.45); coneGeo(k, s * 4.42, -0.4); k.cyl(M.metal, '#444a52', 0.035, 0.035, 0.6, s * 3.0, 1.72, 0, 8); k.cyl(M.matte, '#22252a', 0.15, 0.17, 0.08, s * 3.0, 2.02, 0, 16); }
  const g = k.build(); root.add(g);
  const lamp = new THREE.MeshStandardMaterial({ name: 'warning_light', color: '#ff3a22', emissive: '#ff2410', emissiveIntensity: 2, roughness: 0.3 }); for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), lamp); m.scale.y = 1.35; m.position.set(s * 3.0, 2.13, 0); m.name = `light_${s > 0 ? 'l' : 'r'}`; root.add(m); }
  const s = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.86, 0.08), signMaterial('西螺大橋管制', { bg: '#c3231a', fg: '#ffffff', w: 640, h: 168, size: 92 })); s.position.set(0, 1.78, 0.08); root.add(s); return root;
}
/** 發光材質（名稱與正式模型一致，程式靠名稱控制閃爍） */
const lit = (name, color, i = 2) => new THREE.MeshStandardMaterial({ name, color, emissive: color, emissiveIntensity: i, roughness: 0.35 });
const slab = (root, mat, w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); root.add(m); return m; };
function wheels(root, r, w, x, zf, zr) {
  for (const [n, sx, z] of [['wheel_fl', 1, zf], ['wheel_fr', -1, zf], ['wheel_rl', 1, zr], ['wheel_rr', -1, zr]]) { const g = new THREE.Group(), k = new Kit(); g.name = n; const c = (mat, col, R, W, dx = 0) => { const q = new THREE.CylinderGeometry(R, R, W, 20).rotateZ(Math.PI / 2).translate(dx, 0, 0); k.add(q, mat, col); }; c(M.matte, '#17181b', r, w); c(M.metal, '#c9ced6', r * 0.62, 0.03, sx * w * 0.5); g.add(k.build()); g.position.set(sx * x, r, z); root.add(g); }
}
function sportsCar() {
  const root = new THREE.Group(), k = new Kit(), P = '#e0218a';
  k.box(M.gloss, P, 1.9, 0.34, 4.3, 0, 0.42, 0); k.box(M.gloss, P, 1.8, 0.16, 1.5, 0, 0.64, 1.15); k.box(M.gloss, P, 1.86, 0.24, 1.2, 0, 0.68, -1.4);
  k.box(M.gloss, '#15171d', 1.5, 0.34, 1.7, 0, 0.96, -0.3); k.box(M.gloss, P, 1.36, 0.07, 1.25, 0, 1.15, -0.4); k.box(M.matte, '#101216', 1.94, 0.12, 4.2, 0, 0.24, 0); k.box(M.gloss, '#101216', 1.8, 0.06, 0.34, 0, 1.12, -2); for (const s of [-1, 1]) k.box(M.matte, '#101216', 0.08, 0.3, 0.2, s * 0.7, 0.95, -2);
  root.add(k.build()); const c = lit('neon_cyan', '#25e6ff', 2.4), p = lit('neon_pink', '#ff3fae', 2.4); for (const s of [-1, 1]) { slab(root, c, 0.05, 0.05, 2.6, s * 0.97, 0.2, 0); slab(root, lit('headlight', '#fff3d6', 2.2), 0.46, 0.09, 0.06, s * 0.62, 0.62, 2.14); } slab(root, p, 1.6, 0.07, 0.05, 0, 0.66, -2.14); wheels(root, 0.34, 0.26, 0.86, 1.36, -1.36); return root;
}
function policeCar() {
  const root = new THREE.Group(), k = new Kit();
  k.box(M.gloss, '#f3f5f8', 1.86, 0.5, 4.4, 0, 0.58, 0); k.box(M.gloss, '#1b3f8f', 1.9, 0.22, 4.1, 0, 0.6, 0); k.box(M.gloss, '#14181f', 1.6, 0.44, 2.3, 0, 1.05, -0.2); k.box(M.gloss, '#f3f5f8', 1.5, 0.07, 1.9, 0, 1.28, -0.2); k.box(M.matte, '#22252b', 1.88, 0.16, 4.46, 0, 0.3, 0); k.box(M.matte, '#22252b', 1.24, 0.06, 0.28, 0, 1.34, 0);
  root.add(k.build()); slab(root, lit('siren_red', '#ff2030', 2), 0.52, 0.14, 0.26, 0.32, 1.44, 0); slab(root, lit('siren_blue', '#2050ff', 2), 0.52, 0.14, 0.26, -0.32, 1.44, 0); for (const s of [-1, 1]) slab(root, lit('headlight', '#fff3d6', 2.2), 0.4, 0.14, 0.05, s * 0.66, 0.64, 2.2);
  sign(root, '西螺巡守', 1.2, 0.26, 0, 0.62, -2.18, { bg: '#1b3f8f', fg: '#ffffff', w: 512, h: 112, ry: Math.PI }); wheels(root, 0.34, 0.24, 0.84, 1.38, -1.38); return root;
}
function palm() {
  const root = new THREE.Group(), k = new Kit(); let a = V(0, 0, 0); for (let i = 1; i <= 7; i++) { const b = V(Math.sin(i / 7) * 0.5, i * 1.02, 0); k.beam(M.matte, i % 2 ? '#8d7355' : '#7b6349', a, b, 0.34 - i * 0.022); a = b; }
  for (let i = 0; i < 9; i++) { const t = (i / 9) * Math.PI * 2, dir = V(Math.cos(t), 0, Math.sin(t)); let p = a.clone(); for (let j = 1; j <= 3; j++) { const q = a.clone().add(dir.clone().multiplyScalar(j * 0.55)); q.y += [0.7, 0.55, -0.15][j - 1]; k.beam(M.matte, j % 2 ? '#2f8f5b' : '#3aa268', p, q, 0.24 - j * 0.04); p = q; } }
  k.box(M.matte, '#2a2536', 1, 0.24, 1, 0, 0.12, 0); root.add(k.build()); const pk = lit('neon_pink', '#ff3fae', 2.6), cy = lit('neon_cyan', '#25e6ff', 2.6);
  for (const [y, m, r] of [[0.9, pk, 0.42], [1.5, cy, 0.4], [2.1, pk, 0.38]]) { const q = new THREE.Mesh(new THREE.TorusGeometry(r, 0.045, 8, 28).rotateX(Math.PI / 2), m); q.position.set(Math.sin(y / 7.1) * 0.5, y, 0); root.add(q); } for (const s of [-1, 1]) slab(root, s > 0 ? pk : cy, 0.07, 2.6, 0.07, s * 0.44, 1.5, 0.44); return root;
}
// ---------- 虎尾五大地標（備援版）----------
const hip = (w, h, d) => { const g = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4).translate(0, 0.5, 0); g.scale(w, h, d); return g; };
function puppetMuseum() {
  const k = new Kit(), R = new THREE.Group(), brick = '#9c4a36', trim = '#e8dfcc', tile = '#3a3f45';
  k.box(M.matte, '#b9b2a4', 24, 0.4, 18, 0, 0.2, 0); k.box(M.matte, brick, 21, 6.6, 9, 0, 3.6, -3.4); for (const x of [-8.6, 8.6]) k.box(M.matte, brick, 5.2, 6.6, 7, x, 3.6, 2.8); k.box(M.matte, trim, 5, 7.6, 3, 0, 4, 2);
  for (const y of [0.7, 3.7, 6.8]) { k.box(M.matte, trim, 21.3, 0.3, 9.3, 0, y, -3.4); for (const x of [-8.6, 8.6]) k.box(M.matte, trim, 5.4, 0.3, 7.2, x, y, 2.8); }
  k.add(hip(23, 3.2, 11), M.matte, tile, 0, 6.9, -3.4); for (const x of [-8.6, 8.6]) k.add(hip(6.8, 2.6, 8.8), M.matte, tile, x, 6.9, 2.8); k.add(gable(5.8, 1.7, 3.6), M.matte, tile, 0, 7.8, 2);
  for (const x of [-6, -4, 4, 6]) for (const y of [2.2, 5.2]) { k.box(M.matte, trim, 1.4, 2, 0.16, x, y, 1.12); k.box(M.gloss, '#2f4650', 1.1, 1.7, 0.2, x, y, 1.14); }
  for (const s of [-8.6, 8.6]) for (const x of [-1.4, 0, 1.4]) for (const y of [2.2, 5.2]) { k.box(M.matte, trim, 1.1, 2, 0.16, s + x, y, 6.34); k.box(M.gloss, '#2f4650', 0.85, 1.7, 0.2, s + x, y, 6.36); }
  for (const x of [-2, 2]) k.cyl(M.matte, trim, 0.26, 0.3, 3.4, x, 2, 4.4, 14); k.box(M.matte, trim, 5.4, 0.5, 2.6, 0, 3.9, 3.6); k.box(M.gloss, '#4a2a18', 2, 2.8, 0.2, 0, 1.8, 3.56);
  R.add(k.build()); sign(R, '雲林布袋戲館', 5, 0.9, 0, 5, 3.6, { bg: '#5a1f16', fg: '#ffe2a0' }); return R;
}
function jointOffice() {
  const k = new Kit(), R = new THREE.Group(), wall = '#cfc3ab', trim = '#8d6a50';
  k.box(M.matte, '#b9b2a4', 22, 0.4, 16, 0, 0.2, 0); k.box(M.matte, wall, 20, 8, 7, 0, 4.3, -3.6); k.box(M.matte, wall, 7, 8, 8, 6.4, 4.3, 3); k.box(M.matte, wall, 5.2, 14.6, 5.2, 0.4, 7.6, 2.2); k.box(M.matte, trim, 5.6, 0.4, 5.6, 0.4, 15, 2.2); k.box(M.matte, wall, 3.8, 2, 3.8, 0.4, 16.2, 2.2); k.box(M.matte, trim, 4.2, 0.4, 4.2, 0.4, 17.4, 2.2);
  for (const y of [0.8, 4.4, 8.3]) { k.box(M.matte, trim, 20.3, 0.3, 7.3, 0, y, -3.6); k.box(M.matte, trim, 7.3, 0.3, 8.3, 6.4, y, 3); }
  for (const x of [-8.4, -6.4, -4.4]) for (const y of [2.6, 6.3]) k.box(M.gloss, '#30474f', 1.3, 2, 0.2, x, y, -0.06); for (const x of [4.4, 6.4, 8.4]) for (const y of [2.6, 6.3]) k.box(M.gloss, '#30474f', 1.3, 2, 0.2, x, y, 7.02);
  for (const y of [6, 9, 12]) k.box(M.gloss, '#30474f', 1.5, 1.9, 0.2, 0.4, y, 4.82); k.box(M.gloss, '#4a2a18', 2.2, 3, 0.2, 0.4, 2, 4.84); k.box(M.matte, trim, 4, 0.3, 1.8, 0.4, 3.9, 5.4);
  R.add(k.build()); sign(R, '虎尾合同廳舍', 4.6, 0.8, 0.4, 4.6, 5.6, { bg: '#4a3526', fg: '#ffe9b8' }); return R;
}
function sugarFactory() {
  const k = new Kit(), R = new THREE.Group();
  k.box(M.matte, '#a39c8e', 28, 0.3, 22, 0, 0.15, 0); k.box(M.matte, '#b9b3a6', 17, 9, 12, -4.6, 4.8, -2); k.add(gable(17.6, 3.2, 13), M.metal, '#7d8a8d', -4.6, 9.3, -2); k.box(M.matte, '#a9684f', 10, 6, 14, 8.6, 3.3, -2); k.add(gable(10.6, 2.6, 15), M.metal, '#8a5a48', 8.6, 6.3, -2);
  k.cyl(M.matte, '#b5604a', 0.95, 1.7, 23, 9.4, 11.7, -7, 24); k.cyl(M.matte, '#e9e4d8', 1.12, 1.2, 2.4, 9.4, 21.4, -7, 24); k.cyl(M.matte, '#5b5b5b', 1.05, 1.05, 0.4, 9.4, 23.4, -7, 24);
  for (const x of [-10.4, -7.6]) { k.cyl(M.metal, '#c9ced0', 1.2, 1.2, 8, x, 4.3, 6.8, 20); k.add(new THREE.ConeGeometry(1.25, 1, 20), M.metal, '#aab1b4', x, 8.8, 6.8); }
  for (let i = 0; i < 7; i++) for (const y of [3, 6.6]) k.box(M.gloss, '#37505a', 1.5, 1.7, 0.2, -11.6 + i * 2.3, y, 4.06); for (const x of [6, 8.6, 11.2]) k.box(M.gloss, '#37505a', 1.4, 2, 0.2, x, 3.4, 5.06);
  k.beam(M.metal, '#b57a2c', new THREE.Vector3(-3, 1.4, 9.4), new THREE.Vector3(-3, 7.8, 3.6), 1.5, 0.6); k.box(M.metal, '#5d666a', 6, 0.3, 0.3, 2, 7.6, 4.4);
  R.add(k.build()); sign(R, '虎尾糖廠', 6, 1.4, -4.6, 8, 4.2, { bg: '#0d5f86', fg: '#ffffff' }); return R;
}
function ironBridge() { // 28 公尺一跨，橋面 Y=0
  const k = new Kit(), V = (x, y, z) => new THREE.Vector3(x, y, z), c = '#58717e', L = 14;
  k.box(M.matte, '#6b645a', 6.6, 0.3, 28, 0, -0.16, 0); for (const x of [-3.7, 3.7]) { k.beam(M.metal, c, V(x, 0.1, -L), V(x, 0.1, L), 0.32, 0.5); k.beam(M.metal, c, V(x, 6.8, -L + 3.5), V(x, 6.8, L - 3.5), 0.3, 0.42); for (let i = 0; i <= 6; i++) { const z = -L + 3.5 + i * 3.5; k.beam(M.metal, c, V(x, 0, z), V(x, 6.8, z), 0.18); if (i < 6) k.beam(M.metal, c, V(x, i % 2 ? 0.1 : 6.8, z), V(x, i % 2 ? 6.8 : 0.1, z + 3.5), 0.14); } for (const s of [-1, 1]) k.beam(M.metal, c, V(x, 0.1, s * L), V(x, 6.8, s * (L - 3.5)), 0.3); k.beam(M.metal, '#7c919c', V(x * 0.93, 1.05, -L), V(x * 0.93, 1.05, L), 0.08); }
  for (let i = 0; i <= 6; i += 1) k.beam(M.metal, c, V(-3.7, 6.8, -L + 3.5 + i * 3.5), V(3.7, 6.8, -L + 3.5 + i * 3.5), 0.18); for (const z of [-L + 0.8, L - 0.8]) { k.box(M.matte, '#a9a294', 6.4, 5.5, 1.5, 0, -3.1, z); }
  return k.build();
}
function hsrStation() {
  const k = new Kit(), R = new THREE.Group(); k.box(M.matte, '#c9c9c4', 34, 0.4, 20, 0, 0.2, 0); k.box(M.gloss, '#7fa3b5', 30, 6.4, 13, 0, 3.6, -1.5); for (let i = 0; i <= 15; i++) k.box(M.metal, '#eef1f2', 0.18, 6.6, 13.2, -15 + i * 2, 3.7, -1.5);
  k.box(M.matte, '#eceeed', 33, 0.7, 18, 0, 7.2, -0.6); for (let i = 0; i < 9; i++) { const a = i / 8 - 0.5; k.box(M.gloss, i % 2 ? '#f6f7f6' : '#e3e8ea', 34, 0.4, 2.5, 0, 12.6 - a * a * 14, a * 19.4, a * 1.45); } for (const x of [-15, -7.5, 0, 7.5, 15]) for (const z of [-7, 7]) k.cyl(M.metal, '#f2f3f2', 0.28, 0.34, 11, x, 5.6, z, 12);
  k.box(M.gloss, '#e4702a', 33.2, 0.36, 18.2, 0, 7.72, -0.6); k.box(M.glow, '#fff0c8', 28, 0.1, 0.4, 0, 6.8, 6); k.box(M.gloss, '#24343d', 7, 3.6, 0.2, 0, 2.2, 5.1);
  R.add(k.build()); sign(R, '高鐵雲林站', 11, 1.5, 0, 8.6, 8.6, { bg: '#ffffff', fg: '#d9601c' }); return R;
}

// ---------- 國道一號（備援版）----------
function etcGantry() {
  const R = new THREE.Group(), k = new Kit(), g = '#9aa4ad';
  for (const x of [-13.6, 13.6]) for (const z of [-1.5, 1.5]) { k.box(M.metal, g, 0.42, 8.2, 0.42, x, 4.1, z); k.box(M.matte, '#7d8288', 0.8, 0.5, 0.8, x, 0.25, z); }
  for (const x of [-13.6, 13.6]) for (const y of [2.2, 4.6, 7]) k.box(M.metal, g, 0.18, 0.18, 3, x, y, 0);
  for (const z of [-1.5, 1.5]) { for (const y of [6.5, 8]) k.box(M.metal, g, 27.6, 0.24, 0.24, 0, y, z); for (let i = 0; i < 14; i++) k.beam(M.metal, g, V(-13.6 + i * 1.94, i % 2 ? 8 : 6.5, z), V(-11.66 + i * 1.94, i % 2 ? 6.5 : 8, z), 0.12); }
  for (let i = 0; i < 15; i++) k.box(M.metal, g, 0.12, 0.12, 3, -13.6 + i * 1.94, 8, 0); k.box(M.matte, '#5c636b', 27, 0.06, 0.8, 0, 6.64, 0); R.add(k.build());
  const blue = lit('etc_blue', '#38a8ff', 2.6), amber = lit('etc_amber', '#ffb02e', 2.4), led = lit('led_board', '#0e2a18', 0.6), dark = new THREE.MeshStandardMaterial({ color: '#2a2f36', roughness: 0.5 });
  for (const x of [-9.5, -6, -2.5, 2.5, 6, 9.5]) for (const z of [-1.9, 1.9]) { slab(R, dark, 0.9, 0.5, 0.5, x, 6.2, z); slab(R, blue, 0.7, 0.09, 0.1, x, 5.98, z); slab(R, dark, 0.34, 0.34, 0.7, x + 1.2, 6.18, z); slab(R, amber, 0.18, 0.18, 0.06, x + 1.2, 6.18, z + Math.sign(z) * 0.37); }
  for (const s of [-1, 1]) { slab(R, led, 11.4, 1.5, 0.12, s * 6.4, 8.7, s * 1.7); }
  sign(R, '彰化 ‧ 西螺服務區', 10.8, 1.3, 6.4, 8.7, 1.8, { bg: '#0b6b3a', fg: '#ffffff', w: 1024, h: 124 }); sign(R, '虎尾 ‧ 斗南', 10.8, 1.3, -6.4, 8.7, -1.8, { bg: '#0b6b3a', fg: '#ffffff', w: 1024, h: 124, ry: Math.PI }); return R;
}
function serviceArea() {
  const R = new THREE.Group(), k = new Kit(), w = '#eef0ec';
  k.box(M.matte, '#b9b5aa', 32, 0.3, 20, 0, 0.15, 0); k.box(M.matte, w, 29, 5.6, 11, 0, 3.1, -3.4); k.box(M.gloss, '#294a5c', 26, 3.4, 0.2, 0, 2.2, 2.2); for (let i = 0; i <= 13; i++) k.box(M.metal, '#dfe4e6', 0.14, 3.6, 0.3, -13 + i * 2, 2.2, 2.26);
  k.box(M.matte, '#c8703a', 30.6, 0.5, 12.4, 0, 6.1, -3.4); k.box(M.matte, '#b25f2f', 17, 1.9, 7.4, 0, 7.2, -3.6); k.box(M.matte, '#d98549', 18.4, 0.4, 8.6, 0, 8.35, -3.6); k.box(M.metal, '#e6e9ea', 30, 0.32, 6.6, 0, 4.4, 5.4); for (const x of [-14, -7, 0, 7, 14]) k.cyl(M.metal, '#dfe3e5', 0.17, 0.17, 4.3, x, 2.2, 8.2, 12);
  for (const x of [-11, -5.5, 5.5, 11]) { k.box(M.matte, '#7c5b3d', 1.9, 0.1, 0.8, x, 0.78, 6.4); for (const q of [-0.8, 0.8]) k.box(M.matte, '#54606a', 0.1, 0.5, 0.7, x + q, 0.5, 6.4); } R.add(k.build());
  const hall = lit('hall_glow', '#ffe2a6', 1.3), glow = lit('sign_glow', '#34d6a0', 2); slab(R, hall, 25.6, 1.1, 0.08, 0, 3.4, 2.36); slab(R, hall, 28, 0.08, 0.3, 0, 4.2, 6.8); slab(R, glow, 30.2, 0.12, 0.14, 0, 4.62, 8.72);
  sign(R, '西螺服務區', 11, 1.7, 0, 5.5, 8.6, { bg: '#0c6b45', fg: '#ffffff', w: 1024, h: 158 }); for (const [t, x, c] of [['美食街', -11, '#b3391f'], ['農特產', 11, '#2f7a34']]) sign(R, t, 4, 0.9, x, 5.1, 8.6, { bg: c, fg: '#fff4d8', w: 512, h: 115 }); return R;
}
function semiTruck() {
  const R = new THREE.Group(), B = new THREE.Group(), k = new Kit(), P = '#1f63b5'; B.name = 'body';
  k.box(M.gloss, P, 2.4, 2, 2.1, 0, 2.1, 5.55); k.box(M.gloss, P, 2.3, 0.7, 1.9, 0, 3.35, 5.35, -0.12); k.box(M.gloss, '#16202b', 2.2, 0.95, 0.12, 0, 2.55, 6.6); for (const s of [-1, 1]) { k.box(M.gloss, '#16202b', 0.08, 0.8, 1.2, s * 1.2, 2.5, 5.75); k.box(M.metal, '#20252b', 0.16, 0.75, 0.3, s * 1.22, 2.55, 6.5); }
  k.box(M.metal, '#d5dade', 2.4, 0.5, 0.2, 0, 0.75, 6.64); k.box(M.matte, '#17191d', 1.7, 0.5, 0.1, 0, 1.4, 6.63); k.box(M.matte, '#24282e', 1.1, 0.4, 12.6, 0, 0.92, 0); k.box(M.matte, '#eceff0', 2.55, 2.55, 10.4, 0, 2.55, -1.5); k.box(M.matte, '#2a8a4c', 2.58, 0.5, 10.42, 0, 1.75, -1.5);
  for (let i = 0; i < 10; i++) for (const s of [-1, 1]) k.box(M.metal, '#c9ced2', 0.05, 2.5, 0.08, s * 1.29, 2.55, -6.4 + i * 1.09); for (const s of [-1, 1]) k.box(M.metal, '#8f979d', 0.1, 0.55, 3.6, s * 1.1, 0.75, 0.6); B.add(k.build());
  for (const s of [-1, 1]) { sign(B, '雲林農產直送', 6.4, 0.95, s * 1.31, 2.95, -1.5, { bg: '#eceff0', fg: '#1c6b3a', ry: s * Math.PI / 2, w: 1024, h: 152 }); slab(B, lit('headlight', '#fff3d6', 2.2), 0.5, 0.2, 0.06, s * 0.85, 1.05, 6.72); slab(B, lit('taillight', '#ff2a22', 1.6), 0.42, 0.18, 0.06, s * 0.95, 1.05, -6.72); const m = lit('marker_amber', '#ffae2a', 2.2); for (let i = 0; i < 5; i++) slab(B, m, 0.05, 0.09, 0.2, s * 1.3, 1.3, -6 + i * 2.2); slab(B, m, 0.24, 0.09, 0.06, s * 0.8, 3.72, 6.2); }
  R.add(B); for (const [n, sx, z] of [['wheel_fl', 1, 5.1], ['wheel_fr', -1, 5.1], ['wheel_ml', 1, 2.6], ['wheel_mr', -1, 2.6], ['wheel_rl', 1, -4.8], ['wheel_rr', -1, -4.8]]) { const g = new THREE.Group(), q = new Kit(), c = (mat, col, r, w, dx, dz) => q.add(new THREE.CylinderGeometry(r, r, w, 18).rotateZ(Math.PI / 2).translate(dx, 0, dz), mat, col); g.name = n; for (const dz of n[6] === 'r' ? [0, -1.15] : [0]) { c(M.matte, '#17181b', 0.5, 0.44, 0, dz); c(M.metal, '#c9ced6', 0.28, 0.03, sx * 0.23, dz); } g.add(q.build()); g.position.set(sx * 1.02, 0.5, z); R.add(g); } return R;
}
/** 押運裝甲車：白藍車身、車頂紅藍警示燈，輪子可單獨轉動 */
function armoredVan() {
  const R = new THREE.Group(), B = new THREE.Group(), k = new Kit(), P = '#e9edf0', D = '#16202b'; B.name = 'body';
  k.box(M.gloss, P, 2.14, 1.9, 4.1, 0, 1.62, -1.05); k.box(M.gloss, P, 2.06, 0.95, 1.3, 0, 1.05, 2.45); k.box(M.gloss, P, 2.06, 0.9, 1.1, 0, 2.02, 1.35); k.box(M.gloss, '#1b3f8f', 2.18, 0.34, 6.1, 0, 1.12, 0); k.box(M.matte, '#22262c', 2.1, 0.36, 6.2, 0, 0.6, 0); k.box(M.metal, '#5d646c', 2.3, 0.42, 0.24, 0, 0.62, 3.1); k.box(M.gloss, D, 1.8, 0.62, 0.1, 0, 2.06, 1.92, -0.14);
  for (const s of [-1, 1]) { k.box(M.gloss, D, 0.06, 0.5, 0.7, s * 1.04, 2.05, 1.35); k.box(M.gloss, D, 0.05, 0.26, 0.6, s * 1.08, 2.1, -0.9); k.box(M.metal, '#aab1b8', 0.04, 1.7, 0.98, s * 0.5, 1.6, -3.12); } k.box(M.metal, '#5d646c', 0.12, 0.34, 0.1, 0.12, 1.5, -3.16); k.box(M.matte, '#22262c', 1.5, 0.07, 0.36, 0, 2.6, 0.4); B.add(k.build());
  slab(B, lit('siren_red', '#ff2030', 0.5), 0.6, 0.16, 0.28, 0.4, 2.7, 0.4); slab(B, lit('siren_blue', '#2050ff', 0.5), 0.6, 0.16, 0.28, -0.4, 2.7, 0.4); const hl = lit('headlight', '#fff3d6', 2.2), tl = lit('taillight', '#ff2a22', 1.6); for (const s of [-1, 1]) { slab(B, hl, 0.4, 0.2, 0.06, s * 0.74, 1.1, 3.12); slab(B, tl, 0.18, 0.36, 0.05, s * 0.94, 1.0, -3.13); sign(B, '雲林押運', 2.4, 0.5, s * 1.09, 1.75, -1.1, { bg: '#e9edf0', fg: '#1b3f8f', ry: s * Math.PI / 2, w: 512, h: 108 }); }
  R.add(B); wheels(R, 0.44, 0.3, 0.88, 2.08, -1.75); return R;
}
/** 金庫戰利品：敞開的庫門、金條堆與鈔票箱，底部貼地 */
function vaultLoot() {
  const R = new THREE.Group(), k = new Kit(), S = '#7d868f', G = '#f0b72f'; k.box(M.metal, '#4c535b', 3.2, 0.06, 2.6, 0, 0.03, 0); k.box(M.metal, S, 2.5, 2.3, 0.4, -0.25, 1.2, -1.05); for (const s of [-1, 1]) k.box(M.metal, S, 0.3, 2.3, 0.6, -0.25 + s * 1.1, 1.2, -0.65); k.box(M.matte, '#14181f', 1.8, 1.8, 0.06, -0.25, 1.15, -0.82);
  const d = new THREE.CylinderGeometry(0.92, 0.92, 0.26, 28).rotateZ(Math.PI / 2).translate(1.36, 1.15, 0.2); k.add(d, M.metal, '#aeb6be'); for (let i = 0; i < 3; i++) k.box(M.metal, '#e4e8ec', 0.08, 1.1, 0.09, 1.2, 1.15, 0.2, (i * Math.PI) / 3);
  for (let y = 0; y < 4; y++) for (let i = 0; i < 4 - y; i++) for (const z of [0.1, 0.45]) k.box(M.gloss, G, 0.34, 0.13, 0.3, -1.1 + i * 0.38 + y * 0.19, 0.13 + y * 0.14, z); for (let i = 0; i < 6; i++) k.box(M.matte, i % 2 ? '#4f9a63' : '#79b98a', 0.36, 0.16, 0.22, 0.2 + (i % 3) * 0.05, 0.14 + (i % 3) * 0.17, 0.75 + (i > 2 ? 0.28 : 0));
  R.add(k.build()); slab(R, lit('vault_alarm', '#ff2a22', 2.4), 0.3, 0.14, 0.14, -0.25, 2.34, -0.86); slab(R, lit('keypad_glow', '#35f0b0', 2), 0.2, 0.26, 0.05, 0.86, 1.3, -0.33); return R;
}
export const FALLBACKS = {
  'heist_armored_van.glb': armoredVan, 'heist_vault_loot.glb': vaultLoot,
  'freeway_etc_gantry.glb': etcGantry, 'freeway_etc_gantry_south.glb': etcGantry, 'freeway_service_area.glb': serviceArea, 'freeway_semi_truck.glb': semiTruck,
  'huwei_puppet_museum.glb': puppetMuseum, 'huwei_joint_office.glb': jointOffice, 'huwei_sugar_factory.glb': sugarFactory, 'huwei_iron_bridge.glb': ironBridge, 'huwei_hsr_station.glb': hsrStation,
  'gta_sports_car.glb': sportsCar, 'gta_police_car.glb': policeCar, 'gta_palm_neon.glb': palm,
  'local_farmer_uncle.glb': farmer, 'local_market_auntie.glb': auntie, 'local_temple_elder.glb': elder, 'local_chief_warden.glb': warden, 'escape_roadblock.glb': roadblock,
  'xiluo_bridge_span.glb': bridge, 'fuxing_temple.glb': temple, 'old_street_house_a.glb': house('a'), 'old_street_house_b.glb': house('b'),
  'east_market.glb': market, 'soy_sauce_factory.glb': soy, 'butterfly_pavilion.glb': butterfly, 'player_scooter.glb': scooter,
};

/** 步行角色（手腳可擺動），高約 1.7 */
export function walker(o = {}) {
  const root = new THREE.Group(), k = new Kit(), skin = '#e3b48c', shirt = o.shirt || '#f2efe6', pants = o.pants || '#3d5575';
  k.box(M.matte, shirt, 0.44, 0.58, 0.26, 0, 1.12, 0); k.box(M.matte, o.pack || '#c94f34', 0.34, 0.42, 0.16, 0, 1.14, -0.2); k.sph(M.matte, skin, 0.14, 0, 1.56, 0); k.sph(M.matte, '#2b211c', 0.152, 0, 1.6, -0.025, 1, 0.9, 1); if (o.long) { k.sph(M.matte, '#2b211c', 0.13, 0, 1.44, -0.09, 1.05, 1.7, 0.7); k.box(M.matte, '#ff5fa8', 0.1, 0.05, 0.06, 0, 1.6, -0.17); } else k.box(M.matte, '#d8402c', 0.2, 0.03, 0.16, 0, 1.62, 0.15); k.box(M.matte, pants, 0.4, 0.16, 0.25, 0, 0.8, 0);
  root.add(k.build()); const limb = (x, y, c1, c2, len, w) => { const p = new THREE.Group(), q = new Kit(); q.box(M.matte, c1, w, len * 0.6, w, 0, -len * 0.3, 0); q.box(M.matte, c2, w * 0.86, len * 0.4, w * 0.86, 0, -len * 0.8, 0); p.add(q.build()); p.position.set(x, y, 0); root.add(p); return p; };
  root.userData.limbs = [limb(0.1, 0.78, pants, pants, 0.78, 0.15), limb(-0.1, 0.78, pants, pants, 0.78, 0.15), limb(0.27, 1.36, shirt, skin, 0.6, 0.11), limb(-0.27, 1.36, shirt, skin, 0.6, 0.11)];
  return root;
}
