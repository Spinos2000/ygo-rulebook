// 【中間版・早すぎた埋葬（演出 12-20）】点々版（lab-premature45d.js）の写し。点々版は環境の層を平らな点の絵にしたが、この版は立体も残し、その立体の描く式に電子の質感（点の窓・走査線・ふちの点）を足す（lab-mid-kit.js）。卓は電子盤のまま、環境を真上から撮った点の光は弱めに敷く。
// 【点々版・早すぎた埋葬（演出 12-20）】lab-premature45.js の写し。動きと流れはそのまま。背景の空・渦・光の粒・もやは、電子盤の点々で描く（背景の層を真上から撮って点の光にする。lab-battle45fm.js）。札・モンスター・割れなどは立体のまま。
// 早すぎた埋葬（段階①アニメーション。効果音・BGMと最初の点検は後）。傾く卓の見本 lab-45.html?card=premature で使う。
// 効果：800LPを払い、自分の墓地のモンスター1体を攻撃表示で特殊召喚し、このカードを装備する（装備魔法。このカードが破壊された時、装備モンスターを破壊）
// 流れ：暗い土の地面になる → 自分の墓地から紺の炎が立ちのぼる（LPが800減る） → 墓地のモンスターをタップ → 光るマスをタップ（攻撃表示）
//      → 墓地の紺の炎が、選んだマスへ流れ込む → 地面に赤い×印が刻まれて画面が揺れる → 紺の炎をまとったモンスターカードが、こちらへ裏を向けて地面から生える
//      → 向き直って寝る。発動した札は、モンスターの隣（同じ列の魔法・罠ゾーン）へ移って場に残る（装備）
// 6素材：メイン背景＝暗い土の色（暗い茶〜黒の地面）／背景エフェクト＝机の面の体積の霧（必須22）と、紺の炎の光が霧・地面に映る
//       ／メインオブジェクト＝モンスターのカード（裏向きで地面から生える）／メインオブジェクトエフェクト＝墓地と同じ紺の炎をまとう（体積の炎）
//       ／サブオブジェクト＝赤い×印（地面に刻まれた溝。奥行きのある立体で、中は赤く熱く、縁は焼けこげる）／メインエフェクト＝墓地から出る紺の炎＋画面の揺れ
// 座標は卓と同じ（x＝右、y＝相手側、z＝卓から上）。地面（z=0）より下は切って、生える・刻まれるを見せる
// 必須事項13：炎・霧は視線に沿って濃さを積む体積（レイマーチ）、×印は高さを持つ溝をレイマーチで描く（平らな絵・円・筋・オーブにしない）
import { THREE, LIGHT } from './lab-3d.js';
import { seg, io, out, lerp } from './lab-common.js';
import { begin, stage, tex, makeCard, CW, CH, cardBack, at3d, V } from './lab-momo.js?v=20261205230933';
import { softMotes } from './lab-soft.js';
import { chooser } from './lab-pickmark.js?v=20270303000000';
import { digi } from './lab-mid-kit.js?v=20270211000000';
const SKYK = .85;   // 大きな背景（空・地面・水）は、卓の点が透けて見える程度に立体でも残す（前の3Dの量を保つ）

const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };
const smoother = x => x * x * x * (x * (x * 6 - 15) + 10);
const NAVY = [.1, .22, 1.35], BLUE = [.35, .6, 1.8], PALE = [1.0, 1.25, 2.1], RED = [1.9, .32, .08], EMBER = [2.0, .75, .2];
const N3 = `float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float fb3(vec3 x){ return n3(x) * .55 + n3(x * 2.1 + 7.3) * .3 + n3(x * 4.3 + 2.1) * .15; }`;
const ADD = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, blendEquation: THREE.AddEquation };
const VERT_WP = 'varying vec3 wp; void main(){ vec4 w = modelMatrix * vec4(position, 1.); wp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';

// 時刻（ms）。0＝発動モーションの後。HOLD で止まって選ぶのを待つ
const LPT = 250, GY = 500, FAN = 1450, HOLD = 3000;
const STREAM = HOLD + 120, CUT1 = HOLD + 760, CUT2 = HOLD + 1060, RISE = HOLD + 1800, UP = HOLD + 3500;
const SL0 = HOLD + 3000, SL1 = HOLD + 4300, TURN = HOLD + 3900, LAY = HOLD + 4500, FIT = HOLD + 5000, SWAP = HOLD + 5300, END = HOLD + 5900;

/* ---------- 模様（煙・光の筋に使う、継ぎ目の無い256角） ---------- */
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

/* ---------- メイン背景：暗い土の地面。暗い茶〜黒の土くれとひび。炎の光が当たる所は、凹凸に沿って照らされる（GL＝光の位置と強さ、GC＝光の色） ---------- */
function soil(scene) {
  const u = { alpha: { value: 0 }, time: { value: 0 }, GL: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, .15)) }, GC: { value: [[.1, .14, 1.6], [.1, .14, 1.6], [2.2, .22, .04], [.1, .14, 1.6]].map(c => new THREE.Vector3(...c)) } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(34, 46), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vq0; void main(){ vq0 = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, -1.1, 1.); }',
    fragmentShader: `varying vec2 vq0; uniform float alpha, time; uniform vec4 GL[4]; uniform vec3 GC[4]; ${N3}
      float ht(vec2 p){ return n3(vec3(p * .55, 1.)) * .5 + n3(vec3(p * 1.7, 2.)) * .28 + n3(vec3(p * 5.2, 3.)) * .15 + n3(vec3(p * 14., 4.)) * .07; }
      void main(){
        vec2 vq = vq0; float hz = 0.; for (int i = 0; i < 4; i++) hz += GL[i].z * exp(-length(GL[i].xy - vq0) * .55);
        hz = min(hz, 1.6); vq += vec2(sin(vq0.y * 6. + time * 3.2 + sin(vq0.x * 4. + time)), cos(vq0.x * 5. - time * 2.7 + sin(vq0.y * 3.))) * .1 * hz;    // 陽炎：炎・裂け目の近くで地面がゆらゆら揺れる
        float e = .06, h0 = ht(vq), hx = ht(vq + vec2(e, 0.)), hy = ht(vq + vec2(0., e));
        vec3 nrm = normalize(vec3(-(hx - h0) / e * .5, -(hy - h0) / e * .5, 1.));
        float clod = smoothstep(.3, .72, h0);
        vec3 alb = mix(vec3(.03, .018, .012), vec3(.2, .115, .07), clod) * (.7 + .6 * n3(vec3(vq * 9., 5.)));   // 暗い茶〜黒の土
        float ridge = 1. - abs(n3(vec3(vq * 2.3, 7.)) * 2. - 1.), crack = smoothstep(.95, .99, ridge);            // ひび
        alb *= 1. - crack * .85;
        vec3 col = alb * .12;
        for (int i = 0; i < 4; i++) {
          vec4 L = GL[i]; if (L.z < .003) continue;
          vec2 dv = L.xy - vq; float d = length(dv), at = exp(-d * d * L.w) * L.z;
          vec3 ld = normalize(vec3(dv, 1.6)); float df = max(dot(nrm, ld), 0.);
          col += alb * GC[i] * (.35 + 1.5 * df) * at * 2.4 + GC[i] * crack * at * .35;     // ひびの底にも光が入る
        }
        col *= 1. - smoothstep(6., 21., length(vq)) * .8;
        col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .003;
        gl_FragColor = vec4(max(col, 0.), alpha); }` }));
  m.renderOrder = -3; m.frustumCulled = false; scene.add(m);
  return { m, u };
}

