// 種族ごとのレベル5以上の召喚の演出。属性は色だけを引数で変える。12-15 演出。まず 'warrior'＝戦士族。
// build({ host, race, attr, entry, cards })：札の動き・暗転・揺れは lab-tribe45.js の build() をそのまま使い、舞台（theme）だけをここで作る。約1.8秒。音はまだ
import { build as tribeBuild, kit } from './lab-tribe45.js?v=20261220000000';
import { THREE, LIGHT } from './lab-3d.js';

const { H, seg, io, out, inn, lerp, bump, plane, NOISE, UVV, ADD, canvasTex, rockTex, mask, puffs, shaftLight } = kit;

/* 属性の色：main＝主の色、light＝光の色、gain＝光の強さ。石や鉄の素地の色は、属性で変えない */
export const ATTR = {
  '闇': { main: '#7B3FC4', light: '#D9B3FF', gain: 1.2 },
  '光': { main: '#E0B73A', light: '#FFF1C4', gain: .8 },
  '地': { main: '#A0582A', light: '#EDB57C', gain: 1.15 },
  '水': { main: '#1F6FD0', light: '#A8E6FF', gain: 1 },
  '炎': { main: '#D8391F', light: '#FFB067', gain: .95 },
  '風': { main: '#1F9E6A', light: '#C4F5D0', gain: .95 },
};
function palette(attr) {
  const a = ATTR[attr] || ATTR['闇'], v = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const main = v(a.main), light = v(a.light), g = a.gain, mul = (c, k) => c.map(x => x * k * g);
  const deep = main.map(x => x ** 1.7);                                   // 光の芯より深い色（霧・すき間の底）
  const col = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);
  return { a, g, main, light, deep, mul, m: k => mul(main, k), l: k => mul(light, k), d: k => mul(deep, k), col, mainC: col(a.main), lightC: col(a.light) };
}

/* ---------- 戦士族：古い鍛冶場 ----------
   6素材：メイン背景＝石畳の床と、炉・高窓のある石壁／背景エフェクト＝窓から差す光と、机の上を流れる煙／メインオブジェクト＝召喚した札
          ／その横＝大金床と、振り下ろされる大槌／サブ＝火花・赤熱した鉄片・煤・吊り鎖と火かご／メインエフェクト＝一打の閃光・床の石が端まで波打つ・揺れ */

/* 立ちのぼる炎（芯は明るく、先は主の色） */
function fire(parent, w, h, seed, p, z = 0) {
  const u = { k: { value: 0 }, time: { value: 0 }, seed: { value: seed }, c0: { value: new THREE.Vector3(...p.m(1.15)) }, c1: { value: new THREE.Vector3(...p.l(1.2)) } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 4, 10).translate(0, h / 2, 0).rotateX(Math.PI / 2), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `varying vec2 v; uniform float time, seed; void main(){ v = uv; vec3 q = position; q.x += sin(uv.y * 6. - time * 8. + seed) * uv.y * ${(w * .1).toFixed(4)}; gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.); }`,
    fragmentShader: `varying vec2 v; uniform float k, time, seed; uniform vec3 c0, c1; ${NOISE}
      void main(){ float n = fb(vec2(v.x * 4. + seed, v.y * 3. - time * 3.4)), x = abs(v.x - .5 + (n - .5) * .3) * 2.;
        float s = 1. - x / max(.08, 1. - v.y * .8) + (n - .55) * 1.3 - v.y * .6;
        float al = smoothstep(0., .35, s) * smoothstep(0., .1, v.y) * k; if (al < .01) discard;
        gl_FragColor = vec4(mix(c0, c1, smoothstep(.35, 1., s) * (1. - v.y)), al); }` }));
  m.position.z = z; m.renderOrder = 1.5; parent.add(m);
  return { m, u };
}

