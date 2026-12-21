// 【中間版・光の護封剣（演出 12-20）】点々版（lab-sword45d.js）の写し。発動の間の緑の空と霧は、立体も残して電子の質感（点の窓・走査線）を足す。剣・炎・光・雷は立体のまま。卓に残る剣は今のまま（lab-mid-kit.js）。
// 【点々版・光の護封剣（演出 12-20）】lab-sword45.js の写し。緑の空と霧だけを電子盤の点々で描く（発動の間だけ）。剣・炎・光・雷は立体のまま。
// 光の護封剣（?card=sword。傾く卓の見本 lab-45.html で使う。効果音・BGMは次の段階）。
// 効果：発動後、フィールドに3ターン残り続ける。他のカードの効果が発動する間は薄くなる。ターンごとに剣が消える（自分から見て右→左→真ん中）
// 流れ：画面がとても暗くなる → 天が光り始める → 天の太陽（直視できない。画面の外）から強い光が降りてくる → 緑の炎の剣が3本降りて、空中に浮く（神聖な空気）
//       ターンで消える時は炎が消されるように揺らいで消え、サイクロンなどで壊される時は剣が順番に割れる
// 6素材：メイン背景＝とても暗い暗転（暗い奥の空と星）／背景エフェクト＝机の面の体積の霧（必須22）と薄緑と白の神聖な空気（天の光の雲・光の中を漂う粒）
//       ／メインオブジェクト＝緑の炎の剣3本（刃の立体＋炎の体積。浮遊）／メインオブジェクトエフェクト＝炎の揺らぎ（消される・割れる）
//       ／サブオブジェクト＝天の太陽（画面の外。直視できない）／メインエフェクト＝太陽から降りてくる強い光（体積光）
// 座標：盤の面が XY、高さは z（卓ごと傾けるのは土台）。長さの単位 K＝盤の置き場1つの横幅
// 必須事項13：平らな形は使わない。炎と光は視線に沿って濃さを積む体積（レイマーチ）。刃は厚みのある立体
import { THREE, LIGHT } from './lab-3d.js';
import { seg, io, out, inn, lerp } from './lab-common.js';
import { begin, stage, tex, makeCard, CW, cardBack, at3d, V } from './lab-momo.js?v=20261205230933';
import { softMotes } from './lab-soft.js';
import { bolts, stroke, glowBall } from './lab-bolt45.js?v=20261211120000';
import { digi } from './lab-mid-kit.js?v=20270212000000';
const STAY = () => !!globalThis.__fx3d?.stay; // 見本だけ：墓地（除外）の置き場へ運ぶ所を止める（共通の墓地の演出 lab-grave45.js に置きかえる・12-14）

const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };
const TAU = Math.PI * 2;
const NOISE = `float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ return noise(p) * .55 + noise(p * 2.1 + 7.) * .3 + noise(p * 4.3 - 3.) * .15; }`;
const N3 = `float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float fb3(vec3 x){ return n3(x) * .55 + n3(x * 2.1 + 7.3) * .3 + n3(x * 4.3 + 2.1) * .15; }`;
const ADD = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, blendEquation: THREE.AddEquation };

const LEN = 2.6, GB = .5;                  // 剣の長さ（柄の上端から切っ先まで）と、つばの位置（K単位）
const ZH = 3.05;                            // 浮かんでいる時の柄の高さ（K単位）
const SLOT = [{ x: -1.45, th: .28 }, { x: 0, th: 0 }, { x: 1.45, th: -.28 }];   // 0＝左・1＝真ん中・2＝右（自分から見て）。先は外へ開く
const LAND = [3000, 3200, 3450], ENDS = { activate: 6200, turn1: 2500, turn2: 2500, turn3: 3700, fade: 2900, break: 3500 };
const sg = (t, a, b) => seg(t, a, b);

/* サイクロンで壊される時：剣に雷が当たる時刻（ms）。壊される度に、順番もタイミングもランダムに決め直す。雷の閃光の形 */
const ENDB = 3500, WST = [450, 700, 950], DUR = 1100, NB = 10;
const birthU = (a, j) => .02 + .36 * (.5 + .5 * Math.sin(a * 2.7 + j * 2.1 + 1.3)) - .2 * (1 - Math.min(1, Math.max(0, a / .55)));   // 柄頭（丸い所）は先にほどける   // 剣の位置 a がちぎれる時刻（0〜1）。シェーダーと同じ式   // 風でほどける間の長さ
const flash1 = d => (d < 0 || d > 700 ? 0 : Math.exp(-d / 85) + (d > 130 ? .6 * Math.exp(-(d - 130) / 75) : 0));

/** そのモード・時刻の状態。desc＝降りてくる(0→1)、ext＝消される(0→1)、brk＝割れる(0→1)。vis＝全体の濃さ。mood＝暗さ。beam＝光の強さ。front＝光が降りた先の位置 */
function stateAt(mode, t) {
  const r = { desc: [1, 1, 1], ext: [0, 0, 0], brk: [0, 0, 0], vis: 1, mood: .4, beam: .12, front: 1.2, sky: .6, card: 0, bgA: 1, up: 0, fog: 1, flash: 0, wind: 0, windA: 0, wsA: [0, 0, 0], wsR: [0, 0, 0] };
  if (mode === 'activate') {
    r.desc = LAND.map(a => sg(t, a, a + 1000));
    r.mood = io(sg(t, 0, 700)) * (1 - .6 * io(sg(t, 3300, 4800)));
    r.front = lerp(.3, 1.2, io(sg(t, 1400, 3300)));
    r.beam = sg(t, 1400, 2500) * lerp(1, .09, io(sg(t, 3300, 4600)));
    r.sky = io(sg(t, 500, 2000)) * lerp(1, .6, sg(t, 3500, 5500));
    r.fog = io(sg(t, 100, 900));
  } else if (mode === 'turn1' || mode === 'turn2' || mode === 'turn3') {
    const n = Number(mode.slice(4)), s = sg(t, 200, 1900);
    for (let k = 0; k < n; k++) { const i = [2, 0, 1][k]; r.ext[i] = k < n - 1 ? 1 : s; }
    if (n >= 1 && n < 3) for (let k = 0; k < n - 1; k++) r.desc[[2, 0, 1][k]] = 1;
    if (n === 3) { r.card = sg(t, 1700, 2600); r.beam = .12 * (1 - sg(t, 1500, 2400)); { const k = sg(t, 1900, 2900); r.mood = .4 * (1 - out(k)); r.fog = 1 - out(k); r.bgA = 1 - out(k); r.up = .25 * Math.sin(Math.PI * Math.min(1, k * 1.25)); } r.sky = .6 * (1 - sg(t, 1500, 2600)); }   // 剣が全部消えたら、暗さ・霧を0.9秒で通常へ戻す（明転）
  } else if (mode === 'fade') {
    r.vis = 1 - .82 * io(sg(t, 0, 500)) + .82 * io(sg(t, 1700, 2300));
    r.mood = .4 * r.vis;
  } else if (mode === 'break') {   // サイクロンの雷が札に当たる → 軽く暗くなる → 左から風が吹き、剣3本が右へ雲のようにほどけて消える（左→右の順）
    r.brk = WST.map(a => sg(t, a, a + DUR));
    r.wind = sg(t, 350, ENDB - 100); r.windA = sg(t, 350, 750) * (1 - sg(t, 2700, ENDB)); r.wsA = [0, 0, 0]; r.wsR = [0, 0, 0];
    r.flash = flash1(t);
    r.card = sg(t, 150, 620); r.beam = .12 * (1 - sg(t, 60, 420)); r.sky = .6 * (1 - sg(t, 100, 700));
    { const k = sg(t, 1850, 2850); r.mood = lerp(.4, .66, sg(t, 250, 700)) * (1 - out(k)); r.fog = lerp(1, .55, sg(t, 250, 700)) * (1 - out(k)); r.bgA = 1 - out(k); r.up = .25 * Math.sin(Math.PI * Math.min(1, k * 1.25)); }   // 剣が全部消えたら、0.9秒で暗さ・霧を通常へ戻す（明転）
  }
  return r;
}

