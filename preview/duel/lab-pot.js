// 強欲で謙虚な壺（3D）。合格した2Dの流れ（左が緑と黒・右が青と白の渦 → 山札の上の3枚が右から表に → 1枚選ぶ）はそのまま、真ん中に立体の壺を足した
import { THREE, BOARD, environment, bloomPipeline } from './lab-3d.js';
import { fitTable, tableRect } from './lab-momo.js';
import { clamp, seg, io, out, inn, lerp, SEEDS, dotCanvas, fail } from './lab-common.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const FLIP = 2600, READY = 3700;

function face(name, hue) {
  const c = cv(236, 344), x = c.getContext('2d');
  x.fillStyle = '#1d9e74'; x.fillRect(0, 0, 236, 344); x.strokeStyle = '#04261b'; x.lineWidth = 8; x.strokeRect(4, 4, 228, 336);
  x.fillStyle = '#f4efd8'; x.fillRect(16, 16, 204, 36); x.fillStyle = '#111'; x.font = 'bold 22px sans-serif'; x.textAlign = 'center'; x.fillText(name, 118, 42);
  const g = x.createRadialGradient(118, 160, 5, 118, 160, 120); g.addColorStop(0, `hsl(${hue},90%,80%)`); g.addColorStop(.5, `hsl(${hue},60%,40%)`); g.addColorStop(1, '#150a26'); x.fillStyle = g; x.fillRect(24, 66, 188, 188);
  x.fillStyle = '#f4efd8'; x.fillRect(16, 266, 204, 62); x.fillStyle = '#777'; for (let i = 0; i < 4; i++) x.fillRect(26, 276 + i * 12, 184 - i * 14, 4);
  return c;
}
function backFace() {
  const c = cv(236, 344), x = c.getContext('2d');
  x.fillStyle = '#6b3a14'; x.fillRect(0, 0, 236, 344); x.strokeStyle = '#1c0c02'; x.lineWidth = 10; x.strokeRect(5, 5, 226, 334);
  for (let i = 9; i > 0; i--) { x.fillStyle = i % 2 ? '#1c0c02' : '#a8641e'; x.beginPath(); x.ellipse(118, 172, i * 9, i * 13, 0, 0, Math.PI * 2); x.fill(); }
  return c;
}

