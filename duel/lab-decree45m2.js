// 【中間版・神の宣告（演出 12-20）】点々版（lab-decree45d.js）の写し。点々版は環境の層を平らな点の絵にしたが、この版は立体も残し、その立体の描く式に電子の質感（点の窓・走査線・ふちの点）を足す（lab-mid-kit.js）。卓は電子盤のまま、環境を真上から撮った点の光は弱めに敷く。
// 【点々版・神の宣告（演出 12-20）】lab-decree45.js の写し。動きと流れはそのまま。背景の空・渦・光の粒・もやは、電子盤の点々で描く（背景の層を真上から撮って点の光にする。lab-battle45fm.js）。札・モンスター・割れなどは立体のまま。
// 神の宣告（段階①アニメーション、効果音は次の段階）。傾く卓の見本 lab-45.html?card=decree（モンスターの召喚を無効）／&kind=st（魔法・罠の発動を無効）で使う。
// 流れ：画面が暗くなり、金色の雲間から細い光が無数にさす（オーロラのように揺らぐ）→ 細い光がゆっくり神の宣告へ集まってさし、宣告がふわふわ浮く（自分へ裏を向けたまま）→ 無効にする相手の札の方へ向く
//      → 相手の札は起き上がって立つ（相手に裏を向ける）→ 最後に一番強く太い光がその札に降り注ぎ、同じ色のオーブになって消滅する。青を基調に金の光を織り交ぜる。
// 6素材：メイン背景＝金色の雲をちりばめた、上が明るい天／背景エフェクト＝雲間からさす細い無数の立体の光の帯（オーロラ状に揺れる）・降りる光の粒ともや／メインオブジェクト＝浮かんで相手の札へ向く神の宣告
//      ／その横＝神の宣告に降りる青白い柱と浮く時の淡い光／サブ＝無効にされる相手の札（立つ）／メインエフェクト＝最後に一番強い太い光とオーブになって消滅する演出・揺れ
import { THREE, LIGHT } from './lab-3d.js';
import { seg, io, out, lerp } from './lab-common.js';
import { begin, stage, tex, makeCard, CW, CH, cardBack, at3d, V } from './lab-momo.js?v=20261205230933';
import { softMotes } from './lab-soft.js';
import { digi } from './lab-mid-kit.js?v=20270212000000';
const SKYK = .85;   // 大きな背景（空・地面・水）は、卓の点が透けて見える程度に立体でも残す（前の3Dの量を保つ）
const STAY = () => !!globalThis.__fx3d?.stay; // 見本だけ：墓地（除外）の置き場へ運ぶ所を止める（共通の墓地の演出 lab-grave45.js に置きかえる・12-14）

const smoother = x => x * x * x * (x * (x * 6 - 15) + 10); // 始めも終わりも速さ・加速が0（カクつかない）
const TAN = Math.tan(10 * Math.PI / 180); // 光の傾き（全部同じ向きに約10度、動かない）
/** 雲間の光の強弱：光ごとにばらばらの周期・振幅で、時々すっと明るくなりすっと弱まる（ゼロまでは消えない） */
const flick = (seed, time) => .62 + .16 * Math.sin(time * (.8 + H(seed) * 1.2) + H(seed + 1) * 6.28) + .34 * Math.pow(Math.max(0, Math.sin(time * (.45 + H(seed + 2) * .6) + H(seed + 3) * 6.28)), 6);
const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };
const BLUE = [.55, 1.15, 2.4], PALE = [1.3, 1.8, 2.5], GOLD = [2.4, 1.75, .45], WHITE = [2.2, 2.1, 1.9];
const NOISE = `float hash(vec3 p){ p = fract(p * .1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
  float noise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }`;

// 時刻（ms）。0＝発動モーションの後
// 流れ：細い光が順に差す → 宣告が浮かぶ → 向く → ワンテンポ → 太い光が相手の札に落ち、揺れと白が徐々に強まる → 一気に明転して消滅 → 宣告は墓地へ
const DARK = 150, RAYS = 300, GATHER = 1700, RISE = 3000, LOCK = 3800, STAND = 3700, STRIKE = 6200, MELT = 8700, GONE = 9350, ARRIVE = 10550, BACK = 9500, END = 11200;

/** メイン背景：深い夜の青の天。雲は別の層（cloudLayer）で重ねる */
function sky(scene) {
  const u = { time: { value: 0 }, alpha: { value: 0 }, fill: { value: 0 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(34, 46), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vq; void main(){ vq = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, -1.1, 1.); }',
    fragmentShader: `varying vec2 vq; uniform float time, alpha, fill;
      void main(){
        float far = smoothstep(-6., 9., vq.y);
        vec3 col = mix(vec3(.001, .002, .014), vec3(.002, .009, .064), far);
        col += vec3(.002, .01, .05) * exp(-pow((vq.y + 5.6) * .42, 2.));                      // 下の雲海の向こうの、青い地平の明るみ
        col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .004; // 段々の縞を散らす
        gl_FragColor = vec4(max(col * fill, 0.), alpha); }` }));
  m.renderOrder = -3; m.frustumCulled = false; scene.add(m);
  return { m, u };
}

