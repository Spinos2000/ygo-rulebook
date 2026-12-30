// 手札の札をいつも本格3Dで見せる層（12-13 MOMO）。
// 本物の札（DOM）は押す・長押し・しまう等の操作の受け口としてそのまま残し、中身だけを透明にして、
// その位置と傾きを毎コマ読み取り、同じ絵の「厚みのある札」を WebGL で重ねる。使えない端末では何も変えない。
//   mountHand3d({ root, face }) … root は卓の shadowRoot。face(el) は { key, image() } を返す（その札の絵）
import { THREE, prepare3d } from './lab-3d.js';
// 3Dの面が同じコマに重なって0.3秒止まらないよう、そのコマですでに40ms以上使っていたら、この面の描きは次のコマへ回す（連続では回さない・残り表7・8番）
const gate3d = (key, now) => { const g = (globalThis.__fx3dGate ||= { now: -1, ms: 0, skip: {} }); if (g.now !== now) { g.now = now; g.ms = 0; } if (g.ms > 40 && !g.skip[key]) { g.skip[key] = 1; return false; } g.skip[key] = 0; return true; };
const spent3d = (now, ms) => { const g = globalThis.__fx3dGate; if (g && g.now === now) g.ms += ms; };

const D = 1400, THICK = .05, RATIO = 86 / 59;

/* 本物の札の中身だけを消す（箱は残るので、指の当たりは変わらない） */
const HIDE = `
#hand0 .card, #hand1 .card, .hand-hold .hh-card { background: transparent !important; border-color: transparent !important; box-shadow: none !important; outline: none !important; }
#hand0 .card > *, #hand1 .card > *, .hand-hold .hh-card > * { visibility: hidden !important; }
#hand0 .card > .lock-tint { display: none !important; }
.droot #hand0 .card.lockbad.lockbad.lockbad.lockbad { box-shadow: none !important; }   /* 赤い枠・光は下の立体の面が出すので、札の箱の枠（右どなりにかぶる）は出さない */   /* 使えない札の赤は、立体の札の面そのものを赤く塗る（下の redMat・赤い光）。平らな札の時だけ DOM の色かぶせを使う */
#hand0 .card::before, #hand0 .card::after, #hand1 .card::before, #hand1 .card::after, .hand-hold .hh-card::before, .hand-hold .hh-card::after { display: none !important; }`;

