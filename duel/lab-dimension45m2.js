// 【中間版・ディメンション・マジック（演出 12-20）】点々版（lab-dimension45d.js）の写し。点々版は環境の層を平らな点の絵にしたが、この版は立体も残し、その立体の描く式に電子の質感（点の窓・走査線・ふちの点）を足す（lab-mid-kit.js）。卓は電子盤のまま、環境を真上から撮った点の光は弱めに敷く。
// 【点々版・ディメンション・マジック（演出 12-20）】lab-dimension45.js の写し。動きと流れはそのまま。背景・霧・光の粒は、電子盤の点々で描く（それらの層を真上から撮って点の光にする。lab-battle45fm.js）。札・立体物は立体のまま。
// ディメンション・マジック（段階①アニメーション。効果音・BGMは次の段階）。傾く卓の見本 lab-45.html?card=dimension で使う。
// 作り直し（12-09）：奈落・ブラックホール・テラ・ブリアルの質（層・暗転・揺れの役割別・深さ・緩急）に合わせた。
// 流れ（12-10 組み替え）：発動 → 棺が相手と自分のモンスターをしまう → 鎖が巻きつく → 相手の棺が小刻みに揺れ、鎖ごと割れる → 自分の棺が揺れ、黄色い光と紫の闇が漏れ、思いきり開いて手札の魔法使いが召喚される
// （以下は元の説明）①発動すると赤と青の奇妙な空間になる ②リリースする自分の魔法使い・特殊召喚する手札の魔法使い・破壊する相手モンスターをタップで選ぶ（選ぶまで止まる）
//      ③魔法使いの下の地面の中から、開いた金の棺が横に寝た向きのまま（地面に平行。頭が自分側・足が相手側）浮き上がって出る ④棺が上がりきると、札が上から中へ入る
//      ⑤棺が思いきり閉まり、手札の魔法使いは光になって棺へ移り、背後から鎖がクロスに巻かれて締まる
//      ⑥少し間をあけて棺が震え、すき間から光が漏れ、鎖が弾ける（輪はまとめて一気に消える）。棺の中から手札の魔法使いが特殊召喚される
//      ⑦暗闇の中、相手のモンスターが棺に引き寄せられて引きずり込まれ、鎖が巻かれ、ガラスのように割れる →（使った札は墓地へ）
// 6素材：メイン背景＝赤と青の奇妙な空間（奥と手前の2層・星・渦の筋）／背景エフェクト＝赤と青の揺らぎ・棺のすき間から漏れる光の筋と粒・引き寄せる渦の粒
//      ／メインオブジェクト＝金の棺（装飾・縁・留め金・開く・閉まる・震える）／メインオブジェクトエフェクト＝棺の足もとの土ぼこり・衝撃の殻・すき間の光
//      ／サブオブジェクト＝重い鎖（輪が見える・弛んでから締まる）／メインエフェクト＝鎖が弾ける瞬間・ガラスのように割れる破片・画面の揺れ
// 座標：盤の面が XY、上（高さ）が z（卓ごと傾けるのは土台）。長さ1＝盤の札の横幅（約0.7）。棺は盤の上に立ち、前（見る人の側）が −y
// 必須事項13：平らな形は使わない（輪・筋はすべて立体の殻・粒の連なり）
import { THREE, LIGHT } from './lab-3d.js';
import { seg, io, out, inn, lerp } from './lab-common.js';
import { begin, stage, tex, makeCard, CW, CH, cardBack, at3d, V } from './lab-momo.js?v=20261205230933';
import { softMotes } from './lab-soft.js';
import { digi } from './lab-mid-kit.js?v=20270212000000';
import { pickMarks } from './lab-pickmark.js?v=20270304000000';
const SKYK = .85;   // 大きな背景（空・地面・水）は、卓の点が透けて見える程度に立体でも残す（前の3Dの量を保つ）
const STAY = () => !!globalThis.__fx3d?.stay; // 見本だけ：墓地（除外）の置き場へ運ぶ所を止める（共通の墓地の演出 lab-grave45.js に置きかえる・12-14）

const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };
const TAU = Math.PI * 2, CR = CH / CW, PI2 = Math.PI / 2;
const RED = [2.0, .05, .2], BLUE = [.5, .03, .95], VIO = [1.4, .1, .9], WHITE = [2.6, 2.4, 2.9], GOLD = [2.6, 1.7, .5], YEL = [2.6, 2.0, .45], DRED = [.22, .02, .08], DBLUE = [.12, 0, .22];
const BONE = [1.25, .95, .6], EMB = [1.5, .1, .16], DKR = [1.1, .08, .1];   // 朽ちた色：くすんだ骨・残り火・暗い血の赤
const NOISE = `float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ return noise(p) * .55 + noise(p * 2.1 + 7.) * .3 + noise(p * 4.3 - 3.) * .15; }`;

// 時刻（ms）。0＝発動モーションの後。HOLD で止まって3つ選ぶのを待つ
const HOLD = 1500;
const T = {
  LIFT1: HOLD + 150, LIFT1_END: HOLD + 1050,   // 自分の魔法使いの札が地面の上で浮き上がる
  RISE1: HOLD + 500, RISE1_END: HOLD + 1700,   // 自分の棺が地面の中から浮き上がる（扉は開いている）
  HFLY: HOLD + 1750, HFLY_END: HOLD + 3300,    // 手札の魔法使いが光になって消え、光が棺へ移る
  ENTER: HOLD + 1750, ENTER_END: HOLD + 2400,  // 札が棺の中へ
  SHUT: HOLD + 2550, SHUT_END: HOLD + 2800,    // 棺が思いきり閉まる
  WRAP: HOLD + 2950, WRAP_END: HOLD + 4000,    // 鎖がクロスに巻かれる（弛んだまま）→ 締まる
  LIFT2: HOLD + 250, LIFT2_END: HOLD + 1150, RISE2: HOLD + 650, RISE2_END: HOLD + 1850, // 相手のモンスターの下からも棺が浮き上がる
  PULL: HOLD + 1850, PULL_END: HOLD + 2500,    // 鎖で相手のモンスターを棺へ引き込む
  SHUT2: HOLD + 2650, SHUT2_END: HOLD + 2900,
  WRAP2: HOLD + 3050, WRAP2_END: HOLD + 4100,
  GLASS: HOLD + 6000, SHATTER: HOLD + 6700,    // 相手の棺：静けさ → 逃げようと小刻みに震え → 大きく揺れ → 祭壇が光って燃え → ガラスのように砕ける
  LEAK: HOLD + 7800, BURST: HOLD + 9500,       // 自分の棺が揺れ、黄色い光と紫の闇が漏れ → 思いきり開く
  EMERGE: HOLD + 9600, EMERGE_END: HOLD + 13550, // 棺の中から手札の魔法使いが出て、マスに降りる
  SINK1: HOLD + 11550, SINK1_END: HOLD + 12350, // 棺は地面へ沈む
  CASTGO: HOLD + 13650, CASTGO_END: HOLD + 14600, END: HOLD + 15150,
};

/** 金の面に映る周りの景色（赤と青の光・白い大きな明かり）。棺と鎖と破片のつや */
function goldEnv(renderer) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'varying vec3 p; void main(){ vec3 d = normalize(p); vec3 c = mix(vec3(.015,.008,.02), vec3(.2,.12,.14), smoothstep(-.5,.9,d.y*.7+d.z*.5)); c += vec3(.3,.02,.04) * smoothstep(.2,1.,-d.x) + vec3(.08,.02,.1) * smoothstep(.2,1.,d.x); gl_FragColor = vec4(c,1.); }' })));
  const panel = (x, y, z, w, h, r, g, b) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  panel(-4, 5, 5, 5, 3, 3.2, 1.8, 1.2); panel(6, 1, 3, 1.4, 7, 1.2, .3, 1.4); panel(-6, 0, 2, 1.4, 6, 4, .5, .7); panel(0, -6, 3, 8, 1.2, 1.4, 1, .7); panel(1, 5, -2, 6, 1.2, 1.4, 1.1, 1.4);
  const pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(s, .03).texture; pm.dispose(); return t;
}

/** メイン背景：赤と青の奇妙な空間。奥の層と手前の層の2枚を重ね、渦の筋・雲・まばらな星で奥行きを出す。下の描画面 */
function space(scene, o) {
  const u = { time: { value: 0 }, alpha: { value: 0 }, flash: { value: 0 }, p1: { value: new THREE.Vector2(99, 99) }, p2: { value: new THREE.Vector2(99, 99) }, g1: { value: 0 }, g2: { value: 0 }, pulse: { value: 0 }, sc: { value: o.sc }, bright: { value: o.bright }, spd: { value: o.spd }, depth: { value: o.depth } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(34, 44, LIGHT ? 40 : 72, LIGHT ? 52 : 92), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `varying vec2 vq; uniform float time, depth, sc, spd; ${NOISE}
      void main(){ vec2 q = position.xy; vq = q; float n = fbm(q * .22 / sc + vec2(time * .02 * spd, 0.));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(q, -(1. - n) * 2. - depth, 1.); }`,
    fragmentShader: `varying vec2 vq; uniform float time, alpha, flash, g1, g2, pulse, sc, bright, spd; uniform vec2 p1, p2; ${NOISE}
      void main(){ vec2 q = vq / sc; float t = time * spd;
        vec2 w = vec2(fbm(q * .5 + vec2(t * .06, 0.)), fbm(q * .5 + vec2(4., t * .05))); vec2 qq = q + (w - .5) * 2.6;
        float n = fbm(qq * .7 + t * .02);
        float rb = smoothstep(.4, .6, n + sin(qq.x * .5 + qq.y * .35 + t * .16) * .1);
        float ridge = pow(1. - abs(2. * fbm(qq * 1.15 + vec2(2., -t * .03)) - 1.), 5.);
        float fine = fbm(qq * 3.1 + 7.);
        vec3 red = vec3(.72, 0., .07), blue = vec3(.34, 0., .44), base = mix(red, blue, rb);
        vec3 c = vec3(.004, .002, .014);
        c += base * smoothstep(.3, .95, n) * .1 * (.4 + .6 * fine);
        c += base * ridge * .5 * (.35 + .65 * fine);
        c += vec3(.8, .08, .4) * exp(-pow((rb - .5) * 6., 2.)) * .04;
        c *= .45 + .55 * smoothstep(.25, .65, fbm(qq * .4 + 9.));
        vec2 g = vq * 6.5 / sc, id = floor(g), f = fract(g) - .5; float hh = hash(id); c += vec3(1.4, 1.2, 1.8) * step(.93, hh) * smoothstep(.17, 0., length(f - (vec2(hash(id + 3.1), hash(id + 7.7)) - .5) * .5)) * (.5 + .5 * sin(time * 2. + hh * 60.)) * .5;
        vec2 d1 = vq - p1, d2 = vq - p2;
        c += vec3(2.0, 1.4, .35) * g1 * exp(-dot(d1, d1) / 2.4) + vec3(1.6, 1.1, 1.8) * g2 * exp(-dot(d2, d2) / 2.4);
        c *= (1. - smoothstep(4., 15., length(vq)) * .72) * (.78 + pulse * .6) * (1. + flash * 1.5) * bright;
        gl_FragColor = vec4(c, alpha); }` }));
  m.renderOrder = o.order; m.frustumCulled = false; scene.add(m);
  return { m, u };
}

/** 盤の面の暗転：棺から離れるほど暗く、棺のまわりだけ赤と青に照らす（奈落の暗転と同じ役）。下の描画面 */
function veil(scene, board) {
  const u = { k: { value: 0 }, c1: { value: new THREE.Vector2() }, c2: { value: new THREE.Vector2() }, w1: { value: 0 }, w2: { value: 0 }, time: { value: 0 }, S: { value: 2 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(board.w * .96, board.h * .88), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 wp, vq; void main(){ vq = uv; wp = (modelMatrix * vec4(position, 1.)).xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 wp, vq; uniform vec2 c1, c2; uniform float k, w1, w2, time, S; ${NOISE}
      void main(){ float r1 = length(wp - c1) / S, r2 = length(wp - c2) / S, r = min(r1 * (1.15 - w1 * .15), r2 * (1.15 - w2 * .15) + (1. - w2) * 9.);
        float dk = smoothstep(.15, 1.1, r); float n = fbm(wp * .9 + vec2(time * .1, 0.));
        vec3 col = vec3(.0, .0, .004) + vec3(.014, .0, .006) * n;
        vec3 glow = vec3(.2, .015, .03) * exp(-r1 * 4.5) * w1 + vec3(.07, .008, .05) * exp(-r1 * 3.) * w1 + vec3(.2, .015, .03) * exp(-r2 * 4.5) * w2 + vec3(.07, .008, .05) * exp(-r2 * 3.) * w2;
        col += glow; float al = min(.93, (.62 + .31 * dk) * k) ; al *= 1. - smoothstep(.42, 1., length((vq - .5) * 2.)); if (al < .01) discard; gl_FragColor = vec4(col, al); }` }));
  m.position.set(board.x, board.y, .012); m.renderOrder = -1.9; m.frustumCulled = false; m.visible = false; scene.add(m);
  return { m, u };
}

/** 衝撃の殻：棺の足もとから広がる立体の半球（縁がやわらかく光る。平らな輪は使わない） */
function dome(scene, half) {
  const u = { alpha: { value: 0 }, rgb: { value: new THREE.Vector3(1, 1, 1) }, time: { value: 0 } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24, 0, TAU, 0, half ? PI2 : Math.PI), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 n, e, o; void main(){ o = position; vec4 mv = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); e = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 n, e, o; uniform float alpha, time; uniform vec3 rgb; void main(){ float f = abs(dot(normalize(n), normalize(e))); float edge = pow(1. - f, 2.3); float rip = .55 + .45 * sin(o.x * 9. + o.y * 7. + time * 9.) * sin(o.z * 8. - o.x * 5. - time * 7.); gl_FragColor = vec4(rgb * (edge * 1.5 + .06) * rip, alpha * (edge * .9 + .05)); }' }));
  if (half) m.rotation.x = PI2;
  m.renderOrder = 3.7; m.frustumCulled = false; m.visible = false; scene.add(m);
  return { m, u, show(x, y, z, r, a, rgb, time) { m.visible = a > .005 && r > .01; if (!m.visible) return; m.position.set(x, y, z); m.scale.set(r, r, r); u.alpha.value = Math.min(1, a); u.rgb.value.set(rgb[0], rgb[1], rgb[2]); u.time.value = time; } };
}

/* ---------- 選べる札の縁（厚みのある立体の枠）。単位は札の幅＝1 ---------- */
/* ---------- 砕ける破片 ---------- */
/** 多角形（反時計回り）に厚みを付ける。面の組：0＝上、1＝下、2＝割れ口。中心は原点 */
function prism(poly, t, scaleUv = 1) {
  const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
  const pos = [], uv = [], g = new THREE.BufferGeometry(), v = (p, z, u, w) => { pos.push(p[0] - cx, p[1] - cy, z); uv.push(u, w); };
  let start = 0; const group = m => { const n = pos.length / 3; g.addGroup(start, n - start, m); start = n; };
  for (let i = 1; i < poly.length - 1; i++) for (const p of [poly[0], poly[i], poly[i + 1]]) v(p, t / 2, p[0] / scaleUv + .5, p[1] / (CR * scaleUv) + .5); group(0);
  for (let i = 1; i < poly.length - 1; i++) for (const p of [poly[0], poly[i + 1], poly[i]]) v(p, -t / 2, .5 - p[0] / scaleUv, p[1] / (CR * scaleUv) + .5); group(1);
  for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; for (const [p, z] of [[a, t / 2], [a, -t / 2], [b, -t / 2], [a, t / 2], [b, -t / 2], [b, t / 2]]) v(p, z, 0, 0); } group(2);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  return { geo: g, cx, cy };
}
/** 札の破片の形（32枚。全部合わせると元の札） */
function cardShapes() {
  const NX = 4, NY = 4, pts = [];
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
    const inx = i > 0 && i < NX, iny = j > 0 && j < NY, k = j * 7 + i;
    pts.push([i / NX - .5 + (inx ? (H(k + 3) - .5) * .13 : 0), (j / NY - .5) * CR + (iny ? (H(k + 31) - .5) * .13 : 0)]);
  }
  const P = (i, j) => pts[j * (NX + 1) + i], list = [];
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)];
    if ((i + j) % 2) list.push([q[0], q[1], q[2]], [q[0], q[2], q[3]]); else list.push([q[0], q[1], q[3]], [q[1], q[2], q[3]]);
  }
  return list;
}

/* ---------- 金の棺（前が +z、長い向きが +y。扉は左右の2枚） ---------- */
const OUTLINE = [[-.28, 1.15], [.28, 1.15], [.7, .45], [.34, -1.2], [-.34, -1.2], [-.7, .45]];
const CHAINS = [   // 4本の黒い鎖：×の斜め2本と、胴をまわる2本。棺の表面にぴったり沿わせる（たるみなし）
  [[-1.0, -1.15, -.5], [-.72, -.85, -.02], [-.48, -.5, .46], [0, .12, .5], [.48, .74, .46], [.72, 1.04, -.02], [1.0, 1.34, -.5]],
  [[1.0, -1.15, -.5], [.72, -.85, -.02], [.48, -.5, .46], [0, .12, .5], [-.48, .74, .46], [-.72, 1.04, -.02], [-1.0, 1.34, -.5]],
  [[-.66, .8, -.5], [-.6, .8, -.1], [-.52, .8, .26], [-.3, .8, .47], [.3, .8, .47], [.52, .8, .26], [.6, .8, -.1], [.66, .8, -.5]],
  [[-.66, -.52, -.5], [-.6, -.52, -.1], [-.52, -.52, .26], [-.3, -.52, .47], [.3, -.52, .47], [.52, -.52, .26], [.6, -.52, -.1], [.66, -.52, -.5]],
];

/** 立体の祭壇（魔法陣の代わり）：台座・盛り上がった紋様の輪・柱と宝玉。単位は K=1。中央は棺が出る穴 */
/** 机の面に這う霧：濃淡のある雲の層を高さを変えて重ね、風にゆっくり流す（粒の寄せ集めにしない）。下の描画面 */
function fogSheets(scene, board, K) {
  // 机の面に這う霧：体積（レイマーチ）。盤の上の低い箱の中を、視線に沿って濃さを積算する。奥行き・濃淡・流れがあり、見る角度で形が変わる（板や粒の寄せ集めにしない）
  const Hf = 1.25 * K, bmin = new THREE.Vector3(board.x - board.w * .57, board.y - board.h * .53, .02), bmax = new THREE.Vector3(board.x + board.w * .57, board.y + board.h * .53, .02 + Hf);
  const u = { time: { value: 0 }, k: { value: 0 }, bmin: { value: bmin }, bmax: { value: bmax }, K: { value: K }, c1: { value: new THREE.Vector2(99, 99) }, c2: { value: new THREE.Vector2(99, 99) }, g1: { value: 0 }, g2: { value: 0 } };
  const STEPS = LIGHT ? 7 : 11;
  const m = new THREE.Mesh(new THREE.BoxGeometry(bmax.x - bmin.x, bmax.y - bmin.y, Hf), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, side: THREE.FrontSide,
    vertexShader: 'varying vec3 wp; void main(){ vec4 w = modelMatrix * vec4(position, 1.); wp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 wp; uniform vec3 bmin, bmax; uniform float time, k, K, g1, g2; uniform vec2 c1, c2;
      float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
        return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
      float dens(vec3 p){
        vec3 q = (p - bmin) / (bmax - bmin); float hg = q.z;
        vec3 w = vec3(time * .07, time * .02, time * .015) * K;
        vec3 s = p / (K * vec3(2.3, 2.3, 1.2));
        float n = n3(s + w / K) * .55 + n3(s * 2.1 - w / K * 1.4 + 7.3) * .3 + n3(s * 4.3 + w / K * .6 + 2.1) * .15;
        float shape = smoothstep(.5, .65, n);
        float hgw = hg + (n3(s * 1.3 + 4.) - .5) * .35; float vert = exp(-hg * 2.3) * (1. - smoothstep(.55, .98, hgw)) * (.35 + .65 * smoothstep(.0, .12, hg));
        // 外形：盤の四角ではなく、ゆがんだ丸い形で不規則に消える（箱の面に届く前に0）。上も崩れながら薄れる
        vec2 cc = (q.xy - .5) * 2.; vec2 wv = vec2(n3(vec3(cc * 1.7 + 3., time * .03 * K)), n3(vec3(cc * 1.7 + 11., time * .026 * K))) - .5; float rr = length((cc + wv * .3) * vec2(1., .95)), edge = 1. - smoothstep(.3, .76 + (n3(vec3(cc * 2.6, 5.)) - .5) * .06, rr);
        return shape * vert * edge * smoothstep(0., .5, edge + n * .3 - .1);
      }
      void main(){
        vec3 ro = cameraPosition, rd = normalize(wp - ro);
        vec3 inv = 1. / rd, t0 = (bmin - ro) * inv, t1 = (bmax - ro) * inv, tmin = min(t0, t1), tmax = max(t0, t1);
        float ta = max(max(tmin.x, tmin.y), max(tmin.z, 0.)), tb = min(min(tmax.x, tmax.y), tmax.z);
        if (tb <= ta) discard;
        float dt = (tb - ta) / float(${STEPS}), tt = ta + dt * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        vec3 acc = vec3(0.); float A = 0.;
        for (int i = 0; i < ${STEPS}; i++) {
          vec3 p = ro + rd * tt; float d = dens(p);
          if (d > .005) {
            float hg = clamp((p.z - bmin.z) / (bmax.z - bmin.z), 0., 1.);
            float gl = g1 * exp(-length(p.xy - c1) / (1.15 * K)) + g2 * exp(-length(p.xy - c2) / (1.15 * K));
            vec3 col = mix(vec3(.002, .0008, .0012), vec3(.3, .12, .36), pow(hg, .8) * .8 + .2 * (1. - d));   // 下は黒、上の縁は鈍い灰赤
            col += vec3(.07, .008, .004) * gl * (.35 + .65 * (1. - hg));   // 松明・棺の光が当たる所だけ赤く
            float a = 1. - exp(-d * 6. * dt / K); col *= 1. - .5 * A;
            acc += (1. - A) * a * col; A += (1. - A) * a;
          }
          tt += dt;
        }
        if (A < .004) discard;
        vec3 qe = (ro + rd * ta - bmin) / (bmax - bmin); float fe = 1.;
        gl_FragColor = vec4(acc / A, smoothstep(.1, .75, A) * .95 * k * fe);
      }`.replaceAll('${STEPS}', String(STEPS)) }));
  m.position.set(board.x, board.y, .02 + Hf / 2); m.renderOrder = -1.3; m.frustumCulled = false; m.visible = false; scene.add(m);
  return { meshes: [m], u };
}

