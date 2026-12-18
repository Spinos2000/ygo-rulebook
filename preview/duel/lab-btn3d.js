// 画面下の楕円ボタン（案A）の3Dデモ：ホログラム版（演出 12-18 作り直し）
// 先輩「おもちゃ感がある。もっとSFチックでホログラムに」→ 塗りの玉・太い金属の縁・縁取り文字をやめ、光の層だけで作る。
// 素材の割り当て（docs/3d-rules.md）
//  メイン背景＝マットの光る点・走査（CSS）と、ボタンが落とす投影の光（青い光だまり・点線の輪）／背景エフェクト＝マットに落ちる光の輪
//  メインオブジェクト＝楕円の光の枠（光の層を奥行きに重ねる＋目盛り）／メインオブジェクトエフェクト＝半透明の面の走査線・流れる光の筋・ちらつき
//  サブオブジェクト＝正円の投影レンズ（回る光の輪を何重にも重ね、中心が明るく外へ薄く）／メインエフェクト＝押した時の沈み・光の輪の波紋
// 光源・環境マップ・後処理なし（加算の板だけ）。iPhoneで重くしない。
import * as THREE from 'https://cdnjs.cloudflare.com/ajax/libs/three.js/0.170.0/three.module.min.js';

const A = 172, B = 43, R = 52;          // 楕円の半幅・半高（縦:横＝1:4）、正円の半径（px）
const TILT = 26 * Math.PI / 180;        // 卓のふだんの角度
const FONT = '700 {S}px Oswald, "Arial Narrow", "Helvetica Neue", Arial, sans-serif';

const stage = document.getElementById('stage'), cv = document.getElementById('cv'), logEl = document.getElementById('log');
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(24, 1, 10, 4000);
const root = new THREE.Group(); root.rotation.x = -TILT; scene.add(root);   // 盤面と同じ角度で寝かせる

/* ---- 光の板の共通：加算、色・濃さ・破線の回転・ちらつき ---- */
const CY = new THREE.Color(0x58d4ff), OR = new THREE.Color(0xff9a3c), RD = new THREE.Color(0xff5a4a), WH = new THREE.Color(0xdff6ff);
const mats = { body: [], orb: [], all: [] };
const T0 = { value: 0 }, FL = { value: 1 };
const VS = 'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }';
function holo(frag, u, group) {
  const decl = u.__decl || ''; u = Object.assign({}, u); delete u.__decl;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: VS,
    uniforms: Object.assign({ t: T0, fl: FL, gain: { value: 1 }, col: { value: CY.clone() }, ab: { value: new THREE.Vector2(A, B) } }, u),
    fragmentShader: 'uniform float t, fl, gain; uniform vec3 col; uniform vec2 ab; varying vec2 v;\n' + decl + '\nvoid main(){ ' + frag + ' }' });
  mats.all.push(m); if (group) mats[group].push(m); return m;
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
// 面（半透明の光：縁へ向かって濃く、走査線と流れる光の筋）
const FACE = `float r = length(v / ab); float edge = smoothstep(.35, 1., r); float scan = .6 + .4 * sin(v.y * 1.9 - t * 2.);
  float band = pow(max(0., 1. - abs(fract(v.x * .0035 + v.y * .004 - t * .07) - .5) * 5.), 2.);
  float a0 = (.12 + .34 * edge) * scan + band * .22 + .05; a0 *= fl * gain * (1. - smoothstep(.96, 1., r)); gl_FragColor = vec4(col * a0, a0);`;