function parts() {
  const w = 1, h = RATIO, r = .068, x = -w / 2, y = -h / 2, s = new THREE.Shape(), a = w * .984, b = h * .989;
  const X = -a / 2, Y = -b / 2;
  s.moveTo(X + r, Y); s.lineTo(X + a - r, Y); s.absarc(X + a - r, Y + r, r, -Math.PI / 2, 0); s.lineTo(X + a, Y + b - r); s.absarc(X + a - r, Y + b - r, r, 0, Math.PI / 2);
  s.lineTo(X + r, Y + b); s.absarc(X + r, Y + b - r, r, Math.PI / 2, Math.PI); s.lineTo(X, Y + r); s.absarc(X + r, Y + r, r, Math.PI, Math.PI * 1.5);
  return {
    slab: new THREE.ExtrudeGeometry(s, { depth: THICK, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -THICK / 2),
    plane: new THREE.PlaneGeometry(w, h),
    wide: new THREE.PlaneGeometry(w * 1.5, h * 1.34),
  };
}

const VERT = 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
/* 流れる光：斜めの帯がゆっくり渡り、傾けると動く。高いレアは虹色がかる */
const glossMat = () => new THREE.ShaderMaterial({ uniforms: { at: { value: 0 }, k: { value: 1 }, holo: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: VERT,
  fragmentShader: `varying vec2 v; uniform float at, k, holo;
    void main(){ vec2 d = max(abs(v - .5) * vec2(1., 1.4576) - (vec2(.5, .7288) - .068), 0.); if (length(d) > .066) discard;
      float s = v.x * .75 + v.y * .45; float wide = exp(-pow((s - at) / .17, 2.)), core = exp(-pow((s - at - .03) / .04, 2.));
      vec3 rain = .5 + .5 * cos(6.2832 * (s * 1.7 - at + vec3(0., .33, .67)));
      vec3 col = mix(vec3(.9, 1., .96), rain, holo * .7);
      gl_FragColor = vec4(col, (wide * .15 + core * .13 + holo * .025 * (1. - wide)) * k); }` });
/* 使えない札：札の面を赤く染め、縁を内側から赤く光らせる（先輩 12-19：別の層でなく札そのものを赤く） */
const redMat = () => new THREE.ShaderMaterial({ uniforms: { k: { value: 1 } }, transparent: true, depthWrite: false, vertexShader: VERT,
  fragmentShader: `varying vec2 v; uniform float k;
    void main(){ vec2 d = max(abs(v - .5) * vec2(1., 1.4576) - (vec2(.5, .7288) - .068), 0.); float r = length(d); if (r > .066) discard;
      vec2 q = abs(v - .5) * vec2(1., 1.4576); float edge = smoothstep(.0, .2, max(q.x / .5, q.y / .7288) - .72);
      gl_FragColor = vec4(mix(vec3(.95, .06, .05), vec3(1., .32, .26), edge), (.74 + .2 * edge) * k); }` });
const shadowMat = () => new THREE.ShaderMaterial({ uniforms: { k: { value: .4 } }, transparent: true, depthWrite: false, depthTest: false, vertexShader: VERT,
  fragmentShader: 'varying vec2 v; uniform float k; void main(){ vec2 p = (v - .5) * vec2(1.5, 1.952); vec2 d = max(abs(p) - vec2(.43, .66), 0.); gl_FragColor = vec4(0., 0., .02, k * (1. - smoothstep(0., .2, length(d)))); }' });
/* 選んでいる札・使える札のまわりの光（本物の札の枠の光の代わり） */
const glowMat = () => new THREE.ShaderMaterial({ uniforms: { k: { value: 0 }, c: { value: new THREE.Color() } }, transparent: true, depthWrite: false, depthTest: false, vertexShader: VERT,
  fragmentShader: 'varying vec2 v; uniform float k; uniform vec3 c; void main(){ vec2 p = (v - .5) * vec2(1.5, 1.952); vec2 d = max(abs(p) - (vec2(.5, .7288) - .068), 0.); float r = length(d) - .068; float a = r < .035 ? 1. : exp(-(r - .035) * 17.) * .8; gl_FragColor = vec4(c, a * k); }' });

/* 自分の手札と相手の手札は、卓の重なりの高さが違うので、描く面を分ける（説明の画面などは今までどおり上に出る） */
export function mountHand3d({ root, face }) {
  const style = document.createElement('style'); style.textContent = HIDE;
  const stats = { ms: [], cards: 0, size: [] };
  const mine = layer({ root, face, sel: '#hand0 .card, .hand-hold .hh-card', anchor: () => (root.querySelector('.droot.tray-closed') && root.querySelector('.hand-hold')) || root.getElementById('tray') || root.getElementById('hand0'), top: false });
  if (!mine) return null;
  const theirs = layer({ root, face, sel: '#hand1 .card', anchor: () => root.getElementById('hand1'), top: true });
  const layers = [mine, theirs].filter(Boolean);
  let raf = 0, dead = false, last = 0;
  const stop = () => { if (dead) return; dead = true; cancelAnimationFrame(raf); style.remove(); for (const l of layers) l.stop(); };
  function frame(now) {
    if (dead) return;
    raf = requestAnimationFrame(frame);
    if (!gate3d('hand', now)) return;
    const t0 = performance.now(), dt = Math.min(64, Math.max(1, now - last || 16)); last = now;
    if (layers.some(l => l.lost())) { console.warn('[手札3D] 描く面が失われたので今の札に戻す'); stop(); return; }
    if (!layers.every(l => l.ready())) return;   // 景色と材質の支度が済むまでは、描かず・今の札を隠さない
    if (!style.isConnected) root.appendChild(style);
    let n = 0;
    for (const l of layers) n += l.draw(now, dt);
    stats.cards = n; stats.size = layers.map(l => l.size());
    stats.ms.push(performance.now() - t0); if (stats.ms.length > 240) stats.ms.shift();
    spent3d(now, performance.now() - t0);
  }
  raf = requestAnimationFrame(frame);
  return { stop, stats };
}

function layer({ root, face, sel, anchor, top }) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' }); }
  catch (e) { console.warn('[手札3D] 使えないので今の札のまま', e && e.message || e); return null; }
  renderer.setClearColor(0x000000, 0); renderer.autoClear = false;
  const canvas = renderer.domElement; canvas.className = 'hand3d';
  canvas.style.cssText = 'position:fixed;left:0;width:100%;height:300px;pointer-events:none';

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, 10, D + 600);
  const sun = new THREE.DirectionalLight(0xfff2d8, 1.6); sun.position.set(-.5, .8, 1); scene.add(sun);
  const geo = parts(), textures = new Map(), live = new Map();
  const backEdge = new THREE.MeshStandardMaterial({ color: 0xd9c38c, metalness: .85, roughness: .3, emissive: 0x2a2010, emissiveIntensity: .6 });
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, phone = matchMedia('(max-width: 860px)');

  const texture = ({ key, image }) => {
    let t = textures.get(key);
    if (!t) { t = new THREE.CanvasTexture(image()); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); textures.set(key, t); }
    return t;
  };
  const make = () => {
    const g = new THREE.Group(), tilt = new THREE.Group();
    const front = new THREE.MeshBasicMaterial({ transparent: true, alphaTest: .02 }), back = new THREE.MeshBasicMaterial({ transparent: true, alphaTest: .02 });
    const edge = new THREE.Mesh(geo.slab, backEdge);
    const f = new THREE.Mesh(geo.plane, front); f.position.z = THICK / 2 + .002;
    const b = new THREE.Mesh(geo.plane, back); b.rotation.y = Math.PI; b.position.z = -THICK / 2 - .002;
    const gloss = new THREE.Mesh(geo.plane, glossMat()); gloss.position.z = THICK / 2 + .005;
    const shadow = new THREE.Mesh(geo.wide, shadowMat()); shadow.renderOrder = -2;
    const glow = new THREE.Mesh(geo.wide, glowMat()); glow.renderOrder = -1;
    const red = new THREE.Mesh(geo.plane, redMat()); red.position.z = THICK / 2 + .004; red.visible = false;
    tilt.add(edge, f, b, gloss, red); g.add(shadow, glow, tilt);
    return { g, tilt, front, back, gloss, red, shadow, glow, rx: -.1, ry: 0 }; // 新しい札は、いつもの傾き（-.1）から始める（0から起き上がる間、沈んで見えた・先輩 12-23）
  };

  /* 指：今の位置と、動かす速さ（引っぱる向きに札がしなる） */
  const finger = { x: 0, y: 0, vx: 0, vy: 0, down: false, on: false, t: 0 };
  const move = e => {
    const now = performance.now(), dt = Math.max(8, now - finger.t);
    if (finger.on) { finger.vx = finger.vx * .5 + (e.clientX - finger.x) / dt * .5; finger.vy = finger.vy * .5 + (e.clientY - finger.y) / dt * .5; }
    Object.assign(finger, { x: e.clientX, y: e.clientY, on: true, t: now });
  };
  const downF = e => { finger.on = false; move(e); finger.down = true; };
  const upF = e => { finger.down = false; if (e.pointerType !== 'mouse') finger.on = false; };
  const opt = { passive: true, capture: true };
  addEventListener('pointermove', move, opt); addEventListener('pointerdown', downF, opt); addEventListener('pointerup', upF, opt); addEventListener('pointercancel', upF, opt);

  let W = 0, H = 0, R = 0, blank = false, lost = false, ready = false;
  /* 描く面は手札のある帯だけ（画面全体を毎コマ塗らない）。帯の高さは80px刻みで、変わった時だけ作り直す */
  const size = list => {
    const full = innerHeight, step = 80;
    const edge = top ? Math.max(...list.map(x => x.p.y + x.p.w)) + 40 : Math.min(...list.map(x => x.p.y - x.p.w)) - 40;
    const hh = Math.min(full, Math.max(step, Math.ceil((top ? edge : full - edge) / step) * step));
    const css = top ? ['0px', hh + 'px'] : [(full - hh) + 'px', hh + 'px'];
    if (canvas.style.top !== css[0]) canvas.style.top = css[0];
    if (canvas.style.height !== css[1]) canvas.style.height = css[1];
    const w = canvas.clientWidth || innerWidth, h = hh, r = devicePixelRatio || 1;
    if (w === W && h === H && r === R) return;
    W = w; H = h; R = r; renderer.setPixelRatio(r); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.fov = 2 * Math.atan(h / 2 / D) * 180 / Math.PI; camera.position.set(0, 0, D); camera.updateProjectionMatrix();
  };

  /* 本物の札の、今の位置・向き・大きさ（動いている途中の値も読める） */
  const pose = el => {
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') return null;
    const alpha = parseFloat(cs.opacity); if (!(alpha > .02)) return null;
    const host = el.offsetParent; if (!host) return null;
    const hs = getComputedStyle(host); if (!(parseFloat(hs.opacity) > .02)) return null;
    const box = host.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
    if (!w) return null;
    const [ox, oy] = cs.transformOrigin.split(' ').map(parseFloat);
    const m = cs.transform === 'none' ? [1, 0, 0, 1, 0, 0] : cs.transform.slice(cs.transform.indexOf('(') + 1, -1).split(',').map(Number);
    const dx = w / 2 - ox, dy = h / 2 - oy, [a, b, c, d, e, f] = m;
    const x = box.left + el.offsetLeft + ox + a * dx + c * dy + e, y = box.top + el.offsetTop + oy + b * dx + d * dy + f;
    return { x, y, w: w * Math.hypot(a, b), angle: Math.atan2(b, a), alpha, z: +cs.zIndex || 0 };
  };

  function draw(now, dt) {
    // 卓の手札の箱のすぐ後ろに置く＝手札より上に出る物は、この札より上のまま
    const box = anchor();
    if (!box) return 0;
    if (canvas.previousSibling !== box) box.after(canvas);
    // 相手の手札は LP の欄と同じ高さに並んでいるので、描く面だけ1つ上にする（説明の画面などは上のまま）
    const tz = getComputedStyle(box).zIndex, z = String((tz === 'auto' ? 9 : +tz) + (top ? 1 : 0));
    if (canvas.style.zIndex !== z) canvas.style.zIndex = z;
    const list = [];
    let n = 0;
    for (const el of root.querySelectorAll(sel)) { const p = pose(el); if (p) list.push({ el, p, n: n++ }); }
    for (const el of live.keys()) if (!el.isConnected) { const c = live.get(el); c.front.dispose(); c.back.dispose(); c.gloss.material.dispose(); c.shadow.material.dispose(); c.glow.material.dispose(); c.red.material.dispose(); live.delete(el); }
    if (!list.length) { if (!blank) { renderer.clear(); blank = true; } return 0; }
    blank = false;
    size(list);
    const origin = canvas.getBoundingClientRect();
    list.sort((a, b) => a.p.z - b.p.z || a.n - b.n);
    renderer.clear();
    const style0 = getComputedStyle(box), accent = style0.getPropertyValue('--accent').trim() || '#e8722c', trap = style0.getPropertyValue('--trap').trim() || '#c2558f';
    const s = still ? 0 : now / 1000;
    finger.vx *= Math.pow(.992, dt); finger.vy *= Math.pow(.992, dt);
    for (const { el, p, n: i } of list) {
      let c = live.get(el);
      if (!c) { c = make(); live.set(el, c); }
      const art = face(el);
      if (!art) continue;
      if (c.key !== art.key) { c.key = art.key; c.front.map = texture(art); c.back.map = texture(art.back); c.front.needsUpdate = c.back.needsUpdate = true; }
      // 傾き：いつものゆれ＋扇の端は内向き＋指の方へ向く＋引っぱる速さでしなる
      const near = finger.on ? Math.max(0, 1 - Math.hypot(finger.x - p.x, (finger.y - p.y) * .8) / (p.w * 1.7)) : 0;
      let ry = -(p.x - W / 2) / W * .55 + Math.sin(s * .9 + i * .8) * .07;
      let rx = -.1 + Math.sin(s * .7 + i * 1.3) * .035;
      ry += near * Math.max(-.55, Math.min(.55, (finger.x - p.x) / p.w * .75));
      rx += near * Math.max(-.4, Math.min(.4, (finger.y - p.y) / (p.w * RATIO) * .6));
      if (finger.down && near > .2) { ry += Math.max(-.4, Math.min(.4, finger.vx * .35)) * near; rx += Math.max(-.3, Math.min(.3, finger.vy * .25)) * near; }
      const ease = 1 - Math.pow(.988, dt); c.rx += (rx - c.rx) * ease; c.ry += (ry - c.ry) * ease;
      c.g.position.set(p.x - origin.left - W / 2, H / 2 - (p.y - origin.top), 0);
      c.g.rotation.z = -p.angle; c.g.scale.setScalar(p.w);
      c.tilt.rotation.set(c.rx, c.ry, 0);
      c.front.opacity = c.back.opacity = p.alpha;
      const g = c.gloss.material.uniforms; g.at.value = ((s * .16 + i * .17) % 1) * 2.6 - .7 + c.ry * 1.3; g.k.value = p.alpha; g.holo.value = el.classList.contains('r-ur') || el.classList.contains('r-sec') ? 1 : 0;
      c.shadow.position.set(-c.ry * .12, -.07 + c.rx * .1, -.12); c.shadow.material.uniforms.k.value = .34 * p.alpha;
      const chosen = el.classList.contains('sel') || el.classList.contains('picked'), mine = el.closest('.hand.me');
      const bad = el.classList.contains('lockbad'), pulse = .78 + .22 * Math.sin(now / 1000 * 5.7);
      c.red.visible = bad; if (bad) c.red.material.uniforms.k.value = p.alpha * pulse;
      const glow = bad ? '#ff2a2a' : chosen ? accent : mine ? (el.classList.contains('newtrap') ? trap : el.classList.contains('can') ? accent : null) : null;
      c.glow.visible = !!glow;
      if (glow) { c.glow.material.uniforms.c.value.setStyle(glow, THREE.LinearSRGBColorSpace); c.glow.material.uniforms.k.value = p.alpha * (bad ? pulse : chosen ? 1 : .7); c.glow.position.z = -.06; }
      renderer.clearDepth(); scene.add(c.g); renderer.render(scene, camera); scene.remove(c.g);
    }
    if (window.__h3dMeasure) renderer.getContext().finish();
    return list.length;
  }

  const stop = () => {
    canvas.remove(); renderer.dispose(); renderer.forceContextLoss?.();
    removeEventListener('pointermove', move, opt); removeEventListener('pointerdown', downF, opt); removeEventListener('pointerup', upF, opt); removeEventListener('pointercancel', upF, opt);
  };
  canvas.addEventListener('webglcontextlost', () => { lost = true; });
  { const w = make(); w.front.map = w.back.map = new THREE.Texture(); w.front.map.colorSpace = THREE.SRGBColorSpace; prepare3d(renderer, scene, camera, w.g).then(() => { ready = true; }); } // 景色と材質の支度を、別の仕事で先に済ませる（残り表57番）
  return { draw, stop, lost: () => lost, ready: () => ready, size: () => [canvas.width, canvas.height] };
}