/** 雲の絵（16種）：積雲を1つずつ違う形で描く。丸いふくらみを重ねた形を何段ものノイズでほぐし、内部の濃淡・金の逆光の縁・青紫の下面を付ける。画面描画の装置（GPU）で1回だけ作る */
const COLS = 4, ROWS = 4, CWpx = 384, CHpx = 240, NB = 26;
function cloudShape(k) {
  const type = [0, 2, 1, 0, 2, 1, 3, 0, 1, 2, 0, 3, 2, 1, 0, 2][k], base = .24 + H(k * 31 + 5) * .07; let n = 0;
  const rnd = () => H(k * 977 + (++n) * 13.7), balls = [];
  const add = (x, y, r) => { if (balls.length >= NB) return null; r = Math.min(r, .27); const b = [Math.min(1.5 - r, Math.max(.1 + r, x)), Math.min(.9 - r, y), r]; balls.push(b); return b; };
  const mains = [];
  if (type === 3) { // ちぎれ雲：小さな塊が離れて横に並ぶ
    for (let i = 0; i < 7; i++) mains.push(add(.3 + i * .17 + (rnd() - .5) * .12, base + .1 + rnd() * .22, .045 + rnd() * .08));
  } else {
    const m = type === 1 ? 7 : type === 0 ? 5 : 4, x0 = type === 1 ? .25 : type === 0 ? .42 : .5, x1 = type === 1 ? 1.35 : type === 0 ? 1.18 : 1.12, lean = .2 + rnd() * .6;
    for (let i = 0; i < m; i++) {
      const t = (i + .5) / m, bump = Math.max(.15, 1 - Math.abs(t - lean) * 1.6), r = (type === 1 ? .07 + .09 * bump : type === 0 ? .09 + .13 * bump : .08 + .1 * bump) * (.65 + rnd() * .7);
      mains.push(add(x0 + (x1 - x0) * t + (rnd() - .5) * .1, base + r * .45 + rnd() * .04, r));
    }
    if (type === 0) { const x = x0 + (x1 - x0) * lean; mains.push(add(x + (rnd() - .5) * .14, base + .3 + rnd() * .1, .13 + rnd() * .08)); mains.push(add(x + (rnd() - .5) * .3, base + .4 + rnd() * .12, .08 + rnd() * .07)); }
  }
  const ms = mains.filter(Boolean);
  for (let i = 0; balls.length < NB; i++) { // 肩や頭に小さなふくらみ（カリフラワー状）
    const p = ms[(i * 5 + k) % ms.length], a = .1 + rnd() * 2.94, r = p[2] * (.26 + rnd() * .36);
    add(p[0] + Math.cos(a) * p[2] * (.75 + rnd() * .4), p[1] + Math.sin(a) * p[2] * (.7 + rnd() * .35), r);
  }
  return { base, balls: balls.flat() };
}
const CLOUD_FS = `precision highp float;
  uniform vec2 org; uniform float seed, base; uniform vec3 B[${NB}];
  float hs(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hs(i), hs(i + vec2(1., 0.)), f.x), mix(hs(i + vec2(0., 1.)), hs(i + vec2(1., 1.)), f.x), f.y); }
  float f3(vec2 p){ return vn(p) * .57 + vn(p * 2.03 + 7.1) * .29 + vn(p * 4.01 + 3.3) * .14; }
  float hgt(vec2 p){
    vec2 w = p + (vec2(f3(p * 4.3 + seed), f3(p * 4.3 + seed + 17.3)) - .5) * .13 + (vec2(f3(p * 13. + seed + 4.), f3(p * 13. + seed + 9.)) - .5) * .038;
    float s4 = 0.; for (int i = 0; i < ${NB}; i++) { vec2 d = w - B[i].xy; float q = B[i].z * B[i].z - dot(d, d); if (q > 0.) s4 += q * q; }
    return sqrt(sqrt(s4)) * smoothstep(base - .075, base + .085, w.y + (f3(p * vec2(6., 11.) + seed) - .5) * .09); }
  vec3 ramp(float v){ vec3 c = mix(vec3(24., 27., 74.), vec3(50., 52., 108.), smoothstep(0., .26, v)); c = mix(c, vec3(98., 84., 134.), smoothstep(.24, .47, v));
    c = mix(c, vec3(182., 128., 112.), smoothstep(.45, .65, v)); c = mix(c, vec3(244., 186., 108.), smoothstep(.63, .83, v)); return mix(c, vec3(255., 230., 176.), smoothstep(.82, 1.05, v)) / 255.; }
  void main(){
    vec2 px = gl_FragCoord.xy - org, p = px / ${CHpx}.;
    float h = hgt(p), e = .011; vec2 L = vec2(-.36, .933);
    vec3 n = normalize(vec3((h - hgt(p + vec2(e, 0.))) / e * .62, (h - hgt(p + vec2(0., e))) / e * .62, 1.));
    float det = f3(p * 10. + seed * 1.7), fine = f3(p * 21. + seed * 2.9), up = hgt(p + L * .05), deep = hgt(p + L * .15);
    float d = h + (det - .5) * .1 + (fine - .5) * .034, a = smoothstep(.002, .098, d);
    float env = 0.; for (int i = 0; i < ${NB}; i++) env = max(env, B[i].z * 1.5 + .02 - length(p - B[i].xy));
    float wisp = smoothstep(.46, .8, f3(p * vec2(5.5, 14.) + seed + 31.) * .75 + fine * .25) * smoothstep(0., .09, env) * smoothstep(base - .11, base + .04, p.y);
    a = max(a * (.9 + .1 * det), wisp * .46);
    float diff = clamp(dot(n, normalize(vec3(-.4, .76, .5))) * .55 + .45, 0., 1.), v = smoothstep(base - .02, base + .44, p.y);
    float val = diff * .66 + v * .4 - clamp(deep * 2.6, 0., 1.) * .27 + (det - .5) * .4 + (fine - .5) * .05 - .03;
    vec3 col = ramp(val);
    float rim = (1. - smoothstep(0., .085, up)) * smoothstep(base + .03, base + .22, p.y);
    col = mix(col, vec3(1., .855, .53), rim * .85);
    col = mix(col, vec3(.2, .22, .48), (1. - smoothstep(base - .02, base + .1, p.y)) * .6);
    vec2 q = min(px, vec2(${CWpx}., ${CHpx}.) - px); a *= smoothstep(0., 22., min(q.x, q.y));
    gl_FragColor = vec4(col * a, a); }`;
let ATLAS = null, JOB = null;
/* 雲の絵（4×4）は重い計算なので、読みこんだ後の暇な時に、1枚ずつ・裏で描いておく（END で一度に描くと約1.1秒止まった・12-23）。先に必要になったら、残りをその場で描く */
function atlasJob() {
  if (JOB) return JOB;
  const cv = document.createElement('canvas'); cv.width = CWpx * COLS; cv.height = CHpx * ROWS;
  const gc = document.createElement('canvas'); gc.width = cv.width; gc.height = cv.height;
  const gl = gc.getContext('webgl', { premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
  const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return o; };
  const pg = gl.createProgram(); gl.attachShader(pg, sh(gl.VERTEX_SHADER, 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }')); gl.attachShader(pg, sh(gl.FRAGMENT_SHADER, CLOUD_FS)); gl.linkProgram(pg);
  const par = gl.getExtension('KHR_parallel_shader_compile');
  JOB = { cv, gc, gl, pg, par, k: 0, done: false, U: null, ready() { return !par || gl.getProgramParameter(pg, par.COMPLETION_STATUS_KHR); },
    step() { // 1枚描く（最初の1回は、使う準備もする）
      if (this.done) return;
      if (!this.U) {
        if (!gl.getProgramParameter(pg, gl.LINK_STATUS)) console.error(gl.getProgramInfoLog(pg));
        gl.useProgram(pg); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const loc = gl.getAttribLocation(pg, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        this.U = n => gl.getUniformLocation(pg, n);
      }
      const k = this.k++, U = this.U, x = (k % COLS) * CWpx, y = Math.floor(k / COLS) * CHpx, c = cloudShape(k);
      gl.viewport(x, y, CWpx, CHpx); gl.uniform2f(U('org'), x, y); gl.uniform1f(U('seed'), k * 7.31 + 1.7); gl.uniform1f(U('base'), c.base); gl.uniform3fv(U('B'), c.balls);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      cv.getContext('2d').drawImage(gc, x, y, CWpx, CHpx, x, y, CWpx, CHpx);   // 描いた1枚だけ写す
      if (this.k >= COLS * ROWS) { const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext(); this.done = true; if (ATLAS) ATLAS.needsUpdate = true; }
    } };
  return JOB;
}
function cloudAtlas() {
  if (ATLAS) return ATLAS;
  const j = atlasJob(); ATLAS = new THREE.CanvasTexture(j.cv); ATLAS.colorSpace = THREE.SRGBColorSpace; ATLAS.anisotropy = 4;   // 最初は空の絵で返し、裏で1枚ずつ描いて、描き終わったら差しかえる（演出を準備する間に止まらない）
  bakeAtlas();
  return ATLAS;
}
let baking = false;
async function bakeAtlas() {
  if (baking) return; baking = true;
  try {
    const wait = ms => new Promise(r => setTimeout(r, ms)), j = atlasJob();
    await wait(50);
    for (let i = 0; i < 150 && !j.ready() && !j.done; i++) await wait(20);
    while (!j.done) { j.step(); await wait(40); }
  } catch { /* 描けなければ雲は出ない（演出は進む） */ }
}

/** 雲の層：いつも画面の方を向く雲を、高さと奥行きを変えて並べる（流れる速さの差で視差が出る）。遠い雲（hz）ほど夜の青に霞んで薄い */
function cloudLayer(scene, order, list) {
  const N = list.length, geo = new THREE.PlaneGeometry(1, .625), al = new THREE.InstancedBufferAttribute(new Float32Array(N), 1), cell = new THREE.InstancedBufferAttribute(new Float32Array(N), 1), look = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2);
  geo.setAttribute('al', al); geo.setAttribute('cell', cell); geo.setAttribute('look', look);
  const u = { map: { value: cloudAtlas() }, tint: { value: new THREE.Vector3(1, 1, 1) } };
  const mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
    vertexShader: `attribute float al, cell; attribute vec2 look; varying vec2 vu; varying float a, hz;
      void main(){ vec4 c = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.); c.xy += position.xy * vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
        vec2 q = vec2(look.y > .5 ? 1. - uv.x : uv.x, uv.y); vu = (q + vec2(mod(cell, ${COLS}.), floor(cell / ${COLS}.))) / vec2(${COLS}., ${ROWS}.); a = al; hz = look.x; gl_Position = projectionMatrix * c; }`,
    fragmentShader: 'uniform sampler2D map; uniform vec3 tint; varying vec2 vu; varying float a, hz; void main(){ vec4 t = texture2D(map, vu); float o = t.a * a * (1. - hz * .3); if (o < .004) discard; gl_FragColor = vec4(mix(t.rgb * tint, vec3(.008, .022, .1), hz), o); }' }), N);
  mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh);
  list.sort((p, q) => q.y - p.y); // 奥（上）の雲から先に描き、手前の雲が重なる
  const o = new THREE.Object3D(); list.forEach((c, i) => { cell.array[i] = c.v; look.array[i * 2] = c.hz || 0; look.array[i * 2 + 1] = c.flip ? 1 : 0; });
  return { mesh, set(time, a, tint) {
    mesh.visible = a > .004; if (!mesh.visible) return; u.tint.value.set(tint[0], tint[1], tint[2]);
    list.forEach((c, i) => { o.position.set(c.x + time * c.spd, c.y + Math.sin(time * .35 + i * 1.7) * .04, c.z); o.scale.set(c.w, c.w * (c.tall || 1), 1); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); al.array[i] = a * c.a; });
    mesh.instanceMatrix.needsUpdate = true; al.needsUpdate = true;
  } };
}