add(body, new THREE.ShapeGeometry(new THREE.Shape(ell(A - 3, B - 3)), 8), holo(FACE, { col: { value: new THREE.Color(0x3aa8ff) } }, 'body'), 10, 1);
// 縁の光の線を、奥行きに3層（外側ほど薄く・低く、真ん中の層が一番明るい）
ring(body, A + 7, B + 7, 1.8, 2, .6, { dash: 90, sp: .01 }); ring(body, A, B, 3.4, 10, 1.3); ring(body, A - 8, B - 8, 1.8, 17, .8, { dash: 64, sp: -.03 }); ring(body, A - 14, B - 14, 1.2, 24, .45);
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
// 4つに分ける光の線（手札なしの時だけ。端に小さな刻み）
const CUT = 'float a0 = al * fl * gain * (.8 + .2 * sin(v.x * .2 + v.y * .2 - t * 3.)); gl_FragColor = vec4(col * a0, a0);';
const cutM = () => holo(CUT, { al: { value: 0 }, __decl: 'uniform float al;', col: { value: WH.clone() } }, 'body');
const cutH = add(body, new THREE.PlaneGeometry(2 * (A - 10), 1.6), cutM(), 11, 3), cutV = add(body, new THREE.PlaneGeometry(1.6, 2 * (B - 8)), cutM(), 11, 3);
const notches = new THREE.Group(); body.add(notches);
for (const [x, y, w, h] of [[-(A - 10), 0, 1.6, 10], [A - 10, 0, 1.6, 10], [0, B - 8, 10, 1.6], [0, -(B - 8), 10, 1.6]]) add(notches, new THREE.PlaneGeometry(w, h), cutM(), 11, 3).position.set(x, y, 11);
// 区画の光（押した所だけ明るくなる）
const V = (x, y) => new THREE.Vector2(x, y);
const regionMat = (c) => holo('float r = length(v / ab); float a0 = al * (.4 + .6 * r) * fl; gl_FragColor = vec4(col * a0, a0);', { al: { value: 0 }, __decl: 'uniform float al;', col: { value: c.clone() } });
const region = (pred, extra, c) => { const pts = ell(A - 5, B - 5, 120).filter(pred).concat(extra); return add(body, new THREE.ShapeGeometry(new THREE.Shape(pts)), regionMat(c), 12, 3); };
const regions = {
  L: region(p => p.x <= 0, [V(0, -B + 5), V(0, B - 5)], OR), R: region(p => p.x >= 0, [V(0, B - 5), V(0, -B + 5)], CY),
  UL: region(p => p.x <= 0 && p.y >= 0, [V(0, 0)], CY), LL: region(p => p.x <= 0 && p.y <= 0, [V(0, 0)], CY),
  UR: region(p => p.x >= 0 && p.y >= 0, [V(0, 0)], CY), LR: region(p => p.x >= 0 && p.y <= 0, [V(0, 0)], RD),
};

/* ===== 正円：投影のレンズ（回る光の輪を重ね、中心が明るく外へ薄く） ===== */
const orb = new THREE.Group(); root.add(orb);
const CORE = 'float r = length(v) / rr; float a0 = (pow(max(0., 1. - r), 1.5) * .95 + .12) * fl * gain * (1. - smoothstep(.94, 1., r)); gl_FragColor = vec4(col * a0, a0);';
add(orb, new THREE.CircleGeometry(R, 72), holo(CORE, { rr: { value: R }, col: { value: OR.clone() }, __decl: 'uniform float rr;' }, 'orb'), 16, 1);
for (const [rad, z, al, dash, sp, w] of [[R + 6, 6, .6, 120, .02, 1.8], [R, 12, 1.3, 0, 0, 3.6], [R - 8, 18, .95, 36, .06, 2.2], [R - 17, 24, .85, 18, -.1, 2], [R * .56, 30, .8, 9, .16, 2.2], [R * .3, 34, .5, 0, 0, 1.2]]) {
  ring(orb, rad, rad, w, z, al, { dash, sp, col: OR }, 'orb');
}
// 経線のような縦長の輪（投影の球に見せる、ゆっくり回る）
const meridians = [];
for (let i = 0; i < 3; i++) { const mr = ring(orb, R - 10, (R - 10) * .32, 1.6, 22, .7, { col: OR }, 'orb'); mr.rotation.z = i * Math.PI / 3; meridians.push(mr); }
const ORANGE = OR.clone(), BLUE = new THREE.Color(0x6fc4ff);
// 目盛り（正円のまわり）
(() => {
  const pos = [], N = 72;
  for (let i = 0; i < N; i++) { const t = i / N * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), px = -s, py = c, len = i % 6 === 0 ? 8 : 3.4, w = i % 6 === 0 ? .9 : .55, r0 = R + 9;
    const x0 = c * r0, y0 = s * r0; pos.push(x0 - px * w, y0 - py * w, 6, x0 + px * w, y0 + py * w, 6, x0 + c * len + px * w, y0 + s * len + py * w, 6, x0 - px * w, y0 - py * w, 6, x0 + c * len + px * w, y0 + s * len + py * w, 6, x0 + c * len - px * w, y0 + s * len - py * w, 6); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  add(orb, g, holo('float a0 = 1.1 * fl * gain; gl_FragColor = vec4(col * a0, a0);', { col: { value: OR.clone() } }, 'orb'), 6, 2);
})();

