// 3Dの部品（使い回す物）。見た目はカードごとに調整して使う
import { THREE } from './lab-3d.js';

/** 鎖：輪を互い違いに並べる。set(点の列(THREE.Vector3[]), どこまで伸びたか0〜1, ゆれ) で道に沿って置く */
export function chain(scene, { link = .07, max = 70, color = 0xaeb6c8 } = {}) {
  const geo = new THREE.TorusGeometry(link * .5, link * .14, 8, 18); geo.scale(1.35, .85, 1);
  const mat = new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: .28, transparent: true, emissive: 0x140a28 });
  const mesh = new THREE.InstancedMesh(geo, mat, max); mesh.frustumCulled = false; scene.add(mesh);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), X = new THREE.Vector3(1, 0, 0);
  return {
    mesh, mat,
    set(points, grow = 1, jitter = 0, order = 6) {
      mesh.renderOrder = order;
      if (grow <= 0) { mesh.count = 0; return; }
      const curve = new THREE.CatmullRomCurve3(points), len = curve.getLength(), n = Math.min(max, Math.floor(len * grow / (link * .9)));
      for (let i = 0; i < n; i++) {
        const u = i * link * .9 / len, p = curve.getPointAt(u), t = curve.getTangentAt(u);
        if (jitter) { p.x += Math.sin(i * 7.3 + performance.now() / 23) * jitter; p.y += Math.cos(i * 5.1 + performance.now() / 29) * jitter; }
        q.setFromUnitVectors(X, t); q2.setFromAxisAngle(X, i % 2 ? 1.35 : 0); q.multiply(q2);
        mesh.setMatrixAt(i, m.compose(p, q, s));
      }
      mesh.count = n; mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