/* ---------- 机の面に這う霧：体積（レイマーチ）。盤の上の低い箱の中を、視線に沿って濃さを積算する。暗い青灰色で、炎・赤い光のある所が染まる（必須事項22） ---------- */
function fogLow(scene, board, K) {
  const Hf = 1.25 * K, bmin = new THREE.Vector3(board.x - board.w * .5, board.y - board.h * .47, .02), bmax = new THREE.Vector3(board.x + board.w * .5, board.y + board.h * .47, .02 + Hf);
  const u = { uW: { value: new THREE.Matrix4() }, time: { value: 0 }, k: { value: 0 }, bmin: { value: bmin }, bmax: { value: bmax }, K: { value: K }, SG: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) }, SC: { value: [[.06, .12, 1.3], [.06, .12, 1.3], [.7, .08, .03], [.06, .12, 1.3]].map(c => new THREE.Vector3(...c)) } };
  const STEPS = LIGHT ? 7 : 11;
  const m = new THREE.Mesh(new THREE.BoxGeometry(bmax.x - bmin.x, bmax.y - bmin.y, Hf), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, side: THREE.FrontSide,
    vertexShader: VERT_WP,
    fragmentShader: `varying vec3 wp; uniform mat4 uW; uniform vec3 bmin, bmax, SG[4], SC[4]; uniform float time, k, K; ${N3}
      float dens(vec3 p){
        vec3 q = (p - bmin) / (bmax - bmin); float hg = q.z;
        vec3 s = p / (K * vec3(2.3, 2.3, 1.2)), w = vec3(time * .05, time * .02, time * .012);
        float n = n3(s + w) * .55 + n3(s * 2.1 - w * 1.4 + 7.3) * .3 + n3(s * 4.3 + w * .6 + 2.1) * .15;
        float shape = smoothstep(.44, .62, n);
        float vert = exp(-hg * 2.2) * (1. - smoothstep(.8, 1., hg)) * (.35 + .65 * smoothstep(.0, .12, hg));
        float edge = smoothstep(.04, .3, min(min(q.x, 1. - q.x), min(q.y, 1. - q.y)));
        return shape * vert * edge;
      }
      void main(){
        vec3 ro = (uW * vec4(cameraPosition, 1.)).xyz, rd = normalize((uW * vec4(wp, 1.)).xyz - ro);
        vec3 inv = 1. / rd, t0 = (bmin - ro) * inv, t1 = (bmax - ro) * inv, tmin = min(t0, t1), tmax = max(t0, t1);
        float ta = max(max(tmin.x, tmin.y), max(tmin.z, 0.)), tb = min(min(tmax.x, tmax.y), tmax.z);
        if (tb <= ta) discard;
        float dt = (tb - ta) / float(${STEPS}), tt = ta + dt * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        vec3 acc = vec3(0.); float A = 0.;
        for (int i = 0; i < ${STEPS}; i++) {
          vec3 p = ro + rd * tt; float hz = 0.; for (int j = 0; j < 4; j++) hz += SG[j].z * exp(-length(p.xy - SG[j].xy) / (1.2 * K));
          float d = dens(p + vec3(sin(p.y * 7. / K + time * 3. + p.z * 2.), cos(p.x * 6. / K - time * 2.6), 0.) * K * .16 * min(hz, 1.5));   // 陽炎：霧もゆらぐ
          if (d > .005) {
            float hg = clamp((p.z - bmin.z) / (bmax.z - bmin.z), 0., 1.);
            vec3 col = mix(vec3(.004, .004, .007), vec3(.07, .085, .14), pow(hg, .8) * .8 + .2 * (1. - d));     // 下は黒、上の縁は暗い青灰色
            for (int j = 0; j < 4; j++) col += SC[j] * SG[j].z * exp(-length(p.xy - SG[j].xy) / (1.5 * K)) * (.3 + .7 * (1. - hg)) * .22;   // 炎・赤い光が霧に映り込む
            float a = 1. - exp(-d * 6.5 * dt / K); col *= 1. - .5 * A;
            acc += (1. - A) * a * col; A += (1. - A) * a;
          }
          tt += dt;
        }
        if (A < .004) discard;
        vec3 qe = (ro + rd * ta - bmin) / (bmax - bmin); float fe = smoothstep(.02, .45, min(min(qe.x, 1. - qe.x), min(qe.y, 1. - qe.y)));
        gl_FragColor = vec4(acc / A, smoothstep(.1, .75, A) * .95 * k * fe);
      }`.replaceAll('${STEPS}', String(STEPS)) }));
  m.position.set(board.x, board.y, .02 + Hf / 2); m.renderOrder = -1.3; m.frustumCulled = false; m.visible = false; scene.add(m);
  return { m, u };
}

/* ---------- 紺の炎：体積（レイマーチ）。3つの炎の源：0＝墓地から立ちのぼる炎の柱／1＝選んだマスで噴き上がる炎の柱／2＝モンスターカードのまわりにまとわりつく炎（札の形に沿って縁から立つ）。
 *  源の値 SP＝(x, y, z, 種類)、SQ＝(濃さ, 半径または札の半幅, 高さまたは札の半高, 種) は、すべて K 単位 ---------- */
