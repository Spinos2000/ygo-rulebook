// MOMOの3Dページで共通：舞台（盤面・カメラ・光のにじみ）、カード、光の粒、にじむ霧
import { THREE, BOARD, LIGHT, environment, bloomPipeline } from './lab-3d.js';
import { boardCanvas, dotCanvas, SEEDS } from './lab-common.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
export const CW = .9, CH = CW * 344 / 236;

/* 本番の卓と同じ札の絵（デュエル卓の fx.js の描き方）。読めない所で開いた時だけ、仮の絵にする */
let real = null;
try { const [fx, pool] = await Promise.all([import('./fx.js'), import('./data/cardpool.js')]); real = { fx, pool: pool.CARD_POOL }; } catch (e) { console.warn('本番の札の絵が読めません', e); }
/** code の札の表の絵 */
export const cardFace = code => { const d = real && real.pool[code]; return d ? real.fx.cardImg(d) : faceCanvas('カード', '#1d9e74', 200); };
/** 札の裏の絵（本番と同じ） */
export const cardBack = () => (real ? real.fx.backImg() : backCanvas());

export function faceCanvas(name, frame, hue) {
  const c = canvas(236, 344), x = c.getContext('2d');
  x.fillStyle = frame; x.fillRect(0, 0, 236, 344); x.strokeStyle = '#1a1206'; x.lineWidth = 8; x.strokeRect(4, 4, 228, 336);
  x.fillStyle = '#f4efd8'; x.fillRect(16, 16, 204, 36); x.fillStyle = '#111'; x.font = 'bold 21px sans-serif'; x.textAlign = 'center'; x.fillText(name, 118, 42);
  const g = x.createRadialGradient(118, 160, 5, 118, 160, 120); g.addColorStop(0, `hsl(${hue},80%,82%)`); g.addColorStop(.5, `hsl(${hue},50%,42%)`); g.addColorStop(1, '#150a26'); x.fillStyle = g; x.fillRect(24, 66, 188, 188);
  x.fillStyle = '#f4efd8'; x.fillRect(16, 266, 204, 62); x.fillStyle = '#777'; for (let i = 0; i < 4; i++) x.fillRect(26, 276 + i * 12, 184 - i * 14, 4);
  return c;
}
export function backCanvas() {
  const c = canvas(236, 344), x = c.getContext('2d');
  x.fillStyle = '#6b3a14'; x.fillRect(0, 0, 236, 344); x.strokeStyle = '#1c0c02'; x.lineWidth = 10; x.strokeRect(5, 5, 226, 334);
  for (let i = 9; i > 0; i--) { x.fillStyle = i % 2 ? '#1c0c02' : '#a8641e'; x.beginPath(); x.ellipse(118, 172, i * 9, i * 13, 0, 0, Math.PI * 2); x.fill(); }
  return c;
}

/** 厚みのあるカード（表と裏と、ふち） */
export function makeCard(face, back) {
  const g = new THREE.Group();
  const geo = new THREE.PlaneGeometry(CW, CH);
  const f = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: face, transparent: true })); f.position.z = .012;
  const b = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: back, transparent: true })); b.rotation.y = Math.PI; b.position.z = -.012;
  const e = new THREE.Mesh(new THREE.BoxGeometry(CW * .995, CH * .995, .022), new THREE.MeshStandardMaterial({ color: 0xcdbb92, roughness: .5, transparent: true }));
  g.add(e, f, b);
  g.opacity = a => { for (const m of g.children) m.material.opacity = a; g.visible = a > 0; };
  return g;
}

/** 影は stage() の光が物の形どおりに落とす本物の影。以前の丸い影の板は出さない（呼び出しだけ残す） */
export function shadow() { return () => {}; }

/** 盤の高さに影だけを受ける面を置き、立体の物が影を落とすようにする */
function realShadows(renderer, scene, sun) {
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = LIGHT ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  sun.castShadow = true; sun.shadow.mapSize.set(LIGHT ? 512 : 1024, LIGHT ? 512 : 1024); sun.shadow.bias = -.0005; sun.shadow.normalBias = .02;
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 8, bottom: -8, near: .5, far: 30 }); sun.position.multiplyScalar(2);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(LIGHT ? 6 : 14, LIGHT ? 8.6 : 18), new THREE.ShadowMaterial({ opacity: .42, depthWrite: false }));
  ground.position.z = .006; ground.receiveShadow = true; ground.renderOrder = -1; scene.add(ground);
  return () => scene.traverse(o => { const mat = o.isMesh && o !== ground && o.material; if (mat && mat.isMeshStandardMaterial && mat.depthWrite) o.castShadow = true; });
}

