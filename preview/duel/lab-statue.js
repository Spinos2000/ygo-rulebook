// 盤の駒（魔法使い・ドラゴン・戦士）。形は自分たちで組み立て、色と肌理（布・金属・革・肌・鱗・角など）はこのファイルのコードで作る（外の画像や素材は使わない）。
// 全身の骨で動く（台座は動かない）。盤では面の少ない版、拡大の瞬間と「近くで見る」は細かい版。前は +z、台座の上面は y=.3
import { THREE } from './lab-3d.js';

const V = (x, y, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI;
export const bumpScale = { value: 1 }; // 画面の1単位が何pxか（描く直前に入れる）

/* ---------- 石の肌 ---------- */
const NOISE = `
float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h31(i), h31(i+vec3(1,0,0)), f.x), mix(h31(i+vec3(0,1,0)), h31(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i+vec3(0,0,1)), h31(i+vec3(1,0,1)), f.x), mix(h31(i+vec3(0,1,1)), h31(i+vec3(1,1,1)), f.x), f.y), f.z); }
float fb(vec3 p){ float s = 0., w = .5; for (int i = 0; i < 4; i++) { s += w * vn(p); p = p * 2.13 + 7.1; w *= .5; } return s; }
`;
// 肌理の種類：0 石／1 布／2 金属／3 革／4 肌／5 鱗／6 角・牙／7 翼の膜／8 毛／9 木
export function surfaceMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .7, metalness: 0 });
  m.onBeforeCompile = s => {
    s.uniforms.uPx = bumpScale;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aCol; attribute vec4 aPrm; varying vec3 vObj, vCol; varying vec4 vPrm; varying float vUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position; vCol = aCol; vPrm = aPrm; vUp = normal.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj, vCol; varying vec4 vPrm; varying float vUp; uniform float uPx;\nfloat gH = 0., gR = 0.;\n' + NOISE + `
float cellEdge(vec3 p){ vec3 i = floor(p), f = fract(p); float a = 8., b = 8.; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { vec3 g = vec3(x, y, z), o = g + vec3(h31(i + g), h31(i + g + 7.), h31(i + g + 13.)) - f; float d = dot(o, o); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return sqrt(b) - sqrt(a); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        int kind = int(vPrm.z + .5); float broad = fb(vObj * 5.), t = 1.;
        if (kind == 0) { float vein = pow(1. - abs(vn(vObj * 4. + broad * 3.) * 2. - 1.), 14.); t = .8 + .4 * fb(vObj * 8.) + vein * .12; gH = fb(vObj * 6.); gR = (broad - .5) * .3; }
        else if (kind == 1) { float weave = vn(vObj * 75.) - .5; t = .86 + .26 * broad + weave * .1; gH = weave * .12 + fb(vObj * 14.) * .3; gR = (fb(vObj * 9.) - .5) * .2; }
        else if (kind == 2) { float scr = vn(vec3(vObj.x * 60., vObj.y * 5., vObj.z * 60.)), dirt = smoothstep(.52, .78, fb(vObj * 4. + 9.)); t = .9 + .22 * scr - dirt * .28; gH = scr * .1; gR = dirt * .3 + (scr - .5) * .18; }
        else if (kind == 3) { float grain = cellEdge(vObj * 26.); t = .8 + .3 * broad + grain * .22; gH = grain * .35; gR = (broad - .5) * .35; }
        else if (kind == 4) { t = .92 + .16 * fb(vObj * 16.); gH = vn(vObj * 40.) * .08; }
        else if (kind == 5) { float e = cellEdge(vObj * vec3(17., 17., 13.)); t = (.52 + .6 * smoothstep(.0, .3, e)) * (.84 + .34 * broad); gH = smoothstep(0., .45, e) * .9; gR = -e * .3; }
        else if (kind == 6) { float rg = sin(vObj.y * 85. + vObj.z * 70. + broad * 5.); t = .84 + .2 * broad + rg * .1; gH = rg * .18; }
        else if (kind == 7) { float v = pow(1. - abs(vn(vObj * vec3(9., 9., 16.) + broad * 2.) * 2. - 1.), 6.); t = .82 + .3 * broad - v * .28; gH = v * .4; }
        else if (kind == 8) { float st = vn(vec3(vObj.x * 90., vObj.y * 7., vObj.z * 90.)); t = .72 + .55 * st; gH = st * .3; }
        else { float g = vn(vec3(vObj.x * 45., vObj.y * 4., vObj.z * 45.)); t = .65 + .65 * g; gH = g * .25; }
        diffuseColor.rgb = vCol * t * (.7 + .3 * smoothstep(-.7, .75, vUp));`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(vPrm.x + gR, .08, 1.);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vPrm.y;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float hh = gH * vPrm.w * uPx; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
        normal = normalize(abs(det) * normal - sign(det) * (dFdx(hh) * r1 + dFdy(hh) * r2));`);
  };
  return m;
}

/* 部品の名前 → [色, 粗さ, 金属, 肌理の種類, 凹凸の深さ]。本体は種族ごと、台座だけ属性の色 */
const COMMON = { skin: [0xc99777, .62, 0, 4, .008], hair: [0xd9d5cc, .55, 0, 8, .014], eyew: [0xe8e4da, .3, 0, 4, 0], iris: [0x2b4a6a, .15, 0, 4, 0], lip: [0x95564c, .5, 0, 4, .004], gold: [0xd4a646, .34, .9, 2, .008], leather: [0x5a3820, .66, 0, 3, .016], wood: [0x6a4326, .6, 0, 9, .012] };
const PALETTE = {
  魔法使い族: { robe: [0x22577a, .85, 0, 1, .012], mantle: [0x6d1f30, .8, 0, 1, .012], trousers: [0xcbb894, .85, 0, 1, .01], steel: [0xbfc6d0, .3, .9, 2, .008] },
  戦士族: { steel: [0xaeb6c2, .34, .92, 2, .01], blade: [0xe4e9f0, .16, 1, 2, .004], brass: [0xc49344, .38, .88, 2, .01], cape: [0x2e5d3a, .82, 0, 1, .012], cloth: [0x8c2f28, .85, 0, 1, .012], plume: [0xb3342a, .6, 0, 8, .016], hair: [0x4a2f1c, .55, 0, 8, .014] },
  ドラゴン族: { scale: [0x3f7a4a, .46, .12, 5, .026], belly: [0xcfae6c, .52, .08, 6, .014], membrane: [0xa4502f, .62, 0, 7, .014], horn: [0xe0cfa6, .36, .05, 6, .01], claw: [0x2e2620, .3, .1, 6, .006], tooth: [0xf1ead8, .22, .05, 6, .003] },
};
function surfaces(race, attr) {
  const [tint] = ATTR[attr] || ATTR.地, mix = (a, t) => new THREE.Color(a).lerp(new THREE.Color(tint), t).getHex();
  return { ...COMMON, ...PALETTE[race], base: [mix(0x38343a, .38), .6, .15, 0, .026], pdark: [mix(0x4e4a46, .45), .8, .05, 0, .018], ptrim: [mix(0xd6c49a, .3), .42, .55, 2, .01] };
}
/** 部品の仮の名前（stone・dark・trim・metal）を種族の素材へ */
const NAMES = { 魔法使い族: { stone: 'robe', dark: 'mantle', trim: 'gold', metal: 'steel' }, 戦士族: { stone: 'steel', dark: 'leather', trim: 'brass', metal: 'blade' }, ドラゴン族: { stone: 'scale', dark: 'membrane', trim: 'horn', metal: 'tooth' } };

/* ---------- 形の道具 ----------
   どの形も「どの骨に付くか」を持つ。最後に材質ごとに1つの SkinnedMesh へまとめる（駒1体の描画は数回） */
