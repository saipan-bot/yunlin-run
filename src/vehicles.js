// 車隊：霓虹超跑、巡守警車、小綿羊與路上搶來的小客車，負責停放、上下車、碰撞、警燈與尾焰
import * as THREE from 'three';
import { FREEWAY, fwPos, Colliders, bridgePoint, deckAt, heightAt } from './geo.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { batch } from './modelLoader.js';
import { glow } from './textures.js';
import { HP } from './damage.js';

export const TYPES = {
  scooter: { file: 'player_scooter.glb', name: '台灣小綿羊', icon: '🛵', cruise: 17, run: 27, acc: 10.5, push: 15, turn: 2.35, r: 0.75, half: 0, len: 2.1, cam: 8.2, eye: [1.52, 0.12], noise: 1, fcruise: 24, frun: 30 },
  sports: { file: 'gta_sports_car.glb', name: '霓虹超跑', icon: '🏎️', car: true, nos: true, cruise: 28, run: 43, acc: 19, push: 36, turn: 2.15, r: 1.02, half: 1.2, len: 4.4, cam: 9.6, eye: [1.12, 0.75], noise: 1.5, fcruise: 44, frun: 80 },
  police: { file: 'gta_police_car.glb', name: '雲林巡守警車', icon: '🚓', car: true, nos: true, cruise: 25, run: 36, acc: 16, push: 26, turn: 2.1, r: 1, half: 1.25, len: 4.5, cam: 10, eye: [1.3, 0.85], noise: 1.25, fcruise: 40, frun: 72 },
  sedan: { name: '路上小客車', icon: '🚗', car: true, cruise: 21, run: 27, acc: 11, push: 14, turn: 2, r: 0.92, half: 1, len: 3.7, cam: 9.2, eye: [1.3, 0.7], noise: 1.2, fcruise: 38, frun: 45 },
  truck: { file: 'freeway_semi_truck.glb', name: '國道聯結大貨車', icon: '🚛', car: true, heavy: true, cruise: 20, run: 26, acc: 8, push: 11, turn: 1.25, r: 1.3, half: 5.2, len: 13.5, cam: 17, eye: [2.75, 5.3], noise: 1.7, fcruise: 32, frun: 40 },
  armored: { file: 'heist_armored_van.glb', name: '雲林押運裝甲車', icon: '🚐', car: true, heavy: true, siren: true, cruise: 33, run: 45, acc: 13.5, push: 18, turn: 1.75, r: 1.12, half: 2.1, len: 6.4, cam: 12, eye: [2.02, 1.45], noise: 1.6, fcruise: 45, frun: 58.3 },
};
const WHEEL = /wheel|輪/i, NOT = /well|cover|guard|arch/i, RIDER = /rider|driver|helmet|騎士|person|human/i;

/** 把不發光、沒貼圖的小零件烘成頂點色合併，減少每台車的繪製次數；車漆、玻璃、燈具保留原材質 */
const DULL = [0.25, 0.85].map((metalness, i) => new THREE.MeshStandardMaterial({ name: `trim_baked${i}`, vertexColors: true, metalness, roughness: i ? 0.32 : 0.7 }));
function slim(g, shell = false) {
  const sets = [[], []]; g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), PAINT = /^(car_)?paint|car_white|lacquer|mint/i, size = (o) => (o.isMesh ? o.geometry.attributes.position.count : 0);
  const plain = (o) => o.isMesh && !o.material.transparent && !/glass|tire|rim|black|dark|trim|light|neon|siren|signal|sign|chrome|well|seat/i.test(o.material.name || '');
  const skin = shell && !g.children.some((o) => o.isMesh && (o.name === 'paint' || PAINT.test(o.material.name || ''))) ? g.children.filter(plain).sort((a, b) => size(b) - size(a))[0] : null;
  for (const o of [...g.children]) {
    const m = o.material; if (!o.isMesh || Array.isArray(m)) continue; const n = m.name || '', lit = m.emissive && m.emissiveIntensity > 0 && m.emissive.getHex() !== 0;
    if (!m.color || m.map || m.transparent || lit || /paint|white|lacquer|mint|siren|glass|light|neon|signal|sign/i.test(n) || /paint/.test(o.name) || o === skin) { o.castShadow = !lit && !m.transparent && !/signal|sign|light|neon|siren/i.test(n); continue; }
    const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), k = q.attributes.position.count, old = m.vertexColors && q.attributes.color, c = new Float32Array(k * 3), out = new THREE.BufferGeometry();
    for (let i = 0; i < k; i++) { c[i * 3] = m.color.r * (old ? old.getX(i) : 1); c[i * 3 + 1] = m.color.g * (old ? old.getY(i) : 1); c[i * 3 + 2] = m.color.b * (old ? old.getZ(i) : 1); }
    if (!q.attributes.normal) q.computeVertexNormals(); out.setAttribute('position', q.attributes.position); out.setAttribute('normal', q.attributes.normal); out.setAttribute('color', new THREE.BufferAttribute(c, 3)); out.applyMatrix4(inv.clone().multiply(o.matrixWorld));
    sets[(m.metalness || 0) > 0.5 ? 1 : 0].push(out); o.removeFromParent();
  }
  sets.forEach((s, i) => { if (!s.length) return; const o = new THREE.Mesh(mergeGeometries(s), DULL[i]); o.castShadow = true; g.add(o); }); return g;
}

