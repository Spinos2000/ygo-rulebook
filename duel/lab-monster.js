// モンスターの札の絵の見本（試作版だけ）。属性＝色、種族＝チェスの駒のような自作の立体。公式のモンスターの姿は写さない。
// 1体ずつ1回だけ3Dで描いて静止画にする。札は本番の演出の札（fx.js の cardImg）で、絵の欄だけ差し替える
import { THREE, environment } from './lab-3d.js';

// 属性の色：[駒の石, 飾り, 光, 背景の明るい方, 背景の暗い方]
const COLORS = {
  光: [0xfff3cc, 0xe8b83c, 0xfff2a0, '#d8b45a', '#3a2a0c'], 闇: [0x6a3aa8, 0xb9a0e8, 0xd070ff, '#6a3494', '#0e0618'], 炎: [0xd0402a, 0xffa33c, 0xffb040, '#b8421c', '#220604'],
  水: [0x2f78c8, 0xbfe8ff, 0x70e0ff, '#2c70b0', '#04101f'], 風: [0x3a9c64, 0xd2f2b8, 0x9cffb8, '#3c9468', '#04180e'], 地: [0x9a6c3c, 0xe0c088, 0xffcf80, '#8c6434', '#180e06'],
  神: [0xe0a828, 0xb02a28, 0xffe070, '#c08a1c', '#240804'],
};
const SAMPLE = ['ドラゴン族', '魔法使い族', '戦士族', '悪魔族', '獣族', '機械族', '天使族', '恐竜族'];
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);

/* ---------- 部品 ---------- */
function parts(group, mats) {
  const add = (geo, m = 'body', [x, y, z] = [0, 0, 0], rot, scale) => {
    const o = new THREE.Mesh(geo, mats[m]); o.position.set(x, y, z); if (rot) o.rotation.set(...rot); if (scale) o.scale.set(...scale);
    o.castShadow = o.receiveShadow = true; group.add(o); return o;
  };
  const lathe = (pts, m, pos, rot, scale) => add(new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(60), 56), m, pos, rot, scale);
  const ball = (r, m, pos, scale, rot) => add(new THREE.SphereGeometry(r, 36, 24), m, pos, rot, scale);
  const cone = (r, h, m, pos, rot, scale) => add(new THREE.ConeGeometry(r, h, 28), m, pos, rot, scale);
  const rod = (r1, r2, h, m, pos, rot) => add(new THREE.CylinderGeometry(r1, r2, h, 28), m, pos, rot);
  const ring = (r, t, m, pos, rot) => add(new THREE.TorusGeometry(r, t, 14, 56), m, pos, rot);
  /** 太さの変わる管（首・尾・角） */
  const horn = (pts, r0, r1, m = 'body') => {
    const curve = new THREE.CatmullRomCurve3(pts.map(p => V(...p))), N = 48, S = 20, f = curve.computeFrenetFrames(N, false), pos = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, c = curve.getPointAt(t), r = r0 + (r1 - r0) * t;
      for (let k = 0; k <= S; k++) { const a = k / S * Math.PI * 2, p = c.clone().addScaledVector(f.normals[i], Math.cos(a) * r).addScaledVector(f.binormals[i], Math.sin(a) * r); pos.push(p.x, p.y, p.z); }
    }
    for (let i = 0; i < N; i++) for (let k = 0; k < S; k++) { const a = i * (S + 1) + k, b = a + S + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    ball(r0, m, pts[0]); ball(Math.max(r1, .012), m, pts.at(-1));
    return add(g, m);
  };
  /** 平らな形に厚みと丸い面取り（翼・盾） */
  const plate = (draw, depth, m, pos, rot, scale) => { const s = new THREE.Shape(); draw(s); return add(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: depth * .6, bevelSize: .025, bevelSegments: 3, curveSegments: 24 }), m, pos, rot, scale); };
  return { add, lathe, ball, cone, rod, ring, horn, plate };
}
const batWing = s => { s.moveTo(0, 0); s.quadraticCurveTo(.25, .8, 1.15, .98); s.quadraticCurveTo(.92, .72, 1.02, .38); s.quadraticCurveTo(.74, .48, .66, .12); s.quadraticCurveTo(.42, .3, .34, -.08); s.quadraticCurveTo(.18, .08, 0, -.22); };

