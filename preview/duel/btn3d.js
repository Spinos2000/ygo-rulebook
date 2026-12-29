// 画面下の楕円ボタン（案A）のホログラム磨き版を、対戦（試作版）につなぐ描画部品（12-20）。もと：lab/lab-btn3d2.js（演出のデモ）→ 対戦の btn3d.js に写した物。
// 押す・長押し・YES/NO・押せないは、上に透明で残した DOM のボタン（app.js の #ovBar）が受け持ち、ここはその状態を毎コマ読んで描く。形・動き・押せる所は前の btn3d.js のまま。
// 素材の割り当て（docs/3d-rules.md）
//  メイン背景＝ボタンの下の暗い台（暗い楕円の床・床の細い線・輪と目盛り）
//  背景エフェクト＝台のまわりをゆっくり昇る光の細かい粒（立体の空間を上へ流れる）
//  メインオブジェクト＝丸と左右のボタンの形（今のまま）
//  メインオブジェクトエフェクト＝面を流れる走査線・縁を走る光の粒・ときどき起きる小さなゆらぎ（横ずれ）・縁の光を奥行きに何層も重ね、左右に色のにじみ
//  サブオブジェクト＝字（太いまま。光は字の外側だけ。内側は単色）
//  メインエフェクト＝押した時：ばねで少し沈んでから戻る、面を光の波が広がる、輪が2重に広がる
// 光源・環境マップ・後処理なし（加算の板と点だけ）。iPhoneで重くしない。
import * as THREE from './three.module.min.js'; // 版の印（?v=）は付けない（scripts/build.mjs が除く）：付くと別の URL＝THREE が2つ読まれる
// 3Dの面が同じコマに重なって0.3秒止まらないよう、そのコマですでに40ms以上使っていたら、この面の描きは次のコマへ回す（連続では回さない・残り表7・8番）
const gate3d = (key, now) => { const g = (globalThis.__fx3dGate ||= { now: -1, ms: 0, skip: {} }); if (g.now !== now) { g.now = now; g.ms = 0; } if (g.ms > 40 && !g.skip[key]) { g.skip[key] = 1; return false; } g.skip[key] = 0; return true; };
const spent3d = (now, ms) => { const g = globalThis.__fx3dGate; if (g && g.now === now) g.ms += ms; };

const A = 172, B = 43, R = 52;          // 楕円の半幅・半高（縦:横＝1:4）、正円の半径（px）

export async function mountBtn3d(ov) {
  try { await document.fonts.load('700 22px Oswald'); await document.fonts.load('700 12px "Zen Kaku Gothic New"'); } catch {}
const TILT = 26 * Math.PI / 180;        // 卓のふだんの角度
const FONT = '700 {S}px Oswald, "Arial Narrow", "Helvetica Neue", Arial, sans-serif';

const cv = document.createElement('canvas'); cv.id = 'ovCv3d'; cv.setAttribute('aria-hidden', 'true'); ov.insertBefore(cv, ov.firstChild);
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.debug.checkShaderErrors = false; // 誤りの確認の問い合わせは、裏で作っているシェーダーが終わるまで画面を待たせる（残り表23）
renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(24, 1, 10, 4000);
const root = new THREE.Group(); root.rotation.x = -TILT; scene.add(root);   // 盤面と同じ角度で寝かせる

/* ---- 光の板の共通：加算、色・濃さ・破線の回転・ちらつき ---- */
const CY = new THREE.Color(0x58d4ff), OR = new THREE.Color(0xff9a3c), RD = new THREE.Color(0xff5a4a), WH = new THREE.Color(0xdff6ff);
const mats = { body: [], orb: [], all: [] };
const T0 = { value: 0 }, FL = { value: 1 }, GL = { value: 0 }, GY = { value: 0 };
const VS = 'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }';
function holo(frag, u, group) {
  const decl = u.__decl || ''; u = Object.assign({}, u); delete u.__decl;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: VS,
    uniforms: Object.assign({ t: T0, fl: FL, gl: GL, gy: GY, gain: { value: 1 }, col: { value: CY.clone() }, ab: { value: new THREE.Vector2(A, B) } }, u),
    fragmentShader: 'uniform float t, fl, gain, gl, gy; uniform vec3 col; uniform vec2 ab; varying vec2 v;\n' + decl + '\nvoid main(){ ' + frag + ' }' });
  mats.all.push(m); if (Array.isArray(group)) group.push(m); else if (group) mats[group].push(m); return m;
}
const ell = (a, b, n = 120) => { const p = []; for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2; p.push(new THREE.Vector2(Math.cos(t) * a, Math.sin(t) * b)); } return p; };
const ringGeo = (a, b, w) => { const s = new THREE.Shape(ell(a, b)); s.holes.push(new THREE.Path(ell(a - w, b - w * b / a).reverse())); return new THREE.ShapeGeometry(s, 8); };
const add = (parent, geo, mat, z, order = 1) => { const m = new THREE.Mesh(geo, mat); m.position.z = z; m.renderOrder = order; parent.add(m); return m; };

// 光の輪（細い線）。dash＝1周の破線の数、sp＝回る速さ
const RING_FRAG = `float ang = atan(v.y / ab.y, v.x / ab.x); float k = dashN > 0. ? smoothstep(.18,.3,abs(fract(ang / 6.2832 * dashN + t * sp) - .5)) : 1.0;
  float a0 = al * k * fl * gain; gl_FragColor = vec4(col * a0, a0);`;
const ring = (parent, a, b, w, z, al, o = {}, group = 'body') => {
  const m = holo(RING_FRAG, { al: { value: al }, dashN: { value: o.dash || 0 }, sp: { value: o.sp || 0 }, ab: { value: new THREE.Vector2(a, b) }, col: { value: (o.col || CY).clone() }, __decl: 'uniform float al, dashN, sp;' }, group);
  return add(parent, ringGeo(a, b, w), m, z, 2);
};

