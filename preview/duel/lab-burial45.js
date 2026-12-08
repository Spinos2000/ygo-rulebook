// おろかな埋葬（段階①アニメーション。効果音とBGMは映像の合格後）。傾く卓の見本 lab-45.html?card=burial で使う。
// 流れ：全体が紺色になり、白い霧が画面の外から漂ってくる → 中央に相手を向いた大きな石の十字架、こちら側にスコップが刺さり、相手側に渦の穴が開く
//      → すぐ山札のモンスターが並ぶ（ここで止まって待つ）→ 選んだ札が白い煙をまとって穴へ吸い込まれる
//      → スコップが浮かび上がり、掘った土を3回すくって埋め、2回たたいて元の場所に刺さる → お墓とスコップは地面にもぐって消え、霧が晴れる
// 6素材：メイン背景＝紺色の空気／背景エフェクト＝画面の外から漂う白い霧／メインオブジェクト＝大きな石の十字架のお墓
//      ／その横＝お墓の周りの霧と冷たい光／サブ＝刺さったスコップ・掘られた土・選んだ札／メインエフェクト＝吸い込む渦の穴と白い煙、土で埋める動き
// 座標は卓と同じ（x＝右、y＝相手側、z＝卓から上）。地面（z=0）より下は「見えない地面の板」で隠し、穴の口からだけ中が見える
import { THREE, LIGHT } from './lab-3d.js';
import { seg, io, out, inn, lerp } from './lab-common.js';
import { begin, stage, tex, makeCard, CW, cardBack, at3d, V } from './lab-momo.js?v=20261205230933';
import { softMotes } from './lab-soft.js?v=20261205230933';

const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };
const ease = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };

// 時刻（ms）。0＝発動モーションの後。HOLD で止まって選ぶのを待つ
const RISE = 150, UP = 1000, STAB = 1230, OPEN = 650, OPENED = 1600, FAN = 1750, HOLD = 2750;
// 選んだ後：札が穴の上へ → DIVE から渦へ吸い込まれ GONE で消える → LIFT でスコップが浮き、SCOOP から3回すくって埋める → PAT でたたく → BACK で刺し直す → SINK でもぐる
const DIVE = HOLD + 950, GONE = HOLD + 1850, LIFT = HOLD + 1700, SCOOP = HOLD + 2250, EACH = 760, PAT = SCOOP + EACH * 3, BACK = PAT + 560, STUCK = BACK + 520;
const SINK = STUCK + 220, CAST = STUCK + 500, END = STUCK + 1850;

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
        vec3 col = mix(vec3(.0035, .0085, .034), vec3(.0085, .024, .092), up);
        vec2 q = vq * vec2(.06, .075);
        float w = texture2D(map, q * .7 + vec2(time * .007, .21)).g;
        float a = texture2D(map, q + vec2(w * .45 + time * .01, w * .22)).r, b = texture2D(map, q * 2.4 - vec2(time * .013, -w * .3)).g;
        float c = a * .66 + b * .34;
        col = mix(col, col * .45, smoothstep(.52, .86, c));
        col += vec3(.007, .018, .055) * exp(-pow((c - .5) * 9., 2.));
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
    put(x, y, z, size, tall, rot, rgb, a, seed) { if (n >= N || a <= .008) return; o.position.set(x, y, z); o.rotation.set(0, 0, rot); o.scale.set(size * .6, size * .46, tall * .5); o.updateMatrix(); mesh.setMatrixAt(n, o.matrix); prm.array.set([Math.min(1, a), seed], n * 2); mesh.setColorAt(n++, col.setRGB(rgb[0], rgb[1], rgb[2])); },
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
const soilMat = () => new THREE.ShaderMaterial({ vertexShader: 'varying vec3 vp, ve; void main(){ vp = (modelMatrix * vec4(position, 1.)).xyz; vec4 mv = modelViewMatrix * vec4(position, 1.); ve = mv.xyz; gl_Position = projectionMatrix * mv; }', fragmentShader: SOILFRAG });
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
        float lump = sin(q.x * 11. + sin(q.y * 7.)) * sin(q.y * 13. + sin(q.x * 9.)) * .045 + sin(q.x * 23. - q.y * 19.) * .018;
        vec3 p = at + vec3(q, (1. - rho * rho) * heap + lump * (1. - smoothstep(.82, 1., rho)));
        vp = p; vec4 mv = modelViewMatrix * vec4(p, 1.); ve = mv.xyz; gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: SOILFRAG }));
  m.frustumCulled = false; m.visible = false; scene.add(m); return { m, u };
}