/* ===== マットに落ちる投影の光 ===== */
add(root, new THREE.PlaneGeometry(A * 2 + 150, B * 2 + 130), holo('vec2 q = v / vec2(' + (A + 75) + '., ' + (B + 65) + '.); float r = length(q); float a0 = pow(max(0., 1. - r), 1.6) * .42 * fl; gl_FragColor = vec4(col * a0, a0);', { col: { value: new THREE.Color(0x2f8cff) } }), -3, 0);
add(orb, new THREE.PlaneGeometry(R * 2 + 90, R * 2 + 90), holo('float r = length(v) / ' + (R + 45) + '.; float a0 = pow(max(0., 1. - r), 1.6) * .5 * fl; gl_FragColor = vec4(col * a0, a0);', { col: { value: OR.clone() } }, 'orb'), -3, 0);
ring(root, A + 26, B + 22, 1.2, -3, .3, { dash: 60, sp: .015 });
ring(orb, R + 26, R + 26, 1.2, -3, .3, { dash: 40, sp: -.02, col: OR }, 'orb');

/* ---- 文字（英語700。縁取りなし、光る単色） ---- */
const SC = 3;
function tex(w, h, draw) { const c = document.createElement('canvas'); c.width = w * SC; c.height = h * SC; const x = c.getContext('2d'); x.scale(SC, SC); x.textAlign = 'center'; x.textBaseline = 'middle'; draw(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function word(text, size, col, glow, w = 150, h = 44) {
  return tex(w, h, (x) => { x.font = FONT.replace('{S}', size); x.letterSpacing = size * .1 + 'px'; x.fillStyle = col;
    x.shadowColor = glow; x.shadowBlur = 12; x.fillText(text, w / 2, h / 2 + 1); x.shadowBlur = 5; x.fillText(text, w / 2, h / 2 + 1); x.shadowBlur = 0; x.fillText(text, w / 2, h / 2 + 1); });
}
const icon = (kind, col, glow) => tex(48, 40, (x) => { x.strokeStyle = x.fillStyle = col; x.lineWidth = 4.2; x.lineCap = 'round'; x.lineJoin = 'round'; x.shadowColor = glow; x.shadowBlur = 10;
  if (kind === 'undo') { x.beginPath(); x.arc(24, 22, 11, Math.PI * 1.15, Math.PI * 0.2 + Math.PI * 2, false); x.stroke(); x.beginPath(); x.moveTo(8.5, 8); x.lineTo(11, 20); x.lineTo(22, 14); x.closePath(); x.fill(); }
  else { x.fillRect(14, 9, 6.5, 22); x.fillRect(27.5, 9, 6.5, 22); } });
const mkPlane = (map, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending })); m.position.set(x, y, z); m.renderOrder = 6; return m; };
const Z = 14;
const ORC = '#ffc98a', ORG = 'rgba(255,140,40,1)', CYC = '#d6f5ff', CYG = 'rgba(70,200,255,1)', RDC = '#ffb0a6', RDG = 'rgba(255,70,50,1)';
const lab = {
  NEXT: mkPlane(word('NEXT', 25, ORC, ORG), 150, 44, -(A - R) / 2 - R + 20, 0, Z),
  END: mkPlane(word('END', 25, CYC, CYG), 150, 44, (A - R) / 2 + R - 20, 0, Z),
  UL: mkPlane(icon('undo', CYC, CYG), 48, 40, -(R + 52), B * .46, Z), LL: mkPlane(icon('pause', CYC, CYG), 48, 40, -(R + 52), -B * .46, Z),
  UR: mkPlane(word('LOG', 21, CYC, CYG, 90, 36), 90, 36, R + 56, B * .46, Z), LR: mkPlane(word('SURRENDER', 17, RDC, RDG, 140, 34), 140, 34, R + 60, -B * .46, Z),
};
for (const m of Object.values(lab)) body.add(m);
const orbLab = { CHAIN: mkPlane(word('CHAIN', 22, '#fff1de', ORG, 130, 44), 130, 44, 0, 0, 38), MENU: mkPlane(word('MENU', 22, CYC, CYG, 130, 44), 130, 44, 0, 0, 38) };
for (const m of Object.values(orbLab)) { m.renderOrder = 7; orb.add(m); }

