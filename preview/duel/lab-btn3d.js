// 画面下の楕円ボタン（案A）の3D簡易デモ（演出 12-18）
// 素材の割り当て（docs/3d-rules.md）
//  メイン背景＝マットの光る点と枠（CSS＋ホログラムの青）／背景エフェクト＝ボタンの下の青い光だまりと影
//  メインオブジェクト＝金属の楕円ボタン（面取りした厚み＋クロムの縁＋ガラスの面）／メインオブジェクトエフェクト＝流れる光の筋・ガラスの走査線
//  サブオブジェクト＝正円の立体レンズ（台座と縁つき）／メインエフェクト＝押した時の光の波紋・沈み
// 自作の簡易環境（カードの金の環境とは別）。重くしない：影・光は板と光源だけ、にじみの後処理なし。
import * as THREE from 'https://cdnjs.cloudflare.com/ajax/libs/three.js/0.170.0/three.module.min.js';

const A = 172, B = 43, R = 52;          // 楕円の半幅・半高（縦:横＝1:4）、正円の半径（px）
const TILT = 26 * Math.PI / 180;        // 卓のふだんの角度
const FONT = '700 {S}px Oswald, "Arial Narrow", "Helvetica Neue", Arial, sans-serif';

const stage = document.getElementById('stage'), cv = document.getElementById('cv'), logEl = document.getElementById('log');
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(24, 1, 10, 4000);

/* ---- 景色（金属とガラスに映る：暗い青い部屋と、白・水色・橙の細長い明かり） ---- */
function env() {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'varying vec3 p; void main(){ vec3 d = normalize(p); vec3 c = mix(vec3(.01,.025,.07), vec3(.12,.26,.5), smoothstep(-.5,.9,d.y)); gl_FragColor = vec4(c,1.); }' })));
  const panel = (x, y, z, w, h, r, g, b) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  panel(-5, 5, 4, 6, 1.1, 5, 5.4, 6); panel(6, 2, 3, 1, 6, 1.5, 3.6, 5); panel(0, -6, 3, 8, 1, 4.5, 2.6, 1.2); panel(2, 7, -2, 5, 1, 2, 3, 5); panel(-7, -1, 2, 1, 5, 1.2, 2.4, 4);
  const pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(s, .02).texture; pm.dispose(); return t;
}
scene.environment = env(); scene.environmentIntensity = 1.0;
scene.add(new THREE.AmbientLight(0x6f8fc8, .5));
const key = new THREE.DirectionalLight(0xdff0ff, 1.3); key.position.set(-160, 260, 340); scene.add(key);
const moving = new THREE.PointLight(0x9fe2ff, 26000, 700, 1.6); moving.position.set(0, 60, 120); scene.add(moving);
const under = new THREE.PointLight(0x2f9fff, 40000, 500, 1.6); under.position.set(0, -80, 40); scene.add(under);

const root = new THREE.Group(); root.rotation.x = -TILT; scene.add(root);   // 盤面と同じ角度で寝かせる

/* ---- 材料 ---- */
const chrome = new THREE.MeshPhysicalMaterial({ color: 0xcfe6ff, metalness: 1, roughness: .16, clearcoat: 1, clearcoatRoughness: .08, envMapIntensity: 1.5 });
const gun = new THREE.MeshPhysicalMaterial({ color: 0x1a2c4a, metalness: .95, roughness: .34, clearcoat: .6, envMapIntensity: 1.1 });
const glassTex = (() => { const c = document.createElement('canvas'); c.width = 8; c.height = 128; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#2a68b8'); g.addColorStop(.5, '#143a78'); g.addColorStop(1, '#081a40'); x.fillStyle = g; x.fillRect(0, 0, 8, 128);
  for (let i = 0; i < 128; i += 3) { x.fillStyle = 'rgba(255,255,255,.09)'; x.fillRect(0, i, 8, 1); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const glass = new THREE.MeshPhysicalMaterial({ map: glassTex, color: 0x9ab4d8, metalness: 0, roughness: .2, clearcoat: .35, clearcoatRoughness: .08, envMapIntensity: .25, transparent: true, opacity: .96 });

/* ---- 形づくり ---- */
const ell = (a, b, n = 96) => { const p = []; for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2; p.push(new THREE.Vector2(Math.cos(t) * a, Math.sin(t) * b)); } return p; };
const ext = (shape, depth, bev, mat) => { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 5, curveSegments: 64 }); return new THREE.Mesh(g, mat); };

