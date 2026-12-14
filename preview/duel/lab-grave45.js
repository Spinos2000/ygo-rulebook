// 墓地へ行く（除外はゲームから除外する）共通の演出。12-14 演出（先輩の依頼：全部のカードで一律）。lab-cast.js と同じ形の部品。
// 6場面：break＝破壊（ガラスが割れる）／release＝リリース・コスト（揺らめいて消える）／banish＝除外（次元の裂け目）
//        spent＝効果処理の後（使い終わった札が燃え尽きて消える）／discard＝手札から捨てる／mill＝デッキから墓地へ
// 6素材の順：①メイン背景＝卓ににじむ場面の色の光 ②背景エフェクト＝卓を這う立体の霧 ③メインオブジェクト＝札そのもの（厚み・絵）
//   ④その効果＝ひび・揺らぎ・ねじれ・焼け・尾 ⑤サブ＝墓の裂け目／光の柱と帯／次元の裂け目／灰／土と石／墓標 ⑥メインエフェクト＝砕ける・昇る・閉じる・突き刺さる衝撃
// ctx：{ host（fx-plugin の卓の窓口と同じ形）, chain: { surfaces }, kind, cards: [{ uid, code, type:'monster'|'spell'|'trap', seat, zone?, rect?（手札の四角） }] }
// 卓の角度（45度）は呼ぶ側が起こしてから build する。音はまだ
import { THREE } from './lab-3d.js';
import { geometry, dummyView, surfaces, compileBit } from './lab-battle45.js?v=20261217210000';
import { softMotes } from './lab-soft.js';
import { manaLight, creepFog, shards as flakeKit, TONE } from './lab-cast.js?v=20261217300000';
import { fracture, crackPlane, shards as glassShards } from './lab-torrent45.js?v=20261215010000';

const P = 900, CW = .9, CH = CW * 344 / 236, THICK = .065, STAG = 150;
export const DUR = { break: 1800, release: 1400, banish: 2000, spent: 1000, discard: 1300, mill: 1600 };

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const io = p => p < .5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
const out = p => 1 - (1 - p) ** 3;
const inn = p => p * p * p;
const lerp = (a, b, p) => a + (b - a) * p;
const bump = (t, a, b) => Math.sin(seg(t, a, b) * Math.PI);
const hash = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

