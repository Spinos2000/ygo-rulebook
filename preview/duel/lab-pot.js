// 強欲で謙虚な壺（3D）。合格した2Dの流れ（左が緑と黒・右が青と白の渦 → 山札の上の3枚が右から表に → 1枚選ぶ）はそのまま、真ん中に立体の壺を足した（顔は付けず、形と金の装飾を作り込む：先輩 12-04）
import { solidify } from './lab-solid.js';
import { THREE, BOARD, environment, bloomPipeline, LIGHT } from './lab-3d.js';
import { debris, fitTable, tableRect, cardFace, cardBack, table } from './lab-momo.js?v=20261204202640';
import { clamp, seg, io, out, inn, lerp, SEEDS, dotCanvas, fail } from './lab-common.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const FLIP = 2600, READY = 3700;

/* ---- 壺：台座・くびれ・ふくらんだ胴・肩・細い首・反り返った口。右半分は青白（謙虚）、左半分は深い緑（強欲）の釉薬に、金の彫り飾り ---- */
const PROFILE = [[.001, -.62], [.27, -.62], [.31, -.59], [.3, -.555], [.2, -.53], [.14, -.48], [.15, -.45], [.2, -.43], [.3, -.38], [.43, -.28], [.52, -.14], [.55, -.01], [.53, .11], [.46, .22], [.35, .3], [.24, .35], [.185, .41], [.175, .47], [.2, .53], [.29, .59], [.35, .62], [.33, .64], [.27, .62]];
/** 高さ y の太さ（胴の一番ふくらむ所まわりで使う） */
const radius = y => { for (let i = 1; i < PROFILE.length; i++) { const [r0, y0] = PROFILE[i - 1], [r1, y1] = PROFILE[i]; if (y <= y1 && y1 > y0) return lerp(r0, r1, clamp((y - y0) / (y1 - y0))); } return .27; };
const surf = (y, a, off = 0) => { const r = radius(y) + off; return V(Math.sin(a) * r, y, Math.cos(a) * r); };
/** 胴の模様。bump=true の時は盛り上がり用の白黒 */
function glazeCanvas(curve, bump) {
  const W = 2048, H = 1024, c = cv(W, H), x = c.getContext('2d');
  // curve の何番目がその高さか → 絵の中の縦の位置
  const vy = y => { for (let i = 1; i < curve.length; i++) if (curve[i].y >= y && curve[i - 1].y < y) return H * (1 - (i - 1 + (y - curve[i - 1].y) / (curve[i].y - curve[i - 1].y)) / (curve.length - 1)); return y < 0 ? H : 0; };
  const half = (x0, top, bottom) => { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, top); g.addColorStop(1, bottom); x.fillStyle = bump ? '#404040' : g; x.fillRect(x0, 0, W / 2, H); };
  half(0, '#e4f2ff', '#7ea8d8'); half(W / 2, '#1f8a4c', '#06301c');
  // 釉薬のまだら
  if (!bump) for (let i = 0; i < 380; i++) { const [a, b, d] = SEEDS[i], px = a * W, py = b * H, r = 20 + d * 90, g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, px < W / 2 ? 'rgba(255,255,255,.18)' : (i % 2 ? 'rgba(120,230,150,.14)' : 'rgba(0,10,5,.22)')); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); }
  const gold = bump ? '#ffffff' : '#e8bc54', deep = bump ? '#a0a0a0' : '#8a6414';
  x.strokeStyle = gold; x.fillStyle = gold; x.lineCap = 'round'; x.lineJoin = 'round';
  const band = (y0, y1) => { const a = vy(y1), b = vy(y0); x.lineWidth = 6; for (const y of [a, b]) { x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); } return [a, b, (a + b) / 2, b - a]; };
  // 肩：唐草（つるが巻く）
  { const [, , m, h] = band(.13, .27); x.lineWidth = 5; for (let i = 0; i < 16; i++) { const px = i * W / 16; x.beginPath(); x.moveTo(px, m + h * .3); x.bezierCurveTo(px + 40, m - h * .55, px + 100, m - h * .35, px + 86, m + h * .05); x.bezierCurveTo(px + 76, m + h * .28, px + 48, m + h * .12, px + 62, m - h * .06); x.stroke(); x.beginPath(); x.moveTo(px + 86, m + h * .05); x.quadraticCurveTo(px + 105, m + h * .45, px + 128, m + h * .3); x.stroke(); x.beginPath(); x.ellipse(px + 28, m - h * .22, 9, 18, .8, 0, 7); x.fill(); } }
  // 胴の中ほど：ひし形の格子と丸い飾り
  { const [a, b, m, h] = band(-.12, .09); x.lineWidth = 4; x.strokeStyle = deep; for (let i = 0; i < 32; i++) { const px = i * W / 32; x.beginPath(); x.moveTo(px, a + 8); x.lineTo(px + W / 32, b - 8); x.moveTo(px + W / 32, a + 8); x.lineTo(px, b - 8); x.stroke(); }
    x.strokeStyle = gold; for (let i = 0; i < 8; i++) { const px = i * W / 8 + W / 16; x.fillStyle = bump ? '#202020' : (px < W / 2 ? '#bcd8f4' : '#0c4a2a'); x.beginPath(); x.arc(px, m, h * .42, 0, 7); x.fill(); x.lineWidth = 7; x.stroke(); x.lineWidth = 3; x.beginPath(); x.arc(px, m, h * .31, 0, 7); x.stroke(); x.fillStyle = gold; for (let k = 0; k < 8; k++) { const g = k / 8 * Math.PI * 2; x.beginPath(); x.ellipse(px + Math.cos(g) * h * .16, m + Math.sin(g) * h * .16, h * .13, h * .05, g, 0, 7); x.fill(); } x.beginPath(); x.arc(px, m, h * .06, 0, 7); x.fill(); } }
  // 胴の下：立ち上がる蓮の花びら
  { const b = vy(-.43), t = vy(-.17); x.lineWidth = 5; for (let i = 0; i < 24; i++) { const px = i * W / 24, w = W / 24; for (const [k, hh] of [[.04, 1], [.22, .7]]) { x.beginPath(); x.moveTo(px + w * k, b); x.quadraticCurveTo(px + w * k, b - (b - t) * hh * .65, px + w / 2, b - (b - t) * hh); x.quadraticCurveTo(px + w * (1 - k), b - (b - t) * hh * .65, px + w * (1 - k), b); x.stroke(); } x.beginPath(); x.arc(px, t + 14, 6, 0, 7); x.fill(); } }
  // 首：縦の筋と雷文
  { const [a, b, m, h] = band(.38, .48); x.lineWidth = 4; for (let i = 0; i < 40; i++) { const px = i * W / 40, w = W / 40; x.beginPath(); x.moveTo(px, m + h * .3); x.lineTo(px, m - h * .3); x.lineTo(px + w * .7, m - h * .3); x.lineTo(px + w * .7, m + h * .1); x.lineTo(px + w * .35, m + h * .1); x.stroke(); } }
  // 台座の帯
  { const [, , m] = band(-.61, -.56); for (let i = 0; i < 48; i++) { x.beginPath(); x.arc(i * W / 48, m, 6, 0, 7); x.fill(); } }
  return c;
}
function buildPot() {
  const pot = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc45a, metalness: 1, roughness: .24 });
  const old = new THREE.MeshStandardMaterial({ color: 0xa87420, metalness: 1, roughness: .38 });
  const dark = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide });
  const gemG = new THREE.MeshStandardMaterial({ color: 0x063018, metalness: .3, roughness: .08, emissive: 0x18c860, emissiveIntensity: 1.2 });
  const gemB = new THREE.MeshStandardMaterial({ color: 0x082040, metalness: .3, roughness: .08, emissive: 0x4aa0ff, emissiveIntensity: 1.2 });
  const add = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); pot.add(o); return o; };
  const curve = new THREE.SplineCurve(PROFILE.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(160);
  const map = new THREE.CanvasTexture(glazeCanvas(curve, false)); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const bumpMap = new THREE.CanvasTexture(glazeCanvas(curve, true));
  const body = new THREE.MeshStandardMaterial({ map, bumpMap, bumpScale: 5, metalness: .55, roughness: .22, side: THREE.DoubleSide });
  add(new THREE.LatheGeometry(curve, 96), body);
  add(new THREE.CircleGeometry(.27, 48), dark, 0, .6, 0).rotation.x = -Math.PI / 2;
  const ring = (y, r, t, m = gold) => { add(new THREE.TorusGeometry(r, t, 14, 80), m, 0, y, 0).rotation.x = Math.PI / 2; };
  ring(.63, .342, .022); ring(.53, .202, .016); ring(.355, .238, .024); ring(.1, radius(.1) + .006, .016); ring(-.13, radius(-.13) + .006, .016); ring(-.43, .2, .022); ring(-.505, .163, .02, old); ring(-.6, .31, .026);
  // 粒の列（ふち・肩・台座）
  const bead = new THREE.SphereGeometry(1, 10, 8);
  const beads = (y, r, n, s, m = gold) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, o = add(bead, m, Math.sin(a) * r, y, Math.cos(a) * r); o.scale.setScalar(s); } };
  beads(.607, .34, 48, .014); beads(.335, .27, 40, .017); beads(-.575, .322, 44, .015); beads(-.465, .17, 26, .014, old);
  // 口の反り返った花びら飾り
  const petal = new THREE.ConeGeometry(.032, .1, 4);
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, o = add(petal, gold, Math.sin(a) * .362, .668, Math.cos(a) * .362); o.rotation.set(Math.cos(a) * .55, 0, -Math.sin(a) * .55); }
  // 胴の下の縦の浮き彫り（リブ）
  for (let i = 0; i < 24; i++) { const a = (i + .5) / 24 * Math.PI * 2; add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([-.42, -.36, -.3, -.24, -.19].map(y => surf(y, a, .004))), 12, .008, 6), old); }
  // 肩の宝石（右は青、左は緑）と、その台座
  for (let i = 0; i < 12; i++) {
    const a = (i + .5) / 12 * Math.PI * 2, p = surf(.29, a, .016), m = Math.sin(a) > 0 ? gemB : gemG;
    const j = add(new THREE.OctahedronGeometry(.032, 1), m, p.x, p.y, p.z); j.scale.set(1, 1.25, .7); j.lookAt(p.x * 2, p.y + .3, p.z * 2);
    const s = add(new THREE.TorusGeometry(.038, .008, 8, 20), gold, p.x, p.y, p.z); s.lookAt(p.x * 2, p.y + .3, p.z * 2);
  }
  // 正面と背面の大きな紋章：金の輪と光芒の中に、緑と青を合わせた大きな宝石
  for (const a of [0, Math.PI]) {
    const g = new THREE.Group(); const p = surf(-.015, a, .02); g.position.copy(p); g.lookAt(p.x * 2, p.y, p.z * 2); pot.add(g);
    const put = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
    put(new THREE.TorusGeometry(.12, .018, 12, 48), gold); put(new THREE.TorusGeometry(.086, .008, 10, 40), old, 0, 0, .012);
    for (let i = 0; i < 12; i++) { const r = i / 12 * Math.PI * 2, c = put(new THREE.ConeGeometry(.016, i % 3 ? .05 : .085, 6), gold, Math.cos(r) * .15, Math.sin(r) * .15, -.012); c.rotation.z = r - Math.PI / 2; }
    for (const [side, m] of [[1, gemB], [-1, gemG]]) { const half = put(new THREE.SphereGeometry(.07, 20, 16, side > 0 ? Math.PI / 2 : -Math.PI / 2, Math.PI), m, 0, 0, .004); half.scale.z = .55; }
    put(new THREE.BoxGeometry(.012, .15, .014), gold, 0, 0, .045);
  }
  // 取っ手：肩から大きく弧を描いて首へ。両端はくるりと巻く
  for (const s of [-1, 1]) {
    const path = new THREE.CatmullRomCurve3([[.47, .13], [.57, .12], [.58, .18], [.52, .2], [.5, .16], [.58, .09], [.68, .2], [.67, .38], [.55, .5], [.38, .53], [.24, .5], [.22, .47]].map(([x, y]) => V(s * x, y, 0)), false, 'catmullrom', .4);
    add(new THREE.TubeGeometry(path, 90, .026, 12), gold);
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[.69, .22], [.74, .3], [.71, .36], [.67, .33], [.69, .29]].map(([x, y]) => V(s * x, y, 0))), 30, .014, 8), old);
    for (const [x, y, r] of [[.66, .41, .04], [.575, .485, .028]]) { const b = add(bead, gold, s * x, y, 0); b.scale.setScalar(r); }
    const j = add(new THREE.OctahedronGeometry(.034, 1), s > 0 ? gemB : gemG, s * .675, .26, .02); j.scale.set(1, 1.4, 1);
  }
  return { pot, mats: [body, gold, old, gemG, gemB, gemG] };
}