// 楕円の本体（暗い金属の厚み）＋クロムの縁＋ガラスの面
const body = new THREE.Group(); root.add(body);
const base = ext(new THREE.Shape(ell(A - 4, B - 4)), 10, 4, gun); base.position.z = 0; body.add(base);
const rimShape = new THREE.Shape(ell(A, B)); rimShape.holes.push(new THREE.Path(ell(A - 8, B - 8).reverse()));
const rim = ext(rimShape, 7, 2.2, chrome); rim.position.z = 8; body.add(rim);
const face = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(ell(A - 7, B - 7)), 64), glass); face.position.z = 17.5; body.add(face);
const inset = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(ell(A - 11, B - 11)), 64), new THREE.MeshBasicMaterial({ color: 0x3fb4ff, transparent: true, opacity: .06, blending: THREE.AdditiveBlending, depthWrite: false })); inset.position.z = 18; body.add(inset);

// 光の筋（ガラスの上を流れる）
const sweepMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, a: { value: 1 } },
  vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `uniform float t,a; varying vec2 v; void main(){ float x = v.x + v.y * .9; float p = mod(t * 120., 560.) - 280.; float d = abs(x - p); float s = exp(-d*d/260.) * .22 + exp(-d*d/40.) * .16;
    gl_FragColor = vec4(vec3(.55,.85,1.) * s * a, s * a); }` });
const sweep = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(ell(A - 9, B - 9)), 64), sweepMat); sweep.position.z = 18.6; body.add(sweep);

// 4つに分ける細い光の線（手札なしの時だけ現れる）
const cutMat = () => new THREE.MeshBasicMaterial({ color: 0x9fe6ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
const cutH = new THREE.Mesh(new THREE.PlaneGeometry(2 * (A - 12), 1.8), cutMat()), cutV = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2 * (B - 8)), cutMat());
cutH.position.z = cutV.position.z = 19; body.add(cutH, cutV);

// 区画の光（押した所だけ明るくなる）
const region = (pred, extra) => { const pts = ell(A - 8, B - 8, 120).filter(pred).concat(extra); const sh = new THREE.Shape(pts); return new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: 0x8fe0ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); };
const V = (x, y) => new THREE.Vector2(x, y);
const regions = {
  L: region(p => p.x <= 0, [V(0, -B + 8), V(0, B - 8)]), R: region(p => p.x >= 0, [V(0, B - 8), V(0, -B + 8)]),
  UL: region(p => p.x <= 0 && p.y >= 0, [V(0, 0)]), LL: region(p => p.x <= 0 && p.y <= 0, [V(0, 0)]),
  UR: region(p => p.x >= 0 && p.y >= 0, [V(0, 0)]), LR: region(p => p.x >= 0 && p.y <= 0, [V(0, 0)]),
};
for (const m of Object.values(regions)) { m.position.z = 18.8; body.add(m); }
regions.LR.material.color.set(0xff7a6a);

// 正円：台座＋縁＋立体のレンズ
const orb = new THREE.Group(); root.add(orb);
const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(R + 7, R + 10, 14, 96).rotateX(Math.PI / 2), gun); pedestal.position.z = 7; orb.add(pedestal);
const ring = new THREE.Mesh(new THREE.TorusGeometry(R + 2, 4.2, 28, 120), chrome); ring.position.z = 15; orb.add(ring);
const lensMat = new THREE.MeshPhysicalMaterial({ color: 0xff6a12, emissive: 0xc24a08, emissiveIntensity: .75, metalness: .05, roughness: .22, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: .75, transparent: true, opacity: .94 });
const lens = new THREE.Mesh(new THREE.SphereGeometry(R, 72, 36).scale(1, 1, .42), lensMat); lens.position.z = 15; orb.add(lens);
const lensGlow = new THREE.Mesh(new THREE.CircleGeometry(R - 1, 64), new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: .0, blending: THREE.AdditiveBlending, depthWrite: false })); lensGlow.position.z = 29; orb.add(lensGlow);
const ORANGE = new THREE.Color(0xff6a12), ORANGE_E = new THREE.Color(0xc24a08), BLUE = new THREE.Color(0x3a8cf0), BLUE_E = new THREE.Color(0x0b4aa8);

