// 融合（段階①アニメーション。効果音・BGMと最初の点検は後）。傾く卓の見本 lab-45.html?card=fusion で使う。
// 効果：手札から素材2体を選び、融合モンスターをEXから特殊召喚する（今回の見本：ブラック・マジシャン＋バスター・ブレイダー → 超魔導剣士－ブラック・パラディン）
// 流れ：暗い藍の空間に、机の面の霧（黒・灰・銀・白の体積の雲）がひろがる → 盤の中心に、藍の渦（水色と濃い青、外に橙の炎）が盤面に水平に開く
//      → 素材にする手札を2枚タップ（1回目で大きく、2回目で確定）→ 素材が墓地の山から飛び出して渦のふちを回り、中心へ引きこまれて混ざる
//      → 素材の属性の2色の光（闇＝紫・地＝琥珀）が霧に映って選んだ場所へ広がり、EXの山から融合モンスターが渦の上へ来て、場所に降りる
// 6素材：メイン背景＝暗い藍の空間／背景エフェクト＝机の面の体積の霧（必須22）＋渦の外の橙の炎の光
//       ／メインオブジェクト＝素材2体・融合モンスターの札／メインオブジェクトエフェクト＝素材が混ざる光・融合モンスターが立ち上がる光（2色の体積の光）
//       ／サブオブジェクト＝EXの山から渦の上へ来る融合モンスター／メインエフェクト＝藍の渦（水色と濃い青、外に橙の炎）
// 座標は卓と同じ（x＝右、y＝相手側、z＝卓から上）。魔法陣・輪・尖った破片は使わない。
// 必須事項13：渦・炎・光は視線に沿って濃さを積む体積（平らな絵・円・筋・オーブにしない）
import { THREE, LIGHT } from './lab-3d.js';
import { seg, io, out, inn, lerp } from './lab-common.js';
import { begin, stage, tex, makeCard, CW, CH, cardBack, at3d, V } from './lab-momo.js?v=20261205230933';
import { softMotes } from './lab-soft.js?v=20261205230933';

const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };
const N3 = `float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
const VERT_WP = 'varying vec3 wp; void main(){ vec4 w = modelMatrix * vec4(position, 1.); wp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
const LC0 = [.55, .25, 1.0], LC1 = [1.0, .62, .18];   // 素材の属性の光：闇（ブラック・マジシャン）＝紫、地（バスター・ブレイダー）＝琥珀

// 時刻（ms）。0＝発動モーションの後。HOLD で止まって素材を選ぶのを待つ
const OP0 = 150, OP1 = 1750, HOLD = 2100;
const OUT0 = HOLD + 100, OUT1 = HOLD + 1450, SP0 = HOLD + 1300, MIX = HOLD + 3000, FLASH1 = HOLD + 3800;   // 墓地から出る→渦のふちを回って中心へ→混ざる
const BORN = HOLD + 3150, UP1 = HOLD + 4150, LAND0 = HOLD + 4350, LAND1 = HOLD + 5150, CAST = HOLD + 4900;   // EXから渦の上へ→場所へ降りる→発動札は墓地へ
const CLOSE0 = HOLD + 5000, CLOSE1 = HOLD + 6000, END = HOLD + 6500;

/* ---------- メイン背景：暗い藍の空間。遠くへ向かって黒くなり、渦の光・2色の光が床にも映る ---------- */
function floor(scene, K, c, R) {
  const u = { alpha: { value: 0 }, time: { value: 0 }, SP: { value: new THREE.Vector3() }, VC: { value: new THREE.Vector4(c.x, c.y, R, 0) }, LS: { value: [0, 1].map(() => new THREE.Vector4()) }, LC: { value: [LC0, LC1].map(a => new THREE.Vector3(...a)) } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(34, 46), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vq; void main(){ vq = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, -1.1, 1.); }',
    fragmentShader: `varying vec2 vq; uniform float alpha, time; uniform vec3 SP, LC[2]; uniform vec4 VC, LS[2]; ${N3}
      void main(){
        float n = n3(vec3(vq * .22, 1.)) * .55 + n3(vec3(vq * .6 + 3., 2.)) * .3 + n3(vec3(vq * 1.7, 3. + time * .03)) * .15;
        vec3 col = mix(vec3(.002, .003, .014), vec3(.02, .03, .09), smoothstep(.25, .85, n));
        float d = length(vq - VC.xy) / VC.z, op = VC.w;
        col += vec3(.03, .22, .5) * exp(-d * d * 1.6) * op * .55;                                   // 渦の水色の光が床を照らす
        col += vec3(.95, .34, .08) * exp(-pow((d - 1.3) / .42, 2.)) * op * .28 * (.6 + .4 * n3(vec3(vq * 1.2, time * .4)));   // 外の炎の橙の光
        for (int j = 0; j < 2; j++) { vec2 dv = vq - LS[j].xy; col += LC[j] * LS[j].w * exp(-dot(dv, dv) / (VC.z * VC.z * .3)) * 1.3; }   // 素材の2色の光
        col *= 1. - smoothstep(5., 17., length(vq)) * .9;
        float edge = length(vq - SP.xy) + (n3(vec3(vq * .5, 2.)) - .5) * 4.;
        float reveal = 1. - smoothstep(SP.z - 5., SP.z, edge);
        col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .003;
        gl_FragColor = vec4(max(col, 0.), alpha * reveal); }` }));
  m.renderOrder = -3; m.frustumCulled = false; scene.add(m);
  return { m, u };
}

/* ---------- 背景エフェクト：机の面の体積の霧（必須22）。黒・灰・銀・白の雲が低くたなびき、渦のそばでは渦に引かれて回る。渦の光・炎の橙・素材の2色の光が霧に映る ---------- */
const LAYERS = {
  far: { h: 1.0, sc: '2.4,2.4,.9', spd: .035, thr: '.34,.66', fall: 2.4, dens: 2.8, lo: '.012,.014,.04', hi: '.12,.14,.25', amax: .85, seed: 3 },
  mid: { h: 1.5, sc: '1.7,1.7,.8', spd: .05, thr: '.4,.72', fall: 1.9, dens: 2.2, lo: '.03,.04,.1', hi: '.2,.24,.44', amax: .55, seed: 11 },
  front: { h: 2.3, sc: '1.5,1.5,.7', spd: .06, thr: '.5,.8', fall: 1.7, dens: 1.2, lo: '.2,.22,.32', hi: '.34,.4,.62', amax: .16, seed: 23 },
};
function fogBox(scene, board, K, kind, order) {
  const Ly = LAYERS[kind], Hf = Ly.h * K, bmin = new THREE.Vector3(board.x - board.w * .62, board.y - board.h * 1.1, .02), bmax = new THREE.Vector3(board.x + board.w * .62, board.y + board.h * .52, .02 + Hf);
  const u = { uW: { value: new THREE.Matrix4() }, time: { value: 0 }, k: { value: 0 }, bmin: { value: bmin }, bmax: { value: bmax }, K: { value: K }, SP: { value: new THREE.Vector3() }, VC: { value: new THREE.Vector4(0, 0, 1, 0) }, spin: { value: 0 },
    LS: { value: [0, 1].map(() => new THREE.Vector4()) }, LC: { value: [LC0, LC1].map(a => new THREE.Vector3(...a)) } };
  const STEPS = LIGHT ? 7 : kind === 'front' ? 8 : 10;
  const m = new THREE.Mesh(new THREE.BoxGeometry(bmax.x - bmin.x, bmax.y - bmin.y, Hf), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, side: THREE.FrontSide,
    vertexShader: VERT_WP,
    fragmentShader: `varying vec3 wp; uniform mat4 uW; uniform vec3 bmin, bmax, SP, LC[2]; uniform vec4 VC, LS[2]; uniform float time, k, K, spin; ${N3}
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
        float hole = mix(1., smoothstep(R0 * .5, R0 * 1.0, vr) * .92 + .08, op);       // 渦の真上は霧を薄く（渦が見えるように）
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
            col += vec3(.04, .3, .8) * op * exp(-vr * vr * 1.3) * (.6 + .4 * (1. - hg)) * .45;                          // 渦の水色の光が霧に映る
            col += vec3(.95, .38, .08) * op * exp(-pow((vr - 1.45) / .3, 2.)) * (.5 + .5 * (1. - hg)) * .4;           // 外の炎の橙の光
            for (int j = 0; j < 2; j++) { vec3 dd = (p - vec3(LS[j].xy, K * .6)) / K; col += LC[j] * LS[j].w * exp(-dot(dd, dd) * .32) * 3.6 * (.6 + .4 * hg); }   // 素材の2色の光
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

