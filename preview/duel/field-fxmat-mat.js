// 陵墓の見本用の写し（lab-fxmat-mat.js に setFloor を足しただけ。見本ページ field-table.html が、本番の部品の代わりに読む）
// 【演出つきの電子盤の見本（演出 12-20）】lab-panelmat.js の写し。足したもの：①溶けて消える（setDis）＝演出の間だけ今までの卓へ戻す案1 ②演出の絵を点の光の地図へ入れる（setFx）＝点々で演出を描く案2。もとの lab-panelmat.js は触らない。
// 電子パネルのプレイマット（デモ。12-17 先輩の注文：小さい四角い電子パネルを敷き詰め、その上に曲線の枠が少し浮く。矢印は枠とカードの下のパネルが順に光って作る）
// 対戦にはまだつなぐ前の見本。今の卓（lab-table3d.js）は読むだけで、書き換えない。
//   mountPanelMat({ root })  … 本物の卓（shadowRoot）の盤の下に敷く（盤の傾きの行列を毎コマ読むので、26度でも45度でも同じ傾きでずれない）
//     返り値 api：setTurn(true|false)＝自分の番（自分の側が明るく・相手の側が暗い）／相手の番（その逆）、
//                 arrow({ from, to, kind:'target'|'attack' })＝from/to は置き場の名前（'0:mz:2' など）か { x, y }（マットの中心からの px）。
//                 青い細い矢印（効果の対象）／赤い太い矢印（攻撃）。元の置き場から相手の置き場へ、パネルが順に光って矢印の形になる、
//                 glow(key, on, kind?)＝その置き場の枠が光る、clear()＝矢印と枠の光を消す、stop()＝敷いたものを全部はがす
//   swatch(canvas, { area:'opp'|'own', level:'bright'|'dark', arrow:'target'|'attack' }) … 4つの組み合わせの見比べ用（lab-panelmat.html）
// 6素材：メイン背景＝敷き詰めたパネル（青／オレンジの場）・背景エフェクト＝パネルのまたたきと、光った矢印のまわりのにじみ・メインオブジェクト＝少し浮いた曲線の金属の枠
//        メインオブジェクトエフェクト＝枠の下に落ちる影と、光る時の枠のにじみ・サブオブジェクト＝矢印の先頭を走る光・メインエフェクト＝矢印が順に光って形になる動き
// 座標：原点＝マットの中心、X＝右、Y＝上（相手側が＋）、Z＝手前（高さ）。長さの単位は px（傾けていない盤の上の px）
import './lab-fx3d-flag.js';
import { THREE, environment, prepare3d } from './lab-3d.js';
// 3Dの面が同じコマに重なって0.3秒止まらないよう、そのコマですでに40ms以上使っていたら、この面の描きは次のコマへ回す（連続では回さない・残り表7・8番）
const gate3d = (key, now) => { const g = (globalThis.__fx3dGate ||= { now: -1, ms: 0, skip: {} }); if (g.now !== now) { g.now = now; g.ms = 0; } if (g.ms > 40 && !g.skip[key]) { g.skip[key] = 1; return false; } g.skip[key] = 0; return true; };
const spent3d = (now, ms) => { const g = globalThis.__fx3dGate; if (g && g.now === now) g.ms += ms; };

const COL = { opp: [.16, .5, 1], own: [1, .5, .1], target: [.25, .66, 1], attack: [1, .14, .1], steel: [.78, .82, .9] };
const HOLO = { opp: [.62, .86, 1], own: [1, .82, .6] };   // ホログラムの枠の色（相手側は青白・自分側は暖かい白）
const BRIGHT = .74, DARK = .07, FADE_OUT = 220, GAP = 260;   // 矢印：着いて消えるまで・次の1つまでの間（ミリ秒）
const BRIGHT_ = BRIGHT; const A_PANEL = .8;   // パネルのふだんの不透明度（下げるほど後ろが透ける。矢印・境目の光は濃く出る）   // 明るい側・暗い側の明るさ
const COMMON = `float waveOff(float x, float t){      // 青とオレンジの境目：不規則に押したり引いたりする波（ゆっくり強くなったり弱くなったり）
    float e = .6 + .4 * sin(t * .31 + 1.3 * sin(t * .17));
    return e * (.22 * sin(x * 8.3 + t * .85 + 1.6 * sin(t * .29)) + .14 * sin(x * 17.1 - t * 1.25 + 2.1 * sin(t * .23 + 1.)) + .06 * sin(x * 33. + t * 2.3 + 1.2 * sin(t * .41))); }
  float sdB(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
  float flowAt(vec2 c, float t){      // 床の上をゆっくり流れる光のゆらぎ（持ち上がり・明るさに使う）
    float fl = sin(c.x * 11. + c.y * 7. - t * .7) * sin(-c.x * 5. + c.y * 13. + t * .5 + 1.) + sin(length(c - vec2(.5 + .3 * sin(t * .21), .5 + .3 * cos(t * .17))) * 14. - t * 1.1);
    return clamp(.5 + .25 * fl, 0., 1.); }
  float vh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(vh(i), vh(i + vec2(1., 0.)), f.x), mix(vh(i + vec2(0., 1.)), vh(i + vec2(1.)), f.x), f.y); }
  float smokeAt(vec2 p, float t){      // 煙：ゆっくり流れ、自分の中でねじれて、立ちのぼる霧（ずらした網を重ねる）
    vec2 q = vec2(vn(p * 1.1 + vec2(t * .05, -t * .07)), vn(p * 1.1 + vec2(5.2 - t * .06, 1.3 + t * .04)));
    vec2 w = p + (q - .5) * 1.7 + vec2(.0, -t * .05);
    float f = .55 * vn(w * 1.3 + t * .03) + .3 * vn(w * 2.7 - vec2(t * .07, 0.)) + .15 * vn(w * 5.4 + vec2(0., t * .1));
    return smoothstep(.36, .82, f); }
  float sweepAt(vec2 c, float t){ return exp(-pow((fract(c.x * .55 - c.y * .3 - t * .055) - .5) * 5.5, 2.)); }      // 長く伸びた光の帯が、ときどき床をわたる
`;
/* 波は、電子パネルの点のオン・オフと明るさだけで見せる：列ごとの波の高さを、今と少し前（残像）の6つぶん、JS で表（uWave）にして渡す。
   行＝今・0.28秒前・…（5つ前まで）、R＝中央の境目（縦の位置の割合）、G＝奥の縁、B＝手前の縁（px） */
