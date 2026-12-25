// 道路、標線與鋪面用的帶狀網格
import * as THREE from 'three';

/** 道路帶狀網格 */
export class Ribbon {
  constructor() { this.p = []; this.uv = []; this.ix = []; }
  strip(pts, l, r, y, uvs = 0.16) { // l / r：相對行進方向 +n 與 -n 的偏移
    let d = 0; const base = this.p.length / 3, yOf = typeof y === 'function' ? y : () => y;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], c = pts[i], b = pts[Math.min(pts.length - 1, i + 1)];
      if (i) d += Math.hypot(c[0] - a[0], c[1] - a[1]);
      let d1 = [c[0] - a[0], c[1] - a[1]], d2 = [b[0] - c[0], b[1] - c[1]]; const n1 = Math.hypot(...d1), n2 = Math.hypot(...d2);
      d1 = n1 ? [d1[0] / n1, d1[1] / n1] : [d2[0] / n2, d2[1] / n2]; d2 = n2 ? [d2[0] / n2, d2[1] / n2] : d1;
      let nx = d1[1] + d2[1], nz = -(d1[0] + d2[0]); const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
      const mit = Math.min(1.6, 1 / Math.max(0.5, nx * d1[1] - nz * d1[0]));
      this.p.push(c[0] + nx * l * mit, yOf(c[0], c[1]), c[1] + nz * l * mit, c[0] - nx * r * mit, yOf(c[0], c[1]), c[1] - nz * r * mit);
      this.uv.push(l * uvs, d * uvs, -r * uvs, d * uvs);
      if (i) { const k = base + (i - 1) * 2; this.ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
  }
  disc(x, z, r, y, uvs = 0.16, seg = 14) {
    const b = this.p.length / 3; this.p.push(x, y, z); this.uv.push(x * uvs, z * uvs);
    for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; this.p.push(px, y, pz); this.uv.push(px * uvs, pz * uvs); if (i) this.ix.push(b, b + i + 1, b + i); }
  }
  /** 以中心、方向放一塊矩形標線 */
  quad(x, z, ux, uz, len, w, y) { const h = len / 2; this.strip([[x - ux * h, z - uz * h], [x + ux * h, z + uz * h]], w / 2, w / 2, y); }
  mesh(mat, order = 0) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    const n = new Float32Array(this.p.length); for (let i = 1; i < n.length; i += 3) n[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setIndex(this.ix);
    mat.polygonOffset = true; mat.polygonOffsetFactor = -order; mat.polygonOffsetUnits = -order * 2;
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.renderOrder = order; return m;
  }
}
