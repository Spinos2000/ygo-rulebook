// 【中間版・暗黒界の取引（演出 12-20）】lab-dealing45d.js（点々版）の写し。点々版は背景を平らな点の絵にしたが、この版は立体のまま立ち上げ、その立体の描く式に電子の質感（霧＝ボクセルの立体の霧・LEDの点の窓・走査線）を入れる。卓は電子盤のまま、立体を真上から撮った点の光を弱めに敷く。
// （もとの点々版の説明）lab-dealing45.js の写し。動きと流れはそのまま。背景・霧・光の粒は、電子盤の点々で描く（それらの層を真上から撮って点の光にする。lab-battle45fm.js）。札・立体物は立体のまま。
// 暗黒界の取引（段階①アニメーション。効果音・BGMと最初の点検は後）。傾く卓の見本 lab-45.html?card=dealing で使う。
// 効果：お互いにデッキから1枚ドローし、その後ドローしたプレイヤーは手札を1枚選んで捨てる（今回は自分の側だけ）
// 流れ：暗黒界の机の面に、黒・灰・銀・白の体積の雲がひろがる。雲の中で、ときどき紫の雷が内側から光る
//      → プレイマットの中心に雲が渦巻きはじめ、台風の目のような穴があく（雲の壁に囲まれ、奥は暗い）
//      → 穴の中から1枚、白いオーラをまとった札が現れて、手札に入る（ドロー）
//      → 手札から捨てる1枚をタップ（1回目で大きく、2回目で確定）→ 黒いオーラをまとって、中心の穴へ吸い込まれて消える
//      → 墓地＋1、手札を詰め直し、発動した札も墓地へ。穴が閉じて雲が晴れる
// 6素材：メイン背景＝暗い闇の世界（黒〜濃い灰の石の床）／背景エフェクト＝黒・灰・銀・白の体積の雲・霧（必須22）＋雲の中の紫の雷
//       ／メインオブジェクト＝ドローする札・捨てる札／メインオブジェクトエフェクト＝ドローの白いオーラ・捨てる札の黒いオーラ
//       ／サブオブジェクト＝中心の台風の目のような穴／メインエフェクト＝中心で渦巻く雲
// 座標は卓と同じ（x＝右、y＝相手側、z＝卓から上）。
// 必須事項13：雲・オーラ・雷・穴は視線に沿って濃さを積む体積／立体の管と粒（平らな絵・円・筋・オーブにしない）
import { THREE, LIGHT } from './lab-3d.js';
/* 電子の質感：描く式の最後に、LEDの点の窓（丸い点とすき間）と走査線を足す。画面の座標で、その物の色と透け方に直接かける（DOMは重ねない）。
   fmDig＝(点の大きさ[画面のpx], 入り切り, 時刻, 0)。土台（lab-battle45mid.js）が毎コマ入れる。真上から撮って卓の点にする時は切る */
const DIG = (globalThis.__fxDig ||= { value: new THREE.Vector4(10, 1, 0, 900) });
const WRAP = `
uniform vec4 fmDig; varying float fmW;
void main(){ fmMain0();
  if (fmDig.y > .5) {
    vec2 g = gl_FragCoord.xy * (fmW / fmDig.w) / fmDig.x;   /* 点の大きさは奥行きに比例（奥は小さく、手前は大きく） */ vec2 f = fract(g) - .5; float dm = smoothstep(.5, .2, length(f));
    float sc = .9 + .1 * sin(g.y * 6.2832 + fmDig.z * 2.2), bd = smoothstep(.0, .03, fract(g.y * .045 - fmDig.z * .12) - .94);   // 薄い走査線と、ゆっくり流れる明るい帯
    float a0 = gl_FragColor.a, ed = 1. - smoothstep(.02, .2, a0);   // ed＝煙のふち（薄い所）。煙の厚い所は、もとの白〜灰の柔らかさのまま
    gl_FragColor.a = min(1., a0 * 1.25) * mix(1., mix(.1, 1., dm), ed * .9) * sc;   // ふちだけ点にほどける
    gl_FragColor.rgb = gl_FragColor.rgb * (1.4 + bd * .25) + vec3(.45, .75, 1.3) * dm * (ed * .55 + .06) * step(.01, a0);   // 煙の上に足す光の点（ふちほど強い）
  } }`;