const WAVEU = `uniform sampler2D uWave;
  vec3 wv(float xn, float k){ return texture2D(uWave, vec2(xn, (k + .5) / 6.)).rgb; }
  float sdShape(vec2 p, float hx, float hh, vec3 w, float r){ float up = step(0., p.y); return sdB(vec2(p.x, p.y - mix(w.z, w.y, up)), vec2(hx, hh), r); }
  vec4 sideAt(float xn, float ys, float cellV){      // 点ごと：（自分の側か, 境目か, 波が通った後の残像の強さ, 残像の元の側）
    float vs = ys - wv(xn, 0.).x, own = step(vs, 0.), gap = step(abs(vs), cellV * 1.6), glow = 0., gown = 0.;
    for (int k = 1; k < 6; k++) { float o = step(ys - wv(xn, float(k)).x, 0.); if (abs(o - own) > .5) { float g = 1. - float(k - 1) / 5.; g *= g; if (g > glow) { glow = g; gown = o; } } }
    return vec4(own, gap, glow, gown); }
  vec2 edgeAt(vec2 p, float xn, float hx, float hh, float r){      // 点ごと：（今の縁の中か, 縁が通った後の残像の強さ）
    if (sdShape(p, hx, hh, wv(xn, 0.), r) <= 0.) return vec2(1., 0.);
    float g = 0.; for (int k = 1; k < 6; k++) { if (sdShape(p, hx, hh, wv(xn, float(k)), r) <= 0.) g = max(g, 1. - float(k - 1) / 5.); }
    return vec2(0., g); }
`;
const VERT = `varying vec3 vN; varying vec2 vU, vCell, vP, vW; varying float vSide, vH, vFl, vSw, vSm;
  uniform vec2 size; uniform float time;
  ${COMMON}
  void main(){ vec3 ip = instanceMatrix[3].xyz; vCell = (ip.xy + size * .5) / size; vP = ip.xy; vW = (instanceMatrix * vec4(position, 1.)).xy; vSide = ip.y / (size.y * .5); vN = normal; vU = uv; vH = position.z;
    vFl = flowAt(vCell, time); vSw = sweepAt(vCell, time); vSm = smokeAt(vCell * vec2(size.x / size.y, 1.) * 2.4, time);
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }`;
const FRAG = `precision highp float; varying vec3 vN; varying vec2 vU, vCell, vP, vW; varying float vSide, vH, vFl, vSw, vSm;
  ${COMMON}
  uniform float time, uFixed, uRad, uRound, uAlpha, uHH, uDis, uFxA, uFloor; uniform vec2 uLevel, size, grid; uniform sampler2D light; uniform vec3 cOpp, cOwn;
  ${WAVEU}
  float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float sdBox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
  void main(){
    vec2 ea = edgeAt(vP, vCell.x, size.x * .5, uHH, uRad); float cov = ea.x > .5 ? 1. : ea.y * .3;      // マットの外のふち：点のオン・オフ（縁が通った後は、暗い残像の点がしばらく残る）
    if (cov < .01) discard;
    { vec2 ed2 = min(vCell, 1. - vCell) * size / (size.y * vec2(.3, .3)); float ee = smoothstep(0., 1., min(ed2.x, ed2.y)); cov *= mix(1., ee * ee, uFxA); if (cov < .01) discard; }      // 演出の間：電子盤のふちは、四角く切れずに、卓へ溶けて消える
    if (uDis > .001) { float dth = hash(floor(vCell * grid) + vec2(3.7, 1.3)); if (dth < uDis * 1.3 - .14 + .14 * vSw) discard; }      // 案1：点が1つずつ消えて、今までの卓が現れる
    if (uFloor > .001) { float rr = length((vCell - .5) * size) / (length(size) * .5); float dth2 = rr + .06 * hash(floor(vCell * grid) + vec2(5.1, 2.9)); if (dth2 < uFloor * 1.12 - .04) discard; }      // 燃える縁に合わせて：床の点は、真ん中から外へ順に消える（ばらばらに消えるとモザイクに見える）      // 陵墓の見本：床の点だけが1つずつ消える（枠・中央の板は残す）
    vec4 sa = uFixed < 0. ? sideAt(vCell.x, vSide, 2. / grid.y) : vec4(uFixed, 0., 0., 0.);
    float own = sa.x, gap = sa.y, trail = sa.z, tOwn = sa.w;
    vec3 area = mix(cOpp, cOwn, own); area = mix(area, vec3(.55, .6, .7), gap * .4);
    float level = mix(uLevel.x, uLevel.y, own) * (1. - gap * .35) * (.8 + .34 * vFl + .5 * vSw + .6 * vSm) * (1. - uFxA * .98);
    float seam = gap;
    float h = hash(floor(vCell * grid)), tw = .88 + .12 * sin(time * (.8 + h * 1.8) + h * 40.);
    vec4 lmt = texture2D(light, vCell); vec3 lm = lmt.rgb * 1.5; float lane = lmt.a, li = max(lm.r, max(lm.g, lm.b));   // lane＝矢印のすぐわきの暗い溝（青の上の青・オレンジの上の赤でも埋もれない）
    vec3 col;
    if (vN.z > .5) {
      vec2 q = abs(vU - .5) * 2.; float rr = length(q), d = mix(max(q.x, q.y), rr, uRound);
      float fade = smoothstep(.22, .55, fwidth(vU.x));                                  // 画面で小さすぎるパネルは、柄を平らな色へ溶かす（モアレ止め）
      float inner = 1. - smoothstep(mix(.5, .7, uRound), mix(.64, .96, uRound), d), core = exp(-dot(q, q) * 1.6);
      inner *= mix(1., 1. - smoothstep(.9, 1., rr), uRound);                              // 丸：まるい形の外は台の色
      inner = mix(inner, .5, fade); core = mix(core, .45, fade); tw = mix(tw, 1., fade);
      vec3 base = vec3(.04, .055, .085) + vec3(.02, .03, .04) * h;
      float bev = smoothstep(.62, .84, d) * (1. - smoothstep(.86, 1., d)) * (1. - fade);
      base += bev * vec3(.12, .15, .22) * (.55 + .9 * (1. - vU.y) * (1. - vU.x * .6));          // 手前の上の縁だけ少し明るい（浮いた面）
      float rim = smoothstep(.25, .95, rr), glass = mix(1., .5 + .62 * rim, uRound * (1. - fade));            // 丸：ガラスの粒のように、ふちが明るく真ん中は少し透ける
      vec2 hp = (vU - .5) * 2. - vec2(-.32, .34); float spec = exp(-dot(hp, hp) * 10.) * uRound * (1. - fade) * inner;
      vec3 lit = area * level * tw * inner * (.5 + .7 * core) * glass * (1. - lane * .95) + (area * .6 + .4) * level * spec * (.42 + .9 * vSw + .5 * vFl) * (1. - lane);
      lit += lm * inner * (1.05 + 1.1 * core) + lm * .18 + vec3(.55, .3, .28) * li * li * inner * core;   // 矢印の芯は白く熱い
      lit += mix(cOpp, cOwn, tOwn) * mix(uLevel.x, uLevel.y, tOwn) * trail * .5 * inner * (.5 + .7 * core) * glass;   // 波が通った後の残像：前の側の色が、少し暗く残る
      lit += seam * step(.3, fract(h * 9. + time * (1.5 + h * 2.))) * (.6 + .4 * sin(time * 3. + vCell.x * 40. + h * 6.)) * vec3(.62, .5, 1.) * inner * (.45 + .9 * core) * (.5 * (uLevel.x + uLevel.y) + .3);   // 境目の波がしらは、青とオレンジが混ざって紫白く光る
      col = base * uAlpha + lit + area * level * .035 * (1. - lane);
      gl_FragColor = vec4(col, clamp(uAlpha + .16 * (1. - smoothstep(.1, .8, level)) + li * 1.3 * inner + seam * .25, 0., 1.)) * cov; return;
    } else {
      if (uRound > .5) discard;
      float sh = .55 + .45 * (vN.y * .5 + .5);
      col = (vec3(.025, .035, .055) + area * level * .06 * vH + lm * .22 * vH) * sh;
    }
    gl_FragColor = vec4(col * uAlpha, uAlpha) * cov;
  }`;
const HALO_V = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const HALO_F = `precision highp float; varying vec2 vUv;
  uniform float time, uFixed, uHalo, uRadH, uHH, uFxA; uniform vec2 uLevel, grid, size; uniform sampler2D light; uniform vec3 cOpp, cOwn;
  ${COMMON}
  ${WAVEU}
  float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main(){
    vec2 cg = vUv * grid, f = fract(cg) - .5, id = floor(cg), cc = (id + .5) / grid;
    float hcov; { vec2 ea = edgeAt((cc - .5) * size, cc.x, size.x * .5, uHH, uRadH); hcov = ea.x > .5 ? 1. : ea.y * .3; { vec2 ed2 = min(vUv, 1. - vUv) * size / (size.y * vec2(.3, .3)); float ee = smoothstep(0., 1., min(ed2.x, ed2.y)); hcov *= mix(1., ee * ee, uFxA); } if (hcov < .01) discard; }      // 角の外（パネルのない所）には、にじみを描かない（点のオン・オフ）
    vec4 sa = uFixed < 0. ? sideAt(cc.x, (cc.y - .5) * 2., 2. / grid.y) : vec4(uFixed, 0., 0., 0.);
    float own = sa.x, gap = sa.y;
    vec3 area = mix(cOpp, cOwn, own); area = mix(area, vec3(.55, .6, .7), gap * .4);
    float level = mix(uLevel.x, uLevel.y, own) * (1. - gap * .35) * (.8 + .34 * flowAt(vUv, time) + .5 * sweepAt(vUv, time) + .6 * smokeAt(vUv * vec2(size.x / size.y, 1.) * 2.4, time)) * (1. - uFxA * .98);
    float h = hash(id), tw = .88 + .12 * sin(time * (.8 + h * 1.8) + h * 40.), fade = smoothstep(.22, .55, fwidth(cg.x));
    vec2 q = f * 2.; float dot_ = mix(exp(-dot(q, q) * .85), .55, fade);
    vec2 tx = 1. / grid; vec4 acc = texture2D(light, vUv) * 2.; float wsum = 2.;
    for (int i = 0; i < 8; i++) { float a = float(i) * .7854; vec2 d = vec2(cos(a), sin(a));
      acc += texture2D(light, vUv + d * tx * 1.7); acc += texture2D(light, vUv + d * tx * 3.6) * .6; wsum += 1.6; }
    acc /= wsum;
    vec3 col = area * level * tw * dot_ * .2 * (1. - min(1., acc.a * 1.6)) * uHalo + acc.rgb * 1.5 * 1.1 * uHalo;      // 粒から、まわりへにじむ光（番でない側は暗いまま・矢印のわきは床のにじみを引く）
    float sm = smokeAt(vUv * vec2(size.x / size.y, 1.) * 2.4, time), sm2 = smokeAt(vUv * vec2(size.x / size.y, 1.) * 3.7 + 9., time * 1.3 + 40.);
    float lv = clamp(level, 0., 1.3);
    col += mix(area, vec3(.8, .86, 1.), .45) * (sm * .55 + sm2 * .3) * lv * .55 * uHalo * (1. - min(1., acc.a * 2.));      // 煙：番の側ほど濃く立ちのぼる（暗い側はうっすら）
    gl_FragColor = vec4(col * hcov, 1.);
  }`;
