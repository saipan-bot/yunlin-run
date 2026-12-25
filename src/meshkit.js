// 幾何小工具：把多個帶顏色的零件合併成單一網格
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _c = new THREE.Color();

export class Kit {
  constructor() { this.parts = new Map(); }
  /** mat: 材質；color: 頂點色 */
  add(geo, mat, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.applyMatrix4(_m.compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
    _c.set(color); const n = g.attributes.position.count, arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = _c.r; arr[i * 3 + 1] = _c.g; arr[i * 3 + 2] = _c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push(g); return this;
  }
  box(mat, color, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) { return this.add(new THREE.BoxGeometry(w, h, d), mat, color, x, y, z, rx, ry, rz); }
  cyl(mat, color, r0, r1, h, x, y, z, seg = 12, rx = 0, ry = 0, rz = 0) { return this.add(new THREE.CylinderGeometry(r0, r1, h, seg), mat, color, x, y, z, rx, ry, rz); }
  sph(mat, color, r, x, y, z, sx = 1, sy = 1, sz = 1, seg = 12) { return this.add(new THREE.SphereGeometry(r, seg, Math.max(6, seg * 0.7 | 0)), mat, color, x, y, z, 0, 0, 0, sx, sy, sz); }
  beam(mat, color, a, b, w, h = w) {
    const v = new THREE.Vector3().subVectors(b, a), len = v.length(), o = new THREE.Object3D();
    o.position.copy(a).addScaledVector(v, 0.5); o.lookAt(b); return this.add(new THREE.BoxGeometry(w, h, len), mat, color, o.position.x, o.position.y, o.position.z, o.rotation.x, o.rotation.y, o.rotation.z);
  }
  geometry(mat) { const gs = mat ? this.parts.get(mat) : [...this.parts.values()].flat(); return mergeGeometries(gs); }
  build() {
    const g = new THREE.Group();
    for (const [mat, gs] of this.parts) { const m = new THREE.Mesh(mergeGeometries(gs), mat); m.castShadow = m.receiveShadow = true; g.add(m); }
    return g;
  }
}
export const M = {
  matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }),
  gloss: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.15 }),
  metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.45 }),
  glow: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: 0xffa040, emissiveIntensity: 0.5 }),
  red: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: 0xff2a10, emissiveIntensity: 0.4 }),
};
/** 雙坡屋頂（脊沿 X） */
export function gable(w, h, d) {
  const x = w / 2, z = d / 2, p = [[-x, 0, z], [x, 0, z], [x, h, 0], [-x, h, 0], [-x, 0, -z], [x, 0, -z]];
  const f = [[0, 1, 2], [0, 2, 3], [5, 4, 3], [5, 3, 2], [1, 5, 2], [4, 0, 3], [4, 5, 1], [4, 1, 0]], a = [];
  for (const t of f) for (const i of t) a.push(...p[i]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.computeVertexNormals(); return g;
}
/** 燕尾翹脊屋頂：四坡曲面＋兩端上翹 */
export function swallowRoof(w, h, d, lift = 1.1) {
  const nx = 18, nz = 10, pos = [], idx = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const u = (i / nx) * 2 - 1, v = (j / nz) * 2 - 1, slope = 1 - Math.abs(v);
    pos.push((u * w) / 2, h * Math.pow(slope, 1.35) + lift * Math.pow(Math.abs(u), 4) * (0.45 + 0.75 * slope), (v * d) / 2);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, e = c + 1; idx.push(a, c, b, b, c, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
