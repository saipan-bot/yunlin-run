// 車體損壞：每台車獨立的耐久、凹痕刮痕、車燈故障、白煙黑煙、起火倒數、爆炸焦殼與修復
import * as THREE from 'three';
import { Colliders } from './geo.js';
import { Plume } from './effects.js';

export const HP = { scooter: 65, sedan: 100, sports: 115, police: 150, truck: 260, armored: 360 }, FUSE = 2.5;
const COOL = 0.35, SLOW = [1, 1, 0.88, 0.68, 0.68], TILT = [0, 0.02, 0.045, 0.085, 0.1], SMOKE = ['#e6e6ea', '#b9b9be', '#0b0a0b', '#1c1a1b'].map((c) => new THREE.Color(c));
const clamp = THREE.MathUtils.clamp, rnd = (a, b) => a + Math.random() * (b - a), LIGHT = /glass|light|neon|siren|signal|sign|lamp/i;
/** 0 完好、1 輕損、2 中損、3 重損、4 報廢（起火或焦殼） */
export const stageOf = (v) => (v.wrecked || v.burn != null || v.hp <= 0 ? 4 : v.hp >= v.maxHp ? 0 : v.hp >= v.maxHp * 0.7 ? 1 : v.hp >= v.maxHp * 0.35 ? 2 : 3);
/** 正面分量的撞擊時速 → 扣多少耐久：25~45 輕擦 6~15、60 以上 18~45 */
export const costOf = (kmh) => (kmh < 15 ? 0 : kmh < 25 ? 2 + (kmh - 15) * 0.4 : kmh < 45 ? 6 + (kmh - 25) * 0.45 : kmh < 60 ? 15 + (kmh - 45) * 0.2 : Math.min(45, 18 + (kmh - 60) * 0.225));

const V0 = 'varying vec3 vDP; uniform vec4 uHit[4]; uniform vec3 uDir[4];\n';
const V1 = '\nvDP = position; for (int i = 0; i < 4; i++) { float dw = uHit[i].w, dk = 1.0 - smoothstep(0.0, dw * 2.3 + 0.45, distance(position, uHit[i].xyz)); transformed += uDir[i] * dw * dk * (0.74 + 0.26 * sin(position.x * 11.0 + position.y * 17.0 + position.z * 7.0)); }\n';
const F0 = `varying vec3 vDP; uniform vec4 uHit[4]; uniform float uDmg, uSoot, uChar; float dNear = 0.0, dBlot = 0.0;
float dHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float dNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(dHash(i), dHash(i + vec2(1.0, 0.0)), f.x), mix(dHash(i + vec2(0.0, 1.0)), dHash(i + vec2(1.0, 1.0)), f.x), f.y); }
`;
const F1 = `
for (int i = 0; i < 4; i++) dNear = max(dNear, step(0.001, uHit[i].w) * (1.0 - smoothstep(0.1, uHit[i].w * 2.8 + 0.6, distance(vDP, uHit[i].xyz))));
dBlot = dNoise(vDP.xz * 3.1 + vDP.y * 2.7); float dStreak = smoothstep(0.6, 0.7, dNoise(vec2(vDP.y * 32.0 + vDP.x * 3.0, vDP.z * 1.8 + vDP.x * 1.4))) * clamp(dNear * 1.4 + uDmg * 0.4, 0.0, 1.0);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.055, 0.05, 0.048), dStreak * 0.88); diffuseColor.rgb *= 1.0 - clamp(dNear * (0.3 + 0.35 * dBlot) + uSoot * (0.4 + 0.55 * dBlot), 0.0, 0.9);
diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.012, 0.011, 0.011), vec3(0.075, 0.038, 0.022), smoothstep(0.55, 0.95, dBlot)), uChar);
`;
const N1 = '\nnormal = normalize(normal + dNear * 0.55 * vec3(sin(vDP.y * 19.0 + vDP.z * 9.0), sin(vDP.x * 15.0 + vDP.z * 13.0), sin(vDP.x * 12.0 - vDP.y * 14.0)));\n';
const swap = (s, k, add) => s.replace(`#include <${k}>`, `#include <${k}>${add}`);
/** 專屬材質：在原材質上加凹陷、刮痕、煤灰與焦黑，完全不動共用材質 */
function worn(src, U) {
  const m = src.clone(); m.userData = {}; const prev = Object.hasOwn(src, 'onBeforeCompile') ? src.onBeforeCompile : null, key = src.customProgramCacheKey?.() || '';
  m.onBeforeCompile = (s, r) => { prev?.call(src, s, r); Object.assign(s.uniforms, U); s.vertexShader = swap(V0 + s.vertexShader, 'begin_vertex', V1); s.fragmentShader = swap(swap(swap(swap(F0 + s.fragmentShader, 'color_fragment', F1), 'normal_fragment_begin', N1), 'roughnessmap_fragment', '\nroughnessFactor = mix(roughnessFactor, 0.96, max(uChar, clamp(dNear * 0.6 + uSoot * 0.6, 0.0, 1.0)));'), 'metalnessmap_fragment', '\nmetalnessFactor *= 1.0 - max(uChar, uSoot * 0.6);'); };
  m.customProgramCacheKey = () => `worn|${prev ? key : ''}`; return m;
}
const none = () => Array.from({ length: 4 }, () => new THREE.Vector4()), flat = () => Array.from({ length: 4 }, () => new THREE.Vector3());

