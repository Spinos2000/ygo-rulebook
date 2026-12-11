// 暗黒界の取引（段階①アニメーション。効果音・BGMと最初の点検は後）。傾く卓の見本 lab-45.html?card=dealing で使う。
// 効果：お互いにデッキから1枚ドローし、その後ドローしたプレイヤーは手札を1枚選んで捨てる（今回は自分の側だけ）
// 流れ：黒・灰・銀・白の体積の霧が机の面にひろがり、不気味な世界になる → 左の暗闇から黒い鎧の悪魔の手が伸びて、1枚の札をつまんで差し出す
//      → 札が手札に加わる → 右から悪魔の手が現れて待つ → 手札から捨てる1枚をタップ（1回目で大きく、2回目で確定）
//      → 悪魔の手が札をつまみ、霧の中を墓地へ運んで落とす。霧が晴れる
// 6素材：メイン背景＝暗黒界（黒〜濃い灰の鎧の板を敷いた床）／背景エフェクト＝机の面に流れる黒・灰・銀・白の体積の霧（必須22）
//       ／メインオブジェクト＝悪魔の手（黒い鎧の籠手。ごつい塊で、指は粗い影）／メインオブジェクトエフェクト＝霧の中から立ちのぼって現れ、つまむ・差し出す・持ち去る動き
//       ／サブオブジェクト＝差し出される札と捨てられる札／メインエフェクト＝霧がひろがって世界が変わる
// 座標は卓と同じ（x＝右、y＝相手側、z＝卓から上）。地面（z=0）より下は切って、手が霧の中から出てくるのを見せる
// 必須事項13：霧は視線に沿って濃さを積む体積（レイマーチ）、手はごつい立体（平らな絵・円・筋・オーブにしない）
import { THREE, LIGHT } from './lab-3d.js';
import { seg, io, out, lerp } from './lab-common.js';
import { begin, stage, tex, makeCard, CW, CH, cardBack, at3d, V } from './lab-momo.js?v=20261205230933';
import { softMotes } from './lab-soft.js?v=20261205230933';

const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };
const smoother = x => x * x * x * (x * (x * 6 - 15) + 10);
const SILV = [.85, .88, 1.0], WHITE = [1.5, 1.5, 1.7], VIO = [.55, .35, 1.0], ASH = [.5, .5, .56];
const N3 = `float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
const VERT_WP = 'varying vec3 wp; void main(){ vec4 w = modelMatrix * vec4(position, 1.); wp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';

// 時刻（ms）。0＝発動モーションの後。HOLD で止まって手札を選ぶのを待つ
const SPREAD0 = 80, SPREAD1 = 1500, L0 = 500, L1 = 1500, FLIP0 = 1450, FLIP1 = 1950, DEAL0 = 1900, ADD = 2500, ADD1 = 2850, L2 = 2800, L3 = 3500, R0 = 2900, R1 = 3700, HOLD = 3900;
// 選んだ後（HOLD から）：右の手が札へ → つまむ → 霧の中を墓地へ → 落とす → 沈む
const T0 = HOLD, REACH = HOLD + 700, PINCH = HOLD + 950, CARRY = HOLD + 1150, DROP = HOLD + 2250, SINK = HOLD + 2600, CAST = HOLD + 2500, END = HOLD + 4100;

/* ---------- メイン背景：暗黒界の床。黒〜濃い灰の鎧の板を段をずらして敷きつめ、縁は削れて銀色に光る。手の近くの光は板のへこみに沿って照らし、
 *  霧の影・手と札の影が落ち、光の当たる所だけ銀の細かい反射がきらめく（GL＝光、SH＝影を落とす物の位置と大きさ） ---------- */
function floor(scene, K) {
  const u = { alpha: { value: 0 }, time: { value: 0 }, uK: { value: K }, SP: { value: new THREE.Vector3(0, 0, 0) }, GL: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, 0, .12)) }, GC: { value: [[1.3, 1.35, 1.7], [1.3, 1.35, 1.7], [.5, .35, .8]].map(c => new THREE.Vector3(...c)) }, SH: { value: [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector4(0, 0, 0, 0)) } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(34, 46), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vq0; void main(){ vq0 = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, -1.1, 1.); }',
    fragmentShader: `varying vec2 vq0; uniform float alpha, time, uK; uniform vec3 SP, GC[3]; uniform vec4 GL[3], SH[6]; ${N3}
      float ht(vec2 p, out float seam){
        vec2 p0 = p; float fd = 1. - smoothstep(3., 8., length(p)); vec2 s = vec2(7., 5.); float row = floor(p.y / s.y); p.x += mod(row, 2.) * s.x * .5 + sin(row * 3.7) * .5;
        vec2 c = fract(p / s), d = min(c, 1. - c) * s; float e = min(d.x, d.y); seam = (1. - smoothstep(.0, .16, e)) * fd;
        float bevel = smoothstep(.0, .4, e);
        return bevel * .3 * fd + n3(vec3(p0 * 1.3, 3.)) * .14 + n3(vec3(p0 * 4., 4.)) * .03 * fd - seam * .16;
      }
      void main(){
        vec2 vq = vq0; float sm0, sm1, sm2;
        float h0 = ht(vq, sm0), hx = ht(vq + vec2(.05, 0.), sm1), hy = ht(vq + vec2(0., .05), sm2);
        vec3 nrm = normalize(vec3(-(hx - h0) / .05 * .5, -(hy - h0) / .05 * .5, 1.));
        float wear = n3(vec3(vq * .7, 9.)) * .6 + n3(vec3(vq * 1.9, 10.)) * .4;
        vec3 alb = mix(vec3(.008, .008, .012), vec3(.085, .085, .1), smoothstep(.2, .85, wear) * (.5 + .5 * h0)) + vec3(.5, .52, .6) * (sm0 * .05 * (.4 + wear));   // 縁が削れて銀色
        float sh = 0.; for (int i = 0; i < 6; i++) { vec4 S = SH[i]; if (S.w < .001) continue; vec2 dv = S.xy - vq; sh += exp(-dot(dv, dv) / (S.w * S.w)) * exp(-S.z / (S.w * 2.2)); }   // 手と札の影（高いほど薄くひろがる）
        float shadow = 1. - min(.82, sh * .8);
        float fogSh = smoothstep(.4, .64, n3(vec3(vq / (uK * 2.4) + vec2(time * .05, -time * .02), 4.)));   // 霧の影（霧といっしょに流れる）
        vec3 col = alb * .3 * (1. - .5 * fogSh) * mix(1., shadow, .6);
        float lit = 0.;
        for (int i = 0; i < 3; i++) {
          vec4 L = GL[i]; if (L.z < .003) continue;
          vec2 dv = L.xy - vq; float d = length(dv), at = exp(-d * d * L.w) * L.z; lit += at;
          vec3 ld = normalize(vec3(dv, 1.4)), vd = normalize(vec3(0., -.5, 1.)); float df = max(dot(nrm, ld), 0.), sp = pow(max(dot(nrm, normalize(ld + vd)), 0.), 24.);
          col += (alb * GC[i] * (.35 + 1.6 * df) * at * 2.2 + GC[i] * sp * at * (.1 + sm0 * .15)) * shadow * (1. - .45 * fogSh);
        }
        float gl = pow(max(0., h3(vec3(floor(vq * 38.), 7. + floor(time * 1.5))) - .985) * 60., 1.) * (1. - smoothstep(3., 9., length(vq)));   // 銀の細かい反射：光の当たる所だけきらめく
        col += vec3(.9, .92, 1.15) * gl * min(lit * lit, 1.) * .8 * shadow;
        col *= 1. - smoothstep(5., 17., length(vq)) * .88;
        col = mix(vec3(dot(col, vec3(.33))), col, .85);
        float edge = length(vq - SP.xy) + (n3(vec3(vq * .5, 2.)) - .5) * 4.;
        float reveal = 1. - smoothstep(SP.z - 5., SP.z, edge);                       // 世界の変わる範囲：中心から外へひろがる（縁は霧がまぎらわす）
        col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .003;
        gl_FragColor = vec4(max(col, 0.), alpha * reveal); }` }));
  m.renderOrder = -3; m.frustumCulled = false; scene.add(m);
  return { m, u };
}

/* ---------- 光の筋（霧の中に上から差す冷たい白い光）：細長い筒の体積。noiseTex は筋のゆらぎ ---------- */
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
        float mi = smoothstep(.34, .78, texture2D(map, vec2(vu.x * 2. + p, vz * 1.1 - time * .22)).r);
        float fade = smoothstep(0., .08, vz) * pow(1. - smoothstep(.1, 1., vz), 1.3);
        float body = pow(k, 4.) * (.18 + 1.1 * mi), core = pow(k, 24.) * .22;
        gl_FragColor = vec4(mix(c, vec3(1.2, 1.25, 1.5), core), a * (body * .6 + core * .6) * fade); }` }), N);
  mesh.frustumCulled = false; mesh.renderOrder = order; mesh.count = 0; const o = new THREE.Object3D(), d = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), col = new THREE.Color(); let n = 0;
  mesh.setColorAt(0, col); scene.add(mesh);
  return { mesh,
    begin(time) { n = 0; u.time.value = time; },
    put(from, to, r0, r1, a, rgb, phase) { if (n >= N || a <= .005) return; d.copy(to).sub(from); const len = d.length(); if (len < .05) return; o.position.copy(from).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(Z, d.divideScalar(len)); o.scale.set(1, 1, len); o.updateMatrix(); mesh.setMatrixAt(n, o.matrix); prm.array.set([r0, r1, a, phase], n * 4); mesh.setColorAt(n++, col.setRGB(rgb[0], rgb[1], rgb[2])); },
    end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; prm.needsUpdate = true; mesh.visible = n > 0; } };
}