let FLOORP = 0;   // 陵墓の見本：床の点を消す割合（作り直された盤にも毎回かける）
const FRFADE = { value: 1 };   // 案1：置き場の枠（光の枠）を、点が溶ける間にすっと消す
/* 陵墓の見本：大オベリスクの画面の形（四角2つ）。枠の「面」（ホログラムの板・影）だけ、ここを抜いて柱を見せる。枠の線は残す */
const PQ = { value: Array.from({ length: 8 }, () => new THREE.Vector2()) }, PQS = { value: new THREE.Vector3(1, 1, 0) };
globalThis.__pq = pts => { if (!pts) { PQS.value.z = 0; return; } for (let i = 0; i < 8; i++) PQ.value[i].set(pts[i * 2], pts[i * 2 + 1]); PQS.value.set(innerHeight, Math.min(2, devicePixelRatio || 1), 1); };
const SHADOW = `varying vec2 v; uniform vec2 hf; uniform float rad, lit, t, uFr; uniform vec3 c, lc; uniform vec2 uPq[8]; uniform vec3 uPs;
  float quadIn(vec2 p, vec2 a, vec2 b, vec2 c2, vec2 d){ vec2 ce = (a + b + c2 + d) * .25; float m = 1e5; vec2 q0[4]; q0[0] = a; q0[1] = b; q0[2] = c2; q0[3] = d;
    for (int i = 0; i < 4; i++) { vec2 s = q0[i], e = i == 3 ? q0[0] : q0[i == 0 ? 1 : i == 1 ? 2 : 3]; vec2 ed = e - s; float len = max(length(ed), .001); float k = ed.x * (p.y - s.y) - ed.y * (p.x - s.x), kc = ed.x * (ce.y - s.y) - ed.y * (ce.x - s.x); m = min(m, k * (kc < 0. ? -1. : 1.) / len); } return m; }
  float sdBox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
  void main(){ vec2 p = (v - .5) * (hf * 2. + 80.); float d = abs(sdBox(p, hf, rad));
    float sh = exp(-pow(abs(sdBox(p - vec2(2., -7.), hf, rad)) / 7., 2.)) * .55;      // 浮いた枠が床に落とす影（少し手前下へずれる）
    float gl = (exp(-pow(d / 6., 2.)) * .8 + exp(-pow(d / 26., 2.)) * .35) * lit;       // 光る時のにじみ
    /* ホログラム：中央の段と同じ、うっすら透ける青い板＋縁の内側のにじみ＋細い走査線＋ときどき渡る光の帯 */
    float sd = sdBox(p, hf, rad), ins = 1. - smoothstep(-1.2, .6, sd);
    float rim = exp(-pow(max(-sd, 0.) / 7., 2.)) * .34, body = .07 + .09 * v.y, scan = .72 + .28 * sin(p.y * 1.57);
    float bnd = exp(-pow((fract((p.x * .6 + p.y) / 260. - t * .11) - .5) * 5.5, 2.)) * .09;
    float pm = 0.; if (uPs.z > .5) { vec2 fp = vec2(gl_FragCoord.x, uPs.x * uPs.y - gl_FragCoord.y) / uPs.y; pm = max(smoothstep(-8., 0., quadIn(fp, uPq[0], uPq[1], uPq[2], uPq[3])), smoothstep(-8., 0., quadIn(fp, uPq[4], uPq[5], uPq[6], uPq[7]))); }
    float fa = ins * (body * scan + rim + bnd) * (.8 + .6 * lit) * (1. - pm);
    float aw = max(fwidth(sd), .35), ln = (1. - smoothstep(1.7 - aw, 1.7 + aw, abs(sd)));     // 枠の線：図形でなく、距離から描く＝どの角度・倍率でも縁がなめらか
    float sa = sh * (1. - lit * .5) * (1. - pm), tb = sa + gl + fa; if (tb + ln < .004) discard;
    vec3 cf = mix(c, vec3(1.), .28), cb = (vec3(0., 0., .02) * sa + c * gl + cf * fa) / max(tb, .0001); float ab = clamp(tb, 0., 1.);
    float oa = ln + ab * (1. - ln); gl_FragColor = vec4((mix(lc, vec3(1.), .78) * ln + cb * ab * (1. - ln)) / max(oa, .0001), oa * uFr); }`;

