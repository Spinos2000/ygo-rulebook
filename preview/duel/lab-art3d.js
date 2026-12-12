// ハーピィの羽根帚の「演出の素材」を3Dで1回だけ描いて、札の絵にする（試作版だけ）。
// 渦・後光・風の帯は lab-harpie.js から写し、羽と水面は lab-harpie-soft.js をそのまま使う。構図はこのファイルで自分たちが決める
import { THREE, environment } from './lab-3d.js';
import { SEEDS } from './lab-common.js';
import { fluffy, seaFloor } from './lab-harpie-soft.js?v=20261215020000';
const LIGHT = false, FEATHER = 'float feather = 1.;', floorVertex = () => '';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function vortex(scene, floor) {
  const u = { time: { value: 0 }, alpha: { value: 0 }, open: { value: 0 }, center: { value: new THREE.Vector2() } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(floor ? floor.w : 14, floor ? floor.h : 18, LIGHT ? 70 : 110, LIGHT ? 90 : 140), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: !!floor, depthTest: !!floor,
    vertexShader: floor ? floorVertex(floor) : `varying vec2 p; varying vec3 col; varying float far; uniform float time; uniform vec2 center;
      float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
      float wave(vec2 q){ float r = length(q), a = r * .75 - time * .35, c = cos(a), s = sin(a); vec2 w = mat2(c, s, -s, c) * q;
        w += vec2(noise(w * .9 + time * .12), noise(w * .9 - time * .1)) * 1.5;
        return noise(w * .8) * .65 + noise(w * 1.9 + time * .15) * .35; }
      void main(){ p = position.xy; vec2 q = p - center; float h = wave(q), r = length(q);
        far = r; float lit = clamp(1. + (wave(q + vec2(.18, 0.)) - wave(q + vec2(0., .18))) * 5., .25, 2.);
        col = mix(vec3(.012, .0, .014), vec3(.11, .002, .055), smoothstep(.3, .56, h));
        col = mix(col, vec3(.36, .006, .055), smoothstep(.56, .74, h));
        col = mix(col, vec3(.55, .035, .2), smoothstep(.73, .86, h));
        col *= lit * mix(.35, 1., smoothstep(.2, 2.2, r));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, -(1. - h) * 2.4 - 2.2 * exp(-r * r * .35), 1.); }`,
    fragmentShader: `varying vec2 p; varying vec3 col; varying float far; uniform float alpha, open;
      void main(){ ${floor ? 'float feather = 1.;' : FEATHER} float rim = exp(-pow((far - open) * 3., 2.)) * step(open, 8.8); gl_FragColor = vec4(col + vec3(.9, .15, .4) * rim, alpha * feather * (1. - smoothstep(open - .6, open + .1, far))); }` }));
  m.position.z = .02; m.renderOrder = -3; scene.add(m);
  const set = (alpha, time, x, y, open) => { m.visible = alpha > 0; u.open.value = open; u.alpha.value = alpha; u.time.value = time; u.center.value.set(x, y); };
  set.mesh = m;
  return set;
}

