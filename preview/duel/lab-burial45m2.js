// 【中間版・おろかな埋葬（演出 12-20）】点々版（lab-burial45d.js）の写し。点々版は環境の層を平らな点の絵にしたが、この版は立体も残し、その立体の描く式に電子の質感（点の窓・走査線・ふちの点）を足す（lab-mid-kit.js）。卓は電子盤のまま、環境を真上から撮った点の光は弱めに敷く。
// 【点々版・おろかな埋葬（演出 12-20）】lab-burial45.js の写し。動きと流れはそのまま。背景・霧・光の粒は、電子盤の点々で描く（それらの層を真上から撮って点の光にする。lab-battle45fm.js）。札・立体物は立体のまま。
// おろかな埋葬（段階①アニメーション。効果音とBGMは映像の合格後）。傾く卓の見本 lab-45.html?card=burial で使う。
// 流れ：全体が紺と黒の怖い空気になり、地面を這う白い霧が画面の外から流れてくる → 盤の中央に相手を向いた石の十字架、こちら側にスコップが刺さり、すぐ相手側に深い落とし穴が開く
//      → 山札のモンスターが並ぶ（ここで止まって待つ）→ 選んだ札がこちらに裏の柄を見せ、回らずに重力で穴へ落ちる
//      → スコップが浮かび、掘った土を2回すくって埋めきる → 埋めた穴の所から相手向きに腕が出て、横のスコップを握る（こちらには手の甲。相手から見てカードの絵の通り） → 少し見せて、腕とスコップとお墓が一緒に沈み、霧が晴れる
// 6素材：メイン背景＝紺色の空気／背景エフェクト＝画面の外から漂う白い霧／メインオブジェクト＝石の十字架のお墓
//      ／その横＝お墓の周りの霧と冷たい光／サブ＝スコップ・掘られた土・選んだ札・地面から出る腕／メインエフェクト＝落とし穴と這う煙、土で埋める動き
// 手の模型は lab-arm-hand.js（models/generic-hand、MIT。LICENSE.md を一緒に置く）
// 座標は卓と同じ（x＝右、y＝相手側、z＝卓から上）。地面（z=0）より下は「見えない地面の板」で隠し、穴の口からだけ中が見える
import { THREE, LIGHT } from './lab-3d.js';
import { seg, io, out, inn, lerp } from './lab-common.js';
import { begin, stage, tex, makeCard, CW, cardBack, at3d, V } from './lab-momo.js?v=20261205230933';
import { softMotes } from './lab-soft.js';
import { cardDiamonds } from './lab-pickmark.js?v=20270304000000';
import { digi } from './lab-mid-kit.js?v=20270211000000';
const SKYK = .85;   // 大きな背景（空・地面・水）は、卓の点が透けて見える程度に立体でも残す（前の3Dの量を保つ）
const STAY = () => !!globalThis.__fx3d?.stay; // 見本だけ：墓地（除外）の置き場へ運ぶ所を止める（共通の墓地の演出 lab-grave45.js に置きかえる・12-14）

const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };
const ease = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };

// 時刻（ms）。0＝発動モーションの後。HOLD で止まって選ぶのを待つ
const RISE = 150, UP = 850, STAB = 1050, OPEN = 500, OPENED = 1250, FAN = 1400, HOLD = 2300;
// 選んだ後：札が穴の上へ → DIVE から渦へ吸い込まれ GONE で消える → LIFT でスコップが浮き、SCOOP から2回すくって埋めきる（FILLED）
//          → BURST で腕が飛び出し、REACH で伸びきって HELD で握り終える → SINK で全部いっしょに沈む
const DIVE = HOLD + 800, GONE = HOLD + 1500, LIFT = HOLD + 1240, SCOOP = HOLD + 1700, EACH = 720, FILLED = SCOOP + EACH * 2;
const BURST = FILLED + 180, REACH = BURST + 480, HELD = BURST + 820, SINK = HELD + 1000, SNK = 620, CAST = SINK + 150, END = SINK + 1550;
const CROSS = .72, SPADE = .86, HAND = .0048;   // 十字架・スコップ・手の大きさ
const N3 = `
float h3(vec3 p){ p = fract(p * .3183099 + vec3(.11, .27, .43)); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
// 穴の口の形（丸いが、掘った土らしく少しいびつ）。JS とシェーダーで同じ式
const rimOf = a => 1 + .055 * Math.sin(3 * a + 1.3) + .035 * Math.sin(7 * a + .4) + .022 * Math.sin(13 * a + 2.1);
const RIM = 'float rimOf(float a){ return 1. + .055 * sin(3. * a + 1.3) + .035 * sin(7. * a + .4) + .022 * sin(13. * a + 2.1); }';

/* ---------- 霧と煙に使う、継ぎ目の無い模様 ---------- */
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

/* ---------- メイン背景：紺色の夜の空気（画面の端まで） ---------- */
function sky(scene) {
  const u = { alpha: { value: 0 }, time: { value: 0 }, map: { value: noiseTex() } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(34, 46), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vq; void main(){ vq = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, -1.1, 1.); }',
    fragmentShader: `varying vec2 vq; uniform float alpha, time; uniform sampler2D map;
      void main(){
        float up = smoothstep(-6., 7., vq.y);
        vec3 col = mix(vec3(.0005, .0009, .004), vec3(.0026, .0085, .046), up);
        vec2 q = vq * vec2(.07, .085);
        float w = texture2D(map, q * .7 + vec2(time * .007, .21)).g;
        float a = texture2D(map, q + vec2(w * .6 + time * .012, w * .3)).r, b = texture2D(map, q * 2.4 - vec2(time * .016, -w * .4)).g;
        float c = a * .66 + b * .34;
        col = mix(col, vec3(0.), smoothstep(.44, .76, c));
        col += vec3(.004, .013, .066) * exp(-pow((c - .42) * 10., 2.)) * (.3 + up);
        col *= 1. - .8 * smoothstep(.45, 1.25, length(vec2(vq.x * .25, (vq.y - 1.) * .14)));
        col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .0035;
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
    put(x, y, z, sx, sy, rgb, a) { if (n >= N || a <= .004) return; o.position.set(x, y, z); o.scale.set(sx, sy, 1); o.updateMatrix(); mesh.setMatrixAt(n, o.matrix); al.array[n] = Math.min(1, a); mesh.setColorAt(n++, col.setRGB(rgb[0], rgb[1], rgb[2])); },
    end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; al.needsUpdate = true; mesh.visible = n > 0; } };
}

/* ---------- 白い霧・煙：でこぼこした立体のかたまり。地面より下は消える。put(x, y, z, 横, 高さ, 向き, 色, 濃さ, 種) ---------- */
function fogs(scene, N, order) {
  const geo = new THREE.IcosahedronGeometry(1, 3), prm = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2); geo.setAttribute('prm', prm);
  const u = { map: { value: noiseTex() }, time: { value: 0 } };
  const mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `attribute vec2 prm; uniform sampler2D map; uniform float time; varying vec3 c, n, e, wp; varying float a, sd;
      void main(){ c = instanceColor; a = prm.x; sd = prm.y;
        float k = texture2D(map, position.xy * .33 + position.z * .19 + vec2(sd, sd * .37 + time * .06)).r;
        vec3 s = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vec4 w = instanceMatrix * vec4(position * (.76 + k * .52), 1.); wp = w.xyz;
        vec4 mv = modelViewMatrix * w; n = normalize(normalMatrix * (mat3(instanceMatrix) * (normal / (s * s)))); e = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map; uniform float time; varying vec3 c, n, e, wp; varying float a, sd;
      void main(){ float f = pow(abs(dot(normalize(n), normalize(e))), 3.2);
        vec2 q = wp.xy * .8 + vec2(wp.z * 1.1, -wp.z * .7);
        float n1 = texture2D(map, q * .55 + vec2(time * .04 + sd, -time * .025)).r, n2 = texture2D(map, q * 1.7 - vec2(time * .065, time * .1 - sd)).g;
        float d = smoothstep(.32, .78, n1 * .58 + n2 * .42);
        float lit = clamp(.45 + wp.z * 1.4 + (n2 - .5) * 1.5, 0., 1.);
        gl_FragColor = vec4(mix(c * .55, c * 1.18, lit), min(1., a * f * d * 1.55) * smoothstep(-.02, .06, wp.z)); }` }), N);
  mesh.frustumCulled = false; mesh.renderOrder = order; mesh.count = 0;
  const o = new THREE.Object3D(), col = new THREE.Color(); let n = 0; mesh.setColorAt(0, col); scene.add(mesh);
  return { mesh, begin(time) { n = 0; u.time.value = time; },
    put(x, y, z, size, tall, rot, rgb, a, seed, thin = 1) { if (n >= N || a <= .008) return; o.position.set(x, y, z); o.rotation.set(0, 0, rot); o.scale.set(size * .6, size * .46 * thin, tall * .5); o.updateMatrix(); mesh.setMatrixAt(n, o.matrix); prm.array.set([Math.min(1, a), seed], n * 2); mesh.setColorAt(n++, col.setRGB(rgb[0], rgb[1], rgb[2])); },
    end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; prm.needsUpdate = true; mesh.visible = n > 0; } };
}

