// 融合（段階①アニメーション。効果音・BGMと最初の点検は後）。傾く卓の見本 lab-45.html?card=fusion で使う。
// 効果：自分のフィールドのモンスター2体を素材にして、融合モンスターをEXから特殊召喚する（今回の見本：→ 超魔導剣士－ブラック・パラディン）
// 流れ：発動 → 画面全体が暗くなる（禍々しい） → 素材にできるフィールドのモンスターが暗い中で浮き上がる
//      → 素材2体（1回目のタップで大きく、2回目で確定。選び直せる）と、融合モンスターを出す場所を選ぶ
//      → 選んだ場所を中心に、黒・灰・銀・白の雲の渦（中心が穴・白い雷つき）がゆっくり回り始め、素材は渦へ吸い込まれて消える
//      → 渦が青と赤の炎（半分ずつ混ざる）に変わり急に回り始める → 融合モンスターが空から選んだ場所へ叩きつけられ、着地の衝撃（揺れ・柔らかい光と煙）と同時に世界が明るくなる（0.9秒）
// 6素材：メイン背景＝暗くなった禍々しい世界（暗転→召喚の着地と同時に明転）／背景エフェクト＝黒・灰・銀・白の体積の雲・霧（必須22）＋白い雷
//       ／メインオブジェクト＝素材のフィールドのモンスター（浮く）・融合モンスターの札／メインオブジェクトエフェクト＝融合モンスターの叩きつけ（光の尾・着地の衝撃）
//       ／サブオブジェクト＝選べる札の浮き上がり・選んだ場所の目印／メインエフェクト＝選んだ場所を中心に回る雲の渦（灰色の雷雲→青と赤の炎の渦）
// 座標は卓と同じ（x＝右、y＝相手側、z＝卓から上）。魔法陣・輪・尖った破片は使わない。
// 必須事項13：雲・炎・雷・衝撃は視線に沿って濃さを積む体積（平らな絵・円・筋・オーブにしない）
import { THREE, LIGHT } from './lab-3d.js';
import { seg, io, out, inn, lerp } from './lab-common.js';
import { begin, stage, tex, makeCard, CW, CH, cardBack, at3d, V } from './lab-momo.js?v=20261205230933';
import { softMotes } from './lab-soft.js?v=20261205230933';
import { bolts, stroke } from './lab-bolt45.js';
import { fogLow } from './lab-dealing45.js?v=20261212205000';   // 暗黒界の取引の雲（3層・うねり・縁のちぎれ・影・目の深さ）をそのまま使う。雷だけ白にする
const STAY = () => !!globalThis.__fx3d?.stay; // 見本だけ：墓地（除外）の置き場へ運ぶ所を止める（共通の墓地の演出 lab-grave45.js に置きかえる・12-14）

