// 手札抹殺（3D）。合格した2Dの流れのまま：場の真ん中に底なしの穴が開く → お互いの手札が裏表に回りながら渦に巻かれて落ちる → 穴が薄れて消える → 捨てた枚数を引く
import { burst } from './lab-burst.js';
import { fog3d } from './lab-fog.js';
import { solidify } from './lab-solid.js';
import { THREE, BOARD, environment, bloomPipeline } from './lab-3d.js';
import { clamp, seg, io, out, inn, lerp, SEEDS, dotCanvas, run, fail } from './lab-common.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const CW = .36, CH = CW * 114 / 78, FALL = 800, R = .86, DEPTH = 2.6;
function simpleCard(color, back) {
  const c = cv(156, 228), x = c.getContext('2d');
  x.fillStyle = back ? '#6b3a14' : color; x.fillRect(0, 0, 156, 228); x.strokeStyle = '#1c0c02'; x.lineWidth = 8; x.strokeRect(4, 4, 148, 220);
  x.fillStyle = back ? '#1c0c02' : '#f4efd8'; x.beginPath(); x.ellipse(78, 114, 34, 52, 0, 0, Math.PI * 2); x.fill();
  return c;
}

async function main() {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', alpha: BOARD });
  if (BOARD) renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(1.75, devicePixelRatio || 1));
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, .1, 100);
  scene.environment = environment(renderer);
  const post = bloomPipeline(renderer);
  const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const NOISE = `float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }`;

  // 背景：卓の上では暗がりだけ。単体で開いた時はプレイマットを描く
  const bu = { dim: { value: 0 }, time: { value: 0 }, size: { value: new THREE.Vector2(1, 1) }, zone: { value: .4 } };
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: bu, depthTest: false, depthWrite: false, blending: THREE.NoBlending, defines: BOARD ? { BOARD: 1 } : {},
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 v; uniform float dim, time, zone; uniform vec2 size; ${NOISE}
      float line(float d, float w){ return 1. - smoothstep(0., w, abs(d)); }
      void main(){
        vec2 p = (v - .5) * size; float n = noise(p * 2.2 + vec2(time * .08, -time * .06)) * .65 + noise(p * 6. - time * .1) * .35;
        vec3 dark = mix(vec3(.002,.001,.004), vec3(.018,.004,.016), n);
        float a = dim * (.42 + .25 * n);
        #ifdef BOARD
        gl_FragColor = vec4(dark, a);
        #else
        vec3 mat = mix(vec3(.012,.10,.062), vec3(.003,.022,.015), clamp(length(p) / 2.4, 0., 1.));
        vec2 z = vec2(zone, zone * 1.3); float row = abs(p.y) / z.y, ry = row < 1.725 ? 1.15 : 2.3, col = clamp(floor(p.x / (z.x * 1.08) + .5), -2., 2.);
        vec2 d = abs(vec2(p.x - col * z.x * 1.08, abs(p.y) - ry * z.y)) - z * .5;
        mat += vec3(.09,.15,.10) * (line(max(d.x, d.y), .007) + line(p.y, .006));
        gl_FragColor = vec4(mix(mat, dark, a), 1.);
        #endif
      }` }));
  bg.frustumCulled = false; bg.renderOrder = -3; scene.add(bg);

  // 穴：奥へすぼまる漏斗。内壁に、渦を巻きながら落ちる赤紫の筋と輪
  const hu = { time: { value: 0 }, alpha: { value: 0 } };
  const prof = Array.from({ length: 36 }, (_, i) => { const f = i / 35; return new THREE.Vector2(Math.max(.002, (1 - f) ** 1.7), f * DEPTH); });
  const hole = new THREE.Mesh(new THREE.LatheGeometry(prof, 72), new THREE.ShaderMaterial({ uniforms: hu, transparent: true, depthWrite: false, depthTest: false, side: THREE.BackSide,
    vertexShader: 'varying vec2 v; varying vec3 q; void main(){ v = uv; q = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec2 v; varying vec3 q; uniform float time, alpha; ${NOISE}
      void main(){
        float d = clamp(q.y / ${DEPTH.toFixed(2)}, 0., 1.), a = atan(q.z, q.x + 1e-5);
        float n = noise(vec2(a * 5. + d * 18. + time * 1.3, d * 14. - time * 2.2));
        float s = pow(.5 + .5 * sin(a * 7. + d * 20. - time * 5. + n * 2.5), 3.);
        float ring = pow(.5 + .5 * sin(pow(max(d, 0.), .6) * 46. - time * 6.), 10.);
        vec3 wall = mix(vec3(.10,.006,.05), vec3(.045,.008,.11), .5 + .5 * sin(a * 3. + d * 9.));
        vec3 c = wall * (.45 + 1.3 * n) + vec3(.30,.035,.16) * s * .75 + vec3(.22,.06,.34) * ring * .5;
        c *= pow(max(0., 1. - d * 1.5), 2.2);
        c += vec3(1.5,.2,.55) * pow(max(0., 1. - d * 18.), 2.) * (.6 + .4 * n);
        gl_FragColor = vec4(c, alpha);
      }` }));
  hole.rotation.x = -Math.PI / 2; hole.renderOrder = -2; scene.add(hole);

  scene.add(new THREE.AmbientLight(0xffffff, .25));
  const sun = new THREE.DirectionalLight(0xffe8f0, 1.4); sun.position.set(-1, 1.5, 2.5); scene.add(sun);

  // 穴のふちの、砕けた岩
  const rockGeo = new THREE.IcosahedronGeometry(1, 0), rockMat = new THREE.MeshStandardMaterial({ color: 0x2a1c26, roughness: .85, metalness: .15, flatShading: true, transparent: true, emissive: 0x1a0410 });
  const rocks = Array.from({ length: 46 }, (_, i) => { const m = new THREE.Mesh(rockGeo, rockMat), [a, b, c, d] = SEEDS[i + 300]; m.userData = { a: i / 46 * Math.PI * 2 + (a - .5) * .12, r: 1 + (b - .5) * .1, s: .03 + c * .05, d }; scene.add(m); return m; });

  // 手札（卓の上では本番の札）と、引く札
  const host = BOARD && parent !== window && parent.fx3dCard ? parent : null;
  const codes = [0, 1].map(p => { if (!host) return null; const t = host.fx3dThrown(p); return t.length ? t : host.fx3dHand(p).filter(c => c !== '4821'); });
  const handAt = p => (host?.fx3dHandCards ? host.fx3dHandCards(p) : []);
  const count = p => host ? codes[p].length : (p ? 3 : 4);
  const spots = host ? host.fx3dBoard() : {};
  const backT = tex(host ? host.fx3dBack() : simpleCard('', true));
  const plane = new THREE.PlaneGeometry(CW, CH);
  const cardMat = map => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  const makeCard = front => { const g = new THREE.Group(), f = new THREE.Mesh(plane, cardMat(front)), b = new THREE.Mesh(plane, cardMat(backT)); b.rotation.y = Math.PI; g.add(f, b); scene.add(g); return g; };
  const thrown = [];
  for (const p of [0, 1]) for (let i = 0; i < count(p); i++) thrown.push({ p, i, n: count(p), g: makeCard(tex(host ? host.fx3dCard(codes[p][i]) : simpleCard(['#1d9e74', '#a8456b', '#c99a5a', '#4a62b0'][i % 4]))) });
  // 落ちる順はばらばら
  thrown.map((_, i) => i).sort((a, b) => SEEDS[a][1] - SEEDS[b][1]).forEach((k, n) => { thrown[k].start = FALL + n * 190; thrown[k].seed = SEEDS[k + 20]; });
  const SHUT = FALL + thrown.length * 190 + 1600;
  const draws = thrown.map((c, i) => ({ p: c.p, i: c.i, n: c.n, order: i, g: makeCard(backT) }));

  const dot = tex(dotCanvas());
  const N = 260, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N), pu = { map: { value: dot }, px: { value: 1 } };
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(col, 3)); pg.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const points = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: pu, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, vertexColors: true,
    vertexShader: 'attribute float size; uniform float px; varying vec3 c; void main(){ c = color; vec4 mv = modelViewMatrix * vec4(position,1.); gl_PointSize = size * px / -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform sampler2D map; varying vec3 c; void main(){ gl_FragColor = vec4(c * texture2D(map, gl_PointCoord).a, 1.); }' }));
  points.frustumCulled = false; scene.add(points);

  let W = 0, H = 0, vw = 2.4, vh = 4, dist = 5;
  const center = V(0, 0, 0);
  /** 画面の四角の真ん中を、奥行き z の場所に直す */
  const at = (r, z, fb) => { if (!r) return fb; const k = (dist - z) / dist; return V(((r.left + r.width / 2) / W - .5) * vw * k, (.5 - (r.top + r.height / 2) / H) * vh * k, z); };
  const layout = () => {
    W = innerWidth; H = innerHeight; renderer.setSize(W, H, false); camera.aspect = W / H;
    const px = Math.min(W / 2.3, H / 3.9), tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); vh = H / px; vw = W / px; dist = vh / 2 / tan;
    camera.updateProjectionMatrix(); bu.size.value.set(vw, vh); bu.zone.value = Math.min(vw / 5.6, vh / 8);
    center.copy(at(spots.board, 0, V(0, 0, 0)));
    const buf = renderer.getDrawingBufferSize(new THREE.Vector2()); post.size(buf.x, buf.y); pu.px.value = buf.y / 2 / tan;
  };

  const mist = fog3d(scene, { color: [.09, .02, .08] });
  const pop = burst(scene, { color: 0x6a4050, emissive: 0x2a0818, metal: .2 });
  const draw = t => {
    const clock = performance.now() / 1000;
    const open = io(seg(t, 250, 900)), gone = io(seg(t, SHUT, SHUT + 1800)), vis = open * (1 - gone);
    const shake = t > 250 && t < 800 ? Math.sin(t / 19) * (1 - seg(t, 250, 800)) : 0;
    camera.position.set(shake * .05, shake * .035, dist);
    bu.time.value = hu.time.value = clock; bu.dim.value = io(seg(t, 150, 700)) * (1 - gone);
    // 閉じる時は縮みきらずに、薄くなって消える
    const rad = R * lerp(.15, 1, open) * lerp(1, .78, gone);
    hole.position.copy(center); hole.scale.set(rad, 1, rad); hu.alpha.value = Math.min(1, open * 1.6) * (1 - gone); hole.visible = hu.alpha.value > 0;
    rockMat.opacity = vis;
    rocks.forEach(m => { const { a, r, s, d } = m.userData; m.visible = vis > .01; m.position.set(center.x + Math.cos(a) * rad * r, center.y + Math.sin(a) * rad * r, .02 + Math.sin(clock * 2 + d * 20) * .015 + (1 - open) * d * .5); m.rotation.set(d * 6 + clock * .2, a, d * 3); m.scale.set(s * 1.3, s, s * .8).multiplyScalar(open); });

    thrown.forEach(({ p, i, n, g, start, seed: [a, b, c, d] }) => {
      const side = p ? 1 : -1, hand = at(p ? spots.hand1 : spots.hand0, .3, V(0, side * (vh / 2 - .35), .3));
      const real = handAt(p).filter(x => codes?.[p]?.includes(x.code))[i];
      const from = real ? at(real.rect, .3, hand) : V(hand.x + (i - (n - 1) / 2) * Math.min(.26, 1.3 / n), hand.y, hand.z);
      const ea = side * Math.PI / 2 + (a - .5) * 1.8, er = rad * (.45 + b * .25);
      const go = seg(t, start - 420, start), fall = seg(t, start, start + 1450);
      g.visible = fall < 1;
      const sr = er * (1 - fall * fall), sa = ea + fall * 3.4;
      if (go < 1) g.position.lerpVectors(from, V(center.x + Math.cos(ea) * er, center.y + Math.sin(ea) * er, .65), io(go));
      else g.position.set(center.x + Math.cos(sa) * sr, center.y + Math.sin(sa) * sr, .65 - (DEPTH * .78 + .65) * inn(fall) );
      const spin = go * .6 + fall * (2.2 + c * 1.4);
      g.rotation.set(Math.sin(spin * 2.1) * .5 * (go + fall > .2 ? 1 : 0), spin * Math.PI * 2 * (d > .5 ? 1 : -1) * clamp(go + fall * 3 - .5), (d - .5) * .6 + fall * 4);
      g.scale.setScalar(1 - fall * .45);
      const dark = lerp(1, .06, io(seg(fall, .2, .85))), al = 1 - seg(fall, .7, 1);
      g.children.forEach(m => { m.material.color.setRGB(dark, dark * lerp(1, .55, fall), dark * lerp(1, .8, fall)); m.material.opacity = al * (go > 0 || t < start - 420 ? 1 : al); });
    });

    draws.forEach(({ p, i, n, order, g }) => {
      const side = p ? 1 : -1, s = SHUT + 350 + order * 150, f = seg(t, s, s + 520), e = io(f);
      g.visible = f > 0 && f < 1;
      const from = at(p ? spots.deck1 : spots.deck0, .1, V(-side * (vw / 2 - .3), side * .9, .1));
      const to = at(p ? spots.hand1 : spots.hand0, .35, V(0, side * (vh / 2 - .25), .35)); to.x += (i - (n - 1) / 2) * Math.min(.22, 1.1 / n);
      g.position.lerpVectors(from, to, e); g.position.z += Math.sin(e * Math.PI) * .5;
      g.rotation.set(0, Math.PI + Math.sin(e * Math.PI) * .8, Math.sin(e * Math.PI) * .4 * side);
      g.scale.setScalar(.85); g.children.forEach(m => { m.material.opacity = 1 - seg(f, .82, 1); });
    });

    let k = 0;
    const put = (x, y, z, sz, rgb, al) => { if (k >= N) return; pos.set([x, y, z], k * 3); col.set([rgb[0] * al, rgb[1] * al, rgb[2] * al], k * 3); size[k++] = sz; };
    if (vis > 0) for (let i = 0; i < 220; i++) { const [a, b, c] = SEEDS[i + 60], f = (clock / (1.8 + c * 1.6) + b) % 1, r = rad * (1.35 - f * 1.2), g = a * Math.PI * 2 + f * 4 + clock * .5; put(center.x + Math.cos(g) * r, center.y + Math.sin(g) * r, .15 - f * f * 1.8, .012 + c * .03, i % 3 ? [1.1, .25, 1.4] : [1.8, .3, .6], vis * Math.sin(f * Math.PI) * .9); }
    points.geometry.setDrawRange(0, k);
    for (const key of ['position', 'color', 'size']) pg.attributes[key].needsUpdate = true;
    mist.update(performance.now() / 1000, bu.dim.value);
    pop(t - 300, center, camera);
    post.render(scene, camera);
  };
  solidify(renderer, scene).visible = false;
  layout();
  draw(2000); // 先に一度描いて、途中で引っかからないようにする
  run(t => { if (innerWidth !== W || innerHeight !== H) layout(); draw(t); }, SHUT + 1800);
}
main().catch(fail);