/* 角丸の四角の輪郭の点（曲線の枠） */
function outline(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2; r = Math.min(r, w / 2 - .5, h / 2 - .5);
  s.moveTo(x + r, y); s.lineTo(-x - r, y); s.absarc(-x - r, y + r, r, -Math.PI / 2, 0); s.lineTo(-x, -y - r); s.absarc(-x - r, -y - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, -y); s.absarc(x + r, -y - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  const pts = s.getPoints(10).filter((p, i, a) => i === 0 || p.distanceTo(a[i - 1]) > .01);
  if (pts.length > 1 && pts[0].distanceTo(pts[pts.length - 1]) < .01) pts.pop();
  return pts;
}
/* 波の高さ（COMMON の waveOff と同じ式。表に入れるのは JS で計算する） */
const waveOff = (x, t) => { const e = .6 + .4 * Math.sin(t * .31 + 1.3 * Math.sin(t * .17)); return e * (.22 * Math.sin(x * 8.3 + t * .85 + 1.6 * Math.sin(t * .29)) + .14 * Math.sin(x * 17.1 - t * 1.25 + 2.1 * Math.sin(t * .23 + 1)) + .06 * Math.sin(x * 33 + t * 2.3 + 1.2 * Math.sin(t * .41))); };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* ---------- マット本体：パネル・枠・矢印の光の地図（盤にも見比べにも同じものを使う） ---------- */
// three の compileAsync は、組み立て中の材料を何度も見に行く。その間に材料や描く面を捨てると 'reading isReady' のエラーになる（chain-ask 844・演出係 12-24）→ 終わるまで捨てるのを待つ
let compiling = 0; const lateDrop = [];
const afterCompile = f => { if (compiling) lateDrop.push(f); else f(); };
export class PanelMat {
  /* detail＝パネルの細かさ（1＝はじめの大きさ・2＝半分・3＝3分の1。隙間はどれも ごく細い線） */
  constructor({ w, h, renderer, fixed = -1, cellMin = 9, maxCells = 4200, detail = 1, shape = 'square', edge = 0, edgeAmp = 0 }) {
    this.shape = shape;
    this.W = w; this.H = h; this.fixed = fixed; this.g = new THREE.Group(); this.detail = detail;
    this.unit = Math.max(cellMin, Math.sqrt(w * h / maxCells));            // 矢印の太さ・長さの基準（細かさを変えても矢印の大きさは同じ）
    const cell = this.unit / detail, cols = Math.max(4, Math.floor(w / cell)), rows = Math.max(4, Math.floor(h / cell));
    this.cols = cols; this.rows = rows; this.sx = w / cols; this.sy = h / rows; this.cell = (this.sx + this.sy) / 2;
    this.hgt = Math.max(1.2, this.cell * .3); this.levels = [DARK, BRIGHT]; this.target = [DARK, BRIGHT];
    this.data = new Uint8Array(cols * rows * 4); this.tex = new THREE.DataTexture(this.data, cols, rows, THREE.RGBAFormat); this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter; this.tex.needsUpdate = true; if (this.tex2) this.tex2.needsUpdate = true;
    this.arrows = []; this.frames = new Map(); this.dirty = true; this.litKeys = new Map();
    const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0, .5);
    this.uni = { time: { value: 0 }, uFixed: { value: fixed }, uRad: { value: Math.min(w, h) * .05 }, uRound: { value: shape === 'round' ? 1 : 0 }, uAlpha: { value: A_PANEL }, uLevel: { value: new THREE.Vector2(DARK, BRIGHT) }, size: { value: new THREE.Vector2(w, h) }, grid: { value: new THREE.Vector2(cols, rows) }, light: { value: this.tex }, cOpp: { value: new THREE.Vector3(...COL.opp) }, cOwn: { value: new THREE.Vector3(...COL.own) }, uHH: { value: h / 2 - edgeAmp } };
    this.uni.uDis = { value: 0 }; this.uni.uFloor = { value: 0 }; this.uni.uFxA = { value: 0 }; this.fxData = null; this.fxAmtV = 0; this.fxGain = .9; this.edge = edge; this.waveData = new Float32Array(cols * 6 * 4); this.waveTex = new THREE.DataTexture(this.waveData, cols, 6, THREE.RGBAFormat, THREE.FloatType); this.waveTex.minFilter = this.waveTex.magFilter = THREE.NearestFilter; this.waveTex.needsUpdate = true; this.uni.uWave = { value: this.waveTex };
    const mat = new THREE.ShaderMaterial({ uniforms: this.uni, vertexShader: VERT, fragmentShader: FRAG });
    this.panels = new THREE.InstancedMesh(box, mat, cols * rows); this.panels.frustumCulled = false; this.panels.renderOrder = 0;
    const o = new THREE.Object3D();
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { o.position.set((i + .5) * this.sx - w / 2, (j + .5) * this.sy - h / 2, 0); const fill = shape === 'round' ? .97 : .93; o.scale.set(this.sx * fill, this.sy * fill, this.hgt); o.updateMatrix(); this.panels.setMatrixAt(j * cols + i, o.matrix); }
    this.g.add(this.panels);
    this.tex2 = new THREE.DataTexture(this.data, cols, rows, THREE.RGBAFormat); this.tex2.minFilter = this.tex2.magFilter = THREE.LinearFilter; this.tex2.needsUpdate = true;      // にじみ用（同じ光の地図を、なめらかに読む）
    const hu = { uFxA: this.uni.uFxA, uHH: this.uni.uHH, uWave: this.uni.uWave, time: this.uni.time, uFixed: this.uni.uFixed, uHalo: { value: 1 }, uRadH: { value: Math.min(w, h) * .05 + this.cell * 3 }, size: this.uni.size, uLevel: this.uni.uLevel, grid: this.uni.grid, light: { value: this.tex2 }, cOpp: this.uni.cOpp, cOwn: this.uni.cOwn };
    this.haloU = hu; this.halo = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ uniforms: hu, vertexShader: HALO_V, fragmentShader: HALO_F, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthWrite: false, depthTest: false }));
    this.halo.position.z = this.hgt + .3; this.halo.renderOrder = 2; this.g.add(this.halo);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ uniforms: { uWave: this.uni.uWave, uHH: this.uni.uHH, gridP: { value: new THREE.Vector2(cols, rows) }, hs: { value: new THREE.Vector2(w, h) }, rad: this.uni.uRad }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'precision highp float; varying vec2 v; uniform float rad, uHH; uniform vec2 gridP, hs; ' + COMMON + WAVEU + ' void main(){ vec2 cc = (floor(v * gridP) + .5) / gridP; vec2 ea = edgeAt((cc - .5) * hs, cc.x, hs.x * .5, uHH, rad); float cv = ea.x > .5 ? 1. : ea.y * .5; if (cv < .01) discard; gl_FragColor = vec4(vec3(.02, .03, .07), 1.) * cv; }' }));   // パネルの下の暗い台（点と同じ升目で、同じ縁）
    plate.position.z = -.4; plate.renderOrder = -1; this.g.add(plate); this.plate = plate;
    this.steel = new THREE.MeshStandardMaterial({ color: 0x9aa2b4, metalness: .92, roughness: .3, envMapIntensity: 1.8, emissive: 0x000000 });
    this.frameGroup = new THREE.Group(); this.g.add(this.frameGroup);
  }

  /* マットの外のふち（少し浮いた太めの曲線の枠） */
  setOuter() {
    const r = Math.min(this.W, this.H) * .05, pts = outline(this.W + this.cell * .6, this.H + this.cell * .6, r + this.cell * .3).map(p => new THREE.Vector3(p.x, p.y, 0));
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'centripetal'), 220, this.cell * .26, 8, true), this.steel);
    tube.position.z = this.hgt + this.cell * .12; tube.renderOrder = 3; this.g.add(tube); this.outer = tube;
  }

  setLevels(opp, own) { this.target = [opp, own]; }
  setTurn(mine) { this.setLevels(mine ? DARK : BRIGHT, mine ? BRIGHT : DARK); }

  /* 置き場の枠（x, y＝マット中心からの位置・w, h＝大きさ）。同じ物は作り直さない */
  setFrames(list) {
    const seen = new Set();
    for (const f of list) {
      seen.add(f.key);
      let fr = this.frames.get(f.key);
      const sig = [f.w, f.h].map(Math.round).join('x');
      if (fr && fr.sig !== sig) { this.dropFrame(fr); this.frames.delete(f.key); fr = null; }
      if (!fr) {
        const rad = Math.min(f.w, f.h) * .2;
        const hb = HOLO[String(f.key)[0] === '0' ? 'own' : 'opp'];
        const sm = new THREE.ShaderMaterial({ uniforms: { uPq: PQ, uPs: PQS, uFr: FRFADE, hf: { value: new THREE.Vector2(f.w / 2, f.h / 2) }, rad: { value: rad }, lit: { value: 0 }, t: { value: 0 }, c: { value: new THREE.Vector3(...hb) }, lc: { value: new THREE.Vector3(...hb) } },
          transparent: true, depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: SHADOW });
        const sh = new THREE.Mesh(new THREE.PlaneGeometry(f.w + 80, f.h + 80), sm); sh.renderOrder = 1;
        this.frameGroup.add(sh);
        fr = { key: f.key, sig, sh, sm, lit: 0, col: new THREE.Vector3(...hb), hb, want: null }; this.frames.set(f.key, fr);
      }
      fr.sh.position.set(f.x, f.y, this.hgt + 7); fr.x = f.x; fr.y = f.y;
    }
    for (const [k, fr] of this.frames) if (!seen.has(k)) { this.dropFrame(fr); this.frames.delete(k); }
  }
  dropFrame(fr) { this.frameGroup.remove(fr.sh); fr.sh.geometry.dispose(); afterCompile(() => fr.sm.dispose()); }

  /* 枠を光らせる／戻す */
  glow(key, on, kind) { const c = COL[kind] || (key && +String(key)[0] === 0 ? COL.own : COL.opp); if (on) this.litKeys.set(key, { c, t: this.now || 0 }); else this.litKeys.delete(key); }

  /* 矢印：短い矢印の形に光ったパネルのかたまりが、元の位置から先の位置へ飛んでいく。1つ着いて消えてから次の1つ（同時には1つだけ）。clear() で、いま飛んでいる1つが着いたら止まる */
  arrow({ ax, ay, bx, by, kind = 'target', from, to }) {
    const a = { ax, ay, bx, by, kind, from, to, t0: this.now || 0, endAt: null };
    this.arrows.length = 0; this.arrows.push(a); return a;   // 同時には1つだけ（新しい矢印は、前のを下げて始める）
  }
  clear() {
    const t = this.now || 0;
    for (const a of this.arrows) if (a.endAt == null) { const cyc = this.cycle(a), k = Math.floor((t - a.t0) / cyc); a.endAt = a.t0 + k * cyc + a.T + FADE_OUT; }   // いま飛んでいる1つは着くまで見せる
    this.litKeys.clear();
  }
  get busy() { return this.arrows.length > 0; }
  spec(a) { const c = this.unit, sl = Math.max(1, globalThis.__panelSlow || 1); return a.kind === 'attack' ? { sw: c * 3.6, hw: c * 9.5, hl: c * 16, Ls: c * 40, col: COL.attack, spd: 380 / sl } : { sw: c * 1.4, hw: c * 4.6, hl: c * 9.5, Ls: c * 28, col: COL.target, spd: 330 / sl }; }
  cycle(a) { const K = this.spec(a), L = Math.hypot(a.bx - a.ax, a.by - a.ay) || 1; a.T = Math.max(650, L / K.spd * 1000); return a.T + FADE_OUT + GAP; }

  /* いま飛んでいる矢印の形を、パネルの光の地図に描く */
  raster(now, time) {
    const { cols, rows, sx, sy, cell, data } = this, u = this.unit; data.fill(0);
    this.arrows = this.arrows.filter(a => a.endAt == null || now < a.endAt);
    const frameWant = new Map();
    for (const a of this.arrows) {
      const K = this.spec(a), cyc = this.cycle(a), el = now - a.t0, T = a.T, ph = globalThis.__panelFreeze != null ? Math.min(1, globalThis.__panelFreeze) * T : el % cyc;   // __panelFreeze（0〜1）＝飛ぶ途中で止めて撮る（確かめ用）
      if (ph > T + FADE_OUT) continue;                                   // 着いて消えたあと、次の1つまでの間
      const dx = a.bx - a.ax, dy = a.by - a.ay, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
      const fly = Math.min(1, ph / T), tip = L * Math.pow(fly, 1.25), out = ph <= T ? 1 : 1 - (ph - T) / FADE_OUT;      // 飛ぶ間は明るく、着いたら消える
      const Ls = Math.min(K.Ls, L * .9), tail = tip - Ls;
      const pad = K.hw / 2 + u * 3, x0 = Math.min(a.ax, a.bx) - pad, x1 = Math.max(a.ax, a.bx) + pad, y0 = Math.min(a.ay, a.by) - pad, y1 = Math.max(a.ay, a.by) + pad;
      const i0 = Math.max(0, Math.floor((x0 + this.W / 2) / sx)), i1 = Math.min(cols - 1, Math.ceil((x1 + this.W / 2) / sx)), j0 = Math.max(0, Math.floor((y0 + this.H / 2) / sy)), j1 = Math.min(rows - 1, Math.ceil((y1 + this.H / 2) / sy));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const cx = (i + .5) * sx - this.W / 2 - a.ax, cy = (j + .5) * sy - this.H / 2 - a.ay, s = cx * ux + cy * uy, d = cx * nx + cy * ny;
        if (s < Math.min(tail - u, -u) || s > tip + u * .5) continue;
        const headStart = tip - K.hl, half = s < headStart ? K.sw / 2 : K.hw / 2 * Math.max(0, (tip - s) / K.hl), dist = Math.abs(d) - half;
        const inside = 1 - smooth(-cell * .15, cell * .65, dist), halo = Math.exp(-Math.max(dist, 0) / (u * 1.4)) * .3;
        const along = Math.min(1, Math.max(0, (s - tail) / Ls)), body = .5 + .5 * Math.pow(along, 1.4) * (s <= tip ? 1 : 0), head = Math.exp(-(((tip - s) / (u * 2.4)) ** 2)) * .8;   // 後ろほど薄く、先頭ほど明るい
        const gate = smooth(tail - u, tail + u * 1.5, s) * (1 - smooth(tip - u * .2, tip + u * .6, s));
        const lane = (1 - smooth(u * .8, u * 3.2, dist)) * gate * out, v = (inside * (body + head) + halo * .5 * gate) * out;
        const trail = s >= 0 && s < tail ? (1 - smooth(-cell * .15, cell * .55, Math.abs(d) - K.sw * .16)) * .24 * out : 0;   // 出発点から先頭まで、細い筋が残る（どこからどこへ飛ぶかが分かる）
        const k = (j * cols + i) * 4; for (let c = 0; c < 3; c++) data[k + c] = Math.min(255, data[k + c] + K.col[c] * (v + trail) / 1.5 * 255); data[k + 3] = Math.max(data[k + 3], lane * 255, trail * 255);
      }
      if (a.from && ph < T * .6) frameWant.set(a.from, { c: K.col, v: 1 - ph / (T * .6) * .6 });                // 飛び立つ置き場の枠が光る
      if (a.to && ph >= T * .5) frameWant.set(a.to, { c: K.col, v: out });                                      // 着いた置き場の枠が光って消える
    }
    this.tex.needsUpdate = true; if (this.tex2) this.tex2.needsUpdate = true;
    return frameWant;
  }

  update(now, time) {
    this.now = now; this.uni.time.value = time % 600;
    { const tt = time % 600, W = this.cols, e = this.edge, d = this.waveData;      // 波の表：今と、0.28秒ずつ前の5つ（残像のため）
      for (let k = 0; k < 6; k++) { const t = tt - k * .28; for (let i = 0; i < W; i++) { const xn = (i + .5) / W, o = (k * W + i) * 4; d[o] = waveOff(xn, t * .3) * .3; d[o + 1] = waveOff(xn + .37, t * 1.1) * e; d[o + 2] = waveOff(xn + .71, t * .9) * e; d[o + 3] = 0; } }
      this.waveTex.needsUpdate = true; }
    const lv = this.uni.uLevel.value; lv.x += (this.target[0] - lv.x) * .12; lv.y += (this.target[1] - lv.y) * .12;     // 番が変わると、明るさがなめらかに入れ替わる
    const want = this.busy ? this.raster(now, time) : new Map();
    const fxOn = !!this.fxData && this.fxAmtV > .001;
    if (!this.busy && !fxOn && this.cleared !== true) { this.data.fill(0); this.tex.needsUpdate = true; if (this.tex2) this.tex2.needsUpdate = true; } this.cleared = !this.busy && !fxOn;
    if (fxOn) { if (!this.busy) this.data.fill(0); const f = this.fxData, d = this.data, G = this.fxGain; for (let k = 0, n = Math.min(d.length, f.length); k < n; k += 4) { d[k] = Math.min(255, d[k] + f[k] * G); d[k + 1] = Math.min(255, d[k + 1] + f[k + 1] * G); d[k + 2] = Math.min(255, d[k + 2] + f[k + 2] * G); } this.tex.needsUpdate = true; if (this.tex2) this.tex2.needsUpdate = true; }
    this.uni.uFloor.value = FLOORP; this.panels.visible = FLOORP < .97; this.plate.visible = FLOORP < .3 && this.uni.uDis.value < .62;
    this.haloU.uHalo.value = Math.max(0, 1 - this.uni.uDis.value * 1.5) * (1 + this.fxAmtV * .6) * (1 - Math.min(1, this.uni.uFloor.value * 1.2));
    for (const [k, v] of this.litKeys) want.set(k, { c: v.c, v: 1 });
    for (const [k, fr] of this.frames) {
      const w = want.get(k), goal = w ? w.v : 0; fr.lit += (goal - fr.lit) * (goal > fr.lit ? .22 : .12);
      fr.col.set(...(w ? w.c : fr.hb));
      const pulse = .85 + .15 * Math.sin(time * 6);
      { const l = Math.min(1, fr.lit), k = (.9 + .9 * fr.lit) * (.94 + .06 * pulse); fr.sm.uniforms.lc.value.set((fr.hb[0] + (fr.col.x - fr.hb[0]) * l) * k, (fr.hb[1] + (fr.col.y - fr.hb[1]) * l) * k, (fr.hb[2] + (fr.col.z - fr.hb[2]) * l) * k); }
      fr.sm.uniforms.lit.value = fr.lit * pulse; fr.sm.uniforms.t.value = time % 600; fr.sm.uniforms.c.value.copy(fr.col);
    }
  }
  dispose() { this.panels.geometry.dispose(); this.panels.material.dispose(); this.panels.dispose(); this.tex.dispose(); this.tex2.dispose(); this.waveTex.dispose(); this.halo.geometry.dispose(); this.halo.material.dispose(); for (const fr of this.frames.values()) this.dropFrame(fr); this.plate.geometry.dispose(); this.plate.material.dispose(); this.steel.dispose(); }
}

