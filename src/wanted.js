// 五星通緝與 AI 巡守警車：1–2★ 由在地鄉親追人，3★ 起派警車沿路網追捕、衝撞與圍堵
import * as THREE from 'three';
import { BRIDGE, BRIDGES, FREEWAY, bridgeCoord, bridgePoint, deckAt, fwAt, fwPos, fwZ, onFreeway } from './geo.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), hyp = Math.hypot, clamp = THREE.MathUtils.clamp;
const CARS = [0, 0, 0, 2, 3, 4], PACE = [0, 0, 0, 25, 28.5, 32], FAST = [0, 0, 0, 50, 60, 71], HIDE = 11;

export class Wanted {
  constructor(G) { this.G = G; this.cops = []; this.reset(); }
  reset() { for (const c of this.cops) if (!c.gone && c.ai) this.G.fleet.remove(c); Object.assign(this, { cops: [], level: 0, heat: 0, hide: 0, seen: false, lock: false, top: 0, bust: 0, cool: {}, nextCop: 0, gone: 0 }); }
  /** 累積通緝：why 是冷卻分類，避免同一件事連續加星 */
  add(n, why, msg, wait = 6) {
    if (this.G.multi?.calm || this.lock || this.G.state !== 'play' || (this.cool[why] || 0) > this.G.time) return false; this.cool[why] = this.G.time + wait; this.heat = Math.min(this.G.mode === 'escape' ? 3 : this.G.heist?.cap ?? 5, Math.max(this.heat, this.level) + n); return this.lift(msg); // 逃離模式的四、五星留給大橋
  }
  atLeast(n, msg) { this.heat = Math.max(this.heat, n); return this.lift(msg); }
  lift(msg) { this.hide = 0; const l = Math.floor(this.heat + 1e-6); if (l <= this.level) return false; const from = this.level; this.level = l; this.top = Math.max(this.top, l); this.G.sound.star(); this.G.starsUp(from, l, msg); if (from < 3 && l >= 3) this.nextCop = 0.6; return true; }
  drop(n = 1) { this.level = Math.max(0, this.level - n); this.heat = this.level; if (!this.level) { this.G.evaded(); for (const c of this.cops) this.leave(c); } }
  /** 保修廠換漆：星星歸零、警車收隊 */
  clear() { const had = this.level; this.lock = false; this.heat = this.level = this.hide = this.bust = 0; for (const c of this.cops) this.leave(c); if (had) this.G.evaded(true); return had; }
  leave(c) { c.mode = 'leave'; c.siren = false; c.way = null; c.rt = 0; }

