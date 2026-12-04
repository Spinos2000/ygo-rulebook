// ライフ電卓の3D見本：コイン・サイコロ・カウンター＋1。結果は呼ぶ側が決め、ここは出し方だけ（fxCalc(kind, value)）
import { THREE } from './lab-3d.js';

const NAVY = 0x0f1b33, STAGE = 0x08101f, ORANGE = 0xff6a2a, BLUE = 0x4c8dff, PAPER = 0xf2f4f8;
const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v, seg = (t, a, b) => clamp((t - a) / (b - a)), out = p => 1 - (1 - p) ** 3;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const matte = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: .82, metalness: .08, ...extra });

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(STAGE); scene.fog = new THREE.Fog(STAGE, 14, 24);
const camera = new THREE.PerspectiveCamera(36, 1, .1, 60);
scene.add(new THREE.HemisphereLight(0xdfe6ff, 0x0a1020, .85));
const key = new THREE.DirectionalLight(0xffffff, 1.7); key.position.set(-2, 7, 3); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 }); key.shadow.radius = 5; scene.add(key);
const warm = new THREE.PointLight(ORANGE, 22, 14); warm.position.set(-3.4, 1.6, -.5); scene.add(warm);
const cool = new THREE.PointLight(BLUE, 26, 14); cool.position.set(3.4, 1.8, -1.2); scene.add(cool);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), matte(0x13233f)); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
for (const [r, c] of [[2.15, ORANGE], [2.3, BLUE]]) { const m = new THREE.Mesh(new THREE.RingGeometry(r, r + .025, 96), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .55 })); m.rotation.x = -Math.PI / 2; m.position.y = .004; scene.add(m); }
const burst = new THREE.Mesh(new THREE.RingGeometry(.92, 1, 64), new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, depthWrite: false })); burst.rotation.x = -Math.PI / 2; burst.position.y = .01; burst.visible = false; scene.add(burst);
const shadows = o => { o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; };

function label(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const paint = (...a) => { const x = c.getContext('2d'); x.clearRect(0, 0, w, h); draw(x, ...a); t.needsUpdate = true; }; return { t, paint }; }