/* ---------- メインエフェクト：吸い込む渦の穴。口から奥へ細くなる立体の筒で、奥は視線の先へ曲がる（平らな円ではない） ---------- */
function vortex(scene, R, DEPTH) {
  const grid = (nu, nv) => { const pos = [], idx = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(i / nu * Math.PI * 2, j / nv, 0); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g; };
  const shared = { rad: { value: 0 }, time: { value: 0 }, at: { value: V(0, 0, 0) }, shear: { value: new THREE.Vector2(0, .8) }, power: { value: 1 } };
  const vert = k => `uniform float rad, time; uniform vec3 at; uniform vec2 shear; varying float vd, va; varying vec3 vp; ${RIM}
    void main(){
      float a = position.x, v = position.y; vd = v; va = a;
      float r = rad * ${k.toFixed(3)} * (rimOf(a) * mix(1., .0, smoothstep(0., .25, v)) + smoothstep(0., .25, v)) * (pow(1. - v, .85) * .95 + .05);
      float D = ${DEPTH.toFixed(3)};
      vec3 p = at + vec3(cos(a) * r, sin(a) * r, -v * D) + vec3(shear * v * D, 0.);
      p.xy += vec2(sin(v * 7. - time * 2.1), cos(v * 6. - time * 1.7)) * rad * .09 * v;
      vp = p; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
    }`;
  const wall = new THREE.Mesh(grid(72, 30), new THREE.ShaderMaterial({ uniforms: shared, side: THREE.DoubleSide,
    vertexShader: vert(1),
    fragmentShader: `uniform float time, power; varying float vd, va; varying vec3 vp; ${N3}
      void main(){
        float twist = va + vd * 5.5 - time * 1.9;
        vec3 q = vec3(cos(twist) * 2.1, sin(twist) * 2.1, vd * 6. - time * 1.1);
        float n = n3(q) * .65 + n3(q * 2.7) * .35;
        float arm = pow(.5 + .5 * sin(va * 4. + vd * 17. - time * 6.5 + n * 4.), 3.);
        float deep = pow(max(0., 1. - vd * 1.18), 1.5);
        vec3 col = vec3(.0004, .0008, .004) + vec3(.012, .045, .17) * (.35 + 1.5 * n * n) * deep;
        col += vec3(.20, .48, 1.05) * arm * smoothstep(.34, .72, n) * deep * 1.1;
        col += vec3(.85, 1.05, 1.5) * pow(arm, 4.) * smoothstep(.55, .8, n) * deep * .8;
        col += vec3(.08, .22, .62) * smoothstep(.62, .95, vd) * smoothstep(.45, .8, n3(vec3(cos(twist * 2.) * 3., sin(twist * 2.) * 3., time * 2.))) * .8;
        col *= power;
        float lip = 1. - smoothstep(.015, .11 + .06 * n, vd);
        vec3 earth = mix(vec3(.035, .018, .009), vec3(.13, .075, .042), n3(vp * 9.)) * (.6 + .8 * n3(vp * 27.));
        gl_FragColor = vec4(mix(col, earth, lip), 1.);
      }` }));
  const inner = new THREE.Mesh(grid(64, 24), new THREE.ShaderMaterial({ uniforms: shared, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: vert(.66),
    fragmentShader: `uniform float time, power; varying float vd, va; ${N3}
      void main(){
        float twist = va - vd * 3.5 - time * 3.4;
        float n = n3(vec3(cos(twist) * 2.8, sin(twist) * 2.8, vd * 9. - time * 2.));
        float a = pow(smoothstep(.5, .86, n), 2.) * smoothstep(.06, .24, vd) * (1. - smoothstep(.45, .95, vd));
        gl_FragColor = vec4(.42, .68, 1.2, a * .75 * power);
      }` }));
  for (const m of [wall, inner]) { m.frustumCulled = false; m.visible = false; scene.add(m); }
  inner.renderOrder = 2.95;
  return { wall, inner, u: shared };
}

/* ---------- 地面の板（穴の口だけくり抜く）：色は付けず、地面より下の物を隠す。同じ形で、盤の札を紺に染める薄い膜も作る ---------- */
function ground(scene) {
  const shape = new THREE.Shape(); shape.moveTo(-6000, -6000); shape.lineTo(6000, -6000); shape.lineTo(6000, 6000); shape.lineTo(-6000, 6000); shape.lineTo(-6000, -6000);
  const hole = new THREE.Path();
  for (let i = 0; i <= 72; i++) { const a = -i / 72 * Math.PI * 2, r = rimOf(a); i ? hole.lineTo(Math.cos(a) * r, Math.sin(a) * r) : hole.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  shape.holes.push(hole);
  const geo = new THREE.ShapeGeometry(shape);
  const mask = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ colorWrite: false })); mask.renderOrder = -10;
  const veil = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(.006, .018, .085), transparent: true, opacity: 0, depthWrite: false }));
  veil.renderOrder = -4;
  const full = new THREE.Mesh(new THREE.PlaneGeometry(60, 80), veil.material.clone()); full.renderOrder = -4;   // 穴がふさがった後の膜（くり抜きの無い方へ、なめらかに入れ替える）
  for (const m of [mask, veil, full]) { m.frustumCulled = false; m.visible = false; scene.add(m); }
  return { mask, veil, full };
}

/* ---------- メインオブジェクト：大きな石の十字架（x＝横、y＝上、z＝正面。足元は地面の下まで） ---------- */
function cross(scene) {
  const a = .25, s = .86, c = 1.66, b = .25, top = 2.42, foot = -.35;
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
    const m = new THREE.MeshStandardMaterial({ color, roughness: .82, metalness: .05, bumpMap: bump, bumpScale: 3.2, emissive: 0x050a16 });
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
    return m;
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
  const steel = new THREE.MeshStandardMaterial({ color: 0xc3ccd8, metalness: .88, roughness: .3, side: THREE.DoubleSide, emissive: 0x070b14 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x5d6470, metalness: .7, roughness: .42 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x6a4a31, metalness: .05, roughness: .66 });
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
  rod(L - .02, L + .22, .085, .066, dark); rod(L + .2, L + .93, .058, .056, wood); rod(L + .9, L + 1.02, .068, .064, dark);
  const y = L + 1.0;
  tube([V(0, y, -.03), V(-.14, y + .12, -.03), V(-.18, y + .26, -.03), V(-.13, y + .33, -.03), V(0, y + .335, -.03), V(.13, y + .33, -.03), V(.18, y + .26, -.03), V(.14, y + .12, -.03), V(0, y, -.03)], .045, dark, 48);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(.062, .062, .22, 14), wood); grip.rotation.z = Math.PI / 2; grip.position.set(0, y + .335, -.03); group.add(grip);
  group.scale.setScalar(1.24);
  return { group, L };
}

