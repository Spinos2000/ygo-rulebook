// チェーンが重なるほど豪華にする飾り。魔法の発動（lab-cast.js）と罠の発動（lab-trapcast45.js）で共通。12-13 演出（先輩の依頼）
// level 1＝何も足さない／2＝足元に立体の魔法陣・光の粒・「チェーン2」の字／3以上＝魔法陣が二重・光の柱・渦巻く暗雲・落雷。
// low＝盤の下の面の卓の座標、high＝盤の上の面の卓の座標。base＝札の足元、size＝卓の札の幅
import { THREE } from './lab-3d.js';
import { softMotes } from './lab-soft.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const out = p => 1 - (1 - p) ** 3;
const hash = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const NOISE = `
  float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1.,0.)), f.x), mix(hash(i + vec2(0.,1.)), hash(i + vec2(1.,1.)), f.x), f.y); }
  float fbm(vec2 p){ return noise(p) * .55 + noise(p * 2.07 + 7.3) * .3 + noise(p * 4.13 - 3.1) * .15; }`;

const TONES = {
  trap: { line: 'rgb(255,150,230)', glow: 'rgb(255,40,180)', dark: [.07, .0, .09], mid: [.55, .08, .48], hot: [1.6, .8, 1.5] },
  spell: { line: 'rgb(170,255,215)', glow: 'rgb(20,220,140)', dark: [.0, .06, .05], mid: [.05, .5, .34], hot: [.9, 1.6, 1.25] },
};

/* 魔法陣の絵：外周の二重の輪・文字の帯・六芒の組み・内の輪 */
function circleTexture(tone) {
  const N = 1024, c = document.createElement('canvas'); c.width = c.height = N;
  const x = c.getContext('2d'); x.translate(N / 2, N / 2); x.strokeStyle = tone.line; x.shadowColor = tone.glow; x.shadowBlur = 22; x.lineCap = 'round';
  const ring = (r, w) => { x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, 0, Math.PI * 2); x.stroke(); };
  const poly = (r, n, step, rot, w) => { x.lineWidth = w; x.beginPath(); let i = 0; do { const a = rot + i / n * Math.PI * 2; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); i = (i + step) % n; } while (i); x.closePath(); x.stroke(); };
  ring(492, 9); ring(466, 3); ring(388, 4); ring(372, 9); ring(196, 6); ring(170, 2);
  poly(372, 6, 2, -Math.PI / 2, 6); poly(372, 6, 2, Math.PI / 2, 6); poly(196, 8, 3, 0, 3);
  x.lineWidth = 5; // 文字の帯：短い直線と弧を組んだ、読めない古代の文字
  for (let i = 0; i < 36; i++) {
    x.save(); x.rotate(i / 36 * Math.PI * 2); x.translate(0, -428);
    for (let k = 0; k < 3; k++) { const s = i * 7 + k, px = (hash(s) - .5) * 40, py = (hash(s + 50) - .5) * 40; x.beginPath(); x.moveTo(px, py); if (hash(s + 9) > .45) x.lineTo((hash(s + 70) - .5) * 40, (hash(s + 80) - .5) * 40); else x.arc(px, py, 6 + hash(s + 90) * 12, 0, Math.PI * (.6 + hash(s + 91))); x.stroke(); }
    x.restore();
  }
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 - Math.PI / 2; x.save(); x.translate(Math.cos(a) * 372, Math.sin(a) * 372); ring(38, 5); ring(14, 3); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function circle(parent, map, z, order, depth = false) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, depthTest: depth, blending: THREE.AdditiveBlending, toneMapped: false }));
  m.position.z = z; m.renderOrder = order; parent.add(m);
  return (x, y, d, spin, alpha) => { m.visible = alpha > .003 && d > .01; m.position.x = x; m.position.y = y; m.scale.set(d, d, 1); m.rotation.z = spin; m.material.opacity = alpha; };
}