/** 霧の模様（継ぎ目なくくり返せる、256角）。1回だけ作る */
let NOISETEX = null;
function noiseTex() {
  if (NOISETEX) return NOISETEX;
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
  NOISETEX = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
  NOISETEX.wrapS = NOISETEX.wrapT = THREE.RepeatWrapping; NOISETEX.magFilter = THREE.LinearFilter; NOISETEX.minFilter = THREE.LinearMipmapLinearFilter; NOISETEX.generateMipmaps = true; NOISETEX.needsUpdate = true;
  return NOISETEX;
}

/** 霧の層：高さの違う面に、薄い霧がほぐれながらゆっくり流れる（上の方は光を受けて金に色づく）。端は画面の外 */
function mist(scene, order, scale, vx, vy) {
  const u = { map: { value: noiseTex() }, time: { value: 0 }, alpha: { value: 0 }, col: { value: new THREE.Vector3() }, lit: { value: new THREE.Vector3() }, sun: { value: new THREE.Vector2(0, 1) }, band: { value: new THREE.Vector3(0, 0, 1) }, veil: { value: new THREE.Vector3(0, 0, 0) } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(30, 40), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec2 wp; void main(){ vec4 w = modelMatrix * vec4(position, 1.); wp = (position.xy + modelMatrix[3].xy); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform sampler2D map; uniform float time, alpha; uniform vec3 col, lit, band, veil; uniform vec2 sun; varying vec2 wp;
      void main(){
        vec2 q = wp * ${scale.toFixed(4)} * vec2(.7, 1.45);                                      // 横にたなびく形
        float w = texture2D(map, q * 1.9 + vec2(time * ${(-vx * .6).toFixed(4)}, .37)).g;
        float n = texture2D(map, q + vec2(w * .13, w * .07) + vec2(time * ${vx.toFixed(4)}, time * ${vy.toFixed(4)})).r;
        float d = smoothstep(.47, .84, n * .74 + w * .26); d *= d * (3. - 2. * d);                 // 濃い所と晴れた所のむらをはっきり
        float t = smoothstep(sun.x, sun.y, wp.y);
        float k = mix(1., band.z, smoothstep(band.x, band.y, wp.y));                              // 奥行きで濃さを変える
        float yy = wp.y + (n - .5) * 2.6 + (w - .5) * .9, v = veil.z * (exp(-pow((yy - veil.x) * 1.25, 2.)) + exp(-pow((yy - veil.y) * .95, 2.))); // たなびく霧の帯（ふちは模様でほどける）
        v *= .3 + 1.1 * smoothstep(.28, .8, w);
        gl_FragColor = vec4(mix(col, lit, t * max(d, v * .6)), alpha * min(1.35, d * k + v)); }` }));
  m.renderOrder = order; m.frustumCulled = false; scene.add(m);
  return { mesh: m, u };
}

/** 光の当たり：盤の面に沿って落ちる光。中心がいちばん明るく、外へなめらかに消える（板の端は必ず透明＝四角や線の縁は出ない） */
function pools(scene, N, order, additive = true) {
  const geo = new THREE.PlaneGeometry(2, 2), al = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); geo.setAttribute('al', al);
  const mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: 'attribute float al; varying vec3 c; varying float a; varying vec2 lp, wp; void main(){ lp = position.xy; c = instanceColor; a = al; vec4 w = instanceMatrix * vec4(position.xy, 0., 1.); wp = w.xy; gl_Position = projectionMatrix * modelViewMatrix * w; }',
    fragmentShader: `varying vec3 c; varying float a; varying vec2 lp, wp;
      void main(){ float r2 = dot(lp, lp); if (r2 >= 1.) discard;
        float m = sin(wp.x * 5.3 + sin(wp.y * 3.7) * 2.1) * sin(wp.y * 6.1 + sin(wp.x * 4.3) * 1.9), m2 = sin(wp.x * 12.7 + wp.y * 4.1 + m * 2.) * sin(wp.y * 14.3 - wp.x * 3.3);
        float r = r2 * (1. + .55 * m + .2 * m2);                                   // 輪郭は雲の切れ間の形にくずす
        float f = exp(-r * 2.6) * (1. - r2) * (1. - r2) * (.78 + .22 * m2 + .14 * m); // 盤の面にまだらに当たる（板の端は必ず透明）
        gl_FragColor = vec4(c, a * f); }` }), N);
  mesh.frustumCulled = false; mesh.renderOrder = order; mesh.count = 0;
  const o = new THREE.Object3D(), col = new THREE.Color(); let n = 0; mesh.setColorAt(0, col); scene.add(mesh);
  return { mesh, begin() { n = 0; },
    put(x, y, z, sx, sy, rot, rgb, a) { if (n >= N || a <= .004) return; o.position.set(x, y, z); o.rotation.set(0, 0, rot); o.scale.set(sx, sy, 1); o.updateMatrix(); mesh.setMatrixAt(n, o.matrix); al.array[n] = Math.min(1, a); mesh.setColorAt(n++, col.setRGB(rgb[0], rgb[1], rgb[2])); },
    end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; al.needsUpdate = true; mesh.visible = n > 0; } };
}

/** 立体の太い光の柱：高さ方向（Z）の円柱。ふちは線にせず、縁へ向けて溶ける。青白に黄色の光が流れて混ざる。2層（芯・外のにじみ） */
function pillars(scene, n, order) {
  const geo = new THREE.CylinderGeometry(1, 1, 1, LIGHT ? 16 : 28, 1, true); geo.rotateX(Math.PI / 2);
  const mk = (wide, soft, op, ph) => new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, alpha: { value: 0 }, wide: { value: wide }, soft: { value: soft }, op: { value: op }, ph: { value: ph }, mixY: { value: .3 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying vec3 nn, e; varying float vz, ang; varying vec2 lp; uniform float wide, time, ph; void main(){ vz = position.z + .5; ang = atan(position.y, position.x); lp = position.xy;
      vec3 p = position; p.xy *= 1.7 - .85 * vz; // 薄明光線：上（雲間）は細く、下へ向かって少し広がる
      vec4 mv = modelViewMatrix * vec4(p, 1.); nn = normalize(normalMatrix * vec3(position.x, position.y, 0.)); e = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 nn, e; varying float vz, ang; varying vec2 lp; uniform float time, alpha, soft, op, ph, mixY;
      void main(){ float k = abs(dot(normalize(nn), normalize(e)));
        float body = smoothstep(.02, .75, k), core = pow(k, 6.);                                   // 縁（金）→ 胴（白黄）→ 芯（白）
        vec2 cell = floor(vec2(lp.x * 3. + ph, vz * 40. - time * 1.1)); float dh = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
        float dust = smoothstep(.93, 1., dh) * .55;                                                // 光の中に舞うちり
        float flow = .84 + .16 * sin(vz * 7. + time * 3.2 + ph * 2. + sin(ang * 3. + ph)) * sin(vz * 2.6 + time * 1.4 - ph);
        float lobe = .86 + .14 * sin(ang * 5. + ph * 3. + vz * 1.2 - time * .4);                    // ゆるい濃淡（細い縞にしない）
        vec3 col = mix(vec3(1., .56, .05), vec3(1., .84, .34), body); col = mix(col, vec3(1., .98, .86), core);
        float fade = smoothstep(0., .22, vz) * (.55 + .45 * vz) * (1. - smoothstep(.72, 1., vz));  // 上の端も溶かす（切り口を出さない）
        gl_FragColor = vec4(col, alpha * op * (body * .55 * flow * lobe + core * .55 + dust * body) * fade); }` }));
  return Array.from({ length: n }, (_, i) => {
    const g = new THREE.Group(); scene.add(g);
    const meshes = [mk(.55, 1.2, .95, i * 2.1), mk(1, 1.7, .7, i * 1.3 + 1), mk(1.9, 2.8, .42, i * .7 + 2)].map((m, j) => { m.scale.set(1, 1, 1); m.renderOrder = order + j * .01; m.frustumCulled = false; g.add(m); return m; });
    const fn = (x, y, zb, zt, r, a, time, mixY = .3) => {
      g.visible = a > .01 && zt - zb > .05 && r > .01; if (!g.visible) return;
      g.rotation.y = Math.atan(TAN); g.position.set(x + ((zb + zt) / 2 - .4) * TAN, y, (zb + zt) / 2);
      meshes.forEach((m, j) => { const k = [.45, 1, 1.9][j]; m.scale.set(r * k, r * k, zt - zb); m.material.uniforms.alpha.value = a; m.material.uniforms.time.value = time; m.material.uniforms.mixY.value = mixY; });
    };
    g.visible = false; fn.group = g; fn.meshes = meshes; return fn;
  });
}

