// 手札断殺（3D）。合格した2Dの流れのまま：お互いの2枚が前に出て並ぶ → 一太刀ずつ両断（自分→相手）→ 墓地へ → 2枚ずつ引く。刀と、切れる札を立体にした
import { burst } from './lab-burst.js';
import { fog3d } from './lab-fog.js';
import { solidify } from './lab-solid.js';
import { THREE, BOARD, environment, bloomPipeline } from './lab-3d.js';
import { clamp, seg, io, out, inn, lerp, SEEDS, dotCanvas, run, fail } from './lab-common.js';

const CW = .52, CH = CW * 344 / 236, ROW = .58, CUT = [1350, 1750], DRAW = 2850, END = 3700, FADE = 1800, TILT = .09;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

function faceCanvas(hue) {
  const c = cv(236, 344), x = c.getContext('2d');
  x.fillStyle = '#c99a5a'; x.fillRect(0, 0, 236, 344); x.strokeStyle = '#2a1a08'; x.lineWidth = 8; x.strokeRect(4, 4, 228, 336);
  x.fillStyle = '#f4efd8'; x.fillRect(16, 16, 204, 36); x.fillStyle = '#111'; x.font = 'bold 22px sans-serif'; x.textAlign = 'center'; x.fillText('手札', 118, 42);
  const g = x.createRadialGradient(118, 160, 5, 118, 160, 120); g.addColorStop(0, `hsl(${hue},45%,70%)`); g.addColorStop(.55, `hsl(${hue},35%,35%)`); g.addColorStop(1, '#121018'); x.fillStyle = g; x.fillRect(24, 66, 188, 188);
  x.fillStyle = '#f4efd8'; x.fillRect(16, 266, 204, 62); x.fillStyle = '#777'; for (let i = 0; i < 4; i++) x.fillRect(26, 276 + i * 12, 184 - i * 14, 4);
  return c;
}
function backCanvas() {
  const c = cv(236, 344), x = c.getContext('2d');
  x.fillStyle = '#6b3a14'; x.fillRect(0, 0, 236, 344); x.strokeStyle = '#1c0c02'; x.lineWidth = 10; x.strokeRect(5, 5, 226, 334);
  for (let i = 9; i > 0; i--) { x.fillStyle = i % 2 ? '#1c0c02' : '#a8641e'; x.beginPath(); x.ellipse(118, 172, i * 9, i * 13, 0, 0, Math.PI * 2); x.fill(); }
  return c;
}

/** 札を斜めの線（y = TILT*x + c）で2つに分けた形。top=true が上の側 */
function half(c, top) {
  const w = CW / 2, h = CH / 2, yl = c - TILT * w, yr = c + TILT * w;
  const pts = top ? [[-w, yl], [w, yr], [w, h], [-w, h]] : [[-w, -h], [w, -h], [w, yr], [-w, yl]];
  const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p)))), pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / CW + .5, pos.getY(i) / CH + .5);
  return g;
}

