// 街上的汽車、機車與行人：沿真實路網靠右行駛
import * as THREE from 'three';
import { rng } from './geo.js';
import { Kit, M } from './meshkit.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export class Traffic {
  constructor(world, map) {
    this.map = map; this.r = rng(909); this.groups = []; this.world = world;
    this.nodes = [...map.nodes.values()].filter((n) => this.inside(n) && n.edges.some((e) => this.okEdge(e)));
    const key = {}, fix = {}, car = new Kit(); car.box(key, '#ffffff', 1.6, 0.55, 3.7, 0, 0.58, 0); car.box(key, '#ffffff', 1.44, 0.5, 1.9, 0, 1.08, -0.2); car.box(fix, '#1d2a33', 1.47, 0.36, 1.7, 0, 1.07, -0.2); car.box(fix, '#1d2a33', 1.3, 0.38, 1.94, 0, 1.06, -0.2); for (const x of [-0.72, 0.72]) for (const z of [-1.15, 1.15]) car.cyl(fix, '#191919', 0.31, 0.31, 0.22, x, 0.31, z, 12, 0, 0, Math.PI / 2);
    const mc = new Kit(); for (const z of [-0.6, 0.65]) mc.cyl(fix, '#1c1c1c', 0.25, 0.25, 0.12, 0, 0.25, z, 10, 0, 0, Math.PI / 2); mc.box(key, '#ffffff', 0.34, 0.4, 0.85, 0, 0.58, -0.32); mc.box(key, '#ffffff', 0.36, 0.6, 0.12, 0, 0.64, 0.45, -0.25); mc.box(key, '#ffffff', 0.32, 0.1, 0.6, 0, 0.32, 0.12); mc.box(fix, '#222222', 0.6, 0.05, 0.06, 0, 1.02, 0.42); mc.box(fix, '#46566b', 0.36, 0.5, 0.26, 0, 1.08, -0.3, 0.1); mc.sph(fix, '#f4f1ea', 0.16, 0, 1.47, -0.26, 1, 1, 1, 9); for (const s of [-1, 1]) { mc.box(fix, '#2c3340', 0.13, 0.14, 0.5, s * 0.15, 0.82, -0.06); mc.box(fix, '#46566b', 0.09, 0.1, 0.6, s * 0.24, 1.14, 0.08, 0.2); }
    const ped = new Kit(); ped.box(key, '#ffffff', 0.4, 0.58, 0.24, 0, 1.1, 0); ped.sph(fix, '#dcae88', 0.14, 0, 1.54, 0, 1, 1, 1, 8); ped.sph(fix, '#29211d', 0.15, 0, 1.59, -0.03, 1, 0.8, 1, 8); for (const s of [-1, 1]) { ped.box(fix, '#39445a', 0.14, 0.8, 0.16, s * 0.1, 0.4, s * 0.09, s * 0.18); ped.box(fix, '#dcae88', 0.09, 0.55, 0.1, s * 0.26, 1.08, -s * 0.05, -s * 0.2); }
    const lights = (w, y, z, back) => { const k = {}, q = new Kit(); for (const s of [-1, 1]) { q.box(k, '#fff1c9', w, 0.13, 0.06, s * (w > 0.2 ? 0.55 : 0.0), y, z); q.box(k, '#ff2a16', w, 0.11, 0.06, s * (w > 0.2 ? 0.55 : 0.0), y, back); } return q.geometry(k); };
    this.lightMat = new THREE.MeshBasicMaterial({ vertexColors: true });
    const pal = ['#f2f2ef', '#c9ccd0', '#2c3036', '#a5281f', '#2d568c', '#d9b13b', '#5f8f82'], cloth = ['#e4574a', '#3f7fbf', '#f1c453', '#5fa777', '#f4f1ea', '#8b6bb1', '#e58f42'];
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.1 });
    this.spawn(30, [car.geometry(key), car.geometry(fix)], mat, pal, { kind: 'car', v: 8.5, off: 0.5, rad: 1.35, light: lights(0.34, 0.66, 1.86, -1.86) });
    this.spawn(28, [mc.geometry(key), mc.geometry(fix)], mat, pal, { kind: 'moto', v: 10.5, off: 0.72, rad: 0.6, light: lights(0.15, 0.78, 0.56, -0.8) });
    this.parts = { car: [car.geometry(key), car.geometry(fix), lights(0.34, 0.66, 1.86, -1.86)], mat };
    this.spawn(64, [ped.geometry(key), ped.geometry(fix)], M.matte, cloth, { kind: 'ped', v: 1.35, off: 0, rad: 0.3 });
  }
  inside(n) { return n.x > -405 && n.x < 370 && n.z > -300 && n.z < 1285; }
  okEdge(e) { return e.road.cls !== 'service' && !e.road.decorative && !e.road.bridge && !e.road.freeway; }
  spawn(n, geo, mat, colors, o) {
    const [im, fx] = geo.map((q) => { const m = new THREE.InstancedMesh(q, mat, n); m.castShadow = true; m.frustumCulled = false; this.world.root.add(m); return m; }); let li = null; if (o.light) { li = new THREE.InstancedMesh(o.light, this.lightMat, n); li.frustumCulled = false; this.world.root.add(li); }
    const agents = [], c = new THREE.Color(), oldN = this.nodes.filter((q) => q.edges.some((e) => e.road.oldStreet));
    for (let i = 0; i < n; i++) { const pool = o.kind === 'ped' && i < n * 0.55 ? oldN : this.nodes, node = pool[(this.r() * pool.length) | 0]; const a = { node, prev: null, side: this.r() < 0.5 ? -1 : 1, s: 0, v: 0, vmax: o.v * (0.75 + this.r() * 0.5), x: node.x, z: node.z, h: 0, ph: this.r() * 6, stay: o.kind === 'ped' && i < n * 0.55 }; this.pick(a); a.s = this.r() * a.len; this.target(a, o); a.x = a.tx; a.z = a.tz; a.h = a.th; agents.push(a); im.setColorAt(i, c.set(colors[(this.r() * colors.length) | 0])); }
    this.groups.push({ im, fx, li, agents, all: agents, o });
  }
  /** 車流密度 0~1：只改顯示與計算的數量，不重建模型。新加入的從看不到的地方出發 */
  setDensity(k) {
    for (const g of this.groups) { const n = Math.max(1, Math.round(g.all.length * k)), old = g.agents.length; g.agents = g.all.slice(0, n); for (const m of [g.im, g.fx, g.li]) if (m) m.count = n; for (let i = old; i < n; i++) { const a = g.all[i], P = this.at; if (P && Math.hypot(a.x - P.x, a.z - P.z) < 120) this.away(a, g.o, P.x, P.z); a.hp = undefined; } } this.fast = true;
  }
  away(a, o, x, z) { const far = this.nodes.filter((n) => { const d = Math.hypot(n.x - x, n.z - z); return d > 130 && d < 260; }), n = far[(this.r() * far.length) | 0] || a.node; a.node = n; a.prev = null; this.pick(a); this.target(a, o); a.x = a.tx; a.z = a.tz; a.h = a.th; a.v = 0; }
  /** 搶車：把最近的行進車輛交給玩家，原本的名額到遠處重新出發 */
  near(p, R) { let best = null; for (const g of this.groups) { if (g.o.kind === 'ped') continue; g.agents.forEach((a, i) => { const d = Math.hypot(a.x - p.x, a.z - p.z); if (d < R && (!best || d < best.d)) best = { d, g, a, i }; }); } return best; }
  take({ g, a, i }) {
    const c = new THREE.Color(), out = { type: g.o.kind === 'car' ? 'sedan' : 'scooter', x: a.x, z: a.z, h: a.h, v: a.v, color: (g.im.getColorAt(i, c), c) };
    this.away(a, g.o, a.x, a.z); return out;
  }
  /** 路上的人車跟著玩家走：離太遠就搬到附近看不到的路口重新出發 */
  recycle(P) {
    const near = this.nodes.map((n) => [n, Math.hypot(n.x - P.x, n.z - P.z)]).filter((q) => q[1] < 235), old = near.filter((q) => q[1] > 30 && q[0].edges.some((e) => e.road.oldStreet) && q[0].x > -140 && q[0].z < 200);
    for (const g of this.groups) { const ped = g.o.kind === 'ped', lo = ped ? 45 : 100, hi = ped ? 150 : 235, pool = near.filter((q) => q[1] > lo && q[1] < hi); let left = this.fast ? 99 : 5; if (!pool.length) continue; g.agents.forEach((a, i) => { if (left <= 0 || Math.hypot(a.x - P.x, a.z - P.z) < (ped ? 190 : 260)) return; left--; a.hp = undefined; const st = ped && old.length > 3 && i % 2, src = st ? old : pool; a.stay = !!st; a.node = src[(this.r() * src.length) | 0][0]; a.prev = null; this.pick(a); a.s = this.r() * a.len; this.target(a, g.o); a.x = a.tx; a.z = a.tz; a.h = a.th; a.v = 0; }); }
    this.fast = false;
  }
  pick(a) {
    const n = a.node; let es = n.edges.filter((e) => this.okEdge(e) && e.to !== a.prev); const inb = es.filter((e) => { const t = this.map.nodes.get(e.to); return this.inside(t); }); if (inb.length) es = inb; else es = [];
    if (a.stay) { const o = es.filter((e) => e.road.oldStreet && this.map.nodes.get(e.to).x > -140); es = o; }
    const e = es.length ? es[(this.r() * es.length) | 0] : n.edges.find((q) => q.to === a.prev) || n.edges.find((q) => this.okEdge(q)); const t = this.map.nodes.get(e.to); a.from = n; a.to = t; a.len = e.len; a.road = e.road; a.ux = (t.x - n.x) / e.len; a.uz = (t.z - n.z) / e.len; a.s = 0;
  }
  target(a, o) { const off = o.kind === 'ped' ? a.side * (a.road.hw + 0.55) : a.road.hw * o.off; a.tx = a.from.x + a.ux * a.s - a.uz * off; a.tz = a.from.z + a.uz * a.s + a.ux * off; a.th = Math.atan2(a.ux, a.uz); }
  update(dt, t, player, night) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    this.at = player; this.lightMat.color.setScalar(0.35 + night * 3); if ((this.rt = (this.rt || 0) - dt) < 0 || this.fast) { this.rt = 0.5; this.recycle(player); }
    const jam = this.fleet ? this.fleet.list.filter((v) => v.jam && !v.driver && Math.abs(v.pos.y) < 1.5) : [];
    for (const g of this.groups) {
      const { o, agents } = g;
      agents.forEach((a, i) => {
        let want = a.vmax; const fx = Math.sin(a.h), fz = Math.cos(a.h);
        if (o.kind !== 'ped') { // 禮讓玩家與前車
          const chk = (x, z, reach) => { const dx = x - a.x, dz = z - a.z, ah = dx * fx + dz * fz, la = Math.abs(dx * fz - dz * fx); if (ah > 0 && ah < reach && la < 1.7) want = Math.min(want, ah < 4 ? 0 : a.vmax * ((ah - 4) / reach)); }; chk(player.x, player.z, 11); for (const b of jam) chk(b.x, b.z, 9); for (const b of agents) if (b !== a && Math.cos(b.h - a.h) > 0.4) chk(b.x, b.z, 7); if (a.len - a.s < 7) want = Math.min(want, a.vmax * 0.62);
        } else if (Math.hypot(player.x - a.x, player.z - a.z) < 1.7) want = 0;
        a.v += (want - a.v) * Math.min(1, dt * 3); a.s += a.v * dt; let guard = 0; while (a.s >= a.len && guard++ < 6) { const over = a.s - a.len; a.prev = a.from.k; a.node = a.to; this.pick(a); a.s = over; }
        this.target(a, o); const k = Math.min(1, dt * (o.kind === 'ped' ? 3 : 4.2)); a.x += (a.tx - a.x) * k + a.ux * a.v * dt * (1 - k); a.z += (a.tz - a.z) * k + a.uz * a.v * dt * (1 - k); a.h = wrap(a.h + wrap(a.th - a.h) * Math.min(1, dt * 5));
        const bob = o.kind === 'ped' ? Math.abs(Math.sin(t * 6 + a.ph)) * 0.05 * Math.min(1, a.v) : 0; m.compose(p.set(a.x, 0.06 + bob, a.z), q.setFromEuler(e.set(0, a.h, o.kind === 'ped' ? Math.sin(t * 6 + a.ph) * 0.03 : 0)), one); g.im.setMatrixAt(i, m); g.fx.setMatrixAt(i, m); if (g.li) g.li.setMatrixAt(i, m);
      });
      g.im.instanceMatrix.needsUpdate = g.fx.instanceMatrix.needsUpdate = true; if (g.li) g.li.instanceMatrix.needsUpdate = true;
    }
  }
  block(p, r) { let hit = null; for (const g of this.groups) { if (g.o.kind === 'ped') continue; for (const a of g.agents) { const dx = p.x - a.x, dz = p.z - a.z; if (Math.abs(dx) > 4 || Math.abs(dz) > 4 || p.y < -1) continue; for (const f of g.o.kind === 'car' ? [-1, 1] : [0]) { const ex = dx - Math.sin(a.h) * f, ez = dz - Math.cos(a.h) * f, d = Math.hypot(ex, ez), R = r + (g.o.kind === 'car' ? 0.95 : 0.6); if (d < R && d > 1e-4) { p.x += (ex / d) * (R - d); p.z += (ez / d) * (R - d); hit = [ex / d, ez / d]; this.struck = g.o.kind; this.hitA = { g, a, i: g.agents.indexOf(a), v: a.v }; a.v = Math.min(a.v, 1); } } } } return hit; }
}