/** 卓の上に重ねる時の、本物の盤面の四角（親の画面から受け取る）。単体で開いた時は null */
export const tableRect = () => { try { return BOARD && parent !== window && parent.fx3dBoard ? parent.fx3dBoard().board : null; } catch (e) { return null; } };
/** 盤面に合わせる：横5.8×縦7.6が盤面に収まる大きさ（px／1単位）と、盤面の中心がずれている分のカメラの位置 */
export function fitTable(W, H, unitsW = 5.8, unitsH = 7.6) {
  const r = tableRect(); if (!r || !r.width) return null;
  const px = Math.min(r.width / unitsW, r.height / unitsH);
  return { px, viewH: H / px, x: -(r.left + r.width / 2 - W / 2) / px, y: (r.top + r.height / 2 - H / 2) / px, w: r.width / px, h: r.height / px };
}
/** 卓の上に重ねる時は、霧や闇を盤面の中だけに、ふちをぼかして出す（外の画面はそのまま見える） */
export const FEATHER = BOARD ? 'float feather = smoothstep(3.25, 2.5, abs(p.x)) * smoothstep(4.5, 3.4, abs(p.y));' : 'float feather = 1.;';

/* ---------- 卓で本物のカードを使った時（3Dデモの「卓で使う」）。親の卓から札の場所と番号を読む ---------- */
/** 卓で使った時だけ親。見本の再生（卓の操作なし）の時は null */
export const table = (() => { try { return BOARD && parent !== window && parent.__duel && parent.fx3dPicked && parent.fx3dPicked() != null ? parent : null; } catch (e) { return null; } })();
const tableRoot = () => table.document.getElementById('duel-host').shadowRoot;
/** 画面の四角 → 3Dの場所（z=0 の面）と大きさ */
export function at3d(r) {
  const fit = fitTable(innerWidth, innerHeight); if (!fit || !r) return null;
  return { x: (r.left + r.width / 2 - innerWidth / 2) / fit.px + fit.x, y: -(r.top + r.height / 2 - innerHeight / 2) / fit.px + fit.y, w: r.width / fit.px, h: r.height / fit.px };
}
export const rectIn = q => { const e = table && tableRoot().querySelector(q); return e ? e.getBoundingClientRect() : null; };
/** 卓の演出がいま隠している盤面のモンスター（＝この演出で動く本物の札） */
export function movingCards() {
  if (!table) return [];
  const S = table.__duel.state;
  return [...tableRoot().querySelectorAll('#board [data-uid]')].filter(e => e.style.visibility === 'hidden').map(e => {
    const uid = Number(e.dataset.uid), c = S.cards[uid], r = e.getBoundingClientRect();
    // 壊された札は状態ではもう墓地でも、画面ではまだ場のマスにある。マスで見分ける
    const zone = e.closest('[data-zone]')?.dataset.zone || '';
    return c && /:(mz|emz)/.test(zone) ? { uid, code: c.code, card: c, rect: r, side: r.width > r.height } : null;
  }).filter(Boolean);
}
if (table) { const st = document.createElement('style'); st.textContent = '.bar.bottom{display:none!important}'; document.head.appendChild(st); } // 卓で使う時は、見本用の言葉とボタンは出さない
export const done = () => { if (parent !== window) parent.postMessage({ fx3d: 'done' }, location.origin); };