export class Damage {
  constructor(G) { this.G = G; this.smoke = new Plume(G.scene, 1000, false); this.fire = new Plume(G.scene, 620, true); this.t = 0; this.log = { hits: 0, booms: 0, fixed: 0 }; }
  clear() { this.smoke.clear(); this.fire.clear(); }
  /** 開場先把損壞材質編譯好，第一次撞車才不會頓一下 */
  warm() {
    const g = new THREE.Group(); this.kept = []; for (const tpl of Object.values(this.G.fleet.tpl)) { const c = tpl.clone(true); c.traverse((o) => { if (o.isMesh && !Array.isArray(o.material)) { o.material = worn(o.material, this.uniforms().body); this.kept.push(o.material); } }); g.add(c); } g.position.y = -400; this.G.scene.add(g); return () => this.G.scene.remove(g);
  }
  uniforms() { const own = { uDmg: { value: 0 }, uSoot: { value: 0 }, uChar: { value: 0 } }; return { own, body: { ...own, uHit: { value: none() }, uDir: { value: flat() } }, part: { ...own, uHit: { value: none() }, uDir: { value: flat() } } }; }

  // ── 撞擊 ──
  vel(v) { const P = v.driver, h = P ? P.vh ?? v.h : v.h, s = (P ? P.speed : v.speed) || 0; return v.push && !P ? [v.push[0], v.push[1]] : [Math.sin(h) * s, Math.cos(h) * s]; }
  /** 沿著法線（b 指向 a）的接近時速 */
  closing(a, vb, nx, nz) { const [x, z] = this.vel(a); return Math.max(0, -((x - vb[0]) * nx + (z - vb[1]) * nz)) * 3; }
  /** 玩家的車撞到東西（牆、護欄、路樹、路障、車流、停放車、警車、隊友） */
  crash(P, n, what, car, agent) {
    const a = P.car, [nx, nz] = n; if (!P.riding || this.G.state !== 'play' || a.wrecked || a.burn != null) return; let vb = [0, 0]; if (car) vb = this.vel(car); else if (agent) { const q = agent.a; vb = [Math.sin(q.h) * agent.v, Math.cos(q.h) * agent.v]; }
    const e = this.closing(a, vb, nx, nz); if (e < 15 || this.t - (a.hitAt ?? -9) < COOL) return; const graze = clamp((e / (Math.abs(P.speed) * 3 + 1) - 0.15) / 0.35, 0.35, 1), cost = costOf(e) * graze; // 斜斜磨過護欄只算小刮
    if (agent) car = this.wake(agent, cost); if (car) this.hit(car, cost * (a.T.heavy ? 1.5 : 1), nx, nz, e); this.hit(a, car?.convoy ? cost * 0.3 : cost, -nx, -nz, e);
    if (this.t - (P.bumpAt ?? -9) > 0.2) { this.spark(a, -nx, -nz); this.G.sound.crash(0.18 + Math.min(0.5, e / 160)); }
  }
  /** 兩台車互撞，雙方都扣；n 由 b 指向 a */
  both(a, b, n, k = 1) { if (!a || !b || (b.ghost && !a.driver)) return; const e = this.closing(a, this.vel(b), n[0], n[1]) * k, c = costOf(e); if (!c) return; this.hit(a, c, -n[0], -n[1], e); this.hit(b, c, n[0], n[1], e); }
  /** 路上的車流撞重了就變成一台有自己耐久的真車，停在路邊冒煙 */
  wake(agent, cost) {
    const q = agent.a, type = agent.fw ? (q.big ? 'truck' : 'sedan') : agent.g.o.kind === 'car' ? 'sedan' : 'scooter', max = HP[type], arm = type === 'truck' ? 0.45 : 1; if (this.t - (q.hitAt ?? -9) < COOL) return null; q.hitAt = this.t;
    if (((q.hp ?? max) - cost * arm) / max >= 0.8) { q.hp = (q.hp ?? max) - cost * arm; return null; }
    const v0 = agent.v, h = q.h, v = this.G.fleet.hijack(agent); v.jam = true; v.push = [Math.sin(h) * v0 * 0.6, Math.cos(h) * v0 * 0.6]; const jam = this.G.fleet.list.filter((o) => o.jam && !o.driver && !o.used); if (jam.length > 10) this.G.fleet.remove(jam[0]); return v;
  }
  /** 扣耐久：d 是車心指向撞擊點的世界方向 */
  hit(v, cost, dx, dz, kmh = 30) {
    if (!v || v.gone || v.wrecked || v.burn != null || !(cost > 0) || this.t - (v.hitAt ?? -9) < COOL) return 0; v.hitAt = this.t;
    if (v.ghost) { this.G.multi.dent?.(v.ghost.id, cost, dx, dz); return 0; }
    if (v.convoy) { v.hitAt = this.t; this.G.heist?.vanHit(v, cost, dx, dz, kmh); return 0; }
    const d = cost * (v.type === 'armored' ? 0.4 : v.T.heavy ? 0.45 : 1), was = stageOf(v); v.hp = Math.max(0, v.hp - d); this.log.hits++; this.mark(v, dx, dz, cost); const s = stageOf(v), P = v.driver;
    if (!P && !v.ai && kmh > 24) { const k = Math.min(6, kmh * 0.05) * (v.T.heavy ? 0.25 : 1); v.push = [(v.push?.[0] || 0) - dx * k, (v.push?.[1] || 0) - dz * k]; }
    if (P) this.G.heist?.spill(P, cost, kmh); if (s === 4) this.ignite(v); else if (s === 3 && was < 3 && P && !v.warned) { v.warned = true; this.G.carWarn(P, 'bad'); } return d;
  }
  /** 記住凹痕位置（車身座標），最多四處，同一處越撞越深 */
  mark(v, dx, dz, cost) {
    const s = Math.sin(v.h), c = Math.cos(v.h), lx = dx * c - dz * s, lz = dx * s + dz * c, W = v.T.heavy ? 1.2 : v.T.car ? 0.9 : 0.35, L = v.T.len / 2 - 0.08, k = Math.min(W / Math.max(1e-3, Math.abs(lx)), L / Math.max(1e-3, Math.abs(lz)));
    const front = Math.abs(lz * k) > L * 0.95, x = clamp(lx * k + (front ? rnd(-0.45, 0.45) * W : 0), -W, W), z = clamp(lz * k + (front ? 0 : rnd(-0.35, 0.35) * L), -L, L), y = v.T.heavy ? 1.2 : v.T.car ? rnd(0.5, 0.72) : 0.6, deep = Math.min(0.4, 0.07 + cost * 0.0095) * (v.T.car ? 1 : 0.6), D = (v.dents ||= []);
    const near = D.find((q) => Math.hypot(q[0] - x, q[2] - z) < 0.75); if (near) near[3] = Math.min(0.46, near[3] + deep * 0.55); else { D.push([x, y, z, deep]); if (D.length > 4) { D.sort((a, b) => b[3] - a[3]); D.length = 4; } }
    if (front && lz > 0 && cost >= 14 && !v.lampBad && Math.random() < 0.6) v.lampBad = Math.sign(x) || 1; v.look = null;
  }
  ignite(v, left = FUSE) { v.hp = 0; v.burn = left; v.nosOn = false; if (v.ai) v.daze = 9; v.mine = v.driver === this.G.player; v.look = null; if (v.driver) this.G.carWarn(v.driver, 'fire'); this.G.sound.ignite(this.near(v)); }
  /** 離最近的玩家多近，0~1 */
  near(v, R = 70) { return Math.max(0, 1 - Math.min(...this.G.drivers().map((P) => Math.hypot(P.pos.x - v.x, P.pos.z - v.z))) / R); }
  explode(v) {
    const G = this.G, P = v.driver, y = v.pos.y; if (v.mine || (P && P === G.player)) this.tell(v, 0); Object.assign(v, { burn: null, hp: 0, wrecked: true, wreckT: 0, siren: false, ai: false, home: false, mode: null, jam: true, hop: 0.62, push: null, look: null }); this.log.booms++;
    this.fire.emit(v.x, y + 1.2, v.z, 0, 0, 0, 10, 0.17, 1, 0); for (let i = 0; i < 54; i++) { const a = Math.random() * 6.28, k = rnd(1, 9); this.fire.emit(v.x + Math.cos(a) * 0.7, y + rnd(0.4, 1.6), v.z + Math.sin(a) * 0.7, Math.cos(a) * k, rnd(1.5, 8), Math.sin(a) * k, rnd(1.3, 3), rnd(0.45, 1.05), 0.95, 2); }
    for (let i = 0; i < 40; i++) { const a = Math.random() * 6.28, k = rnd(1, 6); this.smoke.emit(v.x + Math.cos(a), y + rnd(0.6, 2), v.z + Math.sin(a), Math.cos(a) * k, rnd(1.5, 5), Math.sin(a) * k, rnd(1.6, 3), rnd(1.8, 4), 0.72, 1.5, SMOKE[2]); }
    for (let i = 0; i < 46; i++) { const a = Math.random() * 6.28, k = rnd(3, 13); this.fire.emit(v.x, y + 0.9, v.z, Math.cos(a) * k, rnd(3, 11), Math.sin(a) * k, rnd(0.08, 0.16), rnd(0.8, 1.7), 1, 0, 9); } G.sparks(v.x, y + 1, v.z); G.sparks(v.x, y + 1.4, v.z);
    G.sound.boom(0.25 + this.near(v, 130) * 0.75); for (const q of G.drivers()) q.shake = Math.min(1, q.shake + Math.max(0, 1.1 - Math.hypot(q.pos.x - v.x, q.pos.z - v.z) / 55)); if (P) { P.last = null; P.exit(); G.blast(P); }
    const old = G.fleet.list.filter((o) => o.wrecked); if (old.length > 9) G.fleet.remove(old[0]);
  }
  /** 線上：把被丟下的火燒車或爆炸告訴隊友 */
  tell(v, left) { if (v.told || v.remote) return; v.told = true; this.G.multi.boom?.(v, left); }
  /** 隊友那邊丟下的火燒車 */
  remote(type, x, y, z, h, paint, left) { const v = this.G.fleet.make(type, x, z, h, { color: type === 'sedan' && paint ? new THREE.Color(paint) : null }); if (paint && type !== 'sedan') v.repaint(paint); v.place(x, z, h, y); v.remote = true; this.ignite(v, Math.max(0.01, left)); this.mark(v, Math.sin(h), Math.cos(h), 30); return v; }
  /** 線上：讓隊友的車呈現對方傳來的車況 */
  mirror(v, frac, burn, dents, lamp) { const hp = v.maxHp * frac; if (hp === v.hp && !!burn === (v.burn != null) && dents.length === (v.dents?.length || 0) && v.sum === dents.join()) return; v.hp = hp; v.burn = burn ? 1 : null; v.dents = dents; v.sum = dents.join(); v.lampBad = lamp; v.look = null; }
  /** 保修廠、服務區：完全復原 */
  repair(v) { if (!v || v.wrecked) return false; const was = v.hp < v.maxHp; Object.assign(v, { hp: v.maxHp, burn: null, dents: [], lampBad: 0, warned: false, told: false, look: null, hitAt: this.t }); this.refresh(v); if (was) this.log.fixed++; return was; }