function flames(scene, K, box) {
  const u = { uW: { value: new THREE.Matrix4() }, time: { value: 0 }, vis: { value: 1 }, K: { value: K }, bmin: { value: box.min }, bmax: { value: box.max },
    SP: { value: [0, 1, 2, 3, 4].map(() => new THREE.Vector4()) }, SQ: { value: [0, 1, 2, 3, 4].map(() => new THREE.Vector4()) }, LN: { value: [0, 1, 2, 3, 4].map(() => new THREE.Vector2()) }, XE: { value: new THREE.Vector3(-99, 99, 1) }, CM: { value: new THREE.Matrix3() } };
  const STEPS = LIGHT ? 20 : 34;
  const m = new THREE.Mesh(new THREE.BoxGeometry(box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, ...ADD, side: THREE.FrontSide,
    vertexShader: VERT_WP,
    fragmentShader: `varying vec3 wp; uniform mat4 uW; uniform mat3 CM; uniform vec3 bmin, bmax; uniform vec4 SP[5], SQ[5]; uniform vec2 LN[5]; uniform vec3 XE; uniform float time, vis, K; ${N3}
      // 紺の色：縁は深い紺、中は青、芯は青白い
      vec3 navy(float t, float core){ return mix(vec3(.015, .006, .24), vec3(.085, .05, .95), smoothstep(.08, .7, t)) + vec3(.16, .42, 1.3) * core * core * .5; }   // 外炎は深い紺（青紫寄り）、芯だけ明るい青白
      // 炎の柱：根元が太く、上へ細く揺れながら立ちのぼる。縁は舌のように千切れる
      vec4 column(vec3 q, float R, float Hh, float sd, vec2 lean) {
        float h = q.z / Hh; if (h < -.02 || h > 1.1) return vec4(0.);
        vec2 u = q.xy / R;
        float n1 = fb3(vec3(u * 1.5 + sd, h * 2.2 - time * 1.7)), n2 = n3(vec3(u * 3.6, h * 5. - time * 3.4 + sd * 3.));
        vec2 sway = (vec2(n3(vec3(h * 2.6 - time * .8, sd, 1.)), n3(vec3(h * 2.6 - time * .7, sd, 9.))) - .5) * .9 * h + lean * h * h / R;
        float r = length(u - sway), wprof = (1. - h * .78) * (.5 + .5 * smoothstep(0., .18, h));
        float f = (wprof - r) / max(wprof, .05); f += (n1 - .5) * 1.0 * (.35 + h) - h * .42;
        float d = smoothstep(0., .55, f) * (1. - smoothstep(.82, 1.08, h)) * (.7 + .6 * n2);
        d += smoothstep(.55, .9, n2) * smoothstep(1.05, .15, r) * (1. - h) * smoothstep(0., .08, h) * .45;     // 縁の炎の舌
        float core = smoothstep(.45, .95, f - h * .55) * (1. - h);   // 芯（青白く細い）と外炎（深い紺で太い）
        return vec4(navy(f, clamp(core * 1.6, 0., 1.)), clamp(d, 0., 1.));
      }
      // 炎の舌：地面から縦に伸びる細い炎が何本も並ぶ。先は尖り、根元は太い。1本ごとに揺らぎと長さが違い、芯（青白）と外炎（紺）の二層
      vec4 tongues(vec3 q, float R, float Hh, float sd, vec2 lean, int nT, float px) {
        float dens = 0., core = 0.;
        float hz = clamp(q.z / Hh, 0., 1.), sa = nT == 5 ? 0. : hz * 2.6 - time * 1.2, cs = cos(sa), sn = sin(sa);   // 上昇気流のねじれ：高いほど渦を巻いて立ちのぼる
        vec2 qq = q.xy - lean * hz * hz * .55; qq = vec2(cs * qq.x - sn * qq.y, sn * qq.x + cs * qq.y);
        for (int i = 0; i < 9; i++) {
          if (i >= nT) break;
          float fi = float(i), h1 = fract(sin((fi + sd) * 12.9898) * 43758.5453), h2 = fract(sin((fi + sd) * 78.233 + 3.) * 43758.5453), h3 = fract(sin((fi + sd) * 39.346 + 7.) * 43758.5453);
          float Hi = Hh * (.42 + .58 * h1), hh = q.z / Hi;
          if (hh < -.03 || hh > 1.04) continue;
          float ang = fi * 2.399 + sd, rr = R * .9 * sqrt((fi + .5) / float(nT));
          vec2 base = vec2(cos(ang), sin(ang)) * rr;
          if (nT == 5) base = vec2(.7071, (i - (i / 2) * 2 == 0) ? .7071 : -.7071) * R * 1.25 * (h3 * 2. - 1.);   // 割れ目（×の2本の溝）の上から漏れる
          float sw = sin(time * (1.6 + h2 * 2.4) + fi * 1.9 + hh * 4.5) * .2 + (n3(vec3(hh * 3. - time * 1.3, fi, sd)) - .5) * .55;
          vec2 off = base * (1. + (nT == 5 ? .55 * hh * hh : 0.)) + lean * .2 * h3 * hh * hh + vec2(sw, sw * .7) * R * (.3 + hh);
          float w0 = R * (.4 + .26 * h2), tip = pow(max(1. - hh, 0.), .8);
          float wd = w0 * tip * (.55 + .45 * smoothstep(0., .22, hh));
          float rag = n3(vec3((qq - off) * 5. / R, hh * 6. - time * 4. + fi * 3.));
          wd *= .72 + .55 * rag;
          float r = length(qq - off);
          float flick = .8 + .4 * n3(vec3(qq * 3. / R, hh * 5. - time * 3.2 + fi * 2.));
          float d = smoothstep(wd, wd * .3, r) * flick * smoothstep(-.03, .05, hh);
          float c = smoothstep(wd * .5, 0., r) * pow(max(1. - hh, 0.), 1.1);
          dens += d; core = max(core, c);
        }
        float dd = clamp(dens, 0., 1.4) * smoothstep(XE.y, XE.y - XE.z, px) * smoothstep(XE.x, XE.x + XE.z, px);   // 画面の端では自然に薄れる
        return vec4(navy(clamp(dd, 0., 1.) * .8, clamp(core * 1.1, 0., 1.)), dd);
      }
      // 札にまとわりつく炎：札の形（薄い板）からの距離が近いほど濃く、縁と上へ向かって炎の舌が伸びる。札の面の中は薄く（絵を隠さない）
      vec4 clad(vec3 P, vec3 c, vec3 d, float hw, float hh, float sd) {
        vec3 l = CM * d; vec2 e = abs(l.xy) - vec2(hw, hh);
        float sd2 = length(max(e, 0.)) + min(max(e.x, e.y), 0.), dist = length(vec2(max(sd2, 0.), max(abs(l.z) - .02, 0.) * 2.4));
        float rel = (P.z - c.z) / max(hh, .25);
        float n = fb3(vec3(P.xy * 2.6 + sd, P.z * .8 - time * 2.6)), n2 = n3(vec3(P.xy * 5.5, P.z * 1.7 - time * 4.4 + sd * 2.));
        float rise = smoothstep(-.5, 1., rel) * (1. - smoothstep(.9, 1.7, rel));      // 上へ向かって炎が長く伸びる（高いほど途中でちぎれる）
        float shell = hw * ((.12 + .34 * n) * (.5 + .7 * rise) + .8 * smoothstep(.3, .75, n) * rise) * (.75 + .5 * n2);
        float f = 1. - dist / max(shell, .03);
        float inner = mix(.05, 1., smoothstep(-.03, .12, sd2));    // 札の面の中は炎を薄く（絵を隠さない）
        float dn = smoothstep(0., .5, f) * inner * (.65 + .6 * n2);
        return vec4(navy(f, clamp(f * 1.2 - .25, 0., 1.)), clamp(dn, 0., 1.));
      }
      void main(){
        vec3 ro = (uW * vec4(cameraPosition, 1.)).xyz, rd = normalize((uW * vec4(wp, 1.)).xyz - ro), roK = ro / K;
        float jit = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        vec3 acc = vec3(0.);
        for (int s = 0; s < 5; s++) {
          vec4 sp = SP[s], sq = SQ[s]; if (sq.x < .003) continue;
          bool isClad = sp.w > .5 && sp.w < 1.5; int nT = sp.w > 1.5 ? int(sp.w + .5) : 0; float R = sq.y, Hh = sq.z; vec2 ln = LN[s];
          float mg = isClad ? max(R, Hh) * 1.9 : R * 1.5;
          vec3 bl = isClad ? sp.xyz - vec3(mg, mg, mg) : sp.xyz + vec3(min(ln.x, 0.) - mg, min(ln.y, 0.) - mg, -R * .3), bh = isClad ? sp.xyz + vec3(mg, mg, mg * 1.5) : sp.xyz + vec3(max(ln.x, 0.) + mg, max(ln.y, 0.) + mg, Hh * 1.1);
          vec3 iv = 1. / rd, a0 = (bl - roK) * iv, a1 = (bh - roK) * iv, lo = min(a0, a1), hi = max(a0, a1);
          float t0 = max(max(lo.x, lo.y), max(lo.z, 0.)), t1 = min(min(hi.x, hi.y), hi.z);
          if (t1 <= t0) continue;
          float dtk = (t1 - t0) / float(${STEPS}), tk = t0 + dtk * jit;
          for (int i = 0; i < ${STEPS}; i++) {
            vec3 P = roK + rd * tk; vec4 r = isClad ? clad(P, sp.xyz, P - sp.xyz, R, Hh, sq.w) : tongues(P - sp.xyz, R, Hh, sq.w, ln, nT, P.x);
            acc += r.rgb * r.a * sq.x * dtk * (isClad ? 7. : (s == 1 ? 17. : 50.));
            tk += dtk;
          }
        }
        vec3 o = acc * vis; gl_FragColor = vec4((1. - exp(-o * 1.1)) * 1.1, 1.);
      }`.replaceAll('${STEPS}', String(STEPS)) }));
  m.position.set((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, (box.min.z + box.max.z) / 2); m.renderOrder = 3.3; m.frustumCulled = false; m.visible = false; scene.add(m);
  return { m, u };
}

/* ---------- 赤い×印：地面に刻まれた溝（サブオブジェクト）。2本の斜めの溝が深さを持ち、中は熱く赤く、縁はぎざぎざに焼けこげる。体積（高さの場をレイマーチ）。
 *  C＝中心、L＝溝の半分の長さ、W＝溝の半幅、D＝深さ、k1・k2＝1本目・2本目が刻まれる進み具合、heat＝熱さ（冷めると暗い熾火に） ---------- */
