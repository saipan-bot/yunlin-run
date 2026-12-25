// 西螺 × 虎尾 14 地標打卡、光柱指引、打卡特效、風箏收集與進度儲存
import * as THREE from 'three';
import { placeDist, MISSIONS } from './places.js';
import { canvas, tex, glow } from './textures.js';
import { bridgePoint, heightAt } from './geo.js';

const KEY = 'xiluo3d.save.v1';
class Particles {
  constructor(scene, n = 2600) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.c = new Float32Array(n * 3); this.base = new Float32Array(n * 3); this.life = new Float32Array(n); this.max = new Float32Array(n); this.g = new Float32Array(n);
    const geo = (this.geo = new THREE.BufferGeometry()); geo.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); geo.setAttribute('color', new THREE.BufferAttribute(this.c, 3)); this.p.fill(-999);
    this.mesh = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.85, map: glow(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, sizeAttenuation: true })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; scene.add(this.mesh);
  }
  emit(x, y, z, vx, vy, vz, col, life, g) { const i = this.i; this.i = (i + 1) % this.n; this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.base.set([col.r, col.g, col.b], i * 3); this.life[i] = this.max[i] = life; this.g[i] = g; }
  update(dt) { let any = false; for (let i = 0; i < this.n; i++) { if (this.life[i] <= 0) continue; any = true; this.life[i] -= dt; const k = i * 3, a = Math.max(0, this.life[i] / this.max[i]), dr = Math.exp(-dt * 1.1); this.v[k] *= dr; this.v[k + 2] *= dr; this.v[k + 1] = this.v[k + 1] * dr - this.g[i] * dt; this.p[k] += this.v[k] * dt; this.p[k + 1] += this.v[k + 1] * dt; this.p[k + 2] += this.v[k + 2] * dt; for (let q = 0; q < 3; q++) this.c[k + q] = this.base[k + q] * Math.min(1, a * 1.8) * 1.6; if (this.life[i] <= 0) this.p[k + 1] = -999; } if (any || this.was) { this.geo.attributes.position.needsUpdate = this.geo.attributes.color.needsUpdate = true; } this.was = any; }
}