/* ---------- メインエフェクト：藍の渦。盤面に水平な漏斗の体積。水色と濃い青の腕が中心へ巻き込まれ、外のふちには橙の炎が立ちのぼる。視線に沿って濃さを積む ---------- */
function vortex(scene, c, R, order, flame) {
  const DEP = .6, bmin = new THREE.Vector3(c.x - R * 1.9, c.y - R * 1.9, flame ? -R * .12 : -R * DEP * 1.12), bmax = new THREE.Vector3(c.x + R * 1.9, c.y + R * 1.9, flame ? R * .95 : R * .14);
  const u = { uW: { value: new THREE.Matrix4() }, time: { value: 0 }, k: { value: 0 }, bmin: { value: bmin }, bmax: { value: bmax }, VC: { value: new THREE.Vector4(c.x, c.y, R, 0) }, FL: { value: 0 }, MX: { value: 0 }, K: { value: R / 1.9 },
    LS: { value: [0, 1].map(() => new THREE.Vector4()) }, LC: { value: [LC0, LC1].map(a => new THREE.Vector3(...a)) } };
  const STEPS = LIGHT ? 18 : flame ? 44 : 36;
  const m = new THREE.Mesh(new THREE.BoxGeometry(bmax.x - bmin.x, bmax.y - bmin.y, bmax.z - bmin.z), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, side: THREE.FrontSide,
    vertexShader: VERT_WP,
    fragmentShader: `varying vec3 wp; uniform mat4 uW; uniform vec3 bmin, bmax, LC[2]; uniform vec4 VC, LS[2]; uniform float time, k, FL, K, MX; ${N3}
      vec3 gCol;
      ${flame ? `
      // 外周の炎の舌：渦のふちに沿って何本も並ぶ細い炎。根元は太く先は尖り、1本ごとに揺らぎと長さが違う。芯は黄白、外は橙〜赤。上昇気流で渦と同じ向きにねじれる
      float dens(vec3 p){
        vec2 v = p.xy - VC.xy; float R = VC.z, r = length(v) / R, a = atan(v.y, v.x), op = VC.w;
        if (op < .01 || r < .8 || r > 1.6) return 0.;
        float hz = max(p.z, 0.) / R, tw = hz * .55, N = 30., d = 0., core = 0.;
        float ang = a + tw; float u0 = (ang / 6.2832 + .5) * N;
        for (int j = -1; j <= 1; j++) {
          float idx = floor(u0) + float(j), sdx = mod(idx, N), h1 = fract(sin(sdx * 12.9898) * 43758.5453), h2 = fract(sin(sdx * 78.233 + 3.) * 43758.5453), h3 = fract(sin(sdx * 39.346 + 7.) * 43758.5453);
          float Hi = R * (.26 + .4 * h1) * op, hh = p.z / max(Hi, .001);
          if (hh < -.1 || hh > 1.05) continue;
          float ab = ((idx + .5 + (h3 - .5) * .6) / N - .5) * 6.2832 - tw, rb = 1.1 + (h2 - .5) * .14;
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
        vec3 outer = mix(vec3(.75, .12, .02), vec3(1.4, .5, .1), clamp(d * .8, 0., 1.)), inner = vec3(1.7, 1.25, .6);
        gCol = mix(outer, inner, clamp(core * 1.2, 0., 1.));
        return d * 1.3;
      }` : `
      float dens(vec3 p){
        vec2 v = p.xy - VC.xy; float R = VC.z, r = length(v) / R, a = atan(v.y, v.x), op = VC.w;
        float tw = a + 4. / (r + .35) - time * 1.1;                                          // 外から中心へ巻く腕
        float surf = -${DEP} * R * exp(-r * r * 2.) * op;                                    // 漏斗の面：中心ほど深く落ちこむ
        float dz = (p.z - surf) / (R * .15);
        float lim = 1. + (n3(vec3(cos(a) * 2., sin(a) * 2., time * .3)) - .5) * .12;         // ふちはなめらかに波うつ
        float arm = .5 + .5 * sin(tw * 3. + (n3(vec3(cos(tw), sin(tw), r * 1.2 - time * .2)) - .5) * 2.);
        vec3 sq = vec3(cos(tw) * 5.5, sin(tw) * 5.5, r * 1.6 - time * .12);                // 腕に沿って細い筋が流れる（腕の向きにゆるく、横に細かく）
        float st = n3(sq) * .6 + n3(sq * 2.1 + 5.) * .4;
        float edgeR = smoothstep(1.12 * lim, .9 * lim, r), coreR = smoothstep(.0, .1, r);
        float armK = pow(arm, 2.2);
        float body = exp(-dz * dz) * edgeR * coreR * (.04 + 2.3 * armK * (.3 + 1.05 * st)) * op;
        float thr = exp(-r * r * 140.) * exp(-pow((p.z - surf) / (R * .28), 2.)) * op;       // 中心の深い光の芯（小さく細い）
        float lip = exp(-dz * dz * .8) * smoothstep(.62, .96, r) * smoothstep(1.14 * lim, .96 * lim, r) * (.35 + .65 * st) * (.5 + .5 * arm) * op;   // ふちの明るい肩（腕と筋で途切れる）
        vec3 c = mix(vec3(.01, .03, .2), vec3(.03, .12, .58), st);                             // 濃い青
        c = mix(c, vec3(.05, .5, 1.05), smoothstep(.35, .9, armK));                            // 水色
        c = mix(c, vec3(.45, .85, 1.15), smoothstep(.72, 1., armK) * smoothstep(.35, .75, st)); // 腕の芯の明るい筋
        c *= mix(.32, 1., smoothstep(.03, .6, r));                                             // 中心へ向かって暗く、深く
        float mi = MX * smoothstep(.05, .5, r);                                                // 素材の2色の光が、腕に乗って渦を巻きながら溶け合う（外ほど色、中心は白へ）
        vec3 mc = mix(LC[0], LC[1], .5 + .5 * sin(tw * 2. + time * .8)) * 1.5; c = mix(c, mc * (.5 + .9 * armK), mi * .75);
        float shd = exp(-dz * dz * .35) * smoothstep(.98, 1.12, r) * smoothstep(1.55, 1.18, r) * (.35 + .65 * st) * op * .55;   // 渦の外の暗い影（ふちの明るさを引き立て、盤から渦を浮かせる）
        float d = body + thr * 1.1 + lip * .55 + shd;
        gCol = (c * body + vec3(.55, .9, 1.25) * thr * 1.1 + mix(vec3(.15, .6, 1.1), mc * .9, mi * .5) * lip * .55 + vec3(.004, .006, .03) * shd) / max(d, 1e-4);
        gCol += vec3(.8, .95, 1.25) * FL * exp(-r * r * 3.) * exp(-dz * dz * .1) * .45;       // 混ざりきった時の閃光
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
            vec3 col = gCol * ${flame ? '1.1' : '.95'};
            for (int j = 0; j < 2; j++) { vec3 dd = (p - vec3(LS[j].xy, K * .6)) / K; col += LC[j] * LS[j].w * exp(-dot(dd, dd) * .6) * 1.1; }
            float a = 1. - exp(-d * ${flame ? '9.' : '9.'} * dt / VC.z); acc += (1. - A) * a * col; A += (1. - A) * a;
          }
          tt += dt;
        }
        if (A < .004) discard;
        vec3 pe = ro + rd * ta; float fe = smoothstep(.0, VC.z * .3, min(min(pe.x - bmin.x, bmax.x - pe.x), min(pe.y - bmin.y, bmax.y - pe.y)));
        gl_FragColor = vec4(acc / A, min(1., A * 1.05) * k * fe);
      }`.replaceAll('${STEPS}', String(STEPS)) }));
  m.position.set(c.x, c.y, (bmin.z + bmax.z) / 2); m.renderOrder = order; m.frustumCulled = false; m.visible = false; scene.add(m);
  return { m, u };
}

function panel(C, pick) {
  const box = document.createElement('div');
  box.id = 'fusion'; box.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:8;display:none';
  const css = document.createElement('style');
  css.textContent = `html,body{user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
#fusion button{position:absolute;left:0;top:0;margin:0;padding:0;border:0;background:none;min-height:0;touch-action:manipulation;pointer-events:auto;cursor:pointer;border-radius:8px}
#fusion button:focus-visible{outline:3px solid #fff;outline-offset:2px}
#fusion .cap{position:absolute;left:50%;transform:translateX(-50%);padding:1px 8px 2px;border-radius:9px;background:#2a5fb8;color:#fff;font-size:12px;font-weight:800;line-height:1.4;white-space:nowrap;box-shadow:0 0 10px rgba(0,0,0,.6);pointer-events:none}
#fusion .ask{position:absolute;left:50%;top:54px;transform:translateX(-50%);padding:5px 14px 6px;border-radius:12px;background:rgba(8,12,34,.9);border:2px solid #6fb4ff;color:#fff;font-size:15px;font-weight:800;line-height:1.35;white-space:nowrap;box-shadow:0 0 18px rgba(80,160,255,.45);pointer-events:none}
#fusion .ask i{font-style:normal;font-size:12px;opacity:.8;margin-left:8px}
#fusion button.back{left:50%;top:96px;transform:translateX(-50%);padding:6px 16px 7px;min-height:44px;border-radius:12px;background:rgba(8,12,34,.94);border:2px solid #6fb4ff;color:#fff;font-size:14px;font-weight:800;line-height:1.3;white-space:nowrap;box-shadow:0 0 14px rgba(80,160,255,.4)}`;
  box.appendChild(css);
  const ask = document.createElement('div'); ask.className = 'ask'; ask.setAttribute('role', 'status'); box.appendChild(ask);
  const back = document.createElement('button'); back.type = 'button'; back.className = 'back'; back.dataset.i = -1; back.textContent = '↩ 選び直す'; back.setAttribute('aria-label', '選んだ素材を取り消して選び直す'); back.style.display = 'none'; box.appendChild(back);
  const spots = [];
  const sync = list => {
    while (spots.length < list.length) {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.i = spots.length;
      const cap = document.createElement('span'); cap.className = 'cap'; cap.textContent = '素材';
      box.appendChild(b); box.appendChild(cap); spots.push({ b, cap });
    }
    spots.forEach((s, i) => { s.b.setAttribute('aria-label', list[i] && list[i].mat >= 0 ? `手札の${list[i].el.getAttribute('aria-label') || 'カード'}を素材にする` : ''); });
  };
  box.addEventListener('pointerdown', e => { const el = e.target.closest('button'); if (el && e.isPrimary && !(e.button > 0)) pick(+el.dataset.i); });
  box.addEventListener('click', e => { const el = e.target.closest('button'); if (el && e.detail === 0) pick(+el.dataset.i); });
  C.ui.appendChild(box);
  return { box, spots, ask, back, sync };
}

export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene, camera } = st, C = ctx.fusion;
  const board = at3d(ctx.board) || { x: 0, y: 0, w: 5.6, h: 8 }, bx = board.x, by = board.y, bh = board.h;
  const cc = ctx.cast, to = cc ? cc.to : { x: bx, y: by - bh * .28, w: .7 }, K = to.w / .86, kc = to.w / CW;
  const back = tex(cardBack());
  const gy = cc ? cc.gy : { x: bx + board.w * .4, y: by - bh * .4, w: .6 };
  const rectOf = e => e && e.getBoundingClientRect();
  const ex = (C.extra && at3d(rectOf(C.extra))) || { x: bx - board.w * .4, y: by - bh * .4, w: gy.w };
  const zr = C.zone && rectOf(C.zone), zn = (zr && at3d(zr)) || { x: bx, y: by - bh * .14, w: to.w, h: to.w * CH / CW };
  zn.w = Math.min(zn.w, (zn.h || zn.w * CH / CW) * CW / CH);
  const R = board.w * .3, c0 = V(bx, by, 0);

  const bg = floor(scene, K, c0, R), fogFar = fogBox(scene, board, K, 'far', -1.4), fogMid = fogBox(scene, board, K, 'mid', -1.3), fogFront = fogBox(scene, board, K, 'front', 4), FOGS = [fogFar, fogMid, fogFront];
  const vor = vortex(scene, c0, R, 2.2, false), flm = vortex(scene, c0, R, 2.3, true), VORS = [vor, flm];
  const motes = softMotes(scene, LIGHT ? 160 : 320, { order: 4.4 }), burst = softMotes(scene, LIGHT ? 80 : 160, { order: 4.7 });

  const make = (face, fade) => { const holder = new THREE.Group(), card = makeCard(tex(face), back); for (const m of card.children) { m.renderOrder = 4.5; m.material.depthWrite = false; } holder.add(card); scene.add(holder); holder.visible = false; return { holder, card }; };
  const mats = C.mats.map(d => make(d.face)), fusC = make(C.fus.face), castCard = cc ? make(cc.face) : null;

  /* ---- 選ぶ（素材にする手札2枚：1回目のタップで大きく、2回目で確定。選び直せる） ---- */
  const sel = { pre: -1, picks: [] };
  let cur = 0, onUi = () => {}, handShift = 0;
  const choosing = () => cur >= HOLD - 1 && cur <= HOLD + 1 && sel.picks.length < 2;
  const lastR = new Map(), liveRect = el => { const b = el.getBoundingClientRect(); if (b.width > 2 && b.height > 2) { const o = { left: b.left, top: b.top, width: b.width, height: b.height, bottom: b.bottom }; lastR.set(el, o); return o; } return lastR.get(el) || b; };
  const applyPre = list => list.forEach((h, k) => { const on = k === sel.pre, e = h.el; e.style.transition = 'scale .2s ease, translate .2s ease'; let dx = 0; if (on) { const had = e.style.translate; e.style.translate = ''; const r = e.getBoundingClientRect(), g = r.width * .09; dx = Math.min(0, innerWidth - 8 - (r.right + g)) + Math.max(0, 8 - (r.left - g)); e.style.translate = had; } e.style.scale = on ? '1.18' : ''; e.style.translate = on ? dx.toFixed(1) + 'px -18px' : ''; e.style.zIndex = on ? '60' : ''; });
  const ui = panel(C, i => {
    if (!choosing()) return; const list = C.list();
    if (i < 0) { if (sel.pre >= 0) sel.pre = -1; else if (sel.picks.length) { const e = sel.picks.pop(); e.style.outline = ''; } applyPre(list); onUi('back'); ctx.redraw?.(); return; }
    const h = list[i]; if (!h || h.mat < 0 || sel.picks.includes(h.el)) return;
    if (sel.pre !== i) { sel.pre = i; applyPre(list); onUi('pick'); ctx.redraw?.(); return; }   // 1回目のタップ：その札を大きくする。2回目で確定
    sel.picks.push(h.el); h.el.style.outline = '3px solid #6fb4ff'; sel.pre = -1; applyPre(list); onUi('place'); ctx.redraw?.(); });
  const raiseHand = want => {
    const hb = C.hand; if (!hb) return;
    if (want && !handShift) { const low = Math.max(...[...hb.children].map(c => c.getBoundingClientRect().bottom)); handShift = Math.min(300, Math.max(0, low - (innerHeight - 14)) + 34); hb.style.transition = 'transform .35s ease'; hb.style.transform = `translateY(${-handShift}px)`; }
    else if (!want && handShift) { hb.style.transition = 'transform .35s ease'; hb.style.transform = ''; handShift = 0; }
  };
  const drawPanel = (t, list) => {
    const showing = t >= HOLD - 700 && t < HOLD + 400;
    if (ui.box.style.display !== (showing ? '' : 'none')) ui.box.style.display = showing ? '' : 'none';
    ui.sync(list);
    if (!showing) return;
    const waiting = choosing(); raiseHand(waiting);
    const a = seg(t, HOLD - 600, HOLD - 200) * (1 - seg(t, HOLD, HOLD + 250));
    ui.ask.style.opacity = waiting ? 1 : a; ui.ask.textContent = ''; ui.ask.append(`素材にする手札を選ぶ（${sel.picks.length}/2）`); { const i = document.createElement('i'); i.textContent = sel.pre >= 0 ? 'もう1回タップで決定' : 'タップで大きく'; ui.ask.append(i); }
    const canBack = waiting && (sel.pre >= 0 || sel.picks.length > 0); ui.back.style.display = canBack ? '' : 'none'; ui.back.style.pointerEvents = canBack ? 'auto' : 'none';
    ui.spots.forEach(({ b, cap }, i) => {
      const e = list[i]; if (!e || e.mat < 0) { b.style.display = cap.style.display = 'none'; return; }
      b.style.display = cap.style.display = '';
      const r = liveRect(e.el), done = sel.picks.includes(e.el), on = waiting && !done;
      b.style.pointerEvents = on ? 'auto' : 'none';
      const w = Math.max(44, r.width * .55 + 8), h = Math.max(44, Math.min(r.height, innerHeight - r.top) + 8);
      let wx = w, lx = r.left + r.width / 2 - w / 2;   // 隣の素材の札と重なる時は、その左端までに収め、44px 未満なら左へ広げる（どちらも押せるように）
      const nx = list.find((q, j) => j > i && q.mat >= 0); if (nx) { const nr = liveRect(nx.el), nl = nr.left + nr.width / 2 - Math.max(44, nr.width * .55 + 8) / 2; if (lx + wx > nl) { wx = Math.max(44, nl - lx); lx = Math.min(lx, nl - wx); } }
      b.style.width = wx + 'px'; b.style.height = h + 'px'; b.style.transform = `translate(${lx}px,${r.top + Math.min(r.height, innerHeight - r.top) / 2 - h / 2}px)`;
      const glow = done ? '0 0 0 3px #6fb4ff, 0 0 18px 4px rgba(90,170,255,.8)' : on ? '0 0 0 3px #bcd8ff, 0 0 18px 4px rgba(120,180,255,.6)' : '';
      if (e.el.style.boxShadow !== glow) e.el.style.boxShadow = glow;
      cap.style.left = (r.left + r.width / 2) + 'px'; cap.style.top = Math.max(60, r.top - 20) + 'px'; cap.textContent = done ? '素材✓' : '素材';
      let capA = (waiting || done) && (sel.pre < 0 || sel.pre === i || done) ? 1 : 0;
      if (capA > 0 && sel.pre !== i && list.some((q, j) => j > i && q.mat >= 0 && Math.abs(liveRect(q.el).left + liveRect(q.el).width / 2 - (r.left + r.width / 2)) < (cap.offsetWidth || 64) + 8)) capA = 0;   // 隣の札のラベルと重ならないように
      cap.style.opacity = capA;
    });
  };

  /* ---- 札の姿 ---- */
  const inv = new THREE.Matrix4(), Qf = new THREE.Quaternion(), Qc = new THREE.Quaternion(), Qp = new THREE.Quaternion(), Qa = new THREE.Quaternion(), Qb = new THREE.Quaternion(), Zs = V(0, 0, 1), Xs = V(1, 0, 0);
  const faceQ = o => { const parent = bg.m.parent; parent.updateMatrixWorld(); camera.updateMatrixWorld(); Qp.setFromRotationMatrix(parent.matrixWorld); Qc.copy(camera.quaternion); return o.copy(Qp).invert().multiply(Qc); };
  const surfZ = (r, op) => -.55 * R * Math.exp(-(r / R) * (r / R) * 2.3) * op;   // 漏斗の面の高さ
  const vOpen = t => io(seg(t, OP0, OP1)) * (1 - io(seg(t, CLOSE0, CLOSE1)));
  /** 素材 i の姿（時刻 tt）：墓地の山から飛び出す → 渦のふちを回りながら中心へ → 小さくなって混ざる */
  /** 手札の画面の位置 → 盤の座標（素材が手札から飛び出す始点。手札の札の実寸に合わせる） */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(V(0, 0, 1), 0), tinv = new THREE.Matrix4(), Pa = V(0, 0, 0), Pb = V(0, 0, 0);
  const onScreen = (sx, sy, z, o) => { const parent = bg.m.parent; parent.updateMatrixWorld(); camera.updateMatrixWorld(); ray.setFromCamera(ndc.set(sx / innerWidth * 2 - 1, 1 - sy / innerHeight * 2), camera); ray.ray.applyMatrix4(tinv.copy(parent.matrixWorld).invert()); plane.constant = -z; return ray.ray.intersectPlane(plane, o) || o.set(bx, by - bh * .5, z); };
  const hsC = [];
  const handStart = i => {
    if (hsC[i]) return hsC[i];
    const h = C.list(true).filter(q => q.mat >= 0)[i], r = h && lastR.get(h.el), z0 = .9 * K;
    const cx = r ? r.left + r.width / 2 : innerWidth * (.62 + .12 * i), cy = r ? r.top + r.height / 2 : innerHeight * .86, w = r ? r.width : innerWidth * .22;
    onScreen(cx, cy, z0, Pa); const x = Pa.x, y = Pa.y; onScreen(cx + 100, cy, z0, Pb); const sc = Pa.distanceTo(Pb) / 100;
    const o = { x, y, z: z0, s: w * sc / CW }; if (cur >= OUT0) hsC[i] = o; return o;
  };
  const matPos = (i, tt) => {
    const mp = {}, hs = handStart(i);
    const o = io(seg(tt, OUT0 + i * 140, OUT1 + i * 140)), sp = seg(tt, SP0 + i * 60, MIX), q = inn(sp), ang = i * Math.PI + .7 + q * 8.5 + sp * 2.2, rr = R * 1.05 * (1 - q * .97);
    const sx = c0.x + Math.cos(ang) * rr, sy = c0.y + Math.sin(ang) * rr, op = 1;
    mp.x = lerp(hs.x, sx, o); mp.y = lerp(hs.y, sy, o); mp.o = o;
    mp.hov = (.5 * K + Math.sin(o * Math.PI) * .55 * K) * (1 - q * .85);
    mp.z = lerp(hs.z, Math.max(surfZ(rr, op) + .1 * K, 0) + mp.hov, o) * (1 - q * .1) + Math.min(0, surfZ(rr, op)) * q * .0;
    mp.s = lerp(hs.s, kc * 1.75, o) * (1 - q * .88); mp.ang = ang; mp.q = q;
    mp.v = io(seg(tt, OUT0 + i * 140 - 60, OUT0 + i * 140 + 200)) * (1 - inn(seg(tt, MIX - 380, MIX)));
    return mp;
  };
  const lamp = [V(0, 0, 0), V(0, 0, 0)], LSV = [new THREE.Vector4(), new THREE.Vector4()];
  let idle = 0, lastW = 0, addedHand = false, matsOut = false, landOn = false;
  const draw = t => {
    cur = t;
    { const w = performance.now(), dw = Math.min(100, w - (lastW || w)); lastW = w; if (choosing()) idle += dw; }
    const ta = Math.max(0, t) + idle, clock = ta / 1000;
    if (!addedHand) { addedHand = true; C.add(true); }
    const list = C.list();
    const mo = t >= OUT0; if (mo !== matsOut) { matsOut = mo; C.discard(mo ? list.filter(h => h.mat >= 0).map(h => h.el) : [], mo); }
    if (t < HOLD - 700 && handShift) raiseHand(false);
    { const parent = bg.m.parent; if (parent) { parent.updateMatrixWorld(); inv.copy(parent.matrixWorld).invert(); for (const f of [...FOGS, ...VORS]) f.u.uW.value.copy(inv); } }
    const dim = io(seg(t, 0, 750)) * (1 - io(seg(t, END - 900, END - 100)));
    const op = vOpen(t), fogK = io(seg(t, 80, 900)) * (1 - io(seg(t, END - 900, END - 100)));
    const sp = io(seg(t, 80, 1700)), Rs = lerp(0, 36, sp) * K / .7;
    motes.begin(); burst.begin();

    // 光（素材の2色）：素材が回る間は素材のそば → 混ざったら中心から選んだ場所へ広がる
    const carry = io(seg(t, MIX + 200, LAND0)), fade = 1 - io(seg(t, LAND1 + 300, END - 300));
    for (let i = 0; i < 2; i++) {
      let x, y, a;
      if (t < MIX) { const p = matPos(i, t); x = p.x; y = p.y; a = .85 * p.v * io(seg(t, SP0, SP0 + 400)); }
      else { const sd = i ? 1 : -1, spread = out(seg(t, MIX + 200, LAND1 + 400)); x = lerp(c0.x, zn.x, carry) + sd * K * .55 * spread; y = lerp(c0.y, zn.y, carry) + (i ? .2 : -.2) * K * spread; a = (1.5 * io(seg(t, MIX - 200, MIX + 500)) * (1 - .3 * spread)) * fade; }
      LSV[i].set(x, y, 0, a);
    }
    bg.u.alpha.value = .97 * dim; bg.u.time.value = clock; bg.m.visible = dim > .002; bg.m.position.set(0, 0, 0); bg.u.SP.value.set(bx, by - bh * .1, Rs);
    bg.u.VC.value.set(c0.x, c0.y, R, op); for (let i = 0; i < 2; i++) bg.u.LS.value[i].copy(LSV[i]);
    const spin = (() => { let s = 0; const n = 24, d = Math.max(0, t) / n; for (let k = 0; k < n; k++) s += (.3 + 1.3 * vOpen((k + .5) * d)) * d; return s / 1000; })() + idle * .0016;
    for (const f of FOGS) {
      f.u.time.value = clock; f.u.SP.value.set(bx, by - bh * .1, Rs); f.u.VC.value.set(c0.x, c0.y, R, op); f.u.spin.value = spin; f.m.visible = fogK > .01;
      for (let i = 0; i < 2; i++) f.u.LS.value[i].copy(LSV[i]);
    }
    fogFar.u.k.value = fogK * .9; fogMid.u.k.value = fogK; fogFront.u.k.value = fogK * .8;
    for (const v of VORS) { v.u.time.value = clock; v.u.VC.value.set(c0.x, c0.y, R, op); v.u.k.value = op > .01 ? Math.min(1, op * 1.4) * dim : 0; v.m.visible = v.u.k.value > .004; v.u.FL.value = io(seg(t, MIX - 250, MIX + 150)) * (1 - io(seg(t, MIX + 150, FLASH1))); v.u.MX.value = io(seg(t, SP0 + 500, MIX - 100)) * (1 - io(seg(t, MIX + 100, MIX + 900))); for (let i = 0; i < 2; i++) v.u.LS.value[i].copy(LSV[i]); }

    // 素材：墓地の山から飛び出して渦のふちを回り、中心へ引きこまれる
    mats.forEach((o, i) => {
      const p = matPos(i, t), show = t >= OUT0 + i * 140 - 60 && t < MIX && p.v > .003;
      o.holder.visible = show; if (!show) return;
      o.holder.position.set(p.x, p.y, p.z);
      Qa.setFromAxisAngle(Zs, p.ang + Math.PI / 2); Qb.setFromAxisAngle(Xs, (.55 * (1 - p.q) + .2) * (i ? -1 : 1)); faceQ(Qf); o.holder.quaternion.copy(Qa).multiply(Qb).slerp(Qf, lerp(1, .62 - p.q * .2, p.o));   // 渦のふちを回りながらも、札の絵が読めるようカメラ寄りに向ける
      o.card.scale.setScalar(p.s); o.card.opacity(p.v);
      // 尾（素材の属性の光の粒）
      if (t > SP0) for (let j = 1; j < 30; j++) { const tp = Math.max(SP0, t - j * 16), q2 = matPos(i, tp), f = (1 - j / 30) * p.v * .8; motes.put(q2.x, q2.y, Math.max(.05, q2.z - .1 * K), K * (.17 - j * .004), i ? [1.8, 1.1, .3] : [.9, .45, 1.9], f * .4); }
      if (t < OUT1 + 200) for (let j = 1; j < 8; j++) { const tp = Math.max(OUT0, t - j * 30), q2 = matPos(i, tp); motes.put(q2.x, q2.y, q2.z, K * .22, i ? [1.4, .9, .3] : [.7, .35, 1.5], (1 - j / 8) * p.v * .5); }
    });
    // 外の炎から舞い上がる火の粉（橙の細かい粒。渦のふちから立ちのぼる）
    if (op > .02) for (let n = 0; n < (LIGHT ? 24 : 56); n++) { const a = H(n * 1.7) * 6.283 + clock * (.25 + H(n + 5) * .2), rr = R * (1.05 + H(n + 1) * .6), f = (clock * (.3 + H(n + 2) * .4) + H(n + 3)) % 1; burst.put(c0.x + Math.cos(a) * rr * (1 - f * .12), c0.y + Math.sin(a) * rr * (1 - f * .12), f * 1.7 * K + .05, K * (.035 + H(n + 4) * .05), [2., .85, .22], Math.sin(f * Math.PI) * op * .9); }
    // 混ざりきる：2色の粒が中心から広がる
    const boom = seg(t, MIX - 100, MIX + 900);
    if (boom > 0 && boom < 1) for (let n = 0; n < 70; n++) { const b = H(n * 5.3 + 1), a = H(n * 3.1) * 6.283 + out(boom) * 2.2 * (1.2 - b), r = out(boom) * (.2 + b * 1.7) * K * 1.5; burst.put(c0.x + Math.cos(a) * r, c0.y + Math.sin(a) * r, (.15 + H(n + 9) * .9) * K * (1 + boom), K * (.07 + H(n + 4) * .1), n % 2 ? [1.7, 1., .3] : [.9, .45, 1.9], (1 - boom) * .8); }

    // 融合モンスター：EXの山から渦の上へ → 場所へ降りる
    const fusAt = (tt, clk) => {
      const up = io(seg(tt, BORN, UP1)), go = io(seg(tt, LAND0, LAND1)), hz = 1.4 * K + Math.sin(clk * 1.6) * .05 * K, bx0 = lerp(ex.x, c0.x, up), by0 = lerp(ex.y, c0.y, up), bz0 = lerp(.09, hz, out(seg(tt, BORN, UP1)));
      return { up, go, x: lerp(bx0, zn.x, go), y: lerp(by0, zn.y, go), z: lerp(bz0, .05, go) + Math.sin(go * Math.PI) * .5 * K, s: lerp(lerp(ex.w / CW, kc * 1.9, up), zn.w / CW, go) };
    };
    const fv = io(seg(t, BORN - 50, BORN + 250)) * (1 - seg(t, LAND1 - 60, LAND1));
    const fsh = t >= BORN - 50 && t < LAND1 && fv > .003;
    fusC.holder.visible = fsh;
    if (fsh) {
      const f = fusAt(t, clock);
      fusC.holder.position.set(f.x, f.y, f.z);
      faceQ(Qf); Qa.identity();
      fusC.holder.quaternion.copy(Qa).slerp(Qf, f.up * (1 - f.go));
      fusC.card.scale.setScalar(f.s); fusC.card.opacity(fv);
      // 光の尾：移動の間、札のあとに2色の柔らかい光が流れて渦を巻く（EXから渦の上へ、渦の上から場所へ）
      const mv = Math.max(seg(t, BORN, UP1) * (1 - seg(t, UP1 - 250, UP1)), seg(t, LAND0, LAND1));
      if (mv > .02) for (let j = 1; j < 34; j++) { const tp = t - j * 18, g = fusAt(tp, tp / 1000), w = (1 - j / 34), sw = Math.sin(j * .5 + clock * 6) * K * .07 * w; motes.put(g.x + sw, g.y - sw * .6, Math.max(.05, g.z - .15 * K) + w * .1 * K, K * (.2 - j * .004) * (.7 + .5 * w), j % 2 ? [1.8, 1.1, .35] : [.95, .5, 1.9], w * w * .75 * Math.min(1, mv * 2.2)); }
      // 立ち上がる光：2色の光の粒が札のまわりを昇る
      if (t < LAND1) for (let n = 0; n < 40; n++) { const a = H(n * 2.9) * 6.283 + clock * (.8 + H(n) * .6), r = (.35 + H(n + 3) * .7) * K * (1.1 - f.go * .4), fr = (clock * (.4 + H(n + 7) * .4) + H(n + 1)) % 1; motes.put(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r * .8, f.z - .2 * K + fr * 1.5 * K, K * (.06 + H(n + 5) * .08), n % 2 ? [1.7, 1., .3] : [.9, .45, 1.9], Math.sin(fr * Math.PI) * f.up * (1 - f.go * .6) * .8); }
    }
    const landed = t >= LAND1; if (landed !== landOn) { landOn = landed; C.land(landed); }
    // 降りた時の光の粒
    const lt = seg(t, LAND1 - 100, LAND1 + 900);
    if (lt > 0 && lt < 1) for (let n = 0; n < 64; n++) { const a = H(n * 4.7) * 6.283 + out(lt) * .6, r = out(lt) * (.3 + H(n + 2) * 1.9) * K; burst.put(zn.x + Math.cos(a) * r, zn.y + Math.sin(a) * r * .8, (.05 + H(n + 6) * .5) * K, K * (.06 + H(n + 8) * .1), n % 2 ? [1.7, 1., .3] : [.9, .45, 1.9], (1 - lt) * .7); }
    motes.end(); burst.end();

    // 発動した札：墓地へ
    if (castCard) {
      const g = io(seg(t, CAST, CAST + 900));
      castCard.holder.visible = t >= 0 && t < CAST + 910; castCard.holder.scale.set(1, 1, 1); castCard.holder.quaternion.identity();
      castCard.holder.position.set(lerp(to.x, gy.x, g), lerp(to.y, gy.y, g), .09 + Math.sin(g * Math.PI) * .9);
      castCard.card.scale.setScalar(lerp(kc, gy.w / CW, g)); castCard.card.opacity(1 - io(seg(t, CAST + 660, CAST + 900)));
    }
    // 墓地：素材が混ざって消えると＋2、発動した札も届くと＋1。EX：融合モンスターが出ると−1
    C.counts(t >= OUT0, (t >= MIX - 300 ? 2 : 0) + (t >= CAST + 900 ? 1 : 0), t >= BORN, t >= CAST + 900);
    drawPanel(t, C.list());
    st.render(t > MIX - 80 && t < MIX + 350 ? .014 * Math.exp(-(t - MIX + 80) / 150) : t > LAND1 - 40 && t < LAND1 + 400 ? .012 * Math.exp(-(t - LAND1 + 40) / 130) : 0);
  };
  st.render(0);
  const layout = (W_, H_, buf) => st.layout(W_, H_, buf);
  return {
    end: END, hold: HOLD, layout, draw,
    low: [bg.m, fogFar.m, fogMid.m],
    light: t => { const dim = io(seg(t, 0, 750)), done = io(seg(t, END - 900, END - 100)); return 1 - dim * .84 * (1 - done); },
    chosen: () => sel.picks.length >= 2,
    times: { OPEN: OP1, HOLD, MIX, BORN, LAND: LAND1, CAST, END },
    listen(f) { onUi = f; },
    reset() { hsC.length = 0; idle = 0; sel.pre = -1; for (const e of sel.picks) e.style.outline = ''; sel.picks = []; addedHand = false; matsOut = false; landOn = false; raiseHand(false); C.discard([], false); C.restore(); C.land(false); for (const h of C.list()) h.el.style.boxShadow = ''; C.counts(false, 0, false, false); },
    close() { ui.box.style.display = 'none'; },
    result: () => sel.picks.slice(),
    warm: [300, 900, 1600, HOLD, HOLD + 1200, MIX - 200, MIX + 200, BORN + 600, LAND0 + 400, LAND1 + 100, CAST + 500],
    cues: [], breaks: [], arrive: [],
  };
}
