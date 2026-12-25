// 《逃離雲林》雙城主線：北線衝西螺大橋、南線趕高鐵末班車、國道線衝中沙大橋；物資、倒數、封鎖線、三角錐路障與兩座撤離光門
import * as THREE from 'three';
import { BRIDGE, Colliders, bridgeCoord, bridgePoint, fwAt, fwPos, fwZ, heightAt } from './geo.js';
import { Kit, M } from './meshkit.js';
import { coneGeo, signMaterial } from './fallbacks.js';
import { canvas, glow, tex } from './textures.js';

const BEST = 'yunlin.escape.best', V = (x, y, z) => new THREE.Vector3(x, y, z);
export const LIMIT = 330, GATE_S = -2.2, GRAB = 5, START = [-59, 84, Math.PI], PAY = 1500, PRIZE = 10000;
export const SOUTH_Z = 345, STAGES = [
  { place: 'oldstreet', icon: '🗺️', title: '老街取捷徑圖', goal: '閃開騎樓的熱情鄉親，到延平老街文化館拿「西螺巷弄捷徑圖」', got: '取得西螺巷弄捷徑圖！小地圖開始顯示全鎮鄉親動向', item: 'map' },
  { place: 'market', icon: '⛽', title: '東市場氮氣補給', goal: '繞過菜農阿伯與買菜阿嬤，搶拿備用汽油與氮氣瓶', got: '氮氣灌滿、馬力提升！醬油誘餌 +2', item: 'gas' },
  { place: 'soy', icon: '🗝️', title: '丸莊曬甕場拿鑰匙', goal: '從里長伯眼皮底下，拿走丸莊的「大橋鐵閘門鑰匙」', got: '大橋鐵閘門鑰匙到手！護甲 +50，醬油誘餌 +1', item: 'key' },
  { place: 'fuxing', icon: '🧧', title: '求太平媽開路', goal: '突破福興宮廟埕人牆，求得「太平媽開路平安符」', got: '太平媽開路！西螺大橋封鎖解除', item: 'amulet' },
  { place: null, icon: '🌉', title: '五星衝橋大逃亡', goal: '五星通緝！甩開警車、閃過路障，衝過西螺大橋逃往彰化', got: '', item: null },
];
/** 南線：虎尾出發，趕高鐵末班車 */
const SOUTH = [
  { place: 'puppet', icon: '🎭', title: '布袋戲館拿密道圖', goal: '到雲林布袋戲館，拿藏在戲棚下的「雙城密道圖」', got: '取得雙城密道圖！小地圖開始顯示全區鄉親動向', item: 'map' },
  { place: 'office', icon: '🎫', title: '合同廳舍偷通關證', goal: '溜進虎尾合同廳舍，摸走值班桌上的「高鐵通關證」', got: '高鐵通關證到手！護甲 +50，醬油誘餌 +2', item: 'pass' },
  { place: 'sugar', icon: '🧪', title: '糖廠高能乙醇', goal: '衝過五分車平交道，到虎尾糖廠搬走「高能乙醇氮氣桶」', got: '高能乙醇灌滿！馬力大增、護甲全滿，末班車進站了', item: 'ethanol' },
  { place: null, icon: '🚄', title: '末班高鐵大撤離', goal: '五星通緝！甩開警車，衝到高鐵雲林站搭上末班車', got: '', item: null },
];
/** 國道線：西螺服務區拿 eTag，北衝中沙大橋 */
const NORTH1 = [
  { place: 'service', icon: '🛣️', title: '服務區拿 eTag 通行證', goal: '上國道一號，到西螺服務區北上廣場拿「國道 eTag 通行證」', got: 'eTag 通行證到手！氮氣灌滿、護甲 +50，醬油誘餌 +1', item: 'etag' },
  { place: null, icon: '🌁', title: '北衝中沙大橋', goal: '五星通緝！國道警察在中沙大橋布下封鎖線，衝過去逃往彰化', got: '', item: null },
];
export const ROUTES = { n: STAGES, s: SOUTH, f: NORTH1 }, SIDE_NAME = { n: '北線　西螺大橋', s: '南線　高鐵末班車', f: '國道線　中沙大橋' };
export const clock = (s) => { const n = Math.max(0, Math.ceil(s)); return `${String((n / 60) | 0).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`; };
export const grade = (hp, used) => (hp >= 60 && used <= 130 ? 'S' : hp >= 25 && used <= 215 ? 'A' : 'B');