async function main() {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', alpha: BOARD });
  if (BOARD) renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(1.75, devicePixelRatio || 1));
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, .1, 100);
  scene.environment = environment(renderer);
  const post = bloomPipeline(renderer);
  const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

  // 背景の渦：左は濃い緑と黒（強欲）、右は薄い青と白（謙虚）。全部その場で描く
  const bu = { time: { value: 0 }, born: { value: 0 }, alpha: { value: 1 }, aspect: { value: 1 }, center: { value: new THREE.Vector2(.5, .56) }, area: { value: new THREE.Vector4(0, 0, 1, 1) } };
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 60, 100), new THREE.ShaderMaterial({ uniforms: bu, depthTest: false, depthWrite: false, blending: THREE.NoBlending, defines: { ...(BOARD ? { BOARD: 1 } : {}), ...(LIGHT ? { LIGHT: 1 } : {}) },
    // 渦の腕は手前へ盛り上がり（大きく見える）、中心は奥へ落ちる。斜面に光が当たる
    vertexShader: `varying vec2 v; varying float lit; uniform float time, born, aspect; uniform vec2 center;
      void main(){ v = uv; vec2 p = (v - center) * vec2(aspect, 1.); float r = length(p), a = atan(p.y, p.x), w = a * 5. + r * 17. - time * 1.9;
        float h = (.5 + .5 * sin(w)) * smoothstep(.03, .25, r) * born; lit = 1. + .38 * cos(w) * smoothstep(.03, .25, r);
        float depth = 1. - .13 * h + .1 * exp(-r * r * 30.);
        gl_Position = vec4(position.xy * 1.12, 0., depth); }`,
    fragmentShader: `varying vec2 v; varying float lit; uniform float time, born, alpha, aspect; uniform vec2 center; uniform vec4 area;
      vec3 lin(float r, float g, float b){ return pow(vec3(r, g, b) / 255., vec3(2.2)); }
      float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
      vec3 side(vec3 l, vec3 m, vec3 r){ float x = v.x; return x < .5 ? mix(l, m, smoothstep(.3, .5, x)) : mix(m, r, smoothstep(.5, .7, x)); }
      void main(){
        vec2 p = (v - center) * vec2(aspect, 1.); float r = length(p), a = atan(p.y, p.x);
        #ifdef LIGHT
        float n = .5 + .28 * sin(p.x * 11. + time * .5) * sin(p.y * 9. - time * .4); // スマホ用は軽い揺らぎ
        #else
        float n = noise(p * 5. + vec2(time * .3, -time * .2)) * .6 + noise(p * 11. - time * .4) * .4;
        #endif
        float w = a * 5. + r * 17. - time * 1.9 + n * 2.4;
        float arm = pow(.5 + .5 * sin(w), 2.), thin = pow(.5 + .5 * sin(w + 1.3), 14.);
        vec3 c = side(lin(6.,32.,15.), lin(74.,138.,138.), lin(150.,190.,235.));
        c = mix(c, side(lin(0.,0.,0.), lin(20.,64.,74.), lin(100.,165.,230.)), pow(.5 + .5 * sin(w + 3.1), 2.) * .85);
        c = mix(c, side(lin(20.,112.,52.), lin(111.,192.,176.), lin(240.,248.,255.)), arm * (.45 + .4 * n));
        c += side(lin(47.,154.,85.), lin(150.,180.,200.), lin(255.,255.,255.)) * thin * .5;
        c += lin(200.,245.,255.) * exp(-r * r * 22.) * .5;
        c *= mix(1., .55, smoothstep(.35, .75, v.x)) * lit;
        float edge = born * 1.6 - r; c = mix(vec3(0.), c, smoothstep(0., .35, edge));
        #ifdef BOARD
          // 卓の上では渦を半透明にして、盤面が透ける
          float inside = smoothstep(0., .04, v.x - area.x) * smoothstep(0., .04, area.z - v.x) * smoothstep(0., .03, v.y - area.y) * smoothstep(0., .03, area.w - v.y);
          gl_FragColor = vec4(c, alpha * smoothstep(0., .2, edge + .001) * .78 * inside);
        #else
          gl_FragColor = vec4(mix(lin(10.,34.,24.), c, alpha * smoothstep(0., .2, edge + .001)), 1.);
        #endif
      }` }));
  bg.frustumCulled = false; bg.renderOrder = -1; scene.add(bg);

  scene.add(new THREE.AmbientLight(0xffffff, .35));
  const sun = new THREE.DirectionalLight(0xfff4e0, 1.6); sun.position.set(-1, 2, 3); scene.add(sun);
  const lg = new THREE.PointLight(0x30ff80, 2.2, 4, 1.2); lg.position.set(-1, .6, .4); scene.add(lg);
  const lb = new THREE.PointLight(0x9fd0ff, 2.2, 4, 1.2); lb.position.set(1, .6, .4); scene.add(lb);

  const { pot, mats } = buildPot(); scene.add(pot);
  const dot = tex(dotCanvas());
  const N = 260, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N), pu = { map: { value: dot }, px: { value: 1 } };
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(col, 3)); pg.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const points = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: pu, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
    vertexShader: 'attribute float size; uniform float px; varying vec3 c; void main(){ c = color; vec4 mv = modelViewMatrix * vec4(position,1.); gl_PointSize = size * px / -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform sampler2D map; varying vec3 c; void main(){ gl_FragColor = vec4(c, texture2D(map, gl_PointCoord).a); }' }));
  points.frustumCulled = false; scene.add(points);

  const back = tex(cardBack()), geo = new THREE.PlaneGeometry(.72, .72 * 344 / 236);
  const cards = ['4342', '4861', '5503'].map(code => {
    const g = new THREE.Group();
    const f = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex(cardFace(code)), transparent: true }));
    const b = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: back, transparent: true })); b.rotation.y = Math.PI;
    g.add(f, b); scene.add(g); return g;
  });

  let W = 0, H = 0, viewH = 4, t0 = null, pick = -1, pickAt = 0;
  const layout = () => {
    W = innerWidth; H = innerHeight; renderer.setSize(W, H, false); camera.aspect = W / H;
    const fit = fitTable(W, H, 2.7, 3.9), px = fit ? fit.px : Math.min(W / 2.6, H / 4.4), tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); viewH = H / px;
    camera.position.set(fit ? fit.x : 0, fit ? fit.y : 0, viewH / 2 / tan); camera.updateProjectionMatrix(); bu.aspect.value = W / H;
    const r = tableRect();
    if (r) { bu.center.value.set((r.left + r.width / 2) / W, 1 - (r.top + r.height / 2) / H); bu.area.value.set(r.left / W, 1 - (r.top + r.height) / H, (r.left + r.width) / W, 1 - r.top / H); }
    const buf = renderer.getDrawingBufferSize(new THREE.Vector2()); post.size(buf.x, buf.y); pu.px.value = buf.y / 2 / tan;
  };

  const say = document.getElementById('say'), hud = document.getElementById('ms');
  const params = new URLSearchParams(location.search), fixed = params.get('t'), fixedPick = params.get('pick');
  let now = 0;
  const time = () => fixed === null ? now - t0 : Number(fixed);
  document.getElementById('again').addEventListener('click', () => { t0 = null; pick = -1; });
  const ray = new THREE.Raycaster();
  renderer.domElement.addEventListener('pointerdown', e => {
    if (pick >= 0 || t0 === null || time() < READY) return;
    ray.setFromCamera(new THREE.Vector2(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2), camera);
    const i = cards.findIndex(c => ray.intersectObject(c, true).length); if (i >= 0) { pick = i; pickAt = time(); }
  });

  const draw = (t, picked, since) => {
    const clock = performance.now() / 1000, end = table ? io(seg(t, 2300, 3300)) : picked >= 0 ? io(seg(since, 900, 2700)) : 0;
    bu.time.value = clock; bu.born.value = out(seg(t, 0, 900)); bu.alpha.value = 1 - end;
    lg.intensity = lb.intensity = 2.2 * (1 - end);

    // 壺：渦の中から回りながら浮かび上がる → ふるえて3枚を吐き出す → 後ろへ下がる
    const rise = out(seg(t, 350, 1400)), shake = Math.sin(t / 24) * .09 * seg(t, 1250, 1500) * (1 - seg(t, 1500, 2100)), step = io(seg(t, 2100, 2800));
    const squash = Math.sin(seg(t, 1450, 1850) * Math.PI) * .14;
    pot.visible = rise > 0 && end < 1;
    pot.position.set(0, lerp(lerp(-.9, .2, rise), .88, step) + Math.sin(clock * 1.6) * .025 - end * 1.2, lerp(-.2, -.35, step));
    pot.rotation.set(.3, (1 - rise) * Math.PI * 3 + Math.sin(clock * .9) * .22 + end * 3, shake);
    const s = rise * lerp(1.35, .85, step) * (1 - end);
    pot.scale.set(s * (1 + squash), s * (1 - squash), s * (1 + squash));
    mats[3].emissiveIntensity = .8 + 1.4 * Math.abs(Math.sin(clock * 2.4)); mats[4].emissiveIntensity = .8 + 1.4 * Math.abs(Math.cos(clock * 2.4));

    cards.forEach((c, i) => {
      const x = (i - 1) * .8, start = 1550 + i * 170, fly = seg(t, start, start + 750), e = out(fly);
      const flip = table ? 0 : io(seg(t, FLIP + (2 - i) * 260, FLIP + (2 - i) * 260 + 380)); // 右のカードから表になる
      c.visible = t >= start && !(table && end > .6);
      const idle = Math.sin(clock * 1.8 + i * 2) * .025 * seg(t, READY - 300, READY);
      c.position.set(lerp(0, x, e), lerp(.9, -.4, e) + Math.sin(fly * Math.PI) * .75 + idle, lerp(-.3, .15, e) + Math.sin(flip * Math.PI) * .3);
      c.rotation.set((1 - e) * 2.2, Math.PI * (1 - flip) + (1 - e) * 2.5, (1 - e) * (i - 1) * 1.2 + (1 - e) * .5);
      c.scale.setScalar(lerp(.25, 1, e));
      let a = 1;
      if (picked >= 0) {
        if (i === picked) { // 選んだ1枚：手前へ大きく出てから、手札へ
          const up = out(seg(since, 0, 450)), go = inn(seg(since, 1000, 1500));
          c.position.set(lerp(x, 0, up), lerp(lerp(-.4, -.15, up), -viewH / 2 - .6, go), .15 + up * .75);
          c.scale.setScalar(1 + up * .3 - go * .5);
        } else { // 残りの2枚：裏になって山札へ戻る
          const turn = io(seg(since, 100, 500)), go = io(seg(since, 450, 1100));
          c.position.set(lerp(x, 1.5, go), lerp(-.4, -viewH / 2 + .5, go), .15);
          c.rotation.y = Math.PI * turn; c.scale.setScalar(1 - go * .6); a = 1 - seg(since, 900, 1100);
        }
      }
      c.children.forEach(m => { m.material.opacity = a; });
    });

    let n = 0;
    const put = (x, y, z, sz, rgb, al) => { if (n >= N) return; pos.set([x, y, z], n * 3); col.set([rgb[0] * al, rgb[1] * al, rgb[2] * al], n * 3); size[n++] = sz; };
    const on = out(seg(t, 200, 900)) * (1 - end);
    // 渦に吸いこまれる粒（左は緑、右は青白）
    for (let i = 0; i < 150; i++) { const [a, b, c] = SEEDS[i], f = (clock / (3.6 / (.6 + c * .8)) + b) % 1, r = (1 - f) * 2.6, g = a * Math.PI * 2 + f * 3.6 + clock * .4, x = Math.cos(g) * r; put(x, Math.sin(g) * r + .2, -.5 + c, .02 + c * .04, x < 0 ? [.15, 1.4, .45] : [1.2, 1.7, 2.4], on * Math.sin(f * Math.PI) * .8); }
    // 壺の口から噴き出す光
    const burst = seg(t, 1500, 2500);
    if (burst > 0 && burst < 1) for (let i = 150; i < 260; i++) { const [a, b, c] = SEEDS[i], d = out(burst) * (.4 + b * 1.3), g = (a - .5) * 2.6; put(Math.sin(g) * d, pot.position.y + .6 + Math.cos(g) * d - burst * burst * b, (c - .5) * .8, .03 + c * .08, i % 2 ? [.5, 2.6, 1] : [2, 2.4, 3], 1 - burst); }
    points.geometry.setDrawRange(0, n);
    for (const k of ['position', 'color', 'size']) pg.attributes[k].needsUpdate = true;
    if (table && !draw.told && t >= 3300) { draw.told = true; parent.postMessage({ fx3d: 'done' }, location.origin); }
    say.textContent = !table && picked < 0 && t >= READY ? '3枚から1枚をタップで選ぶ' : '';
    pop(t, pot.position.x, pot.position.y + .5);
    post.render(scene, camera);
  };

  const pop = debris(scene, { at: 1500, shape: 'gem', colors: [0xf0c860, 0x60e0a0, 0xa0c8ff], glow: .6, size: .1, spread: 1.8, near: 6 }); // 壺の口からの飛び出し
  if (!LIGHT) solidify(renderer, scene, { floor: -.6, opacity: .25 }); // スマホ用は影を省いて軽く
  else renderer.setPixelRatio(1);
  layout();
  // 途中で初めて出る物も、全部見える状態で一度描いて準備しておく
  { const keep = []; scene.traverse(o => { keep.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; }); post.render(scene, camera); for (const [o, v, c] of keep) { o.visible = v; o.frustumCulled = c; } }
  draw(1800, -1, 0); // 先に一度描いて、途中で引っかからないようにする
  let prev = 0, work = 0, gap = 0, n = 0, worst = 0, shown = 0, told = false;
  const tick = stamp => {
    now = stamp; if (t0 === null) { t0 = stamp; worst = 0; }
    if (innerWidth !== W || innerHeight !== H) layout();
    const t = time(), p = fixedPick === null ? pick : 1, since = fixedPick === null ? t - pickAt : Number(fixedPick);
    if (!told && fixed === null && p >= 0 && since >= 2900 && parent !== window) { told = true; parent.postMessage({ fx3d: 'done' }, location.origin); }
    const a = performance.now(); draw(t, p, since); const ms = performance.now() - a;
    if (prev && stamp - prev < 500) { work += ms; gap += stamp - prev; n++; if (t > 100) worst = Math.max(worst, stamp - prev); }
    prev = stamp;
    if (stamp - shown > 400 && n) { hud.textContent = `1コマ：計算 ${(work / n).toFixed(1)}ms ／ 間隔 ${(gap / n).toFixed(1)}ms（いちばん遅い ${worst.toFixed(0)}ms）`; work = gap = n = 0; shown = stamp; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
main().catch(fail);
