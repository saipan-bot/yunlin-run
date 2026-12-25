// 天空、日照與時段切換（霓虹夕陽／霓虹午夜／雲林豔陽／濁水溪濃霧），三色漸層＋大夕陽
import * as THREE from 'three';

const C = (h) => new THREE.Color(h);
export const TIMES = [
  { id: 'dusk', name: '霓虹夕陽', icon: '🌇', top: C('#23377a'), mid: C('#b4718f'), hor: C('#ffb27c'), sun: C('#ffb079'), si: 3.1, az: 318, el: 12, hs: C('#b4aacb'), hg: C('#8d7262'), hi: 1.3, exp: 1.04, night: 0.5, env: 0.55, cloud: C('#ffa793'), near: 200, far: 1200, glow: 0.7 },
  { id: 'neon', name: '霓虹午夜', icon: '🌃', top: C('#05061c'), mid: C('#2a1658'), hor: C('#6d2a78'), sun: C('#a9a4ff'), si: 0.8, az: 205, el: 46, hs: C('#6468a8'), hg: C('#41323f'), hi: 1.1, exp: 1.14, night: 1, env: 0.34, cloud: C('#4d2c70'), near: 130, far: 900, glow: 0 },
  { id: 'noon', name: '雲林豔陽', icon: '☀️', top: C('#1573d6'), mid: C('#58c3ea'), hor: C('#d8f4ee'), sun: C('#fff2d4'), si: 3.5, az: 150, el: 56, hs: C('#cfeaff'), hg: C('#b3a585'), hi: 1.35, exp: 0.97, night: 0, env: 0.55, cloud: C('#ffffff'), near: 240, far: 1400, glow: 0 },
  { id: 'mist', name: '濁水溪濃霧', icon: '🌫️', top: C('#454a78'), mid: C('#94658f'), hor: C('#b98694'), sun: C('#ff9a78'), si: 1.2, az: 300, el: 13, hs: C('#a596c0'), hg: C('#6a4e4c'), hi: 1.1, exp: 1.04, night: 0.75, env: 0.36, cloud: C('#b08aa0'), near: 14, far: 215, glow: 0 },
];