/* ---- サイコロ：角の丸い白いつや消し。1の目だけオレンジ ---- */
const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
const FACES = { 1: V(0, 1, 0), 6: V(0, -1, 0), 2: V(0, 0, 1), 5: V(0, 0, -1), 3: V(1, 0, 0), 4: V(-1, 0, 0) };
const S = 1.3, ROUND = .17;
function makeDie() {
  const g = new THREE.Group(), geo = new THREE.BoxGeometry(S, S, S, 12, 12, 12), p = geo.attributes.position, nm = geo.attributes.normal, lim = S / 2 - ROUND, v = V(), c = V();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); c.set(Math.max(-lim, Math.min(lim, v.x)), Math.max(-lim, Math.min(lim, v.y)), Math.max(-lim, Math.min(lim, v.z))); v.sub(c).normalize(); nm.setXYZ(i, v.x, v.y, v.z); c.addScaledVector(v, ROUND); p.setXYZ(i, c.x, c.y, c.z); }
  g.add(new THREE.Mesh(geo, matte(PAPER, { roughness: .6 })));
  for (const [n, dir] of Object.entries(FACES)) {
    const face = new THREE.Group(); face.quaternion.setFromUnitVectors(V(0, 0, 1), dir);
    for (const [x, y] of PIPS[n]) { const dot = new THREE.Mesh(new THREE.CircleGeometry(n === '1' ? .19 : .115, 32), matte(n === '1' ? ORANGE : NAVY, { roughness: .45 })); dot.position.set(x * .31, y * .31, S / 2 + .002); face.add(dot); }
    g.add(face);
  }
  return shadows(g);
}
/* ---- コイン：表はオレンジ、裏は青。縁は刻み入り ---- */
function makeCoin() {
  const g = new THREE.Group(), R = 1.05, H = .2;
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 72, 1), matte(0xc9cfdc, { metalness: .6, roughness: .48 })));
  for (let i = 0; i < 72; i++) { const a = i / 72 * Math.PI * 2, m = new THREE.Mesh(new THREE.BoxGeometry(.035, H * .86, .03), matte(0x8c96ac, { metalness: .6, roughness: .5 })); m.position.set(Math.sin(a) * R, 0, Math.cos(a) * R); m.rotation.y = a; g.add(m); }
  [['表', '#ff6a2a', 1], ['裏', '#3f7fe8', -1]].forEach(([word, color, side]) => {
    const l = label(512, 512, x => { x.fillStyle = color; x.fillRect(0, 0, 512, 512); x.strokeStyle = '#fff'; x.lineWidth = 12; x.beginPath(); x.arc(256, 256, 212, 0, 7); x.stroke(); x.fillStyle = '#fff'; x.font = '900 230px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(word, 256, 270); });
    l.paint();
    const f = new THREE.Mesh(new THREE.CircleGeometry(R * .95, 72), matte(0xffffff, { map: l.t, roughness: .55, metalness: .15 })); f.position.y = side * (H / 2 + .003); f.rotation.x = -side * Math.PI / 2; g.add(f);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(R * .96, .045, 10, 72), matte(0xc9cfdc, { metalness: .6, roughness: .45 })); rim.position.y = side * H / 2; rim.rotation.x = Math.PI / 2; g.add(rim);
  });
  return shadows(g);
}
/* ---- カウンター：紺の札に数。上から結晶が落ちてはまり、数が1つ増える ---- */
function makeCounter() {
  const g = new THREE.Group();
  const l = label(512, 640, (x, name, n) => { x.fillStyle = '#17294c'; x.fillRect(0, 0, 512, 640); x.fillStyle = '#ff6a2a'; x.fillRect(0, 0, 512, 16); x.textAlign = 'center'; x.fillStyle = '#f2f4f8'; x.font = '700 44px system-ui, sans-serif'; x.fillText(name, 256, 100, 470); x.font = '700 330px Oswald, system-ui, sans-serif'; x.textBaseline = 'middle'; x.fillText(String(n), 256, 360); x.textBaseline = 'alphabetic'; });
  const slab = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.75, .22), matte(0x25375a)); slab.add(body);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.625), matte(0xffffff, { map: l.t, emissive: 0xffffff, emissiveMap: l.t, emissiveIntensity: .22 })); face.position.z = .112; slab.add(face);
  slab.rotation.x = -.62; slab.position.set(0, 1.15, 0); g.add(slab);
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(.34), matte(ORANGE, { flatShading: true, emissive: ORANGE, emissiveIntensity: .35, roughness: .55 })); gem.scale.y = 1.45; g.add(gem);
  shadows(g);
  return { g, slab, gem, l };
}

const die = makeDie(), coin = makeCoin(), ctr = makeCounter();
scene.add(die, coin, ctr.g);
const res = document.getElementById('res');
let now = null, count = 0;
const DUR = { dice: 1900, coin: 2100, counter: 1300 };

/** 演出を始める。value：サイコロ 1〜6／コイン 1=表 0=裏／カウンター 増えた後の数。name はカウンターの名前 */
function fxCalc(kind, value, name = '魔力カウンター') {
  die.visible = kind === 'dice'; coin.visible = kind === 'coin'; ctr.g.visible = kind === 'counter';
  res.className = ''; burst.visible = false;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  now = { kind, value, name, t0: null, dur: reduce ? 1 : DUR[kind], shown: false, drawn: null, spin: V(.8 + Math.random(), .3 + Math.random() * .6, .5 + Math.random()).normalize(), yaw: (Math.random() - .5) * .7 };
  document.querySelectorAll('[data-k]').forEach(b => b.classList.toggle('on', b.dataset.k === kind));
}
window.fxCalc = fxCalc;