/* ===== 楕円：光の層を奥行きに重ねる ===== */
const body = new THREE.Group(); root.add(body);
// ---- 独立したボタン（楕円を切り分けた形。それぞれに光の縁・面があり、すき間がある） ----
const V = (x, y) => new THREE.Vector2(x, y);
const RC = R + 13, EA = A - 2, EB = B - 2, GAP = 8;     // 丸とのすき間の円の半径、ボタン外形の楕円（外側の目盛りの内側）
const arc = (f, t0, t1, n) => { const o = []; for (let i = 0; i <= n; i++) o.push(f(t0 + (t1 - t0) * i / n)); return o; };
function sidePoly(side) {                                    // 楕円から、丸のまわりのすき間を引いた、左右どちらかの形
  const x0 = Math.sqrt((RC * RC / (EB * EB) - 1) / (1 / (EB * EB) - 1 / (EA * EA))), y0 = Math.sqrt(RC * RC - x0 * x0);
  const th = Math.atan2(y0 / EB, x0 / EA), ph = Math.atan2(y0, x0);
  const e = arc(t => V(Math.cos(t) * EA, Math.sin(t) * EB), Math.PI - th, Math.PI + th, 40), c = arc(t => V(Math.cos(t) * RC, Math.sin(t) * RC), Math.PI + ph, Math.PI - ph, 24);
  const left = e.concat(c); return side < 0 ? left : left.map(q => V(-q.x, q.y)).reverse();
}
function clip(poly, a, b, c) {                               // a*x+b*y>=c の側だけ残す
  const out = []; for (let i = 0; i < poly.length; i++) { const P = poly[i], Q = poly[(i + 1) % poly.length], dp = a * P.x + b * P.y - c, dq = a * Q.x + b * Q.y - c;
    if (dp >= 0) out.push(P); if ((dp >= 0) !== (dq >= 0)) { const k = dp / (dp - dq); out.push(V(P.x + (Q.x - P.x) * k, P.y + (Q.y - P.y) * k)); } } return out;
}
const cen = (poly) => { let x = 0, y = 0; for (const q of poly) { x += q.x; y += q.y; } return V(x / poly.length, y / poly.length); };
const scaleP = (poly, c, k) => poly.map(q => V(c.x + (q.x - c.x) * k, c.y + (q.y - c.y) * k));
function outlineGeo(poly, w) {
  const pos = []; for (let i = 0; i < poly.length; i++) { const P = poly[i], Q = poly[(i + 1) % poly.length], dx = Q.x - P.x, dy = Q.y - P.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l * w / 2, ny = dx / l * w / 2;
    pos.push(P.x - nx, P.y - ny, 0, P.x + nx, P.y + ny, 0, Q.x + nx, Q.y + ny, 0, P.x - nx, P.y - ny, 0, Q.x + nx, Q.y + ny, 0, Q.x - nx, Q.y - ny, 0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g;
}
const LINE = 'float a0 = al * fl * gain; gl_FragColor = vec4(col * a0, a0);';
const PFACE = `float r = length(v / ab); float edge = smoothstep(.3, 1., r);
  float gx = gl * (step(.5, fract(floor(v.y * .21) * .37 + t * 3.)) - .5) * 9.; float vv = v.x + gx;
  float scan = .6 + .4 * sin(v.y * 2.1 - t * 2.4); float fine = .9 + .1 * sin(v.y * 6.3);
  float band = pow(max(0., 1. - abs(fract(vv * .0035 + v.y * .004 - t * .07) - .5) * 5.), 2.);
  float ys = mod(t * 30. + ph, 160.) - 80.; float sl = exp(-pow((v.y - ys) / 3.2, 2.)) * .5 + exp(-pow((v.y - ys + 9.) / 8., 2.)) * .12;
  float gb = gl * exp(-pow((v.y - gy) / 5., 2.)) * .8;
  float dw = length((v - wc) / vec2(1., .5)) / 150.; float wave = wv >= 0. ? exp(-pow((dw - wv) * 7., 2.)) * (1. - wv) * 1.1 : 0.;
  float a0 = ((.2 + .3 * edge) * scan * fine + band * .2 + .05 + sl + gb + wave + hl) * fl * gain; gl_FragColor = vec4((col + vec3(.3) * (sl + wave + gb)) * a0, a0);`;
const dotTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const pieces = {};
function makePiece(key, poly, color) {
  const g = new THREE.Group(); root.add(g); g.visible = false; const mm = [], C = cen(poly);
  const scrim = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(poly)), new THREE.MeshBasicMaterial({ color: 0x050f2a, transparent: true, opacity: 0, depthWrite: false })); scrim.position.z = 8; scrim.renderOrder = 0; g.add(scrim);
  const fm = holo(PFACE, { col: { value: color.clone() }, hl: { value: 0 }, wv: { value: -1 }, wc: { value: C.clone() }, ph: { value: Math.random() * 160 }, __decl: 'uniform float hl, wv, ph; uniform vec2 wc;' }, mm);
  const face = add(g, new THREE.ShapeGeometry(new THREE.Shape(poly)), fm, 10, 1);
  const line = (poly2, w, z, al, cc) => add(g, outlineGeo(poly2, w), holo(LINE, { al: { value: al }, col: { value: (cc || color).clone() }, __decl: 'uniform float al;' }, mm), z, 2);
  line(poly, 3.2, 10, 1.3); line(scaleP(poly, C, .93), 1.4, 17, .75); line(scaleP(poly, C, 1.03), 1.6, 3, .45);
  line(scaleP(poly, C, .86), 1, 22, .34); line(scaleP(poly, C, .78), .8, 27, .2);          // 縁の光を奥行きに重ねる
  line(poly.map(q => V(q.x + 1.7, q.y)), 1.1, 9, .38, new THREE.Color(0xff5a7a)); line(poly.map(q => V(q.x - 1.7, q.y)), 1.1, 9, .38, new THREE.Color(0x4aa8ff));   // 左右の色のにじみ
  const per = [0]; for (let i = 0; i < poly.length; i++) per.push(per[i] + Math.hypot(poly[(i + 1) % poly.length].x - poly[i].x, poly[(i + 1) % poly.length].y - poly[i].y));
  const run = [[24, 1], [16, .6], [11, .3]].map(([s, o]) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ map: dotTex, color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); q.position.z = 24; q.renderOrder = 5; q.userData.o = o; g.add(q); return q; });
  for (let i = 0; i < poly.length; i++) { const P = poly[i], A0 = poly[(i + poly.length - 1) % poly.length], B0 = poly[(i + 1) % poly.length];     // かどに小さな点
    const a1 = Math.atan2(P.y - A0.y, P.x - A0.x), a2 = Math.atan2(B0.y - P.y, B0.x - P.x); let d = Math.abs(a2 - a1); if (d > Math.PI) d = 2 * Math.PI - d;
    if (d > .6) add(g, new THREE.CircleGeometry(2.4, 14), holo('float a0 = fl * gain; gl_FragColor = vec4(col * a0, a0);', { col: { value: WH.clone() } }, mm), 18, 3).position.set(P.x, P.y, 18); }
  pieces[key] = { g, mm, scrim, vis: 0, fm, wp: -1, poly, per, run, off: Math.random() * 300 };
}
{
  const L = sidePoly(-1), Rr = sidePoly(1), h = GAP / 2;
  makePiece('NEXT', L, OR); makePiece('END', Rr, CY); makePiece('YES', L, CY); /* チェーンの確認の左＝BACK（先輩 12-24） */ makePiece('NO', Rr, RD);
  makePiece('UL', clip(L, 0, 1, h), CY); makePiece('LL', clip(L, 0, -1, h), CY); makePiece('UR', clip(Rr, 0, 1, h), CY); makePiece('LR', clip(Rr, 0, -1, h), RD);
}
// 縁の外の目盛り（HUDの刻み）
(() => {
  const pos = [], N = 120;
  for (let i = 0; i < N; i++) {
    const t = i / N * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), nx = c / A, ny = s / B, nl = Math.hypot(nx, ny), ux = nx / nl, uy = ny / nl, px = -uy, py = ux;
    const len = i % 10 === 0 ? 12 : i % 5 === 0 ? 7 : 4, w = i % 10 === 0 ? 1.2 : .9, x0 = c * (A + 9), y0 = s * (B + 9);
    pos.push(x0 - px * w, y0 - py * w, 10, x0 + px * w, y0 + py * w, 10, x0 + ux * len + px * w, y0 + uy * len + py * w, 10, x0 - px * w, y0 - py * w, 10, x0 + ux * len + px * w, y0 + uy * len + py * w, 10, x0 + ux * len - px * w, y0 + uy * len - py * w, 10);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  add(body, g, holo('float a0 = 1.2 * fl * gain * (.75 + .25 * sin(v.x * .09 - t * 2.)); gl_FragColor = vec4(col * a0, a0);', {}, 'body'), 10, 2);
})();
// 左右の端の「ブラケット」（短い水平線と点）
for (const sx of [-1, 1]) {
  const g = new THREE.PlaneGeometry(26, 1.8); const m = add(body, g, holo('float a0 = .8 * fl * gain; gl_FragColor = vec4(col * a0, a0);', {}, 'body'), 10, 2); m.position.x = sx * (A + 34);
  const d = add(body, new THREE.CircleGeometry(2.6, 16), holo('float a0 = fl * gain; gl_FragColor = vec4(col * a0, a0);', { col: { value: WH.clone() } }, 'body'), 10, 2); d.position.x = sx * (A + 50);
}
/* ===== 正円：投影のレンズ（回る光の輪を重ね、中心が明るく外へ薄く） ===== */
const orb = new THREE.Group(); root.add(orb);
const CORE = 'float r = length(v) / rr; float sw = exp(-pow((v.y - (mod(t * 26., 150.) - 75.)) / 4., 2.)) * .35; float a0 = ((pow(max(0., 1. - r), 1.5) * .95 + .12) * (.9 + .1 * sin(v.y * 2.2 - t * 2.)) + sw + gl * exp(-pow((v.y - gy) / 5., 2.)) * .5) * fl * gain * (1. - smoothstep(.94, 1., r)); gl_FragColor = vec4(col * a0, a0);';
add(orb, new THREE.CircleGeometry(R, 72), holo(CORE, { rr: { value: R }, col: { value: OR.clone() }, __decl: 'uniform float rr;' }, 'orb'), 16, 1);
for (const [rad, z, al, dash, sp, w] of [[R + 6, 6, .6, 120, .02, 1.8], [R, 12, 1.3, 0, 0, 3.6], [R - 8, 18, .95, 36, .06, 2.2], [R - 17, 24, .85, 18, -.1, 2], [R * .56, 30, .8, 9, .16, 2.2], [R * .3, 34, .5, 0, 0, 1.2]]) {
  ring(orb, rad, rad, w, z, al, { dash, sp, col: OR }, 'orb');
}
// 経線のような縦長の輪（投影の球に見せる、ゆっくり回る）
const meridians = [];
for (let i = 0; i < 3; i++) { const mr = ring(orb, R - 10, (R - 10) * .32, 1.6, 22, .7, { col: OR }, 'orb'); mr.rotation.z = i * Math.PI / 3; meridians.push(mr); }
const gaugeMat = holo('float a = mod(1.5708 - atan(v.y, v.x), 6.2832) / 6.2832; float k = step(a, prog) * (.6 + .4 * smoothstep(prog - .12, prog, a)); float a0 = k * 1.5 * fl * gain; gl_FragColor = vec4(col * a0, a0);', { prog: { value: 0 }, col: { value: new THREE.Color(0xffe2a8) }, __decl: 'uniform float prog;' }, 'orb');
add(orb, ringGeo(R + 13, R + 13, 6.5), gaugeMat, 20, 3); // 太く（細い線にしない・先輩 12-26）
const ORANGE = OR.clone(), BLUE = new THREE.Color(0x6fc4ff);
// 目盛り（正円のまわり）
(() => {
  const pos = [], N = 72;
  for (let i = 0; i < N; i++) { const t = i / N * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), px = -s, py = c, len = i % 6 === 0 ? 6 : 3, w = i % 6 === 0 ? .9 : .55, r0 = R + 4;
    const x0 = c * r0, y0 = s * r0; pos.push(x0 - px * w, y0 - py * w, 6, x0 + px * w, y0 + py * w, 6, x0 + c * len + px * w, y0 + s * len + py * w, 6, x0 - px * w, y0 - py * w, 6, x0 + c * len + px * w, y0 + s * len + py * w, 6, x0 + c * len - px * w, y0 + s * len - py * w, 6); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  add(orb, g, holo('float a0 = 1.1 * fl * gain; gl_FragColor = vec4(col * a0, a0);', { col: { value: OR.clone() } }, 'orb'), 6, 2);
})();