/* ---------- 画面の部品：山札から並ぶモンスター ---------- */
function panel(B, pick) {
  const box = document.createElement('div'); box.id = 'burial-ui'; box.style.cssText = 'position:fixed;inset:0;pointer-events:none;display:none;perspective:900px';
  const style = document.createElement('style');
  style.textContent = '#burial-ui button{position:absolute;left:0;top:0;padding:0;border:0;background:transparent;min-height:0;border-radius:6px;transform-style:preserve-3d;touch-action:manipulation;cursor:pointer}'
    + '#burial-ui img{display:block;width:100%;height:100%;border-radius:6px;box-shadow:0 0 14px 3px rgba(190,220,255,.8),0 6px 14px rgba(0,0,0,.65)}'
    + '#burial-ui p{position:absolute;left:0;right:0;margin:0;text-align:center;color:#f2f7ff;font-weight:800;font-size:15px;text-shadow:0 0 6px #001440,0 2px 4px #000}'
    + '#burial-ui p small{display:block;font-weight:700;font-size:12px;color:#cfe0ff}';
  document.head.append(style); B.ui.append(box);
  const cards = B.monsters.map((m, i) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', m.name + 'を墓地へ送る'); const img = document.createElement('img'); img.src = m.face.toDataURL(); img.alt = ''; b.append(img); b.addEventListener('click', () => pick(i)); box.append(b); return b; });
  const say = document.createElement('p'); say.innerHTML = '墓地へ送るモンスターをタップ<small>デッキから1体</small>'; box.append(say);
  const set = (el, w, h, x, y, rz, ry, s, a) => {
    el.style.width = w + 'px'; el.style.height = h + 'px';
    el.style.transform = `translate3d(${x - w / 2}px,${y - h / 2}px,0) rotateZ(${rz}deg) rotateY(${ry}deg) scale(${s})`;
    el.style.opacity = a; el.style.visibility = a > .02 ? 'visible' : 'hidden';
  };
  return { box, cards, say, set };
}

/** ctx.burial：{ ui, monsters:[{code, name, face}], deck（山札の置き場）, grave（自分の墓地の置き場）, hand（自分の手札の要素）, counts(left, sent, cast, i) } */
export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene } = st, B = ctx.burial;
  const board = at3d(ctx.board) || { x: 0, y: 0, w: 5.8, h: 7.6 };
  const bx = board.x, by = board.y, bw = board.w, bh = board.h;
  const cc = ctx.cast, to = cc ? cc.to : { x: bx, y: by - bh * .28, w: .7 };
  const R = 1.12, DEPTH = 2.5;
  const G = V(bx, by - .72, 0);                          // お墓の足元
  const O = V(bx, by + 2.48, 0);                         // 穴の中心（お墓の正面＝相手側）
  const HEAP = [V(bx - 1.74, O.y - .45, 0), V(bx + 1.74, O.y - .45, 0)];

  const bg = sky(scene), plate = ground(scene);
  const floor = pools(scene, 24, -1.5), dark = pools(scene, 16, -1.56, false), lift = pools(scene, 16, 3.05);
  const far = fogs(scene, LIGHT ? 44 : 60, -1.2), near = fogs(scene, LIGHT ? 90 : 130, 3.2);
  const motes = softMotes(scene, LIGHT ? 150 : 220, { order: 3.4 });
  const soil = clods(scene, LIGHT ? 520 : 700);
  const heaps = [mound(scene, 1.7), mound(scene, 4.2)], foot = mound(scene, 2.9);
  const hole = vortex(scene, R, DEPTH), fill = filling(scene, R);
  const grave = cross(scene), spade = shovel(scene);
  const lamp = new THREE.PointLight(0x8fc4ff, 0, 9, 1.5), back_ = new THREE.PointLight(0xbfd6ff, 0, 8, 1.4), rig = new THREE.Group(); rig.add(lamp, back_); scene.add(rig);
  const backTex = tex(cardBack());
  const make = face => { const holder = new THREE.Group(), card = makeCard(tex(face), backTex); holder.add(card); holder.visible = false; scene.add(holder); return { holder, card }; };
  const picks = B.monsters.map(m => make(m.face));
  for (const c of picks) c.holder.traverse(o => { if (o.isMesh) o.renderOrder = 3.1; });
  const castCard = cc ? make(cc.face) : null;

  /* ---- 選ぶ ---- */
  const sel = { card: -1 };
  let cur = 0, onUi = () => {}, start = null, waitFrom = 0, idle = 0;
  const now = () => performance.now();
  const choosing = () => cur >= HOLD - 1 && cur <= HOLD + 1 && sel.card < 0;
  const ui = panel(B, i => { if (!choosing()) return; sel.card = i; start = null; onUi('pick'); ctx.redraw?.(); });

  let measured = null;
  const layoutFan = () => {
    if (measured && measured.W === innerWidth && measured.Hh === innerHeight) return measured;
    const W = innerWidth, Hh = innerHeight, n = B.monsters.length, d = B.deck.getBoundingClientRect();
    const top = Math.min(Hh, ...[...B.hand.querySelectorAll(':scope > [data-uid]')].map(e => e.getBoundingClientRect().top));
    let cw = Math.min(88, (W - 28) / (n * 1.08)), ch = cw * 344 / 236, mid = W / 2, y = Math.min(Hh * .755, top - 80 - ch / 2);   // 低い画面でも案内が手札に重ならない高さ
    if (W > 860) { // 横長：手札が下に大きく出るので、案内ごと手札より上に置き、卓の中央に寄せる
      cw = Math.min(cw, 68, Math.max(48, (top - 100) * 236 / 344)); ch = cw * 344 / 236;
      y = top - 62 - ch / 2;
      const half = n * cw * 1.08 / 2 + 8, b = ctx.board;
      mid = Math.min(W - half, Math.max(half, b.left + b.width / 2));
    }
    return measured = { W, Hh, cw, ch, y, mid, deck: { x: Math.min(W - 24, Math.max(24, d.left + d.width / 2)), y: d.top + d.height / 2 }, slots: B.monsters.map((_, i) => { const k = i - (n - 1) / 2; return { x: mid + k * cw * 1.08, y: y + k * k * 4, rz: k * 4, ry: -k * 6 }; }) };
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

  /* ---- 穴の向き：今のカメラから見て、穴の奥まで見通せる向きに曲げる ---- */
  const shear = new THREE.Vector2(0, .9), eyeL = new THREE.Vector3();
  const aim = () => {
    const parent = bg.m.parent; if (!parent) return;
    parent.updateMatrixWorld(); parent.worldToLocal(eyeL.copy(ctx.camera.position));
    const dz = Math.max(.5, eyeL.z - O.z);
    shear.set((O.x - eyeL.x) / dz, (O.y - eyeL.y) / dz).multiplyScalar(.82);
    hole.u.shear.value.copy(shear);
  };
  const depthAt = (v, out_ = new THREE.Vector3()) => out_.set(O.x + shear.x * v * DEPTH, O.y + shear.y * v * DEPTH, -v * DEPTH);

  /* ---- スコップの置き方 ---- */
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4();
  const pose = (tip, axis, normal) => { Y.set(...axis).normalize(); Z.set(...normal); Z.addScaledVector(Y, -Z.dot(Y)).normalize(); X.crossVectors(Y, Z); return { p: V(...tip), q: new THREE.Quaternion().setFromRotationMatrix(M.makeBasis(X, Y, Z)) }; };
  const SP = [bx + 1.06, by - 1.42];
  const STANDING = pose([SP[0], SP[1], -.2], [.22, -.16, .96], [-.3, -.95, -.1]);
  const side = k => k % 2 ? 1 : -1;   // すくう順：左 → 右 → 左
  const dig = k => { const s = side(k), h = HEAP[s < 0 ? 0 : 1]; return {
    reach: pose([h.x - s * .06, h.y + .02, .42], [s * .38, -.42, .82], [-s * .55, .35, .75]),
    bite: pose([h.x - s * .22, h.y + .06, .06], [s * .5, -.52, .69], [-s * .45, .45, .77]),
    carry: pose([O.x + s * .5, O.y - .3, 1.0], [s * .58, -.62, .53], [-s * .25, .35, .9]),
    pour: pose([O.x + s * .16, O.y - .06, .86], [s * .76, -.62, .16], [-s * .5, -.15, -.85]),
  }; };
  const DIGS = [0, 1, 2].map(dig);
  const HIGH = pose([SP[0] - .1, SP[1] + .15, 1.2], [.35, -.2, .9], [-.25, -.97, -.1]);
  const PATUP = pose([O.x - .2, O.y - .05, .86], [.74, -.6, .3], [-.2, .2, .96]), PATDOWN = pose([O.x - .2, O.y - .05, .24], [.8, -.6, .04], [0, 0, 1]);
  const mix = (a, b, k, lift = 0) => { spade.group.position.lerpVectors(a.p, b.p, k); spade.group.position.z += Math.sin(k * Math.PI) * lift; spade.group.quaternion.slerpQuaternions(a.q, b.q, k); };
  const setSpade = t => {
    if (t < LIFT) { mix(STANDING, STANDING, 0); return; }
    if (t < SCOOP) { const k = ease(seg(t, LIFT, LIFT + 330)); if (t < LIFT + 330) mix(STANDING, HIGH, k); else mix(HIGH, DIGS[0].reach, ease(seg(t, LIFT + 300, SCOOP)), .2); return; }
    if (t < PAT) {
      const k = Math.min(2, Math.floor((t - SCOOP) / EACH)), u = (t - SCOOP - k * EACH) / EACH, D = DIGS[k];
      if (u < .18) mix(D.reach, D.bite, inn(u / .18));
      else if (u < .52) mix(D.bite, D.carry, ease((u - .18) / .34), .35);
      else if (u < .72) mix(D.carry, D.pour, ease((u - .52) / .2));
      else mix(D.pour, k < 2 ? DIGS[k + 1].reach : PATUP, ease((u - .72) / .28), .45);
      return;
    }
    if (t < BACK) { const u = (t - PAT) / (BACK - PAT), v = (u * 2) % 1, down = v < .45 ? inn(v / .45) : 1 - out((v - .45) / .55); mix(PATUP, PATDOWN, u >= 1 ? 0 : down); return; }
    const k = seg(t, BACK, STUCK);
    if (k < .62) mix(PATUP, HIGH, ease(k / .62), .5); else mix(HIGH, STANDING, inn((k - .62) / .38));
  };

  /* ---- 描く ---- */
  const A = V(0, 0, 0), Qa = new THREE.Quaternion(), Qb = new THREE.Quaternion(), AX = V(1, 0, 0), AZ = V(0, 0, 1);
  const WHITE = [.70, .78, .92], PALE = [.52, .62, .82], COLD = [.20, .45, 1.15];
  // 札の動き（t の関数なので、煙の尾も同じ式で後ろをたどれる）
  const HOVER = V(O.x, O.y - .42, 1.62);
  const cardAt = (t, from, out_) => {
    const u1 = ease(seg(t, HOLD + 40, DIVE)), u2 = seg(t, DIVE, GONE), e = u2 * u2 * (3 - 2 * u2) * .4 + u2 * u2 * u2 * .6;
    out_.p.lerpVectors(from.p, HOVER, u1); out_.p.z += Math.sin(u1 * Math.PI) * .45;
    if (u2 > 0) { depthAt(.6, A); out_.p.lerp(A, e); const a = u2 * u2 * 8.5, r = R * .55 * Math.sin(Math.min(1, u2 * 1.15) * Math.PI); out_.p.x += Math.sin(a) * r; out_.p.y += (1 - Math.cos(a)) * r * .45; }
    Qa.setFromAxisAngle(AX, .62 - e * .5); Qb.setFromAxisAngle(AZ, Math.sin(u1 * 3) * .12 + u2 * u2 * 9);
    out_.q.slerpQuaternions(from.q, Qb.multiply(Qa), u1);
    out_.s = lerp(from.s, .98, u1) * (1 - .72 * e);
    out_.dark = 1 - .96 * ease(seg(u2, .38, .92)); out_.a = 1 - seg(u2, .84, 1);
    return out_;
  };
  const cp = { p: V(0, 0, 0), q: new THREE.Quaternion(), s: 1, dark: 1, a: 1 }, tr = { p: V(0, 0, 0), q: new THREE.Quaternion(), s: 1, dark: 1, a: 1 };

  const draw = t => {
    cur = t;
    if (t >= HOLD - 1 && t <= HOLD + 1 && sel.card < 0) { if (!waitFrom) waitFrom = now(); idle = (now() - waitFrom) / 1000; }
    else if (t < HOLD - 1) { waitFrom = 0; idle = 0; }
    const clock = Math.max(0, t) / 1000 + idle;
    const chosen = sel.card >= 0 ? sel.card : t > HOLD + 1 ? Math.min(1, B.monsters.length - 1) : -1;
    aim();
    const dim = ease(seg(t, 0, 620)), done = ease(seg(t, SINK + 350, END - 120)), air = dim * (1 - done);
    let shake = 0;

    // メイン背景：紺色の空気（盤の外も端まで）と、盤の札も染める薄い膜
    bg.u.alpha.value = .955 * air; bg.u.time.value = clock; bg.m.visible = air > .002; bg.m.position.set(bx, by, 0);

    floor.begin(); dark.begin(); lift.begin(); far.begin(clock); near.begin(clock); motes.begin(); soil.begin();

    // 穴の開き具合・埋まり具合
    const open = ease(seg(t, OPEN, OPENED));
    const pours = [0, 1, 2].map(k => SCOOP + k * EACH + EACH * .6);
    const filled = .3 * ease(seg(t, pours[0] + 120, pours[0] + 520)) + .34 * ease(seg(t, pours[1] + 120, pours[1] + 520)) + .36 * ease(seg(t, pours[2] + 120, pours[2] + 520));
    const closed = filled >= .999 && t > PAT;
    const rad = R * Math.max(.0008, open);
    const showHole = open > .001 && !closed;
    plate.mask.visible = true; plate.mask.position.set(O.x, O.y, 0); plate.mask.scale.set(closed ? .0008 : rad, closed ? .0008 : rad, 1);
    const whole = ease(seg(t, SINK, SINK + 800));
    plate.veil.visible = air * (1 - whole) > .004; plate.veil.position.set(O.x, O.y, .045); plate.veil.scale.set(rad, rad, 1); plate.veil.material.opacity = .3 * air * (1 - whole);
    plate.full.visible = air * whole > .004; plate.full.position.set(bx, by, .045); plate.full.material.opacity = .3 * air * whole;
    hole.wall.visible = hole.inner.visible = showHole;
    hole.u.rad.value = rad; hole.u.time.value = clock; hole.u.at.value.set(O.x, O.y, 0); hole.u.power.value = (1 - .55 * filled) * (1 + .5 * Math.exp(-(((t - GONE) / 220) ** 2)));
    // 埋める土の面
    const level = lerp(.62, 0, filled), flat = ease(seg(t, SINK + 120, SINK + 1000));
    fill.m.visible = filled > .004 && t < SINK + 1050;
    if (fill.m.visible) {
      depthAt(level, A); fill.u.at.value.set(A.x, A.y, closed ? .012 - flat * .42 : A.z);
      fill.u.rad.value = rad * (Math.pow(1 - level, .85) * .95 + .05) * (closed ? 1.03 : 1.0);
      const pat = t > PAT && t < BACK ? seg(t, PAT + 130, PAT + 200) * .5 + seg(t, PAT + 410, PAT + 480) * .5 : t >= BACK ? 1 : 0;
      fill.u.heap.value = ease(seg(filled, .72, 1)) * (.34 - .14 * pat);
    }

    // 穴の縁の土くれと、奥からのぼる冷たい光
    if (open > .001) {
      for (let n = 0; n < 76; n++) {
        const a = H(n + 11) * 6.2832, r = rimOf(a) * rad * (1.0 + H(n + 12) ** 2 * .22);
        soil.put(O.x + Math.cos(a) * r, O.y + Math.sin(a) * r, .02 + H(n + 13) * .035 - flat * .2, (.034 + H(n + 14) ** 2 * .085) * open * (1 - flat), n * 1.37);
      }
      const glow = open * (1 - filled) * (1 + .25 * Math.sin(clock * 3.1));
      floor.put(O.x, O.y, .05, R * 2.05, R * 2.05, COLD, glow * .3);
      dark.put(O.x, O.y + .05, .03, R * 1.65, R * 1.65, [.001, .002, .008], open * .65 * (1 - flat));
    }
    // 穴へ吸い込まれる光の粒と煙（渦に沿って回りながら奥へ）
    if (showHole) {
      const pull = open * (1 - ease(seg(filled, .2, .8)));
      for (let n = 0; n < (LIGHT ? 60 : 90); n++) {
        const u = (H(n + 21) + clock * (.34 + H(n + 22) * .35)) % 1, a = H(n + 23) * 6.2832 + u * 7.5 + clock * 1.6;
        const v = Math.max(0, u - .42) * 1.15, r = rad * lerp(1.5, .16, ease(u)) * (v > 0 ? Math.pow(1 - v, .8) : 1);
        depthAt(v, A);
        motes.put(A.x + Math.cos(a) * r, A.y + Math.sin(a) * r, A.z + Math.max(0, .42 - u) * .85, .022 + H(n + 24) ** 2 * .055, n % 3 ? [.75, 1.1, 2.0] : [1.7, 1.9, 2.3], pull * Math.sin(u * Math.PI));
      }
      for (let n = 0; n < 18; n++) {
        const u = (H(n + 31) + clock * (.26 + H(n + 32) * .2)) % 1, a = H(n + 33) * 6.2832 + u * 4.5 + clock * .9, r = rad * lerp(1.65, .45, u);
        near.put(O.x + Math.cos(a) * r, O.y + Math.sin(a) * r, .06 + (1 - u) * .2, .75 * (1 - u * .55), .2, a + 1.57, WHITE, pull * Math.sin(u * Math.PI) * .5, H(n + 34) * 5);
      }
    }

    // 掘られた土：穴が開く時に左右へ放り出されて山になり、すくうたびに減る
    const taken = [seg(t, SCOOP + EACH * .18, SCOOP + EACH * .4) * .46 + seg(t, SCOOP + EACH * 2.18, SCOOP + EACH * 2.4) * .46, seg(t, SCOOP + EACH * 1.18, SCOOP + EACH * 1.4) * .62];
    const piled = ease(seg(t, OPEN + 250, OPENED + 150));
    HEAP.forEach((h, i) => {
      const k = piled * (1 - taken[i]), m = heaps[i];
      m.visible = k > .02 && t < SINK + 1000; if (!m.visible) return;
      const s = .42 + .58 * k;
      m.position.set(h.x, h.y, -flat * .5); m.scale.set(.56 * s, .46 * s, .40 * k);
      dark.put(h.x, h.y - .04, .028, .9 * s, .72 * s, [.002, .003, .008], .7 * piled * (1 - flat));
      for (let n = 0; n < 40; n++) {
        const a = H(n + 41 + i * 90) * 6.2832, r = Math.sqrt(H(n + 42 + i * 90)) * 1.12, q = Math.max(0, 1 - r * r);
        soil.put(h.x + Math.cos(a) * r * .56 * s, h.y + Math.sin(a) * r * .46 * s, q * .4 * k * 1.05 + .02 - flat * .5, (.03 + H(n + 43 + i) ** 2 * .07) * piled * (1 - flat), n * 2.1 + i);
      }
    });
    // 穴が開く瞬間に飛ぶ土
    for (let n = 0; n < 90; n++) {
      const d = H(n + 51) * 420, u = seg(t, OPEN + d, OPEN + d + 520 + H(n + 52) * 200); if (u <= 0 || u >= 1) continue;
      const h = HEAP[n % 2], a = H(n + 53) * 6.2832, r0 = R * .35 * H(n + 54);
      soil.put(lerp(O.x + Math.cos(a) * r0, h.x + (H(n + 55) - .5) * .9, u), lerp(O.y + Math.sin(a) * r0, h.y + (H(n + 56) - .5) * .8, u), Math.sin(u * Math.PI) * (.7 + H(n + 57) * 1.1) + .04, .035 + H(n + 58) ** 2 * .09, n + u * 9);
    }

    // メインオブジェクト：お墓が地面から迫り上がり、最後はもぐる
    const rise = out(seg(t, RISE, UP)), sink = ease(seg(t, SINK, SINK + 1050));
    grave.root.visible = t > RISE && sink < 1;
    const tremble = (rise < 1 && rise > 0 ? 1 - rise : 0) + Math.sin(sink * Math.PI) * .8;
    grave.root.position.set(G.x + Math.sin(t / 21) * .03 * tremble, G.y + Math.cos(t / 27) * .016 * tremble, -2.9 * (1 - rise) - 2.9 * sink);
    grave.lean.rotation.set(0, 0, .035); grave.root.scale.setScalar(1.03);
    foot.visible = rise > .05 && sink < .98; foot.position.set(G.x, G.y, -.02 - sink * .3); foot.scale.set(.62 * Math.min(1, rise * 1.4), .46 * Math.min(1, rise * 1.4), .17);
    if (grave.root.visible) {
      dark.put(G.x + .08, G.y + .1, .032, 1.25, .85, [.001, .002, .008], rise * (1 - sink) * .8);
      for (let n = 0; n < 46; n++) {
        const a = H(n + 71) * 6.2832, r = .28 + H(n + 72) * .46, hop = Math.max(0, Math.sin(t / (55 + H(n + 73) * 50) + n)) * tremble;
        soil.put(G.x + Math.cos(a) * r * 1.15, G.y + Math.sin(a) * r * .72, .03 + hop * .2 + Math.max(0, .5 - r) * .16 - sink * .15, (.028 + H(n + 74) ** 2 * .075) * Math.min(1, rise * 3) * (1 - seg(sink, .7, 1)), n * 1.9 + hop);
      }
    }
    if (t > RISE && t < UP + 200) shake = Math.max(shake, .022 * (1 - seg(t, UP - 200, UP + 200)));
    if (t > SINK && t < SINK + 1050) shake = Math.max(shake, .014 * Math.sin(sink * Math.PI));

    // スコップ：落ちてきて刺さる → 浮かび上がって埋める → 刺し直してもぐる
    const drop = inn(seg(t, STAB - 330, STAB)), wob = t > STAB && t < STAB + 520 ? Math.sin((t - STAB) / 38) * (1 - seg(t, STAB, STAB + 520)) : 0;
    spade.group.visible = t > STAB - 330 && sink < 1;
    if (spade.group.visible) {
      setSpade(t);
      if (t < STAB) spade.group.position.z += (1 - drop) * 3.4;
      if (wob) spade.group.quaternion.premultiply(Qa.setFromAxisAngle(AX, wob * .055));
      spade.group.position.z -= 2.5 * sink;
      if (t < LIFT || t > STUCK) { const near_ = Math.max(0, 1 - Math.abs(spade.group.position.z) * 1.2); dark.put(SP[0], SP[1], .035, .46, .34, [.001, .002, .008], near_ * .8 * (1 - sink));
        for (let n = 0; n < 18; n++) { const a = H(n + 81) * 6.2832, r = .1 + H(n + 82) * .22; soil.put(SP[0] + Math.cos(a) * r, SP[1] + Math.sin(a) * r * .75, .025 - sink * .15, (.022 + H(n + 83) ** 2 * .055) * seg(t, STAB - 40, STAB + 90) * (1 - seg(sink, .6, 1)), n * 2.7); } }
      else if (t >= LIFT) floor.put(spade.group.position.x, spade.group.position.y, .06, .6, .45, COLD, .22);
    }
    // 刺さる瞬間の土と煙
    for (const [at, px, py, power] of [[STAB, SP[0], SP[1], 1], [STUCK, SP[0], SP[1], .8], [PAT + 190, O.x, O.y - .1, 1.15], [PAT + 470, O.x, O.y - .1, 1.15]]) {
      const u = seg(t, at, at + 480); if (u <= 0 || u >= 1) continue;
      for (let n = 0; n < 16; n++) { const a = H(n + 91) * 6.2832, r = .15 + out(u) * (.35 + H(n + 92) * .5) * power; soil.put(px + Math.cos(a) * r, py + Math.sin(a) * r * .75, Math.sin(u * Math.PI) * (.15 + H(n + 93) * .4) + .02, (.02 + H(n + 94) * .045) * (1 - u * .5), n + u * 6); }
      for (let n = 0; n < 9; n++) { const a = n * .7 + H(n + 95), r = .2 + out(u) * .75 * power; near.put(px + Math.cos(a) * r, py + Math.sin(a) * r * .7, .1 + u * .18, .45 + u * .55, .24 + u * .12, a, PALE, (1 - u) * .55 * power, H(n + 96) * 5); }
      shake = Math.max(shake, .03 * power * (1 - seg(t, at, at + 170)));
    }
    // すくった土：刃に載せて運び、穴へ落とす
    for (let k = 0; k < 3; k++) {
      const t0 = SCOOP + k * EACH + EACH * .18, tp = pours[k];
      if (t < t0 || t > tp + 640) continue;
      const D = DIGS[k], s = side(k);
      for (let n = 0; n < 46; n++) {
        const lx = (H(n + k * 60 + 101) - .5) * .42, ly = .08 + H(n + k * 60 + 102) * .46, lz = .01 + H(n + k * 60 + 103) * .11 * (1 - Math.abs(lx) * 2), size = .04 + H(n + k * 60 + 104) ** 2 * .085;
        const go = tp + H(n + k * 60 + 105) * 150;
        if (t < go) { A.set(lx, ly, lz).multiplyScalar(1.24).applyQuaternion(spade.group.quaternion).add(spade.group.position); soil.put(A.x, A.y, A.z, size, n + k); }
        else {
          const u = seg(t, go, go + 430); if (u >= 1) continue;
          A.set(lx, ly, lz).multiplyScalar(1.24).applyQuaternion(D.pour.q).add(D.pour.p);
          const tx = O.x + (H(n + 106) - .5) * R * 1.1, ty = O.y + (H(n + 107) - .5) * R * .9, tz = -DEPTH * lerp(.62, 0, Math.min(1, filled + .15));
          soil.put(lerp(A.x, tx, out(u)), lerp(A.y, ty, out(u)), lerp(A.z, tz, u * u) + Math.sin(u * Math.PI) * .18, size * (1 - .25 * u), n + k + u * 7);
        }
      }
      const puff = seg(t, tp + 220, tp + 640);
      if (puff > 0 && puff < 1) for (let n = 0; n < 10; n++) { const a = n * .66 + s, r = R * (.2 + puff * .75); near.put(O.x + Math.cos(a) * r, O.y + Math.sin(a) * r * .8, .08 + puff * .3, .5 + puff * .5, .26, a, PALE, (1 - puff) * Math.min(1, puff * 6) * .5, H(n + 111) * 5); }
    }

    // 背景エフェクト：画面の外から漂ってくる白い霧（札より下の層と、地面すれすれの薄い層）
    const come = (1 - out(seg(t, 0, 2600))), clear = ease(seg(t, SINK + 250, END - 150)), mist = ease(seg(t, 60, 900)) * (1 - clear);
    if (mist > .004) {
      for (let i = 0, n = LIGHT ? 44 : 60; i < n; i++) {
        const s = i % 2 ? 1 : -1, u = (H(i + 121) + clock * (.028 + H(i + 122) * .03)) % 1;
        const x = bx + s * (bw * .66 - u * bw * .62 + come * 3.4 + clear * 2.2), y = by + (H(i + 123) - .5) * bh * 1.2 + Math.sin(clock * .4 + i) * .14;
        far.put(x, y, .06 + H(i + 124) * .2, 1.6 + H(i + 125) * 1.8, .3 + H(i + 126) * .3, H(i + 127) * 3 + clock * .04 * s, PALE, mist * Math.min(1, u * 5) * (1 - seg(u, .75, 1)) * .4, H(i + 128) * 7);
      }
      for (let i = 0; i < (LIGHT ? 24 : 36); i++) {   // 画面の両端から手前を横切る、薄くて白い筋
        const s = i % 2 ? 1 : -1, u = (H(i + 131) + clock * (.05 + H(i + 132) * .045)) % 1;
        const x = bx + s * (bw * .55 - u * bw * .42 + come * 3 + clear * 2), y = by + (H(i + 133) - .52) * bh * 1.05 + Math.sin(u * 5 + i) * .22;
        near.put(x, y, .12 + H(i + 134) * .42, 1.3 + H(i + 135) * 1.5, .14 + H(i + 136) * .2, Math.sin(i) * .4, WHITE, mist * Math.sin(u * Math.PI) * .25 * (.35 + .65 * Math.min(1, Math.abs(x - bx) / (bw * .34))), H(i + 137) * 7);
      }
    }
    // お墓の周りの霧と冷たい光
    const around = ease(seg(t, RISE + 200, UP + 500)) * (1 - ease(seg(t, SINK + 200, SINK + 1200)));
    if (around > .004) {
      for (let i = 0; i < 20; i++) {
        const a = i * 2.39996 + clock * (.2 + H(i + 141) * .22) * (i % 2 ? 1 : -1), r = .48 + H(i + 142) * .75;
        near.put(G.x + Math.cos(a) * r * 1.25, G.y + Math.sin(a) * r * .7, .07 + H(i + 143) * .14, .75 + H(i + 144) * .7, .16 + H(i + 145) * .18, a + 1.57, i % 3 ? PALE : WHITE, around * (Math.sin(a) > .1 ? .46 : .27), H(i + 146) * 7);
      }
      floor.put(G.x, G.y + .1, .055, 1.75, 1.15, COLD, around * .34);
      lift.put(G.x, G.y + .3, 1.1, .75, .75, COLD, around * (.09 + .025 * Math.sin(clock * 2.4)));
      for (let n = 0; n < 26; n++) { const u = (H(n + 151) + clock * (.12 + H(n + 152) * .16)) % 1; motes.put(G.x + (H(n + 153) - .5) * 2.1 + Math.sin(clock + n) * .06, G.y + (H(n + 154) - .5) * .9, .08 + u * 2.4, .016 + H(n + 155) ** 2 * .04, [1.1, 1.5, 2.2], around * Math.sin(u * Math.PI) * .75); }
    }
    lamp.intensity = air * open * (1 - filled * .75) * 11; lamp.position.set(O.x, O.y - .5, .75);
    back_.intensity = around * 7; back_.position.set(G.x - 1.9, G.y - 1.2, 2.5);

    // 並ぶ札
    const showing = t >= FAN && t < HOLD + 420;
    ui.box.style.display = showing ? '' : 'none';
    if (showing) {
      const L = layoutFan();
      const waiting = t >= HOLD - 1 && t <= HOLD + 1 && sel.card < 0;
      ui.cards.forEach((b, i) => {
        const s = L.slots[i], p = ease(seg(t, FAN + i * 100, FAN + i * 100 + 600));
        let x = lerp(L.deck.x, s.x, p), y = lerp(L.deck.y, s.y, p) - Math.sin(p * Math.PI) * 55 + Math.sin(clock * 1.7 + i * 1.4) * 3 * p, rz = s.rz * p, ry = s.ry * p - 110 * (1 - p), sc = lerp(.25, 1, p), a = Math.min(1, p * 3);
        if (chosen >= 0) {
          const k = ease(seg(t, HOLD, HOLD + 400));   // 選ばなかった札は山札へ戻っていく
          if (i === chosen) { if (t > HOLD + 1) a = 0; }   // 同じ場所・大きさの3Dの札に持ち替える
          else { x = lerp(x, L.deck.x, k); y = lerp(y, L.deck.y, k); sc = lerp(sc, .2, k); ry = lerp(ry, -100, k); a = 1 - seg(k, .5, 1); }
        }
        b.style.pointerEvents = waiting ? 'auto' : 'none';
        ui.set(b, L.cw, L.ch, x, y, rz, ry, sc, a);
      });
      ui.say.style.top = (L.y + L.ch / 2 + 16) + 'px'; ui.say.style.transform = `translateX(${L.mid - L.W / 2}px)`; ui.say.style.opacity = waiting ? ease(seg(t, HOLD - 450, HOLD)) : 0;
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
        if (cp.p.z > .1) floor.put(cp.p.x, cp.p.y, .07, .8, .7, [.55, .7, 1.1], .35 * cp.dark);
      }
      for (let n = 0; n < 34; n++) {   // 煙の尾：札が少し前に居た場所にたまって、ふくらんで薄れる
        const age = 110 + n * 20 + H(n + 161) * 18, tb = t - age; if (tb < HOLD + 90 || tb >= GONE - 60) continue;
        cardAt(tb, start, tr);
        const u = (age - 110) / 700, a = H(n + 162) * 6.2832 + clock * 2, r = tr.s * (.34 + u * .5), size = tr.s * (.46 + u * 1.0);
        near.put(tr.p.x + Math.cos(a) * r, tr.p.y + Math.sin(a) * r * .7, tr.p.z + Math.sin(a * 1.7) * r * .55, size, size * .6, a, WHITE, (1 - u) * .66 * Math.max(.3, tr.dark), H(n + 163) * 6);
      }
      for (let n = 0; n < 12; n++) {   // 札のふちから湧く薄い煙（絵は隠さない）
        if (t >= GONE - 80) break; cardAt(t, start, tr);
        const a = n / 12 * 6.2832 + clock * 1.8, ex = Math.cos(a) * tr.s * .6, ey = Math.sin(a) * tr.s * .72, k = seg(t, HOLD + 20, HOLD + 260);
        near.put(tr.p.x + ex, tr.p.y + ey * .75, tr.p.z + ey * .6 - .06, tr.s * .5, tr.s * .34, a, WHITE, k * .5 * tr.dark, H(n + 165) * 6);
      }
      for (let n = 0; n < 24; n++) { const age = n * 26, tb = t - age; if (tb < HOLD + 120 || tb >= GONE) continue; cardAt(tb, start, tr); const a = H(n + 171) * 6.2832; motes.put(tr.p.x + Math.cos(a) * tr.s * .5, tr.p.y + Math.sin(a) * tr.s * .4, tr.p.z + (H(n + 172) - .5) * tr.s, .02 + H(n + 173) * .045, [1.6, 1.85, 2.4], (1 - n / 24) * tr.dark); }
      // 飲み込んだ瞬間：穴の口から白い煙がふき返る
      const gulp = seg(t, GONE - 90, GONE + 620);
      if (gulp > 0 && gulp < 1) for (let n = 0; n < 22; n++) { const a = n * 2.39996, r = R * (.25 + out(gulp) * (.55 + H(n + 181) * .55)); near.put(O.x + Math.cos(a) * r, O.y + Math.sin(a) * r * .85, .08 + out(gulp) * H(n + 182) * .85, .55 + gulp * .65, .34 + gulp * .2, a + gulp * 2, WHITE, (1 - gulp) * Math.min(1, gulp * 7) * .5, H(n + 183) * 5); }
      if (t > GONE - 60 && t < GONE + 220) shake = Math.max(shake, .035 * (1 - seg(t, GONE, GONE + 220)));
    } else if (t <= HOLD + 1) start = null;

    // 墓地へ届いた合図：自分の墓地の上に白い煙がひと息たつ
    const pr = at3d(B.grave.getBoundingClientRect());
    for (const at of [GONE, CAST + 880]) {
      const u = seg(t, at, at + 620); if (u <= 0 || u >= 1 || !pr || !cc) continue;
      const g = cc.gy;
      for (let n = 0; n < 12; n++) { const a = n * 2.39996, r = g.w * (.2 + u * .55); near.put(g.x + Math.cos(a) * r, g.y + Math.sin(a) * r, .06 + u * (.2 + H(n + 191) * .5), g.w * (.6 + u * .5), g.w * .4, a, WHITE, (1 - u) * .6, H(n + 192) * 5); }
      floor.put(g.x, g.y, .06, g.w * 1.2, g.w * 1.5, [.7, .9, 1.5], (1 - u) * .75);
    }

    // おろかな埋葬の札は、役目を終えて墓地へ
    if (castCard) {
      const go = ease(seg(t, CAST, CAST + 900)), g = cc.gy;
      castCard.holder.visible = t >= 0 && t < CAST + 910;
      castCard.holder.position.set(lerp(to.x, g.x, go), lerp(to.y, g.y, go), .09 + Math.sin(go * Math.PI) * 1.2);
      castCard.card.scale.setScalar(lerp(to.w, g.w, go) / CW); castCard.card.opacity(1);
    }
    floor.end(); dark.end(); lift.end(); far.end(); near.end(); motes.end(); soil.end();

    // 枚数：札を選ぶと山札が減り、穴に消えたら墓地が増える。最後におろかな埋葬も墓地へ
    B.counts(t > HOLD + 1, t >= GONE, t >= CAST + 900, chosen);
    st.render(shake);
  };
  st.render(0);
  return {
    end: END, hold: HOLD, layout: (W, H_, buf) => st.layout(W, H_, buf), draw,
    low: [bg.m, floor.mesh, dark.mesh, far.mesh],
    light: t => { const dim = io(seg(t, 0, 700)), back = io(seg(t, SINK + 350, END - 120)); return 1 - dim * .46 * (1 - back); },
    chosen: () => sel.card >= 0,
    times: { RISE, UP, OPEN, OPENED, STAB, FAN, HOLD, DIVE, GONE, LIFT, SCOOP, EACH, PAT, BACK, STUCK, SINK, CAST, END },
    listen(f) { onUi = f; },
    reset() { sel.card = -1; start = null; waitFrom = 0; idle = 0; measured = null; B.counts(false, false, false, -1); },
    close() { ui.box.style.display = 'none'; },
    warm: [300, 900, 1400, 2300, HOLD, HOLD + 600, DIVE + 500, GONE + 200, SCOOP + 400, PAT + 200, SINK + 600],
    cues: [], breaks: [], arrive: [],
  };
}