const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };
const N3 = `float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
const VERT_WP = 'varying vec3 wp; void main(){ vec4 w = modelMatrix * vec4(position, 1.); wp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
const LC0 = [.25, .5, 1.2], LC1 = [1.1, .28, .12];   // 素材の光：青・赤（渦が青と赤の炎に変わる）
const BLU = [.08, .3, 1.1], RED = [1.1, .16, .04], CLD = [.2, .22, .32];   // 霧と床に映る渦の光：青・赤・雲（灰銀）

// 時刻（ms）。0＝発動モーションの後。HOLD で止まって素材と場所を選ぶのを待つ
const DIM1 = 750, RISE0 = 450, RISE1 = 1250, HOLD = 1700;
const V0 = HOLD + 300, V1 = HOLD + 2000;                    // 雲の渦が開く
const LT0 = HOLD + 1000;                                     // 白い雷が走り始める
const S0 = HOLD + 1700, SUCK = 1500, SOFF = 260, S1 = S0 + SUCK + SOFF;   // 素材が渦に吸い込まれる
const T0 = HOLD + 3000, T1 = HOLD + 4000;                   // 雲 → 青と赤の炎。急に回り出す
const DROP0 = HOLD + 4700, LAND = HOLD + 5250;              // 融合モンスターが空から落ちる → 着地（同時に明転）
const CAST = LAND + 600, END = LAND + 1900;

/* ---------- メイン背景：暗くなった禍々しい世界。遠くへ向かって黒くなり、渦の光・雷が床にも映る ---------- */
function floor(scene, K, c, R) {
  const u = { alpha: { value: 0 }, time: { value: 0 }, SP: { value: new THREE.Vector3() }, VC: { value: new THREE.Vector4(c.x, c.y, R, 0) }, LS: { value: [0, 1].map(() => new THREE.Vector4()) }, LC: { value: [LC0, LC1].map(a => new THREE.Vector3(...a)) },
    GA: { value: new THREE.Vector3() }, GB: { value: new THREE.Vector3() }, BL: { value: new THREE.Vector4() } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(34, 46), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vq; void main(){ vq = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, -1.1, 1.); }',
    fragmentShader: `varying vec2 vq; uniform float alpha, time; uniform vec3 SP, LC[2], GA, GB; uniform vec4 VC, LS[2], BL; ${N3}
      void main(){
        float n = n3(vec3(vq * .22, 1.)) * .55 + n3(vec3(vq * .6 + 3., 2.)) * .3 + n3(vec3(vq * 1.7, 3. + time * .03)) * .15;
        vec3 col = mix(vec3(.004, .004, .012), vec3(.03, .03, .07), smoothstep(.25, .85, n));
        float d = length(vq - VC.xy) / VC.z, op = VC.w;
        col += GA * exp(-d * d * 1.6) * op * .5;                                                    // 渦の光が床を照らす（雲は灰銀、炎は青）
        col += GB * exp(-pow((d - 1.2) / .5, 2.)) * op * .42 * (.6 + .4 * n3(vec3(vq * 1.2, time * .4)));   // 外の赤い炎の光
        for (int j = 0; j < 2; j++) { vec2 dv = vq - LS[j].xy; col += LC[j] * LS[j].w * exp(-dot(dv, dv) / (VC.z * VC.z * .3)) * 1.3; }   // 素材の光・着地の光
        { vec2 dv = vq - BL.xy; col += vec3(.7, .78, 1.1) * BL.w * exp(-dot(dv, dv) / (VC.z * VC.z * .9)) * .7; }   // 雷の白い光
        col *= 1. - smoothstep(5., 17., length(vq)) * .9;
        float edge = length(vq - SP.xy) + (n3(vec3(vq * .5, 2.)) - .5) * 4.;
        float reveal = 1. - smoothstep(SP.z - 5., SP.z, edge);
        col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .003;
        gl_FragColor = vec4(max(col, 0.), alpha * reveal); }` }));
  m.renderOrder = -3; m.frustumCulled = false; scene.add(m);
  return { m, u };
}

/* ---------- 背景エフェクト：机の面の体積の霧（必須22）。黒・灰・銀・白の雲が低くたなびき、渦のそばでは渦に引かれて回る。渦の光・雷が霧に映る ---------- */
const LAYERS = {
  far: { h: 1.0, sc: '2.4,2.4,.9', spd: .035, thr: '.34,.66', fall: 2.4, dens: 2.8, lo: '.012,.014,.04', hi: '.12,.14,.25', amax: .85, seed: 3 },
  mid: { h: 1.5, sc: '1.7,1.7,.8', spd: .05, thr: '.4,.72', fall: 1.9, dens: 2.2, lo: '.03,.04,.1', hi: '.22,.25,.38', amax: .55, seed: 11 },
  front: { h: 2.3, sc: '1.5,1.5,.7', spd: .06, thr: '.5,.8', fall: 1.7, dens: 1.2, lo: '.2,.22,.32', hi: '.36,.4,.54', amax: .16, seed: 23 },
};
function fogBox(scene, board, K, kind, order) {
  const Ly = LAYERS[kind], Hf = Ly.h * K, bmin = new THREE.Vector3(board.x - board.w * .62, board.y - board.h * 1.1, .02), bmax = new THREE.Vector3(board.x + board.w * .62, board.y + board.h * .52, .02 + Hf);
  const u = { uW: { value: new THREE.Matrix4() }, time: { value: 0 }, k: { value: 0 }, bmin: { value: bmin }, bmax: { value: bmax }, K: { value: K }, SP: { value: new THREE.Vector3() }, VC: { value: new THREE.Vector4(0, 0, 1, 0) }, spin: { value: 0 },
    LS: { value: [0, 1].map(() => new THREE.Vector4()) }, LC: { value: [LC0, LC1].map(a => new THREE.Vector3(...a)) }, GA: { value: new THREE.Vector3() }, GB: { value: new THREE.Vector3() }, BL: { value: new THREE.Vector4() } };
  const STEPS = LIGHT ? 7 : kind === 'front' ? 8 : 10;
  const m = new THREE.Mesh(new THREE.BoxGeometry(bmax.x - bmin.x, bmax.y - bmin.y, Hf), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, side: THREE.FrontSide,
    vertexShader: VERT_WP,
    fragmentShader: `varying vec3 wp; uniform mat4 uW; uniform vec3 bmin, bmax, SP, LC[2], GA, GB; uniform vec4 VC, LS[2], BL; uniform float time, k, K, spin; ${N3}
      float dens(vec3 p){
        vec2 vv = p.xy - VC.xy; float vr = length(vv) / K, R0 = VC.z / K, op = VC.w;
        { float an = spin * op * exp(-vr * vr * .03) * (.4 + 2. / (vr * .8 + .7)), c = cos(an), s = sin(an); p.xy = VC.xy + mat2(c, -s, s, c) * vv; }   // 渦に引かれて回る（内側ほど速い）
        vec3 q = (p - bmin) / (bmax - bmin); float hg = q.z / mix(1., .3, op * (1. - smoothstep(R0 * 1., R0 * 2.6, vr)));
        vec3 s = p / (K * vec3(${Ly.sc})), w = vec3(time * ${Ly.spd}, -time * ${Ly.spd * .45}, time * .012);
        s += (vec3(n3(s * .55 + 3.1 + w), n3(s * .55 + 9.7 - w), n3(s * .4 + 5.3)) - .5) * 1.1;
        float n = n3(s + w + ${Ly.seed.toFixed(1)}) * .5 + n3(s * 2.1 - w * 1.4 + 7.3) * .3 + n3(s * 4.3 + w * .6 + 2.1) * .13;
        float fine = n3(s * 9.1 - w * 2.5 + 5.7) * .6 + n3(s * 17.3 + w * 1.3 + 1.3) * .4;
        float shape = smoothstep(${Ly.thr.split(',')[0]}, ${Ly.thr.split(',')[1]}, n + (fine - .5) * .09);
        float vert = exp(-hg * ${Ly.fall.toFixed(1)}) * (1. - smoothstep(.72, 1., hg)) * (.3 + .7 * smoothstep(.0, .1, hg));
        float edge = smoothstep(.0, 1.3 * K, min(min(p.x - bmin.x, bmax.x - p.x), min(p.y - bmin.y, bmax.y - p.y)));
        float rv = 1. - smoothstep(SP.z - 3. * K, SP.z, length(p.xy - SP.xy) + (n3(p / K * .4) - .5) * 3. * K);
        float hole = mix(1., smoothstep(R0 * .9, R0 * 1.5, vr) * .96 + .04, op);       // 渦の真上は霧を薄く（渦が見えるように）
        float ring = 1. + op * 1.1 * exp(-pow((vr - R0 * 1.55) / (R0 * .7), 2.));     // 渦のまわりに雲が集まる
        return shape * vert * edge * rv * hole * ring;
      }
      void main(){
        vec3 ro = (uW * vec4(cameraPosition, 1.)).xyz; vec3 rd = normalize((uW * vec4(wp, 1.)).xyz - ro);
        vec3 inv = 1. / rd, t0 = (bmin - ro) * inv, t1 = (bmax - ro) * inv, tmin = min(t0, t1), tmax = max(t0, t1);
        float ta = max(max(tmin.x, tmin.y), max(tmin.z, 0.)), tb = min(min(tmax.x, tmax.y), tmax.z);
        if (tb <= ta) discard;
        float dt = (tb - ta) / float(${STEPS}), tt = ta + dt * (.2 + .6 * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453));
        vec3 acc = vec3(0.); float A = 0.;
        for (int i = 0; i < ${STEPS}; i++) {
          vec3 p = ro + rd * tt; float d = dens(p);
          if (d > .005) {
            float hg = clamp((p.z - bmin.z) / (bmax.z - bmin.z), 0., 1.);
            vec3 col = mix(vec3(${Ly.lo}), vec3(${Ly.hi}), smoothstep(.1, .95, hg) * (.55 + .45 * d));                    // 下は暗く、上ほど銀・白
            float wisp = n3(vec3(p.xy / (K * 1.3) + vec2(time * .14, -time * .06), p.z / K * 2.)); col += vec3(.55, .6, .75) * smoothstep(.55, .85, wisp) * (.2 + .8 * hg) * .5;   // 流れる白い筋
            vec2 vv = p.xy - VC.xy; float vr = length(vv) / (VC.z + 1e-3), op = VC.w;
            col += GA * op * exp(-vr * vr * 1.3) * (.6 + .4 * (1. - hg)) * .16;                                          // 渦の光が霧に映る
            col += GB * op * exp(-pow((vr - 1.45) / .45, 2.)) * (.5 + .5 * (1. - hg)) * .2;                              // 外の赤い炎の光
            for (int j = 0; j < 2; j++) { vec3 dd = (p - vec3(LS[j].xy, K * .6)) / K; col += LC[j] * LS[j].w * exp(-dot(dd, dd) * .32) * 3.6 * (.6 + .4 * hg); }   // 素材の光・着地の光
            { vec3 dd = (p - BL.xyz) / K; col += vec3(.85, .92, 1.3) * BL.w * exp(-dot(dd, dd) * .14) * 2.2; }          // 雷の白い光
            float a = 1. - exp(-d * ${Ly.dens.toFixed(1)} * dt / K); col *= 1. - .4 * A;
            acc += (1. - A) * a * col; A += (1. - A) * a;
          }
          tt += dt;
        }
        if (A < .004) discard;
        vec3 pe = ro + rd * ta; float fe = smoothstep(.0, 1.5 * K, min(min(pe.x - bmin.x, bmax.x - pe.x), min(pe.y - bmin.y, bmax.y - pe.y)));
        gl_FragColor = vec4(acc / A, smoothstep(.1, .75, A) * ${Ly.amax.toFixed(2)} * k * fe);
      }`.replaceAll('${STEPS}', String(STEPS)) }));
  m.position.set(board.x, (bmin.y + bmax.y) / 2, .02 + Hf / 2); m.renderOrder = order; m.frustumCulled = false; m.visible = false; scene.add(m);
  return { m, u };
}

/* ---------- メインエフェクト：渦。盤面に水平な漏斗の体積。雲のとき＝黒・灰・銀・白の厚い雲が中心の穴へ巻き込まれる。炎のとき＝青と赤の炎が半分ずつ混ざり、外に炎の舌が立ちのぼる ---------- */
function vortex(scene, c, R, order, flame) {
  const DEP = .1, zlo = flame ? -R * .12 : -R * .5, zhi = flame ? R * .95 : R * .5;
  const bmin = new THREE.Vector3(c.x - R * 1.9, c.y - R * 1.9, zlo), bmax = new THREE.Vector3(c.x + R * 1.9, c.y + R * 1.9, zhi);
  const u = { uW: { value: new THREE.Matrix4() }, time: { value: 0 }, k: { value: 0 }, bmin: { value: bmin }, bmax: { value: bmax }, VC: { value: new THREE.Vector4(c.x, c.y, R, 0) }, FL: { value: 0 }, CL: { value: 1 }, IG: { value: 0 }, ROT: { value: 0 }, K: { value: R / 1.9 },
    LS: { value: [0, 1].map(() => new THREE.Vector4()) }, LC: { value: [LC0, LC1].map(a => new THREE.Vector3(...a)) } };
  const STEPS = LIGHT ? 20 : flame ? 44 : 44;
  const m = new THREE.Mesh(new THREE.BoxGeometry(R * 3.8, R * 3.8, zhi - zlo), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, side: THREE.FrontSide,
    vertexShader: VERT_WP,
    fragmentShader: `varying vec3 wp; uniform mat4 uW; uniform vec3 bmin, bmax, LC[2]; uniform vec4 VC, LS[2]; uniform float time, k, FL, K, CL, ROT, IG; ${N3}
      vec3 gCol;
      ${flame ? `
      // 外周の炎の舌：渦のふちに沿って何本も並ぶ細い炎。根元は太く先は尖り、1本ごとに揺らぎと長さが違う。青い炎と赤い炎が半分ずつ混ざり、渦と同じ向きにまわる
      float dens(vec3 p){
        vec2 v = p.xy - VC.xy; float R = VC.z, r = length(v) / R, a = atan(v.y, v.x), op = VC.w;
        if (op < .01 || r < .8 || r > 1.6) return 0.;
        float hz = max(p.z, 0.) / R, tw = hz * .55, N = 30., d = 0., core = 0.;
        float ang = a + tw - ROT * .8; float u0 = (ang / 6.2832 + .5) * N;
        for (int j = -1; j <= 1; j++) {
          float idx = floor(u0) + float(j), sdx = mod(idx, N), h1 = fract(sin(sdx * 12.9898) * 43758.5453), h2 = fract(sin(sdx * 78.233 + 3.) * 43758.5453), h3 = fract(sin(sdx * 39.346 + 7.) * 43758.5453);
          float Hi = R * (.26 + .4 * h1) * op, hh = p.z / max(Hi, .001);
          if (hh < -.1 || hh > 1.05) continue;
          float ab = ((idx + .5 + (h3 - .5) * .6) / N - .5) * 6.2832 - tw + ROT * .8, rb = 1.1 + (h2 - .5) * .14;
          vec2 base = vec2(cos(ab), sin(ab)) * rb * R;
          float sw = sin(time * (1.7 + h2 * 2.4) + sdx * 1.9 + hh * 4.5) * .1 + (n3(vec3(hh * 3. - time * 1.3, sdx, 1.)) - .5) * .3;
          vec2 tg = vec2(-sin(ab), cos(ab));
          vec2 off = base + tg * sw * R * (.3 + hh) * 1.1 - normalize(base) * hh * hh * R * .1;   // 先は渦の内側へ傾く
          float w0 = R * (.11 + .05 * h2), tip = pow(max(1. - hh, 0.), .75), wd = w0 * tip * (.55 + .45 * smoothstep(0., .2, hh));
          float rag = n3(vec3((v - off) * 2.4 / R, hh * 3. - time * 3. + sdx * 3.)); wd *= .8 + .4 * rag;
          float rr = length(v - off);
          float dd = smoothstep(wd, wd * .25, rr) * smoothstep(-.06, .06, hh) * (.85 + .3 * n3(vec3(v * 2. / R, hh * 3. - time * 3.2 + sdx * 2.)));
          d += dd; core = max(core, smoothstep(wd * .5, 0., rr) * pow(max(1. - hh, 0.), 1.1));
        }
        d = clamp(d, 0., 1.4) * op;
        float mq = smoothstep(.3, .7, .5 + .5 * sin(ang * 1. + (n3(vec3(p.xy / R * 1.2, time * .3)) - .5) * 2.2));   // 青と赤が半分ずつ、境目は混ざる
        vec3 outer = mix(mix(vec3(.04, .22, .95), vec3(.15, .6, 1.5), clamp(d * .8, 0., 1.)), mix(vec3(.75, .1, .02), vec3(1.5, .45, .1), clamp(d * .8, 0., 1.)), mq);
        vec3 inner = mix(vec3(.75, 1.05, 1.7), vec3(1.7, 1.15, .6), mq);
        gCol = mix(outer, inner, clamp(core * 1.2, 0., 1.));
        return d * 1.3;
      }` : `
      float dens(vec3 p){
        vec2 v = p.xy - VC.xy; float R = VC.z, r = length(v) / R, a = atan(v.y, v.x), op = VC.w;
        float tw = a + 4. / (r + .35) - ROT;                                                  // 外から中心へ巻く腕
        float fm = smoothstep(0., .3, IG * 2.1 - r * 1.15 + (n3(vec3(cos(a) * 1.5, sin(a) * 1.5, time * .5 + r * 2.)) - .5) * .4); float CL = 1. - fm;   // 雲が中心から炎に変わっていく（同じ腕のまま）
        float flk = (n3(vec3(cos(tw) * 2.6, sin(tw) * 2.6, r * 3.5 + time * 1.7)) - .5) + (n3(vec3(cos(tw) * 6., sin(tw) * 6., r * 7. + time * 3.2)) - .5) * .5;   // 炎の揺らめき（腕に沿って中心へ流れる舌）
        float surf = -${DEP} * R * exp(-r * r * 2.) * op;                                    // 漏斗の面：中心ほど深く落ちこむ
        float dz = (p.z - surf) / (R * mix(.075, .4, CL));   // 炎の渦は盤にぺたっと平たく（斜めから見ても腕がぶれない薄さ）                                   // 雲は厚く、炎は薄く
        float lim = 1. + (n3(vec3(cos(a) * 2., sin(a) * 2., time * .3)) - .5) * .12;         // ふちはなめらかに波うつ
        float arm = .5 + .5 * sin(tw * 2. + (n3(vec3(cos(tw), sin(tw), r * 1.2 - time * .2)) - .5) * 2.6 + flk * (1. - CL) * 4.2);
        vec3 sq = vec3(cos(tw) * 5.5, sin(tw) * 5.5, r * 1.6 - time * .12);                // 腕に沿って細い筋が流れる（腕の向きにゆるく、横に細かく）
        float st = n3(sq * .75) * .42 + n3(sq * 1.5 + 5.) * .3 + n3(vec3(cos(tw) * 8.5, sin(tw) * 8.5, r * 2. - time * .2)) * .28;   st = clamp((st - .5) * 2.4 + .5, 0., 1.);   // 腕に沿って流れる、粗い筋から細い筋まで（濃淡の幅を広げる）
        float edgeR = smoothstep(1.12 * lim, .9 * lim, r), coreR = smoothstep(.0, mix(.1, .16, CL), r);   // 雲は中心に穴
        float armK = pow(arm, mix(.85, 1.9, CL));
        float lay = .55 + .45 * n3(vec3(cos(tw) * 1.6, sin(tw) * 1.6, p.z / R * 5. - time * .15)), bil = n3(vec3(cos(tw) * 2.2 + r * 2., sin(tw) * 2.2, time * .1 + 4.));   // 雲の層の重なり・大きな濃淡
        float body = exp(-dz * dz) * edgeR * coreR * (.3 + 2.0 * armK * (-.1 + 1.9 * st) * (.4 + 1.1 * bil)) * lay * op * mix(1., .85, CL) * mix(1., smoothstep(.12, .5, arm + flk * .7), 1. - CL);   // 炎の舌：腕の縁がちぎれて揺らぐ
        float thr = exp(-r * r * 140.) * exp(-pow((p.z - surf) / (R * .28), 2.)) * op * mix(1., .3, CL);   // 中心の深い光の芯（雲は暗い穴）
        float lip = exp(-dz * dz * .8) * smoothstep(.7, .98, r) * smoothstep(1.14 * lim, .96 * lim, r) * (.35 + .65 * st) * (.5 + .5 * arm) * op * mix(1., armK * 1.1 + .06, CL);   // ふちの明るい肩（雲は腕のところだけ）
        float mq = smoothstep(.3, .7, .5 + .5 * sin(tw + (n3(vec3(cos(tw) * 1.5, sin(tw) * 1.5, time * .3)) - .5) * 2.4));   // 青と赤が半分ずつ混ざる（腕に乗って巻く）
        vec3 cb = mix(vec3(.004, .005, .012), vec3(.13, .14, .19), st);                          // 雲：黒 → 灰
        cb = mix(cb, vec3(.42, .45, .56), smoothstep(.45, .95, armK));                           // 銀
        cb = mix(cb, vec3(.95, .98, 1.1), smoothstep(.85, 1., armK) * smoothstep(.5, .8, st));   // 白
        float heat = clamp(pow(arm, 2.1) * (.55 + .75 * st) + flk * .3 * (1. - CL), 0., 1.4);   // 腕の芯ほど熱い（明るい芯・濃い縁）
        vec3 bl = mix(vec3(.008, .025, .4), vec3(.05, .3, 1.15), smoothstep(.04, .5, heat)); bl = mix(bl, vec3(.5, .88, 1.5), smoothstep(.55, 1., heat));   // 青い炎
        vec3 rc = mix(vec3(.28, .015, .01), vec3(1.3, .2, .035), smoothstep(.04, .5, heat)); rc = mix(rc, vec3(1.85, 1.0, .38), smoothstep(.55, 1., heat));   // 赤い炎
        float rim = smoothstep(.5, .78, arm) * (1. - smoothstep(.78, .97, arm)) * (.45 + .8 * st);   // 腕の縁の明るい光
        vec3 c = mix(mix(bl, rc, mq) + mix(vec3(.2, .5, 1.1), vec3(1.2, .45, .12), mq) * rim * .7, cb, CL) * (1. + flk * .6 * (1. - CL));
        c *= mix(.32, 1., smoothstep(.03, .6, r)) * mix(.16 + 1.0 * pow(arm, 1.5), 1., CL);   // 腕と腕のあいだは暗い谷（炎の渦の輪郭）                                             // 中心へ向かって暗く、深く
        vec3 lipC = mix(mix(vec3(.15, .6, 1.1), vec3(1.1, .35, .12), mq), vec3(.4, .43, .55), CL);
        vec3 thrC = mix(vec3(.4, .75, 1.25), vec3(.5, .55, .75), CL);
        float shd = exp(-dz * dz * .5) * smoothstep(.98, 1.12, r) * smoothstep(1.55, 1.18, r) * (.35 + .65 * st) * op * .55;   // 渦の外の暗い影（ふちの明るさを引き立て、盤から渦を浮かせる）
        float d = body + thr * 1.1 + lip * .55 + shd;
        gCol = (c * body + thrC * thr * 1.1 + lipC * lip * .55 + vec3(.004, .006, .03) * shd) / max(d, 1e-4);
        gCol += vec3(.8, .95, 1.25) * FL * exp(-r * r * 3.) * exp(-dz * dz * .1) * .45;       // 閃光
        return d + FL * exp(-r * r * 5.) * exp(-dz * dz * .15) * .45 * (.5 + .5 * arm);
      }`}
      void main(){
        vec3 ro = (uW * vec4(cameraPosition, 1.)).xyz; vec3 rd = normalize((uW * vec4(wp, 1.)).xyz - ro);
        vec3 inv = 1. / rd, t0 = (bmin - ro) * inv, t1 = (bmax - ro) * inv, tmin = min(t0, t1), tmax = max(t0, t1);
        float ta = max(max(tmin.x, tmin.y), max(tmin.z, 0.)), tb = min(min(tmax.x, tmax.y), tmax.z);
        if (tb <= ta) discard;
        float dt = (tb - ta) / float(${STEPS}), tt = ta + dt * (.05 + .9 * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453));
        vec3 acc = vec3(0.); float A = 0.;
        for (int i = 0; i < ${STEPS}; i++) {
          vec3 p = ro + rd * tt; float d = dens(p);
          if (d > .004) {
            vec3 col = gCol * ${flame ? '1.1' : '.8'};
            for (int j = 0; j < 2; j++) { vec3 dd = (p - vec3(LS[j].xy, K * .6)) / K; col += LC[j] * LS[j].w * exp(-dot(dd, dd) * .6) * 1.1; }
            float a = 1. - exp(-d * 9. * dt / VC.z); acc += (1. - A) * a * col; A += (1. - A) * a;
          }
          tt += dt;
        }
        if (A < .004) discard;
        vec3 pe = ro + rd * ta; float fe = smoothstep(.0, VC.z * .3, min(min(pe.x - bmin.x, bmax.x - pe.x), min(pe.y - bmin.y, bmax.y - pe.y)));
        gl_FragColor = vec4(acc / A, min(1., A * 1.05) * k * fe);
      }`.replaceAll('${STEPS}', String(STEPS)) }));
  m.position.set(c.x, c.y, (zlo + zhi) / 2); m.renderOrder = order; m.frustumCulled = false; m.visible = false; scene.add(m);
  /** 渦の中心を動かす（選んだ場所へ） */
  const place = (x, y) => { u.VC.value.x = x; u.VC.value.y = y; bmin.set(x - R * 1.9, y - R * 1.9, zlo); bmax.set(x + R * 1.9, y + R * 1.9, zhi); m.position.x = x; m.position.y = y; };
  return { m, u, place };
}

/* ---------- 選ぶ画面の部品（既存の「1回目のタップで大きく・2回目で確定・選び直し・ラベル」を、フィールドの札と出す場所に使う） ---------- */
function panel(C, pick) {
  const box = document.createElement('div');
  box.id = 'fusion'; box.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:8;display:none';
  const css = document.createElement('style');
  css.textContent = `html,body{user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
#fusion button{position:absolute;left:0;top:0;margin:0;padding:0;border:0;background:none;min-height:0;touch-action:manipulation;pointer-events:auto;cursor:pointer;border-radius:8px}
#fusion button:focus-visible{outline:3px solid #fff;outline-offset:2px}
#fusion button.zs{border:2px solid rgba(160,205,255,.95);background:rgba(90,150,255,.18);box-shadow:0 0 18px rgba(110,170,255,.6)}
#fusion .cap{position:absolute;left:0;top:0;padding:1px 8px 2px;border-radius:9px;background:#2a5fb8;color:#fff;font-size:12px;font-weight:800;line-height:1.4;white-space:nowrap;box-shadow:0 0 10px rgba(0,0,0,.6);pointer-events:none}
#fusion .ask{position:absolute;left:50%;top:54px;transform:translateX(-50%);padding:5px 14px 6px;border-radius:12px;background:rgba(8,12,34,.9);border:2px solid #6fb4ff;color:#fff;font-size:15px;font-weight:800;line-height:1.35;white-space:nowrap;box-shadow:0 0 18px rgba(80,160,255,.45);pointer-events:none}
#fusion .ask i{font-style:normal;font-size:12px;opacity:.8;margin-left:8px}
#fusion button.back{left:50%;top:96px;transform:translateX(-50%);padding:6px 16px 7px;min-height:44px;border-radius:12px;background:rgba(8,12,34,.94);border:2px solid #6fb4ff;color:#fff;font-size:14px;font-weight:800;line-height:1.3;white-space:nowrap;box-shadow:0 0 14px rgba(80,160,255,.4)}`;
  box.appendChild(css);
  const ask = document.createElement('div'); ask.className = 'ask'; ask.setAttribute('role', 'status'); box.appendChild(ask);
  const back = document.createElement('button'); back.type = 'button'; back.className = 'back'; back.dataset.i = -1; back.textContent = '↩ 選び直す'; back.setAttribute('aria-label', '選んだものを取り消して選び直す'); back.style.display = 'none'; box.appendChild(back);
  const cs = C.cands.map((c, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.i = i; b.setAttribute('aria-label', `${c.name}を素材にする`);
    const cap = document.createElement('span'); cap.className = 'cap'; cap.textContent = '素材'; box.appendChild(b); box.appendChild(cap); return { b, cap };
  });
  const zs = C.zones.map((z, k) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'zs'; b.dataset.i = 100 + k; b.setAttribute('aria-label', `融合モンスターを${k + 1}番目のモンスターゾーンに出す`); box.appendChild(b); return { b }; });
  box.addEventListener('pointerdown', e => { const el = e.target.closest('button'); if (el && e.isPrimary && !(e.button > 0)) pick(+el.dataset.i); });
  box.addEventListener('click', e => { const el = e.target.closest('button'); if (el && e.detail === 0) pick(+el.dataset.i); });
  C.ui.appendChild(box);
  return { box, cs, zs, ask, back };
}