  // ── 派車 ──
  place(P) {
    const G = this.G, c0 = bridgeCoord(P.pos.x, P.pos.z); if (P.redBridge && c0.s > 34) { const s = c0.s - 46, [x, z] = bridgePoint(Math.max(-14, s), s % 2 > 1 ? 1.4 : -1.4); return [x, z, Math.atan2(BRIDGE.dir[0], BRIDGE.dir[1])]; }
    const f = fwAt(P.pos.x, P.pos.z); if (f && Math.abs(f.o) < 40) { const side = f.o < 0 ? -1 : 1, fast = Math.abs(P.speed) > 30, way = Math.cos((P.vh ?? P.heading) - Math.atan2(f.tx, f.tz)) > 0 ? 1 : -1, [x, z, h] = fwPos(clamp(f.s + way * (fast && Math.random() < 0.6 ? 95 : -70), 30, FREEWAY.len - 30), side * (3 + Math.random() * 6)); return [x, z, way > 0 ? h : h + Math.PI]; } // 國道：同向車道前後夾擊
    let best = null; const dir = [Math.sin(P.heading), Math.cos(P.heading)]; for (let i = 0; i < 40; i++) { const n = G.traffic.nodes[(Math.random() * G.traffic.nodes.length) | 0], dx = n.x - P.pos.x, dz = n.z - P.pos.z, d = hyp(dx, dz); if (d < 52 || d > 150) continue; const ahead = (dx * dir[0] + dz * dir[1]) / d, score = Math.abs(d - 78) + (ahead > 0.4 && d < 95 ? 40 : 0) + Math.random() * 25; if (!best || score < best.s) best = { s: score, n }; }
    if (!best) return null; const n = best.n, e = n.edges[0], t = G.map.nodes.get(e.to); return [n.x, n.z, Math.atan2(t.x - n.x, t.z - n.z)];
  }
  spawn(P) { const at = this.place(P); if (!at) return; const c = this.G.fleet.make('police', ...at, { ai: true }); Object.assign(c, { siren: true, mode: 'chase', rt: 0, way: null, wi: 1, losT: 0, los: false, stuck: 0, back: 0, hitT: 0, deck: deckAt(c.x, c.z, 4), daze: 0 }); if (onFreeway(c.x, c.z)) c.speed = Math.abs(P.speed) * 0.85; this.cops.push(c); return c; }
  /** 圍堵：在玩家前方道路橫停一台 */
  barricade(P) {
    if (onFreeway(P.pos.x, P.pos.z)) { const c = this.spawn(P); if (!c) return; const f = fwAt(P.pos.x, P.pos.z), way = Math.cos((P.vh ?? P.heading) - Math.atan2(f.tx, f.tz)) > 0 ? 1 : -1, far = Math.max(62, Math.abs(P.speed) * 1.9), [x, z, h] = fwPos(clamp(f.s + way * far, 30, FREEWAY.len - 30), (f.o < 0 ? -1 : 1) * (3 + Math.random() * 6)); c.place(x, z, h + 1.35); c.speed = 0; c.mode = 'block'; c.far = far; c.deck = null; return c; }
    const G = this.G, a = P.heading, q = G.map.nearest(P.pos.x + Math.sin(a) * 62, P.pos.z + Math.cos(a) * 62, 16, (r) => !r.decorative && !r.bridge); if (!q || hyp(q.x - P.pos.x, q.z - P.pos.z) < 42) return; const c = this.spawn(P); if (!c) return; const off = Math.max(0, q.seg.road.hw - 2.2) * (Math.random() < 0.5 ? -1 : 1); c.place(q.x - q.uz * off, q.z + q.ux * off, Math.atan2(q.ux, q.uz) + 1.25); c.mode = 'block'; c.deck = null; return c;
  }
  /** 大橋上的警車路障：row 是三角錐列（知道哪條車道空著） */
  bridgeBlock(s, free) { const c = this.spawn(this.G.player); if (!c) return; const t = free ? -free * 1.75 : 1.75, [x, z] = bridgePoint(s, t); c.place(x, z, Math.atan2(BRIDGE.dir[0], BRIDGE.dir[1]) + 1.45, 0.08); c.mode = 'hold'; c.deck = BRIDGE; }

  /** 國道警察在中沙大橋北上車道布兩道防線，每道都留一條車縫 */
  fwBlock() { for (const [z, o] of [[-395, 8.4], [-395, 11.6], [-480, 1.9], [-480, 10.6]]) { const c = this.spawn(this.G.player); if (!c) continue; const [x, y, h] = fwPos(fwZ(z), o); c.place(x, y, h + 1.5, 0.08); c.speed = 0; c.mode = 'hold'; c.deck = null; } }