function haloSprite(scene) {
  const make = draw => { const c = document.createElement('canvas'); c.width = c.height = 256; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending })); };
  const ring = make(x => { const g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(60,255,170,.10)'); g.addColorStop(.34, 'rgba(90,255,190,.34)'); g.addColorStop(.52, 'rgba(255,224,140,.55)'); g.addColorStop(.7, 'rgba(255,200,110,.14)'); g.addColorStop(1, 'rgba(255,200,110,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); });
  const beams = make(x => { x.translate(128, 128); for (let i = 0; i < 28; i++) { x.rotate(Math.PI / 14); const len = i % 2 ? 126 : 92, g = x.createLinearGradient(36, 0, len, 0); g.addColorStop(0, 'rgba(255,236,170,.75)'); g.addColorStop(1, 'rgba(255,236,170,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(36, -2.6); x.lineTo(len, -.4); x.lineTo(len, .4); x.lineTo(36, 2.6); x.fill(); } });
  for (const [s, order] of [[beams, 3.05], [ring, 3.1]]) { s.renderOrder = order; scene.add(s); }
  return (a, time, x, y, z) => {
    ring.visible = beams.visible = a > .01;
    const beat = 1 + Math.sin(time * 3.2) * .05;
    ring.position.set(x, y, z); ring.scale.set(2.5 * beat, 3.5 * beat, 1); ring.material.opacity = a * .9;
    beams.position.set(x, y, z); beams.scale.set(3.9, 4.6, 1); beams.material.opacity = a * .6; beams.material.rotation = time * .35;
  };
}

function ribbons(scene, tube = .028) {
  const mat = new THREE.MeshBasicMaterial({ color: 0x8affd0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true });
  const list = [0, 1, 2].map(i => {
    const pts = Array.from({ length: 70 }, (_, k) => { const v = k / 69, a = v * Math.PI * 3.2 + i * 2.1, rad = .55 + Math.sin(v * Math.PI) * .5 + i * .08; return V(Math.cos(a) * rad, -1.9 + v * 3.6, Math.sin(a) * rad); });
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 140, tube, 6), uv = geo.attributes.uv, col = new Float32Array(uv.count * 3);
    for (let k = 0; k < uv.count; k++) col.fill(Math.sin(uv.getX(k) * Math.PI) ** 3, k * 3, k * 3 + 3);
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.Mesh(geo, mat); m.renderOrder = 3; scene.add(m); return m;
  });
  return (alpha, clock, x, y, z) => { mat.opacity = alpha * .6; list.forEach((m, i) => { m.visible = alpha > 0; m.position.set(x, y, z); m.rotation.y = -clock * (7 + i * 1.3); }); };
}


/** 大きな羽：もこもこの翠の羽と軸、先に金の金具（lab-harpie.js の bigFeather と同じ部品） */
function bigFeather(turning, holy) {
  const g = new THREE.Group(), len = 3.3, wid = .78;
  const spine = new THREE.CatmullRomCurve3(Array.from({ length: 12 }, (_, i) => { const v = i / 11; return V(Math.sin(v * v * 2.2) * wid * .55 - wid * .12, len / 2 - v * len, Math.sin(v * Math.PI) * len * .05); }));
  const down = fluffy(len, wid * 1.06, false, true); down.userData.set(1.3, .5, 1, turning, holy);
  const quill = new THREE.MeshStandardMaterial({ color: 0xfffbe8, emissive: 0x58684c, roughness: .35, metalness: .3 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc64a, metalness: 1, roughness: .22, emissive: 0x4a2c00, transparent: true });
  g.add(down, new THREE.Mesh(new THREE.TubeGeometry(spine, 60, .022, 9), quill));
  const top = spine.getPoint(0);
  const add = (geometry, y, x = 0) => { const m = new THREE.Mesh(geometry, gold); m.position.set(top.x + x, top.y + y, 0); m.renderOrder = 4; g.add(m); return m; };
  add(new THREE.CylinderGeometry(.062, .1, .26, 20), .08);
  for (const [y, r] of [[-.05, .1], [.09, .085], [.21, .066]]) add(new THREE.TorusGeometry(r, .022, 10, 32), y).rotation.x = Math.PI / 2;
  add(new THREE.SphereGeometry(.07, 18, 14), .27);
  add(new THREE.TorusGeometry(.19, .042, 14, 44), .5);
  add(new THREE.TorusGeometry(.1, .024, 10, 32), .46, .06).rotation.y = .9;
  for (const m of g.children) m.position.y -= .34;
  const box = new THREE.Group(); box.add(g); return box;
}
function small(scene, list) {
  list.forEach(([x, y, z, s, rz, ry], i) => { const f = fluffy(.78, .23, true); f.userData.set(i, .6, .95); f.position.set(x, y, z); f.scale.setScalar(s); f.rotation.set(.3, ry, rz); scene.add(f); });
}
/** 光の粒 */
function motes(scene, n, color, size, spread, z0, z1) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.3, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const pos = []; for (let i = 0; i < n; i++) { const [a, b, d] = SEEDS[(i * 3 + 17) % 400]; pos.push((a - .5) * spread, (b - .5) * spread, z0 + d * (z1 - z0)); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const p = new THREE.Points(geo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), color, size, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); p.renderOrder = 5; scene.add(p);
}

const PLANS = [
  ['案1　回る羽と渦', (scene, camera) => {
    vortex(scene, null)(1, 2.2, 0, .1, 12); scene.children.at(-1).position.z = -.2;
    const f = bigFeather(1, .5); f.position.set(.04, -.02, 1.1); f.rotation.set(.12, .55, -.62); f.scale.setScalar(.8); scene.add(f);
    const root = new THREE.Group(); root.rotation.set(.35, 0, -.62); root.position.set(0, 0, 1.1); scene.add(root);
    ribbons(root, .036)(1, .31, 0, 0, 0);
    small(scene, [[-1.15, .9, 1.4, .9, 1.1, .5], [1.2, -.85, 1.2, .8, -2, -.4], [1.05, 1.15, .6, .55, .4, 1], [-.95, -1.1, 1.7, .6, 2.4, .2]]);
    motes(scene, 170, 0x9dffd8, .07, 4.2, .2, 2.2);
    camera.position.set(0, -.5, 6.1); camera.lookAt(0, 0, .6);
  }],
  ['案2　後光をまとう羽', (scene, camera) => {
    vortex(scene, null)(.55, 5.4, .4, .5, 12); scene.children.at(-1).position.z = -1.2;
    haloSprite(scene)(1, .45, 0, .05, .55);
    const f = bigFeather(.35, 1); f.position.set(0, 0, 1); f.rotation.set(-.08, -.3, .2); f.scale.setScalar(.78); scene.add(f);
    small(scene, [[-1.15, -.55, 1.3, .8, .7, .6], [1.2, .55, .9, .7, -.9, -.5], [.9, -1.15, 1.5, .55, -2.2, .3]]);
    motes(scene, 130, 0xffe3a0, .08, 3.8, .3, 2);
    camera.position.set(0, 0, 6.2); camera.lookAt(0, 0, .6);
  }],
  ['案3　着水の水面', (scene, camera) => {
    seaFloor(scene, { w: 16, h: 18 })(1, 3.1, .15, -.25, 1.15, .12, 0, 0);
    const f = bigFeather(.25, .7); f.position.set(.08, .1, 1.3); f.rotation.set(1.12, .35, -.55); f.scale.setScalar(.72); scene.add(f);
    small(scene, [[-1.2, .7, .7, .75, 1.4, .4], [1.25, -.2, 1.5, .6, -1.2, -.6]]);
    motes(scene, 110, 0xcffff0, .06, 3.6, .1, 1.8);
    camera.position.set(0, -4.9, 4.2); camera.up.set(0, 0, 1); camera.lookAt(0, .05, .85);
  }],
];

/** 3案を size 画素の静止画にして返す。描き終わったら3Dは捨てる */
export function harpieArts(size = 1024) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(size, size, false); renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  const env = environment(renderer);
  const out = PLANS.map(([name, set]) => {
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, .1, 60);
    scene.background = new THREE.Color(0x07030c); scene.environment = env;
    scene.add(new THREE.AmbientLight(0xffffff, .7));
    const sun = new THREE.DirectionalLight(0xfff2d0, 2.2); sun.position.set(-3, 3, 5); scene.add(sun);
    const back = new THREE.DirectionalLight(0x66ffc0, 1.4); back.position.set(3, -1, 2); scene.add(back);
    set(scene, camera);
    renderer.render(scene, camera);
    // 光のにじみと、周りを少し落として絵を締める
    const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d');
    x.drawImage(renderer.domElement, 0, 0);
    x.globalCompositeOperation = 'lighter'; x.globalAlpha = .28; x.filter = 'blur(' + size / 60 + 'px) brightness(.9) contrast(1.5)'; x.drawImage(renderer.domElement, 0, 0); x.filter = 'none'; x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    const g = x.createRadialGradient(size / 2, size / 2, size * .34, size / 2, size / 2, size * .74); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.5)'); x.fillStyle = g; x.fillRect(0, 0, size, size);
    return { name, canvas: c };
  });
  renderer.dispose(); renderer.forceContextLoss();
  return out;
}