const hash = (x, y, z) => { const v = Math.sin(x * 91.7 + y * 47.3 + z * 63.1) * 43758.5453; return v - Math.floor(v); };
function weather(g, a) {
  const p = g.attributes.position, key = v => Math.round(v * 200) / 200;
  for (let i = 0; i < p.count; i++) { const x = key(p.getX(i)), y = key(p.getY(i)), z = key(p.getZ(i)); p.setXYZ(i, p.getX(i) + (hash(x, y, z) - .5) * a, p.getY(i) + (hash(y, z, x) - .5) * a, p.getZ(i) + (hash(z, x, y) - .5) * a); }
  return g;
}
function kit(hi) {
  const parts = [], bones = [], at = new Map();
  /** 骨：親の骨と、立ち姿での位置（像全体の座標） */
  const bone = (name, parent, p) => {
    const b = new THREE.Bone(), from = parent ? at.get(parent) : [0, 0, 0]; b.name = name; b.position.set(p[0] - from[0], p[1] - from[1], p[2] - from[2]);
    if (parent) bones.find(o => o.name === parent).add(b); bones.push(b); at.set(name, p);
  };
  const put = (b, geo, m, pos, rot, scale, rough = true) => {
    const o = new THREE.Object3D(); if (pos) o.position.set(...pos); if (rot) o.rotation.set(...rot); if (scale) o.scale.set(...scale); o.updateMatrix();
    geo.applyMatrix4(o.matrix); const g = geo.index ? geo.toNonIndexed() : geo; if (rough && hi) weather(g, .004);
    parts.push({ g, m, bone: bones.findIndex(x => x.name === b) });
  };
  const n = (a, b) => hi ? a : b;
  const raw = (b, g, m) => put(b, g, m, undefined, undefined, undefined, false);
  const ball = (b, r, m, pos, scale, rot) => put(b, new THREE.SphereGeometry(r, n(18, 8), n(12, 5)), m, pos, rot, scale);
  const cone = (b, r, h, m, pos, rot, scale, seg) => put(b, new THREE.ConeGeometry(r, h, seg || n(8, 5)), m, pos, rot, scale, false);
  const ring = (b, r, t, m, pos, rot, scale) => put(b, new THREE.TorusGeometry(r, t, n(6, 3), n(26, 12)), m, pos, rot, scale, false);
  const box = (b, w, h, d, m, pos, rot) => put(b, new THREE.BoxGeometry(w, h, d), m, pos, rot, undefined, false);
  const gem = (b, r, m, pos, scale) => put(b, new THREE.OctahedronGeometry(r), m, pos, undefined, scale, false);
  /** 回転体（衣のひだ） */
  const lathe = (b, pts, m, pos, { fold = 0, deep = 0, scale, rot, gap = 0 } = {}) => {
    const line = new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(n(28, 9)), g = new THREE.LatheGeometry(line, fold ? fold * n(6, 2) : n(26, 12), gap / 2, PI * 2 - gap), p = g.attributes.position;
    const y0 = pts[0][1], y1 = pts.at(-1)[1];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), k = Math.max(0, Math.min(1, 1 - (y - y0) / (y1 - y0 || 1)));
      const wave = Math.sin(a * fold + y * 3.1) * .7 + Math.sin(a * fold * 2 + 1.7 - y * 5) * .3, s = 1 + (fold ? wave * deep * k ** .7 : 0);
      p.setXYZ(i, x * s, y, z * s);
    }
    g.computeVertexNormals();
    if (gap) { const idx = [...g.index.array]; for (let i = 0; i < g.index.array.length; i += 3) idx.push(g.index.array[i], g.index.array[i + 2], g.index.array[i + 1]); g.setIndex(idx); }
    put(b, g, m, pos, rot, scale);
  };
  /** 肉付きのある手足・胴：通る点と、その場所の太さ [横, 前後]。両端は丸く閉じる */
  const limb = (b, pts, radii, m = 'stone', { N = 14, S = 14, caps = true } = {}) => {
    N = hi ? N : Math.max(3, N >> 1); S = hi ? S : Math.max(5, S >> 1);
    const curve = new THREE.CatmullRomCurve3(pts.map(p => V(...p))), f = curve.computeFrenetFrames(N, false), pos = [], idx = [];
    const rad = t => { const u = t * (radii.length - 1), i = Math.min(radii.length - 2, Math.floor(u)), k = u - i, a = [].concat(radii[i]), c = [].concat(radii[i + 1]); return [a[0] + (c[0] - a[0]) * k, (a[1] ?? a[0]) + ((c[1] ?? c[0]) - (a[1] ?? a[0])) * k]; };
    for (let i = 0; i <= N; i++) {
      const t = i / N, c = curve.getPointAt(t), tan = curve.getTangentAt(t), [rx, rz] = rad(t);
      let side = V(1, 0, 0).addScaledVector(tan, -tan.x); if (side.lengthSq() < .05) side = f.normals[i].clone(); side.normalize(); const front = side.clone().cross(tan).normalize();
      for (let k = 0; k <= S; k++) { const a = k / S * PI * 2, p = c.clone().addScaledVector(side, Math.cos(a) * rx).addScaledVector(front, Math.sin(a) * rz); pos.push(p.x, p.y, p.z); }
    }
    for (let i = 0; i < N; i++) for (let k = 0; k < S; k++) { const a = i * (S + 1) + k, c = a + S + 1; idx.push(a, a + 1, c, c, a + 1, c + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    // 面の向きが内側なら裏返す
    const nr = g.attributes.normal, mid = Math.floor(N / 2) * (S + 1) + 1, c = curve.getPointAt(Math.floor(N / 2) / N);
    if ((pos[mid * 3] - c.x) * nr.getX(mid) + (pos[mid * 3 + 1] - c.y) * nr.getY(mid) + (pos[mid * 3 + 2] - c.z) * nr.getZ(mid) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; g.setIndex(idx); g.computeVertexNormals(); }
    put(b, g, m);
    if (caps) for (const t of [0, 1]) { const [rx, rz] = rad(t), p = curve.getPointAt(t), r = Math.max(rx, rz, .006); put(b, new THREE.SphereGeometry(r, n(10, 6), n(7, 4)), m, [p.x, p.y, p.z], undefined, [Math.max(.2, rx / r), .7, Math.max(.2, rz / r)]); }
    return curve;
  };
  const plate = (b, draw, depth, m, pos, rot, scale) => { const s = new THREE.Shape(); draw(s); put(b, new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: depth * .6, bevelSize: .018, bevelSegments: 1, curveSegments: n(10, 4) }), m, pos, rot, scale, false); };
  /** ひだと破れのある布 */
  const cloak = (b, y1, w1, y0, w0, z, folds, flare, m = 'dark') => {
    const NX = n(48, 16), NY = n(18, 6), pos = [], idx = [];
    for (const side of [0, 1]) for (let r = 0; r <= NY; r++) for (let c = 0; c <= NX; c++) {
      const v = r / NY, u = c / NX * 2 - 1, w = w1 + (w0 - w1) * v ** .7, fold = Math.sin(u * folds * PI + v * 1.6) * (.01 + .05 * v) + Math.sin(u * folds * 2.3 * PI + 2) * .012 * v;
      const hem = r === NY ? Math.abs(Math.sin(u * 13)) * .1 + (hash(c, 3, 1) - .5) * .06 : 0;
      pos.push(u * w, y1 + (y0 - y1) * v + hem - u * u * .05 * (1 - v), z - fold - v * flare + u * u * (.2 - v * .06) - side * .024);
    }
    const row = NX + 1, back = row * (NY + 1);
    for (let r = 0; r < NY; r++) for (let c = 0; c < NX; c++) { const a = r * row + c, d = a + row; idx.push(a, a + 1, d, d, a + 1, d + 1, back + a, back + d, back + a + 1, back + d, back + d + 1, back + a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); put(b, g, m);
  };
  const build = (mats, surf, names) => {
    const group = new THREE.Group();
    group.add(bones[0]); group.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(bones), by = new Map();
    for (const p of parts) { const key = mats[p.m] && p.m !== 'body' ? p.m : 'body'; if (!by.has(key)) by.set(key, []); by.get(key).push(p); }
    for (const [key, list] of by) {
      const total = list.reduce((s, p) => s + p.g.attributes.position.count, 0), pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), si = new Uint16Array(total * 4), sw = new Float32Array(total * 4), col = new Float32Array(total * 3), prm = new Float32Array(total * 4), tmp = new THREE.Color();
      let i = 0;
      for (const p of list) {
        const c = p.g.attributes.position.count; pos.set(p.g.attributes.position.array, i * 3); nor.set(p.g.attributes.normal.array, i * 3);
        const look = key === 'body' ? surf[names[p.m] || p.m] : null; if (key === 'body' && !look) throw new Error('素材がありません ' + p.m);
        if (look) tmp.set(look[0]);
        for (let k = 0; k < c; k++) { si[(i + k) * 4] = p.bone; sw[(i + k) * 4] = 1; if (look) { col.set([tmp.r, tmp.g, tmp.b], (i + k) * 3); prm.set(look.slice(1), (i + k) * 4); } }
        i += c; p.g.dispose();
      }
      const g = new THREE.BufferGeometry(); for (const [n, a, size] of [['position', pos, 3], ['normal', nor, 3], ['aCol', col, 3], ['aPrm', prm, 4]]) g.setAttribute(n, new THREE.BufferAttribute(a, size));
      g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
      const mesh = new THREE.SkinnedMesh(g, mats[key]); mesh.frustumCulled = false; group.add(mesh); mesh.bind(skeleton, new THREE.Matrix4());
    }
    const map = {}; for (const b of bones) map[b.name] = { b, home: b.position.clone() };
    return { group, bones: map };
  };
  return { raw, hi, bone, ball, cone, ring, box, gem, lathe, limb, plate, cloak, build };
}