function gouge(scene, C, L, W, D) {
  const A = L * .86, bmin = V(C.x - A - W * 2, C.y - A - W * 2, -D), bmax = V(C.x + A + W * 2, C.y + A + W * 2, .02);
  const u = { uW: { value: new THREE.Matrix4() }, time: { value: 0 }, k1: { value: 0 }, k2: { value: 0 }, heat: { value: 1 }, vis: { value: 1 }, C: { value: new THREE.Vector2(C.x, C.y) }, L: { value: L }, W: { value: W }, D: { value: D }, bmin: { value: bmin }, bmax: { value: bmax } };
  const STEPS = LIGHT ? 22 : 36;
  const m = new THREE.Mesh(new THREE.BoxGeometry(bmax.x - bmin.x, bmax.y - bmin.y, bmax.z - bmin.z), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, side: THREE.FrontSide,
    vertexShader: VERT_WP,
    fragmentShader: `varying vec3 wp; uniform mat4 uW; uniform vec3 bmin, bmax; uniform vec2 C; uniform float time, k1, k2, heat, vis, L, W, D; ${N3}
      float gz(vec2 xy, out float burn) {
        vec2 d = xy - C; float dep = 0., bn = 0.;
        for (int a = 0; a < 11; a++) {
          float fa = float(a), ang = a == 0 ? .7854 : a == 1 ? -.7854 : fa * 2.399;
          float wk = a < 2 ? 1. : .14 + .14 * fract(fa * .618), lsc = a < 2 ? 1. : .42 + .5 * fract(fa * .377);
          float lk = a == 0 ? k1 : a == 1 ? k2 : (a % 2 == 0 ? k1 * .95 : k2 * .9);
          if (lk < .002) continue;
          vec2 dir = vec2(cos(ang), sin(ang));
          float al = dot(d, dir), ac = dot(d, vec2(-dir.y, dir.x)), Wa = W * wk, La = L * lsc;
          float jag = (n3(vec3(al * 11. / La + fa * 5., ac * 4. / Wa, 3.)) - .5) * .45 * Wa + (n3(vec3(al * 3.2 / La, fa * 3., 8.)) - .5) * .3 * Wa;   // 縁のぎざぎざ
          float acj = ac + jag, len = La * lk, aa = clamp(abs(al) / max(len, .001), 0., 1.);
          float Wl = Wa * (1. - .62 * aa * aa), along = 1. - smoothstep(.8, 1., abs(al) / max(len, .001));
          float across = clamp(1. - abs(acj) / Wl, 0., 1.);
          dep = max(dep, along * pow(across, .62) * (a < 2 ? 1. : .55));
          float scorch = clamp(1. - abs(acj) / (Wl * 3.6), 0., 1.);
          bn = max(bn, (1. - smoothstep(.9, 1.2, abs(al) / max(len, .001))) * scorch * scorch * (.5 + .5 * n3(vec3(xy * 7. / L, 6. + fa))));   // 焼けこげ
        }
        burn = bn; return -D * dep;
      }
      void main(){
        vec3 ro = (uW * vec4(cameraPosition, 1.)).xyz, rd = normalize((uW * vec4(wp, 1.)).xyz - ro);
        vec3 inv = 1. / rd, t0 = (bmin - ro) * inv, t1 = (bmax - ro) * inv, tmin = min(t0, t1), tmax = max(t0, t1);
        float ta = max(max(tmin.x, tmin.y), max(tmin.z, 0.)), tb = min(min(tmax.x, tmax.y), tmax.z);
        if (tb <= ta || k1 < .002) discard;
        float dt = (tb - ta) / float(${STEPS}), tt = ta + dt * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * .5, prevT = ta, hitT = -1., bn;
        for (int i = 0; i < ${STEPS}; i++) {
          vec3 p = ro + rd * tt; float z = gz(p.xy, bn);
          if (p.z <= z) { hitT = tt; break; }
          prevT = tt; tt += dt;
        }
        if (hitT < 0.) discard;
        float lo = prevT, hi = hitT;
        for (int i = 0; i < 5; i++) { float mid = (lo + hi) * .5; vec3 pm = ro + rd * mid; if (pm.z <= gz(pm.xy, bn)) hi = mid; else lo = mid; }
        vec3 p = ro + rd * hi; float burn, z = gz(p.xy, burn);
        float e = L * .012, gx = (gz(p.xy + vec2(e, 0.), bn) - gz(p.xy - vec2(e, 0.), bn)) / (2. * e), gy = (gz(p.xy + vec2(0., e), bn) - gz(p.xy - vec2(0., e), bn)) / (2. * e);
        vec3 nrm = normalize(vec3(-gx, -gy, 1.));
        float df = clamp(-z / D, 0., 1.), inside = smoothstep(.01, .16, df);
        float lava = n3(vec3(p.xy * 8. / L, time * .5)) * .6 + n3(vec3(p.xy * 19. / L, time * .9 + 3.)) * .4;
        float flick = .8 + .2 * sin(time * 6. + lava * 14.);
        // 奈落の裂け目のように：奥は黒に近い暗さ、縁は熱い赤→焼けこげ、奥の所々から赤い熱がにじむ
        float rim = 1. - smoothstep(.04, .42, df);
        float vein = smoothstep(.55, .85, lava) * smoothstep(.35, .95, df);
        vec3 hot = vec3(.012, .005, .005) + vec3(1.7, .13, .035) * rim * (.6 + .6 * lava) * heat + vec3(.85, .07, .02) * vein * (.5 + .5 * flick) * heat;
        hot += vec3(1.3, .38, .12) * pow(max(1. - df * 1.7, 0.), 5.) * heat * .6;
        vec3 wall = vec3(.02, .009, .007) * (.4 + .6 * max(dot(nrm, normalize(vec3(-.4, -.5, .8))), 0.)) + vec3(.9, .08, .015) * rim * .28 * heat;
        vec3 col = mix(wall, hot, inside) * mix(.3, 1., heat);
        vec3 scorchC = vec3(.01, .006, .005) + vec3(1.2, .22, .05) * step(.86, n3(vec3(p.xy * 26. / L, time * .15))) * burn * .4 * heat + vec3(1.7, .16, .03) * pow(burn, 2.2) * (.6 + .5 * n3(vec3(p.xy * 12. / L, time * .7))) * heat;   // 割れ目からにじむ赤い光   // 焼け跡のおき火
        col = mix(scorchC, col, smoothstep(.004, .05, df));
        float al = max(smoothstep(.004, .05, df), burn * .95);
        gl_FragColor = vec4(col, al * vis);
      }`.replaceAll('${STEPS}', String(STEPS)) }));
  m.position.set((bmin.x + bmax.x) / 2, (bmin.y + bmax.y) / 2, (bmin.z + bmax.z) / 2); m.renderOrder = -1.4; m.frustumCulled = false; m.visible = false; scene.add(m);
  return { m, u };
}

