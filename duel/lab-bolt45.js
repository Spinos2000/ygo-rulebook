// 雷の部品（サイクロンの雷＝lab-cyclone45.js の bolts / jag / stroke と同じ作りを、他の札でも使えるように取り出したもの）。
// 稲妻＝折れて枝分かれする立体の筋（管）。白い芯・青緑の縁・淡い光の3重。unit＝世界の大きさの倍率（サイクロンの札幅 .7 を 1 とする）
import { THREE } from './lab-3d.js';

const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };

/** 稲妻の筋を並べる入れ物。set(segs) で道を入れ、show(front, a, g) で上から何割まで届いたかを見せる */
export function bolts(scene, N, order, unit = 1, tints = null) {
  const geo = new THREE.CylinderGeometry(1, 1, 1, 7, 1, true); geo.rotateX(Math.PI / 2);
  const layer = (radius, rgb, soft, o) => {
    const u = { alpha: { value: 0 }, tint: { value: new THREE.Vector3(...rgb) } };
    const m = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec3 n, e; void main(){ vec4 mv = modelViewMatrix * instanceMatrix * vec4(position,1.); n = normalize(normalMatrix * mat3(instanceMatrix) * normal); e = -mv.xyz; gl_Position = projectionMatrix * mv; }',
      fragmentShader: `uniform vec3 tint; uniform float alpha; varying vec3 n, e; void main(){ float f = pow(abs(dot(normalize(n), normalize(e))), ${soft.toFixed(2)}); gl_FragColor = vec4(tint, alpha * f); }` }), N);
    m.frustumCulled = false; m.renderOrder = o; m.count = 0; m.visible = false; scene.add(m);
    return { m, u, radius: radius * unit };
  };
  const t = tints || [[.006, .42, .35], [.12, 1.35, 1.12], [2.3, 2.75, 2.65]];
  const layers = [layer(.2, t[0], 3.2, order), layer(.083, t[1], 1.7, order + .01), layer(.043, t[2], .35, order + .02)];
  const o = new THREE.Object3D(), d = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  let list = [];
  return {
    meshes: layers.map(L => L.m),
    /** segs＝[{ a, b, r（太さの倍率）, d（上からの到達の割合0〜1）}]。d の順に並べ替える */
    set(segs) {
      list = [...segs].sort((p, q) => p.d - q.d).slice(0, N);
      for (const L of layers) {
        list.forEach((s, i) => { d.copy(s.b).sub(s.a); const len = d.length() || 1e-4; o.position.copy(s.a).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(Z, d.divideScalar(len)); o.scale.set(L.radius * s.r, L.radius * s.r, len + L.radius * s.r * .7); o.updateMatrix(); L.m.setMatrixAt(i, o.matrix); });
        L.m.instanceMatrix.needsUpdate = true;
      }
    },
    /** front＝上から何割まで届いたか、a＝芯の濃さ、g＝まわりの光の濃さ */
    show(front, a, g) {
      let n = 0; while (n < list.length && list[n].d <= front) n++;
      layers.forEach((L, i) => { L.count = n; L.m.count = n; const al = i === 2 ? a : i === 1 ? Math.max(a * .9, g * .6) : g * .55; L.u.alpha.value = al; L.m.visible = n > 0 && al > .005; });
    },
  };
}

/** from から to へ、折れ曲がる道（中点をずらして分ける） */
export function jag(from, to, levels, spread, seed) {
  let pts = [from.clone(), to.clone()];
  for (let l = 0, s = spread; l < levels; l++, s *= .52) {
    const next = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const m = pts[i - 1].clone().add(pts[i]).multiplyScalar(.5), k = seed + l * 131 + i * 17;
      m.x += (H(k) - .5) * 2 * s; m.y += (H(k + 1) - .5) * 1.2 * s; m.z += (H(k + 2) - .5) * s;
      next.push(m, pts[i]);
    }
    pts = next;
  }
  return pts;
}

const sgm = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** 本流1本と枝。unit の大きさに合わせて作る */
export function stroke(from0, to0, seed, unit = 1) {
  const from = from0.clone().divideScalar(unit), to = to0.clone().divideScalar(unit);
  const trunk = jag(from, to, 6, .55, seed), n = trunk.length - 1, segs = [];
  for (let i = 0; i < n; i++) segs.push({ a: trunk[i], b: trunk[i + 1], r: (1.15 - .25 * (i / n)) * (1 - .68 * sgm(i / n, .8, .98)), d: (i + 1) / n });
  const dir = new THREE.Vector3(), side = new THREE.Vector3();
  [6, 13, 19, 27, 34, 41, 49].forEach((at, k) => {
    const root = trunk[at]; dir.copy(trunk[Math.min(n, at + 10)]).sub(root).normalize();
    side.set((k % 2 ? 1 : -1) * (.55 + H(seed + k) * .6), (H(seed + k + 5) - .5) * 1.1, (H(seed + k + 9) - .4) * .7);
    const len = (.55 + H(seed + k + 20) * 1.05) * (1 - at / n * .45);
    const end = root.clone().addScaledVector(dir, len * .75).addScaledVector(side, len * .75); end.z = Math.max(.1 / unit, end.z);
    const b = jag(root, end, 4, len * .16, seed + 900 + k * 37);
    for (let i = 0; i < b.length - 1; i++) segs.push({ a: b[i], b: b[i + 1], r: .46 * (1 - i / b.length * .75), d: (at + i * .6) / n });
    if (k % 3 === 1) { const from2 = b[7], end2 = from2.clone().add(side.clone().multiplyScalar(-.25)).addScaledVector(dir, .42); end2.z = Math.max(.1 / unit, end2.z); const c = jag(from2, end2, 3, .09, seed + 1700 + k); for (let i = 0; i < c.length - 1; i++) segs.push({ a: c[i], b: c[i + 1], r: .22, d: (at + 5 + i * .5) / n }); }
  });
  for (const s of segs) { s.a = s.a.clone().multiplyScalar(unit); s.b = s.b.clone().multiplyScalar(unit); }
  return segs;
}

/** 光のかたまり（ふちの無い立体の球）。返す関数 (位置, 大きさ, 濃さ) で置く */
export function glowBall(scene, rgb, order) {
  const u = { alpha: { value: 0 }, tint: { value: new THREE.Vector3(...rgb) } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 n, e; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); n = normalize(normalMatrix * normal); e = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 n, e; uniform vec3 tint; uniform float alpha; void main(){ float f = pow(abs(dot(normalize(n), normalize(e))), 3.4); gl_FragColor = vec4(tint, alpha * f); }' }));
  m.renderOrder = order; m.frustumCulled = false; m.visible = false; scene.add(m);
  return (p, s, a) => { m.visible = a > .005 && s > .01; if (!m.visible) return; m.position.copy(p); m.scale.set(s, s, s); u.alpha.value = a; };
}