/* ---------- 地面を這う細い煙の筋：長い管がうねる立体。両端は細くなって消える。put(x, y, z, 長さ, 太さ, 向き, 色, 濃さ, 種) ---------- */
function wisps(scene, N, order) {
  const geo = new THREE.CylinderGeometry(1, 1, 1, 8, 22, true); geo.rotateZ(-Math.PI / 2);
  const prm = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2); geo.setAttribute('prm', prm);
  const u = { map: { value: noiseTex() }, time: { value: 0 } };
  const mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `attribute vec2 prm; uniform float time; varying vec3 c, n, e, wp; varying float a, sd, along, len;
      void main(){ c = instanceColor; a = prm.x; sd = prm.y; along = position.x + .5;
        vec3 s = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); len = s.x;
        float thick = pow(sin(3.14159 * clamp(along, .001, .999)), .8);
        vec3 p = vec3(position.x, position.y * thick, position.z * thick);
        float bend = sin(along * 6.3 + sd * 9. + time * 1.1) * .6 + sin(along * 13.7 - time * 1.6 + sd * 4.) * .26;
        p.y += bend * s.x * .085 / s.y;
        p.z += (sin(along * 9.1 + sd * 5. - time * 1.3) * .5 + .5) * s.x * .035 / s.z;
        vec4 w = instanceMatrix * vec4(p, 1.); wp = w.xyz;
        vec4 mv = modelViewMatrix * w; n = normalize(normalMatrix * (mat3(instanceMatrix) * (normal / (s * s)))); e = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map; uniform float time; varying vec3 c, n, e, wp; varying float a, sd, along, len;
      void main(){ float f = pow(abs(dot(normalize(n), normalize(e))), 2.6);
        float n1 = texture2D(map, vec2(along * len * .34 - time * .13 + sd, sd * 2.3 + wp.z * 1.7)).r, n2 = texture2D(map, vec2(along * len * 1.1 - time * .31, sd + wp.y * 2.1)).g;
        float d = smoothstep(.34, .82, n1 * .55 + n2 * .45);
        float ends = smoothstep(0., .22, along) * (1. - smoothstep(.62, 1., along));
        gl_FragColor = vec4(c * (.72 + .45 * n2), min(1., a * f * d * ends * 1.25) * smoothstep(-.01, .035, wp.z)); }` }), N);
  mesh.frustumCulled = false; mesh.renderOrder = order; mesh.count = 0;
  const o = new THREE.Object3D(), col = new THREE.Color(); let n = 0; mesh.setColorAt(0, col); scene.add(mesh);
  return { mesh, begin(time) { n = 0; u.time.value = time; },
    put(x, y, z, long, thick, rot, rgb, a, seed) { if (n >= N || a <= .008) return; o.position.set(x, y, z); o.rotation.set(0, 0, rot); o.scale.set(long, thick, thick * .75); o.updateMatrix(); mesh.setMatrixAt(n, o.matrix); prm.array.set([Math.min(1, a), seed], n * 2); mesh.setColorAt(n++, col.setRGB(rgb[0], rgb[1], rgb[2])); },
    end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; prm.needsUpdate = true; mesh.visible = n > 0; } };
}

/* ---------- 土くれ ---------- */
function clods(scene, N) {
  const geo = new THREE.DodecahedronGeometry(1, 0), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const s = .62 + .76 * H(Math.round(p.getX(i) * 37) + Math.round(p.getY(i) * 91) + Math.round(p.getZ(i) * 53)); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s); }
  geo.computeVertexNormals();
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .95, metalness: 0, flatShading: true }), N);
  mesh.frustumCulled = false; mesh.count = 0; const o = new THREE.Object3D(); let n = 0;
  const tones = [0x5a3c28, 0x3f2a1d, 0x6d4a30, 0x2f2019, 0x7a5a3d].map(c => new THREE.Color(c));
  mesh.setColorAt(0, tones[0]); scene.add(mesh);
  return { mesh, begin() { n = 0; },
    put(x, y, z, s, seed) { if (n >= N || s <= .004) return; o.position.set(x, y, z); o.rotation.set(seed, seed * 1.7, seed * 2.3); o.scale.set(s, s * .86, s * .72); o.updateMatrix(); mesh.setMatrixAt(n, o.matrix); mesh.setColorAt(n++, tones[Math.abs(Math.floor(seed * 7)) % tones.length]); },
    end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; mesh.visible = n > 0; } };
}

/* ---------- 掘った土の色と陰（盛り土・埋めた土に共通） ---------- */
const SOILFRAG = `varying vec3 vp, ve; ${N3}
  void main(){
    vec3 n = normalize(cross(dFdx(ve), dFdy(ve)));
    float g = n3(vp * 7.), f = n3(vp * 23.), s = n3(vp * 61.);
    vec3 col = mix(vec3(.026, .013, .007), vec3(.150, .085, .045), smoothstep(.25, .75, g)) * (.55 + .9 * f) + vec3(.05, .035, .025) * step(.74, s);
    float lit = max(dot(n, normalize(vec3(-.35, .6, .72))), 0.);
    gl_FragColor = vec4(col * (.34 + 1.15 * lit) + vec3(.004, .012, .035) * (1. - lit), 1.);
  }`;
const GV = { value: new THREE.Matrix4() }, GZ = { value: .02 };   // 地面より下は描かない（3Dの中で破棄する。重ねて隠す作りではない）
const clipG = m => { const pk = m.customProgramCacheKey, pb = m.onBeforeCompile; m.onBeforeCompile = (sh, rd) => { pb && pb.call(m, sh, rd); sh.uniforms.uGV = GV; sh.uniforms.uGZ = GZ; sh.fragmentShader = sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n  if ((uGV * vec4(-vViewPosition, 1.)).z < uGZ) discard;').replace('#include <common>', '#include <common>\nuniform mat4 uGV; uniform float uGZ;'); }; m.customProgramCacheKey = () => (pk ? pk.call(m) : '') + 'G'; return m; };
const SOILFRAG_G = SOILFRAG.replace('void main(){', 'uniform mat4 uGV; uniform float uGZ;\n  void main(){ if ((uGV * vec4(ve, 1.)).z < uGZ) discard;');
const soilMat = () => new THREE.ShaderMaterial({ uniforms: { uGV: GV, uGZ: GZ }, vertexShader: 'varying vec3 vp, ve; void main(){ vp = (modelMatrix * vec4(position, 1.)).xyz; vec4 mv = modelViewMatrix * vec4(position, 1.); ve = mv.xyz; gl_Position = projectionMatrix * mv; }', fragmentShader: SOILFRAG_G });
function mound(scene, seed) {
  const geo = new THREE.SphereGeometry(1, 30, 12, 0, Math.PI * 2, 0, Math.PI / 2); geo.rotateX(Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .22 * Math.sin(x * 7 + seed) * Math.sin(y * 8 + seed * 2) + .14 * Math.sin(x * 17 - y * 13 + z * 11 + seed); p.setXYZ(i, x * k, y * k, z * k); }
  const m = new THREE.Mesh(geo, soilMat()); m.frustumCulled = false; m.visible = false; scene.add(m); return m;
}

/* ---------- 穴を埋めていく土の面（穴の深さに沿って上がってくる） ---------- */
function filling(scene, R) {
  const geo = new THREE.RingGeometry(0, 1, 56, 14);
  const u = { rad: { value: R }, at: { value: V(0, 0, 0) }, heap: { value: 0 } };
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide,
    vertexShader: `uniform float rad, heap; uniform vec3 at; varying vec3 vp, ve; ${RIM}
      void main(){
        float rho = length(position.xy), a = atan(position.y, position.x);
        vec2 q = position.xy * rimOf(a) * rad;
        float lump = sin(q.x * 11. + sin(q.y * 7.)) * sin(q.y * 13. + sin(q.x * 9.)) * .085 + sin(q.x * 23. - q.y * 19.) * .03;
        vec3 p = at + vec3(q, (1. - rho * rho) * heap + lump * (1. - smoothstep(.82, 1., rho)));
        vp = p; vec4 mv = modelViewMatrix * vec4(p, 1.); ve = mv.xyz; gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: SOILFRAG }));
  m.frustumCulled = false; m.visible = false; scene.add(m); return { m, u };
}

/* ---------- メインエフェクト：落とし穴。まっすぐ下へ続く土の壁で、奥ほど暗くなって底は見えない（回るものは作らない） ---------- */
function pit(scene, R, DEPTH) {
  const nu = 96, nv = 28, pos = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(i / nu * Math.PI * 2, j / nv, 0);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
  const u = { rad: { value: 0 }, at: { value: V(0, 0, 0) } };
  const wall = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide,
    vertexShader: `uniform float rad; uniform vec3 at; varying vec3 vq, ve; varying float vd; ${RIM} ${N3}
      void main(){
        float a = position.x, v = position.y; vd = v;
        float rock = (n3(vec3(cos(a) * 3.4, sin(a) * 3.4, v * 7.)) - .5) * .24 + (n3(vec3(cos(a) * 8., sin(a) * 8., v * 17.)) - .5) * .12;
        float r = rad * rimOf(a) * (1. - .16 * v + rock * smoothstep(0., .07, v));
        vq = vec3(cos(a) * r, sin(a) * r, -v * ${DEPTH.toFixed(3)});
        vec4 mv = modelViewMatrix * vec4(at + vq, 1.); ve = mv.xyz; gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying vec3 vq, ve; varying float vd; ${N3}
      void main(){
        vec3 n = normalize(cross(dFdx(ve), dFdy(ve)));
        float g = n3(vq * 4.5), f = n3(vq * 13.), s = n3(vq * 37.);
        float layer = smoothstep(.38, .62, n3(vec3(vq.xy * 1.1, vq.z * 9. + g * 1.6)));
        vec3 col = mix(vec3(.016, .009, .007), vec3(.125, .072, .044), layer) * (.4 + .8 * f + .4 * g);
        col += vec3(.06, .058, .07) * smoothstep(.68, .82, f * .6 + s * .4);
        col *= (.3 + .95 * abs(n.z)) * exp(-vd * 4.2);
        col += vec3(.07, .13, .30) * (1. - smoothstep(0., .08, vd)) * (.3 + f);
        gl_FragColor = vec4(col, 1.);
      }` }));
  wall.frustumCulled = false; wall.visible = false; scene.add(wall);
  return { wall, u };
}

/* ---------- 背景エフェクト：地面すれすれを低く薄く這う霧。左右の画面の外から中央へ、細長い筋になって流れ込む ---------- */
function mist(scene, w, h, layers) {
  const geo = new THREE.PlaneGeometry(w, h);
  return layers.map(([z, seed, speed, scale, strength]) => {
    const u = { map: { value: noiseTex() }, time: { value: 0 }, alpha: { value: 0 }, come: { value: 0 }, gap: { value: 0 }, hole: { value: V(0, 0, 1) }, push: { value: V(0, 0, 1) }, shove: { value: 0 },
      seed: { value: seed }, speed: { value: speed }, scale: { value: scale }, size: { value: new THREE.Vector2(w / 2, h / 2) } };
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
      vertexShader: 'varying vec2 vq; void main(){ vq = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform sampler2D map; uniform float time, alpha, come, gap, seed, speed, scale, shove; uniform vec3 hole, push; uniform vec2 size; varying vec2 vq;
        float streak(vec2 p, float dir){
          float x = p.x * dir - time * speed;
          float w = texture2D(map, vec2(x * .075, p.y * .17) + seed).g;
          vec2 q = vec2(x * .105, p.y * .42 + w * 1.25) * scale;
          float a = texture2D(map, q + seed).r, b = texture2D(map, q * vec2(2.2, 2.6) - seed).g;
          float tongue = smoothstep(.34, .66, texture2D(map, vec2(x * .045, p.y * .11 + w * .3) + seed * 2.7).r);
          return smoothstep(.45, .86, a * .66 + b * .34) * (.18 + 1.12 * tongue);
        }
        void main(){
          float left = 1. - smoothstep(-1.2, 1.2, vq.x);
          vec2 off = vq - push.xy; float far = length(off * vec2(.85, 1.2));
          vec2 p = vq - off / (far + .12) * shove * .75 * exp(-far * far / (push.z * push.z + .01));
          float d = streak(p, 1.) * left + streak(p + vec2(0., 3.7), -1.) * (1. - left);
          float edge = push.z * (.62 + .76 * texture2D(map, off * .21 + seed).r);
          d *= 1. - shove * .8 * (1. - smoothstep(edge * .4, edge, far));
          d *= 1. + shove * 1.1 * exp(-pow((far - edge) * 2.4, 2.));
          float ax = abs(vq.x) / size.x, ay = abs(vq.y) / size.y;
          d *= (1. - smoothstep(.7, 1., ax)) * (1. - smoothstep(.62, 1., ay));
          d *= smoothstep(0., .22, ax - (1. - come * 1.22));
          d *= mix(1., smoothstep(.72, 1.4, length(vq - hole.xy) / hole.z), gap);
          gl_FragColor = vec4(mix(vec3(.10, .16, .32), vec3(.42, .52, .76), d), d * alpha); }` }));
    m.position.z = z; m.renderOrder = 2.9; m.frustumCulled = false; m.visible = false; scene.add(m);
    return { m, u, strength };
  });
}

