// 卓の上の全部の札と束を厚みのある3Dにする層（12-13 MOMO）。
// 札の表は本番の札（DOM）そのまま。その下に、卓の高さの向き（盤面に垂直＝共通の座標軸の高さ）の厚み・影・流れる光だけを WebGL で重ねる。
// 盤面の傾き（CSS の行列）を毎コマ読んで同じカメラで描くので、傾きが変わる途中もずれない。押す操作は今のまま。
//   mountTable3d({ root }) … root は卓の shadowRoot
import { THREE, environment } from './lab-3d.js';

const THICK = .09;          // 札の厚み（札の横幅が1）
const LAYER = .4, LAYERS = 30; // 束の1枚ぶんの高さ(px)と、描く段の上限（.6だと、斜めが深い時に「デッキ」の文字へかぶる。先輩 12-17）
const DEPTH = 4000, E = 2000;

/* 束の札は、今の「影でずらした厚み」を消して、本物の段に置きかえる */
const HIDE = '#board [data-pile] .card { box-shadow: none !important; translate: none !important; } #board [data-pile] .cnt { color: transparent !important; background: transparent !important; border-color: transparent !important; box-shadow: none !important; text-shadow: none !important; }';   // 枚数の数字は、下のホログラムで見せる（元の文字は場所と読み上げのために残す）

function parts() {
  const s = new THREE.Shape(), r = .085, x = -.5, y = -.5;
  s.moveTo(x + r, y); s.lineTo(-x - r, y); s.absarc(-x - r, y + r, r, -Math.PI / 2, 0); s.lineTo(-x, -y - r); s.absarc(-x - r, -y - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, -y); s.absarc(x + r, -y - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  return {
    cap: new THREE.ShapeGeometry(s, 4),                                                    // 表の面（奥行きだけを書く＝DOM の札が見える）
    slab: new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, -1),
    plane: new THREE.PlaneGeometry(1, 1),
    tag: new THREE.CircleGeometry(.5, 24),                                                  // 束の枚数の数字の所（奥行きだけを書く＝数字に束をかぶせない）
  };
}

const VERT = 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
/* 表をなでる光：数秒に一度、斜めの帯が渡る（字が読めるように薄く） */
const sheenMat = () => new THREE.ShaderMaterial({ uniforms: { at: { value: -1 }, k: { value: 1 }, holo: { value: 0 } }, transparent: true, depthWrite: false, vertexShader: VERT,
  fragmentShader: `varying vec2 v; uniform float at, k, holo;
    void main(){ vec2 d = max(abs(v - .5) - (.5 - .085), 0.); if (length(d) > .082) discard;
      float s = v.x * .7 + v.y * .45; float wide = exp(-pow((s - at) / .16, 2.)), core = exp(-pow((s - at - .03) / .04, 2.));
      vec3 rain = .5 + .5 * cos(6.2832 * (s * 1.6 - at + vec3(0., .33, .67)));
      gl_FragColor = vec4(mix(vec3(.93, 1., .97), rain, holo * .7), (wide * .14 + core * .12) * k); }` });
const shadowMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: VERT,
  fragmentShader: 'varying vec2 v; void main(){ vec2 d = max(abs(v - .5) - vec2(.34, .36), 0.); gl_FragColor = vec4(0., 0., .02, .55 * (1. - smoothstep(0., .15, length(d)))); }' });

