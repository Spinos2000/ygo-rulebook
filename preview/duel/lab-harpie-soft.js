// 羽根帚（45度デモ）の部品：ふわふわの羽と、水面 → 荒波 → 禍々しい渦へつながって変わる床
import { THREE, LIGHT } from './lab-3d.js';
import { SEEDS } from './lab-common.js';

let seed = 0;
const rnd = () => { seed = (seed + 1) % 1600; return SEEDS[(seed * 7) % 400][seed % 4]; };
const spineX = (v, wid) => Math.sin(v * v * 2.2) * wid * .55 - wid * .12; // 軸の曲がり（v=0 が根元）

/** 羽の絵。kind 'vane'＝羽枝の面／'wisp'＝ふちの透ける毛羽／'down'＝根元の綿毛のかたまり */
function featherCanvas(kind, jade) {
  const W = kind === 'down' ? 256 : 512, H = kind === 'down' ? 256 : 1024, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); x.lineCap = 'round';
  // jade：主役の羽は深い翡翠の緑（明るい所も白くしない）
  const hue = (v, a, light) => jade ? `hsla(${152 + v * 14},${86 - v * 6}%,${Math.max(9, (light - 60) * .62 + 15)}%,${Math.min(1, a * 1.6)})` : `hsla(${146 + v * 22},${74 - v * 8}%,${light - 21}%,${Math.min(1, a * 1.18)})`;
  const puff = (px, py, r, v, a) => { const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, hue(v, a, 88)); g.addColorStop(1, hue(v, 0, 80)); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); };
  // 縮れた綿毛1本
  const curl = (px, py, ang, len, v, a, w) => {
    x.beginPath(); x.moveTo(px, py);
    for (let k = 0; k < 5; k++) { ang += (rnd() - .5) * 1.5; px += Math.cos(ang) * len / 5; py += Math.sin(ang) * len / 5; x.lineTo(px, py); }
    x.strokeStyle = hue(v, a, 82 + rnd() * 14); x.lineWidth = w; x.stroke();
  };
  if (kind === 'down') {
    for (let i = 0; i < 26; i++) puff(128 + (rnd() - .5) * 90, 128 + (rnd() - .5) * 90, 24 + rnd() * 34, .1, .13);
    for (let i = 0; i < 520; i++) { const a = rnd() * 6.283, r = rnd() * 46; curl(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, a + (rnd() - .5), 24 + rnd() * 58, rnd() * .3, .18 + rnd() * .32, .8 + rnd()); }
    return c;
  }
  const half = W * .46, sx = v => W / 2 + spineX(v, 1) * W * .2, sy = v => 40 + v * (H - 120);
  const width = v => half * Math.pow(Math.max(0, Math.sin(Math.min(1, v * .9 + .1) * Math.PI)), .7);
  const vane = kind === 'vane';
  if (vane) for (let i = 0; i < 90; i++) { const v = .08 + .86 * i / 90, w = width(v); for (const s of [-1, 1]) puff(sx(v) + s * w * .3, sy(v) + 30, w * .5, v, .1); }
  // 羽枝：束（かたまり）ごとに少し向きがずれ、束の間に切れ目ができる
  const N = vane ? 560 : 170;
  for (const s of [-1, 1]) {
    let lean = 0, long = 1;
    for (let i = 0; i < N; i++) {
      if (i % (vane ? 34 : 9) === 0) { lean = (rnd() - .5) * .95; long = .68 + rnd() * .5; }
      const v = i / N * .94 + .02, w = width(v) * long * (.8 + rnd() * .3), x0 = sx(v), y0 = sy(v);
      const ex = x0 + s * w, ey = y0 + w * (.55 + lean) + (rnd() - .5) * 26;
      x.beginPath(); x.moveTo(x0, y0);
      x.bezierCurveTo(x0 + s * w * .35, y0 + w * (.08 + lean * .2), x0 + s * w * .72, y0 + w * (.28 + lean * .6) + (rnd() - .5) * 18, ex, ey);
      const g = x.createLinearGradient(x0, y0, ex, ey), a = vane ? .22 + rnd() * .36 : .24 + rnd() * .34;
      g.addColorStop(0, hue(v, a, 82 + rnd() * 12)); g.addColorStop(.55, hue(v, a * .85, 66 - v * 14 + rnd() * 24)); g.addColorStop(1, hue(v, 0, 80));
      x.strokeStyle = g; x.lineWidth = vane ? 1.4 + rnd() * 2.2 : .8 + rnd(); x.stroke();
      if (i % (vane ? 2 : 1) === 0) { const q = .55 + rnd() * .45; curl(x0 + (ex - x0) * q, y0 + (ey - y0) * q, (s > 0 ? 0 : Math.PI) + rnd() - .2, 22 + rnd() * 46, v, .26 + rnd() * .34, 1.1); }
    }
  }
  // 根元の綿毛
  for (let i = 0; i < (vane ? 420 : 200); i++) { const v = rnd() * .22, s = rnd() < .5 ? -1 : 1, a = (s > 0 ? 0 : Math.PI) + (rnd() - .3) * 1.4 * s; curl(sx(v) + s * rnd() * width(v) * .55, sy(v) + (rnd() - .5) * 40, a, 22 + rnd() * 55, .1, .16 + rnd() * .3, .8 + rnd() * .9); }
  return c;
}