/** 立体の霧：起伏のある雲の面（くぼみは奥へ沈み、斜面に光が当たる）と、手前の空中に浮かぶ霧のかたまり。set(濃さ, 時計) */
export function mist(scene, colorA, colorB, z = .05) {
  const u = { time: { value: 0 }, alpha: { value: 0 }, a: { value: new THREE.Color(colorA) }, b: { value: new THREE.Color(colorB) } };
  const noise = `float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
      float cloud(vec2 p, float time){ return noise(p * .55 + vec2(time * .12, -time * .05)) * .55 + noise(p * 1.3 - time * .17) * .3 + noise(p * 2.9 + time * .2) * .15; }`;
  // 起伏は奥（-z）へ作る。手前に出さないので札は隠れない
  const m = new THREE.Mesh(new THREE.PlaneGeometry(14, 18, 70, 90), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `varying vec2 p; varying float lit, n; uniform float time; ${noise}
      void main(){ p = position.xy; float h = cloud(p, time); n = h;
        vec2 g = vec2(cloud(p + vec2(.35, 0.), time) - h, cloud(p + vec2(0., .35), time) - h);
        lit = clamp(1. + (g.x - g.y) * 1.7, .6, 1.45);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, -(1. - h) * 1.6, 1.); }`,
    // 雑音は点で計算して間を埋める（画面いっぱいの1画素ごとの計算をしない＝軽い）
    fragmentShader: `varying vec2 p; varying float lit, n; uniform float alpha; uniform vec3 a, b;
      void main(){
        vec3 c = mix(a, b, smoothstep(.3, .75, n)) * lit;
        ${FEATHER}
        gl_FragColor = vec4(c, alpha * (.45 + .55 * smoothstep(.25, .8, n)) * feather);
      }` }));
  m.position.z = z; m.renderOrder = 1; scene.add(m);
  // 空中の霧のかたまり（高さがそれぞれ違うので、揺れると前後がずれて見える）
  const puff = tex(dotCanvas()), tint = new THREE.Color(colorB);
  const puffs = SEEDS.slice(340, LIGHT ? 350 : 366).map(([x, y, w, h]) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, color: tint, transparent: true, depthWrite: false }));
    s.position.set((x - .5) * 5.4, (y - .5) * 7.6, .3 + w * 2); s.scale.set(1 + h * 1.3, .6 + h * .7, 1); s.renderOrder = 1; scene.add(s);
    return { s, x: s.position.x, k: w * 6.28, o: .07 + h * .09 };
  });
  return (alpha, time) => {
    u.alpha.value = alpha; u.time.value = time; m.visible = alpha > 0;
    for (const p of puffs) { p.s.visible = alpha > 0; p.s.position.x = p.x + Math.sin(time * .45 + p.k) * .3; p.s.material.opacity = p.o * alpha; }
  };
}

/** 立体の魔法陣（直径1）：太さのある輪・組んだ星の棒・立ち上がる文字の柱。material.opacity で濃さ */
export function circle3d(scene, color, points = 5, step = 2) {
  const g = new THREE.Group(), material = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.1, metalness: .6, roughness: .3, transparent: true, depthWrite: false });
  const add = o => { o.renderOrder = 2; g.add(o); return o; };
  for (const [r, w] of [[.47, .011], [.42, .006], [.26, .008]]) add(new THREE.Mesh(new THREE.TorusGeometry(r, w, 8, 96), material));
  const at = (a, r) => V(Math.cos(a) * r, Math.sin(a) * r, 0);
  const bar = (p, q, w) => { const d = q.clone().sub(p), o = add(new THREE.Mesh(new THREE.CylinderGeometry(w, w, d.length(), 6), material)); o.position.copy(p).add(q).multiplyScalar(.5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); };
  for (let k = 0; k < (step === 1 ? 2 : 1); k++) for (let i = 0; i < points; i++) { const turn = k * Math.PI / points - Math.PI / 2; bar(at(i / points * Math.PI * 2 + turn, .42), at((i + step) / points * Math.PI * 2 + turn, .42), .006); }
  for (let i = 0; i < 32; i++) { const a = i / 32 * Math.PI * 2, h = .02 + SEEDS[i][0] * .05, o = add(new THREE.Mesh(new THREE.BoxGeometry(.012, .026, h), material)); o.position.copy(at(a, .445)); o.position.z = h / 2; o.rotation.z = a; }
  for (let i = 0; i < points; i++) { const o = add(new THREE.Mesh(new THREE.OctahedronGeometry(.028), material)); o.position.copy(at(i / points * Math.PI * 2 - Math.PI / 2, .42)); o.position.z = .05; }
  g.material = material; scene.add(g); return g;
}