/* ===== メイン背景：ボタンの下の暗い台 ===== */
(() => {
  const deck = new THREE.Mesh(new THREE.CircleGeometry(1, 72), new THREE.MeshBasicMaterial({ color: 0x030918, transparent: true, opacity: .62, depthWrite: false })); deck.scale.set(A + 24, B + 20, 1); deck.position.z = -6; deck.renderOrder = 0; root.add(deck);
  const fl2 = new THREE.Mesh(new THREE.CircleGeometry(1, 72), holo('float r = length(v); float a0 = ((.05 + .035 * sin(v.y * 40. - t * .6)) * (1. - smoothstep(.7, 1., r)) + .16 * smoothstep(.86, 1., r) * (1. - smoothstep(.985, 1., r))) * fl; gl_FragColor = vec4(col * a0, a0);', { col: { value: new THREE.Color(0x3a8cff) } }));
  fl2.scale.set(A + 24, B + 20, 1); fl2.position.z = -5; fl2.renderOrder = 0; root.add(fl2);
  ring(root, A + 18, B + 15, 1.1, -4, .55, { dash: 90, sp: -.012 });
  ring(root, A + 8, B + 6, .8, -4, .35, { dash: 0 });
})();
/* ===== 背景エフェクト：台のまわりをゆっくり昇る光の粒 ===== */
const dust = (() => {
  const N = 110, sd = new Float32Array(N * 4), pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const a = Math.random() * Math.PI * 2, k = .25 + Math.random() * .95; sd[i * 4] = Math.cos(a) * (A + 24) * k; sd[i * 4 + 1] = Math.sin(a) * (B + 20) * k; sd[i * 4 + 2] = Math.random(); sd[i * 4 + 3] = .5 + Math.random() * .9; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('sd', new THREE.BufferAttribute(sd, 4));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { t: T0, px: { value: renderer.getPixelRatio() * 1 }, mx: { value: 0 } },
    vertexShader: 'attribute vec4 sd; uniform float t, px; varying float al; varying float cm; void main(){ float ph = fract(sd.z + t * sd.w * .045); vec3 p = vec3(sd.x + sin(t * .7 + sd.z * 40.) * 7., sd.y, ph * 120. - 6.); al = sin(ph * 3.1416) * (.55 + .45 * sin(t * 3. + sd.z * 60.)); cm = step(abs(sd.x), 60.); gl_PointSize = (4.2 + sd.w * 4.6) * px; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
    fragmentShader: 'uniform float mx; varying float al; varying float cm; void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, .0, d) * al * 1.5; vec3 c = mix(vec3(.45,.85,1.), vec3(1.,.66,.3), cm * (1. - mx)); gl_FragColor = vec4(c * a, a); }' });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 4; root.add(p); return p;
})();