/* ---------- 机の面に流れる霧：体積（レイマーチ）。3層：奥の白い霞（高く・ゆっくり）／中間の銀灰／手前の濃い黒灰（低く・速く）。
 *  層ごとに流れる速さと模様の大きさが違う。手の先・札のまわりでは霧が渦を巻く（SW）、手の光が霧に映って光の柱になる（SG）（必須事項22） ---------- */
const LAYERS = {
  far:   { h: 2.7, sc: '3.2, 3.2, 1.6', spd: .028, thr: '.36, .58', dens: 5.5, fall: 1.1, lo: '.10, .105, .125', hi: '.78, .8, .92', amax: .7, seed: 0, mix: .7 },     // 奥の白い霞
  mid:   { h: 1.7, sc: '2.3, 2.3, 1.2', spd: .06, thr: '.38, .58', dens: 8.5, fall: 1.8, lo: '.05, .052, .065', hi: '.46, .48, .56', amax: .85, seed: 12.5, mix: .75 },  // 中間の銀灰
  front: { h: 1.15, sc: '1.7, 1.7, 1.0', spd: .105, thr: '.48, .66', dens: 7., fall: 2.8, lo: '.006, .006, .01', hi: '.2, .21, .26', amax: .6, seed: 31.7, mix: 1. },       // 手前の濃い黒灰
};
function fogLow(scene, board, K, kind, order) {
  const Ly = LAYERS[kind], Hf = Ly.h * K, bmin = new THREE.Vector3(board.x - board.w * .62, board.y - board.h * .52, .02), bmax = new THREE.Vector3(board.x + board.w * .62, board.y + board.h * .52, .02 + Hf);
  const u = { uW: { value: new THREE.Matrix4() }, time: { value: 0 }, k: { value: 0 }, bmin: { value: bmin }, bmax: { value: bmax }, K: { value: K }, SP: { value: new THREE.Vector3(0, 0, 0) },
    SG: { value: [0, 1, 2].map(() => new THREE.Vector3()) }, SW: { value: [0, 1, 2].map(() => new THREE.Vector3()) } };
  const STEPS = LIGHT ? 7 : kind === 'front' ? 9 : 11;
  const m = new THREE.Mesh(new THREE.BoxGeometry(bmax.x - bmin.x, bmax.y - bmin.y, Hf), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, side: THREE.FrontSide,
    vertexShader: VERT_WP,
    fragmentShader: `varying vec3 wp; uniform mat4 uW; uniform vec3 bmin, bmax, SG[3], SW[3], SP; uniform float time, k, K; ${N3}
      float dens(vec3 p){
        float boost = 0.;
        for (int j = 0; j < 3; j++) { vec2 v = p.xy - SW[j].xy; float r = length(v) / K, f = exp(-r * r * 1.1) * SW[j].z; float an = f * 3.4, c = cos(an), s = sin(an); p.xy = SW[j].xy + mat2(c, -s, s, c) * v; boost += f * .55; }   // 渦：手の先・札のまわりで霧がねじれて濃くなる
        vec3 q = (p - bmin) / (bmax - bmin); float hg = q.z;
        vec3 s = p / (K * vec3(${Ly.sc})), w = vec3(time * ${Ly.spd}, -time * ${Ly.spd * .45}, time * .012);
        float n = n3(s + w + ${Ly.seed.toFixed(1)}) * .55 + n3(s * 2.1 - w * 1.4 + 7.3) * .3 + n3(s * 4.3 + w * .6 + 2.1) * .15;
        float shape = smoothstep(${Ly.thr}, n);
        float vert = exp(-hg * ${Ly.fall.toFixed(1)}) * (1. - smoothstep(.72, 1., hg)) * (.3 + .7 * smoothstep(.0, .1, hg));
        float edge = smoothstep(.0, .22, min(min(q.x, 1. - q.x), min(q.y, 1. - q.y)));
        float rv = 1. - smoothstep(SP.z - 3. * K, SP.z, length(p.xy - SP.xy) + (n3(p / K * .4) - .5) * 3. * K);       // ひろがる範囲
        return shape * (1. + boost) * vert * edge * rv;
      }
      void main(){
        vec3 ro = (uW * vec4(cameraPosition, 1.)).xyz, rd = normalize((uW * vec4(wp, 1.)).xyz - ro);
        vec3 inv = 1. / rd, t0 = (bmin - ro) * inv, t1 = (bmax - ro) * inv, tmin = min(t0, t1), tmax = max(t0, t1);
        float ta = max(max(tmin.x, tmin.y), max(tmin.z, 0.)), tb = min(min(tmax.x, tmax.y), tmax.z);
        if (tb <= ta) discard;
        float dt = (tb - ta) / float(${STEPS}), tt = ta + dt * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        vec3 acc = vec3(0.); float A = 0.;
        for (int i = 0; i < ${STEPS}; i++) {
          vec3 p = ro + rd * tt; float hz = 0.; for (int j = 0; j < 3; j++) hz += SG[j].z * exp(-length(p.xy - SG[j].xy) / (1.3 * K));
          float d = dens(p + vec3(sin(p.y * 5. / K + time * 1.6 + p.z * 2.), cos(p.x * 4.5 / K - time * 1.3), 0.) * K * (.08 + .12 * min(hz, 1.5)));   // 手の近くで霧がかき乱される
          if (d > .005) {
            float hg = clamp((p.z - bmin.z) / (bmax.z - bmin.z), 0., 1.);
            vec3 col = mix(vec3(${Ly.lo}), vec3(${Ly.hi}), smoothstep(.1, .95, hg) * (.55 + .45 * d)) * ${Ly.mix.toFixed(2)};     // 下は暗く、上ほど銀・白
            float wisp = n3(vec3(p.xy / (K * 1.3) + vec2(time * .14, -time * .06), p.z / K * 2.)); col += vec3(.6, .62, .72) * smoothstep(.55, .85, wisp) * (.2 + .8 * hg) * .55 * ${kind === 'front' ? '.2' : '1.'};     // 流れる白い筋
            for (int j = 0; j < 3; j++) { float r = length(p.xy - SG[j].xy) / K; col += (j == 2 ? vec3(.5, .34, .95) : vec3(1., 1.04, 1.25)) * SG[j].z * (exp(-r * r * .9) * .7 + exp(-r * r * 4.) * .25) * (.45 + .55 * hg) * .42; }   // 手の光の柱が霧に映る
            float a = 1. - exp(-d * ${Ly.dens.toFixed(1)} * dt / K); col *= 1. - .4 * A;
            acc += (1. - A) * a * col; A += (1. - A) * a;
          }
          tt += dt;
        }
        if (A < .004) discard;
        vec3 qe = (ro + rd * ta - bmin) / (bmax - bmin); float fe = smoothstep(.0, .3, min(min(qe.x, 1. - qe.x), min(qe.y, 1. - qe.y)));
        gl_FragColor = vec4(acc / A, smoothstep(.1, .75, A) * ${Ly.amax.toFixed(2)} * k * fe);
      }`.replaceAll('${STEPS}', String(STEPS)) }));
  m.position.set(board.x, board.y, .02 + Hf / 2); m.renderOrder = order; m.frustumCulled = false; m.visible = false; scene.add(m);
  return { m, u };
}


