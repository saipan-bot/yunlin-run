// 國道一號：依真實 S 彎中心線鋪設六線道，含中沙大橋、服務區、交流道、ETC 門架與車流
import * as THREE from 'three';
import { Colliders, DECK_H, FREEWAY, ICS, fwAt, TURN, fwOpen, fwPos, overAt, rng } from './geo.js';
import * as T from './textures.js';
import { Kit, M } from './meshkit.js';
import { signMaterial } from './fallbacks.js';
import { Ribbon } from './ribbon.js';

const LANES = [2.5, 6, 9.5], UP = new THREE.Vector3(0, 1, 0), RAIL_O = 13.1, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.9, ...o });
const mat4 = (x, y, z, rot = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, rot), typeof s === 'number' ? new THREE.Vector3(s, s, s) : s);
/** 國道座標 → 里程（公里牌與儀表用；依真實點位內插） */
export function kmAt(s) {
  const K = [[20, 226], [FREEWAY.etc[0], 228], [FREEWAY.sa, 229], [ICS[0].s, 230], [ICS[1].s, 235], [FREEWAY.etc[1], 236], [FREEWAY.len - 30, 240]]; let i = 0; while (i < K.length - 2 && s > K[i + 1][0]) i++;
  const [a, b] = [K[i], K[i + 1]]; return clamp(a[1] + ((b[1] - a[1]) * (s - a[0])) / (b[0] - a[0]), 226, 240);
}
const kmPos = (km) => { let a = 0, b = FREEWAY.len; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (kmAt(m) < km) a = m; else b = m; } return (a + b) / 2; };
/** 跨越橋上的點：o 離國道中心、t 離橋中心線 */
const overPos = (ic, o, t) => fwPos(ic.s + ic.k * o + t * Math.hypot(1, ic.k), o);

