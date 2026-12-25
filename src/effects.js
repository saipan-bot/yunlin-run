// 駕駛特效：白色燒胎煙霧、後輪黑色胎痕
import * as THREE from 'three';

const VS = 'attribute float a; attribute float s; varying float va; varying float vd; void main(){ va=a; vec4 m=modelViewMatrix*vec4(position,1.0); vd=-m.z; gl_PointSize=min(420.0, s*620.0/max(0.8,-m.z)); gl_Position=projectionMatrix*m; }';
const FS = `varying float va; varying float vd; uniform vec3 col; void main(){ vec2 q=gl_PointCoord-0.5; float d=length(q)*2.0; float k=smoothstep(1.0,0.1,d)*(0.82+0.18*sin(q.x*17.0+q.y*13.0)); float al=k*va*smoothstep(0.6,3.0,vd); if(al<0.004) discard; gl_FragColor=vec4(col*(0.86+0.2*(0.5-q.y)),al);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export class Smoke {
  constructor(scene, n = 520) {
    this.rate = 1; this.acc = 0; this.n = n; this.i = 0; this.d = Array.from({ length: n }, () => ({ life: 0 })); this.p = new Float32Array(n * 3).fill(-999); this.a = new Float32Array(n); this.s = new Float32Array(n);
    const g = (this.geo = new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('a', new THREE.BufferAttribute(this.a, 1)); g.setAttribute('s', new THREE.BufferAttribute(this.s, 1));
    this.mat = new THREE.ShaderMaterial({ uniforms: { col: { value: new THREE.Color(1, 1, 1) } }, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false }); this.mesh = new THREE.Points(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; scene.add(this.mesh);
  }
  emit(x, y, z, vx, vz, size = 0.7, life = 1.5, alpha = 0.42) { if ((this.acc += this.rate) < 0.999) return; this.acc -= 1; const q = this.d[this.i]; this.i = (this.i + 1) % this.n; Object.assign(q, { x, y, z, vx, vy: 0.5 + Math.random() * 0.7, vz, size, life, max: life, alpha, grow: 1.5 + Math.random() * 1.3 }); }
  /** 夜裡煙霧跟著環境變暗，仍保持偏白 */
  tint(night) { this.mat.uniforms.col.value.setRGB(1, 0.97, 0.98).multiplyScalar(1.02 - night * 0.46); }
  update(dt) {
    let any = false; this.d.forEach((q, i) => { if (q.life <= 0) return; any = true; q.life -= dt; const k = Math.exp(-dt * 1.8); q.vx *= k; q.vz *= k; q.vy *= Math.exp(-dt * 0.7); q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.size += q.grow * dt; const u = Math.max(0, q.life / q.max); this.p[i * 3] = q.x; this.p[i * 3 + 1] = q.life > 0 ? q.y : -999; this.p[i * 3 + 2] = q.z; this.a[i] = q.alpha * u * Math.min(1, (1 - u) * 9); this.s[i] = q.size; });
    this.mesh.visible = any; if (any) for (const k in this.geo.attributes) this.geo.attributes[k].needsUpdate = true;
  }
}

/** 車損煙火：每顆粒子有自己的顏色；fire 為 true 時依壽命由亮黃轉橘紅 */
const PV = 'attribute vec4 c; attribute float s; varying vec4 vc; varying float vd; void main(){ vc=c; vec4 m=modelViewMatrix*vec4(position,1.0); vd=-m.z; gl_PointSize=min(640.0, s*620.0/max(0.8,-m.z)); gl_Position=projectionMatrix*m; }';
const PF = `varying vec4 vc; varying float vd; uniform float add; void main(){ vec2 q=gl_PointCoord-0.5; float d=length(q)*2.0; float k=smoothstep(1.0,0.12,d)*(0.8+0.2*sin(q.x*15.0+q.y*12.0)); float al=k*vc.a*smoothstep(0.5,2.6,vd); if(al<0.004) discard; gl_FragColor=vec4(vc.rgb*(0.88+0.24*(0.5-q.y)),al);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb*=gl_FragColor.a; gl_FragColor.a*=1.0-add*0.25;
}`;
const HOT = [new THREE.Color(0.42, 0.035, 0.004), new THREE.Color(1.2, 0.27, 0.025), new THREE.Color(1.6, 0.68, 0.09)];
export class Plume {
  constructor(scene, n, fire) {
    this.rate = 1; this.acc = 0; this.n = n; this.i = 0; this.hot = fire; this.live = 0; this.d = Array.from({ length: n }, () => ({ life: 0 })); this.p = new Float32Array(n * 3).fill(-999); this.c = new Float32Array(n * 4); this.s = new Float32Array(n); const g = (this.geo = new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('c', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('s', new THREE.BufferAttribute(this.s, 1));
    this.mat = new THREE.ShaderMaterial({ uniforms: { add: { value: fire ? 1 : 0 } }, vertexShader: PV, fragmentShader: PF, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }); this.mesh = new THREE.Points(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = fire ? 10 : 9; scene.add(this.mesh);
  }
  emit(x, y, z, vx, vy, vz, size, life, alpha, grow, grav = 0, col = null) { if ((this.acc += this.rate) < 0.999) return; this.acc -= 1; size *= 1.35 - this.rate * 0.35; if (grav && grav.isColor) { col = grav; grav = 0; } const q = this.d[this.i]; this.i = (this.i + 1) % this.n; Object.assign(q, { x, y, z, vx, vy, vz, size, life, max: life, alpha, grow, grav, r: col ? col.r : 1, g: col ? col.g : 1, b: col ? col.b : 1 }); }
  clear() { for (const q of this.d) q.life = 0; this.p.fill(-999); this.mesh.visible = false; this.live = 0; }
  update(dt, lum) {
    let any = 0; const k = Math.exp(-dt * 1.5), ky = Math.exp(-dt * 0.8), c = this.c, h = HOT; this.d.forEach((q, i) => {
      if (q.life <= 0) return; q.life -= dt; const j = i * 4; if (q.life <= 0) { this.p[i * 3 + 1] = -999; c[j + 3] = 0; return; } any++; q.vx *= k; q.vz *= k; q.vy = q.vy * ky - q.grav * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.size = Math.max(0.03, q.size + q.grow * dt); const u = q.life / q.max; this.p[i * 3] = q.x; this.p[i * 3 + 1] = q.y; this.p[i * 3 + 2] = q.z; this.s[i] = q.size;
      if (this.hot) { const m = u > 0.5 ? (u - 0.5) * 2 : u * 2, a = u > 0.5 ? h[1] : h[0], b = u > 0.5 ? h[2] : h[1]; c[j] = a.r + (b.r - a.r) * m; c[j + 1] = a.g + (b.g - a.g) * m; c[j + 2] = a.b + (b.b - a.b) * m; c[j + 3] = q.alpha * Math.min(1, u * 1.8); } else { c[j] = q.r * lum; c[j + 1] = q.g * lum; c[j + 2] = q.b * lum; c[j + 3] = q.alpha * u * Math.min(1, (1 - u) * 9); }
    });
    if (any || this.live) for (const a in this.geo.attributes) this.geo.attributes[a].needsUpdate = true; this.live = any; this.mesh.visible = any > 0;
  }
}

/** 胎痕：環狀緩衝的長條四邊形，約 28 秒後淡掉；特效調低時數量與停留時間一起縮短 */
export class Skids {
  constructor(scene, n = 1500) {
    this.n = this.max = n; this.i = 0; this.p = new Float32Array(n * 12); this.b = new Float32Array(n * 4).fill(-1e4); const idx = new Uint16Array(n * 6); for (let i = 0; i < n; i++) idx.set([0, 2, 1, 1, 2, 3].map((q) => q + i * 4), i * 6);
    const g = (this.geo = new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('b', new THREE.BufferAttribute(this.b, 1)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.mat = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, life: { value: 28 } }, vertexShader: 'attribute float b; uniform float t,life; varying float v; void main(){ v=clamp(1.0-(t-b)/life,0.0,1.0); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'varying float v; void main(){ if(v<=0.0) discard; gl_FragColor=vec4(0.012,0.01,0.014,min(1.0,v*1.6)*0.62); }', transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; scene.add(this.mesh); this.last = [null, null]; this.count = 0;
  }
  setRate(k) { const n = Math.round(this.max * k); if (n < this.n) { this.b.fill(-1e4, n * 4); this.dirty = true; } this.n = n; this.i %= n; this.geo.setDrawRange(0, n * 6); this.mat.uniforms.life.value = 28 * k; }
  /** 兩個後輪各接一段；on 為 false 就斷開 */
  lay(on, x, y, z, h, w = 0.72) {
    const c = Math.cos(h), s = Math.sin(h); [1, -1].forEach((k, j) => { if (!on) { this.last[j] = null; return; } const px = x + c * w * k, pz = z - s * w * k, o = this.last[j]; if (!o) { this.last[j] = { x: px, z: pz }; return; } const dx = px - o.x, dz = pz - o.z, d = Math.hypot(dx, dz); if (d < 0.35) return; if (d > 6) { this.last[j] = { x: px, z: pz }; return; }
      const nx = (-dz / d) * 0.13, nz = (dx / d) * 0.13, i = this.i; this.i = (i + 1) % this.n; const a = o.e || [o.x + nx, o.z + nz, o.x - nx, o.z - nz], e = [px + nx, pz + nz, px - nx, pz - nz]; this.p.set([a[0], y, a[1], a[2], y, a[3], e[0], y, e[1], e[2], y, e[3]], i * 12); this.b.fill(this.now, i * 4, i * 4 + 4); this.last[j] = { x: px, z: pz, e }; this.count++; this.dirty = true; });
  }
  clear() { this.b.fill(-1e4); this.dirty = true; this.last = [null, null]; }
  update(t) { this.now = t; this.mat.uniforms.t.value = t; if (this.dirty) { this.dirty = false; this.geo.attributes.position.needsUpdate = this.geo.attributes.b.needsUpdate = true; } }
}
