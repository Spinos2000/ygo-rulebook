// 墓地へ行く（除外はゲームから除外する）共通の演出。12-14 演出。
// 何度も流れて、ほかの演出とも重なる物なので「その札だけ」を動かす（先輩 12-14）：背景・画面の揺れ・暗くする・画面の歪みは入れない。卓の角度はそのまま（26度）。6素材の決まりの例外。
// 6場面：break＝破壊（サイクロンで壊される札と同じ：雷→割れて跳ねる→墓地へ）／release＝リリース・コスト（揺らめいて消える）／spent＝効果処理の後（燃え尽きて消える）
//        banish＝除外（札の縁が紫になり、ふちから中心へまだらに蝕まれて消える）／discard＝手札から捨てる（選んだ札が手札の場所でそのまま消えていく。墓地へは飛ばさない）／mill＝デッキから墓地へ（デッキが少し光り、札が卓の上を滑って墓地へ）
// 除外・捨てるは札だけが変わる（裂け目・炎・光の尾などは使わない。先輩 12-14）。墓地へ行く時の行き先は置き場の真ん中
// ctx：{ host: { fx3dView, fx3dCard, fx3dCardFull, fx3dBack, fx3dHide, fx3dOverlay(canvas) } | null, kind, cards: [{ uid, code, type:'monster'|'spell'|'trap', seat, zone?, rect?（手札の四角） }] }
// 盤の見た目は一切さわらない。描く面は1回の演出に1枚ずつ借りるので、ほかの演出と同時に流せる。音はまだ
import { THREE, environment, bloomPipeline } from './lab-3d.js';
import { geometry, dummyView, compileBit } from './lab-battle45.js?v=20261218010000';
import { softMotes } from './lab-soft.js';
import { shards as flakeKit, TONE } from './lab-cast.js?v=20261218010000';

const P = 900, CW = .9, CH = CW * 344 / 236, THICK = .065, STAG = 150;
export const DUR = { break: 2100, release: 1400, banish: 1800, spent: 1000, discard: 1300, mill: 1300 };

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const io = p => p < .5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
const out = p => 1 - (1 - p) ** 3;
const inn = p => p * p * p;
const lerp = (a, b, p) => a + (b - a) * p;
const bump = (t, a, b) => Math.sin(seg(t, a, b) * Math.PI);
const hash = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

/* 置き場が灯る色 */
const GLOW = { break: [.3, 1.5, 1.2], release: [1.6, 1.2, .5], mill: [.55, 1.15, 2], spell: [.35, 1.5, .85], trap: [1.5, .4, 1.1], monster: [1.5, 1, .4] };

/* 描く面は借りて返す（ほかの演出と同時でも、面を取り合わない） */
const pool = [];
function borrow() {
  if (pool.length) return pool.pop();
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: false });
  r.setClearColor(0x000000, 0); r.debug.checkShaderErrors = false;
  return { r, post: bloomPipeline(r), env: environment(r) };
}

const NOISE = `
  float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1.,0.)), f.x), mix(hash(i + vec2(0.,1.)), hash(i + vec2(1.,1.)), f.x), f.y); }
  float fbm(vec2 p){ return noise(p) * .55 + noise(p * 2.07 + 7.3) * .3 + noise(p * 4.13 - 3.1) * .15; }`;
const PLAIN = 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const mat = (uniforms, fragmentShader, more = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: PLAIN, fragmentShader, transparent: true, depthWrite: false, ...more });