/* ===== マットに落ちる投影の光 ===== */
add(root, new THREE.PlaneGeometry(A * 2 + 150, B * 2 + 130), holo('vec2 q = v / vec2(' + (A + 75) + '., ' + (B + 65) + '.); float r = length(q); float a0 = pow(max(0., 1. - r), 1.6) * .42 * fl; gl_FragColor = vec4(col * a0, a0);', { col: { value: new THREE.Color(0x2f8cff) } }), -3, 0);
add(orb, new THREE.PlaneGeometry(R * 2 + 90, R * 2 + 90), holo('float r = length(v) / ' + (R + 45) + '.; float a0 = pow(max(0., 1. - r), 1.6) * .5 * fl; gl_FragColor = vec4(col * a0, a0);', { col: { value: OR.clone() } }, 'orb'), -3, 0);
ring(root, A + 26, B + 22, 1.2, -3, .3, { dash: 60, sp: .015 });
ring(orb, R + 26, R + 26, 1.2, -3, .3, { dash: 40, sp: -.02, col: OR }, 'orb');

/* ---- 文字（英語700。縁取りなし、光る単色） ---- */
const SC = 3;
function tex(w, h, draw) { const c = document.createElement('canvas'); c.width = w * SC; c.height = h * SC; const x = c.getContext('2d'); x.scale(SC, SC); x.textAlign = 'center'; x.textBaseline = 'middle'; draw(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const PAD = 26;                                              // 外へにじむ光の分の余白
function word(text, size, col, glow, w = 150, h = 44) {
  const W = w + PAD, H = h + PAD;
  return tex(W, H, (x) => { x.font = FONT.replace('{S}', size); x.letterSpacing = size * .1 + 'px'; x.fillStyle = glow;
    x.globalAlpha = .55; x.shadowColor = glow; x.shadowBlur = 24; x.fillText(text, W / 2, H / 2 + 1); x.globalAlpha = .9; x.shadowBlur = 12; x.fillText(text, W / 2, H / 2 + 1);
    x.shadowBlur = 4; x.globalAlpha = 1; x.fillStyle = col; x.fillText(text, W / 2, H / 2 + 1); x.shadowBlur = 0; x.fillText(text, W / 2, H / 2 + 1); });     // 内側は単色（太いまま）、光は外側
}
const icon = (kind, col, glow) => tex(48, 40, (x) => { x.strokeStyle = x.fillStyle = col; x.lineWidth = 4.2; x.lineCap = 'round'; x.lineJoin = 'round'; x.shadowColor = glow; x.shadowBlur = 10;
  if (kind === 'undo') { x.beginPath(); x.arc(24, 22, 11, Math.PI * 1.15, Math.PI * 0.2 + Math.PI * 2, false); x.stroke(); x.beginPath(); x.moveTo(8.5, 8); x.lineTo(11, 20); x.lineTo(22, 14); x.closePath(); x.fill(); }
  else { x.fillRect(14, 9, 6.5, 22); x.fillRect(27.5, 9, 6.5, 22); } });
const mkPlane = (map, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending })); m.position.set(x, y, z); m.renderOrder = 6; return m; };
const Z = 14;
const ORC = '#ffc98a', ORG = 'rgba(255,140,40,1)', CYC = '#d6f5ff', CYG = 'rgba(70,200,255,1)', RDC = '#ffb0a6', RDG = 'rgba(255,70,50,1)';
const wp = (text, size, col, glow, w, h, x, y, z) => mkPlane(word(text, size, col, glow, w, h), w + PAD, h + PAD, x, y, z);
const lab = {
  NEXT: wp('NEXT', 25, ORC, ORG, 150, 44, -117, 0, Z),
  END: wp('END', 25, CYC, CYG, 150, 44, 117, 0, Z),
  YES: wp('YES', 25, '#d4ffe8', 'rgba(60,255,160,1)', 150, 44, -117, 0, Z), NO: wp('NO', 25, RDC, RDG, 150, 44, 117, 0, Z),
  UL: mkPlane(icon('undo', CYC, CYG), 48, 40, -106, B * .5, Z), LL: mkPlane(icon('pause', CYC, CYG), 48, 40, -106, -B * .5, Z),
  UR: wp('LOG', 21, CYC, CYG, 90, 36, 106, B * .5, Z), LR: wp('SURRENDER', 14, RDC, RDG, 130, 30, 108, -B * .5, Z),
};
for (const k in lab) pieces[k].g.add(lab[k]);
const orbLab = { CHAIN: wp('CHAIN', 22, '#fff1de', ORG, 130, 44, 0, 0, 38), MENU: wp('MENU', 22, CYC, CYG, 130, 44, 0, 0, 38) };
for (const m of Object.values(orbLab)) { m.renderOrder = 7; orb.add(m); }