/** 棺の隙間から溢れる体積のある光：視線に沿って濃さを積算する（レイマーチ）。隙間の線から放射状に伸びる光の束（奥行き・揺らぎ・屈折）。板や筋の寄せ集めにしない */
function lightShaft(scene, K) {
  const u = { time: { value: 0 }, k: { value: 0 }, bmin: { value: new THREE.Vector3() }, bmax: { value: new THREE.Vector3() }, s0: { value: new THREE.Vector3() }, K: { value: K }, hl: { value: 1 } };
  const STEPS = LIGHT ? 14 : 22;
  const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, blendEquation: THREE.AddEquation, side: THREE.FrontSide,
    vertexShader: 'varying vec3 wp; void main(){ vec4 w = modelMatrix * vec4(position, 1.); wp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 wp; uniform vec3 bmin, bmax, s0; uniform float time, k, K, hl;
      float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
        return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
      void main(){
        vec3 ro = cameraPosition, rd = normalize(wp - ro);
        vec3 inv = 1. / rd, t0 = (bmin - ro) * inv, t1 = (bmax - ro) * inv, tmin = min(t0, t1), tmax = max(t0, t1);
        float ta = max(max(tmin.x, tmin.y), max(tmin.z, 0.)), tb = min(min(tmax.x, tmax.y), tmax.z);
        if (tb <= ta) discard;
        float dt = (tb - ta) / float(STEPSN), tt = ta + dt * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        vec3 acc = vec3(0.);
        for (int i = 0; i < STEPSN; i++) {
          vec3 p = ro + rd * tt; vec3 q = (p - s0) / K;
          float ey = max(abs(q.y) - hl, 0.), v = q.z, uu = q.x;
          float r = length(vec2(uu, v)), R = sqrt(r * r + ey * ey);
          float a = atan(uu, v + .001);
          float n1 = n3(q * 1.7 + vec3(0., time * .25, -time * .5));
          float b = pow(sin(a * 9. + n1 * 3. + sin(q.y * 2.5 + time * .7) * 1.2 + R * 1.6) * .5 + .5, 3.);
          float hemi = smoothstep(-.15, .3, v) * step(0., p.z);
          float fall = exp(-R * .8) * smoothstep(.02, .35, R);
          float core = exp(-R * 6.5) * exp(-ey * 3.);
          float flick = .72 + .28 * sin(q.y * 4. + time * 2.3) * sin(time * 3.1);
          float d = (core * 1.3 + fall * (.12 + 1.6 * b) * hemi) * (.55 + .9 * n1) * flick;
          vec3 col = mix(vec3(1., .78, .42), vec3(1.5, 1.4, 1.2), clamp(core * 2., 0., 1.));
          acc += d * col * dt / K;
          tt += dt;
        }
        gl_FragColor = vec4(acc * k * .6, 1.);
      }`.replaceAll('STEPSN', String(STEPS)) }));
  m.renderOrder = 3.3; m.frustumCulled = false; m.visible = false; scene.add(m);
  return { m, u };
}

/** 頂点を不規則にずらして、欠けた・いびつな塊にする（同じ位置の頂点は同じだけずらす＝割れない） */
function rough(geo, amt, seed) {
  const p = geo.attributes.position, hh = k => { const s = Math.sin(k * 127.1 + seed * 311.7) * 43758.5453; return s - Math.floor(s); };
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = x * 17.3 + y * 5.1 + z * 9.7; p.setXYZ(i, x + (hh(k) - .5) * amt, y + (hh(k + 3.1) - .5) * amt, z + (hh(k + 7.7) - .5) * amt); }
  geo.computeVertexNormals(); return geo;
}

/** 朽ちた祭壇：低く、いびつで、ところどころ欠けた黒い石の台座・かすれた紋様・折れた石柱・とげ・骨・錆びた松明。単位は K=1。中央は棺が出る穴 */
/** 魔法陣の模様（図形の組み合わせ）：外の輪（二重・三重の輪、太さの強弱、かすれ、儀式の文字）と、内の輪（五芒星・六芒星・小さな紋）。2枚の層に分けて逆向きにゆっくり回す */
let CIRCLE = null;
function circleTex() {
  if (CIRCLE) return CIRCLE;
  const S = 1024, C = S / 2, TT = Math.PI * 2;
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); x.translate(C, C); x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = x.fillStyle = '#fff'; return [c, x]; };
  const ring = (x, r, lw, amp, seed, gap) => { const N = 280; for (let i = 0; i < N; i++) { if (H(i * 3 + seed) < gap) continue; x.globalAlpha = .6 + .4 * H(i * 5 + seed + 1); x.lineWidth = lw * (1 + amp * (.6 * Math.sin(i * .21 + seed) + .4 * Math.sin(i * .77 + seed * 2))); x.beginPath(); x.arc(0, 0, r * C, i / N * TT, (i + 1.2) / N * TT); x.stroke(); } x.globalAlpha = 1; };
  const line = (x, ax, ay, bx, by, lw, amp, seed) => { const N = 26; for (let i = 0; i < N; i++) { if (H(i + seed) < .05) continue; x.globalAlpha = .65 + .35 * H(i * 3 + seed); x.lineWidth = lw * (1 + amp * Math.sin(i * .5 + seed)); x.beginPath(); x.moveTo(ax + (bx - ax) * i / N, ay + (by - ay) * i / N); x.lineTo(ax + (bx - ax) * (i + 1.2) / N, ay + (by - ay) * (i + 1.2) / N); x.stroke(); } x.globalAlpha = 1; };
  const glyphs = (x, str, r, n, px, off, seed) => { x.font = '700 ' + px + 'px "Yu Mincho","MS Mincho","Noto Serif JP",serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (let i = 0; i < n; i++) { if (H(i + seed) < .07) continue; x.save(); x.rotate(i / n * TT + off); x.translate(0, -r * C); x.globalAlpha = .55 + .45 * H(i * 7 + seed); x.fillText(str[i % str.length], 0, 0); x.restore(); } x.globalAlpha = 1; };
  const star = (x, r, k, lw, rot, seed) => { const P = i => [Math.cos(rot + i * TT / k) * r * C, Math.sin(rot + i * TT / k) * r * C]; for (let i = 0; i < k; i++) { const a = P(i), b = P((i + (k === 5 ? 2 : k === 6 ? 2 : 1)) % k); line(x, a[0], a[1], b[0], b[1], lw, .55, seed + i * 9); } };
  const rune = (x, cx, cy, sz, seed) => { x.lineWidth = 4; x.beginPath(); let px = cx + (H(seed) - .5) * sz, py = cy - sz / 2; x.moveTo(px, py); for (let j = 1; j < 5; j++) { px = cx + (H(seed + j) - .5) * sz * 1.2; py = cy - sz / 2 + j * sz / 4; x.lineTo(px, py); } x.stroke(); x.beginPath(); x.moveTo(cx - sz * .45, cy + (H(seed + 9) - .5) * sz * .5); x.lineTo(cx + sz * .45, cy + (H(seed + 10) - .5) * sz * .5); x.stroke(); };
  const [c1, x1] = mk(), [c2, x2] = mk();
  // 外の層
  ring(x1, .985, 10, .5, 3, .03); ring(x1, .95, 2.6, .2, 11, .06); ring(x1, .92, 6, .6, 17, .09);
  glyphs(x1, '封閉異次元棺鎖亡魂贄闇獄呪縛葬冥界', .835, 30, 46, 0, 40);
  ring(x1, .765, 5, .45, 23, .05); ring(x1, .745, 1.6, .2, 29, .12);
  for (let i = 0; i < 120; i++) { if (H(i + 500) < .25) continue; const a = i / 120 * TT, r0 = .765, r1 = .765 + (i % 5 === 0 ? .03 : .014); x1.lineWidth = i % 5 === 0 ? 4 : 2; x1.beginPath(); x1.moveTo(Math.cos(a) * r0 * C, Math.sin(a) * r0 * C); x1.lineTo(Math.cos(a) * r1 * C, Math.sin(a) * r1 * C); x1.stroke(); }
  for (let i = 0; i < 12; i++) { const a = i / 12 * TT; x1.save(); x1.rotate(a); x1.translate(0, -.955 * C); x1.lineWidth = 3; x1.beginPath(); x1.moveTo(0, -12); x1.lineTo(9, 0); x1.lineTo(0, 12); x1.lineTo(-9, 0); x1.closePath(); x1.stroke(); x1.restore(); }
  // 内の層
  ring(x2, .7, 4, .5, 31, .1); star(x2, .7, 5, 6.5, -Math.PI / 2, 600);
  ring(x2, .455, 3.4, .4, 37, .07); star(x2, .455, 6, 4, -Math.PI / 2, 700); star(x2, .455, 3, 3, Math.PI / 2, 760);
  ring(x2, .3, 6, .5, 41, .05); ring(x2, .272, 1.6, .2, 43, .1);
  glyphs(x2, '棺鎖封魂', .205, 12, 30, 0, 800);
  for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * TT / 5, px = Math.cos(a) * .7 * C, py = Math.sin(a) * .7 * C; x2.lineWidth = 4.5; x2.beginPath(); x2.arc(px, py, 38, 0, TT); x2.stroke(); x2.lineWidth = 2; x2.beginPath(); x2.arc(px, py, 27, 0, TT); x2.stroke(); rune(x2, px, py, 30, 900 + i * 13); }
  for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + i * TT / 6, px = Math.cos(a) * .455 * C, py = Math.sin(a) * .455 * C; x2.lineWidth = 3; x2.beginPath(); x2.arc(px, py, 20, 0, TT); x2.stroke(); rune(x2, px, py, 16, 950 + i * 7); }
  const blur = c => { const b = document.createElement('canvas'); b.width = b.height = S; const y = b.getContext('2d'); y.filter = 'blur(16px)'; y.drawImage(c, 0, 0); y.filter = 'blur(5px)'; y.drawImage(c, 0, 0); y.filter = 'none'; return b; };
  const T = c => { const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; };
  return CIRCLE = { sharp: [T(c1), T(c2)], soft: [T(blur(c1)), T(blur(c2))] };
}

function altar(scene, clip, env) {
  const g = new THREE.Group(); g.visible = false; scene.add(g);
  const M = o => new THREE.MeshStandardMaterial({ envMap: env, clippingPlanes: [clip], flatShading: true, ...o });
  const stone = M({ color: 0x2a2228, metalness: .15, roughness: .9, emissive: 0x2a0a0e, emissiveIntensity: .45, envMapIntensity: .35 }), stone2 = M({ color: 0x352a26, metalness: .12, roughness: .92, emissive: 0x240a0a, emissiveIntensity: .45, envMapIntensity: .3 });
  const bone = M({ color: 0x8a7d62, metalness: .05, roughness: .92, emissive: 0x120a06, emissiveIntensity: .25, envMapIntensity: .2 }), rust = M({ color: 0x3a2214, metalness: .55, roughness: .82, emissive: 0x0c0402, emissiveIntensity: .3, envMapIntensity: .35 });
  const gem = M({ color: 0x180408, emissive: 0x6a0e18, emissiveIntensity: 1, roughness: .4, metalness: 0, envMapIntensity: .5 });
  const rune = M({ color: 0x1a0608, emissive: 0x5a0a14, emissiveIntensity: .5, roughness: .6, metalness: 0 });
  const add = (geo, m, x, y, z, parent) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); (parent || g).add(o); return o; };
  // 12-10 先輩：魔法陣の周りの岩（石塊・折れた石柱・骨のとげ・石くず）は無し。魔法陣・棺・松明だけを残す
  const gems = [];
  // 松明：祭壇のまわり4か所。錆びた鉄の柱（傾きも高さもばらばら）・欠けた石の台・錆びた受け皿・小さな残り火
  const tops = [], ember = M({ color: 0x1a0402, emissive: 0xa02a08, emissiveIntensity: 1.2, roughness: .7, metalness: 0 });
  for (let i = 0; i < 4; i++) {
    const a = i * PI2 + .12 + (H(i + 350) - .5) * .5, x = Math.cos(a) * (2.4 + (H(i + 360) - .5) * .3), y = Math.sin(a) * (2.4 + (H(i + 360) - .5) * .3), hgt = .85 + H(i + 370) * .3;
    const grp = new THREE.Group(); grp.position.set(x, y, 0); grp.rotation.set((H(i + 380) - .5) * .16, (H(i + 390) - .5) * .16, 0); g.add(grp);
    add(rough(new THREE.DodecahedronGeometry(.17, 0), .08, i + 60), stone2, 0, 0, .06, grp).scale.z = .55;
    add(rough(new THREE.CylinderGeometry(.04, .065, hgt, 6, 3).rotateX(Math.PI / 2), .035, i + 70), rust, 0, 0, hgt * .5, grp);
    const bowl = new THREE.LatheGeometry([[0.02, 0], [.11, .02], [.17, .17], [.15, .19], [.09, .08], [.02, .06]].map(([r, h]) => new THREE.Vector2(r, h)), 9); bowl.rotateX(Math.PI / 2); add(rough(bowl, .03, i + 90), rust, 0, 0, hgt, grp);
    add(rough(new THREE.IcosahedronGeometry(.08, 0), .05, i + 100), ember, 0, 0, hgt + .07, grp);
    tops.push([x + Math.sin(grp.rotation.y) * hgt, y - Math.sin(grp.rotation.x) * hgt, hgt + .14]);
  }
  // 魔法陣：祭壇の下の地面（盤の面）に、図形の組み合わせで描く。暗い赤黒の線が、熱を持つと赤く脈打って燃える
  const CT = circleTex(), circ = [];
  [[0, 3.8, .05], [1, 3.8, .06]].forEach(([li, size, z], li2) => {
    const pl = new THREE.PlaneGeometry(size, size), grp = new THREE.Group(); grp.position.z = z; g.add(grp);
    const mat = (map, add, col, op) => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, color: col, opacity: op, clippingPlanes: [clip], polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const ink = mat(CT.sharp[li], false, 0x3a0710, .9), glow = mat(CT.sharp[li], true, 0x000000, 1), bloom = mat(CT.soft[li], true, 0x000000, 1);
    [ink, glow, bloom].forEach((m, j) => { const o = new THREE.Mesh(pl, m); o.position.z = j * .004; o.renderOrder = 2 + j; grp.add(o); });
    circ.push({ grp, ink, glow, bloom, dir: li2 ? -1 : 1, rate: li2 ? .09 : .05 });
  });
  return { g, tops, gems, runeMat: rune, gemMat: gem, update(clock, k, hot = 0, ch = 0, spin = 0) {   // hot＝祭壇が光って燃える強さ（0〜1）。刻み・宝玉・石が暗赤に熱を持つ
    ember.emissiveIntensity = .9 + .5 * Math.sin(clock * 11) * Math.sin(clock * 7.3) + hot * 2.5; rune.emissiveIntensity = .15 + k * (.35 + .15 * Math.sin(clock * 2.3)) + hot * 2; gem.emissiveIntensity = .5 + k * (.5 + .2 * Math.sin(clock * 3.1)) + hot * 2.2;
    rune.emissive.setRGB(.353 + hot * .4, 0, .06 + hot * .03); stone.emissive.setRGB(.165 + hot * .3, 0, .05 + hot * .02); stone.emissiveIntensity = .45 + hot * .75; stone2.emissive.setRGB(.14 + hot * .28, 0, .04 + hot * .02); stone2.emissiveIntensity = .45 + hot * .75;
    // 魔法陣：ふだんは暗く静かな線のまま。相手の破壊と自分の特殊召喚の時だけ、ワインレッドに光って回る
    const pulse = .5 + .5 * Math.sin(clock * (3 + ch * 5)), fl = Math.sin(clock * 9) * Math.sin(clock * 5.3);
    circ.forEach((c, i) => {
      const kv = Math.min(1, k * 1.6), gi = kv * ch * (.75 + .45 * pulse + .2 * fl), bi = kv * ch * (.5 + .3 * pulse);
      c.glow.color.setRGB(gi * .8, 0, gi * .04); c.bloom.color.setRGB(bi * .8, 0, bi * .04);
      c.ink.opacity = (.34 + .55 * ch) * Math.min(1, k * 1.6); c.ink.color.setRGB(.13 + ch * .3, .008, .045 + ch * .05);
      c.grp.rotation.z = c.dir * c.rate * 3 * spin; c.grp.scale.setScalar((.82 + .18 * kv) * (1 + ch * .025 * pulse));
      c.grp.visible = k > .01;
    });
  } };
}

const TILT = 35 * Math.PI / 180;   // 裂け目の面は、鉛直から手前（カメラ側）へ35°傾け、斜めの盤面からほぼ正面に見えるようにする
/** 異次元の裂け目：厚みのある暗闇の本体と、縁にめくれた鋭い破片。座標は X＝幅・Y＝奥行き・Z＝高さ（単位 K）。平らな輪や筋は使わない */
function rift(scene, env) {
  const g = new THREE.Group(); g.visible = false; scene.add(g);
  const RX = 1.4, RZ = .9, DY = .3;
  const geo = new THREE.SphereGeometry(1, 44, 30), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), j = 1 + .14 * Math.sin(x * 7.3 + y * 5.1 + z * 3.7) * Math.sin(y * 6.1 - z * 4.3 + 1.7) + .08 * Math.sin(x * 15 + y * 11);
    p.setXYZ(i, x * RX * (1 - .62 * y * y) * j, z * DY, y * RZ * j);   // 両端が尖った、いびつな裂け目の形
  }
  geo.computeVertexNormals();
  const u = { time: { value: 0 } };
  const body = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u,
    vertexShader: 'varying vec3 n, e, o; void main(){ o = position; vec4 mv = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); e = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 n, e, o; uniform float time; void main(){ float f = pow(1. - abs(dot(normalize(n), normalize(e))), 2.); float sw = .5 + .5 * sin(o.x * 5. + o.z * 4. - time * 3.) * sin(o.z * 6. + o.y * 8. + time * 2.); float dp = .5 + .5 * sin(o.x * 3.1 + time * .9) * sin(o.z * 4.3 - time * 1.3 + o.x); vec3 c = mix(vec3(.0004, .0002, .0012) + vec3(.035, .0, .11) * (.3 + dp * dp) * (1. - f), vec3(.2, .012, .055), f * (.55 + .45 * sw)); gl_FragColor = vec4(c, 1.); }' }));
  g.add(body);
  const N = 34, sh = new THREE.InstancedMesh(rough(new THREE.OctahedronGeometry(1, 0), .14, 21), new THREE.MeshStandardMaterial({ color: 0x2a1822, emissive: 0x5a0a1c, emissiveIntensity: .5, roughness: .8, metalness: .2, flatShading: true, envMap: env, envMapIntensity: .4 }), N);
  sh.frustumCulled = false; g.add(sh);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3();
  for (let i = 0; i < N; i++) {   // 縁にめくれた、ひび割れた塊（縁に沿って並ぶ。放射状には出さない）
    const a = (i + .6 * H(i + 700)) / N * TAU, ax = Math.cos(a), az = Math.sin(a), X = ax * RX * (1 - .62 * az * az), Z = az * RZ;
    const dX = -az * RX * (1 - .62 * az * az) - ax * RX * 1.24 * az * ax, dZ = ax * RZ, psi = Math.atan2(dZ, dX), phi = Math.atan2(az / RZ, ax / RX);
    const len = .2 + .26 * H(i + 701), dep = .16 + .2 * H(i + 702), rad = .06 + .09 * H(i + 703);
    qa.setFromAxisAngle(V(0, 1, 0), -psi); qb.setFromAxisAngle(V(1, 0, 0), (H(i + 704) - .5) * 1.7); q.copy(qa).multiply(qb);
    pos.set(X + Math.cos(phi) * rad * .3, (H(i + 706) - .5) * .3, Z + Math.sin(phi) * rad * .3);
    sh.setMatrixAt(i, m4.compose(pos, q, sc.set(len, dep, rad)));
  }
  sh.instanceMatrix.needsUpdate = true;
  return { g, u, update(x, y, z, K, op, clock, roll = 0) {
    g.visible = op > .01; if (!g.visible) return;
    g.position.set(x, y, z); g.rotation.x = -PI2; g.rotation.y = roll; g.scale.set(K * 1.02 * Math.pow(op, 1.15) * (1 + .03 * Math.sin(clock * 23)), K * 1.3 * Math.max(.3, op), K * 1.75 * Math.pow(op, .65));
    u.time.value = clock; sh.material.emissiveIntensity = .35 + .5 * op * (.5 + .5 * Math.sin(clock * 9));
  } };
}

function makeRig(scene, clip, env, flip = false) {
  // flip=false：自分の棺（頭が自分側・足が相手側）／flip=true：相手の棺（足が自分側・頭が相手側）。向かい合って寝る
  const holder = new THREE.Group(), rig = new THREE.Group(); rig.rotation.z = flip ? 0 : Math.PI; holder.add(rig);   // 横に寝かせる：前（+z）が上、頭（+y）が自分側（−y）、足が相手側
   scene.add(holder);
  const mats = [];
  const mat = o => { const m = new THREE.MeshStandardMaterial({ envMap: env, envMapIntensity: 1.5, ...o, clippingPlanes: [clip] }); mats.push(m); return m; };
  // 魔法の柩：黒と深い紫の艶のある胴、象牙色の縁、淡い金の差し色、紫の宝玉（金一色にしない）
  // 朽ちた棺：黒ずんだ木と鉄、錆、くすんだ骨の色。つやは落とし、ざらついた面にする
  const body = mat({ color: 0x2a1038, metalness: .25, roughness: .72, emissive: 0x38084c, emissiveIntensity: .5, envMapIntensity: .5 }), plate = mat({ color: 0x3e2250, metalness: .3, roughness: .7, emissive: 0x30083f, emissiveIntensity: .45, envMapIntensity: .55 }), velvet = mat({ color: 0x120406, roughness: .95, metalness: 0, emissive: 0x3a0410, emissiveIntensity: .6, envMapIntensity: .15 });
  const trim = mat({ color: 0x6e644e, metalness: .1, roughness: .86, emissive: 0x1a100a, emissiveIntensity: .3, envMapIntensity: .35 }), gold = mat({ color: 0x6c2038, metalness: .55, roughness: .78, emissive: 0x24060f, emissiveIntensity: .35, envMapIntensity: .55 });
  const gemR = mat({ color: 0x180408, emissive: 0x70101a, emissiveIntensity: 1, roughness: .38, metalness: 0, envMapIntensity: .6, flatShading: true }), gemB = mat({ color: 0x14040a, emissive: 0x58081c, emissiveIntensity: .9, roughness: .38, metalness: 0, envMapIntensity: .6, flatShading: true });
  const crackM = mat({ color: 0x030203, metalness: 0, roughness: 1, emissive: 0x000000, emissiveIntensity: 0, envMapIntensity: 0 });
  const shape = pts => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
  const ext = (s, d, m, z, bevel = .025) => { const o = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3 }), m); o.position.z = z; rig.add(o); return o; };
  const rim = (pts, z, parent, r = .036, m = trim) => { const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y]) => V(x, y, 0)), true, 'catmullrom', .02), 140, r, 10, true), m); o.position.z = z; (parent || rig).add(o); return o; };
  const inset = (pts, k) => { const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length; return pts.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k]); };
  // 胴：中が空いた厚い枠（奥行き .5）と、奥の板、中の赤い内張り。縁の筋・角の鋲・足もとの台座
  const wall = shape(OUTLINE); wall.holes.push(new THREE.Path(OUTLINE.map(([x, y]) => new THREE.Vector2(x * .86, y * .91 - .02))));
  ext(wall, .5, body, -.3); ext(shape(OUTLINE), .05, body, -.36);
  ext(shape(OUTLINE.map(([x, y]) => [x * .84, y * .89 - .02])), .02, velvet, -.3, .005);
  rim(OUTLINE, .2, null, .042); rim(inset(OUTLINE, .93), .22, null, .026, gold); rim(OUTLINE, -.3, null, .036, gold);
  for (const [x, y] of OUTLINE) { const s = new THREE.Mesh(new THREE.SphereGeometry(.07, 16, 12), gold); s.position.set(x * .985, y * .985, .22); rig.add(s); const s2 = s.clone(); s2.position.z = -.3; rig.add(s2); }
  for (const z of [-.12, .06]) for (const [a, b] of [[OUTLINE[1], OUTLINE[2]], [OUTLINE[2], OUTLINE[3]], [OUTLINE[0], OUTLINE[5]], [OUTLINE[5], OUTLINE[4]]]) { const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, ang = Math.atan2(b[1] - a[1], b[0] - a[0]), len = Math.hypot(b[0] - a[0], b[1] - a[1]); const bar = new THREE.Mesh(new THREE.BoxGeometry(len * .9, .05, .05), trim); bar.position.set(mx * 1.03, my, z); bar.rotation.z = ang; rig.add(bar); }
  // 扉：左右の2枚（外のふちが蝶番）。閉じると前面になる。二重の縁・十字の飾り・宝石・留め金
  const doors = [-1, 1].map(s => {
    const pivot = new THREE.Group(); pivot.position.set(s * .7, 0, .2);
    const half = (s < 0 ? [[-.28, 1.15], [0, 1.15], [0, -1.2], [-.34, -1.2], [-.7, .45]] : [[0, 1.15], [.28, 1.15], [.7, .45], [.34, -1.2], [0, -1.2]]).map(([x, y]) => [x - s * .7, y]);
    const slab = new THREE.Mesh(new THREE.ExtrudeGeometry(shape(half), { depth: .08, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 3 }), plate); pivot.add(slab);
    rim(half, .12, pivot, .04); rim(inset(half, .8), .12, pivot, .024, gold);
    const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x - s * .7, y, z); pivot.add(o); return o; };
    add(new THREE.BoxGeometry(.06, 2.0, .06), trim, s * .03, -.05, .12);                         // 合わせ目の太い筋
    add(new THREE.BoxGeometry(.52, .06, .06), trim, s * .3, .2, .12);                             // 十字の横木
    // 鈍い暗赤の宝玉（粗い削り出し・錆びた爪で留める。金の輪はやめた）
    const gA = add(rough(new THREE.OctahedronGeometry(.12, 0), .035, 7 + s), s < 0 ? gemB : gemR, s * .27, .62, .16); gA.scale.z = .7; gA.rotation.z = .4 * s;
    for (let k = 0; k < 3; k++) { const a = k * 2.1 + s, c = add(rough(new THREE.BoxGeometry(.04, .09, .035), .02, 9 + k + s), gold, s * .27 + Math.cos(a) * .15, .62 + Math.sin(a) * .15, .125); c.rotation.z = a + PI2; }
    const gC = add(rough(new THREE.OctahedronGeometry(.06, 0), .02, 11 + s), s < 0 ? gemR : gemB, s * .27, -.78, .14); gC.scale.z = .7;
    add(rough(new THREE.DodecahedronGeometry(.045, 0), .03, 13 + s), gold, s * .55, .2, .12);
    for (const [x, y] of [[.18, 1.0], [.46, .46], [.26, -1.0], [.14, -.45]]) add(rough(new THREE.DodecahedronGeometry(.045, 0), .04, x * 31 + y * 17), gold, s * x, y, .12);   // 錆びた鋲
    // 留め金：上と下の2か所（錆びてゆがんだ金具）
    for (const y of [-.62, .86]) { add(rough(new THREE.BoxGeometry(.22, .17, .05, 2, 2, 1), .03, y * 9 + s), plate, s * .02, y, .13); const lk = add(rough(new THREE.BoxGeometry(.1, .09, .05), .02, y * 5 + s), gold, s * .02, y, .16); lk.rotation.z = y * .4; }
    // ひび割れ（黒い裂け目）・剥がれた塗りの欠け・錆のしみ・縁のはがれ
    const crack = (pts, w = .02) => { for (let i = 0; i < pts.length - 1; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1], len = Math.hypot(bx - ax, by - ay), c = add(new THREE.BoxGeometry(len * 1.08, w, .05), crackM, (ax + bx) / 2, (ay + by) / 2, .115); c.rotation.z = Math.atan2(by - ay, bx - ax); } };
    crack([[.1, .95], [.06, .75], [.16, .6], [.1, .4], [.2, .22]]); crack([[.1, .6], [.3, .55], [.38, .4]], .014); crack([[.5, -.1], [.38, -.3], [.46, -.55], [.34, -.8]]); crack([[.26, -1.1], [.2, -.92], [.3, -.8]], .016);
    for (let k = 0; k < 7; k++) { const r = add(rough(new THREE.IcosahedronGeometry(.05 + H(k * 3 + s + 400) * .06, 0), .05, k + s * 9), k % 3 ? gold : trim, s * (.08 + H(k + s + 410) * .5), -.95 + H(k + s * 3 + 420) * 2.0, .115); r.scale.z = .22; r.rotation.z = H(k + 430) * 3; }
    for (let k = 0; k < 5; k++) { const t = H(k + s * 2 + 440), e = k % 2 ? half[(k + 1) % half.length] : half[k % half.length], f = half[(k + 2) % half.length], r = add(rough(new THREE.TetrahedronGeometry(.05 + H(k + 450) * .05, 0), .03, k * 5 + s), trim, 0, 0, .12); r.position.set(lerp(e[0], f[0], t) + 0 * s, lerp(e[1], f[1], t), .13); r.scale.set(1.3, .8, .5); r.rotation.z = H(k + 460) * 6; }
    rig.add(pivot); return { pivot, s };
  });
  // 鎖（立体の輪を1本のInstancedMeshで）。輪の位置は棺の座標
  const steel = new THREE.MeshStandardMaterial({ color: 0x5a6c92, metalness: .88, roughness: .4, envMap: env, envMapIntensity: 1.1, emissive: 0x0c1636, emissiveIntensity: .4, clippingPlanes: [clip] }); mats.push(steel);   // 錆びた黒鉄
  const linkGeo = new THREE.TorusGeometry(.12, .062, 10, 20), curves = CHAINS.map(p => new THREE.CatmullRomCurve3(p.map(([x, y, z]) => V(x, y, z)))), counts = curves.map(c => Math.floor(c.getLength() / .2));
  const total = counts.reduce((a, b) => a + b, 0), links = new THREE.InstancedMesh(linkGeo, steel, total); links.frustumCulled = false; links.count = 0; rig.add(links);
  const q = new THREE.Quaternion(), tw = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3(), m4 = new THREE.Matrix4(), X = V(1, 0, 0);
  /** 各鎖が巻かれた割合（0〜1）。jit＝巻いている間の細かな揺れ、slack＝弛み（1＝だらんと浮く、0＝きつく締まる） */
  const setChains = (prog, jit, slack = 0) => {
    let n = 0; const clock = performance.now() / 20;
    curves.forEach((c, k) => {
      for (let j = 0; j < counts[k]; j++) {
        const u = (j + .5) / counts[k]; if (u > prog[k]) continue;
        const p = c.getPointAt(u), tg = c.getTangentAt(u), sl = slack * Math.sin(u * Math.PI);
        pos.set(p.x + Math.sin(j * 7 + clock + k) * jit, p.y - sl * .09, p.z + sl * (.2 + .06 * Math.sin(j * 1.3 + k))); q.setFromUnitVectors(X, tg); tw.setFromAxisAngle(X, j % 2 ? PI2 : 0); q.multiply(tw);
        links.setMatrixAt(n++, m4.compose(pos, q, sc.set(1.4, 1, 1)));
      }
    });
    links.count = n; links.instanceMatrix.needsUpdate = true; links.visible = n > 0;
  };
  /** 全部巻いた時の輪の位置と向き（棺の座標） */
  const restLinks = () => { const list = []; curves.forEach((c, k) => { for (let j = 0; j < counts[k]; j++) { const u = (j + .5) / counts[k], tg = c.getTangentAt(u), qq = new THREE.Quaternion().setFromUnitVectors(X, tg); qq.multiply(new THREE.Quaternion().setFromAxisAngle(X, j % 2 ? PI2 : 0)); list.push({ p: c.getPointAt(u), q: qq }); } }); return list; };
  // 引きずる鎖（巻く鎖とは別の1本。棺の中から札へ伸びる）
  const NP = 26, pull = new THREE.InstancedMesh(linkGeo, steel, NP); pull.frustumCulled = false; pull.count = 0; rig.add(pull);
  const setPull = (a, b, head, sag = 0) => {
    let n = 0;
    for (let j = 0; j < NP; j++) {
      const u = (j + .5) / NP; if (u > head) continue;
      pos.set(lerp(a.x, b.x, u), lerp(a.y, b.y, u) - Math.sin(u * Math.PI) * sag, lerp(a.z, b.z, u)); q.setFromUnitVectors(X, V(b.x - a.x, b.y - a.y, b.z - a.z).normalize()); tw.setFromAxisAngle(X, j % 2 ? PI2 : 0); q.multiply(tw);
      pull.setMatrixAt(n++, m4.compose(pos, q, sc.set(1.4, 1, 1)));
    }
    pull.count = n; pull.instanceMatrix.needsUpdate = true; pull.visible = n > 0;
  };
  return { holder, rig, doors, mats, body, plate, trim, velvet, gemR, gemB, steel, setChains, restLinks, setPull, linkCount: total, linkGeo, sgn: flip ? 1 : -1, QR: new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), flip ? 0 : Math.PI) };
}

/* ---------- 画面の押す所（3つを順に選ぶ） ---------- */
function panel(C, pick) {
  const box = document.createElement('div');
  box.id = 'dimension'; box.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:8;display:none';
  const css = document.createElement('style');
  css.textContent = `html,body{user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
#dimension button{position:absolute;left:0;top:0;margin:0;padding:0;border:0;background:none;min-height:0;touch-action:manipulation;pointer-events:auto;cursor:pointer;border-radius:8px}
#dimension button:focus-visible{outline:3px solid #fff;outline-offset:2px}
#dimension .cap{position:absolute;left:50%;transform:translateX(-50%);padding:1px 8px 2px;border-radius:9px;background:#2f52a8;color:#fff;font-size:12px;font-weight:800;line-height:1.4;white-space:nowrap;box-shadow:0 0 10px rgba(0,0,0,.6);pointer-events:none}
#dimension .cap.opp{background:#a63f47}
#dimension .ask{position:absolute;left:50%;top:54px;transform:translateX(-50%);padding:5px 14px 6px;border-radius:12px;background:rgba(24,10,44,.88);border:2px solid #c9b3ff;color:#fff;font-size:15px;font-weight:800;line-height:1.35;white-space:nowrap;box-shadow:0 0 18px rgba(120,70,255,.6);pointer-events:none}
#dimension .ask i{font-style:normal;font-size:12px;opacity:.8;margin-left:8px}
#dimension button.back{left:50%;top:96px;transform:translateX(-50%);padding:6px 16px 7px;min-height:44px;border-radius:12px;background:rgba(24,10,44,.92);border:2px solid #c9b3ff;color:#fff;font-size:14px;font-weight:800;line-height:1.3;white-space:nowrap;box-shadow:0 0 14px rgba(120,70,255,.5)}`;
  box.appendChild(css);
  const ask = document.createElement('div'); ask.className = 'ask'; box.appendChild(ask);
  const skip = document.createElement('button'); skip.type = 'button'; skip.className = 'back'; skip.dataset.s = 2; skip.dataset.i = -2; skip.textContent = '壊さない'; skip.setAttribute('aria-label', '相手のモンスターを壊さない'); skip.style.display = 'none'; skip.style.top = '140px'; box.appendChild(skip);
  const back = document.createElement('button'); back.type = 'button'; back.className = 'back'; back.dataset.s = -1; back.dataset.i = 0; back.textContent = '↩ 選び直す'; back.setAttribute('aria-label', '1つ前の選択に戻って選び直す'); back.style.display = 'none'; box.appendChild(back);
  const mk = (s, i, label, opp, text) => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.s = s; b.dataset.i = i; b.setAttribute('aria-label', label);
    const cap = document.createElement('span'); cap.className = 'cap' + (opp ? ' opp' : ''); cap.textContent = text;
    box.appendChild(b); box.appendChild(cap); return { b, cap };
  };
  const spots = [
    C.rel.map((T, i) => mk(0, i, `自分の${T.name}（左から${T.col + 1}番目）をリリースする`, false, 'リリース')),
    C.hand.map((T, i) => mk(1, i, `手札の${T.name}を特殊召喚する`, false, '特殊召喚')),
    C.foes.map((T, i) => mk(2, i, `相手の${T.name}（左から${T.col + 1}番目）を破壊する`, true, '破壊')),
  ];
  box.addEventListener('pointerdown', e => { const el = e.target.closest('button'); if (el && e.isPrimary && !(e.button > 0)) pick(+el.dataset.s, +el.dataset.i); });
  box.addEventListener('click', e => { const el = e.target.closest('button'); if (el && e.detail === 0) pick(+el.dataset.s, +el.dataset.i); });
  C.ui.appendChild(box);
  return { box, spots, ask, back, skip };
}