/** 細い光の帯（立体）：上から下へ、オーロラのようにゆらゆら揺れ、青・青緑・金に移ろう。1回の描画でまとめて描く。put(上の点, 下の点, 太さ, 濃さ, 位相) */
function rays(scene, N, order) {
  const geo = new THREE.CylinderGeometry(1, 1, 1, 10, LIGHT ? 8 : 14, true); geo.rotateX(Math.PI / 2);
  const al = new THREE.InstancedBufferAttribute(new Float32Array(N), 1), ph = new THREE.InstancedBufferAttribute(new Float32Array(N), 1);
  geo.setAttribute('al', al); geo.setAttribute('ph', ph);
  const u = { time: { value: 0 }, fogMap: { value: noiseTex() } };
  const mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `attribute float al, ph; varying vec3 n, e, ax; varying float vz, a, p; varying vec2 lp; uniform float time;
      void main(){ vz = position.z + .5; a = al; p = ph; lp = position.xy; vec3 q = position;
        q.xy *= (2.1 - 1.4 * vz) * 3.4; // 薄明光線（外側は淡いにじみの分だけ太く描く）：雲間の根元は細く、下へ向かって広がる
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(q, 1.); n = normalize(normalMatrix * mat3(instanceMatrix) * vec3(position.xy, 0.)); ax = normalize(normalMatrix * mat3(instanceMatrix) * vec3(0., 0., 1.)); e = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 n, e, ax; varying float vz, a, p; varying vec2 lp; uniform float time; uniform sampler2D fogMap;
      void main(){ vec3 A = normalize(ax); float k = abs(dot(normalize(n), normalize(e - A * dot(e, A)))); // 軸まわりの断面で芯を決める（見る角度が浅くても芯が消えない）
        float body = pow(k, 22.), core = pow(k, 84.), haze = pow(k, 4.);    // 芯は細いまま、外へ淡くにじむ
        float mi = smoothstep(.34, .78, texture2D(fogMap, gl_FragCoord.xy * vec2(.0017, .0031) + vec2(time * .018, -time * .006) + p * .13).r); // 外側は霧が光を受けた濃淡
        vec2 cell = floor(vec2(lp.x * 2.5 + p, vz * 38. - time * 1.2)); float dh = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
        float dust = smoothstep(.91, 1., dh) * .9;
        float flow = .82 + .18 * sin(vz * 9. + time * 2.8 + p * 2.) * sin(vz * 3.7 + p);
        vec3 col = mix(vec3(1., .56, .01), vec3(1., .85, .2), body); col = mix(col, vec3(1., .99, .8), core); // 夜の青に重ねても灰茶にならないよう、青みを抜いた黄
        float fade = smoothstep(0., .26, vz) * (.55 + .45 * vz) * (1. - smoothstep(.84, 1., vz));  // 上の端も溶かす（切り口を出さない）
        gl_FragColor = vec4(col, a * (haze * (.008 + .16 * mi) + body * .44 * flow * (.62 + .6 * mi) + core * .6 + dust * body * .35) * fade); }` }), N);
  mesh.frustumCulled = false; mesh.renderOrder = order; mesh.count = 0; scene.add(mesh);
  const o = new THREE.Object3D(), d = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1); let n = 0;
  return { mesh,
    begin(time) { n = 0; u.time.value = time; },
    put(top, bot, r, a, phase) { if (n >= N || a <= .005) return; d.copy(top).sub(bot); const len = d.length(); if (len < .1) return; o.position.copy(bot).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(Z, d.divideScalar(len)); o.scale.set(r, r, len); o.updateMatrix(); mesh.setMatrixAt(n, o.matrix); al.array[n] = a; ph.array[n] = phase; n++; },
    end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; al.needsUpdate = true; ph.needsUpdate = true; mesh.visible = n > 0; } };
}