export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene, camera } = st, C = ctx.fusion;
  const board = at3d(ctx.board) || { x: 0, y: 0, w: 5.6, h: 8 }, bx = board.x, by = board.y, bh = board.h;
  const cc = ctx.cast, to = cc ? cc.to : { x: bx, y: by - bh * .28, w: .7 }, K = to.w / .86;
  const back = tex(cardBack());
  const gy = cc ? cc.gy : { x: bx + board.w * .4, y: by - bh * .4, w: .6 };
  const m3 = el => { const a = at3d(el.getBoundingClientRect()) || { x: bx, y: by - bh * .14, w: to.w }; return { x: a.x, y: a.y, w: Math.min(a.w, (a.h || a.w * CH / CW) * CW / CH) }; };
  const cands = C.cands, zones = C.zones, candP = cands.map(c => m3(c.zone)), zoneP = zones.map(z => m3(z.el));
  const R = board.w * .27, c0 = V(bx, by - bh * .14, 0), kc = zoneP.length ? zoneP[Math.floor(zoneP.length / 2)].w / CW : to.w / CW;

  const whiten = f => { f.m.material.fragmentShader = f.m.material.fragmentShader.replaceAll('vec3(.55, .3, 1.)', 'vec3(.8, .88, 1.2)').replaceAll('vec3(.55, .32, 1.)', 'vec3(.8, .88, 1.2)').replaceAll('vec3(.22, .1, .46)', 'vec3(.2, .22, .3)').replaceAll('vec3(.9, .8, 1.)', 'vec3(1., .98, 1.1)').replaceAll('vec3(.3, .16, .7)', 'vec3(.2, .22, .3)').replaceAll('vec3(.3, .2, .46)', 'vec3(.22, .24, .3)'); return f; };
  const dFar = whiten(fogLow(scene, board, K, 'far', -1.4)), dMid = whiten(fogLow(scene, board, K, 'mid', -1.3)), dFront = whiten(fogLow(scene, board, K, 'front', 4)), DFOGS = [dFar, dMid, dFront];
  const bg = floor(scene, K, c0, R), fogFar = fogBox(scene, board, K, 'far', -1.4), fogMid = fogBox(scene, board, K, 'mid', -1.3), fogFront = fogBox(scene, board, K, 'front', 4), FOGS = [fogFar, fogMid, fogFront];
  const vor = vortex(scene, c0, R, 2.2, false), VORS = [vor];
  const motes = softMotes(scene, LIGHT ? 180 : 360, { order: 4.4 }), burst = softMotes(scene, LIGHT ? 90 : 180, { order: 4.7 }), smoke = softMotes(scene, LIGHT ? 50 : 110, { order: 4.6, additive: false });
  const bolt = bolts(scene, 240, 3.2, K * 1.5, [[.22, .26, .42], [.9, 1., 1.5], [2.6, 2.7, 2.9]]);   // 白い雷（暗黒界の紫の雷を白に）
  const FB = new THREE.Vector4();

  const make = (face) => { const holder = new THREE.Group(), card = makeCard(tex(face), back); for (const m of card.children) { m.renderOrder = 4.5; m.material.depthWrite = false; } holder.add(card); scene.add(holder); holder.visible = false; return { holder, card }; };
  const candC = cands.map(c => make(c.face)), fusC = make(C.fus.face), castCard = cc ? make(cc.face) : null;

  /* ---- 選ぶ（素材2体：1回目のタップで大きく、2回目で確定 → 出す場所） ---- */
  const sel = { pre: -1, mats: [], zone: -1 };
  const dbg = new URLSearchParams(location.search);   // 見本の確認用：?fm=0,1&fz=2 で選んだ状態から始める
  if (dbg.get('fm')) { sel.mats = dbg.get('fm').split(',').map(Number).filter(i => cands[i]).slice(0, 2); if (dbg.get('fz') != null && zones[+dbg.get('fz')]) sel.zone = +dbg.get('fz'); }
  let cur = 0, onUi = () => {};
  const isDone = () => sel.mats.length >= 2 && sel.zone >= 0;
  const choosing = () => cur >= HOLD - 1 && cur <= HOLD + 1 && !isDone();
  const occupant = z => [...z.el.querySelectorAll('[data-uid]')].find(e => e.dataset.uid !== '99050');
  const zoneOk = k => { const o = occupant(zones[k]); return !o || sel.mats.some(i => cands[i].el === o); };
  const ui = panel(C, i => {
    if (!choosing()) return;
    if (i < 0) { if (sel.zone >= 0) sel.zone = -1; else if (sel.pre >= 0) sel.pre = -1; else sel.mats.pop(); onUi('back'); ctx.redraw?.(); return; }
    if (i >= 100) { const k = i - 100; if (sel.mats.length < 2 || !zoneOk(k)) return; sel.zone = k; onUi('place'); ctx.redraw?.(); return; }
    if (sel.mats.length >= 2 || sel.mats.includes(i)) return;
    if (sel.pre !== i) { sel.pre = i; onUi('pick'); ctx.redraw?.(); return; }   // 1回目のタップ：その札を大きくする。2回目で確定
    sel.mats.push(i); sel.pre = -1; onUi('place'); ctx.redraw?.(); });

  /* ---- 画面への投影 ---- */
  const sv = new THREE.Vector3(), sr = new THREE.Vector3(), sp2 = { x: 0, y: 0, w: 0 };
  const toScr = (x, y, z, wWorld) => {
    const par = bg.m.parent; par.updateMatrixWorld(); camera.updateMatrixWorld();
    sv.set(x, y, z).applyMatrix4(par.matrixWorld); sr.setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(wWorld / 2); const rv = sv.clone().add(sr);
    sv.project(camera); rv.project(camera);
    sp2.x = (sv.x + 1) / 2 * innerWidth; sp2.y = (1 - sv.y) / 2 * innerHeight; sp2.w = Math.abs(rv.x - sv.x) * innerWidth; return sp2;
  };
  const lastR = new Map(), liveRect = el => { const b = el.getBoundingClientRect(); if (b.width > 2 && b.height > 2) { const o = { left: b.left, top: b.top, width: b.width, height: b.height }; lastR.set(el, o); return o; } return lastR.get(el) || b; };
  const preK = cands.map(() => 0); let lastPre = 0;
  const risen = t => io(seg(t, RISE0, RISE1));
  const candPose = (i, t, clock) => {   // 札 i の姿（浮く高さ・大きさ・向き）
    const isMat = sel.mats.includes(i), rise = risen(t) * (isMat || t < HOLD + 1 ? 1 : 1 - io(seg(t, HOLD, HOLD + 600)));
    const P = candP[i], pk = preK[i];
    const hv = (.5 * K + .35 * K * pk) * rise;
    return { x: P.x, y: P.y, z: .04 + hv, s: P.w / CW * (1 + .18 * rise + .3 * pk), rise };
  };
  const drawPanel = (t, clock) => {
    const showing = t >= HOLD - 900 && t < HOLD + 400;
    if (ui.box.style.display !== (showing ? '' : 'none')) ui.box.style.display = showing ? '' : 'none';
    if (!showing) return;
    const waiting = choosing(), phase = sel.mats.length < 2 ? 'mat' : sel.zone < 0 ? 'zone' : 'done';
    const a = seg(t, HOLD - 800, HOLD - 300) * (1 - seg(t, HOLD, HOLD + 250));
    ui.ask.style.opacity = waiting ? 1 : a; ui.ask.textContent = '';
    ui.ask.append(phase === 'mat' ? `素材にするモンスターを選ぶ（${sel.mats.length}/2）` : phase === 'zone' ? '融合モンスターを出す場所を選ぶ' : '融合を始める');
    { const i = document.createElement('i'); i.textContent = phase === 'mat' ? (sel.pre >= 0 ? 'もう1回タップで決定' : 'タップで大きく') : phase === 'zone' ? 'タップで決定' : ''; ui.ask.append(i); }
    const canBack = waiting && (sel.zone >= 0 || sel.pre >= 0 || sel.mats.length > 0); ui.back.style.display = canBack ? '' : 'none'; ui.back.style.pointerEvents = canBack ? 'auto' : 'none';
    ui.cs.forEach(({ b, cap }, i) => {
      const P = candPose(i, t, clock), s = toScr(P.x, P.y, P.z, P.s * CW), wpx = Math.max(44, s.w * 2 * .9), hpx = Math.max(44, s.w * 2 * CH / CW * .9);
      const done = sel.mats.includes(i), on = waiting && phase === 'mat' && !done;
      b.style.display = ''; b.style.pointerEvents = on ? 'auto' : 'none'; b.style.width = wpx + 'px'; b.style.height = hpx + 'px'; b.style.transform = `translate(${s.x - wpx / 2}px,${s.y - hpx / 2}px)`;
      cap.textContent = done ? '素材✓' : '素材'; cap.style.transform = `translate(${s.x - (cap.offsetWidth || 34) / 2}px,${Math.max(60, s.y - hpx / 2 - 22)}px)`;
      cap.style.opacity = (waiting || done) && (sel.pre < 0 || sel.pre === i || done) && phase !== 'zone' || done ? 1 : 0;
    });
    ui.zs.forEach(({ b }, k) => {
      const ok = zoneOk(k) && phase !== 'mat', chosen = sel.zone === k, show = (ok && waiting) || chosen;
      b.style.display = show ? '' : 'none'; if (!show) return;
      const r = liveRect(zones[k].el), w = Math.max(44, r.width * .96), h = Math.max(44, r.height * .96);
      b.style.pointerEvents = waiting && ok && !chosen ? 'auto' : 'none'; b.style.width = w + 'px'; b.style.height = h + 'px'; b.style.transform = `translate(${r.left + r.width / 2 - w / 2}px,${r.top + r.height / 2 - h / 2}px)`;
      b.style.opacity = chosen ? 1 : .8 + .2 * Math.sin(clock * 5 + k);
    });
  };

  /* ---- 札の姿 ---- */
  const inv = new THREE.Matrix4(), Qf = new THREE.Quaternion(), Qc = new THREE.Quaternion(), Qp = new THREE.Quaternion(), Qi = new THREE.Quaternion();
  const faceQ = o => { const parent = bg.m.parent; parent.updateMatrixWorld(); camera.updateMatrixWorld(); Qp.setFromRotationMatrix(parent.matrixWorld); Qc.copy(camera.quaternion); return o.copy(Qp).invert().multiply(Qc); };
  const surfZ = (r, op) => -.55 * R * Math.exp(-(r / R) * (r / R) * 2.3) * op;   // 漏斗の面の高さ
  const fastK = t => io(seg(t, T0, T0 + 800)) * (1 - io(seg(t, LAND + 500, LAND + 1300)));
  const cloudK = t => io(seg(t, V0, V1)) * (1 - io(seg(t, LAND + 200, LAND + 1200)));
  const spinInt = (t, a, b, c) => { t = Math.max(0, t); const n = Math.max(1, Math.ceil(t / 60)), d = t / n; let s = 0; for (let k = 0; k < n; k++) { const tt = (k + .5) * d; s += (a + b * cloudK(tt) + c * fastK(tt)) * d; } return s / 1000; };
  const ZC = () => sel.zone >= 0 ? zoneP[sel.zone] : { x: c0.x, y: c0.y, w: to.w };
  /** 素材 i（選んだ順 j）：選んだ場所のまま浮く → 渦のふちを回りながら中心の穴へ吸い込まれ、小さくなって消える */
  const matPos = (i, j, tt, clock) => {
    const P = candPose(i, tt, clock), Z = ZC(), u = io(seg(tt, S0 + j * SOFF, S0 + SUCK + j * SOFF)), dx = P.x - Z.x, dy = P.y - Z.y, r0 = Math.hypot(dx, dy), a0 = Math.atan2(dy, dx);
    const r = r0 * Math.pow(1 - u, 1.15) + R * .02, ang = a0 + u * 6.4 + u * u * 4;
    const rr = Math.min(r, R * 1.05);
    return { x: Z.x + Math.cos(ang) * r, y: Z.y + Math.sin(ang) * r, z: lerp(P.z, Math.max(surfZ(rr, 1), -.3 * K) + .12 * K, inn(u)) * (1 - .0), s: P.s * (1 - u * .9), u, ang, v: 1 - inn(seg(tt, S0 + j * SOFF + SUCK - 350, S0 + j * SOFF + SUCK)) };
  };
  const lamp = [new THREE.Vector4(), new THREE.Vector4()];
  let idle = 0, lastW = 0, matsGone = [false, false], landOn = false, lastStrike = -1;
  const envOf = l => l < 0 || l > 340 ? 0 : l < 70 ? l / 70 : l < 150 ? 1 : l < 205 ? .3 : l < 265 ? .95 : Math.exp(-(l - 265) / 85);
  const strikeAt = new THREE.Vector3(c0.x, c0.y, K);
  const draw = t => {
    cur = t;
    { const w = performance.now(), dw = Math.min(100, w - (lastW || w)); lastW = w; if (choosing()) { idle += dw; lastPre += dw; } for (let i = 0; i < preK.length; i++) preK[i] += ((sel.pre === i ? 1 : 0) - preK[i]) * Math.min(1, dw / 120); }
    const ta = Math.max(0, t) + idle, clock = ta / 1000;
    { const parent = bg.m.parent; if (parent) { parent.updateMatrixWorld(); inv.copy(parent.matrixWorld).invert(); for (const f of [...FOGS, ...DFOGS, ...VORS]) f.u.uW.value.copy(inv); } }
    const Z = ZC(), zone3 = sel.zone >= 0;
    const dim = io(seg(t, 0, DIM1)) * (1 - io(seg(t, LAND, LAND + 900)));
    if (C.hand) { const f = dim > .002 ? `brightness(${(1 - dim * .62).toFixed(3)})` : ''; if (C.hand.style.filter !== f) C.hand.style.filter = f; }   // 手札欄も暗く（素材の候補は場の札だけ。手札は選べない見た目）
    const opC = zone3 ? cloudK(t) : 0, fogK = io(seg(t, 80, 900)) * (1 - io(seg(t, LAND + 100, LAND + 1100)));
    const fo = zone3 ? io(seg(t, T0 - 350, T0 + 350)) * (1 - io(seg(t, LAND + 200, LAND + 1000))) : 0, cl = 1 - io(seg(t, T0, T1));   // cl: 1＝雲、0＝青と赤の炎
    const sp = io(seg(t, 80, 1700)), Rs = lerp(0, 36, sp) * K / .7;
    motes.begin(); burst.begin(); smoke.begin();
    for (const v of VORS) v.place(Z.x, Z.y);
    // 光：素材が吸い込まれる間は素材のそば → 炎に変わる時は中心から → 着地で選んだ場所に青と赤の光
    for (let i = 0; i < 2; i++) {
      let x = Z.x, y = Z.y, a = 0;
      const mi = sel.mats[i];
      if (zone3 && mi != null && t >= S0 && t < T1) { const p = matPos(mi, i, t, clock); x = p.x; y = p.y; a = .8 * p.v * io(seg(t, S0, S0 + 400)) + 1.4 * io(seg(t, T0 - 100, T0 + 300)) * (1 - io(seg(t, T0 + 300, T1))); if (t > S0 + SUCK) { x = Z.x; y = Z.y; } }
      const lt = seg(t, LAND - 40, LAND + 900); if (lt > 0 && lt < 1) { x = Z.x + (i ? 1 : -1) * K * .7 * out(lt); y = Z.y; a = 1.7 * (1 - lt); }
      lamp[i].set(x, y, 0, a);
    }
    // 雷：雲の渦の間、渦のふちの上から中心のあたりへ白い雷が走る（暗黒界と同じ作り・色だけ白）
    let eq = 0;
    if (zone3 && t >= LT0 && t < T1 + 200) {
      const SLOT = 560, s = Math.floor((t - LT0) / SLOT), l = t - (LT0 + s * SLOT + H(s + 9.1) * 420), act = s >= 0 && s !== 1 ? (H(s * 3.7 + 1.3) < .74) : true;
      if (act && l >= 0 && l < 340) {
        if (s !== lastStrike) { lastStrike = s; const a = H(s + 11) * 6.283, rr = R * (.15 + .7 * H(s + 12)), ex = Z.x + Math.cos(a) * rr, ey = Z.y + Math.sin(a) * rr * .9, sx = H(s + 15) < .5 ? -1 : 1;
          const from = V(ex + sx * K * (1.4 + H(s + 16) * 1.2), ey + (H(s + 19) - .5) * K * 2., K * (2.3 + H(s + 17) * .9)), end = V(ex, ey, K * (.1 + .3 * H(s + 18))); strikeAt.set(ex, ey, K * .9); bolt.set(stroke(from, end, 40 + s * 211, K * 1.5)); }
        eq = envOf(l) * Math.min(1, cloudK(t) * 1.4) * (1 - io(seg(t, T0, T1))); bolt.show(Math.min(1, l / 70), eq * 1.1, eq * .9);
      } else bolt.show(0, 0, 0);
    } else bolt.show(0, 0, 0);
    FB.set(strikeAt.x, strikeAt.y, strikeAt.z, eq * .9);
    // 床・霧・渦の色
    const fK = 1 - cl, GA = new THREE.Vector3(CLD[0] * cl + BLU[0] * fK, CLD[1] * cl + BLU[1] * fK, CLD[2] * cl + BLU[2] * fK), GB = new THREE.Vector3(RED[0] * fK, RED[1] * fK, RED[2] * fK);
    bg.u.alpha.value = .97 * dim; bg.u.time.value = clock; bg.m.visible = dim > .002; bg.m.position.set(0, 0, 0); bg.u.SP.value.set(bx, by - bh * .1, Rs);
    bg.u.VC.value.set(Z.x, Z.y, R, Math.max(opC, fo)); bg.u.GA.value.copy(GA); bg.u.GB.value.copy(GB); bg.u.BL.value.copy(FB); for (let i = 0; i < 2; i++) bg.u.LS.value[i].copy(lamp[i]);
    const spin = spinInt(t, .3, 1.3, 2.2) + idle * .0003;
    for (const f of FOGS) {
      f.u.time.value = clock; f.u.SP.value.set(bx, by - bh * .1, Rs); f.u.VC.value.set(Z.x, Z.y, R, Math.max(opC, fo)); f.u.spin.value = spin; f.m.visible = fogK > .01;
      f.u.GA.value.copy(GA); f.u.GB.value.copy(GB); f.u.BL.value.copy(FB); for (let i = 0; i < 2; i++) f.u.LS.value[i].copy(lamp[i]);
    }
    const fmix = io(seg(t, T0, T1 + 200)), dfk = fogK * (1 - fmix), eyeOpen = zone3 && t < LAND ? io(seg(t, V0, V1)) * (1 - io(seg(t, T0, T1 + 200))) : 0;
    fogFar.u.k.value = fogK * .9 * fmix; fogMid.u.k.value = fogK * fmix; fogFront.u.k.value = fogK * .8 * fmix;
    for (const f of FOGS) f.m.visible = fogK * fmix > .01;
    // 暗黒界の取引の雲（3層）：暗転から炎に変わるまで。目（穴）が選んだ場所に開き、白い雷が雲の内側から光る
    for (const f of DFOGS) { f.u.time.value = clock; f.u.SP.value.set(bx, by - bh * .1, Rs); f.u.VC.value.set(Z.x, Z.y, R, eyeOpen); f.u.VS.value.set(spin, 0); f.m.visible = dfk > .01;
      f.u.FB.value[0].set(strikeAt.x, strikeAt.y, strikeAt.z, eq * .9); f.u.FB.value[1].set(Z.x, Z.y, .35 * K, eq * .5); f.u.FB.value[2].set(0, 0, 0, 0); f.u.FLG.value = eq * .55; f.u.hum2.value = eq * .5; }
    dFar.u.k.value = dfk * .9; dMid.u.k.value = dfk; dFront.u.k.value = dfk * .8;
    const rot = spinInt(t, .55, .35, 3.4) * 1.0 + idle * .0006;
    const fl = io(seg(t, T0 + 150, T0 + 450)) * (1 - io(seg(t, T0 + 450, T1 + 200))) + Math.exp(-Math.max(0, t - LAND) / 110) * (t >= LAND ? 1 : 0) * .32;
    vor.u.VC.value.w = fo; vor.u.k.value = fo > .01 ? Math.min(1, fo * 1.4) * Math.min(1, dim * 4) : 0;
    for (const v of VORS) { v.u.time.value = clock; v.u.CL.value = cl; v.u.IG.value = 1 - cl; v.u.ROT.value = rot; v.m.visible = v.u.k.value > .004; v.u.FL.value = fl; for (let i = 0; i < 2; i++) v.u.LS.value[i].copy(lamp[i]); }
    // 暗転中の漂う灰・銀の粒（禍々しい空気）
    if (dim > .05) for (let n = 0; n < (LIGHT ? 20 : 44); n++) { const f = (H(n + 3) + clock * (.05 + .06 * H(n + 2))) % 1, x = bx + (H(n + 6) - .5) * board.w * 1.1, y = by + (H(n + 8) - .5) * bh * .9; motes.put(x, y, K * (.2 + 1.4 * f), K * (.03 + H(n + 4) * .04), [.7, .75, .95], Math.sin(f * Math.PI) * dim * .35); }

    // 素材にできるフィールドのモンスター：暗い中で浮き上がる。選ばれた2体は渦へ吸い込まれて消える
    cands.forEach((cd, i) => {
      const j = sel.mats.indexOf(i), isMat = j >= 0, o = candC[i];
      const swapped = t >= RISE0 - 40, away = isMat && t >= S0 + j * SOFF + SUCK - 20;
      const P = isMat && t >= S0 + j * SOFF ? matPos(i, j, t, clock) : candPose(i, t, clock);
      const showDom = !swapped || (!isMat && t >= HOLD + 650);
      C.hide(cd.el, !showDom); C.gone(cd.el, away);
      const vis = swapped && !away && !(showDom) && (isMat ? true : true), op3 = isMat && t >= S0 + j * SOFF ? P.v : io(seg(t, RISE0 - 40, RISE0 + 160)) * (isMat ? 1 : 1);
      o.holder.visible = vis && op3 > .004; if (!o.holder.visible) return;
      o.holder.position.set(P.x, P.y, P.z);
      faceQ(Qf); Qi.identity(); const pr = P.rise != null ? P.rise : 1;
      o.holder.quaternion.copy(Qi).slerp(Qf, .8 * pr * (1 - (isMat && P.u != null ? P.u * .3 : 0)));
      o.card.scale.setScalar(P.s); o.card.opacity(op3);
      if (isMat) { // 選んだ札：属性でなく青白い光の粒が立ちのぼる。吸い込まれる間は尾を引く
        const rise = P.rise != null ? P.rise : 1;
        for (let n = 0; n < 10; n++) { const a = H(n * 2.9 + i) * 6.283 + clock * (.8 + H(n) * .5), r = (.35 + H(n + 3) * .5) * K, fr = (clock * (.5 + H(n + 7) * .4) + H(n + 1)) % 1; motes.put(P.x + Math.cos(a) * r, P.y + Math.sin(a) * r * .8, P.z - .2 * K + fr * 1.3 * K, K * (.05 + H(n + 5) * .05), j ? [1.6, .5, .3] : [.4, .8, 1.9], Math.sin(fr * Math.PI) * .6 * Math.min(1, rise) * (P.v == null ? 1 : P.v)); }
        if (t > S0 + j * SOFF) for (let k = 1; k < 30; k++) { const tp = Math.max(S0 + j * SOFF, t - k * 18), q2 = matPos(i, j, tp, tp / 1000), f = (1 - k / 30) * (P.v ?? 1); motes.put(q2.x, q2.y, Math.max(.05, q2.z - .1 * K), K * (.17 - k * .004), j ? [1.6, .5, .3] : [.4, .8, 1.9], f * .45); }
      }
    });
    // 選んだ場所の目印：やわらかい光の粒が立ちのぼる（輪にはしない）
    if (zone3 && t < LAND) { const mk = io(seg(t, HOLD, HOLD + 400)); for (let n = 0; n < 22; n++) { const a = H(n * 3.1) * 6.283 + clock * .8, r = (.15 + H(n + 2) * .45) * K, fr = (clock * (.45 + H(n + 5) * .4) + H(n + 1)) % 1; motes.put(Z.x + Math.cos(a) * r, Z.y + Math.sin(a) * r * .8, .05 + fr * 1.7 * K, K * (.04 + H(n + 4) * .05), [.7, .85, 1.7], Math.sin(fr * Math.PI) * .6 * mk * (1 - cloudK(t) * .6)); } }
    // 融合モンスター：空から選んだ場所へ叩きつけられる
    const fallAt = tt => { const u = seg(tt, DROP0, LAND), g = inn(u), z0 = 5 * K;
      return { u, x: Z.x + Math.sin(tt * .004) * .06 * K * (1 - u), y: Z.y, z: lerp(z0, .05, g), s: lerp(kc * 2.3, Z.w / CW, g), q: 1 - seg(u, .72, 1) }; };
    const fv = io(seg(t, DROP0 - 300, DROP0 + 100)) * (1 - io(seg(t, LAND + 850, LAND + 1150))), fsh = zone3 && t >= DROP0 - 300 && t < LAND + 1160 && fv > .003;
    fusC.holder.visible = fsh;
    if (fsh) {
      const f = fallAt(t); fusC.holder.position.set(f.x, f.y, f.z);
      faceQ(Qf); Qi.identity(); fusC.holder.quaternion.copy(Qi).slerp(Qf, f.q * .95);
      fusC.card.scale.setScalar(f.s); fusC.card.opacity(fv);
      // 光の尾：青と赤の柔らかい光が落ちる札のあとに長く流れる
      for (let j = 1; j < 44; j++) { const tp = t - j * 14, g = fallAt(tp), w = 1 - j / 44, sw = Math.sin(j * .6 + clock * 9) * K * .1 * w; if (tp < DROP0 - 300 || t >= LAND) break; motes.put(g.x + sw, g.y - sw * .5, g.z + .2 * K + w * .3 * K, K * (.36 - j * .006) * (.7 + .5 * w), j % 2 ? [.4, .8, 2.1] : [2.1, .45, .18], w * w * 1.25 * fv); }
    }
    const landed = zone3 && t >= LAND + 900; if (landed !== landOn) { landOn = landed; C.land(landed, zone3 ? zones[sel.zone].el : null); }
    // 着地の衝撃：柔らかい光と煙（輪にしない）
    const lt = seg(t, LAND - 20, LAND + 1100);
    if (zone3 && lt > 0 && lt < 1) {
      for (let n = 0; n < 70; n++) { const a = H(n * 4.7) * 6.283, r = out(lt) * (.2 + H(n + 2) * 2.3) * K, up = (.05 + H(n + 6) * .7) * K * (1 + lt * .8); burst.put(Z.x + Math.cos(a) * r, Z.y + Math.sin(a) * r * .8, up, K * (.07 + H(n + 8) * .12), n % 2 ? [.5, .85, 2.] : [2., .5, .2], (1 - lt) * (1 - lt) * .9); }
      for (let n = 0; n < (LIGHT ? 30 : 64); n++) { const a = H(n * 6.1) * 6.283, r = out(lt) * (.15 + H(n + 3) * 2.6) * K, up = (.05 + H(n + 5) * .55) * K * (1 + lt * 1.4); smoke.put(Z.x + Math.cos(a) * r, Z.y + Math.sin(a) * r * .8, up, K * (.22 + H(n + 9) * .3) * (1 + lt), [.22, .23, .3], Math.sin(Math.min(1, lt * 2.4) * Math.PI * .5) * (1 - lt) * .8); }
    }
    motes.end(); burst.end(); smoke.end();

    // 発動した札：墓地へ
    if (castCard) {
      const g = STAY() ? 0 : io(seg(t, CAST, CAST + 900));
      castCard.holder.visible = t >= 0 && (STAY() || t < CAST + 910); castCard.holder.scale.set(1, 1, 1); castCard.holder.quaternion.identity();
      castCard.holder.position.set(lerp(to.x, gy.x, g), lerp(to.y, gy.y, g), .09 + Math.sin(g * Math.PI) * .9);
      castCard.card.scale.setScalar(lerp(to.w / CW, gy.w / CW, g)); castCard.card.opacity(STAY() ? 1 : 1 - io(seg(t, CAST + 660, CAST + 900)));
    }
    // 墓地：素材が吸い込まれて消えると＋2、発動した札も届くと＋1。EX：融合モンスターが落ち始めると−1
    C.counts((t >= S1 - 200 ? 2 : 0) + (!STAY() && t >= CAST + 900 ? 1 : 0), t >= DROP0 && zone3, t >= CAST + 900);
    drawPanel(t, clock);
    st.render(t > T0 + 100 && t < T0 + 450 ? .008 * Math.exp(-(t - T0 - 100) / 120) : t > LAND - 30 && t < LAND + 500 ? .022 * Math.exp(-(t - LAND + 30) / 150) : 0);
  };
  st.render(0);
  const layout = (W_, H_, buf) => st.layout(W_, H_, buf);
  return {
    end: END, hold: HOLD, layout, draw,
    low: [bg.m, fogFar.m, fogMid.m, dFar.m, dMid.m],
    light: t => 1 - io(seg(t, 0, DIM1)) * .84 * (1 - io(seg(t, LAND, LAND + 900))),   // 暗転 → 着地の瞬間から0.9秒で通常へ
    chosen: () => isDone(),
    times: { OPEN: V1, HOLD, MIX: T0, BORN: DROP0, LAND, CAST, END },
    listen(f) { onUi = f; },
    reset() { idle = 0; lastStrike = -1; sel.pre = -1; sel.mats = []; sel.zone = -1; preK.fill(0); landOn = false; matsGone = [false, false]; for (const c of cands) { C.hide(c.el, false); C.gone(c.el, false); } C.land(false, null); C.restore(); C.counts(0, false, false); if (C.hand) C.hand.style.filter = '';
      if (dbg.get('fm')) { sel.mats = dbg.get('fm').split(',').map(Number).filter(i => cands[i]).slice(0, 2); if (dbg.get('fz') != null && zones[+dbg.get('fz')]) sel.zone = +dbg.get('fz'); } },
    close() { ui.box.style.display = 'none'; if (C.hand) C.hand.style.filter = ''; },
    result: () => ({ mats: sel.mats.slice(), zone: sel.zone }),
    warm: [300, 900, 1500, HOLD, HOLD + 800, HOLD + 2200, T0 + 400, DROP0 + 300, LAND + 100, LAND + 500],
    cues: [], breaks: [], arrive: [],
  };
}