export class Freeway {
  constructor(world) {
    this.W = world; this.root = new THREE.Group(); world.root.add(this.root); this.r = rng(4419); this.struck = null; this.flash = []; this.last = new WeakMap(); this.events = {};
    this.gapsAt(); this.surface(); this.barriers(); this.overpass(); this.gantries(); this.service(); this.signs(); this.cars();
  }
  /** 匝道與服務區通道穿過護欄的缺口 */
  gapsAt() {
    this.gaps = { '-1': [], 1: [] };
    for (const r of this.W.map.roads) { if (!r.freeway || r.main || r.over) continue; for (let i = 0; i < r.pts.length - 1; i++) for (let k = 0; k < 6; k++) { const u = k / 6, f = fwAt(r.pts[i][0] + (r.pts[i + 1][0] - r.pts[i][0]) * u, r.pts[i][1] + (r.pts[i + 1][1] - r.pts[i][1]) * u); if (f && Math.abs(f.o) > 9.2 && Math.abs(f.o) < 17.2) this.gaps[f.o < 0 ? -1 : 1].push([f.s - 3.5, f.s + 3.5]); } }
    for (const k of [-1, 1]) { const l = this.gaps[k].sort((a, b) => a[0] - b[0]), out = []; for (const g of l) { const q = out[out.length - 1]; if (q && g[0] <= q[1] + 4) q[1] = Math.max(q[1], g[1]); else out.push([...g]); } this.gaps[k] = out; }
  }
  open(s, side) { return this.gaps[side].some((g) => s > g[0] && s < g[1]); }
  line(s0, s1, o, step = 5) { const n = Math.max(1, Math.ceil((s1 - s0) / step)), out = []; for (let i = 0; i <= n; i++) out.push(fwPos(s0 + ((s1 - s0) * i) / n, o).slice(0, 2)); return out; }
  /** 沿中心線擠出斷面 [[o, y], …] */
  extrude(prof, s0, s1, step, pos, ix, side = 1) {
    const n = Math.max(1, Math.ceil((s1 - s0) / step)), m = prof.length, base = pos.length / 3; for (let i = 0; i <= n; i++) { const s = s0 + ((s1 - s0) * i) / n; for (const [o, y] of prof) { const [x, z] = fwPos(s, o * side); pos.push(x, y, z); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const a = base + i * m + j, b = a + 1, c = a + m, d = c + 1; ix.push(a, b, c, b, d, c); }
  }
  solid(pos, ix, mat, shadow = true) { let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g = g.toNonIndexed(); g.computeVertexNormals(); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((g.attributes.position.count) * 2), 2)); mat.side = THREE.DoubleSide; const m = new THREE.Mesh(g, mat); m.castShadow = shadow; m.receiveShadow = true; this.root.add(m); return m; }
  inst(geo, mat, list, shadow = false) { const im = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)); list.forEach((m, i) => im.setMatrixAt(i, m)); im.count = list.length; im.castShadow = shadow; im.receiveShadow = true; im.computeBoundingSphere(); this.root.add(im); return im; }

  surface() {
    const [c, g] = T.canvas(1024, 512), W = 26.8, X = (o) => ((o + W / 2) / W) * 1024, r = rng(77); g.fillStyle = '#4b4d50'; g.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 15000; i++) { const v = 58 + r() * 40; g.fillStyle = `rgba(${v},${v},${v + 3},.5)`; g.fillRect(r() * 1024, r() * 512, 1 + r() * 2, 1 + r() * 2); }
    for (const l of LANES) for (const s of [-1, 1]) for (const q of [-0.8, 0.8]) { const x = X(s * l + q), d = g.createLinearGradient(x - 16, 0, x + 16, 0); d.addColorStop(0, 'rgba(25,26,28,0)'); d.addColorStop(0.5, 'rgba(25,26,28,.32)'); d.addColorStop(1, 'rgba(25,26,28,0)'); g.fillStyle = d; g.fillRect(x - 16, 0, 32, 512); }
    for (const s of [-1, 1]) { g.fillStyle = '#efede4'; g.fillRect(X(s * 11.3) - 3.5, 0, 7, 512); for (const q of [4.25, 7.75]) g.fillRect(X(s * q) - 3, 0, 6, 180); g.fillStyle = '#e9b72e'; g.fillRect(X(s * 0.98) - 3, 0, 6, 512); }
    const rib = new Ribbon(), len = FREEWAY.len; rib.strip(this.line(-6, len + 6, 0, 4), W / 2, W / 2, 0.045, 1); for (let i = 0; i < rib.uv.length; i += 2) { rib.uv[i] = 0.5 + rib.uv[i] / W; rib.uv[i + 1] /= 12; }
    const map = T.tex(c, { repeat: true }); map.anisotropy = 16; this.root.add(rib.mesh(std({ map }), 5));
    // 匝道、聯絡道與服務區鋪面
    const asp = new Ribbon(), white = new Ribbon(), curb = new Ribbon();
    for (const q of this.W.map.roads) { if (!q.freeway || q.main) continue; if (q.over) continue; asp.strip(q.pts, 3.1, 3.1, 0.034, 0.12); const cut = q.pts.filter((p) => { const f = fwAt(p[0], p[1]); return !f || Math.abs(f.o) > 12.6; }); if (cut.length > 1) for (const e of [-2.75, 2.75]) white.strip(cut, e + 0.07, 0.07 - e, 0.05); }
    for (const s of ['s', 'n']) {
      const p = FREEWAY.plaza[s], e = s === 's' ? -1 : 1, at = (d, o) => fwPos(p.s + d, e * o); curb.strip(this.line(p.s - 35, p.s + 35, e * 47, 6), 21.5, 21.5, 0.022, 0.12); asp.strip(this.line(p.s - 33, p.s + 33, e * 36, 6), 11, 11, 0.032, 0.12);
      const stall = (d, o, L) => { const a = at(d, o), b = at(d, o + L); white.strip([a.slice(0, 2), b.slice(0, 2)], 0.06, 0.06, 0.05); }; for (let d = -9; d <= 9; d += 3) stall(d, 37.4, 5.4); const big = e < 0 ? [-33, -17] : [17, 33]; for (const o of [38.4, 42.6]) for (const d of big) stall(d, o, 0.1); for (const o of [38.2, 42.8]) white.strip(this.line(p.s + big[0], p.s + big[1], e * o, 6), 0.06, 0.06, 0.05);
      for (let i = 0; i < 3; i++) { const [x, z, h] = at(-24 + i * 22, 30), f = h + (e > 0 ? Math.PI : 0); white.quad(x, z, Math.sin(f), Math.cos(f), 2.6, 0.22, 0.05); for (const q of [-1, 1]) white.quad(x + Math.sin(f) * 1.1 + Math.cos(f) * q * 0.32, z + Math.cos(f) * 1.1 - Math.sin(f) * q * 0.32, Math.sin(f - q * 0.7), Math.cos(f - q * 0.7), 1.1, 0.2, 0.05); }
    }
    this.root.add(curb.mesh(std({ map: T.concrete('#c4beb0') }), 1), asp.mesh(std({ map: T.asphalt() }), 3), white.mesh(std({ color: '#eceae2' }), 6));
  }

  barriers() {
    const L = FREEWAY.len, pos = [], ix = [], NJ = [[-0.8, 0], [-0.72, 0.09], [-0.36, 0.34], [-0.2, 0.95], [0.2, 0.95], [0.36, 0.34], [0.72, 0.09], [0.8, 0]]; const mid = (km) => { let a = 0, b = L; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (kmAt(m) < km) a = m; else b = m; } return a; }; FREEWAY.turns = [mid(227.2), mid(235.9)]; const [ta, tb] = FREEWAY.turns; for (const [a, b] of [[26, ta - TURN], [ta + TURN, tb - TURN], [tb + TURN, L - 26]]) this.extrude(NJ, a, b, 5, pos, ix); this.solid(pos, ix, std({ color: '#c3c0b7' }));
    const glare = []; for (let s = 30; s < L - 30; s += 2.6) { if (fwOpen(s)) continue; const [x, z, h] = fwPos(s, 0); glare.push(mat4(x, 1.32, z, h + 0.5)); } this.inst(new THREE.BoxGeometry(0.34, 0.74, 0.05), std({ color: '#2f7d55', roughness: 0.6 }), glare);
    // 河面上的主橋：橋板、胸牆與橋墩
    const bp = [], bi = [], pp = [], pi = [], piers = [], caps = []; const wet = (s) => FREEWAY.bridges.some((b) => s > b[1] && s < b[2]);
    for (const [, a, b] of FREEWAY.bridges) { this.extrude([[-13.9, 0.02], [-13.9, -1], [-8, -2.1], [8, -2.1], [13.9, -1], [13.9, 0.02]], a - 4, b + 4, 6, bp, bi); for (const e of [-1, 1]) this.extrude([[13, 0], [13.25, 0.95], [13.55, 0.95], [13.9, 0]], a, b, 6, pp, pi, e); for (let s = a + 12; s < b - 6; s += 30) { for (const o of [-8, 8]) { const [x, z, h] = fwPos(s, o); piers.push(mat4(x, -5, z, h)); } const [x, z, h] = fwPos(s, 0); caps.push(mat4(x, -2.5, z, h)); } }
    this.solid(bp, bi, std({ color: '#b3b0a7' })); this.solid(pp, pi, std({ color: '#d3d0c6' })); this.inst(new THREE.CylinderGeometry(1.15, 1.3, 7, 14), std({ color: '#a5a298' }), piers, true); this.inst(new THREE.BoxGeometry(21, 1.1, 2.6), std({ color: '#aeaba1' }), caps, true);
    // W 型護欄與紅白反光片
    const gp = [], gi = [], posts = [], red = [], wht = [], WB = [[0, 0.42], [0.09, 0.5], [0.02, 0.6], [0.09, 0.7], [0, 0.78]].map(([o, y]) => [RAIL_O + 0.12 - o, y]);
    for (const e of [-1, 1]) { let a = null; for (let s = 2; s <= L - 2; s += 2) { const ok = !this.open(s, e) && !wet(s); if (ok && a === null) a = s; if ((!ok || s >= L - 2.5) && a !== null) { if (s - a > 4) { this.extrude(WB, a, s - 2, 6, gp, gi, e); for (let q = a; q < s - 1; q += 4) { const [x, z, h] = fwPos(q, e * (RAIL_O + 0.2)); posts.push(mat4(x, 0.4, z, h)); if (((q - a) / 4) % 2 === 0) ((q / 8) | 0) % 2 ? red.push(mat4(x, 0.86, z, h)) : wht.push(mat4(x, 0.86, z, h)); } } a = null; } } }
    this.solid(gp, gi, std({ color: '#c6cdd1', roughness: 0.42, metalness: 0.5 })); this.inst(new THREE.BoxGeometry(0.1, 0.84, 0.14), std({ color: '#8d959a', metalness: 0.4 }), posts); const box = new THREE.BoxGeometry(0.16, 0.14, 0.1), rm = std({ color: '#d8261c', emissive: '#ff2618', emissiveIntensity: 0.3 }), wm = std({ color: '#ffffff', emissive: '#fff4d8', emissiveIntensity: 0.3 }); this.inst(box, rm, red); this.inst(box, wm, wht); this.W.nightMats.push([rm, 0.2, 1.7], [wm, 0.15, 1.2]);
  }
  /** 中央雙臂 LED 路燈（夜景材質共用全城路燈，所以在路燈之後才蓋） */
  lamps() {
    const pole = new Kit(), key = {}; pole.cyl(key, '#c3c9cd', 0.09, 0.15, 10, 0, 5.9, 0, 8); for (const s of [-1, 1]) { pole.beam(key, '#c3c9cd', new THREE.Vector3(0, 10.5, 0), new THREE.Vector3(s * 3.3, 10.95, 0), 0.1); pole.box(key, '#7e868b', 1.1, 0.1, 0.36, s * 3.5, 10.98, 0); }
    const head = new Kit(), hk = {}; for (const s of [-1, 1]) head.box(hk, '#ffffff', 0.95, 0.05, 0.28, s * 3.5, 10.9, 0); const pool = new Kit(), pk = {}; for (const s of [-1, 1]) pool.add(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), pk, '#ffffff', s * 6.4, 0.1, 0, 0, 0, 0, 7.4, 1, 13);
    const list = []; for (let s = 40; s < FREEWAY.len - 30; s += 34) { if (fwOpen(s) || ICS.some((o) => Math.abs(s - o.s) < 9) || FREEWAY.etc.some((e) => Math.abs(s - e) < 6)) continue; const [x, z, h] = fwPos(s, 0); list.push(mat4(x, 0, z, h)); for (const q of [-5, 5]) { const [a, b] = fwPos(s, q); this.W.lamps.push([a, 9.6, b]); } }
    this.inst(pole.geometry(key), M.metal, list, true); this.inst(head.geometry(hk), this.W.lampMat, list); const p = this.inst(pool.geometry(pk), this.W.poolMat, list); p.renderOrder = 6; this.lampN = list.length;
  }

  overpass() {
    const asp = new Ribbon(), line = new Ribbon(), conc = std({ color: '#bdb9ae' });
    for (const ic of ICS) {
      const os = []; for (let o = -ic.W; o <= ic.E + 0.01; o += (ic.W + ic.E) / 40) os.push(o); const H = (o) => overAt({ s: ic.s + ic.k * o, o }, ic).h, yf = (up) => (x, z) => { const f = fwAt(x, z); return H(f.o) + up; }, c = os.map((o) => overPos(ic, o, 0).slice(0, 2));
      asp.strip(c, 4.5, 4.5, yf(0.05), 0.12); line.strip(c, 0.2, -0.08, yf(0.075)); line.strip(c, -0.08, 0.2, yf(0.075));
      const pos = [], ix = [], quad = (a, b, d, e) => { const k = pos.length / 3; pos.push(...a, ...b, ...d, ...e); ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }, P = (o, t, y) => { const [x, z] = overPos(ic, o, t); return [x, y, z]; };
      for (let i = 0; i < os.length - 1; i++) { const a = os[i], b = os[i + 1], ya = H(a), yb = H(b), on = Math.min(Math.abs(a), Math.abs(b)) < 14.6; if (Math.max(ya, yb) < 0.02) continue;
        for (const e of [-1, 1]) { const y0 = on ? DECK_H - 1 : -0.3; quad(P(a, e * 4.95, y0), P(b, e * 4.95, y0), P(a, e * 4.95, ya + 0.85), P(b, e * 4.95, yb + 0.85)); quad(P(a, e * 4.95, ya + 0.85), P(b, e * 4.95, yb + 0.85), P(a, e * 4.55, ya + 0.85), P(b, e * 4.55, yb + 0.85)); quad(P(a, e * 4.55, ya + 0.85), P(b, e * 4.55, yb + 0.85), P(a, e * 4.55, ya), P(b, e * 4.55, yb)); }
        if (on) quad(P(a, -4.95, DECK_H - 1), P(b, -4.95, DECK_H - 1), P(a, 4.95, DECK_H - 1), P(b, 4.95, DECK_H - 1)); }
      for (const o of [-14.8, 14.8]) quad(P(o, -4.95, -0.3), P(o, 4.95, -0.3), P(o, -4.95, DECK_H - 0.1), P(o, 4.95, DECK_H - 0.1)); this.solid(pos, ix, conc);
      const k = new Kit(); for (const t of [-3, 3]) { const [x, z] = overPos(ic, 0, t); k.cyl(M.matte, '#aaa69b', 0.6, 0.6, DECK_H - 0.9, x, (DECK_H - 0.9) / 2, z, 14); } const [x, z, h] = overPos(ic, 0, 0); k.box(M.matte, '#aaa69b', 1.4, 0.7, 9, x, DECK_H - 1.3, z, 0, h - Math.atan(ic.k), 0); this.root.add(k.build());
    }
    this.root.add(asp.mesh(std({ map: T.asphalt() }), 4), line.mesh(std({ color: '#e8b62c' }), 5));
  }

  gantries() {
    this.gantry = FREEWAY.etc.map((s, i) => { const g = this.W.models.clone(i ? 'freeway_etc_gantry_south.glb' : 'freeway_etc_gantry.glb'), [x, z, h] = fwPos(s, 0); g.position.set(x, 0.02, z); g.rotation.y = h; this.root.add(g); const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow('rgba(255,255,255,1)', 'rgba(210,230,255,0)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, toneMapped: false })); f.scale.setScalar(26); f.position.set(x, 6.3, z); f.visible = false; this.root.add(f); this.flash.push(f); return g; });
  }
  shoot(i) { this.flash[i].material.opacity = 1; this.flash[i].visible = true; }

  service() {
    const W = this.W; this.plazas = [];
    for (const s of ['s', 'n']) {
      const p = FREEWAY.plaza[s], e = s === 's' ? -1 : 1, [x, z, h] = fwPos(p.s, p.o), rot = h - (e * Math.PI) / 2, o = W.models.clone('freeway_service_area.glb'); o.position.set(x, 0.02, z); o.rotation.y = rot; this.root.add(o); this.plazas.push(o); W.colliders.add(Colliders.box(x - Math.sin(rot) * 2.6, z - Math.cos(rot) * 2.6, 29.6, 13, rot, 8.5));
      const [cx, cz, ch] = fwPos(p.s - e * 14, e * 40), k = new Kit(); for (const a of [-4.4, 4.4]) for (const b of [-4.4, 4.4]) { k.box(M.metal, '#e4e8ea', 0.34, 4.8, 0.34, a, 2.4, b); const px = cx + Math.cos(ch) * a + Math.sin(ch) * b, pz = cz - Math.sin(ch) * a + Math.cos(ch) * b; W.colliders.add(Colliders.box(px, pz, 0.4, 0.4, ch, 5)); }
      k.box(M.matte, '#f3f4f1', 10.4, 0.55, 10.4, 0, 5, 0); k.box(M.matte, '#0c7a50', 10.5, 0.24, 10.5, 0, 4.92, 0); k.box(M.glow, '#fff2cc', 7, 0.06, 0.4, 0, 4.7, -2); k.box(M.glow, '#fff2cc', 7, 0.06, 0.4, 0, 4.7, 2); const g = k.build(); g.position.set(cx, 0.03, cz); g.rotation.y = ch; this.root.add(g);
      const m = signMaterial('⚡ 國道補給站', { bg: '#0c5f45', fg: '#8ff5ff' }); for (const q of [0, Math.PI]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 0.95), m); b.position.set(cx + Math.sin(ch + q) * 5.3, 5.02, cz + Math.cos(ch + q) * 5.3); b.rotation.y = ch + q; this.root.add(b); } W.nightMats.push([m, 0.3, 1.1]);
      const t = new Kit(); t.box(M.metal, '#dfe4e6', 0.5, 11, 0.5, 0, 5.5, 0); const [tx, tz, th] = fwPos(p.s + (e < 0 ? -36 : 36), e * 24); const tw = t.build(); tw.position.set(tx, 0, tz); this.root.add(tw); const sm = signMaterial('西螺服務區', { bg: '#0b6b3a', fg: '#ffffff' }), sb = new THREE.Mesh(new THREE.BoxGeometry(7, 1.8, 0.24), sm); sb.position.set(tx, 10.4, tz); sb.rotation.y = th; this.root.add(sb); W.nightMats.push([sm, 0.25, 1]); W.colliders.add(Colliders.box(tx, tz, 0.6, 0.6, 0, 11));
      for (let i = 0; i < 6; i++) { const [lx, lz] = fwPos(p.s - 28 + i * 11, e * 45.6); W.lamps.push([lx, 5, lz]); }
    }
  }

  /** 綠底白字指標；way 1＝給南下車看，-1＝給北上車看 */
  board(s, o, way, text, w = 8, h = 1.7, over = true) {
    const [x, z, hd] = fwPos(s, o), rot = hd + (way > 0 ? Math.PI : 0), m = signMaterial(text, { bg: '#0b6b3a', fg: '#ffffff', w: Math.round(150 * w / h), h: 150, size: 84 }), b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.14), [M.metal, M.metal, M.metal, M.metal, m, M.metal]); b.position.set(x, over ? 7 : 3.6, z); b.rotation.y = rot; this.root.add(b); this.W.nightMats.push([m, 0.22, 0.95]);
    const k = new Kit(), e = Math.sign(o), [px, pz] = fwPos(s, over ? e * 14 : o); k.cyl(M.metal, '#aab2b8', 0.16, 0.2, over ? 7.6 : 3.4, px, over ? 3.8 : 1.7, pz, 10); if (over) k.beam(M.metal, '#aab2b8', new THREE.Vector3(px, 7.2, pz), new THREE.Vector3(x, 7.2, z), 0.2); const g = k.build(); this.root.add(g); g.position.y = 0;
  }
  signs() {
    const [A, B] = ICS, sa = FREEWAY.sa, S = (s, t, w) => this.board(s, -8, 1, t, w), N = (s, t, w) => this.board(s, 8, -1, t, w);
    S(FREEWAY.bridges[0][2] + 24, '國道一號　往 虎尾 ‧ 斗南', 9); S(sa - 104, '229　西螺服務區　↗', 8); S(A.s - A.a - 6, '230　西螺 ‧ 台 1 線　出口 ↗', 10); S(B.s - B.a - 8, '235　虎尾 ‧ 縣道 145 乙　出口 ↗', 10.5); S(FREEWAY.bridges[1][1] - 30, '往斗南交流道 240K', 8);
    N(FREEWAY.bridges[1][1] - 60, '國道一號　往 西螺 ‧ 彰化', 9); N(B.s + B.b + 10, '235　虎尾 ‧ 高鐵雲林站　出口 ↗', 10.5); N(A.s + A.b + 6, '230　西螺 ‧ 台 1 線　出口 ↗', 10); N(sa + 100, '229　西螺服務區　↗', 8); N(FREEWAY.bridges[0][2] + 30, '中沙大橋　往彰化縣溪州鄉', 9);
    const mats = {}, plate = new THREE.PlaneGeometry(1.5, 0.72), post = []; for (let km = 226; km <= 240; km++) { const s = clamp(kmPos(km), 30, FREEWAY.len - 34) + 4, m = (mats[km] = signMaterial(`${km}K`, { bg: '#0b6b3a', fg: '#ffffff', w: 256, h: 122, size: 84 })); this.W.nightMats.push([m, 0.25, 1]); for (const e of [-1, 1]) { const [x, z, h] = fwPos(s, e * 13.75); const b = new THREE.Mesh(plate, m); b.position.set(x, 1.95, z); b.rotation.y = h + (e < 0 ? Math.PI : 0); this.root.add(b); post.push(mat4(x - Math.sin(b.rotation.y) * 0.06, 1, z - Math.cos(b.rotation.y) * 0.06, h)); } }
    this.inst(new THREE.BoxGeometry(0.09, 2, 0.09), std({ color: '#9aa3a8', metalness: 0.4 }), post); const [a, , ] = FREEWAY.bridges; this.board(a[2] + 6, -14.4, 1, '濁水溪', 3, 1, false); this.board(a[1] - 6, 14.4, -1, '濁水溪', 3, 1, false); this.board(a[1] - 14, -14.4, 1, '中沙大橋', 3.4, 1, false);
  }
  /** 競速用拱門 */
  arch(s, text, color) {
    const g = new THREE.Group(), [x, z, h] = fwPos(s, -6.4), m = signMaterial(text, { bg: '#141a24', fg: color, w: 1024, h: 150, size: 96 }), k = new Kit(); m.emissiveIntensity = 1; for (const q of [-6.3, 5.4]) k.box(M.metal, '#2a313b', 0.5, 7.4, 0.5, q, 3.7, 0); k.box(M.metal, '#2a313b', 12.2, 0.4, 0.5, -0.45, 7.5, 0); g.add(k.build());
    for (const q of [0, Math.PI]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 1.55), m); b.position.set(-0.45, 6.4, q ? -0.2 : 0.2); b.rotation.y = q; g.add(b); } const tube = new THREE.MeshBasicMaterial({ color, toneMapped: false }); for (const q of [-5.95, 5.05]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.12, 7, 0.12), tube); b.position.set(q, 3.6, 0); g.add(b); }
    const c = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 2.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: checker(), transparent: true, opacity: 0.9, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -18 })); c.position.set(-0.45, 0.07, 0); g.add(c); g.position.set(x, 0, z); g.rotation.y = h; g.visible = false; this.root.add(g); return g;
  }

  // ---------- AI 車流 ----------
  cars() {
    this.agents = []; this.im = null; const N = 26, H = 7, r = this.r; for (let i = 0; i < N + H; i++) { const big = i >= N, way = i % 2 ? 1 : -1, lane = big ? 2 : (r() * 3) | 0; this.agents.push({ fw: true, big, way, home: way, lane, o: 0, s: 30 + ((i * 0.618) % 1) * (FREEWAY.len - 60), v: 34, vmax: big ? 33 + r() * 3 : 35 + r() * 10 + (2 - lane) * 1.5, wait: 0, i: big ? i - N : i, len: big ? 6.9 : 2.1, wid: big ? 1.35 : 0.95 }); const a = this.agents[i]; a.o = -way * LANES[lane]; this.put(a); } this.N = N; this.H = H;
  }
  put(a) { const [x, z, h] = fwPos(a.s, a.o); a.x = x; a.z = z; a.h = a.way > 0 ? h : h + Math.PI; }
  mount(traffic, truck) { // 車體共用市區車流的幾何
    const { car, mat } = traffic.parts, pal = ['#f2f2ef', '#c9ccd0', '#2c3036', '#a5281f', '#2d568c', '#e2e4e6', '#5f8f82', '#8a8f95'], c = new THREE.Color(), mk = (g, m, n, sh) => { const im = new THREE.InstancedMesh(g, m, n); im.frustumCulled = false; im.castShadow = !!sh; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.root.add(im); return im; };
    this.im = [mk(car[0], mat, this.N, 1), mk(car[1], mat, this.N), mk(car[2], traffic.lightMat, this.N)]; for (const a of this.agents) if (!a.big) { a.color = c.set(pal[(this.r() * pal.length) | 0]).clone(); this.im[0].setColorAt(a.i, a.color); }
    this.big = []; truck.updateMatrixWorld(true); const inv = truck.matrixWorld.clone().invert(); truck.traverse((o) => { if (o.isMesh) this.big.push({ im: mk(o.geometry, o.material, this.H, 1), base: inv.clone().multiply(o.matrixWorld) }); });
  }
  /** 車隊追逐：後方車流靠路肩讓道，玩家看不到的直接調到對向 */
  yields(a, foc) {
    const Q = this.quiet; if (!Q || a.way !== Q.w) return false; const d = (Q.s - a.s) * Q.w; if (d < -34 || d > 230) return false; if (foc.some((p) => Math.abs(p.s - a.s) < 100)) return true; a.way = -a.way; a.o = -a.way * LANES[a.lane]; this.recycle(a, foc); return false;
  }
  recycle(a, foc) {
    if (!this.quiet && a.way !== a.home) { a.way = a.home; a.o = -a.way * LANES[a.lane]; }
    const p = foc[(this.r() * foc.length) | 0], side = this.r() < 0.5 ? -1 : 1; for (let k = 0; k < 8; k++) { const s = p.s + side * (150 + this.r() * 120) * (k > 4 ? -1 : 1); if (s < 24 || s > FREEWAY.len - 24) continue; if (this.agents.some((b) => b !== a && b.way === a.way && Math.abs(b.s - s) < 26 && Math.abs(b.o - a.o) < 2)) continue; a.s = s; a.v = a.vmax * 0.9; a.wait = 0; if (a.color && this.im) { a.o = -a.way * LANES[a.lane]; } this.put(a); return; } a.s = clamp(a.s, 24, FREEWAY.len - 24);
  }
  /** players：[{x, z, speed}]；obst：會擋路的車 */
  update(dt, t, players, obst) {
    for (const f of this.flash) if (f.visible) { f.material.opacity *= Math.exp(-dt * 7); if (f.material.opacity < 0.02) f.visible = false; }
    const foc = []; for (const p of players) { const f = fwAt(p.x, p.z); if (f) foc.push(f); } this.active = foc.length > 0; if (!this.active) return;
    const obs = []; for (const v of obst) { const f = fwAt(v.x, v.z); if (f && Math.abs(f.o) < 13 && (v.y ?? 0) < 3) obs.push([f.s, f.o, v.speed || 0, v.half || 2.3]); }
    for (const a of this.agents) {
      let gap = 1e9, vl = 0; for (const b of this.agents) if (b !== a && b.way === a.way && Math.abs(b.o - a.o) < 1.9) { const d = (b.s - a.s) * a.way - b.len - a.len; if (d > -3 && d < gap) { gap = d; vl = b.v; } }
      for (const q of obs) if (Math.abs(q[1] - a.o) < 2) { const d = (q[0] - a.s) * a.way - q[3] - a.len; if (d > -1 && d < gap) { gap = d; vl = Math.max(0, Math.abs(q[2])); } }
      let want = a.vmax; if (gap < 34) want = gap < 3.4 ? 0 : Math.min(want, vl + (gap - 3.4) * 0.9); a.v += clamp(want - a.v, -34 * dt, 7 * dt); a.wait = gap < 16 && vl < a.vmax - 3 ? a.wait + dt : 0;
      if (a.wait > 0.8 && !a.big) { const opt = [a.lane - 1, a.lane + 1].filter((l) => l >= 0 && l < 3 && ![...this.agents.filter((b) => b !== a && b.way === a.way).map((b) => [b.s, b.o]), ...obs].some((q) => Math.abs(q[1] + a.way * LANES[l]) < 2 && Math.abs(q[0] - a.s) < 13)); a.wait = opt.length ? -2 : 0; if (opt.length) a.lane = opt[(this.r() * opt.length) | 0]; }
      const to = -a.way * (this.yields(a, foc) ? 11.4 : LANES[a.lane]); a.o += clamp(to - a.o, -2.2 * dt, 2.2 * dt) * Math.min(1, a.v / 8); a.s += a.v * a.way * dt; if (a.s < 22 || a.s > FREEWAY.len - 22 || foc.every((p) => Math.abs(p.s - a.s) > 290)) this.recycle(a, foc); this.put(a);
    }
    if (!this.im) return; const m = this._m ||= new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), n = new THREE.Matrix4(); for (const a of this.agents) { m.compose(p.set(a.x, 0.05, a.z), q.setFromAxisAngle(UP, a.h), one); if (a.big) for (const b of this.big) b.im.setMatrixAt(a.i, n.multiplyMatrices(m, b.base)); else for (const im of this.im) im.setMatrixAt(a.i, m); }
    for (const im of this.im) im.instanceMatrix.needsUpdate = true; for (const b of this.big) b.im.instanceMatrix.needsUpdate = true;
  }
  /** ETC 門架：回傳這一格通過的門架編號（沒有就是 -1） */
  gate(P) {
    const f = fwAt(P.pos.x, P.pos.z), was = this.last.get(P); if (!f || Math.abs(f.o) > 14) { this.last.delete(P); return -1; } this.last.set(P, f.s); if (was === undefined || Math.abs(was - f.s) > 12) return -1; return FREEWAY.etc.findIndex((s) => (was - s) * (f.s - s) <= 0 && was !== f.s);
  }

  // ---------- 碰撞 ----------
  block(q, r) {
    const f = fwAt(q.x, q.z); this.struck = this.hitA = null; if (!f) return null; let hit = null; const a = Math.abs(f.o), y = q.y ?? 0, push = (ds, dn) => { q.x += f.tx * ds + f.tz * dn; q.z += f.tz * ds - f.tx * dn; const l = Math.hypot(ds, dn) || 1; hit = [(f.tx * ds + f.tz * dn) / l, (f.tz * ds - f.tx * dn) / l]; this.struck = 'wall'; };
    if (a < 64) for (const ic of ICS) {
      const c = overAt(f, ic), at = Math.abs(c.t); if (at > 5.6 + r || c.h < 0.5) continue; const K = Math.hypot(1, ic.k), sg = Math.sign(c.t) || 1, mv = (d) => push((sg * d) / K, (-sg * ic.k * d) / K);
      if (y > c.h - 1.1 && (a >= 14.5 || y > 3)) { if (at > 4.5 - r) mv(4.5 - r - at); return hit; } if (a > 14.4 && y < c.h - 1) { mv(5.55 + r - at); return hit; } if (a > 14.8 - r && a < 14.8 && y < 3) push(0, Math.sign(f.o) * (14.8 - r - a));
    }
    if (y < 3 && y > -2 && f.s > -8 && f.s < FREEWAY.len + 8) {
      const e = f.o < 0 ? -1 : 1; if (a < 0.8 + r && !fwOpen(f.s)) push(0, e * (0.8 + r - a)); else if (Math.abs(a - RAIL_O) < r + 0.15 && !this.open(f.s, e)) push(0, e * (a < RAIL_O ? RAIL_O - 0.15 - r - a : RAIL_O + 0.15 + r - a));
      if (this.active && a < 14) for (const b of this.agents) { const dx = q.x - b.x, dz = q.z - b.z; if (dx * dx + dz * dz > 90) continue; const sn = Math.sin(b.h), cs = Math.cos(b.h), lz = dx * sn + dz * cs, lx = dx * cs - dz * sn, oz = b.len + r * 0.7 - Math.abs(lz), ox = b.wid + r * 0.8 - Math.abs(lx); if (oz <= 0 || ox <= 0) continue; this.hitA = { fw: true, a: b, v: b.v }; if (ox < oz) { const s = Math.sign(lx) || 1; q.x += cs * s * ox; q.z -= sn * s * ox; hit = [cs * s, -sn * s]; } else { const s = Math.sign(lz) || 1; q.x += sn * s * oz; q.z += cs * s * oz; hit = [sn * s, cs * s]; if (s < 0) b.v = Math.min(b.vmax * 1.1, b.v + 3); else b.v *= 0.7; } this.struck = b.big ? 'truck' : 'car'; }
    }
    return hit;
  }
  /** 可劫持的國道車：慢下來的，或和玩家速度接近的 */
  near(P, R) { if (!this.active || P.pos.y > 3) return null; let best = null; const v = P.riding ? P.speed : 0; for (const a of this.agents) { if (a.v > 9 && Math.abs(a.v - Math.abs(v)) > 12) continue; const dx = P.pos.x - a.x, dz = P.pos.z - a.z, s = Math.sin(a.h), c = Math.cos(a.h), k = clamp(dx * s + dz * c, -a.len, a.len), d = Math.hypot(dx - s * k, dz - c * k) - 0.8; if (d < R && (!best || d < best.d)) best = { d, type: a.big ? 'truck' : 'sedan', fw: true, a }; } return best; }
  take({ a }) { const out = { type: a.big ? 'truck' : 'sedan', x: a.x, z: a.z, h: a.h, v: a.v, color: a.color }, f = { s: a.s }; a.s += 1e4; this.recycle(a, [f]); return out; }
}
let _ck; function checker() { if (_ck) return _ck; const [c, g] = T.canvas(256, 64); g.fillStyle = '#f7f7f2'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#15171b'; for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) g.fillRect(i * 16, j * 16, 16, 16); return (_ck = T.tex(c)); }