export class Missions {
  constructor(scene, world, places, ui, sound) {
    Object.assign(this, { scene, world, places, ui, sound }); this.byId = Object.fromEntries(places.map((p) => [p.id, p])); this.got = new Set(); this.kites = new Set(); this.fx = new Particles(scene); this.queue = [];
    this.on = true; this.point = null; this.load(); this.beam(); this.makeKites(); this.refresh();
  }
  load() { this.got = new Set(); try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); if (Array.isArray(s.got)) for (const m of MISSIONS) { if (s.got.includes(m.place)) this.got.add(m.place); } else MISSIONS.slice(0, Math.min(6, Math.max(0, s.done | 0))).forEach((m) => this.got.add(m.place)); this.kites = new Set((s.kites || []).filter((k) => Number.isInteger(k))); } catch { /* 存檔損壞就重新開始 */ } }
  get done() { return this.got.size; }
  save() { try { localStorage.setItem(KEY, JSON.stringify({ got: [...this.got], kites: [...this.kites] })); } catch { /* 無痕模式 */ } }
  reset() { this.got.clear(); this.kites.clear(); this.save(); this.kiteMeshes.forEach((k) => (k.visible = true)); this.refresh(); }
  /** 逃離模式：關閉打卡與風箏，光柱改指向逃脫物資 */
  setMode(free) { this.on = free; this.point = null; this.kiteMeshes.forEach((k, i) => (k.visible = free && !this.kites.has(i))); if (free) this.refresh(); }
  aim(pos, r, y, color = '#ffb52e') { this.point = pos; this.bm.visible = !!pos; if (pos) { this.bm.position.set(pos[0], y, pos[1]); this.ring.userData.r = r; this.tint(color); } }
  tint(c) { this.bm.traverse((o) => { if (o.material) o.material.color.set(c); }); }
  /** 目前這站：同一座城裡還沒去的優先（city 由主程式告知） */
  get current() { const left = MISSIONS.filter((m) => !this.got.has(m.place)); return left.find((m) => (this.byId[m.place].city || 0) === (this.city || 0)) || left[0] || null; }
  get target() { return this.current ? this.byId[this.current.place] : null; }

  beam() {
    const [c, g] = canvas(16, 256), k = g.createLinearGradient(0, 0, 0, 256); k.addColorStop(0, 'rgba(255,255,255,0)'); k.addColorStop(0.55, 'rgba(255,255,255,.28)'); k.addColorStop(1, 'rgba(255,255,255,.95)'); g.fillStyle = k; g.fillRect(0, 0, 16, 256);
    const t = tex(c), mk = (r, o) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, 60, 28, 1, true).translate(0, 30, 0), new THREE.MeshBasicMaterial({ map: t, color: '#ffb52e', transparent: true, opacity: o, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    this.bm = new THREE.Group(); this.bm.add(mk(1.5, 0.3), mk(0.5, 0.35)); this.ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffb52e', transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false })); this.ring.position.y = 0.16; this.bm.add(this.ring);
    this.arrow = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.5, 4).rotateX(Math.PI), new THREE.MeshStandardMaterial({ color: '#ffb52e', emissive: '#ff8a00', emissiveIntensity: 0.9 })); this.bm.add(this.arrow); this.bm.traverse((o) => (o.renderOrder = 7)); this.scene.add(this.bm);
  }
  makeKites() {
    const spots = [bridgePoint(196), bridgePoint(330), [-150, -219], [-60, -222], [-120, -92], [-250, 8], [-190, 150], [-45, 145], [30, 48], [104, 60], [58, 170], [-117, 230]]; // 沿路與河灘
    const sh = new THREE.Shape([new THREE.Vector2(0, 0.95), new THREE.Vector2(0.7, 0.15), new THREE.Vector2(0, -0.95), new THREE.Vector2(-0.7, 0.15)]), geo = new THREE.ShapeGeometry(sh), cols = ['#ff5d5d', '#ffc83d', '#4fc3f7', '#81c784'];
    this.kiteMeshes = spots.map(([x, z], i) => { const near = this.world.map.nearest(x, z, 18); if (near && near.dist < 12 && z > -170) { x = near.x; z = near.z; } const onB = i < 2, g = new THREE.Group(), m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: cols[i % 4], emissive: cols[i % 4], emissiveIntensity: 0.4, side: THREE.DoubleSide })); m.rotation.z = 0.3; m.castShadow = true; g.add(m); const tail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.2, 0.02), m.material); tail.position.set(0.28, -1.4, 0); tail.rotation.z = 0.2; g.add(tail); g.position.set(x, onB ? 0 : heightAt(x, z), z); g.userData.y = g.position.y + 2.1; g.visible = !this.kites.has(i); this.scene.add(g); return g; });
  }
  refresh() {
    if (!this.on) return; this.tint('#ffb52e'); const m = this.current, p = this.target; this.bm.visible = !!p; if (p) { const y = p.id === 'bridge' || p.id === 'iron' ? 0.05 : heightAt(p.trigger[0], p.trigger[1]); this.bm.position.set(p.trigger[0], y, p.trigger[1]); this.ring.userData.r = p.radius; }
    this.ui.mission(this.got, MISSIONS, m, this.kites.size, this.kiteMeshes.length);
  }
  /** 玩家位置附近可互動的地標 */
  nearby(pos) { let best = null; for (const p of this.places) { const d = placeDist(p, pos); if (d < p.radius && (!best || d < best.d)) best = { p, d }; } return best && best.p; }
  interact(p) {
    const i = MISSIONS.findIndex((q) => q.place === p.id), m = MISSIONS[i];
    if (m && !this.got.has(p.id)) { this.got.add(p.id); this.save(); this.celebrate(p, this.got.size === MISSIONS.length); this.refresh(); this.ui.reward(m, this.got.size, MISSIONS.length, p); return 'mission'; }
    this.sound.click(); this.ui.info(p, '已蓋章'); return 'info';
  }
  celebrate(p, final) {
    const [x, z] = p.trigger, y = p.id === 'bridge' || p.id === 'iron' ? 0 : heightAt(x, z), c = new THREE.Color(); for (let i = 0; i < 260; i++) { const a = Math.random() * 6.28, s = 3 + Math.random() * 8; c.setHSL(Math.random(), 0.9, 0.58); this.fx.emit(x, y + 1.4, z, Math.cos(a) * s, 6 + Math.random() * 11, Math.sin(a) * s, c, 1.6 + Math.random() * 1.6, 9); }
    if (final) { this.sound.festival(); for (let i = 0; i < 16; i++) this.queue.push({ t: 0.7 + i * 0.5, x: p.pos[0] + (Math.random() - 0.5) * 46, y: 25 + Math.random() * 14, z: p.pos[1] - 6 - Math.random() * 22 }); } else this.sound.checkin();
  }
  firework(q) { const c = new THREE.Color().setHSL(Math.random(), 1, 0.6), c2 = new THREE.Color().setHSL(Math.random(), 1, 0.65); for (let i = 0; i < 150; i++) { const u = Math.random() * 2 - 1, a = Math.random() * 6.28, s = 9 + Math.random() * 4, r = Math.sqrt(1 - u * u); this.fx.emit(q.x, q.y, q.z, r * Math.cos(a) * s, u * s, r * Math.sin(a) * s, i % 3 ? c : c2, 1.5 + Math.random() * 1.1, 3.4); } }
  update(dt, t, pos) {
    this.fx.update(dt); for (const q of this.queue) { q.t -= dt; if (q.t <= 0) this.firework(q); } this.queue = this.queue.filter((q) => q.t > 0);
    if (this.bm.visible) { const r = this.ring.userData.r || 8, s = r * (0.86 + 0.14 * Math.sin(t * 2.4)); this.ring.scale.set(s, 1, s); this.arrow.position.y = 5.4 + Math.sin(t * 3) * 0.4; this.arrow.rotation.y = t * 1.6; const d = Math.hypot(this.bm.position.x - pos.x, this.bm.position.z - pos.z), k = THREE.MathUtils.clamp((d - 4) / 22, 0.18, 1); this.bm.children[0].material.opacity = 0.3 * k; this.bm.children[1].material.opacity = 0.35 * k; }
    this.kiteMeshes.forEach((k, i) => { if (!k.visible) return; k.position.y = k.userData.y + Math.sin(t * 1.8 + i) * 0.25; k.rotation.y = t * 0.9 + i; if (Math.hypot(k.position.x - pos.x, k.position.z - pos.z) < 2.6 && Math.abs(k.position.y - 2 - pos.y) < 3) { k.visible = false; this.kites.add(i); this.save(); this.sound.pickup(); const c = k.children[0].material.color; for (let j = 0; j < 50; j++) this.fx.emit(k.position.x, k.position.y, k.position.z, (Math.random() - 0.5) * 9, Math.random() * 7, (Math.random() - 0.5) * 9, c, 1, 6); this.refresh(); this.ui.toast(this.kites.size === this.kiteMeshes.length ? '🪁 12 只風箏全部收集完成！你是西螺風箏達人' : `🪁 收集到西螺風箏（${this.kites.size}／${this.kiteMeshes.length}）`); } });
  }
}