const digi = m => { if (!m || !m.isShaderMaterial || m.userData.digi) return; m.userData.digi = 1; const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => { prev && prev.call(m, sh, r); if (!/void\s+main\s*\(\s*\)\s*\{/.test(sh.fragmentShader)) return; sh.uniforms.fmDig = DIG; sh.fragmentShader = sh.fragmentShader.replace(/void\s+main\s*\(\s*\)\s*\{/, 'void fmMain0(){') + WRAP;
    sh.vertexShader = sh.vertexShader.replace(/void\s+main\s*\(\s*\)\s*\{/, 'varying float fmW; void fmVMain0(){') + 'void main(){ fmVMain0(); fmW = gl_Position.w; }'; };
  m.customProgramCacheKey = () => 'fmdig'; m.needsUpdate = true; };
import { seg, io, out, lerp } from './lab-common.js';
import { begin, stage, tex, makeCard, CW, CH, cardBack, at3d, V } from './lab-momo.js?v=20261205230933';
import { softMotes } from './lab-soft.js?v=20261205230933';
import { cardDiamonds } from './lab-pickmark.js?v=20270304000000';
import { bolts, stroke } from './lab-bolt45.js?v=20261212090000';
const STAY = () => !!globalThis.__fx3d?.stay; // 見本だけ：墓地（除外）の置き場へ運ぶ所を止める（共通の墓地の演出 lab-grave45.js に置きかえる・12-14）

const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };
const smoother = x => x * x * x * (x * (x * 6 - 15) + 10);
const SILV = [.85, .88, 1.0], WHITE = [1.5, 1.5, 1.7], VIO = [.55, .35, 1.0], ASH = [.5, .5, .56], BLK = [.02, .0, .05];
const N3 = `float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
const VERT_WP = 'varying vec3 wp; void main(){ vec4 w = modelMatrix * vec4(position, 1.); wp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';

// 時刻（ms）。0＝発動モーションの後。HOLD で止まって手札を選ぶのを待つ
const SPREAD0 = 80, SPREAD1 = 1500, EYE0 = 600, EYE1 = 2200, EM0 = 2250, EM1 = 3250, FD0 = 3900, ADD = 4800, ADD1 = 5150, HOLD = 5450;   // 穴から出る(EM0〜EM1)→その場で止まる(〜FD0)→手札へ(FD0〜ADD)
// 選んだ後（HOLD から）：札が手札から浮く → 黒いオーラをまとって穴の上へ → 穴へ吸い込まれる → 穴が閉じる
const T0 = HOLD, RM = HOLD + 90, FLY0 = HOLD + 200, FLY1 = HOLD + 1100, SK0 = HOLD + 1750, DROP = HOLD + 2750, CAST = HOLD + 2850, CLOSE0 = HOLD + 3000, CLOSE1 = HOLD + 4000, END = HOLD + 4600;   // ドローの逆再生：手札(〜FLY0)→軌跡を逆に穴の真ん中へ(〜FLY1)→止まる(〜SK0)→沈む(〜DROP)

/* ---------- メイン背景：暗黒界の床。黒〜濃い灰の鎧の板を段をずらして敷きつめ、縁は削れて銀色に光る。手の近くの光は板のへこみに沿って照らし、
 *  霧の影・手と札の影が落ち、光の当たる所だけ銀の細かい反射がきらめく（GL＝光、SH＝影を落とす物の位置と大きさ） ---------- */
function floor(scene, K) {
  const u = { alpha: { value: 0 }, time: { value: 0 }, uK: { value: K }, SP: { value: new THREE.Vector3(0, 0, 0) }, GL: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, 0, .12)) }, GC: { value: [[1.3, 1.35, 1.7], [1.3, 1.35, 1.7], [.5, .35, .8]].map(c => new THREE.Vector3(...c)) }, SH: { value: [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector4(0, 0, 0, 0)) }, VE: { value: new THREE.Vector4(0, 0, 1, 0) }, CAM: { value: new THREE.Vector3(0, 0, 9) }, FP: { value: new THREE.Vector4() }, ONLY: { value: 0 } };
  const mk = uu => new THREE.ShaderMaterial({ uniforms: uu, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vq0; void main(){ vq0 = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, -1.1, 1.); }',
    fragmentShader: `varying vec2 vq0; uniform float alpha, time, uK, ONLY; uniform vec3 SP, GC[3], CAM; uniform vec4 GL[3], SH[6], VE, FP; ${N3}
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
        float cov = 0.;
        { // 次元の穴：盤面（床）に水平な楕円。盤と同じ透視で見え、遠い側の内壁と奥の異次元（紫と黒）が見える。開く・閉じる時は縁が裂けるようにぎざぎざに光る
          vec2 rel = vq - VE.xy; float dist = length(rel), an0 = atan(rel.y, rel.x), op = clamp(VE.w, 0., 1.), tr = 4. * op * (1. - op);   // tr＝開く・閉じる途中で1
          float jag = (n3(vec3(cos(an0) * 2.6, sin(an0) * 2.6, time * .3 + 3.)) - .5) * (.16 + .55 * tr) + (n3(vec3(cos(an0) * 7., sin(an0) * 7., time * .5)) - .5) * .22 * tr;
          float Rp = VE.z * 1.0 * sqrt(op) * (1. + jag);
          float lip = exp(-pow((dist - Rp * 1.06) / (Rp * .09 + .001), 2.)) * (.5 + .5 * n3(vec3(cos(an0) * 3.1, sin(an0) * 3.1, time * .1))) * step(.02, VE.w);
          col += vec3(.2, .2, .25) * lip * .16;                                                  // 縁の盛り上がり（細い明るい肩）
          float crack = exp(-pow((dist - Rp) / (Rp * .035 + .002), 2.)) * (.35 + .65 * n3(vec3(cos(an0) * 6., sin(an0) * 6., time * 1.7))) * (.18 + 1.2 * tr) * step(.02, VE.w);
          col += vec3(.55, .07, .42) * crack * .5;                                               // 空間の裂け目：縁が赤紫に光る（開く・閉じる時は強く）
          if (Rp > .02 && dist < Rp * 1.02) {
            vec3 P0 = vec3(vq, -1.1), dr = normalize(P0 - CAM); float D = Rp * 4.5, dz = max(-dr.z, .02);
            float sF = D / dz, a2 = max(dot(dr.xy, dr.xy), 1e-5), b2 = dot(rel, dr.xy), c2 = dot(rel, rel) - Rp * Rp, sW = (-b2 + sqrt(max(b2 * b2 - a2 * c2, 0.))) / a2;
            float fl = .5 + .5 * sin(time * 1.3) * sin(time * 2.9 + 1.), fk = 1. + .9 * pow(fl, 3.);   // 紫の光がときどき揺らぐ
            vec3 pc;
            if (sW < sF) {                                                                       // 遠い側の内壁：縁は暗い紫、奥へ向かって黒く。渦の筋が壁を回りながら奥へ吸い込まれる
              float dep = clamp(sW * dz / D, 0., 1.); vec2 hp = rel + dr.xy * sW; float an = atan(hp.y, hp.x);
              float st = .5 + .5 * (.6 * sin(an * 3. + dep * 7. - time * 1.5 + 2. * sin(an + time * .3)) + .4 * sin(an * 7. - dep * 13. + time * 2.1));
              pc = (vec3(.003, .001, .01) + vec3(.36, .12, .75) * pow(dep, 1.5) * (.25 + .9 * st)) * fk;   // 縁は暗く、奥ほど紫に光る
            } else {                                                                             // 奥の底：深い異次元。紫の渦が中心へ巻き込まれていく
              float r = dist / Rp, tw = n3(vec3(cos(an0 + 5. / (r + .35) - time * .9) * 1.9, sin(an0 + 5. / (r + .35) - time * .9) * 1.9, r * 2.5 + time * .2));
              pc = vec3(.07, .022, .17) + vec3(.2, .06, .46) * pow(tw, 2.) * (1. - r * .5) * fk;
            }
            pc += vec3(.2, .08, .42) * (.004 + FP.z * .3) * (1. - dist / Rp * .5) * (.3 + .7 * smoothstep(.0, .6, 1. - dist / Rp));   // 雷のときは奥が紫に光る
            cov = smoothstep(Rp * 1.02, Rp * .985, dist); col = mix(col, pc, cov);
          } }
        col *= 1. - smoothstep(5., 17., length(vq)) * .88;
        col = mix(vec3(dot(col, vec3(.33))), col, .85);
        float edge = length(vq - SP.xy) + (n3(vec3(vq * .5, 2.)) - .5) * 4.;
        float reveal = 1. - smoothstep(SP.z - 5., SP.z, edge);                       // 世界の変わる範囲：中心から外へひろがる（縁は霧がまぎらわす）
        col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .003;
        gl_FragColor = vec4(max(col, 0.), (ONLY > .5 ? cov : 1.) * alpha * reveal); }` });
  const geo = new THREE.PlaneGeometry(34, 46), m = new THREE.Mesh(geo, mk(u));
  m.renderOrder = -3; m.frustumCulled = false; scene.add(m);
  const m2 = new THREE.Mesh(geo, mk({ ...u, ONLY: { value: 1 } }));   // 穴の中だけをもう一度、盤の枠線（order -2）より後に描く：枠線が穴の上に浮かないように
  m2.renderOrder = -1.95; m2.frustumCulled = false; scene.add(m2);
  return { m, m2, u };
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
function shafts(scene, N, order, opt = {}) {
  const geo = new THREE.CylinderGeometry(1, 1, 1, 12, LIGHT ? 8 : 12, true); geo.rotateX(Math.PI / 2);
  const prm = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); geo.setAttribute('prm', prm);
  const u = { time: { value: 0 }, map: { value: noiseTex() }, uCore: { value: new THREE.Vector3(...(opt.dark ? [.03, 0, .06] : [1.2, 1.25, 1.5])) }, uBody: { value: opt.dark ? 1.5 : .6 }, uSp: { value: opt.speed || .22 } };
  const mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, blending: opt.dark ? THREE.NormalBlending : THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 prm; varying vec3 n, e, ax, c; varying float vz, a, p; varying vec2 vu;
      void main(){ vz = position.z + .5; a = prm.z; p = prm.w; c = instanceColor; vec3 q = position; q.xy *= mix(prm.x, prm.y, vz); vu = uv;
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(q, 1.); mat3 M = normalMatrix * mat3(instanceMatrix); n = normalize(M * vec3(position.xy, 0.)); ax = normalize(M * vec3(0., 0., 1.)); e = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 n, e, ax, c; varying float vz, a, p; varying vec2 vu; uniform float time, uBody, uSp; uniform vec3 uCore; uniform sampler2D map;
      void main(){ vec3 A = normalize(ax); float k = abs(dot(normalize(n), normalize(e - A * dot(e, A))));
        float mi = smoothstep(.34, .78, texture2D(map, vec2(vu.x * 2. + p, vz * 1.1 - time * uSp)).r);
        float fade = smoothstep(0., .08, vz) * pow(1. - smoothstep(.1, 1., vz), 1.3);
        float body = pow(k, 4.) * (.18 + 1.1 * mi), core = pow(k, 24.) * .22;
        gl_FragColor = vec4(mix(c, uCore, core), min(1., a * (body * uBody + core * .6) * fade)); }` }), N);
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
  far:   { h: 2.7, sc: '3.2, 3.2, 1.6', spd: .028, thr: '.37, .56', dens: 6.4, fall: 1.1, lo: '.10, .105, .125', hi: '.78, .8, .92', amax: .72, seed: 0, mix: .7, conc: '.32, 1.5' },     // 奥の白い霞
  mid:   { h: 1.7, sc: '2.3, 2.3, 1.2', spd: .06, thr: '.39, .56', dens: 9.4, fall: 1.8, lo: '.05, .052, .065', hi: '.46, .48, .56', amax: .86, seed: 12.5, mix: .75, conc: '.42, 1.35' },  // 中間の銀灰
  front: { h: 1.15, sc: '1.7, 1.7, 1.0', spd: .105, thr: '.46, .62', dens: 8.4, fall: 2.8, lo: '.006, .006, .01', hi: '.2, .21, .26', amax: .68, seed: 31.7, mix: 1., conc: '.65, 1.2' },       // 手前の濃い黒灰
};
export function fogLow(scene, board, K, kind, order) {
  const Ly = LAYERS[kind], Hf = Ly.h * K, bmin = new THREE.Vector3(board.x - board.w * .62, board.y - board.h * 1.1, .02), bmax = new THREE.Vector3(board.x + board.w * .62, board.y + board.h * .52, .02 + Hf);
  const u = { uW: { value: new THREE.Matrix4() }, time: { value: 0 }, k: { value: 0 }, bmin: { value: bmin }, bmax: { value: bmax }, K: { value: K }, SP: { value: new THREE.Vector3(0, 0, 0) },
    SG: { value: [0, 1, 2].map(() => new THREE.Vector3()) }, SW: { value: [0, 1, 2].map(() => new THREE.Vector3()) }, VC: { value: new THREE.Vector4(0, 0, 1, 0) }, VS: { value: new THREE.Vector2() }, FB: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, FLG: { value: 0 }, hum2: { value: 0 } };
  const STEPS = LIGHT ? 7 : kind === 'front' ? 9 : 11;
  const m = new THREE.Mesh(new THREE.BoxGeometry(bmax.x - bmin.x, bmax.y - bmin.y, Hf), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, side: THREE.FrontSide,
    vertexShader: VERT_WP,
    fragmentShader: `varying vec3 wp; uniform mat4 uW; uniform vec3 bmin, bmax, SG[3], SW[3], SP; uniform vec4 VC, FB[3]; uniform vec2 VS; uniform float time, k, K, FLG, hum2; vec3 gRo; float gWall, gSh; ${N3}
      float dens(vec3 p){ p = (floor(p / (K * .1)) + .5) * (K * .1);   /* 霧をボクセル（四角い粒）の立体にする */
        float boost = 0.;
        vec2 vv = p.xy - VC.xy; float vr = length(vv) / K, R0 = VC.z / K;
        float dAx = length(p.xy - VC.xy) / K;   // 雲の目：盤面に垂直な筒。目のまわりの雲は低くおさえて（すり鉢状）、穴が盤面に水平な楕円として見える
        float wb = 1. + (n3(vec3(normalize(vv + 1e-4) * 1.7, time * .2 + 3.)) - .5) * .34;
        float eye = smoothstep(R0 * .5 * wb, R0 * .9 * wb, dAx);                                   // 台風の目：中は雲が無い
        float wallB = exp(-pow((dAx - R0 * 1.3) / (R0 * .55 + .001), 2.)) * VC.w;            // 目のまわりの雲の壁
        float ang = atan(vv.y, vv.x), arm = .5 + .5 * sin(ang * 2. + 4.6 * log(vr + .4) - VS.x * 1.5), armK = VC.w * exp(-vr * vr * .045) * smoothstep(R0 * .6, R0 * 1.3, vr);   // 渦の腕（雲の濃い所と薄い所が、外から中心へ巻く）
        { float an = VS.x * VC.w * exp(-vr * vr * .03) * (.45 + 2.2 / (vr * .8 + .7)), c = cos(an), s = sin(an); p.xy = VC.xy + mat2(c, -s, s, c) * vv; }   // 内側ほど速く回る渦巻き
        for (int j = 0; j < 3; j++) { vec2 v = p.xy - SW[j].xy; float r = length(v) / K, f = exp(-r * r * 1.1) * SW[j].z; float an = f * 3.4, c = cos(an), s = sin(an); p.xy = SW[j].xy + mat2(c, -s, s, c) * v; boost += f * .55; }   // 渦：手の先・札のまわりで霧がねじれて濃くなる
        vec3 q = (p - bmin) / (bmax - bmin); float hg = q.z / mix(1., .2, VC.w * (1. - smoothstep(R0 * 1.1, R0 * 3., dAx)));   // 目に近いほど雲が低い（すり鉢）
        vec3 s = p / (K * vec3(${Ly.sc})), w = vec3(time * ${Ly.spd}, -time * ${Ly.spd * .45}, time * .012);
        s += (vec3(n3(s * .55 + 3.1 + w), n3(s * .55 + 9.7 - w), n3(s * .4 + 5.3)) - .5) * (1.1 + wallB * 1.4);   // 雲のうねり（形をねじって、ふくらみとちぎれをつくる）
        float n = n3(s + w + ${Ly.seed.toFixed(1)}) * .5 + n3(s * 2.1 - w * 1.4 + 7.3) * .3 + n3(s * 4.3 + w * .6 + 2.1) * .13;
        float fine = n3(s * 9.1 - w * 2.5 + 5.7) * .6 + n3(s * 17.3 + w * 1.3 + 1.3) * .4;
        float lo0 = ${Ly.thr.split(',')[0]} - wallB * .16, hi0 = ${Ly.thr.split(',')[1]} - wallB * .1;
        float shape = smoothstep(lo0, hi0, n + (fine - .5) * .17);                           // 縁のちぎれ
        { vec3 s2 = s + vec3(.1, .05, .42); float nU = n3(s2 + w + ${Ly.seed.toFixed(1)}) * .5 + n3(s2 * 2.1 - w * 1.4 + 7.3) * .3 + .065; gSh = smoothstep(lo0, hi0, nU); }   // 光の来る上側にも雲があるか（あれば影）
        float vert = exp(-hg * ${Ly.fall.toFixed(1)} / (1. + wallB * 2.2)) * (1. - smoothstep(.72, 1., hg)) * (.3 + .7 * smoothstep(.0, .1, hg));
        float edge = smoothstep(.0, 1.3 * K, min(min(p.x - bmin.x, bmax.x - p.x), min(p.y - bmin.y, bmax.y - p.y)));
        float rv = 1. - smoothstep(SP.z - 3. * K, SP.z, length(p.xy - SP.xy) + (n3(p / K * .4) - .5) * 3. * K);       // ひろがる範囲
        float body = shape * (1. + boost + wallB * 1.3) * vert * edge * rv * mix(1., eye * .995 + .005, VC.w) * mix(1., .08 + 2.3 * pow(arm, 1.9), armK * .95) * mix(1., mix(${Ly.conc}, exp(-(vv.x * vv.x * .022 + vv.y * vv.y * (vv.y < 0. ? .005 : .022)) / (K * K))), VC.w);   // 渦ができると雲が中心に集まり、外は薄れる
        gWall = wallB;
        return body;
      }
      float voidD(vec3 p){   // 台風の目の中の暗がり（前の層だけ。ほぼ真っ黒で、雷のときだけ紫に光る）
        float dAx = length(p.xy - VC.xy) / K, R0 = VC.z / K, hg = clamp((p.z - bmin.z) / (bmax.z - bmin.z), 0., 1.);
        float wb = 1. + (n3(vec3(normalize(p.xy - VC.xy + 1e-4) * 1.7, time * .2 + 3.)) - .5) * .34; return (1. - smoothstep(R0 * .5 * wb, R0 * .9 * wb, dAx)) * VC.w * (.7 + .3 * n3(vec3(p.xy / K * 1.3, 1.) + time * .12)) * exp(-hg * 18.) * .5;
      }
      void main(){
        vec3 ro = (uW * vec4(cameraPosition, 1.)).xyz; gRo = ro; vec3 rd = normalize((uW * vec4(wp, 1.)).xyz - ro);
        vec3 inv = 1. / rd, t0 = (bmin - ro) * inv, t1 = (bmax - ro) * inv, tmin = min(t0, t1), tmax = max(t0, t1);
        float ta = max(max(tmin.x, tmin.y), max(tmin.z, 0.)), tb = min(min(tmax.x, tmax.y), tmax.z);
        if (tb <= ta) discard;
        float dt = (tb - ta) / float(${STEPS}), tt = ta + dt * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        vec3 acc = vec3(0.); float A = 0., vd = 0., vl = 0., vs = 0., vg = 0.;
        for (int i = 0; i < ${STEPS}; i++) {
          vec3 p = ro + rd * tt; float hz = 0.; for (int j = 0; j < 3; j++) hz += SG[j].z * exp(-length(p.xy - SG[j].xy) / (1.3 * K));
          ${kind === 'front' ? 'float vdn = voidD(p); vd += vdn * dt; { vec3 ax2 = vec3(0., 0., 1.), dp2 = p - vec3(VC.xy, 0.); float dn2 = length(dp2 - ax2 * dot(dp2, ax2)) / max(VC.z, .01); float st2 = .5 + .5 * sin(atan(dp2.y, dp2.x) * 2. + 6. * log(dn2 * 1.6 + .25) - VS.x * 2.2); vg += vdn * dt * pow(smoothstep(.12, 1.05, dn2), 2.3) * (.3 + .7 * st2) * (.7 + .3 * n3(vec3(dp2.xy / K * 2., time * .3))); } { vec2 v2 = p.xy - VC.xy; float r2 = length(v2) / K; vs += vdn * dt * pow(.5 + .5 * sin(atan(v2.y, v2.x) * 3. + 5. * log(r2 + .3) - VS.x * 2.2), 4.) * smoothstep(.3, .95, r2 / (VC.z / K * 1.1)) * (1. - smoothstep(.95, 1.2, r2 / (VC.z / K * 1.1))) * (.4 + 1.2 * n3(vec3(v2 / K * 3., time * .3))); } { vec3 e0 = (p - FB[0].xyz) / K, e1 = (p - FB[1].xyz) / K; vl += vdn * dt * (FB[0].w * exp(-dot(e0, e0) * .45) + FB[1].w * exp(-dot(e1, e1) * .9)); }' : ''}
          float d = dens(p + vec3(sin(p.y * 5. / K + time * 1.6 + p.z * 2.), cos(p.x * 4.5 / K - time * 1.3), 0.) * K * (.08 + .12 * min(hz, 1.5)));   // 手の近くで霧がかき乱される
          if (d > .005) {
            float hg = clamp((p.z - bmin.z) / (bmax.z - bmin.z), 0., 1.);
            vec3 col = mix(vec3(${Ly.lo}), vec3(${Ly.hi}), smoothstep(.1, .95, hg) * (.55 + .45 * d)) * ${Ly.mix.toFixed(2)};     // 下は暗く、上ほど銀・白
            float wisp = n3(vec3(p.xy / (K * 1.3) + vec2(time * .14, -time * .06), p.z / K * 2.)); col += vec3(.6, .62, .72) * smoothstep(.55, .85, wisp) * (.2 + .8 * hg) * .55 * ${kind === 'front' ? '.8' : '1.'};     // 流れる白い筋
            for (int j = 0; j < 3; j++) { float r = length(p.xy - SG[j].xy) / K; col += (j == 2 ? vec3(.5, .34, .95) : vec3(1., 1.04, 1.25)) * SG[j].z * (exp(-r * r * .9) * .7 + exp(-r * r * 4.) * .25) * (.45 + .55 * hg) * .42; }   // 手の光の柱が霧に映る
            { vec3 d0 = (p - FB[0].xyz) / K, d1 = (p - FB[1].xyz) / K; vec3 d2 = (p - FB[2].xyz) / K; col += vec3(.55, .3, 1.) * (FB[0].w * exp(-dot(d0, d0) * .4) + FB[1].w * exp(-dot(d1, d1) * 1.4) + FB[2].w * exp(-dot(d2, d2) * .6)) * 2.4 + vec3(.9, .8, 1.) * FB[0].w * exp(-dot(d0, d0) * 4.) * .8; col += vec3(.22, .1, .46) * FLG * (.35 + .65 * hg); col += vec3(.55, .32, 1.) * gWall * (.18 + FB[1].w * 1.6 + FLG * .8) * (.4 + .6 * hg) + vec3(.5, .52, .64) * gWall * .22 * (.3 + hg); }   // 雷：雲の内側から紫に光る／雲全体が一瞬紫に
            col *= (.62 + .6 * (1. - gSh)) * (1. - .3 * gWall * (1. - hg));   // 上の雲の影・雲の壁の根もとの影
            float a = 1. - exp(-d * ${Ly.dens.toFixed(1)} * dt / K); col *= 1. - .4 * A;
            acc += (1. - A) * a * col; A += (1. - A) * a;
          }
          tt += dt;
        }
        ${kind === 'front' ? 'float vF = (1. - exp(-vd * 4.5 / K)) * min(1., k * 1.35); if (A < .004 && vF < .004) discard;' : 'if (A < .004) discard;'}
        vec3 pe = ro + rd * ta; float fe = smoothstep(.0, 1.5 * K, min(min(pe.x - bmin.x, bmax.x - pe.x), min(pe.y - bmin.y, bmax.y - pe.y)));
        ${kind === 'front' ? `vec3 base = A > .004 ? acc / A : vec3(0.); float al0 = A > .004 ? smoothstep(.1, .75, A) * ${Ly.amax.toFixed(2)} * k * fe : 0.; vec3 vcol = vec3(0.) + vec3(.55, .3, 1.) * min(vl / K, 1.5) * 1.8 + vec3(.3, .16, .7) * min(vs / K, 1.) * (.004 + hum2 * .25) + vec3(.3, .2, .46) * min(vg / K, 1.) * .5; gl_FragColor = vec4(mix(base, vcol, vF), max(al0, vF * fe));` : `gl_FragColor = vec4(acc / A, smoothstep(.1, .75, A) * ${Ly.amax.toFixed(2)} * k * fe);`}
      }`.replaceAll('${STEPS}', String(STEPS)) }));
  m.position.set(board.x, (bmin.y + bmax.y) / 2, .02 + Hf / 2); m.renderOrder = order; m.frustumCulled = false; m.visible = false; scene.add(m);
  return { m, u };
}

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


