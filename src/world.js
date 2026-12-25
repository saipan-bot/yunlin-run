// 西螺 × 虎尾雙城世界：地形、濁水溪、路網、西螺大橋、地標、植栽、路燈與標示
import * as THREE from 'three';
import { BOUNDS, BRIDGE, Colliders, FLOOD, IRON, NORTH_END, SOUTH_START, WATER_Y, bridgePoint, heightAt, huweiNorth, huweiSouth, northBank, riverDepth, rng, southBank, townEdge, freewayLand } from './geo.js';
import { Freeway } from './freeway.js';
import * as T from './textures.js';
import { Kit, M, gable } from './meshkit.js';
import { signMaterial } from './fallbacks.js';
import { Ribbon } from './ribbon.js';
import { buildTown, lotClear } from './town.js';
import { buildHuwei, SOUTH_RESERVED } from './huwei.js';
import { buildMiddle, paintMiddle, parkTrees } from './middle.js';

const UP = new THREE.Vector3(0, 1, 0);
const mat4 = (x, y, z, rot = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, rot), typeof s === 'number' ? new THREE.Vector3(s, s, s) : s);

export class World {
  constructor(scene, map, models, places) {
    Object.assign(this, { scene, map, models, places });
    this.root = new THREE.Group(); scene.add(this.root);
    this.colliders = new Colliders(); this.updaters = []; this.nightMats = []; this.lamps = []; this.landmarkMeshes = {};
    this.uTime = { value: 0 };
  }

  async build(step = async () => {}) {
    await step('安放西螺與虎尾地標…'); this.forecourt = Colliders.box(-124, 32, 28.6, 14, 0); this.landmarks(); this.plaza(); this.oldStreet(); const south = buildHuwei(this), middle = buildMiddle(this); south.solid(); middle.solid();
    await step('沿真實街道蓋起街屋…');
    this.reserved = [[-158, -118, -80, -68], [-190, -150, -166, -86], [-72, 78, -30, 106], [84, 260, 116, 292], [-139, 22, -109, 38.4], ...SOUTH_RESERVED, ...this.farmYards];
    this.town = buildTown(this.map, this.colliders, this.reserved); this.root.add(this.town.group);
    await step('鋪設柏油路與老街石板…'); this.roads(); this.junctionList();
    await step('引入濁水溪與虎尾溪…'); this.ground(); this.river();
    await step('架起西螺大橋…'); this.bridge(); this.northShore(); await step('沿真實 S 彎鋪上國道一號…'); this.freeway = new Freeway(this); await step('鋪設縣道 145 線與五分車鐵道…'); south.build(); middle.build();
    await step('種下甜根子草與行道樹…'); this.grass(); this.neon(); this.trees(); this.fields();
    await step('點亮路燈與燈籠…'); this.streetLamps(); this.freeway.lamps(); this.lamps.push([-124, 6.5, 33], [-124, 5.2, 27.6], [90, 5.5, 277]); this.lanterns(); this.labels(); this.mountains();
  }