/* ---- 影と光だまり（マットの上に敷く） ---- */
const blob = (c0, c1) => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const g = x.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, c0); g.addColorStop(1, c1); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blob('rgba(0,0,0,.78)', 'rgba(0,0,0,0)'), transparent: true, depthWrite: false })); shadow.scale.set(A * 2 + 70, B * 2 + 60, 1); shadow.position.set(6, -12, -3); root.add(shadow);
const pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blob('rgba(70,170,255,.55)', 'rgba(70,170,255,0)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); pool.scale.set(A * 2 + 120, B * 2 + 110, 1); pool.position.z = -2; root.add(pool);
const orbShadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shadow.material); orbShadow.scale.set(R * 2 + 50, R * 2 + 44, 1); orbShadow.position.set(5, -10, -2); orb.add(orbShadow);

/* ---- 文字（英語700。板に貼る） ---- */
const SC = 3;
function tex(w, h, draw) { const c = document.createElement('canvas'); c.width = w * SC; c.height = h * SC; const x = c.getContext('2d'); x.scale(SC, SC); x.textAlign = 'center'; x.textBaseline = 'middle'; draw(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function word(text, size, col, glow, w = 150, h = 44) {
  return tex(w, h, (x) => { x.font = FONT.replace('{S}', size); x.letterSpacing = size * .1 + 'px';
    x.lineJoin = 'round'; x.lineWidth = size * .2; x.strokeStyle = 'rgba(3,12,36,.92)'; x.strokeText(text, w / 2, h / 2 + 1); x.shadowColor = glow; x.shadowBlur = 10; x.fillStyle = col; x.fillText(text, w / 2, h / 2 + 1); x.shadowBlur = 3; x.fillText(text, w / 2, h / 2 + 1); x.shadowBlur = 0; x.fillStyle = col; x.fillText(text, w / 2, h / 2 + 1); });
}
const icon = (kind, col, glow) => tex(48, 40, (x) => { x.strokeStyle = x.fillStyle = col; x.lineWidth = 4.2; x.lineCap = 'round'; x.lineJoin = 'round'; x.shadowColor = glow; x.shadowBlur = 9;
  if (kind === 'undo') { x.beginPath(); x.arc(24, 22, 11, Math.PI * 1.15, Math.PI * 0.2 + Math.PI * 2, false); x.stroke(); x.beginPath(); x.moveTo(8.5, 8); x.lineTo(11, 20); x.lineTo(22, 14); x.closePath(); x.fill(); }
  else { x.fillRect(14, 9, 6.5, 22); x.fillRect(27.5, 9, 6.5, 22); } });
const mkPlane = (map, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); m.position.set(x, y, z); m.renderOrder = 5; return m; };
const Z = 20.5;
const W = '#ffffff', CY = 'rgba(110,215,255,1)', OR = '#ffd9b0', ORG = 'rgba(255,170,90,1)', RD = '#ffc4bb', RDG = 'rgba(255,80,60,1)';
const lab = {
  NEXT: mkPlane(word('NEXT', 25, OR, ORG), 150, 44, -(A - R) / 2 - R + 20, 0, Z),
  END: mkPlane(word('END', 25, W, CY), 150, 44, (A - R) / 2 + R - 20, 0, Z),
  UL: mkPlane(icon('undo', W, CY), 48, 40, -(R + 52), B * .46, Z), LL: mkPlane(icon('pause', W, CY), 48, 40, -(R + 52), -B * .46, Z),
  UR: mkPlane(word('LOG', 21, W, CY, 90, 36), 90, 36, R + 56, B * .46, Z), LR: mkPlane(word('SURRENDER', 17, RD, RDG, 140, 34), 140, 34, R + 60, -B * .46, Z),
};
for (const m of Object.values(lab)) body.add(m);
const orbLab = { CHAIN: mkPlane(word('CHAIN', 22, W, 'rgba(60,20,0,1)', 130, 44), 130, 44, 0, 0, 39), MENU: mkPlane(word('MENU', 22, W, 'rgba(0,20,70,1)', 130, 44), 130, 44, 0, 0, 39) };
for (const m of Object.values(orbLab)) { m.renderOrder = 6; orb.add(m); }

/* ---- 押した時の光の波紋 ---- */
const ripples = [];
const ripTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const g = x.createRadialGradient(64, 64, 30, 64, 64, 62); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.78, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
function ripple(x, y, color, size) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: ripTex, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  m.position.set(x, y, 21); m.renderOrder = 4; root.add(m); ripples.push({ m, t: 0, size });
}