/* ---------- 立ちのぼる立体の光（選べるマス）。put(根元, 先, 根元の太さ, 先の太さ, 濃さ, 色, 位相) ---------- */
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
        float body = pow(k, 4.) * (.18 + 1.1 * mi), core = pow(k, 24.) * .55;
        gl_FragColor = vec4(mix(c, vec3(.7, .95, 1.9), core), a * (body * .6 + core * .6) * fade); }` }), N);
  mesh.frustumCulled = false; mesh.renderOrder = order; mesh.count = 0; const o = new THREE.Object3D(), d = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), col = new THREE.Color(); let n = 0;
  mesh.setColorAt(0, col); scene.add(mesh);
  return { mesh,
    begin(time) { n = 0; u.time.value = time; },
    put(from, to, r0, r1, a, rgb, phase) { if (n >= N || a <= .005) return; d.copy(to).sub(from); const len = d.length(); if (len < .05) return; o.position.copy(from).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(Z, d.divideScalar(len)); o.scale.set(1, 1, len); o.updateMatrix(); mesh.setMatrixAt(n, o.matrix); prm.array.set([r0, r1, a, phase], n * 4); mesh.setColorAt(n++, col.setRGB(rgb[0], rgb[1], rgb[2])); },
    end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; prm.needsUpdate = true; mesh.visible = n > 0; } };
}

/* ---------- 地面から跳ね上がる土くれ ---------- */
function rocks(scene, N) {
  const geo = new THREE.DodecahedronGeometry(1, 0), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const s = .65 + .7 * H(Math.round(p.getX(i) * 37) + Math.round(p.getY(i) * 91) + Math.round(p.getZ(i) * 53)); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s); }
  geo.computeVertexNormals();
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0x2a1c14, roughness: .95, metalness: .04, flatShading: true, emissive: 0x120403 }), N);
  mesh.frustumCulled = false; mesh.count = 0; scene.add(mesh);
  const o = new THREE.Object3D(); let n = 0;
  return { mesh, begin() { n = 0; }, put(x, y, z, s, rx, ry) { if (n >= N || s <= .003) return; o.position.set(x, y, z); o.rotation.set(rx, ry, rx + ry); o.scale.set(s, s * .85, s * .7); o.updateMatrix(); mesh.setMatrixAt(n++, o.matrix); }, end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.visible = n > 0; } };
}

/* ---------- 扇の札と案内（自分の墓地のモンスターだけ。攻撃表示で出すので、向きの切り替えは無い） ---------- */
function panel(R, pick, place, back_) {
  const doc = document, box = doc.createElement('div');
  box.id = 'premature'; box.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:8;perspective:900px;perspective-origin:50% 40%;display:none';
  const css = doc.createElement('style');
  css.textContent = `#premature{user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