const FIGURES = {
  ドラゴン族(p) {
    p.ball(.36, 'body', [0, .78, 0], [1, 1.2, 1]);
    p.horn([[0, .95, .05], [0, 1.35, .28], [0, 1.7, .12], [0, 1.95, .24]], .23, .13);
    p.ball(.18, 'body', [0, 2.02, .28], [1, .9, 1.1]);
    p.horn([[0, 2.04, .36], [0, 2.02, .58], [0, 1.96, .82]], .13, .05);
    p.horn([[0, 1.9, .32], [0, 1.8, .52], [0, 1.79, .72]], .09, .03);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) p.cone(.016, .07, 'skin', [s * (.075 - i * .01), 1.9 - i * .006, .53 + i * .075], [Math.PI, 0, 0]);
    for (const s of [-1, 1]) {
      p.horn([[s * .1, 2.12, .24], [s * .2, 2.34, .02], [s * .22, 2.44, -.3]], .065, .006, 'trim');
      p.horn([[s * .15, 2.02, .22], [s * .3, 2.06, .02], [s * .36, 2.14, -.14]], .04, .004, 'trim');
      p.horn([[s * .06, 2.13, .38], [s * .13, 2.16, .3], [s * .17, 2.14, .2]], .035, .02);
      p.ball(.034, 'glow', [s * .115, 2.08, .42], [1, .7, 1.3]);
      p.plate(batWing, .025, 'trim', [s * .2, 1.05, -.12], [0, s > 0 ? -.28 : Math.PI + .28, .12], [1.02, 1.02, 1]);
      p.horn([[s * .24, .75, .1], [s * .34, .5, .26], [s * .3, .34, .38]], .13, .07);
    }
    p.horn([[0, .6, -.25], [-.45, .38, -.28], [-.55, .34, .22], [-.15, .36, .5], [.28, .4, .44]], .17, .012);
    for (let i = 0; i < 5; i++) p.cone(.045, .15, 'trim', [0, 1.1 + i * .19, -.14 + Math.sin(i * 1.3) * .14], [-.7, 0, 0]);
  },
  魔法使い族(p) {
    p.lathe([[.55, .3], [.46, .5], [.3, .95], [.2, 1.35], [.27, 1.5], [.12, 1.68], [0, 1.7]], 'body');
    p.ring(.27, .035, 'trim', [0, 1.12, 0], [Math.PI / 2, 0, 0]);
    p.ball(.19, 'skin', [0, 1.86, 0]);
    for (const s of [-1, 1]) p.ball(.028, 'glow', [s * .07, 1.87, .175]);
    p.lathe([[.5, 1.98], [.44, 2.01], [.24, 2.04], [.2, 2.2], [.1, 2.48], [0, 2.52]], 'body');
    p.horn([[0, 2.44, 0], [.04, 2.66, -.03], [.2, 2.74, -.07], [.34, 2.64, -.08]], .085, .012);
    p.ring(.215, .028, 'trim', [0, 2.08, 0], [Math.PI / 2, 0, 0]);
    p.horn([[.2, 1.5, 0], [.42, 1.34, .1], [.55, 1.38, .22]], .13, .075);
    p.rod(.032, .038, 1.85, 'trim', [.58, 1.22, .23]);
    p.ring(.15, .028, 'trim', [.58, 2.27, .23]); p.ball(.085, 'glow', [.58, 2.27, .23]);
  },
  戦士族(p) {
    p.lathe([[.38, .3], [.3, .55], [.2, .95], [.36, 1.4], [.34, 1.55], [.12, 1.68], [0, 1.7]], 'body');
    p.ring(.22, .045, 'trim', [0, .98, 0], [Math.PI / 2, 0, 0]);
    p.ball(.24, 'body', [0, 1.92, 0], [1, 1.08, 1]);
    p.add(new THREE.BoxGeometry(.3, .045, .1), 'glow', [0, 1.92, .2]);
    p.horn([[0, 2.12, .18], [0, 2.38, 0], [0, 2.24, -.28], [0, 1.98, -.4]], .07, .012, 'trim');
    for (const s of [-1, 1]) p.ball(.19, 'trim', [s * .4, 1.5, 0], [1, .8, 1]);
    p.plate(s => { s.moveTo(-.28, .38); s.quadraticCurveTo(0, .5, .28, .38); s.quadraticCurveTo(.27, -.12, 0, -.48); s.quadraticCurveTo(-.27, -.12, -.28, .38); }, .06, 'trim', [-.46, 1.08, .3], [0, -.32, .06]);
    p.ball(.09, 'glow', [-.48, 1.13, .39], [1, 1, .45]);
    p.plate(s => { s.moveTo(-.075, 0); s.lineTo(-.075, 1.15); s.lineTo(0, 1.36); s.lineTo(.075, 1.15); s.lineTo(.075, 0); }, .02, 'metal', [.56, 1.2, .24], [0, 0, -.14]);
    p.add(new THREE.BoxGeometry(.38, .07, .1), 'trim', [.56, 1.19, .25], [0, 0, -.14]);
    p.rod(.04, .04, .3, 'body', [.535, 1.03, .25], [0, 0, -.14]);
  },
  悪魔族(p) {
    p.lathe([[.36, .3], [.18, .7], [.2, 1.1], [.38, 1.45], [.2, 1.66], [0, 1.68]], 'body');
    p.ball(.23, 'body', [0, 1.85, .05], [1, .95, 1]);
    p.cone(.07, .18, 'body', [0, 1.65, .2], [Math.PI, 0, 0]);
    for (const s of [-1, 1]) {
      p.horn([[s * .14, 1.98, .06], [s * .42, 2.08, .04], [s * .5, 2.34, .08], [s * .38, 2.56, .16]], .09, .006, 'trim');
      p.ball(.04, 'glow', [s * .085, 1.88, .27], [1.5, .6, 1]);
      p.plate(batWing, .025, 'body', [s * .22, 1.32, -.2], [0, s > 0 ? -.25 : Math.PI + .25, -.05], [.86, .86, 1]);
      p.horn([[s * .34, 1.45, 0], [s * .56, 1.15, .14], [s * .5, .92, .34]], .11, .05);
    }
    p.horn([[0, .75, -.2], [.5, .5, -.2], [.62, .75, .15], [.5, 1.02, .3]], .06, .015);
    p.cone(.09, .2, 'trim', [.46, 1.12, .33], [0, 0, .45]);
    p.ball(.1, 'glow', [0, 1.32, .33], [1, 1.2, .5]);
  },
  獣族(p) {
    p.ball(.4, 'body', [0, .68, -.22], [1, 1, 1.1]);
    p.horn([[0, .7, -.18], [0, 1.1, .02], [0, 1.42, .14]], .36, .23);
    for (const s of [-1, 1]) {
      p.horn([[s * .22, 1.05, .2], [s * .24, .65, .34], [s * .24, .36, .38]], .12, .085);
      p.ball(.11, 'body', [s * .24, .36, .46], [1, .7, 1.35]);
      p.ball(.2, 'body', [s * .34, .52, -.14], [.8, 1.1, 1.3]);
      p.cone(.1, .24, 'trim', [s * .24, 2.02, .14], [0, 0, -s * .35]);
      p.ball(.038, 'glow', [s * .11, 1.76, .52]);
    }
    for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 16; i++) { const a = (i + ring * .5) / 16 * Math.PI * 2, R = .31 + ring * .05; p.cone(.1, .34 - ring * .05, 'trim', [Math.cos(a) * R, 1.66 + Math.sin(a) * R, .17 - ring * .14], [-.25 - ring * .2, 0, a - Math.PI / 2]); }
    p.ball(.27, 'body', [0, 1.68, .27]);
    p.ball(.14, 'body', [0, 1.6, .5], [1.15, .82, 1]);
    p.ball(.05, 'trim', [0, 1.65, .64], [1.3, .9, .8]);
    p.horn([[0, .55, -.6], [-.55, .4, -.5], [-.7, .75, -.15], [-.55, 1.05, -.05]], .07, .045);
    p.ball(.13, 'trim', [-.52, 1.12, -.04], [1, 1.35, 1]);
  },
  機械族(p) {
    p.rod(.34, .44, .3, 'body', [0, .46, 0]); p.rod(.18, .18, .34, 'metal', [0, .76, 0]);
    for (const y of [.68, .78, .88]) p.ring(.2, .03, 'trim', [0, y, 0], [Math.PI / 2, 0, 0]);
    p.rod(.42, .26, .66, 'body', [0, 1.22, 0]);
    p.ring(.18, .05, 'trim', [0, 1.3, .34]); p.ball(.12, 'glow', [0, 1.3, .33], [1, 1, .6]);
    p.rod(.12, .12, .16, 'metal', [0, 1.62, 0]);
    p.rod(.24, .27, .36, 'body', [0, 1.86, 0]); p.ball(.24, 'body', [0, 2.04, 0], [1, .5, 1]);
    p.ring(.26, .045, 'glow', [0, 1.88, 0], [Math.PI / 2, 0, 0]);
    p.rod(.016, .016, .34, 'metal', [0, 2.3, 0]); p.ball(.055, 'glow', [0, 2.48, 0]);
    const gear = s => { const n = 12; for (let i = 0; i <= n * 4; i++) { const a = i / (n * 4) * Math.PI * 2, r = i % 4 < 2 ? .62 : .5; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } const h = new THREE.Path(); h.absarc(0, 0, .3, 0, Math.PI * 2, true); s.holes.push(h); };
    p.plate(gear, .06, 'trim', [0, 1.5, -.38]);
    for (const s of [-1, 1]) { p.ball(.18, 'trim', [s * .52, 1.42, 0]); p.rod(.07, .07, .46, 'metal', [s * .6, 1.14, 0], [0, 0, s * .22]); p.rod(.14, .12, .34, 'body', [s * .68, .82, 0], [0, 0, s * .12]); }
  },
  天使族(p) {
    p.lathe([[.4, .3], [.3, .55], [.17, 1.0], [.13, 1.3], [.22, 1.5], [.09, 1.68], [0, 1.7]], 'body');
    p.ring(.15, .025, 'trim', [0, 1.28, 0], [Math.PI / 2, 0, 0]);
    p.ball(.18, 'skin', [0, 1.86, 0]);
    p.ring(.24, .028, 'glow', [0, 2.22, -.02], [Math.PI / 2 - .28, 0, 0]);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 8; i++) { const a = 1.05 - i * .27, len = .78 - i * .045; p.ball(.5, i % 2 ? 'skin' : 'trim', [s * (.12 + Math.cos(a) * len * .62), 1.42 + Math.sin(a) * len * .72, -.2 - i * .012], [len, .17, .06], [0, 0, s > 0 ? a : Math.PI - a]); }
      p.horn([[s * .2, 1.5, 0], [s * .26, 1.24, .2], [s * .05, 1.3, .3]], .07, .045);
    }
    p.ball(.08, 'glow', [0, 1.32, .32]);
  },
  恐竜族(p) {
    p.ball(.4, 'body', [0, 1.12, -.05], [.92, 1.0, 1.28], [-.5, 0, 0]);
    p.horn([[0, 1.3, .22], [0, 1.65, .38], [0, 1.84, .52]], .27, .2);
    p.ball(.27, 'body', [0, 1.94, .58], [1, .86, 1.1]);
    p.ball(.22, 'body', [0, 1.9, .88], [.82, .62, 1.35]);
    p.ball(.19, 'body', [0, 1.7, .78], [.8, .34, 1.35], [.28, 0, 0]);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) p.cone(.026, .09, 'skin', [s * .12, 1.79, .75 + i * .075], [Math.PI, 0, 0]);
    for (const s of [-1, 1]) {
      p.ball(.045, 'glow', [s * .2, 2.04, .72]);
      p.horn([[s * .28, 1.05, -.05], [s * .38, .72, .18], [s * .34, .38, .05]], .19, .1);
      p.ball(.13, 'body', [s * .34, .35, .17], [1, .6, 1.5]);
      p.horn([[s * .26, 1.38, .24], [s * .34, 1.18, .46], [s * .28, 1.2, .6]], .075, .03);
    }
    p.horn([[0, .98, -.4], [0, .72, -.85], [.4, .55, -.95], [.78, .78, -.6]], .27, .012);
    for (let i = 0; i < 6; i++) p.cone(.06, .18, 'trim', [0, 1.9 - i * .15, .34 - i * .17], [-.75, 0, 0]);
  },
};