/* 石畳：大きさのふぞろいな角石。中心から外へ組み上がり、一打で端まで波打つ */
function flags(parent, U, mat) {
  const cells = [];
  for (let j = -5; j <= 5; j++) {
    let x = -3.3 + H(j + 40) * .4;
    for (let i = 0; x < 3.2; i++) {
      const w = .42 + H(j * 31 + i) * .34, cx = x + w / 2, cy = j * .46, r = Math.hypot(cx, cy * 1.08); x += w;
      if (r < 2.55) cells.push({ x: cx * U, y: cy * U, w, r, delay: r * 110 + H(j * 17 + i) * 70, tip: H(j * 7 + i * 3) - .5, h: H(j * 3 + i * 11) });
    }
  }
  const geo = new THREE.BoxGeometry(1, 1, 1, 1, 1, 1).translate(0, 0, -.5);
  const m = new THREE.InstancedMesh(geo, mat, cells.length); m.frustumCulled = false; parent.add(m);
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  cells.forEach((c, i) => m.setColorAt(i, col.setScalar(.72 + c.h * .5)));
  return (t, SLAM) => {
    cells.forEach((c, i) => {
      const up = out(seg(t, 20 + c.delay, 260 + c.delay)), down = io(seg(t, 1440 + (2.6 - c.r) * 70, 1710 + (2.6 - c.r) * 30)), v = up * (1 - down);
      const wave = bump(t, SLAM + c.r * 100, SLAM + 220 + c.r * 100) * Math.max(0, Math.min(1, (c.r - .75) / .45));   // 札の下と周りは動かさない
      dummy.position.set(c.x, c.y, -U * .6 * (1 - v) + wave * U * .24 * (1 - c.r / 3.6) - c.h * U * .012);
      dummy.rotation.set(c.tip * (1 - up) * 1.4 + wave * c.y / U * .16, -c.tip * (1 - up) * 1.4 - wave * c.x / U * .16, c.tip * .03);
      dummy.scale.set(v > .02 ? U * (c.w - .045) : 0, U * .415, U * .2); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  };
}

/* 石のすき間の底で燃える地脈（属性の色） */
function veins(parent, U, p) {
  const u = { k: { value: 0 }, time: { value: 0 }, burst: { value: 0 }, c0: { value: new THREE.Vector3(...p.d(.9)) }, c1: { value: new THREE.Vector3(...p.m(1.25)) }, c2: { value: new THREE.Vector3(...p.l(1.1)) } };
  const m = plane(U * 6.6, U * 5.6, u, 'varying vec2 q; void main(){ q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    `varying vec2 q; uniform float k, time, burst; uniform vec3 c0, c1, c2; ${NOISE}
      void main(){ vec2 p = q / ${U.toFixed(4)}; float r = length(p * vec2(1., 1.08));
        float n = fb(p * 2.3 + vec2(time * .35, -time * .2)), hot = smoothstep(.42, .8, n);
        float ring = exp(-pow((r - burst * 3.) * 2.2, 2.)) * step(.001, burst) * (1. - burst);
        vec3 col = mix(c0 * .35, c1, hot) + c2 * (ring * 1.2 + smoothstep(.7, .9, n) * .4);
        col *= .45 + .55 * smoothstep(.45, 1.2, r);                        // 札の下は控えめに
        float al = (1. - smoothstep(2.0, 2.9, r)) * k; if (al < .01) discard;
        gl_FragColor = vec4(min(col, vec3(1.)), al); }`);
  m.position.z = -U * .09; m.renderOrder = -3; parent.add(m);
  return { m, u };
}

/* 奥の石壁：積み石。中央に炉の口、左右に尖った高窓。下から順に組み上がる */
const inArch = (x, z, cx, z0, hw, h) => Math.abs(x - cx) < hw && z > z0 && z < z0 + h + Math.sqrt(Math.max(0, hw * hw - (x - cx) ** 2)) * .9;
function wall(parent, U, mat, trim) {
  const g = new THREE.Group(); parent.add(g);
  const blocks = [];
  for (let row = 0; row < 10; row++) {
    let x = -3.3 - H(row + 3) * .3;
    for (let i = 0; x < 3.3; i++) {
      const w = .36 + H(row * 23 + i) * .28, cx = x + w / 2, z = row * .23 + .115; x += w;
      if (inArch(cx, z, 0, -.1, .86, .72) || inArch(cx, z, -2.05, .52, .42, .78) || inArch(cx, z, 2.05, .52, .42, .78)) continue;
      if (row > 6 && H(row * 11 + i * 5) < (row - 6) * .22 + Math.abs(cx) * .03) continue;      // 上は崩れている
      blocks.push({ x: cx, z, w, d: .22 + H(row + i * 13) * .09, h: H(row * 5 + i), delay: row * 38 + Math.abs(cx) * 30 });
    }
  }
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, blocks.length); m.frustumCulled = false; g.add(m);
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  blocks.forEach((b, i) => m.setColorAt(i, col.setScalar(.62 + b.h * .55)));
  /* アーチの迫石（窓と炉の縁） */
  const arch = (cx, z0, hw, h, n, s) => {
    const list = [];
    for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; list.push([cx - Math.cos(a) * hw, z0 + h + Math.sin(a) * hw * .9, Math.PI / 2 - a]); }
    for (let z = z0 + .08; z < z0 + h - .05; z += .2) for (const sx of [-1, 1]) list.push([cx + sx * hw, z, 0]);
    for (const [x, z, r] of list) { const b = new THREE.Mesh(new THREE.BoxGeometry(U * s, U * .34, U * .19), trim); b.position.set(x * U, -U * .04, z * U); b.rotation.y = r; g.add(b); }
  };
  arch(0, 0, .9, .72, 11, .17); arch(-2.05, .52, .45, .78, 8, .13); arch(2.05, .52, .45, .78, 8, .13);
  return { g, rise(t) {
    blocks.forEach((b, i) => {
      const up = out(seg(t, 40 + b.delay, 300 + b.delay)), down = io(seg(t, 1460 + (2.4 - b.z) * 60, 1730));
      const v = up * (1 - down);
      dummy.position.set(b.x * U, (1 - up) * U * .5 * (b.h - .5), b.z * U - U * 2.6 * (1 - v)); dummy.rotation.set((1 - up) * (b.h - .5) * 2, 0, (1 - up) * (b.h - .5));
      dummy.scale.set(v > .02 ? U * (b.w - .025) : 0, U * b.d, U * .212); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    const v = out(seg(t, 220, 520)) * (1 - io(seg(t, 1500, 1730)));
    for (const o of g.children) if (o !== m) { o.visible = v > .02; o.scale.setScalar(Math.min(1, v * 1.4)); }
  } };
}

/* 高窓の硝子：鉛の格子と、奥の明かり（白黒で描き、色は属性で掛ける） */
const paneTex = () => canvasTex(192, 384, (x, w, h) => {
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ffffff'); g.addColorStop(.55, '#b9b9b9'); g.addColorStop(1, '#3c3c3c'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 160; i++) { x.fillStyle = H(i) > .5 ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.28)'; x.fillRect(H(i + 1) * w, H(i + 2) * h, 8 + H(i + 3) * 26, 10 + H(i + 4) * 30); }
  x.strokeStyle = '#141014'; x.lineWidth = 7; for (let k = -10; k < 14; k++) { x.beginPath(); x.moveTo(0, k * 52); x.lineTo(w, k * 52 + 128); x.stroke(); x.beginPath(); x.moveTo(w, k * 52); x.lineTo(0, k * 52 + 128); x.stroke(); }
  x.lineWidth = 12; x.beginPath(); x.moveTo(w / 2, 0); x.lineTo(w / 2, h); x.stroke();
});
function window_(parent, U, x, map, p) {
  const s = new THREE.Shape(), hw = .43 * U, h = .8 * U;
  s.moveTo(-hw, 0); s.lineTo(-hw, h); s.quadraticCurveTo(-hw, h + hw * 1.05, 0, h + hw * 1.05); s.quadraticCurveTo(hw, h + hw * 1.05, hw, h); s.lineTo(hw, 0);
  const geo = new THREE.ShapeGeometry(s, 16), uv = geo.attributes.uv, pos = geo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / (hw * 2) + .5, pos.getY(i) / (h + hw * 1.05));
  geo.rotateX(Math.PI / 2);
  const u = { k: { value: 0 }, map: { value: map }, c0: { value: new THREE.Vector3(...p.d(.8)) }, c1: { value: new THREE.Vector3(...p.m(1.15)) }, c2: { value: new THREE.Vector3(...p.l(1.05)) } };
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, side: THREE.DoubleSide, vertexShader: UVV,
    fragmentShader: 'varying vec2 v; uniform float k; uniform sampler2D map; uniform vec3 c0, c1, c2; void main(){ float g = texture2D(map, v).r; vec3 col = mix(c0, c1, smoothstep(.02, .45, g)); col = mix(col, c2, smoothstep(.5, .95, g)); gl_FragColor = vec4(min(col, vec3(1.)), k); }' }));
  m.position.set(x * U, U * .09, .52 * U); parent.add(m);
  return { m, u };
}

/* 打ち面の焼け：打つ点が熱く、まわりは黒く冷える（むらのある火色） */
const heatTex = () => canvasTex(256, 128, (x, w, h) => {
  x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
  const g = x.createRadialGradient(w * .66, h * .5, 2, w * .66, h * .5, w * .42); g.addColorStop(0, '#fff'); g.addColorStop(.35, '#8a8a8a'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { x.fillStyle = H(i + 9) > .55 ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.45)'; const r = 2 + H(i + 10) * 9; x.beginPath(); x.ellipse(H(i + 11) * w, H(i + 12) * h, r, r * .45, H(i + 13) * 3, 0, 6.3); x.fill(); }
});

/* 大金床：横から見た形を厚く押し出す（角・胴・腰・足）。下に切り株の台 */
function anvil(parent, U, steel, face, wood, band) {
  const g = new THREE.Group(), s = new THREE.Shape();
  const P = (x, z) => [x * U, z * U];
  s.moveTo(...P(-1.42, .86)); s.quadraticCurveTo(...P(-1.0, .58), ...P(-.62, .6)); s.lineTo(...P(-.5, .6)); s.quadraticCurveTo(...P(-.24, .5), ...P(-.3, .28));
  s.quadraticCurveTo(...P(-.36, .14), ...P(-.66, .1)); s.lineTo(...P(-.66, 0)); s.lineTo(...P(-.24, 0)); s.quadraticCurveTo(...P(0, .14), ...P(.24, 0)); s.lineTo(...P(.66, 0)); s.lineTo(...P(.66, .1));
  s.quadraticCurveTo(...P(.36, .14), ...P(.3, .28)); s.quadraticCurveTo(...P(.26, .52), ...P(.6, .62)); s.lineTo(...P(.98, .62)); s.lineTo(...P(.98, .9)); s.lineTo(...P(-.56, .9)); s.quadraticCurveTo(...P(-1.0, .93), ...P(-1.42, .86));
  const geo = new THREE.ExtrudeGeometry(s, { depth: U * .46, bevelEnabled: true, bevelThickness: U * .05, bevelSize: U * .035, bevelSegments: 2, curveSegments: 16 }).translate(0, 0, -U * .23).rotateX(Math.PI / 2);
  const body = new THREE.Mesh(geo, steel); body.position.z = U * .24; g.add(body);
  const top = new THREE.Mesh(new THREE.BoxGeometry(U * 1.5, U * .5, U * .07), face); top.position.set(U * .2, 0, U * 1.165); g.add(top);
  const stump = new THREE.Mesh(new THREE.CylinderGeometry(U * .6, U * .7, U * .3, 14, 2).rotateX(Math.PI / 2).translate(0, 0, U * .13), wood); stump.scale.y = .72; g.add(stump);
  for (const z of [.07, .22]) { const t = new THREE.Mesh(new THREE.TorusGeometry(U * .65, U * .03, 8, 36), band); t.position.z = U * z; t.scale.y = .72; g.add(t); }
  parent.add(g); return g;
}

/* 大槌：角を落とした鉄の頭と、革を巻いた柄。支点は柄の手元、頭は −x の先 */
function hammer(parent, U, steel, face, wood, leather, band) {
  const g = new THREE.Group(), L = 1.75 * U, o = new THREE.Shape(), a = .24 * U, c = .08 * U;
  o.moveTo(-a + c, -a); o.lineTo(a - c, -a); o.lineTo(a, -a + c); o.lineTo(a, a - c); o.lineTo(a - c, a); o.lineTo(-a + c, a); o.lineTo(-a, a - c); o.lineTo(-a, -a + c); o.closePath();
  const head = new THREE.Mesh(new THREE.ExtrudeGeometry(o, { depth: U * .66, bevelEnabled: true, bevelThickness: U * .035, bevelSize: U * .03, bevelSegments: 2 }).translate(0, 0, -U * .33), steel);
  head.position.x = -L; g.add(head);
  for (const z of [-.36, .36]) { const f = new THREE.Mesh(new THREE.BoxGeometry(U * .38, U * .38, U * .06), face); f.position.set(-L, 0, U * z); g.add(f); }
  for (const z of [-.2, .2]) { const t = new THREE.Mesh(new THREE.BoxGeometry(U * .53, U * .53, U * .07), band); t.position.set(-L, 0, U * z); g.add(t); }
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(U * .075, U * .09, L, 14).rotateZ(Math.PI / 2).translate(-L / 2, 0, 0), wood); g.add(handle);
  for (let i = 0; i < 6; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(U * .093, U * .022, 8, 20), leather); t.rotation.y = Math.PI / 2; t.position.x = -U * (.08 + i * .085); g.add(t); }
  const knob = new THREE.Mesh(new THREE.SphereGeometry(U * .13, 16, 12), band); g.add(knob);
  parent.add(g); return { g, L };
}

/* 吊り鎖と鉤 */
function chain(parent, U, iron, n) {
  const g = new THREE.Group(), geo = new THREE.TorusGeometry(U * .085, U * .024, 8, 16);
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(geo, iron); m.scale.y = 1.45; m.rotation.set(Math.PI / 2, i % 2 ? Math.PI / 2 : 0, 0, 'ZXY'); m.rotation.set(Math.PI / 2, 0, i % 2 ? Math.PI / 2 : 0, 'ZXY'); m.position.z = -i * U * .19; g.add(m); }
  const hook = new THREE.Mesh(new THREE.TorusGeometry(U * .17, U * .04, 8, 24, Math.PI * 1.45), iron); hook.rotation.x = Math.PI / 2; hook.position.z = -n * U * .19 - U * .12; g.add(hook);
  parent.add(g); return g;
}

/* 火かご：三本足の鉄の鉢 */
function brazier(parent, U, iron, p, seed) {
  const g = new THREE.Group();
  const bowl = new THREE.Mesh(new THREE.LatheGeometry([[.02, 0], [.2, .03], [.31, .14], [.34, .27], [.3, .28]].map(([r, z]) => new THREE.Vector2(r * U, z * U)), 20).rotateX(Math.PI / 2), iron); bowl.material.side = THREE.DoubleSide; bowl.position.z = U * .42; g.add(bowl);
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + .5, leg = new THREE.Mesh(new THREE.CylinderGeometry(U * .025, U * .035, U * .52, 8).rotateX(Math.PI / 2), iron); leg.position.set(Math.cos(a) * U * .19, Math.sin(a) * U * .19, U * .24); leg.rotation.set(Math.sin(a) * .28, -Math.cos(a) * .28, 0); g.add(leg); }
  const flames = [0, 1, 2].map(i => { const f = fire(g, U * (.62 - i * .1), U * (.85 - i * .12), seed + i * 7, p, U * .66); f.m.rotation.z = i * 1.047; return f; });
  parent.add(g); return { g, flames };
}

function smith({ here, U, SLAM, deg }, p) {
  mask(here, U * 10, { value: new THREE.Vector2(U * 2.9, U * 2.5) });          // 石畳の下の地脈が見えるように、まん中は抜く
  /* 奥の空気：壁の向こうを暗く沈める（属性で明るさは変えない） */
  const backU = { k: { value: 0 }, c: { value: new THREE.Vector3(...p.d(.3)) } };
  const back = plane(U * 7.6, U * 2.9, backU, UVV, 'varying vec2 v; uniform float k; uniform vec3 c; void main(){ float al = (1. - smoothstep(.45, 1., v.y)) * smoothstep(0., .22, v.x) * smoothstep(0., .22, 1. - v.x) * .9 * k; if (al < .01) discard; gl_FragColor = vec4(mix(c, vec3(.012, .01, .016), smoothstep(.0, .6, v.y)), al); }');
  back.rotation.x = Math.PI / 2; back.position.set(0, U * 2.75, U * 1.4); back.renderOrder = -2.5; here.add(back);

  const std = o => new THREE.MeshStandardMaterial(o);
  const stoneMap = rockTex('#6e6a68', 'rgba(215,205,195,.45)');
  const floorMat = std({ map: stoneMap, roughness: .86, metalness: .08, envMapIntensity: .55 });
  const wallMat = std({ map: stoneMap, roughness: .92, metalness: .03, envMapIntensity: .45, color: 0xb9b2ac });
  const trim = std({ map: stoneMap, roughness: .8, metalness: .1, envMapIntensity: .8, color: 0xd8cfc4 });
  const steel = std({ color: 0x7d8290, metalness: .92, roughness: .34, envMapIntensity: 1.7, emissive: 0x0a0a10 });
  const face = std({ color: 0xc6c9d2, metalness: .95, roughness: .16, envMapIntensity: 2.2, emissive: p.mainC, emissiveIntensity: 0, emissiveMap: heatTex() });
  const iron = std({ color: 0x55525a, metalness: .85, roughness: .45, envMapIntensity: 1.4 });
  const wood = std({ map: rockTex('#6b4427', 'rgba(190,140,90,.4)'), roughness: .75, metalness: .02 });
  const leather = std({ color: 0x4a2a1a, roughness: .65, metalness: .15 });

  const floorUp = flags(here, U, floorMat);
  const vein = veins(here, U, p);
  const back3 = new THREE.Group(); back3.position.y = U * 2.3; here.add(back3);
  const walls = wall(back3, U, wallMat, trim);
  const map = paneTex(), panes = [-2.05, 2.05].map(x => window_(back3, U, x, map, p));
  const hearth = [-.52, -.24, .05, .3, .54].map((x, i) => { const f = fire(back3, U * .55, U * (1.15 - Math.abs(x) * .7), i * 3.1, p); f.m.position.set(x * U, U * (.13 + (i % 2) * .03), 0); return f; });
  const beams = [-1, 1].map((s, i) => shaftLight(here, new THREE.Vector3(s * U * 2.05, U * 2.28, U * 1.5), new THREE.Vector3(s * U * .75, -U * .1, U * .04), U * .6, U * 1.25, p.l(.62), i * 4));

  const block = anvil(here, U, steel, face, wood, iron); block.position.set(-U * .06, U * 1.25, 0);
  const maul = hammer(here, U, steel, face, wood, leather, iron);
  const chains = [-1, 1].map(s => ({ s, g: chain(here, U, iron, 9) }));
  const fires = [-1, 1].map((s, i) => ({ s, ...brazier(here, U, iron, p, i * 11) }));

  const NC = LIGHT ? 24 : 40, hot = std({ color: 0x35303a, metalness: .8, roughness: .4, emissive: p.mainC, emissiveIntensity: 1.6 }), chips = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1, 0), hot, NC), dummy = new THREE.Object3D();
  chips.frustumCulled = false; here.add(chips);
  const smoke = puffs(here, LIGHT ? 44 : 80, deg);
  const forge = new THREE.PointLight(p.mainC, 0, U * 9, 1.4); forge.position.set(0, U * 1.9, U * .8); here.add(forge);
  const floorLamp = new THREE.PointLight(p.mainC, 0, U * 8, 1.4); floorLamp.position.set(0, -U * 1.3, U * .7); here.add(floorLamp);
  const flash = new THREE.PointLight(p.lightC, 0, U * 12, 1.3); flash.position.set(U * .2, U * .5, U * 2); here.add(flash);

  const TOP = U * 1.21;                                                            // 金床の打ち面の高さ
  const hit = new THREE.Vector3(-U * .06 + U * .42, U * 1.25, TOP);

  return {
    rim: p.l(1.5),
    dust: [p.d(.5), p.l(2.6)],
    lights: [0x8d8890, 0xf3e8da],
    quakes: [[300, 4, 220], [620, 3, 200], [SLAM, 9, 520]],
    paint(t, time) {
      const k = io(seg(t, 0, 240)) * (1 - io(seg(t, 1500, 1790))), burst = bump(t, SLAM - 10, SLAM + 420);
      backU.k.value = k; back.visible = k > .004;
      floorUp(t, SLAM);
      vein.u.k.value = k; vein.u.time.value = time; vein.u.burst.value = seg(t, SLAM, SLAM + 430) % 1; vein.m.visible = k > .004;
      walls.rise(t);
      const lit = out(seg(t, 200, 560)) * (1 - io(seg(t, 1470, 1720)));
      for (const w of panes) { w.u.k.value = lit; w.m.visible = lit > .01; }
      for (const f of hearth) { f.u.k.value = (lit * (.85 + .15 * Math.sin(time * 17 + f.u.seed.value)) + burst * .3) * (1 - seg(t, 1430, 1560)); f.u.time.value = time; f.m.visible = lit > .01; }
      for (const b of beams) { b.u.k.value = lit * (.55 + burst * .45); b.u.time.value = time; b.m.visible = lit > .01; }
      /* 大金床：地面を割ってせり上がり、一打で沈んで跳ねる */
      { const up = out(seg(t, 160, 620)), down = io(seg(t, 1460, 1750)), jolt = t > SLAM ? Math.exp(-(t - SLAM) / 70) * Math.sin((t - SLAM) / 22) : 0;
        block.position.z = -U * 1.6 * (1 - up * (1 - down)) - jolt * U * .08; block.visible = up > .01 && down < .99;
        face.emissiveIntensity = .25 * up + 1.9 * bump(t, SLAM - 20, SLAM + 420); }
      /* 大槌：現れて、大きく振りかぶり、札の着地と同じ瞬間に打ち下ろす */
      { const show = out(seg(t, 260, 540)), raise = io(seg(t, 420, 1100)), strike = inn(seg(t, 1140, SLAM)), bounce = bump(t, SLAM, SLAM + 300) * .28, gone = io(seg(t, 1450, 1720));
        const a = (.35 + raise * 1.15) * (1 - strike) + bounce + gone * .7;
        maul.g.visible = show > .01 && gone < .99;
        maul.g.position.set(hit.x + maul.L + gone * U * 2.2, hit.y, hit.z + U * .36 + (1 - show) * U * 1.6);
        maul.g.rotation.set(0, a, 0);
        maul.g.scale.setScalar(show); }
      for (const c of chains) { const up = out(seg(t, 240, 700)), down = io(seg(t, 1440, 1720)), sway = Math.sin(t / 210 + c.s) * .07 + (t > SLAM ? Math.exp(-(t - SLAM) / 220) * Math.sin((t - SLAM) / 55) * .22 * c.s : 0);
        c.g.visible = up > .01 && down < .99; c.g.position.set(c.s * U * 1.42, U * 1.95, U * 3.05); c.g.rotation.set(0, sway, 0); c.g.scale.setScalar(up * (1 - seg(t, 1430, 1580)) + .001); }
      for (const f of fires) { const up = out(seg(t, 200 + (f.s > 0 ? 60 : 0), 600 + (f.s > 0 ? 60 : 0))), down = io(seg(t, 1450, 1730));
        f.g.visible = up > .01 && down < .99; f.g.position.set(f.s * U * 1.9, U * .42, -U * 1.3 * (1 - up * (1 - down)));
        for (const q of f.flames) { q.u.k.value = up * (1 - down) * (.8 + .2 * Math.sin(time * 19 + q.u.seed.value)) + burst * .25; q.u.time.value = time; q.m.scale.z = 1 + burst * .5; } }
      for (let i = 0; i < NC; i++) {                                             // 赤熱した鉄片が金床から弾ける
        const born = SLAM + H(i + 30) * 60, q = seg(t, born, born + 340 + H(i + 31) * 200), a = H(i + 32) * 6.283, r = U * (.2 + out(q) * (.8 + H(i + 33) * 1.5));
        dummy.position.set(hit.x + Math.cos(a) * r, hit.y + Math.sin(a) * r * .75, Math.max(U * .05, hit.z + U * (q * (2.6 + H(i + 34) * 2.6) - q * q * (3.6 + H(i + 34) * 2.6))));
        dummy.rotation.set(q * 9 + i, q * 7 + i * 2, i); dummy.scale.setScalar(q > 0 && q < 1 ? U * (.03 + H(i + 35) ** 2 * .09) * (1 - q * .5) : 0); dummy.updateMatrix(); chips.setMatrixAt(i, dummy.matrix);
      }
      chips.instanceMatrix.needsUpdate = true;
      for (let n = 0; n < smoke.n; n++) {
        if (n % 4 === 1 || n % 4 === 2) {                                        // 机の上を流れる煙
          const born = H(n + 500) * 1100, q = seg(t, born, born + 620 + H(n + 501) * 380); if (q <= 0 || q >= 1) { smoke.off(n); continue; }
          const lane = (H(n + 502) - .5) * U * 4.6, x = lerp(-2.8, 2.8, (H(n + 503) * .6 + q * .45) % 1) * U;
          smoke.put(n, x, lane, .05 + H(n + 504) * U * .22, U * (.7 + H(n + 505)), Math.sin(q * Math.PI) * .5 * k, q * .6, p.d(.22), p.m(.6), (H(n + 506) - .5) * .7);
        } else if (n % 4 === 3) {                                                // 炉の上へ昇る煤
          const born = 150 + H(n + 520) * 950, q = seg(t, born, born + 700); if (q <= 0 || q >= 1) { smoke.off(n); continue; }
          smoke.put(n, (H(n + 521) - .5) * U * 3.6, U * (2.0 + H(n + 522) * .3), U * (.7 + q * 1.7), U * (.45 + q * .75), Math.sin(q * Math.PI) * .6 * k, q, [.015, .012, .016], [.13, .115, .125], q * 2);
        } else {                                                                 // 一打の衝撃で外へ押し出される土ぼこり
          const born = SLAM + H(n + 510) * 80, q = seg(t, born, born + 420 + H(n + 511) * 200); if (q <= 0 || q >= 1) { smoke.off(n); continue; }
          const a = H(n + 512) * 6.283, r = U * (.75 + out(q) * (1.0 + H(n + 513) * 1.1));
          smoke.put(n, Math.cos(a) * r, Math.sin(a) * r * .9, .07 + out(q) * U * H(n + 514) * .5, U * (.55 + q * .8), (1 - q) * .85, q * .8, p.d(.45), p.l(.75), a);
        }
      }
      forge.intensity = U * U * (7 * lit + 8 * burst);
      floorLamp.intensity = U * U * (3.5 * lit + 7 * burst);
      flash.intensity = 20 * U * U * burst;
    },
    motes(t, motes) {
      const k = seg(t, 160, 420) * (1 - seg(t, 1450, 1720));
      for (let n = 0; n < (LIGHT ? 44 : 80); n++) {                              // 炉と火かごから舞う火の粉
        const from = n % 3, born = 160 + H(n + 60) * 1150, q = seg(t, born, born + 520 + H(n + 61) * 320); if (q <= 0 || q >= 1) continue;
        const bx = from === 0 ? (H(n + 62) - .5) * U * 1.2 : (from === 1 ? -1.9 : 1.9) * U + (H(n + 62) - .5) * U * .3, by = from === 0 ? U * 2.3 : U * .42;
        motes.put(bx + Math.sin(q * 6 + n) * U * .12, by - q * U * .2, U * (.5 + q * (.8 + H(n + 63))), U * (.018 + H(n + 64) * .035), n % 2 ? p.l(2.4) : p.m(3), Math.sin(q * Math.PI) * k);
      }
      for (const [t0, n0, big] of [[560, 24, .45], [SLAM, LIGHT ? 90 : 170, 1]]) {  // 火花：打った点から山なりに飛び、尾を引く
        const q0 = seg(t, t0, t0 + 480); if (q0 <= 0 || q0 >= 1) continue;
        for (let n = 0; n < n0; n++) {
          const a = H(n + t0) * 6.283, sp = (.5 + H(n + t0 + 1) * 2.1) * big, up = 1.2 + H(n + t0 + 2) * 3.4 * big;
          const q = seg(t, t0 + H(n + 3) * 50, t0 + 250 + H(n + t0 + 4) * 230); if (q <= 0 || q >= 1) continue;
          for (let j = 0; j < (LIGHT ? 2 : 3); j++) {
            const s = Math.max(0, q - j * .035), r = sp * out(s);
            motes.put(hit.x + Math.cos(a) * r * U, hit.y + Math.sin(a) * r * U * .7, Math.max(.03, hit.z + U * (up * s - (up * .9 + 1.2) * s * s)), U * (.052 - j * .012) * (n % 7 ? 1 : 1.8), j ? p.m(3.4) : p.l(3.2), (1 - q) * (1 - j * .25));
          }
        }
      }
    },
  };
}

export const RACE = { warrior: { label: '戦士族', theme: smith } };

export function build(ctx) {
  const race = RACE[ctx.race] || RACE.warrior, p = palette(ctx.attr);
  return tribeBuild({ ...ctx, kind: 'race', dur: 1800, theme: e => race.theme(e, p) });
}