#premature button{position:absolute;left:0;top:0;margin:0;padding:0;border:0;background:none;min-height:0;touch-action:none;pointer-events:auto;cursor:pointer;transform-style:preserve-3d}
#premature button:focus-visible{outline:3px solid #fff;outline-offset:2px}
#premature .pad{position:absolute;inset:0;pointer-events:auto;touch-action:none}
#premature .c canvas{display:block;width:100%;height:100%;border-radius:5px;box-shadow:1px 1px 0 #cdbb92,2px 2px 0 #a8966f,3px 3px 0 #7c6d4d,0 10px 22px rgba(0,0,0,.65),0 0 20px rgba(70,110,255,.65)}
#premature .c .cap{position:absolute;left:50%;top:calc(100% + 5px);transform:translateX(-50%);padding:2px 9px 3px;border-radius:9px;background:#2f52a8;color:#fff;font-size:11px;font-weight:800;line-height:1.35;white-space:nowrap}
#premature .say{position:absolute;left:50%;top:54px;transform:translateX(-50%);max-width:94vw;padding:5px 14px 6px;border-radius:12px;background:rgba(24,10,44,.88);border:2px solid #c9b3ff;color:#fff;font-size:15px;font-weight:800;line-height:1.35;white-space:nowrap;box-shadow:0 0 18px rgba(120,70,255,.6);pointer-events:none}
#premature .say i{font-style:normal;font-size:12px;opacity:.8;margin-left:8px}
#premature button.back{left:50%;top:96px;transform:translateX(-50%);padding:6px 16px 7px;min-height:44px;border-radius:12px;background:rgba(24,10,44,.92);border:2px solid #c9b3ff;color:#fff;font-size:14px;font-weight:800;line-height:1.3;white-space:nowrap;box-shadow:0 0 14px rgba(120,70,255,.5)}
#premature .mode{position:absolute;left:0;top:0;transform:translate(-50%,0);white-space:nowrap;padding:2px 12px 3px;border-radius:11px;border:2px solid #ffb45c;background:rgba(52,22,4,.95);color:#fff2e2;font-size:13px;font-weight:800;line-height:1.5;box-shadow:0 0 16px rgba(255,170,80,.55);font-variant-numeric:tabular-nums}
#premature .mode b{font-size:15px;font-weight:900;margin-right:8px}`;
  box.appendChild(css);
  const pad = doc.createElement('div'); pad.className = 'pad'; pad.style.display = 'none'; box.appendChild(pad);
  const say = doc.createElement('div'); say.className = 'say'; say.setAttribute('role', 'status'); box.appendChild(say);
  const cards = R.monsters.map((m, i) => {
    const b = doc.createElement('button'); b.type = 'button'; b.className = 'c';
    b.setAttribute('aria-label', `自分の墓地の${m.def.name}　攻撃力${m.def.atk}　守備力${m.def.def}`);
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

/** ctx.reborn：{ ui, monsters:[{code, owner, def, face}], zones:[{el, col}], stZones:[{el, col}]（自分の空いている魔法・罠ゾーン）, sample（場の札の大きさの要素）, piles, counts, base,
 *  put(zone, monster, false), clear(), live(魔法・罠ゾーンの要素)＝発動した装備札を表で残す, unlive(), lp(数)＝自分のLPの表示 }／cast：{ face, from, to, gy } */
export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene } = st, R = ctx.reborn;
  let ENV = false; const addOrig = scene.add.bind(scene); scene.add = (...os) => { for (const o of os) if (ENV || o.renderOrder < 0) o.traverse(c => (c.layers.enable(3), digi(c.material))); return addOrig(...os); };   // 空・渦・光の粒など背景の層は、普通の絵には描かず、点々の地図（層3）にだけ描く
  const ENVW = fn => (...a) => { ENV = true; try { return fn(...a); } finally { ENV = false; } };
  ctx.renderer.localClippingEnabled = true;
  const board = at3d(ctx.board) || { x: 0, y: 0, w: 5.6, h: 8 };
  const bx = board.x, by = board.y, bh = board.h;
  const back = tex(cardBack());
  const cc = ctx.cast, to = cc ? cc.to : { x: bx, y: by - bh * .28, w: .7 }, kc = to.w / CW;
  const sample = at3d(R.sample.getBoundingClientRect()) || { w: .7 };
  const ZONES = R.zones.map(z => { const at = at3d(z.el.getBoundingClientRect()); return { ...z, at: { ...at, w: Math.min(at.w, sample.w * 1.18), h: Math.min(at.h, sample.w * 1.5) } }; });
  const STZ = (R.stZones || []).map(z => ({ ...z, at: at3d(z.el.getBoundingClientRect()) }));
  const w = sample.w, kz = w / CW, hc = CH * kz, K = w;   // 召喚する札の大きさ＝場の札と同じ。K＝炎・霧の長さの単位
  const gyAt = at3d(R.piles[0].getBoundingClientRect());

  const bg = ENVW(soil)(scene), fog = ENVW(fogLow)(scene, board, K); digi(bg.m.material, SKYK, .3);
  const flame = flames(scene, K, { min: V(bx - board.w * .5 - 2 * K, by - bh * .5 - 1.5 * K, 0), max: V(bx + board.w * .5 + 2 * K, by + bh * .5 + 1.5 * K, 6.8 * K) });
  const lift = shafts(scene, 90, 3.15);
  const motes = ENVW(softMotes)(scene, LIGHT ? 120 : 220, { order: 3.5 }), halo = ENVW(softMotes)(scene, 8, { order: 3.42 });
  const soilRocks = rocks(scene, LIGHT ? 150 : 280);
  const gemMat = new THREE.MeshStandardMaterial({ color: 0x9fb8ff, metalness: .6, roughness: .15, emissive: 0x1a3cd8, emissiveIntensity: .9, flatShading: true });
  Object.assign(gemMat, { blending: THREE.CustomBlending, blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor, blendAlpha: 1 });
  const gems = ZONES.map(() => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), gemMat); m.renderOrder = 3.45; m.visible = false; scene.add(m); return m; });

  // 地面（z=0）より下は切る
  const clip = new THREE.Plane(), cardClip = new THREE.Plane(), CLIP0 = new THREE.Plane(new THREE.Vector3(0, 0, 1), -.004);
  // 溝は選んだマスごとに作ると重いので、中心を原点に作ってマスへ動かす（箱ごと動かす）
  const cut = gouge(scene, V(0, 0, 0), w * 2.5, w * .3, w * 1.15), cutHome = cut.m.position.clone(), cutB = { min: cut.u.bmin.value.clone(), max: cut.u.bmax.value.clone() };
  const rig = new THREE.Group(), glowLamp = new THREE.PointLight(0x3a62ff, 0, w * 8, 1.5), redLamp = new THREE.PointLight(0xff3a14, 0, w * 6, 1.6); rig.add(glowLamp, redLamp); scene.add(rig);

  const make = face => { const holder = new THREE.Group(), card = makeCard(tex(face), back); holder.add(card); scene.add(holder); holder.visible = false; return { holder, card }; };
  const castCard = cc ? make(cc.face) : null;
  const revived = R.monsters.map(m => make(m.face));
  for (const r of revived) for (const m of r.card.children) { m.material.clippingPlanes = [cardClip]; }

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
    if (ui.say.dataset.k !== key) { ui.say.dataset.k = key; ui.say.innerHTML = key === 'a' ? '① 呼び戻すモンスターを選ぶ 1/2<i>800LPを払い、自分の墓地から1体</i>' : key === 'c' ? '② 向きを選ぶ 2/2<i>攻撃 か 守備</i>' : '② 出すマスを選ぶ 2/2<i>札をもう一度タップで選び直し</i>'; }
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
  const A = V(0, 0, 0), B = V(0, 0, 0), AX = V(1, 0, 0), AY = V(0, 1, 0), AZ = V(0, 0, 1), Qx = new THREE.Quaternion(), Qc = new THREE.Quaternion(), cmat = new THREE.Matrix3(), vx = V(0, 0, 0), vy = V(0, 0, 0), vn = V(0, 0, 0);
  const lights = (i, x, y, a) => { bg.u.GL.value[i].set(x - bx, y - by, a, i === 2 ? .22 : .2); fog.u.SG.value[i].set(x, y, a); };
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
    const dim = io(seg(t0, 0, 750)) * (1 - io(seg(t, END - 900, END - 100))); globalThis.__fxAmt = dim;
    const zl = zoneLight(t), pickK = zl.k * zl.a;
    let shake = 0;
    { const parent = bg.m.parent; if (parent) { parent.updateMatrixWorld(); clip.copy(CLIP0).applyMatrix4(parent.matrixWorld); inv.copy(parent.matrixWorld).invert(); fog.u.uW.value.copy(inv); flame.u.uW.value.copy(inv); cut.u.uW.value.copy(inv); } }

    // LP：発動の時に800を払う
    R.lp?.(Math.round(8000 - 800 * io(seg(t, LPT, LPT + 700))));

    lift.begin(clock); motes.begin(); halo.begin(); soilRocks.begin();

    // 発動した札：場に残る装備魔法。モンスターが出る頃、同じ列の魔法・罠ゾーンへ移る
    const eqz = (STZ.find(s => s.col === zone.col) || null);
    const eqAt = eqz ? eqz.at : to;
    const liveOn = t >= FIT ? R.live?.(eqz ? eqz.el : null) : (R.unlive?.(), null);
    if (castCard) {
      const sl = smoother(seg(t, SL0, SL1));
      castCard.holder.visible = t >= 0 && t < END - 20; castCard.holder.scale.set(1, 1, 1);
      castCard.holder.position.set(lerp(to.x, eqAt.x, sl), lerp(to.y, eqAt.y, sl), lerp(.09, .016, smoother(seg(t, FIT, SWAP))) + Math.sin(sl * Math.PI) * .18);
      castCard.card.scale.setScalar(lerp(kc, Math.min(to.w, eqAt.w || to.w) / CW, sl));
      const gone = smoother(seg(t, SWAP, END - 20));
      castCard.card.opacity(1 - gone); castCard.card.children[0].material.opacity = (1 - gone) ** 3;
      if (liveOn) { liveOn.style.visibility = t >= SWAP ? '' : 'hidden'; if (t < END - 20) settle(castCard, liveOn, smoother(seg(t, FIT, SWAP))); }
    }

    // 墓地から紺の炎（メインエフェクト）。選んで流れ出すと静まる
    const gyOn = io(seg(t, GY, GY + 900)) * (1 - .85 * io(seg(t, HOLD + 600, HOLD + 2200))) * (1 - .35 * (t > HOLD + 1 || sel.zone >= 0 ? 1 : pickK));
    const pulse = .88 + .12 * Math.sin(clock * 3.3) * Math.sin(clock * 1.7 + 1);
    const g = gyAt, inw = g ? (Math.sign(bx - g.x) || -1) : -1;
    flame.u.SP.value[0].set(g ? g.x / K : 0, g ? g.y / K : 0, 0, 7);      // 墓地の炎の舌（8本）：盤の内側へ傾けて、左右の端で切れないように収める
    flame.u.SQ.value[0].set(gyOn * pulse, g ? g.w * .4 / K : 1, g ? g.h * 1.35 / K : 1, 1.3);
    flame.u.LN.value[0].set(g ? inw * g.w * .18 / K : 0, 0);      // 札の上に短く立つ（横・上へ広げない）
    flame.u.XE.value.set(-99, 99, 1);
    flame.u.SQ.value[3].set(0, 1, 1, 0); flame.u.SQ.value[4].set(0, 1, 1, 0);
    if (gyOn > .01 && g) {
      lights(0, g.x, g.y, gyOn * pulse * 1.1);
      for (let n = 0; n < 60; n++) { const l = (H(n + 3) + clock * (.22 + H(n + 61) * .5)) % 1, a = H(n + 62) * 6.283 + clock * 1.1 + l * 3, r = g.w * (.08 + H(n + 63) * .4) * (1 - l * .5); motes.put(g.x + Math.cos(a) * r, g.y + Math.sin(a) * r * 1.2, .06 + l * g.h * 1.5, .025 + H(n + 64) * .06, n % 4 ? BLUE : PALE, gyOn * Math.sin(l * Math.PI) * 1.2); }
    } else lights(0, 0, 0, 0);

    // 出現先（自分の空いているモンスターゾーン）：選べるマスが青く光る
    ZONES.forEach((z, i) => {
      gems[i].visible = pickK > .004; if (!gems[i].visible) return;
      const k = pickK, p = .75 + .25 * Math.sin(clock * 4.2 + i * 1.4), ww = z.at.w, bob = Math.sin(clock * 3.1 + i * 1.7) * .09;
      lift.put(B.set(z.at.x, z.at.y, .04), A.set(z.at.x, z.at.y, .9), ww * .5, ww * .62, k * p * .6, NAVY, i * 2.3);
      lift.put(B.set(z.at.x, z.at.y, .04), A.set(z.at.x, z.at.y, 1.5), ww * .3, ww * .4, k * p * .4, BLUE, i * 2.3 + 4);
      gems[i].position.set(z.at.x, z.at.y, 1.15 + bob); gems[i].scale.set(ww * .13, ww * .13, ww * .27 * zl.k); gemMat.blendAlpha = zl.a; gems[i].rotation.set(0, 0, clock * 2 + i);
      halo.put(z.at.x, z.at.y, 1.15 + bob, ww * .5, NAVY, k * .22 * p);
      for (let n = 0; n < 14; n++) { const l = (H(n + i * 31) + clock * (.4 + H(n + 71) * .4)) % 1; motes.put(z.at.x + (H(n + 72 + i) - .5) * ww * .85, z.at.y + (H(n + 73 + i) - .5) * z.at.h * .8, .06 + l * 1.4, .026 + H(n + 74) * .04, BLUE, k * Math.sin(l * Math.PI)); }
    });

    // 墓地の紺の炎が、選んだマスへ流れ込む（炎の粒が弧をえがいて飛ぶ）
    const flow = seg(t, STREAM, CUT1 + 100);
    if (flow > 0 && flow < 1 && g) for (let n = 0; n < 70; n++) {
      const l = seg(flow * 1.6 - H(n + 81) * .6, 0, 1); if (l <= 0 || l >= 1) continue;
      const e = io(l), fx_ = lerp(g.x, zx + (H(n + 82) - .5) * w * .5, e), fy_ = lerp(g.y, zy + (H(n + 83) - .5) * hc * .3, e), fz_ = .15 + Math.sin(e * Math.PI) * (1.2 + H(n + 84) * 1.4) * w + (1 - e) * .0;
      motes.put(fx_, fy_, fz_, .03 + H(n + 85) * .06, n % 3 ? NAVY : PALE, Math.sin(l * Math.PI) * 1.1);
    }

    if (flow > .02 && flow < 1 && g) for (let b = 0; b < 3; b++) {   // 流れる炎の尾：弧をえがいて飛ぶ炎の頭から、細くなりながら尾を引く帯（立体）
      const eh = io(Math.min(1, Math.max(0, flow * 1.25 - b * .07))), off = (b - 1) * w * .12, al = seg(flow, .02, .12) * (1 - seg(flow, .78, 1)), P = (e, o) => B.set(lerp(g.x, zx, e) + o * (1 - e), lerp(g.y, zy, e) + o * .5 * (1 - e), .12 + Math.sin(e * Math.PI) * (.8 + b * .2) * w);
      let prev = P(eh, off).clone();
      for (let j = 1; j <= 9; j++) { const cur = P(Math.max(0, eh - j * .045), off).clone(), f = 1 - j / 10; lift.put(prev, cur, w * (.025 + .065 * f), w * (.015 + .065 * (1 - (j - 1) / 10)), al * f * 1.4, b === 1 ? BLUE : NAVY, b * 3.1 + j); prev = cur; }
    }

    // 赤い×印（サブオブジェクト）：地面に2本の溝が刻まれ、画面が揺れる
    const k1 = out(seg(t, CUT1, CUT1 + 240)), k2 = out(seg(t, CUT2, CUT2 + 240)), crossOn = seg(t, CUT1, CUT1 + 30) * (1 - seg(t, END - 800, END - 150));
    cut.m.position.set(zx + cutHome.x, zy + cutHome.y, cutHome.z); cut.u.C.value.set(zx, zy); cut.u.bmin.value.set(zx + cutB.min.x, zy + cutB.min.y, cutB.min.z); cut.u.bmax.value.set(zx + cutB.max.x, zy + cutB.max.y, cutB.max.z);
    cut.u.time.value = clock; cut.u.k1.value = k1; cut.u.k2.value = k2; cut.u.vis.value = crossOn;
    cut.u.heat.value = (1 - .55 * seg(t, UP, LAY + 500)) * (.88 + .12 * Math.sin(clock * 5)) * (.55 + .45 * Math.min(1, 1.2 - seg(t, CUT1, CUT1 + 1600) * .6)) + (t >= CUT1 && t < CUT1 + 260 ? .4 * (1 - seg(t, CUT1, CUT1 + 260)) : 0) + (t >= CUT2 && t < CUT2 + 260 ? .4 * (1 - seg(t, CUT2, CUT2 + 260)) : 0);
    cut.m.visible = crossOn > .004 && k1 > .002;
    const hit1 = t >= CUT1 ? Math.exp(-(t - CUT1) / 160) : 0, hit2 = t >= CUT2 ? Math.exp(-(t - CUT2) / 160) : 0;
    lights(2, zx, zy, crossOn * ((.45 + .35 * Math.sin(clock * 4)) * (1 - .5 * seg(t, UP, LAY + 500)) + (hit1 + hit2) * .5));
    if (t >= CUT1 && t < CUT1 + 2200) {
      for (let a = 0; a < 2; a++) for (let n = 0; n < 40; n++) {   // 刻まれる溝から土が跳ね、火の粉が舞う
        const t0 = a ? CUT2 : CUT1, age = Math.max(0, (t - t0) / 1000); if (age <= 0 || age > 1.2) continue;
        const dir = a ? [.7071, -.7071] : [.7071, .7071], pos = (H(n * 3 + a * 41) * 2 - 1) * w * 1.7, sd_ = n * 7 + a * 53;
        const ox = dir[0] * pos, oy = dir[1] * pos, vx_ = (H(sd_) - .5) * w * 1.6, vy_ = (H(sd_ + 1) - .5) * w * 1.6, vz_ = w * (1.3 + H(sd_ + 2) * 2.2), z_ = vz_ * age - w * 3.4 * age * age;
        if (z_ < 0) continue;
        soilRocks.put(zx + ox + vx_ * age, zy + oy + vy_ * age, .01 + z_, w * (.025 + H(sd_ + 3) ** 2 * .09) * (1 - seg(age, .7, 1.2)), sd_ + age * 4, sd_ * 1.7);
      }
      for (let n = 0; n < 40; n++) {
        const l = (H(n + 301) + clock * (.5 + H(n + 302) * .5)) % 1, arm = n % 2, dir = arm ? [.7071, -.7071] : [.7071, .7071], pos = (H(n + 303) * 2 - 1) * w * 1.7 * (arm ? k2 : k1);
        motes.put(zx + dir[0] * pos + Math.sin(clock * 2 + n) * .05, zy + dir[1] * pos, .04 + l * w * 1.8, .014 + H(n + 304) * .03, EMBER, crossOn * Math.sin(l * Math.PI) * .9 * (1 - seg(t, UP, END - 600)));
      }
    }
    shake = Math.max(shake, t > CUT1 && t < CUT1 + 500 ? .03 * Math.exp(-(t - CUT1) / 180) * (1 + .3 * Math.sin(t / 17)) : 0, t > CUT2 && t < CUT2 + 700 ? .04 * Math.exp(-(t - CUT2) / 220) * (1 + .3 * Math.sin(t / 19)) : 0);
    if (t > RISE && t < UP) shake = Math.max(shake, .008 * Math.sin(seg(t, RISE, UP) * Math.PI));

    // 選んだマスで炎の柱が噴き上がる
    const eruptOn = io(seg(t, CUT1, CUT1 + 320)) * (1 - io(seg(t, RISE + 200, RISE + 1300)));
    flame.u.SP.value[1].set(zx / K, zy / K, 0, 5);
    flame.u.SQ.value[1].set(eruptOn * (.85 + .2 * Math.sin(clock * 9)), w * .75 / K, hc * 1.25 / K, 4.1);   // 割れ目から漏れる炎：中心に固まらず、割れ目の上に散らす
    lights(1, zx, zy, eruptOn * .95);

    // モンスターカード：相手側の向き（こちらへ裏を向けて）で、地面から生えてくる。向き直って寝る
    const monAt = mon.holder;
    for (const r of revived) { r.holder.visible = false; r.holder.scale.set(1, 1, 1); }
    let cladOn = 0;
    // 盤の札：入れ替えの少し前に見えない状態で置いて位置を測り、SWAP から見せる
    let onBoard = null;
    if (t >= FIT) { R.put(ZONES[pickNow.zone], R.monsters[pickNow.card], false); onBoard = R.sample.getRootNode().querySelector('[data-uid="99003"]'); if (onBoard) onBoard.style.visibility = t >= SWAP ? '' : 'hidden'; }
    else R.clear();
    if (t >= RISE && t < END - 20) {
      const up = seg(t, RISE, UP), standZ = hc * .5 + .03;
      // 生え方：ぐっ、ぐっ、と3回に分けて押し上がる
      const upE = .36 * smoother(seg(up, 0, .3)) + .3 * smoother(seg(up, .36, .62)) + .34 * smoother(seg(up, .68, 1));
      const strain = up > 0 && up < 1 ? Math.max(0, Math.sin(seg(up, 0, .3) * Math.PI), Math.sin(seg(up, .36, .62) * Math.PI), Math.sin(seg(up, .68, 1) * Math.PI)) : 0;
      const turn = smoother(seg(t, TURN, LAY + 100)), fall = smoother(seg(t, LAY - 100, FIT));
      let z = lerp(-hc * .52, standZ, upE) + Math.sin(turn * Math.PI * .5) * w * .45 + Math.sin(clock * 2.3) * .012 * seg(up, .9, 1) * (1 - turn);
      z = lerp(z, .09, fall);
      z = lerp(z, .016, smoother(seg(t, FIT, SWAP)));
      monAt.visible = true;
      monAt.position.set(zx + Math.sin(t / 24) * w * .02 * strain, zy, z);
      monAt.quaternion.setFromAxisAngle(AZ, (R.foe ? 0 : Math.PI * (1 - turn)) + Math.sin(t / 90) * .05 * strain).multiply(Qx.setFromAxisAngle(AX, Math.PI / 2 * (1 - fall) + Math.sin(t / 130) * .045 * strain));
      mon.card.scale.setScalar(kz);
      const gone = smoother(seg(t, SWAP, END - 20));
      mon.card.opacity(1 - gone); mon.card.children[0].material.opacity = (1 - gone) ** 3;
      if (onBoard) settle(mon, onBoard, smoother(seg(t, FIT, SWAP)));
      cardClip.copy(clip); if (t > TURN + 250) cardClip.constant += 1;   // 生えた後は地面で切らない
      const eerie = (1 - seg(t, TURN, LAY)) * upE, [, face, rear] = mon.card.children;
      face.material.color.setRGB(1, 1, 1); rear.material.color.setRGB(1 + eerie * .1, 1 + eerie * .2, 1 + eerie * .6);
      // 紺の炎をまとう（メインオブジェクトエフェクト）：札の向き・位置のまま、縁から炎が立つ
      cladOn = io(seg(t, RISE, RISE + 700)) * (1 - io(seg(t, LAY, FIT + 250))) * (1 - gone);
      monAt.updateMatrixWorld(true);
      vx.set(1, 0, 0).applyQuaternion(monAt.quaternion); vy.set(0, 1, 0).applyQuaternion(monAt.quaternion); vn.set(0, 0, 1).applyQuaternion(monAt.quaternion);
      cmat.set(vx.x, vx.y, vx.z, vy.x, vy.y, vy.z, vn.x, vn.y, vn.z); flame.u.CM.value.copy(cmat);
      const cz_ = monAt.position.z;
      flame.u.SP.value[2].set(monAt.position.x / K, monAt.position.y / K, cz_ / K, 1);
      flame.u.SQ.value[2].set(cladOn * (.85 + .15 * Math.sin(clock * 8)), CW * .5 * kz / K, CH * .5 * kz / K, 7.7);
      lights(3, monAt.position.x, monAt.position.y, cladOn * 1.4);
      // 生えぎわ：土と火の粉
      const edge = (1 - seg(t, UP - 150, UP + 450)) * Math.min(1, up * 6);
      if (t < UP + 900) for (let n = 0; n < 70; n++) {   // 地面を突き破る：土の塊が盛り上がって弾け飛ぶ
        const age = Math.max(0, (t - RISE - H(n + 401) * 500) / 1000); if (age <= 0 || age > 1.6) continue;
        const a = H(n + 402) * 6.283, v = w * (.5 + H(n + 403) * 1.1), z_ = w * (1.4 + H(n + 404) * 2.2) * age - w * 3.2 * age * age, r0 = w * (.25 + H(n + 405) * .5);
        soilRocks.put(zx + Math.cos(a) * (r0 + v * age * .6), zy + Math.sin(a) * (r0 * .8 + v * age * .45), Math.max(.01, z_), w * (.03 + H(n + 406) ** 2 * .1) * (1 - seg(age, 1.1, 1.6)), n + age * 5, n * 1.7);
      }
      if (edge > .01) {
        for (let n = 0; n < 34; n++) { const side = n % 2 ? 1 : -1, ux = H(n + 231) - .5, hop = Math.max(0, Math.sin(t / (55 + H(n + 232) * 45) + n)) * strain; soilRocks.put(zx + ux * w * 1.25, zy + side * w * (.09 + H(n + 233) * .2), .015 + hop * w * .2, w * (.016 + H(n + 234) ** 2 * .06) * edge, n + hop * 2, n * 1.7); }
      }
      for (let n = 0; n < 26; n++) { const l = (H(n + 241) + clock * (.5 + H(n + 242) * .5)) % 1; motes.put(zx + (H(n + 243) - .5) * w * .8, zy + (H(n + 244) - .5) * hc * .7, .08 + l * hc * 1.3, .018 + H(n + 245) * .03, n % 3 ? BLUE : PALE, cladOn * Math.sin(l * Math.PI) * .8); }
    } else { flame.u.SQ.value[2].set(0, 1, 1, 0); lights(3, 0, 0, 0); }
    glowLamp.intensity = Math.max(cladOn, eruptOn) * (1.2 + .3 * Math.sin(clock * 5)) * w * w * 2.2; glowLamp.position.set(zx, zy - hc * .25, w * .9);
    redLamp.intensity = crossOn * (1 - .55 * seg(t, UP, LAY + 500)) * (1.2 + 2.2 * (hit1 + hit2)) * w * w * 2.2; redLamp.position.set(zx, zy - hc * .12, w * .5);

    // 背景（暗い土）と机の面の霧：始めから終わりまで（必須22）
    const fogK = io(seg(t, 80, 900)) * (1 - io(seg(t, END - 900, END - 100)));
    bg.u.alpha.value = .97 * dim; bg.u.time.value = clock; bg.m.visible = dim > .002; bg.m.position.set(bx, by, 0);
    fog.u.time.value = clock; fog.u.k.value = fogK; fog.m.visible = fogK > .01;
    flame.u.time.value = clock; flame.u.vis.value = dim > .01 ? 1 : 0;
    flame.m.visible = flame.u.SQ.value.some(q => q.x > .004);

    lift.end(); motes.end(); halo.end(); soilRocks.end();

    // 墓地の枚数：選んだ札が出ると自分の墓地が1減る（この札は場に残る）
    const n0 = R.counts[0], left = String(R.base[0] - (t > HOLD + 1 ? 1 : 0)); if (n0 && n0.textContent !== left) n0.textContent = left;   // 同じ数は書き直さない（書くたびに卓の並べ直しが走る）
    drawPanel(t, pickNow, clock);
    st.render(shake);
  };

  st.render(0);
  const layout = (W_, H_, buf) => st.layout(W_, H_, buf);
  return {
    end: END - (SKIP ? SKW : 0), hold: HUMAN ? H0 : SKIP ? 0 : HOLD, layout, draw,
    low: [bg.m, fog.m, cut.m],
    light: t0 => { const t = tb(t0), dim = io(seg(t0, 0, 750)), show = io(seg(t, RISE, UP)), done = io(seg(t, END - 900, END - 100)), pick = seg(t, HOLD - 600, HOLD) * (1 - seg(t, CUT1, CUT1 + 600)); return 1 - dim * (.72 - .2 * pick - .2 * show) * (1 - done); },
    chosen: () => sel.zone >= 0,
    times: { GY, FAN, HOLD, CUT1, CUT2, RISE, UP, TURN, LAY, FIT, SWAP, END },
    listen(f) { onUi = f; },
    reset() { pendZone = -1; defDone = false; chMode = ''; ch.clear(); sel.card = -1; sel.zone = -1; lamp = { from: 0, on: 0, at: 0 }; waitFrom = 0; idle = 0; ui.say.dataset.k = ''; ui.mode.dataset.k = ''; measured = null; R.lp?.(8000); },
    close() { removeEventListener('pointerdown', onPress3d, true); ch.clear(); ui.box.style.display = 'none'; },
    result: () => R.monsters[defaults().card],
    warm: [300, 900, 2000, HOLD, CUT1 + 100, CUT2 + 400, RISE + 700, UP + 300, LAY + 300],
    cues: [], breaks: [], arrive: [],
  };
}
