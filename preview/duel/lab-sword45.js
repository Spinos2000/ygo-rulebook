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
import { softMotes } from './lab-soft.js?v=20261205230933';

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
const LAND = [3000, 3200, 3450], ENDS = { activate: 6200, turn1: 2500, turn2: 2500, turn3: 3700, fade: 2900, break: 4100 };
const sg = (t, a, b) => seg(t, a, b);

/** そのモード・時刻の状態。desc＝降りてくる(0→1)、ext＝消される(0→1)、brk＝割れる(0→1)。vis＝全体の濃さ。mood＝暗さ。beam＝光の強さ。front＝光が降りた先の位置 */
function stateAt(mode, t) {
  const r = { desc: [1, 1, 1], ext: [0, 0, 0], brk: [0, 0, 0], vis: 1, mood: .4, beam: .3, front: 1.2, sky: .6, card: 0, fog: 1 };
  if (mode === 'activate') {
    r.desc = LAND.map(a => sg(t, a, a + 1000));
    r.mood = io(sg(t, 0, 700)) * (1 - .6 * io(sg(t, 3300, 4800)));
    r.front = lerp(.3, 1.2, io(sg(t, 1400, 3300)));
    r.beam = sg(t, 1400, 2500) * lerp(1, .22, io(sg(t, 3300, 4600)));
    r.sky = io(sg(t, 500, 2000)) * lerp(1, .6, sg(t, 3500, 5500));
    r.fog = io(sg(t, 100, 900));
  } else if (mode === 'turn1' || mode === 'turn2' || mode === 'turn3') {
    const n = Number(mode.slice(4)), s = sg(t, 200, 1900);
    for (let k = 0; k < n; k++) { const i = [2, 0, 1][k]; r.ext[i] = k < n - 1 ? 1 : s; }
    if (n >= 1 && n < 3) for (let k = 0; k < n - 1; k++) r.desc[[2, 0, 1][k]] = 1;
    if (n === 3) { r.card = sg(t, 1700, 2600); r.beam = .3 * (1 - sg(t, 1500, 2400)); r.mood = .4 * (1 - .75 * sg(t, 1800, 3000)); r.sky = .6 * (1 - sg(t, 1500, 2600)); r.fog = 1 - sg(t, 2500, 3700); }
  } else if (mode === 'fade') {
    r.vis = 1 - .82 * io(sg(t, 0, 500)) + .82 * io(sg(t, 1700, 2300));
    r.mood = .4 * r.vis;
  } else if (mode === 'break') {
    r.brk = [sg(t, 800, 2200), sg(t, 1400, 2800), sg(t, 300, 1700)];
    r.card = sg(t, 2700, 3600); r.beam = .3 * (1 - sg(t, 1600, 3200)); r.mood = .4 * (1 - .75 * sg(t, 3000, 3900)); r.sky = .6 * (1 - sg(t, 1800, 3200)); r.fog = 1 - sg(t, 3000, 4100);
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
  const u = { uW: { value: new THREE.Matrix4() }, time: { value: 0 }, k: { value: 0 }, bmin: { value: bmin }, bmax: { value: bmax }, K: { value: K }, c1: { value: new THREE.Vector2(99, 99) }, g1: { value: 0 }, SG: { value: [0, 1, 2].map(() => new THREE.Vector3()) } };
  const STEPS = LIGHT ? 7 : 11;
  const m = new THREE.Mesh(new THREE.BoxGeometry(bmax.x - bmin.x, bmax.y - bmin.y, Hf), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, side: THREE.FrontSide,
    vertexShader: 'varying vec3 wp; void main(){ vec4 w = modelMatrix * vec4(position, 1.); wp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 wp; uniform mat4 uW; uniform vec3 bmin, bmax; uniform float time, k, K, g1; uniform vec2 c1; uniform vec3 SG[3]; ${N3}
      float dens(vec3 p){
        vec3 q = (p - bmin) / (bmax - bmin); float hg = q.z;
        vec3 w = vec3(time * .06, time * .02, time * .012) * K;
        vec3 s = p / (K * vec3(2.3, 2.3, 1.2));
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

/** 緑の炎の剣3本：刃の形（つば・切っ先）を芯にして、炎が刃を包んで上へ昇る体積（レイマーチ）。消える時は揺らいで先からちぎれる */
function flames(scene, K, org, box) {
  const u = { uW: { value: new THREE.Matrix4() }, time: { value: 0 }, vis: { value: 1 }, K: { value: K }, bmin: { value: box.min }, bmax: { value: box.max }, SW: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, SS: { value: [0, 1, 2].map(() => new THREE.Vector4()) } };
  const STEPS = LIGHT ? 18 : 30;
  const m = new THREE.Mesh(new THREE.BoxGeometry(box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, ...ADD, side: THREE.FrontSide,
    vertexShader: 'varying vec3 wp; void main(){ vec4 w = modelMatrix * vec4(position, 1.); wp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 wp; uniform mat4 uW; uniform vec3 bmin, bmax; uniform vec4 SW[3], SS[3]; uniform float time, vis, K; ${N3}
      const float LEN = ${LEN.toFixed(2)}, GB = ${GB.toFixed(2)};
      float one(vec3 q, vec4 sw, vec4 ss, float nt, float n2, out float inner, out float core){
        float th = sw.w, c = cos(th), s = sin(th); vec3 r = q - sw.xyz;
        float lx = r.x * c - r.z * s, lz = r.x * s + r.z * c, ly = r.y;
        float a = -lz, ext = ss.y, life = ss.x;
        lx += (n2 - .5) * .09 + ext * sin(time * 9. + a * 2.4 + ss.w * 6.) * .3 * (.25 + a / LEN);   // 熱のゆらぎ・消える時は横へなびく
        float tb = clamp((a - GB) / (LEN - GB), 0., 1.), up = max(-a, 0.);
        float bw = a < GB ? .06 : .19 * (1. - pow(tb, 1.7));
        float baseW = a < 0. ? .1 * (1. - clamp(up / 1.1, 0., 1.)) : bw;
        float w0 = baseW * 1.05 + .065;
        float rrO = length(vec2(lx / w0, ly / (w0 * 1.6)));
        float reach = 1. + 2.0 * nt * (1. + .6 * (1. - tb) + up * .3);                 // 縦に長い舌：雑音が高いほど遠くまで伸びる
        float rrN = rrO / reach + (.5 - nt) * .75 + (.5 - n2) * .3;
        float outer = pow(smoothstep(1., .04, rrN), 1.35) * (.25 + 1.25 * smoothstep(.28, .72, n2 * .5 + nt * .6));   // 炎の舌：濃淡のはっきりした縦長のゆらぎ
        inner = pow(smoothstep(1., .1, rrO / (1. + .9 * nt) + (.5 - n2) * .4), 1.3);                       // 内炎（明るく細い）
        float cw = bw + .03; core = smoothstep(.62, 0., length(vec2(lx / cw, ly / (cw * 1.7)))) * step(0., a) * smoothstep(LEN + .02, LEN - .08, a);
        float endk = smoothstep(LEN + .3, LEN - .1, a) * (1. - smoothstep(.5, 1.1, up));
        float cut = 1.08 - ext * 1.35;
        float keep = smoothstep(cut + .12, cut - .12, tb + (n2 - .5) * .45 + (a < 0. ? .35 : 0.));   // 先からちぎれて消える
        float gut = mix(1., .3 + .7 * n3(vec3(time * 5. + ss.w * 9., ss.w * 3., 0.)), ext);             // 明滅
        float k = keep * gut * life * endk; core *= keep * gut * life; inner *= k;
        return outer * k;
      }
      void main(){
        vec3 ro = (uW * vec4(cameraPosition, 1.)).xyz, rd = normalize((uW * vec4(wp, 1.)).xyz - ro);
        vec3 inv = 1. / rd, t0 = (bmin - ro) * inv, t1 = (bmax - ro) * inv, tmin = min(t0, t1), tmax = max(t0, t1);
        float ta = max(max(tmin.x, tmin.y), max(tmin.z, 0.)), tb = min(min(tmax.x, tmax.y), tmax.z);
        if (tb <= ta) discard;
        float dt = (tb - ta) / float(${STEPS}), tt = ta + dt * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        vec3 acc = vec3(0.);
        for (int i = 0; i < ${STEPS}; i++) {
          vec3 p = ro + rd * tt, q = p / K;
          float nt = fb3(vec3(q.x * 3.4, q.y * 3.4, q.z * .55 - time * 2.6)), n2 = n3(vec3(q.x * 4.2, q.y * 4.2, q.z * 1.5 - time * 3.4) + 11.);
          float dO = 0., dI = 0., dC = 0.;
          for (int k = 0; k < 3; k++) { float i1, c1; float d = one(q, SW[k], SS[k], nt, n2, i1, c1); dO += d; dI += i1; dC = max(dC, c1); }
          if (dO > .003 || dC > .003) {
            vec3 c = vec3(.0, .72, .3) * dO * .85 + vec3(.2, 1.15, .5) * dI * .4 + vec3(.7, 1.4, .9) * dC * .12;
            acc += c * dt / K * 1.5;
          }
          tt += dt;
        }
        vec3 o = acc * vis; gl_FragColor = vec4((1. - exp(-o * 1.2)) * 1.2, 1.);
      }`.replaceAll('${STEPS}', String(STEPS)) }));
  m.position.set((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, (box.min.z + box.max.z) / 2); m.renderOrder = 3.3; m.frustumCulled = false; m.visible = false; scene.add(m);
  return { m, u };
}

/** 剣の刃の立体：厚みのある面取りの刃（中央の稜線つき・6つに割れる）・十字のつば（反りと宝玉）・巻いた柄・柄頭。向きは「柄が上（+z）、切っ先が下」。K単位 */
function makeSword(scene, th) {
  const og = new THREE.Group(); og.rotation.y = th; scene.add(og);
  const mat = new THREE.MeshStandardMaterial({ color: 0x1b5d47, emissive: 0x16a060, emissiveIntensity: .5, metalness: .35, roughness: .55, transparent: false, flatShading: false });
  const matG = new THREE.MeshStandardMaterial({ color: 0x3f9a78, emissive: 0x28c070, emissiveIntensity: .45, metalness: .45, roughness: .45, transparent: false });
  const matE = new THREE.MeshStandardMaterial({ color: 0xcfffe0, emissive: 0x7dffb0, emissiveIntensity: 1.3, roughness: .4, transparent: true });
  const bwAt = t => .19 * (1 - Math.pow(t, 1.7)), NSEG = 6, chunks = [];
  for (let j = 0; j < NSEG; j++) {
    const t0 = j / NSEG, t1 = (j + 1) / NSEG, h = (LEN - GB) / NSEG;
    const g = new THREE.CylinderGeometry(bwAt(t0), Math.max(bwAt(t1), .001), h, 6, 1); g.scale(1, 1, .3); g.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(g, mat); m.position.z = -(GB + (j + .5) * h); og.add(m);
    chunks.push({ m, z0: m.position.z, v: [(H(j * 3 + 1) - .5) * 1.5, (H(j * 3 + 2) - .5) * 1.1, (H(j * 3 + 3) - .3) * .5], s: [(H(j + 40) - .5) * 5, (H(j + 50) - .5) * 5, (H(j + 60) - .5) * 5], mat });
  }
  const hilt = new THREE.Group(); hilt.position.z = -GB / 2; og.add(hilt);   // 柄とつば（中心は柄の真ん中）
  const box = (w, d, hh, x, z, ry = 0, m = matG) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, d, hh), m); b.position.set(x, 0, z); b.rotation.y = ry; hilt.add(b); return b; };
  box(.36, .15, .15, 0, -GB / 2);                                                                 // つばの中央
  for (const sd of [-1, 1]) {   // 反ったつばの腕：細くなりながら柄頭の側へ反る、なめらかな管
    const pts = []; for (let i = 0; i <= 12; i++) { const u = i / 12, x = .12 + u * .74; pts.push(new THREE.Vector3(sd * x, 0, -GB / 2 + Math.pow(u, 2.2) * .3)); }
    for (let i = 0; i < 12; i++) {
      const a_ = pts[i], b_ = pts[i + 1], len = a_.distanceTo(b_), r0 = .075 * (1 - i / 12) + .018, r1 = .075 * (1 - (i + 1) / 12) + .018;
      const g = new THREE.CylinderGeometry(r1, r0, len * 1.04, 8, 1); g.scale(1, 1, .75);
      const m = new THREE.Mesh(g, matG); m.position.copy(a_).add(b_).multiplyScalar(.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b_.clone().sub(a_).normalize()); hilt.add(m);
    }
  }
  for (const sd of [-1, 1]) { const tip = new THREE.Mesh(new THREE.IcosahedronGeometry(.055, 1), matE); tip.position.set(sd * .87, 0, -GB / 2 + .31); hilt.add(tip); }
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(.075, 0), matE); gem.scale.set(1, .8, 1.5); gem.position.set(0, -.085, -GB / 2); hilt.add(gem);   // 宝玉
  const gg = new THREE.CylinderGeometry(.05, .05, GB, 10, 1); gg.rotateX(Math.PI / 2); hilt.add(new THREE.Mesh(gg, mat));
  for (const z of [-.14, 0, .14]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(.062, .016, 6, 14), matG); ring.position.z = z; hilt.add(ring); }   // 柄の巻き
  const pom = new THREE.Mesh(new THREE.IcosahedronGeometry(.095, 1), matG); pom.position.z = GB / 2 + .04; hilt.add(pom);
  chunks.push({ m: hilt, z0: -GB / 2, v: [(H(91) - .5) * 1.2, (H(92) - .5) * 1, .3], s: [(H(93) - .5) * 4, (H(94) - .5) * 4, (H(95) - .5) * 4], mat: matG, isHilt: true });
  return { og, mat, matG, matE, chunks };
}

export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene, camera } = st, cc = ctx.cast;
  ctx.renderer.localClippingEnabled = true;
  const board = at3d(ctx.board) || { x: 0, y: 0, w: 5.6, h: 8 }, bx = board.x, by = board.y;
  const to = cc ? cc.to : { x: bx, y: by - board.h * .28, w: .7 };
  const K = to.w / .86, kc = to.w / CW, KS = K * 1.12;   // KS＝剣の大きさの単位                                   // K＝置き場の横幅
  const fx = bx, fy = by + (by - to.y) * .5;                              // 相手のモンスターの列の中央（剣が浮かぶ所）

  /* 背景（下の描画面）：暗い空・机の面の体積の霧 */
  const bg = sky(scene), fog = fogGreen(scene, board, K);
  const lows = [bg.m, ...fog.meshes];
  /* 天の光（太陽は画面の外）・炎・粒 */
  const S = V(fx + .35 * K, fy + 5.8 * K, 17 * K), Tg = V(fx, fy - .2 * K, 0);
  const beam = sunBeam(scene, K, S, Tg);
  const fl = flames(scene, KS, V(fx, fy, 0), { min: V(fx - 3.9 * K, fy - 1.3 * K, 0), max: V(fx + 3.9 * K, fy + 1.3 * K, 11 * K) });
  const fine = softMotes(scene, LIGHT ? 700 : 1100, { order: 3.4 }), dust = softMotes(scene, LIGHT ? 120 : 220, { order: 3.2, additive: false });
  for (const mm of [fine.mesh, dust.mesh]) { const al_ = mm.geometry.getAttribute('al'), g_ = new THREE.IcosahedronGeometry(1, 3); g_.setAttribute('al', al_); mm.geometry = g_; }   // 粒を丸く細かい多面体に（角ばって見えないように）
  /* 刃の立体 */
  const SW = SLOT.map(s => makeSword(scene, s.th));
  for (const s of SW) s.og.scale.setScalar(KS);
  const shardGeo = new THREE.IcosahedronGeometry(1, 0);
  const NSH = 14, shards = new THREE.InstancedMesh(shardGeo, new THREE.MeshStandardMaterial({ color: 0x4a9a78, emissive: 0x25b870, emissiveIntensity: .6, roughness: .35, flatShading: true, transparent: true }), 3 * NSH);
  shards.frustumCulled = false; shards.visible = false; scene.add(shards);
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
    light: t => 1 - .82 * stateAt(mode, t).mood,
    warm: [300, 1800, 3000, 3700, 4500, 5800],
    cues: [], breaks: [], arrive: [], times: { END: ENDS.activate },
    draw,
  };

  function draw(t) {
    const r = stateAt(mode, t), c = t / 1000, vis = r.vis;
    st.render(0);
    { const par = fl.m.parent; if (par) { par.updateMatrixWorld(); inv.copy(par.matrixWorld).invert(); fog.u.uW.value.copy(inv); beam.u.uW.value.copy(inv); fl.u.uW.value.copy(inv); } }
    // 背景
    bg.u.time.value = c; bg.u.sky.value = r.sky * vis; bg.u.mood.value = 1 - r.mood * .85;
    fog.u.time.value = c; fog.u.k.value = r.fog * (.35 + .65 * Math.min(1, r.mood * 2.2 + .35)) * vis; fog.meshes[0].visible = fog.u.k.value > .01;
    fog.u.c1.value.set(fx, fy); fog.u.g1.value = (r.beam * .65 + .3) * vis;
    SLOT.forEach((s_, i) => { const d_ = r.desc[i], l_ = d_ <= 0 ? 0 : Math.min(1.1, (.45 + .55 * out(sg(d_, 0, .8))) * (1 - r.ext[i]) * (1 - sg(r.brk[i], .3, .6))); fog.u.SG.value[i].set((fx / KS + s_.x) * KS, fy, l_ * vis * 1.1); });
    // 天の光
    beam.u.time.value = c; beam.u.front.value = r.front; beam.u.I.value = r.beam * vis * 1.2; beam.m.visible = beam.u.I.value > .01;
    // 剣の状態
    const sg_ = SLOT.map((s, i) => {
      const d = r.desc[i], e = r.ext[i], b = r.brk[i], fall = (1 - out(d)) * 5.4;
      const bob = d >= 1 ? Math.sin(c * 2.1 + i * 2.1) * .07 : 0;
      const hx = fx / KS + s.x, hy = fy / KS, hz = ZH + fall + bob;
      const flare = b > 0 ? sg(b, .12, .3) * (1 - sg(b, .3, .45)) : 0;
      const life = d <= 0 ? 0 : (.45 + .55 * out(sg(d, 0, .8))) * (b > 0 ? (1 + 1.3 * flare) * (1 - sg(b, .3, .5)) : 1);
      return { hx, hy, hz, e, b, d, life };
    });
    SW.forEach((sw, i) => {
      const q = sg_[i], th = SLOT[i].th;
      sw.og.position.set(q.hx * KS, q.hy * KS, q.hz * KS);
      const shown = q.d > 0 && q.e < .97 && q.b < 1;
      sw.og.visible = shown;
      const crack = sg(q.b, 0, .3), split = sg(q.b, .3, 1), hot = crack * (1 - sg(split, .05, .6));
      const alpha = vis * Math.min(1, q.d * 3) * (1 - sg(q.e, .55, .95));
      sw.mat.opacity = sw.matG.opacity = sw.matE.opacity = alpha;
      const solid = alpha > .985;   // ふだんは不透明の金属、薄れる間は加算（半透明の重なりで網目が出るのを避ける）
      if (sw.solid !== solid) { sw.solid = solid; for (const m_ of [sw.mat, sw.matG, sw.matE]) { m_.transparent = !solid; m_.blending = solid ? THREE.NormalBlending : THREE.AdditiveBlending; m_.depthWrite = solid; m_.needsUpdate = true; } }
      const dim = 1 - .8 * sg(q.e, .1, .8);
      sw.mat.emissiveIntensity = (.5 + 1.9 * hot) * dim; sw.matG.emissiveIntensity = (.45 + 1.7 * hot) * dim; sw.matE.emissiveIntensity = (1.3 + 1.2 * hot) * dim;
      sw.mat.emissive.setRGB(.09 + .6 * hot, .63 + .3 * hot, .38 + .5 * hot);
      for (const ch of sw.chunks) {
        const jit = crack * (1 - split) * .012;
        const u2 = split, fade = 1 - sg(split, .65, 1);
        ch.m.position.set(ch.v[0] * u2 * 1.4 + Math.sin(c * 71 + ch.z0 * 9) * jit, ch.v[1] * u2 * 1.4, ch.z0 + ch.v[2] * u2 - 1.9 * u2 * u2);
        ch.m.rotation.set(ch.s[0] * u2, ch.s[1] * u2, ch.s[2] * u2 * .6);
        ch.m.scale.setScalar(Math.max(.001, fade));
      }
    });
    fl.u.time.value = c; fl.u.vis.value = vis * 1.0;
    sg_.forEach((q, i) => { fl.u.SW.value[i].set(q.hx, q.hy, q.hz, SLOT[i].th); fl.u.SS.value[i].set(q.life, q.e, q.b, i + 1); });
    fl.m.visible = sg_.some(q => q.life > .01);
    // 札（置き場に残る。壊れる時は墓地へ）
    { const go = io(r.card), g = cc.gy || to;
      card.position.set(lerp(to.x, g.x, go), lerp(to.y, g.y, go), .09 + .1 * Math.sin(go * Math.PI));
      card.scale.setScalar(lerp(kc, (g.w || to.w) / CW, go)); card.rotation.set(0, 0, 0); card.opacity(r.card >= 1 ? 0 : 1); }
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
      for (let n = 0; n < (LIGHT ? 10 : 22); n++) {
        const u1 = (H(i * 50 + n) + c * (.16 + H(i * 50 + n + 1) * .2)) % 1, side = (H(i * 50 + n + 2) - .5) * .3, a = H(i * 50 + n + 3) * LEN;
        const x = q.hx + side + Math.sin(c * 1.3 + n) * .06 - Math.sin(SLOT[i].th) * a, z = q.hz - a * Math.cos(SLOT[i].th) + u1 * 1.7;
        fine.put(x * KS, q.hy * KS + (H(i * 50 + n + 4) - .5) * .2 * KS, z * KS, (.014 + H(i * 50 + n + 5) * .045) * KS, [.6, 2.3, 1.0], vis * (gone ? 0 : (1 - q.e) * (1 - q.b)) * Math.sin(u1 * Math.PI) * .85 * Math.min(1, q.d * 2));
      }
      if (q.e > .15 && q.e < 1) for (let n = 0; n < (LIGHT ? 6 : 12); n++) {   // 消された炎から立つ暗い煙
        const u1 = (H(i * 70 + n) + c * .3) % 1, a = H(i * 70 + n + 1) * LEN * (1 - q.e * .5);
        dust.put((q.hx - Math.sin(SLOT[i].th) * a + Math.sin(c * 2 + n) * .1) * KS, q.hy * KS, (q.hz - a * Math.cos(SLOT[i].th) + u1 * 1.6) * KS, (.2 + u1 * .5) * KS, [.05, .09, .08], vis * .3 * sg(q.e, .15, .5) * (1 - u1) * (1 - sg(q.e, .9, 1)));
      }
      if (q.b > .3 && q.b < 1) {   // 割れた破片から散る火花
        const sp = sg(q.b, .3, 1);
        for (let n = 0; n < (LIGHT ? 12 : 26); n++) {
          const a = H(i * 90 + n) * LEN, v = [(H(i * 90 + n + 1) - .5) * 2.4, (H(i * 90 + n + 2) - .5) * 1.2, (H(i * 90 + n + 3) - .4) * 1.4];
          fine.put((q.hx - Math.sin(SLOT[i].th) * a + v[0] * sp) * KS, (q.hy + v[1] * sp) * KS, (q.hz - a * Math.cos(SLOT[i].th) + v[2] * sp - 1.6 * sp * sp) * KS, (.018 + H(i * 90 + n + 4) * .035) * KS, [.6, 2.0, 1.2], vis * (1 - sp) * (1 - sp) * .8);
        }
      }
      const land = sg(t - LAND[i], 900, 1500);
      if (mode === 'activate' && land > 0 && land < 1) for (let n = 0; n < 14; n++) {   // 降りきった所で、光の塵がふわっと広がる
        const a = H(i * 33 + n) * TAU, rr = (.3 + land * 1.5) * (.5 + H(i * 33 + n + 1));
        fine.put((q.hx + Math.cos(a) * rr * .8) * KS, (q.hy + Math.sin(a) * rr * .45) * KS, (q.hz - LEN * .9 + .3 + H(i * 33 + n + 2) * .5) * KS, (.18 + H(i * 33 + n + 3) * .2) * KS, [.5, 1.5, 1.0], (1 - land) * .22);
      }
    });
    fine.end(); dust.end();
    // 破片
    { let any = false, k = 0;
      sg_.forEach((q, i) => {
        for (let n = 0; n < NSH; n++, k++) {
          const sp = sg(q.b, .3, 1), a = H(k * 7) * (LEN - GB) + GB, v = [(H(k * 7 + 1) - .5) * 2.6, (H(k * 7 + 2) - .5) * 1.4, (H(k * 7 + 3) - .3) * 1.6];
          const on = q.b > .3 && q.b < 1; any ||= on;
          o.position.set((q.hx - Math.sin(SLOT[i].th) * a + v[0] * sp) * KS, (q.hy + v[1] * sp) * KS, (q.hz - a * Math.cos(SLOT[i].th) + v[2] * sp - 1.9 * sp * sp) * KS);
          o.rotation.set(sp * 6 * H(k + 3), sp * 5 * H(k + 4), sp * 4 * H(k + 5));
          o.scale.setScalar(on ? (.03 + H(k * 7 + 4) * .05) * KS * (1 - sg(sp, .6, 1)) : .0001); o.updateMatrix(); shards.setMatrixAt(k, o.matrix);
        }
      });
      shards.instanceMatrix.needsUpdate = true; shards.visible = any; shards.material.opacity = vis; }
  }
  draw(0);
  return api;
}