/** 光の粒（足し算で光る）。begin() → put(...) → end() */
export function particles(scene, N, map, additive = true) {
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 4), size = new Float32Array(N), u = { map: { value: map }, px: { value: 1 } };
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('rgba', new THREE.BufferAttribute(col, 4)); g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const pts = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: 'attribute float size; attribute vec4 rgba; uniform float px; varying vec4 c; void main(){ c = rgba; vec4 mv = modelViewMatrix * vec4(position,1.); gl_PointSize = size * px / -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform sampler2D map; varying vec4 c; void main(){ gl_FragColor = vec4(c.rgb, c.a * texture2D(map, gl_PointCoord).a); }' }));
  pts.frustumCulled = false; pts.renderOrder = 3; scene.add(pts);
  let n = 0;
  return {
    u,
    begin() { n = 0; },
    put(x, y, z, s, rgb, a) { if (n >= N || a <= 0) return; pos.set([x, y, z], n * 3); col.set([rgb[0], rgb[1], rgb[2], Math.min(1, a)], n * 4); size[n++] = s; },
    end() { g.setDrawRange(0, n); for (const k of ['position', 'rgba', 'size']) g.attributes[k].needsUpdate = true; },
  };
}

/** 威力の飛び出し：立体の破片が画面の手前へ飛んでくる（1秒足らずで抜けて、札や数字をふさぎ続けない）。
 *  shape：'shard' 割れた板 'rock' 石 'splinter' 細い破片 'drop' しずく 'gem' 結晶 'coin' 硬貨。戻り値 pop(t, x, y) */
export function debris(scene, { at, shape = 'shard', colors = [0xffffff], n = 34, size = .17, spread = 2.6, near = 8.5, dur = 950, glow = .25 }) {
  const geo = { shard: () => new THREE.TetrahedronGeometry(1).scale(1, .8, .22), rock: () => new THREE.DodecahedronGeometry(.8), splinter: () => new THREE.BoxGeometry(.28, 1.8, .2), drop: () => new THREE.SphereGeometry(.55, 10, 8).scale(.8, 1.35, .8), gem: () => new THREE.OctahedronGeometry(.85).scale(.7, 1.25, .7), coin: () => new THREE.CylinderGeometry(.8, .8, .18, 20) }[shape]();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: colors[0], emissiveIntensity: glow, metalness: shape === 'rock' ? .05 : .55, roughness: shape === 'rock' ? .85 : .25, flatShading: true, transparent: true, depthWrite: false });
  const mesh = new THREE.InstancedMesh(geo, mat, n); mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.visible = false; scene.add(mesh);
  const col = new THREE.Color(); for (let i = 0; i < n; i++) mesh.setColorAt(i, col.set(colors[i % colors.length]));
  const o = new THREE.Object3D();
  return (t, x = 0, y = 0) => {
    const p = (t - at) / dur; mesh.visible = p > 0 && p < 1; if (!mesh.visible) return;
    const e = 1 - (1 - p) ** 2;
    for (let i = 0; i < n; i++) {
      const [a, b, c, d] = SEEDS[(i * 7 + 11) % 400], g = a * Math.PI * 2, far = i % 4 === 0; // 4つに1つは大きく手前まで
      const rad = spread * (.25 + b) * e;
      o.position.set(x + Math.cos(g) * rad, y + Math.sin(g) * rad - p * p * 1.1, .2 + (far ? near * (.55 + c * .45) : c * 2.6) * e);
      o.rotation.set(p * (4 + d * 9), p * (3 + a * 8), g + p * b * 6);
      o.scale.setScalar(size * (.45 + d * .9) * (far ? 1.8 : 1) * Math.min(1, p * 8) * (1 - Math.max(0, p - .7) / .3));
      o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true; mat.opacity = 1 - Math.max(0, p - .65) / .35;
  };
}