/** 光のかたまり（ふちの無い立体） */
function glow(scene, col, order = 4) {
  const u = { alpha: { value: 0 }, tint: { value: new THREE.Vector3(...col) } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 n, e; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); n = normalize(normalMatrix * normal); e = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 n, e; uniform vec3 tint; uniform float alpha; void main(){ float f = pow(abs(dot(normalize(n), normalize(e))), 3.2); gl_FragColor = vec4(tint, alpha * f); }' }));
  m.renderOrder = order; scene.add(m);
  return (p, s, a, q, sy, sz) => { m.visible = a > .005 && s > .01; if (!m.visible) return; m.position.copy(p); m.scale.set(s, sy ?? s, sz ?? s); if (q) m.quaternion.copy(q); else m.quaternion.identity(); u.alpha.value = a; };
}

/** 光の足元の影：地面すれすれに平らにつぶした暗い球（立体）。柱が降りる所の明るさを引き立てる */
function shade(scene, order = 3) {
  const u = { alpha: { value: 0 } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: true,
    vertexShader: 'varying vec3 n, e; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); n = normalize(normalMatrix * normal); e = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 n, e; uniform float alpha; void main(){ float f = pow(abs(dot(normalize(n), normalize(e))), 1.4); gl_FragColor = vec4(.01, .015, .05, alpha * f); }' }));
  m.renderOrder = order; scene.add(m);
  return (p, s, a) => { m.visible = a > .005; if (!m.visible) return; m.position.copy(p); m.scale.set(s, s * 1.15, s * .22); u.alpha.value = a; };
}