/* ---------- 札の強調表示：札の外枠に沿った、細くやわらかい光の縁取り（白＝薄い白〜銀、黒＝薄い暗紫）。札と同じ向き・同じ位置の板で、札の外側にだけ光る（札は不透明のまま）。
 *  SQ＝(濃さ, 半幅, 半高, 余白) ---------- */
function cladFlame(scene, K, dark) {
  const u = { uW: { value: new THREE.Matrix4() }, time: { value: 0 }, SQ: { value: new THREE.Vector4(0, 1, 1, 1) } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
    ...(dark ? { blending: THREE.NormalBlending } : { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, blendEquation: THREE.AddEquation }),
    vertexShader: 'varying vec2 vu; void main(){ vu = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vu; uniform vec4 SQ; uniform float time;
      void main(){
        float hw = SQ.y, hh = SQ.z, mg = SQ.w; vec2 p = (vu - .5) * vec2(2. * (hw + mg), 2. * (hh + mg));
        float r = hw * .07; vec2 q = abs(p) - vec2(hw, hh) + r; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r;   // 札の外枠（角丸）からの距離
        float out_ = smoothstep(-.004 * hw, .006 * hw, d);                                                              // 札の内側には出さない
        float an = atan(p.y, p.x), sh = .88 + .12 * sin(time * 1.7 + an * 3.);
        float g = (exp(-max(d, 0.) / (.03 * hw)) * 1. + exp(-max(d, 0.) / (.12 * hw)) * .45) * out_ * sh * SQ.x;
        ${dark ? 'gl_FragColor = vec4(vec3(.3, .11, .58), clamp(g * 1.05, 0., .9));' : 'gl_FragColor = vec4(vec3(.7, .78, 1.) * g * 1.4, 0.);'}
      }` }));
  m.renderOrder = 4.55; m.frustumCulled = false; m.visible = false; scene.add(m);
  return { m, u };
}

export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene, camera } = st, C = ctx.dealing;
  let ENV = false; const addOrig = scene.add.bind(scene); scene.add = (...os) => { for (const o of os) if (ENV || o.renderOrder < 0) o.traverse(c => { c.layers.enable(3); digi(c.material); }); return addOrig(...os); };   // 背景・霧・光の粒など札以外の層は、普通の絵には描かず、点々の地図（層3）にだけ描く
  const ENVW = fn => (...a) => { ENV = true; try { return fn(...a); } finally { ENV = false; } };
  const board = at3d(ctx.board) || { x: 0, y: 0, w: 5.6, h: 8 }, bx = board.x + (+new URLSearchParams(location.search).get('hx') || 0), by = board.y + (+new URLSearchParams(location.search).get('hy') || 0), bh = board.h;   // hx・hy：穴の位置を盤面座標でずらす試験用
  const cc = ctx.cast, to = cc ? cc.to : { x: bx, y: by - bh * .28, w: .7 }, K = to.w / .86, kc = to.w / CW;
  const back = tex(cardBack());
  const gy = cc ? cc.gy : { x: bx + board.w * .4, y: by - bh * .4, w: .6 };

  const bg = ENVW(floor)(scene, K), fogFar = ENVW(fogLow)(scene, board, K, 'far', -1.4), fogMid = ENVW(fogLow)(scene, board, K, 'mid', -1.3), fogFront = ENVW(fogLow)(scene, board, K, 'front', 4), FOGS = [fogFar, fogMid, fogFront]; bg.m.userData.dotOnly = true;   // 床（不透明の板）は点の地図にだけ描く：立体の面に出すと電子盤を隠すので
  const beams = shafts(scene, 10, 3.4), wisp = shafts(scene, 30, 4.46, { speed: .85 }), smoke = shafts(scene, 24, 4.47, { dark: true, speed: .6 });   // オーラは手前の雲より前・札より後ろ
  const flameW = cladFlame(scene, K, false), flameB = cladFlame(scene, K, true), flameW2 = cladFlame(scene, K, false), flameB2 = cladFlame(scene, K, true), FLAMES = [flameW, flameB, flameW2, flameB2];
  const setFlame = (f, at, q, hw, hh, a) => {   // 札の位置・向きのまま、光の縁取りの板を合わせる
    if (!at || a < .004) { f.m.visible = false; f.u.SQ.value.x = 0; return; }
    const mg = hw * .45; f.u.SQ.value.set(a, hw, hh, mg); f.m.position.copy(at); f.m.quaternion.copy(q); f.m.scale.set(2 * (hw + mg), 2 * (hh + mg), 1); f.m.visible = true;
  };
  const bolt = bolts(scene, 240, 3.0, K * 1.5, [[.16, .0, .6], [.8, .14, 1.8], [1.6, 1.1, 2.5]]);
  const bolt2 = bolts(scene, 180, 3.02, K * 1.2, [[.16, .0, .6], [.8, .14, 1.8], [1.6, 1.1, 2.5]]);
  const sparks = ENVW(softMotes)(scene, LIGHT ? 60 : 120, { order: 4.6 });
  const motes = ENVW(softMotes)(scene, LIGHT ? 140 : 280, { order: 3.5 }), puffs = ENVW(softMotes)(scene, 80, { order: 4.48, additive: false }), glow = ENVW(softMotes)(scene, 40, { order: 4.35 });
  const ER = board.w * .26, EC = V(bx, by, 0);   // 台風の目の穴：プレイマットの中心

  /** 札が穴を通って出入りする見え方：穴の面（HC.z）より下の札は、カメラから見て穴の楕円の内側を通る所だけ見える（穴の手前の縁が札の下側を隠し、札の下端は穴の暗闇に沈む）。穴の面を通る所には、細い暗紫の光 */
  const holeU = { uW: { value: new THREE.Matrix4() }, CAMl: bg.u.CAM, HC: { value: new THREE.Vector4(0, 0, 0, 0) }, HD: { value: 1 } };
  window.__holeU = holeU;
  /** 穴の手前の縁（札より手前に描く）：盛り上がった縁・手前の暗い影・紫の細い光。札の下端はこの弧の内側で切れて見える */
  const rimU = { HCr: { value: 1 }, CAMl: bg.u.CAM, RA: { value: 0 } };
  const rim = new THREE.Mesh(new THREE.PlaneGeometry(ER * 4.4, ER * 4.4), new THREE.ShaderMaterial({ uniforms: rimU, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vp; void main() { vp = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: ['varying vec2 vp; uniform float HCr, RA; uniform vec3 CAMl;',
      'void main() { float Rr = HCr; if (Rr < .01 || RA < .003) discard; float d = length(vp); vec2 nd = normalize(CAMl.xy + vec2(1e-4)); float nk = smoothstep(-.05, .42, dot(vp / max(d, 1e-3), nd));',
      '  float lip = smoothstep(Rr * .985, Rr * 1.012, d) * (1. - smoothstep(Rr * 1.06, Rr * 1.22, d));',
      '  float sh = smoothstep(Rr * .72, Rr * .985, d) * (1. - step(Rr * .985, d));',
      '  vec3 lc = mix(vec3(.2, .13, .3), vec3(.04, .025, .08), smoothstep(Rr * 1.0, Rr * 1.2, d));',
      '  float ln = exp(-pow((d - Rr * .995) / (Rr * .014), 2.));',
      '  lc += vec3(.6, .22, 1.) * ln * .9;',
      '  float a1 = clamp(lip * .96 + ln * .8, 0., 1.), a2 = sh * .72 * (1. - a1);',
      '  float al = a1 + a2; if (al < .003) discard; vec3 col = (lc * a1 + vec3(.012, .004, .035) * a2) / al;',
      '  gl_FragColor = vec4(col, al * nk * RA); }'].join('\n') }));
  rim.renderOrder = 4.8; rim.visible = false; window.__rimU = rimU;
  const holeCard = mt => { mt.onBeforeCompile = sh => { Object.assign(sh.uniforms, { uWh: holeU.uW, CAMl: holeU.CAMl, HC: holeU.HC, HD: holeU.HD });
    sh.vertexShader = 'varying vec3 vHp; uniform mat4 uWh;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vHp = (uWh * modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = 'varying vec3 vHp; uniform vec3 CAMl; uniform vec4 HC; uniform float HD;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', [
      '#include <dithering_fragment>',
      'if (HC.w > .001) { float zc = HC.z;',
      '  if (vHp.z < zc) { float tt = (zc - CAMl.z) / (vHp.z - CAMl.z); vec2 q = CAMl.xy + (vHp.xy - CAMl.xy) * tt; if (length(q - HC.xy) > HC.w) discard;',
      '    float dp = (zc - vHp.z) / HD; gl_FragColor.rgb *= mix(1., .05, smoothstep(0., .5, dp)); gl_FragColor.a *= 1. - smoothstep(.55, 1.05, dp); }',
      '  else { float g = exp(-(vHp.z - zc) / (HD * .07)); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.3, .08, .6), g * .55); }',
      '}'].join('\n')); }; };
  const make = face => { const holder = new THREE.Group(), card = makeCard(tex(face), back); for (const m of card.children) m.renderOrder = 4.5; card.traverse(o => { for (const mt of [].concat(o.material || [])) holeCard(mt); }); holder.add(card); scene.add(holder); holder.visible = false; return { holder, card }; };
  const castCard = cc ? make(cc.face) : null, offer = make(C.drawn.face);
  // 対戦だけ：相手の分（引いた札は伏せたまま・捨てた札は表）。見本の卓には無い
  const F = C.foe || null, offerF = F?.draw ? make(F.back) : null, sentF = F?.discard ? make(F.discard.face) : null;
  const side = rs => (F ? CW * rs.s * .56 : 0);   // 2枚が同じ穴を通る時は左右に並べる（自分＝右、相手＝左）
  const faceCards = new Map();   // 捨てる札の絵（手札の要素ごと）
  const faceOf = e => { let c = faceCards.get(e.el); if (!c) { c = make(e.face); const par = bg.m.parent; if (par && par !== scene) par.add(c.holder); faceCards.set(e.el, c); } return c; };   // 後から作る札も、盤と同じ傾いた空間に入れる（オーラと同じ座標になる）
  for (const c of [offer, offerF, sentF, castCard]) if (c) for (const m of c.card.children) m.material.depthWrite = false;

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
    sel.k = i; confirmed = list[i].el; sel.pre = -1; applyPre(list); onUi('place'); C.onDone?.(i, list[i]); ctx.redraw?.(); });   // C.onDone(i, 札)＝人が捨てる札を決めた時（対戦：3Dの中で選ぶ）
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
    const waiting = choosing(); raiseHand(waiting); cardDiamonds(list.map(x => x.el), waiting);   // 捨てられる手札の上にダイヤ（札の子）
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

  /* ---- 画面の位置 → 盤の座標（手札・札の画面の位置と、3D の札をそろえる） ---- */
  const camTmp = new THREE.Vector3(), ray = new THREE.Raycaster(), inv = new THREE.Matrix4(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const onScreen = (sx, sy, z, out_) => {
    const parent = bg.m.parent; parent.updateMatrixWorld(); camera.updateMatrixWorld();
    ray.setFromCamera(ndc.set(sx / innerWidth * 2 - 1, 1 - sy / innerHeight * 2), camera); ray.ray.applyMatrix4(inv.copy(parent.matrixWorld).invert());
    plane.constant = -z; return ray.ray.intersectPlane(plane, out_) || out_.set(bx, by - bh * .5, z);
  };
  const A = V(0, 0, 0), B = V(0, 0, 0), C2 = V(0, 0, 0), Qf = new THREE.Quaternion(), Qc = new THREE.Quaternion(), Qp = new THREE.Quaternion(), Qs = new THREE.Quaternion(), QY = V(0, 1, 0);
  const pxScale = (r, z) => { const a = onScreen(r.left + r.width / 2, r.top + r.height / 2, z, A).clone(), b = onScreen(r.left + r.width / 2 + 100, r.top + r.height / 2, z, B); return { p: a, s: a.distanceTo(b) / 100 }; };
  const faceQ = out_ => { const parent = bg.m.parent; parent.updateMatrixWorld(); camera.updateMatrixWorld(); Qp.setFromRotationMatrix(parent.matrixWorld); Qc.copy(camera.quaternion); return out_.copy(Qp).invert().multiply(Qc); };   // カメラを向く姿勢
  /** 札を画面の矩形 r に重ねる（k＝1で札がカメラを向いて、手札の札と同じ大きさ・形）。k＝0は盤の上に寝かせる */
  const settle = (obj, r, k, z, pk = 1) => {
    const { p, s } = pxScale(r, z);
    obj.holder.position.lerp(p, pk); obj.holder.quaternion.slerp(faceQ(Qf), k); obj.card.scale.setScalar(lerp(obj.card.scale.x, r.width * s / CW, k));
  };
  /** 札（空中）を通るカメラの光線が、高さ zt の面と交わる点。床や雲に映る光を、画面では札の真うしろに見せる（札の真下に置くと、斜めの盤では下へずれて見える） */
  const Cw = V(0, 0, 0), Rv = V(0, 0, 0);
  const behind = (P, zt) => { const par = bg.m.parent; par.updateMatrixWorld(); Cw.copy(camera.position); camera.getWorldPosition(Cw); par.worldToLocal(Cw); const dz = P.z - Cw.z; const sc = Math.abs(dz) < 1e-4 ? 0 : (zt - Cw.z) / dz; return Rv.copy(P).sub(Cw).multiplyScalar(sc).add(Cw); };
  const lights = (i, x, y, a, fx = x, fy = y) => { bg.u.GL.value[i].set(x - bx, y - by, a, .1); for (const f of FOGS) f.u.SG.value[i].set(fx, fy, a); };

  /* ---- 台風の目：開き具合と、雲の回転の位相（時刻だけで決まる。止め絵でも同じ） ---- */
  const holeOpen = t => io(seg(t, EYE0, EYE1)) * (1 - io(seg(t, CLOSE0, CLOSE1)));
  const pull = t => io(seg(t, SK0 - 200, DROP)) * (1 - io(seg(t, CLOSE0, CLOSE0 + 700)));   // 捨てる札を吸い込む間、渦が速く強くなる
  const spinPh = t => { if (t <= 0) return 0; const n = 36, dt = t / n; let s = 0; for (let i = 0; i < n; i++) { const tt = (i + .5) * dt; s += (.3 + 1.25 * holeOpen(tt) + 1.5 * pull(tt)) * dt; } return s / 1000; };

  /* ---- 紫の雷：雲の中で、ランダムなタイミングに内側から光る。一度の雷は 460ms（ちらつく） ---- */
  const LT0 = 700, SLOT = 1050, LDUR = 460;
  const strikeOf = t => { const s = Math.floor((t - LT0) / SLOT); if (s < 0 || (s !== 1 && H(s * 3.7 + 1.3) > .68)) return null; const l = t - (LT0 + s * SLOT + H(s + 9.1) * 480); return l >= 0 && l < LDUR ? { s, l } : null; };
  const envOf = l => l < 0 || l > LDUR ? 0 : l < 70 ? l / 70 : l < 150 ? 1 : l < 205 ? .3 : l < 265 ? .95 : Math.exp(-(l - 265) / 85);
  let boltIdx = -99, bAt = V(bx, by, K), bHole = false, b2Idx = -99, b2At = V(bx, by, K), b2On = false;
  const makeStrike = (s, open) => {
    bHole = open > .5 && H(s + 5.5) < .45;
    const x = bHole ? bx + (H(s + 11) - .5) * ER * 1.1 : bx + (H(s + 12) - .5) * board.w * .8, y = bHole ? by + (H(s + 13) - .5) * ER * 1.1 : by + (H(s + 14) - .5) * bh * .55;
    const sx = H(s + 15) < .5 ? -1 : 1, from = V(x + sx * K * (1.6 + H(s + 16) * 1.2), y + (H(s + 19) - .5) * K * 2.2, K * (2.1 + H(s + 17) * .8)), end = V(x, y, bHole ? -.1 * K : K * (.2 + H(s + 18) * .3));
    bAt.set(x, y, bHole ? .3 * K : K * .9); bolt.set(stroke(from, end, 40 + s * 211, K * 1.5));
    b2On = H(s + 37) < .75;   // もう1本、少しおくれて別の枝が走る
    if (b2On) { const f2 = V(x + (H(s + 31) - .5) * K * 4, y + (H(s + 32) - .5) * K * 3, K * (1.8 + H(s + 33) * .7)), e2 = V(f2.x + (H(s + 34) - .5) * K * 2.4, f2.y + (H(s + 35) - .5) * K * 1.6, K * (.15 + .3 * H(s + 36))); b2At.set(e2.x, e2.y, K * .9); bolt2.set(stroke(f2, e2, 90 + s * 173, K * 1.2)); }
  };

  /* ---- 札のまわりのオーラ：立体の管（白は光る炎、黒は重い煙）を札のふちに沿って立てる ---- */
  const aR = V(0, 0, 0), aU = V(0, 0, 0), aB = V(0, 0, 0), aT = V(0, 0, 0), Zs = V(0, 0, 1);
  const AC = V(0, 0, 0), P3 = V(0, 0, 0); let ACw = 0;
  const acc = (x, y, z, w) => { AC.x += x * w; AC.y += y * w; AC.z += z * w; ACw += w; };
  const pj = (x, y, z) => { P3.set(x, y, z).applyMatrix4(bg.m.parent.matrixWorld).project(camera); return [(P3.x + 1) / 2 * innerWidth, (1 - P3.y) / 2 * innerHeight]; };
  /** オーラの重心と札の中心を画面の座標（px）で測る。window.__aura に入れる（dx・dy が差） */
  const meas = (key, c, w, rect, t) => { if (ACw <= 0 || w < .05) return; const a = pj(AC.x / ACw, AC.y / ACw, AC.z / ACw), b = pj(c.x, c.y, c.z); const o = { t: Math.round(t), card: b.map(Math.round), aura: a.map(Math.round), dx: +(a[0] - b[0]).toFixed(1), dy: +(a[1] - b[1]).toFixed(1) }; if (rect) { o.domRect = [Math.round(rect.left + rect.width / 2), Math.round(rect.top + rect.height / 2)]; o.domDx = +(rect.left + rect.width / 2 - b[0]).toFixed(1); o.domDy = +(rect.top + rect.height / 2 - b[1]).toFixed(1); } (window.__aura = window.__aura || {})[key] = o; };
  const wisps = (sh, p, q, hw, hh, a, rgb, ph, len, n, th0 = .1) => {
    aR.set(1, 0, 0).applyQuaternion(q); aU.set(0, 1, 0).applyQuaternion(q);
    for (let i = 0; i < n; i++) {
      const hn = i % (n >> 1), th = i / n * 6.283 + H(hn + 3) * .5, c = Math.cos(th), s = Math.sin(th), px = Math.sign(c) * Math.pow(Math.abs(c), .5) * hw * 1.04, py = Math.sign(s) * Math.pow(Math.abs(s), .5) * hh * 1.04;
      aB.copy(p).addScaledVector(aR, px).addScaledVector(aU, py);
      const L = len * (.5 + .6 * H(hn + 7)), sw = Math.sin(ph * 2.1 + hn * 1.9) * .22 * len;   // ふちから外へ、札の面の中で（上下左右に同じだけ）ふくらみ、ゆらぐ
      aT.copy(aB).addScaledVector(aR, c * L - s * sw).addScaledVector(aU, s * L + c * sw);
      sh.put(aB, aT, K * (th0 + .08 * H(hn + 9)), K * .03, a * (.7 + .3 * H(hn + 11)), rgb, hn * 1.37 + ph * .2); acc((aB.x + aT.x) / 2, (aB.y + aT.y) / 2, (aB.z + aT.z) / 2, a);
    }
  };

  let added = false, gone = null;
  /** 札の姿：穴から出る（rise）→ 穴の上で止まる → 手札へ（flight）。捨てる札は同じ軌跡を逆向きにたどる */
  /** 穴の上で止まる札の大きさ：手札の札の実寸（px）に合わせる。穴の上の位置での、画面1pxあたりの長さで測る */
  const holdScale = (W, z = 1.25 * K) => { const c = pj(bx, by, z), Hh = W * CH / CW; return W * pxScale({ left: c[0] - W / 2, top: c[1] - Hh / 2, width: W, height: Hh }, z).s / CW; };   // W＝手札の札の実寸の幅（px）。扇で傾いた札の外接の幅ではなく、札そのものの幅
  const HZ = -1.1, ZS = HZ - CH * kc * .4 * .6;   // 穴の面（床の落ち込みの縁）の高さ／札が全部穴の面の下に隠れる出発点
  const riseOf = (r, W) => { const e = io(seg(r, 0, .62)) * .38 + io(seg(r, .38, 1)) * .62, z = lerp(HZ - CH * holdScale(W) * .58, 1.25 * K, e); return { z, s: holdScale(W, z) * (.85 + .15 * smoother(Math.max(0, Math.min(1, (z - HZ) / (1.25 * K - HZ))))), sw: io(seg(r, .85, 1)), op: io(seg(r, 0, .02)), vis: io(seg(r, .45, .75)) }; };   // 真上へ生える（xyは固定）。穴の面より下は、穴の面でクリップして隠す
  const QV = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2);   // 札は盤面に垂直（高さ方向＝盤面座標の上）に立つ。手札へ向かう間だけ、なめらかに画面向きへ
  const pose = (o, fu, hp, hs, rs, clk, off = 0) => {
    const sx = Math.sin(clk * 2.1) * .06 * K, sy = Math.cos(clk * 1.7) * .05 * K, P = o.holder.position; let sc, ang, ef = 0;
    if (fu > 0) { ef = io(fu); P.set(bx + off + sx, by + sy, 1.25 * K).lerp(hp, ef); P.z += Math.sin(ef * Math.PI) * .7 * K; sc = lerp(rs.s, hs, ef); ang = 0; }
    else { P.set(bx + off + sx * rs.sw, by + sy * rs.sw, rs.z); sc = rs.s; ang = 0; }
    faceQ(Qf); o.holder.quaternion.copy(QV).slerp(Qf, ef); o.card.scale.setScalar(sc);   // 回転しない：札はカメラを向いたまま、穴の真ん中から上へ・手前へ出る
  };
  let idle = 0, idleSpin = 0, lastW = 0;   // 手札を選んで待つ間も、渦・雲・雷は止めない（待った時間だけ時計を進める）
  const draw = t => {
    cur = t;
    if (C.skipPick && sel.k < 0 && t >= HOLD - 1) { const l = C.list(); const k = Math.max(0, Math.min(l.length - 1, C.skipPick.index)); sel.k = k; confirmed = l[k]?.el || null; }   // 対戦で捨てる札が決まっている：選び直す場面なしで、すぐその札へ
    { const w = performance.now(), dw = Math.min(100, w - (lastW || w)); lastW = w; if (choosing()) { idle += dw; idleSpin += (.3 + 1.25 * holeOpen(HOLD)) * dw / 1000; } }
    const ta = Math.max(0, t) + idle, clock = ta / 1000;
    const list = C.list(), n = list.length;
    // 手札の状態：引いた札が加わる／捨てる札が抜ける（時刻に合わせて作り直す）
    const want = t >= FD0 - 150; if (want !== added) { added = want; C.add(want); }
    const full = C.list(true), dsel = dflt(full), listNow = C.list(), chosen = t > HOLD + 1 || sel.k >= 0 ? full[dsel] : null;   // 選んだ札は、抜ける前の全体の並びで数える（抜けた後に番号がずれて別の札に替わらないように）
    const rm = t >= RM && chosen ? chosen.el : null; if (rm !== gone) { gone = rm; C.discard(rm, !!rm); }
    if (t < HOLD - 700 && handShift) raiseHand(false);
    { const parent = bg.m.parent; if (parent) { parent.updateMatrixWorld(); inv.copy(parent.matrixWorld).invert(); for (const f of FOGS) f.u.uW.value.copy(inv); for (const f of FLAMES) f.u.uW.value.copy(inv); } }

    { const par = bg.m.parent; par.updateMatrixWorld(); bg.m.updateMatrixWorld(true); holeU.uW.value.copy(bg.m.matrixWorld).invert(); }   // 穴の面：札が穴を通って出入りする時の見え方に使う
    const dim = io(seg(t, 0, 750)) * (1 - io(seg(t, END - 900, END - 100))); globalThis.__fxAmt = dim;
    const spread = io(seg(t, SPREAD0, SPREAD1)), R = lerp(0, 36, spread) * K / .7;
    motes.begin(); puffs.begin(); sparks.begin(); glow.begin(); wisp.begin(clock); smoke.begin(clock);

    // 背景（暗黒界の床）と机の面の雲（必須22）：始めから終わりまで
    const fogK = io(seg(t, 80, 900)) * (1 - io(seg(t, END - 900, END - 100)));
    const open = holeOpen(t), sinkB = pull(t), ph = spinPh(t) + idleSpin;
    const pres = Math.max(io(seg(t, EM0 - 300, EM0 + 100)) * (1 - io(seg(t, EM1 - 100, EM1 + 400))), io(seg(t, SK0 - 300, SK0)) * (1 - io(seg(t, DROP, DROP + 350)))), ERt = ER * (1 + .14 * sinkB) * (1 + .5 * pres);   // 札が出入りする間だけ穴を札の幅の約2倍に広げる
    let rimZ = 1e3, rimH = 1;
    bg.u.alpha.value = .97 * dim; bg.u.time.value = clock; bg.m.visible = dim > .002 && !(window.__dbgAura && (window.__dbgAura.bare || window.__dbgAura.hide === 'bg')); bg.m.position.set(bx, by, 0); bg.m2.visible = bg.m.visible; bg.m2.position.copy(bg.m.position); bg.u.SP.value.set(0, 0, R / K * .7);
    for (const f of FOGS) { f.u.time.value = clock; f.u.SP.value.set(bx, by - bh * .1, R); f.m.visible = fogK > .01 && !(window.__dbgAura && (window.__dbgAura.bare || window.__dbgAura.hide === (f === fogFar ? 'far' : f === fogMid ? 'mid' : 'front'))); f.u.VC.value.set(bx, by, ERt, open); f.u.VS.value.set(ph, 0); }
    fogFar.u.k.value = fogK * .9; fogMid.u.k.value = fogK; fogFront.u.k.value = fogK * .8;
    bg.u.VE.value.set(0, 0, ERt, open); holeU.HC.value.set(0, 0, HZ, ERt * Math.sqrt(Math.max(open, 0)) * .96); holeU.HD.value = CH * kc * .4;
    { bg.m.updateMatrixWorld(true); camera.updateMatrixWorld(); camera.getWorldPosition(camTmp); bg.m.worldToLocal(camTmp); bg.u.CAM.value.copy(camTmp); }

    // 紫の雷（雲の内側から光る・雲全体が一瞬紫に照らされる・穴の奥が時々光る）
    const sk = fogK > .05 && !(window.__dbgAura && window.__dbgAura.calm) ? strikeOf(ta) : null, e = sk ? envOf(sk.l) * fogK : 0;
    if (sk && sk.s !== boltIdx) { boltIdx = sk.s; makeStrike(sk.s, open); }
    const hum = open * (.18 + .12 * Math.sin(clock * 2.3) + .1 * Math.sin(clock * 5.1 + 1)) * fogK;

    const hand = C.hand.getBoundingClientRect();
    const midX = innerWidth / 2;
    // 引いた札が手札に入る位置（手札の右端。足した後は札の実際の位置）
    const newEl = listNow.find(e2 => e2.drawn)?.el, last = listNow[Math.max(0, listNow.length - (newEl ? 2 : 1))]?.el, lr = last ? liveRect(last) : { left: midX - 30, top: hand.top, width: 60, height: 90 };
    const stepX = listNow.length > 1 ? (liveRect(listNow[1].el).left - liveRect(listNow[0].el).left) : lr.width * .5;
    const tr = newEl ? liveRect(newEl) : { left: lr.left + (n >= 2 ? stepX : lr.width * .4), top: lr.top, width: lr.width, height: lr.height };
    const handW = (newEl || last)?.offsetWidth || tr.width;   // 手札の札の実寸（px）
    const handAt = onScreen(tr.left + tr.width / 2, tr.top + tr.height * .35, K * .55, B).clone();

    /* ---- ドロー：穴の中から白いオーラをまとった札が上がってきて、手札へ ---- */
    let heldAt = null, heldA = 0, heldW = 0; for (const f of FLAMES) { f.u.time.value = clock; f.m.visible = false; f.u.SQ.value.x = 0; }   // 札のまわりの雲の渦・影（白＝ドロー、黒＝捨てる）
    const oOn = t >= EM0 - 50 && t < ADD1 + 50;
    const DBG = window.__dbgAura || {}, AU = DBG.aura === false ? 0 : 1, CD = DBG.card === false ? 0 : 1, PU = DBG.pure ? 0 : 1, OW = !DBG.only || DBG.only === 'w' ? 1 : 0, OG = !DBG.only || DBG.only === 'g' ? 1 : 0, OS = !DBG.only || DBG.only === 's' ? 1 : 0;
    offer.holder.visible = oOn && !!CD;
    if (oOn) {
      const ru = seg(t, EM0, EM1), fu = seg(t, FD0, ADD), rs = riseOf(ru, handW), hand0 = newEl ? smoother(seg(t, ADD, ADD1)) : 0, own = t < ADD + 220 ? 1 : 0;
      const hp = pxScale(tr, K * .55), hs = handW * hp.s / CW; pose(offer, fu, hp.p, hs, rs, clock, side(rs)); if (fu < .01) { rimZ = rs.z; rimH = rs.s; }
      offer.card.opacity(rs.op * own); offer.card.children[0].material.opacity = rs.op * own;   // 札は不透明。手札の札が上に乗って完全に見えてから消える
      if (newEl) newEl.style.opacity = String(smoother(seg(t, ADD, ADD + 200)));
      heldAt = offer.holder.position.clone(); heldA = 0; heldW = 1; const ga = AU * io(seg(t, EM0 - 50, EM0 + 450)) * (1 - hand0) * rs.vis;
      const q = offer.holder.quaternion, hw = CW * offer.card.scale.x * .5, hh = CH * offer.card.scale.x * .5, aw = ga * (1 - .5 * smoother(seg(t, ADD - 350, ADD)));
      AC.set(0, 0, 0); ACw = 0; aR.set(1, 0, 0).applyQuaternion(q); aU.set(0, 1, 0).applyQuaternion(q);
      setFlame(flameW, heldAt, q, hw, hh, aw);   // 白い炎：札の外枠から縦に立つ（体積）
      { const a1 = pj(heldAt.x - aR.x * hw, heldAt.y - aR.y * hw, heldAt.z - aR.z * hw), a2 = pj(heldAt.x + aR.x * hw, heldAt.y + aR.y * hw, heldAt.z + aR.z * hw); (window.__sz = window.__sz || {}).white = [+Math.hypot(a2[0] - a1[0], a2[1] - a1[1]).toFixed(1), +handW.toFixed(1)]; }
      acc(heldAt.x, heldAt.y, heldAt.z, 1); meas('white', heldAt, 1, fu > .98 ? tr : null, t);
    } else if (newEl) newEl.style.opacity = '';
    if (offerF) { // 相手が引いた札：同じ穴から出て、相手の手札へ
      const el = F.add(t >= FD0 - 150); if (el) el.style.opacity = String(smoother(seg(t, ADD, ADD + 200)));
      offerF.holder.visible = oOn && !!CD;
      if (oOn) {
        const ru = seg(t, EM0, EM1), fu = seg(t, FD0, ADD), rs = riseOf(ru, handW), own = t < ADD + 220 ? 1 : 0, hp = pxScale(F.slot(), K * .55);
        pose(offerF, fu, hp.p, F.width() * hp.s / CW, rs, clock, -side(rs));
        offerF.card.opacity(rs.op * own); offerF.card.children[0].material.opacity = rs.op * own;
        const k = offerF.card.scale.x * .5;
        setFlame(flameW2, offerF.holder.position, offerF.holder.quaternion, CW * k, CH * k, AU * io(seg(t, EM0 - 50, EM0 + 450)) * (1 - smoother(seg(t, ADD - 350, ADD))) * rs.vis);
      }
    }
    const FL = 1 - smoother(seg(t, FD0 + 100, FD0 + 450));   // 手札へ向かう間は、霧に映る光を消していく
    const FD = smoother(seg(t, FLY0 + 500, FLY1 + 150));   // 捨てる札が手札から穴へ飛ぶ間は、霧に映る暗い影を出さない（飛び終えてから）
    const zhOf = P => Math.max(.15, Math.min(1.2, (P ? P.z : 1.25 * K) / (1.25 * K))), ZH = zhOf(heldAt);   // 札の高さに合わせて、霧に映す光の高さも変える
    { const g0 = heldAt ? behind(heldAt, 0).clone() : V(bx, by, 0); bg.u.GL.value[0].set(g0.x - bx, g0.y - by, 0, .1); for (const f of FOGS) { const g1 = heldAt ? behind(heldAt, (f === fogFront ? (window.__zt?.f ?? .7) : (window.__zt?.l ?? 1.0)) * K * ZH) : g0; f.u.SG.value[0].set(g1.x, g1.y, heldA * heldW * (f === fogFront ? 1.5 : .6) * PU * FL * (DBG.nosg && f !== fogFront ? 0 : 1)); } }

    /* rim は下の捨てる札の処理のあとで更新する */
    /* ---- 捨てる札：手札から浮き、黒いオーラをまとって、中心の穴へ吸い込まれる ---- */
    const pr = chosen ? liveRect(chosen.el) : { left: midX - 30, top: hand.top, width: 60, height: 90 };
    const dW = chosen?.el?.offsetWidth || pr.width;
    for (const c of faceCards.values()) c.holder.visible = false;
    let discAt = null, discA = 0;
    if (chosen && t >= T0) {
      const dc = faceOf(chosen), onc = t < DROP + 60; dc.holder.visible = onc && !!CD;
      if (onc) {
        const fu = 1 - seg(t, FLY0, FLY1), ru = 1 - seg(t, SK0, DROP), rs = riseOf(ru, dW), hp = pxScale(pr, K * .55), hs = dW * hp.s / CW;   // 逆再生
        pose(dc, fu, hp.p, hs, rs, clock, side(rs)); if (fu < .01) { rimZ = Math.min(rimZ, rs.z); rimH = rs.s; }
        dc.card.opacity(rs.op); dc.card.children[0].material.opacity = rs.op;
        discAt = dc.holder.position.clone(); const dga = AU * io(seg(t, T0 + 100, T0 + 500)) * (1 - io(seg(t, DROP - 450, DROP + 50))) * rs.vis;
        const q = dc.holder.quaternion, hw = CW * dc.card.scale.x * .5, hh = CH * dc.card.scale.x * .5;
        AC.set(0, 0, 0); ACw = 0; aR.set(1, 0, 0).applyQuaternion(q); aU.set(0, 1, 0).applyQuaternion(q);
        setFlame(flameB, discAt, q, hw, hh, dga);   // 黒い炎：札の外枠から縦に立つ（体積）
        { const a1 = pj(discAt.x - aR.x * hw, discAt.y - aR.y * hw, discAt.z - aR.z * hw), a2 = pj(discAt.x + aR.x * hw, discAt.y + aR.y * hw, discAt.z + aR.z * hw); (window.__sz = window.__sz || {}).black = [+Math.hypot(a2[0] - a1[0], a2[1] - a1[1]).toFixed(1), +dW.toFixed(1)]; }
        acc(discAt.x, discAt.y, discAt.z, 1); meas('black', discAt, 1, t < FLY0 ? pr : null, t);
        lights(1, discAt.x, discAt.y, discA * .0);
      }
    }
    if (sentF) { // 相手が捨てた札：相手の手札から表になって、同じ穴へ
      F.take(t >= RM);
      const on = t >= RM && t < DROP + 60; sentF.holder.visible = on && !!CD;
      if (on) {
        const fu = 1 - seg(t, FLY0, FLY1), ru = 1 - seg(t, SK0, DROP), rs = riseOf(ru, dW), hp = pxScale(F.from(), K * .55);
        pose(sentF, fu, hp.p, F.width() * hp.s / CW, rs, clock, -side(rs));
        if (fu < .01) { rimZ = Math.min(rimZ, rs.z); rimH = rs.s; }
        sentF.card.opacity(rs.op); sentF.card.children[0].material.opacity = rs.op;
        const k = sentF.card.scale.x * .5;
        setFlame(flameB2, sentF.holder.position, sentF.holder.quaternion, CW * k, CH * k, AU * io(seg(t, T0 + 100, T0 + 500)) * (1 - io(seg(t, DROP - 450, DROP + 50))) * rs.vis);
      }
    }
    { const par2 = bg.m.parent; if (par2 && par2 !== scene && rim.parent !== par2) par2.add(rim); rim.position.set(bx, by, HZ); rim.visible = !!par2 && open > .01 && !(window.__dbgAura && window.__dbgAura.norim); rimU.HCr.value = holeU.HC.value.w; rimU.RA.value = Math.min(1, pres * 1.6) * (1 - smoother(seg(rimZ - HZ, CH * rimH * .3, CH * rimH * .85))); }   // 穴の手前の縁：札が穴の面の近くにある間だけ、札より手前に描く
    // 穴へ向かって吸い込まれる雲の粒（捨てる間）
    if (sinkB > .02) for (let i = 0; i < (LIGHT ? 22 : 44); i++) {
      const f = (H(i + 331) + clock * (.55 + H(i + 332) * .4)) % 1, a = H(i + 333) * 6.283 + clock * (1.4 + 2.4 * (1 - f)) , r = ER * (2.6 - 2.3 * f) * (.7 + H(i + 334) * .6);
      motes.put(bx + Math.cos(a) * r, by + Math.sin(a) * r * .9, K * (.12 + .5 * H(i + 335)) * (1 - f * .6), K * (.03 + H(i + 336) * .05), i % 4 ? ASH : VIO, sinkB * Math.sin(f * Math.PI) * .55);
    }
    // 渦に乗って巻き込まれていく灰・銀の粒（台風の目のまわりをまわる）
    if (open > .05) for (let i = 0; i < (LIGHT ? 26 : 56); i++) {
      const f = (H(i + 351) + clock * (.06 + .1 * H(i + 352))) % 1, r = ER * (1.15 + 1.7 * H(i + 353)) * (1 - .25 * f), a = H(i + 354) * 6.283 + clock * (.7 + 1.1 / (r / ER + .3)) * (.8 + 1.2 * open) + ph * .5, z = K * (.1 + .9 * H(i + 355));
      motes.put(bx + Math.cos(a) * r, by + Math.sin(a) * r * .95, z, K * (.025 + H(i + 356) * .045), i % 4 ? ASH : SILV, open * fogK * (.25 + .5 * H(i + 357)));
    }
    // 雷の明かり：白いオーラ・黒いオーラの札のときは弱めて、白飛びさせない
    { const q2 = PU ? 1 - .5 * Math.min(1, Math.max(heldA, discA)) : 1, eq = e * q2;
      bolt.show(sk ? Math.min(1, sk.l / 70) : 0, eq * 1.1, eq * .9);
      const l2 = sk && b2On ? sk.l - 100 : -1, e2 = l2 >= 0 ? envOf(l2) * fogK * q2 * .85 : 0; bolt2.show(Math.min(1, Math.max(0, l2) / 60), e2, e2 * .9);
      for (const f of FOGS) { f.u.FLG.value = eq * .55; f.u.FB.value[0].set(bAt.x, bAt.y, bAt.z, eq * .9); f.u.FB.value[1].set(bx, by, .35 * K, hum * .05 + (bHole ? eq * 1.1 : 0)); f.u.FB.value[2].set(b2At.x, b2At.y, b2At.z, e2 * .8); f.u.hum2.value = hum + eq * .5; }
      bg.u.FP.value.set(0, 0, hum + (bHole ? eq : 0) * .8, 0); lights(2, bAt.x, bAt.y, eq * 1.05); }
    // 雲の渦・影・光の筋
    FOGS.forEach(f => {
      const zk0 = (f === fogFront ? (window.__zt?.f ?? .7) : (window.__zt?.l ?? 1.0)) * K, zk = zk0 * ZH, sw0 = heldAt ? behind(heldAt, zk) : null; f.u.SW.value[0].set(sw0 ? sw0.x : 0, sw0 ? sw0.y : 0, heldA * heldW * .85 * PU * FL * (DBG.nosw && f !== fogFront ? 0 : 1));
      const sw1 = discAt ? behind(discAt, zk0 * zhOf(discAt)) : null; f.u.SW.value[1].set(sw1 ? sw1.x : 0, sw1 ? sw1.y : 0, discA * .9 * PU * FD * (DBG.nosw && f !== fogFront ? 0 : 1));
      f.u.SW.value[2].set(0, 0, 0);
    });
    beams.begin(clock);
    const top = K * 5, cool = [.55, .6, .8];
    beams.put(V(bx - board.w * .3, by + bh * .12, top * 1.2), V(bx - board.w * .3, by + bh * .12, .05), K * 1.3, K * 2.2, fogK * .2, [.4, .43, .56], 7.7);
    beams.put(V(bx + board.w * .3, by - bh * .15, top * 1.2), V(bx + board.w * .3, by - bh * .15, .05), K * 1.1, K * 1.9, fogK * .16, [.4, .43, .56], 9.1);
    beams.end(); wisp.end(); smoke.end();
    const SHs = bg.u.SH.value; SHs.forEach(v => v.set(0, 0, 0, 0));
    // 空中の札の影は床に落とさない（札の真下ではなく斜め下に濃い染みが出て、オーラがずれて見えるため）
    // 霧の中から立ちのぼる粒（灰・銀）
    for (let i = 0; i < (LIGHT ? 40 : 90); i++) {
      const l = (H(i + 3) + clock * (.12 + H(i + 61) * .22)) % 1, x = bx + (H(i + 62) - .5) * board.w * 1.2, y = by + (H(i + 63) - .5) * bh * 1.0;
      if (open > .3 && Math.hypot(x - bx, y - by) < ER * .9) continue;
      motes.put(x, y, .05 + l * K * 3.4, K * (.015 + H(i + 64) * .03), i % 5 ? ASH : SILV, fogK * Math.sin(l * Math.PI) * .6);
    }
    motes.end(); puffs.end(); sparks.end(); glow.end();

    // 発動した札：墓地へ
    if (castCard) {
      const go = STAY() ? 0 : smoother(seg(t, CAST, CAST + 900));
      castCard.holder.visible = t >= 0 && (STAY() || t < CAST + 910); castCard.holder.scale.set(1, 1, 1); castCard.holder.quaternion.identity();
      castCard.holder.position.set(lerp(to.x, gy.x, go), lerp(to.y, gy.y, go), .09 + Math.sin(go * Math.PI) * .9);
      castCard.card.scale.setScalar(lerp(kc, gy.w / CW, go)); castCard.card.opacity(STAY() ? 1 : 1 - smoother(seg(t, CAST + 660, CAST + 900)));
    }

    // 墓地の枚数：捨てた札が穴に消えると＋1、発動した札も届くと＋1。山札は引いた時に−1
    C.counts(t >= FD0, (t >= DROP ? 1 : 0) + (!STAY() && t >= CAST + 900 ? 1 : 0));
    drawPanel(t, C.list());
    st.render(t > DROP && t < DROP + 400 ? .012 * Math.exp(-(t - DROP) / 120) : 0);
  };

  st.render(0);
  const layout = (W_, H_, buf) => st.layout(W_, H_, buf);
  return {
    end: END, hold: HOLD, layout, draw,
    low: [bg.m, bg.m2, fogFar.m, fogMid.m],
    light: t => { const dim = io(seg(t, 0, 750)), done = io(seg(t, END - 900, END - 100)); return 1 - dim * .84 * (1 - done); },
    chosen: () => sel.k >= 0,
    times: { SPREAD1, EYE1, EMERGE: EM0, ADD, HOLD, DROP, CAST, END },
    listen(f) { onUi = f; },
    reset() { idle = 0; idleSpin = 0; sel.pre = -1; sel.k = -1; confirmed = null; added = false; gone = null; boltIdx = -99; raiseHand(false); C.discard(null, false); C.restore(); for (const e2 of C.list()) e2.el.style.boxShadow = ''; C.counts(false, 0); },
    close() { ui.box.style.display = 'none'; },
    result: () => confirmed,
    warm: [300, 900, 1600, 2200, 2800, 3400, HOLD, FLY0 + 100, FLY1 + 300, SK0 + 300, DROP + 200, CAST + 500],
    cues: [], breaks: [], arrive: [],
  };
}