const canvases = {};
const pictures = jade => canvases[jade] || (canvases[jade] = ['vane', 'wisp', 'down'].map(k => { const t = new THREE.CanvasTexture(featherCanvas(k, jade)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }));

/** 反って曲がった羽の面。毛先（ふち）ほど遅れてそよぐ */
function vaneMesh(map, u, { len, wid, z = 0, wave = 1, tint = 0xffffff, strength = 1 }) {
  const geo = new THREE.PlaneGeometry(wid * 2.3, len, 28, 56), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const px = p.getX(i), py = p.getY(i), v = .5 - py / len, side = px / (wid * 1.15);
    p.setXYZ(i, px + spineX(v, wid) * .35, py, z + wid * (.42 * side * side - .06) + Math.sin(v * Math.PI) * len * .05);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { map: { value: map }, tint: { value: new THREE.Color(tint) }, time: u.time, flow: u.flow, alpha: u.alpha, wave: { value: wave }, span: { value: wid * 1.15 }, strength: { value: strength } },
    vertexShader: `uniform float time, flow, wave, span; varying vec2 v; varying float lit;
      void main(){ v = uv; vec3 p = position; float e = min(1., abs(p.x) / span); e *= e;
        float s = sin(time * 6.2 + p.y * 4.5 + p.x * 3.) * .6 + sin(time * 10.7 - p.y * 8.) * .4;
        float k = flow * wave * (e + .35 * (1. - uv.y));
        p.z += s * k * .16; p.y += sin(time * 4.8 + p.x * 6.) * k * .07; p.x += s * k * .04;
        vec4 mv = modelViewMatrix * vec4(p, 1.); vec3 n = normalize(normalMatrix * normal); lit = .5 + .3 * abs(dot(n, normalize(vec3(-.4, .6, .7))));
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 tint; uniform float alpha, strength; varying vec2 v; varying float lit;
      void main(){ vec4 c = texture2D(map, v); float a = min(1., c.a * strength) * alpha; if (a < .01) discard; gl_FragColor = vec4(c.rgb * tint * lit, a);
        #include <colorspace_fragment>
      }` }));
  m.frustumCulled = false;
  return m;
}