/* ---- 押した時の光の輪（細い線の輪が広がる） ---- */
const ripples = [];
const ripTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const g = x.createRadialGradient(64, 64, 40, 64, 64, 63); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.6, 'rgba(255,255,255,0)'); g.addColorStop(.82, 'rgba(255,255,255,1)'); g.addColorStop(.9, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
function ripple(x, y, color, size) { ripple1(x, y, color, size); ripple1(x, y, color, size); }
function ripple1(x, y, color, size) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: ripTex, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  m.position.set(x, y, 20); m.renderOrder = 4; m.visible = false; root.add(m); ripples.push({ m, t: ripples.length % 2 ? -.2 : 0, size: size * (ripples.length % 2 ? .78 : 1) });
}

/* ---- 対戦につなぐ：DOM のボタン（押す・長押し・YES/NO・押せない）は上に透明で残し、その状態を毎コマ読んで描く ---- */
const lblCache = new Map(), planeKey = new WeakMap();
const cached = (key, mk) => { let t = lblCache.get(key); if (!t) { t = mk(); lblCache.set(key, t); } return t; };
const setLabel = (plane, key, mk) => { key += fontsOk() ? '' : '|nf'; if (planeKey.get(plane) === key) return;   /* 字体が読めた時にも描き直す（読めない間に別の字体で描いた絵を覚えたままにしない） */ planeKey.set(plane, key); plane.material.map = cached(key, mk); plane.material.needsUpdate = true; };
const JPFONT = '700 {S}px "Zen Kaku Gothic New", "Hiragino Sans", "Yu Gothic", sans-serif';
let fOk = false, fAt = -1e9; // 読めたかの答えを覚える（毎コマ全部の札で document.fonts.check を呼ぶと、遅い端末で1押しあたり0.1秒以上かかった・コマ落ち 12-23）。読めるまでは0.5秒おきに確かめ直す
const fontsOk = () => { if (fOk) return true; const n = performance.now(); if (n - fAt < 500) return false; fAt = n; try { fOk = document.fonts.check('700 30px Oswald') && document.fonts.check('700 30px "Zen Kaku Gothic New"'); } catch { fOk = true; } return fOk; };   /* Oswald が読めてから描き直す（読めない間に別の字体で描いて覚えてしまうと、iPhoneでBがRに見える） */
const nextTex = (sub, col) => tex(130 + PAD, 44 + PAD, (x) => { x.translate((130 + PAD) / 2 - 75, PAD / 2); x.fillStyle = col || ORC; x.shadowColor = ORG; x.textAlign = 'center';
  const put = (t, y, sz, ls) => { x.font = FONT.replace('{S}', sz); x.letterSpacing = ls + 'px'; x.shadowBlur = 12; x.fillText(t, 75, y); x.shadowBlur = 5; x.fillText(t, 75, y); x.shadowBlur = 0; x.fillText(t, 75, y); };
  const crisp = (t, y, sz, ls) => { x.font = FONT.replace('{S}', sz); x.letterSpacing = ls + 'px'; x.shadowBlur = 0; x.lineJoin = 'round'; x.lineWidth = 3.2; x.strokeStyle = 'rgba(60,18,0,.95)'; x.strokeText(t, 75, y); x.fillStyle = '#ffffff'; x.fillText(t, 75, y); x.lineWidth = 1.3; x.strokeStyle = 'rgba(90,30,0,.9)'; x.strokeText(t, 75, y); };   /* 略称（BP・SP…）は光でにじませず、濃い縁取り＋白で、Bの穴も読めるように（先輩 12-19 BPがRPに見えた） */
  if (sub) { put('NEXT', 11, 13, 1.5); crisp(sub, 35, sub.length > 2 ? 26 : 38, 3.5); } else put('NEXT', 23, 25, 2.5); });