/* ---- 状態 ---- */
let mode = 'hand', m = 0, mTarget = 0;                       // m：0=手札あり、1=手札なし
const press = { orb: 0, NEXT: 0, END: 0, UL: 0, LL: 0, UR: 0, LR: 0 }, pTarget = { ...press };
const clamp = (v) => Math.min(1, Math.max(0, v)), lerp = (a, b, t) => a + (b - a) * t;
const names = { NEXT: 'NEXT（次のフェイズへ）', END: 'END（ターン終了）', CHAIN: 'CHAIN（チェーンを組む）', MENU: 'MENU（メニュー）', UL: '↶（ひとつ戻る）', LL: '⏸（一時停止）', UR: 'LOG（ログ）', LR: 'SURRENDER（降参）' };

function hit(px, py) {                                         // 楕円の中心からのpx（右・上が正）
  const d = Math.hypot(px, py);
  if (d <= R + 6) return 'orb';
  if ((px / (A + 4)) ** 2 + (py / (B + 4)) ** 2 > 1) return null;
  if (mode === 'hand') return px < 0 ? 'NEXT' : 'END';
  return (px < 0 ? 'L' : 'R') === 'L' ? (py >= 0 ? 'UL' : 'LL') : (py >= 0 ? 'UR' : 'LR');
}
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), hitPlane = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), new THREE.MeshBasicMaterial({ visible: false })); hitPlane.position.z = 18; root.add(hitPlane);
function local(e) {
  const r = cv.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  cam.updateMatrixWorld(); root.updateMatrixWorld(true); ray.setFromCamera(ptr, cam);
  const h = ray.intersectObject(hitPlane)[0]; if (!h) return null; const p = root.worldToLocal(h.point.clone()); return p;
}
let holding = null;
cv.addEventListener('pointerdown', (e) => { const p = local(e); if (!p) return; const k = hit(p.x, p.y); if (!k) return; holding = k; cv.setPointerCapture(e.pointerId); pTarget[k] = 1; moving.position.x = p.x; });
const release = (e) => { if (!holding) return; const k = holding; holding = null; pTarget[k] = 0; const p = local(e); if (p && hit(p.x, p.y) === k) fire(k, p); };
cv.addEventListener('pointerup', release); cv.addEventListener('pointercancel', () => { if (holding) { pTarget[holding] = 0; holding = null; } });
cv.addEventListener('pointermove', (e) => { const p = local(e); if (p) moving.position.x = lerp(moving.position.x, p.x, .5); });
function fire(k, p) {
  const key2 = k === 'orb' ? (mode === 'hand' ? 'CHAIN' : 'MENU') : k;
  logEl.textContent = '押した：' + names[key2];
  if (k === 'orb') ripple(0, 0, mode === "hand" ? 0xffa050 : 0x6fb4ff, R * 2.6);
  else ripple(p.x, p.y, key2 === 'LR' ? 0xff6a5a : 0x7fd8ff, 150);
}
function setMode(v) { mode = v; mTarget = v === 'hand' ? 0 : 1; for (const b of document.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed', b.dataset.mode === v); logEl.textContent = v === 'hand' ? '手札あり：NEXT｜CHAIN｜END' : '手札なし：↶ ⏸ LOG SURRENDER ＋ MENU'; }
for (const b of document.querySelectorAll('[data-mode]')) b.addEventListener('click', () => setMode(b.dataset.mode));
setMode(new URLSearchParams(location.search).get('mode') === 'low' ? 'low' : 'hand'); m = mTarget;

/* ---- 大きさと描画 ---- */
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h, false); cam.aspect = w / h;
  const dist = (h / 2) / Math.tan(cam.fov * Math.PI / 360); cam.position.set(0, 0, dist); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
  const s = Math.min(1, (w - 8) / (A * 2 + 20)); root.scale.setScalar(s); root.position.y = -4;
}
addEventListener('resize', resize); resize();
let last = performance.now(), T = 0;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; T += dt;
  m += (mTarget - m) * Math.min(1, dt * 7); if (Math.abs(mTarget - m) < .001) m = mTarget;
  for (const k in press) press[k] += (pTarget[k] - press[k]) * Math.min(1, dt * 22);
  const ho = clamp(1 - m * 1.6), lo = clamp(m * 1.6 - .6);
  for (const k of ['NEXT', 'END']) { const l = lab[k]; l.material.opacity = ho; l.position.z = Z - press[k] * 3; l.scale.setScalar(1 - press[k] * .06); }
  for (const k of ['UL', 'LL', 'UR', 'LR']) { const l = lab[k]; l.material.opacity = lo; l.position.z = Z - press[k] * 3; l.scale.setScalar(1 - press[k] * .06); }
  orbLab.CHAIN.material.opacity = clamp(1 - m * 2); orbLab.MENU.material.opacity = clamp(m * 2 - 1);
  cutH.material.opacity = cutV.material.opacity = lo * .8; cutH.scale.x = cutV.scale.y = .2 + .8 * lo;
  regions.L.material.opacity = press.NEXT * .2; regions.R.material.opacity = press.END * .2;
  regions.UL.material.opacity = press.UL * .2; regions.LL.material.opacity = press.LL * .2; regions.UR.material.opacity = press.UR * .2; regions.LR.material.opacity = press.LR * .2;
  const so = press.orb; orb.position.z = -so * 7; lensMat.emissiveIntensity = .75 + so * 1.3 + Math.sin(T * 2.2) * .08; lensGlow.material.opacity = so * .35;
  lensMat.color.copy(ORANGE).lerp(BLUE, m); lensMat.emissive.copy(ORANGE_E).lerp(BLUE_E, m);
  // 楕円全体も、押した側へ少し沈む
  const pl = press.NEXT + press.UL + press.LL, pr = press.END + press.UR + press.LR, pa = pl + pr;
  body.position.z = -pa * 2.2; body.rotation.y = (pl - pr) * .018; body.rotation.x = 0;
  sweepMat.uniforms.t.value = T; moving.position.y = 50 + Math.sin(T * .8) * 20; moving.position.x = lerp(moving.position.x, Math.sin(T * .5) * 120, .02);
  under.color.copy(new THREE.Color(0x2f9fff)).lerp(new THREE.Color(0xff8a3a), 1 - m).lerp(new THREE.Color(0x2f9fff), m);
  pool.material.color.set(0xffffff);
  for (let i = ripples.length - 1; i >= 0; i--) { const r = ripples[i]; r.t += dt / .7; if (r.t >= 1) { root.remove(r.m); r.m.material.dispose(); r.m.geometry.dispose(); ripples.splice(i, 1); continue; }
    const e = 1 - (1 - r.t) ** 3; r.m.scale.set(r.size * e + 20, (r.size * e + 20) * (r.size > 100 ? 1 : .5), 1); r.m.material.opacity = (1 - r.t) * .55; }
  renderer.render(scene, cam); requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
document.fonts?.load('700 22px Oswald').catch(() => {});
window.__btn3d = { setMode, fire, press: (k) => { pTarget[k] = 1; }, release: (k) => { pTarget[k] = 0; }, get mode() { return mode; } };