  // ── 外觀 ──
  dress(v, all) {
    if (v.skin?.all === all) return; v.bare(); const U = this.uniforms(), list = [], skip = new Set([v.stops, v.fire, v.head, v.under, ...v.riders]);
    (function walk(o, part) { for (const c of o.children) { if (skip.has(c)) continue; const q = part || c.name === 'spin'; if (c.isMesh && !Array.isArray(c.material)) { const m = c.material, lit = m.transparent || LIGHT.test(m.name || '') || (m.emissive && m.emissiveIntensity > 0 && m.emissive.getHex() !== 0); if (all || (!lit && !q)) { const w = worn(m, q ? U.part : U.body); if (all && w.emissive) { w.emissive.set(0); w.emissiveMap = null; } if (all && 'clearcoat' in w && w.clearcoat) w.clearcoat = 0.02; if (all && 'envMapIntensity' in w) w.envMapIntensity = 0.25; list.push([c, m, w]); c.material = w; } } walk(c, q); } })(v.body, false);
    v.skin = { all, list, U };
  }
  refresh(v) {
    const s = stageOf(v), D = v.dents || []; v.look = s + 1; v.slow = SLOW[s]; v.noNos = s >= 3; if (!s && !D.length) v.bare(); else {
      this.dress(v, !!v.wrecked); const U = v.skin.U, W = v.T.car ? 0.9 : 0.4, L = v.T.len / 2, p = v.hp / v.maxHp; U.own.uDmg.value = 1 - p; U.own.uSoot.value = s === 4 ? 0.85 : s === 3 ? 0.4 + (0.35 - p) * 0.9 : s === 2 ? 0.1 + (0.7 - p) * 0.4 : 0; U.own.uChar.value = v.wrecked ? 1 : 0;
      for (let i = 0; i < 4; i++) { const q = D[i], a = U.body.uHit.value[i], b = U.body.uDir.value[i]; if (q) { a.set(q[0], q[1], q[2], q[3]); b.set((-q[0] / (W * W)) * 0.8, -0.16, -q[2] / (L * L)).normalize(); if (Math.abs(q[2]) > L * 0.9) b.set(-q[0] * 0.25, -0.2, -Math.sign(q[2])).normalize(); } else a.set(0, 0, 0, 0); }
    }
    let x = 0, z = 0; for (const q of D) { x += (q[3] * q[0]) / (v.T.car ? 0.9 : 0.35); z += (q[3] * q[2] * 2) / v.T.len; } const l = Math.hypot(x, z) || 1, k = TILT[s] * (v.T.heavy ? 0.4 : 1); v.tiltZ = s ? -(Math.abs(x / l) < 0.25 ? Math.sign(x || 1) * 0.55 : x / l) * k : 0; v.tiltX = s ? (z / l) * k * 0.7 : 0; if (!v.driver) v.body.rotation.set(v.tiltX, 0, (v.used && !v.ghost && !v.T.car ? 0.1 : 0) + v.tiltZ); v.body.position.y = v.wrecked ? -0.1 : 0;
    if (!s) for (const o of v.head.children) o.visible = true; v.lampK = 1;
  }