/* ---------- 銀の反射用の周りの景色：暗い空間に、白い細長い明かり（上・左右）。金属の縁が白く光る ---------- */
let SILVER_ENV = null;
function silverEnv(renderer) {
  if (SILVER_ENV) return SILVER_ENV;
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'varying vec3 p; void main(){ vec3 d = normalize(p); vec3 c = mix(vec3(.004,.004,.008), vec3(.07,.075,.1), smoothstep(-.4,.9,d.z)); gl_FragColor = vec4(c, 1.); }' })));
  const panel = (x, y, z, w, h, r, g, b) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  panel(0, 1, 7, 9, 1.2, 5, 5.2, 6); panel(-7, 0, 3, 1, 8, 3.2, 3.4, 4.2); panel(7, 0, 3, 1, 8, 3.2, 3.4, 4.2); panel(0, -7, 2, 7, 1, 2, 2.1, 2.6); panel(3, 5, 5, 3, 3, 2.2, 2.2, 2.8);
  const pm = new THREE.PMREMGenerator(renderer); SILVER_ENV = pm.fromScene(s, .02).texture; pm.dispose();
  return SILVER_ENV;
}

/* ---------- 悪魔の手：黒い鎧の籠手。ごつい塊で、指は粗い影。手首から先が +X（指の向き）、+Z が手の甲。
 *  金属の質感（銀の反射・縁の白い光・黒の深い影）。手首より後ろは霧に溶けて消える（根元ほど透ける）。
 *  pose：grip＝握り（0で開く〜1で握る）／pinch＝人差し指と親指でつまむ（0で開く〜1でつまむ） ---------- */
