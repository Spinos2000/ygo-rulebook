// 【中間版・リビングデッドの呼び声（演出 12-20）】点々版（lab-living45d.js）の写し。点々版は環境の層を平らな点の絵にしたが、この版は立体も残し、その立体の描く式に電子の質感（点の窓・走査線・ふちの点）を足す（lab-mid-kit.js）。卓は電子盤のまま、環境を真上から撮った点の光は弱めに敷く。
// 【点々版・リビングデッドの呼び声（演出 12-20）】lab-living45.js の写し（もとは触らない）。動きと流れはそのまま。空・地面の光と影・光の筋・煙・光の粒は、電子盤の点々で描く（環境の層を真上から撮って点の光にする。lab-fxmat.js）。お墓・札・宝石の光は立体のまま。
// リビングデッドの呼び声（段階①アニメーション。効果音と点検は後）。傾く卓の見本 lab-45.html?card=living で使う。
// 流れ：全体が青と黒の空になって暗くなる → 自分の墓地が紫に光る → 墓地のモンスターをタップ → 光っているマスをタップ（攻撃表示で特殊召喚。守備は無い）
//      → 選んだマスの自分側に、こちらへ背を向けたお墓が地面から立ち、まわりに小さなお墓 → その前（相手側）で、相手を向いたモンスターカードが地面から生え、紫の煙が地面を這う
//      → お墓と煙は地面にもぐって消え、札はこちらへ向き直って寝る
// 6素材：メイン背景＝青と黒の空／背景エフェクト＝無し（指定なし）／メインオブジェクトエフェクト＝墓地の紫の光
//      ／メインオブジェクト＝背を向けたお墓と、地面から生えるモンスターカード／サブ＝まわりの数個のお墓と、墓地の扇／メインエフェクト＝地面を這う紫の煙
// 座標は卓と同じ（x＝右、y＝相手側、z＝卓から上）。地面（z=0）より下は切って、もぐる・生えるを見せる
import { THREE, LIGHT } from './lab-3d.js';
import { seg, io, out, lerp } from './lab-common.js';
import { begin, stage, tex, makeCard, CW, CH, cardBack, at3d, V } from './lab-momo.js?v=20261205230933';
import { softMotes } from './lab-soft.js';
import { chooser } from './lab-pickmark.js?v=20270304000000';
import { digi } from './lab-mid-kit.js?v=20270210000000';
const SKYK = .85;   // 空は、卓の点が透けて見える程度に立体でも残す（前の3Dの大きな渦・空の量を保つ）

const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };
const smoother = x => x * x * x * (x * (x * 6 - 15) + 10);
const VIOLET = [.55, .08, 1.25], LILAC = [1.25, .6, 1.9], PALE = [1.7, 1.35, 2.3];

// 時刻（ms）。0＝発動モーションの後。HOLD で止まって選ぶのを待つ
const GY = 650, FAN = 1450, HOLD = 3000;
const GRAVE = HOLD + 550, SUBS = HOLD + 950, SMOKE = HOLD + 1150, SPROUT = HOLD + 2050, UP = HOLD + 3750;
const SINK = HOLD + 4600, TURN = HOLD + 5150, LAY = HOLD + 5750, FIT = HOLD + 6250, SWAP = HOLD + 6550, END = HOLD + 7050;

/* ---------- 模様（雲・煙・石に使う、継ぎ目の無い256角） ---------- */
let NOISE = null;
function noiseTex() {
  if (NOISE) return NOISE;
  const S = 256, d = new Uint8Array(S * S * 4);
  for (let ch = 0; ch < 2; ch++) {
    const acc = new Float32Array(S * S);
    for (let oct = 0, per = 4, amp = .52; oct < 5; oct++, per *= 2, amp *= .52) {
      const R = new Float32Array(per * per); for (let i = 0; i < R.length; i++) R[i] = H(i * .613 + oct * 71 + ch * 997);
      const step = per / S;
      for (let y = 0; y < S; y++) { const fy = y * step, yi = fy | 0, ty = fy - yi, b = ty * ty * (3 - 2 * ty), r0 = yi * per, r1 = ((yi + 1) % per) * per;
        for (let x = 0; x < S; x++) { const fx = x * step, xi = fx | 0, tx = fx - xi, a = tx * tx * (3 - 2 * tx), x1 = (xi + 1) % per;
          acc[y * S + x] += amp * ((R[r0 + xi] * (1 - a) + R[r0 + x1] * a) * (1 - b) + (R[r1 + xi] * (1 - a) + R[r1 + x1] * a) * b); } }
    }
    let lo = 9, hi = -9; for (const v of acc) { if (v < lo) lo = v; if (v > hi) hi = v; }
    for (let i = 0; i < S * S; i++) { d[i * 4 + ch] = 255 * (acc[i] - lo) / (hi - lo); d[i * 4 + 3] = 255; }
  }
  NOISE = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
  NOISE.wrapS = NOISE.wrapT = THREE.RepeatWrapping; NOISE.magFilter = THREE.LinearFilter; NOISE.minFilter = THREE.LinearMipmapLinearFilter; NOISE.generateMipmaps = true; NOISE.needsUpdate = true;
  return NOISE;
}

/* ---------- メイン背景：青と黒の夜の空。上は深い青、下は黒。厚い雲の濃淡がゆっくり流れる ---------- */
function sky(scene) {
  const u = { alpha: { value: 0 }, time: { value: 0 }, map: { value: noiseTex() } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(34, 46), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vq; void main(){ vq = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, -1.1, 1.); }',
    fragmentShader: `varying vec2 vq; uniform float alpha, time; uniform sampler2D map;
      void main(){
        float up = smoothstep(-6.5, 6.5, vq.y);
        vec3 col = mix(vec3(.0002, .0003, .0012), vec3(.004, .018, .105), up * up * (3. - 2. * up));
        vec2 q = vq * vec2(.052, .085);
        float w = texture2D(map, q * .8 + vec2(time * .006, .37)).g;
        float a = texture2D(map, q + vec2(w * .42 + time * .009, w * .2)).r, b = texture2D(map, q * 2.3 - vec2(time * .012, -w * .35)).g;
        float cloud = smoothstep(.44, .86, a * .68 + b * .32), edge = exp(-pow((a * .68 + b * .32 - .56) * 11., 2.));
        col = mix(col, col * .22, cloud);                                            // 黒い雲
        col += vec3(.006, .03, .14) * edge * smoothstep(-2.5, 4.5, vq.y);            // 雲のふちの青い明るみ
        col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .003;
        gl_FragColor = vec4(max(col, 0.), alpha); }` }));
  m.renderOrder = -3; m.frustumCulled = false; scene.add(m);
  return { m, u };
}

/* ---------- 盤の面に沿う光と影（まだらで、板の端は必ず透明） ---------- */
function pools(scene, N, order, additive = true) {
  const geo = new THREE.PlaneGeometry(2, 2), al = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); geo.setAttribute('al', al);
  const mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: 'attribute float al; varying vec3 c; varying float a; varying vec2 lp, wp; void main(){ lp = position.xy; c = instanceColor; a = al; vec4 w = instanceMatrix * vec4(position.xy, 0., 1.); wp = w.xy; gl_Position = projectionMatrix * modelViewMatrix * w; }',
    fragmentShader: `varying vec3 c; varying float a; varying vec2 lp, wp;
      void main(){ float r2 = dot(lp, lp); if (r2 >= 1.) discard;
        float m = sin(wp.x * 7.3 + sin(wp.y * 5.7) * 2.1) * sin(wp.y * 8.1 + sin(wp.x * 6.3) * 1.9), m2 = sin(wp.x * 19.7 + wp.y * 7.1 + m * 2.) * sin(wp.y * 21.3 - wp.x * 5.3);
        float r = r2 * (1. + .5 * m + .25 * m2);
        gl_FragColor = vec4(c, a * exp(-r * 2.8) * (1. - r2) * (1. - r2) * (.8 + .2 * m2 + .15 * m)); }` }), N);
  mesh.frustumCulled = false; mesh.renderOrder = order; mesh.count = 0;
  const o = new THREE.Object3D(), col = new THREE.Color(); let n = 0; mesh.setColorAt(0, col); scene.add(mesh);
  return { mesh, begin() { n = 0; },
    put(x, y, z, sx, sy, rot, rgb, a) { if (n >= N || a <= .004) return; o.position.set(x, y, z); o.rotation.set(0, 0, rot); o.scale.set(sx, sy, 1); o.updateMatrix(); mesh.setMatrixAt(n, o.matrix); al.array[n] = Math.min(1, a); mesh.setColorAt(n++, col.setRGB(rgb[0], rgb[1], rgb[2])); },
    end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; al.needsUpdate = true; mesh.visible = n > 0; } };
}