/* 札の、傾けていない盤面の上の位置と大きさ（px。盤面の左上から） */
const at = el => { let x = 0, y = 0; for (let n = el; n; n = n.offsetParent) { x += n.offsetLeft + (n.offsetParent?.clientLeft || 0); y += n.offsetTop + (n.offsetParent?.clientTop || 0); } return [x, y]; };
const shift = (cs, w, h) => { if (!cs.translate || cs.translate === 'none') return [0, 0]; const [a, b = '0px'] = cs.translate.split(' '); return [a.endsWith('%') ? parseFloat(a) / 100 * w : parseFloat(a), b.endsWith('%') ? parseFloat(b) / 100 * h : parseFloat(b)]; };
/* force：見えていない（visibility:hidden・opacity≈0）札でも、位置だけは求める（持ち上げの計算用。3Dの絵は描かない）。display:none や大きさ0は、force でも null */
function place(el, board, origin, force) {
  const cs = getComputedStyle(el);
  if (cs.display === 'none' || (!force && (cs.visibility === 'hidden' || !(parseFloat(cs.opacity) > .02)))) return null;
  const w = el.offsetWidth, h = el.offsetHeight; if (!w || !h) return null;
  const [ex, ey] = at(el);
  let x = ex - origin[0], y = ey - origin[1], alpha = parseFloat(cs.opacity);
  for (let n = el.parentElement; n && n !== board; n = n.parentElement) {
    const s = getComputedStyle(n), o = parseFloat(s.opacity); if (!force && (!(o > .02) || s.visibility === 'hidden')) return null;
    alpha *= o; const [tx, ty] = shift(s, n.offsetWidth, n.offsetHeight); x += tx; y += ty;
  }
  const [ox, oy] = cs.transformOrigin.split(' ').map(parseFloat), [tx, ty] = shift(cs, w, h);
  const m = cs.transform === 'none' ? [1, 0, 0, 1, 0, 0] : cs.transform.slice(cs.transform.indexOf('(') + 1, -1).split(',').map(Number);
  const [sx, sy = sx] = !cs.scale || cs.scale === 'none' ? [1] : cs.scale.split(' ').map(parseFloat); // CSS の scale（束の札を小さくする時など）も、厚みに同じだけ掛ける（先輩 12-17「デッキの表示がズレている」）
  const dx = w / 2 - ox, dy = h / 2 - oy, [a, b, c, d, e, f] = [m[0] * sx, m[1] * sy, m[2] * sx, m[3] * sy, m[4] * sx, m[5] * sy];
  return { x: x + tx + ox + a * dx + c * dy + e, y: y + ty + oy + b * dx + d * dy + f, w: w * Math.hypot(a, b), h: h * Math.hypot(c, d), angle: Math.atan2(b, a), alpha };
}

/* 枚数のホログラム：盤から立って、いつも手前（自分の側）を向く板。数字は絵にして貼る */
const numTex = new Map();
function texOf(str) {
  let t = numTex.get(str); if (t) return t;
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128;
  const g = cv.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '700 96px Oswald, "Zen Kaku Gothic New", sans-serif';
  g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = 'rgba(4,22,56,.92)'; g.strokeText(str, 128, 68);
  g.shadowColor = 'rgba(70,200,255,1)'; g.shadowBlur = 22; g.fillStyle = 'rgba(150,235,255,.9)'; g.fillText(str, 128, 68);
  g.shadowBlur = 10; g.fillStyle = 'rgba(210,250,255,1)'; g.fillText(str, 128, 68);
  g.shadowBlur = 0; g.fillStyle = '#ffffff'; g.fillText(str, 128, 68);
  t = new THREE.CanvasTexture(cv); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; numTex.set(str, t); return t;
}
const holoMat = () => new THREE.ShaderMaterial({ uniforms: { map: { value: null }, time: { value: 0 }, seed: { value: 0 } }, transparent: true, depthWrite: false, depthTest: false, vertexShader: VERT,
  fragmentShader: `precision highp float; varying vec2 v; uniform sampler2D map; uniform float time, seed;
    void main(){ vec4 c = texture2D(map, v);
      float sc = .9 + .1 * sin(v.y * 64.);                                          // 走査線（細い字がつぶれないよう、ごく浅く・粗く）
      float fl = .94 + .06 * sin(time * 5. + seed);                                  // ゆらぎは明るさだけ（形はゆがめない＝iPhoneでも字が崩れない）
      float edge = smoothstep(0., .08, v.y) * smoothstep(1., .92, v.y);
      float al = c.a * edge; vec3 col = c.rgb * vec3(.85, 1., 1.06) * sc * fl; gl_FragColor = vec4(col * (c.a > .001 ? al / c.a : 0.), al); }` });