/** targets：無効にする相手の札 [{ at, face, gy, to }]（1枚）／cast：{ face, from, to, gy } */
export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene } = st;
  let ENV = false; const addOrig = scene.add.bind(scene); scene.add = (...os) => { for (const o of os) if (ENV || o.renderOrder < 0) o.traverse(c => (c.layers.enable(3), digi(c.material))); return addOrig(...os); };   // 空・渦・光の粒など背景の層は、普通の絵には描かず、点々の地図（層3）にだけ描く
  const ENVW = fn => (...a) => { ENV = true; try { return fn(...a); } finally { ENV = false; } };
  const board = at3d(ctx.board) || { x: 0, y: 0, w: 5.6, h: 8 };
  const tg = (ctx.targets || [])[0];
  const back = tex(cardBack());
  const bg = ENVW(sky)(scene); digi(bg.m.material, SKYK, .3);
  const drift = ENVW(softMotes)(scene, LIGHT ? 50 : 90, { order: -1 });
  const NR = 11, ray = rays(scene, NR, -1.37), NF2 = LIGHT ? 12 : 20, fog2 = ENVW(softMotes)(scene, NF2, { order: -1.6 }); // 背景：雲間からさす細い光の帯（カードより下の層）と霧
  const mainP = pillars(scene, 1, 3.2)[0], tgtP = pillars(scene, 1, 3.3)[0]; // 神の宣告に降りる柱／無効にされる札に降りる柱
  const sparks = ENVW(softMotes)(scene, LIGHT ? 200 : 300, { order: 3.4 }), orbs = ENVW(softMotes)(scene, LIGHT ? 90 : 150, { order: 3.5 });
  const floorPool = ENVW(pools)(scene, 11 * 3 + 6, -1.52), cardLight = ENVW(pools)(scene, 11 + 6, 3.05), floorDark = ENVW(pools)(scene, 14, -1.56, false); // 光溜まり（床）／札と枠に当たる光（手前の層）／雲の落とす影
  const bx = board.x, by = board.y, bw = board.w, bh = board.h, wide = Math.min(1, Math.max(0, innerWidth / Math.max(1, innerHeight) - .5)); // 横長ほど雲を大きく・多く（まばらな小島にしない）
  const bank = (n, seed, f) => Array.from({ length: Math.round(n * (1 + .5 * wide)) }, (_, i) => { const r = k => H(seed * 137 + i * 17 + k), c = { v: (i * 7 + seed * 5) % 16, a: 1, spd: 0, flip: r(8) > .5, tall: .82 + r(9) * .4, ...f(i % n, r, n) }; c.w *= (1 + .6 * wide) * (.76 + .95 * r(7) * r(7) + .14 * r(6)); if (i >= n) { c.x += (i % 2 ? -1 : 1) * bw * .37; c.y -= bh * .09; } return c; });
  const cFar = cloudLayer(scene, -2.8, bank(LIGHT ? 16 : 22, 1, (i, r, n) => { const t = (i + r(2)) / n; return { x: bx + (((i * .618) % 1) - .5) * bw * 2.1 + (r(1) - .5) * .9, y: by + bh * (-.05 + .72 * t), z: -.9, w: 1.2 + r(3) * 1.6, spd: .02 + r(4) * .03, hz: .46 + .38 * t, tall: .62 + r(5) * .3 }; }));
  const cSea = cloudLayer(scene, -2.6, bank(LIGHT ? 18 : 24, 2, (i, r, n) => { const t = (i + r(2)) / n; return { x: bx + (((i * .618) % 1) - .5) * bw * 1.9 + (r(1) - .5) * .9, y: by - bh * (.3 + .58 * t), z: -.8 + r(3) * .5, w: 1.8 + r(4) * 2.2, spd: .03 + r(5) * .05, hz: .26 * (1 - t) }; }));
  const cMid = cloudLayer(scene, -2.2, bank(7, 3, (i, r) => ({ x: bx + (i % 2 ? 1 : -1) * bw * (.2 + r(1) * .52), y: by + bh * (.04 + .56 * ((i + r(2)) / 7)), z: .1 + r(3) * .8, w: 1.9 + r(4) * 1.9, spd: (i % 2 ? -1 : 1) * (.06 + r(5) * .06), hz: .08 + r(6) * .22 })));
  const cOver = cloudLayer(scene, -1.4, bank(4, 4, (i, r) => ({ x: bx + [-.62, -.16, .3, .66][i] * bw + (r(1) - .5) * .6, y: by + bh * [.56, .72, .5, .66][i], z: .5 + r(3) * .7, w: 1.8 + r(4) * 1.5, spd: .05 + r(5) * .07, a: .94, hz: .1 })));
  const cSide = cloudLayer(scene, -1.55, bank(10, 5, (i, r) => ({ x: bx + (i % 2 ? 1 : -1) * bw * (.5 + r(1) * .16), y: by + bh * (((i + r(2)) / 10 - .5) * .98), z: .12 + r(3) * .35, w: 1.3 + r(4) * 1.2, spd: (i % 2 ? -1 : 1) * .035, a: .84, hz: r(5) * .2 })));
  // 霧：空の奥／枠の上（札の下）／いちばん手前（ごく薄く）。高さが違うので流れに視差が出る
  const mSky = mist(scene, -2.4, .092, .009, .0016), mBoard = mist(scene, -1.34, .19, -.019, .004), mFront = mist(scene, 3.0, .15, .027, -.003);
  mSky.mesh.position.set(bx, by, -.55); mSky.u.col.value.set(.016, .05, .22); mSky.u.lit.value.set(.34, .22, .09); mSky.u.sun.value.set(by + bh * .12, by + bh * .75); mSky.u.band.value.set(by - bh * .5, by + bh * .3, 1.1); mSky.u.veil.value.set(by + bh * .42, by - bh * .4, .42);
  mBoard.mesh.position.set(bx, by, .2); mBoard.u.col.value.set(.045, .1, .32); mBoard.u.lit.value.set(.26, .2, .16); mBoard.u.sun.value.set(by, by + bh * .7); mBoard.u.band.value.set(by - bh * .45, by + bh * .1, .7); mBoard.u.veil.value.set(by + bh * .24, by - bh * .2, .55);
  mFront.mesh.position.set(bx, by, .55); mFront.u.col.value.set(.085, .15, .42); mFront.u.lit.value.set(.2, .18, .26); mFront.u.sun.value.set(by, by + bh); mFront.u.band.value.set(by - bh * .62, by - bh * .2, .3); mFront.u.veil.value.set(by - bh * .54, by - bh * .86, 1.1);
  const footShade = shade(scene, 3.0), halo = glow(scene, [2., 1.55, .5], 3.1), halo2 = glow(scene, [2.2, 2.05, 1.6], 3.15), tHalo = glow(scene, [1., .72, .22], 3.25), flash = glow(scene, [1., .85, .45], 4);
  const make = face => { const holder = new THREE.Group(), card = makeCard(tex(face), back); holder.add(card); scene.add(holder); return { holder, card }; };
  const cast = ctx.cast ? make(ctx.cast.face) : null;
  const foe = tg ? make(tg.face) : null;
  const Qz = new THREE.Quaternion(), Qx = new THREE.Quaternion(), AZ = V(0, 0, 1), AX = V(1, 0, 0), A = V(0, 0, 0), UP = V(0, 0, 1), Q0 = new THREE.Quaternion(), Qs = new THREE.Quaternion(), M4 = new THREE.Matrix4(), R3 = V(0, 0, 0), N3 = V(0, 0, 0);
  /** 立つ向き：札の絵の面が角度 a（卓の面の上）を向き、札の上は高さ方向 */
  const stand = (a, q) => { N3.set(Math.cos(a), Math.sin(a), 0); R3.copy(UP).cross(N3); M4.makeBasis(R3, UP, N3); return q.setFromRotationMatrix(M4); };
  const to = ctx.cast ? ctx.cast.to : { x: board.x, y: board.y - 1.3, w: .8 }, gyMine = ctx.cast ? ctx.cast.gy : to;
  const foeAt = tg ? tg.at : { x: board.x, y: board.y + 1.6, w: .8, h: 1.1 };
  const toFoe = Math.atan2(foeAt.y - to.y, foeAt.x - to.x), toMe = toFoe + Math.PI;
  const kc = to.w / CW, kf = Math.min(foeAt.w, foeAt.h || foeAt.w * 1.4) / CW;
  const yMin = board.y - board.h * .4;
  const P = V(0, 0, 0);
  // 背景の光：太い2本＋細い5本を再生ごとにランダムな位置に垂直に立てる（互いに近すぎない・動かない）
  const RP = []; for (let tries = 0; RP.length < 11 && tries < 800; tries++) { const n = RP.length, own = n >= 2 && n % 2 === 0, x = board.x + (Math.random() - .5) * board.w * .9, y = board.y + (n < 2 ? (Math.random() - .5) * .5 : own ? -.35 + Math.random() * .3 : .02 + Math.random() * .3) * board.h; if (RP.every(r => Math.hypot(r.x - x, r.y - y) > board.w * (tries < 400 ? .13 : .07))) RP.push({ x, y, r: n < 2 ? .25 : .105 }); } // 太い2本＋細い9本（相手側5・自分側4）

  const draw = t => {
    const time = Math.max(0, t) / 1000;
    const dark = io(seg(t, DARK, 900)) * (1 - io(seg(t, END - 1500, END - 300))); globalThis.__fxAmt = dark;
    bg.u.time.value = time; bg.u.alpha.value = .98 * dark; bg.u.fill.value = io(seg(t, 300, 1500)); bg.m.visible = dark > .002; bg.m.position.set(board.x, board.y, 0);
    let shake = 0, decX = to.x, decY = to.y, decZ = .5;

    drift.begin();
    if (dark > .002) for (let i = 0, n = LIGHT ? 50 : 90; i < n; i++) { // 上から降りてくる光の粒（ゆっくり）
      const h = (H(i + 1) * 4 + time * (.2 + H(i + 2) * .3)) % 4, a = H(i + 3) * 6.283 + time * (.1 + H(i + 4) * .2);
      drift.put(board.x + Math.cos(a) * (.4 + H(i + 5) * 3.4), Math.max(yMin, board.y + (H(i + 6) - .4) * board.h * .5 + Math.sin(a) * .8), .1 + (4 - h) * 1.5, .03 + H(i + 7) ** 3 * .08, i % 3 ? BLUE : GOLD, dark * Math.sin(h / 4 * Math.PI) * .55);
    }
    drift.end();
    // 金色の雲：打つ光が強まるほど、雲も明るく照らされる
    const lit = Math.pow(seg(t, STRIKE - 450, MELT), 1.2) * (1 - io(seg(t, MELT + 200, MELT + 900))), grow = io(seg(t, 300, 1500)), ca = dark * grow;
    cFar.set(time, ca * .96, [.3 + .25 * lit, .3 + .2 * lit, .46 + .1 * lit]);
    cSea.set(time, ca * .97, [.34 + .3 * lit, .32 + .24 * lit, .5 + .12 * lit]);
    cMid.set(time, ca * .97, [.74 + .3 * lit, .68 + .28 * lit, .66 + .16 * lit]);
    cOver.set(time, ca * .97, [.86 + .24 * lit, .8 + .22 * lit, .74 + .16 * lit]);
    cSide.set(time, ca * .9, [.6 + .3 * lit, .54 + .28 * lit, .56 + .16 * lit]);
    for (const [m, a] of [[mSky, .42], [mBoard, .26], [mFront, .15]]) { m.u.time.value = time; m.u.alpha.value = a * ca; m.mesh.visible = ca > .004; }
    fog2.begin(); // レイヤー2の霧：枠の上・カードの下に低く浮かぶ立体の霧。枠線が読める薄さ
    if (dark > .002) for (let i = 0; i < NF2; i++) fog2.put(board.x + (H(i + 960) - .5) * board.w * 1.2 + Math.sin(time * .15 + i * 2.1) * .6, board.y + (H(i + 961) - .5) * board.h * .8 + Math.cos(time * .11 + i) * .4, .12 + H(i + 962) * .35, 1.5 + H(i + 963) * 1.3, i % 3 ? [.18, .3, .8] : [.8, .6, .2], dark * .009 * (.75 + .25 * Math.sin(time * .5 + i)));
    fog2.end();

    // メインオブジェクト：神の宣告。表で現れ、ふわふわ浮き上がり、自分へ裏を向けたまま相手の札の方へ向く。終わりに墓地へ
    if (cast) {
      const up = io(seg(t, RISE, RISE + 1000)), turn = smoother(seg(t, LOCK - 200, LOCK + 1300)), outK = io(seg(t, BACK, END - 120)), p = up * (1 - outK), hop = STAY() ? 0 : Math.sin(outK * Math.PI) * 1.2, home = STAY() ? to : gyMine; // 見本：墓地へ行かず、置き場へ戻る
      const dA = ((toFoe - Math.PI / 2 + 3 * Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI, a = Math.PI / 2 + dA * turn + .22 * Math.sin(t / 360) * (1 - .7 * turn) * up; // 向く間も浮遊のゆれは続く（ゆっくり始まりゆっくり止まる） // 初めは自分と同じ向き（背を向けたまま）、相手の札へ向く
      cast.holder.quaternion.copy(Qz.setFromAxisAngle(AZ, (a - Math.PI / 2) * (1 - outK) + Math.PI * p)).multiply(Qx.setFromAxisAngle(AX, Math.PI / 2 * p)); // 起き上がり→向きを、軸を固定した合成で回す（寝た札→立つ札が真後ろ180°で、球面補間の回り方が反転して飛ぶのを避ける）
      const bob = Math.sin(t / 520) * .12 * p, h = p * (CH * kc * .6 * 1.25 + .5);
      const adv = turn * .3, px = lerp(to.x, foeAt.x, adv), py = lerp(to.y, foeAt.y, adv), sideway = Math.sin(turn * Math.PI) * .25; // 回りながら相手へ少し進む弧
      cast.holder.position.set(lerp(px - Math.sin(toFoe) * sideway, home.x, outK), lerp(py + Math.cos(toFoe) * sideway, home.y, outK), .09 + h + bob + hop);
      cast.card.rotation.set(0, 0, 0); cast.card.scale.setScalar(lerp(kc * (1 + .25 * up), STAY() ? kc : gyMine.w / CW, outK));
      cast.card.opacity(t >= 0 ? 1 : 0); // 墓地に着くまで（終わりまで）同じ札が見え続ける
      // メインオブジェクトエフェクト：宣告そのものが内側から金白に光り始める。向く間も光り続け、相手の札が消えたあと墓地へ行く間に静まる
      const cx = cast.holder.position.x, cy = cast.holder.position.y, cz = cast.holder.position.z; decX = cx; decY = cy; decZ = cz;
      mainP(0, 0, 0, 0, 0, 0, 0);
      const gl = io(seg(t, RISE, STRIKE)) * (1 - io(seg(t, MELT + 500, END - 500))) * (.88 + .12 * Math.sin(time * 3.1));
      const [ce, cf, cb] = cast.card.children; cf.material.color.setRGB(1 + gl * .9, 1 + gl * .8, 1 + gl * .35); cb.material.color.setRGB(1 + gl * .9, 1 + gl * .8, 1 + gl * .35); ce.material.emissive.setRGB(1, .8, .35); ce.material.emissiveIntensity = gl * 1.6; // 内側からじわじわ強くなる光
      const sk = cast.card.scale.x;
      halo(A.set(cx, cy, cz), CW * sk * .78, gl * .34, cast.holder.quaternion, CH * sk * .78, .45);
      halo2(A.set(cx, cy, cz), CW * sk * .52, gl * .3, cast.holder.quaternion, CH * sk * .52, .3);
      sparks.begin();
      for (let n = 0; n < 72 && gl > .02; n++) { // ふちから立ちのぼる光のちり（札の形に沿って生まれ、ばらけながら昇って消える）
        const q = ((n / 72 + H(n + 520) * .03 + time * .06) % 1) * 4, e = q % 1, life = (H(n + 521) + time * (.35 + H(n + 522) * .5)) % 1, w = CW * sk * .53, h2_ = CH * sk * .53;
        R3.set(q < 1 ? lerp(-w, w, e) : q < 2 ? w : q < 3 ? lerp(w, -w, e) : -w, q < 1 ? h2_ : q < 2 ? lerp(h2_, -h2_, e) : q < 3 ? -h2_ : lerp(-h2_, h2_, e), .03).applyQuaternion(cast.holder.quaternion);
        const tw = .5 + .5 * Math.sin(time * 5 + n * 1.7);
        sparks.put(cx + R3.x * (1 + life * .22 * H(n + 523)), cy + R3.y * (1 + life * .22 * H(n + 524)), cz + R3.z + life * life * (.2 + H(n + 525) * .5), (.03 + .1 * Math.pow(H(n + 530), 3) + .02 * tw) * (1 - life * .5) * sk / kc, n % 3 ? GOLD : WHITE, gl * (.35 + .55 * tw) * (1 - life) * (1 - outK * .6));
      }
      for (let n = 0; n < 36 && up > .05 && outK < 1; n++) { // 浮く時の光の粒（札のまわりでゆるく立ちのぼる）
        const u = (H(n + 40) + time * (.2 + H(n + 41) * .3)) % 1, g = H(n + 42) * 6.283 + time * .5;
        sparks.put(cx + Math.cos(g) * (.35 + H(n + 43) * .5), cy + Math.sin(g) * (.2 + H(n + 44) * .35), cz - .4 + u * 1.5, .03 + H(n + 45) * .05, n % 3 ? PALE : GOLD, up * (1 - outK) * Math.sin(u * Math.PI) * .8);
      }
      sparks.end();
    } else { sparks.begin(); sparks.end(); mainP(0, 0, 0, 0, 0, 0, 0); }

    // サブオブジェクト：無効にされる相手の札。相手に裏を向けて起き上がり、柱に打たれて震え、オーブになって消える
    orbs.begin();
    if (foe) {
      const rise = io(seg(t, STAND, STAND + 800)), hit = seg(t, STRIKE, STRIKE + 400), melt = seg(t, MELT, MELT + 1300);
      foe.holder.quaternion.copy(Q0.identity()).slerp(stand(toMe, Qs), rise);
      const tr = (1 - melt) * io(seg(t, STRIKE - 100, STRIKE + 300)) * (.4 + .6 * seg(t, STRIKE, MELT)) * .04;
      const fx_ = foeAt.x + Math.sin(t / 23) * tr, fy_ = foeAt.y + Math.cos(t / 31) * tr * .6, fz_ = .09 + rise * (CH * kf * .5 + .35) + Math.sin(t / 600) * .05 * rise + out(melt) * .5;
      foe.holder.position.set(fx_, fy_, fz_); foe.card.rotation.set(0, 0, 0); foe.card.scale.setScalar(kf * (1 + .18 * rise));
      const fade = 1 - seg(melt, .25, 1);
      foe.card.opacity(t >= 0 && fade > 0 ? fade : 0);
      // メインエフェクト：太い光の柱が降りて札を打つ
      const gw = Math.pow(seg(t, STRIKE, MELT), 1.2), pl = io(seg(t, STRIKE - 450, STRIKE)) * (1 - io(seg(t, MELT + 100, MELT + 500)));
      tgtP(foeAt.x, foeAt.y, 8.2 * (1 - pl), 9, .7 + .06 * Math.sin(time * 6) + hit * .1 + gw * .25, 1.5 * pl * (.7 + .3 * gw) * (.88 + .12 * flick(12, time)), time, .5);
      footShade(A.set(foeAt.x, foeAt.y, .12), 2.6, .62 * pl * (.6 + .4 * gw)); // 光が降りる足元のまわりを暗くして明暗をくっきりさせる
      tHalo(A.set(foeAt.x, foeAt.y, fz_), 1.2 + melt * 1.2, (.12 * rise + .22 * Math.sin(Math.min(1, hit) * Math.PI)) * (1 - io(seg(t, MELT + 100, MELT + 600))) * (t > STAND ? 1 : 0));
      shake = Math.max(shake, t > STRIKE - 300 ? (.05 + .27 * gw) * (1 - io(seg(t, MELT + 250, MELT + 600))) * (.85 + .15 * Math.sin(t / 45)) : 0); // 強い光がさしている間、揺れは徐々に大きくなる
      // 札と同じ色のオーブ：札の形からほどけて立ちのぼり、消えていく。一部は相手の墓地へ向かう
      const NO = LIGHT ? 56 : 96, rv = V(-Math.sin(toMe), Math.cos(toMe), 0);
      for (let n = 0; n < NO && melt > 0; n++) {
        const tb = MELT + 100 + H(n + 70) * 900, age = (t - tb) / 1500; if (age < 0 || age > 1) continue;
        const u = H(n + 71), v = H(n + 72), ox = (u - .5) * foeAt.w * 1.05, oz = v * CH * kf * 1.18, sp = out(age);
        let x = foeAt.x + rv.x * ox + Math.sin(age * 5 + n) * .25 * sp, y = foeAt.y + rv.y * ox + Math.cos(age * 4 + n * 2) * .2 * sp, z = fz_ - CH * kf * .4 + oz + sp * (1.2 + H(n + 73) * 2.4);
        if (n % 6 === 0) { const g = io(seg(t, tb + 700, ARRIVE)), gy = tg.gy; x = lerp(x, gy.x, g); y = lerp(y, gy.y, g); z = lerp(z, .3, g) + Math.sin(g * Math.PI) * .6; }
        orbs.put(x, Math.max(yMin - .6, y), Math.min(5, z), (.05 + H(n + 74) * .09) * (1 - age * .3), n % 3 === 0 ? GOLD : n % 3 === 1 ? BLUE : PALE, Math.sin(Math.min(1, age * 1.15) * Math.PI) ** .6 * .95);
      }
    } else { orbs.end(); tgtP(0, 0, 0, 0, 0, 0, 0); } // 光の粒は宣告のまわりの分へ続けて足す（ここで始め直すと宣告の粒が消える）
    if (foe) {
      // 柱が札を打つ瞬間の光の粒（打たれた所から外へ舞う）
      const hs = seg(t, STRIKE, STRIKE + 800);
      for (let n = 0; n < 60 && hs > 0 && hs < 1; n++) { const g = H(n + 90) * 6.283, r = out(hs) * (.2 + H(n + 91) * 1.2); sparks.put(foeAt.x + Math.cos(g) * r, Math.max(yMin - .6, foeAt.y + Math.sin(g) * r * .8), .2 + H(n + 92) * 1.4 * out(hs), (.03 + H(n + 93) * .06) * (1 - hs * .5), n % 3 ? PALE : GOLD, (1 - hs) * .9); }
      sparks.end(); orbs.end();
    }
    // 背景の光：太い2本は先に立ち、細い5本は1本ずつ空から落ちてきて立つ（伸びきったら固定）。少し斜め・強弱あり
    ray.begin(time);
    for (let i = 0; i < RP.length; i++) {
      const r = RP[i], thick = i < 2, g = io(seg(t, thick ? STRIKE - 450 + i * 300 : RAYS + (i - 2) * 250, thick ? STRIKE + 350 + i * 300 : RAYS + (i - 2) * 250 + 1000)), gone = io(seg(t, MELT, MELT + 900)), bye = io(seg(t, END - 1700, END - 500));
      A.set(r.x + 8.9 * TAN, r.y, 9); P.set(r.x, r.y, .1);
      const f = thick ? 1 : seg(g, 0, .08);
      ray.put(A, thick ? P : P.set(lerp(A.x, r.x, g), r.y, lerp(9, .1, g)), r.r, dark * f * (thick ? g : 1) * flick(i * 5 + 30, time) * (thick ? .5 : .46) * (1 - gone * .8) * (1 - bye), i * 1.7);
    }
    ray.end();
    floorPool.begin(); cardLight.begin(); floorDark.begin();
    if (dark > .002) {
      const bye = io(seg(t, END - 1700, END - 500)), gone = io(seg(t, MELT, MELT + 900));
      for (let i = 0; i < RP.length; i++) { // 光が地面に着いた所だけが明るくなる（強弱は光と同じ）
        const r = RP[i], thick = i < 2, g = io(seg(t, thick ? STRIKE - 450 + i * 300 : RAYS + (i - 2) * 250, thick ? STRIKE + 350 + i * 300 : RAYS + (i - 2) * 250 + 1000)), on = seg(g, .82, 1) * dark * flick(i * 5 + 30, time) * (1 - gone * .8) * (1 - bye), k = thick ? 2 : 1;
        if (on <= .004) continue;
        floorPool.put(r.x - .22 * k, r.y, .05, 1.5 * k, .74 * k, 0, [1., .64, .12], on * .46); // 斜めに差す光の当たりは、差す向きに長く伸びる
        floorPool.put(r.x - .02 * k, r.y, .056, .46 * k, .3 * k, 0, [1., .9, .6], on * .3);
        cardLight.put(r.x, r.y, .1, .85 * k, .55 * k, 0, [1., .76, .3], on * (thick ? .13 : .085));
      }
      const pl = io(seg(t, STRIKE - 450, STRIKE)) * (1 - io(seg(t, MELT + 100, MELT + 500))), gw = Math.pow(seg(t, STRIKE, MELT), 1.2);
      if (pl > .01) {
        floorPool.put(foeAt.x, foeAt.y, .08, 1.7 + gw * 1.2, 1.8 + gw * 1.2, 0, [1., .6, .08], pl * (.55 + .25 * gw));
        floorPool.put(foeAt.x, foeAt.y, .086, .8 + gw * .6, .9 + gw * .6, 0, [1., .94, .72], pl * (.6 + .3 * gw));
        cardLight.put(foeAt.x, foeAt.y, .14, 1.2 + gw * .8, 1.3 + gw * .8, 0, [1., .84, .45], pl * (.1 + .12 * gw));
      }
      for (let i = 0; i < 8; i++) floorDark.put(board.x + (((H(i + 730) + time * (.012 + H(i + 731) * .012)) % 1) - .5) * board.w * 1.3, board.y + (H(i + 732) - .5) * board.h * .9, .04, 1.3 + H(i + 733) * 1.1, .9 + H(i + 734) * .6, H(i + 735) * 3.14, [.002, .004, .022], dark * .55 * (1 - bye));
    }
    floorPool.end(); cardLight.end(); floorDark.end();
    flash(A.set(foeAt.x, foeAt.y, .6), .6 + out(seg(t, STRIKE, STRIKE + 700)) * 3.2, (t > STRIKE && t < STRIKE + 700) ? (1 - seg(t, STRIKE, STRIKE + 700)) * .2 : 0);
    st.render(shake);
  };

  const layout = (W_, H_, buf) => st.layout(W_, H_, buf);
  return {
    end: END, layout, draw, low: [bg.m, drift.mesh, ray.mesh, cFar.mesh, cSea.mesh, cMid.mesh, cOver.mesh, cSide.mesh, fog2.mesh, floorPool.mesh, floorDark.mesh, mSky.mesh, mBoard.mesh],
    arrive: (ctx.targets || []).map(() => ARRIVE),
    white: t => Math.max(.3 * Math.pow(seg(t, STRIKE, MELT - 150), 1.5), io(seg(t, MELT - 120, MELT + 90))) * (1 - io(seg(t, MELT + 380, MELT + 1700))), // 明転：徐々に白くなり、最後に一気に全画面白、白から戻る
    // 明転：相手の札を打つ光で画面が白くなり、白の中で札が消え、白から戻る
    light: t => 1 - .85 * io(seg(t, DARK, 900)) * (1 - io(seg(t, END - 1500, END - 300))),
    cues: { thin: Array.from({ length: 9 }, (_, i) => (RAYS + i * 250) / 1000), rise: RISE / 1000, turn: [(LOCK - 200) / 1000, (LOCK + 1300) / 1000], beam: (STRIKE - 450) / 1000, strike: STRIKE / 1000, melt: MELT / 1000, back: BACK / 1000, end: END / 1000 },
    warm: [300, 1200, 2300, 3300, 4300, 5700, 7500, 8300, 9500],
  };
}