/* ---------- 人型の骨組み（7頭身ほど） ---------- */
const SIDE = [['L', 1], ['R', -1]];
function humanBones(k) {
  k.bone('base', null, [0, 0, 0]); k.bone('hips', 'base', [0, 1.38, 0]); k.bone('spine', 'hips', [0, 1.52, 0]); k.bone('chest', 'spine', [0, 1.76, 0]); k.bone('neck', 'chest', [0, 2.08, 0]); k.bone('head', 'neck', [0, 2.18, 0]);
  k.bone('cloak', 'chest', [0, 2.02, -.1]); k.bone('skirt', 'hips', [0, 1.42, 0]);
  for (const [n, s] of SIDE) {
    k.bone('arm' + n, 'chest', [s * .25, 1.98, 0]); k.bone('fore' + n, 'arm' + n, [s * .3, 1.6, 0]); k.bone('hand' + n, 'fore' + n, [s * .33, 1.24, 0]);
    k.bone('leg' + n, 'hips', [s * .12, 1.36, 0]); k.bone('shin' + n, 'leg' + n, [s * .13, .88, 0]); k.bone('foot' + n, 'shin' + n, [s * .14, .42, 0]);
  }
}
function humanHead(k, beard) {
  k.limb('neck', [[0, 2.04, 0], [0, 2.2, .01]], [.058, .055], 'skin');
  k.limb('head', [[0, 2.17, .035], [0, 2.22, .02], [0, 2.3, .005], [0, 2.39, -.005], [0, 2.43, -.015]], [[.045, .05], [.088, .092], [.108, .115], [.095, .11], [.03, .04]], 'skin');
  k.cone('head', .022, .075, 'skin', [0, 2.275, .125], [PI * .93, 0, 0], [1, 1, .9], 6);
  for (const [, s] of SIDE) {
    k.limb('head', [[s * .012, 2.318, .115], [s * .05, 2.33, .11], [s * .092, 2.312, .075]], [.016, .018, .008], 'hair', { N: 6, S: 6 });
    k.ball('head', .016, 'eyew', [s * .043, 2.295, .104], [1.4, .8, .5]); k.ball('head', .009, 'iris', [s * .043, 2.295, .113], [1.4, .75, .6]);
    k.ball('head', .026, 'skin', [s * .108, 2.28, 0], [.45, 1.2, .8]);
  }
  if (k.hi) k.limb('head', [[-.035, 2.225, .102], [0, 2.232, .112], [.035, 2.225, .102]], [.006, .009, .006], 'lip', { N: 6, S: 5 });
  if (beard) {
    for (const [, s] of SIDE) k.limb('head', [[s * .008, 2.245, .12], [s * .07, 2.22, .11], [s * .12, 2.12, .1]], [.018, .018, .004], 'hair', { N: 8, S: 6 });
    for (let i = -4; i <= 4; i++) k.limb('head', [[i * .022, 2.2, .1 - Math.abs(i) * .008], [i * .027, 2.04, .17 - Math.abs(i) * .008], [i * .016, 1.86 - (4 - Math.abs(i)) * .04, .2]], [.024, .022, .004], 'hair', { N: 10, S: 6 });
    for (let i = 0; i < 9; i++) { const a = PI * .35 + i / 8 * PI * 1.3; k.limb('head', [[Math.sin(a) * .09, 2.37, Math.cos(a) * .09], [Math.sin(a) * .135, 2.24, Math.cos(a) * .13], [Math.sin(a) * .15, 2.04, Math.cos(a) * .14 - .02]], [.026, .03, .008], 'hair', { N: 8, S: 6 }); }
  }
}
function hands(k, glove) {
  for (const [n, s] of SIDE) {
    const x = s * .33, h = 'hand' + n;
    k.limb(h, [[x, 1.25, 0], [x + s * .004, 1.17, .008]], [[.034, .045], [.04, .052]], glove, { N: 4, S: 10 });
    if (!k.hi) { k.ball(h, .045, glove, [x, 1.14, .01], [.8, 1, 1.1]); continue; }
    for (let i = 0; i < 4; i++) { const z = .045 - i * .027; k.limb(h, [[x + s * .008, 1.165, z], [x + s * .012, 1.11, z + .002], [x - s * .022, 1.085, z]], [.015, .013, .009], glove, { N: 7, S: 6 }); }
    k.limb(h, [[x - s * .02, 1.215, .03], [x - s * .045, 1.175, .055], [x - s * .035, 1.13, .06]], [.019, .015, .01], glove, { N: 6, S: 6 });
  }
}