/* ---------- 描く ---------- */
function makeRenderer(size) {
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setSize(size, size, false); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  return { r, env: environment(r), size };
}
function figureArt({ r, env, size }, race, attr) {
  const [body, trim, light, hi, lo] = COLORS[attr] || COLORS.地;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, .1, 40);
  const bg = document.createElement('canvas'); bg.width = bg.height = 512;
  const b = bg.getContext('2d'), g = b.createRadialGradient(256, 200, 10, 256, 240, 360);
  g.addColorStop(0, hi); g.addColorStop(1, lo); b.fillStyle = g; b.fillRect(0, 0, 512, 512);
  // 後光：細い光の筋と輪
  b.save(); b.translate(256, 205); b.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 36; i++) { b.rotate(Math.PI / 18); const len = i % 2 ? 330 : 230, l = b.createLinearGradient(60, 0, len, 0); l.addColorStop(0, 'rgba(255,255,230,.17)'); l.addColorStop(1, 'rgba(255,255,230,0)'); b.fillStyle = l; b.beginPath(); b.moveTo(60, -4); b.lineTo(len, -11); b.lineTo(len, 11); b.lineTo(60, 4); b.fill(); }
  for (const [rad, w, a] of [[158, 3, .5], [172, 1.4, .35]]) { b.strokeStyle = `rgba(255,248,220,${a})`; b.lineWidth = w; b.beginPath(); b.arc(0, 0, rad, 0, 7); b.stroke(); }
  b.restore();
  const t = new THREE.CanvasTexture(bg); t.colorSpace = THREE.SRGBColorSpace; scene.background = t; scene.environment = env;
  const phys = (color, o) => new THREE.MeshPhysicalMaterial({ color, roughness: .3, metalness: .25, clearcoat: 1, clearcoatRoughness: .15, ...o });
  const mats = {
    body: phys(body, { emissive: body, emissiveIntensity: .06 }), trim: phys(trim, { metalness: .75, roughness: .24 }), metal: phys(0xdfe4ee, { metalness: 1, roughness: .2 }),
    skin: phys(new THREE.Color(trim).lerp(new THREE.Color(0xfff4e6), .72), { metalness: .1 }), glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(light).lerp(new THREE.Color(0xffffff), .35) }),
  };
  const fig = new THREE.Group(); FIGURES[race](parts(fig, mats)); fig.rotation.y = race === 'ドラゴン族' ? -.85 : -.46; scene.add(fig);
  // 台座：磨いた黒い石に、飾りの輪を2本
  const base = new THREE.Group(), p = parts(base, { ...mats, stone: phys(new THREE.Color(body).multiplyScalar(.16), { roughness: .18, metalness: .4 }) });
  p.lathe([[0, 0], [.82, 0], [.84, .08], [.72, .13], [.66, .24], [.72, .3], [.68, .34], [0, .34]], 'stone');
  p.ring(.8, .025, 'trim', [0, .09, 0], [Math.PI / 2, 0, 0]); p.ring(.7, .02, 'trim', [0, .31, 0], [Math.PI / 2, 0, 0]);
  scene.add(base);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(4, 48), new THREE.ShadowMaterial({ opacity: .45 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x30203a, .75));
  const key = new THREE.DirectionalLight(0xfff4e0, 2.1); key.position.set(-2.4, 4.5, 3.4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -2, right: 2, top: 3, bottom: -1 }); key.shadow.bias = -.0005; key.shadow.normalBias = .02; scene.add(key);
  const rim = new THREE.DirectionalLight(light, 2.6); rim.position.set(2.6, 2.2, -2.8); scene.add(rim);
  camera.position.set(0, 2.15, 6.1); camera.lookAt(0, 1.34, 0);
  r.render(scene, camera);
  const c = document.createElement('canvas'); c.width = c.height = size; c.getContext('2d').drawImage(r.domElement, 0, 0);
  scene.traverse(o => { o.geometry?.dispose(); }); t.dispose();
  return c;
}