export class Escape {
  constructor(scene, world, models, places, locals, fx, sound, ui) {
    Object.assign(this, { scene, world, locals, fx, sound, ui }); this.byId = Object.fromEntries(places.map((p) => [p.id, p])); this.on = false; this.reset(); this.makeGate(models); this.makeItems(); this.makeCones(); this.makeExit(); this.setGate(true, true); this.show(false);
  }
  reset() { Object.assign(this, { prog: { n: 0, s: 0, f: 0 }, side: 'n', zone: 'n', time: LIMIT, decoys: 2, cash: 0, inv: 0, grace: 4, hits: 0, thrown: 0, over: null, rallied: false, lastTick: 99, beat: 0, warned: false }); }
  get list() { return ROUTES[this.side]; }
  get stage() { return this.prog[this.side]; }
  get current() { return this.list[this.stage]; }
  /** 任一路線走到最後一關 */
  get chase() { return this.prog.n === 4 || this.prog.s === 3 || this.prog.f === 1; }
  setSide(k) { if (this.side === k) return; this.side = k; if (this.on && !this.over) this.ui.stage(true); }
  get used() { return LIMIT - this.time; }
  get end() { return bridgePoint(BRIDGE.length - 16); }
  get ends() { return [['n', this.end, '撤離點 彰化'], ['s', this.byId.hsr.trigger, '撤離點 末班車'], ['f', this.fend, '撤離點 彰化（國道）']]; }
  /** 中沙大橋北端撤離門 */
  get fend() { return fwPos(fwZ(-560), 6).slice(0, 2); }
  spot(s) { const p = this.byId[s.place]; return s.item === 'etag' ? p.alt : p.trigger; }
  target() { const s = this.current, p = s.place && this.byId[s.place]; return p ? { place: p, pos: this.spot(s), r: GRAB, name: p.name } : this.side === 'f' ? { place: null, pos: this.fend, r: 6, name: '中沙大橋撤離光門', exit: true } : this.side === 'n' ? { place: null, pos: this.end, r: 6, name: '橋北撤離光門', exit: true } : { place: null, pos: this.byId.hsr.trigger, r: 6, name: '高鐵末班車月台', exit: true }; }
  best() { try { return JSON.parse(localStorage.getItem(BEST) || 'null'); } catch { return null; } }