/* ---------- 3体 ---------- */
const BUILD = {
  魔法使い族(k) {
    humanBones(k); humanHead(k, true); hands(k, 'skin');
    for (const [n, s] of SIDE) {
      k.limb('leg' + n, [[s * .12, 1.36, 0], [s * .125, 1.1, .012], [s * .13, .88, 0]], [.1, .082, .062], 'trousers');
      k.limb('shin' + n, [[s * .13, .88, 0], [s * .135, .66, -.01], [s * .14, .42, 0]], [.062, .07, .045], 'trousers');
      k.limb('foot' + n, [[s * .14, .4, -.05], [s * .145, .35, .08], [s * .145, .37, .2], [s * .145, .43, .24]], [[.055, .06], [.065, .045], [.04, .028], [.01, .008]], 'leather', { N: 10, S: 10 });
      k.limb('shin' + n, [[s * .14, .62, -.004], [s * .14, .4, 0]], [.082, .064], 'leather', { N: 4 });
      // 腕と、肘から広がる袖
      k.limb('arm' + n, [[s * .22, 1.99, 0], [s * .28, 1.82, 0], [s * .3, 1.6, 0]], [.09, .072, .062]);
      k.limb('fore' + n, [[s * .3, 1.62, 0], [s * .315, 1.44, 0], [s * .325, 1.31, 0]], [.062, .085, [.13, .14]], 'stone', { N: 10, S: 16, caps: false });
      k.limb('fore' + n, [[s * .32, 1.4, 0], [s * .33, 1.23, 0]], [.04, .034], 'skin');
      k.ring('fore' + n, .13, .016, 'trim', [s * .325, 1.31, 0], [PI / 2, 0, 0]);
      k.limb('fore' + n, [[s * .31, 1.56, -.04], [s * .33, 1.38, -.12], [s * .34, 1.16, -.13]], [[.05, .04], [.06, .025], [.008, .004]], 'stone', { N: 8, S: 8 });
    }
    k.limb('spine', [[0, 1.36, 0], [0, 1.52, 0], [0, 1.78, .005]], [[.17, .125], [.145, .105], [.185, .13]]);
    k.limb('chest', [[0, 1.74, .005], [0, 1.9, .01], [0, 2.02, 0], [0, 2.08, -.01]], [[.185, .13], [.215, .135], [.2, .1], [.08, .065]]);
    for (const [, s] of SIDE) k.limb('chest', [[s * .07, 2.07, .09], [s * .09, 1.86, .14], [s * .03, 1.56, .115]], [[.035, .014], [.045, .016], [.03, .012]], 'dark', { N: 10, S: 8 });
    k.gem('chest', .04, 'gem', [0, 1.93, .17], [1, 1.2, .6]); k.ring('chest', .045, .011, 'trim', [0, 1.93, .165]);
    k.ring('hips', .17, .035, 'leather', [0, 1.45, 0], [PI / 2, 0, 0], [1, .76, 1]); k.box('hips', .07, .42, .03, 'leather', [.07, 1.22, .17], [-.2, .2, -.04]); k.gem('hips', .035, 'gem', [0, 1.45, .15]);
    // 長衣
    k.lathe('skirt', [[.37, .7], [.31, .86], [.22, 1.12], [.172, 1.46]], 'stone', undefined, { fold: 13, deep: .16, scale: [1, 1, .92], gap: 1.25 });
    k.lathe('skirt', [[.38, .7], [.358, .76]], 'trim', undefined, { fold: 13, deep: .16, scale: [1, 1, .92], gap: 1.25 });
    if (k.hi) for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; k.gem('skirt', .022, 'trim', [Math.sin(a) * .34, .8, Math.cos(a) * .31], [1, 1.6, .6]); }
    k.cloak('cloak', 2.05, .22, .44, .98, -.17, 5, .2);
    k.lathe('chest', [[.11, 2.04], [.17, 2.14], [.2, 2.22]], 'dark', undefined, { scale: [1, 1, .8], rot: [-.12, 0, 0] });
    // 帽子
    k.lathe('head', [[.33, 2.37], [.27, 2.395], [.13, 2.41]], 'dark', undefined, { fold: 6, deep: .06 });
    k.lathe('head', [[.13, 2.39], [.108, 2.52], [.072, 2.68], [.044, 2.78]], 'stone', undefined, { fold: 6, deep: .12 });
    k.limb('head', [[0, 2.76, 0], [.01, 2.9, -.05], [.06, 2.94, -.15], [.1, 2.86, -.22]], [.044, .028, .016, .003]);
    k.ring('head', .125, .018, 'trim', [0, 2.43, 0], [PI / 2, 0, 0]); k.gem('head', .03, 'gem', [0, 2.44, .13]);
    // 右手（-x）の杖（回せるように専用の骨）
    const x = -.34; k.bone('weapon', 'handR', [x, 1.13, .03]);
    k.limb('weapon', [[x, .5, .03], [x + .012, .9, .025], [x - .008, 1.3, .035], [x, 1.8, .025], [x - .015, 2.35, .03]], [.022, .026, .024, .026, .03], 'wood', { N: 22, S: 8 });
    for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2; k.limb('weapon', [[x - .015, 2.32, .03], [x - .015 + Math.cos(a) * .1, 2.46, .03 + Math.sin(a) * .1], [x - .015 + Math.cos(a) * .04, 2.62, .03 + Math.sin(a) * .04]], [.022, .018, .004], 'trim', { N: 10, S: 6 }); }
    k.gem('weapon', .072, 'glow', [x - .015, 2.47, .03], [1, 1.3, 1]); k.ring('weapon', .115, .01, 'trim', [x - .015, 2.47, .03], [PI / 2.4, 0, .3]);
  },
  戦士族(k) {
    humanBones(k); humanHead(k, false); hands(k, 'leather');
    for (const [n, s] of SIDE) {
      k.limb('leg' + n, [[s * .11, 1.38, 0], [s * .13, 1.2, .018], [s * .13, 1.02, .008], [s * .13, .9, 0]], [.115, .105, .076, .068]);
      k.limb('leg' + n, [[s * .135, 1.24, .05], [s * .135, .98, .045]], [[.085, .062], [.062, .05]], 'dark', { N: 6 });
      k.limb('shin' + n, [[s * .13, .88, 0], [s * .135, .72, -.012], [s * .14, .55, -.005], [s * .14, .42, 0]], [.066, .084, .056, .048]);
      k.limb('shin' + n, [[s * .135, .85, .03], [s * .14, .66, .045], [s * .142, .44, .025]], [[.058, .05], [.07, .052], [.05, .04]], 'trim', { N: 8 });
      k.ball('shin' + n, .062, 'trim', [s * .13, .89, .05], [1, 1.15, .8]); k.cone('shin' + n, .022, .07, 'trim', [s * .13, .96, .07], [.35, 0, 0], [1, 1, .6], 4);
      k.limb('foot' + n, [[s * .14, .42, -.05], [s * .145, .36, .06], [s * .145, .345, .19]], [[.065, .07], [.074, .05], [.05, .028]], 'dark', { N: 8, S: 10 });
      k.limb('foot' + n, [[s * .145, .4, .02], [s * .145, .37, .15]], [[.07, .035], [.056, .025]], 'trim', { N: 4 });
      k.limb('arm' + n, [[s * .24, 2.0, 0], [s * .295, 1.86, 0], [s * .295, 1.72, .008], [s * .3, 1.6, 0]], [.098, .08, .068, .055]);
      k.limb('fore' + n, [[s * .3, 1.6, 0], [s * .318, 1.48, 0], [s * .33, 1.24, 0]], [.055, .072, .036]);
      k.limb('fore' + n, [[s * .315, 1.5, 0], [s * .328, 1.28, 0]], [.082, .052], 'trim', { N: 4, caps: false });
      k.ball('fore' + n, .062, 'trim', [s * .3, 1.6, -.015]); k.cone('fore' + n, .024, .1, 'trim', [s * .3, 1.6, -.1], [-PI / 2, 0, 0], undefined, 6);
      for (let i = 0; i < 3; i++) k.limb('arm' + n, [[s * (.19 + i * .035), 2.08 - i * .062, 0], [s * (.31 + i * .028), 2.05 - i * .07, 0], [s * (.39 + i * .016), 1.95 - i * .068, 0]], [[.03, .1], [.048, .13 - i * .012], [.012, .07]], i === 1 ? 'dark' : 'trim', { N: 6, S: 12 });
      k.cone('arm' + n, .03, .13, 'trim', [s * .33, 2.14, 0], [0, 0, -s * .45], undefined, 6);
    }
    k.limb('hips', [[0, 1.32, 0], [0, 1.46, 0]], [[.17, .12], [.15, .105]], 'dark');
    k.limb('spine', [[0, 1.45, 0], [0, 1.6, .008], [0, 1.78, .01]], [[.145, .1], [.14, .1], [.19, .135]]);
    if (k.hi) for (let i = 0; i < 3; i++) for (const [, s] of SIDE) k.ball('spine', .042, 'stone', [s * .044, 1.54 + i * .066, .09 + i * .004], [1, .7, .45]);
    k.limb('chest', [[0, 1.74, .01], [0, 1.9, .015], [0, 2.02, 0], [0, 2.09, -.01]], [[.19, .135], [.25, .16], [.225, .115], [.085, .07]]);
    for (const [, s] of SIDE) { k.ball('chest', .11, 'stone', [s * .095, 1.91, .1], [1.05, .85, .55], [0, s * .25, s * .12]); k.limb('chest', [[s * .02, 1.84, .17], [s * .13, 1.88, .165], [s * .215, 1.98, .09]], [.009, .011, .006], 'trim', { N: 8, S: 6 }); }
    k.limb('chest', [[0, 1.76, .145], [0, 1.9, .175], [0, 2.05, .105]], [.011, .014, .01], 'trim', { N: 8, S: 6 }); k.gem('chest', .038, 'gem', [0, 1.99, .15], [1, 1.2, .6]);
    k.ring('hips', .155, .032, 'trim', [0, 1.46, 0], [PI / 2, 0, 0], [1, .74, 1]); k.gem('hips', .042, 'gem', [0, 1.46, .13]);
    for (let i = -2; i <= 2; i++) k.limb('hips', [[i * .068, 1.43, .115 - Math.abs(i) * .02], [i * .085, 1.14, .16 - Math.abs(i) * .03]], [[.034, .012], [.044, .01]], 'dark', { N: 4, S: 8 });
    for (let i = -2; i <= 2; i++) k.ball('hips', .014, 'trim', [i * .082, 1.18, .165 - Math.abs(i) * .03]);
    k.lathe('skirt', [[.25, 1.1], [.2, 1.28], [.165, 1.44]], 'cloth', undefined, { fold: 10, deep: .1, scale: [1, 1, .74] });
    k.cloak('cloak', 2.05, .24, .68, .42, -.17, 4, .22, 'cape');
    // 兜
    k.limb('head', [[0, 2.34, -.01], [0, 2.42, -.01], [0, 2.47, -.01]], [[.125, .132], [.095, .105], [.015, .018]], 'trim', { N: 7, S: 18 });
    k.ring('head', .124, .014, 'dark', [0, 2.345, -.008], [PI / 2, 0, 0], [1, 1.06, 1]);
    for (const [, s] of SIDE) k.limb('head', [[s * .118, 2.34, .02], [s * .108, 2.24, .065], [s * .06, 2.19, .1]], [[.014, .05], [.012, .04], [.006, .012]], 'trim', { N: 8, S: 8 });
    k.box('head', .02, .09, .025, 'trim', [0, 2.31, .128]);
    k.limb('head', [[0, 2.44, .08], [0, 2.58, 0], [0, 2.52, -.17], [0, 2.3, -.26]], [[.018, .02], [.028, .06], [.02, .05], [.004, .008]], 'plume', { N: 16, S: 10 });
    if (k.hi) for (let i = 0; i < 9; i++) { const t = i / 8; k.cone('head', .018, .11, 'plume', [0, 2.56 - t * t * .22, .04 - t * .27], [-.6 - t * 1.6, 0, 0], [.35, 1, 1], 4); }
    // 右手の剣
    const x = -.335; k.bone('weapon', 'handR', [x, 1.13, 0]);
    k.limb('weapon', [[x, 1.13, -.07], [x, 1.13, .09]], [.022, .022], 'dark', { N: 3, S: 8 }); k.ball('weapon', .036, 'trim', [x, 1.13, -.095]);
    k.box('weapon', .06, .25, .045, 'trim', [x, 1.13, .11]); k.gem('weapon', .028, 'gem', [x, 1.13, .14]);
    k.plate('weapon', s => { s.moveTo(-.058, 0); s.lineTo(-.044, .76); s.lineTo(0, .93); s.lineTo(.044, .76); s.lineTo(.058, 0); }, .012, 'metal', [x - .006, 1.13, .125], [PI / 2, PI / 2, 0]);
    k.box('weapon', .026, .018, .66, 'dark', [x, 1.13, .46]);
    // 左腕の盾
    const kite = s => { s.moveTo(-.22, .28); s.quadraticCurveTo(0, .38, .22, .28); s.quadraticCurveTo(.21, -.1, 0, -.4); s.quadraticCurveTo(-.21, -.1, -.22, .28); };
    k.plate('foreL', kite, .035, 'trim', [.4, 1.38, .02], [0, PI / 2 - .5, 0]); k.plate('foreL', kite, .02, 'stone', [.43, 1.385, .015], [0, PI / 2 - .5, 0], [.82, .84, 1]);
    k.gem('foreL', .055, 'gem', [.47, 1.45, .006], [.7, 1, 1]);
    if (k.hi) for (let i = 0; i < 5; i++) k.limb('foreL', [[.455, 1.45, 0], [.462, 1.45 + Math.sin(i * 1.257 + 1.57) * .17, Math.cos(i * 1.257 + 1.57) * .13]], [.012, .004], 'dark', { N: 3, S: 5 });
  },
  ドラゴン族(k) {
    // 胴は前後（+z が頭）に長い。骨の位置は「水平に飛ぶ形」
    k.bone('base', null, [0, 0, 0]); k.bone('hips', 'base', [0, 1.3, -.2]); k.bone('chest', 'hips', [0, 1.34, .14]);
    k.bone('neck1', 'chest', [0, 1.4, .36]); k.bone('neck2', 'neck1', [0, 1.52, .52]); k.bone('neck3', 'neck2', [0, 1.68, .62]); k.bone('head', 'neck3', [0, 1.84, .68]); k.bone('jaw', 'head', [0, 1.82, .72]);
    const tail = [[0, 1.28, -.34], [0, 1.24, -.56], [0, 1.22, -.78], [0, 1.22, -.98], [0, 1.24, -1.16], [0, 1.28, -1.32]];
    for (let i = 0; i < 5; i++) k.bone('tail' + (i + 1), i ? 'tail' + i : 'hips', tail[i]);
    for (const [n, s] of SIDE) {
      k.bone('arm' + n, 'chest', [s * .17, 1.26, .24]); k.bone('fore' + n, 'arm' + n, [s * .22, 1.04, .22]); k.bone('hand' + n, 'fore' + n, [s * .22, .86, .32]);
      k.bone('leg' + n, 'hips', [s * .19, 1.24, -.18]); k.bone('shin' + n, 'leg' + n, [s * .26, 1.0, -.04]); k.bone('foot' + n, 'shin' + n, [s * .26, .8, -.2]);
      k.bone('wing' + n, 'chest', [s * .15, 1.52, .12]); k.bone('tip' + n, 'wing' + n, [s * .72, 1.86, .02]);
    }
    const aim = d => { const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); return [e.x, e.y, e.z]; };
    // 鱗：背と脇に、後ろへ重なる薄い刃を並べる
    const scales = (b, curve, rx, rows, around = 3) => {
      if (!k.hi) return;
      for (let i = 0; i < rows; i++) {
        const t = (i + .5) / rows, c = curve.getPointAt(t), tan = curve.getTangentAt(t), r = rx[0] + (rx[1] - rx[0]) * t, side = V(1, 0, 0), top = side.clone().cross(tan).normalize(); if (top.y < 0 || (Math.abs(top.y) < .1 && top.z > 0)) top.negate();
        for (let j = -around; j <= around; j++) { const a = j * .48 + (i % 2) * .24, d = top.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a)); k.cone(b, r * .27, r * .62, j ? 'stone' : 'trim', [c.x + d.x * r * .94, c.y + d.y * r * .94, c.z + d.z * r * .94], aim(tan.clone().negate().addScaledVector(d, .45)), [1.25, 1, .4], 4); }
      }
    };
    scales('hips', k.limb('hips', [[0, 1.28, -.38], [0, 1.28, -.18], [0, 1.31, .04], [0, 1.33, .18]], [[.12, .12], [.19, .19], [.17, .17], [.19, .2]]), [.15, .2], 6);
    scales('chest', k.limb('chest', [[0, 1.32, .08], [0, 1.35, .24], [0, 1.4, .4]], [[.19, .2], [.205, .22], [.105, .11]]), [.2, .13], 4);
    scales('neck1', k.limb('neck1', [[0, 1.39, .35], [0, 1.52, .52]], [.11, .088]), [.11, .09], 3);
    scales('neck2', k.limb('neck2', [[0, 1.52, .52], [0, 1.68, .62]], [.09, .074]), [.09, .075], 3);
    scales('neck3', k.limb('neck3', [[0, 1.68, .62], [0, 1.84, .68]], [.076, .066]), [.076, .067], 3);
    const belly = [['hips', 1.1, -.2, .11], ['hips', 1.12, -.08, .12], ['hips', 1.14, .04, .12], ['chest', 1.13, .16, .13], ['chest', 1.13, .26, .135], ['chest', 1.17, .35, .11], ['neck1', 1.3, .44, .08], ['neck1', 1.38, .52, .068], ['neck2', 1.49, .6, .062], ['neck2', 1.57, .66, .058], ['neck3', 1.65, .69, .054], ['neck3', 1.74, .72, .05]];
    for (const [b, y, z, w] of belly) k.ball(b, w, 'belly', [0, y, z], [1.05, .36, .55], [z > .3 ? -(z - .3) * 2.6 : 0, 0, 0]);
    for (let i = 0; i < 5; i++) {
      const b = 'tail' + (i + 1), r0 = .12 - i * .022, r1 = Math.max(.012, .098 - i * .022), c = k.limb(b, [tail[i], tail[i + 1]], [r0, r1], 'stone', { N: 6 });
      scales(b, c, [r0, Math.max(.02, r1)], 3, 2);
      k.cone(b, .028 - i * .003, .12 - i * .012, 'trim', [0, tail[i][1] + r0 + .025, tail[i][2] - .1], [-.7, 0, 0], [.4, 1, 1], 4);
    }
    k.plate('tail5', s => { s.moveTo(0, .02); s.lineTo(.12, -.04); s.lineTo(0, -.24); s.lineTo(-.12, -.04); }, .012, 'trim', [0, 1.28, -1.34], [PI / 2, 0, 0]);
    // 頭
    k.limb('head', [[0, 1.84, .64], [0, 1.88, .74], [0, 1.86, .88], [0, 1.835, 1.02], [0, 1.83, 1.06]], [[.075, .075], [.1, .08], [.062, .045], [.05, .036], [.028, .018]], 'stone', { N: 16, S: 14 });
    k.limb('jaw', [[0, 1.81, .72], [0, 1.775, .86], [0, 1.775, 1.0]], [[.068, .036], [.048, .024], [.026, .014]], 'stone', { N: 10 });
    for (const [, s] of SIDE) {
      k.limb('head', [[s * .02, 1.915, .92], [s * .07, 1.945, .81], [s * .1, 1.935, .72]], [.012, .025, .012], 'stone', { N: 8, S: 6 });
      k.ball('head', .017, 'glow', [s * .078, 1.912, .815], [.6, .55, 1.4]);
      k.ball('head', .011, 'claw', [s * .027, 1.858, 1.04]);
      k.limb('head', [[s * .06, 1.94, .72], [s * .12, 2.08, .56], [s * .15, 2.12, .34], [s * .15, 2.2, .24]], [.036, .024, .012, .002], 'trim', { N: 14, S: 8 });
      k.limb('head', [[s * .085, 1.87, .7], [s * .17, 1.9, .56], [s * .22, 1.98, .48]], [.022, .012, .002], 'trim', { N: 8, S: 6 });
      for (let i = 0; i < 3; i++) k.limb('head', [[s * .075, 1.83 + i * .028, .7], [s * (.13 - i * .01), 1.8 + i * .045, .6]], [.012, .002], 'trim', { N: 3, S: 5 });
      for (let i = 0; i < 6; i++) k.cone('head', .009, .042 - (i % 3) * .008, 'metal', [s * (.05 - i * .005), 1.81, .84 + i * .035], [PI, 0, 0], undefined, 5);
      for (let i = 0; i < 5; i++) k.cone('jaw', .008, .036, 'metal', [s * (.04 - i * .004), 1.8, .85 + i * .033], undefined, undefined, 5);
    }
    for (const [n, s] of SIDE) {
      k.limb('arm' + n, [[s * .15, 1.28, .25], [s * .21, 1.16, .21], [s * .22, 1.04, .22]], [.085, .058, .042]);
      k.limb('fore' + n, [[s * .22, 1.04, .22], [s * .22, .94, .27], [s * .22, .86, .32]], [.046, .042, .032]);
      k.limb('leg' + n, [[s * .17, 1.27, -.2], [s * .25, 1.15, -.1], [s * .26, 1.0, -.04]], [.13, .1, .055]);
      k.limb('shin' + n, [[s * .26, 1.0, -.04], [s * .26, .9, -.15], [s * .26, .8, -.2]], [.06, .045, .036]);
      for (const [b, x, y, z] of [['hand' + n, s * .22, .86, .32], ['foot' + n, s * .26, .8, -.2]]) {
        k.ball(b, .045, 'stone', [x, y - .01, z + .01], [1, .7, 1.2]);
        for (let t = -1; t <= 1; t++) { k.limb(b, [[x + t * .025, y - .01, z + .02], [x + t * .055, y - .04, z + .1]], [.022, .013], 'stone', { N: 3, S: 6 }); k.cone(b, .012, .065, 'claw', [x + t * .062, y - .056, z + .135], [PI / 2 + .6, 0, -t * .25], undefined, 5); }
      }
      // 翼：腕の骨・指の骨・膜
      const w = 'wing' + n, tip = 'tip' + n, P = (x, y, z) => [s * x, y, z], S0 = P(.14, 1.5, .1), E = P(.72, 1.85, .02);
      const sheet = (b, pts) => { const g = new THREE.BufferGeometry(), v = []; for (let i = 1; i < pts.length - 1; i++) { const a = pts[0], c = pts[i], d = pts[i + 1]; for (const [p0, p1, p2, dy] of [[a, c, d, 0], [a, d, c, -.014]]) for (const q of [p0, p1, p2]) v.push(q[0], q[1] + dy, q[2]); } g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); k.raw(b, g, 'dark'); };
      k.limb(w, [P(.14, 1.5, .13), P(.44, 1.76, .12), E], [.055, .036, .028]);
      sheet(w, [S0, P(.44, 1.74, .1), E, P(.64, 1.6, -.2), P(.5, 1.5, -.3), P(.4, 1.5, -.46), P(.26, 1.4, -.34), P(.12, 1.34, -.28)]);
      const F = [[1.5, 1.98, -.06], [1.34, 1.74, -.36], [1.06, 1.6, -.54], [.74, 1.52, -.52]];
      for (const f of F) k.limb(tip, [E, P((.72 + f[0]) / 2, (1.86 + f[1]) / 2 + .07, (.02 + f[2]) / 2), P(...f)], [.026, .018, .004], 'stone', { N: 8, S: 6 });
      sheet(tip, [E, P(...F[0]), P(1.3, 1.82, -.18), P(...F[1]), P(1.07, 1.72, -.3), P(...F[2]), P(.86, 1.66, -.36), P(...F[3]), P(.64, 1.6, -.2)]);
      k.cone(tip, .028, .13, 'trim', P(.74, 1.95, .03), [0, 0, -s * .3], undefined, 6);
    }
  },
};