const playIcon = () => tex(48, 40, (x) => { x.fillStyle = CYC; x.shadowColor = CYG; x.shadowBlur = 10; x.beginPath(); x.moveTo(15, 8); x.lineTo(34, 20); x.lineTo(15, 32); x.closePath(); x.fill(); });
const clamp = (v) => Math.min(1, Math.max(0, v));
const pv = {}; const press = { orb: 0, YES: 0, NO: 0, NEXT: 0, END: 0, UL: 0, LL: 0, UR: 0, LR: 0 }, pTarget = { ...press }; for (const k in press) pv[k] = 0;
let mode = 'hand', m = 0, mTarget = 0, ask = false, choice = null, gauge = 0, pressT = 0, wasPress = false;
const HOLD = 250;
const $q = (s) => ov.querySelector(s);
const dom = () => ({ go: $q('[data-hn="go"]'), end: $q('[data-hn="end"]'), c: $q('.ov-c[data-ovc]'), menu: $q('.ov-menu'), back: $q('.ov-l'), undo: $q('.ov-ul'), stop: $q('[data-hn="stop"]'), log: $q('[data-hn="log"]'), sur: $q('[data-hn="surrender"]'), yes: $q('.ov-yes'), no: $q('.ov-no'), pill: $q('.ov-n .ov-pill') });
const act = (el) => !!el && !el.disabled && el.matches(':active');
const txt = (el, d) => { const t = el && el.firstChild ? String(el.firstChild.textContent || '').trim() : ''; return t || d; };

/* ---- 押した時の光の輪（押した場所） ---- */
function local(e) {
  const r = cv.getBoundingClientRect(); if (!r.width) return null;
  const p = new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  cam.updateMatrixWorld(); root.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(); ray.setFromCamera(p, cam);
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), new THREE.MeshBasicMaterial({ visible: false })); pl.position.z = 12; root.add(pl); pl.updateMatrixWorld(true);
  const h = ray.intersectObject(pl)[0]; root.remove(pl); pl.geometry.dispose(); return h ? root.worldToLocal(h.point.clone()) : null;
}
ov.addEventListener('pointerdown', (e) => {
  const b = e.target.closest('.ov-pill button, .ov-c, .ov-yes, .ov-no'); if (!b || b.disabled) return;
  if (b.classList.contains('ov-c')) { ripple(0, 0, b.classList.contains('ov-menu') ? 0x6fc4ff : 0xff9a3c, R * 2.8); return; }
  const p = local(e); if (!p) return; const k = b.dataset.hn;
  { const pk = b.classList.contains('ov-l') ? 'NEXT' : b.classList.contains('ov-r') ? 'END' : b.classList.contains('ov-yes') ? 'YES' : b.classList.contains('ov-no') ? 'NO' : b.classList.contains('ov-ul') ? 'UL' : b.classList.contains('ov-ll') ? 'LL' : b.classList.contains('ov-ur') ? 'UR' : b.classList.contains('ov-lr') ? 'LR' : ''; if (pieces[pk]) pieces[pk].wp = 0; }
  ripple(p.x, p.y, k === 'surrender' ? 0xff5a4a : k === 'go' || b.classList.contains('ov-yes') ? (b.classList.contains('ov-yes') ? 0x58d4ff : 0xff9a3c) : b.classList.contains('ov-no') ? 0xff5a4a : 0x58d4ff, 140);
}, true);