/* ---------- 地面の板（穴の口だけくり抜く）：色は付けず、地面より下の物を隠す。同じ形で、盤の札を紺に染める薄い膜も作る ---------- */
function ground(scene) {
  const shape = new THREE.Shape(); shape.moveTo(-60000, -60000); shape.lineTo(60000, -60000); shape.lineTo(60000, 60000); shape.lineTo(-60000, 60000); shape.lineTo(-60000, -60000);   // 穴をふさぐ時に板ごと縮むので、大きめに作る
  const hole = new THREE.Path();
  for (let i = 0; i <= 72; i++) { const a = -i / 72 * Math.PI * 2, r = rimOf(a); i ? hole.lineTo(Math.cos(a) * r, Math.sin(a) * r) : hole.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  shape.holes.push(hole);
  const geo = new THREE.ShapeGeometry(shape);
  const mask = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ colorWrite: false })); mask.renderOrder = -10;
  const veil = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(.0008, .0022, .014), transparent: true, opacity: 0, depthWrite: false }));
  veil.renderOrder = -4;
  const full = new THREE.Mesh(new THREE.PlaneGeometry(60, 80), veil.material.clone()); full.renderOrder = -4;   // 穴がふさがった後の膜（くり抜きの無い方へ、なめらかに入れ替える）
  for (const m of [mask, veil, full]) { m.frustumCulled = false; m.visible = false; scene.add(m); }
  return { mask, veil, full };
}