/* ---------- 台座 ---------- */
function pedestal(k) {
  k.lathe('base', [[.02, 0], [.7, 0], [.72, .07], [.62, .11], [.58, .21], [.65, .25], [.62, .3], [.02, .3]], 'base');
  const N = k.hi ? 28 : 12;
  for (let i = 0; i < N; i++) { const a = i / N * PI * 2; k.box('base', .035, .085, .03, 'pdark', [Math.sin(a) * .6, .16, Math.cos(a) * .6], [0, a, 0]); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; k.gem('base', .062, 'gem', [Math.sin(a) * .66, .165, Math.cos(a) * .66], [1, 1.25, 1]); k.ring('base', .064, .014, 'ptrim', [Math.sin(a) * .665, .165, Math.cos(a) * .665], [0, a, 0]); }
  k.ring('base', .68, .02, 'ptrim', [0, .075, 0], [PI / 2, 0, 0]);
}

/** 属性の色 [石に混ぜる色, 宝石と光] */
export const ATTR = { 光: [0xe8d9a8, 0xfff0a0], 闇: [0x6a4a92, 0xc878ff], 炎: [0xb0503c, 0xff8838], 水: [0x4a78a8, 0x60d8ff], 風: [0x5a9470, 0x80ffb0], 地: [0x9a7650, 0xffbc60], 神: [0xc89a38, 0xffe060] };
function materials(attr) {
  const light = (ATTR[attr] || ATTR.地)[1];
  return { body: surfaceMaterial(), gem: new THREE.MeshStandardMaterial({ color: light, emissive: light, emissiveIntensity: .55, roughness: .08, metalness: .3, flatShading: true }), glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(light).lerp(new THREE.Color(0xffffff), .35) }) };
}
export const RACES = Object.keys(BUILD);