export class Sky {
  constructor(scene, renderer) {
    this.scene = scene; this.renderer = renderer; this.index = 0; this.cur = this.copy(TIMES[0]); this.t = 1; this.dir = new THREE.Vector3();
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); const c = this.sun.shadow.camera; c.left = c.bottom = -78; c.right = c.top = 78; c.near = 10; c.far = 420; this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.06;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1); scene.add(this.sun, this.sun.target, this.hemi); scene.fog = new THREE.Fog(0xffffff, 200, 1200);
    this.mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, glow: { value: 0 }, hor: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, cloud: { value: new THREE.Color() }, sunD: { value: new THREE.Vector3() }, night: { value: 0 }, t: { value: 0 } },
      vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p; }',
      fragmentShader: `varying vec3 d; uniform vec3 top,mid,hor,sunC,cloud,sunD; uniform float night,t,glow;
        float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        float fbm(vec2 p){ float a=0.5,s=0.0; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+7.1; a*=0.5; } return s; }
        void main(){ vec3 v=normalize(d); float y=max(v.y,0.0); float q0=pow(y,0.62); vec3 c=mix(mix(hor,mid,smoothstep(0.0,0.42,q0)),top,smoothstep(0.3,0.92,q0));
          float s=max(dot(v,sunD),0.0); c+=sunC*(pow(s,9.0)*0.16*(1.0-night)+pow(s,60.0)*0.25+smoothstep(0.99935,0.9997,s)*mix(5.0,2.2,night)*(1.0-glow));
          float dk=smoothstep(0.99865,0.9989,s)*glow; c=mix(c,mix(vec3(1.0,0.45,0.32),vec3(1.0,0.88,0.55),smoothstep(-0.05,0.05,v.y-sunD.y))*1.7,dk); c+=sunC*glow*pow(s,22.0)*0.42;
          if(v.y>0.015){ vec2 q=v.xz/(v.y+0.16); float f=smoothstep(0.52,0.82,fbm(q*1.25+t*0.006)); c=mix(c,cloud*(0.86+0.3*pow(s,4.0)),f*mix(0.72,0.5,glow)*(1.0-dk*0.75)*smoothstep(0.015,0.2,v.y));
            vec3 g=floor(v*230.0); float st=step(0.9975,h(g.xy+g.z*17.0)); c+=st*night*(1.0-f)*smoothstep(0.05,0.3,v.y)*(0.5+0.5*sin(t*2.0+h(g.yz)*40.0))*0.9; }
          gl_FragColor=vec4(c,1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(2000, 32, 20), this.mat); this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome);
    this.pmrem = new THREE.PMREMGenerator(renderer); this.envs = {}; this.envScene = new THREE.Scene(); this.envMesh = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 20), this.mat); this.envScene.add(this.envMesh);
    this.apply(); this.bakeEnv();
  }
  /** 陰影貼圖大小；0 是關閉。換大小時丟掉舊貼圖，下一格自動重建 */
  setShadow(n) {
    const s = this.sun; this.renderer.shadowMap.enabled = s.castShadow = n > 0; if (s.shadow.map && (!n || n !== s.shadow.mapSize.x)) { s.shadow.map.dispose(); s.shadow.map = null; } if (!n) return;
    s.shadow.mapSize.set(n, n); s.shadow.normalBias = 0.06 * (2048 / n); // 貼圖越小、每格越大，偏移要跟著放大才不會出現條紋
  }
  /** 視野距離：天空球縮進可見範圍，霧距乘上倍率 */
  setRange(far, m) { this.dome.scale.setScalar(Math.min(1, (far * 0.92) / 2000)); this.fogK = m; this.apply(); }
  copy(p) { const o = { ...p }; for (const k in o) if (o[k].isColor) o[k] = o[k].clone(); return o; }
  get list() { return TIMES; }
  get time() { return this.list[this.index]; }
  set(i) { const n = this.list.length; this.from = this.copy(this.cur); this.index = ((i % n) + n) % n; this.t = 0; }
  next() { this.set(this.index + 1); }
  bakeEnv() {
    const id = this.time.id;
    if (!this.envs[id]) { const tm = this.renderer.toneMapping; this.renderer.toneMapping = THREE.NoToneMapping; this.envs[id] = this.pmrem.fromScene(this.envScene, 0.03, 1, 100).texture; this.renderer.toneMapping = tm; }
    this.scene.environment = this.envs[id];
  }
  update(dt, t, focus, camera) {
    this.mat.uniforms.t.value = t; this.dome.position.copy(camera.position);
    let changed = false;
    if (this.t < 1) {
      this.t = Math.min(1, this.t + dt / 1.8); const k = this.t * this.t * (3 - 2 * this.t), a = this.from, b = this.time;
      for (const key in b) { if (b[key].isColor) this.cur[key].copy(a[key]).lerp(b[key], k); else if (typeof b[key] === 'number') this.cur[key] = a[key] + (b[key] - a[key]) * k; }
      this.apply(); changed = true; if (this.t === 1) this.bakeEnv();
    }
    const s = this.sun, step = 156 / s.shadow.mapSize.x; // 對齊陰影貼圖像素，避免閃爍
    s.target.position.set(Math.round(focus.x / step) * step, 0, Math.round(focus.z / step) * step); s.position.copy(s.target.position).addScaledVector(this.dir, 200); return changed;
  }
  apply() {
    const p = this.cur, u = this.mat.uniforms, az = (p.az * Math.PI) / 180, el = (p.el * Math.PI) / 180; // 方位角：0 北、90 東
    this.dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    u.top.value.copy(p.top); u.mid.value.copy(p.mid); u.glow.value = p.glow; u.hor.value.copy(p.hor); u.sunC.value.copy(p.sun); u.cloud.value.copy(p.cloud); u.sunD.value.copy(this.dir); u.night.value = p.night;
    this.sun.color.copy(p.sun); this.sun.intensity = p.si; this.hemi.color.copy(p.hs); this.hemi.groundColor.copy(p.hg); this.hemi.intensity = p.hi;
    this.scene.fog.color.copy(p.hor).lerp(p.mid, 0.25); const k = this.fogK ?? 1, m = k > 1 ? 1 + (k - 1) * Math.min(1, Math.max(0, (p.far - 215) / 685)) : k; this.scene.fog.near = p.near * m; this.scene.fog.far = p.far * m; /* 濃霧時段不會被拉遠 */ this.scene.environmentIntensity = p.env; this.renderer.toneMappingExposure = p.exp;
  }
}