/** 把模型整理成「車身＋四輪樞紐＋騎士」，同材質合批後再複製給每一台 */
function template(src) {
  src.updateMatrixWorld(true); const root = new THREE.Group(), body = new THREE.Group(), parts = { wheel: [], rider: [] }; body.name = 'body0'; root.add(body);
  (function find(o) { for (const c of [...o.children]) { const k = RIDER.test(c.name) ? 'rider' : WHEEL.test(c.name) && !NOT.test(c.name) ? 'wheel' : ''; if (k) parts[k].push(c); else find(c); } })(src);
  const pull = (o, c) => { let g = batch(o); if (g === o) { g = new THREE.Group(); o.traverse((m) => { if (m.isMesh) { const q = new THREE.Mesh(m.geometry.clone().applyMatrix4(m.matrixWorld), m.material); q.castShadow = true; g.add(q); } }); } if (c) g.traverse((m) => m.isMesh && m.geometry.translate(-c.x, -c.y, -c.z)); return g; };
  for (const w of parts.wheel) { const b = new THREE.Box3().setFromObject(w), c = b.getCenter(new THREE.Vector3()), piv = new THREE.Group(), g = slim(pull(w, c)); g.name = 'spin'; piv.name = (/_[fmr][lr]\b/i.test(w.name) ? /_f[lr]\b/i.test(w.name) : c.z > 0) ? 'axleF' : 'axleR'; piv.userData.r = Math.max(0.15, (b.max.y - b.min.y) / 2); piv.position.copy(c); piv.add(g); body.add(piv); }
  for (const r of parts.rider) { const g = pull(r); g.name = 'rider'; body.add(g); }
  for (const o of [...parts.wheel, ...parts.rider]) o.removeFromParent();
  const b = slim(pull(src), true); b.name = 'shell'; body.add(b); return root;
}

