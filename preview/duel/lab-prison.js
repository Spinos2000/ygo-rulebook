// 次元幽閉（3D）。合格した2Dの流れのまま：攻撃してきたモンスターの後ろで空間が裂ける → 鎖が巻きつく → 引きずりこまれる → 裂け目が閉じる
import { burst } from './lab-burst.js';
import { fog3d } from './lab-fog.js';
import { solidify } from './lab-solid.js';
import { THREE, BOARD, environment, bloomPipeline } from './lab-3d.js';
import { clamp, seg, io, out, inn, lerp, SEEDS, dotCanvas, run, fail } from './lab-common.js';
import { chain } from './lab-parts.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const OPEN = 350, GRAB = 900, PULL = 1650, SHUT = 2450, END = 2800, FADE = 1500;
function simpleCard() {
  const c = cv(156, 228), x = c.getContext('2d');
  x.fillStyle = '#b8742c'; x.fillRect(0, 0, 156, 228); x.strokeStyle = '#1c0c02'; x.lineWidth = 8; x.strokeRect(4, 4, 148, 220);
  const g = x.createRadialGradient(78, 100, 4, 78, 100, 80); g.addColorStop(0, '#e8d0ff'); g.addColorStop(1, '#2a1050'); x.fillStyle = g; x.fillRect(16, 36, 124, 128);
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
  const NOISE = `float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }`;

  const bu = { dim: { value: 0 }, time: { value: 0 }, size: { value: new THREE.Vector2(1, 1) }, zone: { value: .4 }, rift: { value: new THREE.Vector2() }, pull: { value: 0 }, flash: { value: 0 } };
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: bu, depthTest: false, depthWrite: false, blending: THREE.NoBlending, defines: BOARD ? { BOARD: 1 } : {},
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 v; uniform float dim, time, zone, pull, flash; uniform vec2 size, rift; ${NOISE}
      float line(float d, float w){ return 1. - smoothstep(0., w, abs(d)); }
      void main(){
        vec2 p = (v - .5) * size, d = p - rift; float r = length(d), a = atan(d.y, d.x + 1e-5);
        float n = noise(p * 1.8 + vec2(time * .07, -time * .05)) * .65 + noise(p * 5. - time * .12) * .35;
        // 裂け目へ吸いこまれる、ゆがんだ光の筋
        float s = pow(.5 + .5 * sin(a * 11. + log(r + .05) * 9. + time * 5. + n * 2.), 10.) * pull * exp(-r * 1.6);
        vec3 dark = mix(vec3(.001,.0005,.004), vec3(.012,.004,.03), n) + vec3(.30,.12,.75) * s;
        float al = clamp(dim * (.5 + .2 * n) + s * .7, 0., 1.);
        vec3 add = vec3(.75,.6,1.) * flash;
        #ifdef BOARD
        gl_FragColor = vec4((dark * al + add) / max(al + flash, .001), clamp(al + flash, 0., 1.));
        #else
        vec3 mat = mix(vec3(.012,.10,.062), vec3(.003,.022,.015), clamp(length(p) / 2.4, 0., 1.));
        vec2 z = vec2(zone, zone * 1.3); float row = abs(p.y) / z.y, ry = row < 1.725 ? 1.15 : 2.3, col = clamp(floor(p.x / (z.x * 1.08) + .5), -2., 2.);
        vec2 q = abs(vec2(p.x - col * z.x * 1.08, abs(p.y) - ry * z.y)) - z * .5;
        mat += vec3(.09,.15,.10) * (line(max(q.x, q.y), .007) + line(p.y, .006));
        gl_FragColor = vec4(mix(mat, dark, al) + add, 1.);
        #endif
      }` }));
  bg.frustumCulled = false; bg.renderOrder = -3; scene.add(bg);

  // 裂け目：ぎざぎざの口を何枚も奥へ重ねて、深さを出す。いちばん奥は星のある闇
  const jag = Array.from({ length: 17 }, (_, i) => { const f = i / 16, [a, b] = SEEDS[i + 5]; return [(f - .5), Math.sin(f * Math.PI) ** .8 * (.7 + a * .55), Math.sin(f * Math.PI) ** .8 * (.7 + b * .55)]; });
  const mouth = () => { const s = new THREE.Shape(); jag.forEach(([y, l], i) => s[i ? 'lineTo' : 'moveTo'](l, y)); [...jag].reverse().forEach(([y, , r]) => s.lineTo(-r, y)); return s; };
  const shapeGeo = new THREE.ShapeGeometry(mouth());
  const rift = new THREE.Group(); scene.add(rift);
  const layers = Array.from({ length: 7 }, (_, i) => {
    const u = { time: { value: 0 }, k: { value: i / 6 }, alpha: { value: 1 } };
    const m = new THREE.Mesh(shapeGeo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 q; void main(){ q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `varying vec2 q; uniform float time, k, alpha; ${NOISE}
        void main(){
          float r = length(q * vec2(.85, 1.7)), a = atan(q.y * 2., q.x + 1e-5);
          float n = noise(vec2(a * 2.5 + time * (.6 + k), r * 6. - time * 2.4 + k * 9.));
          vec3 c = mix(vec3(.16,.045,.46), vec3(0.), k) * (.25 + 1.5 * n * n) * smoothstep(.02, .85, r);
          c += vec3(.8,.7,1.) * step(.988, hash(floor(q * 46. + k * 31.))) * (.3 + .7 * (1. - k));
          gl_FragColor = vec4(c, alpha);
        }` }));
    m.renderOrder = -1 + i * .01; rift.add(m); m.userData.u = u; return m;
  });
  // 裂け目のふちの光（内側と外側の2本の線を管にする）
  const edgePts = [...jag.map(([y, l]) => V(l, y, 0)), ...[...jag].reverse().map(([y, , r]) => V(-r, y, 0))];
  const edgeCurve = new THREE.CatmullRomCurve3(edgePts, true, 'catmullrom', .05);
  const edgeMat = new THREE.MeshBasicMaterial({ color: 0xd9bcff, transparent: true, depthTest: false });
  edgeMat.color.multiplyScalar(1.8);
  const edge = new THREE.Mesh(new THREE.TubeGeometry(edgeCurve, 160, .012, 6, true), edgeMat); edge.renderOrder = 1; rift.add(edge);
  // 空間の破片
  const shardGeo = new THREE.TetrahedronGeometry(1), shardMat = new THREE.MeshStandardMaterial({ color: 0x6a3fb8, metalness: .9, roughness: .15, flatShading: true, transparent: true, emissive: 0x2a0c5a, depthTest: false });
  const shards = Array.from({ length: 34 }, () => { const m = new THREE.Mesh(shardGeo, shardMat); m.renderOrder = 2; scene.add(m); return m; });

  scene.add(new THREE.AmbientLight(0xffffff, .35));
  const sun = new THREE.DirectionalLight(0xf0e8ff, 2.2); sun.position.set(-1, 1.4, 2.4); scene.add(sun);
  const glowL = new THREE.PointLight(0x9a50ff, 0, 5, 1.2); scene.add(glowL);

  // 攻撃してきたモンスター（卓の上では本番の札と場所）
  const host = BOARD && parent !== window && parent.fx3dAttacker ? parent : null;
  const att = host ? host.fx3dAttacker() : null;
  const card = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex(att ? host.fx3dCard(att.code) : simpleCard()), transparent: true, depthTest: false, side: THREE.DoubleSide }));
  card.renderOrder = 4; scene.add(card);

  const chains = [0, 1].map(() => chain(scene, { link: .085, max: 90 }));
  chains.forEach(c => { c.mat.depthTest = false; });

  const dot = tex(dotCanvas());
  const N = 220, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N), pu = { map: { value: dot }, px: { value: 1 } };
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(col, 3)); pg.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const points = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: pu, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, vertexColors: true,
    vertexShader: 'attribute float size; uniform float px; varying vec3 c; void main(){ c = color; vec4 mv = modelViewMatrix * vec4(position,1.); gl_PointSize = size * px / -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform sampler2D map; varying vec3 c; void main(){ gl_FragColor = vec4(c * texture2D(map, gl_PointCoord).a, 1.); }' }));
  points.renderOrder = 7; points.frustumCulled = false; scene.add(points);

  let W = 0, H = 0, vw = 2.4, vh = 4, dist = 6, T = V(0, .55, 0), cw = .42, ch = .61;
  const layout = () => {
    W = innerWidth; H = innerHeight; renderer.setSize(W, H, false); camera.aspect = W / H;
    const px = Math.min(W / 2.3, H / 3.9), tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); vh = H / px; vw = W / px; dist = vh / 2 / tan;
    camera.updateProjectionMatrix(); bu.size.value.set(vw, vh); bu.zone.value = Math.min(vw / 5.6, vh / 8);
    if (att && att.rect) { const r = att.rect; T = V(((r.left + r.width / 2) / W - .5) * vw, (.5 - (r.top + r.height / 2) / H) * vh, 0); cw = r.width / px; ch = r.height / px; }
    bu.rift.value.set(T.x, T.y);
    const buf = renderer.getDrawingBufferSize(new THREE.Vector2()); post.size(buf.x, buf.y); pu.px.value = buf.y / 2 / tan;
  };

  const mist = fog3d(scene, { color: [.1, .05, .22] });
  const pop = burst(scene, { color: 0xa77cff, emissive: 0x3a1480 });
  const draw = t => {
    const clock = performance.now() / 1000, fade = 1 - io(seg(t, END, END + FADE));
    const open = out(seg(t, OPEN, OPEN + 550)), shut = inn(seg(t, SHUT, SHUT + 260)), o = open * (1 - shut);
    const pull = io(seg(t, PULL, SHUT)), grab = seg(t, GRAB, GRAB + 520), shake = seg(t, GRAB + 480, PULL) * (1 - pull);
    const flash = t >= SHUT + 230 ? 1 - seg(t, SHUT + 230, SHUT + 650) : 0, tear = t > OPEN && t < OPEN + 400 ? 1 - seg(t, OPEN, OPEN + 400) : 0;
    const quake = Math.sin(t / 18) * (tear + flash);
    camera.position.set(quake * .035, quake * .02, dist);
    bu.time.value = clock; bu.dim.value = io(seg(t, 150, 700)) * fade; bu.pull.value = o * (.4 + .6 * pull) * fade; bu.flash.value = flash * flash * .35;

    const H0 = Math.max(ch, cw) * 2.5, wob = 1 + Math.sin(clock * 23) * .02;
    rift.position.copy(T); rift.rotation.z = .2; rift.visible = o > .001;
    layers.forEach((m, i) => { const s = 1 - i * .11; m.position.set(Math.sin(clock * 1.7 + i) * .012 * i, 0, 0); m.rotation.z = Math.sin(clock + i * 1.4) * .03 * i; m.scale.set(H0 * .3 * o * s * wob, H0 * (.5 + .5 * open) * s, 1); m.userData.u.time.value = clock; });
    edge.scale.set(H0 * .3 * o * wob, H0 * (.5 + .5 * open), 1);
    glowL.position.set(T.x, T.y, .5); glowL.intensity = o * 5;
    shardMat.opacity = fade;
    shards.forEach((m, i) => {
      const [a, b, c, d] = SEEDS[i + 40], born = seg(t, OPEN, OPEN + 700), back = io(seg(t, PULL, SHUT + 200));
      const ang = a * Math.PI * 2 + clock * .3 * (b - .5), r = (.15 + b * .75) * H0 * .75 * out(born) * (1 - back);
      m.visible = born > 0 && back < 1 && fade > 0;
      m.position.set(T.x + Math.cos(ang) * r * .75, T.y + Math.sin(ang) * r, (c - .3) * .6); m.rotation.set(clock * (1 + c) + d * 6, clock * d * 2, a * 6);
      m.scale.set(.018 + c * .04, .008 + d * .02, .012).multiplyScalar(1 - back * .6);
    });

    // 札：鎖に巻かれて震え、裂け目の奥へ回りながら引きずりこまれる
    const tr = shake * .018;
    card.visible = pull < 1 && t < SHUT;
    card.position.set(T.x + Math.sin(t / 16) * tr, T.y + Math.cos(t / 21) * tr, .25 - pull * 1.2);
    card.rotation.set(-pull * 1.1, pull * 1.6, pull * 2.2 + Math.sin(t / 30) * tr);
    card.scale.set(cw, ch, 1).multiplyScalar(lerp(1, 1.18, out(grab) * (1 - pull)) * lerp(1, .05, pull));
    const dk = 1 - .85 * pull; card.material.color.setRGB(dk, dk * .85, dk); card.material.opacity = 1 - seg(pull, .8, 1);

    chains.forEach((c, n) => {
      const side = n ? 1 : -1, k = card.scale.x / cw, z = card.position.z + .06;
      const P = (x, y, dz = 0) => V(card.position.x + x * cw * k, card.position.y + y * ch * k, z + dz);
      // 裂け目の奥 → 札の外側 → 表を斜めに横切る → 裏へ回る
      const path = [V(T.x - side * H0 * .05, T.y + side * H0 * .28, -.4), P(side * .95, side * .55), P(side * .55, side * .3, .08), P(0, 0, .12), P(-side * .55, -side * .3, .08), P(-side * .72, -side * .1, -.05)];
      c.set(path, out(grab) * (t < SHUT ? 1 : 0), shake * .006, 6);
      c.mat.opacity = 1 - seg(pull, .85, 1);
    });

    let k = 0;
    const put = (x, y, z, sz, rgb, al) => { if (k >= N) return; pos.set([x, y, z], k * 3); col.set([rgb[0] * al, rgb[1] * al, rgb[2] * al], k * 3); size[k++] = sz; };
    if (o > 0) for (let i = 0; i < 130; i++) { const [a, b, c] = SEEDS[i + 90], f = (clock / (.9 + c) + b) % 1, r = (1 - f) * H0 * (.55 + c * .6), g = a * Math.PI * 2 + f * 2.2; put(T.x + Math.cos(g) * r * .7, T.y + Math.sin(g) * r, .2 - f * .5, .012 + c * .028, i % 3 ? [1.1, .6, 2.6] : [2.2, 2, 3], o * Math.sin(f * Math.PI)); }
    if (flash > 0) for (let i = 130; i < 220; i++) { const [a, b, c] = SEEDS[i], g = a * Math.PI * 2, d = out(1 - flash) * (.2 + b * 1.1); put(T.x + Math.cos(g) * d, T.y + Math.sin(g) * d, .3, (.02 + c * .06) * flash, [2.4, 1.8, 3], flash); }
    points.geometry.setDrawRange(0, k);
    for (const key of ['position', 'color', 'size']) pg.attributes[key].needsUpdate = true;
    mist.update(performance.now() / 1000, bu.dim.value);
    pop(t - SHUT - 220, T, camera);
    post.render(scene, camera);
  };
  solidify(renderer, scene);
  layout();
  draw(1500); // 先に一度描いて、途中で引っかからないようにする
  run(t => { if (innerWidth !== W || innerHeight !== H) layout(); draw(t); }, END + FADE);
}
main().catch(fail);