  // ── 每一格 ──
  update(dt, t, night) {
    const G = this.G; this.t = t; if (dt > 0) for (const v of G.fleet.ghosts.length ? [...G.fleet.list, ...G.fleet.ghosts] : [...G.fleet.list]) {
      if (v.push) this.slide(v, dt); if (v.hp >= v.maxHp && v.look == null && !v.skin) continue; const s = stageOf(v); if (v.look !== s + 1 || (s && !v.skin)) this.refresh(v); if (!s) continue;
      if (v.burn != null && !v.ghost) { if (v.mine && !v.driver) this.tell(v, v.burn); v.burn -= dt; if (v.burn <= 0) { this.explode(v); continue; } }
      if (v.hop != null) { v.hop -= dt; const k = clamp(1 - v.hop / 0.62, 0, 1); v.body.position.y = 4 * 0.95 * k * (1 - k) - 0.1 * k; if (v.hop <= 0) v.hop = null; }
      if (v.wrecked) { v.wreckT += dt; v.head.visible = v.stops.visible = false; if (v.under) v.under.visible = false; } else this.lamps(v, s, t); if (!v.group.visible) continue; this.fume(v, s, dt, night);
      const P = v.driver; if (P && s >= 2 && s < 4 && P.throttle && (v.cough = (v.cough ?? rnd(1, 3)) - dt) < 0) { v.cough = s === 2 ? rnd(2.6, 5.5) : rnd(1.3, 3); P.speed *= 0.965; G.sound.sputter(s === 3); }
    }
    this.smoke.update(dt, 1 - night * 0.5); this.fire.update(dt, 1);
  }
  /** 被撞開的車滑一小段才停 */
  slide(v, dt) {
    if (v.driver || v.ai || v.wrecked) { v.push = null; return; } const [x, z] = v.push, k = Math.exp(-dt * 2.4), q = { x: v.x + x * dt, z: v.z + z * dt, y: v.pos.y }, h = this.G.world.colliders.hits(Colliders.box(q.x, q.z, v.T.r * 1.5, v.T.len * 0.9, v.h, 1.6), 0.1); if (h || Math.hypot(x, z) < 0.25) { v.push = null; return; } v.place(q.x, q.z, v.h, v.pos.y > 1 || v.pos.y < -1 ? v.pos.y : undefined); v.roll((x * Math.sin(v.h) + z * Math.cos(v.h)) * dt); v.push = [x * k, z * k];
  }
  lamps(v, s, t) {
    const [a, b, pool] = v.head.children, dead = s >= 2 ? v.lampBad || (v.dents?.[0]?.[0] < 0 ? -1 : 1) : 0, flick = Math.sin(t * 31 + v.maxHp) + Math.sin(t * 13.7) > (s >= 3 ? 0.2 : -0.5), one = s === 1 && v.lampBad; let l = true, r = true; if (dead) { if (dead < 0) { l = false; r = flick; } else { r = false; l = flick; } } else if (one) { if (one < 0) l = flick; else r = flick; } if (s === 4) l = r = flick && Math.sin(t * 47) > 0; a.visible = l; b.visible = r; pool.visible = l || r; v.lampK = (l ? 0.5 : 0) + (r ? 0.5 : 0);
  }
  /** 引擎蓋冒煙、黑煙火星與火焰 */
  fume(v, s, dt, night) {
    if (s < 2) return; const G = this.G, d = Math.min(...G.drivers().map((P) => Math.hypot(P.pos.x - v.x, P.pos.z - v.z))); if (d > 170) return; const P = v.driver, sp = P ? P.speed : v.speed || 0, sn = Math.sin(v.h), cs = Math.cos(v.h), H = v.T.heavy, L = v.T.len / 2, wide = v.T.car ? 0.5 : 0.15, first = P?.view === 1 ? 0.35 : 1;
    const at = (f, w) => { const z = f + rnd(-0.25, 0.25), x = rnd(-w, w); return [v.x + sn * z + cs * x, v.z + cs * z - sn * x]; }, hood = H ? L - 0.5 : v.T.car ? L - 0.75 : 0.1, y = v.pos.y + (H ? (v.type === 'armored' ? 1.5 : 1.9) : v.T.car ? 0.86 : 0.62), cvx = sn * sp * 0.35, cvz = cs * sp * 0.35, big = H ? 1.6 : v.T.car ? 1 : 0.7;
    const go = (key, rate, fn) => { let n = (v[key] = Math.min(6, (v[key] || 0) + dt * rate)); while (n >= 1) { n--; fn(); } v[key] = n; };
    if (s === 2) go('sA', 13, () => { const [x, z] = at(hood, wide); this.smoke.emit(x, y, z, cvx + rnd(-0.5, 0.5), rnd(0.9, 1.9), cvz + rnd(-0.5, 0.5), 0.42 * big, rnd(1.1, 1.9), 0.4 * first, 1.1, SMOKE[Math.random() < 0.6 ? 0 : 1]); });
    else if (s === 3) { go('sA', 24, () => { const [x, z] = at(hood, wide); this.smoke.emit(x, y, z, cvx + rnd(-0.6, 0.6), rnd(1.3, 2.6), cvz + rnd(-0.6, 0.6), 0.55 * big, rnd(1.4, 2.6), 0.66 * first, 1.4, SMOKE[Math.random() < 0.75 ? 2 : 3]); }); go('sB', 7, () => { const [x, z] = at(hood, wide); this.fire.emit(x, y, z, cvx + rnd(-1.2, 1.2), rnd(1.5, 4), cvz + rnd(-1.2, 1.2), rnd(0.05, 0.1), rnd(0.6, 1.2), 1, 0, 3); }); }
    else if (v.burn != null) { go('sA', 34, () => { const [x, z] = at(hood - 0.3, wide * 1.3); this.smoke.emit(x, y + 0.6, z, cvx + rnd(-0.7, 0.7), rnd(2, 3.8), cvz + rnd(-0.7, 0.7), 0.8 * big, rnd(1.5, 2.8), 0.72 * first, 1.6, SMOKE[2]); }); go('sB', 78, () => { const [x, z] = at(hood, wide * 1.3); this.fire.emit(x, y - 0.1, z, cvx * 1.6 + rnd(-0.4, 0.4), rnd(1.4, 3.4), cvz * 1.6 + rnd(-0.4, 0.4), rnd(0.4, 0.85) * big, rnd(0.3, 0.62), 0.95 * first, -0.4); }); go('sC', 12, () => { const [x, z] = at(hood, wide); this.fire.emit(x, y, z, cvx + rnd(-2, 2), rnd(2, 5), cvz + rnd(-2, 2), rnd(0.05, 0.11), rnd(0.7, 1.4), 1, 0, 3); }); go('sD', 9, () => G.sound.crackle(1 - d / 170)); }
    else if (v.wrecked) { const k = clamp(1 - v.wreckT / 26, 0.12, 1); go('sA', 15 * k, () => { const [x, z] = at(rnd(-0.4, 0.7) * L, wide * 1.2); this.smoke.emit(x, y + 0.2, z, rnd(-0.4, 0.4), rnd(1.4, 2.8), rnd(-0.4, 0.4), 0.6 * big, rnd(1.5, 2.6), 0.5 * k, 1.1, SMOKE[2]); }); if (v.wreckT < 9) go('sB', 40 * (1 - v.wreckT / 9), () => { const [x, z] = at(rnd(-0.2, 0.8) * L, wide * 1.2); this.fire.emit(x, y - 0.1, z, rnd(-0.3, 0.3), rnd(1, 2.6), rnd(-0.3, 0.3), rnd(0.35, 0.75) * big, rnd(0.3, 0.6), 0.9, -0.3); }); }
  }
  spark(v, dx, dz) { this.G.sparks(v.x + dx * 1.3, v.pos.y + 0.6, v.z + dz * 1.3); }
}