/** ctx.dimension：lab-dimension-table.js の prepare の戻り値／cast：{ face, from, to, gy } */
export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene, camera } = st, C = ctx.dimension;
  let ENV = false; const addOrig = scene.add.bind(scene); scene.add = (...os) => { for (const o of os) if (ENV || o.renderOrder < 0) o.traverse(c => (c.layers.enable(3), digi(c.material))); return addOrig(...os); };   // 背景・霧・光の粒など札以外の層は、普通の絵には描かず、点々の地図（層3）にだけ描く
  const ENVW = fn => (...a) => { ENV = true; try { return fn(...a); } finally { ENV = false; } };
  ctx.renderer.localClippingEnabled = true;
  const board = at3d(ctx.board) || { x: 0, y: 0, w: 5.6, h: 8 }, bx = board.x, by = board.y, bw = board.w, bh = board.h;
  const back = tex(cardBack());
  const cc = ctx.cast, to = cc ? cc.to : { x: bx, y: by - bh * .28, w: .7 };

  // 選べる札の場所（盤の面。傾ける前に測る）
  const at = list => list.map(T => { const a = at3d(T.el.getBoundingClientRect()); return { ...T, at: a, w: Math.min(a.w, a.h / CR) }; });
  const MAN = !!C.manual, SK = C.skipPick ? HOLD : 0;   // C.skipPick＝{rel,hand,foe}（対戦で選び終えている時）：選ぶ場面（HOLD）と自動の指を飛ばして、すぐ棺・鎖へ。時間を HOLD だけ進めて始める   // 対戦で人が3Dの中で選ぶ（C.zones＝出せる空きマス、C.onDone＝選び終えた時に答えを返す）
  const REL = at(C.rel), FOE = at(C.foes), ZONES = at(C.zones || []), HAND = C.hand.map(T => ({ ...T }));
  const gyAt = C.piles.map(e => at3d(e.getBoundingClientRect()));
  const landAt0 = C.landAt ? at3d(C.landAt.getBoundingClientRect()) : null; // 呼び出した札を置くマス（対戦で、リリースしたマスと違う時）
  const Wc = REL[0].w;   // 札の横幅（盤の座標）。棺の大きさのもと
  const K = Wc * .9, kc = Wc / CW;   // 棺はゾーンの枠より少しはみ出るくらい
  const env = goldEnv(ctx.renderer);

  /* メイン背景（下の面）：奥の層・手前の層、盤の暗転、赤と青のもや・星の粒 */
  const bgF = ENVW(space)(scene, { sc: 1.55, bright: .2, spd: .5, depth: 2.2, order: -3.2 }), bgN = ENVW(space)(scene, { sc: 1, bright: .22, spd: 1, depth: .25, order: -3 }); digi(bgF.m.material, SKYK, .3); digi(bgN.m.material, SKYK, .3);
  const vl = veil(scene, board);
  const hazeFar = ENVW(softMotes)(scene, LIGHT ? 200 : 320, { order: -1.5 }), hazeNear = ENVW(softMotes)(scene, LIGHT ? 150 : 240, { order: -1.4 });
  const fog = ENVW(fogSheets)(scene, board, K), LS = ENVW(lightShaft)(scene, K);   // 机の面に沿う怪しげな霧（必須事項22）
  // 閃光：盤面の上（下の描画面）にだけ出す。手札・LP欄は手前なので被らない。色はくすんだ骨と暗い赤
  const flashU = { a: { value: 0 } }, flashM = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.ShaderMaterial({ uniforms: flashU, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float a; void main(){ gl_FragColor = vec4(vec3(.62, .34, .2) * a, 1.); }' }));
  flashM.position.z = .6; flashM.renderOrder = -.9; flashM.frustumCulled = false; flashM.visible = false; scene.add(flashM);
  const lows = [bgF.m, bgN.m, vl.m, hazeFar.mesh, hazeNear.mesh, ...fog.meshes, flashM];
  const clip = new THREE.Plane(V(0, 0, 1), 0), clipBase = new THREE.Plane(V(0, 0, 1), 0);
  const fine = ENVW(softMotes)(scene, LIGHT ? 900 : 1500, { order: 3.4 }), dust = ENVW(softMotes)(scene, LIGHT ? 140 : 240, { order: 3.2, additive: false });
  const domeA = dome(scene, true), domeB = dome(scene, true), domeC = dome(scene, true), glaze = dome(scene, false);

  /* 棺2つ（自分のリリースの棺／相手を引きずり込む棺）と、光源 */
  const R1 = makeRig(scene, clip, env, !!C.away), R2 = makeRig(scene, clip, env, !C.away), /* 相手が使った時は、棺の頭の向きを入れ替える */ AL1 = altar(scene, clip, env), AL2 = altar(scene, clip, env);
  R1.holder.visible = R2.holder.visible = false;
  for (const R of [R1, R2]) { R.rig.scale.setScalar(K); }
  // 異次元の裂け目：棺は祭壇のうしろの空間の裂け目から、地面を割らずにせり出す（裂け目の面で切る）
  const gcol = new THREE.Color(0x1a0408), scol = new THREE.Color(0x3a3322), base2 = R2.mats.map(m => [m, { c: m.color.clone(), e: m.emissive.clone(), ei: m.emissiveIntensity }]), base1 = R1.mats.map(m => [m, { c: m.color.clone(), e: m.emissive.clone(), ei: m.emissiveIntensity }]);
  const RG1 = rift(scene, env), RG2 = rift(scene, env), domeW = [0, 1, 2, 3].map(() => dome(scene, false));
  const lampR = new THREE.PointLight(0xc01830, 0, 9, 1.4), lampB = new THREE.PointLight(0x7a1a8a, 0, 9, 1.4), leakL = new THREE.PointLight(0xffe9b0, 0, 10, 1.3);
  const torchL1 = new THREE.PointLight(0xd8143a, 0, 7 * K, 1.4), torchL2 = new THREE.PointLight(0xd8143a, 0, 7 * K, 1.4);
  scene.add(lampR, lampB, leakL, torchL1, torchL2);
  // 札（リリースされる魔法使い・手札の魔法使い・相手のモンスター）
  const cardOf = face => makeCard(tex(face), back);
  const relCards = REL.map(T => cardOf(T.face)), foeCards = FOE.map(T => cardOf(T.face)), handCards = HAND.map(T => cardOf(T.face));
  for (const c of relCards) { scene.add(c); c.visible = false; }
  for (const c of foeCards) { scene.add(c); c.visible = false; }
  for (const c of handCards) { scene.add(c); c.visible = false; }
  const castCard = cc ? (() => { const holder = new THREE.Group(), card = makeCard(tex(cc.face), back); holder.add(card); scene.add(holder); holder.visible = false; return { holder, card }; })() : null;

  // 鎖が弾ける輪（世界の座標で飛ぶ）
  const bitsOf = R => { const m = new THREE.InstancedMesh(R.linkGeo, R.steel.clone(), R.linkCount); m.material.clippingPlanes = null; m.frustumCulled = false; m.visible = false; m.renderOrder = 3.6; scene.add(m); return m; };
  const bits1 = bitsOf(R1), bits2 = bitsOf(R2);
  const restL = R1.restLinks();

  // ガラスの破片：棺（ガラスになった棺の形）と、相手の札
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xd6ecff, metalness: .15, roughness: .04, envMap: env, envMapIntensity: 3, emissive: 0x3a5cff, emissiveIntensity: .4, transparent: true, opacity: .8, side: THREE.DoubleSide, flatShading: true });
  const coffinShards = (() => {
    const O = OUTLINE, M = O.map(([x, y], i) => [x * (.62 + H(i + 5) * .08), y * (.62 + H(i + 9) * .08) + .04]), I = O.map(([x, y], i) => [x * (.3 + H(i + 15) * .08), y * (.3 + H(i + 19) * .08) + .08]), list = [], ctr = [0, .1];
    const ccw = p => ((p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[0][0])) > 0 ? p : [p[0], p[2], p[1]];
    for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; list.push(ccw([O[i], O[j], M[j]]), ccw([O[i], M[j], M[i]]), ccw([M[i], M[j], I[j]]), ccw([M[i], I[j], I[i]]), ccw([I[i], I[j], ctr])); }
    return list.map(poly => { const p = prism(poly, .05); const m = new THREE.Mesh(p.geo, glassMat); m.renderOrder = 3.5; m.visible = false; m.frustumCulled = false; scene.add(m); return { m, cx: p.cx, cy: p.cy }; });
  })();
  const topMat = new THREE.MeshBasicMaterial({ map: back, transparent: true }), underMat = new THREE.MeshBasicMaterial({ map: back, transparent: true });
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0xcdbb92, roughness: .5, emissive: 0x6080ff, emissiveIntensity: 0, transparent: true });
  const cardShards = cardShapes().map(poly => { const p = prism(poly, .03); const m = new THREE.Mesh(p.geo, [topMat, underMat, edgeMat]); m.renderOrder = 3.52; m.visible = false; m.frustumCulled = false; scene.add(m); return { m, cx: p.cx, cy: p.cy }; });
  const faceTex = new Map(), faceOf = i => { let t = faceTex.get(i); if (!t) faceTex.set(i, t = tex(FOE[i].face)); return t; };

  /* 選べる札の縁と目印 */
  const pm = pickMarks(scene, camera);   // 共通の部品（lab-pickmark.js）：縁とダイヤの印＋押された所の判定

  /* ---- 選ぶ ---- */
  const ORDER = [0, 1, 3, 2];   // 選ぶ順：リリース → 手札 → 出すマス（人が選ぶ時だけ）→ 壊す相手。s=3＝出すマス。-1＝まだ、-2（s=2のみ）＝壊さない
  const newSel = () => C.skipPick ? ({ s: [C.skipPick.rel || 0, C.skipPick.hand || 0, FOE.length ? (C.skipPick.foe ?? 0) : -2, 0], pre: -1 }) : ({ s: [-1, -1, FOE.length || !MAN ? -1 : -2, MAN ? -1 : 0], pre: -1 });
  const sel = newSel();
  let doneSent = false;
  const applyPre = () => C.hand.forEach((h, k) => { const on = k === sel.pre, e = h.el; e.style.transition = 'scale .2s ease, translate .2s ease'; let dx = 0; if (on) { const had = e.style.translate; e.style.translate = ''; const r = e.getBoundingClientRect(), g = r.width * .09; dx = Math.min(0, innerWidth - 8 - (r.right + g)) + Math.max(0, 8 - (r.left - g)); if (had !== undefined) e.style.translate = had; } e.style.scale = on ? '1.18' : ''; e.style.translate = on ? dx.toFixed(1) + 'px -18px' : ''; e.style.zIndex = on ? '60' : ''; });
  let onUi = () => {}, cur = 0;
  const step = () => { const k = ORDER.find(v => sel.s[v] === -1); return k === undefined ? -1 : k; };
  const picked = () => sel.s.some((v, k) => v !== -1 && !(k === 3 && !MAN) && !(k === 2 && v === -2 && !FOE.length));   // 次に選ぶもの（全部選んだら -1）
  const choosing = () => cur >= HOLD - 1 && cur <= HOLD + 1 && step() >= 0;
  const dflt = k => (sel.s[k] >= 0 ? sel.s[k] : 0);
  const ui = panel(C, (s, i) => {
    if (s < 0) { if (!choosing()) return; if (sel.pre >= 0) { sel.pre = -1; applyPre(); } else { const k = [...ORDER].reverse().find(v => sel.s[v] !== -1 && !(v === 3 && !MAN) && !(v === 2 && !FOE.length && MAN)); if (k !== undefined) sel.s[k] = -1; } onUi('pick'); ctx.redraw?.(); return; }   // 選び直し：拡大中の札があれば拡大をやめ、なければ1つ前の選択を取り消す（演出が始まる前だけ）
    if (!choosing() || s !== step()) return; if (s === 1 && sel.pre !== i) { sel.pre = i; applyPre(); ctx.redraw?.(); return; }   // 1回目のタップ：その札を大きくする。2回目で確定
    sel.s[s] = i; if (sel.pre >= 0) { sel.pre = -1; applyPre(); } onUi('pick'); ctx.redraw?.(); });
  // ダイヤ・札の上を直接押した時（3Dの中の光線で判定）。リリースする魔法使い（s=0）と壊す相手（s=2）
  const onPress3d = e => {
    if (!choosing() || !e.isPrimary || e.button > 0) return; const cs = step(); if (cs !== 0 && cs !== 2 && !(cs === 3 && MAN)) return;
    const list = [...REL.map(G => cs === 0 ? { at: G.at, w: G.w } : null), ...FOE.map(G => cs === 2 ? { at: G.at, w: G.w } : null), ...ZONES.map(G => cs === 3 ? { at: G.at, w: G.w } : null)], i = pm.hit(e.clientX, e.clientY, list, ctx.renderer.domElement);
    if (i >= 0) { const k = cs === 0 ? i : cs === 2 ? i - REL.length : i - REL.length - FOE.length; sel.s[cs] = k; onUi('pick'); ctx.redraw?.(); e.stopPropagation(); }
  };
  addEventListener('pointerdown', onPress3d, true);
  let measured = null;
  // 札の位置は毎コマ測り直す（斜め盤面は傾きが26度↔45度で変わるので、測りおきだとずれる）。マスから札が外れて隠れた後は、最後に見えた位置を使う
  const lastR = new Map(), liveRect = el => { const b = el.getBoundingClientRect(); if (b.width > 2 && b.height > 2) { const o = { left: b.left, top: b.top, width: b.width, height: b.height, bottom: b.bottom }; lastR.set(el, o); return o; } return lastR.get(el) || b; };
  const clearGlow = () => { for (const g of [...REL, ...C.hand, ...FOE]) if (g.el.style.boxShadow) g.el.style.boxShadow = ''; };
  let handShift = 0;
  // 手札を選ぶ間は、手札の列を引き上げて全部見えるようにする（選び終わったら元に戻す）
  const raiseHand = want => {
    const hb = C.handBox; if (!hb) return;
    if (want && !handShift) { const low = Math.max(...[...hb.children].map(c => c.getBoundingClientRect().bottom)); handShift = Math.min(300, Math.max(0, low - (innerHeight - 14)) + 34); hb.style.transition = 'transform .35s ease'; hb.style.transform = `translateY(${-handShift}px)`; }
    else if (!want && handShift) { hb.style.transition = 'transform .35s ease'; hb.style.transform = ''; handShift = 0; }
    if (!want && sel.pre >= 0) { sel.pre = -1; applyPre(); }
  };
  const ASK = ['リリースする自分の魔法使いを選ぶ', '特殊召喚する手札の魔法使いを選ぶ', '破壊する相手のモンスターを選ぶ', '特殊召喚するマスを選ぶ'], NUM = '①②③④';
  const drawPanel = t => {
    const showing = t >= HOLD - 600 && t < HOLD + 300 || picked() && t < T.END;
    if (ui.box.style.display !== (showing ? '' : 'none')) ui.box.style.display = showing ? '' : 'none';
    if (!showing) { clearGlow(); return; }
    const cs = step(), waiting = choosing(); raiseHand(waiting && cs === 1);
    const a = seg(t, HOLD - 450, HOLD - 80) * (1 - seg(t, HOLD, HOLD + 200));
    ui.ask.style.opacity = waiting ? 1 : a * (cs >= 0 ? 1 : 0); ui.ask.textContent = ''; if (cs >= 0) { const pos = (MAN ? ORDER : [0, 1, 2]).indexOf(cs); ui.ask.append(NUM[pos] + ' ' + (MAN ? ASK[cs] : ASK[cs])); const i = document.createElement('i'); i.textContent = (pos + 1) + '/' + (MAN ? ORDER.length - (FOE.length ? 0 : 1) : 3); ui.ask.append(i); }
    ui.ask.style.display = cs >= 0 ? '' : 'none';
    const canBack = waiting && (sel.pre >= 0 || picked()); ui.skip.style.display = MAN && waiting && cs === 2 && FOE.length ? '' : 'none'; ui.skip.style.pointerEvents = ui.skip.style.display === '' ? 'auto' : 'none'; ui.back.style.display = canBack ? '' : 'none'; ui.back.style.pointerEvents = canBack ? 'auto' : 'none';
    const rects = [REL.map(G => liveRect(G.el)), C.hand.map(T => liveRect(T.el)), FOE.map(G => liveRect(G.el))];
    ui.spots.forEach((row, s) => row.forEach(({ b, cap }, i) => {
      const chosen = sel.s[s] === i, mine = cs === s || chosen, r = rects[s][i];
      const on = waiting && cs === s || false;
      b.style.pointerEvents = on ? 'auto' : 'none'; b.style.display = mine || cs === s ? '' : 'none';
      const w = Math.max(44, r.width * (s === 1 ? .55 : 1) + 8), h = Math.max(44, Math.min(r.height, innerHeight - r.top) + 8);
      b.style.width = w + 'px'; b.style.height = h + 'px'; b.style.transform = `translate(${r.left + r.width / 2 - w / 2}px,${r.top + (Math.min(r.height, innerHeight - r.top)) / 2 - h / 2}px)`;
      // 光る枠は札そのものに付ける（傾いた盤・扇に並んだ手札でも、札の形にぴったり重なる）
      const cardEl = (s === 0 ? REL[i] : s === 1 ? C.hand[i] : FOE[i]).el, glow = on ? `0 0 0 3px ${s === 2 ? '#ff8b98' : '#b9ccff'}, 0 0 18px 4px ${s === 2 ? 'rgba(255,60,90,.8)' : 'rgba(90,130,255,.8)'}` : chosen && t < T.LIFT2 + 600 ? `0 0 0 3px ${s === 2 ? '#ff5468' : '#6a8cff'}` : '';
      if (cardEl.style.boxShadow !== glow) cardEl.style.boxShadow = glow;
      const cx = r.left + r.width / 2;
      cap.style.left = cx + 'px'; cap.style.top = (s === 1 ? Math.max(60, r.top - 20) : Math.min(r.bottom, innerHeight - 14) + 1) + 'px';
      let capA = chosen ? (t < (s === 2 ? T.LIFT2 : T.LIFT1) + 200 ? 1 : 0) : (on ? 1 : 0);
      // ラベルは重ねない：拡大した札があればその1枚だけ。ほかは、先に出したラベルと横に近すぎる札には出さない
      if (s === 1 && sel.pre >= 0 && !chosen) capA = i === sel.pre && on ? 1 : 0;
      if (capA > 0 && !(s === 1 && sel.pre === i) && rects[s].some((q, j) => (s === 1 ? j > i : j < i) && Math.abs(q.left + q.width / 2 - cx) < (cap.offsetWidth || 64) + 8)) capA = 0;   // 手前（扇の上）にある札と近い札のラベルは出さない
      cap.style.opacity = capA;
    }));
  };

  /* ---- 画面の位置 → 盤の上の高さ z の点（手札から飛び立つ位置） ---- */
  const ray = new THREE.Raycaster(), inv = new THREE.Matrix4(), ndc = new THREE.Vector2(), plane = new THREE.Plane(V(0, 0, 1), 0);
  const onScreen = (sx, sy, z, out_) => {
    const parent = R1.holder.parent; parent.updateMatrixWorld(); camera.updateMatrixWorld();
    ray.setFromCamera(ndc.set(sx / innerWidth * 2 - 1, 1 - sy / innerHeight * 2), camera); ray.ray.applyMatrix4(inv.copy(parent.matrixWorld).invert());
    plane.constant = -z; return ray.ray.intersectPlane(plane, out_) || out_.set(bx, by - bh * .5, z);
  };

  const PmH = V(0, 0, 0), P0 = V(0, 0, 0), P1 = V(0, 0, 0), E = new THREE.Euler(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), QR = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI);
  const zRest = .46 * K, zHide = -1.05 * K;
  const DEPTH = 2.1 * K, RZc = .1 * K;   // 棺が裂け目の下に隠れている深さ／裂け目の高さ（棺の真下、地面のすぐ上）
  const riftFx = (RG, dA, dB, c, op, slide, clock, roll) => {
    RG.update(c.x, c.y, RZc, K, op, clock, roll);
    if (op < .01) { dA.m.visible = dB.m.visible = false; return; }
    dA.show(c.x, c.y, RZc, 1, op * .16, [.7, .06, .3], clock); dA.m.scale.set(K * 2.0 * Math.pow(op, .8), K * 2.2 * Math.pow(op, .6), K * .8);   // 裂け目のまわりの空間のゆがみ
    const bump = Math.min(1, 4 * slide * (1 - slide));
    dB.show(c.x, c.y, zRest - slide * DEPTH * .5, 1, bump * .16, [.6, .06, .28], clock); dB.m.scale.set(K * 1.7, K * 1.9, K * 1.2);   // せり出す棺のまわりのゆがみ
    for (let n = 0; n < (LIGHT ? 14 : 26); n++) {   // 縁から立ちのぼる粒
      const a = H(n + 801) * TAU, f = (H(n + 802) + clock * (.25 + H(n + 803) * .3)) % 1, rr = 1 + .25 * (1 - f), ax = Math.cos(a), az = Math.sin(a);
      fine.put(c.x + ax * 1.43 * (1 - .62 * az * az) * rr * K * Math.pow(op, 1.1), c.y + az * 1.58 * rr * K * Math.pow(op, .65), RZc + f * 1.2 * K, (.05 + H(n + 805) * .08) * K, n % 3 ? VIO : (n % 2 ? EMB : BONE), op * Math.sin(f * Math.PI) * .55);
    }
    for (let n = 0; n < (LIGHT ? 6 : 12); n++) dust.put(c.x + (H(n + 811) - .5) * 2.3 * K, c.y + (H(n + 812) - .5) * 2.6 * K, RZc + H(n + 813) * .7 * K, (.4 + H(n + 814) * .5) * K, [.08, .004, .016], op * .5);   // 暗い煙
  };
  const wp = (R, x, y, z, out_) => out_.set(R.cx + R.sgn * x * K, R.cy + R.sgn * y * K, zRest + z * K);   // 棺の座標 → 盤の座標（浮き上がりきった位置で見る。棺が動いても破片・輪の飛び出しはずれない）

  // 棺は画面の端からはみ出さないよう、いちばん端の列では内側へずらす（札は自分のマスから棺へ寄る）
  const xs = [...REL, ...FOE].map(g => g.at.x), xmid = (Math.min(...xs) + Math.max(...xs)) / 2, xhalf = (Math.max(...xs) - Math.min(...xs)) / 2;   // 12-10 先輩：棺は選んだモンスターの真下（端の列でも内側へずらさない）
  const lim = x => (xhalf > 0 ? Math.max(xmid - xhalf, Math.min(xmid + xhalf, x)) : x);
  const CX1 = () => REL[dflt(0)].at, CX2 = () => FOE[dflt(2)].at;
  // 割れる・弾ける：ばらまきの運動（閉じた式：1回だけはね返る）
  const fall = (p0, v, g, tau, e, out_) => {
    const tb = (v.z + Math.sqrt(v.z * v.z + 2 * g * Math.max(.001, p0.z))) / g;   // 地面（z=0）に届く時刻
    if (tau < tb) return out_.set(p0.x + v.x * tau, p0.y + v.y * tau, p0.z + v.z * tau - .5 * g * tau * tau);
    const vb = (v.z - g * tb) * -e, t2 = tau - tb, z = vb * t2 - .5 * g * t2 * t2, damp = 1 - Math.exp(-t2 * 3);
    return out_.set(p0.x + v.x * (tb + t2 * (1 - damp * .8)), p0.y + v.y * (tb + t2 * (1 - damp * .8)), Math.max(0, z));
  };
  const Vp = V(0, 0, 0), Vv = V(0, 0, 0), Pm = V(0, 0, 0), Pn = V(0, 0, 0);
  const bitsPose = (bits, R, tau) => {
    bits.visible = tau > 0 && tau < .95; if (!bits.visible) return;
    const o = new THREE.Object3D();
    for (let i = 0; i < restL.length; i++) {
      const L = restL[i], a = H(i + 11) * TAU, sp = 2 + H(i + 12) * 5;
      wp(R, L.p.x, L.p.y, L.p.z, Vp);
      const dirx = L.p.x + (H(i + 13) - .5) * .4, diry = L.p.y + (H(i + 14) - .5) * .4;
      Vv.set(R.sgn * dirx * sp * K * .7, R.sgn * diry * sp * K * .5 - Math.abs(Math.cos(a)) * .4 * K, (1.2 + H(i + 15) * 3 + Math.max(0, L.p.z)) * K);
      fall(Vp, Vv, 9 * K, tau, .25, Pm);
      Q1.copy(R.QR).multiply(L.q); E.set(tau * (4 + H(i + 16) * 9), tau * (3 + H(i + 17) * 8), 0); Q2.setFromEuler(E); Q1.premultiply(Q2);
      o.position.copy(Pm); o.quaternion.copy(Q1); o.scale.set(K * 1.4, K, K).multiplyScalar(1 - inn(seg(tau, .5, .9))); o.updateMatrix(); bits.setMatrixAt(i, o.matrix);
    }
    bits.count = restL.length; bits.instanceMatrix.needsUpdate = true;
  };
  /** 立体の火花：中心から飛んで落ちる粒（足し算の光） */
  const sparks = (tau, dur, o, n, spd, size, tones, seed, up = 1) => {
    if (tau < 0 || tau > dur) return;
    for (let i = 0; i < n; i++) {
      const a = H(i + seed) * TAU, sp = (.4 + H(i + seed + 1)) * spd;
      Vv.set(Math.cos(a) * sp * K, Math.sin(a) * sp * K * .7 - .3 * K, (.5 + H(i + seed + 2) * 2.6) * K * up);
      Vp.set(o.x, o.y, o.z); fall(Vp, Vv, 8 * K, tau, .3, Pm);
      const life = 1 - tau / dur; fine.put(Pm.x, Pm.y, Pm.z, (.35 + H(i + seed + 3)) * size * K, tones[i % tones.length], life * life * (.55 + .45 * Math.sin(tau * 40 + i)));
    }
  };

  let shake = 0;
  const noFoeNow = () => !FOE.length || sel.s[2] === -2, WARP = 2900;   // 壊す相手が無い時は、相手の棺の場面（約3秒）を飛ばす（時間をなめらかに早送り）
  const draw = t0 => {
    const tb = t0 + SK; cur = tb; let t = noFoeNow() ? tb + WARP * io(seg(tb, T.WRAP_END + 300, T.WRAP_END + 3400)) : tb; const clock = performance.now() / 1000;
    const dim = io(seg(t - SK, 0, SK ? 500 : 700)) * (1 - io(seg(t, T.END - 900, T.END - 150))); globalThis.__fxAmt = dim;
    const noFoe = !FOE.length || sel.s[2] === -2, raw1 = CX1(), raw2 = !noFoe ? CX2() : raw1, R1c = { ...raw1, x: lim(raw1.x) }, R2c = { ...raw2, x: lim(raw2.x) }; R1.cx = R1c.x; R1.cy = R1c.y; R2.cx = R2c.x; R2.cy = R2c.y; const pickK = seg(t, HOLD - 500, HOLD) * (1 - seg(t, HOLD, HOLD + 220));
    shake = 0;
    const parent = R1.holder.parent; if (parent) { parent.updateMatrixWorld(); clip.copy(clipBase).applyMatrix4(parent.matrixWorld); }
    const ri = dflt(0), hi = dflt(1), fi = dflt(2), rc = relCards[ri], hc = handCards[hi], fc = foeCards[fi];
    const leakK = Math.pow(seg(t, T.LEAK, T.BURST - 120), 1.3) * (t < T.BURST ? 1 : 0) + (t >= T.BURST ? Math.exp(-(t - T.BURST) / 700) : 0);
    const bt = (t - T.BURST) / 1000, st_ = (t - T.SHATTER) / 1000;
    const phase2 = seg(t, T.RISE2 - 200, T.RISE2_END) * (1 - seg(t, T.SHATTER, T.SHATTER + 500)), chill = seg(t, T.WRAP2_END, T.SHATTER - 300) * (1 - seg(t, T.SHATTER, T.SHATTER + 500));   // 暗闇と引力の強さ／棺のまわりの冷え込み   // 暗闇と引力の強さ

    /* 背景 */
    for (const b of [bgF, bgN]) {
      const u = b.u; u.time.value = clock; u.alpha.value = .98 * dim; b.m.visible = dim > .002; b.m.position.set(bx, by, 0);
      u.pulse.value = seg(t, T.LEAK, T.BURST) * (.5 + .5 * Math.sin(clock * 14)) * .6 + phase2 * .15;
      u.p1.value.set(R1c.x - bx, R1c.y - by); u.p2.value.set(R2c.x - bx, R2c.y - by);
      u.g1.value = leakK * .9 + (t >= T.BURST ? Math.exp(-(t - T.BURST) / 400) * .3 : 0);
      u.g2.value = noFoe ? 0 : seg(t, T.WRAP2_END, T.SHATTER) * .5 + (t >= T.SHATTER ? Math.exp(-(t - T.SHATTER) / 260) * .5 : 0);
      u.flash.value = (t >= T.SHATTER ? Math.exp(-(t - T.SHATTER) / 220) * .2 : 0) + (t >= T.SHUT_END ? Math.exp(-(t - T.SHUT_END) / 120) * .2 : 0);
    }
    // 盤の暗転：奥へ行くほど闇、棺のまわりだけ赤と青。相手を引きずり込む時は一段と暗く
    vl.m.visible = dim > .01; vl.u.k.value = dim * (.72 + .22 * phase2 + .12 * chill) * (1 - seg(t, T.END - 1100, T.END - 200) * 0); vl.u.time.value = clock; vl.u.S.value = K * 3.6;
    vl.u.c1.value.set(R1c.x, R1c.y); vl.u.c2.value.set(R2c.x, R2c.y);
    vl.u.w1.value = seg(t, T.RISE1, T.RISE1_END) * (1 - seg(t, T.SINK1, T.SINK1_END)) * .9 + leakK * .4; vl.u.w2.value = seg(t, T.RISE2, T.RISE2_END) * (1 - seg(t, T.SHATTER + 300, T.SHATTER + 1200)) * .9 + chill * .35;

    /* 背景エフェクト：赤と青のもやが盤の外までゆらぎ、のぼる（奥の大きな層と、盤の上の細かな層） */
    hazeFar.begin(); hazeNear.begin();
    for (let n = 0, nn = LIGHT ? 200 : 320; n < nn && dim > .01; n++) {
      const f = (H(n + 1) + clock * (.02 + H(n + 2) * .04)) % 1;
      const x = bx + (H(n + 4) - .5) * (bw + 7) + Math.sin(clock * .35 + n * 1.7) * .8, y = by + (H(n + 5) - .5) * (bh + 5) + Math.cos(clock * .3 + n) * .6, z = .2 + f * 3.4;
      hazeFar.put(x, y, z, 1.8 + H(n + 6) * 2.6, n % 2 ? RED : BLUE, dim * Math.sin(f * Math.PI) * (.0016 + .002 * H(n + 7)));
    }
    for (let n = 0, nn = LIGHT ? 150 : 240; n < nn && dim > .01; n++) {
      const f = (H(n + 21) + clock * (.05 + H(n + 22) * .06)) % 1;
      const x = bx + (H(n + 24) - .5) * (bw + 1) + Math.sin(clock * .6 + n * 1.3) * .35, y = by + (H(n + 25) - .5) * (bh + .6) + Math.cos(clock * .5 + n * 2.1) * .3, z = .06 + f * 1.3;
      hazeNear.put(x, y, z, .028 + H(n + 26) * .06, n % 3 ? [.9, .2, .3] : (n % 2 ? RED : BLUE), dim * Math.sin(f * Math.PI) * (.12 + .2 * H(n + 27)));
    }
    hazeFar.end(); hazeNear.end();
    // 机の面に沿う怪しげな霧（濃淡のある立体の層）
    fog.u.time.value = clock; fog.u.k.value = dim * (1 + .4 * chill); fog.u.c1.value.set(R1c.x, R1c.y); fog.u.c2.value.set(R2c.x, R2c.y); fog.u.g1.value = vl.u.w1.value + .15; fog.u.g2.value = vl.u.w2.value + .15 + .5 * chill; for (const m of fog.meshes) m.visible = dim > .01;

    /* 発動した札（ディメンション・マジック）：場で浮かび、終わりに墓地へ */
    if (castCard) {
      const go = STAY() ? 0 : io(seg(t, T.CASTGO, T.CASTGO_END)), g = cc.gy;
      castCard.holder.visible = t >= 0 && (STAY() || t < T.CASTGO_END + 10);
      castCard.holder.position.set(lerp(to.x, g.x, go), lerp(to.y, g.y, go), .09 + .08 * Math.sin(t / 420) * (1 - go) + Math.sin(go * Math.PI) * 1.1);
      castCard.card.scale.setScalar(lerp(to.w / CW, g.w / CW, go)); castCard.card.opacity(1);
    }

    /* 選ぶ：札の縁・目印の結晶 */
    REL.forEach((G, k) => { const kk = sel.s[0] === k ? (t >= T.LIFT1 - 100 || SK ? 0 : 1) : (step() === 0 ? pickK : 0); pm.show(k, { at: G.at, w: G.w, side: 'own' }, kk, clock); });
    FOE.forEach((G, k) => { const kk = sel.s[2] === k ? (t >= T.LIFT2 - 100 || SK ? 0 : 1) : (step() === 2 ? pickK : 0); pm.show(REL.length + k, { at: G.at, w: G.w, side: 'foe' }, kk, clock); });
    ZONES.forEach((G, k) => { const kk = sel.s[3] === k ? (t >= T.LIFT1 - 100 ? 0 : 1) : (step() === 3 ? pickK : 0); pm.show(REL.length + FOE.length + k, { at: G.at, w: G.w, side: 'own' }, kk, clock); });
    if (MAN) HAND.forEach((T_, k) => { const b = liveRect(C.hand[k].el), kk = sel.pre === k || step() === 1 ? pickK : 0, a = onScreen(b.left + b.width / 2, b.top - 50, .3, PmH).clone(); pm.show(REL.length + FOE.length + ZONES.length + k, { at: a, w: Wc * .8, side: 'own' }, sel.s[1] === k ? (t >= T.LIFT1 - 100 ? 0 : 1) : kk, clock); });

    /* 卓の札の入れ替え（動き始める瞬間に同じ場所・同じ向きの立体の札へ） */
    REL.forEach((G, k) => { G.el.style.display = k === ri && t >= T.LIFT1 - 50 ? 'none' : ''; });
    FOE.forEach((G, k) => { G.el.style.visibility = k === fi && t >= T.LIFT2 - 50 ? 'hidden' : ''; });
    HAND.forEach((G, k) => { const hide = k === hi ? t >= T.HFLY + 250 : false; if (G.el.style.visibility !== (hide ? 'hidden' : '')) G.el.style.visibility = hide ? 'hidden' : ''; G.el.style.opacity = k === hi ? String(1 - seg(t, T.HFLY, T.HFLY + 250)) : ''; });
    C.land(t >= T.EMERGE_END, hi, ri, sel.s[3]);   // 演出のあとも、特殊召喚された魔法使いはマスに残す

    fine.begin(); dust.begin();
    { let w = 0; if (t >= T.SHATTER) w += Math.exp(-(t - T.SHATTER) / 120) * .5; if (t >= T.EMERGE_END) w += Math.exp(-(t - T.EMERGE_END) / 130) * .22; w = Math.min(.8, w); flashU.a.value = w; flashM.visible = w > .01; }
    /* ========== 棺1：リリース ========== */
    const sink1 = io(seg(t, T.SINK1, T.SINK1_END)), riftOp1 = io(seg(t, T.RISE1 - 100, T.RISE1 + 400)) * (1 - io(seg(t, T.RISE1_END + 50, T.RISE1_END + 520))), slide1 = 1 - io(seg(t, T.RISE1 + 250, T.RISE1_END));
    const zc1 = zRest - slide1 * DEPTH + sink1 * (zHide - zRest) + (t > T.RISE1_END && t < T.SHUT ? Math.sin(t / 420) * .03 * K : 0) + (t >= T.SHUT_END && t < T.SHUT_END + 260 ? Math.sin(seg(t, T.SHUT_END, T.SHUT_END + 260) * Math.PI) * .06 * K : 0);
    const tr1 = seg(t, T.SHATTER + 300, T.LEAK) * .25 + seg(t, T.LEAK, T.BURST) * (.4 + .9 * seg(t, T.LEAK, T.BURST));
    const shut1 = inn(seg(t, T.SHUT, T.SHUT_END)), burstOpen = io(seg(t, T.BURST, T.BURST + 760)) * (1 - io(seg(t, T.SINK1 - 200, T.SINK1_END)));
    const ajar = t < T.BURST ? seg(t, T.LEAK, T.BURST - 60) * (.05 + .06 * (.5 + .5 * Math.sin(t / 61))) : 0;
    const doorAng1 = lerp(2.05, 0, shut1) + ajar + burstOpen * 1.9;
    // 祭壇：棺が出る前に、地面から立体の祭壇が現れ、その真ん中から棺が出る
    {
      const ak = io(seg(t, HOLD + 30, HOLD + 680)), k1 = ak * (1 - io(seg(t, T.SINK1 + 300, T.SINK1_END + 400))), k2 = ak * (1 - io(seg(t, T.SHATTER + 900, T.SHATTER + 1700)));
      const hot2 = Math.pow(seg(t, T.SHATTER - 2300, T.SHATTER - 150), 1.3) * (1 - seg(t, T.SHATTER + 350, T.SHATTER + 1500)) * (.85 + .15 * Math.sin(clock * 17));   // 相手側の祭壇：棺が砕ける前に光って燃える
      const hot1 = seg(t, T.LEAK - 400, T.BURST) * (1 - seg(t, T.BURST + 300, T.BURST + 1500)) * (.85 + .15 * Math.sin(clock * 15));
      // 魔法陣が光って回るのは、棺を召喚する時（出現〜棺が出きるまで）・相手の破壊の前・自分の特殊召喚の時だけ。回転量は強さを時間で足し合わせる
      const smn = seg(t, HOLD + 30, HOLD + 500), ch1 = Math.max(smn * (1 - seg(t, T.RISE1_END, T.RISE1_END + 500)), hot1), ch2 = Math.max(smn * (1 - seg(t, T.RISE2_END, T.RISE2_END + 500)), hot2);
      const chF1 = tt => Math.max(seg(tt, HOLD + 30, HOLD + 500) * (1 - seg(tt, T.RISE1_END, T.RISE1_END + 500)), seg(tt, T.LEAK - 400, T.BURST) * (1 - seg(tt, T.BURST + 300, T.BURST + 1500)));
      const chF2 = tt => Math.max(seg(tt, HOLD + 30, HOLD + 500) * (1 - seg(tt, T.RISE2_END, T.RISE2_END + 500)), Math.pow(seg(tt, T.SHATTER - 2300, T.SHATTER - 150), 1.3) * (1 - seg(tt, T.SHATTER + 350, T.SHATTER + 1500)));
      const spinOf = f => { let a = 0; const N = 140, tm = Math.min(t, T.END), dtm = tm / N; for (let i = 0; i < N; i++) a += f((i + .5) * dtm) * dtm / 1000; return a; };
      const spin1 = spinOf(chF1), spin2 = spinOf(chF2);   // 自分側の祭壇：棺が出る時と、特殊召喚の前
      for (const [A, c, k, hot, spin, ch] of [[AL1, R1c, k1, 0, spin1, ch1], [AL2, R2c, k2, hot2, spin2, ch2]]) {
        A.g.visible = k > .01 && dim > .01; if (!A.g.visible) continue;
        A.g.position.set(c.x, c.y, lerp(-.5 * K, 0, k)); A.g.scale.setScalar(K); A.update(clock, k, hot, ch, spin);
        if (ch > .02) {   // 魔法陣の中心から、ワインレッドの光と闇が立ちのぼる（棺が召喚される時）
          fine.put(c.x, c.y, .25 * K, 2.6 * K, [.9, 0, .06], ch * k * .2);
          for (let n = 0; n < (LIGHT ? 8 : 16); n++) { const a = H(n + 981) * TAU, rr = H(n + 982) * 1.2 * K, f = (H(n + 983) + clock * (.5 + H(n + 984) * .5)) % 1; fine.put(c.x + Math.cos(a) * rr, c.y + Math.sin(a) * rr * .9, (.1 + f * 2.2) * K, (.14 - f * .08) * K, [1.2, 0, .08], ch * k * (1 - f) * .6); }
        }
        if (hot > .02) {   // 暗赤の炎と煙が、石の台座の割れ目から立ちのぼる
          for (let n = 0; n < (LIGHT ? 20 : 36); n++) { const a = H(n + 891) * TAU, r = (1.4 + H(n + 892) * 1.35) * K, f = (H(n + 893) + clock * (.7 + H(n + 894) * .6)) % 1, sw = Math.sin(clock * 6 + n * 1.7) * .07 * K * f; fine.put(c.x + Math.cos(a) * r + sw, c.y + Math.sin(a) * r * .9 + sw * .6, (.12 + f * 1.5) * K * (.8 + H(n + 895) * .6), (.17 - f * .11) * K, f < .35 ? [.9, 0, .05] : [.5, 0, .04], hot * (1 - f) * .6); }
          for (let n = 0; n < (LIGHT ? 6 : 10); n++) { const a = H(n + 901) * TAU, r = (1.3 + H(n + 902) * .8) * K, f = (H(n + 903) + clock * .3) % 1; dust.put(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r * .9, (.6 + f * 2.2) * K, (.4 + f * .5) * K, [.07, .005, .03], hot * (1 - f) * .5); }
          fine.put(c.x, c.y, .3 * K, 3.2 * K, [.7, 0, .04], hot * .15);
        }
        for (let n = 0; n < (LIGHT ? 12 : 22); n++) { const f = (H(n + 321) + clock * (.2 + H(n + 322) * .25)) % 1, a = H(n + 323) * TAU + clock * .5; fine.put(c.x + Math.cos(a) * 1.65 * K, c.y + Math.sin(a) * 1.65 * K, .2 * K + f * 1.4 * K, (.05 + H(n + 324) * .08) * K, n % 3 ? [.9, .08, .14] : [1.1, .3, .08], k * Math.sin(f * Math.PI) * .28); }
        fine.put(c.x, c.y, .1 * K, 2.6 * K, [1.1, .1, .25], k * .09);
        // 松明の炎：揺れて立ちのぼる（立体の粒を重ねた炎）と、暗い煙
        A.tops.forEach(([tx, ty, tz], j) => {
          const fl = .75 + .25 * Math.sin(clock * 13 + j * 2.1) * Math.sin(clock * 8.3 + j);
          for (let n = 0; n < (LIGHT ? 7 : 12); n++) { const f = (H(n + j * 17 + 331) + clock * (1.1 + H(n + 332) * .6)) % 1, sw = Math.sin(clock * 5 + n + j) * .05 * f; fine.put(c.x + (tx + sw) * K, c.y + (ty + sw * .6) * K, (tz + f * .75) * K, (.1 - f * .06) * K, f < .4 ? [1.9, .12, .22] : [1.1, .03, .14], k * fl * (1 - f) * .55); }
          fine.put(c.x + tx * K, c.y + ty * K, (tz + .1) * K, .5 * K, [1.1, .05, .12], k * fl * .1);
          for (let n = 0; n < (LIGHT ? 3 : 5); n++) { const f = (H(n + j * 13 + 341) + clock * .35) % 1; dust.put(c.x + (tx + Math.sin(clock + n) * .12) * K, c.y + (ty + f * .2) * K, (tz + .6 + f * 1.4) * K, (.22 + f * .34) * K, [.05, .008, .06], k * (1 - f) * .62); }
        });
      }
      // 松明の明かり：祭壇ごとに1つ。炎のゆれに合わせて明るさと位置が揺れ、祭壇と棺の陰影が動く
      for (const [L, c, k, hot] of [[torchL1, R1c, k1, hot1], [torchL2, R2c, k2, hot2]]) { L.intensity = k * (3.4 + 1.2 * Math.sin(clock * 13) * Math.sin(clock * 8.3)) * (1 + hot * 1.2); L.color.setRGB(.9, .12 - hot * .08, .16 - hot * .06); L.position.set(c.x + Math.sin(clock * 2.3) * .9 * K, c.y + Math.cos(clock * 1.9) * .9 * K, 1.6 * K); }
    }
    R1.holder.visible = t >= T.RISE1 - 20 && t < T.SINK1_END + 20;
    R1.holder.position.set(R1c.x + (tr1 && t < T.BURST ? Math.sin(t / 23) * tr1 * Wc * .03 : 0), R1c.y, zc1);
    R1.holder.rotation.set(tr1 && t < T.BURST ? Math.sin(t / 31) * tr1 * .03 : 0, 0, tr1 && t < T.BURST ? Math.sin(t / 27 + 1) * tr1 * .045 : 0);
    R1.doors.forEach(d => { d.pivot.rotation.y = d.s * doorAng1 + (t >= T.BURST ? Math.sin(t / 19 + d.s) * burstOpen * .05 : 0); });
    // 光が漏れる時、内側が白く光る
    { const ph1 = seg(t, T.RISE1 - 200, T.RISE1_END) * (1 - seg(t, T.BURST + 300, T.BURST + 800)) * (1 - shut1 * .0);   // 相手の棺の中と同じ（赤紫に強く光る）
      R1.velvet.emissive.setRGB(.2 + .5 * ph1 * (1 - shut1) + leakK * 1.2, .02 + leakK * .6, .1 + .5 * ph1 * (1 - shut1) + leakK * .1); R1.velvet.emissiveIntensity = 1 + 1.2 * ph1 + leakK * 1.2; }
    // 自分の棺も、特殊召喚の前〜開く時に、表面・隙間・内側がワインレッドに光る（相手の棺が燃える前と同じ種類の光）
    {
      const g1 = Math.pow(seg(t, T.LEAK - 400, T.BURST), 1.2) * (1 - seg(t, T.BURST + 300, T.BURST + 1500)) * (.9 + .1 * Math.sin(clock * 19));
      for (const [m, b] of base1) { if (m === R1.steel || m === R1.velvet || m === R1.gemR || m === R1.gemB) continue; if (g1 > .001) { m.emissive.setRGB(.5 * g1, .4 * g1, .2 * g1); m.emissiveIntensity = Math.max(b.ei, g1 * 1.5); m.color.copy(b.c).lerp(scol, g1 * .3); } else { m.emissive.copy(b.e); m.emissiveIntensity = b.ei; m.color.copy(b.c); } }
      if (g1 > .02) {
        R1.velvet.emissive.r += g1 * .9; R1.velvet.emissive.g += g1 * .7; R1.velvet.emissive.b += g1 * .3; R1.velvet.emissiveIntensity += g1 * 1.2;
        fine.put(R1c.x, R1c.y, .5 * K, 3.2 * K, [1.6, 1.3, .7], g1 * .1);
      }
    }
    // 閉まった瞬間：揺れ・衝撃の殻・火花・土ぼこり
    if (t >= T.SHUT_END && t < T.SHUT_END + 520) shake = Math.max(shake, .17 * Math.pow(1 - seg(t, T.SHUT_END, T.SHUT_END + 520), 2) * (.7 + .3 * Math.sin(t / 29)));
    // 札：地面の上で浮き上がり、棺が出きったら上から中へ降りる
    {
      const e = io(seg(t, T.LIFT1, T.LIFT1_END)), e2 = io(seg(t, T.ENTER, T.ENTER_END)), hov = (.9 + Math.sin(t / 380) * .03) * K;
      rc.position.set(lerp(raw1.x, R1c.x, e2), R1c.y, lerp(lerp(.03, hov, e), zRest - .14 * K, e2));
      rc.rotation.set(-.12 * e * (1 - e2), .08 * Math.sin(t / 500) * e * (1 - e2), 0); rc.scale.setScalar(kc * (1 - .45 * e2));
      rc.visible = t >= 0 && t < T.SHUT_END;
      if (rc.visible) rc.opacity(1);   // opacity() は表示も切り替えるので、見えている間だけ呼ぶ
    }
    // 鎖：背後から弛んだまま巻かれてクロスになり、一気に締まる（締まる瞬間に火花と揺れ）／弾ける
    {
      const w = [0, 1, 2, 3].map(k => io(seg(t, T.WRAP + k * 120 + (k > 1 ? 200 : 0), T.WRAP + 700 + k * 120 + (k > 1 ? 200 : 0)))), moving = w.some(v => v > 0 && v < 1);
      const tight = out(seg(t, T.WRAP_END - 120, T.WRAP_END + 180)), slack = (1 - tight) * .22;
      R1.setChains(t >= T.BURST ? [0, 0, 0, 0] : w, moving ? .012 : 0, slack);
      if (t >= T.WRAP && t < T.WRAP_END) shake = Math.max(shake, .022 * Math.sin(t / 30));
      if (t >= T.WRAP_END && t < T.WRAP_END + 400) shake = Math.max(shake, .1 * Math.pow(1 - seg(t, T.WRAP_END, T.WRAP_END + 400), 2));
      bitsPose(bits1, R1, bt);
      wp(R1, 0, 0, 0, Pn);
      sparks((t - T.SHUT_END) / 1000, .9, V(R1c.x, R1c.y, .06), 46, 2.6, .1, [[1.6, .55, .16], [1.2, .35, .14], [1.6, .55, .16], [1.3, .4, .14]], 700);
      sparks((t - T.WRAP_END) / 1000, .8, V(R1c.x, R1c.y, zRest + .5 * K), 40, 2.2, .09, [[1.5, .5, .18], [1.1, .3, .15], [1.5, .5, .18]], 760);
    }

    /* 手札の魔法使い：フィールドの魔法使いが棺に入ったら、手札で光になって消え、光が棺へ移る。弾ける時に棺の中から出て、マスに降りる */
    {
      const LAND = T.SINK1_END + 30, em = seg(t, T.EMERGE, T.EMERGE_END), tgt = HAND[hi], tv = seg(t, T.HFLY, T.HFLY + 650), fl = io(seg(t, T.HFLY + 450, T.HFLY_END));
      hc.visible = (t >= T.HFLY && t < T.HFLY + 700) || (t >= T.EMERGE && t < T.EMERGE_END);
      if (t < T.EMERGE) {
        if (t >= T.HFLY && t < T.HFLY_END) {
          const r = tgt.el.getBoundingClientRect(); onScreen(r.left + r.width / 2, r.top + Math.min(r.height, innerHeight - r.top) / 2, .35, P0);
          if (hc.visible) { hc.position.set(P0.x, P0.y, P0.z + .5 * K * io(tv)); hc.rotation.order = 'XYZ'; hc.rotation.set(0, 0, 0); hc.scale.setScalar(kc * .8 * (1 + .12 * tv)); hc.opacity(seg(t, T.HFLY, T.HFLY + 250) * (1 - io(seg(tv, .4, 1)))); }
          // 札が光の粒に変わる
          if (tv > 0 && tv < 1) for (let n = 0; n < 34; n++) { const k2 = Math.min(1, tv * 1.15 + H(n + 201) * .1); fine.put(P0.x + (H(n + 202) - .5) * .9 * Wc, P0.y + (H(n + 203) - .5) * 1.3 * Wc, P0.z + .5 * K * io(tv) + (.2 + H(n + 204) * 1.3) * K * k2, (.07 + H(n + 205) * .16) * K, n % 3 ? WHITE : VIO, Math.sin(tv * Math.PI) * .75); }
          // 光が棺へ飛ぶ
          if (fl > 0 && fl < 1) {
            const Q0 = V(P0.x, P0.y, P0.z + .5 * K), Q1_ = V(R1c.x, R1c.y, zRest + .4 * K);
            for (let n = 0; n < 16; n++) { const lag = Math.max(0, fl - n * .03); fine.put(lerp(Q0.x, Q1_.x, lag), lerp(Q0.y, Q1_.y, lag), lerp(Q0.z, Q1_.z, lag) + Math.sin(lag * Math.PI) * 2.8 * K, (n ? .3 - n * .017 : .55) * K, n % 3 ? WHITE : VIO, Math.sin(fl * Math.PI) * (1 - n / 16) * .8); }
          }
        }
        // 棺に届いて、棺の中へしみこむ
        const ta = (t - T.HFLY_END) / 1000;
        if (ta > 0 && ta < 1) { fine.put(R1c.x, R1c.y, zRest + .4 * K, 2.4 * K, VIO, Math.exp(-ta / .3) * .4); sparks(ta, .7, V(R1c.x, R1c.y, zRest + .5 * K), 30, 1.8, .08, [WHITE, VIO, BLUE], 1100); }
      } else if (hc.visible) {
        // 棺の中で仰向けに寝た札が、裏側をこちら（自分側）に向けて起き上がり、起ききると回って表が出る。そのあとマスへ降りる
        const ch = CR * Wc, sc1 = kc * lerp(.62, 1.05, out(seg(t, T.EMERGE, T.EMERGE + 700))), hh = ch * .5 * (sc1 / kc);
        const S = V(R1c.x, R1c.y, zRest + .05 * K), U = V(R1c.x, R1c.y + .15 * ch, zRest + hh + .45 * K), landAt = MAN && sel.s[3] >= 0 ? ZONES[sel.s[3]].at : landAt0, Ee = landAt ? V(landAt.x, landAt.y, .03) : V(raw1.x, R1c.y, .03);
        const A = io(seg(t, T.EMERGE, T.EMERGE + 570)), Cc = io(seg(t, LAND, T.EMERGE_END)), Bs = io(seg(t, LAND, LAND + 560));   // 棺が沈みきるまで宙に浮いたまま、そのあとマスへ   // 起き上がる → 裏を見せたまま少し間 → 回りながらマスへ降りる
        hc.rotation.order = 'ZXY'; hc.rotation.set(t < LAND ? A * Math.PI / 2 : lerp(Math.PI / 2, 0, Cc), 0, Math.PI + Math.PI * Bs);
        if (t < LAND) hc.position.set(lerp(S.x, U.x, A), lerp(S.y, U.y, A), lerp(S.z, U.z, A) + (t > T.EMERGE + 570 ? Math.sin((t - T.EMERGE - 570) / 160) * .04 * K : 0)); else hc.position.set(lerp(U.x, Ee.x, Cc), lerp(U.y, Ee.y, Cc), lerp(U.z, Ee.z, Cc));
        hc.scale.setScalar(sc1 * (1 - .05 * Cc)); hc.opacity(seg(t, T.EMERGE, T.EMERGE + 175));
        // 魔力の光：棺の中から立ちのぼり、札のまわりを紫と淡い金の粒がめぐる
        const mk = Math.sin(Math.min(1, em) * Math.PI);
        for (let n = 0; n < (LIGHT ? 22 : 40); n++) { const f = (H(n + 161) + clock * (.5 + H(n + 162) * .6)) % 1, a2 = H(n + 163) * TAU + f * 5; fine.put(hc.position.x + Math.cos(a2) * (.25 + .5 * H(n + 164)) * Wc * (1 - f * .4), hc.position.y + Math.sin(a2) * .3 * Wc, zRest + f * (hh * 2 + .6 * K), (.06 + H(n + 165) * .11) * K, n % 3 ? VIO : YEL, mk * Math.sin(f * Math.PI) * .75); }
        fine.put(R1c.x, R1c.y, zRest + .3 * K, 2.2 * K, VIO, mk * .22); fine.put(hc.position.x, hc.position.y, hc.position.z, 1.4 * K, [1.2, .7, 2.2], mk * .2);
        // 宙に浮かぶ余韻：かすかな脈を打つ紫と骨色のかさ、ゆるくめぐる粒（棺が沈みきるまで）。降りる時は光の尾を引く
        const af = A * (1 - Cc), pulse = .6 + .4 * Math.sin(t / 310);
        if (af > .01) {
          fine.put(hc.position.x, hc.position.y, hc.position.z, 2.1 * K, [1.0, .3, 1.3], af * pulse * .2); fine.put(hc.position.x, hc.position.y, hc.position.z, 1.1 * K, [1.5, 1.1, .75], af * pulse * .16);
          for (let n = 0; n < (LIGHT ? 10 : 18); n++) { const a2 = H(n + 881) * TAU + clock * (.7 + .5 * H(n + 882)), rr = (.45 + .5 * H(n + 883)) * Wc; fine.put(hc.position.x + Math.cos(a2) * rr, hc.position.y + Math.sin(a2) * rr * .35, hc.position.z + (H(n + 884) - .5) * hh * 2.2, (.05 + H(n + 885) * .06) * K, n % 3 ? VIO : BONE, af * .7 * (.5 + .5 * Math.sin(clock * 3 + n))); }
        }
        // 軌跡：棺から宙へ、宙から着地まで、通った跡に光と煙の尾が残る（骨色の芯→紫→暗赤、出だしと着地の前で強く）
        {
          const pw = 1 + 1.2 * Math.exp(-(t - T.EMERGE) / 260) * (t >= T.EMERGE ? 1 : 0), N2 = LIGHT ? 18 : 28, p0 = hc.position;
          for (let n = 1; n < N2; n++) {
            const tau = t - n * 58; if (tau < T.EMERGE) break;
            const A_ = io(seg(tau, T.EMERGE, T.EMERGE + 570)), C_ = io(seg(tau, LAND, T.EMERGE_END));
            let px, py, pz; if (tau < LAND) { px = lerp(S.x, U.x, A_); py = lerp(S.y, U.y, A_); pz = lerp(S.z, U.z, A_); } else { px = lerp(U.x, Ee.x, C_); py = lerp(U.y, Ee.y, C_); pz = lerp(U.z, Ee.z, C_); }
            const mv = Math.min(1, Math.hypot(px - p0.x, py - p0.y, pz - p0.z) / (.6 * K)); if (mv < .04) continue;
            const f = n / N2, wob = Math.sin(n * 1.7 + clock * 5) * .06 * Wc * f;
            fine.put(px + wob, py, pz, (.34 + .025 * n) * K, f < .22 ? [2.3, 1.8, 1.2] : (f < .6 ? [1.3, .35, 1.2] : DKR), mv * (1 - f) * (1 - f) * 1.5 * pw);
            if (n % 2 === 0) dust.put(px + wob * 1.5, py, pz, (.5 + .04 * n) * K, [.09, .01, .03], mv * (1 - f) * .5);
          }
        }
        if (t > T.EMERGE_END - 120 && t < T.EMERGE_END) shake = Math.max(shake, .06);
      }
    }

    /* 光の漏れ：棺のすき間から、筋（粒の連なり）と粒。弾ける時に一気に */
    {
      const seam = R1.holder.visible && leakK > .01; if (!seam) LS.m.visible = false;
      leakL.intensity = seam ? leakK * 6 * (.8 + .2 * Math.sin(t / 37)) : 0; wp(R1, 0, 0, .6, leakL.position); leakL.position.y -= .4 * K;
      if (seam) {
        // 体積のある光の束（隙間の線から溢れる）：視線に沿って濃さを積む光。時間とともに強まる
        { const lk = leakK * (t >= T.BURST ? 1 : .6 + .4 * seg(t, T.LEAK, T.BURST - 120)); wp(R1, 0, 0, .34, Vp); LS.m.visible = lk > .01; LS.u.k.value = lk * 1.15; LS.u.time.value = clock; LS.u.s0.value.copy(Vp);
          LS.u.bmin.value.set(Vp.x - 2.4 * K, Vp.y - 2.4 * K, 0); LS.u.bmax.value.set(Vp.x + 2.4 * K, Vp.y + 2.4 * K, 3.6 * K); LS.m.position.set(Vp.x, Vp.y, 1.8 * K); LS.m.scale.set(4.8 * K, 4.8 * K, 3.6 * K); }
        // ふわっとした大きな光の粒（奥行きをもって、ゆっくり立ちのぼる）
        for (let n = 0, nn = LIGHT ? 10 : 18; n < nn; n++) { const f = (H(n + 12) + clock * (.16 + H(n + 13) * .14)) % 1, side = n % 2 ? 1 : -1; wp(R1, side * (.1 + H(n + 14) * .9) * (.4 + f), lerp(-1, 1, H(n + 11)), .34 + f * 1.8, Vp); fine.put(Vp.x, Vp.y, Vp.z, (.3 + H(n + 15) * .4) * K, [2.2, 1.8, 1.0], leakK * Math.sin(f * Math.PI) * .12); }
        wp(R1, 0, 0, .34, Vp); fine.put(Vp.x, Vp.y, Vp.z, 2.6 * K, [2.0, 1.7, 1.0], leakK * .09); fine.put(Vp.x, Vp.y, Vp.z + .3 * K, 1.1 * K, [2.4, 2.1, 1.4], leakK * .09);
        // 紫の闇：すき間から重く立ちのぼる
        for (let n = 0; n < (LIGHT ? 16 : 28); n++) { const f = (H(n + 141) + clock * (.25 + H(n + 142) * .3)) % 1, sd = n % 2 ? 1 : -1; wp(R1, sd * f * 1.1 * (.4 + H(n + 143)), lerp(-1, 1, H(n + 144)), .3 + f * 1.3, Vp); dust.put(Vp.x, Vp.y, Vp.z, (.8 + H(n + 145) * 1.1) * K, [.1, .005, .015], Math.min(1, leakK * 1.3) * Math.sin(f * Math.PI) * .4); }
      }
      // 土ぼこり：棺が地面から出る時・閉まる時・沈む時（暗い赤・紺の重いもや）
      const dustK = Math.max(t >= T.SHUT_END ? Math.exp(-(t - T.SHUT_END) / 320) : 0, seg(t, T.SINK1, T.SINK1 + 300) * (1 - seg(t, T.SINK1 + 300, T.SINK1_END)));
      if (dustK > .01) for (let n = 0; n < 60; n++) { const a = H(n + 21) * TAU, r = (.5 + H(n + 22) * 1.2) * K * (1 + (1 - dustK) * .5); dust.put(R1c.x + Math.cos(a) * r, R1c.y + Math.sin(a) * r * .8, .05 + H(n + 23) * .5 * K + (1 - dustK) * .3, (.22 + H(n + 24) * .34) * K, n % 3 ? DRED : DBLUE, dustK * .55 * (.4 + .6 * H(n + 25))); }
      // 12-11 先輩：爆発に見えないよう、放射する筋・火花・衝撃の殻はやめた（光と闇が棺から漏れ出し、最後に開く）
      // 開く瞬間：光の柱（弱め）と、じわっと溢れる闇
      if (bt >= 0 && bt < 1.4) {
        const ck = Math.exp(-bt / .75), cu = out(Math.min(1, bt / .5));
        for (let n = 0; n < (LIGHT ? 26 : 48); n++) { const a = H(n + 191) * TAU, r = (.4 + 1.8 * cu) * K * (.3 + H(n + 192)), zz = (H(n + 193) * 2.4 * cu + .1) * K; dust.put(R1c.x + Math.cos(a) * r, R1c.y + Math.sin(a) * r * .8, zRest + zz, (.8 + H(n + 194) * 1.1) * K, n % 2 ? [.1, .006, .014] : [.05, .004, .01], ck * .55); }
        if (bt > .1 && bt < 1.2) shake = Math.max(shake, .03 * (1 - bt / 1.2) * (.7 + .3 * Math.sin(t / 25)));
      }
      if (bt >= 0 && bt < 1.9) {   // 開いた瞬間の強い光（くすんだ骨色の芯と紫のかさ）と、立ちのぼる闇と火の粉
        const pk = Math.exp(-bt / .45) * .45, hl = Math.exp(-bt / .7) * .6;
        for (let n = 0; n < 7; n++) fine.put(R1c.x + (H(n + 861) - .5) * .3 * K, R1c.y + (H(n + 862) - .5) * .3 * K, zRest + n * .36 * K * (1 + bt), (1.2 - n * .08) * K, [2.0, 1.5, 1.0], pk * .4);
        fine.put(R1c.x, R1c.y, zRest + .5 * K, 5 * K, VIO, hl * .34); fine.put(R1c.x, R1c.y, zRest + 1.4 * K, 3.4 * K, [1.4, .3, .9], hl * .26);
        for (let n = 0; n < (LIGHT ? 8 : 14); n++) { const f = bt * (.55 + H(n + 871) * .7), a = H(n + 872) * TAU, r = (.3 + H(n + 873) * 1.4) * K; fine.put(R1c.x + Math.cos(a) * r * (1 + f * .6), R1c.y + Math.sin(a) * r * .8 * (1 + f * .6), zRest + (.4 + f * 5.2) * K, (.06 + H(n + 874) * .1) * K, [2.4, 2.0, 1.3], Math.max(0, 1 - bt / 1.9) * .4); }
      }
      if (t >= T.BURST && t < T.BURST + 260) shake = Math.max(shake, .05 * Math.pow(1 - seg(t, T.BURST, T.BURST + 260), 1.4));
      if (t >= T.BURST + 260 && t < T.BURST + 800) shake = Math.max(shake, .02 * (1 - seg(t, T.BURST + 260, T.BURST + 800)));
      if (t >= T.BURST - 1100 && t < T.BURST) shake = Math.max(shake, .045 * seg(t, T.BURST - 1100, T.BURST) * (.7 + .3 * Math.sin(t / 23)));
      { const lt2 = (t - T.EMERGE_END) / 1000; if (lt2 > 0 && lt2 < 1) { fine.put(raw1.x, R1c.y, .12 * K, 2.2 * K, [2.0, 1.5, 1.0], Math.exp(-lt2 / .16) * .5); sparks(lt2, 1, V(raw1.x, R1c.y, .08 * K), LIGHT ? 40 : 70, 2.4, .08, [BONE, VIO, EMB, [1.6, .5, 1.1]], 1900); } }
      // 衝撃の殻（立体の半球）
      const sh = (t - T.SHUT_END) / 520, bs = (t - T.BURST) / 900;
      const s2 = (t - T.SHUT2_END) / 520;
      if (sh > 0 && sh < 1) domeA.show(R1c.x, R1c.y, 0, K * lerp(.7, 3.4, out(sh)), (1 - sh) * (1 - sh) * .5, BONE, clock);
      else if (s2 > 0 && s2 < 1 && !noFoe) domeA.show(R2c.x, R2c.y, 0, K * lerp(.7, 3.4, out(s2)), (1 - s2) * (1 - s2) * .6, [.8, 1.1, 2.6], clock);
      else domeA.show(0, 0, 0, 0, 0, WHITE, 0);
      domeC.show(0, 0, 0, 0, 0, WHITE, 0);
      const lt = (t - T.EMERGE_END) / 650; if (lt > 0 && lt < 1) domeA.show(raw1.x, R1c.y, 0, K * lerp(.4, 3, out(lt)), (1 - lt) * (1 - lt) * .45, [1.3, .8, .6], clock);
      if (t < T.SHATTER) domeB.show(0, 0, 0, 0, 0, WHITE, 0);
    }

    /* ========== 棺2：相手のモンスターを引きずり込む ========== */
    if (!noFoe) {
      const up = io(seg(t, T.RISE2, T.RISE2_END)), sh2 = inn(seg(t, T.SHUT2, T.SHUT2_END)), glass = 0, burn = Math.pow(seg(t, T.SHATTER - 2300, T.SHATTER), 1.0) * (1 - seg(t, T.SHATTER, T.SHATTER + 700)) * (.9 + .1 * Math.sin(clock * 19)), sunk = 0, broke = t >= T.SHATTER, gone = broke;
      R2.holder.visible = t >= T.RISE2 - 20 && !gone;
      const riftOp2 = io(seg(t, T.RISE2 - 100, T.RISE2 + 400)) * (1 - io(seg(t, T.RISE2_END + 50, T.RISE2_END + 520))), slide2 = 1 - io(seg(t, T.RISE2 + 250, T.RISE2_END));
      riftFx(RG1, domeW[0], domeW[1], R1c, 0, slide1, clock, 0); riftFx(RG2, domeW[2], domeW[3], R2c, 0, slide2, clock, 0);
      // 静けさ → 小刻みな震え → 大きな揺れ → 一瞬の静止 → 突然の激しい揺れ（そのあと沈む）
      const SX = T.SHATTER, W0 = T.WRAP2_END;
      const trem = t < SX - 60 ? (.28 * seg(t, W0 + 900, SX - 1000) + 1.2 * Math.pow(seg(t, SX - 1000, SX - 320), 1.5)) * (t >= SX - 320 ? .06 : 1) : 2.8 * (1 - seg(t, SX - 60, SX + 450));
      R2.holder.position.set(R2c.x + (trem ? Math.sin(t / 21) * trem * Wc * .035 : 0), R2c.y, zRest - slide2 * DEPTH - sunk * (zRest - zHide + .1 * K) + (t >= T.SHUT2_END && t < T.SHUT2_END + 260 ? Math.sin(seg(t, T.SHUT2_END, T.SHUT2_END + 260) * Math.PI) * .06 * K : 0));
      R2.holder.rotation.set(0, 0, trem ? Math.sin(t / 29) * trem * .05 : 0);
      R2.doors.forEach(d => { d.pivot.rotation.y = d.s * lerp(2.05, 0, sh2); });
      R2.velvet.emissive.setRGB(.2 + .5 * phase2 * (1 - sh2), .02, .1 + .5 * phase2 * (1 - sh2)); R2.velvet.emissiveIntensity = 1 + 1.2 * phase2;
      // 破壊：割れずに、鎖ごと棺が地面の中へ沈む
      // ガラスになる（暗い木と鉄 → 透きとおった白青）
      for (const [m, b] of base2) { if (m === R2.steel || m === R2.velvet || m === R2.gemR || m === R2.gemB) continue; if (burn > .001) { m.emissive.setRGB(.55 * burn, 0, .035 * burn); m.emissiveIntensity = Math.max(b.ei, burn * 1.7); m.color.copy(b.c).lerp(gcol, burn * .4); } else { m.emissive.copy(b.e); m.emissiveIntensity = b.ei; m.color.copy(b.c); } }
      glaze.show(R2c.x, R2c.y, zRest, K * 1.5, burn * .45, [.8, 0, .05], clock); if (glaze.m.visible) glaze.m.scale.set(K * .95, K * 1.45, K * .7);
      // 棺と中の札が、ワインレッドの立体の炎・火の粉・熱の煙で燃える（炎が最も強くなったところで砕ける）
      if (burn > .02) {
        // 根もとから広がる炎の海
        for (let n = 0; n < (LIGHT ? 36 : 70); n++) { const f = (H(n + 933) + clock * (1.3 + H(n + 934) * 1.1)) % 1, sw = Math.sin(clock * 9 + n * 1.9) * .2 * K * f, a = H(n + 931) * TAU, rr = (.25 + .85 * H(n + 932)) * K; fine.put(R2c.x + Math.cos(a) * rr * 1.1 + sw, R2c.y + Math.sin(a) * rr * .9, (.1 + f * 2.8) * K, (.7 - f * .4) * K * (.8 + .5 * H(n + 935)), f < .3 ? [1.15, 0, .03] : f < .65 ? [.75, 0, .025] : [.35, 0, .02], burn * (1 - f) * 1.7); }
        // 高く伸びる炎の舌
        for (let n = 0; n < (LIGHT ? 14 : 26); n++) { const f = (H(n + 971) + clock * (1.6 + H(n + 972))) % 1, sw = Math.sin(clock * 11 + n * 2.3) * .32 * K * f; fine.put(R2c.x + (H(n + 973) - .5) * 1.3 * K + sw, R2c.y + (H(n + 974) - .5) * 1.3 * K, (.8 + f * 3.9) * K, (.55 - f * .35) * K, f < .4 ? [1.3, 0, .04] : [.65, 0, .03], burn * (1 - f) * 1.5); }
        for (let n = 0; n < (LIGHT ? 12 : 22); n++) { const f = (H(n + 941) + clock * .45) % 1; dust.put(R2c.x + (H(n + 942) - .5) * 1.8 * K + Math.sin(clock * 2 + n) * .3 * K * f, R2c.y + (H(n + 943) - .5) * 1.8 * K, (1.2 + f * 3.2) * K, (.7 + f * .9) * K, [.09, .004, .04], burn * (1 - f) * .65); }
        for (let n = 0; n < (LIGHT ? 22 : 44); n++) { const f = (H(n + 951) + clock * (.7 + H(n + 952) * .8)) % 1; fine.put(R2c.x + (H(n + 953) - .5) * 2.2 * K + Math.sin(clock * 6 + n) * .25 * K, R2c.y + (H(n + 954) - .5) * 2.2 * K, (.3 + f * 4.6) * K, (.05 + .05 * H(n + 955)) * K, [1.7, .05, .1], burn * (1 - f) * .95); }
        fine.put(R2c.x, R2c.y, 1.0 * K, 3.8 * K, [.9, 0, .06], burn * .22);
      }
      // 相手の札：地面から立ち上がり、鎖で棺へ引きずり込まれる
      const e = io(seg(t, T.LIFT2, T.LIFT2_END)), pl = io(seg(t, T.PULL + 250, T.PULL_END));
      FOE.forEach((G, k) => { foeCards[k].visible = false; });
      fc.visible = t >= T.LIFT2 && t < T.SHUT2_END && !broke;
      const hov2 = (.9 + Math.sin(t / 380) * .03) * K, fz = lerp(lerp(.03, hov2, e), zRest - .14 * K, pl), fx = lerp(raw2.x, R2c.x, pl);
      if (fc.visible) { fc.position.set(fx, R2c.y, fz); fc.rotation.set(-.12 * e * (1 - pl), .08 * Math.sin(t / 500) * e * (1 - pl), 0); fc.scale.setScalar(kc * (1 - .45 * pl)); fc.opacity(1); }
      // 引きずる鎖：棺の中から札へ伸び、札を引き込む
      { const head = out(seg(t, T.PULL, T.PULL + 260)), tail = seg(t, T.PULL_END - 50, T.PULL_END + 120); R2.setPull(V(0, 0, -.2), V(R2.sgn * (fx - R2c.x) / K, 0, (fz - R2.holder.position.z) / K), t >= T.PULL && t < T.PULL_END + 120 ? head * (1 - tail) : 0, .2 * (1 - pl)); }
      if (t >= T.SHUT2_END && t < T.SHUT2_END + 520) shake = Math.max(shake, .17 * Math.pow(1 - seg(t, T.SHUT2_END, T.SHUT2_END + 520), 2) * (.7 + .3 * Math.sin(t / 29)));
      if (phase2 > .02 && t >= T.PULL && t < T.PULL_END + 300) shake = Math.max(shake, .045 * seg(t, T.PULL, T.PULL + 300) * (.7 + .3 * Math.sin(t / 31)));
      const w = [0, 1, 2, 3].map(k => io(seg(t, T.WRAP2 + k * 100 + (k > 1 ? 150 : 0), T.WRAP2 + 550 + k * 100 + (k > 1 ? 150 : 0)))), moving = w.some(v => v > 0 && v < 1);
      const tight2 = out(seg(t, T.WRAP2_END - 100, T.WRAP2_END + 160));
      R2.setChains(gone ? [0, 0, 0, 0] : w, moving ? .012 : (t > W0 && t < SX + 450 ? .003 + trem * .0045 : 0), (1 - tight2) * .22);
      if (t >= T.WRAP2_END && t < T.WRAP2_END + 360) shake = Math.max(shake, .08 * Math.pow(1 - seg(t, T.WRAP2_END, T.WRAP2_END + 360), 2));
      sparks((t - T.SHUT2_END) / 1000, .9, V(R2c.x, R2c.y, .06), 46, 2.6, .1, [BLUE, WHITE, RED, VIO], 900);
      sparks((t - T.WRAP2_END) / 1000, .8, V(R2c.x, R2c.y, zRest + .5 * K), 36, 2.2, .09, [WHITE, [1.6, 1.8, 2.8]], 960);
      // 鎖が軋む：間をあけて、錆びた小さな火花
      [W0 + 700, W0 + 1500, W0 + 2100, SX - 800, SX - 450].forEach((at, k) => sparks((t - at) / 1000, .45, V(R2c.x + (k % 2 ? .5 : -.5) * K, R2c.y, zRest + .35 * K), 9, .9, .05, [EMB, DKR, BONE], 1100 + k * 40, .5));
      // 割れる：棺の破片（ガラス）・相手の札の破片・鎖の輪
      FOE.length && cardShards.forEach((sh, i) => {
        const vis = broke && st_ < 2.3; sh.m.visible = vis; if (!vis) return;
        topMat.map = faceTex.get(fi) || faceOf(fi); underMat.map = back;
        const sw = Wc * .62, d = Math.hypot(sh.cx, sh.cy / CR) + .1;
        Vp.set(R2c.x + sh.cx * sw, R2c.y + sh.cy * sw, zRest - .14 * K);
        Vv.set((sh.cx / d) * (2 + H(i + 41) * 3) * K + (H(i + 42) - .5) * K, -(1 + H(i + 43) * 2.2) * K, (1.5 + H(i + 44) * 4) * K);
        fall(Vp, Vv, 9 * K, st_, .34, Pm);
        sh.m.position.copy(Pm); E.set(st_ * (H(i + 45) - .5) * 16, st_ * (H(i + 46) - .5) * 14, st_ * (H(i + 47) - .5) * 16); sh.m.quaternion.setFromEuler(E);
        sh.m.scale.setScalar(sw * (1 - seg(st_, 1.6, 2.2)));
        edgeMat.emissiveIntensity = Math.exp(-st_ / .5) * 2;
      });
      coffinShards.forEach((sh, i) => {
        const vis = broke && st_ < 2.3; sh.m.visible = vis; if (!vis) return;
        wp(R2, sh.cx, sh.cy, .1, Vp);
        Vv.set(R2.sgn * sh.cx * (1.5 + H(i + 51) * 1.4) * K, R2.sgn * sh.cy * (.8 + H(i + 52)) * K - .3 * K, (.9 + H(i + 53) * 3.6) * K);
        fall(Vp, Vv, 9 * K, st_, .3, Pm);
        sh.m.position.copy(Pm); E.set(st_ * (H(i + 54) - .5) * 14, st_ * (H(i + 55) - .5) * 12, st_ * (H(i + 56) - .5) * 14); sh.m.quaternion.setFromEuler(E);
        sh.m.scale.setScalar(K * (1 - seg(st_, 1.7, 2.3)));
        // 割れ口が光を反射してきらめく
        if (st_ > 0 && st_ < 1.8 && i % 2 === 0) fine.put(Pm.x, Pm.y, Pm.z, (.12 + .1 * H(i)) * K, WHITE, Math.max(0, Math.sin(st_ * 26 + i * 3)) * (1 - st_ / 1.8) * .55);
      });
      glassMat.opacity = .8 * (1 - seg(st_, 1.7, 2.3)); glassMat.emissiveIntensity = .4 + Math.exp(-st_ / .4) * 1.5;
      bits2.visible = false;   // 12-11 先輩：鎖の輪は飛び散らず、棺と一緒に砕ける
      if (t >= T.SHATTER) shake = Math.max(shake, .42 * Math.pow(1 - seg(t, T.SHATTER, T.SHATTER + 700), 1.6));
      if (t >= T.SHATTER - 400 && t < T.SHATTER) shake = Math.max(shake, .06 * seg(t, T.SHATTER - 400, T.SHATTER));
      if (st_ >= 0 && st_ < 1.2) {
        // 砕ける瞬間：骨色と暗赤の大きな光の粒と、ガラスの粉（筋は使わない）
        fine.put(R2c.x, R2c.y, zRest + .4 * K, 3.4 * K, [2.0, 1.7, 1.3], Math.exp(-st_ / .2) * .5); fine.put(R2c.x, R2c.y, zRest + .6 * K, 4.6 * K, [.9, 0, .05], Math.exp(-st_ / .45) * .35);
        sparks(st_, 1.2, V(R2c.x, R2c.y, zRest + .3 * K), LIGHT ? 120 : 220, 5, .09, [WHITE, [1.4, 2, 3], [2.8, 2.6, 3], [.9, 0, .05], DKR], 1000);
        domeB.show(R2c.x, R2c.y, 0, K * lerp(.9, 7.5, out(Math.min(1, st_ / .9))), st_ < .9 ? (1 - st_ / .9) * (1 - st_ / .9) * .6 : 0, [1.2, 1.5, 2.6], clock);
      }
      // 墓地へ：割れたあと、相手の墓地が増える（札は光の粒で届く）
      if (t >= T.SHATTER + 700) { const g = gyAt[1], k = Math.min(1, (t - T.SHATTER - 700) / 900); for (let n = 0; n < 6; n++) { const f = Math.max(0, k - n * .06); fine.put(lerp(R2c.x, g.x, io(f)), lerp(R2c.y, g.y, io(f)), .3 + Math.sin(f * Math.PI) * 1.3, .22 * K, [.6, 1.6, 2.6], Math.sin(f * Math.PI) * .6 * (k < 1 ? 1 : 0)); } }
    }
    // 棺2が出る時の土ぼこり・足もとの赤青の予兆
    {
      const R2c_ = R2c, pre = 0;
      if (pre > .01) for (let n = 0; n < 24; n++) { const f = (H(n + 71) + clock * .5) % 1, a = H(n + 72) * TAU; fine.put(R2c_.x + Math.cos(a) * (.4 + f) * K, R2c_.y + Math.sin(a) * (.4 + f) * K * .7, .1 + f * 1.4 * K, (.07 + H(n + 73) * .07) * K, n % 2 ? RED : BLUE, pre * (1 - f) * .6); }
      const dk2 = noFoe ? 0 : Math.max(0, t >= T.SHUT2_END ? Math.exp(-(t - T.SHUT2_END) / 320) : 0) * (t < T.SHATTER ? 1 : 0);
      if (dk2 > .01) for (let n = 0; n < 50; n++) { const a = H(n + 121) * TAU, r = (.5 + H(n + 122) * 1.2) * K * (1 + (1 - dk2) * .5); dust.put(R2c_.x + Math.cos(a) * r, R2c_.y + Math.sin(a) * r * .8, .05 + H(n + 123) * .5 * K, (.22 + H(n + 124) * .34) * K, n % 3 ? DRED : DBLUE, dk2 * .55 * (.4 + .6 * H(n + 125))); }
    }
    fine.end(); dust.end();

    /* 棺の周りを照らす赤と青の光（金の面が赤と青に染まる）。2つの棺の真ん中から */
    {
      const on = seg(t, T.RISE1 - 200, T.RISE1 + 300) * (1 - seg(t, T.SINK1, T.SINK1_END)) * (t < T.SHATTER ? 1 : .6), mx = (R1c.x + R2c.x) / 2, my = (R1c.y + R2c.y) / 2;
      lampR.intensity = on * .75; lampB.intensity = on * .5; lampR.distance = lampB.distance = 14; lampR.position.set(mx - 2.4 * K, my - 1.6 * K, 2.4 * K); lampB.position.set(mx + 2.4 * K, my - 1.6 * K, 2.4 * K);
    }

    /* 墓地の枚数：リリースされた魔法使い（棺が沈む時）・破壊された相手（割れた後）・発動した札（終わり） */
    {
      const own = (t >= T.SINK1_END ? 1 : 0) + (!STAY() && t >= T.CASTGO_END - 20 ? 1 : 0), opp = t >= T.SHATTER + 1500 ? 1 : 0;
      [own, opp].forEach((add, o) => { const n = C.counts[o]; if (n) { const s = String(C.base[o] + add); if (n.textContent !== s) n.textContent = s; } });
    }

    if (MAN && !doneSent && step() < 0) { doneSent = true; C.onDone?.({ rel: sel.s[0], hand: sel.s[1], zone: sel.s[3], foe: noFoe ? null : sel.s[2] }); }
    drawPanel(t);
    st.render(shake);
  };

  st.render(0);
  const flashAt = [T.BURST, T.SHATTER];
  return {
    end: T.END - SK, hold: SK ? 0 : HOLD, layout: (W_, H_, buf) => { st.layout(W_, H_, buf); measured = null; }, draw,
    low: lows,
    light: t0 => { const t = t0 + SK, dim = io(seg(t0, 0, SK ? 500 : 700)) * (1 - io(seg(t, T.END - 1000, T.END - 150))), pick = seg(t, HOLD - 600, HOLD) * (1 - seg(t, HOLD, HOLD + 300)), p2 = seg(t, T.RISE2 - 200, T.RISE2_END) * (1 - seg(t, T.SHATTER, T.SHATTER + 500)); let hit = 0; for (const f of flashAt) if (t >= f) hit += Math.exp(-(t - f) / 160) * .4; if (t >= T.SHUT_END) hit += Math.exp(-(t - T.SHUT_END) / 110) * .12; return 1 - dim * (.9 - .3 * pick + .06 * p2) + hit; },
    chosen: () => step() < 0,
    times: { HOLD, ...T },
    listen(f) { onUi = f; },
    reset() { Object.assign(sel, newSel()); doneSent = false; applyPre(); raiseHand(false); clearGlow(); C.land(false, 0, 0); },
    close() { removeEventListener('pointerdown', onPress3d, true); REL.forEach(G => { G.el.style.display = ''; }); FOE.forEach(G => { G.el.style.visibility = ''; }); HAND.forEach(G => { G.el.style.visibility = ''; G.el.style.opacity = ''; }); ui.box.style.display = 'none'; sel.pre = -1; applyPre(); raiseHand(false); clearGlow(); C.land(false, 0, 0); },
    warm: [300, 900, HOLD, T.LIFT1 + 400, T.RISE1 + 400, T.ENTER + 200, T.SHUT_END + 50, T.WRAP + 500, T.LEAK + 600, T.BURST + 80, T.EMERGE + 500, T.RISE2 + 400, T.PULL + 400, T.SHATTER + 80, T.SHATTER + 700, T.CASTGO + 400],
    cues: [], breaks: [], arrive: [],
  };
}