/* ---- 大きさ：画面に合わせて、DOM のボタン（--ovs）と3Dを同じ倍率にする ---- */
let cw = 0, ch = 0, dpr = 0;
function layout() {
  const S = Math.min(1, (innerWidth - 28) / ((A + 56) * 2)); ov.style.setProperty('--ovs', S.toFixed(3));
  const host = ov.dataset.mode === 'q' ? $q('.ov-q') : $q('.ov-n'); if (!host) return false;
  const r = host.getBoundingClientRect(); if (r.width < 8) return false;
  const W = Math.round(Math.min(innerWidth, 540)), H = 240, d = Math.min(devicePixelRatio || 1, 2);
  if (W !== cw || H !== ch || d !== dpr) { cw = W; ch = H; dpr = d; renderer.setPixelRatio(d); renderer.setSize(W, H, false); cam.aspect = W / H;
    const dist = (H / 2) / Math.tan(cam.fov * Math.PI / 360); cam.position.set(0, 0, dist); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix(); cv.style.width = W + 'px'; cv.style.height = H + 'px'; }
  cv.style.left = Math.round(r.left + r.width / 2 - W / 2) + 'px'; cv.style.top = Math.round(r.top + r.height / 2 - H / 2) + 'px';
  root.scale.setScalar(r.width / (2 * A)); root.position.y = 0;
  return true;
}
let nextG = 1.5, glT = 0; let last = performance.now(), T = 0, pAsk = false, pChoice = null, alive = true;
function frame(now) {
  if (!alive) return; requestAnimationFrame(frame);
  if (!gate3d('btn', now)) return;
  const t0_ = performance.now();
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (document.hidden || !ov.isConnected || getComputedStyle(ov).display === 'none') { cv.style.visibility = 'hidden'; return; }
  if (!layout()) { cv.style.visibility = 'hidden'; return; } cv.style.visibility = '';
  T += dt; T0.value = T;
  if (T > nextG) { glT = .13; GY.value = (Math.random() - .5) * 70; nextG = T + 2.2 + Math.random() * 3.5; } GL.value = glT > 0 ? 1 : 0; glT -= dt;
  FL.value = .96 + .04 * Math.sin(T * 23) * Math.sin(T * 7.3) + (Math.sin(T * 1.3) > .985 ? -.12 : 0);
  /* DOM の今の状態を読む */
  const d = dom(); mode = ov.dataset.mode === 'q' ? 'low' : 'hand'; mTarget = mode === 'hand' ? 0 : 1;
  ask = !!(d.pill && d.pill.classList.contains('ov-yn') && d.yes && !d.yes.hidden);
  choice = ask && d.c ? (d.c.classList.contains('to-l') ? 'YES' : d.c.classList.contains('to-r') ? 'NO' : null) : null;
  if (pAsk && !ask && pChoice) { ripple(0, 0, pChoice === 'YES' ? 0x5affb4 : 0xff5a4a, R * 2.8); if (pieces[pChoice]) pieces[pChoice].wp = 0; }
  pAsk = ask; pChoice = choice;
  const isPress = !!(d.c && d.c.classList.contains('press'));
  if (isPress && !wasPress) pressT = now; wasPress = isPress;
  const dg = d.c && d.c.dataset.g; // 先輩 12-26：チェーンの問いの間は、app.js が数えた進み（0〜1）で縁の輪が1周する。回り切ったら SKIP
  gauge = dg ? Math.min(1, +dg || 0) : isPress ? Math.min(1, (now - pressT) / HOLD) : 0;
  gaugeMat.uniforms.prog.value = gauge;
  m += (mTarget - m) * Math.min(1, dt * 7); if (Math.abs(mTarget - m) < .001) m = mTarget;
  const want = { orb: act(d.c) || act(d.menu) || isPress, YES: ask && (choice === 'YES' || act(d.yes)), NO: ask && (choice === 'NO' || act(d.no)), NEXT: act(d.back), END: act(d.end), UL: act(d.undo), LL: act(d.stop), UR: act(d.log), LR: act(d.sur) };
  for (const k in pTarget) pTarget[k] = want[k] ? 1 : 0;
  for (const k in press) { pv[k] += ((pTarget[k] - press[k]) * 520 - pv[k] * 26) * dt; press[k] += pv[k] * dt; }     // ばね：少し沈んでから戻る
  const off = { YES: !!(d.yes && d.yes.classList.contains('ov-off')), NO: !!(d.no && d.no.classList.contains('ov-off')), NEXT: !!(d.back && d.back.disabled), END: !!(d.end && d.end.disabled), UL: !!(d.undo && d.undo.disabled), LL: !!(d.stop && d.stop.disabled), UR: !!(d.log && d.log.disabled), LR: !!(d.sur && d.sur.disabled) };
  const ho = clamp(1 - m * 1.6), lo = clamp(m * 1.6 - .6), so = press.orb;
  const tv = { NEXT: ask ? 0 : ho, END: ask ? 0 : ho, YES: ask ? ho : 0, NO: ask ? ho : 0, UL: lo, LL: lo, UR: lo, LR: lo };
  /* 文字（今の言葉に合わせる） */
  setLabel(lab.YES, 'BACK', () => word('BACK', 25, CYC, CYG)); setLabel(lab.NO, 'SKIP', () => word('SKIP', 25, RDC, RDG)); // チェーンの確認：左 BACK・真ん中 CHAIN・右 SKIP（先輩 12-24）
  setLabel(lab.UR, 'LOG', () => word('LOG', 21, CYC, CYG, 90, 36)); setLabel(orbLab.MENU, 'MENU', () => word('MENU', 22, CYC, CYG, 130, 44));
  setLabel(lab.NEXT, 'BACK', () => word('BACK', 25, CYC, CYG));
  const eAgain = txt(d.end, 'END') !== 'END', sAgain = txt(d.sur, 'SURRENDER') !== 'SURRENDER', paused = txt(d.stop, '⏸') === '▶';
  setLabel(lab.END, eAgain ? 'AGAIN' : 'END', () => word(eAgain ? 'AGAIN?' : 'END', eAgain ? 19 : 25, CYC, CYG));
  setLabel(lab.LR, sAgain ? 'sAGAIN' : 'SUR', () => word(sAgain ? 'AGAIN?' : 'SURRENDER', sAgain ? 16 : 14, RDC, RDG, 130, 30));
  setLabel(lab.LL, paused ? 'play' : 'pause', () => paused ? playIcon() : icon('pause', CYC, CYG));
  const oT = txt(d.c, 'NEXT'), nxs = oT === 'NEXT' && !(d.c && d.c.disabled) ? (ov.dataset.nx || '') : ''; setLabel(orbLab.CHAIN, oT === 'NEXT' ? 'oNEXT|' + nxs : oT, () => oT === 'NEXT' ? nextTex(nxs, '#fff1de') : word(oT, 22, '#fff1de', ORG, 130, 44));
  for (const k in pieces) { const pc = pieces[k], tgt = tv[k]; pc.vis += (tgt - pc.vis) * Math.min(1, dt * 12); const v = pc.vis, pr = press[k], dim = off[k] ? .38 : 1;
    pc.g.visible = v > .01; pc.g.position.z = -(1 - v) * 16 - pr * 9; pc.scrim.material.opacity = .62 * v;
    for (const mm of pc.mm) { mm.uniforms.gain.value = v * dim * (1 + Math.max(0, pr) * .5); if (mm.uniforms.hl) mm.uniforms.hl.value = Math.max(0, pr) * .2; }
    const l = lab[k]; l.material.opacity = v * (off[k] ? .5 : 1); l.scale.setScalar(1 - pr * .06);
    if (pc.wp >= 0) { pc.wp += dt / .65; if (pc.wp >= 1) pc.wp = -1; } pc.fm.uniforms.wv.value = pc.wp;
    if (pc.g.visible) { const d0 = (T * 44 + pc.off) % pc.per[pc.per.length - 1]; pc.run.forEach((q, j) => { let d = ((d0 - j * 7) % pc.per[pc.per.length - 1] + pc.per[pc.per.length - 1]) % pc.per[pc.per.length - 1], i = 0; while (i < pc.poly.length - 1 && pc.per[i + 1] < d) i++;
      const P = pc.poly[i], Q = pc.poly[(i + 1) % pc.poly.length], k2 = (d - pc.per[i]) / ((pc.per[i + 1] - pc.per[i]) || 1); q.position.set(P.x + (Q.x - P.x) * k2, P.y + (Q.y - P.y) * k2, 24); q.material.color.copy(pc.fm.uniforms.col.value).lerp(WH, .55); q.material.opacity = q.userData.o * v * .95; }); } }
  const orbOff = mode === 'hand' && !!(d.c && d.c.disabled), ready = !!(d.c && d.c.classList.contains('ov-ready')) && !ask, od = orbOff ? .42 : 1;
  const blink = ask && !!(d.c && d.c.classList.contains('ov-blink')), bkv = blink ? .5 + .5 * Math.sin(T * 15) : 0; // 2秒押されない時、真ん中の CHAIN を強く点滅（先輩 12-24）
  orbLab.CHAIN.material.opacity = clamp(1 - m * 2) * (orbOff ? .55 : 1) * (blink ? .35 + .65 * bkv : 1); orbLab.MENU.material.opacity = clamp(m * 2 - 1);
  orb.position.z = -so * 8; orb.scale.setScalar(1 - so * .045 + bkv * .07); dust.material.uniforms.mx.value = m;
  const c = ORANGE.clone().lerp(BLUE, m); for (const mm of mats.orb) if (mm !== gaugeMat) { mm.uniforms.col.value.copy(c); mm.uniforms.gain.value = od * (ready ? 1 + .22 * (.5 + .5 * Math.sin(T * 5.5)) : 1) * (blink ? .45 + 1.25 * bkv : 1); }
  meridians.forEach((r, i) => { r.rotation.z = i * Math.PI / 3 + T * .25; r.scale.y = .55 + .45 * Math.abs(Math.cos(T * .6 + i * 1.05)); });
  for (let i = ripples.length - 1; i >= 0; i--) { const r = ripples[i]; r.t += dt / .75; if (r.t < 0) continue; r.m.visible = true; if (r.t >= 1) { root.remove(r.m); r.m.material.dispose(); r.m.geometry.dispose(); ripples.splice(i, 1); continue; }
    const e = 1 - (1 - r.t) ** 3, s = r.size * e + 24; r.m.scale.set(s, s * (r.size > 100 ? 1 : .5), 1); r.m.material.opacity = (1 - r.t) * .85; }
  renderer.render(scene, cam);
  spent3d(now, performance.now() - t0_);
}
let ready; const started = new Promise(r => { ready = r; }); // 描き始めてから返す（それまでは今のボタンのまま。b3d の印は返った後に付く）
/* 先に組み立てる（コマ落ち 12-23）：初めて出た時・初めて押した時に、シェーダーをその場で組み立てて画面が止まっていた（窓を閉じた時 0.13秒）。隠れている物も一度だけ見せて、裏で組み立てる。光の輪は1つ残して、消すたびに組み立て直さない */
{ const keep = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: ripTex, color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); keep.visible = false; root.add(keep);
  const hid = []; scene.traverse(o => { if (!o.visible) { hid.push(o); o.visible = true; } });
  // 組み立てが終わってから描き始める（描き始めると、終わっていないシェーダーをその場で待って0.1〜0.4秒止まった・残り表23）。1.5秒で待つのをやめる
  let go = false; const start = () => { if (go) return; go = true; for (const o of hid) o.visible = false; requestAnimationFrame(frame); ready(); };
  try { renderer.compileAsync(scene, cam).then(start, start); } catch { start(); } setTimeout(start, 1500); }
await started;
return { stop() { alive = false; cv.remove(); renderer.dispose(); renderer.forceContextLoss?.(); } };
}