/** 背景：とても暗い奥の空。薄い緑のもやと、遠くの星。天（盤の奥の端）だけが光り始め、雲の形を浮かべる。下の描画面 */
function sky(scene) {
  const u = { time: { value: 0 }, alpha: { value: 1 }, sky: { value: 0 }, mood: { value: 0 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(52, 72, LIGHT ? 48 : 84, LIGHT ? 66 : 116), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `varying vec2 vq; uniform float time; ${NOISE}
      void main(){ vec2 q = position.xy; vq = q; float n = fbm(q * .2 + vec2(time * .015, 0.)); gl_Position = projectionMatrix * modelViewMatrix * vec4(q, -(1. - n) * 2.4 - 2.2, 1.); }`,
    fragmentShader: `varying vec2 vq; uniform float time, alpha, sky, mood; ${NOISE}
      void main(){ vec2 q = vq; float t = time * .5;
        vec2 w = vec2(fbm(q * .45 + vec2(t * .05, 0.)), fbm(q * .45 + vec2(4., t * .04))); vec2 qq = q + (w - .5) * 2.8;
        float n = fbm(qq * .6 + t * .02), fine = fbm(qq * 2.7 + 5.);
        vec3 c = vec3(.0015, .004, .005);
        c += vec3(.015, .07, .055) * smoothstep(.3, .95, n) * (.45 + .55 * fine) * .9;                 // 暗い青緑のもや
        float up = smoothstep(-3., 14., vq.y);                                                          // 奥ほど天に近い
        float cloud = smoothstep(.32, .78, fbm(qq * .38 + vec2(t * .03, 3.)));
        c += vec3(.28, .78, .52) * sky * up * (.12 + .88 * cloud) * (.55 + .45 * fine);               // 天の光に照らされる雲（薄緑と白）
        c += vec3(.5, .8, .65) * sky * smoothstep(8., 16., vq.y) * .35 * (.5 + .5 * cloud);
        vec2 g = vq * 6.5, id = floor(g), f = fract(g) - .5; float hh = hash(id);
        c += vec3(.9, 1.3, 1.1) * step(.935, hh) * smoothstep(.16, 0., length(f - (vec2(hash(id + 3.1), hash(id + 7.7)) - .5) * .5)) * (.5 + .5 * sin(time * 1.6 + hh * 60.)) * .42;
        c *= (1. - smoothstep(4., 15., length(vq)) * .6);
        gl_FragColor = vec4(c * (.28 + .72 * mood), alpha); }` }));
  m.renderOrder = -3.2; m.frustumCulled = false; m.position.y = 7; scene.add(m);   // 画面の上の端まで届くように大きく、奥へ寄せる
  return { m, u };
}