  // ── 場景物件 ──
  makeGate(models) {
    const g = (this.block = models.clone('escape_roadblock.glb')), h = Math.atan2(BRIDGE.dir[0], BRIDGE.dir[1]), [x, z] = bridgePoint(GATE_S); g.position.set(x, 0.06, z); g.rotation.y = h + Math.PI; this.scene.add(g); this.lamps = [];
    const names = [].concat(models.manifest?.models?.escape_roadblock?.emissiveMaterials || []).map((q) => q?.name || q), own = new Map(), glb = models.real('escape_roadblock.glb'); const lamp = (m) => m.emissive && (names.includes(m.name) || m.name === 'warning_light' || (!names.length && glb && m.emissiveIntensity > 0 && m.emissive.getHex()));
    g.traverse((o) => { if (!o.isMesh) return; const f = (m) => { if (!lamp(m)) return m; if (!own.has(m)) { const c = m.clone(); own.set(m, c); this.lamps.push(c); } return own.get(m); }; o.material = Array.isArray(o.material) ? o.material.map(f) : f(o.material); });
    this.doors = ['barrier_l', 'barrier_r'].map((n) => g.getObjectByName(n)); this.swing = this.doors.every(Boolean); this.sinks = this.swing ? ['sign', 'cones'].map((n) => g.getObjectByName(n)).filter(Boolean) : [g]; for (const o of this.sinks) o.userData.y0 = o.position.y; this.bulbs = ['light_l', 'light_r'].map((n) => g.getObjectByName(n)); // 有左右門片就往兩側打開，沒有就整座降到地面下
    this.halos = [-1, 1].map((s) => { const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: '#ff2a12', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); const b = new THREE.Box3().setFromObject(g); q.position.set(...((p) => [p[0], b.max.y - 0.15, p[1]])(bridgePoint(GATE_S, s * 3))); q.scale.setScalar(3.4); this.scene.add(q); return q; });
    this.beacons = [-1, 1].map((s) => { const [bx, bz] = bridgePoint(-1, s * 5.6), q = new THREE.Sprite(this.halos[0].material.clone()); q.position.set(bx, 9.6, bz); q.scale.setScalar(5); this.scene.add(q); return q; }); // 橋頭警示燈
    this.light = new THREE.PointLight(0xff2a12, 0, 34, 1.4); this.light.position.set(x, 3.4, z); this.scene.add(this.light);
    const [wx, wz] = bridgePoint(-1.9); this.wall = this.world.colliders.add(Colliders.box(wx, wz, 14.5, 3.2, h, 2.3)); this.wall.under = true; this.openT = 1;
  }
  /** closed = 封鎖；instant = 不播動畫 */
  setGate(closed, instant) { this.closed = closed; this.wall.under = !closed || !this.on; if (closed) this.openT = 0; else if (instant) this.openT = 1; }
  makeItems() {
    const mk = { map: (k) => { k.cyl(M.matte, '#c08a4a', 0.07, 0.07, 1.15, -0.42, 0, 0, 12); k.cyl(M.matte, '#c08a4a', 0.07, 0.07, 1.15, 0.42, 0, 0, 12); k.box(M.matte, '#fff1cc', 0.8, 0.95, 0.03, 0, 0, 0); k.box(M.matte, '#3b82d0', 0.72, 0.14, 0.035, 0, 0.3, 0, 0, 0, 0.12); for (const [a, b, r] of [[-0.12, -0.05, 0.4], [0.15, -0.1, -0.7], [0.02, -0.3, 0]]) k.box(M.matte, '#c8583a', 0.6, 0.05, 0.036, a, b, 0, 0, 0, r); k.cyl(M.red, '#e02a1a', 0.07, 0.07, 0.045, 0.18, 0.08, 0, 14, Math.PI / 2); },
      gas: (k) => { k.box(M.gloss, '#d3281c', 0.62, 0.72, 0.3, -0.18, -0.05, 0); k.box(M.gloss, '#a81a10', 0.4, 0.07, 0.1, -0.2, 0.42, 0); for (const q of [-0.36, -0.04]) k.box(M.gloss, '#a81a10', 0.07, 0.12, 0.1, q, 0.36, 0); k.cyl(M.metal, '#f0b93a', 0.06, 0.07, 0.18, 0.08, 0.38, 0, 12, 0, 0, -0.5); for (const r of [0.75, -0.75]) k.box(M.gloss, '#f4c9a0', 0.62, 0.06, 0.31, -0.18, -0.05, 0, 0, 0, r); k.cyl(M.gloss, '#3f6b2a', 0.14, 0.14, 0.5, 0.42, -0.16, 0, 14); k.cyl(M.gloss, '#3f6b2a', 0.06, 0.13, 0.14, 0.42, 0.15, 0, 14); k.cyl(M.matte, '#f3f0dc', 0.143, 0.143, 0.2, 0.42, -0.16, 0, 14); k.cyl(M.gloss, '#f0b93a', 0.07, 0.07, 0.07, 0.42, 0.25, 0, 12); },
      key: (k) => { const c = '#f2b632'; k.add(new THREE.TorusGeometry(0.24, 0.075, 10, 24), M.metal, c, 0, 0.42, 0); k.cyl(M.metal, c, 0.06, 0.06, 0.95, 0, -0.27, 0, 12); for (const [y, w] of [[-0.68, 0.28], [-0.5, 0.2]]) k.box(M.metal, c, w, 0.1, 0.09, w / 2, y, 0); k.box(M.matte, '#b3261e', 0.34, 0.2, 0.05, 0.3, 0.62, 0, 0, 0, -0.5); },
      amulet: (k) => { k.box(M.matte, '#d3281c', 0.62, 0.72, 0.16, 0, -0.1, 0); k.add(new THREE.ConeGeometry(0.45, 0.26, 4).rotateY(Math.PI / 4).scale(1, 1, 0.26), M.matte, '#d3281c', 0, 0.39, 0); k.box(M.glow, '#ffd257', 0.36, 0.42, 0.18, 0, -0.12, 0); k.box(M.matte, '#b3261e', 0.07, 0.28, 0.2, 0, -0.12, 0); k.box(M.matte, '#b3261e', 0.22, 0.06, 0.2, 0, -0.06, 0); k.add(new THREE.TorusGeometry(0.2, 0.025, 6, 20), M.glow, '#ffd257', 0, 0.62, 0); k.cyl(M.matte, '#ffc83d', 0.02, 0.06, 0.34, 0, -0.62, 0, 10); },
      pass: (k) => { k.box(M.gloss, '#f7f7f4', 1.0, 0.66, 0.05, 0, -0.1, 0); k.box(M.gloss, '#ef6a1e', 1.0, 0.15, 0.056, 0, 0.13, 0); k.box(M.matte, '#5b6472', 0.24, 0.3, 0.056, -0.32, -0.2, 0); for (const [y, w] of [[-0.1, 0.42], [-0.21, 0.34], [-0.32, 0.4]]) k.box(M.matte, '#9aa3b0', w, 0.05, 0.056, 0.14, y, 0); k.box(M.matte, '#2457c5', 0.06, 0.6, 0.02, -0.12, 0.55, 0, 0, 0, 0.35); k.box(M.matte, '#2457c5', 0.06, 0.6, 0.02, 0.12, 0.55, 0, 0, 0, -0.35); k.box(M.metal, '#c8ccd2', 0.16, 0.08, 0.07, 0, 0.27, 0); },
      ethanol: (k) => { k.cyl(M.gloss, '#1f6fd6', 0.4, 0.4, 1.05, 0, -0.1, 0, 20); for (const y of [-0.62, -0.28, 0.08, 0.42]) k.cyl(M.metal, '#c9d3e0', 0.43, 0.43, 0.06, 0, y, 0, 20); k.cyl(M.metal, '#e8edf4', 0.08, 0.08, 0.12, 0.18, 0.49, 0, 10); k.box(M.matte, '#ffd23c', 0.34, 0.34, 0.03, 0, -0.1, 0.41, 0, 0, Math.PI / 4); k.box(M.matte, '#d3281c', 0.1, 0.2, 0.035, 0, -0.1, 0.415); k.cyl(M.glow, '#7df0ff', 0.1, 0.1, 0.55, -0.42, 0, 0.26, 12); },
      etag: (k) => { k.box(M.gloss, '#f7f9fb', 1.15, 0.62, 0.06, 0, 0, 0); k.box(M.gloss, '#0f8a4a', 1.15, 0.16, 0.066, 0, 0.23, 0); k.box(M.metal, '#e2b04a', 0.2, 0.16, 0.07, -0.36, -0.02, 0); for (const r of [0.1, 0.17, 0.24]) k.add(new THREE.TorusGeometry(r, 0.022, 6, 16, Math.PI / 2).rotateZ(-Math.PI / 4), M.glow, '#3fb4ff', 0.12, -0.08, 0.035); k.box(M.matte, '#5b6472', 0.7, 0.05, 0.066, 0.05, -0.23, 0); } };
    const build = (s) => { const k = new Kit(), g = new THREE.Group(), at = this.spot(s); mk[s.item](k); const m = k.build(); m.scale.setScalar(1.35); g.add(m); const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: '#ffc24d', opacity: 0.6, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); h.scale.setScalar(4.4); g.add(h); g.position.set(at[0], heightAt(...at) + 2, at[1]); g.userData.y = g.position.y; this.scene.add(g); return g; }; this.items = { n: STAGES.slice(0, 4).map(build), s: SOUTH.slice(0, 3).map(build), f: NORTH1.slice(0, 1).map(build) }; this.allItems = [...this.items.n, ...this.items.s, ...this.items.f];
  }
  makeCones() { // 每排留一條車道，空車道一次最多移一格，保證閃得過
    const k = new Kit(); coneGeo(k, 0, 0); const geo = k.geometry(); this.cones = []; this.rows = []; let free = 0, seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let s = 46; s < BRIDGE.length - 42; s += 25) { const step = free === 0 ? (rnd() < 0.5 ? -1 : 1) : rnd() < 0.7 ? -free : 0; free += step; this.rows.push({ s, free }); for (const q of [-1, 0, 1]) if (q !== free) this.cones.push({ s: s + (rnd() - 0.5) * 2.4, t: q * 2.6 + (rnd() - 0.5) * 0.3 }); }
    this.coneMesh = new THREE.InstancedMesh(geo, M.gloss, this.cones.length); this.coneMesh.castShadow = true; this.coneMesh.frustumCulled = false; this.scene.add(this.coneMesh); this.resetCones();
  }
  /** 自由模式：三角錐改放在鎮上路邊的施工點 */
  roadworks(map) { this.town = []; const at = [[-20, 30], [30, 60], [-90, 10], [60, -40], [-130, 80], [10, 140], [-60, 160], [110, 40], [-170, 0], [120, 640], [60, 760], [10, 700], [-90, 760], [180, 720]]; for (const a of at) { const q = map.nearest(...a, 60, (r) => !r.decorative && !r.bridge && r.hw > 2.2); if (!q) continue; for (const k of [-2.2, 0, 2.2]) { const o = q.seg.road.hw - 0.75; this.town.push([q.x + q.ux * k - q.uz * o, q.z + q.uz * k + q.ux * o]); } } }
  resetCones(free) { for (const [i, c] of this.cones.entries()) { const w = free && this.town?.[i], [x, z] = w || bridgePoint(c.s, c.t); c.land = !!w; Object.assign(c, { x, z, y: w ? heightAt(x, z) + 0.06 : 0.07, hit: false, done: false, drawn: false, rx: 0, rz: 0, vx: 0, vy: 0, vz: 0 }); } this.drawCones(true); }
  drawCones(all) { const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = V(1, 1, 1), p = V(0, 0, 0); let ch = all; this.cones.forEach((c, i) => { if (!all && (!c.hit || c.drawn)) return; ch = true; c.drawn = c.done; this.coneMesh.setMatrixAt(i, m.compose(p.set(c.x, c.y, c.z), q.setFromEuler(e.set(c.rx, 0, c.rz)), one)); }); if (ch) this.coneMesh.instanceMatrix.needsUpdate = true; }
  makeExit() {
    const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide, fog: false };
    const [c, q] = canvas(256, 256), k = q.createLinearGradient(0, 0, 0, 256); k.addColorStop(0, 'rgba(120,255,190,.15)'); k.addColorStop(1, 'rgba(120,255,190,.95)'); q.fillStyle = k; q.fillRect(0, 0, 256, 256); q.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 26; i++) q.fillRect(i * 10 + ((i * 37) % 7), 0, 1 + (i % 3), 256); this.veilTex = tex(c); this.veilTex.wrapS = THREE.RepeatWrapping;
    const make = ([x, z], y, rot, name, w = 1) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rot; const veil = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 5.2).translate(0, 2.6, 0), new THREE.MeshBasicMaterial({ map: this.veilTex, opacity: 0.6, ...add })); g.add(veil); g.userData.veil = veil; const bar = new THREE.MeshBasicMaterial({ color: '#7dffc0', toneMapped: false, fog: false }); for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.22, 5.4, 0.22), bar); m.position.set(s * 3.75, 2.7, 0); g.add(m); } const top = new THREE.Mesh(new THREE.BoxGeometry(7.7, 0.22, 0.22), bar); top.position.y = 5.4; g.add(top);
    const sg = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.1, 0.14), signMaterial(name, { bg: '#0b7a4b', fg: '#ffffff', w: 640, h: 126, size: 58 })); sg.material.emissiveIntensity = 0.7; sg.position.set(0, 4.55, 0.2); sg.scale.x = 1 / w; g.scale.x = w; g.add(sg); const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 3.2, 70, 24, 1, true).translate(0, 35, 0), new THREE.MeshBasicMaterial({ color: '#5dffb0', opacity: 0.13, ...add })); g.add(beam); this.scene.add(g); return g; }, h = this.byId.hsr;
    this.exits = { n: make(this.end, 0.06, Math.atan2(BRIDGE.dir[0], BRIDGE.dir[1]) + Math.PI, '撤離點　往彰化溪州'), s: make(h.trigger, heightAt(...h.trigger) + 0.06, h.heading + Math.PI, '末班高鐵　往北直達'), f: make(this.fend, 0.06, fwPos(fwZ(-560), 6)[2], '國道一號　往彰化', 1.7) };
  }
  show(on) { this.block.visible = on; this.halos.forEach((h) => (h.visible = on)); this.beacons.forEach((h) => (h.visible = on)); for (const k of ['n', 's', 'f']) this.items[k].forEach((g, i) => (g.visible = on && i === this.prog[k])); this.coneMesh.visible = on; this.exits.n.visible = on && this.prog.n === 4; this.exits.s.visible = on && this.prog.s === 3; this.exits.f.visible = on && this.prog.f === 1; if (this.world.hsr) this.world.hsr.hold = on && this.prog.s === 3; if (!on) this.light.intensity = 0; }

  // ── 流程 ──
  begin(P) { this.on = true; this.reset(); this.setGate(true); this.resetCones(); this.show(true); P.heal(); P.armor = 0; P.tune = 1; this.locals.reset(false); this.ui.stage(); }
  /** 標題畫面或自由漫遊：preview 時保留封鎖外觀 */
  leave(P, preview) { this.on = false; this.reset(); this.setGate(!!preview, true); this.show(false); if (preview) { this.block.visible = true; this.halos.concat(this.beacons).forEach((h) => (h.visible = true)); } this.resetCones(true); this.coneMesh.visible = !preview; P.heal(); P.tune = 1; this.locals.reset(true); }
  hunt() { return this.on && !this.over; }
  throwDecoy(P) { if (this.decoys <= 0) { this.ui.toast('🏺 醬油誘餌用完了，快拐進巷弄甩開'); return null; } this.decoys--; this.thrown++; this.sound.decoy(); const d = this.locals.throwDecoy(P); if (this.on) this.ui.stage(); return d; }
  caught(l, P) {
    if (this.over || this.inv > 0) return; this.hits++; this.time = Math.max(0, this.time - 15); this.inv = 3; this.sound.caught(); P.speed *= 0.3; this.locals.scatter(P.pos.x, P.pos.z, l); this.burst(P);
    const dead = P.hurt(20); this.ui.hurt(l, 20); if (dead) this.finish(false, 'wasted', l, P); else this.ui.stage();
  }
  burst(P) { const c = new THREE.Color('#ff5a3c'); for (let i = 0; i < 60; i++) { const a = Math.random() * 6.28; this.fx.emit(P.pos.x, P.pos.y + 1, P.pos.z, Math.cos(a) * 9, 2 + Math.random() * 4, Math.sin(a) * 9, c, 0.8, 5); } }
  grab(P, k) {
    if (this.side !== k) this.side = k; const n = this.prog[k], s = this.list[n], g = this.items[k][n], c = new THREE.Color('#ffc24d'); for (let i = 0; i < 90; i++) { const a = Math.random() * 6.28, v = 2 + Math.random() * 6; this.fx.emit(g.position.x, g.position.y, g.position.z, Math.cos(a) * v, 2 + Math.random() * 7, Math.sin(a) * v, c, 1.2, 8); } this.sound.checkin();
    const nos = (tune) => { P.tune = Math.max(P.tune || 1, tune); P.nitro = 100; P.nosLock = false; }, armor = (v) => (P.armor = Math.min(100, P.armor + v)); this.cash += PAY; this.prog[k]++;
    if (s.item === 'map') { const o = k === 'n' ? 's' : 'n'; this.prog[o] = Math.max(1, this.prog[o]); } if (s.item === 'gas') { this.decoys += 2; nos(1.12); } if (s.item === 'key') { this.decoys += 1; armor(50); } if (s.item === 'amulet') { armor(100); this.decoys += 1; nos(1); } if (s.item === 'pass') { armor(50); this.decoys += 2; } if (s.item === 'ethanol') { armor(100); this.decoys += 1; nos(1.18); } if (s.item === 'etag') { armor(50); this.decoys += 1; nos(1.12); }
    const last = this.stage === this.list.length - 1; this.show(true); this.ui.stage(); this.ui.passed(s, n, last); if (last) this.ui.cutscene(k);
  }
  unlock() { if (this.prog.n === 4) this.setGate(false); this.sound.unlock(); }
  finish(win, why, l, P) { if (this.over) return; const used = Math.round(this.used); this.over = { win, why, used, side: this.side, title: this.current.title, step: this.stage + 1, steps: this.list.length, hp: Math.round(P?.hp || 0), hits: this.hits, grade: win ? grade(P.hp, used) : null, by: l?.name && `${l.K.label}「${l.name}」` }; if (win) { const b = this.best(); if (!b || used < b.used) { this.over.record = !!b; try { localStorage.setItem(BEST, JSON.stringify({ used, grade: this.over.grade })); } catch { /* 無痕模式 */ } } this.sound.victory(); } else this.sound.doom(); this.ui.over(this.over); }

  /** 每幀：dt 只在遊玩中大於 0 */
  update(dt, t, P, live, night) {
    const open = this.closed ? 0 : 1; if (!this.closed && this.openT < 1) this.openT = Math.min(1, this.openT + live / 2.6); const k = this.openT * this.openT * (3 - 2 * this.openT), blink = Math.sin(t * 7) > 0 ? 1 : 0.12, col = open ? '#2bff7a' : '#ff2a12';
    for (const o of this.sinks) { o.position.y = o.userData.y0 - k * 2.8; if (o !== this.block) o.visible = k < 0.999; } if (this.swing) { this.doors[0].rotation.y = -1.5 * k; this.doors[1].rotation.y = 1.5 * k; } if (this.block.visible) this.bulbs.forEach((b, i) => b && b.getWorldPosition(this.halos[i].position)); for (const m of this.lamps) { m.emissive.set(col); m.color.set(open ? '#6affa4' : '#ff5a44'); m.emissiveIntensity = open ? 2.6 : 0.4 + blink * 3.4; }
    this.halos.forEach((h, i) => { h.material.color.set(col); h.material.opacity = open ? (this.swing ? 0.8 : 0.8 * (1 - k)) : i ? blink : 1.12 - blink; }); this.beacons.forEach((h, i) => { h.material.color.set(col); h.material.opacity = open ? 0.75 : i ? 1.12 - blink : blink; }); this.light.color.set(col); this.light.intensity = this.beacons[0].visible ? (open ? 40 : 14 + blink * 60) * (0.35 + night) : 0;
    this.allItems.forEach((g, i) => { if (!g.visible) return; g.rotation.y = t * 1.8; g.position.y = g.userData.y + Math.sin(t * 2.6 + i) * 0.2; }); this.veilTex.offset.x = t * 0.05; for (const g of [this.exits.n, this.exits.s, this.exits.f]) if (g.visible) g.userData.veil.material.opacity = 0.5 + Math.sin(t * 3) * 0.15; this.moveCones(live);
    if (dt > 0) { this.inv = Math.max(0, this.inv - dt); this.grace = Math.max(0, this.grace - dt); } if (!this.on || this.over || dt <= 0) return; this.time -= dt; if (this.time <= 10.5) { const n = Math.ceil(this.time); if (n !== this.lastTick) { this.lastTick = n; this.sound.tick(); } }
    if (this.time <= 0) { this.time = 0; this.finish(false, 'time', null, P); return; }
    const fw = fwAt(P.pos.x, P.pos.z), onF = fw && Math.abs(fw.o) < 85 && (this.prog.f === 1 || (!this.chase && (fw.o > 0 || P.pos.z < 140))), zone = onF ? 'f' : P.pos.z > SOUTH_Z + 25 ? 's' : P.pos.z < SOUTH_Z - 25 ? 'n' : this.zone === 'f' ? (P.pos.z > SOUTH_Z ? 's' : 'n') : this.zone; if (zone !== this.zone) { this.zone = zone; if (this.side !== zone) { this.setSide(zone); this.ui.toast(`🔀 切換路線：${SIDE_NAME[zone]}`); } }
    for (const k of ['n', 's', 'f']) { const s = ROUTES[k][this.prog[k]]; if (!s.place) continue; const q = this.byId[s.place]; for (const p of k === 'f' ? [q.alt, q.trigger] : [q.trigger]) if (Math.hypot(P.pos.x - p[0], P.pos.z - p[1]) < GRAB) return this.grab(P, k); }
    if (this.prog.s === 3) { const p = this.byId.hsr.trigger; if (Math.hypot(P.pos.x - p[0], P.pos.z - p[1]) < 6.5) { this.side = 's'; return this.finish(true, 'win', null, P); } }
    if (this.prog.f === 1 && fw && Math.abs(fw.o) < 14.5 && fw.s <= fwZ(-560)) { this.side = 'f'; return this.finish(true, 'win', null, P); }
    if (!P.redBridge || this.prog.n < 4) return; const c = bridgeCoord(P.pos.x, P.pos.z); if (c.s > 14 && !this.rallied) { this.rallied = true; this.locals.rally(P); this.ui.rally(); } this.hitCones(P); if (c.s >= BRIDGE.length - 16.6) { this.side = 'n'; this.finish(true, 'win', null, P); }
  }
  hitCones(P) { const T = P.riding ? P.car.T : null, r = T ? T.r : 0.32, fx = Math.sin(P.heading), fz = Math.cos(P.heading), half = T?.half || 0; for (const c of this.cones) { if (c.hit) continue; const dx = c.x - P.pos.x, dz = c.z - P.pos.z; if (Math.abs(dx) > 4 || Math.abs(dz) > 4) continue; const k = THREE.MathUtils.clamp(dx * fx + dz * fz, -half, half); if (Math.hypot(dx - fx * k, dz - fz * k) > r + 0.3) continue; const v = Math.max(3, Math.abs(P.speed)), h = P.heading; c.hit = true; c.vx = Math.sin(h) * v * 0.9 + dx * 5; c.vz = Math.cos(h) * v * 0.9 + dz * 5; c.vy = 4 + v * 0.12; c.wx = 6 + Math.random() * 5; c.wz = Math.random() * 8 - 4; P.speed *= T?.car ? 0.86 : 0.6; this.sound.cone(); this.ui.cone(v); if (!this.warned) { this.warned = true; this.ui.toast('🚧 撞到三角錐會減速，走空的車道！'); } } }
  moveCones(dt) { if (!dt) return; for (const c of this.cones) { if (!c.hit || c.done) continue; c.vy -= 16 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.rx += c.wx * dt; c.rz += c.wz * dt; const q = bridgeCoord(c.x, c.z), deck = c.land || Math.abs(q.t) < 4.4, y0 = c.land ? heightAt(c.x, c.z) + 0.29 : 0.3; if (deck && c.y < y0 && c.vy < 0) { c.y = y0; c.vy = c.vy < -3 ? -c.vy * 0.35 : 0; c.vx *= 0.7; c.vz *= 0.7; c.wx *= 0.6; c.wz *= 0.6; if (!c.vy && Math.hypot(c.vx, c.vz) < 0.6) { c.rx = Math.PI / 2; c.y = y0 - 0.02; c.done = true; } } if (c.y < -12) c.done = true; } this.drawCones(false); }
}