/* ---------- 立ちのぼる立体の光（墓地・出現先）。put(根元, 先, 根元の太さ, 先の太さ, 濃さ, 色, 位相) ---------- */
function shafts(scene, N, order) {
  const geo = new THREE.CylinderGeometry(1, 1, 1, 12, LIGHT ? 8 : 12, true); geo.rotateX(Math.PI / 2);
  const prm = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); geo.setAttribute('prm', prm);
  const u = { time: { value: 0 }, map: { value: noiseTex() } };
  const mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 prm; varying vec3 n, e, ax, c; varying float vz, a, p; varying vec2 vu;
      void main(){ vz = position.z + .5; a = prm.z; p = prm.w; c = instanceColor; vec3 q = position; q.xy *= mix(prm.x, prm.y, vz); vu = uv;
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(q, 1.); mat3 M = normalMatrix * mat3(instanceMatrix); n = normalize(M * vec3(position.xy, 0.)); ax = normalize(M * vec3(0., 0., 1.)); e = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 n, e, ax, c; varying float vz, a, p; varying vec2 vu; uniform float time; uniform sampler2D map;
      void main(){ vec3 A = normalize(ax); float k = abs(dot(normalize(n), normalize(e - A * dot(e, A))));
        float mi = smoothstep(.34, .78, texture2D(map, vec2(vu.x * 2. + p, vz * 1.1 - time * .22)).r);      // 煙が昇るような濃淡
        float fade = smoothstep(0., .08, vz) * pow(1. - smoothstep(.1, 1., vz), 1.3);
        float body = pow(k, 4.) * (.18 + 1.1 * mi), core = pow(k, 24.) * .55;
        gl_FragColor = vec4(mix(c, vec3(1.35, .85, 1.9), core), a * (body * .6 + core * .6) * fade); }` }), N);
  mesh.frustumCulled = false; mesh.renderOrder = order; mesh.count = 0; const o = new THREE.Object3D(), d = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), col = new THREE.Color(); let n = 0;
  mesh.setColorAt(0, col); scene.add(mesh);
  return { mesh,
    begin(time) { n = 0; u.time.value = time; },
    put(from, to, r0, r1, a, rgb, phase) { if (n >= N || a <= .005) return; d.copy(to).sub(from); const len = d.length(); if (len < .05) return; o.position.copy(from).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(Z, d.divideScalar(len)); o.scale.set(1, 1, len); o.updateMatrix(); mesh.setMatrixAt(n, o.matrix); prm.array.set([r0, r1, a, phase], n * 4); mesh.setColorAt(n++, col.setRGB(rgb[0], rgb[1], rgb[2])); },
    end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; prm.needsUpdate = true; mesh.visible = n > 0; } };
}

/* ---------- 紫の煙：でこぼこした立体のかたまりを地面に這わせる。上は藤色、地面ぎわは濃い紫。地面より下は消える。put(x, y, z, 横の大きさ, 高さ, 向き, 色, 濃さ, 模様の種) ---------- */
function smoke(scene, N, order) {
  const geo = new THREE.IcosahedronGeometry(1, 2), prm = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2); geo.setAttribute('prm', prm);
  const u = { map: { value: noiseTex() }, time: { value: 0 } };
  const mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `attribute vec2 prm; uniform sampler2D map; uniform float time; varying vec3 c, n, e, wp; varying float a, sd;
      void main(){ c = instanceColor; a = prm.x; sd = prm.y;
        float k = texture2D(map, position.xy * .33 + position.z * .19 + vec2(sd, sd * .37 + time * .07)).r;
        vec3 s = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vec4 w = instanceMatrix * vec4(position * (.66 + k * .72), 1.); wp = w.xyz;
        vec4 mv = modelViewMatrix * w; n = normalize(normalMatrix * (mat3(instanceMatrix) * (normal / (s * s)))); e = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map; uniform float time; varying vec3 c, n, e, wp; varying float a, sd;
      void main(){ float f = pow(abs(dot(normalize(n), normalize(e))), 2.1);
        vec2 q = wp.xy * .9 + vec2(wp.z * 1.1, -wp.z * .7);
        float n1 = texture2D(map, q * .62 + vec2(time * .045 + sd, -time * .03)).r, n2 = texture2D(map, q * 1.9 - vec2(time * .07, time * .11 - sd)).g;
        float d = smoothstep(.34, .76, n1 * .58 + n2 * .42);
        float lit = clamp(wp.z * 4.2 + (n2 - .56) * 1.9, 0., 1.);
        vec3 col = mix(c * .34, c * 1.55 + vec3(.06, .035, .07), lit);
        gl_FragColor = vec4(col, min(1., a * f * d * 1.5) * smoothstep(.004, .05, wp.z)); }` }), N);
  mesh.frustumCulled = false; mesh.renderOrder = order; mesh.count = 0;
  const o = new THREE.Object3D(), col = new THREE.Color(); let n = 0; mesh.setColorAt(0, col); scene.add(mesh);
  return { mesh, begin(time) { n = 0; u.time.value = time; },
    put(x, y, z, size, tall, rot, rgb, a, seed) { if (n >= N || a <= .006) return; o.position.set(x, y, z); o.rotation.set(0, 0, rot); o.scale.set(size * .6, size * .46, tall * .5); o.updateMatrix(); mesh.setMatrixAt(n, o.matrix); prm.array.set([Math.min(1, a), seed], n * 2); mesh.setColorAt(n++, col.setRGB(rgb[0], rgb[1], rgb[2])); },
    end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; prm.needsUpdate = true; mesh.visible = n > 0; } };
}

/* ---------- 地面を這う煙の舌：曲がりくねった管が、根元から先へ伸びていく。中を模様が流れる ---------- */
function creepers(scene, list, order) {
  const u = { map: { value: noiseTex() }, time: { value: 0 }, alpha: { value: 0 }, reach: { value: 0 } };
  const meshes = list.map(({ pts, r, ph }) => {
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), LIGHT ? 32 : 48, r, 10, false);
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { map: u.map, time: u.time, alpha: u.alpha, reach: u.reach, ph: { value: ph } }, transparent: true, depthWrite: false,
      vertexShader: `varying vec3 n, e; varying vec2 vu; uniform float time, ph; uniform sampler2D map; void main(){ vu = uv;
        float lump = texture2D(map, vec2(uv.x * 2.4 - time * .12 + ph, uv.y)).r;
        vec3 p = position + normal * ${r.toFixed(3)} * (lump * 1.1 - .5) - normal * ${r.toFixed(3)} * pow(uv.x, 2.) * .8;
        p.xy += vec2(sin(uv.x * 8. - time * 1.4 + ph), cos(uv.x * 6. - time * 1.1 + ph)) * ${(r * .55).toFixed(3)} * uv.x;
        p.z *= .62;
        vec4 mv = modelViewMatrix * vec4(p, 1.); n = normalize(normalMatrix * normal); e = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D map; uniform float time, alpha, reach, ph; varying vec3 n, e; varying vec2 vu;
        void main(){ float k = abs(dot(normalize(n), normalize(e)));
          float f1 = texture2D(map, vec2(vu.x * 2.1 - time * .21 + ph, vu.y * 1.5 + vu.x)).r, f2 = texture2D(map, vec2(vu.x * 4.5 - time * .4, vu.y * 3. - vu.x + ph)).g;
          float a = pow(k, 1.8) * smoothstep(.34, .72, f1 * .6 + f2 * .4) * smoothstep(0., .1, vu.x) * (1. - smoothstep(.55, 1., vu.x)) * smoothstep(vu.x - .05, vu.x + .2, reach);
          gl_FragColor = vec4(mix(vec3(.055, .012, .13), vec3(.52, .27, .72), smoothstep(.35, .8, f2)), min(1., alpha * a * 1.5)); }` }));
    m.renderOrder = order; m.frustumCulled = false; m.visible = false; scene.add(m); return m;
  });
  return { meshes, set(time, a, reach) { u.time.value = time; u.alpha.value = a; u.reach.value = reach; for (const m of meshes) m.visible = a > .004; } };
}

/* ---------- 石の模様：灰色の石に、ざらつき・染み・ひび・根元の湿り ---------- */
function stoneCanvas() {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), img = g.createImageData(S, S), noise = noiseTex().image.data;
  const at = (x, y, ch) => noise[(((y % 256) + 256) % 256 * 256 + ((x % 256) + 256) % 256) * 4 + ch] / 255;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const big = at(x >> 1, y >> 1, 0), mid = at(x + 91, y + 37, 1), fine = at(x * 3, y * 3, 0), grain = H(x * 3.17 + y * 7.31 + (x * y) % 97);
    const damp = Math.max(0, 1 - (S - y) / (S * .3) - (big - .5)) * .5;
    let v = 172 + (big - .5) * 66 + (mid - .5) * 40 + (fine - .5) * 34 + (grain - .5) * 26;
    v *= 1 - Math.max(0, mid - .63) * .9;
    const i = (y * S + x) * 4;
    img.data[i] = v * (1 - damp * .8) - 3; img.data[i + 1] = v * (1 - damp * .62); img.data[i + 2] = v * (1 - damp * .5) + 9; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  g.lineCap = 'round';
  for (let k = 0; k < 11; k++) {   // ひび（暗い線と、その下の明るい縁）
    let x = H(k * 5.1) * S, y = H(k * 7.7) * S, a = H(k * 3.3) * 6.283;
    for (let s = 0, n = 10 + H(k) * 22; s < n; s++) {
      const nx = x + Math.cos(a) * 9, ny = y + Math.sin(a) * 9, w = 2.6 * (1 - s / n) + .5;
      g.strokeStyle = 'rgba(232,232,240,.4)'; g.lineWidth = w; g.beginPath(); g.moveTo(x + 1.5, y + 1.8); g.lineTo(nx + 1.5, ny + 1.8); g.stroke();
      g.strokeStyle = 'rgba(30,30,46,.75)'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
      x = nx; y = ny; a += (H(k * 31 + s) - .5) * 1.3;
    }
  }
  return c;
}

/* ---------- お墓（単位は場の札の幅＝1。入れ物の中は x＝横、y＝上、z＝正面） ---------- */
function graveKit(clip) {
  const canvas = stoneCanvas();
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 4;
  const bump = new THREE.CanvasTexture(canvas); bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  const mat = (color, glow) => new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 2.2, color, roughness: .84, metalness: .06, emissive: glow, clippingPlanes: [clip], clipShadows: true });
  const body = mat(0xb4b8cc, 0x100a20), trim = mat(0xdadcea, 0x17102a), base = mat(0x8c8fa8, 0x0d081a);
  const solid = (shape, depth, bevel = .022, material = body) => {
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: LIGHT ? 12 : 18 });
    geo.translate(0, 0, -depth / 2);
    return new THREE.Mesh(geo, material);
  };
  // 上が丸く、肩に段のある墓石の形（半分の幅 w、肩の高さ s、肩の段 n）
  const slabShape = (w, s, n, Path = THREE.Shape, y0 = 0) => {
    const p = new Path(); p.moveTo(-w, y0); p.lineTo(w, y0); p.lineTo(w, s); p.lineTo(w - n, s + n * .45); p.absarc(0, s + n * .45, w - n, 0, Math.PI, false); p.lineTo(-w, s); p.lineTo(-w, y0); return p;
  };
  const block = (w, h, d, y, material = base) => {
    const p = new THREE.Shape(); p.moveTo(-w / 2, 0); p.lineTo(w / 2, 0); p.lineTo(w / 2, h); p.lineTo(-w / 2, h); p.lineTo(-w / 2, 0);
    const m = solid(p, d, .018, material); m.position.y = y; return m;
  };
  // 末広がりの十字（高さ1・横木の幅 .72 を k 倍）
  const crossShape = k => {
    const p = new THREE.Shape(), Q = (cx, cy, x, y) => p.quadraticCurveTo(cx * k, cy * k, x * k, y * k), L = (x, y) => p.lineTo(x * k, y * k);
    p.moveTo(-.12 * k, 0); L(.12, 0); Q(.07, .06, .07, .18); L(.07, .6); L(.22, .6); Q(.3, .6, .36, .55); L(.36, .81); Q(.3, .76, .22, .76); L(.07, .76);
    L(.07, .86); Q(.07, .93, .12, 1); L(-.12, 1); Q(-.07, .93, -.07, .86); L(-.07, .76); L(-.22, .76); Q(-.3, .76, -.36, .81); L(-.36, .55); Q(-.3, .6, -.22, .6);
    L(-.07, .6); L(-.07, .18); Q(-.07, .06, -.12, 0);
    return p;
  };
  /** 墓石（板の形）。w＝横幅、h＝全体の高さのめやす。正面に十字の浮き彫り、背（こちら側）に二重の縁取り */
  const slab = (w, h, finial) => {
    const g = new THREE.Group(), hw = w / 2, n = w * .09, s = h - hw - .06, T = .17;
    g.add(block(w * 1.22, .11, .36, 0), block(w * 1.08, .075, .29, .1, body));
    const stone = solid(slabShape(hw, s, n, THREE.Shape, .17), T, .028); g.add(stone);
    for (const side of [1, -1]) {
      for (const [inset, wide, d, m] of side < 0 ? [[.05, .045, .036, trim], [.15, .022, .02, trim]] : [[.05, .045, .036, trim]]) {
        const rim = slabShape(hw - inset, s - inset * .3, n, THREE.Shape, .17 + inset);
        rim.holes.push(slabShape(hw - inset - wide, s - inset * .3 - wide * .3, n, THREE.Path, .17 + inset + wide));
        const m_ = solid(rim, d, .008, m); m_.position.z = side * (T / 2 + .026); g.add(m_);
      }
    }
    const emblem = solid(crossShape(h * .42), .05, .012, trim); emblem.position.set(0, s - h * .24, T / 2 + .03); g.add(emblem);
    if (finial) { const top = solid(crossShape(.3), .075, .014, trim); top.position.set(0, s + n * .45 + hw - n - .035, 0); g.add(top); }
    return g;
  };
  /** 十字の墓：段の台の上に、末広がりの十字 */
  const cross = h => {
    const g = new THREE.Group();
    g.add(block(h * .56, .095, .34, 0), block(h * .4, .08, .26, .085, body), block(h * .26, .07, .2, .155));
    const c = solid(crossShape(h - .2), .12, .022); c.position.y = .21; g.add(c);
    return g;
  };
  return { slab, cross };
}

/* ---------- 地面から盛り上がる土くれ ---------- */
function rocks(scene, N) {
  const geo = new THREE.DodecahedronGeometry(1, 0), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const s = .65 + .7 * H(Math.round(p.getX(i) * 37) + Math.round(p.getY(i) * 91) + Math.round(p.getZ(i) * 53)); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s); }
  geo.computeVertexNormals();
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0x3b3548, roughness: .9, metalness: .08, flatShading: true, emissive: 0x0d0618 }), N);
  mesh.frustumCulled = false; mesh.count = 0; scene.add(mesh);
  const o = new THREE.Object3D(); let n = 0;
  return { mesh, begin() { n = 0; }, put(x, y, z, s, rx, ry) { if (n >= N || s <= .003) return; o.position.set(x, y, z); o.rotation.set(rx, ry, rx + ry); o.scale.set(s, s * .85, s * .7); o.updateMatrix(); mesh.setMatrixAt(n++, o.matrix); }, end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.visible = n > 0; } };
}

/* ---------- 扇の札と案内（自分の墓地のモンスターだけ。攻撃表示で出すので、向きの切り替えは無い） ---------- */
function panel(R, pick, place, back_) {
  const doc = document, box = doc.createElement('div');
  box.id = 'living'; box.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:8;perspective:900px;perspective-origin:50% 40%;display:none';
  const css = doc.createElement('style');
  css.textContent = `#living{user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
#living button{position:absolute;left:0;top:0;margin:0;padding:0;border:0;background:none;min-height:0;touch-action:none;pointer-events:auto;cursor:pointer;transform-style:preserve-3d}
#living button:focus-visible{outline:3px solid #fff;outline-offset:2px}
#living .pad{position:absolute;inset:0;pointer-events:auto;touch-action:none}
#living .c canvas{display:block;width:100%;height:100%;border-radius:5px;box-shadow:1px 1px 0 #cdbb92,2px 2px 0 #a8966f,3px 3px 0 #7c6d4d,0 10px 22px rgba(0,0,0,.65),0 0 20px rgba(178,110,255,.6)}
#living .c .cap{position:absolute;left:50%;top:calc(100% + 5px);transform:translateX(-50%);padding:2px 9px 3px;border-radius:9px;background:#2f52a8;color:#fff;font-size:11px;font-weight:800;line-height:1.35;white-space:nowrap}
#living .say{position:absolute;left:50%;top:54px;transform:translateX(-50%);max-width:94vw;padding:5px 14px 6px;border-radius:12px;background:rgba(24,10,44,.88);border:2px solid #c9b3ff;color:#fff;font-size:15px;font-weight:800;line-height:1.35;white-space:nowrap;box-shadow:0 0 18px rgba(120,70,255,.6);pointer-events:none}
#living .say i{font-style:normal;font-size:12px;opacity:.8;margin-left:8px}
#living button.back{left:50%;top:96px;transform:translateX(-50%);padding:6px 16px 7px;min-height:44px;border-radius:12px;background:rgba(24,10,44,.92);border:2px solid #c9b3ff;color:#fff;font-size:14px;font-weight:800;line-height:1.3;white-space:nowrap;box-shadow:0 0 14px rgba(120,70,255,.5)}
#living .mode{position:absolute;left:0;top:0;transform:translate(-50%,0);white-space:nowrap;padding:2px 12px 3px;border-radius:11px;border:2px solid #ffb45c;background:rgba(52,22,4,.95);color:#fff2e2;font-size:13px;font-weight:800;line-height:1.5;box-shadow:0 0 16px rgba(255,170,80,.55);font-variant-numeric:tabular-nums}
#living .mode b{font-size:15px;font-weight:900;margin-right:8px}`;
  box.appendChild(css);
  const pad = doc.createElement('div'); pad.className = 'pad'; pad.style.display = 'none'; box.appendChild(pad);
  const say = doc.createElement('div'); say.className = 'say'; say.setAttribute('role', 'status'); box.appendChild(say);
  const cards = R.monsters.map((m, i) => {
    const b = doc.createElement('button'); b.type = 'button'; b.className = 'c';
    b.setAttribute('aria-label', `${R.foe ? '相手' : '自分'}の墓地の${m.def.name}　攻撃力${m.def.atk}　守備力${m.def.def}`);
    const cv = doc.createElement('canvas'); cv.width = m.face.width; cv.height = m.face.height; cv.getContext('2d').drawImage(m.face, 0, 0);
    const cap = doc.createElement('div'); cap.className = 'cap'; cap.textContent = R.foe ? '相手の墓地' : '自分の墓地';
    b.append(cv, cap); b.dataset.card = i; box.appendChild(b); return { b, cap };
  });
  const spots = R.zones.map((z, i) => {
    const b = doc.createElement('button'); b.type = 'button'; b.dataset.zone = i; b.setAttribute('aria-label', `左から${z.col + 1}番目のモンスターゾーンに攻撃表示で特殊召喚`);
    box.appendChild(b); return b;
  });
  const backBtn = doc.createElement('button'); backBtn.type = 'button'; backBtn.className = 'back'; backBtn.dataset.back = '1'; backBtn.textContent = '↩ 選び直す'; backBtn.setAttribute('aria-label', '墓地の札を選び直す'); backBtn.style.display = 'none'; box.appendChild(backBtn);
  const mode = doc.createElement('div'); mode.className = 'mode'; mode.setAttribute('role', 'status'); mode.style.visibility = 'hidden'; box.appendChild(mode);
  // 指の動きは1か所で受ける：30px以内で離す＝押した／下に40pxより大きく払う＝やめて扇に戻る
  const tap = el => { if (el.dataset.back) back_(); else if (el.dataset.card !== undefined) pick(+el.dataset.card); else if (el.dataset.zone !== undefined) place(+el.dataset.zone); };
  let from = null;
  box.addEventListener('pointerdown', e => {
    const el = e.target.closest('button, .pad'); if (!el || !e.isPrimary || e.button > 0) return;
    from = { x: e.clientX, y: e.clientY, id: e.pointerId, el }; try { el.setPointerCapture(e.pointerId); } catch (_) { /* つかめない時はそのまま */ }
  });
  box.addEventListener('pointercancel', () => { from = null; });
  box.addEventListener('pointerup', e => {
    if (!from || e.pointerId !== from.id) return;
    const dx = e.clientX - from.x, dy = e.clientY - from.y, el = from.el; from = null;
    if (dy > 40 && dy > Math.abs(dx)) back_();
    else if (Math.hypot(dx, dy) <= 30) tap(el);
  });
  box.addEventListener('click', e => { const el = e.target.closest('button'); if (el && e.detail === 0) tap(el); });   // キーボードで押した時
  R.ui.appendChild(box);
  return { box, pad, say, cards, spots, mode, backBtn };
}

/** ctx.reborn：{ ui, monsters:[{code, owner, def, face}], zones:[{el, col}], sample（場の札の大きさの要素）, piles:[自分の墓地, 相手の墓地], counts, base, put(zone, monster, false), clear(), live(), unlive() }／cast：{ face, from, to, gy } */
export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene } = st, R = ctx.reborn;
  ctx.renderer.localClippingEnabled = true;
  const board = at3d(ctx.board) || { x: 0, y: 0, w: 5.6, h: 8 };
  const bx = board.x, by = board.y, bw = board.w, bh = board.h;
  /* 相手が使った時：土台が部品の立体を盤の中心で半回転するので、盤の場所は点対称にして使う（半回転した後で本当の場所に重なる）。札は自分から読める向きにする */
  const foe = !!R.foe, across = p => (foe && p ? { ...p, x: 2 * bx - p.x, y: 2 * by - p.y } : p), flip = foe ? Math.PI : 0;
  const back = tex(cardBack());
  let ENV = false; const addOrig = scene.add.bind(scene); scene.add = (...os) => { if (ENV) for (const o of os) o.traverse(c => (c.layers.enable(3), digi(c.material))); return addOrig(...os); };   // 環境の層（空・渦・光の粒・もや・煙）は、普通の絵には描かず、点々の地図（層3）にだけ描く
  const cc = ctx.cast, to = cc ? cc.to : { x: bx, y: by - bh * .28, w: .7 }, kc = to.w / CW;
  const sample = at3d(R.sample.getBoundingClientRect()) || { w: .7 };
  const ZONES = R.zones.map(z => { const at = across(at3d(z.el.getBoundingClientRect())); return { ...z, at: { ...at, w: Math.min(at.w, sample.w * 1.18), h: Math.min(at.h, sample.w * 1.5) } }; });
  const w = sample.w, kz = w / CW, hc = CH * kz;   // 召喚する札の大きさ＝場の札と同じ
  const gyAt = across(at3d(R.piles[0].getBoundingClientRect()));

  ENV = true;
  const bg = sky(scene); bg.m.rotation.z = flip; digi(bg.m.material, SKYK, .3);   // 空の明るさの向きは変えない
  const floor = pools(scene, 48, -1.5), dark = pools(scene, 24, -1.56, false), lift = pools(scene, 24, 3.05);
  const beam = shafts(scene, 24, 3.15);
  const fume = smoke(scene, LIGHT ? 150 : 210, 3.2);
  for (const o of [fume, floor, dark, lift, beam]) digi((o.mesh || o.m).material, 1, .3);   // 紫の煙・地面の光と影は、ふちを点にほどけにくくして、前の3Dの量を保つ
  const motes = softMotes(scene, LIGHT ? 90 : 150, { order: 3.5 }), halo = softMotes(scene, 8, { order: 3.42 });
  ENV = false;
  const soil = rocks(scene, LIGHT ? 90 : 150);
  const gemMat = new THREE.MeshStandardMaterial({ color: 0xc9a6ff, metalness: .6, roughness: .15, emissive: 0x6420c8, emissiveIntensity: .9, flatShading: true });
  Object.assign(gemMat, { blending: THREE.CustomBlending, blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor, blendAlpha: 1 });
  const gems = ZONES.map(() => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), gemMat); m.renderOrder = 3.45; m.visible = false; scene.add(m); return m; });

  // 地面（z=0）より下は切る
  const clip = new THREE.Plane(), cardClip = new THREE.Plane(), CLIP0 = new THREE.Plane(new THREE.Vector3(0, 0, 1), -.004);
  const kit = graveKit(clip);
  const stand = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2));   // 正面を相手へ、背をこちらへ
  /* お墓の並び：dx＝札の幅、dy＝札の高さを1として、出すマスの中心からの位置。lean＝かたむき、yaw＝向きのずれ、at＝出始め。
     edge＝端のマスで画面からはみ出す時の置き場所（内側に寄せて、札の横へ回す） */
  const edgeLimit = Math.max(...[...R.sample.getRootNode().querySelectorAll('#board [data-zone^="0:mz"]')].map(e => Math.abs(at3d(e.getBoundingClientRect()).x - bx))) + w * .8;
  const PLAN = [
    { make: () => kit.slab(1.0, 1.16, true), dx: 0, dy: -.5, size: 1, lean: .012, yaw: 0, at: 0, top: 1.38, main: true },
    { make: () => kit.cross(1.0), dx: -1.02, dy: -.42, edge: [-.8, .02], size: 1.0, lean: -.13, yaw: .22, at: 0, top: 1.02 },
    { make: () => kit.slab(.56, .7), dx: 1.04, dy: -.3, edge: [.8, .06], size: 1.1, lean: .085, yaw: -.26, at: 130, top: .72 },
    { make: () => kit.slab(.5, .6), dx: -.66, dy: -.9, size: 1.0, lean: .11, yaw: -.14, at: 270, top: .62 },
    { make: () => kit.cross(.86), dx: .72, dy: -.88, size: 1.0, lean: -.075, yaw: .12, at: 390, top: .88 },
    { make: () => kit.slab(.46, .56), dx: -1.36, dy: .18, edge: [-.76, .52], size: .95, lean: -.16, yaw: .3, at: 520, top: .58 },
    { make: () => kit.cross(.9), dx: 1.38, dy: .24, edge: [.78, .54], size: .86, lean: .17, yaw: -.2, at: 640, top: .92 },
  ];
  const graves = PLAN.map(p => {
    const root = new THREE.Group(), turn = new THREE.Group(), lean = p.make();
    turn.quaternion.copy(stand); lean.rotation.set(0, p.yaw, p.lean); turn.add(lean); root.add(turn); scene.add(root);
    root.scale.setScalar(w * p.size); root.visible = false;
    return { ...p, root };
  });
  // 足元の紫の光と、こちら側の墓石を照らす弱い光（卓と一緒に傾くように、入れ物に入れる）
  const rig = new THREE.Group(), glowLamp = new THREE.PointLight(0xa24bff, 0, w * 7, 1.6), rim = new THREE.PointLight(0x4f74ff, 0, w * 9, 1.4); rig.add(glowLamp, rim); scene.add(rig);

  const make = face => { const holder = new THREE.Group(), card = makeCard(tex(face), back); holder.add(card); scene.add(holder); holder.visible = false; return { holder, card }; };
  const castCard = cc ? make(cc.face) : null;
  if (castCard) castCard.holder.rotation.z = flip;
  const revived = R.monsters.map(m => make(m.face));
  for (const r of revived) for (const m of r.card.children) { m.material.clippingPlanes = [cardClip]; }

  /* 地面を這う煙の舌（出すマスごとに作り直さないように、中心を原点に作って、まとめて動かす） */
  const tongues = new THREE.Group(); scene.add(tongues);
  const creep = creepers(tongues, Array.from({ length: LIGHT ? 7 : 10 }, (_, i) => {
    const n = LIGHT ? 7 : 10, a0 = i / n * 6.283 + (H(i + 5) - .5) * .6, far = w * (1.7 + H(i + 6) * 1.5), bend = (H(i + 7) - .5) * 1.7;
    return { pts: [0, 1, 2, 3, 4].map(k => { const l = .12 + k * .22, a = a0 + bend * l * l + Math.sin(k * 2.1 + i) * .16; return V(Math.cos(a) * far * l, Math.sin(a) * far * l * .8, w * (.065 + .04 * Math.sin(k * 1.7 + i))); }), r: +(w * (.1 + H(i + 8) * .06)).toFixed(3), ph: H(i + 9) * 6 };
  }), 3.18);
  tongues.traverse(c => (c.layers.enable(3), digi(c.material)));   // 地面を這う紫の煙の舌も、点々の地図へ

  /* ---- 選ぶ ---- */
  // R.skipPick＝{card, zone}：対戦で選び終えている時。扇が開いたらすぐ、選んだ札が選んだマスへ進む（選び直す場面・自動の指は無し）。R.onDone({card, zone})＝人が選び終えた時に返す
  const SKIP = !!R.skipPick, HUMAN = SKIP && R.skipPick.zone === undefined, T1 = FAN + 900, SKW = HOLD - T1;   // HUMAN＝札は決まっていて、出すマスは人が3Dの中で選ぶ（R.skipPick に zone が無い時）
  const tb = t0 => (SKIP ? t0 + SKW * io(seg(t0, T1, T1 + 400)) : t0);
  let H0 = 0; if (HUMAN) { let lo = T1, hi = T1 + 400; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (m + SKW * io(seg(m, T1, T1 + 400)) < HOLD) lo = m; else hi = m; } H0 = lo; }   // 選ぶ所で待つ時刻（早送りの後に、部品の時刻が HOLD になる所）
  const sel = { card: -1, zone: -1, at: 0, left: null, moved: 0 };
  let waitFrom = 0, idle = 0, cur = 0;
  const now = () => performance.now();
  const DARK = { k: 0, a: 1 };
  let lamp = { from: 0, on: 0, at: 0 };
  const lampNow = () => { const p = Math.min(1, (now() - lamp.at) / (lamp.on ? 350 : 300)); return lamp.on ? { k: lerp(lamp.from, 1, p), a: 1 } : { k: lamp.from, a: 1 - smoother(p) }; };
  const light = on => { const c = lampNow(); lamp = { from: c.k * c.a, on, at: now() }; };
  const zoneLight = t => {
    if (t < HOLD - 1) return DARK;
    if (sel.zone >= 0) return { k: sel.left.k, a: sel.left.a * (1 - smoother(seg(t, HOLD, HOLD + 300))) };
    return t <= HOLD + 1 ? lampNow() : DARK;
  };
  let onUi = () => {};
  const choosing = () => cur >= HOLD - 1 && cur <= HOLD + 1 && sel.zone < 0;
  const render = () => ctx.redraw?.();
  const ui = panel(R, i => { if (!choosing()) return; sel.card = sel.card === i ? -1 : i; light(sel.card < 0 ? 0 : 1); sel.at = now(); onUi(sel.card < 0 ? 'back' : 'pick'); render(); },
    i => { if (!choosing() || sel.card < 0) return; sel.left = lampNow(); sel.moved = smoother(Math.min(1, (now() - sel.at) / 420)); sel.zone = i; sel.at = now(); onUi('place'); R.onDone?.({ card: sel.card, zone: i }); render(); },
    () => { if (!choosing() || sel.card < 0) return; pendZone = -1; sel.card = -1; light(0); sel.at = now(); onUi('back'); render(); });
  const defaults = () => ({ card: sel.card >= 0 ? sel.card : SKIP ? R.skipPick.card : 0, zone: sel.zone >= 0 ? sel.zone : SKIP && !HUMAN ? R.skipPick.zone : Math.floor((ZONES.length - 1) / 2) });

  let measured = null;
  const layoutFan = () => {
    if (measured && measured.W === innerWidth && measured.Hh === innerHeight) return measured;
    const zr = ZONES.map(z => z.el.getBoundingClientRect()), pr = R.piles[0].getBoundingClientRect(), pile = { x: pr.left + pr.width / 2, y: pr.top + pr.height / 2 };
    const W = innerWidth, Hh = innerHeight, n = R.monsters.length, tall = W / Hh < .9, rows = tall && n > 3 ? 2 : 1;
    const per = Math.ceil(n / rows), cw = Math.min(118, (W - 26) / (tall ? Math.max(3, per) * 1.04 : n * 1.08 + .4)), chh = cw * 342 / 234;
    const y0 = rows === 2 ? Math.max(200 + chh / 2, Hh * .36) : Math.min(Hh * .43, 160 + chh * .75);
    const slots = R.monsters.map((_, i) => {
      const row = Math.floor(i / per), m = row === rows - 1 ? n - per * (rows - 1) : per, k = i - row * per, uu = k - (m - 1) / 2;
      return { x: W / 2 + uu * cw * 1.05, y: y0 + row * (chh + 36) + uu * uu * 7, z: -Math.abs(uu) * 16 + row * 24, rz: uu * 5.5, ry: -uu * 8 };
    });
    const say2 = Math.min(...zr.map(r => r.top)) - (W < 480 ? 88 : 68), ws = Math.min(.8, (say2 - 30 - 76) / chh);
    return measured = { zr, pile, W, Hh, cw, chh, slots, sayY: y0 + (rows - 1) * (chh + 36) + chh / 2 + (rows === 2 ? 34 : 52), say2, ws, wait: { x: W / 2, y: say2 - 30 - chh * ws / 2 } };
  };
  const put = (el, w_, h_, x, y, z, rx, ry, rz, s, a) => {
    el.style.width = w_ + 'px'; el.style.height = h_ + 'px';
    el.style.transform = `translate3d(${x - w_ / 2}px,${y - h_ / 2}px,${z}px) rotateZ(${rz}deg) rotateY(${ry}deg) rotateX(${rx}deg) scale(${s})`;
    el.style.opacity = a; el.style.visibility = a > .02 ? 'visible' : 'hidden';
  };
  const drawPanel = (t, pickNow, clock) => {
    const showing = t >= FAN && t < HOLD + 900;
    if (ui.box.style.display !== (showing ? '' : 'none')) ui.box.style.display = showing ? '' : 'none';
    if (!showing) return;
    const L = layoutFan(), waiting = t >= HOLD - 1 && t <= HOLD + 1 && sel.zone < 0, since = (now() - sel.at) / 1000;
    const chosen = sel.card >= 0 ? sel.card : t > HOLD + 1 ? pickNow.card : -1;
    ui.cards.forEach(({ b, cap }, i) => {
      const s = L.slots[i], p = smoother(seg(t, FAN + i * 110, FAN + i * 110 + 850)), g = L.pile;
      let x = lerp(g.x, s.x, p), y = lerp(g.y, s.y, p) - Math.sin(p * Math.PI) * 70, z = s.z * p, rz = s.rz * p, ry = s.ry * p - 115 * (1 - p), rx = 8 * p, sc = lerp(.22, 1, p), a = Math.min(1, p * 3);
      y += Math.sin(clock * 1.7 + i * 1.3) * 3 * p;
      if (chosen >= 0) {
        const k = sel.zone >= 0 ? lerp(sel.moved, 1, smoother(seg(t, HOLD, HOLD + 300))) : t > HOLD + 1 ? 1 : smoother(Math.min(1, since / .42));
        if (i === chosen) {
          x = lerp(x, L.wait.x, k); y = lerp(y, L.wait.y + Math.sin(clock * 2.2) * 4, k); z = lerp(z, 40, k); rz = lerp(rz, 0, k); ry = lerp(ry, Math.sin(clock * 1.4) * 9, k); sc = lerp(sc, L.ws, k);
          const d = smoother(seg(t, HOLD, HOLD + 800));   // 札は選んだマスの地面へ沈む
          if (d > 0) { const zr = L.zr[pickNow.zone]; x = lerp(x, zr.left + zr.width / 2, d); y = lerp(y, zr.top + zr.height / 2, d) - Math.sin(d * Math.PI) * 40; rx = lerp(rx, 62, d); sc = lerp(sc, zr.width / L.cw * .7, d); a = 1 - seg(d, .6, 1); }
        } else { x = lerp(x, g.x, k); y = lerp(y, g.y, k); sc = lerp(sc, .2, k); ry = lerp(ry, -100, k); a = 1 - seg(k, .55, 1); }
      }
      cap.style.opacity = chosen < 0 ? seg(p, .75, 1) : 0;
      b.style.pointerEvents = waiting && (chosen < 0 || i === chosen) ? 'auto' : 'none';
      put(b, L.cw, L.chh, x, y, z, rx, ry, rz, sc, a);
    });
    const ma = chosen < 0 ? 0 : sel.zone >= 0 ? sel.moved * (1 - seg(t, HOLD, HOLD + 200)) : (t > HOLD + 1 ? 1 - seg(t, HOLD, HOLD + 200) : smoother(Math.min(1, since / .42)));
    ui.mode.style.visibility = ma > .02 ? 'visible' : 'hidden';
    if (ma > .02) {
      if (ui.mode.dataset.k !== String(chosen)) { ui.mode.dataset.k = String(chosen); ui.mode.innerHTML = `<b>攻撃表示</b>ATK ${R.monsters[chosen].def.atk}`; }
      ui.mode.style.opacity = ma; ui.mode.style.left = L.wait.x + 'px'; ui.mode.style.top = (L.wait.y + L.chh * L.ws / 2 + 3) + 'px';
    }
    ui.pad.style.display = waiting && sel.card >= 0 ? '' : 'none';
    ui.spots.forEach((b, i) => {
      const r = L.zr[i], on = waiting && sel.card >= 0;
      b.style.display = on ? '' : 'none';
      if (on) { b.style.width = r.width + 'px'; b.style.height = r.height + 'px'; b.style.transform = `translate(${r.left}px,${r.top}px)`; }
    });
    const key = sel.card < 0 ? 'a' : pendZone >= 0 ? 'c' : 'b';
    if (ui.say.dataset.k !== key) { ui.say.dataset.k = key; ui.say.innerHTML = key === 'a' ? '① 呼び戻すモンスターを選ぶ 1/2<i>自分の墓地から1体</i>' : key === 'c' ? '② 向きを選ぶ 2/2<i>攻撃 か 守備</i>' : '② 出すマスを選ぶ 2/2<i>札をもう一度タップで選び直し</i>'; }
    const sa = seg(t, HOLD - 500, HOLD - 100) * (1 - seg(t, HOLD, HOLD + 200));
    ui.say.style.opacity = sa; ui.say.style.visibility = sa > .02 ? 'visible' : 'hidden';
    ui.backBtn.style.display = waiting && sel.card >= 0 && sa > .5 ? '' : 'none';
  };

  /* ---- 3Dの札を、盤に置いた札の画面の位置と大きさへ k の割合で合わせる ---- */
  const ray = new THREE.Raycaster(), inv = new THREE.Matrix4(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), fit = V(0, 0, 0), corner = V(0, 0, 0);
  const settle = (obj, el, k) => {
    const r = el.getBoundingClientRect(); if (!r.width) return;
    const parent = obj.holder.parent; parent.updateMatrixWorld(); ctx.camera.updateMatrixWorld(); obj.holder.updateMatrixWorld(true);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      corner.set(sx * CW / 2, sy * CH / 2, .012).applyMatrix4(obj.card.matrixWorld).project(ctx.camera);
      const px = (corner.x + 1) / 2 * innerWidth, py = (1 - corner.y) / 2 * innerHeight;
      x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
    }
    ray.setFromCamera(ndc.set((r.left + r.width / 2) / innerWidth * 2 - 1, 1 - (r.top + r.height / 2) / innerHeight * 2), ctx.camera); ray.ray.applyMatrix4(inv.copy(parent.matrixWorld).invert());
    plane.constant = -obj.holder.position.z;
    if (ray.ray.intersectPlane(plane, fit)) obj.holder.position.lerp(fit, k);
    obj.holder.scale.set(lerp(1, r.width / (x1 - x0), k), lerp(1, r.height / (y1 - y0), k), 1);
  };

  /* ---- 3D ---- */
  const A = V(0, 0, 0), B = V(0, 0, 0), AX = V(1, 0, 0), AZ = V(0, 0, 1), Qx = new THREE.Quaternion();
  /* ---- 人が出すマスを選ぶ：空きマスの上にダイヤ。盤の面の座標で置くので盤と一緒に傾く（lab-pickmark.js の chooser） ---- */
  const ch = chooser(scene, ctx.camera, { max: Math.max(ZONES.length, 2), gemScale: 1.7, zScale: 1.15 });
  let chMode = '', chAt = 0, pendZone = -1, defDone = false;
  
  const onPress3d = e => {
    if (!HUMAN || !choosing() || sel.card < 0 || !chMode) return;
    const i = ch.hit(e.clientX, e.clientY); if (i < 0) return;
    e.stopPropagation(); e.preventDefault();
    ui.spots[i].click();
  };
  addEventListener('pointerdown', onPress3d, true);
  const paintChooser = () => {
    const want = !HUMAN || !choosing() || sel.card < 0 ? '' : 'zone';
    if (want !== chMode) {
      chMode = want; chAt = now();
      if (!want) ch.clear();
      else if (want === 'zone') ch.set(ZONES.map(z => ({ at: { x: z.at.x, y: z.at.y }, w: sample.w })));
      
    }
    if (want) ch.draw(io(seg(now() - chAt, 0, 450)), now() / 1000);
  };
  const draw = t0 => {
    const t = tb(t0); cur = t;
    if (HUMAN) { if (sel.card < 0 && t >= HOLD - 1) { sel.card = R.skipPick.card; light(1); sel.at = now(); } paintChooser(); }   // 札は決まっている：扇からすぐ札が浮いて、出すマスのダイヤを待つ
    else if (SKIP && sel.zone < 0 && t >= HOLD - 1) Object.assign(sel, { card: R.skipPick.card, zone: R.skipPick.zone, left: { k: 0, a: 0 }, moved: 0, at: now() });   // 選び終えている：光らせずに、すぐ札がマスへ
    if (t >= HOLD - 1 && t <= HOLD + 1 && sel.zone < 0) { if (!waitFrom) waitFrom = now(); idle = (now() - waitFrom) / 1000; }
    else if (t < HOLD - 1) { waitFrom = 0; idle = 0; }
    const clock = Math.max(0, t) / 1000 + idle, pickNow = defaults(), zone = ZONES[pickNow.zone], mon = revived[pickNow.card];
    const zx = zone.at.x, zy = zone.at.y;
    const dim = io(seg(t0, 0, 750)) * (1 - io(seg(t, END - 900, END - 100)));
    const zl = zoneLight(t), pickK = zl.k * zl.a;
    let shake = 0;
    { const parent = bg.m.parent; if (parent) { parent.updateMatrixWorld(); clip.copy(CLIP0).applyMatrix4(parent.matrixWorld); } }

    // メイン背景：青と黒の空
    bg.u.alpha.value = .97 * dim; globalThis.__fxAmt = dim; bg.u.time.value = clock; bg.m.visible = dim > .002; bg.m.position.set(bx, by, 0);

    floor.begin(); dark.begin(); lift.begin(); beam.begin(clock); fume.begin(clock); motes.begin(); halo.begin(); soil.begin();

    // 発動した札（場に残る永続罠）：紫に光る
    const liveOn = t >= FIT ? R.live?.() : (R.unlive?.(), null);
    if (castCard) {
      castCard.holder.visible = t >= 0 && t < END - 20; castCard.holder.scale.set(1, 1, 1);
      castCard.holder.position.set(to.x, to.y, lerp(.09, .016, smoother(seg(t, FIT, SWAP))));
      castCard.card.scale.setScalar(kc);
      const gone = smoother(seg(t, SWAP, END - 20));
      castCard.card.opacity(1 - gone); castCard.card.children[0].material.opacity = (1 - gone) ** 3;
      const lit = io(seg(t, 60, 600)) * (1 - io(seg(t, SINK, SINK + 900)));
      castCard.card.children[1].material.color.setRGB(1 + lit * .1, 1, 1 + lit * .3);
      floor.put(to.x, to.y, .05, to.w * 1.5, to.w * 1.9, 0, VIOLET, lit * .55);
      lift.put(to.x, to.y, .12, to.w * .9, to.w * 1.2, 0, VIOLET, lit * (.16 + .06 * Math.sin(clock * 3)));
      if (liveOn) { liveOn.style.visibility = t >= SWAP ? '' : 'hidden'; if (t < END - 20) settle(castCard, liveOn, smoother(seg(t, FIT, SWAP))); }
    }

    // 自分の墓地が紫に光る（メインオブジェクトエフェクト）。選んで召喚が始まると静まる
    const gyOn = io(seg(t, GY, GY + 550)) * (1 - io(seg(t, HOLD + 300, HOLD + 1300))) * (1 - .45 * (t > HOLD + 1 || sel.zone >= 0 ? 1 : pickK));
    if (gyOn > .01 && gyAt) {
      const g = gyAt, pulse = .85 + .15 * Math.sin(clock * 3.2);
      const inw = Math.sign(bx - g.x) || -1;   // 墓地は画面の端にあるので、光と煙は卓の内側へもあふれさせる
      beam.put(B.set(g.x, g.y, .03), A.set(g.x + inw * g.w * .25, g.y, g.w * 5.4), g.w * .66, g.w * 1.35, gyOn * pulse, VIOLET, .7);
      beam.put(B.set(g.x, g.y, .03), A.set(g.x + inw * g.w * .1, g.y, g.w * 3.0), g.w * .38, g.w * .72, gyOn * .8 * pulse, LILAC, 3.1);
      beam.put(B.set(g.x + inw * g.w * .35, g.y, .03), A.set(g.x + inw * g.w * 1.2, g.y + g.w * .4, g.w * 2.6), g.w * .22, g.w * .6, gyOn * .6 * (1.7 - pulse), VIOLET, 5.3);
      floor.put(g.x + inw * g.w * .5, g.y, .06, g.w * 3.6, g.w * 3.1, 0, VIOLET, gyOn);
      floor.put(g.x, g.y, .065, g.w * 1.3, g.w * 1.5, 0, LILAC, gyOn * .8 * pulse);
      lift.put(g.x, g.y, .14, g.w * 1.1, g.w * 1.35, 0, VIOLET, gyOn * .6 * pulse);
      for (let n = 0; n < 56; n++) { const l = (H(n + 3) + clock * (.24 + H(n + 61) * .4)) % 1, a = H(n + 62) * 6.283 + clock * 1.1 + l * 3, r = g.w * (.2 + H(n + 63) * .85) * (1 - l * .3); motes.put(g.x + inw * l * g.w * .45 + Math.cos(a) * r, g.y + Math.sin(a) * r, .08 + l * g.w * 3.8, .024 + H(n + 64) * .055, n % 3 ? LILAC : PALE, gyOn * Math.sin(l * Math.PI)); }
      for (let n = 0; n < 28; n++) {   // 墓地からも紫の煙があふれて、内側の地面へ流れる
        const l = (H(n + 7) + clock * (.17 + H(n + 8) * .14)) % 1, a = H(n + 9) * 6.283 + l * 2.6, r = g.w * (.25 + l * .8);
        fume.put(g.x + inw * l * g.w * 1.9 + Math.cos(a) * r, g.y + Math.sin(a) * r * .9, .07 + (1 - l) * g.w * .5 * H(n + 11) + l * g.w * .12, g.w * (.75 + l * 1.1), g.w * (.4 + l * .1), a, n % 3 ? [.23, .07, .42] : [.4, .18, .55], gyOn * Math.sin(l * Math.PI) * .9, H(n + 10) * 5);
      }
    }

    // 出現先（自分の空いているモンスターゾーン）を紫に光らせる
    ZONES.forEach((z, i) => {
      gems[i].visible = pickK > .004; if (!gems[i].visible) return;
      const k = pickK, p = .75 + .25 * Math.sin(clock * 4.2 + i * 1.4), ww = z.at.w, bob = Math.sin(clock * 3.1 + i * 1.7) * .09;
      floor.put(z.at.x, z.at.y, .06, ww * .9, z.at.h * .92, 0, [.8, .25, 1.9], k * p);
      floor.put(z.at.x, z.at.y, .065, ww * .6, z.at.h * .62, 0, [1.3, .7, 2.1], k * p);
      lift.put(z.at.x, z.at.y, .1, ww * .8, z.at.h * .82, 0, [.55, .12, 1.15], k * p * .62);
      beam.put(B.set(z.at.x, z.at.y, .04), A.set(z.at.x, z.at.y, .8), ww * .46, ww * .56, k * p * .5, VIOLET, i * 2.3);
      gems[i].position.set(z.at.x, z.at.y, 1.15 + bob); gems[i].scale.set(ww * .13, ww * .13, ww * .27 * zl.k); gemMat.blendAlpha = zl.a; gems[i].rotation.set(0, 0, clock * 2 + i);
      halo.put(z.at.x, z.at.y, 1.15 + bob, ww * .5, VIOLET, k * .22 * p);
      for (let n = 0; n < 16; n++) { const l = (H(n + i * 31) + clock * (.4 + H(n + 71) * .4)) % 1; motes.put(z.at.x + (H(n + 72 + i) - .5) * ww * .85, z.at.y + (H(n + 73 + i) - .5) * z.at.h * .8, .06 + l * 1.4, .028 + H(n + 74) * .04, LILAC, k * Math.sin(l * Math.PI)); }
    });

    // 選んだ光が地面へしみ込む
    const sinkIn = seg(t, HOLD + 150, GRAVE + 350);
    for (let n = 0; n < 50 && sinkIn > 0 && sinkIn < 1; n++) { const l = seg(sinkIn * 1.5 - H(n + 81) * .5, 0, 1); if (l <= 0 || l >= 1) continue; motes.put(zx + (H(n + 82) - .5) * w * 1.4 * (1 - l * .6), zy + (H(n + 83) - .5) * w * (1 - l), lerp(1.1 + H(n + 84), .05, io(l)), .04 + H(n + 85) * .055, n % 3 ? LILAC : PALE, Math.sin(l * Math.PI)); }

    // お墓：こちらへ背を向けた1基が先に立ち、まわりに小さなお墓。終わりは地面にもぐる
    let present = 0;
    graves.forEach((g, i) => {
      const t0 = g.main ? GRAVE : SUBS + g.at, rise = seg(t, t0, t0 + (g.main ? 1150 : 850)), s0 = SINK + (g.main ? 220 : (i % 3) * 130), down = seg(t, s0, s0 + (g.main ? 1000 : 850));
      const k = (1 - Math.pow(1 - rise, 2.6)) * (1 - down * down * (3 - 2 * down) * (1 - down) - down * down * down);
      g.root.visible = rise > 0 && down < 1; if (!g.root.visible) return;
      const tall = g.top * w * g.size, [dx, dy] = Math.abs(zx + g.dx * w - bx) > edgeLimit ? g.edge || [g.dx, g.dy] : [g.dx, g.dy], gx = zx + dx * w, gy = zy + dy * hc;
      const moving = Math.max(rise < 1 ? 1 - rise * rise : 0, down > 0 ? Math.sin(down * Math.PI) : 0);
      g.root.position.set(gx + Math.sin(t / 23 + i * 2) * w * .014 * moving, gy + Math.cos(t / 31 + i) * w * .008 * moving, -(1 - k) * (tall + w * .12));
      present = Math.max(present, k);
      const wide = w * g.size * (g.main ? .66 : .38);
      dark.put(gx, gy, .04, wide * 1.9, wide * 1.25, 0, [.004, .001, .012], Math.min(1, rise * 3) * (1 - down) * .8);
      floor.put(gx, gy, .05, wide * (1.5 + .3 * moving), wide * (.85 + .3 * moving), 0, VIOLET, Math.min(1, rise * 2) * (1 - down) * (.3 + .6 * moving));
      for (let n = 0, nn = g.main ? 28 : 13; n < nn; n++) {   // 土くれ：根元で盛り上がり、動くたびに跳ねる
        const q = n * 7 + i * 101, a = H(q + 1) * 6.283, r = .55 + H(q + 2) * .6, hop = Math.max(0, Math.sin(t / (60 + H(q + 3) * 50) + q)) * moving;
        soil.put(gx + Math.cos(a) * wide * r, gy + Math.sin(a) * wide * r * .55, .015 + hop * w * .16, w * (.018 + H(q + 4) ** 2 * .055) * Math.min(1, rise * 4) * (1 - seg(down, .7, 1)), q + hop, q * 1.7);
      }
      if (moving > .02) for (let n = 0; n < 6; n++) { const q = n * 13 + i * 57, l = (H(q) + clock * (.9 + H(q + 1))) % 1, a = H(q + 2) * 6.283; fume.put(gx + Math.cos(a) * wide * (.7 + l * .6), gy + Math.sin(a) * wide * (.4 + l * .35), .05 + l * w * .22, w * (.3 + l * .45), w * (.16 + l * .2), a, [.12, .08, .19], moving * Math.sin(l * Math.PI) * .75, H(q + 3) * 4); }
    });
    if (t > GRAVE && t < GRAVE + 1500) shake = Math.max(shake, .02 * (1 - seg(t, GRAVE + 900, GRAVE + 1500)));
    if (t > SINK && t < SINK + 1200) shake = Math.max(shake, .012 * Math.sin(seg(t, SINK, SINK + 1200) * Math.PI));

    // 紫の煙があたりの地面を這う（メインエフェクト）。終わりは地面にもぐる
    const swallow = io(seg(t, SINK + 150, SINK + 1750)), haze = io(seg(t, SMOKE, SMOKE + 700)) * (1 - seg(t, SINK + 700, SINK + 1850));
    const mx = zx, my = zy - hc * .22, since = (t - SMOKE) / 1000;
    if (haze > .005) {
      for (let i = 0, n = LIGHT ? 80 : 120; i < n; i++) {
        const period = 2.3 + H(i + 201) * 1.5, age = since / period - H(i + 202) * .75; if (age <= 0) continue;
        const l = age % 1, a0 = i * 2.39996, far = w * (.9 + H(i + 203) ** .7 * 2.6), r = w * .35 + far * out(l);
        const a = a0 + Math.sin(l * 3.4 + i) * .32 + l * (i % 2 ? .7 : -.5) * H(i + 204);
        const thick = w * (.1 + H(i + 205) * .16) * (1 - l * .35), z = .03 + thick * .24 + Math.sin(clock * 1.6 + i) * w * .018 - swallow * (thick * .8 + w * .08);
        const tone = i % 5 === 0 ? [.42, .2, .52] : i % 3 === 0 ? [.17, .13, .33] : [.23, .07, .4];
        fume.put(mx + Math.cos(a) * r * (1 - swallow * .22), my + Math.sin(a) * r * .8 * (1 - swallow * .22), z, w * (.5 + l * .95), thick, a + clock * .15, tone, haze * Math.min(1, l * 5) * (1 - seg(l, .62, 1)) * .66, H(i + 206) * 7);
      }
      for (let i = 0; i < 22; i++) {   // 根元にたまる濃い煙
        const a = i * 2.39996 + clock * (.22 + H(i + 211) * .2) * (i % 2 ? 1 : -1), r = w * (.45 + H(i + 212) * 1.15);
        fume.put(mx + Math.cos(a) * r, my + Math.sin(a) * r * .75, w * (.045 + H(i + 213) * .05) - swallow * w * .22, w * (.7 + H(i + 214) * .5), w * (.1 + H(i + 215) * .1), a, [.15, .045, .28], haze * .55, H(i + 216) * 7);
      }
      for (let n = 0; n < 36; n++) { const l = (H(n + 221) + clock * (.18 + H(n + 222) * .3)) % 1, a = H(n + 223) * 6.283 + l * 1.8, r = w * (.2 + H(n + 224) * 2.1); motes.put(mx + Math.cos(a) * r, my + Math.sin(a) * r * .75, .05 + l * w * 1.15 * (1 - swallow), .018 + H(n + 225) ** 2 * .045, n % 4 ? LILAC : PALE, haze * Math.sin(l * Math.PI) * .75 * (1 - swallow)); }
      floor.put(mx, my, .055, w * 4.6, w * 3.6, 0, [.2, .03, .55], haze * (1 - swallow) * .75);
      floor.put(mx, my, .058, w * 2.2, w * 1.7, 0, VIOLET, haze * (1 - swallow) * .45);
    }
    tongues.position.set(mx, my, -swallow * w * .42);
    creep.set(clock, haze * (1 - swallow * .5), out(seg(t, SMOKE, SMOKE + 1800)) * 1.2);
    const breath = Math.max(present * .8, haze);
    glowLamp.intensity = breath * (2.2 + .5 * Math.sin(clock * 4.1)) * w * w * 2.4; glowLamp.position.set(zx, zy - hc * .12, w * .45);
    rim.intensity = present * 6 * w * w; rim.position.set(zx - w * 2.2, zy - hc * 1.5, w * 2.4);

    // 盤の札：入れ替えの少し前に見えない状態で置いて位置を測り、SWAP から見せる
    let onBoard = null;
    if (t >= FIT) { R.put(ZONES[pickNow.zone], R.monsters[pickNow.card], false); onBoard = R.sample.getRootNode().querySelector('[data-uid="99003"]'); if (onBoard) onBoard.style.visibility = t >= SWAP ? '' : 'hidden'; }
    else R.clear();

    // モンスターカード：お墓の前（相手側）で、相手を向いたまま地面から生えてくる。お墓がもぐると、こちらへ向き直って寝る
    for (const r of revived) { r.holder.visible = false; r.holder.scale.set(1, 1, 1); }
    if (t >= SPROUT && t < END - 20) {
      const up = seg(t, SPROUT, UP), standZ = hc * .5 + .03;
      // 生え方：ぐっ、ぐっ、と3回に分けて押し上がる
      const upE = .36 * smoother(seg(up, 0, .3)) + .3 * smoother(seg(up, .36, .62)) + .34 * smoother(seg(up, .68, 1));
      const strain = up > 0 && up < 1 ? Math.max(0, Math.sin(seg(up, 0, .3) * Math.PI), Math.sin(seg(up, .36, .62) * Math.PI), Math.sin(seg(up, .68, 1) * Math.PI)) : 0;
      const turn = smoother(seg(t, TURN, LAY + 100)), fall = smoother(seg(t, LAY - 100, FIT));
      let z = lerp(-hc * .52, standZ, upE) + Math.sin(turn * Math.PI * .5) * w * .45 + Math.sin(clock * 2.3) * .012 * seg(up, .9, 1) * (1 - turn);
      z = lerp(z, .09, fall);
      z = lerp(z, .016, smoother(seg(t, FIT, SWAP)));
      mon.holder.visible = true;
      mon.holder.position.set(zx + Math.sin(t / 24) * w * .02 * strain, zy, z);
      mon.holder.quaternion.setFromAxisAngle(AZ, (foe ? Math.PI : Math.PI * (1 - turn)) + Math.sin(t / 90) * .05 * strain).multiply(Qx.setFromAxisAngle(AX, Math.PI / 2 * (1 - fall) + Math.sin(t / 130) * .045 * strain));
      mon.card.scale.setScalar(kz);
      const gone = smoother(seg(t, SWAP, END - 20));
      mon.card.opacity(1 - gone); mon.card.children[0].material.opacity = (1 - gone) ** 3;
      if (onBoard) settle(mon, onBoard, smoother(seg(t, FIT, SWAP)));
      cardClip.copy(clip); if (t > TURN + 250) cardClip.constant += 1;   // 生えた後は地面で切らない
      const eerie = (1 - seg(t, TURN, LAY)) * upE, [, face, rear] = mon.card.children;
      face.material.color.setRGB(1, 1, 1); rear.material.color.setRGB(1 + eerie * .18, 1, 1 + eerie * .5);
      // 生えぎわ：紫の光と、押しのけられる土と煙
      const edge = (1 - seg(t, UP - 150, UP + 450)) * Math.min(1, up * 6);
      if (edge > .01) {
        floor.put(zx, zy, .06, w * 1.5, w * .62, 0, VIOLET, edge);
        floor.put(zx, zy, .065, w * .9, w * .2, 0, PALE, edge * (.55 + .45 * strain));
        lift.put(zx, zy, .09, w * .82, w * .17, 0, LILAC, edge * (.4 + .5 * strain));
        for (let n = 0; n < 34; n++) { const side = n % 2 ? 1 : -1, ux = H(n + 231) - .5, hop = Math.max(0, Math.sin(t / (55 + H(n + 232) * 45) + n)) * strain; soil.put(zx + ux * w * 1.25, zy + side * w * (.09 + H(n + 233) * .2), .015 + hop * w * .2, w * (.016 + H(n + 234) ** 2 * .06) * edge, n + hop * 2, n * 1.7); }
        for (let n = 0; n < 24; n++) { const l = (H(n + 241) + clock * (.5 + H(n + 242) * .5)) % 1; motes.put(zx + (H(n + 243) - .5) * w * 1.15, zy + (H(n + 244) - .5) * w * .3, .05 + l * w * 1.5, .022 + H(n + 245) * .035, n % 3 ? LILAC : PALE, edge * Math.sin(l * Math.PI)); }
      }
    }
    // 札が寝た時の、静かな紫の一息
    const rest = seg(t, FIT - 120, FIT + 620);
    if (rest > 0 && rest < 1) {
      floor.put(zx, zy, .06, w * (1.3 + rest), hc * (1.1 + rest * .6), 0, VIOLET, (1 - rest) * .9);
      for (let n = 0; n < 34; n++) { const a = H(n + 251) * 6.283, r = w * (.5 + out(rest) * (.4 + H(n + 252) * .7)); fume.put(zx + Math.cos(a) * r * .85, zy + Math.sin(a) * r, .06 + H(n + 253) * w * .16, w * (.3 + rest * .6), w * (.14 + rest * .16), a, [.3, .12, .45], (1 - rest) * Math.min(1, rest * 6) * .6, H(n + 254) * 5); }
    }

    floor.end(); dark.end(); lift.end(); beam.end(); fume.end(); motes.end(); halo.end(); soil.end();

    // 墓地の枚数：選んだ札が出ると自分の墓地が1減る（この札は場に残る）
    const n0 = R.counts[0], left = String(R.base[0] - (t > HOLD + 1 ? 1 : 0)); if (n0 && n0.textContent !== left) n0.textContent = left;   // 同じ数は書き直さない（書くたびに卓の並べ直しが走る）
    drawPanel(t, pickNow, clock);
    st.render(shake);
  };

  st.render(0);
  const layout = (W_, H_, buf) => st.layout(W_, H_, buf);
  return {
    end: END - (SKIP ? SKW : 0), hold: HUMAN ? H0 : SKIP ? 0 : HOLD, layout, draw,
    low: [bg.m, floor.mesh, dark.mesh],
    light: t0 => { const t = tb(t0), dim = io(seg(t0, 0, 750)), show = io(seg(t, SPROUT, UP)), done = io(seg(t, END - 900, END - 100)), pick = seg(t, HOLD - 600, HOLD) * (1 - seg(t, GRAVE, GRAVE + 600)); return 1 - dim * (.74 - .2 * pick - .22 * show) * (1 - done); },
    chosen: () => sel.zone >= 0,
    times: { GY, FAN, HOLD, GRAVE, SUBS, SMOKE, SPROUT, UP, SINK, TURN, LAY, FIT, SWAP, END },
    listen(f) { onUi = f; },
    reset() { pendZone = -1; defDone = false; chMode = ''; ch.clear(); sel.card = -1; sel.zone = -1; lamp = { from: 0, on: 0, at: 0 }; waitFrom = 0; idle = 0; ui.say.dataset.k = ''; ui.mode.dataset.k = ''; measured = null; },
    close() { removeEventListener('pointerdown', onPress3d, true); ch.clear(); ui.box.style.display = 'none'; },
    result: () => R.monsters[defaults().card],
    warm: [300, 900, 2000, HOLD, GRAVE + 600, SMOKE + 700, SPROUT + 700, UP + 300, SINK + 600, LAY + 300],
    cues: [], breaks: [], arrive: [],
  };
}