  update(dt, t, P, live) {
    const G = this.G; if (!(dt > 0)) return; this.cops = this.cops.filter((c) => !c.gone && c.ai);
    if (live) {
      const active = this.cops.filter((c) => c.mode !== 'leave' && c.mode !== 'hold').length; this.nextCop -= dt; if (this.level >= 3 && active < (G.mode === 'escape' ? Math.min(3, CARS[this.level]) : CARS[this.level]) && this.nextCop < 0 && !(G.heist?.on && this.hide > 2.5)) { this.nextCop = 2.4; if (this.level >= 4 && !P.onBridge && Math.abs(P.speed) > 9 && !this.cops.some((c) => c.mode === 'block')) this.barricade(P); else this.spawn(P); }
      const L = G.locals.list, cop = this.cops.some((c) => c.mode !== 'leave' && c.los && c.d < 62), folk = L.some((l) => (l.state === 'chase' && l.los && l.d < 32) || (this.level < 3 && l.state === 'alert' && l.los && l.d < 18)); this.seen = cop || folk;
      if (this.level && !this.lock) { this.hide = this.seen ? 0 : this.hide + dt; if (this.hide > (G.heist?.on ? 8 : HIDE)) { this.hide = (G.heist?.on ? 8 : HIDE) - 5; this.drop(); } } else this.hide = 0;
      const boxed = this.level >= 3 && !this.G.heist?.cracking && Math.abs(P.speed) < 2 && this.cops.some((c) => c.mode === 'chase' && c.d < (P.riding ? 6.2 : 4.6) && Math.abs(c.pos.y - P.pos.y) < 2); this.bust = clamp(this.bust + (boxed ? dt / (P.riding ? 5 : 2.2) : -dt), 0, 1); if (this.bust >= 1) { this.bust = 0; G.busted('巡守警車'); }
    }
    for (const c of this.cops) this.drive(c, dt, t, P, live);
  }
  drive(c, dt, t, P, live) {
    const G = this.G, dx = P.pos.x - c.x, dz = P.pos.z - c.z, d = (c.d = hyp(dx, dz)), pc = bridgeCoord(P.pos.x, P.pos.z); if ((c.losT -= dt) < 0) { c.losT = 0.2; c.los = d < 80 && P.pos.y > -1.6 && G.locals.sight(c.x, c.z, P.pos.x, P.pos.z); } c.hitT -= dt; c.daze -= dt;
    if (c.mode === 'leave') { c.speed = Math.max(0, Math.min(11, c.speed + dt * 6)); if (d > 95 || (c.gt = (c.gt || 0) + dt) > 22) { G.fleet.remove(c); return; } }
    if (c.mode === 'hold') { c.speed = 0; if (c.deck ? pc.s > bridgeCoord(c.x, c.z).s + 26 : P.pos.z < c.z - 22) c.mode = 'chase'; return; } if (c.mode === 'block') { c.speed = 0; c.age = (c.age || 0) + dt; if (d > 85 + (c.far || 0) || c.age > 14 || (d < 26 && !c.los)) c.mode = 'chase'; else return; }
    if (d > 190 && c.mode === 'chase') { const at = this.place(P); if (at) { c.place(...at); c.way = null; c.deck = deckAt(c.x, c.z, 4); } return; }
    const fw = onFreeway(c.x, c.z), pf = onFreeway(P.pos.x, P.pos.z), fc = fw && fwAt(c.x, c.z), fp = pf && fwAt(P.pos.x, P.pos.z), same = fw && pf && fc.o < 0 === fp.o < 0; if (pf && !same && c.mode === 'chase' && P.pos.y < 3) { if ((c.cut = (c.cut || 0) + dt) > 2.5) { c.cut = 0; const at = this.place(P); if (at) { c.place(...at); c.speed = Math.abs(P.speed) * 0.85; c.way = null; c.deck = null; } return; } } else c.cut = 0;
    let tx, tz, direct = false; if (same && c.mode === 'chase' && d < 190) { const sd = fp.o < 0 ? -1 : 1, way = Math.cos((P.vh ?? P.heading) - Math.atan2(fp.tx, fp.tz)), goal = fp.s + way * P.speed * clamp(d / 60, 0, 0.6), ds = goal - fc.s; [tx, tz] = fwPos(Math.abs(ds) > 26 ? fc.s + Math.sign(ds) * 26 : goal, sd * clamp(Math.abs(fp.o), 2.4, 10.5)); direct = true; c.way = null; } else if (c.mode === 'chase' && d < 38 && c.los && c.deck === P.deck) { const lead = clamp(d / 34, 0, 0.7), v = P.riding ? P.speed : 0; tx = P.pos.x + Math.sin(P.vh ?? P.heading) * v * lead; tz = P.pos.z + Math.cos(P.vh ?? P.heading) * v * lead; direct = true; c.way = null; }
    else {
      c.rt -= dt; if (c.rt <= 0 || !c.way) { c.rt = 1 + Math.random() * 0.5; if (c.mode === 'leave' && !c.goal) { const n = G.traffic.nodes[(Math.random() * G.traffic.nodes.length) | 0]; c.goal = [n.x, n.z]; } if (c.mode === 'chase') c.goal = null; c.way = G.map.route([c.x, c.z], c.goal || [P.pos.x, P.pos.z]).pts; c.wi = 1; }
      while (c.wi < c.way.length - 1 && hyp(c.way[c.wi][0] - c.x, c.way[c.wi][1] - c.z) < 4.5) c.wi++; const w = c.way[Math.min(c.wi, c.way.length - 1)]; [tx, tz] = w;
    }
    const a = Math.atan2(tx - c.x, tz - c.z), diff = wrap(a - c.h); const top = c.mode === 'leave' ? 11 : Math.min((fw ? FAST : PACE)[Math.max(3, this.level)] || 25, Math.max(16, (P.riding ? P.car.T.run : 14) * 0.97, Math.abs(P.speed) + (fw ? 5 : 2))); let want = top * Math.max(0.24, Math.cos(clamp(diff, -1.45, 1.45)));
    if (direct && Math.abs(P.speed) < 4 && d < 12) want = d < 6 ? 0 : 7; if (c.daze > 0) want = 2; if (!live && c.mode === 'chase') want = 0;
    if (c.back > 0) { c.back -= dt; want = -7; } c.speed += clamp(want - c.speed, -30 * dt, 17 * dt); const av = Math.abs(c.speed), turn = (av / (av + 3)) * 2.7 * (1 - Math.min(0.42, av / 70)) * (av > 36 ? 36 / av : 1); const st = clamp(diff * 2.6, -1, 1) * (c.speed < 0 ? -1 : 1); c.h = wrap(c.h + st * turn * dt * (c.speed < 0 ? -1 : 1));
    const p = { x: c.x + Math.sin(c.h) * c.speed * dt, z: c.z + Math.cos(c.h) * c.speed * dt, y: c.pos.y };
    if (c.deck) { const B = c.deck, b = bridgeCoord(p.x, p.z, B), red = B === BRIDGE, lim = B.halfWidth - 1; if (b.s <= 0 || (!red && b.s >= B.length)) c.deck = null; else [p.x, p.z] = bridgePoint(red ? Math.min(b.s, B.length - 6) : b.s, clamp(b.t, -lim, lim), B); }
    else { for (const B of BRIDGES) { const b = bridgeCoord(p.x, p.z, B); if (b.s <= 0 || b.s >= B.length || Math.abs(b.t) >= B.halfWidth + 0.5) continue; if (B === BRIDGE && b.s < 12 && !G.escape.wall.under) [p.x, p.z] = bridgePoint(-3, b.t); else c.deck = B; } for (const f of [1.2, -1.2]) { const q = { x: p.x + Math.sin(c.h) * f, z: p.z + Math.cos(c.h) * f, y: p.y }, x = q.x, z = q.z; if (G.world.colliders.resolve(q, 0.95, (k) => k.under || k.h < 0)) { p.x += q.x - x; p.z += q.z - z; } } }
    const hit = G.fleet.block(p, 0.95, c), who = G.fleet.struck; if (hit && who === P.car && P.riding) this.ram(c, P, hit); else if (hit) { if (av > 9) G.damage.both(c, who, hit, 0.55); c.speed *= Math.exp(-dt * 3); } if (!P.riding && d < 2.4 && av > 5 && live) { P.shove(dx / (d || 1), dz / (d || 1), 1.2); c.speed *= 0.4; if (c.hitT < 0) { c.hitT = 1.4; G.hurt(12, '巡守警車'); } } G.traffic.block(p, 0.95);
    const m = hyp(p.x - c.x, p.z - c.z); if (Math.abs(want) > 3 && m < av * dt * 0.3 + 0.004 && c.back <= 0 && !(direct && d < 6)) { c.stuck += dt; if (c.stuck > 0.8) { c.stuck = 0; c.back = 0.9 + Math.random() * 0.5; c.fail = (c.fail || 0) + 1; if (c.fail > 3 && d > 40) { c.fail = 0; const at = this.place(P); if (at) { c.place(...at); c.deck = deckAt(c.x, c.z, 4); c.way = null; return; } } } } else c.stuck = Math.max(0, c.stuck - dt);
    c.brake = want < c.speed - 2 ? 1 : 0; c.place(p.x, p.z, c.h, c.deck ? 0.08 : undefined); c.roll(c.speed * dt, st * 0.4);
  }
  ram(c, P, n) { const G = this.G; if (c.hitT <= 0) G.damage.both(c, P.car, n, 0.85); const rel = Math.abs(c.speed * Math.cos(c.h - P.heading) - P.speed) + Math.abs(c.speed * Math.sin(c.h - P.heading)) * 0.7; P.shove(-n[0], -n[1], Math.min(0.5, 0.06 + rel * 0.012)); if (c.hitT > 0) return; c.hitT = 2.2; c.speed *= 0.5; if (Math.abs(P.speed) < 9) c.back = 0.9; if (rel < 3.5) return; P.speed *= P.car.T.heavy ? 0.97 : 0.86; if (P.car.T.heavy) { c.daze = 2; c.speed *= 0.4; } G.sound.crash(Math.min(1, rel / 22)); G.sparks(P.pos.x - n[0], P.pos.y + 0.6, P.pos.z - n[1]); G.hurt(Math.min(8, 1 + rel * 0.28), '巡守警車'); }
  /** 誘餌也能讓附近警車分心減速 */
  lure(d) { for (const c of this.cops) if (hyp(c.x - d.x, c.z - d.z) < 24) c.daze = 2.6; }
}