/* ---------- メインオブジェクト：大きな石の十字架（x＝横、y＝上、z＝正面。足元は地面の下まで） ---------- */
function cross(scene) {
  const a = .22, s = .75, c = 1.58, b = .22, top = 2.24, foot = -.35;
  const corners = [[-a, foot], [a, foot], [a, c - b], [s, c - b], [s, c + b], [a, c + b], [a, top], [-a, top], [-a, c + b], [-s, c + b], [-s, c - b], [-a, c - b]];
  const pts = [];
  corners.forEach(([x, y], i) => {   // 辺を細かく分けて、欠けたふちにする
    const [x2, y2] = corners[(i + 1) % corners.length], len = Math.hypot(x2 - x, y2 - y), n = Math.max(1, Math.round(len / .11)), nx = (y2 - y) / len, ny = -(x2 - x) / len;
    for (let k = 0; k < n; k++) { const j = k ? (H(i * 31 + k) ** 3) * .045 : .012; pts.push(new THREE.Vector2(lerp(x, x2, k / n) - nx * j, lerp(y, y2, k / n) - ny * j)); }
  });
  const T = .34, geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: T, bevelEnabled: true, bevelThickness: .045, bevelSize: .042, bevelOffset: -.04, bevelSegments: 2 });
  geo.translate(0, 0, -T / 2);
  const bump = noiseTex().clone(); bump.repeat.set(.8, .8); bump.needsUpdate = true;
  const stone = color => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: .82, metalness: .05, bumpMap: bump, bumpScale: 3.2, emissive: 0x0a1526 });
    m.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;' + N3).replace('#include <color_fragment>', `#include <color_fragment>
        { float g1 = n3(vL * 4.2), g2 = n3(vL * 15.), g3 = n3(vL * 46.);
          diffuseColor.rgb *= .56 + .56 * g1 + .26 * g2 + (g3 > .7 ? .24 : g3 < .28 ? -.22 : 0.);
          vec3 jag = (vec3(n3(vL * 9.), n3(vL * 9. + vec3(4.)), n3(vL * 9. + vec3(8.))) - .5) * .42 + (vec3(n3(vL * 27.), n3(vL * 27. + vec3(5.)), 0.) - .5) * .1;
          float vein = 1. - smoothstep(0., .02, abs(n3((vL + jag) * vec3(3.4, 1.7, 3.4) + vec3(7.)) - .5));
          diffuseColor.rgb *= 1. - vein * .5 * smoothstep(.56, .72, n3(vL * 1.9 + vec3(3.)));
          float damp = 1. - smoothstep(0., .8, vL.y + (g1 - .5) * .6);
          diffuseColor.rgb *= mix(vec3(1.), vec3(.36, .34, .30), damp); }`);
    };
    return clipG(m);
  };
  const group = new THREE.Group(), body = new THREE.Mesh(geo, stone(0xaab8cc)); group.add(body);
  // 角の欠けた石片（足元にころがる）
  const chip = new THREE.DodecahedronGeometry(1, 0), mat = stone(0x8b97ac);
  for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(chip, mat), side = i % 2 ? 1 : -1; m.position.set(side * (.3 + H(i + 61) * .34), .04 + H(i + 62) * .05, (H(i + 63) - .5) * .75); const k = .035 + H(i + 64) * .07; m.scale.set(k, k * .7, k * .85); m.rotation.set(H(i + 65) * 6, H(i + 66) * 6, 0); group.add(m); }
  const turn = new THREE.Group(); turn.add(group);   // 正面を相手へ、背をこちらへ
  turn.quaternion.setFromAxisAngle(V(0, 0, 1), Math.PI).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2));
  const root = new THREE.Group(); root.add(turn); root.visible = false; scene.add(root);
  return { root, lean: group };
}

/* ---------- サブオブジェクト：スコップ（原点＝刃先、+y＝柄の先、+z＝刃のくぼみ側） ---------- */
function shovel(scene) {
  const group = new THREE.Group(); scene.add(group); group.visible = false;
  const steel = clipG(new THREE.MeshStandardMaterial({ color: 0xc3ccd8, metalness: .88, roughness: .3, side: THREE.DoubleSide, emissive: 0x070b14 }));
  const dark = clipG(new THREE.MeshStandardMaterial({ color: 0x5d6470, metalness: .7, roughness: .42 }));
  const wood = clipG(new THREE.MeshStandardMaterial({ color: 0x6a4a31, metalness: .05, roughness: .66 }));
  const L = .66, wide = v => .29 * Math.pow(Math.sin(Math.min(1, v * 1.25) * Math.PI / 2), .85) * (1 - .06 * v);
  const dish = (u, v) => -(1 - u * u) * .085 * Math.sin(Math.min(1, v * 1.1) * Math.PI * .75 + .2);
  const blade = new THREE.PlaneGeometry(1, 1, 16, 16), p = blade.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, v = p.getY(i) + .5; p.setXYZ(i, u * wide(v) + (v < .001 ? 0 : 0), v * L, dish(u, v)); }
  blade.computeVertexNormals(); group.add(new THREE.Mesh(blade, steel));
  const edge = [];
  for (let i = 0; i <= 14; i++) { const v = 1 - i / 14; edge.push(V(-wide(v), v * L, dish(-1, v))); }
  for (let i = 1; i <= 14; i++) { const v = i / 14; edge.push(V(wide(v), v * L, dish(1, v))); }
  const tube = (pts, r, mat, seg_ = 40) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg_, r, 8, false), mat); group.add(m); return m; };
  tube(edge, .017, steel, 48);
  tube([V(-wide(1), L, dish(-1, 1)), V(0, L + .035, -.05), V(wide(1), L, dish(1, 1))], .026, dark, 16);
  tube([V(0, L * .38, dish(0, .38) + .012), V(0, L * .75, dish(0, .75) + .02), V(0, L + .08, -.03)], .028, steel, 14);
  const rod = (y0, y1, r0, r1, mat) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, y1 - y0, 14), mat); m.position.set(0, (y0 + y1) / 2, -.03); group.add(m); return m; };
  rod(L - .02, L + .22, .085, .066, dark); rod(L + .2, L + .93, .07, .069, wood); rod(L + .9, L + 1.02, .08, .076, dark);
  const y = L + 1.0;
  tube([V(0, y, -.03), V(-.14, y + .12, -.03), V(-.18, y + .26, -.03), V(-.13, y + .33, -.03), V(0, y + .335, -.03), V(.13, y + .33, -.03), V(.18, y + .26, -.03), V(.14, y + .12, -.03), V(0, y, -.03)], .045, dark, 48);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(.062, .062, .22, 14), wood); grip.rotation.z = Math.PI / 2; grip.position.set(0, y + .335, -.03); group.add(grip);
  group.scale.setScalar(SPADE);
  const fade = a => { for (const m of [steel, dark, wood]) { m.transparent = a < .99; m.opacity = a; } };
  return { group, L, fade };
}

/* ---------- 画面の部品：山札から並ぶモンスター ---------- */
function panel(B, pick) {
  const box = document.createElement('div'); box.id = 'burial-ui'; box.style.cssText = 'position:fixed;inset:0;pointer-events:none;display:none;perspective:900px';
  const style = document.createElement('style');
  style.textContent = '#burial-ui button .n{position:absolute;right:-3px;bottom:-5px;min-width:26px;padding:1px 6px 2px;border-radius:10px;background:rgba(24,10,44,.94);border:2px solid #c9b3ff;color:#fff;font-size:14px;font-weight:900;line-height:1.25;text-align:center;pointer-events:none;box-shadow:0 0 8px rgba(0,0,0,.6)}#burial-ui button{position:absolute;left:0;top:0;padding:0;border:0;background:transparent;min-height:0;border-radius:6px;transform-style:preserve-3d;touch-action:manipulation;cursor:pointer}'
    + '#burial-ui img{display:block;width:100%;height:100%;border-radius:6px;box-shadow:0 0 14px 3px rgba(190,220,255,.8),0 6px 14px rgba(0,0,0,.65)}'
    + '#burial-ui p{position:absolute;left:0;right:0;margin:0;text-align:center;color:#f2f7ff;font-weight:800;font-size:15px;text-shadow:0 0 6px #001440,0 2px 4px #000}'
    + '#burial-ui p small{display:block;font-weight:700;font-size:12px;color:#cfe0ff}';
  document.head.append(style); B.ui.append(box);
  const cards = B.monsters.map((m, i) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', m.name + 'を墓地へ送る'); const img = document.createElement('img'); img.src = m.face.toDataURL(); img.alt = ''; b.append(img); if (m.n > 1) { const n = document.createElement('span'); n.className = 'n'; n.textContent = '×' + m.n; n.setAttribute('aria-hidden', 'true'); b.append(n); } b.addEventListener('click', () => pick(i)); box.append(b); return b; });
  const say = document.createElement('p'); say.innerHTML = '墓地へ送るモンスターをタップ<small>デッキから1体</small>'; box.append(say);
  const set = (el, w, h, x, y, rz, ry, s, a) => {
    el.style.width = w + 'px'; el.style.height = h + 'px';
    el.style.transform = `translate3d(${x - w / 2}px,${y - h / 2}px,0) rotateZ(${rz}deg) rotateY(${ry}deg) scale(${s})`;
    el.style.opacity = a; el.style.visibility = a > .02 ? 'visible' : 'hidden';
  };
  return { box, cards, say, set };
}

/** ctx.burial：{ ui, monsters:[{code, name, face}], deck（山札の置き場）, grave（自分の墓地の置き場）, hand（自分の手札の要素）, arm(side)（手と腕を作る）, counts(left, sent, cast, i) } */
export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene } = st, B = ctx.burial;
  let ENV = false; const addOrig = scene.add.bind(scene); scene.add = (...os) => { for (const o of os) if (ENV || o.renderOrder < 0) o.traverse(c => (c.layers.enable(3), digi(c.material))); return addOrig(...os); };   // 背景・霧・光の粒など札以外の層は、普通の絵には描かず、点々の地図（層3）にだけ描く
  const ENVW = fn => (...a) => { ENV = true; try { return fn(...a); } finally { ENV = false; } };
  const board = at3d(ctx.board) || { x: 0, y: 0, w: 5.8, h: 7.6 };
  const bx = board.x, by = board.y, bw = board.w, bh = board.h;
  const cc = ctx.cast, to = cc ? cc.to : { x: bx, y: by - bh * .28, w: .7 };
  const R = .72, DEPTH = 1.8;
  const G = V(bx, by - 1.32, 0);                          // お墓の足元（画面で墓と穴の境目が盤の中心に来る位置）
  const O = V(bx, by + .6, 0);                            // 穴の中心（お墓の正面＝相手側。すぐ後ろ）
  const HEAP = [V(bx - 1.12, O.y - .08, 0), V(bx + 1.12, O.y - .08, 0)];

  const bg = ENVW(sky)(scene), plate = ENVW(ground)(scene); digi(bg.m.material, SKYK, .3); for (const m of [plate.mask, plate.veil, plate.full]) m.layers.set(3);
  const floor = ENVW(pools)(scene, 24, -1.5), dark = ENVW(pools)(scene, 16, -1.56, false), lift = ENVW(pools)(scene, 16, 3.05);
  const sheets = mist(scene, bw * 1.6, bh * .96, [[.035, .13, .36, 1, .44], [.085, .57, .54, 1.3, .27], [.15, .81, .76, 1.7, .15]]), near = fogs(scene, LIGHT ? 90 : 130, 3.2), thin = wisps(scene, LIGHT ? 64 : 84, 3.0);
  const motes = ENVW(softMotes)(scene, LIGHT ? 150 : 220, { order: 3.4 });
  const soil = clods(scene, LIGHT ? 520 : 700);
  const heaps = [mound(scene, 1.7), mound(scene, 4.2)], foot = mound(scene, 2.9);
  const hole = pit(scene, R, DEPTH), armSoil = mound(scene, 5.3), fill = filling(scene, R);
  const grave = cross(scene), spade = shovel(scene);
  const arm = B.arm ? B.arm('right') : null, reach = new THREE.Group(), crossAt = V(0, 0, 0);   // 地面から出る腕（右手。親指は刃の側から指の手前へ）
  if (arm) { arm.armLength?.(330); arm.set(0, 1); arm.scale.setScalar(HAND); reach.add(arm); reach.visible = false; scene.add(reach); }
  const lamp = new THREE.PointLight(0x8fc4ff, 0, 9, 1.5), back_ = new THREE.PointLight(0xbfd6ff, 0, 8, 1.4), rig = new THREE.Group(); rig.add(lamp, back_); scene.add(rig);
  const backTex = tex(cardBack());
  const make = face => { const holder = new THREE.Group(), card = makeCard(tex(face), backTex); holder.add(card); holder.visible = false; scene.add(holder); return { holder, card }; };
  const picks = B.monsters.map(m => make(m.face));
  for (const c of picks) c.holder.traverse(o => { if (o.isMesh) o.renderOrder = 3.1; });
  const castCard = cc ? make(cc.face) : null;
  if (B.foe && castCard) castCard.card.rotation.z = Math.PI; // 部品ごと半回転しているので、発動した札はこちらから読める向きに

  /* ---- 選ぶ ---- */
  // B.skipPick＝{card}：対戦で選び終えている時。扇が開いたらすぐ、選んだ札へ進む（選び直す場面・自動の指は無し）。B.onDone(i)＝人が選び終えた時に選んだ番号を返す（候補は全部・同じ名前もまとめない）
  const SKIP = !!B.skipPick, T1 = FAN + 650, SKW = HOLD - T1;
  const tb = t0 => (SKIP ? t0 + SKW * io(seg(t0, T1, T1 + 350)) : t0);
  const sel = { card: -1 };
  let cur = 0, onUi = () => {}, start = null, waitFrom = 0, idle = 0;
  const now = () => performance.now();
  const choosing = () => cur >= HOLD - 1 && cur <= HOLD + 1 && sel.card < 0;
  const ui = panel(B, i => { if (!choosing()) return; sel.card = i; B.onDone?.(i); start = null; onUi('pick'); ctx.redraw?.(); });

  let measured = null;
  const layoutFan = () => {
    // 手札は演出が始まると下へ動くので、飛ばした直後などは位置が変わる。0.12秒ごとに測り直し、ずれていたらなめらかに寄せる
    const old = measured && measured.W === innerWidth && measured.Hh === innerHeight ? measured : null;
    if (old && now() - old.at < 120) return old;
    const W = innerWidth, Hh = innerHeight, n = B.monsters.length, d = B.deck.getBoundingClientRect();
    const top = Math.min(Hh, ...[...B.hand.querySelectorAll(':scope > [data-uid]')].map(e => e.getBoundingClientRect().top));
    let cw = Math.min(88, (W - 28) / (n * 1.08)), ch = cw * 344 / 236, mid = W / 2, y = Math.min(Hh * .755, top - 80 - ch / 2);   // 低い画面でも案内が手札に重ならない高さ
    if (W > 860) { // 横長：手札が下に大きく出るので、案内ごと手札より上に置き、卓の中央に寄せる
      cw = Math.min(cw, 68, Math.max(48, (top - 100) * 236 / 344)); ch = cw * 344 / 236;
      y = top - 62 - ch / 2;
      // 墓と穴は盤の中央の小さな範囲なので、入る高さがあれば札と案内を穴より上に置いて隠さない
      const parent = bg.m.parent;
      if (parent && !B.foe) {
        parent.updateMatrixWorld(); ctx.camera.updateMatrixWorld();
        const rimTop = (1 - parent.localToWorld(V(O.x, O.y + R * 1.2, 0)).project(ctx.camera).y) / 2 * Hh;
        if (rimTop - 50 - ch >= 40) y = rimTop - 50 - ch / 2;
      }
      const half = n * cw * 1.08 / 2 + 8, b = ctx.board;
      mid = Math.min(W - half, Math.max(half, b.left + b.width / 2));
    }
    /* 候補が多い時（デッキのモンスターを全部並べる）：扇ではなく、画面に収まる格子（列と行を、札がいちばん大きくなるように選ぶ）。先輩 12-21「札が小さく下に散って見えない」 */
    let grid = null;
    if (n > 4) {
      const hTop = Math.min(Hh * .8, top - 14), y0 = W > 860 ? 96 : 92, availH = Math.max(120, hTop - y0 - 46), availW = (W > 860 ? Math.min(W - 40, ctx.board.width) : W - 16);
      let best = null;
      for (let cols = 1; cols <= n; cols++) { const rows = Math.ceil(n / cols), c = Math.min(100, availW / (cols * 1.06), availH / (rows * 1.06) * 236 / 344); if (!best || c > best.c) best = { cols, rows, c }; }
      cw = best.c; ch = cw * 344 / 236;
      const gh = best.rows * ch * 1.06, gy = y0 + (availH - gh) / 2;
      grid = { cols: best.cols, rows: best.rows, gy, sayY: gy + gh + 8 };
      mid = W > 860 ? Math.min(W - availW / 2, Math.max(availW / 2, ctx.board.left + ctx.board.width / 2)) : W / 2; y = gy + gh / 2;
    }
    const was = old && (B.foe ? old.Hh - old.y : old.y); // 相手が使った時は、上下を入れ替える前の高さと比べる
    if (old && Math.abs(y - was) > .5) y = was + (y - was) * .6;
    measured = { at: now(), W, Hh, cw, ch, y, mid, deck: { x: Math.min(W - 24, Math.max(24, d.left + d.width / 2)), y: d.top + d.height / 2 }, sayY: grid ? grid.sayY : null, slots: B.monsters.map((_, i) => { if (grid) { const row = Math.floor(i / grid.cols), inRow = row === grid.rows - 1 ? n - row * grid.cols : grid.cols, col = i - row * grid.cols; return { x: mid + (col - (inRow - 1) / 2) * cw * 1.06, y: grid.gy + (row + .5) * ch * 1.06, rz: 0, ry: 0 }; } const k = i - (n - 1) / 2; return { x: mid + k * cw * 1.08, y: y + k * k * 4, rz: k * 4, ry: -k * 6 }; }) };
    if (B.foe) { measured.y = measured.Hh - measured.y; if (measured.sayY != null) measured.sayY = measured.Hh - measured.sayY; for (const q of measured.slots) { q.y = measured.Hh - q.y; q.rz = -q.rz; } } // 相手が使った時：候補は相手側（上）に並べる
    return measured;
  };

  // 画面で並んでいた札の位置と大きさから、同じ見え方になる3Dの置き方を作る（瞬間移動に見せない）
  const startFrom = (i, bob) => {
    const L = layoutFan(), s = L.slots[i], cam = ctx.camera, parent = picks[i].holder.parent;
    parent.updateMatrixWorld(); cam.updateMatrixWorld();
    const eye = cam.getWorldPosition(new THREE.Vector3()), fwd = cam.getWorldDirection(new THREE.Vector3());
    const dir = new THREE.Vector3(s.x / innerWidth * 2 - 1, 1 - (s.y + bob) / innerHeight * 2, .5).unproject(cam).sub(eye).normalize();
    const dist = parent.localToWorld(O.clone()).sub(eye).dot(fwd) * .72;
    const focal = innerHeight / 2 / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * cam.zoom;
    const p = parent.worldToLocal(eye.clone().addScaledVector(dir, dist / dir.dot(fwd)));
    const lean = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, THREE.MathUtils.degToRad(s.ry), -THREE.MathUtils.degToRad(s.rz), 'ZYX'));   // 並んでいた時の傾きのまま
    const q = parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(cam.getWorldQuaternion(new THREE.Quaternion())).multiply(lean);
    return { i, W: innerWidth, p, q, s: L.cw * dist / (focal * CW) };
  };

  const depthAt = (v, out_ = new THREE.Vector3()) => out_.set(O.x, O.y, -v * DEPTH);

  /* ---- スコップの置き方 ---- */
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4();
  const pose = (tip, axis, normal) => { Y.set(...axis).normalize(); Z.set(...normal); Z.addScaledVector(Y, -Z.dot(Y)).normalize(); X.crossVectors(Y, Z); return { p: V(...tip), q: new THREE.Quaternion().setFromRotationMatrix(M.makeBasis(X, Y, Z)) }; };
  const SP = [bx + .86, G.y - .24];
  const STANDING = pose([SP[0], SP[1], -.12], [.22, -.16, .96], [-.3, -.95, -.1]);
  const side = k => k ? -1 : 1;   // すくう順：右（刺さっていた側）→ 左
  const dig = k => { const s = side(k), h = HEAP[s < 0 ? 0 : 1]; return {
    reach: pose([h.x - s * .04, h.y + .01, .28], [s * .55, -.2, .81], [-s * .75, .2, .6]),
    bite: pose([h.x - s * .14, h.y + .03, .03], [s * .66, -.22, .55], [-s * .6, .25, .76]),
    carry: pose([O.x + s * .42, O.y - .1, .92], [s * .82, -.2, .52], [-s * .45, .2, .87]),
    pour: pose([O.x + s * .2, O.y - .08, .84], [s * .9, -.2, .38], [-s * .5, -.1, -.86]),
  }; };
  const DIGS = [0, 1].map(dig);
  const HIGH = pose([SP[0] - .02, SP[1] + .06, .62], [.34, -.2, .92], [-.25, -.97, -.1]);
  // 握った形は相手から見てカードの絵の通り：埋めた穴の所から腕が出て、指は相手を向く（こちらには手の甲）。相手から見て持ち手が左、刃が右下
  const W = V(O.x + .08, O.y - .1, .98), along = V(-1, 0, -.2).normalize(), lean = V(0, -.26, 1).normalize();
  const upArm = lean.clone().addScaledVector(along, -lean.dot(along)).normalize(), palm = V(0, 0, 0).crossVectors(along, upArm).normalize();
  const ROOT = V(W.x + .02, O.y + .08, 0);   // 腕が地面を破って出る所
  const HELDPOSE = pose([0, 0, 0], [-along.x, -along.y, -along.z], [0, .22, .975]);   // 刃の面は上向き（どちらから見ても幅が分かる）
  HELDPOSE.p.copy(W).sub(V(0, 1.22, -.03).multiplyScalar(SPADE).applyQuaternion(HELDPOSE.q));
  const WAIT = { p: HELDPOSE.p.clone().add(V(0, 0, .26)), q: HELDPOSE.q };   // 腕が出るまで少し上で待つ
  // 手の置き方：手の中の握る軸（小指側→人差し指側）を、スコップの柄（持ち手→刃）に合わせる
  const gx = V(.98, .18, 0).normalize(), gz = V(0, 0, 1), gu = V(0, 0, 0).crossVectors(gz, gx);
  const handQ = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(along, upArm, palm).multiply(new THREE.Matrix4().makeBasis(gx, gu, gz).transpose()));
  const handP = W.clone().sub(V(-11, 17.5, 25.5).multiplyScalar(HAND).applyQuaternion(handQ));
  const mix = (a, b, k, lift = 0) => { spade.group.position.lerpVectors(a.p, b.p, k); spade.group.position.z += Math.sin(k * Math.PI) * lift; spade.group.quaternion.slerpQuaternions(a.q, b.q, k); };
  const setSpade = t => {
    if (t < LIFT) { mix(STANDING, STANDING, 0); return; }
    if (t < SCOOP) { if (t < SCOOP - 260) mix(STANDING, HIGH, ease(seg(t, LIFT, SCOOP - 260))); else mix(HIGH, DIGS[0].reach, ease(seg(t, SCOOP - 260, SCOOP)), .1); return; }
    if (t < FILLED - 200) {
      const k = Math.min(1, Math.floor((t - SCOOP) / EACH)), u = (t - SCOOP - k * EACH) / EACH, D = DIGS[k];
      if (u < .18) mix(D.reach, D.bite, inn(u / .18));
      else if (u < .52) mix(D.bite, D.carry, ease((u - .18) / .34), .18);
      else if (u < .72) mix(D.carry, D.pour, ease((u - .52) / .2));
      else mix(D.pour, DIGS[1].reach, ease((u - .72) / .28), .25);
      return;
    }
    // 2回目をかけ終えたら、持ち手を右へ回して、穴の上で待つ
    if (t < REACH - 80) mix(DIGS[1].pour, WAIT, ease(seg(t, FILLED - 200, BURST + 280)), .7);
    else if (t < HELD) mix(WAIT, HELDPOSE, ease(seg(t, REACH - 80, REACH + 160))); else mix(HELDPOSE, HELDPOSE, 0);
  };

  /* ---- 描く ---- */
  const A = V(0, 0, 0), Qa = new THREE.Quaternion(), Qb = new THREE.Quaternion(), AX = V(1, 0, 0), AZ = V(0, 0, 1);
  const choosingLight = t => ease(seg(t, HOLD - 600, HOLD)) * (1 - ease(seg(t, HOLD + 60, HOLD + 560)));
  const WHITE = [.70, .78, .92], PALE = [.52, .62, .82], COLD = [.20, .45, 1.15];
  // 札の動き（t の関数なので、煙の尾も同じ式で後ろをたどれる）：穴の上で裏を見せて、回らずに重力で落ちる
  const HOVER = V(O.x, O.y + .14, 1.3), AY = V(0, 1, 0), Qc = new THREE.Quaternion();
  const cardAt = (t, from, out_) => {
    const u1 = ease(seg(t, HOLD + 40, DIVE - 130)), tau = Math.max(0, t - DIVE) / 1000;
    out_.p.lerpVectors(from.p, HOVER, u1); out_.p.z += Math.sin(u1 * Math.PI) * .3 - 7.2 * tau * tau;
    out_.q.slerpQuaternions(from.q, Qa.setFromAxisAngle(AX, .66), u1).multiply(Qc.setFromAxisAngle(AY, Math.PI * ease(seg(u1, .05, .68))));   // 運ぶ間に裏返し、あとは向きを変えない
    out_.s = lerp(from.s, .76, u1);
    const deep = Math.max(0, -out_.p.z);
    out_.dark = 1 - .95 * ease(seg(deep, .2, 1.3)); out_.a = 1 - seg(deep, 1.1, 1.5);
    return out_;
  };
  const cp = { p: V(0, 0, 0), q: new THREE.Quaternion(), s: 1, dark: 1, a: 1 }, tr = { p: V(0, 0, 0), q: new THREE.Quaternion(), s: 1, dark: 1, a: 1 };

  const draw = t0 => {
    const t = tb(t0);
    cur = t;
    if (t >= HOLD - 1 && t <= HOLD + 1 && sel.card < 0) { if (!waitFrom) waitFrom = now(); idle = (now() - waitFrom) / 1000; }
    else if (t < HOLD - 1) { waitFrom = 0; idle = 0; }
    const clock = Math.max(0, t) / 1000 + idle;
    if (SKIP && sel.card < 0 && t >= HOLD - 1) sel.card = B.skipPick.card;   // 選び終えている：すぐ選んだ札へ
    const chosen = sel.card >= 0 ? sel.card : t > HOLD + 1 ? (SKIP ? B.skipPick.card : Math.min(1, B.monsters.length - 1)) : -1;
    const dim = ease(seg(t0, 0, 620)), done = ease(seg(t, SINK + 350, END - 120)), air = dim * (1 - done); globalThis.__fxAmt = air;
    let shake = 0;
    const read = choosingLight(t);

    // メイン背景：紺色の空気（盤の外も端まで）と、盤の札も染める薄い膜
    bg.u.alpha.value = .985 * air; bg.u.time.value = clock; bg.m.visible = air > .002; bg.m.position.set(bx, by, 0);

    floor.begin(); dark.begin(); lift.begin(); near.begin(clock); thin.begin(clock); motes.begin(); soil.begin();

    // 穴の開き具合・埋まり具合
    const open = ease(seg(t, OPEN, OPENED));
    const pours = [0, 1].map(k => SCOOP + k * EACH + EACH * .6);
    const filled = .5 * ease(seg(t, pours[0] + 100, pours[0] + 460)) + .5 * ease(seg(t, pours[1] + 100, pours[1] + 460));
    const closed = filled >= .999;
    const rad = R * Math.max(.0008, open);
    const showHole = open > .001 && !closed;
    plate.mask.visible = true; plate.mask.position.set(O.x, O.y, 0); plate.mask.scale.set(closed ? .0008 : rad, closed ? .0008 : rad, 1);
    const whole = ease(seg(t, SINK, SINK + 800));
    plate.veil.visible = air * (1 - whole) > .004; plate.veil.position.set(O.x, O.y, .045); plate.veil.scale.set(rad, rad, 1); plate.veil.material.opacity = .6 * air * (1 - whole) * (1 - .66 * read);
    plate.full.visible = air * whole > .004; plate.full.position.set(bx, by, .045); plate.full.material.opacity = .6 * air * whole;
    hole.wall.visible = showHole; hole.u.rad.value = rad; hole.u.at.value.set(O.x, O.y, 0);
    // 埋める土の面
    const level = lerp(.5, 0, filled), flat = ease(seg(t, SINK + 40, SINK + SNK - 60));
    fill.m.visible = filled > .004 && t < SINK + SNK + 20;
    if (fill.m.visible) {
      depthAt(level, A); fill.u.at.value.set(A.x, A.y, closed ? .012 - flat * .8 : A.z);
      fill.u.rad.value = rad * (1 - .16 * level) * (closed ? 1.03 : 1.0);
      // 埋めきった土が、腕の出る直前にぐっと盛り上がる
      const bulge = Math.exp(-(((t - BURST + 60) / 110) ** 2));
      fill.u.heap.value = ease(seg(filled, .72, 1)) * .27 + bulge * .2;
    }

    // 穴の中にたまった土の粒（1回目で半分、2回目で口まで）
    if (filled > .02 && t < SINK + 600) {
      depthAt(level, A);
      const rr = rad * (1 - .16 * level), down = ease(seg(t, SINK + 40, SINK + SNK - 60));
      for (let n = 0; n < 70; n++) { const a = n * 2.39996, r = Math.sqrt((n + .5) / 70) * rr * .94; soil.put(A.x + Math.cos(a) * r, A.y + Math.sin(a) * r, (closed ? .02 + (1 - r / rr) * .08 : A.z + .03) - down * .3, (.022 + H(n + 221) ** 2 * .05) * Math.min(1, filled * 4), n * 1.7); }
    }
    // 穴の縁の土くれと、奥からのぼる冷たい光
    if (open > .001) {
      for (let n = 0; n < 96; n++) {
        const a = n / 96 * 6.2832 + H(n + 11) * .12, r = rimOf(a) * rad * (1.02 + H(n + 12) ** 2 * .2);
        soil.put(O.x + Math.cos(a) * r, O.y + Math.sin(a) * r, .02 + H(n + 13) * .045 - flat * .16, (.032 + H(n + 14) ** 2 * .062) * open * (1 - flat), n * 1.37);
      }
      const glow = open * (1 - filled) * (1 + .25 * Math.sin(clock * 3.1));
      floor.put(O.x, O.y, .05, R * 1.9, R * 1.9, COLD, glow * .2);
      dark.put(O.x, O.y + .05, .03, R * 1.65, R * 1.65, [.001, .002, .008], open * .65 * (1 - flat));
    }
    // 穴の底から、ゆっくり上がる冷たい光の粒
    if (showHole) for (let n = 0; n < 26; n++) {
      const u = (H(n + 21) + clock * (.1 + H(n + 22) * .12)) % 1;
      motes.put(O.x + (H(n + 23) - .5) * R * 1.2, O.y + (H(n + 24) - .35) * R * .9, -DEPTH * .45 + u * (DEPTH * .45 + .45), .01 + H(n + 25) ** 2 * .028, [.5, .85, 1.7], open * (1 - filled) * Math.sin(u * Math.PI) * .7);
    }

    // 掘られた土：穴が開く時に左右へ放り出されて山になり、すくうたびに減る
    const taken = [seg(t, SCOOP + EACH * 1.18, SCOOP + EACH * 1.4) * .9, seg(t, SCOOP + EACH * .18, SCOOP + EACH * .4) * .9];   // [左の山, 右の山]
    const piled = ease(seg(t, OPEN + 220, OPENED + 120));
    HEAP.forEach((h, i) => {
      const k = piled * (1 - taken[i]), m = heaps[i];
      m.visible = k > .02 && t < SINK + SNK; if (!m.visible) return;
      const s = .42 + .58 * k;
      m.position.set(h.x, h.y, -flat * .5); m.scale.set(.32 * s, .27 * s, .36 * k);
      dark.put(h.x, h.y - .02, .028, .52 * s, .42 * s, [.002, .003, .008], .7 * piled * (1 - flat));
      for (let n = 0; n < 26; n++) {
        const a = H(n + 41 + i * 90) * 6.2832, r = Math.sqrt(H(n + 42 + i * 90)) * 1.12, q = Math.max(0, 1 - r * r);
        soil.put(h.x + Math.cos(a) * r * .32 * s, h.y + Math.sin(a) * r * .27 * s, q * .24 * k * 1.05 + .012 - flat * .3, (.018 + H(n + 43 + i) ** 2 * .042) * piled * (1 - flat), n * 2.1 + i);
      }
    });
    // 穴が開く瞬間に飛ぶ土
    for (let n = 0; n < 60; n++) {
      const d = H(n + 51) * 360, u = seg(t, OPEN + d, OPEN + d + 440 + H(n + 52) * 160); if (u <= 0 || u >= 1) continue;
      const h = HEAP[n % 2], a = H(n + 53) * 6.2832, r0 = R * .35 * H(n + 54);
      soil.put(lerp(O.x + Math.cos(a) * r0, h.x + (H(n + 55) - .5) * .48, u), lerp(O.y + Math.sin(a) * r0, h.y + (H(n + 56) - .5) * .42, u), Math.sin(u * Math.PI) * (.35 + H(n + 57) * .6) + .02, .02 + H(n + 58) ** 2 * .05, n + u * 9);
    }

    // メインオブジェクト：お墓が地面から迫り上がり、最後はもぐる
    scene.updateMatrixWorld(true); ctx.camera.updateMatrixWorld(); GV.value.copy(scene.matrixWorld).invert().multiply(ctx.camera.matrixWorld);
    const rise = out(seg(t, RISE, UP)), sink = ease(seg(t, SINK, SINK + SNK));
    grave.root.visible = t > RISE && sink < 1;
    const tremble = (rise < 1 && rise > 0 ? 1 - rise : 0) + Math.sin(sink * Math.PI) * .8;
    grave.root.position.set(G.x + Math.sin(t / 21) * .02 * tremble, G.y + Math.cos(t / 27) * .01 * tremble, -1.9 * (1 - rise) - 2.1 * sink);
    grave.lean.rotation.set(-.24, 0, .035); grave.root.scale.setScalar(CROSS);
    foot.visible = rise > .05 && sink < .98; foot.position.set(G.x, G.y, -.012 - sink * .2); foot.scale.set(.36 * Math.min(1, rise * 1.4), .27 * Math.min(1, rise * 1.4), .1);
    if (grave.root.visible) {
      dark.put(G.x + .05, G.y + .06, .032, .74, .5, [.001, .002, .008], rise * (1 - sink) * .8);
      for (let n = 0; n < 34; n++) {
        const a = H(n + 71) * 6.2832, r = .17 + H(n + 72) * .28, hop = Math.max(0, Math.sin(t / (55 + H(n + 73) * 50) + n)) * tremble;
        soil.put(G.x + Math.cos(a) * r * 1.15, G.y + Math.sin(a) * r * .72, .018 + hop * .12 + Math.max(0, .3 - r) * .16 - sink * .09, (.017 + H(n + 74) ** 2 * .045) * Math.min(1, rise * 3) * (1 - seg(sink, .7, 1)), n * 1.9 + hop);
      }
    }
    if (t > RISE && t < UP + 200) shake = Math.max(shake, .016 * (1 - seg(t, UP - 200, UP + 200)));
    if (t > SINK && t < SINK + SNK) shake = Math.max(shake, .011 * Math.sin(sink * Math.PI));

    // スコップ：落ちてきて刺さる → 浮かんで2回すくう → 横になって腕に握られる → 一緒に沈む
    const drop = inn(seg(t, STAB - 300, STAB)), wob = t > STAB && t < STAB + 480 ? Math.sin((t - STAB) / 38) * (1 - seg(t, STAB, STAB + 480)) : 0;
    const grip = ease(seg(t, REACH - 40, HELD - 60)), emerge = seg(t, BURST, REACH), gone = -2.1 * sink;
    const clench = Math.exp(-(((t - (HELD - 70)) / 80) ** 2));   // 握った瞬間の小さな反動
    const hover = (t > HELD ? Math.sin((t - HELD) / 260) * .014 * Math.min(1, (t - HELD) / 300) : 0) - clench * .045;
    spade.group.visible = t > STAB - 300 && sink < 1;
    if (spade.group.visible) {
      setSpade(t);
      spade.fade(ease(seg(t, STAB - 300, STAB - 90)));
      if (t < STAB) spade.group.position.z += (1 - drop) * 1.5;
      if (wob) spade.group.quaternion.premultiply(Qa.setFromAxisAngle(AX, wob * .055));
      spade.group.position.z += gone + hover;
      if (t < LIFT) { const near_ = Math.max(0, 1 - Math.abs(spade.group.position.z) * 1.8); dark.put(SP[0], SP[1], .035, .28, .2, [.001, .002, .008], near_ * .8);
        for (let n = 0; n < 12; n++) { const a = H(n + 81) * 6.2832, r = .06 + H(n + 82) * .13; soil.put(SP[0] + Math.cos(a) * r, SP[1] + Math.sin(a) * r * .75, .015, (.013 + H(n + 83) ** 2 * .033) * seg(t, STAB - 40, STAB + 90), n * 2.7); } }
      else if (t < BURST) floor.put(spade.group.position.x, spade.group.position.y, .06, .36, .27, COLD, .22);
    }
    if (arm) {
      reach.visible = t > BURST - 20 && sink < 1; if (!reach.visible) arm.ground.on.value = 0;
      if (reach.visible) {
        const k = emerge - 1, back = 1 + k * k * (2.4 * k + 1.4);   // 勢いよく出て、少し行き過ぎて戻る
        reach.position.copy(handP); reach.position.z += -1.75 * (1 - back) + gone + hover;
        reach.position.x += Math.sin(t / 34) * .018 * (1 - emerge);
        reach.quaternion.copy(handQ).premultiply(Qa.setFromAxisAngle(AZ, (1 - emerge) * .5));
        const open_ = [.3, .12, .16, .22, .3], shut = [1.5, 1.3, 1.31, 1.32, 1.33];
        { const g = arm.ground; scene.updateMatrixWorld(true); ctx.camera.updateMatrixWorld(); g.m.value.copy(scene.matrixWorld).invert().multiply(ctx.camera.matrixWorld); g.z.value = .02; g.on.value = 1; reach.updateMatrixWorld(true);
          /* 腕が地面を貫く所（腕の向きをたどって地面の高さと交わる点）：そこに土の盛り上がりを置く */
          const dir = V(0, -1, 0).applyQuaternion(reach.quaternion); const tt = dir.z < -.05 ? Math.max(0, (reach.position.z - .02) / -dir.z) : 0; crossAt.copy(reach.position).addScaledVector(dir, tt); crossAt.z = 0; }
        arm.pose({ curl: open_.map((v, i) => lerp(v, shut[i], grip) + clench * .05), spread: (1 - grip) * .9, thumbIn: lerp(0, .62, grip) });
      }
    }
    // 刺さる瞬間・腕が飛び出す瞬間の土と煙
    for (const [at, px, py, power, many] of [[STAB, SP[0], SP[1], .6, 14], [BURST, ROOT.x, ROOT.y, 1.15, 40]]) {
      const u = seg(t, at, at + 520); if (u <= 0 || u >= 1) continue;
      for (let n = 0; n < many; n++) { const a = H(n + 91) * 6.2832, r = .09 + out(u) * (.2 + H(n + 92) * .34) * power; soil.put(px + Math.cos(a) * r, py + Math.sin(a) * r * .75, Math.sin(u * Math.PI) * (.1 + H(n + 93) * .42) * power + .012, (.012 + H(n + 94) * .034) * (1 - u * .4), n + u * 6); }
      for (let n = 0; n < 9; n++) { const a = n * .7 + H(n + 95), r = .12 + out(u) * .46 * power; near.put(px + Math.cos(a) * r, py + Math.sin(a) * r * .7, .06, .4 + u * .55, .08, (H(n + 97) - .5) * .8, PALE, (1 - u) * .45 * Math.min(1, power), H(n + 96) * 5, .45); }
      shake = Math.max(shake, .024 * power * (1 - seg(t, at, at + 180)));
    }
    // 腕の根元：地面が割れて、土が盛り上がる
    const broke = arm ? out(seg(t, BURST - 90, BURST + 160)) * (1 - ease(seg(t, SINK + 500, SINK + 950))) : 0;
    armSoil.visible = broke > .02;
    if (armSoil.visible) {
      armSoil.position.set(crossAt.x, crossAt.y, -.04); armSoil.scale.set(.52 * broke, .44 * broke, .2 * broke);
      dark.put(ROOT.x, ROOT.y, .035, .55, .42, [.001, .002, .008], broke * .75);
      for (let n = 0; n < 34; n++) { const a = H(n + 201) * 6.2832, r = .2 + H(n + 202) * .2; soil.put(ROOT.x + Math.cos(a) * r, ROOT.y + Math.sin(a) * r * .75, .02 + H(n + 203) * .06, (.02 + H(n + 204) ** 2 * .056) * broke, n * 1.6); }
    }
    // 握った瞬間の冷たいきらめき
    const shine = seg(t, HELD - 120, HELD + 380);
    if (shine > 0 && shine < 1) for (let n = 0; n < 14; n++) { const a = H(n + 211) * 6.2832, r = .12 + out(shine) * (.2 + H(n + 212) * .3); motes.put(W.x + Math.cos(a) * r, W.y - .12, W.z + Math.sin(a) * r * .75, .01 + H(n + 213) ** 2 * .022, [1.5, 1.8, 2.4], (1 - shine) * Math.min(1, shine * 6)); }
    // すくった土：刃に載せて運び、穴へ落とす
    for (let k = 0; k < 2; k++) {
      const t0 = SCOOP + k * EACH + EACH * .18, tp = pours[k];
      if (t < t0 || t > tp + 700) continue;
      const D = DIGS[k], s = side(k);
      for (let n = 0; n < 90; n++) {
        const lx = (H(n + k * 60 + 101) - .5) * .42, ly = .08 + H(n + k * 60 + 102) * .46, lz = .01 + H(n + k * 60 + 103) * .13 * (1 - Math.abs(lx) * 2), size = .036 + H(n + k * 60 + 104) ** 2 * .078;
        const go = tp - 40 + H(n + k * 60 + 105) * 240;
        if (t < go) { A.set(lx, ly, lz).multiplyScalar(SPADE).applyQuaternion(spade.group.quaternion).add(spade.group.position); soil.put(A.x, A.y, A.z, size, n + k); }
        else {
          const u = seg(t, go, go + 420); if (u >= 1) continue;
          A.set(lx, ly, lz).multiplyScalar(SPADE).applyQuaternion(D.pour.q).add(D.pour.p);
          const tx = O.x + (H(n + 106) - .5) * R * 1.1, ty = O.y + (H(n + 107) - .5) * R * .9, tz = -DEPTH * lerp(.62, 0, Math.min(1, filled + .2));
          soil.put(lerp(A.x, tx, out(u)), lerp(A.y, ty, out(u)), lerp(A.z, tz, u * u) + Math.sin(u * Math.PI) * .1, size * (1 - .15 * u), n + k + u * 7);
        }
      }
      const puff = seg(t, tp + 200, tp + 620);
      if (puff > 0 && puff < 1) for (let n = 0; n < 8; n++) { const a = n * .8 + s, r = R * (.2 + puff * .75); near.put(O.x + Math.cos(a) * r, O.y + Math.sin(a) * r * .8, .06, .4 + puff * .5, .08, a, PALE, (1 - puff) * Math.min(1, puff * 6) * .45, H(n + 111) * 5, .45); }
    }

    // 背景エフェクト：地面を這う霧（左右の画面の外から流れ込み、穴の口では途切れる）
    const clear = ease(seg(t, SINK + 250, END - 150)), fogIn = ease(seg(t, 40, 500)) * (1 - clear);
    for (const l of sheets) {
      l.m.visible = fogIn > .004; l.m.position.x = bx; l.m.position.y = by + .15;
      l.u.time.value = clock; l.u.alpha.value = fogIn * l.strength * (1 - .45 * read); l.u.come.value = out(seg(t, 0, 1500)) * (1 - clear * .5);
      l.u.hole.value.set(O.x - bx, O.y - by - .15, R); l.u.gap.value = open * (1 - ease(seg(filled, .6, 1)));
      const thrust = seg(t, BURST - 30, BURST + 760);
      l.u.push.value.set(ROOT.x - bx, ROOT.y - by - .15, .35 + out(thrust) * 1.5); l.u.shove.value = arm ? Math.min(1, thrust * 6) * (1 - ease(seg(thrust, .45, 1))) : 0;
    }
    // 地面の霧の中の、細い煙の筋：左右の外から中央へ這い寄る
    const across = LIGHT ? 18 : 26;
    if (fogIn > .004) for (let n = 0; n < across; n++) {
      const q = n % 2 ? 1 : -1, u = (H(n + 301) + clock * (.045 + H(n + 302) * .05)) % 1;
      const x = bx + q * bw * (.7 - u * .56), y = by + (H(n + 303) - .5) * bh * .78, near_ = Math.hypot(x - O.x, (y - O.y) * 1.3);
      const off = 1 - open * (1 - ease(seg(filled, .6, 1))) * (1 - ease(seg(near_, R * 1.1, R * 2)));   // 穴の上は渡らない
      thin.put(x, y, .05 + H(n + 304) * .09, .9 + H(n + 305) * 1.1, .022 + H(n + 306) * .026, (H(n + 307) - .5) * .42 - q * (y - by) * .06, PALE, fogIn * Math.sin(u * Math.PI) * .62 * off * (1 - .5 * read), H(n + 308) * 7);
    }
    // 腕が出る瞬間：根元の霧の筋が左右へ押し出される
    const push_ = seg(t, BURST - 30, BURST + 900);
    if (arm && push_ > 0 && push_ < 1) for (let n = 0; n < 18; n++) {
      const q = n % 2 ? 1 : -1, go = out(push_), x = ROOT.x + q * (.2 + go * (.65 + H(n + 321) * 1.05)), y = ROOT.y + (H(n + 322) - .5) * (.5 + go * .9);
      thin.put(x, y, .06 + H(n + 323) * .12 + Math.sin(push_ * Math.PI) * .08, .45 + go * .75, .035 + H(n + 324) * .035, (H(n + 325) - .5) * .5 + q * (y - ROOT.y) * .45, PALE, (1 - push_) * Math.min(1, push_ * 9) * .7, H(n + 326) * 7);
    }
    // お墓の周りの霧と冷たい光
    const around = ease(seg(t, RISE + 200, UP + 500)) * (1 - ease(seg(t, SINK + 200, SINK + 1200)));
    if (around > .004) {
      floor.put(G.x, G.y + .06, .055, 1.05, .72, COLD, around * .34);
      for (let n = 0; n < 14; n++) {
        const q = n % 2 ? 1 : -1, u = (H(n + 331) + clock * (.16 + H(n + 332) * .14)) % 1, out_ = ease(u);
        const x = G.x + q * (.12 + out_ * (.55 + H(n + 333) * .55)), y = G.y + (H(n + 334) - .5) * .5 - out_ * .12;
        thin.put(x, y, .045 + (1 - u) * (.1 + H(n + 335) * .12), .42 + u * .6, .03 + H(n + 336) * .03, (H(n + 337) - .5) * .35 - q * u * .22, [.5, .72, 1.15], around * Math.sin(u * Math.PI) * .78, H(n + 338) * 7);
      }
      lift.put(G.x, G.y + .2, .7, .5, .5, COLD, around * (.09 + .025 * Math.sin(clock * 2.4)) * (1 - .6 * grip));
      for (let n = 0; n < 22; n++) { const u = (H(n + 151) + clock * (.12 + H(n + 152) * .16)) % 1; motes.put(G.x + (H(n + 153) - .5) * 1.3 + Math.sin(clock + n) * .04, G.y + (H(n + 154) - .5) * .56, .05 + u * 1.5, .011 + H(n + 155) ** 2 * .027, [1.1, 1.5, 2.2], around * Math.sin(u * Math.PI) * .75); }
    }
    // 灯り：穴の青い光 → 腕が出てからは、手の形が分かる温かめの光をこちら側の左上から
    const warm = ease(seg(t, BURST, BURST + 300));
    lamp.color.setRGB(lerp(.27, 1, warm), lerp(.55, .86, warm), lerp(1, .74, warm));
    lamp.intensity = air * lerp(open * (1 - filled * .75) * 5.5, 2.4, warm) * (1 - sink); lamp.position.set(lerp(O.x, W.x - .8, warm), lerp(O.y - .3, W.y - 1, warm), lerp(.45, W.z + .7, warm));
    back_.intensity = around * 6; back_.position.set(G.x - 1.2, G.y - .8, 1.7);

    // 並ぶ札
    const showing = t >= FAN && t < HOLD + 420;
    ui.box.style.display = showing ? '' : 'none';
    if (showing) {
      const L = layoutFan();
      const waiting = t >= HOLD - 1 && t <= HOLD + 1 && sel.card < 0;
      cardDiamonds(ui.cards, waiting);   // 選べる札の上にダイヤ（札の子。札と一緒に傾く）
      ui.cards.forEach((b, i) => {
        const st = Math.min(100, 280 / Math.max(1, ui.cards.length - 1)), s = L.slots[i], p = ease(seg(t, FAN + i * st, FAN + i * st + 600));   // 候補が多くても、選ぶ待ちの時刻（HOLD）までに全部並び終える
        let x = lerp(L.deck.x, s.x, p), y = lerp(L.deck.y, s.y, p) - Math.sin(p * Math.PI) * 55 + Math.sin(clock * 1.7 + i * 1.4) * 3 * p, rz = s.rz * p, ry = s.ry * p - 110 * (1 - p), sc = lerp(.25, 1, p), a = Math.min(1, p * 3);
        if (chosen >= 0) {
          const k = ease(seg(t, HOLD, HOLD + 400));   // 選ばなかった札は山札へ戻っていく
          if (i === chosen) { if (t > HOLD + 1) a = 0; }   // 同じ場所・大きさの3Dの札に持ち替える
          else { x = lerp(x, L.deck.x, k); y = lerp(y, L.deck.y, k); sc = lerp(sc, .2, k); ry = lerp(ry, -100, k); a = 1 - seg(k, .5, 1); }
        }
        b.style.pointerEvents = waiting ? 'auto' : 'none';
        ui.set(b, L.cw, L.ch, x, y, rz, ry, sc, a);
      });
      ui.say.style.top = (L.sayY ?? (L.y + L.ch / 2 + 16)) + 'px'; ui.say.style.transform = `translateX(${L.mid - L.W / 2}px)`; ui.say.style.opacity = waiting ? ease(seg(t, HOLD - 450, HOLD)) : 0;
    }

    // 選んだ札：白い煙をまとって穴の上へ → 渦を巻いて吸い込まれる
    for (const c of picks) c.holder.visible = false;
    if (chosen >= 0 && t > HOLD + 1 && t < GONE + 700) {
      if (!start || start.i !== chosen || start.W !== innerWidth) start = startFrom(chosen, Math.sin(clock * 1.7 + chosen * 1.4) * 3);
      const c = picks[chosen];
      if (t < GONE) {
        cardAt(t, start, cp);
        c.holder.visible = true; c.holder.position.copy(cp.p); c.holder.quaternion.copy(cp.q); c.card.scale.setScalar(cp.s); c.card.opacity(cp.a);
        for (const m of c.card.children) m.material.color.setRGB(cp.dark, cp.dark, lerp(cp.dark, 1, .12));
        c.card.children[0].material.color.set(0xcdbb92).multiplyScalar(cp.dark);
        if (cp.p.z > .1) floor.put(cp.p.x, cp.p.y, .07, .55, .48, [.55, .7, 1.1], .35 * cp.dark);
      }
      for (let n = 0; n < 16; n++) {   // 落ちる札が上に引く、細い煙の筋
        const age = 20 + n * 26, tb = t - age; if (tb < HOLD + 120 || tb >= GONE) continue;
        cardAt(tb, start, tr);
        const u = n / 16;
        near.put(tr.p.x + (H(n + 161) - .5) * tr.s * .9, tr.p.y + (H(n + 162) - .5) * .12, tr.p.z + .12, .13 + u * .1, .42 + u * .4, H(n + 163) * 3, WHITE, (1 - u) * .24 * Math.max(.25, tr.dark), H(n + 164) * 6);
      }
      for (let n = 0; n < 12; n++) {   // 左右の地面から穴の中へ這い込む、横に長い煙
        const go = DIVE - 320 + H(n + 165) * 420, u = seg(t, go, go + 760); if (u <= 0 || u >= 1) continue;
        const q = n % 2 ? 1 : -1, x = q * R * lerp(1.7 + H(n + 166) * .7, .35, ease(u)), y = (H(n + 168) - .5) * R * 1.5 * (1 - u * .5);
        near.put(O.x + x, O.y + y, .065, .85 - u * .35, .075, (H(n + 169) - .5) * .7 - q * y * .5, WHITE, Math.sin(u * Math.PI) * .34, H(n + 167) * 6, .32);
      }
      for (let n = 0; n < 12; n++) { const age = n * 40, tb = t - age; if (tb < HOLD + 120 || tb >= GONE) continue; cardAt(tb, start, tr); const a = H(n + 171) * 6.2832; motes.put(tr.p.x + Math.cos(a) * tr.s * .5, tr.p.y + Math.sin(a) * tr.s * .4, tr.p.z + (H(n + 172) - .5) * tr.s, .012 + H(n + 173) * .022, [1.3, 1.55, 2.1], (1 - n / 12) * tr.dark * .7); }
      // 落ちきった瞬間：穴の口から煙があふれて、地面を這って広がる
      const gulp = seg(t, GONE - 90, GONE + 720);
      if (gulp > 0 && gulp < 1) for (let n = 0; n < 16; n++) {
        const q = n % 2 ? 1 : -1, x = q * R * (.45 + H(n + 180) * .6 + out(gulp) * (.4 + H(n + 181) * .8)), y = (H(n + 182) - .55) * R * 1.9;
        near.put(O.x + x, O.y + y, .065, .6 + gulp * .65, .08, (H(n + 184) - .5) * .6, WHITE, (1 - gulp) * Math.min(1, gulp * 7) * .4, H(n + 183) * 5, .38);
      }
      if (t > GONE - 60 && t < GONE + 220) shake = Math.max(shake, .022 * (1 - seg(t, GONE, GONE + 220)));
    } else if (t <= HOLD + 1) start = null;

    // 墓地へ届いた合図：自分の墓地の上に白い煙がひと息たつ
    const pr = at3d(B.grave.getBoundingClientRect());
    for (const at of STAY() ? [GONE] : [GONE, CAST + 880]) {
      const u = seg(t, at, at + 620); if (u <= 0 || u >= 1 || !pr || !cc) continue;
      const g = cc.gy;
      for (let n = 0; n < 12; n++) { const a = n * 2.39996, r = g.w * (.2 + u * .55); near.put(g.x + Math.cos(a) * r, g.y + Math.sin(a) * r, .06 + u * (.2 + H(n + 191) * .5), g.w * (.6 + u * .5), g.w * .4, a, WHITE, (1 - u) * .6, H(n + 192) * 5); }
      floor.put(g.x, g.y, .06, g.w * 1.2, g.w * 1.5, [.7, .9, 1.5], (1 - u) * .75);
    }

    // おろかな埋葬の札は、役目を終えて墓地へ
    if (castCard) {
      const go = STAY() ? 0 : ease(seg(t, CAST, CAST + 900)), g = cc.gy;
      castCard.holder.visible = t >= 0 && (STAY() || t < CAST + 910);
      castCard.holder.position.set(lerp(to.x, g.x, go), lerp(to.y, g.y, go), .09 + Math.sin(go * Math.PI) * 1.2);
      castCard.card.scale.setScalar(lerp(to.w, g.w, go) / CW); castCard.card.opacity(STAY() ? 1 : 1 - ease(seg(t, CAST + 660, CAST + 900)));
    }
    floor.end(); dark.end(); lift.end(); near.end(); thin.end(); motes.end(); soil.end();

    // 枚数：札を選ぶと山札が減り、穴に消えたら墓地が増える。最後におろかな埋葬も墓地へ
    B.counts(t > HOLD + 1, t >= GONE, !STAY() && t >= CAST + 900, chosen);
    st.render(shake);
  };
  st.render(0);
  return {
    end: END - (SKIP ? SKW : 0), hold: SKIP ? 0 : HOLD, layout: (W, H_, buf) => st.layout(W, H_, buf), draw,
    low: [bg.m, floor.mesh, dark.mesh],
    light: t0 => { const t = tb(t0), dim = io(seg(t0, 0, 700)), back = io(seg(t, SINK + 350, END - 120)); return 1 - dim * .66 * (1 - back) + .3 * choosingLight(t); },
    chosen: () => sel.card >= 0,
    times: { RISE, UP, OPEN, OPENED, STAB, FAN, HOLD, DIVE, GONE, LIFT, SCOOP, EACH, FILLED, BURST, REACH, HELD, SINK, CAST, END },
    listen(f) { onUi = f; },
    reset() { sel.card = -1; start = null; waitFrom = 0; idle = 0; measured = null; B.counts(false, false, false, -1); },
    close() { ui.box.style.display = 'none'; },
    warm: [300, 800, 1250, 1900, HOLD, HOLD + 600, DIVE + 450, GONE + 200, SCOOP + 400, BURST + 200, HELD + 300, SINK + 600],
    cues: [], breaks: [], arrive: [],
  };
}