/* ③ 札：厚みのある台と、揺らぎ・ねじれ・焼け・地面で切る、を持つ表と裏 */
function fxCard(face, back, frame) {
  const g = new THREE.Group();
  const w = CW * .984, h = CH * .989, r = CW * .068, x = -w / 2, y = -h / 2, round = new THREE.Shape();
  round.moveTo(x + r, y); round.lineTo(x + w - r, y); round.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); round.lineTo(x + w, y + h - r); round.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  round.lineTo(x + r, y + h); round.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); round.lineTo(x, y + r); round.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  const slab = new THREE.ExtrudeGeometry(round, { depth: THICK, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -THICK / 2);
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0xd9c38c, metalness: .85, roughness: .32, transparent: true });
  edgeMat.clippingPlanes = [frame.floor];
  const edge = new THREE.Mesh(slab, [new THREE.MeshBasicMaterial({ visible: false }), edgeMat]); // 表裏の面は下の絵が持つ（台は縁だけ）
  const geo = new THREE.PlaneGeometry(CW, CH, 24, 36);
  const u = { time: { value: 0 }, wave: { value: 0 }, twist: { value: 0 }, diss: { value: 0 }, mode: { value: 0 }, gray: { value: 0 }, crumple: { value: 0 }, dark: { value: 0 }, ghost: { value: 0 }, rim: { value: 0 }, rimC: { value: new THREE.Color(.7, .3, 1) }, alpha: { value: 1 }, glow: { value: 0 }, ember: { value: new THREE.Color(1, .7, .3) }, cut: { value: -99 }, o0: frame.o0, nz: frame.nz };
  const side = map => {
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ...u, map: { value: map } }, transparent: true,
      vertexShader: `uniform float time, wave, twist, crumple; uniform vec3 o0, nz; varying vec2 v; varying float tz;
        void main(){
          v = uv; vec3 p = position; float up = uv.y;
          p.x += (sin(p.y * 9. + time * 11.) * .085 + sin(p.y * 23. - time * 17.) * .028) * wave * (.45 + up);   // 陽炎のように横へ揺らぐ
          p.z += sin(p.y * 7. - time * 8. + p.x * 5.) * .09 * wave;
          p.y *= 1. + wave * .07 + twist * .75;                                                            // 引き延ばされる
          p.x *= 1. - twist * .55;
          float an = twist * (up - .5) * 7.5, c = cos(an), s = sin(an); p.xz = mat2(c, s, -s, c) * p.xz;    // ねじれる
          p.z += crumple * (sin(p.x * 17. + p.y * 5.) * .11 + sin(p.y * 23. - p.x * 11.) * .07);              // 紙のようにくしゃっと
          p.x *= 1. - crumple * (.28 + .2 * sin(p.y * 13.));
          p.y *= 1. - crumple * (.22 + .12 * sin(p.x * 19.));
          vec4 wp = modelMatrix * vec4(p, 1.); tz = dot(wp.xyz - o0, nz);
          gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `uniform sampler2D map; uniform float diss, mode, gray, alpha, glow, cut, wave, time, crumple, dark, ghost, rim; uniform vec3 ember, rimC; varying vec2 v; varying float tz; ${NOISE}
        void main(){
          if (tz < cut) discard;
          vec2 d = max(abs(v - .5) * vec2(1., 1.4576) - (vec2(.5, .7288) - .068), 0.); if (length(d) > .068) discard;
          float n = fbm(v * vec2(5., 7.) + 3.1), edge = .5 - max(abs(v.x - .5), abs(v.y - .5)), k = mode < .5 ? n * .75 + edge * .9 : mode < 1.5 ? v.y * .72 + n * .42 : mode < 2.5 ? edge * 1.25 + fbm(v * vec2(9., 13.) - 2.) * .75 - .12 : (1. - v.y) * .7 + n * .45;   // 0＝縁から焼ける／1＝下からほどける／2＝縁から中心へ蝕まれる／3＝上から消える
          float th = diss * 1.22 - .04; if (diss > 0. && k < th) discard;
          vec2 off = vec2(sin(v.y * 40. + time * 20.), 0.) * .012 * wave;
          vec4 t = texture2D(map, v + off); if (t.a < .02) discard;
          vec3 col = t.rgb;
          col = mix(col, vec3(dot(col, vec3(.3, .59, .11))) * .62, gray);
          float hot = diss > 0. ? 1. - smoothstep(0., mode > 1.5 && mode < 2.5 ? .05 : .1, k - th) : 0.;
          if (mode > 1.5 && mode < 2.5 && diss > 0.) col = mix(col, vec3(.34, .02, .6), (1. - smoothstep(.02, .3, k - th)) * .9);   // 蝕む紫が先に広がる
          col = mix(col, ember * 1.9, hot) + ember * glow * .35;
          if (mode > .5 && mode < 1.5) col += ember * wave * (.18 + .22 * pow(max(0., sin(v.y * 26. - time * 14.)), 6.));   // 走る光の筋
          col *= 1. - dark * .78;
          col *= 1. + crumple * (sin(v.x * 17. + v.y * 9.) * .35 + sin(v.y * 29. - v.x * 13.) * .25);      // しわの明暗
          col = mix(col, vec3(.35, .62, 1.) * (.25 + dot(col, vec3(.3, .59, .11)) * 1.3), ghost);
          float e = max(abs(v.x - .5) * 2., abs(v.y - .5) * 2.);
          col += rimC * smoothstep(.8, 1., e) * rim * 2.;
          gl_FragColor = vec4(col, t.a * alpha * (1. - ghost * .5 * (1. - smoothstep(.75, 1., e)))); }` }));
    return m;
  };
  const f = side(face); f.position.z = THICK / 2 + .002;
  const b = side(back); b.rotation.y = Math.PI; b.position.z = -THICK / 2 - .002;
  g.add(edge, f, b);
  return { g, u, edge(a) { edgeMat.opacity = a; edge.visible = a > .02; }, cut(z) { u.cut.value = z; }, setFloor(z) { frame.set(z); } };
}

/* 煙・土ぼこり・黒いもや：ちぎれた雑音の形の薄いかたまりが何枚も重なる（丸い粒の寄せ集めにしない） */
function smoke(scene, N, order = 3.2) {
  const geo = new THREE.PlaneGeometry(1, 1), al = new THREE.InstancedBufferAttribute(new Float32Array(N), 1), sd = new THREE.InstancedBufferAttribute(Float32Array.from({ length: N }, (_, i) => hash(i + 77) * 40), 1);
  geo.setAttribute('al', al); geo.setAttribute('sd', sd);
  const mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
    vertexShader: 'attribute float al, sd; varying float a, s; varying vec2 v; varying vec3 c; void main(){ a = al; s = sd; v = uv; c = instanceColor; vec4 mv = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.); mv.xy += position.xy * length(instanceMatrix[0].xyz) * length(modelViewMatrix[0].xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `varying float a, s; varying vec2 v; varying vec3 c; ${NOISE}
      void main(){ vec2 p = (v - .5) * 2.; float n = fbm(v * 3.2 + s), m = fbm(v * 7. - s);
        float body = smoothstep(.95, .1, length(p) + (n - .5) * 1.5) * smoothstep(1., .72, length(p)) * (.45 + m * 1.1);
        gl_FragColor = vec4(c * (.7 + n * .7 + p.y * .18), a * body); }` }), N);
  mesh.frustumCulled = false; mesh.renderOrder = order; mesh.count = 0;
  const o = new THREE.Object3D(), col = new THREE.Color(); let n = 0; mesh.setColorAt(0, col); scene.add(mesh);
  return {
    begin() { n = 0; },
    put(x, y, z, s, rgb, a) { if (n >= N || a <= .004) return; o.position.set(x, y, z); o.scale.setScalar(s); o.updateMatrix(); mesh.setMatrixAt(n, o.matrix); al.array[n] = Math.min(1, a); mesh.setColorAt(n++, col.setRGB(...rgb)); },
    end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; al.needsUpdate = true; mesh.visible = n > 0; },
  };
}

/* 墓地／除外の置き場が小さく灯る：札の形のふちの光（置き場の上だけ） */
function pileGlow(rgb, w) {
  const u = { k: { value: 0 }, rgb: { value: new THREE.Vector3(...rgb) } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.7, w * 2.1), mat(u, `varying vec2 v; uniform float k; uniform vec3 rgb;
    void main(){ vec2 p = (v - .5) * vec2(1.7, 2.1); vec2 b = abs(p) - vec2(.42, .62); float d = length(max(b, 0.)) + min(max(b.x, b.y), 0.) - .06;
      float line = exp(-abs(d) * 22.), inside = d < 0. ? .22 * (1. + d) : 0.;
      gl_FragColor = vec4(rgb, k * clamp(line + inside, 0., 1.)); }`, { depthTest: false }));
  m.renderOrder = -2;
  return { m, set(k) { u.k.value = k; m.visible = k > .004; } };
}

/* 光の柱（リリース）：中が透ける筒に、縦の光の筋が昇る */
function pillar() {
  const u = { k: { value: 0 }, t: { value: 0 } };
  const make = (r, gain) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r * .8, r, 2, 40, 1, true), new THREE.ShaderMaterial({ uniforms: { ...u, gain: { value: gain } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 v; varying float f; void main(){ v = uv; vec4 mv = modelViewMatrix * vec4(position, 1.); f = abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }',
      fragmentShader: `varying vec2 v; varying float f; uniform float k, t, gain; ${NOISE}
        void main(){ float ray = fbm(vec2(v.x * 26., v.y * 2.2 - t * 3.4)); float fade = smoothstep(0., .12, v.y) * (1. - smoothstep(.45, 1., v.y));
          gl_FragColor = vec4(mix(vec3(1., .72, .28), vec3(1.3, 1.2, .9), ray), k * gain * fade * pow(f, 1.6) * (.25 + ray * ray * 1.5)); }` }));
    m.rotation.x = Math.PI / 2; m.position.z = 1; return m;
  };
  const g = new THREE.Group(); g.add(make(.5, .42), make(.28, .55));
  return { g, set(k, t) { u.k.value = k; u.t.value = t; g.visible = k > .004; } };
}

/* 金の光の帯（リリース）：札のまわりをらせんに昇る立体の管 */
function band(turn, radius) {
  const pts = Array.from({ length: 60 }, (_, i) => { const p = i / 59, a = turn + p * 8.6, r = radius * (1 - p * .35); return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, p * 2.2); });
  const u = { head: { value: 0 }, k: { value: 0 } };
  const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 150, .028, 8, false), mat(u, `varying vec2 v; uniform float head, k;
    void main(){ float tail = smoothstep(head - .55, head, v.x) * step(v.x, head); gl_FragColor = vec4(mix(vec3(1., .62, .18), vec3(1.8, 1.55, 1.), tail * tail), k * tail); }`, { blending: THREE.AdditiveBlending }));
  return { m, set(head, k) { u.head.value = head; u.k.value = k; m.visible = k > .004; } };
}

/* 破壊：サイクロンで壊される札と同じ、18枚の厚みのある破片（lab-cyclone45.js と同じ割り方） */
const CR = CH / CW;
function shardShapes() {
  const pts = [];
  for (let j = 0; j <= 3; j++) for (let i = 0; i <= 3; i++) { const k = j * 7 + i; pts.push([i / 3 - .5 + (i > 0 && i < 3 ? (hash(k + 3) - .5) * .17 : 0), (j / 3 - .5) * CR + (j > 0 && j < 3 ? (hash(k + 31) - .5) * .17 : 0)]); }
  const P = (i, j) => pts[j * 4 + i], list = [];
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; if ((i + j) % 2) list.push([q[0], q[1], q[2]], [q[0], q[2], q[3]]); else list.push([q[0], q[1], q[3]], [q[1], q[2], q[3]]); }
  return list;
}
function prism(poly, t) {
  const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
  const pos = [], uv = [], g = new THREE.BufferGeometry(), v = (p, z, u, w) => { pos.push(p[0] - cx, p[1] - cy, z); uv.push(u, w); };
  let start = 0; const group = m => { const n = pos.length / 3; g.addGroup(start, n - start, m); start = n; };
  for (let i = 1; i < poly.length - 1; i++) for (const p of [poly[0], poly[i], poly[i + 1]]) v(p, t / 2, p[0] + .5, p[1] / CR + .5); group(0);
  for (let i = 1; i < poly.length - 1; i++) for (const p of [poly[0], poly[i + 1], poly[i]]) v(p, -t / 2, .5 - p[0], p[1] / CR + .5); group(1);
  for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; for (const [p, z] of [[a, t / 2], [a, -t / 2], [b, -t / 2], [a, t / 2], [b, -t / 2], [b, t / 2]]) v(p, z, 0, 0); } group(2);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  return { geo: g, cx, cy };
}
function broken(scene, face, back) {
  const top = new THREE.MeshBasicMaterial({ map: face, transparent: true }), under = new THREE.MeshBasicMaterial({ map: back, transparent: true });
  const edge = new THREE.MeshStandardMaterial({ color: 0xcdbb92, roughness: .5, emissive: 0x2affd0, emissiveIntensity: 0 });
  const list = shardShapes().map(poly => { const p = prism(poly, .03), m = new THREE.Mesh(p.geo, [top, under, edge]); m.renderOrder = 3.5; m.visible = false; scene.add(m); return { m, cx: p.cx, cy: p.cy }; });
  return { list, edge, top, under };
}
/* 破片の跳ね：上へ飛んで落ち、2回まで小さく跳ねる（札の幅＝1） */
function hop(up, t) {
  let v = up, left = t;
  for (let n = 0; n < 3; n++) { const air = 2 * v / 19; if (left <= air) return left * v - 9.5 * left * left; left -= air; v *= .34; }
  return 0;
}

/* 雷：空から札へ落ちる、枝分かれした白青緑の折れ線（サイクロンと同じ一発） */
function strike(seed) {
  const SEG = 14, N = 4, pos = new Float32Array(N * SEG * 18), side = new Float32Array(N * SEG * 6), geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('side', new THREE.BufferAttribute(side, 1));
  for (let i = 0; i < side.length; i++) side[i] = [1, -1, 1, 1, -1, -1][i % 6];
  const u = { k: { value: 0 } };
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float side; varying float s; void main(){ s = side; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying float s; uniform float k; void main(){ float d = abs(s); float core = exp(-d * d * 14.), halo = exp(-d * d * 2.6); gl_FragColor = vec4(vec3(2.4, 2.7, 2.6) * core + vec3(.1, 1.3, 1.05) * halo, k * max(core, halo * .6)); }' }));
  mesh.frustumCulled = false; mesh.renderOrder = 3.8; mesh.visible = false;
  return { m: mesh, set(t, front, k) {
    u.k.value = k; mesh.visible = k > .01; if (!mesh.visible) return;
    const tick = Math.floor(t / 70) + seed; let v = 0;
    const main = q => [(1 - q) * .9 + (hash(q * 97 + tick) - .5) * .42 * Math.sin(q * Math.PI), (1 - q) * 1.6 + (hash(q * 53 + tick) - .5) * .3 * Math.sin(q * Math.PI), (1 - q) * 3];
    for (let b = 0; b < N; b++) {
      const from = b ? .2 + b * .17 : 0, to = b ? from + .24 : front, o = main(from), dir = b % 2 ? 1 : -1;
      const pts = Array.from({ length: SEG + 1 }, (_, i) => { const q = i / SEG; if (!b) return main(q * front); const w = Math.sin(q * Math.PI); return [o[0] + dir * q * .7 + (hash(b * 101 + i * 7 + tick) - .5) * .22 * w, o[1] - q * .45 + (hash(b * 103 + i * 11 + tick) - .5) * .22 * w, o[2] - q * .9]; });
      for (let i = 0; i < SEG; i++) {
        const [ax, ay, az] = pts[i], [bx, by, bz] = pts[i + 1], wid = to > front ? 0 : (b ? .045 * (1 - i / SEG) + .006 : .085), d = Math.hypot(bx - ax, by - ay, bz - az) || 1, nx = wid, ny = -(bx - ax) / d * wid * .4;
        for (const p of [[ax + nx, ay + ny, az], [ax - nx, ay - ny, az], [bx + nx, by + ny, bz], [bx + nx, by + ny, bz], [ax - nx, ay - ny, az], [bx - nx, by - ny, bz]]) { pos[v++] = p[0]; pos[v++] = p[1]; pos[v++] = p[2]; }
      }
    }
    geo.attributes.position.needsUpdate = true;
  } };
}

export function build(ctx) {
  const kind = ctx.kind, host = ctx.host || null;
  for (const a of host?.fx3dRoot?.()?.querySelector('#board')?.getAnimations?.() || []) { try { a.finish(); } catch { /* 終わりの無い動きはそのまま */ } } // 傾きの途中で測ると置き場がずれる
  const view = host ? host.fx3dView() : dummyView(), G = geometry(view), high = borrow(), env = high.env;
  const W = innerWidth, H = innerHeight, deg = G.deg;
  const K = Math.min(G.board.width / 5.8, G.board.height / 7.6);
  const at = r => ({ x: (r.left + r.width / 2 - view.cx) / K, y: -(r.top + r.height / 2 - view.cy) / K, w: r.width / K, h: r.height / K });

  const camera = new THREE.PerspectiveCamera(2 * Math.atan(H / 2 / P) * 180 / Math.PI, W / H, .1, 200);
  camera.position.set(-(view.cx - W / 2) / K, (view.cy - H / 2) / K, P / K);
  camera.zoom = G.k;
  camera.setViewOffset(W, H, -(view.cx - W / 2) * (1 - G.k), -((view.cy - H / 2) * (1 - G.k) + G.up), W, H);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();

  const highScene = new THREE.Scene(), highW = new THREE.Group();
  highW.rotation.x = -deg; highScene.add(highW); highScene.environment = env;
  highScene.add(new THREE.AmbientLight(0xffffff, .55));
  const sun = new THREE.DirectionalLight(0xfff2da, 1.6); sun.position.set(-2.5, 3, 6); highScene.add(sun);
  const lamp = new THREE.PointLight(0xffffff, 0, 9, 1.4); highW.add(lamp);
  highW.updateMatrixWorld(true);
  high.r.localClippingEnabled = true;

  const ray = new THREE.Raycaster(), inv = new THREE.Matrix4().copy(highW.matrixWorld).invert(), v3 = new THREE.Vector3();
  const onTable = (X, Y, z) => { ray.setFromCamera({ x: X / W * 2 - 1, y: 1 - Y / H * 2 }, camera); const r = ray.ray.clone().applyMatrix4(inv); return r.at((z - r.origin.z) / r.direction.z, new THREE.Vector3()); };
  const screen = p => { v3.copy(p).applyMatrix4(highW.matrixWorld).project(camera); return [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H]; };
  const unit = p => { const a = screen(p), b = screen(new THREE.Vector3(p.x + 1, p.y, p.z)); return Math.hypot(b[0] - a[0], b[1] - a[1]); };

  /* 地面の下を切る面（世界の座標） */
  const nz = new THREE.Vector3(0, 0, 1).applyQuaternion(highW.getWorldQuaternion(new THREE.Quaternion()));
  const o0 = new THREE.Vector3().setFromMatrixPosition(highW.matrixWorld);
  const floor = new THREE.Plane(nz.clone(), -nz.dot(o0) + .03);

  /* 置き場（墓地・除外）の真ん中。画面の端で半分切れていても、そのまま札の行き先にする */
  const spot = (key, fallback) => { const s = at(G.flat(view.piles[key] || view.piles[fallback])); return { x: s.x, y: s.y, w: Math.min(s.w, s.h) }; };

  const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const backCanvas = host ? host.fx3dBack() : blank('#6b3a14'), back = tex(backCanvas);
  const list = ctx.cards?.length ? ctx.cards : [{ uid: 0, code: null, type: kind === 'spent' ? 'trap' : 'monster', seat: 0 }];
  const END = DUR[kind] + (list.length - 1) * STAG;

  const motes = softMotes(highW, 700, { order: 3.6 }), puffs = smoke(highW, 260);
  const flakes = flakeKit(150, list[0].type === 'spell' ? TONE.spell : list[0].type === 'trap' ? TONE.trap : { flakeA: [1.2, .8, .25], flakeB: [1.9, 1.7, 1.2] });
  highW.add(flakes.mesh);

  /* 札ごとの出発点・行き先・小道具 */
  const items = list.map((c, i) => {
    const seat = c.seat ?? 0, fromHand = kind === 'discard', fromDeck = kind === 'mill';
    const seen = view.cards[c.uid];
    const faceCanvas = host && c.code ? (fromHand && host.fx3dCardFull?.(c.code)) || host.fx3dCard(c.code) : blank('#3f7d9e');
    const gy = spot(`${seat}:gy`, '0:gy'), ban = spot(`${seat}:banished`, `${seat}:gy`);
    let A, s0;
    if (fromHand) {
      const r = c.rect || view.hand0 || view.cards[c.uid]?.rect || { left: W / 2 - 27, top: H - 90, width: 54, height: 78 };
      A = onTable(r.left + r.width / 2, r.top + r.height / 2, .6); s0 = r.width / (CW * unit(A));
    } else if (fromDeck) {
      const d = at(G.flat(view.piles[`${seat}:deck`] || view.piles['0:deck'])); A = new THREE.Vector3(d.x, d.y, .08); s0 = Math.min(d.w, d.h) * .9 / CW;
    } else {
      const zr = c.zone && view.zones[c.zone] ? view.zones[c.zone] : view.zones[`${seat}:mz:2`] || view.zones['0:mz:2'], slot = at(G.flat(zr));
      A = new THREE.Vector3(slot.x, slot.y, THICK / 2 + .006); s0 = (seen?.zone && seen.rect ? Math.min(at(G.flat(seen.rect)).w, slot.w * .95) : slot.w * .86) / CW;
    }
    const o = { ...c, i, seat, delay: i * STAG, A, s0, gy, ban, face: tex(faceCanvas) };
    const card = o.card = fxCard(o.face, back, { o0: { value: o0 }, nz: { value: nz }, floor, set() {} }); highW.add(card.g);
    if (kind === 'break' || kind === 'release' || kind === 'spent') { o.pile = pileGlow(GLOW[kind] || GLOW[c.type] || GLOW.monster, gy.w); o.pile.m.position.set(gy.x, gy.y, .02); highW.add(o.pile.m); }
    if (kind === 'mill') { const dk = at(G.flat(view.piles[`${seat}:deck`] || view.piles['0:deck'])); o.pile = pileGlow(GLOW.mill, Math.min(dk.w, dk.h)); o.pile.m.position.set(dk.x, dk.y, .02); highW.add(o.pile.m); }
    if (kind === 'break') { o.broken = broken(highW, o.face, back); o.bolt = strike(i * 31 + 5); o.bolt.m.position.set(A.x, A.y, .1); highW.add(o.bolt.m); }
    if (kind === 'release') {
      o.pillar = pillar(); highW.add(o.pillar.g);
      o.bands = [band(0, s0 * .66), band(Math.PI, s0 * .66)]; for (const b of o.bands) highW.add(b.m);
    }
    return o;
  });
  const rgbAt = (a, b, p) => [lerp(a[0], b[0], p), lerp(a[1], b[1], p), lerp(a[2], b[2], p)];
  const set = (card, p, s, rx, ry, rz) => { card.g.position.copy(p); card.g.scale.setScalar(s); card.g.rotation.set(rx, ry, rz); };
  const P0 = new THREE.Vector3(), P1 = new THREE.Vector3();

  /* ---------- 場面ごとの1枚の動き（τ＝その札の時刻） ---------- */
  const SCENE = {
    break(o, t, clock) {
      const STRIKE = 240, IMPACT = 290, GO = IMPACT + 800, c = o.card, s = CW * o.s0, hit = (t - IMPACT) / 1000;
      const lift = out(seg(t, 0, 220)), jit = seg(t, 100, IMPACT) * (t < IMPACT ? 1 : 0);
      P0.copy(o.A); P0.z += .2 * lift; P0.x += Math.sin(t / 13) * .025 * jit; P0.y += Math.cos(t / 11) * .02 * jit;
      set(c, P0, o.s0 * (1 + .08 * lift), 0, 0, 0);
      c.g.visible = t < IMPACT; c.u.glow.value = seg(t, 100, IMPACT) * .9; c.u.ember.value.setRGB(.25, 1, .85);
      // 雷：約0.05秒で届き、またたいて残る
      const after = t - IMPACT, core = after < 70 ? 1 : after < 100 ? .3 : after < 140 ? .8 : .8 * Math.exp(-(after - 140) / 70);
      o.bolt.set(t, seg(t, STRIKE, IMPACT), t < STRIKE || after > 520 ? 0 : t < IMPACT ? 1 : core);
      const flash = after >= 0 ? Math.exp(-after / 110) : 0;
      if (flash > .02) { motes.put(o.A.x, o.A.y, .4, s * (1.1 + out(seg(t, IMPACT, IMPACT + 300)) * 1.6), [.5, 1.9, 1.6], flash * .8);
        for (let n = 0; n < 26; n++) { const a = hash(n + 101) * 6.283, el = hash(n + 102) * 1.35, r = (.3 + hash(n + 103) * .7) * s * (.5 + .9 * out(seg(t, IMPACT, IMPACT + 200))); motes.put(o.A.x + Math.cos(a) * Math.cos(el) * r, o.A.y + Math.sin(a) * Math.cos(el) * r, .1 + Math.sin(el) * r, .03 + hash(n + 105) * .07, n % 3 ? [1, 2.2, 2] : [2.4, 2.4, 2.4], flash); } }
      // 焦げ跡と黒緑の煙
      if (after >= 0) puffs.put(o.A.x, o.A.y, .03, s * 1.5, [0, .004, .004], .75 * (1 - seg(t, GO, GO + 600)));
      for (let n = 0; n < 24 && hit >= 0 && hit < 1.3; n++) { const a = hash(n + 91) * 6.283, k = hit / 1.3, r = out(k) * (.2 + hash(n + 92) * 1.1) * s; puffs.put(o.A.x + Math.cos(a) * r, o.A.y + Math.sin(a) * r * .85, .1 + hash(n + 94) * .55 * out(k), s * (.25 + hash(n + 93) * .3 + k * .5), n % 3 ? [.02, .1, .1] : [.08, .34, .3], (1 - k) * (1 - k) * .7 * seg(k, 0, .05)); }
      // 当たった瞬間の火花
      for (let n = 0; n < 90 && hit >= 0 && hit < .9; n++) { const a = hash(n + 81) * 6.283, sp = (1.2 + hash(n + 82) * 3.8) * s, e = 1 - Math.exp(-hit * 4.5), z = Math.max(.05, (.4 + hash(n + 83) * 4.2) * hit * s - 5 * hit * hit * s), r = .26 * s + sp * e * .5;
        motes.put(o.A.x + Math.cos(a) * r, o.A.y + Math.sin(a) * r, z, (.02 + hash(n + 84) * .05) * (1 - hit / .9), n % 6 === 0 ? [2.4, 2.4, 2.4] : [.8, 2.1, 1.9], 1 - hit / .9); }
      // 破片：跳ねてから、光の筋を引いて持ち主の墓地の真ん中へ
      const br = o.broken, sinceGo = t - GO;
      br.edge.emissiveIntensity = after >= 0 ? Math.exp(-after / 420) * 2 : 0;
      br.list.forEach((sh, k) => {
        const k2 = io(seg(sinceGo, k * 14, k * 14 + 620));
        sh.m.visible = after >= 0 && k2 < 1; if (!sh.m.visible) return;
        const d = Math.hypot(sh.cx, sh.cy / CR) + .12, push = (1.8 + hash(k + 61) * 3) * .8, run = Math.min(hit, .8), slide = (1 - Math.exp(-run * 3.2)) / 3.2;
        const vx = sh.cx / d * push + (hash(k + 62) - .5) * 1.4, vy = sh.cy / d * push * .8 + (hash(k + 64) - .5) * 1.6 - .5;
        const x = o.A.x + (sh.cx + vx * slide) * s, y = o.A.y + (sh.cy + vy * slide) * s, up = (3.4 + hash(k + 63) * 5.2 * (1.2 - d)) * .8, z = .05 + Math.max(0, hop(up, run)) * s;
        const tumble = Math.min(run, 2 * up / 19 * 1.4), flat = seg(run, .45, .75); // 落ち着く頃には寝かせる
        sh.m.position.set(lerp(x, o.gy.x, k2), lerp(y, o.gy.y, k2), lerp(z, .08, k2) + Math.sin(k2 * Math.PI) * (.9 + hash(k + 71) * .7));
        sh.m.rotation.set((hash(k + 65) - .5) * 22 * tumble * (1 - flat) + k2 * (5 + hash(k + 72) * 6), (hash(k + 66) - .5) * 18 * tumble * (1 - flat) + k2 * (4 + hash(k + 73) * 5), (hash(k + 67) - .5) * 11 * tumble);
        sh.m.scale.setScalar(s * (1 - .72 * k2));
        if (k2 > 0) for (let q = 1; q < 4; q++) { const b = Math.max(0, k2 - q * .05); motes.put(lerp(x, o.gy.x, b), lerp(y, o.gy.y, b), lerp(z, .08, b) + Math.sin(b * Math.PI) * (.9 + hash(k + 71) * .7), .09 - q * .018, q === 1 ? [.9, 2.1, 1.9] : [.1, 1.3, 1], (1 - q / 4) * Math.sin(k2 * Math.PI)); }
      });
      o.pile.set(bump(t, GO + 520, GO + 1010));
      lamp.color.setRGB(.3, 1, .85); lamp.position.set(o.A.x, o.A.y, 1); lamp.intensity = 9 * flash;
    },
    release(o, t, clock) {
      const c = o.card, up = out(seg(t, 0, 420)), w = io(seg(t, 180, 620)), gone = io(seg(t, 470, 1130));
      P0.copy(o.A); P0.z += .6 * up + .35 * gone;
      set(c, P0, o.s0 * (1 + .14 * up), 0, 0, 0);
      c.u.wave.value = w; c.u.time.value = clock; c.u.mode.value = 1; c.u.diss.value = gone; c.u.ember.value.setRGB(1, .82, .4); c.u.glow.value = w * .5;
      c.u.alpha.value = (1 - w * (.3 + .22 * Math.sin(t / 42) * Math.sin(t / 97))) * (1 - seg(t, 1000, 1130)); // 揺らめく
      c.edge((1 - w) * c.u.alpha.value); c.g.visible = t < 1140;
      o.pillar.g.position.set(o.A.x, o.A.y, 0); o.pillar.set(io(seg(t, 150, 480)) * (1 - io(seg(t, 1050, 1350))), clock);
      o.bands.forEach((b, i) => { b.m.position.set(o.A.x, o.A.y, .1); b.m.rotation.z = clock * (i ? 1.5 : 1.8); b.set(seg(t, 200 + i * 120, 1150 + i * 80) * 1.55, 1 - seg(t, 1050, 1300)); });
      for (let n = 0; n < 130; n++) { // ほどけた札の光が天へ
        const born = 400 + hash(n) * 650, q = (t - born) / (500 + hash(n + 1) * 450); if (q <= 0 || q >= 1) continue;
        const x = o.A.x + (hash(n + 2) - .5) * CW * o.s0 + Math.sin(q * 5 + n) * .12 * q, y = o.A.y + (hash(n + 3) - .5) * CH * o.s0 * .8;
        motes.put(x, y, P0.z + q * q * (1.2 + hash(n + 4) * 2), .025 + hash(n + 5) ** 2 * .1, n % 3 ? [2.2, 1.7, .7] : [2, 2, 1.7], Math.sin(q * Math.PI));
      }
      for (let n = 0; n < 34; n++) { // 墓地に静かに降り積もる
        const q = (t - 850 - hash(n + 200) * 220) / 420; if (q <= 0 || q >= 1) continue;
        motes.put(o.gy.x + (hash(n + 201) - .5) * o.gy.w * 1.1, o.gy.y + (hash(n + 202) - .5) * o.gy.w * 1.3, lerp(1.4, .05, q), .03 + hash(n + 203) * .07, [2.1, 1.7, .8], Math.sin(q * Math.PI));
      }
      o.pile.set(bump(t, 950, 1400));
      lamp.color.setRGB(1, .8, .4); lamp.position.set(o.A.x, o.A.y, 1.6); lamp.intensity = 6 * bump(t, 100, 1350);
    },
    banish(o, t, clock) {
      const c = o.card, up = out(seg(t, 0, 320)), eat = seg(t, 380, 1650);
      P0.copy(o.A); P0.z += .35 * up;
      set(c, P0, o.s0 * (1 + .08 * up), 0, 0, 0);
      c.u.rimC.value.setRGB(.55, .12, 1); c.u.rim.value = io(seg(t, 40, 380)) * (1 - seg(t, 700, 1100));   // まず縁が紫に
      c.u.mode.value = 2; c.u.diss.value = eat * eat * (3 - 2 * eat) * .98 + (eat >= 1 ? .1 : 0); c.u.ember.value.setRGB(.85, .3, 1.15); c.u.time.value = clock;
      c.u.gray.value = io(seg(t, 300, 1200)) * .5; c.u.dark.value = io(seg(t, 500, 1500)) * .3;
      c.edge(1 - seg(t, 380, 600)); c.g.visible = t < 1680;
      lamp.color.setRGB(.55, .2, 1); lamp.position.set(P0.x, P0.y, 1); lamp.intensity = 3 * bump(t, 100, 1600);
    },
    spent(o, t, clock) {
      const c = o.card, up = out(seg(t, 0, 260)), burn = io(seg(t, 260, 800));
      const col = o.type === 'spell' ? [.35, 1, .6] : o.type === 'trap' ? [1, .28, .75] : [1, .68, .25];
      P0.copy(o.A); P0.z += .26 * up + .1 * burn;
      set(c, P0, o.s0 * (1 + .06 * up), 0, 0, 0);
      c.u.gray.value = io(seg(t, 120, 430)) * .9; c.u.diss.value = burn; c.u.mode.value = 0; c.u.ember.value.setRGB(...col); c.u.time.value = clock;
      c.edge(1 - seg(t, 300, 600)); c.g.visible = t < 800;
      for (let n = 0; n < 70; n++) { // 灰と欠片が舞って、墓地へ流れる
        const born = 300 + hash(n) * 420, q = (t - born) / 440; if (q <= 0 || q >= 1) continue;
        const a = hash(n + 1) * 6.283, r = .5 - hash(n + 2) * .15 - burn * .2, x0 = o.A.x + Math.cos(a) * r * CW * o.s0, y0 = o.A.y + Math.sin(a) * r * CH * o.s0, e = io(seg(q, .25, 1));
        const x = lerp(x0, o.gy.x, e), y = lerp(y0, o.gy.y, e), z = .3 + Math.sin(q * Math.PI) * (.35 + hash(n + 3) * .5) * (1 - e * .4);
        if (n % 2) puffs.put(x, y, z, .12 + hash(n + 4) * .2, [.34, .32, .33], Math.sin(q * Math.PI) * .6);
        motes.put(x + (hash(n + 5) - .5) * .12, y, z + .03, .02 + hash(n + 6) ** 2 * .07, rgbAt(col, [1.8, 1.8, 1.8], hash(n + 7) * .5).map(v => v * 1.6), Math.sin(q * Math.PI));
      }
      o.pile.set(bump(t, 700, 1000));
      lamp.color.setRGB(...col); lamp.position.set(o.A.x, o.A.y, .8); lamp.intensity = 3.5 * bump(t, 150, 950);
    },
    discard(o, t, clock) {
      // 選んだ札が手札から少し持ち上がり、その場で上から消えていく
      const c = o.card, up = out(seg(t, 0, 300)), gone = seg(t, 380, 1200);
      P0.copy(o.A); P0.y += .42 * up; P0.z += .1 * up;
      set(c, P0, o.s0 * (1 + .1 * up), 0, 0, -(o.angle || 0) * (1 - up));
      c.u.gray.value = io(seg(t, 180, 700)) * .9; c.u.dark.value = io(seg(t, 300, 1100)) * .25;
      c.u.mode.value = 3; c.u.diss.value = gone * .98 + (gone >= 1 ? .1 : 0); c.u.ember.value.setRGB(.6, .68, .8);
      c.u.alpha.value = 1 - seg(t, 900, 1220) * .7; c.edge(1 - seg(t, 380, 520)); c.g.visible = t < 1230;
    },
    mill(o, t, clock) {
      // デッキが少し光り、一番上の札が卓の上を滑って墓地へ（途中で表に返る）
      const c = o.card, sEnd = o.gy.w * .9 / CW, out_ = seg(t, 260, 1060), k = io(out_), turn = io(seg(t, 520, 900));
      P0.set(lerp(o.A.x, o.gy.x, k), lerp(o.A.y, o.gy.y, k), lerp(o.A.z, .08, k) + .1 * seg(t, 180, 300) * (1 - k) + Math.sin(turn * Math.PI) * o.gy.w * .5);
      set(c, P0, lerp(o.s0, sEnd, k), 0, Math.PI * (1 - turn), 0);
      c.u.rimC.value.setRGB(.45, .75, 1.3); c.u.rim.value = bump(t, 120, 1150) * .8;
      o.pile.set(bump(t, 0, 800) * .75);
    },
  };

  const paint = t => {
    const clock = t / 1000;
    motes.begin(); puffs.begin(); flakes.begin();
    for (const o of items) SCENE[kind](o, Math.max(0, t - o.delay), clock);
    motes.end(); puffs.end(); flakes.end();
  };

  const canvas = high.r.domElement;
  const size = () => {
    high.r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); high.r.setSize(W, H, false);
    const b = high.r.getDrawingBufferSize(new THREE.Vector2()); high.post.size(b.x, b.y);
    const t = high.post.target; if (!t.depthBuffer) { t.depthBuffer = true; t.dispose(); }
  };
  size();
  const render = () => high.post.render(highScene, camera);
  const SAMPLES = [.15, .35, .55, .75, .9].map(p => DUR[kind] * p);

  let mounted = false, failed = false, ended = false, gone = false;
  const api = {
    end: END,
    layout() {},
    async compile(stopped) { return compileBit(highScene, camera, [[high.r, high.post.target, 0, env]], SAMPLES.map(x => () => paint(x)), stopped); },
    draw(t) {
      if (failed || ended || gone) return;
      try {
        if (!host) { for (const x of SAMPLES) { paint(x); render(); } return; }
        paint(Math.min(t, END));
        render();
        if (!mounted) {
          mounted = true;
          canvas.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:40';
          host.fx3dOverlay(canvas);
        }
        if (kind !== 'discard' && kind !== 'mill') for (const o of items) if (view.cards[o.uid]) host.fx3dHide(o.uid, false); // 場の本物の札は、演出が描く写しと入れ替える
        if (t >= END) ended = true;
      } catch (e) {
        if (!host || !mounted) throw e;
        console.warn('[演出] 途中で描けない→切り上げ', e && e.message || e); failed = true; this.end = 0; high.r.clear();
      }
    },
    dispose() {
      if (gone) return;
      gone = true;
      high.r.localClippingEnabled = false; high.r.setRenderTarget(null); high.r.clear(); canvas.remove();
      highScene.traverse(o => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); for (const m of [o.material].flat()) { if (!m) continue; m.map?.dispose(); } });
      pool.push(high);
    },
  };
  return api;
}

function blank(color) { const c = document.createElement('canvas'); c.width = 236; c.height = 344; const x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, 236, 344); return c; }