/** ふわふわの一枚羽（軸の長さ len、片側の幅 wid）。根元（金具の側）が y=+len/2。userData.u で time・flow（そよぎ）・alpha */
export function fluffy(len, wid, small = false, jade = false) {
  const g = new THREE.Group(), u = { time: { value: 0 }, flow: { value: 0 }, alpha: { value: 1 } };
  const [vane, wisp, down] = pictures(jade);
  // 主役は光の帯や風より後に描いて、色が白く飛ばないようにする
  const above = jade ? 1.5 : 0;
  const add = (m, order) => { m.renderOrder = order + above; g.add(m); return m; };
  if (!small) add(vaneMesh(vane, u, { len: len * .96, wid: wid * .94, z: -.09, wave: .7, tint: jade ? 0x6fb89a : 0x8fc9b4, strength: jade ? 1.3 : .9 }), 1.8);
  add(vaneMesh(vane, u, { len, wid, strength: jade ? 1.9 : 1.05 }), 1.9);
  // 回っている間も形が分かるように、直角に交わる羽の面（回り始めにだけ現れる）
  let cross = null, crossU = null, rim = null, rimU = null;
  if (jade) {
    // ふちの輝き：ひと回り大きい面を光として足し、本体を上に重ねて、はみ出た所だけが光る
    rimU = { time: u.time, flow: u.flow, alpha: { value: 0 } };
    rim = add(vaneMesh(wisp, rimU, { len: len * 1.09, wid: wid * 1.34, z: -.03, wave: .4, tint: 0xffe6a0, strength: 2.2 }), 1.7);
    rim.material.blending = THREE.AdditiveBlending; rim.visible = false;
    crossU = { time: u.time, flow: u.flow, alpha: { value: 0 } };
    cross = add(vaneMesh(vane, crossU, { len: len * .98, wid: wid * .9, wave: .6, tint: 0x9fe0c0, strength: 1.5 }), 1.95);
    cross.rotation.y = Math.PI / 2;
  }
  add(vaneMesh(wisp, u, { len: len * 1.04, wid: wid * 1.2, z: .08, wave: 2.1 }), 2);
  if (!small) {
    // 根元の綿毛：向きの違う面を重ねて、厚みのあるかたまりにする
    const geo = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < (LIGHT ? 7 : 10); i++) {
      const [a, b, c, d] = SEEDS[(i * 11 + 5) % 400];
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: down, transparent: true, depthWrite: false, side: THREE.DoubleSide, color: jade ? (i % 3 ? 0xffffff : 0xb9d8c8) : i % 3 ? 0xd2f2e2 : 0xa6e0c6 }));
      m.position.set((a - .5) * wid * .55 + spineX(.1 + b * .14, wid) * .35, len * (.5 - .05 - b * .14), (c - .5) * wid * .6);
      m.rotation.set((c - .5) * 1.4, (a - .5) * 1.8, d * 6.28); m.scale.setScalar(wid * (.36 + d * .42));
      m.userData = { z: m.rotation.z, k: d * 6.28 }; add(m, 2.1);
    }
  }
  g.userData.u = u;
  /** 時計・そよぎの強さ・濃さ */
  g.userData.set = (time, flow, alpha, turning = 0, holy = 0) => {
    if (rim) { rimU.alpha.value = alpha * holy * (.75 + .15 * Math.sin(time * 4)); rim.visible = alpha * holy > .01; }
    u.time.value = time; u.flow.value = flow; u.alpha.value = alpha;
    if (cross) { crossU.alpha.value = alpha * turning; cross.visible = alpha * turning > .01; }
    for (const m of g.children) if (m.userData.k !== undefined) { m.material.opacity = alpha * .85; m.rotation.z = m.userData.z + Math.sin(time * 3.4 + m.userData.k) * flow * .35; }
  };
  return g;
}

/** 床：静かな水面 → 着水の波紋から荒波が広がる → そのまま渦を巻いて禍々しい渦になる（1枚の面が連続して変わる）。
 *  set(濃さ, 時計, 中心x, 中心y, 着水からの秒, 荒れ 0..1, 渦 0..1) */