/** 日本刀：反りのある刃・はばき・丸い鍔・菱の柄巻き。柄が原点、刃は +x へ */
function katana() {
  const g = new THREE.Group();
  const m = (color, rough, metal = 1) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, transparent: true });
  const steel = m(0xdfeaff, .14), edge = m(0xffffff, .08), gold = m(0xd9a441, .3), black = m(0x14161c, .5, .4), cord = m(0x3a4660, .75, .1);
  const add = (geo, mat, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); g.add(o); return o; };
  const L = 1.5, bend = x => .12 * (x / L) ** 2;
  const blade = (y0, y1, depth, mat) => {
    const s = new THREE.Shape(), N = 30;
    for (let i = 0; i <= N; i++) { const x = L * i / N, tip = clamp((L - x) / .17); s[i ? 'lineTo' : 'moveTo'](x, bend(x) + lerp(y1, y0, Math.sqrt(tip))); }
    for (let i = N - 1; i >= 0; i--) { const x = L * i / N; s.lineTo(x, bend(x) + y1); }
    const e = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }); e.translate(0, 0, -depth / 2); add(e, mat);
  };
  blade(-.045, .04, .016, steel); blade(-.052, -.022, .004, edge);
  add(new THREE.BoxGeometry(.09, .105, .045), gold, .045, 0, 0);
  add(new THREE.CylinderGeometry(.11, .11, .03, 32), black).rotation.z = Math.PI / 2;
  add(new THREE.TorusGeometry(.105, .012, 10, 40), gold).rotation.y = Math.PI / 2;
  add(new THREE.CylinderGeometry(.038, .042, .42, 18), black, -.23, 0, 0).rotation.z = Math.PI / 2;
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) add(new THREE.TorusGeometry(.042, .008, 6, 20), cord, -.06 - i * .042, 0, 0).rotation.set(0, Math.PI / 2 + s * .5, 0);
  add(new THREE.SphereGeometry(.046, 18, 12), gold, -.45, 0, 0).scale.x = .6;
  return { g, mats: [steel, edge, gold, black, cord] };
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

  // 背景：プレイマットが透ける墨色。墨の流れと、走る刀の筋
  const bu = { time: { value: 0 }, dim: { value: 0 }, flash: { value: 0 }, size: { value: new THREE.Vector2(1, 1) }, zone: { value: .4 } };
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: bu, depthTest: false, depthWrite: false, defines: BOARD ? { BOARD: 1 } : {}, blending: THREE.NoBlending,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 v; uniform float time, dim, flash, zone; uniform vec2 size;
      float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
      float line(float d, float w){ return 1. - smoothstep(0., w, abs(d)); }
      void main(){
        vec2 p = (v - .5) * size;
        vec3 mat = mix(vec3(.012,.10,.062), vec3(.003,.022,.015), clamp(length(p) / 2.4, 0., 1.));
        vec2 z = vec2(zone, zone * 1.3); float row = abs(p.y) / z.y, ry = row < 1.725 ? 1.15 : 2.3, col = clamp(floor(p.x / (z.x * 1.08) + .5), -2., 2.);
        vec2 d = abs(vec2(p.x - col * z.x * 1.08, abs(p.y) - ry * z.y)) - z * .5;
        mat += vec3(.09,.15,.10) * (line(max(d.x, d.y), .007) + line(p.y, .006));
        float n = noise(p * 1.7 + vec2(time * .09, -time * .05)) * .6 + noise(p * 4.3 - vec2(time * .12, 0.)) * .4;
        vec3 ink = mix(vec3(.001,.0015,.004), vec3(.012,.016,.034), smoothstep(.35, .8, n));
        // 走る刀の筋
        for (int i = 0; i < 7; i++) {
          float f = float(i), ph = fract(time * (.35 + .08 * f) + f * .37), a = (mod(f, 2.) < 1. ? .5 : -.5);
          vec2 q = p - vec2((hash(vec2(f, 3.)) - .5) * size.x, (f / 6. - .5) * size.y * .9); q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
          float len = .7 * sin(ph * 3.1416);
          ink += vec3(.16,.24,.36) * line(q.y, .004 + .006 * len) * (1. - smoothstep(0., max(len, .001), abs(q.x))) * len;
        }
        vec3 c = mix(mat, ink, dim * (.62 + .25 * n));
        gl_FragColor = vec4(c + vec3(.5,.62,.75) * flash, 1.);
        #ifdef BOARD
        float a = max(dim * (.5 + .22 * n), flash);
        gl_FragColor = vec4(ink * dim + vec3(.5,.62,.75) * flash, a);
        #endif
      }` }));
  bg.frustumCulled = false; bg.renderOrder = -1; scene.add(bg);

  scene.add(new THREE.AmbientLight(0xffffff, .3));
  const sun = new THREE.DirectionalLight(0xdfe8ff, 2); sun.position.set(-1.2, 1.4, 2.4); scene.add(sun);

  const host = BOARD && parent !== window && parent.fx3dCard ? parent : null;
  // 札の絵：自分の2枚（手札断殺いがい）と、相手の2枚
  const two = p => { const t = host.fx3dThrown(p); return t.length === 2 ? t : host.fx3dHand(p).filter(c => c !== '7389').slice(0, 2); };
  const codes = host ? [...two(0), ...two(1)] : [];
  const faceOf = i => host ? host.fx3dCard(codes[i]) : faceCanvas(hues[i]);
  const spots = host ? host.fx3dBoard() : {};
  const back = tex(host ? host.fx3dBack() : backCanvas()), basic = (map, o = {}) => new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.DoubleSide, ...o });
  const glowMat = color => new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const hues = [20, 210, 280, 120];
  // 手札4枚（0,1＝自分　2,3＝相手）。はじめから上下2つに分けて重ねておく
  const cards = [0, 1, 2, 3].map(i => {
    const side = i < 2 ? -1 : 1, x = (i % 2 ? 1 : -1) * .31, map = tex(faceOf(i));
    const cutY = TILT * x; // 太刀筋は列をまたぐ1本の斜めの線
    const parts = [true, false].map(top => {
      const g = new THREE.Group();
      const face = new THREE.Mesh(half(cutY, top), basic(map));
      const rim = new THREE.Mesh(new THREE.PlaneGeometry(CW * 1.004, .014), glowMat(0xbfe4ff)); rim.position.set(0, cutY, .004); rim.rotation.z = Math.atan(TILT);
      g.add(face, rim); scene.add(g); return { g, face, rim, top };
    });
    return { side, x, parts, i };
  });

  const sword = katana(); sword.g.scale.setScalar(.85); scene.add(sword.g);
  sword.mats[0].emissive.set(0x1c2c48); sword.mats[1].emissive.set(0x6080b0);
  // 太刀の残光：両端のとがった細い光
  const slashGeo = new THREE.OctahedronGeometry(1, 0); slashGeo.scale(1.4, .035, .06);
  const slashes = [0, 1].map(() => { const g = new THREE.Group(), core = new THREE.Mesh(slashGeo, glowMat(0xffffff)), halo = new THREE.Mesh(slashGeo, glowMat(0x3a78c8)); core.material.color.multiplyScalar(1.7); halo.scale.set(1.05, 4, 1); g.add(halo, core); scene.add(g); return { g, core, halo }; });

  const draws = [0, 1, 2, 3].map(i => { const m = new THREE.Mesh(new THREE.PlaneGeometry(CW * .62, CH * .62), basic(back)); scene.add(m); return m; });

  const dot = tex(dotCanvas());
  const N = 240, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N), pu = { map: { value: dot }, px: { value: 1 } };
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(col, 3)); pg.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const points = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: pu, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
    vertexShader: 'attribute float size; uniform float px; varying vec3 c; void main(){ c = color; vec4 mv = modelViewMatrix * vec4(position,1.); gl_PointSize = size * px / -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform sampler2D map; varying vec3 c; void main(){ gl_FragColor = vec4(c * texture2D(map, gl_PointCoord).a, 1.); }' }));
  points.frustumCulled = false; scene.add(points);

  let W = 0, H = 0, vw = 2.6, vh = 4, dist = 6;
  const layout = () => {
    W = innerWidth; H = innerHeight; renderer.setSize(W, H, false); camera.aspect = W / H;
    const px = Math.min(W / 2.2, H / 3.9), tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); vh = H / px; vw = W / px; dist = vh / 2 / tan;
    camera.updateProjectionMatrix(); bu.size.value.set(vw, vh); bu.zone.value = Math.min(vw / 5.6, vh / 8);
    const buf = renderer.getDrawingBufferSize(new THREE.Vector2()); post.size(buf.x, buf.y); pu.px.value = buf.y / 2 / tan;
  };

  /** 画面の四角の真ん中を、奥行き z の場所に直す。四角が無い時は fallback */
  const at = (r, z, fallback) => { if (!r) return fallback; const k = (dist - z) / dist; return V(((r.left + r.width / 2) / W - .5) * vw * k, (.5 - (r.top + r.height / 2) / H) * vh * k, z); };
  const from0 = host?.fx3dHandCards ? [0, 1].flatMap(p => { const list = host.fx3dHandCards(p); return codes.slice(p * 2, p * 2 + 2).map(c => list.find(x => x.code === c)?.rect || null); }) : [];
  const mist = fog3d(scene, { color: [.07, .09, .15] });
  const pops = CUT.map(() => burst(scene, { color: 0xd8e4ff, emissive: 0x1a2448 }));
  const draw = t => {
    const clock = performance.now() / 1000, fade = 1 - io(seg(t, END, END + FADE));
    const hit = CUT.reduce((m, at) => Math.max(m, t >= at ? 1 - seg(t, at, at + 220) : 0), 0);
    const shake = CUT.reduce((m, at) => m + (t >= at && t < at + 260 ? Math.sin((t - at) / 17) * (1 - (t - at) / 260) : 0), 0);
    camera.position.set(shake * .05, shake * .03, dist);
    bu.time.value = clock; bu.dim.value = io(seg(t, 0, 500)) * fade; bu.flash.value = hit * hit * .1;

    cards.forEach(({ side, x, parts, i }) => {
      const cut = CUT[side < 0 ? 0 : 1], start = 300 + i * 130, e = out(seg(t, start, start + 560)), y = side * ROW;
      const after = seg(t, cut + 40, cut + 420), fall = inn(seg(t, cut + 620, cut + 1150));
      parts.forEach(({ g, face, rim, top }) => {
        const d = top ? 1 : -1;
        g.visible = t >= start && fall < 1;
        // 手札の位置から回りながら前へ → 切られると太刀筋に沿ってずれ、墓地（右）へ落ちる
        const h0 = at(from0[i], 1.1, V(x * 2.2, side * (vh / 2 + .5), 1.1));
        const bx = lerp(h0.x, x, e), by = lerp(h0.y, y, e) + Math.sin(clock * 1.7 + i) * .012 * (1 - after);
        const sx = d * .055 * out(after), sy = d * .1 * out(after) + (d < 0 ? -.12 * after * after : 0);
        const gy = at(side < 0 ? spots.gy0 : spots.gy1, .1, V(vw / 2 + .3, side * .35, .1));
        g.position.set(lerp(bx + sx, gy.x, fall), lerp(by + sy, gy.y, fall), lerp(lerp(1.1, .1, e) + d * .12 * out(after), gy.z, fall));
        g.rotation.set((1 - e) * -side * 1.6 + d * .5 * out(after) + fall * d * 2.4, (1 - e) * (i % 2 ? 1.8 : -1.8) + fall * 2, (i % 2 ? -.05 : .05) + d * .12 * out(after) + fall * d * 1.8);
        g.scale.setScalar(1 - fall * .7);
        face.material.opacity = 1 - seg(fall, .7, 1);
        face.material.color.setScalar(t >= cut ? lerp(1, .6, seg(t, cut + 100, cut + 600)) : 1);
        rim.material.opacity = t >= cut ? (1 - seg(t, cut + 150, cut + 800)) : 0;
      });
    });

    // 刀：下の列の左に構える → 右へ斬り抜ける → 返す刀で上の列を右から左へ
    const k = sword.g, a = Math.atan(TILT);
    const raise = out(seg(t, 700, 1050)), s1 = io(seg(t, CUT[0] - 90, CUT[0] + 90)), turn = io(seg(t, CUT[0] + 140, CUT[1] - 120)), s2 = io(seg(t, CUT[1] - 90, CUT[1] + 90)), leave = seg(t, CUT[1] + 250, CUT[1] + 650);
    const X0 = -vw / 2 + .52, X1 = vw / 2 - .15;
    if (t < CUT[0] + 140) { k.position.set(lerp(X0 - .9, X0, raise) + (X1 - X0) * s1, -ROW + TILT * lerp(X0, X1, s1) + .05, .35); k.rotation.set(0, lerp(-.5, .15, s1), a + .22 * (1 - s1) - .1 * s1); }
    else { k.position.set(lerp(X1, X1, turn) - (X1 - X0) * s2, lerp(-ROW + TILT * X1, ROW + TILT * X1, turn) - TILT * (X1 - X0) * s2 + .05 + leave * .5, .35 + Math.sin(turn * Math.PI) * .4); k.rotation.set(turn * Math.PI, lerp(.15, Math.PI - .15, turn), lerp(a - .1, -a - .1, turn)); }
    const ka = raise * (1 - leave);
    k.visible = ka > 0; sword.mats.forEach(m => { m.opacity = ka; });

    slashes.forEach(({ g, core, halo }, n) => {
      const at = CUT[n], on = t >= at - 40 ? 1 - seg(t, at + 90, at + 430) : 0, grow = out(seg(t, at - 60, at + 70));
      g.visible = on > 0; g.position.set((n ? 1 : -1) * (1 - grow) * 1.2, (n ? ROW : -ROW), .4); g.rotation.z = a;
      g.scale.set(Math.max(.01, grow) * vw / 2.4, 1 - seg(t, at + 90, at + 430) * .7, 1);
      core.material.opacity = on; halo.material.opacity = on * .45;
    });

    // 2枚ずつ引く
    draws.forEach((m, i) => {
      const mine = i < 2, f = seg(t, DRAW + i * 140, DRAW + i * 140 + 520), e = io(f);
      m.visible = f > 0 && f < 1;
      const from = at(mine ? spots.deck0 : spots.deck1, .1, V(mine ? vw / 2 - .35 : -vw / 2 + .35, mine ? -.9 : .9, .1));
      const to = at(mine ? spots.hand0 : spots.hand1, .4, V(0, mine ? -vh / 2 + .15 : vh / 2 - .15, .4)); to.x += (i % 2 ? .22 : -.22);
      m.position.lerpVectors(from, to, e); m.position.z += Math.sin(e * Math.PI) * .5; m.position.x += Math.sin(e * Math.PI) * (mine ? -.25 : .25);
      m.rotation.set(0, e * Math.PI * 2, (i % 2 ? -1 : 1) * Math.sin(e * Math.PI) * .4); m.material.opacity = 1 - seg(f, .8, 1);
    });

    let n = 0;
    const put = (x, y, z, sz, rgb, al) => { if (n >= N) return; pos.set([x, y, z], n * 3); col.set([rgb[0] * al, rgb[1] * al, rgb[2] * al], n * 3); size[n++] = sz; };
    // 切った所の火花と、舞う紙片
    CUT.forEach((at, r) => {
      const f = seg(t, at, at + 650); if (f <= 0 || f >= 1) return;
      for (let i = r * 100; i < r * 100 + 100; i++) {
        const [a0, b, c, d] = SEEDS[i], x = (a0 - .5) * 1.4, e = out(f), dir = (r ? -1 : 1);
        put(x + dir * e * (.2 + b * .7), (r ? ROW : -ROW) + TILT * x + (c - .5) * e * 1.1 - f * f * .3, .3 + (d - .5) * e * .8, (.015 + d * .045) * (1 - f), i % 9 === 0 ? [2.2, .5, .5] : [1.2, 1.9, 2.8], 1 - f);
      }
    });
    for (let i = 200; i < 240; i++) { const [a0, b, c] = SEEDS[i], p = (clock * (.05 + c * .08) + b) % 1; put((a0 - .5) * vw, (p - .5) * vh, -.3 + c, .012 + c * .02, [.35, .5, .8], Math.sin(p * Math.PI) * bu.dim.value); }
    points.geometry.setDrawRange(0, n);
    for (const key of ['position', 'color', 'size']) pg.attributes[key].needsUpdate = true;
    mist.update(performance.now() / 1000, bu.dim.value);
    pops.forEach((pop, i) => pop(t - CUT[i], { x: 0, y: i ? ROW : -ROW }, camera));
    post.render(scene, camera);
  };
  solidify(renderer, scene);
  layout();
  draw(CUT[0] + 60); // 先に一度描いて、途中で引っかからないようにする
  run(t => { if (innerWidth !== W || innerHeight !== H) layout(); draw(t); }, END + FADE);
}
main().catch(fail);