/* ---------- 中央の光の板（LP・時間・フェイズ）：卓の上に、すき間を空けて浮いて立つ。傾きの行列は卓と同じなので、角度が変わってもずれない（12-19） ----------
 * 絵（字・枠）は呼ぶ側が canvas に描いて渡す（PLATE の割り付けに合わせる）。ここは置く・立てる・影・今のフェイズの光る印だけ */
export const PLATE = { ratio: 4.4, cols: 6, x0: .035, x1: .965, topY0: .06, topY1: .56, phY0: .63, phY1: .93, gap: .02, top: [[.05, .385, 0], [.405, .595, 0], [.615, .95, 1]], pad: 20 };   // 板の縦横比と、絵の割り付け（0〜1。上が0）。top＝LP・時間・LP の横の幅（3つ目は橙）
/** 独立して浮く板の一覧：{x0,x1,y0,y1,warm}（0〜1・上が0）。LP・時間・LP と フェイズ6つ（外を囲む大きい板は無い） */
export const plateCells = () => { const L = PLATE, cw = (L.x1 - L.x0 - L.gap * (L.cols - 1)) / L.cols, out = [];
  for (const [x0, x1, warm] of L.top) out.push({ x0, x1, y0: L.topY0, y1: L.topY1, warm });
  for (let k = 0; k < L.cols; k++) { const x0 = L.x0 + k * (cw + L.gap); out.push({ x0, x1: x0 + cw, y0: L.phY0, y1: L.phY1, warm: 0, ph: k }); } return out; };