const beamMat = () => new THREE.ShaderMaterial({ uniforms: { time: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: VERT,
  fragmentShader: `varying vec2 v; uniform float time;
    void main(){ float x = abs(v.x - .5) * 2.; float a = (1. - x) * (1. - v.y) * (.35 + .15 * sin(v.y * 60. - time * 4.)); gl_FragColor = vec4(.45, .85, 1., a * .55); }` });

export function mountTable3d({ root }) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' }); }
  catch (e) { console.warn('[卓3D] 使えないので今の札のまま', e && e.message || e); return null; }
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement; canvas.className = 'table3d';
  canvas.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:2';
  const style = document.createElement('style'); style.textContent = HIDE;

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, 1, 10);
  camera.position.z = E; camera.updateMatrixWorld();
  scene.environment = environment(renderer);
  scene.add(new THREE.AmbientLight(0xffffff, .55));
  const sun = new THREE.DirectionalLight(0xfff2d8, 1.5); sun.position.set(-.4, -.7, .9); scene.add(sun); // 手前の側面に光が当たる向き
  const geo = parts(), hidden = new THREE.MeshBasicMaterial({ visible: false });
  const capMat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0xe2cc93, metalness: .7, roughness: .36, emissive: 0x3a2c14, emissiveIntensity: .7, side: THREE.DoubleSide });
  const stackMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: .1, roughness: .7, emissive: 0x1c130a, side: THREE.DoubleSide });
  const paper = [new THREE.Color(0xd8ba84), new THREE.Color(0x4a2f18)];
  const holos = new Map(), live = new Map(), stats = { ms: [], cards: 0 }, o3 = new THREE.Object3D();
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const make = () => {
    const g = new THREE.Group();
    const cap = new THREE.Mesh(geo.cap, capMat); cap.renderOrder = -10;
    const slab = new THREE.Mesh(geo.slab, [hidden, edgeMat]); slab.renderOrder = -5;
    const stack = new THREE.InstancedMesh(geo.slab, [hidden, stackMat], LAYERS); stack.renderOrder = -5;
    for (let i = 0; i < LAYERS; i++) stack.setColorAt(i, paper[i % 2]);
    const shadow = new THREE.Mesh(geo.plane, shadowMat()); shadow.renderOrder = -1;
    const sheen = new THREE.Mesh(geo.plane, sheenMat()); sheen.renderOrder = 2;
    const tag = new THREE.Mesh(geo.tag, capMat); tag.renderOrder = -10; tag.visible = false;
    g.add(cap, slab, stack, shadow, sheen, tag);
    for (const m of g.children) m.frustumCulled = false;
    scene.add(g);
    return { g, cap, slab, stack, shadow, sheen, tag };
  };
  const drop = c => { scene.remove(c.g); c.shadow.material.dispose(); c.sheen.material.dispose(); c.stack.dispose(); };

  /* 盤面の傾きと同じカメラ：CSS の行列（遠近を含む）をそのまま投影に使う */
  const M = new THREE.Matrix4(), N = new THREE.Matrix4(), S = new THREE.Matrix4().makeScale(1, -1, 1), T = new THREE.Matrix4().makeTranslation(0, 0, E);
  let curD = null;
  const aim = (cs, left, top, origin) => {
    const d = curD = new DOMMatrix(cs.transform === 'none' ? '' : cs.transform), W = innerWidth, H = innerHeight;
    M.set(d.m11, d.m21, d.m31, d.m41, d.m12, d.m22, d.m32, d.m42, d.m13, d.m23, d.m33, d.m43, d.m14, d.m24, d.m34, d.m44);
    N.set(2 / W, 0, 0, 2 * (left + origin[0]) / W - 1, 0, -2 / H, 0, 1 - 2 * (top + origin[1]) / H, 0, 0, -1 / DEPTH, 0, 0, 0, 0, 1);
    camera.projectionMatrix.copy(N).multiply(M).multiply(S).multiply(T);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  };

  let raf = 0, dead = false, size = '';
  const stop = () => { if (dead) return; dead = true; early.disconnect(); cancelAnimationFrame(raf); style.remove(); canvas.remove(); renderer.dispose(); };
  canvas.addEventListener('webglcontextlost', () => { console.warn('[卓3D] 描く面が失われたので今の札に戻す'); stop(); });

  /* 札の持ち上げ（style.translate）：その札の厚み・山の高さと、持ち上げを付けた後の置き場所を返す。見えていない札・今描いていない札にも使う */
  const liftOf = (el, c, p, origin, board) => {
    const pile = el.closest('[data-pile]'), count = pile ? parseInt(pile.querySelector('.cnt')?.textContent, 10) || 1 : 1;
    const thick = p.w * THICK, n = pile ? Math.min(LAYERS, count) : 0, total = n > 1 ? n * LAYER : thick;
    /* 電子パネルのマットの上の札の山：山の一番下がマットの面に乗り、枠の真ん中に立つ。札の表（DOM）は山の一番上の高さへ上げる（画面の上へ寄せる）ので、山の底の位置は枠の真ん中のまま */
    const lift = (pile || el.closest("[data-zone]")) && board.dataset.mat && curD, hg = lift ? (globalThis.__pmat?.hgt || 0) + 7 : 0, zl = lift ? total + hg : 0;
    let gx = p.x, gy = p.y; c.s ||= 0; c.sx ||= 0;
    if (lift) {
      gx = p.x - c.sx; gy = p.y - c.s;
      /* 山の一番上（高さ zl）の位置を画面に映した点へ、盤の面（高さ0）の札の表を動かす：縦も横も（遠近で横にもずれる）。どの角度でも山の底が枠の真ん中に立つ */
      const x = gx - origin[0], y = gy - origin[1], m = curD, W0 = m.m14 * x + m.m24 * y + m.m34 * zl + m.m44;
      const Tx = (m.m11 * x + m.m21 * y + m.m31 * zl + m.m41) / W0, Ty = (m.m12 * x + m.m22 * y + m.m32 * zl + m.m42) / W0;
      const a11 = m.m11 - Tx * m.m14, a12 = m.m21 - Tx * m.m24, b1 = Tx * m.m44 - m.m41, a21 = m.m12 - Ty * m.m14, a22 = m.m22 - Ty * m.m24, b2 = Ty * m.m44 - m.m42, det = a11 * a22 - a12 * a21;
      let sx2 = 0, s2 = 0; if (Math.abs(det) > 1e-9) { sx2 = (b1 * a22 - a12 * b2) / det - x; s2 = (a11 * b2 - a21 * b1) / det - y; }
      if (!Number.isFinite(sx2) || !Number.isFinite(s2) || Math.abs(sx2) > 400 || Math.abs(s2) > 400) { sx2 = 0; s2 = 0; }
      if (Math.abs(s2 - c.s) > .02 || Math.abs(sx2 - c.sx) > .02) { el.style.setProperty('translate', sx2.toFixed(2) + 'px ' + s2.toFixed(2) + 'px', 'important'); c.s = s2; c.sx = sx2; }
    } else if (c.s || c.sx) { el.style.removeProperty('translate'); c.s = 0; c.sx = 0; }
    return { n, total, thick, zl, hg, lift, gx, gy };
  };

  /* 新しく置かれた札は、DOM に入った直後（描く前・色を塗る前）に持ち上げを付ける。描くのは次の rAF の中でも、別の rAF で札が入った時は、その回の描きより後になって、1コマ低く見えるため（先輩 12-21「置いた札が毎回沈む」） */
  let last = null, obsBoard = null;
  const early = new MutationObserver(() => {
    if (!last || !last.board.isConnected) return;
    for (const el of last.board.querySelectorAll('.card, canvas.placed3d')) {
      if (live.has(el)) continue;
      const p = place(el, last.board, [last.bx, last.by], true); if (!p) continue;
      const c = make(); live.set(el, c); c.g.visible = false; liftOf(el, c, p, last.origin, last.board);
    }
  });
  function draw(now) {
    globalThis.__tiltStep?.(now);   // 傾ける動きを、このコマの分まで進めてから読む（床の面と同じ値になる）
    const board = root.getElementById('board'), droot = board?.closest('.droot');
    if (!board || !droot) return;
    if (!style.isConnected) root.appendChild(style);
    if (canvas.previousSibling !== board) board.after(canvas);
    const want = [innerWidth, innerHeight, devicePixelRatio || 1].join();
    if (want !== size) { size = want; renderer.setPixelRatio(Math.min(3, devicePixelRatio || 1)); renderer.setSize(innerWidth, innerHeight, false); }
    // 演出が盤面を暗くしたり揺らしたりする時は、厚みも同じように
    for (const k of ['filter', 'translate']) if (canvas.style[k] !== board.style[k]) canvas.style[k] = board.style[k];
    const cs = getComputedStyle(board), origin = cs.transformOrigin.split(' ').map(parseFloat);
    const base = droot.getBoundingClientRect(), [bx, by] = at(board), [rx, ry] = at(droot), left = base.left + bx - rx, top = base.top + by - ry;
    aim(cs, left, top, origin);
    last = { board, bx, by, origin }; if (obsBoard !== board) { early.disconnect(); early.observe(board, { childList: true, subtree: true }); obsBoard = board; }

    const seen = new Set(), t = still ? 0 : now / 1000;
    let i = 0;
    for (const el of board.querySelectorAll('.card, canvas.placed3d')) {
      let p = place(el, board, [bx, by]), unseen = false;
      if (!p) { p = place(el, board, [bx, by], true); if (!p) continue; unseen = true; }   // 隠れている間も持ち上げだけは付ける（出た最初のコマから最後の高さ。先輩 12-21「置いた札が毎回沈む」）
      let c = live.get(el); if (!c) live.set(el, c = make());
      if (!unseen) seen.add(el);
      const { n, total, thick, zl, hg, lift, gx, gy } = liftOf(el, c, p, origin, board);
      if (unseen) continue;
      c.g.position.set(gx - origin[0], -(gy - origin[1]), zl); c.g.rotation.z = -p.angle;
      const flat = (m, z, depth) => { m.scale.set(p.w, p.h, depth); m.position.z = z; };
      flat(c.cap, 0, 1);
      c.slab.visible = n <= 1; c.stack.visible = n > 1;
      if (n > 1) {
        for (let j = 0; j < n; j++) { o3.position.set(0, 0, -j * LAYER); o3.scale.set(p.w, p.h, LAYER); o3.updateMatrix(); c.stack.setMatrixAt(j, o3.matrix); }
        c.stack.count = n; c.stack.instanceMatrix.needsUpdate = true;
      } else flat(c.slab, 0, thick);
      c.tag.visible = false;
      c.shadow.position.set(0, -total * .35, lift ? .3 + hg - zl : -total - .3); c.shadow.scale.set(p.w * 1.32, p.h * 1.24, 1);
      c.sheen.position.z = .4; c.sheen.scale.set(p.w, p.h, 1);
      const u = c.sheen.material.uniforms;
      u.at.value = still ? -1 : ((t * .2 + i * .137) % 1) * 4 - 1.2; u.k.value = p.alpha; u.holo.value = el.classList.contains('r-ur') || el.classList.contains('r-sec') ? 1 : 0;
      i++;
    }
    /* 枚数のホログラム：山（札のない0枚の枠も）ごとに1つ。盤から立って、自分の側を向く */
    const th = curD ? Math.atan2(curD.m23, curD.m22) : 0, ang = Number.isFinite(th) ? th + (Math.PI / 2 - th) * .25 : Math.PI / 2, hseen = new Set();
    const topView = Number.isFinite(th) && Math.abs(th) < 15 * Math.PI / 180;   // 枚数の数字は、盤を真上から見る形（卓）の時だけ。ふだんの26度・演出の45度・その途中では出さない（読み上げ用の .cnt の文字は残る）
    if (topView) for (const pile of board.querySelectorAll('[data-pile]')) {
      const cn = pile.querySelector('.cnt'), str = cn ? cn.textContent.trim() : '', q = str ? place(pile, board, [bx, by]) : null; if (!q) continue;
      let h = holos.get(pile); if (!h) { h = { g: new THREE.Group(), num: new THREE.Mesh(geo.plane, holoMat()), beam: new THREE.Mesh(geo.plane, beamMat()), str: '' }; h.num.renderOrder = 6; h.beam.renderOrder = 5; h.num.material.uniforms.seed.value = Math.random() * 50; h.g.add(h.beam, h.num); h.num.frustumCulled = h.beam.frustumCulled = h.g.frustumCulled = false; scene.add(h.g); holos.set(pile, h); }
      hseen.add(pile); h.g.visible = true;
      if (h.str !== str) { h.str = str; h.num.material.uniforms.map.value = texOf(str); }
      const cw = q.w * .9, n = Math.min(LAYERS, parseInt(str, 10) || 0), total = n > 1 ? n * LAYER : cw * THICK, zl = board.dataset.mat && curD ? total + (globalThis.__pmat?.hgt || 0) + 7 : 0, hh = cw * .6;
      /* 数字は、自分の枠の中（真ん中より盤の中央寄り）に立つ：ほかの山や枠にかからず、左右の端でも画面の外へ出ない */
      const side = q.x - origin[0] > 0 ? -1 : 1;
      let px = q.x - origin[0] + side * cw * .34;
      { const rc = pile.getBoundingClientRect(), k = rc.width / Math.max(1, q.w), half = hh * .62 * k, cx = rc.left + rc.width / 2 + side * cw * .34 * k, lim = Math.min(Math.max(half + 4, cx), innerWidth - half - 4); if (k > 0 && Number.isFinite(lim)) px += (lim - cx) / k; }   // 画面の端の山でも、数字は全部画面の中
      h.g.rotation.x = ang; h.g.position.set(px, -(q.y - origin[1]) - q.h * .06, zl + cw * .04);
      h.num.scale.set(hh * 2, hh, 1); h.num.position.set(0, hh * .5 + cw * .1, 0); h.beam.scale.set(hh * .5, cw * .14, 1); h.beam.position.set(0, cw * .06, 0);
      h.num.material.uniforms.time.value = t % 100; h.beam.material.uniforms.time.value = t % 100;
    }
    for (const [pile, h] of holos) if (!hseen.has(pile)) { h.g.visible = false; if (!pile.isConnected) { scene.remove(h.g); h.num.material.dispose(); h.beam.material.dispose(); holos.delete(pile); } }
    for (const [el, c] of live) if (!seen.has(el)) { c.g.visible = false; if (!el.isConnected) { drop(c); live.delete(el); } } else c.g.visible = true;
    renderer.render(scene, camera);
    if (window.__t3dMeasure) renderer.getContext().finish();
    stats.cards = seen.size;
  }
  function frame(now) {
    if (dead) return;
    raf = requestAnimationFrame(frame);
    const t0 = performance.now();
    try { draw(now); } catch (e) { console.warn('[卓3D] 描けないので今の札に戻す', e); stop(); return; }
    stats.ms.push(performance.now() - t0); if (stats.ms.length > 240) stats.ms.shift();
  }
  raf = requestAnimationFrame(frame);
  return { stop, stats };
}