function bounce(p) { // 高さ：投げ上げて、2回はねて止まる
  if (p < .52) { const u = p / .52; return 2.4 * (1 - u * u) + u * (1 - u) * 3.2; }
  if (p < .78) { const u = (p - .52) / .26; return 4 * u * (1 - u) * .75; }
  if (p < .92) { const u = (p - .78) / .14; return 4 * u * (1 - u) * .2; }
  return 0;
}
function hit(p, at, x, z, color, big) { const q = seg(p, at, at + .2); if (q > 0 && q < 1) { burst.visible = true; burst.position.x = x; burst.position.z = z; burst.scale.setScalar(.5 + out(q) * big); burst.material.opacity = (1 - q) * .8; burst.material.color.set(color); } }
const Q = new THREE.Quaternion(), R = new THREE.Quaternion();
function draw(ms) {
  if (!now) return;
  if (now.t0 === null) now.t0 = ms;
  const fixed = new URLSearchParams(location.search).get('t');
  const t = fixed === null ? ms - now.t0 : Number(fixed), p = clamp(t / now.dur), { kind, value } = now;
  burst.visible = false;
  let shake = 0;
  if (kind === 'dice') {
    const e = out(seg(p, 0, .92));
    Q.setFromAxisAngle(V(0, 1, 0), now.yaw).multiply(R.setFromUnitVectors(FACES[value], V(0, 1, 0)));
    die.quaternion.setFromAxisAngle(now.spin, (1 - e) * Math.PI * 7).multiply(Q);
    die.position.set(-2.6 * (1 - out(seg(p, 0, .9))), S / 2 + bounce(p) + Math.sin(Math.PI * seg(p, 0, .92)) * .08, 1.1 * (1 - e));
    hit(p, .52, die.position.x, die.position.z, ORANGE, 1.7);
    shake = p > .52 && p < .66 ? .06 * (1 - seg(p, .52, .66)) : 0;
  } else if (kind === 'coin') {
    const e = seg(p, 0, .82), h = 4 * e * (1 - e) * 2.5, wob = seg(p, .82, 1), end = value ? 0 : Math.PI;
    coin.rotation.set(end - (1 - out(e) * .25 - e * .75) * Math.PI * 10 + Math.sin(wob * 24) * .22 * (1 - wob) * (p > .82 ? 1 : 0), 0, Math.sin(e * Math.PI) * .18 + Math.cos(wob * 21) * .12 * (1 - wob) * (p > .82 ? 1 : 0));
    coin.position.set(0, .1 + h + Math.abs(coin.rotation.z) * .5, 0);
    hit(p, .82, 0, 0, value ? ORANGE : BLUE, 2.1);
    shake = p > .82 && p < .93 ? .05 * (1 - seg(p, .82, .93)) : 0;
  } else {
    const fall = seg(p, 0, .5), after = seg(p, .5, 1), n = p < .5 ? value - 1 : value;
    if (n !== now.drawn) { ctr.l.paint(now.name, n); now.drawn = n; }
    ctr.gem.visible = p < .56;
    ctr.gem.position.set((1 - fall) * 1.3, 4.6 - fall * fall * 3.3, .6); ctr.gem.rotation.set(0, fall * 8, (1 - fall) * .9); ctr.gem.scale.setScalar((1 - seg(p, .5, .56)) * .9 + .001); ctr.gem.scale.y *= 1.45;
    const kick = p >= .5 ? Math.sin(after * 18) * (1 - after) : 0;
    ctr.slab.position.y = 1.15 - kick * .12; ctr.slab.rotation.x = -.62 - kick * .09; ctr.slab.scale.setScalar(1 + Math.max(0, kick) * .07);
    hit(p, .5, 0, .5, ORANGE, 2.2);
  }
  // 縦長でも舞台が横に収まる距離にする
  const d = Math.max(8.6, 5.6 / Math.min(1, camera.aspect) * 1.0);
  camera.position.set((Math.random() - .5) * shake, d * .8 + (Math.random() - .5) * shake, d * .6); camera.lookAt(0, kind === 'counter' ? 1.1 : .5, 0);
  if (p >= 1 && !now.shown) {
    now.shown = true;
    res.innerHTML = kind === 'dice' ? `${value}<small>サイコロの目</small>` : kind === 'coin' ? `${value ? '表' : '裏'}<small>コインの結果</small>` : `＋1<small>${now.name}：${value}</small>`;
    res.className = 'on';
    if (parent !== window) parent.postMessage({ fx3d: 'done' }, location.origin);
  }
  renderer.render(scene, camera);
}
function size() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', size); size();
const rnd = n => crypto.getRandomValues(new Uint32Array(1))[0] % n;
document.querySelectorAll('[data-k]').forEach(b => b.addEventListener('click', () => {
  const k = b.dataset.k;
  fxCalc(k, k === 'dice' ? rnd(6) + 1 : k === 'coin' ? rnd(2) : ++count);
}));
const q = new URLSearchParams(location.search), first = q.get('k') || 'dice';
if (first === 'counter') count = Number(q.get('v') || 1);
fxCalc(first, q.has('v') ? Number(q.get('v')) : first === 'dice' ? rnd(6) + 1 : first === 'coin' ? rnd(2) : (count = 1));
renderer.setAnimationLoop(draw);