const markMat = () => new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, asp: { value: 1.6 }, k: { value: 1 }, col: { value: new THREE.Color(1, .5, .16) } }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, vertexShader: VERT_P,
  fragmentShader: `varying vec2 v; uniform float t, asp, k; uniform vec3 col; void main(){ vec2 p = (v - .5) * vec2(asp, 1.); float r = .34; float d = length(max(abs(p) - (vec2(asp, 1.) * .5 - r), 0.)) - r;
    float fill = (1. - smoothstep(-.03, .02, d)) * (.34 + .12 * sin(t * 5.)); float edge = exp(-abs(d + .02) * 22.) * (.8 + .2 * sin(t * 5.)); float halo = exp(-max(d, 0.) * 7.) * .22;
    gl_FragColor = vec4(col * (fill + edge + halo), 1.) * k; }` });
const VERT_P = 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const softMat = (c, a) => new THREE.ShaderMaterial({ uniforms: { k: { value: 1 } }, transparent: true, depthWrite: false, depthTest: false, vertexShader: VERT_P,
  fragmentShader: `varying vec2 v; uniform float k; void main(){ vec2 d = max(abs(v - .5) * 2. - vec2(.7, .4), 0.); float a = 1. - smoothstep(0., .9, length(d)); gl_FragColor = vec4(vec3(${c}), a * ${a} * k); }` });
const glowMat = () => new THREE.ShaderMaterial({ uniforms: { k: { value: 1 }, c: { value: new THREE.Color(.35, .78, 1) } }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, vertexShader: VERT_P,
  fragmentShader: 'varying vec2 v; uniform float k; uniform vec3 c; void main(){ vec2 d = abs(v - .5) * 2.; float a = (1. - smoothstep(.0, 1., d.x)) * exp(-d.y * 3.2); gl_FragColor = vec4(c, a * .7 * k); }' });
const rrShape = (w, h, r) => { const s = new THREE.Shape(), x = w / 2, y = h / 2; r = Math.min(r, x, y); s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return s; };
function plateMake(canvas) {
  const L = PLATE, root = new THREE.Group(), tilt = new THREE.Group(), body = new THREE.Group();
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const T = 28;   // 板の厚み（px）：陵墓の見本＝中央UIが盤から浮いて厚く見える（先輩 01-01）
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), markMat()); mark.renderOrder = 12;
  body.add(mark); tilt.add(body); root.add(tilt);
  const px = L.pad / 1280, py = L.pad / (1280 / L.ratio);
  const cells = plateCells().map(c => {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false })); g.renderOrder = 11;
    const u0 = c.x0 - px, u1 = c.x1 + px, v0 = 1 - (c.y1 + py), v1 = 1 - (c.y0 - py), uv = g.geometry.attributes.uv;   // 光る縁の分まで、この板の絵を切り出す
    uv.setXY(0, u0, v1); uv.setXY(1, u1, v1); uv.setXY(2, u0, v0); uv.setXY(3, u1, v0); uv.needsUpdate = true;
    const slab = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: c.warm ? 0xb4601f : 0x1f78b4, transparent: true, opacity: .5, depthWrite: false })); slab.renderOrder = 10;
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), softMat('0.,0.,.015', .98)); shadow.renderOrder = 1;
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glowMat()); glow.renderOrder = 2; if (c.warm) glow.material.uniforms.c.value.set(1, .62, .26);
    body.add(slab, g); root.add(shadow, glow); return { c, g, slab, shadow, glow, key: '' };
  });
  return { root, tilt, body, cells, mark, tex, T, dispose() { tex.dispose(); mark.geometry.dispose(); mark.material.dispose(); for (const k of cells) for (const m of [k.g, k.slab, k.shadow, k.glow]) { m.geometry.dispose(); m.material.dispose(); } } };
}

/* ---------- 本物の卓に敷く（lab-table3d.js と同じ作り方：盤の傾きの行列を毎コマ読んで、同じカメラで描く） ---------- */
const DEPTH = 4000, E = 2000;
/* 枠の位置＝札のいる場所：マスは CSS の translate（列の間隔・左右の置き場の間）で動くので、その分も足す */
const shift = el => { const t = getComputedStyle(el).translate; if (!t || t === 'none') return [0, 0]; const p = t.split(' ').map(parseFloat); return [p[0] || 0, p[1] || 0]; };
const at = el => { let x = 0, y = 0; for (let n = el; n; n = n.offsetParent) { const [tx, ty] = shift(n); x += n.offsetLeft + tx + (n.offsetParent?.clientLeft || 0); y += n.offsetTop + ty + (n.offsetParent?.clientTop || 0); } return [x, y]; };
const CLEAR = '#board{background:transparent!important;border-color:transparent!important;box-shadow:none!important}#board [data-zone],#board [data-pile],#board[data-tilt]>.zone,#board[data-tilt]>.pile{background:transparent!important;border-color:transparent!important;box-shadow:none!important;outline-color:transparent}#board::before,#board .mat-skin{display:none!important}';

