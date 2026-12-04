// 神の宣告（3D）。天から光が降り、金の輪が相手の札を取り囲む → 裁きの天秤が傾く → 封印の印が打ち下ろされ、札が砕けて光に還る
import { burst } from './lab-burst.js';
import { fog3d } from './lab-fog.js';
import { solidify } from './lab-solid.js';
import { THREE, BOARD, environment, bloomPipeline } from './lab-3d.js';
import { clamp, seg, io, out, inn, lerp, SEEDS, dotCanvas, run, fail } from './lab-common.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const STAMP = 1650, BREAK = 2150, END = 3100, FADE = 1300;
const NOISE = `float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }`;
function simpleCard() { const c = cv(156, 228), x = c.getContext('2d'); x.fillStyle = '#1d9e74'; x.fillRect(0, 0, 156, 228); x.strokeStyle = '#04261b'; x.lineWidth = 8; x.strokeRect(4, 4, 148, 220); x.fillStyle = '#f4efd8'; x.fillRect(18, 40, 120, 120); return c; }
/** 札を中心から割った破片。形は固定で、同じ所に並べると元の札になる */
function shardsOf(map) {
  const pts = [[-.5, -.5], [-.12, -.5], [.24, -.5], [.5, -.5], [.5, -.14], [.5, .22], [.5, .5], [.16, .5], [-.2, .5], [-.5, .5], [-.5, .18], [-.5, -.2]];
  const mid = pts.map(([x, y], i) => { const [a] = SEEDS[i + 3]; return [x * (.38 + a * .3), y * (.38 + SEEDS[i + 3][1] * .3)]; });
  const polys = [];
  for (let i = 0; i < pts.length; i++) { const j = (i + 1) % pts.length; polys.push([pts[i], pts[j], mid[j], mid[i]], [mid[i], mid[j], [.02, -.03]]); }
  return polys.map(p => {
    const cx = p.reduce((s, q) => s + q[0], 0) / p.length, cy = p.reduce((s, q) => s + q[1], 0) / p.length;
    const g = new THREE.ShapeGeometry(new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x - cx, y - cy)))), pos = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) + cx + .5, pos.getY(i) + cy + .5);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    m.userData = { cx, cy }; return m;
  });
}
/** 裁きの輪の文様 */
function runeCanvas() {
  const c = cv(512, 512), x = c.getContext('2d'); x.translate(256, 256); x.strokeStyle = x.fillStyle = '#ffe7a0';
  for (const [r, w] of [[246, 6], [222, 2], [176, 4], [96, 2]]) { x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); }
  for (let i = 0; i < 36; i++) { x.save(); x.rotate(i / 36 * Math.PI * 2); x.lineWidth = 4; x.beginPath(); x.moveTo(-7, -214); x.lineTo(0, -184 - (i % 3) * 6); x.lineTo(7, -214); if (i % 2) x.lineTo(-7, -196); x.stroke(); x.restore(); }
  x.lineWidth = 3; for (let k = 0; k < 2; k++) { x.beginPath(); for (let i = 0; i <= 4; i++) { const a = i / 4 * Math.PI * 2 + k * Math.PI / 4; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 174, Math.sin(a) * 174); } x.stroke(); }
  return c;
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

  const bu = { dim: { value: 0 }, time: { value: 0 }, size: { value: new THREE.Vector2(1, 1) }, zone: { value: .4 }, T: { value: new THREE.Vector2() }, ray: { value: 0 }, flash: { value: 0 } };
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: bu, depthTest: false, depthWrite: false, blending: THREE.NoBlending, defines: BOARD ? { BOARD: 1 } : {},
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 v; uniform float dim, time, zone, ray, flash; uniform vec2 size, T; ${NOISE}
      float line(float d, float w){ return 1. - smoothstep(0., w, abs(d)); }
      void main(){
        vec2 p = (v - .5) * size;
        // 天から扇のように差す光
        vec2 d = p - vec2(T.x, size.y * .62); float a = atan(d.x, -d.y + 1e-5), r = length(d);
        float beams = pow(.5 + .5 * sin(a * 26. + noise(vec2(a * 7., time * .5)) * 4.), 4.) * smoothstep(.75, .1, abs(a)) * exp(-r * .33) * ray;
        float halo = exp(-dot(p - T, p - T) * 2.6) * ray;
        vec3 sky = mix(vec3(.004,.004,.012), vec3(.02,.016,.03), noise(p * 2. + time * .05));
        vec3 light = vec3(.85,.62,.2) * beams * .5 + vec3(.5,.36,.12) * halo * .55 + vec3(1.,.93,.7) * flash;
        float al = clamp(dim * .66 + max(light.r, light.g), 0., 1.);
        #ifdef BOARD
        gl_FragColor = vec4((sky * dim * .66 + light) / max(al, .001), al);
        #else
        vec3 mat = mix(vec3(.012,.10,.062), vec3(.003,.022,.015), clamp(length(p) / 2.4, 0., 1.));
        vec2 z = vec2(zone, zone * 1.3); float row = abs(p.y) / z.y, ry = row < 1.725 ? 1.15 : 2.3, col = clamp(floor(p.x / (z.x * 1.08) + .5), -2., 2.);
        vec2 q = abs(vec2(p.x - col * z.x * 1.08, abs(p.y) - ry * z.y)) - z * .5;
        mat += vec3(.09,.15,.10) * (line(max(q.x, q.y), .007) + line(p.y, .006));
        gl_FragColor = vec4(mix(mat, sky, dim * .66) + light, 1.);
        #endif
      }` }));
  bg.frustumCulled = false; bg.renderOrder = -3; scene.add(bg);

  scene.add(new THREE.AmbientLight(0xfff2d8, .5));
  const sun = new THREE.DirectionalLight(0xfff4d0, 2.4); sun.position.set(-.6, 2, 2); scene.add(sun);
  const tl = new THREE.PointLight(0xffd060, 0, 3.5, 1.2); scene.add(tl);
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc858, metalness: 1, roughness: .22, transparent: true });
  const pale = new THREE.MeshStandardMaterial({ color: 0xfff0c8, metalness: 1, roughness: .16, transparent: true, emissive: 0x6a4a10 });
  const glowMat = (color, k = 1.6) => { const m = new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }); m.color.multiplyScalar(k); return m; };
  const add = (g, m, parent = scene, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); parent.add(o); return o; };

  // 文様の輪（床の紋と、降りてくる輪3本）
  const rune = new THREE.Group(); scene.add(rune);
  const runeMat = new THREE.MeshStandardMaterial({ color: 0xffd878, metalness: .8, roughness: .28, emissive: 0xc08a20, transparent: true });
  for (const [r, w] of [[.48, .008], [.43, .004], [.34, .006], [.19, .004]]) add(new THREE.TorusGeometry(r, w, 8, 80), runeMat, rune);
  const tick = new THREE.BoxGeometry(.008, .055, .016);
  for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2; for (const t of [-.32, .32]) { const m = add(tick, runeMat, rune, Math.cos(a) * (.386 + (i % 3) * .006), Math.sin(a) * (.386 + (i % 3) * .006), 0); m.rotation.z = a - Math.PI / 2 + t; } }
  const edgeBar = new THREE.BoxGeometry(.48, .006, .012);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; add(edgeBar, runeMat, rune, Math.cos(a) * .24, Math.sin(a) * .24, 0).rotation.z = a + Math.PI / 2; }
  const rings = [0, 1, 2].map(i => add(new THREE.TorusGeometry(.5 - i * .06, .014, 10, 90), i === 1 ? pale : gold));
  // 光の柱
  const pu0 = { alpha: { value: 0 }, time: { value: 0 } };
  const pillar = add(new THREE.CylinderGeometry(.24, .3, 3.4, 40, 1, true), new THREE.ShaderMaterial({ uniforms: pu0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec2 v; uniform float alpha, time; ${NOISE} void main(){ float n = noise(vec2(v.x * 36., v.y * 3. + time * 2.6)); float f = (.12 + .5 * n * n) * (1. - v.y * .7) * smoothstep(0., .12, v.y); gl_FragColor = vec4(vec3(1.,.82,.42) * f * alpha, f * alpha); }` }));

  // 裁きの天秤
  const scale = new THREE.Group(); scene.add(scale);
  add(new THREE.CylinderGeometry(.016, .024, .36, 14), gold, scale, 0, -.06, 0);
  add(new THREE.CylinderGeometry(.08, .11, .035, 24), gold, scale, 0, -.25, 0);
  add(new THREE.OctahedronGeometry(.052), pale, scale, 0, .16, 0);
  const beam = new THREE.Group(); beam.position.y = .1; scale.add(beam);
  add(new THREE.BoxGeometry(.66, .022, .03), pale, beam);
  const pans = [-1, 1].map(s => {
    add(new THREE.SphereGeometry(.022, 12, 10), gold, beam, s * .33, 0, 0);
    const g = new THREE.Group(); scale.add(g);
    for (const dx of [-.07, .07]) { const l = add(new THREE.CylinderGeometry(.003, .003, .19, 6), gold, g, dx / 2, -.09, 0); l.rotation.z = dx < 0 ? -.36 : .36; }
    add(new THREE.SphereGeometry(.09, 24, 12, 0, Math.PI * 2, Math.PI * .6, Math.PI * .4), gold, g, 0, -.12, 0);
    return { g, s };
  });
  // 封印の印（打ち下ろされる八角の盤）
  const seal = new THREE.Group(); scene.add(seal);
  add(new THREE.TorusGeometry(.3, .035, 12, 8), pale, seal);
  add(new THREE.TorusGeometry(.2, .016, 10, 48), gold, seal);
  for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(.56, .038, .035), gold, seal).rotation.z = i * Math.PI / 4;
  add(new THREE.OctahedronGeometry(.085), pale, seal, 0, 0, .02).scale.z = .5;

  // 打ち消される札（卓の上では本番の札と場所）
  const host = BOARD && parent !== window && parent.fx3dTarget ? parent : null;
  const target = host ? host.fx3dTarget() : null;
  const pieces = shardsOf(tex(target ? host.fx3dCard(target.code) : simpleCard()));
  const cardG = new THREE.Group(); scene.add(cardG); pieces.forEach(m => { m.renderOrder = 2; cardG.add(m); });
  const cracks = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pieces.flatMap(m => { const p = m.geometry.parameters.shapes.getPoints(); return p.flatMap((q, i) => { const r = p[(i + 1) % p.length]; return [V(q.x + m.userData.cx, q.y + m.userData.cy, .002), V(r.x + m.userData.cx, r.y + m.userData.cy, .002)]; }); })), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending }));
  cracks.material.color.multiplyScalar(2.2); cracks.renderOrder = 3; cardG.add(cracks);
  // 舞い落ちる羽根
  const featherGeo = new THREE.SphereGeometry(1, 8, 6); featherGeo.scale(.28, 1, .06);
  const featherMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .7, emissive: 0x555044, transparent: true });
  const feathers = Array.from({ length: 24 }, () => add(featherGeo, featherMat));

  const dot = tex(dotCanvas());
  const N = 240, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N), pu = { map: { value: dot }, px: { value: 1 } };
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(col, 3)); pg.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const points = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: pu, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
    vertexShader: 'attribute float size; uniform float px; varying vec3 c; void main(){ c = color; vec4 mv = modelViewMatrix * vec4(position,1.); gl_PointSize = size * px / -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform sampler2D map; varying vec3 c; void main(){ gl_FragColor = vec4(c * texture2D(map, gl_PointCoord).a, 1.); }' }));
  points.renderOrder = 4; points.frustumCulled = false; scene.add(points);

  let W = 0, H = 0, vw = 2.4, vh = 4, dist = 6, T = V(0, .5, 0), cw = .46, ch = .67;
  const layout = () => {
    W = innerWidth; H = innerHeight; renderer.setSize(W, H, false); camera.aspect = W / H;
    const px = Math.min(W / 2.3, H / 3.9), tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); vh = H / px; vw = W / px; dist = vh / 2 / tan;
    camera.updateProjectionMatrix(); bu.size.value.set(vw, vh); bu.zone.value = Math.min(vw / 5.6, vh / 8);
    if (target?.rect) { const r = target.rect; T = V(((r.left + r.width / 2) / W - .5) * vw, (.5 - (r.top + r.height / 2) / H) * vh, 0); cw = r.width / px; ch = r.height / px; }
    bu.T.value.set(T.x, T.y);
    const buf = renderer.getDrawingBufferSize(new THREE.Vector2()); post.size(buf.x, buf.y); pu.px.value = buf.y / 2 / tan;
  };

  const mist = fog3d(scene, { color: [.2, .16, .09] });
  const pop = burst(scene, { color: 0xffe08a, emissive: 0x6a4a10, metal: .9, count: 44 });
  const draw = t => {
    const clock = performance.now() / 1000, fade = 1 - io(seg(t, END, END + FADE));
    const hit = t >= STAMP ? 1 - seg(t, STAMP, STAMP + 420) : 0, brk = seg(t, BREAK, BREAK + 900), flash = (t >= STAMP ? 1 - seg(t, STAMP, STAMP + 260) : 0) * .5 + (t >= BREAK ? 1 - seg(t, BREAK, BREAK + 380) : 0) * .35;
    camera.position.set(Math.sin(t / 17) * hit * .06, Math.cos(t / 13) * hit * .04, dist);
    bu.time.value = pu0.time.value = clock; bu.dim.value = io(seg(t, 0, 600)) * fade; bu.ray.value = out(seg(t, 100, 900)) * fade; bu.flash.value = flash * fade;
    // 札の大きさは、見やすいように少し大きく持ち上げる
    const lift = out(seg(t, 200, 900)), CW = cw * lerp(1, 1.55, lift), CH = ch * lerp(1, 1.55, lift), unit = Math.max(CH, .6);

    pillar.position.set(T.x, T.y + 1.45, -.2); pillar.scale.set(unit * 1.25 * out(seg(t, 200, 700)) * (1 - .4 * hit), 1, unit * 1.25 * out(seg(t, 200, 700)));
    pu0.alpha.value = out(seg(t, 200, 700)) * (1 - seg(t, BREAK + 300, END)) * fade;
    rune.position.set(T.x, T.y, -.12); rune.scale.setScalar(unit * 2.0 * out(seg(t, 250, 1000)) * (1 + .12 * hit)); rune.rotation.z = clock * .35; runeMat.opacity = out(seg(t, 250, 900)) * fade * .9;
    rings.forEach((r, i) => {
      const d = out(seg(t, 300 + i * 190, 1150 + i * 190)), squeeze = out(seg(t, STAMP - 150, STAMP));
      r.visible = d > 0 && fade > 0;
      r.position.set(T.x, T.y + (1 - d) * 1.9 + (i - 1) * CH * .28 * (1 - squeeze * .7), .08);
      r.rotation.set(1.28 + Math.sin(clock * 1.4 + i * 2) * .09, Math.sin(clock + i) * .12, clock * (i % 2 ? -.7 : .7));
      r.scale.setScalar(unit * (1.5 - squeeze * .45) * (1 + brk * 1.2));
    });
    [gold, pale].forEach(m => { m.opacity = fade * (1 - seg(t, BREAK + 500, END)); });

    // 天秤：現れて、有罪の側へ傾く
    const appear = out(seg(t, 650, 1100)), tip = io(seg(t, 1100, 1550)) * .34 + Math.sin(clock * 5) * .02;
    scale.visible = appear > 0 && t < BREAK + 600;
    scale.position.set(T.x, T.y + CH * .72 + .22 + (1 - appear) * .5, .3); scale.scale.setScalar(appear * .95); scale.rotation.y = Math.sin(clock * .9) * .25;
    beam.rotation.z = tip;
    pans.forEach(({ g, s }) => g.position.set(s * .33 * Math.cos(tip), .1 + s * .33 * Math.sin(tip), 0));

    // 封印の印：高い所から回りながら打ち下ろされる
    const fall = inn(seg(t, STAMP - 420, STAMP));
    seal.visible = t > STAMP - 420 && brk < 1;
    seal.position.set(T.x, T.y, lerp(2.4, .06, fall) + brk * .5); seal.rotation.z = (1 - fall) * 3.2; seal.scale.setScalar(unit * .92 * lerp(1.7, 1, fall) * (1 + brk * .5));
    seal.children.forEach(o => { o.visible = brk < .75; o.castShadow = fall > .88 && brk < .2; }); // 高い所の影は、離れた場所に落ちて変に見える
    tl.position.set(T.x, T.y, .8); tl.intensity = (out(seg(t, 300, 900)) * 1.5 + hit * 5) * fade;

    // 札：打たれて沈み、ひびが光り、砕けて昇る
    cardG.position.set(T.x + Math.sin(t / 15) * hit * .02, T.y, .02);
    pieces.forEach((m, i) => {
      const [a, b, c, d] = SEEDS[i + 30], { cx, cy } = m.userData, e = out(brk);
      m.position.set((cx + cx * e * (1 + a * 2.2)) * CW, (cy + cy * e * (1 + b * 2)) * CH + e * e * b * .55, e * (c - .3) * .8);
      m.rotation.set(e * (a - .5) * 6, e * (b - .5) * 7, e * (d - .5) * 4); m.scale.set(CW, CH, 1);
      const w = seg(brk, .1, .75); m.material.color.setRGB(1 + w * 2.5, 1 + w * 1.7, 1 + w * .5); m.material.opacity = 1 - seg(brk, .45, 1);
    });
    cracks.scale.set(CW, CH, 1); cracks.material.opacity = t >= STAMP ? Math.min(1, seg(t, STAMP, STAMP + 350)) * (1 - seg(t, BREAK, BREAK + 220)) : 0;
    cardG.visible = brk < 1;

    featherMat.opacity = fade * seg(t, 500, 1100);
    feathers.forEach((f, i) => { const [a, b, c, d] = SEEDS[i + 150], p = (clock * (.09 + c * .08) + b) % 1; f.position.set(T.x + (a - .5) * 2 + Math.sin(clock * 1.5 + d * 9) * .12, T.y + 1.3 - p * 2.4, (d - .5) * .8); f.rotation.set(Math.sin(clock * 2 + a * 9) * .7, clock + d * 6, Math.sin(clock * 1.3 + b * 9) * .9); f.scale.setScalar(.022 + c * .035); });

    let k = 0;
    const put = (x, y, z, sz, rgb, al) => { if (k >= N) return; pos.set([x, y, z], k * 3); col.set([rgb[0] * al, rgb[1] * al, rgb[2] * al], k * 3); size[k++] = sz; };
    for (let i = 0; i < 80; i++) { const [a, b, c] = SEEDS[i + 80], p = (clock * (.2 + c * .3) + b) % 1; put(T.x + (a - .5) * unit * 1.3, T.y - unit * .6 + p * 1.8, (c - .5) * .6, .01 + c * .025, [2.4, 1.8, .6], Math.sin(p * Math.PI) * out(seg(t, 300, 900)) * fade); }
    if (hit > 0) for (let i = 80; i < 150; i++) { const [a, b] = SEEDS[i], g = a * Math.PI * 2, r = unit * .4 + out(1 - hit) * (.3 + b * .7); put(T.x + Math.cos(g) * r, T.y + Math.sin(g) * r * .8, .1, .02 + b * .04, [3, 2.4, 1], hit); }
    if (brk > 0 && brk < 1) for (let i = 150; i < 240; i++) { const [a, b, c] = SEEDS[i], g = a * Math.PI * 2, r = out(brk) * (.15 + b * .8); put(T.x + Math.cos(g) * r, T.y + Math.sin(g) * r + brk * brk * c * .9, .2, (.015 + c * .05) * (1 - brk), [3, 2.5, 1.3], 1 - brk); }
    points.geometry.setDrawRange(0, k);
    for (const key of ['position', 'color', 'size']) pg.attributes[key].needsUpdate = true;
    mist.update(performance.now() / 1000, bu.dim.value);
    pop(t - BREAK, T, camera);
    post.render(scene, camera);
  };
  solidify(renderer, scene);
  layout();
  draw(STAMP + 100); // 先に一度描いて、途中で引っかからないようにする
  run(t => { if (innerWidth !== W || innerHeight !== H) layout(); draw(t); }, END + FADE);
}
main().catch(fail);