export class Vehicle {
  constructor(type, group) {
    this.type = type; this.T = TYPES[type]; this.group = group; this.body = group.getObjectByName('body0'); this.spins = []; this.axles = []; this.riders = []; this.red = []; this.blue = []; this.x = this.z = this.h = this.speed = 0; this.siren = false; this.ai = false; this.used = false; this.hp = this.maxHp = HP[type]; this.tiltX = this.tiltZ = 0; this.skin = this.burn = this.look = null; this.wrecked = false; const own = new Map();
    group.traverse((o) => {
      if (o.name === 'spin') this.spins.push(o); else if (o.name === 'axleF') this.axles.push(o); else if (o.name === 'rider') this.riders.push(o);
      if (o.isMesh && /siren/i.test(o.material.name || '')) { const m = o.material; if (!own.has(m)) { const c = m.clone(); own.set(m, c); (/red/i.test(m.name) ? this.red : this.blue).push(c); } o.material = own.get(m); }
    });
    for (const r of this.riders) r.visible = false;
  }
  get pos() { return this.group.position; }
  place(x, z, h, y) { this.x = x; this.z = z; this.h = h; const deck = deckAt(x, z, 5); this.group.position.set(x, y ?? (deck ? 0.08 : heightAt(x, z, this.group.position.y) + 0.05), z); this.group.rotation.y = h; }
  /** 拿掉這台車專屬的損壞外觀，還原成原本材質 */
  bare() { if (!this.skin) return; for (const [o, m, w] of this.skin.list) { o.material = m; w.dispose(); } this.skin = null; }
  /** 換新金屬車漆：找車漆材質，找不到就挑面數最多的車殼 */
  repaint(color) {
    this.bare();
    const col = new THREE.Color(color), found = [], shell = this.group.getObjectByName('shell') || this.group; let top = null;
    shell.traverse((o) => { if (!o.isMesh || !o.material.color || o === this.under || o.material.transparent) return; const n = o.material.name || ''; if (o.name === 'paint' || /^(car_)?paint|car_white|lacquer|mint/i.test(n)) found.push(o); else if (!/glass|tire|rim|black|dark|trim|light|neon|siren|signal|sign|chrome|well|seat/i.test(n) && !o.material.map) { const c = o.geometry.attributes.position.count; if (!top || c > top.c) top = { c, o }; } });
    if (!found.length && top) found.push(top.o); const hsl = col.getHSL({ h: 0, s: 0, l: 0 });
    found.forEach((o, i) => { if (!o.userData.own) { o.material = o.material.clone(); o.userData.own = true; } o.material.color.setHSL((hsl.h + i * 0.045) % 1, hsl.s, hsl.l * (i ? 0.62 : 1)); if ('metalness' in o.material) { o.material.metalness = Math.max(0.62, o.material.metalness); o.material.roughness = Math.min(0.3, o.material.roughness); } if (o.material.vertexColors && o.name !== 'paint') { o.material.vertexColors = false; o.material.needsUpdate = true; } });
    this.color = col; this.paint = color; return found.length;
  }
  roll(d, steer = 0) { for (const s of this.spins) s.rotation.x += d / s.parent.userData.r; for (const a of this.axles) a.rotation.y = steer; }
}