/** 駒1体。細かい版と軽い版を持ち、detail(true) で切り替える。材質は駒ごと（沈む時の切り取りに使う） */
export function statue(race, attr) {
  const mats = materials(attr), root = new THREE.Group(), made = {};
  const make = hi => { const k = kit(hi); BUILD[race](k); pedestal(k); const o = k.build(mats, surfaces(race, attr), NAMES[race]); root.add(o.group); return o; };
  const s = {
    root, race, mats, light: (ATTR[attr] || ATTR.地)[1], current: null, last: null,
    detail(hi) {
      const key = hi ? 'hi' : 'lo'; made[key] ||= make(hi); if (s.current === made[key]) return;
      for (const o of Object.values(made)) o.group.visible = o === made[key]; s.current = made[key]; if (s.last) pose(s, ...s.last);
    },
  };
  s.detail(false);
  return s;
}

/* ---------- 姿勢 ----------
   骨ごとの [x, y, z] 回転。pos＝腰の移動、skirt＝裾の伸び縮み。正のxは前へ倒れる（垂れた手足は後ろへ振れる） */
const join = (...a) => Object.assign({}, ...a);
const mirror = o => { const r = {}; for (const [k, v] of Object.entries(o)) { r[k + 'L'] = v; r[k + 'R'] = [v[0], -v[1], -v[2]]; } return r; };
const KNEEL = { pos: [0, -.54, -.04], legL: [-1.55, .1, .3], shinL: [1.55, 0, -.14], legR: [.05, 0, -.14], shinR: [1.62, 0, 0], footR: [-.5, 0, 0] };
const HUMAN = {
  魔法使い族: {
    atk: { armR: [-.12, 0, -.12], foreR: [-.28, 0, .06], handR: [.4, 0, .06], armL: [-.35, 0, .22], foreL: [-1.0, -.3, 0], handL: [-.2, 0, 0], legL: [-.14, 0, .07], shinL: [.1, 0, 0], legR: [.1, 0, -.08], head: [.02, .1, 0], chest: [-.04, 0, 0] },
    def: join(KNEEL, { skirt: [1.12, .66, 1.12], cloakS: [.55, .62, 1], spine: [.26, 0, 0], chest: [.1, 0, 0], head: [.2, 0, 0], armR: [-.35, 0, -.42], foreR: [-.7, 0, 0], handR: [1.05, 0, .42], armL: [-.95, 0, .2], foreL: [-1.0, -.5, 0], cloak: [-.2, 0, 0] }),
    ready: { pos: [0, -.08, -.14], spine: [-.12, -.4, 0], chest: [-.08, -.2, 0], head: [.05, .5, 0], armR: [.6, 0, -.7], foreR: [-1.2, 0, 0], handR: [.3, 0, 0], armL: [-1.4, 0, .2], foreL: [-.3, 0, 0], legL: [-.5, 0, .1], shinL: [.6, 0, 0], legR: [.25, 0, -.12], shinR: [.35, 0, 0], cloak: [.15, 0, 0] },
    strike: { pos: [0, -.14, .26], spine: [.28, .35, 0], chest: [.12, .2, 0], head: [-.25, -.4, 0], armR: [-1.45, 0, -.15], foreR: [-.15, 0, 0], handR: [1.1, 0, 0], armL: [.7, 0, .7], foreL: [-.4, 0, 0], legL: [-.8, 0, .08], shinL: [.7, 0, 0], legR: [.55, 0, -.08], shinR: [.15, 0, 0], footR: [-.3, 0, 0], skirt: [1.18, .97, 1.25], cloak: [.65, 0, 0] },
    effect: { pos: [0, .12, 0], spine: [-.14, 0, 0], chest: [-.16, 0, 0], head: [-.34, 0, 0], armR: [-2.5, 0, -.45], foreR: [-.35, 0, 0], handR: [2.5, 0, .25], armL: [-1.2, 0, 1.5], foreL: [-.5, -.8, 0], handL: [-.5, 0, 0], footL: [.45, 0, 0], footR: [.45, 0, 0], cloak: [.85, 0, 0], skirt: [1.22, 1, 1.22] },
    target: { pos: [0, -.1, -.1], spine: [-.05, .3, 0], head: [.1, -.45, 0], armR: [-1.1, 0, .5], foreR: [-1.0, 0, 0], handR: [.9, 0, -.5], armL: [-1.3, 0, -.1], foreL: [-1.2, 0, 0], legL: [-.4, 0, .1], shinL: [.55, 0, 0], legR: [.3, 0, -.14], shinR: [.4, 0, 0], cloak: [.3, 0, 0] },
  },
  戦士族: {
    atk: { pos: [0, -.05, 0], armR: [-.3, 0, -.25], foreR: [-.85, 0, 0], handR: [.35, 0, 0], armL: [-.35, 0, .28], foreL: [-.9, -.2, 0], legL: [-.28, 0, .13], shinL: [.22, 0, 0], footL: [.06, 0, 0], legR: [.2, 0, -.14], shinR: [.08, 0, 0], footR: [-.28, 0, 0], head: [0, .12, 0], spine: [.04, -.1, 0] },
    def: join(KNEEL, { skirt: [1.1, .86, 1.2], cloakS: [.55, .6, 1], spine: [.18, 0, 0], head: [.04, 0, 0], armL: [-1.0, 0, .3], foreL: [-.55, -1.35, 0], armR: [.15, 0, -.5], foreR: [-.4, 0, 0], handR: [1.7, 0, .3], cloak: [-.08, 0, 0] }),
    ready: { pos: [0, -.14, -.16], spine: [-.1, -.55, 0], chest: [-.1, -.2, 0], head: [.05, .6, 0], armR: [-2.85, 0, -.35], foreR: [-.9, 0, 0], handR: [-.3, 0, 0], armL: [-1.35, 0, 0], foreL: [-.7, -.6, 0], legL: [-.75, 0, .14], shinL: [.8, 0, 0], legR: [.35, 0, -.18], shinR: [.55, 0, 0], cloak: [.2, 0, 0] },
    strike: { pos: [0, -.3, .34], spine: [.38, .5, 0], chest: [.18, .3, 0], head: [-.35, -.55, 0], armR: [-.75, 0, .35], foreR: [-.1, 0, 0], handR: [.85, 0, 0], armL: [.45, 0, .8], foreL: [-.7, 0, 0], legL: [-1.15, 0, .1], shinL: [1.1, 0, 0], legR: [.75, 0, -.1], shinR: [.35, 0, 0], footR: [-.4, 0, 0], cloak: [.9, 0, 0] },
    effect: { pos: [0, .04, 0], spine: [-.1, 0, 0], chest: [-.14, 0, 0], head: [-.3, 0, 0], armR: [-2.9, 0, -.2], foreR: [-.15, 0, 0], handR: [1.5, 0, 0], armL: [-.4, 0, 1.0], foreL: [-1.1, 0, 0], legL: [-.15, 0, .22], legR: [.05, 0, -.22], cloak: [.7, 0, 0] },
    target: { pos: [0, -.22, -.12], spine: [.18, -.4, 0], head: [-.05, .35, 0], armL: [-1.55, 0, -.1], foreL: [-.95, -1.1, 0], armR: [.45, 0, -.45], foreR: [-1.1, 0, 0], handR: [.5, 0, 0], legL: [-.75, 0, .16], shinL: [.95, 0, 0], legR: [.35, 0, -.2], shinR: [.7, 0, 0], cloak: [.35, 0, 0] },
  },
};
// 竜：攻撃表示＝翼を広げて飛ぶ、守備表示＝翼を閉じて体を丸める
const tails = (x, y) => Object.fromEntries([0, 1, 2, 3, 4].map(i => ['tail' + (i + 1), [x[i], y[i], 0]]));
const wings = (root, tip) => ({ wingL: root, wingR: [root[0], -root[1], -root[2]], tipL: tip, tipR: [tip[0], -tip[1], -tip[2]] });
const DRAGON = {
  atk: join({ pos: [0, .22, 0], hips: [-.55, 0, 0], chest: [-.16, 0, 0], neck1: [.1, 0, 0], neck2: [.2, 0, 0], neck3: [.3, 0, 0], head: [.35, 0, 0], jaw: [.14, 0, 0] }, tails([-.1, .1, .22, .25, .2], [.08, .16, .2, .2, .2]), wings([.1, .1, .3], [0, 0, .08]),
    mirror({ arm: [.15, 0, .05], fore: [.5, 0, 0], leg: [.55, 0, .04], shin: [.25, 0, 0], foot: [.6, 0, 0] })),
  def: join({ pos: [0, -.66, .02], hips: [.06, .5, 0], chest: [.1, .35, 0], neck1: [.65, .5, 0], neck2: [.62, .55, 0], neck3: [.15, .5, 0], head: [-.45, .35, 0], jaw: [0, 0, 0] }, tails([.12, .02, -.02, -.02, -.05], [-.75, -.8, -.75, -.7, -.65]), wings([.15, 1.25, -.55], [0, .55, -.3]),
    mirror({ arm: [-.85, 0, .1], fore: [.15, 0, 0], leg: [-.55, 0, .12], shin: [1.25, 0, 0], foot: [-.7, 0, 0] })),
  ready: join({ pos: [0, .42, -.3], hips: [-.95, 0, 0], neck1: [-.35, 0, 0], neck2: [-.25, 0, 0], neck3: [.55, 0, 0], head: [.75, 0, 0], jaw: [.2, 0, 0] }, wings([-.1, -.15, .75], [0, 0, .35]), mirror({ arm: [-.5, 0, .2], leg: [.1, 0, .1] })),
  strike: join({ pos: [0, .02, .48], hips: [-.08, 0, 0], chest: [.12, 0, 0], neck1: [.45, 0, 0], neck2: [.25, 0, 0], neck3: [-.05, 0, 0], head: [-.05, 0, 0], jaw: [.75, 0, 0] }, wings([.25, .65, -.25], [0, .5, -.2]), tails([-.2, -.1, 0, .05, .1], [0, 0, 0, 0, 0]), mirror({ arm: [-1.25, 0, .25], fore: [-.3, 0, 0], hand: [-.3, 0, 0], leg: [.85, 0, .05] })),
  effect: join({ pos: [0, .4, -.08], hips: [-1.0, 0, 0], chest: [-.2, 0, 0], neck1: [-.15, 0, 0], neck2: [-.1, 0, 0], neck3: [.2, 0, 0], head: [.25, 0, 0], jaw: [.6, 0, 0] }, wings([-.15, -.1, .6], [0, -.2, .25]), tails([.1, .2, .25, .3, .3], [.2, .3, .35, .35, .3]), mirror({ arm: [-.6, 0, .55], fore: [-.5, 0, 0], leg: [.8, 0, .2] })),
  target: join({ pos: [0, .12, -.22], hips: [-.75, -.3, 0], neck1: [.2, .35, 0], neck2: [.35, .3, 0], neck3: [.45, .15, 0], head: [.45, .1, 0], jaw: [.4, 0, 0] }, wings([0, 1.05, .05], [0, .9, 0]), mirror({ arm: [-.9, 0, .15], fore: [-.6, 0, 0] })),
};
// 召喚の時だけの大きな動き（表示形式ごと）。終わるとその表示の待ち姿勢へ戻る
const SUMMON = {
  魔法使い族: {
    atk: { pos: [0, .05, 0], spine: [-.1, 0, 0], head: [-.15, 0, 0], armR: [-1.65, 0, -.5], foreR: [-.25, 0, 0], handR: [1.9, 0, .45], armL: [-.5, 0, 1.25], foreL: [-.5, -.5, 0], legL: [-.25, 0, .18], legR: [.1, 0, -.18], cloak: [.5, 0, 0] },
    def: { head: [.4, 0, 0], armL: [-1.7, 0, .5], foreL: [-.6, -.8, 0], armR: [-.9, 0, -.75], cloak: [.35, 0, 0] },
  },
  戦士族: {
    atk: { pos: [0, .02, 0], spine: [-.14, 0, 0], chest: [-.14, 0, 0], head: [-.35, 0, 0], armR: [-2.95, 0, -.25], foreR: [-.1, 0, 0], handR: [1.5, 0, 0], armL: [-.5, 0, .85], foreL: [-1.0, 0, 0], legL: [-.3, 0, .24], legR: [.15, 0, -.24], cloak: [.6, 0, 0] },
    def: { armL: [-1.55, 0, .15], foreL: [-.15, -1.45, 0], head: [.2, 0, 0], spine: [.3, 0, 0] },
  },
  ドラゴン族: {
    atk: join({ pos: [0, .5, -.05], hips: [-.95, 0, 0], neck1: [-.2, 0, 0], neck2: [-.2, 0, 0], neck3: [.15, 0, 0], head: [.15, 0, 0], jaw: [.95, 0, 0] }, wings([-.2, -.2, .8], [0, -.2, .35]), mirror({ arm: [-.6, 0, .55], leg: [.6, 0, .2] })),
    def: wings([-.15, -.1, .75], [0, 0, .3]),
  },
};
const ZERO = [0, 0, 0], ONE = [1, 1, 1];
const blend = (a, b, t) => { const r = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = k === 'skirt' || k === 'cloakS' ? ONE : ZERO, x = a[k] || d, y = b[k] || d; r[k] = [x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]; } return r; };
const sm = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };

