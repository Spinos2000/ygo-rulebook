// 手と腕の自作の立体（外部のモデル・素材は使わない）。
// 手の座標：指は +Y、手のひらは +Z 向き、親指は +X 側（右手を自分の方へ手のひらを向けた形）。長さの単位は卓の画面の px
import { THREE } from './lab-3d.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** なめらかに太さが変わる管（両端は丸く閉じる）。set(中心の点, 太さ[横,厚み]) で形を作り直す */
function loft(material, { rings = 28, sides = 18, color } = {}) {
  const n = (rings + 1) * (sides + 1), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), idx = [];
  for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) { const a = i * (sides + 1) + j, b = a + sides + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const geo = new THREE.BufferGeometry();
  geo.setIndex(idx); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mesh = new THREE.Mesh(geo, material); mesh.frustumCulled = false; mesh.castShadow = true;
  const c = new THREE.Color(), T = V(), S = V(), U = V(), X = V(1, 0, 0), P = V();
  mesh.set = (points, radii) => {
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal'), m = radii.length - 1;
    for (let i = 0; i <= rings; i++) {
      const u = i / rings, f = u * m, k = Math.min(m - 1, Math.floor(f)), w = f - k, s = w * w * (3 - 2 * w);
      // 両端は丸くすぼめる
      const cap = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (u - .93) / .07), 2))) * Math.sqrt(Math.max(.02, 1 - Math.pow(Math.max(0, (.05 - u) / .05), 2)));
      const rx = (radii[k][0] + (radii[k + 1][0] - radii[k][0]) * s) * cap, rz = (radii[k][1] + (radii[k + 1][1] - radii[k][1]) * s) * cap;
      curve.getPoint(u, P); curve.getTangent(u, T);
      S.copy(X).addScaledVector(T, -X.dot(T)).normalize(); U.crossVectors(S, T).normalize();
      for (let j = 0; j <= sides; j++) {
        const a = j / sides * Math.PI * 2, o = (i * (sides + 1) + j) * 3, cs = Math.cos(a), sn = Math.sin(a);
        pos[o] = P.x + S.x * cs * rx + U.x * sn * rz; pos[o + 1] = P.y + S.y * cs * rx + U.y * sn * rz; pos[o + 2] = P.z + S.z * cs * rx + U.z * sn * rz;
        if (color) { color(c, u, sn); col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b; } else { col[o] = col[o + 1] = col[o + 2] = 1; }
      }
    }
    geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true; geo.computeVertexNormals();
  };
  return mesh;
}

/** 光でできた手の材質：ふちほど明るく、面は透けて盤が見える。流れる光の筋 */
const lightMaterial = u => new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.FrontSide,
  vertexShader: 'varying vec3 n, e, p; void main(){ p = position; vec4 mv = modelViewMatrix * vec4(position,1.); n = normalize(normalMatrix * normal); e = -mv.xyz; gl_Position = projectionMatrix * mv; }',
  fragmentShader: `uniform float time, alpha; varying vec3 n, e, p;
    void main(){ float rim = pow(1. - abs(dot(normalize(n), normalize(e))), 1.6); float flow = pow(.5 + .5 * sin(p.y * .14 - time * 4. + sin(p.x * .11) * 2.), 8.);
      vec3 c = mix(vec3(.12, .75, .95), vec3(.8, 1., 1.), rim) + vec3(1., .85, .45) * flow * .8;
      gl_FragColor = vec4(c, alpha * clamp(.16 + rim * .8 + flow * .3, 0., .92)); }` });

const KIND = {
  glove: { skin: () => new THREE.MeshStandardMaterial({ color: 0x232a3e, roughness: .48, metalness: .15, vertexColors: true, transparent: true }), sleeve: 0x2d2342, cuff: 0xd9ad45 },
  bare: { skin: () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .62, metalness: 0, vertexColors: true, transparent: true, emissive: 0x2a0d06, emissiveIntensity: .5 }), sleeve: 0xe8e6e0, cuff: 0xf6f5f1 },
  light: { sleeve: null },
};
const SKIN = new THREE.Color(0xe3ab8b), PINK = new THREE.Color(0xd2826f), PALE = new THREE.Color(0xefc4a6);