/** 本番の cardImg を、k 倍の画素で描かせる */
function cardAt(cardImg, d, k) {
  const make = document.createElement;
  document.createElement = function (tag, o) {
    const el = make.call(document, tag, o);
    if (tag !== 'canvas') return el;
    const W = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'width'), H = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'height'), get = el.getContext.bind(el);
    Object.defineProperty(el, 'width', { configurable: true, get: () => W.get.call(el), set: v => W.set.call(el, Math.round(v * k)) });
    Object.defineProperty(el, 'height', { configurable: true, get: () => H.get.call(el), set: v => H.set.call(el, Math.round(v * k)) });
    el.getContext = (...a) => { const x = get(...a); x.scale(k, k); el.getContext = get; return x; };
    return el;
  };
  try { return cardImg(d); } finally { document.createElement = make; }
}

(async () => {
  const main = document.getElementById('main');
  try {
    const [{ CARD_POOL }, { DECKS }, { cardImg }] = await Promise.all([import('./data/cardpool.js'), import('./data/decks.js'), import(new URL('./fx.js', import.meta.url).href)]);
    await Promise.all(["700 20px 'M PLUS Rounded 1c'", '600 20px Fredoka'].map(f => document.fonts.load(f, '光闇炎水風地神0123456789/').catch(() => {})));
    // デッキに入っているモンスター（種類ごとに1つ）
    const codes = new Set(), walk = v => { if (typeof v === 'string' || typeof v === 'number') { if (CARD_POOL[v]) codes.add(String(v)); } else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
    walk(DECKS);
    const mons = [...codes].map(c => CARD_POOL[c]).filter(c => c.kind === 'monster'), count = {};
    for (const c of mons) count[c.race] = (count[c.race] || 0) + 1;
    // 見本の札：その種族で、できれば代表の属性のもの
    const want = { ドラゴン族: '光', 魔法使い族: '闇', 戦士族: '地', 悪魔族: '闇', 獣族: '風', 機械族: '地', 天使族: '光', 恐竜族: '炎' };
    const all = Object.values(CARD_POOL).filter(c => c.kind === 'monster');
    const list = SAMPLE.map(race => {
      const pick = a => a.find(c => c.race === race && c.attribute === want[race]) , d = pick(mons) || mons.find(c => c.race === race) || all.find(c => c.race === race);
      return { race, d: d || { name: race + 'の見本', kind: 'monster', frame: 'normal', race, attribute: want[race], level: 4, atk: 1500, def: 1200 } };
    });
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const card = (c, art, w) => {
      const o = cardAt(cardImg, c.d, w * dpr / 234), x = o.getContext('2d');
      x.setTransform(o.width / 78, 0, 0, o.height / 114, 0, 0); x.imageSmoothingQuality = 'high';
      const aW = 78 * .76, aX = (78 - aW) / 2, aY = 114 * .2;
      x.drawImage(art, aX, aY, aW, aW);
      x.lineWidth = 1.2; x.strokeStyle = 'rgba(0,0,0,.5)'; x.strokeRect(aX, aY, aW, aW); x.lineWidth = .7; x.strokeStyle = 'rgba(255,255,255,.35)'; x.strokeRect(aX + 1.2, aY + 1.2, aW - 2.4, aW - 2.4);
      o.style.width = w + 'px'; o.style.height = w * 114 / 78 + 'px';
      return o;
    };
    const studio = makeRenderer(Math.min(900, Math.round(228 * dpr * 1.6)));
    const draw = attr => {
      main.textContent = '';
      for (const b of document.getElementById('attrs').children) b.classList.toggle('on', b.dataset.a === attr);
      const shown = list.map(c => { const d = attr ? { ...c.d, attribute: attr } : c.d; return { ...c, d, art: figureArt(studio, c.race, d.attribute) }; });
      const grid = el('div', 'two'); for (const c of shown) { const cell = el('div'); cell.append(card(c, c.art, 165), el('span', '', `${c.race}・${c.d.attribute}`)); grid.appendChild(cell); }
      const hand = el('div', 'hand'); shown.slice(0, 5).forEach((c, i) => { const k = card(c, c.art, 96); k.style.transform = `rotate(${(i - 2) * 6}deg) translateY(${Math.abs(i - 2) * 7}px)`; hand.appendChild(k); });
      const mat = el('div', 'mat'); for (const part of [shown.slice(0, 4), shown.slice(4)]) { const row = el('div'); row.style.gridTemplateColumns = 'repeat(4,54px)'; for (const c of part) row.appendChild(card(c, c.art, 54)); mat.appendChild(row); }
      const big = el('div', 'big'); big.append(card(shown[0], shown[0].art, 300), card(shown[1], shown[1].art, 300));
      const rest = Object.entries(count).filter(([r]) => !SAMPLE.includes(r)).sort((a, b) => b[1] - a[1]);
      const done = Object.entries(count).filter(([r]) => SAMPLE.includes(r)).sort((a, b) => b[1] - a[1]);
      const info = el('div', 'big');
      info.append(el('p', '', `デッキに出るモンスター ${mons.length} 種類。駒を作った種族：${done.map(([r, n]) => `${r} ${n}`).join('／')}`), el('p', '', `まだ駒が無い種族（${rest.length} 種族・${rest.reduce((s, [, n]) => s + n, 0)} 種類）：${rest.map(([r, n]) => `${r} ${n}`).join('／')}`));
      main.append(el('h2', '', '8つの種族'), grid, el('h2', '', '手札の大きさ'), hand, el('h2', '', '盤の大きさ'), mat, el('h2', '', '大きい表示'), big, el('h2', '', 'デッキの種族'), info);
    };
    for (const [a, name] of [['', '札どおり'], ...Object.keys(COLORS).map(k => [k, k])]) { const b = el('button', '', name); b.type = 'button'; b.dataset.a = a; b.onclick = () => draw(a); document.getElementById('attrs').appendChild(b); }
    window.__draw = draw;
    draw('');
  } catch (e) { main.textContent = '表示できませんでした：' + e.message; console.error(e); }
})();
