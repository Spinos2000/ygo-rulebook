// Three.js 版（本当の3D）：厚みのある櫃・横に滑る蓋・3方向に回りながら穴へ落ちる。穴と盤面のゆがみはシェーダー
import * as THREE from 'https://cdnjs.cloudflare.com/ajax/libs/three.js/0.170.0/three.module.min.js';
import { state, seg, out, lerp, SEEDS, boardCanvas, cardCanvas, chestCanvas, dotCanvas, CHEST, run, fail } from './lab-common.js';

async function main() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // 絵の色を2D版とそろえる
  THREE.ColorManagement.enabled = false;
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, .1, 100);
  const tex = c => { const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; };
  const [baseC, lidC] = await Promise.all([chestCanvas('base'), chestCanvas('lid')]);
  const W1 = 1, D1 = CHEST.h / CHEST.w, T = .34; // 櫃の横・奥行き・高さ

  // 盤面（z=0 の平面。真上から見る）。ゆがみと暗さもここでかける
  const boardU = { map: { value: null }, time: { value: 0 }, warp: { value: 0 }, dark: { value: 0 }, aspect: { value: 1 } };
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: boardU,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec2 v; uniform sampler2D map; uniform float time, warp, dark, aspect;
      void main(){ vec2 p = (v - .5) * vec2(aspect, 1.); float r = length(p); float k = warp * exp(-r * r * 14.);
        float a = k * (2.6 + .4 * sin(r * 40. - time * 6.)); float c = cos(a), s = sin(a); vec2 q = mat2(c, s, -s, c) * p * (1. + k * .35);
        vec4 col = texture2D(map, q / vec2(aspect, 1.) + .5); col.rgb = mix(col.rgb, vec3(.027,.016,.06), dark); gl_FragColor = vec4(col.rgb, 1.); }`,
  }));
  scene.add(board);

  const holeU = { time: { value: 0 }, alpha: { value: 0 } };
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: holeU, transparent: true, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec2 v; void main(){ v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec2 v; uniform float time, alpha;
      void main(){ float r = length(v), a = atan(v.y, v.x); if (r > 1.) discard;
        float swirl = pow(.5 + .5 * sin(a * 7. + 9. * r + time * 7.), 3.);
        float ring = smoothstep(.55, .76, r) * (1. - smoothstep(.76, 1., r));
        vec3 col = vec3(.55,.27,.9) * ring + vec3(.7,.43,1.) * swirl * smoothstep(.12, .7, r) * (1. - smoothstep(.72, .95, r)) * .6;
        gl_FragColor = vec4(col, alpha * (1. - smoothstep(.72, 1., r))); }`,
  }));
  hole.position.z = .01; hole.renderOrder = 1; scene.add(hole);

  scene.add(new THREE.AmbientLight(0xffffff, 1.6));
  const sun = new THREE.DirectionalLight(0xfff2d0, 2.2); sun.position.set(-1.5, 2, 3); scene.add(sun);
  const lamp = new THREE.PointLight(0xffc040, 0, 6, 1); lamp.position.set(0, 0, .9); scene.add(lamp);

  const gold = c => new THREE.MeshStandardMaterial({ color: c, metalness: .55, roughness: .32, emissive: 0x2a1a02, transparent: true });
  const side = gold(0xc99a2c), inner = new THREE.MeshBasicMaterial({ color: 0x080502, transparent: true });
  const faceMat = c => new THREE.MeshStandardMaterial({ map: tex(c), metalness: .35, roughness: .4, emissive: 0x181002, transparent: true });
  const chest = new THREE.Group(); scene.add(chest);
  const box = (w, h, d, mat, x, y, z, parent) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.renderOrder = 3; parent.add(m); return m; };
  // 本体＝底板と4つの壁（中が空いた箱）
  box(W1, D1, .06, side, 0, 0, -T / 2, chest);
  const wall = .09;
  box(W1, wall, T, side, 0, D1 / 2 - wall / 2, 0, chest); box(W1, wall, T, side, 0, -D1 / 2 + wall / 2, 0, chest);
  box(wall, D1 - wall * 2, T, side, W1 / 2 - wall / 2, 0, 0, chest); box(wall, D1 - wall * 2, T, side, -W1 / 2 + wall / 2, 0, 0, chest);
  box(W1 - wall * 2, D1 - wall * 2, .01, inner, 0, 0, -T / 2 + .04, chest);
  // 上のふち（本体の絵のまわりだけ）
  const rimC = document.createElement('canvas'); rimC.width = baseC.width; rimC.height = baseC.height;
  { const x = rimC.getContext('2d'), k = baseC.width / CHEST.w; x.drawImage(baseC, 0, 0); x.clearRect(14 * k, 15 * k, 122 * k, 78 * k); }
  const rim = new THREE.Mesh(new THREE.PlaneGeometry(W1, D1), faceMat(rimC)); rim.position.z = T / 2 + .002; rim.renderOrder = 4; chest.add(rim);
  const lid = new THREE.Group(); chest.add(lid);
  const lw = W1 * 126 / CHEST.w, lh = D1 * 82 / CHEST.h;
  box(lw, lh, .1, side, 0, 0, T / 2 + .055, lid);
  const lidFaceC = document.createElement('canvas');
  { const k = lidC.width / CHEST.w; lidFaceC.width = 126 * k; lidFaceC.height = 82 * k; lidFaceC.getContext('2d').drawImage(lidC, 12 * k, 13 * k, 126 * k, 82 * k, 0, 0, 126 * k, 82 * k); }
  const lidFace = new THREE.Mesh(new THREE.PlaneGeometry(lw, lh), faceMat(lidFaceC)); lidFace.position.z = T / 2 + .107; lidFace.renderOrder = 4; lid.add(lidFace);

  const card = new THREE.Mesh(new THREE.PlaneGeometry(.36, .36 * 344 / 236), new THREE.MeshBasicMaterial({ map: tex(cardCanvas()), transparent: true, side: THREE.DoubleSide }));
  card.renderOrder = 5; scene.add(card);

  const dot = tex(dotCanvas());
  const glowSprite = (color, order) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending })); s.renderOrder = order; scene.add(s); return s; };
  const aura = glowSprite(0xffc83c, 2), core = glowSprite(0xfff3c0, 6);

  const N = 240, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N);
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(col, 3)); pg.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const pU = { map: { value: dot }, px: { value: 1 } };
  const points = new THREE.Points(pg, new THREE.ShaderMaterial({
    uniforms: pU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
    vertexShader: 'attribute float size; uniform float px; varying vec3 c; void main(){ c = color; vec4 mv = modelViewMatrix * vec4(position,1.); gl_PointSize = size * px / -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform sampler2D map; varying vec3 c; void main(){ gl_FragColor = vec4(c, 1.) * texture2D(map, gl_PointCoord).a; }',
  }));
  points.renderOrder = 7; points.frustumCulled = false; scene.add(points);

  const flash = document.createElement('div'); flash.style.cssText = 'position:fixed;inset:0;background:#ffd65a;opacity:0;pointer-events:none;z-index:1'; document.body.appendChild(flash);

  let W = 0, H = 0, U = 1;
  const layout = () => {
    W = innerWidth; H = innerHeight; renderer.setSize(W, H, false); camera.aspect = W / H;
    const px = Math.min(260, W * .44, H * .36); // 櫃の横幅（画面の点）。盤面の z=0 で 1 になる距離へ
    const viewH = H / px, dist = viewH / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camera.position.set(0, 0, dist); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix();
    const back = 1.5, s = (dist + back) / dist; // 盤面は少し奥へ置き、櫃が沈めるようにする
    board.position.z = -back; board.scale.set(viewH * camera.aspect * s * 1.04, viewH * s * 1.04, 1);
    hole.position.z = -back + .01;
    boardU.map.value?.dispose(); boardU.map.value = tex(boardCanvas(W, H)); boardU.aspect.value = camera.aspect;
    pU.px.value = renderer.domElement.height / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    U = s;
  };

  run(t => {
    if (innerWidth !== W || innerHeight !== H) layout();
    const S = state(t), F = S.fade, R = S.roll;
    camera.position.x = S.shake * .04;
    boardU.time.value = t / 1000; boardU.dark.value = S.dark * F; boardU.warp.value = S.hole * F * .55;
    holeU.time.value = t / 1000; holeU.alpha.value = F * Math.min(1, S.hole * 1.5); hole.scale.setScalar(Math.max(.01, S.hole) * .86 * U);
    lamp.intensity = (S.glow * 3 + S.lid * 2) * F;

    chest.visible = S.chestIn > 0 && R < 1;
    chest.position.set(Math.sin(R * Math.PI * 2) * .2 * (1 - R), Math.sin(R * Math.PI) * .15, lerp(1.2, 0, S.chestIn) - 1.5 * R * R);
    // 開く前から少し傾けて厚みを見せる。落ちる時は3方向に転がる
    chest.rotation.set(-.38 * (1 - seg(R, 0, .3)) + R * R * Math.PI * 4, R * R * Math.PI * 3, R * R * Math.PI * 2);
    chest.scale.setScalar(lerp(.7, 1, S.chestIn) * (1 - R * R * R * .85));
    const light = 1 - .85 * R, a = S.chestIn * (1 - seg(R, .7, 1));
    chest.traverse(o => { if (o.material) { o.material.opacity = a; if (o.material !== inner) o.material.color.setHex(o.material === side ? 0xc99a2c : 0xffffff).multiplyScalar(light); } });
    lid.position.set(S.lid * CHEST.slide / CHEST.w, 0, 0);

    card.visible = S.cardOn;
    card.position.set(0, lerp(D1 * .95, 0, S.sink), lerp(.9, -T / 2 + .08, S.sink));
    card.scale.setScalar(lerp(1.25, .3, S.sink) * lerp(1.15, 1, S.cardIn));
    card.rotation.set(-S.sink * .9, Math.sin(t / 260) * .35 * (1 - S.sink), -S.sink * .35);
    card.material.opacity = S.cardIn * (1 - seg(S.sink, .85, 1));
    card.renderOrder = S.sink > .8 ? 2 : 5;

    aura.position.set(0, 0, -.6); aura.scale.setScalar(3.8); aura.material.opacity = S.glow * .8 * F * (1 - S.hole);
    core.position.set(0, 0, .25); core.scale.setScalar(1 + .8 * S.lid); core.material.opacity = Math.max(S.glow * .3, S.lid * .5) * F * (1 - S.sink * .6) * (1 - S.hole);

    let n = 0;
    const put = (x, y, z, s, rgb, al) => { if (n >= N) return; pos.set([x, y, z], n * 3); col.set([rgb[0] * al, rgb[1] * al, rgb[2] * al], n * 3); size[n++] = s; };
    const g0 = (1 - seg(t, 2900, 3600)) * seg(t, 100, 500);
    if (g0 > 0) for (let i = 0; i < 90; i++) { const [a, b, c, d] = SEEDS[i], p = (t / (1100 + c * 1200) + b) % 1; put((a - .5) * 2.6, -.9 + p * 2.1, (d - .5) * 1.4, .02 + d * .05, i % 3 ? [1, .84, .35] : [1, .96, .78], g0 * Math.sin(p * Math.PI)); }
    if (S.spark > 0) for (let i = 90; i < 140; i++) { const [a, b] = SEEDS[i], g = a * Math.PI * 2, r = .5 + out(1 - S.spark) * (.4 + b * .8); put(Math.cos(g) * r, Math.sin(g) * r * .75, out(1 - S.spark) * b, .025 + b * .04, [1, .95, .7], S.spark); }
    if (S.hole > 0) for (let i = 140; i < 240; i++) { const [a, b, c] = SEEDS[i], p = (t / (700 + c * 900) + b) % 1, g = a * Math.PI * 2 + p * 2.6, r = .45 + p * .75; put(Math.cos(g) * r, Math.sin(g) * r + p * .1, -1.4 + p * 2, (1 - p) * .08 + .015, i % 4 ? [.7, .42, 1] : [.9, .78, 1], S.hole * (1 - p) * F * Math.min(1, p * 5)); }
    points.geometry.setDrawRange(0, n);
    for (const k of ['position', 'color', 'size']) pg.attributes[k].needsUpdate = true;
    flash.style.opacity = S.flash * .7;
    renderer.render(scene, camera);
  });
}
main().catch(fail);