/** stance：0＝攻撃表示 〜 1＝守備表示。act＝'attack'｜'effect'｜'target'、t＝0..1 */
export function pose(s, stance = 0, act = null, t = 0) {
  s.last = [stance, act, t];
  const set = s.race === 'ドラゴン族' ? DRAGON : HUMAN[s.race];
  let p = blend(set.atk, set.def, stance);
  if (act === 'summon') {
    const def = s.to > .5, key = SUMMON[s.race][def ? 'def' : 'atk'], span = (a, b) => sm((t - a) / (b - a));
    // 守備は「立ち（翼は開く）」から跪く・丸まる。攻撃は大きく見せてから待ち姿勢へ
    const hold = def ? span(0, .18) * (1 - span(.62, .92)) : span(0, .24) * (1 - span(.74, 1));
    p = blend(p, join(p, key), hold);
    if (!def && s.race === '魔法使い族') p.weapon = [0, 0, span(.12, .8) * PI * 6];
    if (!def && s.race === 'ドラゴン族') { const beat = Math.sin(t * 46) * hold; p.head = [(p.head?.[0] || 0) + beat * .07, beat * .1, 0]; }
  } else if (act) {
    // 守備表示のままの時は、脚と腰は崩さない
    const key = name => { const k = join(set.atk, set[name]); if (stance > .5) for (const n of Object.keys(join(k, set.def))) if (/^(pos|leg|shin|foot|skirt|cloakS|tail)/.test(n)) k[n] = set.def[n] || (n === 'skirt' || n === 'cloakS' ? ONE : ZERO); return k; };
    const span = (a, b) => sm((t - a) / (b - a));
    if (act === 'attack') {
      // ためる → 一気に踏み込む → 残心して戻る
      if (t < .4) p = blend(p, key('ready'), span(.04, .3));
      else if (t < .5) p = blend(key('ready'), key('strike'), span(.4, .5));
      else p = blend(key('strike'), p, span(.74, 1));
    } else {
      const hold = span(.1, .34) * (1 - span(.78, 1)), beat = Math.sin(t * 38) * hold;
      p = blend(p, key(act), hold);
      if (act === 'effect') for (const n of ['armL', 'armR', 'wingL', 'wingR']) if (p[n]) p[n] = [p[n][0], p[n][1], p[n][2] + beat * (n.endsWith('L') ? .08 : -.08)];
    }
  }
  for (const [n, o] of Object.entries(s.current.bones)) {
    if (n === 'skirt') { o.b.scale.set(...(p.skirt || ONE)); continue; }
    if (n === 'cloak') o.b.scale.set(...(p.cloakS || ONE));
    o.b.rotation.set(...(p[n] || ZERO));
    if (n === 'hips') o.b.position.set(o.home.x + (p.pos?.[0] || 0), o.home.y + (p.pos?.[1] || 0), o.home.z + (p.pos?.[2] || 0));
  }
}
