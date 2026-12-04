// 死皇帝の陵墓（3D）。2Dの流れ（地響きとともに陵墓の建物と炎が立ち上がる）を立体にした
import { solidDots } from './lab-solid.js';
import { burst } from './lab-burst.js';
import { fog3d } from './lab-fog.js';
import { THREE, BOARD, environment, bloomPipeline } from './lab-3d.js';
import { clamp, seg, io, out, inn, lerp, SEEDS, dotCanvas, run, fail } from './lab-common.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const END = 3900, FADE = 1500;
const NOISE = `float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }`;

/** 石の肌：まだら・欠け・石積みの目地 */
function stoneCanvas() {
  const c = cv(256, 256), x = c.getContext('2d');
  x.fillStyle = '#8a8078'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { const v = 80 + Math.random() * 110; x.fillStyle = `rgba(${v},${v * .93},${v * .86},.35)`; x.beginPath(); x.arc(Math.random() * 256, Math.random() * 256, Math.random() * 4, 0, 7); x.fill(); }
  x.strokeStyle = 'rgba(25,18,14,.75)'; x.lineWidth = 3;
  for (let r = 0; r < 5; r++) { const y = r * 51.2 + 2; x.beginPath(); x.moveTo(0, y); x.lineTo(256, y); x.stroke(); for (let k = 0; k < 3; k++) { const px = ((k + (r % 2) * .5) * 85.3 + 20) % 256; x.beginPath(); x.moveTo(px, y); x.lineTo(px, y + 51.2); x.stroke(); } }
  return c;
}