export class Fleet {
  constructor(scene, world, map, models, traffic) {
    Object.assign(this, { scene, world, map, traffic }); this.list = []; this.ghosts = []; this.tpl = {}; this.traffic.fleet = this;
    for (const [k, T] of Object.entries(TYPES)) if (T.file) this.tpl[k] = template(models.clone(T.file));
    const g = new THREE.Group(), b = new THREE.Group(), [a, c, l] = traffic.parts.car; b.name = 'body0'; for (const [q, m] of [[a, traffic.parts.mat], [c, traffic.parts.mat], [l, traffic.lightMat]]) { const o = new THREE.Mesh(q, m); o.castShadow = m !== traffic.lightMat; o.name = q === a ? 'paint' : ''; b.add(o); } g.add(b); this.tpl.sedan = g;
    this.halo = glow(); this.fireGeo = new THREE.ConeGeometry(0.15, 1, 12, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -0.5);
    this.flashes = [0xff1c34, 0x2450ff].map((c) => { const l = new THREE.PointLight(c, 0, 34, 1.25); scene.add(l); return l; }); // 紅藍警燈輪流照亮路面
    const lit = (color, map) => new THREE.MeshBasicMaterial({ color, map, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide });
    this.lit = { stop: () => lit('#ff2a20', this.halo), beam: lit('#ffe2b0', this.beamTex()), pool: lit('#ffdca8', this.halo) };
    const beam = (x) => { const g = new THREE.PlaneGeometry(1, 13, 1, 1), p = g.attributes.position; for (let i = 0; i < 4; i++) { const far = p.getY(i) > 0; p.setXYZ(i, x + Math.sign(p.getX(i)) * (far ? 2.1 : 0.16) + (far ? x * 0.7 : 0), far ? -0.42 : 0, far ? 13 : 0); } return g; };
    this.beamGeo = [beam(-0.62), beam(0.62)]; this.stopGeo = new THREE.PlaneGeometry(1.5, 0.95); this.poolGeo = new THREE.PlaneGeometry(6.4, 13).rotateX(-Math.PI / 2);
  }
  beamTex() { const c = document.createElement('canvas'); c.width = 32; c.height = 64; const g = c.getContext('2d'), a = g.createLinearGradient(0, 64, 0, 0); a.addColorStop(0, 'rgba(255,255,255,.95)'); a.addColorStop(0.35, 'rgba(255,255,255,.32)'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, 32, 64); g.globalCompositeOperation = 'destination-in'; const b = g.createLinearGradient(0, 0, 32, 0); b.addColorStop(0, 'rgba(0,0,0,0)'); b.addColorStop(0.5, '#000'); b.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = b; g.fillRect(0, 0, 32, 64); return new THREE.CanvasTexture(c); }
  /** 頭燈光束與尾燈光暈 */
  lamps(v) {
    const car = v.T.car, L = v.T.len / 2; v.stopM = this.lit.stop(); v.stops = new THREE.Group(); for (const x of car ? [-0.62, 0.62] : [0]) { const o = new THREE.Mesh(this.stopGeo, v.stopM); o.position.set(x, car ? 0.66 : 0.72, -L - 0.06); v.stops.add(o); } const spill = new THREE.Mesh(this.stopGeo, v.stopM); spill.rotation.x = -Math.PI / 2; spill.scale.set(2.2, 2.6, 1); spill.position.set(0, 0.06, -L - 1.1); v.stops.add(spill); v.body.add(v.stops);
    v.head = new THREE.Group(); for (const g of this.beamGeo) { const o = new THREE.Mesh(g, this.lit.beam); o.position.set(car ? 0 : g === this.beamGeo[0] ? 0.62 : -0.62, car ? 0.62 : 0.95, L - 0.05); v.head.add(o); } const p = new THREE.Mesh(this.poolGeo, this.lit.pool); p.position.set(0, 0.07, L + 6.2); v.head.add(p); v.group.add(v.head); v.head.visible = false;
  }
  make(type, x, z, h, opt = {}) {
    const v = new Vehicle(type, this.tpl[type].clone(true)); if (opt.color) { const p = v.group.getObjectByName('paint'); if (p) { p.material = p.material.clone(); p.material.color.copy(opt.color); } }
    if (v.T.nos) { // 車底霓虹與尾焰
      const m = new THREE.MeshBasicMaterial({ map: this.halo, color: type === 'sports' ? '#ff2fa8' : '#3060ff', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }); v.under = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 7).rotateX(-Math.PI / 2), m); v.under.position.y = 0.05; v.group.add(v.under);
      const f = (c, s) => { const q = new THREE.Mesh(this.fireGeo, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); q.userData.s = s; return q; }; v.fire = new THREE.Group(); for (const s of [-1, 1]) for (const [c, k] of [['#7a3cff', 1.35], ['#39c8ff', 0.8]]) { const q = f(c, k); q.position.x = s * 0.5; v.fire.add(q); } v.fire.position.set(0, 0.36, -v.T.len / 2 + 0.05); v.fire.visible = false; v.body.add(v.fire);
    }
    this.lamps(v); Object.assign(v, { ai: !!opt.ai, home: !!opt.home, color: opt.color }); v.place(x, z, h); this.scene.add(v.group); if (opt.ghost) { v.ghost = opt.ghost; this.ghosts.push(v); } else this.list.push(v); return v;
  }
  remove(v) { this.scene.remove(v.group); v.gone = true; v.bare(); v.under?.geometry.dispose(); v.stopM?.dispose(); this.list = this.list.filter((q) => q !== v); this.ghosts = this.ghosts.filter((q) => q !== v); }
  /** 路邊停車格：找離指定點最近的道路，靠右停；被房子擋到就往前後挪 */
  curb(type, x, z) {
    const T = TYPES[type], q = this.map.nearest(x, z, 60, (r) => !r.decorative && !r.bridge && !r.freeway); if (!q) return null;
    for (const d of [9, -9, 14, -14, 19, -19, 25, -25]) for (const side of [1, -1]) {
      const off = Math.max(1.3, q.seg.road.hw - (T.car ? 0.75 : 0.35)) * side, px = q.x + q.ux * d - q.uz * off, pz = q.z + q.uz * d + q.ux * off, h = Math.atan2(q.ux * side, q.uz * side), n = this.map.nearest(px, pz, 12, (r) => !r.decorative);
      if (!n || Math.hypot(n.x - px, n.z - pz) > n.seg.road.hw + 0.4 || this.world.colliders.hits(Colliders.box(px, pz, T.car ? 2 : 0.9, T.len, h, 1.6), 0.15) || this.list.some((v) => Math.hypot(v.x - px, v.z - pz) < 5.4)) continue; return [px, pz, h];
    }
    return null;
  }
  park(type, x, z) { const c = this.curb(type, x, z); return c && this.make(type, ...c, { home: true }); }
  /** 重新擺車；start＝轉運站前並排的超跑與小綿羊 */
  reset(places, start) {
    for (const v of [...this.list]) this.remove(v); const by = Object.fromEntries(places.map((p) => [p.id, p])), at = (id) => by[id]?.trigger;
    if (start) { const [x, z, h] = start, rx = -Math.cos(h), rz = Math.sin(h); this.first = this.make('sports', x + rx * 2.1, z + rz * 2.1, h, { home: true }); this.make('scooter', x - rx * 1.5, z - rz * 1.5, h, { home: true }); }
    const [bx, bz] = bridgePoint(-26); this.park('sports', bx, bz); this.park('police', bx + 12, bz + 14); this.park('scooter', bx - 14, bz + 8);
    for (const [id, ...ts] of [['oldstreet', 'sports', 'scooter'], ['market', 'scooter', 'police'], ['soy', 'sports', 'scooter'], ['fuxing', 'sports', 'scooter'], ['guangfu', 'police', 'scooter'], ['butterfly', 'sports'], ['station', 'police'], ['circle', 'sports', 'scooter'], ['puppet', 'scooter', 'police'], ['office', 'armored', 'police', 'sports'], ['sugar', 'sports', 'scooter'], ['iron', 'sports', 'scooter'], ['hsr', 'police', 'sports'], ['ic230', 'sports', 'scooter'], ['ic235', 'sports', 'police']]) { const p = at(id); if (p) for (const t of ts) { const v = this.park(t, p[0], p[1]); if (t === 'armored') this.armored = v; } }
    const FP = FREEWAY.plaza, lot = (type, s, o, turn = 0) => { const [x, z, h] = fwPos(s, o); return this.make(type, x, z, h + turn, { home: true }); };
    this.truck = lot('truck', FP.s.s - 26, -40.5); lot('sports', FP.s.s + 2, -40, Math.PI / 2); lot('police', FP.s.s + 6, -40, Math.PI / 2); lot('truck', FP.n.s + 26, 40.5, Math.PI); lot('sports', FP.n.s - 2, 40, -Math.PI / 2); lot('scooter', FP.n.s - 6, 41, -Math.PI / 2); // 西螺服務區
  }
  /** 可以上車的車：停放中的，或正開過身邊的 */
  reach(P) {
    const p = P.pos, R = P.riding ? 4.6 : 3.6; let best = null; for (const v of this.list) { if (v.driver || v.locked || v.wrecked || v.burn != null || (v.ai && Math.abs(v.speed) > 7)) continue; let d; if (v.T.heavy) { const s = Math.sin(v.h), c = Math.cos(v.h), k = Math.max(-v.T.half - 0.2, Math.min(v.T.half + 0.2, (p.x - v.x) * s + (p.z - v.z) * c)); d = Math.hypot(p.x - v.x - s * k, p.z - v.z - c * k) - 1.2; } else d = Math.hypot(v.x - p.x, v.z - p.z) - (v.T.car ? 0.7 : 0); if (Math.abs(v.pos.y - p.y) < 2 && d < R && (!best || d < best.d)) best = { d, v }; }
    if (best) return best; const b = this.world.freeway?.near(P, R); if (b) return { d: b.d, agent: b, type: b.type }; const a = this.traffic.near(p, R); return a && { d: a.d, agent: a, type: a.g.o.kind === 'car' ? 'sedan' : 'scooter' };
  }
  hijack(a) { const o = a.fw ? this.world.freeway.take(a) : this.traffic.take(a), v = this.make(o.type, o.x, o.z, o.h, { color: o.type === 'sedan' ? o.color : null }); if (a.fw) v.speed = o.v; if (a.a.hp) { v.hp = a.a.hp; a.a.hp = undefined; } return v; }
  /** 圓形近似的車對車碰撞；回傳法線並記下撞到誰 */
  block(p, r, self) {
    let hit = null; this.struck = null; for (const v of this.ghosts.length ? [...this.list, ...this.ghosts] : this.list) { const far = v.T.heavy ? v.T.half + 3.8 : 5; if (v === self || v.off || Math.abs(p.x - v.x) > far || Math.abs(p.z - v.z) > far || Math.abs(p.y - v.pos.y) > 2) continue; const s = Math.sin(v.h), c = Math.cos(v.h); for (const f of v.T.heavy ? [-v.T.half, -v.T.half / 2, 0, v.T.half / 2, v.T.half] : v.T.half ? [-v.T.half, 0, v.T.half] : [0]) { const ex = p.x - v.x - s * f, ez = p.z - v.z - c * f, d = Math.hypot(ex, ez), R = r + v.T.r * 0.92; if (d < R && d > 1e-4) { p.x += (ex / d) * (R - d); p.z += (ez / d) * (R - d); hit = [ex / d, ez / d]; this.struck = v; } } } return hit;
  }
  update(dt, t, P, night, eye) {
    const p = eye || P.pos, beat = (t * 5.2) % 1, on = beat < 0.5, blink = (t * 21) % 1 < 0.62; let near = null;
    for (const v of [...this.list, ...this.ghosts]) {
      const d = this.eyes ? Math.min(...this.eyes.map((q) => Math.hypot(v.x - q.x, v.z - q.z))) : Math.hypot(v.x - p.x, v.z - p.z); v.group.visible = d < (v.ghost ? 420 : 210) && !v.off; if (!v.group.visible && !v.home && !v.ai && !v.driver && !v.ghost && d > 230) { this.remove(v); continue; }
      const mine = !!v.driver || !!v.ghost; for (const r of v.riders) r.visible = mine && (v.ghost || v.driver.view !== 1);
      for (const [set, k] of [[v.red, on], [v.blue, !on]]) for (const m of set) m.emissiveIntensity = v.siren ? (k && blink ? 9 : 0.15) : v.wrecked || v.type === 'armored' ? 0 : 0.5;
      if (v.under) { const c = v.under.material; if (v.type === 'police') { c.color.set(on ? '#ff1c34' : '#2450ff'); c.opacity = v.siren ? 0.55 + night * 0.35 : 0; } else { c.color.setHSL(0.9 - 0.16 * (0.5 + 0.5 * Math.sin(t * 1.3 + v.x)), 1, 0.55); c.opacity = 0.3 + night * 0.55; } v.under.visible = c.opacity > 0.01 && d < 120; }
      if (v.fire) { const f = v.ghost ? v.ghost.nitro : v.driver?.nosOn; v.fire.visible = !!f; if (f) for (const q of v.fire.children) q.scale.set(1, 1, q.userData.s * (0.8 + Math.random() * 0.6)); }
      const lit = d < 130 && (mine || (v.ai && v.type === 'police')); v.head.visible = lit && night > 0.12; const br = v.brake || 0, ops = (lit ? 0.16 + night * 0.24 : 0) + br * 0.95; v.stopM.opacity = Math.min(1, ops); v.stops.visible = ops > 0.01 && d < 160;
      if (v.siren && d < 90 && (!near || d < near.d)) near = { d, v };
    }
    this.siren = near ? 1 - near.d / 90 : 0; this.sirenMine = !!near && near.v === P.car; const [fr, fb] = this.flashes, pow = near && near.d < 70 ? 30 + night * 85 : 0; fr.intensity = on && blink ? pow : pow * 0.05; fb.intensity = !on && blink ? pow : pow * 0.05;
    if (near) { const s = Math.sin(near.v.h), c = Math.cos(near.v.h); fr.position.set(near.v.x - c * 0.9 + s, near.v.pos.y + 2.1, near.v.z + s * 0.9 + c); fb.position.set(near.v.x + c * 0.9 + s, near.v.pos.y + 2.1, near.v.z - s * 0.9 + c); }
    this.lit.beam.opacity = 0.1 + night * 0.26; this.lit.pool.opacity = 0.06 + night * 0.3;
  }
}
