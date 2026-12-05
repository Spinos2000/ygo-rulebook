// 石の彫像の駒（魔法使い・ドラゴン・戦士）。形は自分たちで組み立て、石目・粗さ・凹凸はこのファイルのコードで作る（外の画像や素材は使わない）。
// 下半身と台座は石のまま動かず、腰から上の関節だけが動く。高さの単位：1 ≒ 台座の半径の1.5倍。前は +z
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
export function stoneMaterial(color, { rough = .72, metal = .05, bump = .022 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  m.onBeforeCompile = s => {
    s.uniforms.uPx = bumpScale; s.uniforms.uBump = { value: bump };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj; varying float vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position; vUp = normal.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj; varying float vUp; uniform float uPx, uBump;\n' + NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float grain = fb(vObj * 7.), blot = fb(vObj * 2.3 + 3.), vein = pow(1. - abs(vn(vObj * 4. + grain * 3.) * 2. - 1.), 14.), pit = smoothstep(.7, .86, vn(vObj * 34.));
        diffuseColor.rgb *= .84 + .32 * grain;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.74, .77, .7), smoothstep(.45, .75, blot));
        float crack = pow(1. - abs(fb(vObj * 2.8 + 11.) * 2. - 1.), 26.) * smoothstep(.45, .6, vn(vObj * 1.7 + 2.));
        diffuseColor.rgb *= 1. - crack * .55; diffuseColor.rgb += vein * .09; diffuseColor.rgb *= 1. - pit * .22;
        diffuseColor.rgb *= .62 + .38 * smoothstep(-.7, .75, vUp);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (fb(vObj * 11.) - .5) * .4 - vein * .3, .08, 1.);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float hh = (fb(vObj * 6.) + .12 * vn(vObj * 22.) - smoothstep(.72, .92, vn(vObj * 11. + 5.)) * .6) * uBump * uPx;
        vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
        normal = normalize(abs(det) * normal - sign(det) * (dFdx(hh) * r1 + dFdy(hh) * r2));`);
  };
  return m;
}

/* ---------- 形の道具 ---------- */
const hash = (x, y, z) => { const v = Math.sin(x * 91.7 + y * 47.3 + z * 63.1) * 43758.5453; return v - Math.floor(v); };
/** 風化：頂点をわずかに崩す（同じ場所は同じだけ動くので割れない） */
function weather(g, a = .006) {
  const p = g.attributes.position, key = v => Math.round(v * 200) / 200;
  for (let i = 0; i < p.count; i++) { const x = key(p.getX(i)), y = key(p.getY(i)), z = key(p.getZ(i)); p.setXYZ(i, p.getX(i) + (hash(x, y, z) - .5) * a, p.getY(i) + (hash(y, z, x) - .5) * a, p.getZ(i) + (hash(z, x, y) - .5) * a); }
  return g;
}
function kit(mats) {
  const add = (joint, geo, m = 'stone', pos = [0, 0, 0], rot, scale) => {
    const o = new THREE.Mesh(geo, mats[m]); o.userData.m = m; o.position.set(...pos); if (rot) o.rotation.set(...rot); if (scale) o.scale.set(...scale); joint.add(o); return o;
  };
  const ball = (j, r, m, pos, scale, rot) => add(j, weather(new THREE.SphereGeometry(r, 20, 14)), m, pos, rot, scale);
  const cone = (j, r, h, m, pos, rot, scale, seg = 10) => add(j, new THREE.ConeGeometry(r, h, seg), m, pos, rot, scale);
  const rod = (j, r1, r2, h, m, pos, rot, seg = 12) => add(j, new THREE.CylinderGeometry(r1, r2, h, seg), m, pos, rot);
  const ring = (j, r, t, m, pos, rot, scale) => add(j, new THREE.TorusGeometry(r, t, 6, 28), m, pos, rot, scale);
  const box = (j, w, h, d, m, pos, rot) => add(j, new THREE.BoxGeometry(w, h, d), m, pos, rot);
  /** 回転体にひだを彫る：[半径, 高さ] の並び。fold＝ひだの数、deep＝深さ（下ほど深い） */
  const lathe = (j, pts, m, pos, { fold = 0, deep = 0, rot, scale } = {}) => {
    const line = new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(26), g = new THREE.LatheGeometry(line, fold ? fold * 6 : 24), p = g.attributes.position;
    const y0 = pts[0][1], y1 = pts.at(-1)[1];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), k = 1 - (y - y0) / (y1 - y0 || 1);
      const wave = Math.sin(a * fold + y * 3.1) * .7 + Math.sin(a * fold * 2 + 1.7 - y * 5) * .3, s = 1 + (fold ? wave * deep * Math.max(0, k) ** .7 : 0);
      p.setXYZ(i, x * s, y, z * s);
    }
    g.computeVertexNormals(); return add(j, weather(g), m, pos, rot, scale);
  };
  /** 太さの変わる管 */
  const tube = (j, pts, r0, r1, m = 'stone', N = 18, S = 10) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(p => V(...p))), f = curve.computeFrenetFrames(N, false), pos = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, c = curve.getPointAt(t), r = r0 + (r1 - r0) * t;
      for (let k = 0; k <= S; k++) { const a = k / S * PI * 2, p = c.clone().addScaledVector(f.normals[i], Math.cos(a) * r).addScaledVector(f.binormals[i], Math.sin(a) * r); pos.push(p.x, p.y, p.z); }
    }
    for (let i = 0; i < N; i++) for (let k = 0; k < S; k++) { const a = i * (S + 1) + k, b = a + S + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    ball(j, r0, m, pts[0]); ball(j, Math.max(r1, .012), m, pts.at(-1));
    add(j, weather(g), m); return curve;
  };
  const plate = (j, draw, depth, m, pos, rot, scale) => { const s = new THREE.Shape(); draw(s); return add(j, new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: depth * .7, bevelSize: .022, bevelSegments: 1, curveSegments: 8 }), m, pos, rot, scale); };
  /** 関節：親の中の点 at を軸にする。中身は親と同じ座標で置ける */
  const joint = (parent, at) => { const pivot = new THREE.Group(), inner = new THREE.Group(); pivot.position.set(...at); inner.position.set(-at[0], -at[1], -at[2]); pivot.add(inner); parent.add(pivot); inner.pivot = pivot; return inner; };
  /** ひだと破れのある布：肩 y1・幅 w1 から裾 y0・幅 w0 へ。z は背中側 */
  const cloak = (j, y1, w1, y0, w0, z, folds, flare = .2, m = 'dark') => {
    const NX = 48, NY = 16, pos = [], idx = [];
    for (const side of [0, 1]) for (let r = 0; r <= NY; r++) for (let c = 0; c <= NX; c++) {
      const v = r / NY, u = c / NX * 2 - 1, w = w1 + (w0 - w1) * v ** .7, fold = Math.sin(u * folds * PI + v * 1.6) * (.012 + .055 * v) + Math.sin(u * folds * 2.3 * PI + 2) * .012 * v;
      const hem = r === NY ? (Math.abs(Math.sin(u * 13)) * .1 + (hash(c, 3, 1) - .5) * .06) : 0;
      pos.push(u * w, y1 + (y0 - y1) * v + hem - u * u * .05 * (1 - v), z - fold - v * flare + u * u * (.2 - v * .06) - side * .028);
    }
    const row = NX + 1, back = row * (NY + 1);
    for (let r = 0; r < NY; r++) for (let c = 0; c < NX; c++) { const a = r * row + c, b = a + row; idx.push(a, a + 1, b, b, a + 1, b + 1, back + a, back + b, back + a + 1, back + b, back + b + 1, back + a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return add(j, weather(g), m);
  };
  return { cloak, add, ball, cone, rod, ring, box, lathe, tube, plate, joint };
}

/* ---------- 3体 ---------- */
const BUILD = {
  魔法使い族(k, root) {
    k.lathe(root, [[.6, .3], [.52, .4], [.38, .75], [.27, 1.08], [.25, 1.16]], 'stone', undefined, { fold: 11, deep: .17 });
    k.ring(root, .26, .045, 'dark', [0, 1.16, 0], [PI / 2, 0, 0]);
    k.box(root, .09, .44, .05, 'dark', [.1, .93, .3], [-.22, .25, -.05]);
    const up = k.joint(root, [0, 1.16, 0]);
    k.lathe(up, [[.24, 1.14], [.23, 1.34], [.26, 1.52], [.21, 1.64], [.08, 1.68]], 'stone', undefined, { fold: 7, deep: .08, scale: [1, 1, .85] });
    k.cloak(up, 1.65, .27, .56, .47, -.21, 4, .44);
    k.ring(up, .17, .035, 'dark', [0, 1.66, 0], [PI / 2 + .2, 0, 0]);
    const head = k.joint(up, [0, 1.7, 0]);
    k.ball(head, .17, 'stone', [0, 1.85, 0], [.92, 1.08, .95]);
    k.cone(head, .035, .1, 'stone', [0, 1.83, .17], [PI / 2 + .25, 0, 0]);
    for (const s of [-1, 1]) { k.box(head, .09, .022, .035, 'dark', [s * .062, 1.9, .155], [0, s * .3, s * .16]); k.ball(head, .017, 'glow', [s * .058, 1.868, .156]); }
    for (const s of [-1, 1]) k.tube(head, [[s * .02, 1.8, .17], [s * .1, 1.76, .17], [s * .17, 1.66, .15]], .026, .005, 'stone', 6, 6);
    for (let i = 0; i < 9; i++) { const a = (i - 4) * .17; k.tube(head, [[Math.sin(a) * .11, 1.77, .12 * Math.cos(a)], [Math.sin(a) * .15, 1.58, .23], [Math.sin(a) * .08, 1.34 - (4 - Math.abs(i - 4)) * .05, .27]], .036, .006, 'stone', 6, 6); }
    k.lathe(head, [[.46, 1.97], [.4, 1.99], [.22, 2.01]], 'dark');
    k.lathe(head, [[.22, 1.98], [.18, 2.14], [.12, 2.34], [.06, 2.46]], 'stone', undefined, { fold: 5, deep: .1 });
    k.tube(head, [[0, 2.42, 0], [.03, 2.62, -.04], [.2, 2.68, -.1], [.33, 2.56, -.12]], .065, .01);
    k.ring(head, .2, .028, 'trim', [0, 2.04, 0], [PI / 2, 0, 0]);
    // 杖を持つ腕（向かって左＝像の右手）
    const staff = k.joint(up, [.24, 1.56, 0]);
    k.tube(staff, [[.22, 1.56, 0], [.42, 1.34, .06], [.52, 1.38, .22]], .1, .085);
    k.lathe(staff, [[.14, 1.24], [.09, 1.36]], 'dark', [0, 0, 0], {}).position.set(.5, .03, .2);
    k.ball(staff, .06, 'stone', [.55, 1.39, .25]);
    k.tube(staff, [[.56, .42, .26], [.54, 1.0, .27], [.57, 1.6, .25], [.55, 2.16, .26]], .032, .038, 'dark', 16, 8);
    k.ring(staff, .15, .028, 'trim', [.55, 2.31, .26]); k.ring(staff, .105, .016, 'trim', [.55, 2.31, .26], [0, 1.2, .5]);
    for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; k.cone(staff, .022, .1, 'trim', [.55 + Math.cos(a) * .18, 2.31 + Math.sin(a) * .18, .26], [0, 0, a - PI / 2], undefined, 6); }
    k.add(staff, new THREE.OctahedronGeometry(.085), 'glow', [.55, 2.31, .26]);
    const free = k.joint(up, [-.24, 1.56, 0]);
    k.tube(free, [[-.22, 1.56, 0], [-.4, 1.3, .05], [-.3, 1.2, .28]], .1, .08);
    k.ball(free, .055, 'stone', [-.27, 1.21, .33], [1, .6, 1.2]);
    for (let i = 0; i < 3; i++) k.tube(free, [[-.29 + i * .03, 1.22, .36], [-.3 + i * .035, 1.25, .44]], .016, .01, 'stone', 3, 5);
    return { up, head, staff, free };
  },
  ドラゴン族(k, root) {
    // 下半身：座った脚・腹の板・巻いた尾（動かない）
    k.ball(root, .36, 'stone', [0, .66, -.08], [1.05, .95, 1.12]);
    for (const s of [-1, 1]) {
      k.ball(root, .2, 'stone', [s * .32, .56, -.1], [.75, 1.15, 1.2], [.4, 0, 0]);
      k.tube(root, [[s * .38, .55, .02], [s * .36, .38, .2], [s * .34, .34, .32]], .1, .08);
      for (let t = -1; t <= 1; t++) { k.tube(root, [[s * .34 + t * .06, .34, .34], [s * .34 + t * .08, .33, .46]], .036, .024, 'stone', 4, 6); k.cone(root, .022, .09, 'trim', [s * .34 + t * .085, .32, .5], [PI / 2 + .3, 0, 0], undefined, 6); }
    }
    const tail = k.tube(root, [[0, .6, -.36], [-.46, .38, -.34], [-.6, .36, .16], [-.28, .36, .5], [.2, .38, .52], [.5, .4, .34]], .16, .012, 'stone', 40, 10);
    for (let i = 3; i < 22; i++) { const t = i / 23, p = tail.getPointAt(t); k.cone(root, .04 * (1 - t) + .012, .13 * (1 - t) + .03, 'trim', [p.x, p.y + .15 * (1 - t) + .02, p.z], [0, 0, 0], [1, 1, .45], 4); }
    const up = k.joint(root, [0, .82, -.04]);
    k.ball(up, .3, 'stone', [0, 1.0, .02], [1, 1.2, .95], [.15, 0, 0]);
    for (let i = 0; i < 8; i++) { const y = .76 + i * .075, bulge = Math.sin((i + .7) / 8.6 * PI); k.ball(up, .065 + bulge * .06, 'trim', [0, y, .14 + bulge * .17], [1.25, .55, .36], [.28 - i * .06, 0, 0]); }
    const scales = (j, curve, r0, r1, rows) => { for (let i = 0; i < rows; i++) { const t = (i + .5) / rows, c = curve.getPointAt(t), tan = curve.getTangentAt(t), r = r0 + (r1 - r0) * t, side = V(1, 0, 0), back = side.clone().cross(tan).normalize(); if (back.z > 0) back.negate();
      for (let n = -3; n <= 3; n++) { const a = n * .5 + (i % 2) * .25, d = back.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a)), o = k.ball(j, r * .34, 'stone', [c.x + d.x * r * .94, c.y + d.y * r * .94, c.z + d.z * r * .94], [1, 1.25, .34]); o.lookAt(o.position.clone().add(d)); } } };
    const neck = k.joint(up, [0, 1.18, .06]);
    const nc = k.tube(neck, [[0, 1.14, .04], [0, 1.45, .24], [0, 1.76, .1], [0, 1.98, .2]], .2, .12, 'stone', 24, 12);
    scales(neck, nc, .2, .12, 11);
    for (let i = 0; i < 6; i++) { const t = .1 + i * .15, c = nc.getPointAt(t); k.cone(neck, .045, .17, 'trim', [c.x, c.y + .03, c.z - .2 + t * .06], [-.9, 0, 0], [.45, 1, 1], 4); }
    const head = k.joint(neck, [0, 2.0, .2]);
    k.ball(head, .16, 'stone', [0, 2.05, .26], [1.05, .9, 1.15]);
    k.tube(head, [[0, 2.07, .34], [0, 2.05, .56], [0, 1.98, .78]], .11, .05);
    k.ball(head, .055, 'stone', [0, 2.0, .76], [1.2, .8, 1]);
    for (const s of [-1, 1]) {
      k.tube(head, [[s * .05, 2.14, .4], [s * .13, 2.17, .3], [s * .18, 2.13, .17]], .045, .02, 'stone', 6, 6);
      k.ball(head, .02, 'glow', [s * .118, 2.092, .41], [1, .5, 1.5]);
      k.tube(head, [[s * .07, 2.13, .46], [s * .13, 2.125, .4], [s * .17, 2.1, .32]], .03, .018, 'dark', 6, 6);
      k.ball(head, .016, 'dark', [s * .035, 2.02, .8]);
      k.tube(head, [[s * .1, 2.14, .22], [s * .2, 2.36, .0], [s * .22, 2.44, -.3]], .062, .005, 'trim', 14, 8);
      k.tube(head, [[s * .15, 2.03, .2], [s * .3, 2.07, .0], [s * .37, 2.17, -.16]], .036, .004, 'trim', 10, 6);
      for (let i = 0; i < 5; i++) k.cone(head, .017, .07, 'trim', [s * (.082 - i * .009), 1.955 - i * .005, .45 + i * .07], [PI, 0, 0], undefined, 5);
    }
    const jaw = k.joint(head, [0, 1.98, .26]);
    k.tube(jaw, [[0, 1.94, .24], [0, 1.87, .48], [0, 1.88, .72]], .095, .036);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.cone(jaw, .012, .055, 'trim', [s * (.055 - i * .008), 1.915, .45 + i * .065], undefined, undefined, 5);
    const wings = [-1, 1].map(s => {
      const w = k.joint(up, [s * .2, 1.16, -.14]);
      const flip = [0, s > 0 ? 0 : PI, 0], at = [s * .2, 1.16, -.16];
      k.plate(w, sh => { sh.moveTo(0, 0); sh.quadraticCurveTo(.2, .74, .72, 1.06); sh.lineTo(1.16, .96); sh.quadraticCurveTo(.88, .78, 1.0, .4); sh.quadraticCurveTo(.76, .52, .66, .1); sh.quadraticCurveTo(.46, .32, .34, -.1); sh.quadraticCurveTo(.2, .08, 0, -.2); }, .016, 'dark', at, flip);
      for (const [x, y] of [[1.15, .96], [1.0, .4], [.66, .1], [.34, -.1]]) k.tube(w, [at, [s * (.2 + .42), 1.16 + .74, -.14], [s * (.2 + .72), 1.16 + 1.04, -.14], [s * (.2 + x), 1.16 + y, -.14]].filter((_, i) => i !== 2 || x > 1), .034, .008, 'stone', 14, 6);
      k.cone(w, .035, .17, 'trim', [s * .94, 2.29, -.14], [0, 0, -s * .5], undefined, 6);
      return w;
    });
    for (const s of [-1, 1]) { k.tube(up, [[s * .24, 1.1, .1], [s * .38, .92, .26], [s * .28, .86, .42]], .09, .055); for (let t = -1; t <= 1; t++) k.cone(up, .018, .1, 'trim', [s * .28 + t * .045, .83, .49], [PI / 2 + .5, 0, 0], undefined, 5); }
    return { up, neck, head, jaw, wingL: wings[0], wingR: wings[1] };
  },
  戦士族(k, root) {
    for (const s of [-1, 1]) {
      k.box(root, .2, .1, .26, 'stone', [s * .17, .35, .02]); k.ball(root, .1, 'trim', [s * .17, .34, .17], [1, .75, 1.2]);
      k.lathe(root, [[.1, .38], [.13, .6], [.1, .72], [.13, .8], [.12, .98]], 'stone', [s * .16, 0, 0]);
      k.ball(root, .085, 'trim', [s * .16, .72, .09], [1, 1.2, .7]);
    }
    k.lathe(root, [[.36, .66], [.3, .86], [.23, 1.04], [.2, 1.12]], 'dark', undefined, { fold: 9, deep: .11, scale: [1, 1, .8] });
    for (let i = -2; i <= 2; i++) k.box(root, .095, .3, .035, 'stone', [i * .108, .9, .25 - Math.abs(i) * .035], [-.24, i * .22, 0]);
    k.ring(root, .215, .042, 'trim', [0, 1.1, 0], [PI / 2, 0, 0], [1, .82, 1]);
    const up = k.joint(root, [0, 1.12, 0]);
    k.lathe(up, [[.2, 1.1], [.25, 1.28], [.34, 1.48], [.27, 1.64], [.1, 1.7]], 'stone', undefined, { scale: [1, 1, .72] });
    k.tube(up, [[0, 1.18, .19], [0, 1.45, .26], [0, 1.66, .13]], .022, .022, 'trim', 10, 6);
    for (const s of [-1, 1]) k.tube(up, [[s * .02, 1.4, .26], [s * .18, 1.52, .21], [s * .27, 1.62, .08]], .016, .01, 'trim', 8, 5);
    k.cloak(up, 1.65, .27, .46, .42, -.23, 4, .24);
    k.rod(up, .09, .11, .12, 'stone', [0, 1.73, 0]);
    const head = k.joint(up, [0, 1.76, 0]);
    k.ball(head, .19, 'stone', [0, 1.92, 0], [.95, 1.08, 1]);
    k.box(head, .26, .032, .06, 'dark', [0, 1.93, .17]); for (const s of [-1, 1]) k.ball(head, .016, 'glow', [s * .055, 1.93, .2]);
    k.box(head, .03, .18, .05, 'trim', [0, 1.88, .19]);
    for (let i = -2; i <= 2; i++) if (i) k.box(head, .016, .08, .02, 'dark', [i * .035, 1.81, .175], [.2, i * .2, 0]);
    k.ring(head, .188, .022, 'trim', [0, 1.98, 0], [PI / 2, 0, 0]);
    k.tube(head, [[0, 2.08, .16], [0, 2.26, .04], [0, 2.18, -.2], [0, 1.94, -.34]], .055, .012, 'trim');
    for (let i = 0; i < 8; i++) { const t = i / 8; k.cone(head, .03, .16 - t * .06, 'dark', [0, 2.25 - t * t * .26, .08 - t * .38], [-.5 - t * 1.4, 0, 0], [.4, 1, 1], 4); }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.ball(up, .17 - i * .025, i ? 'stone' : 'trim', [s * (.38 + i * .045), 1.6 - i * .075, 0], [1, .55, 1.05], [0, 0, -s * .45]);
    const sword = k.joint(up, [.36, 1.56, 0]);
    k.tube(sword, [[.36, 1.54, 0], [.5, 1.3, .04], [.54, 1.22, .24]], .09, .068);
    k.ball(sword, .085, 'trim', [.5, 1.3, .04]); k.ball(sword, .072, 'stone', [.55, 1.22, .27]);
    k.rod(sword, .028, .028, .24, 'dark', [.555, 1.22, .28], [0, 0, -.08], 8); k.ball(sword, .045, 'trim', [.545, 1.08, .28]);
    k.box(sword, .34, .05, .08, 'trim', [.567, 1.36, .28], [0, 0, -.08]);
    k.plate(sword, s => { s.moveTo(-.07, 0); s.lineTo(-.055, .86); s.lineTo(0, 1.04); s.lineTo(.055, .86); s.lineTo(.07, 0); }, .016, 'metal', [.568, 1.38, .27], [0, 0, -.08]);
    k.box(sword, .018, .72, .052, 'dark', [.6, 1.76, .278], [0, 0, -.08]);
    const shield = k.joint(up, [-.36, 1.56, 0]);
    k.tube(shield, [[-.36, 1.54, 0], [-.5, 1.28, .06], [-.42, 1.22, .22]], .09, .068);
    const kite = s => { s.moveTo(-.27, .34); s.quadraticCurveTo(0, .46, .27, .34); s.quadraticCurveTo(.26, -.12, 0, -.46); s.quadraticCurveTo(-.26, -.12, -.27, .34); };
    k.plate(shield, kite, .05, 'trim', [-.45, 1.18, .28], [0, -.3, .05]); k.plate(shield, kite, .03, 'stone', [-.465, 1.185, .33], [0, -.3, .05], [.82, .84, 1]);
    k.box(shield, .05, .56, .03, 'dark', [-.47, 1.16, .39], [0, -.3, .05]); k.box(shield, .32, .05, .03, 'dark', [-.47, 1.27, .39], [0, -.3, .05]);
    k.add(shield, new THREE.OctahedronGeometry(.07), 'glow', [-.475, 1.27, .42], undefined, [1, 1, .6]);
    return { up, head, sword, shield };
  },
};

/* ---------- 台座：石の段・刻み・属性色の宝石 ---------- */
function pedestal(k, root) {
  k.lathe(root, [[.02, 0], [.7, 0], [.72, .07], [.62, .11], [.58, .21], [.65, .25], [.62, .3], [.02, .3]], 'base');
  for (let i = 0; i < 28; i++) { const a = i / 28 * PI * 2; k.box(root, .035, .085, .03, 'dark', [Math.sin(a) * .6, .16, Math.cos(a) * .6], [0, a, 0]); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; k.add(root, new THREE.OctahedronGeometry(.062), 'gem', [Math.sin(a) * .66, .165, Math.cos(a) * .66], [0, a, 0], [1, 1.25, .8]); k.ring(root, .064, .014, 'trim', [Math.sin(a) * .665, .165, Math.cos(a) * .665], [0, a, 0]); }
  k.ring(root, .68, .02, 'trim', [0, .075, 0], [PI / 2, 0, 0]);
}

/** 関節ごとに、直に置いた形を材質別に1つへまとめる */
function bake(node) {
  for (const c of [...node.children]) if (!c.isMesh) bake(c);
  const groups = new Map();
  for (const m of node.children) if (m.isMesh) { if (!groups.has(m.userData.m)) groups.set(m.userData.m, []); groups.get(m.userData.m).push(m); }
  for (const list of groups.values()) {
    const pos = [], nor = [];
    for (const m of list) { m.updateMatrix(); const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix); pos.push(g.attributes.position.array); nor.push(g.attributes.normal.array); node.remove(m); m.geometry.dispose(); }
    const join = a => { const out = new Float32Array(a.reduce((s, x) => s + x.length, 0)); let at = 0; for (const x of a) { out.set(x, at); at += x.length; } return out; };
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(join(pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(join(nor), 3));
    node.add(new THREE.Mesh(g, list[0].material));
  }
}

/** 属性の色 [石に混ぜる色, 宝石と光] */
export const ATTR = { 光: [0xe8d9a8, 0xfff0a0], 闇: [0x6a4a92, 0xc878ff], 炎: [0xb0503c, 0xff8838], 水: [0x4a78a8, 0x60d8ff], 風: [0x5a9470, 0x80ffb0], 地: [0x9a7650, 0xffbc60], 神: [0xc89a38, 0xffe060] };
const cache = new Map();
function materials(attr) {
  if (!cache.has(attr)) {
    const [tint, light] = ATTR[attr] || ATTR.地, mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);
    cache.set(attr, {
      stone: stoneMaterial(mix(0xb4ada0, tint, .45)), dark: stoneMaterial(mix(0x4e4a46, tint, .38), { rough: .82 }), trim: stoneMaterial(mix(0xd6c49a, tint, .22), { rough: .42, metal: .55, bump: .012 }),
      metal: stoneMaterial(0xc8ccd2, { rough: .3, metal: .85, bump: .008 }), base: stoneMaterial(mix(0x38343a, tint, .3), { rough: .6, metal: .15, bump: .028 }),
      gem: new THREE.MeshStandardMaterial({ color: light, emissive: light, emissiveIntensity: .55, roughness: .08, metalness: .3, flatShading: true }), glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(light).lerp(new THREE.Color(0xffffff), .35) }),
    });
  }
  return cache.get(attr);
}
export const RACES = Object.keys(BUILD);

export function statue(race, attr) {
  const k = kit(materials(attr)), root = new THREE.Group();
  pedestal(k, root);
  const joints = BUILD[race](k, root);
  bake(root);
  return { root, joints, race, light: (ATTR[attr] || ATTR.地)[1] };
}

/** 姿勢。act＝'attack'｜'effect'｜'target'、t＝0..1。重い石が動くように、ためてから一気に */
export function pose(s, act, t) {
  const J = s.joints;
  for (const j of Object.values(J)) j.pivot.rotation.set(0, 0, 0);
  if (!act) return;
  const sm = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); }, span = (a, b) => sm((t - a) / (b - a));
  const hold = span(.1, .34) * (1 - span(.78, 1)), ready = span(.08, .3) * (1 - span(.4, .5)), strike = span(.4, .5) * (1 - span(.76, 1)), beat = Math.sin(t * 34) * hold * .5;
  const rot = (j, x = 0, y = 0, z = 0) => J[j]?.pivot.rotation.set(x, y, z);
  if (s.race === '魔法使い族') {
    if (act === 'attack') { rot('up', -.12 * ready + .2 * strike, .35 * ready - .25 * strike); rot('staff', -.5 * ready + 1.05 * strike, 0, .45 * ready); rot('free', -.9 * strike, 0, -.5 * ready); rot('head', .1 * strike); }
    else if (act === 'effect') { rot('up', -.14 * hold); rot('staff', -.35 * hold, 0, .95 * hold + beat * .06); rot('free', -.7 * hold, 0, -1.25 * hold - beat * .06); rot('head', -.24 * hold); }
    else { rot('up', -.1 * hold, .4 * hold); rot('head', .06 * hold, -.55 * hold); rot('staff', .1 * hold, -.9 * hold, .5 * hold); rot('free', -1.1 * hold, .4 * hold); }
  } else if (s.race === 'ドラゴン族') {
    const wing = (x, y, z) => { rot('wingL', x, -y, -z); rot('wingR', x, y, z); };
    if (act === 'attack') { rot('up', -.1 * ready + .22 * strike); rot('neck', -.45 * ready + .65 * strike); rot('head', .3 * ready - .4 * strike); rot('jaw', .62 * strike + .1 * ready); wing(0, -.35 * strike + .25 * ready, .3 * ready - .2 * strike); }
    else if (act === 'effect') { rot('up', -.14 * hold); rot('neck', -.4 * hold); rot('head', -.42 * hold); rot('jaw', .45 * hold); wing(0, .5 * hold, -.18 * hold + beat * .22); }
    else { rot('up', -.18 * hold); rot('neck', -.3 * hold, .35 * hold); rot('head', .45 * hold, .25 * hold); rot('jaw', .2 * hold); wing(.15 * hold, -1.15 * hold, -.1 * hold); }
  } else {
    if (act === 'attack') { rot('up', -.08 * ready + .2 * strike, .45 * ready - .5 * strike); rot('sword', -1.5 * ready + .85 * strike, 0, -.2 * ready + .35 * strike); rot('shield', .1 * strike, 0, -.35 * strike); rot('head', .08 * strike, -.3 * ready + .3 * strike); }
    else if (act === 'effect') { rot('up', -.1 * hold); rot('sword', -.25 * hold, 0, .55 * hold + beat * .05); rot('shield', -.2 * hold, 0, -.55 * hold); rot('head', -.28 * hold); }
    else { rot('up', .06 * hold, -.35 * hold); rot('shield', -.7 * hold, .85 * hold, .15 * hold); rot('sword', .45 * hold, 0, .35 * hold); rot('head', .12 * hold, .25 * hold); }
  }
}