export function mountPanelMat({ root, detail: detail0 = 2, shape: shape0 = 'round' }) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: (devicePixelRatio || 1) < 2, powerPreference: 'high-performance' }); }
  catch (e) { console.warn('[電子パネル] 使えない', e && e.message || e); return null; }
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement; canvas.className = 'panelmat';
  canvas.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:0';
  const style = document.createElement('style'); style.textContent = CLEAR;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, 1, 10);
  camera.position.z = E; camera.updateMatrixWorld();
  let envReady = false; prepare3d(renderer, scene, camera, null).then(() => { envReady = true; });   // 周りの景色は別の仕事で作る（支度が済むまで描かない・今の地は隠さない。残り表57番）
  scene.add(new THREE.AmbientLight(0xffffff, .5));
  const sun = new THREE.DirectionalLight(0xeaf0ff, 1.4); sun.position.set(-.4, -.7, .9); scene.add(sun);
  const SC = new THREE.Matrix4(), M = new THREE.Matrix4(), N = new THREE.Matrix4(), S = new THREE.Matrix4().makeScale(1, -1, 1), T = new THREE.Matrix4().makeTranslation(0, 0, E);
  const aim = (cs, left, top, origin) => {
    const d = new DOMMatrix(cs.transform === 'none' ? '' : cs.transform), W = innerWidth, H = innerHeight;
    M.set(d.m11, d.m21, d.m31, d.m41, d.m12, d.m22, d.m32, d.m42, d.m13, d.m23, d.m33, d.m43, d.m14, d.m24, d.m34, d.m44);
    N.set(2 / W, 0, 0, 2 * (left + origin[0]) / W - 1, 0, -2 / H, 0, 1 - 2 * (top + origin[1]) / H, 0, 0, -1 / DEPTH, 0, 0, 0, 0, 1);
    const sc = cs.scale && cs.scale !== 'none' ? parseFloat(cs.scale) || 1 : 1;                       // 盤の scale（デモが卓を画面に収める時）も同じに掛ける
    if (sc !== 1) M.premultiply(SC.makeScale(sc, sc, 1));
    camera.projectionMatrix.copy(N).multiply(M).multiply(S).multiply(T);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  };
  let detail = detail0, shape = shape0, mat = null, matSize = '', raf = 0, dead = false, size = '', mine = true, zonePos = new Map(), boardNow = null;
  let compiled = null;
  const pending = [];   // 作る前に呼ばれた操作
  const plate = { canvas: null, p: null, rev: 0, seen: 0, cur: 0, shown: 0, trail: 0, op: 1, last: -1, t0: -9e9, up: [0, 0, 0, 0, 0, 0] };   // 中央の光の板

  let fps = 0, fN = 0, fT = 0, thinFlip = false;
  function frame(now) {
    if (dead) return; raf = requestAnimationFrame(frame);
    if (!gate3d('mat', now)) return;
    { const dr = root.querySelector('.droot'); if (dr && dr.classList.contains('fx-stage') && (thinFlip = !thinFlip)) return; }   // 218：3D演出の間（卓は暗く下がっている）は、卓の描きを1コマおきにして、演出の重さを分ける
    fN++; if (now - fT > 1000) { fps = Math.round(fN * 1000 / (now - fT)); fN = 0; fT = now; }
    const t0 = performance.now();
    try { draw(now); spent3d(now, performance.now() - t0); } catch (e) { console.warn('[電子パネル] 描けない', e); stop(); }
  }
  function draw(now) {
    if (!envReady) return;
    globalThis.__tiltStep?.(now);   // 傾ける動きを、このコマの分まで進めてから読む（札の厚みの面と同じ値になる）
    const board = root.getElementById('board'), droot = board?.closest('.droot'); if (!board || !droot) return;
    if (!style.isConnected) root.appendChild(style);
    if (canvas.nextSibling !== board) { board.before(canvas); if (getComputedStyle(board).position === 'static') board.style.position = 'relative'; board.style.zIndex = '1'; }
    const want = [innerWidth, innerHeight, devicePixelRatio || 1].join();
    if (want !== size) { size = want; renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.setSize(innerWidth, innerHeight, false); }
    const cs = getComputedStyle(board), origin = cs.transformOrigin.split(' ').map(parseFloat);
    const base = droot.getBoundingClientRect(), [bx, by] = at(board), [rx, ry] = at(droot), left = base.left + bx - rx, top = base.top + by - ry;
    aim(cs, left, top, origin);
    const bw = board.offsetWidth, bh = board.offsetHeight;
    /* 置き場の枠：盤の上の置き場の位置を毎コマ読む（盤の左上から → 盤の中心から）。デッキ・墓地などは盤の外へ出るので、マットは枠の全部と盤を包む大きさに広げる */
    const fm = parseFloat(cs.getPropertyValue('--fm')) || 0, raw = []; let x0 = -bw / 2, x1 = bw / 2, y0 = -bh / 2, y1 = bh / 2;
    for (const el of board.querySelectorAll('[data-zone], [data-pile]')) {
      const k = el.dataset.zone || el.dataset.pile, w = el.offsetWidth + 2 * fm, h = el.offsetHeight + 2 * fm; if (w <= 2 * fm || h <= 2 * fm) continue;      // 枠の線は、置き場より fm ずつ外へ（札のまわりに余白が見える）
      const [ex, ey] = at(el), x = ex - bx + el.offsetWidth / 2 - bw / 2, y = -(ey - by + el.offsetHeight / 2 - bh / 2);
      raw.push({ key: k, x, y, w, h }); x0 = Math.min(x0, x - w / 2 - 9); x1 = Math.max(x1, x + w / 2 + 9); y0 = Math.min(y0, y - h / 2 - 9); y1 = Math.max(y1, y + h / 2 + 9);
    }
    const hx = Math.max(-x0, x1), uw = Math.round(hx * 2), uh = y1 - y0, edge = uh / 2 * .3, amp = .42 * edge, mw = uw, mh = Math.round(uh + 2 * (2 * amp + 14));   // 左右の縁はまっすぐ・手前と奥の縁は波（波の幅の分だけ、上下に余白）
    const ox = 0, oy = Math.round((y0 + y1) / 2), key = mw + 'x' + mh + 'd' + detail + shape;
    if (!mat || key !== matSize) {
      if (mat) { scene.remove(mat.g); const old = mat; afterCompile(() => old.dispose()); }
      mat = new PanelMat({ w: mw, h: mh, renderer, detail, shape, edge, edgeAmp: amp }); matSize = key; scene.add(mat.g); globalThis.__pmat = mat;
      if (!compiled && renderer.compileAsync) { compiled = 'wait'; compiling++; renderer.compileAsync(scene, camera).catch(() => {}).finally(() => { compiled = 'done'; compiling--; if (!compiling) lateDrop.splice(0).forEach(f => { try { f(); } catch {} }); }); } // 最初の1コマで止まらないよう、シェーダーの組み立ては並行して先に済ませる（残り表57番・演出係 12-24）。済むまでは描かない（数十ms）
      mat.setLevels(mine ? DARK : BRIGHT, mine ? BRIGHT : DARK); mat.uni.uLevel.value.set(...mat.target);
      for (const f of pending.splice(0)) f(mat);
    }
    mat.g.position.set(bw / 2 - origin[0] + ox, -(bh / 2 - origin[1]) + oy, 0); mat.oy = oy; mat.bw = bw; mat.bh = bh;
    if (!mat.old) {   // 今までの卓の地（案1：点が消えた所に現れる。点々と同じ3Dの中に敷くので、傾き・形が合う）
      const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#1B2E57'); gr.addColorStop(1, '#0F1B33'); g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
      const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
      mat.old = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tx, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); mat.old.renderOrder = -5; mat.g.add(mat.old);
    }
    mat.old.position.set(0, -oy, -4); mat.old.scale.set(bw, bh, 1);
    const list = []; zonePos = new Map();
    for (const f of raw) { const x = f.x - ox, y = f.y - oy; list.push({ key: f.key, x, y, w: f.w * .98, h: f.h * .98 }); zonePos.set(f.key, { x, y, r: Math.min(f.w, f.h) / 2 }); }
    mat.setFrames(list); mat.zonePos = zonePos;
    mat.update(now, now / 1000);
    plateDraw(now, board, droot, cs, origin, bw, bh, raw);
    if (compiled !== 'wait') renderer.render(scene, camera);
  }
  /* 中央の光の板：相手の手前の列と自分の列の真ん中に、卓から少し浮かせて置く。立てる角度は卓の傾きに合わせる */
  function plateDraw(now, board, droot, cs, origin, bw, bh, raw) {
    if (!plate.canvas) { if (plate.p) plate.p.root.visible = false; return; }
    if (!plate.p) { plate.p = plateMake(plate.canvas); scene.add(plate.p.root); }
    const P = plate.p;
    const bandEl = board.querySelector('#pmBand'), op = bandEl ? parseFloat(getComputedStyle(bandEl).opacity) : 1;   // 演出の間は消える（fx-plugin が帯の透明度を下げる）
    const over = !!droot.querySelector('#result:not([hidden])');
    const z0 = raw.filter(f => /^0:mz:/.test(f.key)), z1 = raw.filter(f => /^1:mz:/.test(f.key)), my = z => z.reduce((t, f) => t + f.y, 0) / Math.max(1, z.length), top = my(z1) >= my(z0), opp = top ? z1 : z0, own = top ? z0 : z1;   // 上（相手）と下（自分）は、画面の高さで決める（オンラインの子は、自分が 1 番の席なので、番号では逆になる：先輩 12-23 残り表45番）
    if (!opp.length || !own.length || over || !(op > .02)) { P.root.visible = false; return; }
    const oppLow = Math.min(...opp.map(f => f.y - f.h / 2)), ownTop = Math.max(...own.map(f => f.y + f.h / 2)), avail = oppLow - ownTop;
    const x0 = Math.min(...own.map(f => f.x - f.w / 2)), x1 = Math.max(...own.map(f => f.x + f.w / 2));
    const m5 = (cs.transform.match(/matrix3d\(([^)]+)\)/) || [])[1], mm = m5 ? m5.split(',').map(Number) : null, th0 = mm ? Math.abs(Math.atan2(mm[6], mm[5])) : 0, th = Math.min(1.1, th0 * 1.6);   // 卓の傾き。th0＝本当の角度、th＝板の置き方に使う値（26度で約0.72）   // 卓の傾き（ラジアン）
    const w = .672 * Math.min(x1 - x0, avail * .94 * PLATE.ratio / Math.max(.5, Math.cos(th))), h = w / PLATE.ratio;
    const lift = 5 + 9 * Math.min(1, th / .72), cx = (x0 + x1) / 2, yBase = ownTop + (avail - h * Math.max(.5, Math.cos(th))) / 2 - lift * Math.tan(th) * .9;   // 浮かせた分、画面で上へずれて見えるので、手前へ戻す
    const ox = bw / 2 - origin[0], oy = -(bh / 2 - origin[1]);
    P.root.visible = true; P.root.position.set(cx + ox, yBase + oy, lift);
    P.tilt.rotation.x = Math.max(.32, th * .75 + .1);
    P.body.position.y = h / 2;
    P.root.updateMatrixWorld(true); { const sc = [-1, 1].map(sg => { const v = new THREE.Vector3(sg * w / 2, h * .5, 0); P.body.localToWorld(v); v.project(camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }); globalThis.__plateScr = sc; globalThis.__plateGeo = { x: cx + ox, y: ownTop + avail / 2 + oy, w, h }; }   // 陵墓の見本：板の左右の端が画面のどこに見えるか（塔を板の左右に立てるため）
    if (plate.seen !== plate.rev) { plate.seen = plate.rev; P.tex.needsUpdate = true; }
    if (plate.last !== plate.cur) { if (plate.last >= 0) plate.t0 = now; plate.last = plate.cur; }   // フェイズが進んだ：光が流れて、次の板が浮いてふわっと強く光る
    plate.shown += (plate.cur - plate.shown) * Math.min(1, .16); plate.trail += (plate.shown - plate.trail) * Math.min(1, .07);
    const L = PLATE, cw = (L.x1 - L.x0 - L.gap * (L.cols - 1)) / L.cols, step = cw + L.gap, fl = Math.max(0, 1 - Math.max(0, now - plate.t0 - 250) / 650), lead = plate.shown, tail = Math.min(plate.trail, lead);
    const mx0 = L.x0 + tail * step + cw / 2, mx1 = L.x0 + lead * step + cw / 2, span = (mx1 - mx0) + cw * 1.02;   // 光の筋：前の板から今の位置まで伸びて、追いついて縮む
    P.mark.scale.set(span * w, (L.phY1 - L.phY0) * h * 1.04, 1); P.mark.position.set(((mx0 + mx1) / 2 - .5) * w, (.5 - (L.phY0 + L.phY1) / 2) * h, 1.2 + 7);
    P.mark.material.uniforms.asp.value = (span * w) / ((L.phY1 - L.phY0) * h); P.mark.material.uniforms.t.value = now / 1000; P.mark.material.uniforms.k.value = op * (1 + 1.1 * fl);
    P.mark.material.uniforms.col.value.set(mine ? 1 : .3, mine ? .5 : .72, mine ? .16 : 1);   // 自分の番は橙・相手の番は青
    const rx = P.tilt.rotation.x, dy = h * Math.cos(rx), pk = Math.round(w) + '', padx = L.pad / 1280 * w, pady = L.pad / (1280 / L.ratio) * h;
    for (const k of P.cells) {   // 板は1枚ずつ別。それぞれに厚み・影・下の光の筋がある
      const c = k.c, bw2 = (c.x1 - c.x0) * w, bh2 = (c.y1 - c.y0) * h, cxp = ((c.x0 + c.x1) / 2 - .5) * w, cyp = (.5 - (c.y0 + c.y1) / 2) * h;
      if (k.key !== pk) { k.key = pk; k.slab.geometry.dispose(); k.slab.geometry = new THREE.ExtrudeGeometry(rrShape(bw2, bh2, 22 / 1280 * w), { depth: P.T, bevelEnabled: false, curveSegments: 6 }); }
      let up = 0; if (c.ph != null) { const tg = c.ph === plate.cur ? 1 : 0; plate.up[c.ph] += (tg - plate.up[c.ph]) * .14; up = plate.up[c.ph] * 7; }   // 今のフェイズの板は少し浮く
      k.slab.position.set(cxp, cyp, -P.T - .3 + up); k.g.scale.set(bw2 + 2 * padx, bh2 + 2 * pady, 1); k.g.position.set(cxp, cyp, .4 + up);
      k.g.material.opacity = op; k.slab.material.opacity = .92 * op;
      const v0 = 1 - c.y1, v1 = 1 - c.y0;   // 板の下の縁・上の縁（板の高さに対する割合）
      k.shadow.position.set(cxp, (v0 + v1) / 2 * dy, -lift + .6); k.shadow.scale.set(bw2 * 1.16, (v1 - v0) * dy * .9 + 34, 1); k.shadow.material.uniforms.k.value = op;
      k.glow.position.set(cxp, v0 * dy - 5, -lift + .8); k.glow.scale.set(bw2 * 1.04, 22, 1); k.glow.material.uniforms.k.value = op;
    }
  }
  const ready = f => { if (mat) f(mat); else pending.push(f); };
  const pos = p => typeof p === 'string' ? zonePos.get(p) || null : p || null;
  function stop() { if (dead) return; dead = true; if (plate.p) { scene.remove(plate.p.root); const pp = plate.p; afterCompile(() => pp.dispose()); plate.p = null; } cancelAnimationFrame(raf); style.remove(); canvas.remove(); if (mat) { scene.remove(mat.g); const old = mat; afterCompile(() => old.dispose()); mat = null; } afterCompile(() => { renderer.dispose(); renderer.forceContextLoss?.(); }); const b = root.getElementById?.('board'); if (b) b.style.zIndex = ''; }
  canvas.addEventListener('webglcontextlost', () => { console.warn('[電子パネル] 描く面が失われた'); stop(); });
  raf = requestAnimationFrame(frame);
  return {
    stop, get alive() { return !dead; },
    setShape(v) { shape = v === 'square' ? 'square' : 'round'; },     // パネルの形（丸・四角）
    setDetail(k) { detail = k; },                                  // パネルの細かさ（1＝はじめ・2＝半分・3＝3分の1）
    get detail() { return detail; }, get fps() { return fps; },
    setTurn(m) { mine = !!m; ready(x => x.setTurn(mine)); },
    setDis(p) { FRFADE.value = 1 - Math.max(0, Math.min(1, p * 1.8)); ready(x => { x.uni.uDis.value = p; if (x.old) { x.old.material.opacity = Math.min(1, p * 1.6); x.old.visible = p > .005; } if (x.plate) x.plate.visible = p < .62; }); },     // 案1：0＝電子盤／1＝今までの卓（点が1つずつ消え、最後に枠の光がすっと消える）
    setFloor(p) { FLOORP = p; },     // 陵墓の見本：床の点が消えて、後ろの景色が見える（0＝電子盤／1＝床なし）
    setFx(buf, amt) { ready(x => { x.fxData = buf; x.fxAmtV = amt; x.uni.uFxA.value = amt; }); },     // 案2：演出の絵（点の数ぶんの RGBA）を、点の光の地図へ入れる。amt＝ふだんの光を消す割合
    info() { const x = globalThis.__pmat; return x ? { cols: x.cols, rows: x.rows, W: x.W, H: x.H, oy: x.oy || 0, bw: x.bw || 0, bh: x.bh || 0 } : null; },
    arrow({ from, to, kind = 'target' }) { ready(x => { const a = pos(from), b = pos(to); if (!a || !b) return; const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, ra = Math.min((a.r || 0) * .9, L * .3), rb = Math.min((b.r || 0) * 1.05, L * .3);   // 矢印は置き場の真ん中でなく、札のふちから始まり、相手の札のふちで先が見える
    x.arrow({ ax: a.x + dx / L * ra, ay: a.y + dy / L * ra, bx: b.x - dx / L * rb, by: b.y - dy / L * rb, kind, from: typeof from === 'string' ? from : null, to: typeof to === 'string' ? to : null }); }); },
    glow(key, on = true, kind) { ready(x => x.glow(key, on, kind)); },
    clear() { ready(x => x.clear()); },
    setPlate(canvas) { plate.canvas = canvas || null; plate.rev++; },   // 中央の板の絵（PLATE の割り付けに合わせて描いた canvas）。描き直したら plateTouch()
    plateTouch() { plate.rev++; }, plateCur(k) { plate.cur = k; },
  };
}