async function main() {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', alpha: BOARD });
  if (BOARD) renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(1.75, devicePixelRatio || 1));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, .1, 100);
  scene.environment = environment(renderer);
  const post = bloomPipeline(renderer);
  const tex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };

  const bu = { dim: { value: 0 }, time: { value: 0 }, size: { value: new THREE.Vector2(1, 1) }, zone: { value: .4 }, crack: { value: 0 } };
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: bu, depthTest: false, depthWrite: false, blending: THREE.NoBlending, defines: BOARD ? { BOARD: 1 } : {},
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 v; uniform float dim, time, zone, crack; uniform vec2 size; ${NOISE}
      float line(float d, float w){ return 1. - smoothstep(0., w, abs(d)); }
      void main(){
        vec2 p = (v - .5) * size; float r = length(p), a = atan(p.y, p.x + 1e-5);
        float n = noise(p * 1.7 + vec2(time * .06, -time * .09)) * .6 + noise(p * 4.5 - vec2(0., time * .2)) * .4;
        vec3 dark = mix(vec3(.004,.001,.008), vec3(.035,.012,.04), n);
        // 地割れ：中心から走る赤い光
        float k = noise(vec2(a * 9., r * 5.));
        float cr = line(sin(a * 7. + k * 3.2), .09) * smoothstep(1.7 * crack, 0., r) * crack;
        dark += vec3(1.1,.22,.05) * cr * (.6 + .4 * sin(time * 7. + r * 9.));
        float al = clamp(dim * (.52 + .2 * n) + cr, 0., 1.);
        #ifdef BOARD
        gl_FragColor = vec4(dark, al);
        #else
        vec3 mat = mix(vec3(.012,.10,.062), vec3(.003,.022,.015), clamp(r / 2.4, 0., 1.));
        vec2 z = vec2(zone, zone * 1.3); float row = abs(p.y) / z.y, ry = row < 1.725 ? 1.15 : 2.3, col = clamp(floor(p.x / (z.x * 1.08) + .5), -2., 2.);
        vec2 q = abs(vec2(p.x - col * z.x * 1.08, abs(p.y) - ry * z.y)) - z * .5;
        mat += vec3(.09,.15,.10) * (line(max(q.x, q.y), .007) + line(p.y, .006));
        gl_FragColor = vec4(mix(mat, dark, al), 1.);
        #endif
      }` }));
  bg.frustumCulled = false; bg.renderOrder = -3; scene.add(bg);

  scene.add(new THREE.AmbientLight(0x6a5a88, .7));
  const moon = new THREE.DirectionalLight(0xc8c0ff, 1.7); moon.position.set(-1.6, 2.2, 2.4); moon.castShadow = true; moon.shadow.mapSize.set(1024, 1024);
  Object.assign(moon.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: .5, far: 8 }); moon.shadow.bias = -.0008; moon.shadow.normalBias = .02; scene.add(moon);
  const fireL = [-1, 1].map(s => { const l = new THREE.PointLight(0xff7a20, 0, 3.4, 1.3); scene.add(l); return l; });
  const doorL = new THREE.PointLight(0xa040ff, 0, 2.4, 1.2); scene.add(doorL);

  const stone = tex(stoneCanvas()), bump = tex(stoneCanvas(), false);
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ map: stone, bumpMap: bump, bumpScale: 3, color, roughness: .82, metalness: .08, envMapIntensity: .45, transparent: true, ...o });
  const rock = mat(0xb9aab8), dk = mat(0x6e6074), gold = new THREE.MeshStandardMaterial({ color: 0xd9a23c, metalness: 1, roughness: .32, transparent: true });
  const void_ = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true });
  const world = new THREE.Group(); scene.add(world); // 地面は x-z、高さは y
  const parts = []; // { obj, delay, h }
  const add = (g, m, x, y, z, parent) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  const rise = (delay, h, x, z) => { const g = new THREE.Group(); g.position.set(x, 0, z); world.add(g); parts.push({ g, delay, h }); return g; };

  // 陵墓の本殿：段・柱・梁・屋根（四角すい）・暗い入口と紋章
  const hall = rise(300, 1.5, 0, -.35);
  [[1.5, .1, .8], [1.32, .09, .68], [1.15, .08, .58]].forEach(([w, h, d], i) => add(new THREE.BoxGeometry(w, h, d), i % 2 ? dk : rock, 0, .05 + i * .09, 0, hall));
  add(new THREE.BoxGeometry(.8, .55, .34), dk, 0, .57, -.08, hall);
  add(new THREE.PlaneGeometry(.28, .4), void_, 0, .49, .095, hall);
  const arch = add(new THREE.TorusGeometry(.14, .028, 10, 30, Math.PI), gold, 0, .69, .1, hall);
  for (const x of [-.46, -.24, .24, .46]) { add(new THREE.CylinderGeometry(.048, .062, .56, 14), rock, x, .57, .2, hall); add(new THREE.BoxGeometry(.15, .05, .15), gold, x, .87, .2, hall); add(new THREE.BoxGeometry(.15, .06, .15), dk, x, .31, .2, hall); }
  add(new THREE.BoxGeometry(1.12, .11, .56), rock, 0, .95, 0, hall); add(new THREE.BoxGeometry(1.14, .025, .58), gold, 0, 1.015, 0, hall);
  add(new THREE.ConeGeometry(.66, .46, 4), dk, 0, 1.25, 0, hall).rotation.y = Math.PI / 4;
  add(new THREE.OctahedronGeometry(.07), gold, 0, 1.52, 0, hall).scale.y = 1.6;
  const emblem = add(new THREE.CylinderGeometry(.075, .075, .03, 24), gold, 0, .95, .29, hall); emblem.rotation.x = Math.PI / 2;
  add(new THREE.TorusGeometry(.04, .012, 8, 20), new THREE.MeshBasicMaterial({ color: 0xff4020, transparent: true }), 0, .95, .31, hall);

  // 左右の石柱（オベリスク）と、火の灯る鉢
  const flameMats = [];
  const flameGeo = new THREE.PlaneGeometry(.2, .34); flameGeo.translate(0, .15, 0);
  const flame = (parent, y, seed, scale = 1) => {
    const u = { time: { value: 0 }, alpha: { value: 0 }, seed: { value: seed } };
    for (const ry of [0, Math.PI / 2]) {
      const m = new THREE.Mesh(flameGeo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
        fragmentShader: `varying vec2 v; uniform float time, alpha, seed; ${NOISE}
          void main(){ vec2 p = v - vec2(.5, 0.); float n = noise(vec2(v.x * 5. + seed, v.y * 4. - time * 3.4)) * .65 + noise(vec2(v.x * 11., v.y * 9. - time * 6.)) * .35;
            float w = .38 * (1. - v.y) * (.55 + .9 * n) * smoothstep(0., .22, v.y + .06);
            float f = smoothstep(w, w * .25, abs(p.x + (n - .5) * .22 * v.y)) * (1. - smoothstep(.55, 1., v.y + (.5 - n) * .35));
            vec3 c = mix(vec3(1.6,.22,.02), vec3(2.6,1.6,.4), smoothstep(.45, 0., v.y) * f);
            gl_FragColor = vec4(c * f * alpha, f * alpha); }` }));
      m.position.y = y; m.rotation.y = ry; m.scale.setScalar(scale); parent.add(m);
    }
    flameMats.push(u); return u;
  };
  [[-.98, -.45, 520, .78], [.98, -.45, 620, .78], [-1.02, .2, 760, .58], [1.02, .2, 860, .58]].forEach(([x, z, delay, h], i) => {
    const g = rise(delay, h + .5, x, z);
    add(new THREE.BoxGeometry(.24, .08, .24), dk, 0, .04, 0, g);
    const shaft = add(new THREE.CylinderGeometry(.062, .095, h, 4), rock, 0, .08 + h / 2, 0, g); shaft.rotation.y = Math.PI / 4;
    for (let k = 1; k <= 2; k++) add(new THREE.BoxGeometry(.15, .022, .15), gold, 0, .08 + h * k / 3, 0, g);
    add(new THREE.CylinderGeometry(.12, .055, .09, 16), gold, 0, h + .12, 0, g);
    flames_i(g, h + .15, i);
  });
  function flames_i(g, y, i) { flame(g, y, i * 7.3, 1); }

  // 地面（影だけを受ける）
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.ShadowMaterial({ opacity: .5, transparent: true, depthWrite: false })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; world.add(floor);
  // 持ち上がる土くれ
  const debris = Array.from({ length: 60 }, () => { const m = add(new THREE.IcosahedronGeometry(1, 0), mat(0x5a4a58, { flatShading: true }), 0, 0, 0, world); m.castShadow = false; return m; });

  const dot = tex(dotCanvas());
  const N = 260, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N), pu = { map: { value: dot }, px: { value: 1 } };
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(col, 3)); pg.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const points = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: pu, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
    vertexShader: 'attribute float size; uniform float px; varying vec3 c; void main(){ c = color; vec4 mv = modelViewMatrix * vec4(position,1.); gl_PointSize = size * px / -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform sampler2D map; varying vec3 c; void main(){ gl_FragColor = vec4(c * texture2D(map, gl_PointCoord).a, 1.); }' }));
  points.frustumCulled = false; world.add(points);

  const host = BOARD && parent !== window && parent.fx3dBoard ? parent : null;
  let W = 0, H = 0, vw = 2.4, vh = 4, dist = 8, ctr = V(0, 0, 0);
  const layout = () => {
    W = innerWidth; H = innerHeight; renderer.setSize(W, H, false); camera.aspect = W / H;
    const px = Math.min(W / 2.5, H / 4), tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); vh = H / px; vw = W / px; dist = vh / 2 / tan;
    camera.updateProjectionMatrix(); bu.size.value.set(vw, vh); bu.zone.value = Math.min(vw / 5.6, vh / 8);
    const r = host?.fx3dBoard().board;
    if (r) ctr = V(((r.left + r.width / 2) / W - .5) * vw, (.5 - (r.top + r.height / 2) / H) * vh, 0);
    world.position.set(ctr.x, ctr.y - .55, 0); world.rotation.x = .42;
    const buf = renderer.getDrawingBufferSize(new THREE.Vector2()); post.size(buf.x, buf.y); pu.px.value = buf.y / 2 / tan;
  };

  const mist = fog3d(scene, { color: [.11, .06, .12] });
  const pops = [150, 750].map(() => burst(scene, { color: 0x7a6672, emissive: 0x140c12, count: 22, metal: .1 }));
  solidDots(scene);
  const draw = t => {
    const clock = performance.now() / 1000, fade = 1 - io(seg(t, END, END + FADE));
    // 地響き3回
    const quake = [150, 750, 1400].reduce((m, at) => m + (t >= at && t < at + 450 ? Math.sin((t - at) / 16) * (1 - (t - at) / 450) : 0), 0);
    camera.position.set(quake * .045, quake * .025, dist);
    bu.time.value = clock; bu.dim.value = io(seg(t, 0, 600)) * fade; bu.crack.value = out(seg(t, 150, 900)) * (1 - seg(t, 2000, 3200) * .65) * fade;
    // 地面の下からせり上がる（地面より下は見せないように、下から伸ばす）
    parts.forEach(({ g, delay }) => { const p = out(seg(t, delay, delay + 1300)); g.visible = p > 0; g.scale.set(1, Math.max(.001, p), 1); g.position.y = (1 - fade) * -.15; g.rotation.z = Math.sin(t / 27) * .012 * (1 - p); });
    [rock, dk, gold, void_].forEach(m => { m.opacity = fade; }); floor.material.opacity = .5 * fade;
    const lit = out(seg(t, 1500, 2100)) * fade;
    flameMats.forEach((u, i) => { u.time.value = clock; u.alpha.value = out(seg(t, 1450 + i * 130, 1800 + i * 130)) * fade; });
    fireL.forEach((l, i) => { l.position.set(ctr.x + (i ? .9 : -.9), ctr.y + .3, .8); l.intensity = lit * (2.6 + Math.sin(clock * 17 + i * 2) * .5); });
    doorL.position.set(ctr.x, ctr.y - .05, .55); doorL.intensity = out(seg(t, 1800, 2500)) * fade * 3;
    debris.forEach((m, i) => {
      const [a, b, c, d] = SEEDS[i + 11], at = [150, 750, 1400][i % 3], f = seg(t, at, at + 900 + b * 500);
      m.visible = f > 0 && f < 1; const r = .25 + a * 1.1, g = d * Math.PI * 2;
      m.position.set(Math.cos(g) * r, Math.sin(f * Math.PI) * (.15 + c * .45), Math.sin(g) * r * .6); m.rotation.set(f * 6 * b, f * 5, a * 6); m.scale.setScalar(.012 + c * .03);
      m.material.opacity = fade;
    });
    let k = 0;
    const put = (x, y, z, sz, rgb, al) => { if (k >= N) return; pos.set([x, y, z], k * 3); col.set([rgb[0] * al, rgb[1] * al, rgb[2] * al], k * 3); size[k++] = sz; };
    const dust = seg(t, 250, 700) * (1 - seg(t, 1900, 2800));
    for (let i = 0; i < 140; i++) { const [a, b, c] = SEEDS[i + 70], f = (clock * (.35 + c * .4) + b) % 1, g = a * Math.PI * 2; put(Math.cos(g) * (.3 + c * 1.1), f * .45, Math.sin(g) * .6, .05 + c * .12, [.16, .11, .13], dust * Math.sin(f * Math.PI)); }
    for (let i = 140; i < 260; i++) { const [a, b, c] = SEEDS[i], f = (clock * (.16 + c * .22) + b) % 1; put((a - .5) * 2.5, f * 1.9, (c - .5) * .9, .012 + c * .022, i % 3 ? [2.2, .7, .1] : [1, .4, 2.2], lit * Math.sin(f * Math.PI)); }
    points.geometry.setDrawRange(0, k);
    for (const key of ['position', 'color', 'size']) pg.attributes[key].needsUpdate = true;
    mist.update(performance.now() / 1000, bu.dim.value);
    pops.forEach((pop, i) => pop(t - [150, 750][i], { x: ctr.x, y: ctr.y - .5 }, camera));
    post.render(scene, camera);
  };
  layout();
  draw(2500); // 先に一度描いて、途中で引っかからないようにする
  run(t => { if (innerWidth !== W || innerHeight !== H) layout(); draw(t); }, END + FADE);
}
main().catch(fail);