/* 場面の色（①②） */
const AIR = {
  break: { lightA: [.2, .015, .01], lightB: [.82, .2, .04], water: [.9, .5, .2], fogA: [.035, .012, .012], fogB: [.3, .19, .17] },
  release: { lightA: [.015, .03, .14], lightB: [.46, .31, .07], water: [.75, .62, .3], fogA: [.08, .055, .02], fogB: [.64, .5, .22] },
  banish: { lightA: [.05, 0, .15], lightB: [.36, .07, .8], water: [.55, .35, .9], fogA: [.03, 0, .09], fogB: [.4, .2, .74] },
  discard: { lightA: [.045, 0, .075], lightB: [.3, .06, .46], water: [.5, .25, .65], fogA: [.015, 0, .028], fogB: [.27, .14, .4] },
  mill: { lightA: [.008, .025, .11], lightB: [.14, .34, .8], water: [.65, .8, 1], fogA: [.05, .08, .16], fogB: [.34, .46, .72] },
  spell: TONE.spell, trap: TONE.trap,
  monster: { lightA: [.1, .06, .02], lightB: [.6, .4, .14], water: [.8, .65, .35], fogA: [.08, .06, .04], fogB: [.62, .52, .36] },
};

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
  const u = { time: { value: 0 }, wave: { value: 0 }, twist: { value: 0 }, diss: { value: 0 }, mode: { value: 0 }, gray: { value: 0 }, alpha: { value: 1 }, glow: { value: 0 }, ember: { value: new THREE.Color(1, .7, .3) }, cut: { value: -99 }, o0: frame.o0, nz: frame.nz };
  const side = map => {
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ...u, map: { value: map } }, transparent: true,
      vertexShader: `uniform float time, wave, twist; uniform vec3 o0, nz; varying vec2 v; varying float tz;
        void main(){
          v = uv; vec3 p = position; float up = uv.y;
          p.x += (sin(p.y * 9. + time * 11.) * .085 + sin(p.y * 23. - time * 17.) * .028) * wave * (.45 + up);   // 陽炎のように横へ揺らぐ
          p.z += sin(p.y * 7. - time * 8. + p.x * 5.) * .09 * wave;
          p.y *= 1. + wave * .07 + twist * .75;                                                            // 引き延ばされる
          p.x *= 1. - twist * .55;
          float an = twist * (up - .5) * 7.5, c = cos(an), s = sin(an); p.xz = mat2(c, s, -s, c) * p.xz;    // ねじれる
          vec4 wp = modelMatrix * vec4(p, 1.); tz = dot(wp.xyz - o0, nz);
          gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `uniform sampler2D map; uniform float diss, mode, gray, alpha, glow, cut, wave, time; uniform vec3 ember; varying vec2 v; varying float tz; ${NOISE}
        void main(){
          if (tz < cut) discard;
          vec2 d = max(abs(v - .5) * vec2(1., 1.4576) - (vec2(.5, .7288) - .068), 0.); if (length(d) > .068) discard;
          float n = fbm(v * vec2(5., 7.) + 3.1), k = mode < .5 ? n * .75 + (.5 - max(abs(v.x - .5), abs(v.y - .5))) * .9 : v.y * .72 + n * .42;   // 0＝縁から焼ける／1＝下からほどける
          float th = diss * 1.22 - .04; if (diss > 0. && k < th) discard;
          vec2 off = vec2(sin(v.y * 40. + time * 20.), 0.) * .012 * wave;
          vec4 t = texture2D(map, v + off); if (t.a < .02) discard;
          vec3 col = t.rgb;
          col = mix(col, vec3(dot(col, vec3(.3, .59, .11))) * .62, gray);
          float hot = diss > 0. ? 1. - smoothstep(0., .1, k - th) : 0.;
          col = mix(col, ember * 1.9, hot) + ember * glow * .35;
          if (mode > .5) col += ember * wave * (.18 + .22 * pow(max(0., sin(v.y * 26. - time * 14.)), 6.));   // 走る光の筋
          gl_FragColor = vec4(col, t.a * alpha); }` }));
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

/* 土と石のかけら（角ばった立体。光が当たる） */
function rocks(scene, N) {
  const mesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x6d5a48, roughness: .95, flatShading: true }), N);
  mesh.frustumCulled = false; mesh.count = 0; scene.add(mesh);
  const o = new THREE.Object3D(); let n = 0;
  return {
    begin() { n = 0; },
    put(x, y, z, s, a, b) { if (n >= N || s <= .002) return; o.position.set(x, y, z); o.rotation.set(a, b, a + b); o.scale.set(s, s * .72, s * .6); o.updateMatrix(); mesh.setMatrixAt(n++, o.matrix); },
    end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.visible = n > 0; },
  };
}

/* 地割れ：中心から外へ、ぎざぎざに走る割れ目。奥は黒く、ふちが熱や冷たい光を持つ */
function cracks(rgb, size) {
  const u = { grow: { value: 0 }, k: { value: 0 }, rgb: { value: new THREE.Vector3(...rgb) } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat(u, `varying vec2 v; uniform float grow, k; uniform vec3 rgb; ${NOISE}
    void main(){
      vec2 p = (v - .5) * 2.; float r = length(p), a = atan(p.y, p.x);
      float w = a + (fbm(p * 4.) - .5) * 1.1 + (noise(p * 13.) - .5) * .35;
      float arm = abs(fract(w * 1.114) - .5) / 1.114 * r;                      // 7本の割れ目までの距離
      float wid = .03 * (1. - r / max(.05, grow)) + .004;
      float inside = step(r, grow) * smoothstep(1., .6, r);
      float line = smoothstep(wid, wid * .25, arm) * inside, rim = smoothstep(wid * 4.5, wid, arm) * inside;
      vec3 col = mix(rgb * (.6 + 1.2 * noise(p * 9.)), vec3(0.), line);
      gl_FragColor = vec4(col, k * max(line, rim * rim * .85)); }`));
  return { m, set(grow, k) { u.grow.value = grow; u.k.value = k; m.visible = k > .004 && grow > .02; } };
}

/* 墓の口（破壊）：地面に開く黒い裂け目。奥へ沈む層と、赤く焼けたふち、せり上がる岩 */
function graveMouth(size) {
  const g = new THREE.Group(), u = { open: { value: 0 }, t: { value: 0 } };
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat(u, `varying vec2 v; uniform float open, t; ${NOISE}
    void main(){
      vec2 p = (v - .5) * 2.; float a = atan(p.y, p.x), r = length(p * vec2(1., 1.16));
      float jag = (fbm(vec2(a * 3.2, 1.7)) - .5) * .34 + (noise(vec2(a * 11., 4.)) - .5) * .11;
      float R = open * (.66 + jag), d = r - R;
      if (d > .3) discard;
      float deep = clamp(r / max(R, .01), 0., 1.);
      float wall = fbm(vec2(a * 5. + 9., deep * 7. - t * .6));
      vec3 inner = mix(vec3(0.), vec3(.42, .06, .01) * wall * 1.7, pow(deep, 3.2));
      vec3 lip = vec3(1.9, .45, .08) * exp(-abs(d) * 26.) * (.6 + noise(vec2(a * 9., t * 3.)));
      float al = d < 0. ? 1. : exp(-d * 13.) * .8;
      gl_FragColor = vec4((d < 0. ? inner : vec3(.05, .01, .005)) + lip, al * smoothstep(0., .12, open)); }`, { depthTest: false }));
  hole.renderOrder = .5; g.add(hole);
  const stone = new THREE.MeshStandardMaterial({ color: 0x2a1c1a, roughness: .9, flatShading: true, emissive: 0x4a1003, emissiveIntensity: .7 });
  const rim = Array.from({ length: 15 }, (_, i) => { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), stone); g.add(m); return { m, a: i / 15 * 6.283 + hash(i) * .3, s: .05 + hash(i + 3) * .07 }; });
  return { g, set(open, t) {
    u.open.value = open; u.t.value = t; g.visible = open > .01;
    for (const r of rim) { const R = size * .5 * open * .7; r.m.position.set(Math.cos(r.a) * R, Math.sin(r.a) * R / 1.16, .02 + r.s * .5 * open); r.m.scale.set(r.s * open, r.s * .7 * open, r.s * 1.3 * open); r.m.rotation.set(r.a, r.a * 2, r.a * 3); }
  } };
}

/* 光の柱（リリース）：中が透ける筒に、縦の光の筋が昇る */
function pillar() {
  const u = { k: { value: 0 }, t: { value: 0 } };
  const make = (r, gain) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r * .8, r, 3.6, 40, 1, true), new THREE.ShaderMaterial({ uniforms: { ...u, gain: { value: gain } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 v; varying float f; void main(){ v = uv; vec4 mv = modelViewMatrix * vec4(position, 1.); f = abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }',
      fragmentShader: `varying vec2 v; varying float f; uniform float k, t, gain; ${NOISE}
        void main(){ float ray = fbm(vec2(v.x * 26., v.y * 2.2 - t * 3.4)); float fade = smoothstep(0., .12, v.y) * (1. - smoothstep(.45, 1., v.y));
          gl_FragColor = vec4(mix(vec3(1., .72, .28), vec3(1.3, 1.2, .9), ray), k * gain * fade * pow(f, 1.6) * (.25 + ray * ray * 1.5)); }` }));
    m.rotation.x = Math.PI / 2; m.position.z = 1.8; return m;
  };
  const g = new THREE.Group(); g.add(make(.52, .42), make(.3, .55));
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

/* 次元の裂け目（除外）：宙に縦に裂けた口。中は奥行きのちがう星の渦、ふちは紫に光る */
function rift() {
  const g = new THREE.Group(), u = { open: { value: 0 }, t: { value: 0 } };
  const layer = (depth, inner, order) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2.7), mat({ ...u, depth: { value: depth }, inner: { value: inner } }, `varying vec2 v; uniform float open, t, depth, inner; ${NOISE}
      void main(){
        vec2 p = (v - .5) * vec2(2., 2.7); float y = p.y / 1.3;
        float jag = (fbm(vec2(y * 3.1, depth * 5.)) - .5) * .34 + (noise(vec2(y * 12., 2. + depth)) - .5) * .09;
        float wide = open * .5 * pow(max(0., 1. - y * y), .85) * (.75 + .5 * noise(vec2(y * 6. + depth * 9., t * 2.2)));
        float d = abs(p.x - jag) - wide;
        float rim = exp(-abs(d) * 34.) * step(abs(y), 1.) * smoothstep(0., .1, open), halo = exp(-max(d, 0.) * 7.) * smoothstep(0., .15, open) * step(abs(y), 1.05);
        if (inner > .5) {
          vec2 q = p * vec2(1.5, 1.); float a = atan(q.y, q.x) + 2.4 / (length(q) + .35) - t * 2.1, r = length(q);
          float neb = fbm(vec2(cos(a), sin(a)) * 1.9 + r * 2.6 - t * .5);
          vec3 col = mix(vec3(.008, 0., .025), vec3(.3, .04, .62), pow(neb, 2.2) * 1.5) * smoothstep(.02, .6, r);
          float star = pow(noise(p * 34. + vec2(t * 1.6, 0.)), 14.) + pow(noise(p * 61. - vec2(0., t * 2.4)), 18.);
          col += vec3(1.3, 1.1, 1.7) * star * 2.2;
          float a0 = d < 0. ? 1. : halo * .6;
          gl_FragColor = vec4(d < 0. ? col : vec3(.22, .03, .4), a0 * smoothstep(0., .08, open));
          gl_FragColor.rgb += vec3(1.5, .75, 2.1) * rim;
        } else gl_FragColor = vec4(vec3(1.1, .5, 1.9) + vec3(.7) * rim, rim * .75);
      }`, { side: THREE.DoubleSide, depthTest: false }));
    m.position.z = depth; m.renderOrder = order; g.add(m);
  };
  layer(-.16, 0, 1.05); layer(0, 1, 1.1); layer(.2, 0, 3.7);
  return { g, set(open, t) { u.open.value = open; u.t.value = t; g.visible = open > .004; } };
}

/* 紫の雷：裂け目のふちから外へ走る、幅のある折れ線。数十msごとに形が変わる */
function bolts() {
  const SEG = 12, N = 6, pos = new Float32Array(N * SEG * 18), side = new Float32Array(N * SEG * 6), geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('side', new THREE.BufferAttribute(side, 1));
  for (let i = 0; i < side.length; i++) side[i] = [1, -1, 1, 1, -1, -1][i % 6];
  const u = { k: { value: 0 } };
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float side; varying float s; void main(){ s = side; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying float s; uniform float k; void main(){ float d = abs(s); float core = exp(-d * d * 14.), halo = exp(-d * d * 2.6); gl_FragColor = vec4(vec3(2.1, 1.7, 2.6) * core + vec3(.8, .2, 1.4) * halo, k * max(core, halo * .55)); }' }));
  mesh.frustumCulled = false; mesh.renderOrder = 3.8;
  return { m: mesh, set(t, open, k) {
    u.k.value = k; mesh.visible = k > .01; if (!mesh.visible) return;
    const tick = Math.floor(t / 55); let v = 0;
    for (let b = 0; b < N; b++) {
      const dir = b % 2 ? 1 : -1, y0 = (hash(b * 31 + tick * .73) - .5) * 2.1, x0 = dir * open * .4 * (1 - (y0 / 1.3) ** 2), len = .35 + hash(b * 17 + tick) * .8, rise = (hash(b * 13 + tick) - .5) * .8;
      const pts = Array.from({ length: SEG + 1 }, (_, i) => { const q = i / SEG, a = Math.sin(q * Math.PI); return [x0 + dir * len * q + (hash(b * 101 + i * 7 + tick) - .5) * .18 * a, y0 + rise * q + (hash(b * 103 + i * 11 + tick) - .5) * .24 * a, .25]; });
      for (let i = 0; i < SEG; i++) {
        const [ax, ay, az] = pts[i], [bx, by, bz] = pts[i + 1], d = Math.hypot(bx - ax, by - ay) || 1, wid = .05 * (1 - i / SEG) + .008, nx = -(by - ay) / d * wid, ny = (bx - ax) / d * wid;
        for (const p of [[ax + nx, ay + ny, az], [ax - nx, ay - ny, az], [bx + nx, by + ny, bz], [bx + nx, by + ny, bz], [ax - nx, ay - ny, az], [bx - nx, by - ny, bz]]) { pos[v++] = p[0]; pos[v++] = p[1]; pos[v++] = p[2]; }
      }
    }
    geo.attributes.position.needsUpdate = true;
  } };
}

/* 石の墓標（デッキから墓地へ）：丸い頭の厚い石。面に十字の彫り。地面の下は切って、せり上がって見せる */
function tombstone(plane) {
  const s = new THREE.Shape(); s.moveTo(-.38, 0); s.lineTo(.38, 0); s.lineTo(.38, .66); s.absarc(0, .66, .38, 0, Math.PI); s.lineTo(-.38, 0);
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#8b92a0'; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) { const v = 90 + hash(i) * 100 | 0; x.fillStyle = `rgba(${v},${v + 4},${v + 14},.45)`; x.beginPath(); x.arc(hash(i + 1) * 128, hash(i + 2) * 128, .8 + hash(i + 3) * 3, 0, 6.283); x.fill(); }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const stone = new THREE.MeshStandardMaterial({ map, roughness: .92, clippingPlanes: [plane] }), carve = new THREE.MeshStandardMaterial({ color: 0x20242e, roughness: 1, emissive: 0x3a6cc0, emissiveIntensity: .9, clippingPlanes: [plane] });
  const g = new THREE.Group(), slab = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .2, bevelEnabled: true, bevelThickness: .04, bevelSize: .035, bevelSegments: 2, curveSegments: 14 }).translate(0, 0, -.1), stone);
  const up = new THREE.Group(); up.add(slab);
  for (const [w, h, y] of [[.07, .42, .68], [.28, .07, .76]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, .05), carve); b.position.set(0, y, .14); up.add(b); }
  const base = new THREE.Mesh(new THREE.BoxGeometry(1, .13, .42), stone); base.position.y = .03; up.add(base);
  up.rotation.x = Math.PI / 2; g.add(up); // 立てる（面は手前の −y 側）
  return { g, glow(k) { carve.emissiveIntensity = .9 * k; } };
}

export function build(ctx) {
  const kind = ctx.kind, host = ctx.host || null;
  const view = host ? host.fx3dView() : dummyView(), G = geometry(view), chain = ctx.chain || null, { low, high, env } = chain?.surfaces || surfaces();
  const W = innerWidth, H = innerHeight, deg = G.deg;
  const K = Math.min(G.board.width / 5.8, G.board.height / 7.6);
  const at = r => ({ x: (r.left + r.width / 2 - view.cx) / K, y: -(r.top + r.height / 2 - view.cy) / K, w: r.width / K, h: r.height / K });

  const camera = new THREE.PerspectiveCamera(2 * Math.atan(H / 2 / P) * 180 / Math.PI, W / H, .1, 200);
  camera.position.set(-(view.cx - W / 2) / K, (view.cy - H / 2) / K, P / K);
  camera.zoom = G.k;
  camera.setViewOffset(W, H, -(view.cx - W / 2) * (1 - G.k), -((view.cy - H / 2) * (1 - G.k) + G.up), W, H);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();

  const lowScene = new THREE.Scene(), highScene = new THREE.Scene(), lowW = new THREE.Group(), highW = new THREE.Group();
  lowW.rotation.x = highW.rotation.x = -deg; lowScene.add(lowW); highScene.add(highW); highScene.environment = env;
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

  /* 置き場（墓地・除外・デッキ）の場所。盤の端の列は半分切れることがあるので、演出の中心は画面の内側へ寄せる */
  const spot = (key, fallback) => {
    const r = view.piles[key] || view.piles[fallback];
    const s = at(G.flat(r)), p = new THREE.Vector3(s.x, s.y, 0), [sx, sy] = screen(p), edge = kind === 'mill' || kind === 'discard' ? 68 : 46, in_ = clamp(sx, edge, W - edge);
    const q = in_ === sx ? p : onTable(in_, sy, 0);
    return { x: q.x, y: q.y, w: Math.min(s.w, s.h) };
  };

  const half = [G.board.width / 2 / K, G.board.height / 2 / K];
  const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const backCanvas = host ? host.fx3dBack() : blank('#6b3a14'), back = tex(backCanvas);
  const list = ctx.cards?.length ? ctx.cards : [{ uid: 0, code: null, type: kind === 'spent' ? 'trap' : 'monster', seat: 0 }];
  const END = DUR[kind] + (list.length - 1) * STAG;

  /* ①② 場面の色の光と、這う霧 */
  const air = AIR[kind] || AIR[list[0].type] || AIR.monster;
  const light = manaLight(half, air); lowW.add(light.m);
  const fogs = [creepFog(half, air, { z: .03, scale: .72, height: .5, alpha: .45, seed: 2.3, order: -2 }), creepFog(half, air, { z: .06, scale: 1.5, height: .34, alpha: .34, seed: 11.7, order: -1 })];
  for (const f of fogs) lowW.add(f.m);

  const motes = softMotes(highW, 700, { order: 3.6 }), puffs = smoke(highW, 260), stones = rocks(highW, 120);
  const flakes = flakeKit(150, kind === 'banish' ? { flakeA: [.6, .18, 1.3], flakeB: [1.6, 1.3, 2] } : list[0].type === 'spell' ? TONE.spell : list[0].type === 'trap' ? TONE.trap : { flakeA: [1.2, .8, .25], flakeB: [1.9, 1.7, 1.2] });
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
    if (kind === 'break') {
      const frac = fracture(i * 31 + 5);
      o.crack = crackPlane(frac); o.crack.m.position.z = THICK / 2 + .008; card.g.add(o.crack.m);
      o.shard = glassShards(highW, frac, i * 47 + 3, o.face, back);
      o.mouth = graveMouth(gy.w * 2.1); o.mouth.g.position.set(gy.x, gy.y, .02); highW.add(o.mouth.g);
      o.split = cracks([1.3, .3, .05], s0 * 2.6); o.split.m.position.set(A.x, A.y, .012); lowW.add(o.split.m);
    }
    if (kind === 'release') {
      o.pillar = pillar(); highW.add(o.pillar.g);
      o.bands = [band(0, s0 * .66), band(Math.PI, s0 * .66)]; for (const b of o.bands) highW.add(b.m);
    }
    if (kind === 'banish') {
      const riftAt = new THREE.Vector3(ban.x, ban.y, 1.05), [sx, sy] = screen(riftAt), room = 96;
      o.C = sx < room || sx > W - room ? onTable(clamp(sx, room, W - room), sy, 1.05) : riftAt;
      o.rift = rift(); o.rift.g.position.copy(o.C); o.rift.g.rotation.x = deg; o.rift.g.scale.setScalar(.82); highW.add(o.rift.g);
      o.bolts = bolts(); o.rift.g.add(o.bolts.m);
      o.split = cracks([.6, .12, 1.3], gy.w * 4); o.split.m.position.set(o.C.x, o.C.y, .012); lowW.add(o.split.m);
    }
    if (kind === 'discard' || kind === 'mill') {
      o.split = cracks(kind === 'discard' ? [.55, .12, .8] : [.25, .55, 1.3], gy.w * 4.2); o.split.m.position.set(gy.x, gy.y, .012); lowW.add(o.split.m);
      o.mouth = null;
    }
    if (kind === 'mill') { o.tomb = tombstone(floor); o.tomb.g.position.set(gy.x, gy.y + gy.w * .42, 0); o.tomb.g.scale.setScalar(gy.w * 1.6); highW.add(o.tomb.g); }
    return o;
  });
  const mid = items.reduce((p, o) => ({ x: p.x + o.A.x / items.length, y: p.y + o.A.y / items.length }), { x: 0, y: 0 });
  if (kind === 'discard') Object.assign(mid, { x: items[0].gy.x * .5, y: items[0].gy.y });

  const rgbAt = (a, b, p) => [lerp(a[0], b[0], p), lerp(a[1], b[1], p), lerp(a[2], b[2], p)];
  let shake = 0, flash = 0;
  const quake = (t, at_, amp, ms) => { if (t >= at_ && t < at_ + ms) shake = Math.max(shake, amp * (1 - (t - at_) / ms) ** 2); };
  const set = (card, p, s, rx, ry, rz) => { card.g.position.copy(p); card.g.scale.setScalar(s); card.g.rotation.set(rx, ry, rz); };
  const P0 = new THREE.Vector3(), P1 = new THREE.Vector3();

  /* ---------- 場面ごとの1枚の動き（τ＝その札の時刻） ---------- */
  const SCENE = {
    break(o, t, clock) {
      const BREAK = 430, lift = out(seg(t, 0, 200)), broke = t >= BREAK, c = o.card;
      const jit = seg(t, 120, BREAK) * (broke ? 0 : 1);
      P0.copy(o.A); P0.z += .24 * lift; P0.x += Math.sin(t / 13) * .03 * jit; P0.y += Math.cos(t / 11) * .024 * jit;
      set(c, P0, o.s0 * (1 + .1 * lift), 0, 0, Math.sin(t / 17) * .02 * jit);
      c.g.visible = !broke; c.u.glow.value = seg(t, 120, BREAK) * .9; c.u.ember.value.setRGB(1, .35, .1);
      o.crack.m.visible = !broke && t >= 120; o.crack.u.r.value = out(seg(t, 120, 340)) * 1.3;
      const sh = o.shard, gather = seg(t, 900, 1620); sh.m.visible = broke && gather < 1;
      if (sh.m.visible) {
        sh.m.position.copy(P0); sh.m.rotation.set(0, 0, 0); sh.m.scale.setScalar(o.s0 * 1.1); sh.m.updateMatrix();
        sh.u.d.value = (t - BREAK) / 1000; sh.u.gather.value = gather; sh.u.spin.value = o.i % 2 ? 1 : -1;
        sh.u.to.value.set(o.gy.x, o.gy.y, .06).applyMatrix4(P1m.copy(sh.m.matrix).invert());
      }
      o.mouth.set(out(seg(t, 620, 950)) * (1 - io(seg(t, 1620, 1800))), clock);
      o.split.set(out(seg(t, BREAK - 60, BREAK + 220)), seg(t, BREAK - 60, BREAK) * (1 - seg(t, 900, 1400)));
      // 砕けた瞬間の白熱の光と黒煙・火の粉
      const b = seg(t, BREAK, BREAK + 260); if (b > 0 && b < 1) motes.put(o.A.x, o.A.y, .5, o.s0 * (1 + b * 2.6), [2.6, 1.5, .7], (1 - b) * .75);
      for (let n = 0; n < 34 && broke; n++) { const q = (t - BREAK - hash(n) * 160) / (800 + hash(n + 5) * 500); if (q <= 0 || q >= 1) continue;
        const a = hash(n + 9 + o.i) * 6.283, r = out(q) * (.25 + hash(n + 2) * 1.2); puffs.put(o.A.x + Math.cos(a) * r, o.A.y + Math.sin(a) * r, .12 + q * hash(n + 3) * .9, .35 + q * .75, [.07, .04, .045], (1 - q) * .72); }
      for (let n = 0; n < 60 && broke; n++) { const q = (t - BREAK) / (600 + hash(n + 41) * 700); if (q >= 1) continue;
        const a = hash(n + 61 + o.i) * 6.283, r = out(q) * (.4 + hash(n + 71) * 1.9); motes.put(o.A.x + Math.cos(a) * r, o.A.y + Math.sin(a) * r, .1 + Math.sin(q * Math.PI) * hash(n + 81) * 1.4, .02 + hash(n + 91) ** 2 * .08, [2.3, .8 + hash(n) * .8, .15], 1 - q); }
      // 墓地へ届く尾と、口からの火の粉
      for (let n = 0; n < 26; n++) { const q = seg(t, 950 + n * 18, 1500 + n * 14); if (q <= 0 || q >= 1) continue; const e = io(q);
        motes.put(lerp(o.A.x, o.gy.x, e) + (hash(n + 7) - .5) * .5 * (1 - e), lerp(o.A.y, o.gy.y, e) + (hash(n + 8) - .5) * .5 * (1 - e), .25 + Math.sin(e * Math.PI) * (.8 + hash(n) * .5), .05 + hash(n + 4) * .09, [2, .7, .2], Math.sin(q * Math.PI)); }
      const gulp = seg(t, 1500, 1800); if (gulp > 0) for (let n = 0; n < 14; n++) puffs.put(o.gy.x + (hash(n + 3) - .5) * .5, o.gy.y + (hash(n + 4) - .5) * .4, .1 + gulp * (.3 + hash(n) * .5), .25 + gulp * .35, [.12, .06, .05], Math.sin(gulp * Math.PI) * .5);
      quake(t, BREAK, .17, 420); quake(t, 1600, .06, 200);
      if (t >= BREAK && t < BREAK + 180) flash = Math.max(flash, 1 - (t - BREAK) / 180);
      lamp.color.setRGB(1, .45, .15); lamp.position.set(o.A.x, o.A.y, 1); lamp.intensity = 7 * bump(t, 200, 900) + 4 * bump(t, 800, 1750);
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
      lamp.color.setRGB(1, .8, .4); lamp.position.set(o.A.x, o.A.y, 1.6); lamp.intensity = 6 * bump(t, 100, 1350);
    },
    banish(o, t, clock) {
      const c = o.card, C = o.C, open = out(seg(t, 150, 620)) * (1 - inn(seg(t, 1520, 1740)));
      o.rift.set(open, clock); o.bolts.set(t, open, open * (.55 + .45 * Math.sin(t / 31) ** 2) * seg(t, 250, 500));
      const up = out(seg(t, 0, 420)), pull = inn(seg(t, 560, 1480));
      const spin = pull * 7, rad = (1 - pull) * pull * 1.4;
      P0.copy(o.A); P0.z += .5 * up; P0.lerp(C, pull); P0.x += Math.cos(spin) * rad; P0.z += Math.sin(spin) * rad * .5;
      set(c, P0, o.s0 * (1 + .1 * up) * (1 - .86 * pull), deg * pull, 0, -pull * 4.2 * (o.seat ? -1 : 1));
      c.u.twist.value = io(seg(t, 620, 1420)); c.u.time.value = clock; c.u.ember.value.setRGB(.7, .3, 1); c.u.glow.value = seg(t, 300, 900);
      c.u.diss.value = seg(t, 1250, 1500) * .9; c.edge(1 - seg(t, 700, 1000)); c.g.visible = t < 1500;
      o.split.set(out(seg(t, 200, 700)), seg(t, 200, 400) * (1 - seg(t, 1650, 1950)));
      flakes.begin();
      for (let n = 0; n < 90; n++) { // 空間の欠片が渦を巻いて吸い込まれる
        const life = 520 + hash(n) * 420, q = ((t - 250 + hash(n + 1) * life) % life) / life; if (t < 250 || t > 1600) continue;
        const a = hash(n + 2) * 6.283 + q * 4.5, r = (1 - q) * (.5 + hash(n + 3) * 1.5);
        flakes.put(C.x + Math.cos(a) * r, C.y + (hash(n + 4) - .5) * (1 - q) * 1.2, C.z + Math.sin(a) * r * .8, .05 + hash(n + 5) * .14, a, q * 8, a * 2, Math.sin(q * Math.PI) * open);
      }
      flakes.end();
      for (let n = 0; n < 40; n++) { const q = seg(t, 620 + n * 17, 1100 + n * 17); if (q <= 0 || q >= 1) continue;
        motes.put(lerp(o.A.x, C.x, inn(q)) + (hash(n + 7) - .5) * .8 * (1 - q), lerp(o.A.y, C.y, inn(q)) + (hash(n + 8) - .5) * .8 * (1 - q), lerp(.3, C.z, q), .03 + hash(n + 4) * .08, [1.3, .6, 2.2], Math.sin(q * Math.PI)); }
      const snap = seg(t, 1700, 1960); if (snap > 0 && snap < 1) { // 閉じた衝撃
        motes.put(C.x, C.y, C.z, .4 + out(snap) * 2.4, [1.2, .55, 2], (1 - snap) ** 2 * .7);
        for (let n = 0; n < 70; n++) { const a = hash(n + 90) * 6.283, b = hash(n + 91) * 2 - 1, r = out(snap) * (.3 + hash(n + 92) * 1.7); motes.put(C.x + Math.cos(a) * r, C.y + b * r * .5, C.z + Math.sin(a) * r * .8, .02 + hash(n + 93) ** 2 * .09, [1.6, 1, 2.4], 1 - snap); }
      }
      quake(t, 620, .04, 800); quake(t, 1720, .16, 300);
      if (t >= 1700 && t < 1860) flash = Math.max(flash, 1 - (t - 1700) / 160);
      lamp.color.setRGB(.6, .25, 1); lamp.position.set(C.x, C.y, C.z + .4); lamp.intensity = 9 * open;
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
      const got = seg(t, 760, 1000); if (got > 0 && got < 1) motes.put(o.gy.x, o.gy.y, .12, o.gy.w * (1 + got), col.map(v => v * 1.6), Math.sin(got * Math.PI) * .55);
      lamp.color.setRGB(...col); lamp.position.set(o.A.x, o.A.y, .8); lamp.intensity = 3.5 * bump(t, 150, 950);
    },
    discard(o, t, clock) {
      const c = o.card, HIT = 760;
      const top = P1.set(lerp(o.A.x, o.gy.x, .42), lerp(o.A.y, o.gy.y, .5), 1.8);
      const sEnd = o.gy.w * .92 / CW;
      const pose = tau => {
        const p = new THREE.Vector3();
        if (tau < 380) { const q = out(seg(tau, 0, 380)); p.lerpVectors(o.A, top, q); return { p, s: lerp(o.s0, Math.max(sEnd * 1.45, o.s0), q), ry: Math.sin(q * Math.PI) * .7, rz: -q * .9, rx: deg * q }; }
        const q = seg(tau, 380, HIT), e = q * q; p.set(lerp(top.x, o.gy.x, q), lerp(top.y, o.gy.y, q), lerp(top.z, .12, e));
        return { p, s: lerp(Math.max(sEnd * 1.45, o.s0), sEnd, q), ry: 0, rz: -.9 - e * 11.67, rx: deg * (1 - e) };
      };
      const now = pose(t), sink = io(seg(t, 860, 1140));
      now.p.z -= sink * .5;
      set(c, now.p, now.s * (1 - .1 * sink), now.rx, now.ry, now.rz);
      c.u.ember.value.setRGB(.55, .2, .9); c.u.glow.value = seg(t, 60, 500) * .7; c.u.gray.value = seg(t, 400, HIT) * .35; c.cut(sink > 0 ? .02 : -99);
      c.u.alpha.value = 1 - seg(t, 1000, 1140); c.edge(c.u.alpha.value * (sink > .05 ? 0 : 1)); c.g.visible = t < 1150;
      for (let n = 0; n < 44 && t < HIT + 200; n++) { // 黒紫の尾
        const back_ = n * 9, tau = t - back_; if (tau < 60 || tau > HIT) continue; const q = pose(tau), a = 1 - n / 44;
        puffs.put(q.p.x + (hash(n) - .5) * .25, q.p.y + (hash(n + 1) - .5) * .25, q.p.z - .05, (.3 + hash(n + 2) * .35) * (1.3 - a * .5), [.09, .01, .15], a * .6 * (1 - seg(t, HIT, HIT + 200)));
        if (n % 2 === 0) motes.put(q.p.x + (hash(n + 3) - .5) * .45, q.p.y + (hash(n + 4) - .5) * .45, q.p.z + (hash(n + 5) - .5) * .25, .02 + hash(n + 6) * .06, [1.2, .4, 1.9], a * (1 - seg(t, HIT, HIT + 200)));
      }
      o.split.set(out(seg(t, HIT, HIT + 180)), seg(t, HIT - 10, HIT) * (1 - seg(t, 1100, 1300)));
      const h = t - HIT;
      if (h >= 0) {
        stones.begin();
        for (let n = 0; n < 34; n++) { const s = h / 1000, a = hash(n + 11) * 6.283, v = .5 + hash(n + 12) * 1.9, z = .05 + (1.6 + hash(n + 13) * 2.8) * s - 7 * s * s; if (z < .02 && s > .15) continue;
          stones.put(o.gy.x + Math.cos(a) * (o.gy.w * .4 + v * s), o.gy.y + Math.sin(a) * (o.gy.w * .4 + v * s), Math.max(.02, z), (.03 + hash(n + 14) * .07) * (1 - seg(h, 350, 540)), s * 9 + n, s * 7); }
        stones.end();
        const q = h / 540; for (let n = 0; n < 30 && q < 1; n++) { const a = hash(n + 31) * 6.283, r = o.gy.w * .35 + out(q) * (.2 + hash(n + 32) * .9); puffs.put(o.gy.x + Math.cos(a) * r, o.gy.y + Math.sin(a) * r, .1 + q * hash(n + 33) * .55, .3 + q * .6, n % 3 ? [.26, .2, .2] : [.12, .04, .18], (1 - q) * .75); }
        const fl = seg(h, 0, 220); if (fl > 0 && fl < 1) motes.put(o.gy.x, o.gy.y, .2, o.gy.w * (1.4 + fl * 2), [1.5, .6, 2.1], (1 - fl) * .75);
      }
      quake(t, HIT, .15, 320);
      lamp.color.setRGB(.6, .25, .95); lamp.position.set(now.p.x, now.p.y, now.p.z + .7); lamp.intensity = 5 * bump(t, 80, 1150);
    },
    mill(o, t, clock) {
      const c = o.card, sEnd = o.gy.w * .84 / CW, big = Math.max(sEnd * 1.3, o.s0 * 1.2);
      const [ax, ay] = screen(new THREE.Vector3(o.gy.x, o.gy.y - o.gy.w * .3, 1.1));
      const above = P1.copy(onTable(clamp(ax, 44, W - 44), ay, 1.1));
      const pose = tau => {
        const p = new THREE.Vector3();
        if (tau < 330) { const q = io(seg(tau, 0, 330)); p.set(o.A.x, o.A.y - q * .25 * (o.seat ? -1 : 1), lerp(o.A.z, .85, q)); return { p, s: lerp(o.s0, big, q), ry: Math.PI * (1 - io(seg(tau, 80, 330))), rx: deg * q }; }
        const q = io(seg(tau, 330, 900)); p.set(o.A.x, o.A.y - .25 * (o.seat ? -1 : 1), .85).lerp(above, q); p.z += Math.sin(q * Math.PI) * .5; return { p, s: lerp(big, sEnd, q), ry: Math.sin(q * Math.PI) * .5, rx: deg };
      };
      const stand = io(seg(t, 820, 980)), sink = seg(t, 980, 1300), now = pose(Math.min(t, 900));
      now.p.z -= io(sink) * (now.p.z + sEnd * CH * .7);
      set(c, now.p, now.s, lerp(now.rx, Math.PI / 2, stand), now.ry, 0);
      c.cut(t > 900 ? .03 : -99); c.u.ember.value.setRGB(.45, .7, 1.2); c.u.glow.value = bump(t, 200, 1200) * .6; c.u.time.value = clock;
      c.edge(sink > .5 ? 0 : 1); c.g.visible = t < 1300;
      for (let n = 0; n < 90; n++) { const tau = t - (n % 30) * 11; if (tau <= 100 || tau > 1000) continue; const q = pose(Math.min(tau, 900)), a = 1 - (n % 30) / 30; // 青白い尾
        motes.put(q.p.x + (hash(n + 7) - .5) * CW * q.s * .8, q.p.y + (hash(n + 8) - .5) * CH * q.s * .5, q.p.z - .05 - (hash(n + 9)) * .15, (.02 + hash(n + 10) ** 2 * .09) * (.4 + a), n % 3 ? [.9, 1.5, 2.3] : [2, 2.2, 2.4], a * .85 * (1 - seg(t, 900, 1100))); }
      const rise = out(seg(t, 330, 800)), fall = io(seg(t, 1350, 1600)), size = o.gy.w * 1.6;
      o.tomb.g.position.z = -size * 1.15 * (1 - rise * (1 - fall)); o.tomb.g.visible = t > 320 && fall < 1; o.tomb.glow(.4 + bump(t, 700, 1400) * 1.6);
      o.split.set(out(seg(t, 380, 900)), seg(t, 380, 600) * (1 - seg(t, 1350, 1600)));
      for (const [from, n0] of [[360, 0], [1180, 40]]) { // 墓標がせり上がる土ぼこりと、札が沈んで盛り上がる土
        const h = t - from; if (h < 0 || h > 460) continue;
        const q = h / 460; for (let n = 0; n < 22; n++) { const a = hash(n + n0 + 31) * 6.283, r = o.gy.w * .3 + out(q) * (.1 + hash(n + 32) * .65); puffs.put(o.gy.x + Math.cos(a) * r, o.gy.y + Math.sin(a) * r * .8, .08 + q * hash(n + 33) * .45, .25 + q * .5, n % 2 ? [.46, .5, .6] : [.26, .22, .2], (1 - q) * .55); }
      }
      const h = t - 1150;
      if (h >= 0) {
        stones.begin();
        for (let n = 0; n < 40; n++) { const q = out(seg(h, hash(n) * 80, 260 + hash(n + 1) * 80)), a = hash(n + 41) * 6.283, r = hash(n + 42) * o.gy.w * .55; // 土が盛り上がる
          stones.put(o.gy.x + Math.cos(a) * r, o.gy.y - o.gy.w * .18 + Math.sin(a) * r * .6, .02 + q * (.22 - r * .22 / o.gy.w) * o.gy.w + Math.sin(q * Math.PI) * .25, (.035 + hash(n + 43) * .06) * q * (1 - seg(t, 1420, 1600)), n + q * 3, n * 2); }
        stones.end();
      }
      quake(t, 420, .035, 380); quake(t, 1180, .07, 240);
      lamp.color.setRGB(.45, .65, 1); lamp.position.set(now.p.x, now.p.y - .3, Math.max(.5, now.p.z) + .6); lamp.intensity = 5 * bump(t, 100, 1500);
    },
  };
  const P1m = new THREE.Matrix4();

  const dimTo = { break: .56, release: .66, banish: .46, spent: .84, discard: .66, mill: .58 }[kind];
  const paint = t => {
    const clock = t / 1000, dur = DUR[kind];
    shake = 0; flash = 0;
    motes.begin(); puffs.begin(); stones.begin(); stones.end(); flakes.begin(); flakes.end();
    for (const o of items) SCENE[kind](o, Math.max(0, t - o.delay), clock);
    motes.end(); puffs.end();
    const k = seg(t, 0, dur * .2) * (1 - io(seg(t, END - dur * .26, END - 30)));
    light.set(mid.x, mid.y, lerp(.3, 4.2, out(seg(t, 0, dur * .55))), k * (kind === 'spent' ? .5 : .82), clock);
    for (const [i, f] of fogs.entries()) f.set(mid.x, mid.y, lerp(.8, 4.4, out(seg(t, 0, dur * .6))), out(seg(t, dur * .5, dur)) * (i ? .9 : .6), k * (kind === 'spent' ? .45 : 1), clock);
  };
  const lightAt = t => lerp(1, dimTo, seg(t, 0, 220) * (1 - io(seg(t, END - 260, END - 20)))) + flash * .5;

  const size = () => {
    for (const [x, ratio] of [[low, Math.min(1.25, devicePixelRatio || 1)], [high, Math.min(2, devicePixelRatio || 1)]]) { x.r.setPixelRatio(ratio); x.r.setSize(W, H, false); const b = x.r.getDrawingBufferSize(new THREE.Vector2()); x.post.size(b.x, b.y); }
    const t = high.post.target; if (!t.depthBuffer) { t.depthBuffer = true; t.dispose(); }
  };
  size();
  const render = () => { low.post.render(lowScene, camera); high.post.render(highScene, camera); };
  const SAMPLES = [.15, .35, .55, .75, .9].map(p => DUR[kind] * p);

  let mounted = false, failed = false, ended = false, shook = '';
  const api = {
    end: END,
    layout() {},
    async compile(stopped) {
      const steps = SAMPLES.map(x => () => paint(x));
      if (!(await compileBit(lowScene, camera, [[low.r, low.post.target, 0, null]], steps, stopped))) return false;
      return compileBit(highScene, camera, [[high.r, high.post.target, 0, env]], steps, stopped);
    },
    draw(t) {
      if (failed || ended) return;
      try {
        if (!host) { for (const x of SAMPLES) { paint(x); render(); } return; }
        paint(Math.min(t, END));
        if (!mounted) {
          mounted = true;
          host.fx3dMount(low.r.domElement, high.r.domElement);
          for (const c of [low.r.domElement, high.r.domElement]) { c.style.transition = 'none'; c.style.opacity = '1'; }
          high.r.domElement.style.zIndex = '3';
        }
        render();
        if (kind !== 'discard' && kind !== 'mill') for (const o of items) if (view.cards[o.uid]) host.fx3dHide(o.uid, true); // 場の本物の札は、演出が描く写しと入れ替える
        const amp = shake * 40, sx = amp * Math.sin(t / 15), sy = amp * Math.cos(t / 11);
        host.fx3dLook(lightAt(t), sx, sy);
        const m = amp > .2 ? `${sx}px ${sy}px` : '';
        if (m !== shook) { shook = m; low.r.domElement.style.translate = high.r.domElement.style.translate = m; }
        if (t >= END) ended = true;
      } catch (e) {
        if (!host || !mounted) throw e;
        console.warn('[演出] 途中で描けない→切り上げ', e && e.message || e); failed = true; this.end = 0; low.r.clear(); high.r.clear();
      }
    },
    dispose() {
      high.r.localClippingEnabled = false;
      for (const x of [low, high]) { x.r.setRenderTarget(null); x.r.clear(); x.r.domElement.style.translate = ''; }
      for (const s of [lowScene, highScene]) s.traverse(o => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); for (const m of [o.material].flat()) { if (!m) continue; m.map?.dispose(); } });
    },
  };
  return api;
}

function blank(color) { const c = document.createElement('canvas'); c.width = 236; c.height = 344; const x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, 236, 344); return c; }