function demonHand(scene, K, clipPlane, left, env) {
  const root = new THREE.Group(), flip = new THREE.Group(); root.add(flip); root.scale.setScalar(.84); flip.scale.y = left ? -1 : 1;
  const fade = { uWr: { value: new THREE.Vector3() }, uFw: { value: new THREE.Vector3(1, 0, 0) }, uFl: { value: new THREE.Vector2(2.4 * K, .5 * K) } };
  const patch = mt => { mt.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, fade);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform vec3 uWr, uFw; uniform vec2 uFl;').replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a *= smoothstep(-uFl.x, -uFl.y, dot(vWP - uWr, uFw));');   // 手首より後ろは霧に溶ける
  }; return mt; };
  const base = { flatShading: true, transparent: true, side: THREE.DoubleSide, clippingPlanes: [clipPlane], envMap: env };
  const dark = patch(new THREE.MeshStandardMaterial({ ...base, color: 0x0b0b10, metalness: .85, roughness: .34, envMapIntensity: 1.5, emissive: 0x020204 }));
  const trim = patch(new THREE.MeshStandardMaterial({ ...base, color: 0xb4b8c6, metalness: 1, roughness: .26, envMapIntensity: 1.9, emissive: 0x0a0a0e }));
  const edge = patch(new THREE.MeshStandardMaterial({ ...base, color: 0x2a2a33, metalness: .9, roughness: .4, envMapIntensity: 1.4 }));
  const mats = [dark, trim, edge];
  const plate = (l, w, h, bev = .035) => {   // 角を落とした板（長さ l・幅 w・厚み h）。面を粗く分けて、ごつい塊に見せる
    const s = new THREE.Shape(); s.moveTo(-l / 2, -w / 2); s.lineTo(l / 2 - .06, -w / 2); s.lineTo(l / 2, -w / 2 + .05); s.lineTo(l / 2, w / 2 - .05); s.lineTo(l / 2 - .06, w / 2); s.lineTo(-l / 2, w / 2); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 1, curveSegments: 1 }); g.translate(0, 0, -h / 2); g.scale(K, K, K); return g;
  };
  const add = (parent, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const mm = new THREE.Mesh(geo, mat); mm.position.set(x * K, y * K, z * K); mm.rotation.set(rx, ry, rz); mm.frustumCulled = false; mm.renderOrder = 3; parent.add(mm); return mm; };
  const ring = (x, r, wd, mat) => { const g = new THREE.CylinderGeometry(r * K, r * K * 1.04, wd * K, 8, 1); g.rotateZ(Math.PI / 2); g.rotateX(Math.PI / 8); add(flip, g, mat, x, 0, 0); };
  // 前腕：八角の筒を重ね、肘へ向けて太く。背に板と棘、手首に広がる縁
  const fore = new THREE.CylinderGeometry(.5 * K, .76 * K, 2.8 * K, 8, 1); fore.rotateZ(Math.PI / 2); fore.rotateX(Math.PI / 8);
  add(flip, fore, dark, -1.4, 0, 0);
  ring(-.12, .66, .16, trim); ring(-.4, .6, .3, edge); ring(-.75, .7, .12, trim); ring(-1.15, .72, .32, edge); ring(-1.6, .8, .14, trim); ring(-2.05, .86, .34, edge);
  add(flip, plate(1.6, .66, .12), trim, -.95, 0, .6, 0, -.1, 0); add(flip, plate(1.2, .5, .1), dark, -.75, 0, .72, 0, -.1, 0);
  for (const x of [-1.8, -1.3, -.85, -.4]) add(flip, new THREE.ConeGeometry(.12 * K, .62 * K, 4), trim, x, 0, .86, 0, 0, -Math.PI / 2 + .6);   // 背の棘
  for (const y of [-.6, .6]) add(flip, plate(1.1, .2, .09), trim, -.55, y, .05, 0, 0, y > 0 ? .25 : -.25);    // 手首の左右の板
  // 手の甲・手のひら：段のある板を重ねる
  add(flip, plate(.88, 1.05, .34), dark, .42, 0, 0);
  add(flip, plate(.62, .95, .1), trim, .5, 0, .21); add(flip, plate(.4, .8, .08), edge, .36, 0, .3); add(flip, plate(.22, .7, .07), trim, .22, 0, .33);
  for (const y of [.33, .11, -.11, -.32]) { add(flip, new THREE.BoxGeometry(.15 * K, .17 * K, .13 * K), trim, .9, y, .12); add(flip, new THREE.ConeGeometry(.06 * K, .2 * K, 4), trim, .96, y, .24, 0, 0, -Math.PI / 2); }   // 指のつけ根の関節板と小さな棘
  // 指：3関節。各節は粗い板を重ね、関節に角の立った塊、先に長い爪
  const finger = (y, lens, wd) => {
    const g = new THREE.Group(); g.position.set(.88 * K, y * K, 0); flip.add(g);
    const joints = []; let parent = g, at = 0;
    lens.forEach((len, i) => {
      const j = new THREE.Group(); j.position.x = at * K; parent.add(j); joints.push(j);
      add(j, plate(len, wd * (1 - i * .08), .2 * (1 - i * .06)), i === 1 ? edge : dark, len / 2, 0, 0);
      add(j, plate(len * .62, wd * .68, .07), trim, len * .5, 0, .14 * (1 - i * .06));
      add(j, plate(len * .3, wd * .9, .05), edge, len * .2, 0, .17 * (1 - i * .06));
      if (i > 0) add(j, new THREE.OctahedronGeometry(.1 * K, 0), trim, .01, 0, .09, 0, .7, .4);     // 関節の角
      parent = j; at = len;
    });
    const tip = new THREE.Group(); tip.position.x = lens[2] * K; parent.add(tip);
    add(tip, new THREE.ConeGeometry(.095 * K, .42 * K, 4), trim, .14, 0, -.03, 0, 0, -Math.PI / 2);   // 爪
    return { g, joints, tip };
  };
  const fingers = [finger(.33, [.36, .3, .26], .21), finger(.11, [.4, .33, .28], .21), finger(-.11, [.37, .31, .27], .2), finger(-.32, [.3, .25, .22], .18)];
  // 親指：手首の内側から斜めに出て、先を人差し指へ向ける
  const th = new THREE.Group(); th.position.set(.3 * K, .58 * K, -.06 * K); flip.add(th);
  const thumbJ = []; { let parent = th, at = 0; for (const len of [.44, .36, .3]) { const j = new THREE.Group(); j.position.x = at * K; parent.add(j); thumbJ.push(j); add(j, plate(len, .24, .22), dark, len / 2, 0, 0); add(j, plate(len * .6, .15, .07), trim, len * .5, 0, .14); add(j, plate(len * .3, .2, .05), edge, len * .2, 0, .17); parent = j; at = len; }
    const tip = new THREE.Group(); tip.position.x = .3 * K; parent.add(tip); add(tip, new THREE.ConeGeometry(.1 * K, .4 * K, 4), trim, .13, 0, -.03, 0, 0, -Math.PI / 2); thumbJ.tip = tip; }
  const markIdx = new THREE.Object3D(), markTh = new THREE.Object3D(); fingers[0].joints[2].add(markIdx); markIdx.position.set(.3 * K, 0, -.1 * K); thumbJ[2].add(markTh); markTh.position.set(.3 * K, 0, .1 * K);
  const pose = (grip, pinch, sway) => {
    const o = [.12, .18, .14], c = [.95, 1.1, .8];
    fingers.forEach((f, i) => {
      const pin = i === 0 ? pinch : 0, k = i === 0 ? Math.max(grip * .7, pin * .8) : Math.max(grip, pinch * .95);
      f.joints.forEach((j, n) => { j.rotation.y = lerp(o[n] + Math.sin(sway * 1.3 + i * .8 + n) * .05 * (1 - k), c[n], k) * (n === 0 ? .9 : 1); j.rotation.z = (i - 1.5) * -.06 * (1 - k); });
    });
    th.rotation.set(lerp(.2, -.55, pinch), lerp(.25, .6, pinch) * (1 - grip) + grip * .5, lerp(.75, -.05, Math.max(pinch, grip * .8)));
    thumbJ.forEach((j, n) => { j.rotation.y = lerp(.05, [.25, .35, .3][n], Math.max(pinch, grip * .8)); });
  };
  pose(0, 0, 0);
  scene.add(root);
  const wp = new THREE.Vector3(), fw = new THREE.Vector3();
  return { root, pose, markIdx, markTh,
    setOpacity: a => { for (const mt of mats) mt.opacity = a; root.visible = a > .01; },
    sync() { root.updateMatrixWorld(true); root.getWorldPosition(wp); fw.setFromMatrixColumn(root.matrixWorld, 0).normalize(); fade.uWr.value.copy(wp); fade.uFw.value.copy(fw); } };
}


/* ---------- 画面の押す所（手札から捨てる1枚を選ぶ） ---------- */
function panel(C, pick) {
  const box = document.createElement('div');
  box.id = 'dealing'; box.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:8;display:none';
  const css = document.createElement('style');
  css.textContent = `html,body{user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
#dealing button{position:absolute;left:0;top:0;margin:0;padding:0;border:0;background:none;min-height:0;touch-action:manipulation;pointer-events:auto;cursor:pointer;border-radius:8px}
#dealing button:focus-visible{outline:3px solid #fff;outline-offset:2px}
#dealing .cap{position:absolute;left:50%;transform:translateX(-50%);padding:1px 8px 2px;border-radius:9px;background:#5a5a68;color:#fff;font-size:12px;font-weight:800;line-height:1.4;white-space:nowrap;box-shadow:0 0 10px rgba(0,0,0,.6);pointer-events:none}
#dealing .ask{position:absolute;left:50%;top:54px;transform:translateX(-50%);padding:5px 14px 6px;border-radius:12px;background:rgba(14,14,20,.9);border:2px solid #b8bccb;color:#fff;font-size:15px;font-weight:800;line-height:1.35;white-space:nowrap;box-shadow:0 0 18px rgba(170,170,200,.45);pointer-events:none}
#dealing .ask i{font-style:normal;font-size:12px;opacity:.8;margin-left:8px}
#dealing button.back{left:50%;top:96px;transform:translateX(-50%);padding:6px 16px 7px;min-height:44px;border-radius:12px;background:rgba(14,14,20,.94);border:2px solid #b8bccb;color:#fff;font-size:14px;font-weight:800;line-height:1.3;white-space:nowrap;box-shadow:0 0 14px rgba(170,170,200,.4)}`;
  box.appendChild(css);
  const ask = document.createElement('div'); ask.className = 'ask'; ask.setAttribute('role', 'status'); box.appendChild(ask);
  const back = document.createElement('button'); back.type = 'button'; back.className = 'back'; back.dataset.i = -1; back.textContent = '↩ 選び直す'; back.setAttribute('aria-label', '選んだ札を取り消して選び直す'); back.style.display = 'none'; box.appendChild(back);
  const spots = [];   // 手札の枚数に合わせて作る
  const sync = list => {
    while (spots.length < list.length) {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.i = spots.length;
      const cap = document.createElement('span'); cap.className = 'cap'; cap.textContent = '捨てる';
      box.appendChild(b); box.appendChild(cap); spots.push({ b, cap });
    }
    spots.forEach((s, i) => { s.b.setAttribute('aria-label', list[i] ? `手札の${list[i].el.getAttribute('aria-label') || 'カード'}を捨てる` : ''); });
  };
  box.addEventListener('pointerdown', e => { const el = e.target.closest('button'); if (el && e.isPrimary && !(e.button > 0)) pick(+el.dataset.i); });
  box.addEventListener('click', e => { const el = e.target.closest('button'); if (el && e.detail === 0) pick(+el.dataset.i); });
  C.ui.appendChild(box);
  return { box, spots, ask, back, sync };
}