/** 机の面に這う霧：体積（レイマーチ）。盤の上の低い箱の中を、視線に沿って濃さを積算する。暗い青緑で、光の降りる所だけ薄緑に染まる。下の描画面（必須事項22） */
function fogGreen(scene, board, K) {
  const Hf = 1.35 * K, bmin = new THREE.Vector3(board.x - board.w * .5, board.y - board.h * .47, .02), bmax = new THREE.Vector3(board.x + board.w * .5, board.y + board.h * .47, .02 + Hf);
  const u = { uW: { value: new THREE.Matrix4() }, time: { value: 0 }, k: { value: 0 }, bmin: { value: bmin }, bmax: { value: bmax }, K: { value: K }, c1: { value: new THREE.Vector2(99, 99) }, g1: { value: 0 }, wx: { value: 0 }, SG: { value: [0, 1, 2].map(() => new THREE.Vector3()) } };
  const STEPS = LIGHT ? 7 : 11;
  const m = new THREE.Mesh(new THREE.BoxGeometry(bmax.x - bmin.x, bmax.y - bmin.y, Hf), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, side: THREE.FrontSide,
    vertexShader: 'varying vec3 wp; void main(){ vec4 w = modelMatrix * vec4(position, 1.); wp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 wp; uniform mat4 uW; uniform vec3 bmin, bmax; uniform float time, k, K, g1, wx; uniform vec2 c1; uniform vec3 SG[3]; ${N3}
      float dens(vec3 p){
        vec3 q = (p - bmin) / (bmax - bmin); float hg = q.z;
        vec3 w = vec3(time * .06, time * .02, time * .012) * K;
        vec3 s = (p - vec3(wx, 0., 0.)) / (K * vec3(2.3, 2.3, 1.2));
        float n = n3(s + w / K) * .55 + n3(s * 2.1 - w / K * 1.4 + 7.3) * .3 + n3(s * 4.3 + w / K * .6 + 2.1) * .15;
        float shape = smoothstep(.46, .64, n);
        float vert = exp(-hg * 2.2) * (1. - smoothstep(.8, 1., hg)) * (.35 + .65 * smoothstep(.0, .12, hg));
        float edge = smoothstep(.04, .3, min(min(q.x, 1. - q.x), min(q.y, 1. - q.y)));
        return shape * vert * edge;
      }
      void main(){
        vec3 ro = (uW * vec4(cameraPosition, 1.)).xyz, rd = normalize((uW * vec4(wp, 1.)).xyz - ro);   // 卓ごと傾いているので、盤の座標へ戻して測る
        vec3 inv = 1. / rd, t0 = (bmin - ro) * inv, t1 = (bmax - ro) * inv, tmin = min(t0, t1), tmax = max(t0, t1);
        float ta = max(max(tmin.x, tmin.y), max(tmin.z, 0.)), tb = min(min(tmax.x, tmax.y), tmax.z);
        if (tb <= ta) discard;
        float dt = (tb - ta) / float(${STEPS}), tt = ta + dt * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        vec3 acc = vec3(0.); float A = 0.;
        for (int i = 0; i < ${STEPS}; i++) {
          vec3 p = ro + rd * tt; float d = dens(p);
          if (d > .005) {
            float hg = clamp((p.z - bmin.z) / (bmax.z - bmin.z), 0., 1.);
            float gl = g1 * exp(-length(p.xy - c1) / (2.2 * K));
            vec3 col = mix(vec3(.002, .005, .005), vec3(.07, .18, .16), pow(hg, .8) * .8 + .2 * (1. - d));   // 下は黒、上の縁は暗い青緑
            col += vec3(.16, .5, .34) * gl * (.4 + .6 * (1. - hg));
            float g2 = 0.; for (int k2 = 0; k2 < 3; k2++) g2 += SG[k2].z * exp(-length(p.xy - SG[k2].xy) / (1.25 * K));
            col += vec3(.08, .75, .36) * g2 * (.45 + .9 * hg);   // 緑の炎の光が霧に映り込む                                          // 光の降りる所は薄緑に染まる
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
  return { meshes: [m], u };
}

/** 天の太陽から降りてくる強い光：体積（レイマーチ）。太陽は画面の外（直視できない）。円錐の中を、視線に沿って濃さを積算し、光の束・塵・地面に当たって広がる光だまりを作る */
function sunBeam(scene, K, S, T) {
  const axis = T.clone().sub(S).normalize(), e1 = new THREE.Vector3().crossVectors(axis, V(1, 0, 0)).normalize(), e2 = new THREE.Vector3().crossVectors(axis, e1).normalize();
  const bmin = V(T.x - 3.6 * K, T.y - 3.3 * K, 0), bmax = V(T.x + 3.6 * K, T.y + 6.4 * K, 11.5 * K);
  const u = { uW: { value: new THREE.Matrix4() }, time: { value: 0 }, I: { value: 0 }, front: { value: 0 }, S: { value: S }, T: { value: T }, axis: { value: axis }, e1: { value: e1 }, e2: { value: e2 }, bmin: { value: bmin }, bmax: { value: bmax }, K: { value: K }, SL: { value: S.distanceTo(T) } };
  const STEPS = LIGHT ? 16 : 32;
  const m = new THREE.Mesh(new THREE.BoxGeometry(bmax.x - bmin.x, bmax.y - bmin.y, bmax.z - bmin.z), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, ...ADD, side: THREE.FrontSide,
    vertexShader: 'varying vec3 wp; void main(){ vec4 w = modelMatrix * vec4(position, 1.); wp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 wp; uniform mat4 uW; uniform vec3 bmin, bmax, S, T, axis, e1, e2; uniform float time, I, front, K, SL; ${N3}
      void main(){
        vec3 ro = (uW * vec4(cameraPosition, 1.)).xyz, rd = normalize((uW * vec4(wp, 1.)).xyz - ro);
        vec3 inv = 1. / rd, t0 = (bmin - ro) * inv, t1 = (bmax - ro) * inv, tmin = min(t0, t1), tmax = max(t0, t1);
        float ta = max(max(tmin.x, tmin.y), max(tmin.z, 0.)), tb = min(min(tmax.x, tmax.y), tmax.z);
        if (tb <= ta) discard;
        float dt = (tb - ta) / float(${STEPS}), tt = ta + dt * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        vec3 acc = vec3(0.);
        for (int i = 0; i < ${STEPS}; i++) {
          vec3 p = ro + rd * tt; vec3 v = p - S;
          float s = dot(v, axis), sn = s / SL; vec3 wv = v - axis * s; float rho = length(wv);
          float zz = max(p.z, 0.) / K;
          float R = (.78 + s / K * .16) * K * (1. + .9 * exp(-zz / 1.4));                 // 地面に近いほど広がる（屈折して広がる）
          float rr = rho / R, edge = smoothstep(1.02, .35, rr);
          vec3 lat = normalize(cross(axis, rd)); float rx = dot(wv, lat) / R, phi = rx * 3.14159;   // 視線に直角な向きで筋を切る＝どの向きから見ても筋が潰れずに立つ
          float n1 = n3(vec3(p / K * vec3(1.6, 1.6, .7)) + vec3(time * .07, time * .05, time * .3));
          float n2 = n3(vec3(rx * 2.6, s / K * .45, time * .12)), dp = n3(vec3(rx * 5. + 3., s / K * .2, dot(wv, cross(axis, lat)) / K * 1.3 + time * .1));   // dp：奥行き方向の濃淡
          float thick = pow(sin(phi * 5. + n2 * 3.4 + s / K * .12) * .5 + .5, 11.);                 // 太い束
          float thin = pow(sin(phi * 27. + n1 * 5. + s / K * .22 + time * .4) * .5 + .5, 22.);       // 細い束
          float mid = pow(sin(phi * 12. - n2 * 4. - time * .25) * .5 + .5, 14.);
          float rays = (.015 + thick * 1.5 + mid * 1.2 + thin * 1.5) * (.35 + 1.3 * dp);
          float core = exp(-rr * rr * 16.);                                                          // 軸の芯
          float head = smoothstep(front, front - .16, sn);
          float pool = exp(-zz * 2.4) * exp(-dot(p.xy - T.xy, p.xy - T.xy) / (4. * K * K));
          float d = (edge * rays * (.25 + 1.3 * n1) * (1.2 - sn * .55) + core * .12) * head + pool * .05 * (.5 + .7 * n1) * head;
          vec3 col = mix(vec3(.2, 1.0, .5), vec3(.9, 1.4, 1.0), clamp(core * .5 + thin * .45 + mid * .2, 0., 1.));
          acc += d * col * dt / K;
          tt += dt;
        }
        vec3 o = acc * I * .8; gl_FragColor = vec4((1. - exp(-o * 1.5)) * 1.15, 1.);
      }`.replaceAll('${STEPS}', String(STEPS)) }));
  m.position.set((bmin.x + bmax.x) / 2, (bmin.y + bmax.y) / 2, (bmin.z + bmax.z) / 2); m.renderOrder = 3.0; m.frustumCulled = false; m.visible = false; scene.add(m);
  return { m, u, axis, e1, e2 };
}

/** 風にほどけた炎・光の煙：体積（レイマーチ）。剣から右（風下）へ、帯状の雲が長く流れる。画面全体にも、奥行きの違う風の筋（薄い霞）が左→右へ流れる */
function windSmoke(scene, K, box) {
  const u = { uW: { value: new THREE.Matrix4() }, time: { value: 0 }, ph: { value: 0 }, G: { value: 0 }, vis: { value: 1 }, K: { value: K }, bmin: { value: box.min }, bmax: { value: box.max }, fy: { value: box.fy },
    SW: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, SR: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, BL: { value: Array.from({ length: 30 }, () => new THREE.Vector4()) }, BA: { value: Array.from({ length: 30 }, () => new THREE.Vector4()) } };
  const STEPS = LIGHT ? 14 : 26;
  const m = new THREE.Mesh(new THREE.BoxGeometry(box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, ...ADD, side: THREE.FrontSide,
    vertexShader: 'varying vec3 wp; void main(){ vec4 w = modelMatrix * vec4(position, 1.); wp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 wp; uniform mat4 uW; uniform vec3 bmin, bmax; uniform vec4 SW[3], SR[3], BL[30], BA[30]; uniform float time, ph, G, vis, K, fy; ${N3}
      float sg1(float x){ return clamp(x, 0., 1.); }
      float rib(vec3 q){ return n3(q) * .5 + n3(q * vec3(2.1, 2.3, 2.1) + vec3(3.1, 1.7, 5.3)) * .3 + n3(q * vec3(4.6, 5.1, 4.4) + vec3(7.7, 2.9, 1.3)) * .2; }
      void main(){
        vec3 ro = (uW * vec4(cameraPosition, 1.)).xyz, rd = normalize((uW * vec4(wp, 1.)).xyz - ro);
        vec3 inv = 1. / rd, t0 = (bmin - ro) * inv, t1 = (bmax - ro) * inv, tmin = min(t0, t1), tmax = max(t0, t1);
        float ta = max(max(tmin.x, tmin.y), max(tmin.z, 0.)), tb = min(min(tmax.x, tmax.y), tmax.z);
        if (tb <= ta) discard;
        float dt = (tb - ta) / float(${STEPS}), tt = ta + dt * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        vec3 acc = vec3(0.);
        for (int i = 0; i < ${STEPS}; i++) {
          vec3 p = ro + rd * tt, P = p / K; float d = 0., hot = 0.;
          // 風の筋（画面全体・奥行きの違う2層）：x に長く伸びた波
          if (G > .01) {
            float g1 = rib(vec3((P.x - ph * 1.25) * .22, P.y * 1.5 + 2., P.z * .9 + time * .05)), g2 = rib(vec3((P.x - ph * .7) * .16 + 4., P.y * 1.1 - 3., P.z * .7 - time * .04));
            float band = exp(-pow((P.z - 3.2 - 1.1 * sin(P.x * .35 + time * .6)) / 2.6, 2.));
            d += G * band * (smoothstep(.42, .72, g1) * .22 + smoothstep(.45, .74, g2) * .16);
          }
          for (int i = 0; i < 30; i++) {   // ちぎれた炎の塊：もくもくした雲（塊ごとに、まわりを食い崩す濃淡）
            float al = BA[i].x; if (al < .01) continue;
            vec3 dv = P - BL[i].xyz; float r = BL[i].w, q = dot(dv, dv) / (r * r); if (q > 3.2) continue;
            vec3 nq = dv / r * 1.5 + vec3(BA[i].y * 7., BA[i].y * 3., 0.) + vec3(0., 0., time * .15);
            float nb = n3(nq) * .3 + n3(nq * 2.6 + 4.1) * .3 + n3(nq * 6.3 + 1.7) * .22 + n3(nq * 13. + 8.3) * .18;   // 細かい粒の濃淡（大きな塊にしない）
            float ag = BA[i].z, th = .12 + .3 * sg1(ag / 1.4);   // 時間がたつほど、しきい値が上がって粒だけが残る＝霧になって溶ける
            float cld = smoothstep(th, th + .3, exp(-q * .9) * (.15 + 1.55 * nb)) * al / (1. + ag * 1.3);
            d += cld * 1.15;
            hot += cld * (1. - smoothstep(.0, .9, ag)) * (.4 + .6 * nb) * .35;
          }
          if (d > .002) {
            vec3 col = mix(vec3(.05, .34, .28), vec3(.2, 1.05, .62), clamp(hot * .6, 0., 1.)) + vec3(.1, .45, .3) * clamp(hot * hot * .08, 0., .5);
            acc += col * d * dt / K;
          }
          tt += dt;
        }
        vec3 o = acc * vis * .46; gl_FragColor = vec4((1. - exp(-o * 1.1)) * 1.0, 1.);
      }`.replaceAll('${STEPS}', String(STEPS)) }));
  m.position.set((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, (box.min.z + box.max.z) / 2); m.renderOrder = 3.35; m.frustumCulled = false; m.visible = false; scene.add(m);
  return { m, u };
}

/** 剣の形の炎3本：刃・つば・柄・柄頭の輪郭そのものが炎でできている（硬い刃は無い）。輪郭から炎の舌が上へ立ち、中身は緑の発光。体積（レイマーチ）。
 *  消える時は先から揺らいで消え、壊される時は割れ目が白く光って、剣の形の炎が砕けて散る */
function flames(scene, K, org, box) {
  const u = { uW: { value: new THREE.Matrix4() }, time: { value: 0 }, vis: { value: 1 }, K: { value: K }, bmin: { value: box.min }, bmax: { value: box.max }, SW: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, SS: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, SV: { value: [0, 1, 2].map(() => new THREE.Vector4()) } };
  const STEPS = LIGHT ? 18 : 36;
  const m = new THREE.Mesh(new THREE.BoxGeometry(box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, ...ADD, side: THREE.FrontSide,
    vertexShader: 'varying vec3 wp; void main(){ vec4 w = modelMatrix * vec4(position, 1.); wp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 wp; uniform mat4 uW; uniform vec3 bmin, bmax; uniform vec4 SW[3], SS[3], SV[3]; uniform float time, vis, K; ${N3}
      const float LEN = ${LEN.toFixed(2)}, GB = ${GB.toFixed(2)}, BW = .22, GW = .34;
      float hs(float n){ return fract(sin(n * 91.7 + 7.1) * 43758.5453); }
      // 剣の形（x＝横、a＝柄の上端から下へ）の符号つき距離。内側が負。刃＝平行な縁と尖った切っ先、つば＝両端が上へ反る、柄、柄頭
      float sdS(vec2 p, out float wd){
        float x = abs(p.x), a = p.y;
        float tb = clamp((a - GB) / (LEN - GB), 0., 1.), w = BW * (1. - .22 * tb) * clamp((1. - tb) * 4.4, 0., 1.);
        wd = a > GB ? w : BW * .3;
        float db = max(x - w, max(GB - .03 - a, a - LEN));
        float ga = GB - .1 * pow(min(x / GW, 1.3), 2.);
        float dg = length(vec2(max(x - GW * .8, 0.), a - ga)) - (.058 - .028 * min(x / GW, 1.));
        float dgp = max(x - .05 - .01 * sin(a * 38.), max(a - GB, .04 - a));
        float dp = length(vec2(p.x, a + .05)) - .1;
        return min(min(db, dg), min(dgp, dp));
      }
      // 炎の1層分の濃さ（色つき）。erode＝壊れた破片が痩せて炎へ戻っていく度合い
      vec3 layer(float lx, float ly, float a, float nt, float n2, float riseK, float upMore, float crack, float erode, float sd){
        float wd, wd2;
        float dS = sdS(vec2(lx + (n2 - .5) * .04, a + (nt - .5) * .07), wd) + erode * (.35 + nt);
        float dT = sdS(vec2(lx + (n2 - .5) * (.1 + .16 * upMore), a + nt * riseK * (.55 + 1.9 * upMore)), wd2) + erode * .5;
        float sy = .075 + .06 * clamp(wd / BW, 0., 1.);   // 平らな板にならないよう、幅と同じくらいの厚みのある炎の塊
        float yy = ly / sy, yT = ly / (sy * 1.25 + .04), ty = exp(-yy * yy), tyT = exp(-yT * yT);
        float fill = smoothstep(.03, -.03, dS), rim = smoothstep(-.1, -.012, dS) * fill;
        float tg = smoothstep(.17 * (.35 + nt * 1.1) * (1. + upMore), 0., dT) * (.45 + .9 * smoothstep(.3, .75, n2 * .5 + nt * .6));
        float rx = lx / (.022 + .08 * clamp(wd / BW, 0., 1.)), ridge = exp(-rx * rx) * step(GB, a) * smoothstep(LEN, LEN - .35, a) * fill;
        float gem = exp(-(lx * lx + (a - GB) * (a - GB)) / .0045);
        float cl = 1. - abs(n3(vec3(lx * 5.2, a * 2.3, ly * 3.4) + sd * 7.) * 2. - 1.);
        float lines = smoothstep(.9, .985, cl) * crack * fill;
        vec3 c = fill * ty * (vec3(.2, 1.0, .5) * (.8 + .5 * nt) * .5 + vec3(.5, 1.2, .8) * rim * .45)
               + ridge * ty * vec3(.7, 1.3, .95) * .2 + gem * vec3(.9, 1.5, 1.1) * .5
               + tg * tyT * vec3(.03, .9, .35) * (.25 + .55 * upMore)
               + lines * ty * vec3(1., 1.5, 1.1) * 4.;
        return c * (1. + .9 * crack);
      }
      vec3 one(float lx, float ly, float a, vec4 ss, vec4 sv, float nt, float n2){
        float life = ss.x, ext = ss.y, b = ss.z, sd = ss.w;
        float crack = 0.;
        lx += ext * sin(time * 9. + a * 2.4 + sd * 6.) * .3 * (.25 + a / LEN);          // 消える時は炎が横へなびく
        float f = clamp((a + .1) / (LEN + .1), 0., 1.);
        float cut = 1.08 - ext * 1.35, keep = smoothstep(cut + .12, cut - .12, f + (n2 - .5) * .45);   // 先からちぎれて消える
        float gut = mix(1., .3 + .7 * n3(vec3(time * 5. + sd * 9., sd * 3., 0.)), ext);                // 明滅
        float k = keep * gut * life;
        if (k < .003) return vec3(0.);
        float riseK = .22 + sv.x * .9 + ext * .25, upMore = smoothstep(GB + .25, GB - .15, a);
        vec3 col = vec3(0.);
        if (b < .002) col = layer(lx, ly, a, nt, n2, riseK, upMore, crack, 0., sd);
        else {   // 左から風：剣の形の炎が右へ帯状にほどけ、雲・煙のように流れて薄れる
          float u = b;
          float tgt = .02 + .36 * (.5 + .5 * sin(a * 2.7 + (sd - 1.) * 2.1 + 1.3)) - .2 * (1. - clamp(a / .55, 0., 1.)) + .08 * clamp((lx + .3) / .6, 0., 1.);   // 風の当たる左側・先に崩れる所から
          float nn = n3(vec3(lx * 3.4 + sd * 5., a * 2.3, sd * 3.7)) * .4 + n3(vec3(lx * 9., a * 7., sd + 9.)) * .4 + n3(vec3(lx * 20., a * 15., sd + 3.)) * .2;
          float x = u - tgt - (nn - .5) * .6, dis = smoothstep(-.12, .3, x), rim = smoothstep(-.1, 0., x) * (1. - smoothstep(0., .14, x));
          float pull = smoothstep(-.05, .2, x) * .5;                                                          // ちぎれる所は風下へ引かれる
          vec3 base = layer(lx - pull, ly, a, nt, n2, riseK * (1. + .25 * rim), upMore, 0., dis * .7, sd);
          float nf = n3(vec3(lx * 30. + sd * 3., a * 22., ly * 18. + time * .9)) * .6 + n3(vec3(lx * 61., a * 47., ly * 30. + sd)) * .4;   // 細かい粒
          float dens = clamp(1. - dis * 1.5 + (nf - .5) * 1.5 * smoothstep(0., .2, dis), 0., 1.) * (1. - .4 * smoothstep(0., .35, u));      // 縁から粒に砕けて、密度が下がっていく
          col = base * dens * (1. + rim * .2 * (.5 + nn)) * (1. - .5 * smoothstep(0., .6, u)) * (1. - smoothstep(.55, .8, u)) * mix(vec3(1.), vec3(.5, .8, .62), smoothstep(0., .25, u));     // 緑と白の発光は残す（白飛びは抑える）
        }
        return col * k;
      }
      void main(){
        vec3 ro = (uW * vec4(cameraPosition, 1.)).xyz, rd = normalize((uW * vec4(wp, 1.)).xyz - ro), roK = ro / K;
        float jit = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        vec3 acc = vec3(0.);
        for (int k = 0; k < 3; k++) {   // 剣ごとの箱の中だけを細かく積む（薄い炎を飛ばさない）
          vec4 sw = SW[k], ss = SS[k], sv = SV[k];
          if (ss.x < .003) continue;
          float th = sw.w, c = cos(th), s = sin(th); vec3 r0 = roK - sw.xyz;
          vec3 L0 = vec3(r0.x * c - r0.z * s, r0.y, -(r0.x * s + r0.z * c)), Ld = vec3(rd.x * c - rd.z * s, rd.y, -(rd.x * s + rd.z * c));
          float br = step(.001, ss.z);   // ほどける間は、右へ長く伸びる箱
          vec3 bl = vec3(-(.8 + .5 * br), -(.5 + .4 * br), -(.9 + 1.3 * sv.x + .9 * br)), bh = vec3(.8 + 1.6 * br, .5 + .4 * br, LEN + .25 + 1.3 * br);
          vec3 iv = 1. / Ld, a0 = (bl - L0) * iv, a1 = (bh - L0) * iv, lo = min(a0, a1), hi = max(a0, a1);
          float t0 = max(max(lo.x, lo.y), max(lo.z, 0.)), t1 = min(min(hi.x, hi.y), hi.z);
          if (t1 <= t0) continue;
          float dtk = (t1 - t0) / float(${STEPS}), tk = t0 + dtk * jit;
          for (int i = 0; i < ${STEPS}; i++) {
            vec3 Lp = L0 + Ld * tk, q = roK + rd * tk;
            float nt = fb3(vec3(q.x * 3.4, q.y * 3.4, q.z * .55 - time * 2.6)), n2 = n3(vec3(q.x * 4.2, q.y * 4.2, q.z * 1.5 - time * 3.4) + 11.);
            acc += one(Lp.x, Lp.y, Lp.z, ss, sv, nt, n2) * dtk * 8.;
            tk += dtk;
          }
        }
        vec3 o = acc * vis; gl_FragColor = vec4((1. - exp(-o * 1.2)) * 1.2, 1.);
      }`.replaceAll('${STEPS}', String(STEPS)) }));
  m.position.set((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, (box.min.z + box.max.z) / 2); m.renderOrder = 3.3; m.frustumCulled = false; m.visible = false; scene.add(m);
  return { m, u };
}

export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene, camera } = st, cc = ctx.cast;
  ctx.renderer.localClippingEnabled = true;
  const board = at3d(ctx.board) || { x: 0, y: 0, w: 5.6, h: 8 }, bx = board.x, by = board.y;
  const to = cc ? cc.to : { x: bx, y: by - board.h * .28, w: .7 };
  const K = to.w / .86, kc = to.w / CW; let KS = K * 1.3;   // KS＝剣の大きさの単位                                   // K＝置き場の横幅
  const fx = bx, fy = by + (by - to.y) * .5;                              // 相手のモンスターの列の中央（剣が浮かぶ所）

  /* 背景（下の描画面）：暗い空・机の面の体積の霧 */
  const bg = sky(scene), fog = fogGreen(scene, board, K);
  const lows = [bg.m, ...fog.meshes];
  for (const m of lows) { m.layers.enable(3); digi(m.material, m === bg.m ? .85 : 1, .3); }   // 緑の空と霧は、立体にも描き（空は卓の点が透ける程度）、電子盤の点の地図にも描く   // 緑の空と霧は、普通の絵には描かず、電子盤の点々の地図（層3）にだけ描く
  /* 天の光（太陽は画面の外）・炎・粒 */
  const S = V(fx + .35 * K, fy + 5.8 * K, 17 * K), Tg = V(fx, fy - .2 * K, 0);
  const beam = sunBeam(scene, K, S, Tg);
  const fl = flames(scene, KS, V(fx, fy, 0), { min: V(fx - 3.9 * K, fy - 1.3 * K, 0), max: V(fx + 3.9 * K, fy + 1.3 * K, 13 * K) });
  const ws = windSmoke(scene, KS, { min: V(fx - 5 * K, fy - 2.2 * K, 0), max: V(fx + 11 * K, fy + 2.4 * K, 13 * K), fy });
  const fine = softMotes(scene, LIGHT ? 700 : 1100, { order: 3.4 }), dust = softMotes(scene, LIGHT ? 120 : 220, { order: 3.2, additive: false });
  for (const mm of [fine.mesh, dust.mesh]) { const al_ = mm.geometry.getAttribute('al'), g_ = new THREE.IcosahedronGeometry(1, 3); g_.setAttribute('al', al_); mm.geometry = g_; }   // 粒を丸く細かい多面体に（角ばって見えないように）
  /* 雷（サイクロンの雷と同じ作り。札に1本、剣に1本ずつ）と、当たった所の光 */
  const unit = to.w / .7, strikes = [0].map(i => ({ b: bolts(scene, 260, 3.6, unit), ball: glowBall(scene, [.25, 1.5, 1.3], 3.7), ball2: glowBall(scene, [.1, .5, 1.5], 3.65) }));
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), vtmp = new THREE.Vector3();
  const onScreen = (sx, sy, z, out_) => {   // 画面の位置 → 盤の上の高さ z の点（雷の出どころを画面の上の端にする）
    const parent = fl.m.parent; parent.updateMatrixWorld(); ctx.camera.updateMatrixWorld();
    ray.setFromCamera(ndc.set(sx / innerWidth * 2 - 1, 1 - sy / innerHeight * 2), ctx.camera); ray.ray.applyMatrix4(new THREE.Matrix4().copy(parent.matrixWorld).invert());
    plane.constant = -z; return ray.ray.intersectPlane(plane, out_) || out_.set(fx, fy + K, z);
  };
  const toScreenX = p => { const parent = fl.m.parent; parent.updateMatrixWorld(); vtmp.copy(p).applyMatrix4(parent.matrixWorld).project(ctx.camera); return (vtmp.x + 1) / 2 * innerWidth; };
  let bolted = '', boltSeed = 0;
  const strikePoint = i => { if (i === 0) return V(to.x, to.y, .07); const th = SLOT[i - 1].th, a = 1.3; return V(((fx / KS) + SLOT[i - 1].x - Math.sin(th) * a) * KS, fy, (ZH - a * Math.cos(th)) * KS); };
  const buildBolts = () => {   // 雷の道は、壊される度・画面の大きさごとに1回だけ作る
    const key = boltSeed + ':' + innerWidth + 'x' + innerHeight + ':' + KS.toFixed(3); if (key === bolted) return; bolted = key;
    strikes.forEach((S_, i) => { const tp = strikePoint(i), sx = toScreenX(tp), from = onScreen(Math.min(innerWidth - 20, Math.max(20, sx + (Math.random() - .5) * 110)), 4, 4.6 * unit, V(0, 0, 0)); S_.tp = tp; S_.b.set(stroke(from, tp, 40 + i * 211 + boltSeed * 53, unit)); });
  };
  /* 発動した札（置き場に残る）*/
  const back = tex(cardBack());
  const card = makeCard(tex(cc.face), back); scene.add(card);
  const o = new THREE.Object3D(), inv = new THREE.Matrix4();

  let mode = 'activate';
  const api = {
    end: ENDS.activate, hold: 0,
    layout: (W_, H_, buf) => st.layout(W_, H_, buf),
    low: lows,
    mode(m) { mode = m; api.end = ENDS[m]; },
    reset() { api.mode('activate'); },
    /** 剣の足元の点と、柄の上の端（大きさ 1 の時）。対戦の卓が、上の LP の枠にかからない大きさ（shrink）を決める */
    tops: () => ({ base: V(fx, fy, 0), top: SLOT.map(s => V(fx + s.x * K * 1.3, fy, (ZH + .25) * K * 1.3)) }),
    gone: t => stateAt(mode, t).card >= 1,   // 札が墓地へ着いた（自分の墓地の枚数が増える）
    light: t => { const r = stateAt(mode, t); return 1 - .82 * r.mood * (1 - .6 * Math.min(1, r.flash)) + r.up; },   // 明転：暗さが戻る時、一瞬だけ通常より明るくして「ぱっと明るくなった」と分かるように
    warm: [300, 1800, 3000, 3700, 4500, 5800],
    cues: [], breaks: [], arrive: [], times: { END: ENDS.activate },
    draw,
  };

  function draw(t) {
    const ks = K * 1.3 * (api.shrink || 1); // 対戦の卓：上の LP の枠に剣がかからない大きさにする（見本は 1 のまま）
    if (ks !== KS) { KS = ks; fl.u.K.value = KS; ws.u.K.value = KS; }
    const r = stateAt(mode, t), c = t / 1000;
    // 対戦の卓：もうターンで消えた本数（右→左の順）は、他の演出でうすくなる時・壊れる時にも戻さない。見本ページでは 0 のまま
    if (api.lost && (mode === 'activate' || mode === 'fade' || mode === 'break')) for (let k = 0; k < api.lost; k++) { const i = [2, 0, 1][k]; r.ext[i] = 1; }
    const vis = r.vis;
    st.render(0);
    { const par = fl.m.parent; if (par) { par.updateMatrixWorld(); inv.copy(par.matrixWorld).invert(); fog.u.uW.value.copy(inv); ws.u.uW.value.copy(inv); beam.u.uW.value.copy(inv); fl.u.uW.value.copy(inv); } }
    // 背景
    const fl_ = Math.min(1, r.flash), mo = r.mood * (1 - .55 * fl_);   // 雷の閃光の間だけ、まわりが照る
    bg.u.time.value = c; bg.u.alpha.value = r.bgA; bg.m.visible = r.bgA > .003;   // 明転が終わったら、暗い空の面そのものを描かない
    bg.u.sky.value = r.sky * vis; bg.u.mood.value = 1 - mo * .85; globalThis.__fxAmt = Math.min(1, mo * r.bgA);
    fog.u.time.value = c; fog.u.k.value = r.fog * (.35 + .65 * Math.min(1, mo * 2.2 + .35)) * vis; fog.meshes[0].visible = fog.u.k.value > .01;
    fog.u.wx.value = r.wind * 5.5 * K; fog.u.c1.value.set(fx, fy); fog.u.g1.value = (r.beam * .65 + .3 * r.fog + .9 * fl_) * vis;
    SLOT.forEach((s_, i) => { const d_ = r.desc[i], l_ = d_ <= 0 ? 0 : Math.min(1.1, (.45 + .55 * out(sg(d_, 0, .8))) * (1 - r.ext[i]) * (1 - sg(r.brk[i], .3, .6)) * (1 + 1.6 * sg(r.brk[i], 0, .3) * (1 - sg(r.brk[i], .3, .5)))); fog.u.SG.value[i].set((fx / KS + s_.x) * KS, fy, l_ * vis * 1.1); });
    // 天の光
    beam.u.time.value = c; beam.u.front.value = r.front; beam.u.I.value = r.beam * vis * 1.2; beam.m.visible = beam.u.I.value > .01;
    // 剣の状態
    const sg_ = SLOT.map((s, i) => {
      const d = r.desc[i], e = r.ext[i], b = r.brk[i], fall = (1 - out(d)) * 5.4;
      const bob = d >= 1 ? Math.sin(c * 2.1 + i * 2.1) * .07 : 0;
      const hx = fx / KS + s.x, hy = fy / KS, hz = ZH + fall + bob;
      const life = d <= 0 ? 0 : (.45 + .55 * out(sg(d, 0, .8))) * (b >= 1 ? 0 : 1);
      return { hx, hy, hz, e, b, d, life, spd: d < 1 ? Math.min(1, (1 - out(d)) * 1.6) : 0 };
    });
    fl.u.time.value = c; fl.u.vis.value = vis * 1.0;
    sg_.forEach((q, i) => { fl.u.SW.value[i].set(q.hx, q.hy, q.hz, SLOT[i].th); fl.u.SS.value[i].set(q.life, q.e, q.b, i + 1); fl.u.SV.value[i].set(q.spd, Math.cos(SLOT[i].th), Math.sin(SLOT[i].th), 0); });
    fl.m.visible = sg_.some(q => q.life > .01);
    ws.u.time.value = c; ws.u.ph.value = r.wind * 6.5; ws.u.vis.value = vis; ws.u.G.value = r.windA * .55;
    sg_.forEach((q, i) => { ws.u.SW.value[i].set(q.hx, q.hy, ZH, SLOT[i].th); ws.u.SR.value[i].set(r.wsA[i], r.wsR[i], 0, 0); });
    if (mode === 'break') for (let j = 0; j < 3; j++) for (let k = 0; k < NB; k++) {
      const idx = j * NB + k, sd_ = 500 + idx * 7, a = ((k + .5) / NB) * LEN + (H(sd_) - .5) * .12, tb = WST[j] + birthU(a, j) * DUR, age = Math.max(0, (t - tb) / 1000), al = t < tb ? 0 : sg(age, 0, .25) * (1 - sg(age, .7 + H(sd_ + 1) * .4, 1.5)) * (1 - sg(t, 3100, ENDB));
      const th_ = SLOT[j].th, x0 = sg_[j].hx - Math.sin(th_) * a + (H(sd_ + 9) - .3) * .35 * Math.min(1, age * 2), z0 = ZH - a * Math.cos(th_), v = (1.1 + H(sd_ + 2) * .9) * 1.3;
      ws.u.BL.value[idx].set(x0 + age * v + age * age * .5, sg_[j].hy + (H(sd_ + 3) - .5) * .5 * age, z0 + age * (.15 + .35 * H(sd_ + 4)) + Math.sin(age * 3 + idx) * .08 * age, .34 + age * (.55 + .4 * H(sd_ + 5)));
      ws.u.BA.value[idx].set(al, H(sd_ + 6), age, 0);
    }
    ws.m.visible = mode === 'break' && (r.windA > .01 || r.brk.some(b => b > .001) && t < ENDB);
    // 札（置き場に残る。壊れる時は墓地へ）
    { const go = STAY() ? 0 : io(r.card), g = cc.gy || to;
      card.position.set(lerp(to.x, g.x, go), lerp(to.y, g.y, go), .09 + .1 * Math.sin(go * Math.PI));
      card.scale.setScalar(lerp(kc, (g.w || to.w) / CW, go)); card.rotation.set(0, 0, 0); card.opacity(r.card >= 1 && !STAY() ? 0 : 1); if (api.noCard) card.visible = false; }
    // 粒
    fine.begin(); dust.begin();
    const bI = r.beam * vis;
    if (bI > .02) {
      const ax = beam.axis;
      for (let i = 0; i < (LIGHT ? 90 : 220); i++) {   // 光の中を漂う塵
        const u1 = (H(i) + c * .028 * (.5 + H(i + 1))) % 1, zz = (.1 + u1 * 9.5) * K;
        const along = (zz - S.z) / ax.z;   // 太陽から zz の高さまでの距離
        const cx = S.x + ax.x * along, cy = S.y + ax.y * along, R = (.8 + along / K * .2) * K * (1 + 1.15 * Math.exp(-zz / K / 1.4)) * .8;
        const a = H(i + 2) * TAU + c * (.12 + H(i + 3) * .15), rr = Math.sqrt(H(i + 4)) * R;
        fine.put(cx + Math.cos(a) * rr + Math.sin(c * .7 + i) * .04 * K, cy + Math.sin(a) * rr * .8, zz, (i % 9 === 0 ? .07 + H(i + 5) * .06 : .012 + H(i + 5) * .04) * K, [1.1, 1.8, 1.3], bI * Math.sin(u1 * Math.PI) * (.4 + .5 * H(i + 6)) * Math.min(1, r.front * 1.2));
      }
    }
    sg_.forEach((q, i) => {   // 剣のまわりの火の粉・消える時の煙・割れる時の火花
      if (q.d <= 0.05) return;
      const gone = q.e >= 1 || q.b >= 1;
      for (let n = 0; n < (LIGHT ? 9 : 18) && q.b < .3; n++) {   // 輪郭から立ちのぼる火の粉：ほどけ始めたら止める

        const sd_ = i * 50 + n, ph = H(sd_) + c * (.22 + H(sd_ + 1) * .3), a = (H(sd_ + 3) < .25 ? -.05 + H(sd_ + 7) * .5 : GB + H(sd_ + 3) * (LEN - GB)), wdt = a < GB ? .07 : .22 * (1 - .22 * (a - GB) / (LEN - GB)) * Math.min(1, (LEN - a) * 4.4);
        const side = (H(sd_ + 2) < .5 ? -1 : 1) * (wdt + .02 + H(sd_ + 8) * .1), th_ = SLOT[i].th;
        for (let tr = 0; tr < 3; tr++) {
          const u1 = ((ph - tr * .04) % 1 + 1) % 1, rise = u1 * (1.1 + H(sd_ + 9) * 1.3);
          const x = q.hx + side + Math.sin(c * 1.6 + n * 1.7 + u1 * 5) * .05 * u1 - Math.sin(th_) * (a - rise * .9), z = q.hz - (a - rise) * Math.cos(th_);
          fine.put(x * KS, q.hy * KS + (H(sd_ + 4) - .5) * .12 * KS, z * KS, (.007 + H(sd_ + 5) * .016) * KS * (1 - tr * .28), [.45, 1.7, .8], vis * (gone ? 0 : (1 - q.e) * (1 - q.b)) * Math.sin(u1 * Math.PI) * (.75 - tr * .22) * Math.min(1, q.d * 2));
        }
      }
      if (q.e > .15 && q.e < 1) for (let n = 0; n < (LIGHT ? 6 : 12); n++) {   // 消された炎から立つ暗い煙
        const u1 = (H(i * 70 + n) + c * .3) % 1, a = H(i * 70 + n + 1) * LEN * (1 - q.e * .5);
        dust.put((q.hx - Math.sin(SLOT[i].th) * a + Math.sin(c * 2 + n) * .1) * KS, q.hy * KS, (q.hz - a * Math.cos(SLOT[i].th) + u1 * 1.6) * KS, (.2 + u1 * .5) * KS, [.05, .09, .08], vis * .3 * sg(q.e, .15, .5) * (1 - u1) * (1 - sg(q.e, .9, 1)));
      }
      if (q.b > .02 && q.b < 1) {   // ちぎれる所から、小さな火の粉が雲に混ざって右へ（点だけ・光の塊にはしない）
        for (let n = 0; n < (LIGHT ? 8 : 16); n++) {
          const sd_ = i * 90 + n, a = H(sd_) * LEN, age = Math.max(0, (t - WST[i] - birthU(a, i) * DUR) / 1000);
          if (age <= 0 || age > 1.5) continue;
          fine.put((sg_[i].hx - Math.sin(SLOT[i].th) * a + age * (1.4 + H(sd_ + 1) * 1.6)) * KS, (q.hy + (H(sd_ + 2) - .5) * .4 * age) * KS, (ZH - a * Math.cos(SLOT[i].th) + age * .3 + Math.sin(age * 4 + n) * .1) * KS, (.006 + H(sd_ + 4) * .012) * KS, [.3, 1.0, .65], vis * (1 - sg(age, .6, 1.5)) * .8);
        }
      }
      const land = sg(t - LAND[i], 900, 1500);
      if (mode === 'activate' && land > 0 && land < 1) for (let n = 0; n < 14; n++) {   // 降りきった所で、光の塵がふわっと広がる
        const a = H(i * 33 + n) * TAU, rr = (.3 + land * 1.5) * (.5 + H(i * 33 + n + 1));
        fine.put((q.hx + Math.cos(a) * rr * .8) * KS, (q.hy + Math.sin(a) * rr * .45) * KS, (q.hz - LEN * .9 + .3 + H(i * 33 + n + 2) * .5) * KS, (.18 + H(i * 33 + n + 3) * .2) * KS, [.5, 1.5, 1.0], (1 - land) * .22);
      }
    });
    // 雷（サイクロンの破壊のとき）：札に1本 → 暗くなる → 剣へ1本ずつ。立体の筋・当たった所の光・散る火花
    if (mode === 'break') {
      buildBolts();
      strikes.forEach((S_, i) => {
        const T_ = 0, d_ = t - T_;
        if (d_ < 0 || d_ > 650) { S_.b.show(0, 0, 0); S_.ball(vtmp, 0, 0); S_.ball2(vtmp, 0, 0); return; }
        const core = (1 - sg(d_, 80, 140)) + .75 * sg(d_, 140, 165) * (1 - sg(d_, 165, 300)), halo = .95 * Math.exp(-d_ / 170);
        S_.b.show(sg(d_, 0, 60), core, halo);
        const fa = Math.exp(-d_ / 95) + (d_ > 130 ? .6 * Math.exp(-(d_ - 130) / 80) : 0);
        S_.ball(S_.tp, (.55 + .7 * sg(d_, 0, 200)) * KS * 1.2, fa * .9); S_.ball2(S_.tp, (1.1 + 1.4 * sg(d_, 0, 300)) * KS * 1.2, fa * .5);
        for (let n = 0; n < (LIGHT ? 16 : 34); n++) {   // 当たった所から散る火花
          const sp = sg(d_, 30, 560), a = H(n * 5 + i * 77) * TAU, e_ = (H(n * 5 + i * 77 + 1) - .3) * 1.3, v = .5 + H(n * 5 + i * 77 + 2) * 1.8;
          fine.put(S_.tp.x + Math.cos(a) * v * sp * KS * .8, S_.tp.y + Math.sin(a) * v * sp * KS * .5, S_.tp.z + (e_ * v * sp - 1.1 * sp * sp) * KS, (.012 + H(n * 5 + i * 77 + 3) * .03) * KS, i === 0 ? [1.4, 1.6, 1.2] : [.9, 2.2, 1.3], (1 - sp) * (1 - sp) * .9 * Math.min(1, d_ / 30));
        }
      });
      if (r.windA > .01) for (let n = 0; n < (LIGHT ? 26 : 60); n++) {   // 左から右へ吹く風に乗る細かい粒（尾を引く）
        const sp_ = .35 + H(n * 3 + 1) * .5, ph = (H(n * 3) + c * sp_) % 1;
        for (let tr = 0; tr < 3; tr++) {
          const p2 = ((ph - tr * .035) % 1 + 1) % 1;
          fine.put(fx + (-4.4 + p2 * 8.8) * K, fy + (H(n * 3 + 2) - .5) * 3.4 * K + Math.sin(p2 * 9 + n) * .12 * K, (.15 + H(n * 5 + 4) * 3.2) * K, (.008 + H(n * 5 + 3) * .016) * K * (1 - tr * .25), [.35, 1.1, .7], r.windA * Math.sin(p2 * Math.PI) * (.55 - tr * .14));
        }
      }
    } else strikes.forEach(S_ => { S_.b.show(0, 0, 0); S_.ball(vtmp, 0, 0); S_.ball2(vtmp, 0, 0); });
    fine.end(); dust.end();
    }
  draw(0);
  return api;
}