  // ---------- 地標 ----------
  landmarks() {
    for (const p of this.places) {
      if (p.id === 'station') { this.station(p); continue; }
      if (!p.model) continue;
      const o = this.models.clone(p.model), s = p.scale || 1; o.position.set(p.pos[0], 0.02, p.pos[1]); o.rotation.y = p.rot; o.scale.setScalar(s);
      this.root.add(o); this.landmarkMeshes[p.id] = o;
      if (p.id === 'guangfu' && this.models.real(p.model)) { // 共用廟宇模型，換上自己的匾額與門聯
        for (const [t, w, h, x, y, z, bg] of [['廣福宮', 2.5, 0.95, 0, 4.305, 4.45, '#94160f'], ['廣福宮', 2.34, 0.89, 0, 6.885, 3.15, '#94160f'], ['風調雨順', 0.38, 1.98, -5.2, 2.87, 4.27, '#94160f'], ['國泰民安', 0.38, 1.98, 5.2, 2.87, 4.27, '#94160f'], ['新街媽', 0.42, 0.42, 0, 1.62, 8.86, '#c01f17']]) {
          const v = h > w, m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), signMaterial(t, { bg, fg: '#f0c050', vertical: v, w: v ? 640 : 512, h: v ? 124 : Math.round((512 * h) / w) , size: v ? 0 : w > 1 ? 150 : 140 })); m.position.set(x, y, z); o.add(m);
        }
      }
      const size = o.userData.size.clone().multiplyScalar(s);
      if (p.id === 'butterfly') { // 開放式涼亭：只擋住中央翅膀
        this.colliders.add(Colliders.box(p.pos[0], p.pos[1] - 1.2, size.x * 0.8, 3, p.rot, 5)); this.pavilionR = size.x / 2; continue;
      }
      // 廟宇前方留出廟埕：碰撞體只涵蓋殿體
      const front = p.model === 'fuxing_temple.glb' ? 0.2 : 0, d = size.z * (1 - front), sx = Math.sin(p.rot), cz = Math.cos(p.rot), sh = (size.z * front) / 2;
      this.colliders.add(Colliders.box(p.pos[0] - sx * sh, p.pos[1] - cz * sh, size.x * 0.96, d, p.rot, size.y));
    }
  }

  /** 福興宮廟埕：從殿前一路鋪到延平路 */
  plaza() {
    const rib = new Ribbon(), edge = new Ribbon(); edge.quad(-124, 32.6, 0, 1, 12.4, 28.6, 0.02); rib.quad(-124, 32.6, 0, 1, 11.6, 27.6, 0.03); rib.quad(89.6, 277, 1, 0, 6.6, 17, 0.03); // 福興宮、廣福宮
    this.root.add(edge.mesh(new THREE.MeshStandardMaterial({ color: '#b9b2a4', roughness: 0.9 }), 1), rib.mesh(new THREE.MeshStandardMaterial({ map: T.pavers(), roughness: 0.85 }), 2));
    const k = new Kit(); for (const x of [-136.6, -111.4]) for (const z of [29.5, 36.2]) { k.cyl(M.matte, '#8f1f16', 0.1, 0.13, 5, x, 2.5, z, 10); k.box(M.matte, '#c9c3b4', 0.7, 0.4, 0.7, x, 0.2, z); for (let i = 0; i < 3; i++) { k.sph(M.red, '#d8281c', 0.42, x, 4.5 - i * 1.02, z + 0.5, 1, 0.85, 1, 12); k.box(M.gloss, '#e0a83a', 0.3, 0.1, 0.3, x, 4.92 - i * 1.02, z + 0.5); } this.colliders.add(Colliders.box(x, z, 0.7, 0.7, 0, 3)); }
    this.root.add(k.build());
  }

  station(p) {
    const k = new Kit(), g = new THREE.Group(); // 正面 +Z，寬 16、深 11
    k.box(M.matte, '#cfd4d6', 16, 0.2, 11, 0, 0.1, 0); k.box(M.matte, '#e9ecec', 15.4, 6.2, 6.6, 0, 3.2, -2); k.box(M.gloss, '#2c4a5c', 14, 2.4, 0.2, 0, 1.6, 1.32); k.box(M.gloss, '#3a5d70', 14, 1.6, 0.2, 0, 4.9, 1.32);
    for (let i = 0; i <= 7; i++) k.box(M.matte, '#f4f6f6', 0.18, 6, 0.3, -7 + i * 2, 3.2, 1.4);
    k.box(M.metal, '#1f6fb5', 16, 0.35, 5.6, 0, 3.5, 2.9); for (const x of [-7.4, -2.5, 2.5, 7.4]) k.cyl(M.metal, '#dfe3e5', 0.16, 0.16, 3.4, x, 1.8, 5.2, 10);
    k.box(M.matte, '#1f6fb5', 15.6, 0.5, 6.8, 0, 6.5, -2); k.box(M.glow, '#ffe6b0', 14, 0.08, 0.3, 0, 3.28, 4.2);
    for (const x of [-5, 0, 5]) { k.box(M.gloss, '#e08a2e', 2.6, 0.12, 0.5, x, 0.65, 3.2); k.box(M.matte, '#777', 2.2, 0.45, 0.1, x, 0.4, 3.2); }
    g.add(k.build()); const s = new THREE.Mesh(new THREE.BoxGeometry(8, 1.3, 0.2), signMaterial('西螺轉運站', { bg: '#0f4c81', fg: '#ffffff' })); s.position.set(0, 6.4, 1.6); g.add(s); this.nightMats.push([s.material, 0.1, 0.9]);
    g.position.set(p.pos[0], 0.02, p.pos[1]); g.rotation.y = p.rot; this.root.add(g); this.landmarkMeshes.station = g;
    this.colliders.add(Colliders.box(p.pos[0] + 2, p.pos[1], 15.6, 6.8, p.rot, 7));
    const bus = new Kit(); bus.box(M.gloss, '#f3f4f2', 2.4, 2.3, 9, 0, 1.75, 0); bus.box(M.gloss, '#2f8f4e', 2.44, 0.5, 9.04, 0, 1.05, 0); bus.box(M.gloss, '#22313b', 2.46, 0.85, 8.2, 0, 2.15, 0); bus.box(M.gloss, '#22313b', 2.1, 1.1, 0.1, 0, 2.1, 4.5);
    for (const z of [-2.9, 2.9]) for (const x of [-1.05, 1.05]) bus.cyl(M.matte, '#222', 0.48, 0.48, 0.35, x, 0.48, z, 14, 0, 0, Math.PI / 2);
    const b = bus.build(); b.position.set(-37.6, 0.05, 99.5); b.rotation.y = 0.32; this.root.add(b); this.colliders.add(Colliders.box(-37.6, 99.5, 2.5, 9, 0.32, 3));
  }

  // ---------- 延平老街：兩側交錯 A／B 洋樓 ----------
  oldStreet() {
    const road = this.map.roads.find((r) => r.oldStreet), mats = { a: [], b: [] }; this.oldRoad = road;
    const museum = this.places.find((p) => p.id === 'oldstreet'); let n = 0;
    const put = (px, pz, ux, uz, side, kind) => {
      const nx = uz * side, nz = -ux * side, file = `old_street_house_${kind}.glb`, size = this.models.get(file).userData.size, dist = road.hw + 1.1 + size.z / 2;
      const x = px + nx * dist, z = pz + nz * dist, rot = Math.atan2(-nx, -nz), box = Colliders.box(x, z, Math.min(size.x, 9.4), size.z, rot, size.y);
      if (Colliders.overlap(box, this.forecourt) || this.colliders.hits(box, -0.35) || !lotClear(this.map, box, 0.2)) return null;
      this.colliders.add(box); mats[kind].push(mat4(x, 0.02, z, rot)); n++; return { x, z, rot, size };
    };
    const segs = []; for (let i = 0; i < road.pts.length - 1; i++) { const a = road.pts[i], b = road.pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]); segs.push({ a, len, ux: (b[0] - a[0]) / len, uz: (b[1] - a[1]) / len }); }
    // 文化館優先：北側、最靠近真實座標處
    const near = this.map.nearest(museum.pos[0], museum.pos[1], 40, (r) => r === road);
    for (const side of [-1, 1]) { if ((near.x + near.uz * side - museum.pos[0]) ** 2 + (near.z - near.ux * side - museum.pos[1]) ** 2 > near.dist ** 2) continue; const m = put(near.x, near.z, near.ux, near.uz, side, 'a'); if (m) { museum.pos = [m.x, m.z]; museum.rot = m.rot; const s = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.95, 0.16), signMaterial('延平老街文化館', { bg: '#3b2413', fg: '#ffe2a0' })); const f = m.size.z / 2 + 0.25; s.position.set(m.x + Math.sin(m.rot) * f, 4.1, m.z + Math.cos(m.rot) * f); s.rotation.y = m.rot; this.root.add(s); this.nightMats.push([s.material, 0.12, 0.9]); } }
    for (const side of [-1, 1]) {
      let k = side > 0 ? 0 : 1;
      for (const s of segs) for (let t = 0; t < s.len; t += 0.8) {
        const px = s.a[0] + s.ux * t, pz = s.a[1] + s.uz * t; if (px < -186 || px > 70) continue;
        if (put(px, pz, s.ux, s.uz, side, k % 2 ? 'b' : 'a')) k++;
      }
    }
    for (const kind of ['a', 'b']) this.root.add(this.models.instanced(`old_street_house_${kind}.glb`, mats[kind], { chunk: 6 }));
    this.oldHouses = n;
  }

  // ---------- 路網 ----------
  roads() { for (const c of [0, 1]) this.roadSet(c); }
  roadSet(city) {
    const walk = new Ribbon(), asp = new Ribbon(), old = new Ribbon(), yellow = new Ribbon(), white = new Ribbon(), inside = (p) => p[0] > -470 && p[0] < 575 && p[1] < 1330;
    const main = this.map.junctions.filter((n) => n.edges.filter((e) => e.road.cls !== 'service').length >= 3);
    const nearJ = (x, z, d) => main.some((n) => Math.abs(n.x - x) < d && Math.abs(n.z - z) < d);
    for (const r of this.map.roads) {
      if (r.decorative || r.bridge || r.freeway || r.city !== city) continue;
      let run = []; const runs = [];
      r.pts.forEach((p, i) => { const keep = inside(p) || (r.pts[i - 1] && inside(r.pts[i - 1])) || (r.pts[i + 1] && inside(r.pts[i + 1])); if (keep) run.push(p); else { if (run.length > 1) runs.push(run); run = []; } }); if (run.length > 1) runs.push(run);
      const service = r.cls === 'service';
      for (const pts of runs) {
        if (!service) { walk.strip(pts, r.hw + 1.15, r.hw + 1.15, 0.02, 0.12); for (const p of pts) walk.disc(p[0], p[1], r.hw + 1.15, 0.008, 0.12); }
        const s = r.oldStreet ? old : asp, y = r.oldStreet ? 0.055 : service ? 0.035 : 0.045;
        s.strip(pts, r.hw, r.hw, y, r.oldStreet ? 0.125 : 0.12); for (const p of pts) s.disc(p[0], p[1], r.hw, y - 0.012, r.oldStreet ? 0.125 : 0.12);
        if (service || r.oldStreet) continue;
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i], b = pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len;
          if (r.hw >= 4.2) { const m = Math.max(1, Math.ceil(len / 6)), L = len / m; for (let j = 0; j < m; j++) { const x = a[0] + ux * L * (j + 0.5), z = a[1] + uz * L * (j + 0.5); if (!nearJ(x, z, 8)) for (const q of [-0.16, 0.16]) yellow.quad(x + uz * q, z - ux * q, ux, uz, L + 0.05, 0.13, 0.07); } } else for (let t = 1.4; t < len - 1; t += 4.4) { const x = a[0] + ux * t, z = a[1] + uz * t; if (!nearJ(x, z, 7.5)) yellow.quad(x, z, ux, uz, 2, 0.14, 0.07); }
          if (r.hw >= 3.8) for (let t = 1; t < len; t += 2) { const x = a[0] + ux * t, z = a[1] + uz * t; if (!nearJ(x, z, 7)) for (const q of [-1, 1]) white.quad(x + uz * q * (r.hw - 0.45), z - ux * q * (r.hw - 0.45), ux, uz, Math.min(2, len), 0.1, 0.07); }
        }
      }
    }
    // 斑馬線
    for (const n of main) {
      if (n.x < -425 || n.x > 395 || n.z > 1225 || (n.edges[0].road.city !== city)) continue; const wide = Math.max(...n.edges.map((e) => e.road.hw));
      for (const e of n.edges) { if (e.road.cls === 'service' || e.len < 9 || e.road.bridge) continue; const o = this.map.nodes.get(e.to), ux = (o.x - n.x) / e.len, uz = (o.z - n.z) / e.len, d = wide + 1.9; for (let k = -e.road.hw + 0.55; k < e.road.hw - 0.3; k += 0.92) white.quad(n.x + ux * d + uz * k, n.z + uz * d - ux * k, ux, uz, 2, 0.46, 0.075); }
    }
    const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.92, ...o });
    this.root.add(walk.mesh(std({ map: T.concrete('#bdb7ab') }), 1), asp.mesh(std({ map: T.asphalt() }), 2), old.mesh(std({ map: T.pavers(), roughness: 0.8 }), 3), yellow.mesh(std({ color: '#e8b62c' }), 4), white.mesh(std({ color: '#eceae2' }), 4));
  }
  junctionList() { this.mainJunctions = this.map.junctions.filter((n) => n.x > BOUNDS.minX && n.x < BOUNDS.maxX && n.z < BOUNDS.maxZ - 60); }

  // ---------- 地面與河 ----------
  ground() {
    this.groundTile(-660, 520, 0); this.groundTile(520, 1400, 1);
  }
  groundTile(Z0, Z1, city) {
    const X0 = -470, X1 = 940, W = 2900, H = Math.round((W * (Z1 - Z0)) / (X1 - X0)), [c, g] = T.canvas(W, H), S = W / (X1 - X0), r = rng(88 + city);
    const X = (x) => (x - X0) * S, Z = (z) => (z - Z0) * S;
    g.fillStyle = '#7e9a55'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 1500; i++) { g.fillStyle = `hsla(${70 + r() * 35},${28 + r() * 20}%,${36 + r() * 18}%,.22)`; g.beginPath(); g.ellipse(r() * W, r() * H, 14 + r() * 50, 8 + r() * 30, r() * 3, 0, 7); g.fill(); }
    const band = (f0, f1, col) => { g.fillStyle = col; g.beginPath(); for (let x = X0; x <= X1; x += 10) g.lineTo(X(x), Z(f0(x))); for (let x = X1; x >= X0; x -= 10) g.lineTo(X(x), Z(f1(x))); g.fill(); };
    if (city) this.paintSouth(g, X, Z, S, r, band); else {
    // 鎮區地坪
    g.fillStyle = 'rgba(176,168,150,.72)'; g.beginPath(); g.moveTo(X(-420), Z(372)); for (let x = -420; x <= 300; x += 10) g.lineTo(X(x), Z(townEdge(x) + 5)); g.lineTo(X(320), Z(372)); g.fill();
    for (let i = 0; i < 260; i++) { const x = -400 + r() * 720, z = -100 + r() * 470; if (z < townEdge(x) + 16) continue; g.fillStyle = r() > 0.5 ? 'rgba(112,140,80,.5)' : 'rgba(150,132,104,.4)'; g.beginPath(); g.ellipse(X(x), Z(z), (5 + r() * 14) * S, (4 + r() * 9) * S, r() * 3, 0, 7); g.fill(); }
    // 公園草地
    g.fillStyle = '#7fae55'; for (const q of [[-160, -118, -80, -66], [-190, -150, -166, -86]]) { g.beginPath(); g.roundRect(X(q[0]), Z(q[1]), (q[2] - q[0]) * S, (q[3] - q[1]) * S, 20); g.fill(); }
    // 河床與高灘地
    band((x) => southBank(x) - 13, (x) => northBank(x) + 13, '#a99c79'); band((x) => southBank(x) - 1, (x) => southBank(x) - 15, '#8a9a5e'); band((x) => northBank(x) + 1, (x) => northBank(x) + 15, '#8a9a5e'); band((x) => southBank(x) + 2.4, (x) => southBank(x) - 0.4, '#c6bfae');
    for (let i = 0; i < 900; i++) { const x = X0 + r() * (X1 - X0), z = southBank(x) - 14 - r() * 46; g.fillStyle = `hsla(${50 + r() * 30},${25 + r() * 14}%,${46 + r() * 20}%,.35)`; g.beginPath(); g.ellipse(X(x), Z(z), 8 + r() * 24, 5 + r() * 12, 0, 0, 7); g.fill(); }
    }
    if (!city) paintMiddle(g, X, Z, S);
    // 建物腳下陰影
    g.fillStyle = 'rgba(70,62,50,.26)'; for (const b of this.colliders.list) { if (b.z < Z0 - 20 || b.z > Z1 + 20) continue; g.beginPath(); Colliders.corners(b, 0.9).forEach(([x, z]) => g.lineTo(X(x), Z(z))); g.fill(); }
    const map = T.tex(c), grain = T.grain(), mat = new THREE.MeshStandardMaterial({ map, roughness: 0.96 });
    mat.onBeforeCompile = (s) => { s.uniforms.uGrain = { value: grain }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uGrain;').replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= texture2D(uGrain, vMapUv * vec2(168.0,134.0)).rgb * mix(0.92,1.1,texture2D(uGrain, vMapUv * vec2(13.8,11.0)).r);'); };
    const N = huweiNorth, Q = huweiSouth, rows = city ? [[2700, 0], [1900, 0], [(x) => Q(x) + 60, 0], [Q, 0], [(x) => Q(x) - 13, -5], [(x) => Q(x) - 32, -5], [(x) => Q(x) - 46, -8], [(x) => N(x) + 46, -8], [(x) => N(x) + 32, -5], [(x) => N(x) + 13, -5], [N, 0], ...[0.25, 0.5, 0.75, 1].map((f) => [(x) => N(x) + (Z0 - N(x)) * f, 0])]
      : [[Z1, 0], ...[0.25, 0.5, 0.75, 1].map((f) => [(x) => Z1 + (southBank(x) - Z1) * f, 0]), [(x) => southBank(x) - 14, -5], [(x) => southBank(x) - FLOOD, -5], [(x) => southBank(x) - 80, -8], [(x) => northBank(x) + 80, -8], [(x) => northBank(x) + FLOOD, -5], [(x) => northBank(x) + 14, -5], [northBank, 0], [-900, 0], [-1300, 0]];
    const pos = [], uv = [], ix = [], NX = 240;
    rows.forEach(([z, y], j) => { for (let i = 0; i <= NX; i++) { const x = -1200 + i * 10, zz = typeof z === 'function' ? z(x) : z; pos.push(x, y, zz); uv.push((x - X0) / (X1 - X0), 1 - (zz - Z0) / (Z1 - Z0)); if (j && i) { const a = (j - 1) * (NX + 1) + i - 1, d = a + NX + 1; ix.push(a, a + 1, d, a + 1, d + 1, d); } } });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ix); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.renderOrder = -1; this.root.add(m);
  }

  /** 虎尾：市區地坪、縣道旁農田底色、虎尾溪灘地 */
  paintSouth(g, X, Z, S, r, band) {
    g.fillStyle = 'rgba(176,168,150,.72)'; g.beginPath(); for (let x = -470; x <= 330; x += 10) g.lineTo(X(x), Z(x < -290 ? 545 : 526)); for (const [x, z] of [[345, 760], [150, 800], [60, 850], [150, 1050], [140, 1085]]) g.lineTo(X(x), Z(z)); for (let x = 130; x >= -470; x -= 10) g.lineTo(X(x), Z(huweiNorth(x) - 6)); g.fill();
    for (let i = 0; i < 300; i++) { const x = -460 + r() * 800, z = 540 + r() * 600; g.fillStyle = r() > 0.5 ? 'rgba(112,140,80,.5)' : 'rgba(150,132,104,.4)'; g.beginPath(); g.ellipse(X(x), Z(z), (5 + r() * 14) * S, (4 + r() * 9) * S, r() * 3, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(150,142,126,.9)'; g.beginPath(); for (const [x, z] of [[92, 1000], [118, 985], [152, 1010], [140, 1046], [108, 1050]]) g.lineTo(X(x), Z(z)); g.fill(); // 糖廠廠區
    band(huweiNorth, huweiSouth, '#a99c79'); band((x) => huweiNorth(x) + 1, (x) => huweiNorth(x) + 15, '#8a9a5e'); band((x) => huweiSouth(x) - 1, (x) => huweiSouth(x) - 15, '#8a9a5e'); band((x) => huweiNorth(x) - 2.4, (x) => huweiNorth(x) + 0.4, '#c6bfae');
    for (let i = 0; i < 700; i++) { const x = -470 + r() * 920, q = r() < 0.5, z = q ? huweiNorth(x) + 14 + r() * 20 : huweiSouth(x) - 14 - r() * 20; g.fillStyle = `hsla(${50 + r() * 30},${25 + r() * 14}%,${46 + r() * 20}%,.35)`; g.beginPath(); g.ellipse(X(x), Z(z), 8 + r() * 20, 5 + r() * 9, 0, 0, 7); g.fill(); }
  }

  river() {
    const n = T.waterNormal(); n.repeat.set(60, 14); const mat = new THREE.MeshStandardMaterial({ color: '#6f8d8c', roughness: 0.1, metalness: 0.55, normalMap: n, normalScale: new THREE.Vector2(0.55, 0.55), transparent: true, opacity: 0.93 });
    const w = new THREE.Mesh(new THREE.PlaneGeometry(2400, 560), mat); w.rotation.x = -Math.PI / 2; w.position.set(0, WATER_Y, -400); w.receiveShadow = true; this.root.add(w); this.water = mat;
    const w2 = new THREE.Mesh(new THREE.PlaneGeometry(2400, 460), mat); w2.rotation.x = -Math.PI / 2; w2.position.set(0, WATER_Y, 1262); this.root.add(w2);
    this.updaters.push((dt, t) => n.offset.set(t * 0.012, t * 0.005));
    // 沙洲
    const r = rng(61), sand = new THREE.MeshStandardMaterial({ color: '#b8a985', roughness: 1 }), geo = new THREE.SphereGeometry(1, 28, 10); this.sandbars = [];
    for (const [x, z, a, b, rot] of [[-250, -350, 70, 15, 0.22], [-120, -330, 40, 9, -0.1], [-70, -425, 78, 18, 0.06], [60, -330, 74, 16, -0.05], [170, -440, 90, 20, 0.08], [-300, -470, 80, 16, 0.1], [250, -320, 70, 14, 0], [-160, -495, 34, 8, 0.1]]) {
      const m = new THREE.Mesh(geo, sand); m.scale.set(a, 1.1, b); m.position.set(x, WATER_Y - 0.4, z); m.rotation.y = rot; m.receiveShadow = true; this.root.add(m); this.sandbars.push({ x, z, a, b, rot, r: r() });
    }
  }

  bridge() {
    const rot = Math.atan2(BRIDGE.dir[0], BRIDGE.dir[1]), list = [], k = BRIDGE.spanLen / 24;
    for (let i = 0; i < BRIDGE.spans; i++) { const [x, z] = bridgePoint((i + 0.5) * BRIDGE.spanLen); list.push(mat4(x, 0.06, z, rot, new THREE.Vector3(1, 1, k))); }
    this.root.add(this.models.instanced('xiluo_bridge_span.glb', list, { chunk: 5 }));
    // 橋台、翼牆與兩端銘牌柱
    const c = new Kit(), g = new THREE.Group();
    for (const [s, dir] of [[-0.6, 1], [BRIDGE.length + 0.6, -1]]) for (const q of [-1, 1]) {
      const [x, z] = bridgePoint(s, q * 5.6); c.box(M.matte, '#c9c3b4', 1.2, 2.6, 1.6, x, 1.3, z, 0, rot, 0); c.box(M.matte, '#a83227', 1.4, 0.3, 1.8, x, 2.7, z, 0, rot, 0);
      const [x2, z2] = bridgePoint(s + dir * 7, q * 5.9); c.box(M.matte, '#aaa598', 0.6, 4, 13, x2, -1.7, z2, 0, rot, 0);
    }
    g.add(c.build()); const mat = signMaterial('西螺大橋', { bg: '#8f1f16', fg: '#ffe9b8' });
    for (const [s, f] of [[-1.0, 0], [BRIDGE.length + 1, Math.PI]]) { const [x, z] = bridgePoint(s), m = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.55, 0.6), mat); m.position.set(x, 8.7, z); m.rotation.y = rot + Math.PI + f; g.add(m); for (const q of [-1, 1]) { const [px, pz] = bridgePoint(s, q * 5.6), p = new THREE.Mesh(new THREE.BoxGeometry(0.4, 8.4, 0.4), M.redPaint ||= new THREE.MeshStandardMaterial({ color: '#c22a1c', roughness: 0.45, metalness: 0.3 })); p.position.set(px, 4.6, pz); p.rotation.y = rot; p.castShadow = true; g.add(p); } const [bx, bz] = bridgePoint(s), b = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.4, 0.4), M.redPaint); b.position.set(bx, 8.9, bz); b.rotation.y = rot; g.add(b); }
    this.nightMats.push([mat, 0.1, 0.8]); this.root.add(g);
    for (let i = 0; i <= 4; i++) for (const q of [-1, 1]) { const [x, z] = bridgePoint(24 * i + 0.8, q * 3.4); if (z < southBank(x) - 10) { const b = this.colliders.add(Colliders.box(x, z, 2.2, 2.2, rot, -1)); b.under = true; } }
  }

  northShore() { // 彰化溪州端：迴轉廣場
    const L = BRIDGE.length, rib = new Ribbon(), [cx, cz] = bridgePoint(L + 24); rib.strip([bridgePoint(L), bridgePoint(L + 40)], 4.6, 4.6, 0.05, 0.12); rib.disc(cx, cz, 17, 0.045, 0.12, 40); this.root.add(rib.mesh(new THREE.MeshStandardMaterial({ map: T.asphalt(), roughness: 0.92 }), 2));
    const k = new Kit(), rot = Math.atan2(BRIDGE.dir[0], BRIDGE.dir[1]); k.cyl(M.matte, '#c9c3b4', 4.2, 4.4, 0.4, cx, 0.2, cz, 28); k.cyl(M.matte, '#6fa04a', 3.8, 3.8, 0.1, cx, 0.45, cz, 28); k.box(M.matte, '#c9c3b4', 6, 0.5, 0.8, cx, 0.7, cz, 0, rot, 0); const g = k.build();
    const s = new THREE.Mesh(new THREE.BoxGeometry(6, 1.7, 0.3), signMaterial('彰化縣溪州鄉', { bg: '#0b7a4b', fg: '#fff' })); s.position.set(cx, 1.8, cz); s.rotation.y = rot + Math.PI; g.add(s); this.root.add(g); this.colliders.add(Colliders.box(cx, cz, 7, 7, rot, 3));
  }

  // ---------- 植栽 ----------
  grass() {
    const r = rng(404), pts = [], tryAdd = (x, z, y, s) => pts.push([x, y - 0.1, z, r() * 6.28, s]);
    const [bx, bz] = BRIDGE.dir, clearBridge = (x, z) => { const dx = x - BRIDGE.start[0], dz = z - BRIDGE.start[1]; return Math.abs(-dx * bz + dz * bx) > 7.5; };
    for (let i = 0; i < 5200; i++) { const near = r() < 0.55, x = near ? -190 + (r() - 0.45) * 210 : -440 + r() * 800, d = 9 + r() * 49, z = southBank(x) - d; if (clearBridge(x, z) && Math.sin(x * 0.09) + Math.sin(d * 0.19 + x * 0.03) > -0.75) tryAdd(x, z, heightAt(x, z), 1.7 + r() * 1.5); }
    for (let i = 0; i < 1300; i++) { const x = -300 + r() * 420, z = northBank(x) + 10 + r() * 46; if (clearBridge(x, z)) tryAdd(x, z, heightAt(x, z), 1.8 + r() * 1.5); }
    for (const b of this.sandbars) for (let i = 0; i < b.a * 4.5; i++) { const a = r() * 6.28, q = Math.sqrt(r()) * 0.72, lx = Math.cos(a) * q * b.a, lz = Math.sin(a) * q * b.b, x = b.x + lx * Math.cos(b.rot) + lz * Math.sin(b.rot), z = b.z - lx * Math.sin(b.rot) + lz * Math.cos(b.rot); if (clearBridge(x, z)) tryAdd(x, z, WATER_Y - 0.4 + 1.1 * Math.sqrt(1 - q * q), 1.7 + r() * 1.4); }
    const q = new THREE.PlaneGeometry(1.25, 1.1); q.translate(0, 0.55, 0); const q2 = q.clone().rotateY(Math.PI / 2), k = new Kit(), key = {}; k.add(q, key, '#fff'); k.add(q2, key, '#fff'); const geo = k.geometry(key); geo.deleteAttribute('color');
    const mat = new THREE.MeshLambertMaterial({ map: T.silvergrass(), alphaTest: 0.32, side: THREE.DoubleSide, color: '#ffffff' }), uT = this.uTime;
    mat.onBeforeCompile = (s) => { s.uniforms.uT = uT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0,1.0,0.0);').replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n vec3 ip = instanceMatrix[3].xyz; float w = sin(uT*1.6 + ip.x*0.12 + ip.z*0.09)*0.10 + sin(uT*3.1+ip.x*0.7)*0.03; transformed.x += w*uv.y*uv.y; transformed.z += w*0.5*uv.y;\n#endif'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
    for (let i = 0; i < 1500; i++) { const x = -330 + r() * 700, q = r() < 0.5, z = q ? huweiNorth(x) + 9 + r() * 24 : huweiSouth(x) - 9 - r() * 24, b = IRON, t = -(x - b.start[0]) * b.dir[1] + (z - b.start[1]) * b.dir[0]; if (Math.abs(t) > 7 && Math.sin(x * 0.1) > -0.8) tryAdd(x, z, heightAt(x, z), 1.5 + r() * 1.4); }
    const cells = new Map(); for (const p of pts) { const c = Math.floor(p[0] / 200) + (p[2] > 900 ? 'h' : p[2] < -300 ? 'n' : 's'); if (!cells.has(c)) cells.set(c, []); cells.get(c).push(p); }
    for (const list of cells.values()) { const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((p, i) => im.setMatrixAt(i, mat4(p[0], p[1], p[2], p[3], new THREE.Vector3(p[4] * 1.15, p[4], p[4] * 1.15)))); im.receiveShadow = true; im.computeBoundingSphere(); this.root.add(im); }
    this.grassCount = pts.length;
  }

  trees() {
    const r = rng(515), leaf = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, map: T.leaves(), alphaTest: 0.36, side: THREE.DoubleSide }), key = leaf, kinds = [];
    leaf.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;'); };
    const WHITE = (g) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 0.04, 0.5); return g; };
    const ico = (k, c, s, x, y, z) => { // 一叢樹冠：沿球面撒葉片，法線朝外，光影才會柔和
      const n = Math.round(12 + s * 15), v = new THREE.Vector3(), o = new THREE.Object3D();
      for (let i = 0; i < n; i++) {
        const cy = 1 - (2 * (i + 0.5)) / n, a = i * 2.39996 + s * 7, q = Math.sqrt(1 - cy * cy); v.set(Math.cos(a) * q, cy, Math.sin(a) * q);
        const w = 0.75 + s * 0.5, d = s * (0.62 + r() * 0.3), g = new THREE.PlaneGeometry(w, w).toNonIndexed(), uv = g.attributes.uv, nr = g.attributes.normal, p = g.attributes.position;
        o.position.set(x + v.x * d, y + v.y * d * 0.82, z + v.z * d); o.lookAt(x + v.x * 9 + (r() - 0.5) * 9, y + v.y * 9 + (r() - 0.5) * 9, z + v.z * 9 + (r() - 0.5) * 9); o.rotateZ(r() * 6.28); o.updateMatrix(); g.applyMatrix4(o.matrix);
        for (let j = 0; j < uv.count; j++) { uv.setX(j, 0.13 + uv.getX(j) * 0.87); v.set(p.getX(j) - x, (p.getY(j) - y) * 1.2 + s * 0.35, p.getZ(j) - z).normalize(); nr.setXYZ(j, v.x, v.y, v.z); }
        const e = new THREE.Color(c).multiplyScalar(0.95 + cy * 0.33 + r() * 0.25); k.add(g, key, e, 0, 0, 0);
      }
    };
    { const k = new Kit(); k.cyl(key, '#6f5a45', 0.22, 0.42, 2.6, 0, 1.3, 0, 7); WHITE(k.parts.get(key)[0]); ico(k, '#4d7a35', 1.7, 0, 3.6, 0); ico(k, '#5b8a3d', 1.3, 1.2, 3.2, 0.5); ico(k, '#456e30', 1.35, -1.1, 3.3, -0.4); ico(k, '#669848', 1.1, 0.2, 4.6, 0.3); kinds.push(k.geometry(key)); }
    { const k = new Kit(); k.cyl(key, '#a79d8c', 0.16, 0.26, 6.4, 0, 3.2, 0, 8); k.cyl(key, '#7fa552', 0.17, 0.2, 1, 0, 6.8, 0, 8); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28; k.add(new THREE.ConeGeometry(0.26, 2.7, 4), key, i % 2 ? '#5e9140' : '#4b7d35', Math.cos(a) * 1.05, 7.25 - (i % 3) * 0.12, Math.sin(a) * 1.05, 0, -a, -Math.PI / 2 - 0.35, 1, 1, 1); } k.parts.get(key).forEach(WHITE); kinds.push(k.geometry(key)); }
    { const k = new Kit(); k.cyl(key, '#7b6350', 0.12, 0.2, 1.7, 0, 0.85, 0, 6); WHITE(k.parts.get(key)[0]); ico(k, '#e58aa6', 1.15, 0, 2.4, 0); ico(k, '#f0a5bb', 0.85, 0.7, 2.7, 0.3); ico(k, '#d8738f', 0.8, -0.6, 2.5, -0.4); kinds.push(k.geometry(key)); }
    { const k = new Kit(); ico(k, '#5d8b41', 0.75, 0, 0.45, 0); ico(k, '#6c9b4b', 0.55, 0.6, 0.35, 0.2); kinds.push(k.geometry(key)); }
    const lists = kinds.map(() => []), free = (x, z, pad) => { if (this.colliders.inside(x, z, 0, pad) || (z > 200 && SOUTH_RESERVED.some((q) => (q.length === 3 ? Math.hypot(x - q[0], z - q[1]) < q[2] : x > q[0] && x < q[2] && z > q[1] && z < q[3])))) return false; const n = this.map.nearest(x, z, 9); return !n || n.dist > n.seg.road.hw + 1.4; };
    const put = (k, x, z, s) => { if (!free(x, z, k === 3 ? 0.7 : 1.5)) return; if (this.places.some((p) => Math.hypot(p.trigger[0] - x, p.trigger[1] - z) < p.radius)) return; lists[k].push([x, heightAt(x, z), z, r() * 6.28, s]); };
    for (let i = 0; i < 90; i++) put(r() < 0.6 ? 0 : 2, -158 + r() * 76, -117 + r() * 48, 0.8 + r() * 0.6);
    for (let x = -330; x < 300; x += 11) { const z = southBank(x) + 6 + r() * 4; if (Math.hypot(x + 132, z + 182) < 26 || Math.abs(x + 184) < 16) continue; put(r() < 0.5 ? 1 : r() < 0.5 ? 2 : 0, x, z, 0.85 + r() * 0.4); }
    for (let i = 0; i < 60; i++) { const a = r() * 6.28, d = 13 + r() * 18; put(i % 3 ? 3 : 2, -132 + Math.cos(a) * d, -180 + Math.sin(a) * d * 0.8, 0.7 + r() * 0.5); }
    for (let i = 0; i < 900; i++) { const x = -390 + r() * 750, z = -160 + r() * 570; if (z < southBank(x) + 5) continue; const inTown = z > townEdge(x) + 8; if (!inTown && r() < 0.72) continue; put([0, 3, 1, 3, 0][(r() * 5) | 0], x, z, 0.65 + r() * 0.65); }
    for (let i = 0; i < 1150; i++) { const x = -425 + r() * 815, z = 372 + r() * 910; if (riverDepth(x, z) > -5) continue; const wild = z < SOUTH_START; if (wild && r() < 0.8) continue; put([0, 3, 1, 3, 0][(r() * 5) | 0], x, z, 0.65 + r() * 0.65); }
    for (let i = 0; i < 1500; i++) { const x = 388 + r() * 520, z = -230 + r() * 1530; if (z < southBank(x) + 6 || freewayLand(x, z, 3) || riverDepth(x, z) > -6) continue; if (r() < 0.62 && z > 170) continue; put([0, 3, 1, 3, 0][(r() * 5) | 0], x, z, 0.65 + r() * 0.65); }
    for (const [k, x, z, s] of parkTrees()) { const n = this.map.nearest(x, z, 9); if (!this.colliders.inside(x, z, 0, 0.9) && (!n || n.dist > n.seg.road.hw + 1.2)) lists[k].push([x, 0, z, r() * 6.28, s]); }
    kinds.forEach((geo, i) => { for (const part of [lists[i].filter((p) => p[2] < 200), lists[i].filter((p) => p[2] >= 200 && p[2] < 640), lists[i].filter((p) => p[2] >= 640)]) { const im = new THREE.InstancedMesh(geo, leaf, part.length); part.forEach((p, j) => im.setMatrixAt(j, mat4(p[0], p[1], p[2], p[3], p[4]))); im.castShadow = i !== 3; im.receiveShadow = true; im.computeBoundingSphere(); this.root.add(im); } if (i !== 3) for (const p of lists[i]) if (p[1] === 0) this.colliders.add(Colliders.box(p[0], p[2], 0.6, 0.6, 0, -0.5)).tree = true; });
    this.treeCount = lists.reduce((s, l) => s + l.length, 0);
  }

  fields() { // 西螺蔬菜與濁水溪米：農田
    const r = rng(717), rib = [0, 1, 2].map(() => new Ribbon()), used = new Colliders(); let n = 0;
    for (let i = 0; i < 900 && n < 90; i++) {
      const x = -330 + r() * 680, z = southBank(x) + 14 + r() * 200; const w = 16 + r() * 16, d = 12 + r() * 14, rot = x > 0 ? -0.5 : 0.12, b = Colliders.box(x, z, w, d, rot);
      if (z + d / 2 + Math.abs(Math.sin(rot)) * w / 2 > townEdge(x) - 1 || Math.hypot(x + 132, z + 182) < 38 || Math.abs(x + 184) < 26 || (x > -170 && x < -78 && z > -130) || used.hits(b, 1.2) || !lotClear(this.map, b, 1.8) || this.colliders.hits(b, 0)) continue;
      used.add(b); n++; const ux = Math.cos(rot), uz = -Math.sin(rot); rib[n % 3].strip([[x - ux * w / 2, z - uz * w / 2], [x + ux * w / 2, z + uz * w / 2]], d / 2, d / 2, 0.03, 0.11);
    }
    // 縣道 145 沿線與溪南：稻田、蔬菜與甘蔗園
    const paddy = new Ribbon(), cane = this.cane = []; let k = 0;
    for (let i = 0; i < 2600 && k < 210; i++) {
      const s = r(), x = -415 + r() * 800, z = s < 0.78 ? 366 + r() * 170 : s < 0.88 ? huweiSouth(x) + 14 + r() * 70 : 800 + r() * 260; if (s >= 0.88 && x < 150) continue;
      const w = 18 + r() * 18, d = 13 + r() * 14, rot = 0.03, b = Colliders.box(x, z, w, d, rot);
      if (used.hits(b, 1.4) || !lotClear(this.map, b, 2.4) || this.colliders.hits(b, 0.2) || SOUTH_RESERVED.some((q) => (q.length === 3 ? Math.hypot(x - q[0], z - q[1]) < q[2] + 14 : x > q[0] - 14 && x < q[2] + 14 && z > q[1] && z < q[3]))) continue;
      used.add(b); const ux = Math.cos(rot), uz = -Math.sin(rot), kind = k++ % 5, line = [[x - ux * w / 2, z - uz * w / 2], [x + ux * w / 2, z + uz * w / 2]];
      if (kind < 2) paddy.strip(line, d / 2, d / 2, 0.03, 0.11); else rib[kind === 4 ? 1 : 0].strip(line, d / 2, d / 2, 0.03, 0.11);
      if (kind === 2) for (let a = -w / 2 + 1; a < w / 2; a += 1.7) for (let c = -d / 2 + 1; c < d / 2; c += 1.9) cane.push([x + ux * a + (r() - 0.5) * 0.5, z + uz * a + c + (r() - 0.5) * 0.5, r() * 6.28, 0.8 + r() * 0.4]);
    }
    for (let i = 0, e = 0; i < 2600 && e < 150; i++) { // 國道兩側的平原
      const x = 392 + r() * 500, z = -210 + r() * 1480, w = 20 + r() * 20, d = 14 + r() * 16, rot = 0.03, b = Colliders.box(x, z, w, d, rot), R = Math.hypot(w, d) / 2;
      if (z < southBank(x) + 20 || riverDepth(x, z) > -16 || used.hits(b, 1.4) || !lotClear(this.map, b, 2.4) || this.colliders.hits(b, 0.2) || freewayLand(x, z, 3) || [[1, 1], [1, -1], [-1, 1], [-1, -1]].some(([p, q]) => freewayLand(x + (p * w) / 2, z + (q * d) / 2, 3)) || Math.hypot(x - 522, z - 240) < R + 14) continue;
      used.add(b); e++; const line = [[x - w / 2, z + rot * w / 2], [x + w / 2, z - rot * w / 2]]; (e % 5 < 3 ? paddy : rib[e % 2]).strip(line, d / 2, d / 2, 0.03, 0.11);
    }
    this.root.add(paddy.mesh(new THREE.MeshStandardMaterial({ map: T.crop(0), color: '#d9d27a', roughness: 0.95 }), 1));
    rib.forEach((q, i) => q.p.length && this.root.add(q.mesh(new THREE.MeshStandardMaterial({ map: T.crop(i), roughness: 0.95 }), 1)));
  }

  /** 霓虹海岸風：大橋路、延平老街與橋頭廣場兩側的霓虹椰子樹、燈柱與水面倒影 */
  neon() {
    const spots = [], posts = [], ok = (x, z, pad) => { if (this.colliders.inside(x, z, 0, pad) || spots.some((s) => Math.hypot(s[0] - x, s[1] - z) < 8) || posts.some((s) => Math.hypot(s[0] - x, s[1] - z) < 5)) return false; const n = this.map.nearest(x, z, 12); return !n || n.dist > n.seg.road.hw + 0.55; };
    const line = (pts, off, gap, start) => { let acc = start, k = 0; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len; let t = acc; for (; t < len; t += gap) { k++; for (const s of [-1, 1]) { const x = a[0] + ux * t - uz * off * s, z = a[1] + uz * t + ux * off * s; if (x < -415 || x > 375 || z > 1090) continue; if (k % 2) { if (ok(x, z, 0.75)) spots.push([x, z, k * 1.7 + s]); } else if (ok(x, z, 0.3)) posts.push([x, z, s]); } } acc = t - len; } };
    for (const q of this.map.roads) if (!q.decorative && !q.bridge && (q.oldStreet || /大橋路|延平路|建興路|中山路|縣道145|林森路一段|高鐵大道/.test(q.name || ''))) line(q.pts, q.hw + 1.15, q.city || q.highway ? 21 : 13, 5);
    for (let s = -9; s > -46; s -= 9) for (const t of [-8.6, 8.6]) { const [x, z] = bridgePoint(s, t); if (ok(x, z, 0.8)) spots.push([x, z, s + t]); } for (let s = 6; s < 44; s += 10) for (const t of [-13.5, 13.5]) { const [x, z] = bridgePoint(BRIDGE.length + s, t); spots.push([x, z, s * t]); }
    const lib = this.models.instanced('gta_palm_neon.glb', spots.map(([x, z, r]) => mat4(x, heightAt(x, z), z, r, 0.86 + (Math.abs(r * 7.3) % 1) * 0.28)), { chunk: 14 }); this.root.add(lib); for (const [x, z] of spots) this.colliders.add(Colliders.box(x, z, 0.7, 0.7, 0, -0.5)).tree = true; this.palms = spots.length;
    const own = new Set(); lib.traverse((o) => { const m = o.material; if (m && !own.has(m) && /neon|glow|lamp/i.test(m.name || '')) { own.add(m); if (!this.models.real('gta_palm_neon.glb')) this.nightMats.push([m, 0.5, 2.8]); } });
    const tube = (c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 2, roughness: 0.3 }), pk = tube('#ff3fae'), cy = tube('#25e6ff'), vio = tube('#9a5cff'); this.nightMats.push([pk, 0.5, 3], [cy, 0.5, 2.6], [vio, 0.5, 3]);
    const base = new Kit(), key = {}; base.cyl(key, '#2a2740', 0.09, 0.13, 3.4, 0, 1.7, 0, 8); base.cyl(key, '#3a3558', 0.24, 0.28, 0.3, 0, 0.15, 0, 10); const ring = new THREE.CylinderGeometry(0.135, 0.135, 1.9, 10, 1, true).translate(0, 2.2, 0), im = new THREE.InstancedMesh(base.geometry(key), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), posts.length); posts.forEach(([x, z], i) => im.setMatrixAt(i, mat4(x, heightAt(x, z), z, 0, 1))); im.computeBoundingSphere(); this.root.add(im);
    [pk, cy].forEach((m, q) => { const set = posts.filter((p) => (p[2] > 0) === !q); const r = new THREE.InstancedMesh(ring, m, set.length); set.forEach(([x, z], i) => r.setMatrixAt(i, mat4(x, heightAt(x, z), z, 0, 1))); r.computeBoundingSphere(); this.root.add(r); });
    // 大橋上弦霓虹燈管與河面倒影
    const rot = Math.atan2(BRIDGE.dir[0], BRIDGE.dir[1]); for (const [t, m] of [[-5.35, pk], [5.35, cy]]) for (const y of [7.95, 0.62]) { const [x, z] = bridgePoint(BRIDGE.length / 2, t), b = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, BRIDGE.length), y > 1 ? m : vio); b.position.set(x, y, z); b.rotation.y = rot; this.root.add(b); }
    const glow = T.glow(), geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.mirror = [-1, 1].map((s) => { const m = new THREE.MeshBasicMaterial({ map: glow, color: s < 0 ? '#ff2f9d' : '#22d8ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), r = new THREE.InstancedMesh(geo, m, 26); for (let i = 0; i < 26; i++) { const [x, z] = bridgePoint(66 + i * 12.5, s * (11 + (i % 3) * 4)); r.setMatrixAt(i, mat4(x, WATER_Y + 0.07, z, rot + Math.PI / 2, new THREE.Vector3(4 + (i % 4) * 1.6, 1, 26 + (i % 5) * 5))); } r.frustumCulled = false; this.root.add(r); return m; });
    this.updaters.push((dt, t) => this.mirror.forEach((m, i) => (m.opacity = (0.12 + this.night * 0.3) * (0.82 + 0.18 * Math.sin(t * 1.7 + i * 2)))));
  }

  // ---------- 夜間照明 ----------
  streetLamps() {
    const spots = [], seen = [];
    const along = (pts, hw, gap, filt) => { let acc = 8, side = 1; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len; let t = acc; for (; t < len; t += gap) { side = -side; const x = a[0] + ux * t + uz * side * (hw + 0.55), z = a[1] + uz * t - ux * side * (hw + 0.55); if (filt && !filt(x, z)) continue; if (seen.some((s) => Math.hypot(s[0] - x, s[1] - z) < 11)) continue; seen.push([x, z]); spots.push([x, z, Math.atan2(-uz * side, ux * side)]); } acc = t - len; } };
    const ok = (x, z) => { if (x < -425 || x > 560 || z > 1240 || z < -260 || this.colliders.inside(x, z, 0, 0.25)) return false; const n = this.map.nearest(x, z, 8); return n && n.dist > n.seg.road.hw + 0.3; };
    for (const q of [...this.map.roads].sort((a, b) => b.hw - a.hw)) if (!q.decorative && !q.bridge && !q.freeway && q.cls !== 'service') along(q.pts, q.hw, q.city ? 31 : 25, ok);
    along([bridgePoint(0), bridgePoint(BRIDGE.length)], 4.1, 24);
    const pole = new Kit(), key = {}; pole.cyl(key, '#6d7478', 0.07, 0.11, 6, 0, 3, 0, 7); pole.beam(key, '#6d7478', new THREE.Vector3(0, 5.9, 0), new THREE.Vector3(0, 6.25, 1.5), 0.09); pole.box(key, '#555b5f', 0.34, 0.12, 0.8, 0, 6.24, 1.75);
    const head = new THREE.BoxGeometry(0.28, 0.06, 0.7); head.translate(0, 6.16, 1.75); const pool = new THREE.CircleGeometry(6.5, 24); pool.rotateX(-Math.PI / 2); pool.translate(0, 0.11, 2);
    this.lampMat = new THREE.MeshBasicMaterial({ color: 0x777777 }); this.poolMat = new THREE.MeshBasicMaterial({ map: T.glow('rgba(255,205,130,1)', 'rgba(255,190,110,0)'), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12 });
    const ims = [new THREE.InstancedMesh(pole.geometry(key), M.metal, spots.length), new THREE.InstancedMesh(head, this.lampMat, spots.length), new THREE.InstancedMesh(pool, this.poolMat, spots.length)];
    spots.forEach((s, i) => { const m = mat4(s[0], 0, s[1], s[2]); ims.forEach((im) => im.setMatrixAt(i, m)); this.lamps.push([s[0] + Math.sin(s[2]) * 1.75, 5.9, s[1] + Math.cos(s[2]) * 1.75]); });
    ims.forEach((im) => { im.computeBoundingSphere(); this.root.add(im); }); ims[0].castShadow = true; ims[2].renderOrder = 5; this.poolMesh = ims[2];
  }

  lanterns() { // 橫跨老街的紅燈籠
    const pts = [], line = []; let next = 6, d = 0; const road = this.oldRoad;
    for (let i = 0; i < road.pts.length - 1; i++) { const a = road.pts[i], b = road.pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len; while (next < d + len) { const t = next - d, x = a[0] + ux * t, z = a[1] + uz * t; next += 13; if (x < -150) continue; let prev = null; for (let k = -4; k <= 4; k++) { const o = (k / 4) * (road.hw + 1.2), y = 6.6 - (1 - (k / 4) ** 2) * 0.9, p = [x + uz * o, y, z - ux * o]; if (prev) line.push(...prev, ...p); prev = p; if (Math.abs(k) < 4) pts.push(p); } } d += len; }
    const k = new Kit(), key = {}; k.sph(key, '#d92a1b', 0.27, 0, -0.35, 0, 1, 1.05, 1, 10); k.cyl(key, '#e8b33c', 0.13, 0.13, 0.08, 0, -0.06, 0, 8); k.cyl(key, '#e8b33c', 0.13, 0.13, 0.08, 0, -0.64, 0, 8); k.cyl(key, '#e8b33c', 0.03, 0.05, 0.24, 0, -0.8, 0, 5);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: 0xff3a14, emissiveIntensity: 0.15 }), im = new THREE.InstancedMesh(k.geometry(key), mat, pts.length); pts.forEach((p, i) => im.setMatrixAt(i, mat4(...p))); im.computeBoundingSphere(); this.root.add(im); this.nightMats.push([mat, 0.12, 1.5]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(line, 3)); this.root.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#4a3a30' })));
    this.lanternCount = pts.length;
  }

  // ---------- 標示 ----------
  labels() {
    this.sprites = []; const cache = {}, sprite = (t, h, x, y, z, far) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0, fog: false })); s.scale.set(h * t.userData.aspect, h, 1); s.position.set(x, y, z); s.renderOrder = 8; this.root.add(s); this.sprites.push({ s, far }); return s; };
    const spots = [];
    for (const road of [...this.map.roads].sort((a, b) => b.hw - a.hw)) {
      if (road.decorative || road.freeway || road.cls === 'service') continue; if (road.bridge) { const b = road.name === IRON.name ? IRON : BRIDGE, [x, z] = bridgePoint(60, 0, b); sprite(T.label(b.name, { bg: b === IRON ? '#46606e' : '#b3261e' }), 1.7, x, 10.6, z, 150); continue; }
      let acc = 30; for (let i = 0; i < road.pts.length - 1; i++) { const a = road.pts[i], b = road.pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]); for (; acc < len; acc += 85) { const x = a[0] + ((b[0] - a[0]) * acc) / len, z = a[1] + ((b[1] - a[1]) * acc) / len; if (x < -425 || x > 550 || z > 1290 || spots.some((s) => Math.hypot(s[0] - x, s[1] - z) < (s[2] === road.name ? 60 : 16))) continue; spots.push([x, z, road.name]); cache[road.name] ||= T.label(road.name); sprite(cache[road.name], 1.25, x, 7.6, z, 95); } acc -= len; }
    }
    for (const p of this.places) sprite(T.label(`${p.icon} ${p.name}`, { bg: 'rgba(255,255,255,.96)', fg: '#202124', border: p.color }), 2.3, p.pos[0], { bridge: 12.5, fuxing: 17, guangfu: 14, butterfly: 9.5, circle: 13, iron: 13.5, puppet: 15, office: 22, sugar: 30, hsr: 18.5, service: 13, ic230: 11, ic235: 11 }[p.id] || 14, p.pos[1], 300);
  }

  mountains() {
    const r = rng(3), mk = (R, hs, col, f) => { const N = 160, pos = [], ix = []; const ph = [r() * 6, r() * 6, r() * 6]; for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, east = 0.35 + 0.65 * Math.pow(Math.max(0, Math.cos(a - 0.2) * 0.5 + 0.5), 2), h = hs * east * (0.55 + 0.25 * Math.sin(a * 7 + ph[0]) + 0.16 * Math.sin(a * 17 + ph[1]) + 0.1 * Math.sin(a * 41 + ph[2])); pos.push(Math.cos(a) * R, -20, Math.sin(a) * R, Math.cos(a) * R, Math.max(2, h), Math.sin(a) * R); if (i) { const k = (i - 1) * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, fog: false })); m.renderOrder = -5 + f; m.frustumCulled = false; this.root.add(m); return { m, col: new THREE.Color(col), f }; };
    this.hills = [mk(1500, 260, '#7f93a8', 0), mk(1150, 120, '#6d8a76', 1)];
  }

  /** 視野距離縮短時，把遠山等比例拉近，看起來大小不變 */
  setRange(far) { for (const h of this.hills) h.m.scale.setScalar(Math.min(1, (far * 0.92) / 1500)); }
  setAtmosphere(night, horizon, mid) {
    this.night = night; if (mid) this.water.color.set('#7f9da0').lerp(mid, 0.16 + 0.36 * Math.min(1, night * 1.6)); // 河面跟著晚霞染紫紅
    for (const [m, d, n] of this.nightMats) m.emissiveIntensity = d + (n - d) * night;
    for (const m of this.town.mats) m.emissiveIntensity = night * 0.95;
    M.glow.emissiveIntensity = 0.12 + night * 1.5; M.red.emissiveIntensity = 0.12 + night * 1.6;
    for (const e of this.glbGlow || []) e.m.emissiveIntensity = e.i * (0.18 + night * 0.95);
    this.lampMat.color.set(0x8a8a86).lerp(new THREE.Color(3.2, 2.5, 1.5), night); this.poolMat.opacity = night * 0.42; this.poolMesh.visible = night > 0.02;
    for (const h of this.hills) h.m.material.color.copy(h.col).lerp(horizon, h.f ? 0.45 : 0.68).multiplyScalar(1 - night * 0.35);
  }

  update(dt, t, focus, camera) {
    this.uTime.value = t; this.focus = focus; for (const h of this.hills) h.m.position.set(camera.position.x, 0, camera.position.z); for (const u of this.updaters) u(dt, t);
    for (const { s, far } of this.sprites) { const d = camera.position.distanceTo(s.position), o = THREE.MathUtils.clamp((far - d) / (far * 0.25), 0, 1) * THREE.MathUtils.clamp((d - 5) / 8, 0, 1); s.material.opacity = o; s.visible = o > 0.02; }
  }
}