/** 立体の地割れ（さしわたし約1）：盛り上がった岩のふちと、奥へ沈んだ黒い裂け目。material.opacity で濃さ */
export function crack3d(scene) {
  const g = new THREE.Group();
  const lip = new THREE.MeshStandardMaterial({ color: 0x8a7458, roughness: .9, flatShading: true, transparent: true, depthWrite: false });
  const dark = new THREE.MeshBasicMaterial({ color: 0x080301, transparent: true, depthWrite: false });
  const add = (geo, m) => { const o = new THREE.Mesh(geo, m); o.renderOrder = 2; g.add(o); return o; };
  for (let i = 0; i < 11; i++) {
    let a = i / 11 * Math.PI * 2 + SEEDS[i][0] * .4, r = .02, px = 0, py = 0;
    for (let k = 0; k < 5; k++) {
      r += .047 + SEEDS[i * 5 + k][1] * .055; a += (SEEDS[i * 5 + k][2] - .5) * .6;
      const nx = Math.cos(a) * r, ny = Math.sin(a) * r, len = Math.hypot(nx - px, ny - py), ang = Math.atan2(ny - py, nx - px), w = .028 - k * .0045;
      const mid = [(px + nx) / 2, (py + ny) / 2];
      const gap = add(new THREE.BoxGeometry(len * 1.08, w, .004), dark); gap.position.set(mid[0], mid[1], .002); gap.rotation.z = ang;
      for (const side of [-1, 1]) { const o = add(new THREE.TetrahedronGeometry(1), lip), t = SEEDS[(i * 9 + k * 2 + side + 40) % 400][3]; o.position.set(mid[0] - Math.sin(ang) * side * w * .9, mid[1] + Math.cos(ang) * side * w * .9, .006 + t * .012); o.scale.set(len * .55, w * .8, .018 + (5 - k) * .007 * t); o.rotation.set(side * .5, 0, ang + (t - .5) * .5); }
      px = nx; py = ny;
    }
  }
  const core = add(new THREE.SphereGeometry(.11, 14, 8), dark); core.scale.set(1, .38, .12); core.rotation.z = .6;
  g.material = { set opacity(v) { lip.opacity = dark.opacity = v; } }; scene.add(g); return g;
}

/** 舞台を作る。盤面は横5.8×縦8.4の範囲が必ず画面に入る */
export function stage() {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', alpha: BOARD });
  if (BOARD) renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(LIGHT ? 1 : 1.75, devicePixelRatio || 1));
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, .1, 200);
  scene.environment = environment(renderer);
  const post = bloomPipeline(renderer);
  scene.add(new THREE.AmbientLight(0xffffff, .4));
  const sun = new THREE.DirectionalLight(0xfff4e0, 1.5); sun.position.set(-2, 3, 5); scene.add(sun);
  const casters = realShadows(renderer, scene, sun);
  let marked = false;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 8.4), new THREE.MeshBasicMaterial({ map: tex(boardCanvas(580, 840)) }));
  board.position.z = -2; board.scale.setScalar(1.2); // 立体の霧のくぼみより奥に置く
  if (!BOARD) scene.add(board);
  const dot = tex(dotCanvas());
  const points = [];
  let W = 0, H = 0, dist = 10, ox = 0, oy = 0;
  const layout = () => {
    W = innerWidth; H = innerHeight; renderer.setSize(W, H, false); camera.aspect = W / H;
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), fit = fitTable(W, H), viewH = fit ? fit.viewH : Math.max(9.6, 6 * H / W);
    ox = fit ? fit.x : 0; oy = fit ? fit.y : 0;
    dist = viewH / 2 / tan; camera.position.set(ox, oy, dist); camera.updateProjectionMatrix();
    const buf = renderer.getDrawingBufferSize(new THREE.Vector2()); post.size(buf.x, buf.y);
    for (const p of points) p.u.px.value = buf.y / 2 / tan;
  };
  // 影の設定と、途中で初めて出る物の下準備。動き始める前（最初のコマより先）に済ませて、再生中のカクつきを防ぐ
  const prepare = () => {
    if (marked) return; marked = true; casters(); layout();
    const keep = []; scene.traverse(o => { keep.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
    post.render(scene, camera);
    for (const [o, v, c] of keep) { o.visible = v; o.frustumCulled = c; }
  };
  queueMicrotask(prepare);
  return {
    renderer, scene, camera, dot, SEEDS,
    particles(n, additive) { const p = particles(scene, n, dot, additive); points.push(p); W = 0; return p; },
    /** shake は画面の揺れの大きさ */
    render(shake = 0) {
      if (innerWidth !== W || innerHeight !== H) layout();
      const t = performance.now();
      camera.position.set(ox + Math.sin(t / 17) * shake, oy + Math.cos(t / 13) * shake, dist);
      if (!marked) prepare();
      post.render(scene, camera);
    },
  };
}