/* ---- 壺：左半分は強欲（濃い緑・つり上がった目と歯をむいた笑い）、右半分は謙虚（青白・閉じた目と小さな笑み） ---- */
const PROFILE = [[.001, -.5], [.22, -.5], [.25, -.46], [.22, -.42], [.34, -.34], [.45, -.2], [.5, -.02], [.47, .16], [.36, .29], [.23, .36], [.21, .42], [.27, .47], [.3, .5], [.25, .52]];
const radius = y => { for (let i = 1; i < PROFILE.length; i++) { const [r0, y0] = PROFILE[i - 1], [r1, y1] = PROFILE[i]; if (y <= y1 && y1 > y0) return lerp(r0, r1, clamp((y - y0) / (y1 - y0))); } return .25; };
/** 壺の表面の点。a は正面から右回りの角度 */
const surf = (y, a, off = 0) => { const r = radius(y) + off; return V(Math.sin(a) * r, y, Math.cos(a) * r); };
function buildPot() {
  const pot = new THREE.Group();
  const glaze = (color, o = {}) => new THREE.MeshStandardMaterial({ color, metalness: .55, roughness: .2, side: THREE.DoubleSide, ...o });
  const green = glaze(0x14703a), pale = glaze(0xcfe8ff, { metalness: .35 }), gold = glaze(0xffc45a, { metalness: 1, roughness: .26 });
  const dark = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide });
  const add = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); pot.add(o); return o; };
  const pts = PROFILE.map(([r, y]) => new THREE.Vector2(r, y)), curve = new THREE.SplineCurve(pts).getPoints(70);
  add(new THREE.LatheGeometry(curve, 40, Math.PI, Math.PI), green); add(new THREE.LatheGeometry(curve, 40, 0, Math.PI), pale);
  add(new THREE.CircleGeometry(.245, 40), dark, 0, .49, 0).rotation.x = -Math.PI / 2;
  for (const [y, t] of [[.515, .028], [.355, .018], [-.34, .018], [-.47, .022]]) add(new THREE.TorusGeometry(radius(y) + .004, t, 12, 64), gold, 0, y, 0).rotation.x = Math.PI / 2;
  const tube = (list, r, m, off = .012) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(list.map(([y, a]) => surf(y, a, off))), 40, r, 8), m);
  // 境目の金の帯
  for (const a of [0, Math.PI]) tube([-.4, -.2, 0, .18, .32].map(y => [y, a]), .012, gold, .004);
  // 取っ手
  for (const s of [-1, 1]) { const h = add(new THREE.TorusGeometry(.17, .032, 12, 36, Math.PI * 1.15), gold, s * .38, .17, 0); h.rotation.z = s < 0 ? Math.PI * .42 : -Math.PI * .57; }
  // 強欲の顔（左）
  const eyeG = new THREE.SphereGeometry(.062, 24, 16), lit = new THREE.MeshStandardMaterial({ color: 0x302000, emissive: 0xffc81e, emissiveIntensity: 2.6 });
  const eye = add(eyeG, lit); eye.position.copy(surf(.06, -.55, -.012)); eye.scale.set(1.25, .8, .7); eye.lookAt(eye.position.x * 2, eye.position.y, eye.position.z * 2);
  const slit = add(new THREE.SphereGeometry(.02, 12, 10), dark); slit.position.copy(surf(.06, -.55, .033)); slit.scale.set(.5, 1.5, .5);
  tube([[.19, -.95], [.15, -.62], [.1, -.28]], .026, gold);
  tube([[-.08, -.95], [-.2, -.6], [-.23, -.28], [-.19, -.04]], .022, gold);
  tube([[-.08, -.95], [-.12, -.6], [-.13, -.3], [-.19, -.04]], .014, gold);
  const tooth = new THREE.ConeGeometry(.024, .06, 8), white = glaze(0xfff6dc, { metalness: .1 });
  [[-.135, -.78], [-.155, -.6], [-.163, -.42], [-.17, -.25]].forEach(([y, a]) => { const t = add(tooth, white); t.position.copy(surf(y, a, .012)); t.rotation.z = Math.PI; });
  // 謙虚の顔（右）
  const blue = glaze(0x2f6fb4, { metalness: .6 });
  tube([[.08, .32], [.035, .55], [.08, .8]], .022, blue);
  tube([[.17, .3], [.2, .55], [.17, .84]], .014, blue);
  tube([[-.15, .2], [-.2, .4], [-.15, .6]], .018, blue);
  return { pot, mats: [green, pale, gold, white, blue, lit] };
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
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: bu, depthTest: false, depthWrite: false, blending: THREE.NoBlending, defines: BOARD ? { BOARD: 1 } : {},
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 v; uniform float time, born, alpha, aspect; uniform vec2 center; uniform vec4 area;
      vec3 lin(float r, float g, float b){ return pow(vec3(r, g, b) / 255., vec3(2.2)); }
      float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
      vec3 side(vec3 l, vec3 m, vec3 r){ float x = v.x; return x < .5 ? mix(l, m, smoothstep(.3, .5, x)) : mix(m, r, smoothstep(.5, .7, x)); }
      void main(){
        vec2 p = (v - center) * vec2(aspect, 1.); float r = length(p), a = atan(p.y, p.x);
        float n = noise(p * 5. + vec2(time * .3, -time * .2)) * .6 + noise(p * 11. - time * .4) * .4;
        float w = a * 5. + r * 17. - time * 1.9 + n * 2.4;
        float arm = pow(.5 + .5 * sin(w), 2.), thin = pow(.5 + .5 * sin(w + 1.3), 14.);
        vec3 c = side(lin(6.,32.,15.), lin(74.,138.,138.), lin(150.,190.,235.));
        c = mix(c, side(lin(0.,0.,0.), lin(20.,64.,74.), lin(100.,165.,230.)), pow(.5 + .5 * sin(w + 3.1), 2.) * .85);
        c = mix(c, side(lin(20.,112.,52.), lin(111.,192.,176.), lin(240.,248.,255.)), arm * (.45 + .4 * n));
        c += side(lin(47.,154.,85.), lin(150.,180.,200.), lin(255.,255.,255.)) * thin * .5;
        c += lin(200.,245.,255.) * exp(-r * r * 22.) * .5;
        c *= mix(1., .55, smoothstep(.35, .75, v.x));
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

  const back = tex(backFace()), geo = new THREE.PlaneGeometry(.72, .72 * 344 / 236);
  const cards = [['カード1', 20], ['カード2', 200], ['カード3', 280]].map(([name, hue]) => {
    const g = new THREE.Group();
    const f = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex(face(name, hue)), transparent: true }));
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
    const clock = performance.now() / 1000, end = picked >= 0 ? io(seg(since, 900, 2700)) : 0;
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
    mats[5].emissiveIntensity = 1.6 + 2 * Math.abs(Math.sin(clock * 2.4));

    cards.forEach((c, i) => {
      const x = (i - 1) * .8, start = 1550 + i * 170, fly = seg(t, start, start + 750), e = out(fly);
      const flip = io(seg(t, FLIP + (2 - i) * 260, FLIP + (2 - i) * 260 + 380)); // 右のカードから表になる
      c.visible = t >= start;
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
    say.textContent = picked < 0 && t >= READY ? '3枚から1枚をタップで選ぶ' : '';
    post.render(scene, camera);
  };

  layout();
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