/* ---------- 4つの組み合わせの見比べ用（青い細い矢印×青のパネル／赤い太い矢印×オレンジのパネル × 明るい／暗い） ---------- */
export function swatch(canvas, { area = 'opp', level = 'bright', arrow = 'target', deg = 26 } = {}) {
  const W = 420, H = 250, renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  const cw = canvas.clientWidth || 420, ch = canvas.clientHeight || 260; renderer.setSize(cw, ch, false);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, cw / ch, 10, 6000);
  scene.environment = environment(renderer); scene.add(new THREE.AmbientLight(0xffffff, .5)); const sun = new THREE.DirectionalLight(0xeaf0ff, 1.4); sun.position.set(-.4, -.7, .9); scene.add(sun);
  const fixed = area === 'own' ? 1 : 0, mat = new PanelMat({ w: W, h: H, renderer, fixed, cellMin: 10 });
  const lv = level === 'bright' ? BRIGHT : DARK; mat.setLevels(lv, lv); mat.uni.uLevel.value.set(lv, lv);
  const table = new THREE.Group(); table.rotation.x = -deg * Math.PI / 180; table.add(mat.g); scene.add(table);
  const fr = [{ key: 'a', x: -W * .28, y: -H * .02, w: 86, h: 118 }, { key: 'b', x: W * .28, y: H * .02, w: 86, h: 118 }, { key: 'c', x: 0, y: H * .3, w: 86, h: 74 }];
  mat.setFrames(fr);
  const dist = (W * .56) / (Math.tan(camera.fov * Math.PI / 360) * (cw / ch)); camera.position.set(0, -H * .04, dist); camera.lookAt(0, -H * .04, 0);
  let raf = 0, t0 = performance.now(), loop = 0;
  mat.now = performance.now(); mat.arrow({ ax: fr[0].x, ay: fr[0].y, bx: fr[1].x, by: fr[1].y, kind: arrow, from: 'a', to: 'b' });
  const tick = now => { raf = requestAnimationFrame(tick); mat.update(now, (now - t0) / 1000); renderer.render(scene, camera); };
  raf = requestAnimationFrame(tick);
  return { stop() { cancelAnimationFrame(raf); mat.dispose(); renderer.dispose(); } };
}