/** ctx.dealing：lab-dealing-table.js の prepare の戻り値（+ ui）／cast：{ face, from, to, gy } */
export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene, camera } = st, C = ctx.dealing;
  ctx.renderer.localClippingEnabled = true;
  const board = at3d(ctx.board) || { x: 0, y: 0, w: 5.6, h: 8 }, bx = board.x, by = board.y, bh = board.h;
  const cc = ctx.cast, to = cc ? cc.to : { x: bx, y: by - bh * .28, w: .7 }, K = to.w / .86, kc = to.w / CW;
  const back = tex(cardBack());
  const gy = cc ? cc.gy : { x: bx + board.w * .4, y: by - bh * .4, w: .6 };

  const bg = floor(scene, K), fogFar = fogLow(scene, board, K, 'far', -1.4), fogMid = fogLow(scene, board, K, 'mid', -1.3), fogFront = fogLow(scene, board, K, 'front', 4), FOGS = [fogFar, fogMid, fogFront];
  const env = silverEnv(ctx.renderer), beams = shafts(scene, 8, 3.4);
  const clip = new THREE.Plane(), CLIP0 = new THREE.Plane(new THREE.Vector3(0, 0, 1), -.004);
  const HL = demonHand(scene, K, clip, true, env), HR = demonHand(scene, K, clip, false, env);
  const rimL = new THREE.PointLight(0xdfe6ff, 0, K * 9, 1.4), rimR = new THREE.PointLight(0xdfe6ff, 0, K * 9, 1.4), vio = new THREE.PointLight(0x9a6aff, 0, K * 7, 1.6), rimD = new THREE.DirectionalLight(0xb8c4ff, 1.1);
  rimD.position.set(2, -6, 5); scene.add(rimL, rimR, vio, rimD);
  const motes = softMotes(scene, LIGHT ? 140 : 260, { order: 3.5 }), halo = softMotes(scene, 10, { order: 3.42 });

  const make = face => { const holder = new THREE.Group(), card = makeCard(tex(face), back); holder.add(card); scene.add(holder); holder.visible = false; return { holder, card }; };
  const castCard = cc ? make(cc.face) : null, offer = make(C.drawn.face);
  const faceCards = new Map();   // 捨てる札の絵（手札の要素ごと）
  const faceOf = e => { let c = faceCards.get(e.el); if (!c) { c = make(e.face); faceCards.set(e.el, c); } return c; };
  for (const c of [offer, castCard]) if (c) for (const m of c.card.children) m.material.depthWrite = false;

  /* ---- 選ぶ ---- */
  const sel = { pre: -1, k: -1 };
  let cur = 0, onUi = () => {}, handShift = 0, confirmed = null;
  const choosing = () => cur >= HOLD - 1 && cur <= HOLD + 1 && sel.k < 0;
  const lastR = new Map(), liveRect = el => { const b = el.getBoundingClientRect(); if (b.width > 2 && b.height > 2) { const o = { left: b.left, top: b.top, width: b.width, height: b.height, bottom: b.bottom }; lastR.set(el, o); return o; } return lastR.get(el) || b; };
  const applyPre = list => list.forEach((h, k) => { const on = k === sel.pre, e = h.el; e.style.transition = 'scale .2s ease, translate .2s ease'; let dx = 0; if (on) { const had = e.style.translate; e.style.translate = ''; const r = e.getBoundingClientRect(), g = r.width * .09; dx = Math.min(0, innerWidth - 8 - (r.right + g)) + Math.max(0, 8 - (r.left - g)); e.style.translate = had; } e.style.scale = on ? '1.18' : ''; e.style.translate = on ? dx.toFixed(1) + 'px -18px' : ''; e.style.zIndex = on ? '60' : ''; });
  const ui = panel(C, i => {
    if (!choosing()) return; const list = C.list();
    if (i < 0) { if (sel.pre >= 0) { sel.pre = -1; applyPre(list); } onUi('back'); ctx.redraw?.(); return; }   // 選び直し：拡大をやめる
    if (sel.pre !== i) { sel.pre = i; applyPre(list); onUi('pick'); ctx.redraw?.(); return; }   // 1回目のタップ：その札を大きくする。2回目で確定
    sel.k = i; confirmed = list[i].el; sel.pre = -1; applyPre(list); onUi('place'); ctx.redraw?.(); });
  const dflt = list => Math.min(list.length - 1, sel.k >= 0 ? sel.k : list.length > 2 ? 1 : 0);
  // 手札を選ぶ間は、手札の列を引き上げて全部見えるようにする（選び終わったら元に戻す）
  const raiseHand = want => {
    const hb = C.hand; if (!hb) return;
    if (want && !handShift) { const low = Math.max(...[...hb.children].map(c => c.getBoundingClientRect().bottom)); handShift = Math.min(300, Math.max(0, low - (innerHeight - 14)) + 34); hb.style.transition = 'transform .35s ease'; hb.style.transform = `translateY(${-handShift}px)`; }
    else if (!want && handShift) { hb.style.transition = 'transform .35s ease'; hb.style.transform = ''; handShift = 0; }
  };
  const drawPanel = (t, list) => {
    const showing = t >= HOLD - 700 && t < HOLD + 400;
    if (ui.box.style.display !== (showing ? '' : 'none')) ui.box.style.display = showing ? '' : 'none';
    ui.sync(list);
    if (!showing) { return; }
    const waiting = choosing(); raiseHand(waiting);
    const a = seg(t, HOLD - 600, HOLD - 200) * (1 - seg(t, HOLD, HOLD + 250));
    ui.ask.style.opacity = waiting ? 1 : a; ui.ask.textContent = ''; ui.ask.append('捨てる手札を1枚選ぶ'); { const i = document.createElement('i'); i.textContent = sel.pre >= 0 ? 'もう1回タップで決定' : 'タップで大きく'; ui.ask.append(i); }
    const canBack = waiting && sel.pre >= 0; ui.back.style.display = canBack ? '' : 'none'; ui.back.style.pointerEvents = canBack ? 'auto' : 'none';
    ui.spots.forEach(({ b, cap }, i) => {
      const e = list[i]; if (!e) { b.style.display = cap.style.display = 'none'; return; }
      b.style.display = cap.style.display = '';
      const r = liveRect(e.el), on = waiting;
      b.style.pointerEvents = on ? 'auto' : 'none';
      const w = Math.max(44, r.width * .55 + 8), h = Math.max(44, Math.min(r.height, innerHeight - r.top) + 8);
      b.style.width = w + 'px'; b.style.height = h + 'px'; b.style.transform = `translate(${r.left + r.width / 2 - w / 2}px,${r.top + Math.min(r.height, innerHeight - r.top) / 2 - h / 2}px)`;
      const glow = on ? '0 0 0 3px #d4d8e6, 0 0 18px 4px rgba(190,196,230,.7)' : '';
      if (e.el.style.boxShadow !== glow) e.el.style.boxShadow = glow;
      cap.style.left = (r.left + r.width / 2) + 'px'; cap.style.top = Math.max(60, r.top - 20) + 'px';
      let capA = on ? 1 : 0;
      if (sel.pre >= 0) capA = i === sel.pre && on ? 1 : 0;
      if (capA > 0 && sel.pre !== i && list.some((q, j) => j > i && Math.abs(liveRect(q.el).left + liveRect(q.el).width / 2 - (r.left + r.width / 2)) < (cap.offsetWidth || 64) + 8)) capA = 0;
      cap.style.opacity = capA;
    });
  };

  /* ---- 画面の位置 → 盤の座標（手札・札の画面の位置と、3D の手・札をそろえる） ---- */
  const ray = new THREE.Raycaster(), inv = new THREE.Matrix4(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const onScreen = (sx, sy, z, out_) => {
    const parent = bg.m.parent; parent.updateMatrixWorld(); camera.updateMatrixWorld();
    ray.setFromCamera(ndc.set(sx / innerWidth * 2 - 1, 1 - sy / innerHeight * 2), camera); ray.ray.applyMatrix4(inv.copy(parent.matrixWorld).invert());
    plane.constant = -z; return ray.ray.intersectPlane(plane, out_) || out_.set(bx, by - bh * .5, z);
  };
  const A = V(0, 0, 0), B = V(0, 0, 0), C2 = V(0, 0, 0), Qf = new THREE.Quaternion(), Qc = new THREE.Quaternion(), Qp = new THREE.Quaternion(), Qz = new THREE.Quaternion(), QZ = V(0, 0, 1);
  const pxScale = (r, z) => { const a = onScreen(r.left + r.width / 2, r.top + r.height / 2, z, A).clone(), b = onScreen(r.left + r.width / 2 + 100, r.top + r.height / 2, z, B); return { p: a, s: a.distanceTo(b) / 100 }; };
  /** 札を画面の矩形 r に重ねる（k＝1で札がカメラを向いて、手札の札と同じ大きさ・形）。k＝0は盤の上に寝かせる */
  const settle = (obj, r, k, z, pk = 1) => {
    const { p, s } = pxScale(r, z), parent = bg.m.parent; parent.updateMatrixWorld(); camera.updateMatrixWorld();
    obj.holder.position.lerp(p, pk); Qp.setFromRotationMatrix(parent.matrixWorld); Qc.copy(camera.quaternion); Qf.copy(Qp).invert().multiply(Qc);   // カメラを向く姿勢
    obj.holder.quaternion.slerp(Qf, k); obj.card.scale.setScalar(lerp(obj.card.scale.x, r.width * s / CW, k));
  };
  const handPos = (kind, t) => 0;
  void handPos;

  // 手の位置：手首の点と向き。arm の根元は画面の外（霧の中）へ消える
  const place = (h, x, y, z, yaw, pitch, a) => {
    h.root.position.set(x, y, z); h.root.rotation.order = 'ZYX'; h.root.rotation.set(0, pitch, yaw); h.root.updateMatrix(); h.setOpacity(a); h.sync();
  };
  const tipMid = (h, out_) => { // 人差し指と親指の先の真ん中（盤の座標）
    h.root.updateMatrixWorld(true); const parent = bg.m.parent; inv.copy(parent.matrixWorld).invert();
    h.markIdx.getWorldPosition(A); h.markTh.getWorldPosition(B); return out_.copy(A).add(B).multiplyScalar(.5).applyMatrix4(inv);
  };
  const wl = (L, x, y, z) => { L.position.set(x, y, z).applyMatrix4(bg.m.parent.matrixWorld); };   // 光は世界の外にあるので、盤の座標を世界の座標へ直す
  const lights = (i, x, y, a) => { bg.u.GL.value[i].set(x - bx, y - by, a, .1); for (const f of FOGS) f.u.SG.value[i].set(x, y, a); };

  const SIDEY = by - bh * .36, XL = bx - board.w * .5, XR = bx + board.w * .5;
  let added = false, gone = null;
  const draw = t => {
    cur = t;
    const clock = Math.max(0, t) / 1000;
    const list = C.list(), n = list.length;
    // 手札の状態：引いた札が加わる／捨てる札が抜ける（時刻に合わせて作り直す）
    const want = t >= ADD; if (want !== added) { added = want; C.add(want); }
    const dsel = dflt(C.list()), listNow = C.list(), chosen = t > HOLD + 1 || sel.k >= 0 ? listNow[dsel] : null;
    const rm = t >= PINCH && chosen ? chosen.el : null; if (rm !== gone) { gone = rm; C.discard(rm, !!rm); }
    if (t < HOLD - 700 && handShift) raiseHand(false);
    { const parent = bg.m.parent; if (parent) { parent.updateMatrixWorld(); clip.copy(CLIP0).applyMatrix4(parent.matrixWorld); inv.copy(parent.matrixWorld).invert(); for (const f of FOGS) f.u.uW.value.copy(inv); } }

    const dim = io(seg(t, 0, 750)) * (1 - io(seg(t, END - 900, END - 100)));
    const spread = io(seg(t, SPREAD0, SPREAD1)), R = lerp(0, 36, spread) * K / .7;
    motes.begin(); halo.begin();

    // 背景（暗黒界の床）と机の面の霧（必須22）：始めから終わりまで
    const fogK = io(seg(t, 80, 900)) * (1 - io(seg(t, END - 900, END - 100)));
    bg.u.alpha.value = .97 * dim; bg.u.time.value = clock; bg.m.visible = dim > .002; bg.m.position.set(bx, by, 0); bg.u.SP.value.set(0, 0, R / K * .7);
    for (const f of FOGS) { f.u.time.value = clock; f.u.SP.value.set(bx, by - bh * .1, R); f.m.visible = fogK > .01; }
    fogFar.u.k.value = fogK * .9; fogMid.u.k.value = fogK; fogFront.u.k.value = fogK * .75;
    let heldAt = null, heldA = 0;

    const hand = C.hand.getBoundingClientRect();
    const midX = innerWidth / 2;
    // 引いた札が手札に入る位置（手札の右端。足した後は札の実際の位置）
    const newEl = listNow.find(e => e.drawn)?.el, last = listNow[Math.max(0, listNow.length - (newEl ? 2 : 1))]?.el, lr = last ? liveRect(last) : { left: midX - 30, top: hand.top, width: 60, height: 90 };
    const stepX = listNow.length > 1 ? (liveRect(listNow[1].el).left - liveRect(listNow[0].el).left) : lr.width * .5;
    const tr = newEl ? liveRect(newEl) : { left: lr.left + (n >= 2 ? stepX : lr.width * .4), top: lr.top, width: lr.width, height: lr.height };

    /* ---- 左の手：札をつまんで差し出し、手札へ入れる ---- */
    const aL = io(seg(t, L0, L0 + 500)) * (1 - io(seg(t, L2 + 100, L3)));
    const up = io(seg(t, L0, L1)), toHand = io(seg(t, DEAL0, ADD)), away = io(seg(t, L2, L3));
    const pinchL = io(seg(t, L0 + 250, L1 - 200)) * (1 - io(seg(t, ADD - 100, L2)));
    const offerAt = onScreen(midX - innerWidth * .1, hand.top - innerHeight * .17, K * 1.0, A).clone(), handAt = onScreen(tr.left + tr.width / 2, tr.top + tr.height * .35, K * .55, B).clone();
    const wx = lerp(lerp(XL - 2 * K, offerAt.x - 1.55 * K, up), handAt.x - 1.55 * K, toHand) - away * 3.2 * K, wy = lerp(lerp(SIDEY - .4 * K, offerAt.y, up), handAt.y, toHand), wz = lerp(lerp(-1.6 * K, offerAt.z, up), handAt.z, toHand) - away * 1.2 * K + Math.sin(clock * 1.6) * .04 * K;
    HL.pose(.15 * (1 - pinchL), pinchL, clock);
    place(HL, wx, wy, wz, lerp(.12, .0, up) + away * -.25, lerp(.35, .0, up) + toHand * .12 + away * .3, aL);
    HL.root.visible = aL > .01;
    // 差し出された札：つままれて現れ、表向きに返り、手札へ
    const oOn = t >= L0 + 300 && t < ADD1 + 50;
    offer.holder.visible = oOn;
    if (oOn) {
      tipMid(HL, C2); const fl = io(seg(t, FLIP0, FLIP1)), fan = smoother(seg(t, ADD - 650, ADD));
      const fwd = Math.cos(.0) * 1;
      offer.holder.position.copy(C2).add(B.set(0, 0, 0)); offer.holder.position.x += CH * kc * .5 * fwd * .0;
      Qz.setFromAxisAngle(QZ, -Math.PI / 2 + HL.root.rotation.z); offer.holder.quaternion.copy(Qz);
      const flipQ = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI * (1 - fl)); offer.holder.quaternion.multiply(flipQ);   // 裏から表へ返る
      offer.holder.position.addScaledVector(V(Math.cos(HL.root.rotation.z), Math.sin(HL.root.rotation.z), 0), CH * kc * .45);
      offer.card.scale.setScalar(kc);
      if (fan > 0) settle(offer, tr, fan, handAt.z, fan);
      const hand0 = newEl ? smoother(seg(t, ADD, ADD1)) : 0;
      offer.card.opacity(1 - hand0); offer.card.children[0].material.opacity = (1 - hand0) ** 2; heldAt = offer.holder.position.clone(); heldA = (1 - hand0) * seg(t, L0 + 300, L0 + 700);
      if (newEl) newEl.style.opacity = String(Math.min(1, hand0 * 1.4));
    } else if (newEl) newEl.style.opacity = '';
    if (!newEl && t < ADD) offer.holder.visible = oOn;
    lights(0, wx + 1.6 * K, wy, aL * .9);
    wl(rimL, wx + 1.2 * K, wy, wz + 1.4 * K); rimL.intensity = aL * K * K * 5.5;

    /* ---- 右の手：待つ → 札をつまむ → 墓地へ運ぶ → 落とす ---- */
    const aR = io(seg(t, R0, R0 + 500)) * (1 - io(seg(t, SINK, SINK + 700)));
    const rise = io(seg(t, R0, R1)), reach = io(seg(t, T0, REACH)), carry = io(seg(t, CARRY, DROP)), sink = io(seg(t, SINK, SINK + 800));
    const pinchR = io(seg(t, REACH - 150, PINCH)) * (1 - io(seg(t, DROP - 100, DROP + 220)));
    const pr = chosen ? liveRect(chosen.el) : { left: midX - 30, top: hand.top, width: 60, height: 90 };
    const cardAt = onScreen(pr.left + pr.width / 2, pr.top + pr.height * .5, K * .5, C2).clone();
    const waitAt = V(XR - 2.1 * K, SIDEY + .2 * K, 1.0 * K), gyAt = V(gy.x, gy.y, .55 * K);
    const waitX = waitAt.x + Math.sin(clock * 1.3) * .08 * K, waitY = waitAt.y + Math.cos(clock * 1.1) * .06 * K;
    const toCard = V(cardAt.x + 1.55 * K, cardAt.y, cardAt.z + .1 * K);
    const px = lerp(lerp(XR + 2 * K, waitX, rise), toCard.x, reach), py = lerp(lerp(SIDEY, waitY, rise), toCard.y, reach), pz = lerp(lerp(-1.6 * K, waitAt.z, rise), toCard.z, reach);
    const cx2 = lerp(px, gyAt.x + 1.55 * K, carry), cy2 = lerp(py, gyAt.y, carry), cz2 = lerp(pz, gyAt.z, carry) + Math.sin(carry * Math.PI) * 1.3 * K - sink * 1.8 * K;
    HR.pose(.05 + .12 * Math.sin(clock * 1.7) ** 2 * (1 - reach), pinchR, clock + 3);
    place(HR, cx2, cy2, cz2, Math.PI + lerp(.1, 0, rise) + .12 * carry * Math.sign(gyAt.y - cy2 || 1), lerp(.35, .12, rise) + sink * .3, aR);
    HR.root.visible = aR > .01;
    lights(1, cx2 - 1.6 * K, cy2, aR * .9);
    wl(rimR, cx2 - 1.2 * K, cy2, cz2 + 1.4 * K); rimR.intensity = aR * K * K * 5.5;

    // 捨てる札：選んだ手札から離れ、悪魔の手につままれて墓地へ
    for (const c of faceCards.values()) c.holder.visible = false;
    if (chosen && t >= T0) {
      const dc = faceOf(chosen), onc = t < DROP + 450; dc.holder.visible = onc;
      if (onc) {
        const lift = io(seg(t, T0, REACH)), held = io(seg(t, PINCH - 50, PINCH + 150)), drop = io(seg(t, DROP, DROP + 420));
        if (held < .02) { dc.holder.quaternion.identity(); dc.holder.position.set(0, 0, 0); dc.card.scale.setScalar(kc); settle(dc, pr, 1 - lift * .6, K * .5 + lift * .5 * K); }
        else {
          tipMid(HR, C2); const yaw = HR.root.rotation.z;
          dc.holder.quaternion.setFromAxisAngle(QZ, yaw + Math.PI / 2 + Math.PI); dc.holder.position.copy(C2).addScaledVector(V(Math.cos(yaw), Math.sin(yaw), 0), CH * kc * .45);
          const k0 = 1 - held; if (k0 > .02) { const keep = dc.holder.position.clone(), kq = dc.holder.quaternion.clone(); dc.holder.quaternion.identity(); dc.holder.position.set(0, 0, 0); dc.card.scale.setScalar(kc); settle(dc, pr, 1 - lift * .6, K * .5 + lift * .5 * K); dc.holder.position.lerp(keep, 1 - k0); dc.holder.quaternion.slerp(kq, 1 - k0); }
          dc.card.scale.setScalar(lerp(dc.card.scale.x, kc, held));
          heldAt = dc.holder.position.clone(); heldA = held * (1 - seg(t, DROP, DROP + 450));
        }
        if (drop > 0) { dc.holder.position.lerp(V(gy.x, gy.y, .05), drop); dc.card.scale.setScalar(lerp(kc, gy.w / CW, drop)); }
        const fade = io(seg(t, DROP + 150, DROP + 450)); dc.card.opacity(1 - fade); dc.card.children[0].material.opacity = (1 - fade) ** 3;
      }
    }

    // 発動した札：墓地へ
    if (castCard) {
      const go = smoother(seg(t, CAST, CAST + 900));
      castCard.holder.visible = t >= 0 && t < CAST + 910; castCard.holder.scale.set(1, 1, 1); castCard.holder.quaternion.identity();
      castCard.holder.position.set(lerp(to.x, gy.x, go), lerp(to.y, gy.y, go), .09 + Math.sin(go * Math.PI) * .9);
      castCard.card.scale.setScalar(lerp(kc, gy.w / CW, go)); castCard.card.opacity(1 - smoother(seg(t, CAST + 660, CAST + 900)));
    }

    // 霧の中から立ちのぼる粒（灰・銀）と、手の根もとの灰
    for (let i = 0; i < (LIGHT ? 40 : 90); i++) {
      const l = (H(i + 3) + clock * (.12 + H(i + 61) * .22)) % 1, x = bx + (H(i + 62) - .5) * board.w * 1.2, y = by + (H(i + 63) - .5) * bh * 1.0;
      motes.put(x, y, .05 + l * K * 3.4, K * (.015 + H(i + 64) * .03), i % 5 ? ASH : SILV, fogK * Math.sin(l * Math.PI) * .6);
    }
    for (const [h, x, y, z, a] of [[HL, wx, wy, wz, aL], [HR, cx2, cy2, cz2, aR]]) {
      if (a < .02) continue;
      for (let i = 0; i < (LIGHT ? 14 : 30); i++) { const l = (H(i + 91) + clock * (.35 + H(i + 92) * .3)) % 1; motes.put(x - 1.4 * K + (H(i + 93) - .5) * K * 1.4 + Math.sign(h === HL ? 1 : -1) * 0, y + (H(i + 94) - .5) * K * 1.3, Math.max(.03, z - 1.2 * K) + l * K * 1.6, K * (.03 + H(i + 95) * .05), i % 3 ? ASH : WHITE, a * Math.sin(l * Math.PI) * .5); }
    }
    // 霧の渦（手の先・つまんだ札のまわり）／上から差す冷たい白い光の筋／手と札の影
    FOGS.forEach(f => {
      f.u.SW.value[0].set(wx + 1.4 * K, wy, aL * (.5 + .5 * (1 - up)));
      f.u.SW.value[1].set(cx2 - 1.4 * K, cy2, aR * (.5 + .5 * (1 - rise) + .5 * seg(t, REACH, PINCH) * (1 - seg(t, CARRY + 700, DROP))));
      f.u.SW.value[2].set(heldAt ? heldAt.x : 0, heldAt ? heldAt.y : 0, heldA * .95);
    });
    beams.begin(clock);
    const top = K * 5, cool = [.55, .6, .8];
    beams.put(V(wx + 1.4 * K, wy, top), V(wx + 1.4 * K, wy, .05), K * 1.1, K * .5, aL * .5, cool, 1.3);
    beams.put(V(cx2 - 1.4 * K, cy2, top), V(cx2 - 1.4 * K, cy2, .05), K * 1.1, K * .5, aR * .5, cool, 4.1);
    if (heldAt) beams.put(V(heldAt.x, heldAt.y, top), V(heldAt.x, heldAt.y, .05), K * .9, K * .4, heldA * .3, [.75, .8, 1.], 2.2);
    beams.put(V(bx - board.w * .12, by + bh * .12, top * 1.2), V(bx - board.w * .12, by + bh * .12, .05), K * 1.3, K * 2.2, fogK * .2, [.4, .43, .56], 7.7);
    beams.put(V(bx + board.w * .22, by - bh * .05, top * 1.2), V(bx + board.w * .22, by - bh * .05, .05), K * 1.1, K * 1.9, fogK * .16, [.4, .43, .56], 9.1);
    beams.end();
    const SHs = bg.u.SH.value; SHs.forEach(v => v.set(0, 0, 0, 0));
    if (aL > .02) { SHs[0].set(wx - bx, wy - by, wz, K * .8); SHs[1].set(wx + 1.3 * K - bx, wy - by, wz - .3 * K, K * .6); }
    if (aR > .02) { SHs[2].set(cx2 - bx, cy2 - by, cz2, K * .8); SHs[3].set(cx2 - 1.3 * K - bx, cy2 - by, cz2 - .3 * K, K * .6); }
    if (heldAt) SHs[4].set(heldAt.x - bx, heldAt.y - by, heldAt.z, K * .55 * heldA);
    if (heldAt && heldA > .02) for (let i = 0; i < (LIGHT ? 18 : 34); i++) {   // つまんだ札のまわりに霧が渦を巻く（粒の渦）
      const f = (H(i + 201) + clock * (.5 + H(i + 202) * .4)) % 1, a = clock * (3.2 + H(i + 203) * 2) + i * 1.7, r = K * (.2 + .75 * f);
      motes.put(heldAt.x + Math.cos(a) * r, heldAt.y + Math.sin(a) * r * .8, heldAt.z + .05 * K + Math.sin(f * 6.283 + i) * .25 * K + f * .3 * K, K * (.03 + H(i + 204) * .05), i % 3 ? ASH : SILV, heldA * Math.sin(f * Math.PI) * .6);
    }
    wl(vio, bx, by - bh * .15, K * 1.6); vio.intensity = fogK * K * K * 1.4; lights(2, bx, by - bh * .15, fogK * .35);
    motes.end(); halo.end();

    // 墓地の枚数：捨てた札が届くと＋1、発動した札も届くと＋1。山札は引いた時に−1
    C.counts(t >= ADD, (t >= DROP + 300 ? 1 : 0) + (t >= CAST + 900 ? 1 : 0));
    drawPanel(t, C.list());
    st.render(t > DROP && t < DROP + 400 ? .012 * Math.exp(-(t - DROP) / 120) : 0);
  };

  st.render(0);
  const layout = (W_, H_, buf) => st.layout(W_, H_, buf);
  return {
    end: END, hold: HOLD, layout, draw,
    low: [bg.m, fogFar.m, fogMid.m],
    light: t => { const dim = io(seg(t, 0, 750)), done = io(seg(t, END - 900, END - 100)); return 1 - dim * .84 * (1 - done); },
    chosen: () => sel.k >= 0,
    times: { SPREAD1, L0, L1, DEAL0, ADD, R0, HOLD, REACH, PINCH, CARRY, DROP, SINK, CAST, END },
    listen(f) { onUi = f; },
    reset() { sel.pre = -1; sel.k = -1; confirmed = null; added = false; gone = null; raiseHand(false); C.discard(null, false); C.restore(); for (const e of C.list()) e.el.style.boxShadow = ''; C.counts(false, 0); },
    close() { ui.box.style.display = 'none'; },
    result: () => confirmed,
    warm: [300, 900, 1600, 2200, 3200, HOLD, REACH + 100, CARRY + 300, DROP + 200, CAST + 500],
    cues: [], breaks: [], arrive: [],
  };
}