/**
 * 手と腕。kind：'glove'｜'light'｜'bare'。
 * pose：{ curl:[親指,人差し指,中指,薬指,小指]（0=伸ばす 1=握る）, spread：指の開き, thumbIn：親指の内への寄せ }
 */
export function makeHand(kind) {
  const g = new THREE.Group(), u = { time: { value: 0 }, alpha: { value: 1 } }, mats = [];
  const keep = m => { mats.push(m); return m; };
  const light = kind === 'light', K = KIND[kind];
  const skin = keep(light ? lightMaterial(u) : K.skin());
  // 肌の色むら：指先と関節は赤み、手のひら側は明るく。手袋は縫い目と関節の折れを濃く
  const tint = joints => (c, v, face) => {
    if (kind === 'bare') { c.copy(SKIN); const j = Math.max(0, ...joints.map(q => 1 - Math.abs(v - q) / .055)); c.lerp(PINK, j * .55 + Math.max(0, v - .88) * 3 * .5); if (face > .3) c.lerp(PALE, (face - .3) * .7); }
    else if (kind === 'glove') { const j = Math.max(0, ...joints.map(q => 1 - Math.abs(v - q) / .035)); c.setScalar(1 - j * .4 + (face < -.6 ? .25 : 0)); }
    else c.setScalar(1);
  };
  const add = m => { g.add(m); return m; };
  const palm = add(loft(skin, { rings: 24, sides: 26, color: tint([]) }));
  const heel = add(loft(skin, { color: tint([]) }));   // 親指の付け根のふくらみ
  const fingers = [
    { x: 24, y: 62, len: [30, 22, 20], r: [10.5, 9.4, 8.2, 6.8], lean: .09 },
    { x: 6, y: 66, len: [34, 25, 21], r: [10.8, 9.6, 8.4, 6.9], lean: 0 },
    { x: -12, y: 63, len: [31, 23, 20], r: [10.2, 9.1, 8, 6.6], lean: -.09 },
    { x: -28, y: 56, len: [24, 18, 17], r: [9, 8, 7, 5.8], lean: -.2 },
  ].map(f => ({ ...f, mesh: add(loft(skin, { rings: 30, sides: 16, color: tint([.34, .66]) })) }));
  const thumb = add(loft(skin, { rings: 30, sides: 16, color: tint([.42, .72]) }));
  const arm = add(loft(skin, { rings: 20, sides: 24, color: tint([]) }));
  // 爪（素手）・手の甲の飾り（手袋）
  const nails = kind === 'bare' ? [0, 1, 2, 3, 4].map(() => add(new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), keep(new THREE.MeshStandardMaterial({ color: 0xf0c4bc, roughness: .16, metalness: .05, transparent: true }))))) : [];
  const gold = kind === 'glove' ? keep(new THREE.MeshStandardMaterial({ color: K.cuff, metalness: .9, roughness: .28, emissive: 0x3a2500, transparent: true })) : null;
  if (gold) {
    const plate = add(new THREE.Mesh(new THREE.SphereGeometry(1, 28, 16), gold)); plate.scale.set(17, 21, 5); plate.position.set(-1, 30, -17); plate.castShadow = true;
    const gem = add(new THREE.Mesh(new THREE.OctahedronGeometry(8), keep(new THREE.MeshStandardMaterial({ color: 0x35d6b0, emissive: 0x0c6a52, metalness: .4, roughness: .15, transparent: true })))); gem.position.set(-1, 30, -23); gem.scale.z = .6;
    for (const f of fingers) { const k = add(new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), gold)); k.scale.set(6, 4, 3); k.position.set(f.x, f.y - 6, -12.5); }
  }
  // 袖と袖口
  let sleeve = null;
  if (K.sleeve != null) {
    sleeve = add(loft(keep(new THREE.MeshStandardMaterial({ color: K.sleeve, roughness: .78, vertexColors: true, transparent: true })), { rings: 36, sides: 28, color: (c, v, face) => c.setScalar(1 - .3 * Math.max(0, Math.sin(v * 34 + face * 3)) * (v > .2 ? 1 : 0)) }));
    const cuffMat = keep(new THREE.MeshStandardMaterial({ color: K.cuff, metalness: kind === 'glove' ? .85 : .02, roughness: kind === 'glove' ? .3 : .7, transparent: true }));
    for (const [y, rx, rz, t] of [[-66, 31, 23, 4.5], [-80, 34, 26, 3]]) { const ring = add(new THREE.Mesh(new THREE.TorusGeometry(1, t / 32, 10, 48), cuffMat)); ring.scale.set(rx, rz, 32); ring.rotation.x = Math.PI / 2; ring.position.set(0, y, 0); ring.castShadow = true; }
  } else {
    for (const y of [-52, -66]) { const ring = add(new THREE.Mesh(new THREE.TorusGeometry(1, .05, 8, 48), keep(new THREE.MeshBasicMaterial({ color: 0xffe6a0, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false })))); ring.scale.set(29, 20, 20); ring.rotation.x = Math.PI / 2; ring.position.y = y; }
  }
  // 手のひらと腕は形が変わらないので一度だけ作る
  palm.set([V(0, -52, 0), V(1, -28, 0), V(2, 4, -1), V(0, 36, -2), V(-1, 60, -2), V(-1, 72, -2)], [[23, 17], [27, 16], [34, 15], [37, 13], [36, 11], [28, 8]]);
  heel.set([V(10, -36, 2), V(24, -14, 6), V(31, 8, 6), V(33, 24, 4)], [[11, 10], [17, 13], [15, 12], [10, 9]]);
  arm.set([V(-14, -900, -40), V(-5, -230, -14), V(-1, -130, -3), V(0, -70, 0), V(0, -36, 0)], [[42, 36], [37, 31], [29, 23], [22, 16], [23, 16]]);
  sleeve?.set([V(-16, -1000, -60), V(-7, -300, -20), V(-3, -180, -9), V(-1, -110, -1), V(0, -70, 0)], [[66, 56], [52, 44], [43, 35], [34, 27], [29, 22]]);

  const chain = (start, len, angles, lean) => {
    const pts = [start.clone()]; let a = 0, p = start.clone();
    len.forEach((l, i) => { a += angles[i]; const d = V(Math.sin(lean) * Math.cos(a), Math.cos(lean) * Math.cos(a), Math.sin(a)); p = p.clone().addScaledVector(d, l); pts.push(p); });
    return pts;
  };
  const nail = (m, pts, size, back) => {
    const tip = pts[pts.length - 1], prev = pts[pts.length - 2], d = tip.clone().sub(prev).normalize(), side = V(1, 0, 0).addScaledVector(d, -d.x).normalize(), up = V().crossVectors(side, d).normalize();
    m.position.copy(tip).addScaledVector(d, -size * 1.25).addScaledVector(up, back * size * .78);
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, d, up));
    m.scale.set(size * .62, size * 1.05, size * .26);
  };
  g.pose = pose => {
    const spread = pose.spread ?? 1;
    fingers.forEach((f, i) => {
      const c = pose.curl[i + 1], start = V(f.x * .96, f.y - 14, -2);
      const pts = chain(start, [14, ...f.len], [c * .1, c * 1.05, c * 1.25, c * .95], f.lean * spread);
      f.mesh.set(pts, [[f.r[0] * 1.08, f.r[0] * 1.02], [f.r[0], f.r[0] * .95], [f.r[1], f.r[1] * .92], [f.r[2], f.r[2] * .9], [f.r[3], f.r[3] * .86]]);
      if (nails[i]) nail(nails[i], pts, f.r[3] * 1.12, -1);
    });
    // 親指：付け根から横へ出て、曲げると手のひらの前へ回り込む
    const c = pose.curl[0], tin = pose.thumbIn ?? 0;
    const t0 = V(18, -24, 4), t1 = V(39 - tin * 6, 6, 9 + c * 8), t2 = V(50 - tin * 24, 33, 10 + c * 22), t3 = V(50 - tin * 38, 56 - c * 4, 9 + c * 28);
    thumb.set([t0, t1, t2, t3], [[15, 13], [13, 11.5], [10.6, 9.4], [8, 7]]);
    if (nails[4]) nail(nails[4], [t2, t3], 8.4, -1);
  };
  g.set = (time, alpha) => {
    u.time.value = time; u.alpha.value = alpha; g.visible = alpha > .01;
    if (!light) for (const m of mats) { m.opacity = alpha; m.depthWrite = alpha > .98; } else for (const m of mats) if (m.isMeshBasicMaterial) m.opacity = .9 * alpha;
  };
  g.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = !light; } });
  g.pose({ curl: [.3, .2, .25, .3, .35] });
  return g;
}