/* 渦巻く暗雲（3以上）：卓の下の面いっぱい。雑音を渦の形にねじる（輪や筋は作らない） */
function storm(parent, tone) {
  const u = { c: { value: new THREE.Vector2() }, k: { value: 0 }, t: { value: 0 }, flash: { value: 0 }, mid: { value: new THREE.Vector3(...tone.mid) }, dark: { value: new THREE.Vector3(...tone.dark) } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(16, 24), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 p; uniform vec2 c; uniform float k, t, flash; uniform vec3 mid, dark; ${NOISE}
      void main(){
        vec2 d = p - c; float r = length(d), a = 2.6 / (r * .55 + .7) - t * .55, s = sin(a), co = cos(a);
        vec2 q = vec2(d.x * co - d.y * s, d.x * s + d.y * co);
        float n = fbm(q * .62 + fbm(q * 1.3 + t * .12) * 1.4), m = fbm(q * 1.5 - t * .2);
        float body = smoothstep(.34, .78, n);
        vec3 col = mix(dark, mid, body * (.45 + m * .8)) + mid * flash * body * 1.5;
        gl_FragColor = vec4(col, k * clamp(.62 + body * .3, 0., .94) * smoothstep(12., 5., r));
      }` }));
  m.position.z = .002; m.renderOrder = -6; parent.add(m);
  return (cx, cy, k, t, flash) => { m.visible = k > .003; u.c.value.set(cx, cy); u.k.value = k; u.t.value = t; u.flash.value = flash; };
}

/* 光の柱（3以上）：足元の魔法陣から立ちのぼる。縁ほど明るく、中の光がのぼっていく */
function pillar(parent, tone) {
  const u = { k: { value: 0 }, t: { value: 0 }, hot: { value: new THREE.Vector3(...tone.hot) }, mid: { value: new THREE.Vector3(...tone.mid) } };
  const geo = new THREE.CylinderGeometry(1, 1, 1, 48, 24, true).rotateX(Math.PI / 2).translate(0, 0, .5);
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 v; varying float rim; void main(){ v = uv; vec4 mv = modelViewMatrix * vec4(position, 1.); vec3 n = normalize(normalMatrix * normal); rim = abs(dot(n, normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `varying vec2 v; varying float rim; uniform float k, t; uniform vec3 hot, mid; ${NOISE}
      void main(){
        float a = v.x * 6.28318; vec2 q = vec2(cos(a), sin(a)) * 2.4;
        float n = fbm(vec2(q.x + q.y * .7, v.y * 2.2 - t * 1.9)), m = fbm(vec2(q.y * 1.6 - q.x, v.y * 5. - t * 3.4));
        float ray = pow(smoothstep(.45, .85, n), 2.) + pow(m, 4.) * 1.4;
        float fade = pow(1. - v.y, 1.6) * smoothstep(0., .04, v.y);
        float edge = pow(1. - rim, 1.3) * .7 + .18;
        gl_FragColor = vec4(mix(mid, hot, clamp(ray, 0., 1.)), k * fade * edge * (.35 + ray));
      }` }));
  m.renderOrder = 2.5; m.frustumCulled = false; parent.add(m);
  return (x, y, r, h, k, t) => { m.visible = k > .003; m.position.set(x, y, 0); m.scale.set(r, r, h); u.k.value = k; u.t.value = t; };
}

/* 落雷（3以上）：空から足元のまわりへ。折れ線に幅を持たせた帯。数十msごとに形が変わる */
function strikes(parent, tone) {
  const SEG = 22, N = 4, pos = new Float32Array(N * SEG * 18), side = new Float32Array(N * SEG * 6), al = new Float32Array(N * SEG * 6), geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('side', new THREE.BufferAttribute(side, 1)); geo.setAttribute('al', new THREE.BufferAttribute(al, 1));
  for (let i = 0; i < side.length; i++) side[i] = [1, -1, 1, 1, -1, -1][i % 6];
  const u = { hot: { value: new THREE.Vector3(...tone.hot) }, mid: { value: new THREE.Vector3(...tone.mid) } };
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float side, al; varying float s, a; void main(){ s = side; a = al; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying float s, a; uniform vec3 hot, mid; void main(){ float d = abs(s), core = exp(-d * d * 16.), halo = exp(-d * d * 2.8); gl_FragColor = vec4(vec3(2.4, 2.2, 2.4) * core + mid * halo * 2., a * max(core, halo * .5)); }' }));
  m.frustumCulled = false; m.renderOrder = 6; parent.add(m);
  return (t, x, y, r, k) => {
    m.visible = k > .003; if (!m.visible) return;
    const tick = Math.floor(t / 60); let v = 0, w = 0;
    for (let b = 0; b < N; b++) {
      const period = 620 + b * 170, shot = Math.floor((t + b * 233) / period), age = (t + b * 233) % period, a = k * (age < 260 ? 1 - age / 260 : 0), ang = hash(shot * 13 + b) * 6.283;
      const dir = b % 2 ? 1 : -1; // 札の文にかからないように、左右の外側へ落とす
      const tx = x + dir * r * (.85 + hash(shot + b * 3) * .5), ty = y + Math.sin(ang) * r * (.5 + hash(shot + b * 5)), sx = tx + dir * hash(shot + b * 7) * 1.6, sy = ty + 1.2 + hash(shot + b * 9) * 1.6, sz = 6.5;
      let px = sx, py = sy, pz = sz;
      for (let i = 1; i <= SEG; i++) {
        const q = i / SEG, j = i === SEG ? 0 : .34, nx = sx + (tx - sx) * q + (hash(b * 101 + i * 7 + tick) - .5) * j, ny = sy + (ty - sy) * q + (hash(b * 103 + i * 11 + tick) - .5) * j * .6, nz = sz * (1 - q) + .03;
        const wid = .07 * (1 - q * .5);
        for (const p of [[px + wid, py, pz], [px - wid, py, pz], [nx + wid, ny, nz], [nx + wid, ny, nz], [px - wid, py, pz], [nx - wid, ny, nz]]) { pos[v++] = p[0]; pos[v++] = p[1]; pos[v++] = p[2]; al[w++] = a; }
        px = nx; py = ny; pz = nz;
      }
    }
    geo.attributes.position.needsUpdate = true; geo.attributes.al.needsUpdate = true;
  };
}

/* 「チェーン2」の字。太い文字に金の縁。画面の上の方で手前向きに出る */
function label(parent, level, tone) {
  const c = document.createElement('canvas'); c.width = 640; c.height = 200;
  const x = c.getContext('2d'); x.font = '900 124px "Zen Kaku Gothic New", "Hiragino Sans", "Yu Gothic", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  const text = `チェーン${level}`;
  x.shadowColor = tone.glow; x.shadowBlur = 34; x.lineWidth = 22; x.strokeStyle = '#140a1c'; x.strokeText(text, 320, 104);
  x.shadowBlur = 0; const g = x.createLinearGradient(0, 40, 0, 170); g.addColorStop(0, '#fffbe6'); g.addColorStop(.5, '#ffd766'); g.addColorStop(1, '#e8941c'); x.fillStyle = g; x.fillText(text, 320, 104);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
  m.renderOrder = 20; parent.add(m);
  return (p, w, alpha) => { m.visible = alpha > .003; m.position.copy(p); m.scale.set(w, w * 200 / 640, 1); m.material.opacity = alpha; };
}

/**
 * opt＝{ level, kind:'trap'|'spell', low, high, land（置く時刻 ms）, labelAt（字を出す場所 {p, w}） }
 * 返り値：set(t, 足元{x,y}, 札の幅, 消える濃さ) と、盤の明るさの足し算 light(t)・揺れ px shake(t)
 */
export function chainFx({ level = 1, kind = 'spell', low, high, land, labelAt }) {
  if (!(level > 1)) return null;
  const big = level >= 3, tone = TONES[kind] || TONES.spell, map = circleTexture(tone);
  const floor = circle(low, map, .012, -3.5), hover = circle(high, map, .09, .2, true), wide = big ? circle(low, map, .008, -4) : null;
  const sky = big ? storm(low, tone) : null, column = big ? pillar(high, tone) : null, bolt = big ? strikes(high, tone) : null;
  const word = label(high, level, tone), motes = softMotes(high, big ? 420 : 200, { order: 3.7 });
  const flashAt = t => Math.exp(-Math.max(0, t - land) / 190) * seg(t, land - 40, land);
  return {
    set(t, base, size, fade = 1) {
      const time = t / 1000, grow = out(seg(t, 80, 640)), hit = flashAt(t);
      floor(base.x, base.y, size * (big ? 3.9 : 3.1) * grow * (1 + hit * .12), time * .75, fade * grow * (.85 + hit * .6));
      hover(base.x, base.y, size * (big ? 2.5 : 2.1) * out(seg(t, 260, 900)), -time * 1.35, fade * seg(t, 260, 700) * .6);
      if (wide) wide(base.x, base.y, size * 7.6 * out(seg(t, 420, 1400)), -time * .32, fade * seg(t, 420, 1100) * .55);
      sky?.(base.x, base.y, fade * out(seg(t, 0, 620)), time, hit);
      column?.(base.x, base.y + size * 1.35, size * 1.1, 6.4 * out(seg(t, land - 260, land + 260)), fade * seg(t, land - 260, land + 60) * (.55 + hit * .7), time);
      bolt?.(t, base.x, base.y, size * 1.7, fade * seg(t, 300, 600) * (t < land + 900 ? 1 : .55));
      const n = big ? 420 : 200;
      motes.begin();
      for (let i = 0; i < n; i++) { // 魔法陣の上からのぼる光の粒（粒ごとに周期がずれる）
        const life = 1100 + hash(i + 900) * 1300, p = (t / life + hash(i + 910)) % 1, a = hash(i + 920) * 6.283 + p * 1.6, r = size * (.4 + Math.sqrt(hash(i + 930)) * (big ? 1.7 : 1.3)), big_ = i % 19 === 0;
        motes.put(base.x + Math.cos(a) * r, base.y + Math.sin(a) * r, .03 + p * (big ? 2.6 : 1.5) * (.4 + hash(i + 940)), big_ ? .16 + hash(i) * .12 : .02 + hash(i + 950) ** 2 * .075, big_ ? tone.mid : tone.hot, Math.sin(p * Math.PI) * fade * grow * (big_ ? .2 : .85));
      }
      motes.end();
      const pop = out(seg(t, 120, 420));
      word(labelAt.p, labelAt.w * (big ? 1.18 : 1) * (1.45 - .45 * pop) * (1 + hit * .08), fade * seg(t, 120, 260) * (1 - seg(t, land + 900, land + 1200)));
    },
    light: t => flashAt(t) * (big ? .55 : .25) - (big ? .12 * seg(t, 0, 500) * (1 - seg(t, land, land + 600)) : 0),
    shake: t => (t >= land && t < land + 520 ? (big ? 10 : 5) * (1 - (t - land) / 520) ** 2 : 0),
  };
}