/* ---- 押した時の光の輪（細い線の輪が広がる） ---- */
const ripples = [];
const ripTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const g = x.createRadialGradient(64, 64, 52, 64, 64, 62); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.55, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
function ripple(x, y, color, size) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: ripTex, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  m.position.set(x, y, 20); m.renderOrder = 4; root.add(m); ripples.push({ m, t: 0, size });
}

/* ---- 状態 ---- */
let mode = 'hand', m = 0, mTarget = 0;                       // m：0=手札あり、1=手札なし
const press = { orb: 0, NEXT: 0, END: 0, UL: 0, LL: 0, UR: 0, LR: 0 }, pTarget = { ...press };
const clamp = (v) => Math.min(1, Math.max(0, v));
const names = { NEXT: 'NEXT（次のフェイズへ）', END: 'END（ターン終了）', CHAIN: 'CHAIN（チェーンを組む）', MENU: 'MENU（メニュー）', UL: '↶（ひとつ戻る）', LL: '⏸（一時停止）', UR: 'LOG（ログ）', LR: 'SURRENDER（降参）' };

function hit(px, py) {                                         // 楕円の中心からのpx（右・上が正）
  if (Math.hypot(px, py) <= R + 6) return 'orb';
  if ((px / (A + 4)) ** 2 + (py / (B + 4)) ** 2 > 1) return null;
  if (mode === 'hand') return px < 0 ? 'NEXT' : 'END';
  return px < 0 ? (py >= 0 ? 'UL' : 'LL') : (py >= 0 ? 'UR' : 'LR');
}
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), hitPlane = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), new THREE.MeshBasicMaterial({ visible: false })); hitPlane.position.z = 12; root.add(hitPlane);
function local(e) {
  const r = cv.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  cam.updateMatrixWorld(); root.updateMatrixWorld(true); ray.setFromCamera(ptr, cam);
  const h = ray.intersectObject(hitPlane)[0]; return h ? root.worldToLocal(h.point.clone()) : null;
}
let holding = null;
cv.addEventListener('pointerdown', (e) => { const p = local(e); if (!p) return; const k = hit(p.x, p.y); if (!k) return; holding = k; cv.setPointerCapture(e.pointerId); pTarget[k] = 1; });
const release = (e) => { if (!holding) return; const k = holding; holding = null; pTarget[k] = 0; const p = local(e); if (p && hit(p.x, p.y) === k) fire(k, p); };
cv.addEventListener('pointerup', release); cv.addEventListener('pointercancel', () => { if (holding) { pTarget[holding] = 0; holding = null; } });
function fire(k, p) {
  const key2 = k === 'orb' ? (mode === 'hand' ? 'CHAIN' : 'MENU') : k;
  logEl.textContent = '押した：' + names[key2];
  if (k === 'orb') ripple(0, 0, mode === 'hand' ? 0xff9a3c : 0x6fc4ff, R * 2.8);
  else ripple(p.x, p.y, key2 === 'LR' ? 0xff5a4a : key2 === 'NEXT' ? 0xff9a3c : 0x58d4ff, 140);
}
function setMode(v) { mode = v; mTarget = v === 'hand' ? 0 : 1; for (const b of document.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed', b.dataset.mode === v); logEl.textContent = v === 'hand' ? '手札あり：NEXT｜CHAIN｜END' : '手札なし：↶ ⏸ LOG SURRENDER ＋ MENU'; }
for (const b of document.querySelectorAll('[data-mode]')) b.addEventListener('click', () => setMode(b.dataset.mode));
setMode(new URLSearchParams(location.search).get('mode') === 'low' ? 'low' : 'hand'); m = mTarget;

/* ---- 大きさと描画 ---- */
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h, false); cam.aspect = w / h;
  const dist = (h / 2) / Math.tan(cam.fov * Math.PI / 360); cam.position.set(0, 0, dist); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
  const s = Math.min(1, (w - 8) / ((A + 56) * 2)); root.scale.setScalar(s); root.position.y = -4;
}
addEventListener('resize', resize); resize();
let last = performance.now(), T = 0;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; T += dt; T0.value = T;
  FL.value = .96 + .04 * Math.sin(T * 23) * Math.sin(T * 7.3) + (Math.sin(T * 1.3) > .985 ? -.12 : 0);   // かすかなちらつき
  m += (mTarget - m) * Math.min(1, dt * 7); if (Math.abs(mTarget - m) < .001) m = mTarget;
  for (const k in press) press[k] += (pTarget[k] - press[k]) * Math.min(1, dt * 22);
  const ho = clamp(1 - m * 1.6), lo = clamp(m * 1.6 - .6);
  for (const k of ['NEXT', 'END']) { const l = lab[k]; l.material.opacity = ho; l.position.z = Z - press[k] * 4; l.scale.setScalar(1 - press[k] * .05); }
  for (const k of ['UL', 'LL', 'UR', 'LR']) { const l = lab[k]; l.material.opacity = lo; l.position.z = Z - press[k] * 4; l.scale.setScalar(1 - press[k] * .05); }
  orbLab.CHAIN.material.opacity = clamp(1 - m * 2); orbLab.MENU.material.opacity = clamp(m * 2 - 1);
  const cutA = lo * .85; for (const mm of [cutH.material, cutV.material, ...notches.children.map(n => n.material)]) mm.uniforms.al.value = cutA;
  cutH.scale.x = .2 + .8 * lo; cutV.scale.y = .2 + .8 * lo;
  const pu = { L: press.NEXT, R: press.END, UL: press.UL, LL: press.LL, UR: press.UR, LR: press.LR };
  for (const k in regions) regions[k].material.uniforms.al.value = pu[k] * .5;
  // 層が重なって沈む（押した側へ）。正円は輪が縮んで光る
  const so = press.orb, pl = press.NEXT + press.UL + press.LL, pr = press.END + press.UR + press.LR;
  body.position.z = -(pl + pr) * 3; body.rotation.y = (pl - pr) * .02;
  for (const mm of mats.body) mm.uniforms.gain.value = 1 + (pl + pr) * .55;
  for (const mm of mats.orb) mm.uniforms.gain.value = 1 + so * 1.1;
  orb.position.z = -so * 6; orb.scale.setScalar(1 - so * .035);
  const c = ORANGE.clone().lerp(BLUE, m); for (const mm of mats.orb) mm.uniforms.col.value.copy(c);
  meridians.forEach((r, i) => { r.rotation.z = i * Math.PI / 3 + T * .25; r.scale.y = .55 + .45 * Math.abs(Math.cos(T * .6 + i * 1.05)); });
  for (let i = ripples.length - 1; i >= 0; i--) { const r = ripples[i]; r.t += dt / .75; if (r.t >= 1) { root.remove(r.m); r.m.material.dispose(); r.m.geometry.dispose(); ripples.splice(i, 1); continue; }
    const e = 1 - (1 - r.t) ** 3, s = r.size * e + 24; r.m.scale.set(s, s * (r.size > 100 ? 1 : .5), 1); r.m.material.opacity = (1 - r.t) * .85; }
  renderer.render(scene, cam); requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
document.fonts?.load('700 22px Oswald').catch(() => {});
window.__btn3d = { setMode, fire, press: (k) => { pTarget[k] = 1; }, release: (k) => { pTarget[k] = 0; }, get mode() { return mode; } };
