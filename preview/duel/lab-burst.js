// 威力の飛び出し（演出必須事項6）：割れた・壊れた瞬間に、立体の破片が画面の手前へ飛び出してくる
// 短い時間（0.7秒）で画面の外へ抜けるので、卓の情報が見えないままにならない
import { THREE } from './lab-3d.js';

/** burst(scene, {color, count}) → update(経過ミリ秒, 中心 {x,y}, カメラ)。経過が0〜DUR の間だけ見える */
export function burst(scene, { color = 0xcfd8ff, emissive = 0x222233, count = 34, size = .06, metal = .5 } = {}) {
  const mat = new THREE.MeshStandardMaterial({ color, emissive, metalness: metal, roughness: .35, flatShading: true, transparent: true });
  const mesh = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1), mat, count);
  mesh.frustumCulled = false; mesh.renderOrder = 8; mesh.visible = false; mesh.userData.solid = true; scene.add(mesh);
  const R = i => { const v = Math.sin(i * 91.7 + 3.1) * 4373.1; return v - Math.floor(v); };
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), e = new THREE.Euler();
  const DUR = 700;
  return (since, at, camera) => {
    const f = since / DUR;
    mesh.visible = f > 0 && f < 1; if (!mesh.visible) return;
    const k = 1 - (1 - f) ** 2, front = camera.position.z * .82; // カメラのすぐ手前まで
    for (let i = 0; i < count; i++) {
      const a = R(i) * Math.PI * 2, spread = .25 + R(i + 50) * 1.15, near = R(i + 100);
      p.set(at.x + Math.cos(a) * spread * k, at.y + Math.sin(a) * spread * k * 1.2 - f * f * .25, .1 + near * front * k);
      e.set(f * 9 * R(i + 7), f * 7 * R(i + 11), a); q.setFromEuler(e);
      s.setScalar(size * (.4 + R(i + 23)) * Math.min(1, f * 6)); s.y *= 1.8;
      mesh.setMatrixAt(i, m.compose(p, q, s));
    }
    mesh.instanceMatrix.needsUpdate = true;
    mat.opacity = 1 - Math.max(0, (f - .55) / .45);
  };
}