export function seaFloor(scene, f) {
  const u = { time: { value: 0 }, alpha: { value: 0 }, land: { value: -1 }, storm: { value: 0 }, murk: { value: 0 }, dawn: { value: 0 }, center: { value: new THREE.Vector2() },
    fieldHalf: { value: new THREE.Vector2(f.w / 2, f.h / 2) }, innerHalf: { value: new THREE.Vector2((f.inner?.w ?? f.w) / 2, (f.inner?.h ?? f.h) / 2) } }; // 卓の寸法は後から渡す（数字で書きこむと寸法が変わるたびに作り直しで止まる）
  const m = new THREE.Mesh(new THREE.PlaneGeometry(f.w, f.h, (LIGHT ? 96 : 130) * (f.inner ? 1.7 : 1), (LIGHT ? 124 : 168) * (f.inner ? 1.7 : 1)), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: true, depthTest: true,
    vertexShader: `uniform float time, land, storm, murk, dawn; uniform vec2 center, fieldHalf, innerHalf; varying vec3 col; varying vec2 vq, vp; varying float still;
      float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
      // 静かな水面：向きの違ううねりを重ねて高低を作る
      float calm(vec2 q){
        float h = sin(q.x * 1.35 + q.y * .75 + time * 1.05) * .075 + sin(q.y * 2.05 - q.x * 1.15 - time * 1.25) * .052 + sin(q.x * 3.3 - q.y * 2.4 + time * 1.7) * .022 + (noise(q * 2.6 + vec2(time * .35, -time * .28)) - .5) * .06;
        float r = length(q);
        if (land > 0.) for (int i = 0; i < 3; i++) { float age = land - float(i) * .45; if (age > 0.) { float x = r - age * 1.25; h += (.1 + .09 * storm) * sin(x * 17.) * exp(-x * x * 14.) * exp(-age * .45) * (1. - float(i) * .22); } }
        return h;
      }
      // 荒れは着水点から外へ広がる
      float rough(float r){ return clamp(storm * 2.2 - r * .24, 0., 1.); }
      float high(vec2 q){
        float r = length(q), s = rough(r);
        // 渦を巻くほど、波の模様ごとねじれていく
        float tw = murk * 2.2 / (1. + r * .55) + storm * .6 / (1. + r), c = cos(tw), sn = sin(tw); vec2 w = mat2(c, sn, -sn, c) * q;
        float h = calm(w);
        float chop = (noise(w * 1.5 + vec2(time * 1.3, -time * .7)) - .5) * .42 + (noise(w * 3.4 - time * 2.1) - .5) * .2 + sin(r * 4.2 - time * 7. + noise(w) * 3.) * .09;
        h += chop * s;
        float a = atan(q.y, q.x + .0001), n = noise(q * 1.1 + vec2(time * .32, -time * .24)) - .5;
        float fine = noise(vec2(a * 5. + r * 4. - time * 1.6, r * 5.5 - time)) * .6 + noise(q * 3.3 + time * .5) * .4 - .5;
        float whirl = sin(a * 3. + r * 3.4 - time * 3.5 + n * 2.5) * .24 * smoothstep(.1, 1.1, r) + n * .36 + fine * .2 * smoothstep(.2, 1., r) - .75 * exp(-r * r * .7);
        return mix(h, whirl, murk);
      }
      void main(){ vec2 p = position.xy, q = p - center; float r = length(q), h = high(q), s = rough(r);
        vec2 g = vec2(high(q + vec2(.06, 0.)) - h, high(q + vec2(0., .06)) - h) / .06;
        vec3 n = normalize(vec3(-g * mix(1.6, 1., murk), 1.)), L = normalize(vec3(-.45, .65, .55)), E = normalize(vec3(0., -.7, .72)), H = normalize(L + E);
        float shade = 0.; for (int i = 1; i <= 3; i++) { float d = float(i) * .2; shade = max(shade, high(q + L.xy * d) - h - d * .55); }
        float sh = 1. - clamp(shade * 4., 0., .72), diff = max(0., dot(n, L));
        // 水の色（荒れると濃く、波頭が白く立つ）
        float deep = smoothstep(0., 4.2, length(p * vec2(1.1, .85)));
        vec3 sea = mix(vec3(.05, .27, .31), vec3(.008, .075, .13), deep);
        sea = mix(sea, sea * vec3(.55, .5, .8), s) * (.72 + .55 * diff) * sh;
        sea += vec3(.45, .75, .72) * pow(1. - max(0., dot(n, E)), 3.) * 1.4 + vec3(.9, 1., .95) * pow(max(0., dot(n, H)), 60.) * .7;
        sea += vec3(.35, .6, .55) * max(0., h) * 2.2 + vec3(.6, .75, .8) * smoothstep(.1, .24, h) * s;
        // 渦の色
        float t = clamp(h * 1.5 + .5, 0., 1.);
        vec3 dark = mix(vec3(.014, .0, .016), vec3(.12, .002, .058), smoothstep(.1, .42, t));
        dark = mix(dark, vec3(.38, .006, .058), smoothstep(.42, .72, t));
        dark = mix(dark, vec3(.58, .045, .22), smoothstep(.72, .95, t));
        dark = dark * (.25 + 1.35 * diff) * sh * .88 + vec3(.35, .12, .22) * pow(max(0., dot(n, H)), 24.) * sh;
        // 色は中心から外へ染まっていく
        dark *= .5; // 禍々しい間は暗く沈める（意図した暗転）
        float turned = clamp(murk * 1.9 - r * .17, 0., 1.);
        col = mix(sea, dark, turned); vq = q; vp = p; still = (1. - s) * (1. - turned);
        // 明転：中心から空の明るさが広がる（起伏の陰は残して、平らな白にしない）
        float lit_ = clamp(dawn * 2. - r * .16, 0., 1.);
        vec3 morning = mix(vec3(.42, .64, .86), vec3(1., .95, .8), clamp(h * 1.6 + .55, 0., 1.)) * (.62 + .55 * diff) * (.6 + .4 * sh);
        col = mix(col, morning, lit_); still *= 1. - lit_;
        ${f.inner ? `// 盤の外は奥行きを持って暗く沈む
        float far_ = max(abs(p.x) - innerHalf.x, abs(p.y) - innerHalf.y);
        col *= mix(1., .34, smoothstep(0., 2.6, far_)); h -= smoothstep(0., 3., far_) * .5 * (1. - noise(p * .8 + time * .1));` : ''}
        float edge = smoothstep(0., .55, min(fieldHalf.x - abs(p.x), fieldHalf.y - abs(p.y)));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, h * edge, 1.); }`,
    fragmentShader: `uniform float alpha, time, land, storm; varying vec3 col; varying vec2 vq, vp; varying float still;
      float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
      // 静かな水面：向きの違ううねりを重ねて高低を作る
      float calm(vec2 q){
        float h = sin(q.x * 1.35 + q.y * .75 + time * 1.05) * .075 + sin(q.y * 2.05 - q.x * 1.15 - time * 1.25) * .052 + sin(q.x * 3.3 - q.y * 2.4 + time * 1.7) * .022 + (noise(q * 2.6 + vec2(time * .35, -time * .28)) - .5) * .06;
        float r = length(q);
        if (land > 0.) for (int i = 0; i < 3; i++) { float age = land - float(i) * .45; if (age > 0.) { float x = r - age * 1.25; h += (.1 + .09 * storm) * sin(x * 17.) * exp(-x * x * 14.) * exp(-age * .45) * (1. - float(i) * .22); } }
        return h;
      }
      void main(){
        vec3 c = col; float a = alpha;
        if (still > .003) {
          float h = calm(vq);
          vec2 g = vec2(calm(vq + vec2(.03, 0.)) - h, calm(vq + vec2(0., .03)) - h) / .03;
          g += (vec2(noise(vq * 7. + time * .8), noise(vq * 7. - time * .7 + 9.)) - .5) * .09; // 細かいさざ波
          vec3 n = normalize(vec3(-g * 1.15, 1.)), E = normalize(vec3(0., -.68, .73)), L = normalize(vec3(-.35, .72, .6)), R = reflect(-E, n);
          // 水の中：斜めに覗くので底は奥へずれて見え、波で屈折して揺れる。底の起伏と、差し込む光の網目
          vec2 b1 = vq - E.xy / E.z * .55 + n.xy * .45, b2 = vq - E.xy / E.z * 1.2 + n.xy * .7;
          float bed = noise(b2 * 1.1) * .65 + noise(b2 * 2.7) * .35;
          float net = pow(1. - abs(noise(b1 * 2.4 + time * .45) - noise(b1 * 2.4 - time * .38 + 5.)), 9.);
          float far_ = smoothstep(0., 4.4, length(vq * vec2(1.1, .85)));
          vec3 deep = mix(vec3(.0, .022, .055), vec3(.015, .17, .19), smoothstep(.25, .8, bed)) * (1. - .45 * far_) + vec3(.08, .42, .36) * net * (.45 - .3 * far_);
          // 水面の反射：空の明るさと、細い光の筋
          vec3 sky = mix(vec3(.05, .17, .3), vec3(.34, .62, .76), smoothstep(.05, .95, R.y * .8 + R.x * .25 + .25));
          float fres = clamp(.06 + 2.6 * pow(1. - max(0., dot(n, E)), 3.), 0., .6);
          vec3 sea = mix(deep, sky, fres) * clamp(1. + h * 2.6, .5, 1.5);
          sea += vec3(1., 1., .96) * pow(max(0., dot(R, L)), 160.) * .85 + vec3(.5, .85, .8) * pow(max(0., dot(R, L)), 14.) * .13;
          c = mix(col, sea, still);
        }
        gl_FragColor = vec4(c, a);
      }` }));
  m.position.z = .02; m.renderOrder = -3; scene.add(m);
  const set = (alpha, time, x, y, land, storm, murk, dawn = 0) => { u.dawn.value = dawn; m.visible = alpha > 0; u.alpha.value = alpha; u.time.value = time; u.center.value.set(x, y); u.land.value = land; u.storm.value = storm; u.murk.value = murk; };
  set.mesh = m;
  return set;
}
