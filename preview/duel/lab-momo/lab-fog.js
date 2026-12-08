// 立体の霧（先輩の決定「霧も立体にしたい」）。ふちが溶ける球をたくさん奥行きをずらして漂わせる＝本物の立体なので、重なりと奥行きが出る
// 画質：?q=pc（パソコン用）は球を多く・細かく。指定なし（スマホ用）は少なめ
import { THREE } from './lab-3d.js';

export const PC = (window.__fx3d ? window.__fx3d.q : new URLSearchParams(location.search).get('q')) === 'pc';

/** color：霧の色（線形RGB 0〜1）。返り値の update(時刻(秒), 濃さ0〜1) を毎コマ呼ぶ */
export function fog3d(scene, { color = [.12, .14, .2], width = 2.6, height = 4, depth = .9, size = .42, density = .11 } = {}) {
  const n = PC ? 90 : 30;
  const u = { color: { value: new THREE.Vector3(...color) }, alpha: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vN, vV; void main(){ vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.); vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 color; uniform float alpha; varying vec3 vN, vV; void main(){ float f = pow(abs(dot(normalize(vN), normalize(vV))), 3.); gl_FragColor = vec4(color, f * alpha); }' });
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, PC ? 3 : 2), mat, n);
  mesh.frustumCulled = false; mesh.renderOrder = -1.5; mesh.userData.solid = true; scene.add(mesh);
  const seeds = Array.from({ length: n }, (_, i) => [Math.sin(i * 12.99) * .5 + .5, Math.sin(i * 78.23) * .5 + .5, Math.sin(i * 39.42) * .5 + .5, Math.sin(i * 4.14) * .5 + .5]);
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  return {
    update(clock, k) {
      u.alpha.value = density * k; mesh.visible = k > .001; if (!mesh.visible) return;
      seeds.forEach(([a, b, c, d], i) => {
        const x = ((a + clock * (.012 + c * .02)) % 1 - .5) * (width + .6);
        p.set(x + Math.sin(clock * .5 + d * 9) * .08, (b - .5) * height + Math.sin(clock * .37 + a * 7) * .06, (c - .5) * depth - .1);
        const r = size * (.55 + d * .9) * (1 + Math.sin(clock * .6 + b * 8) * .08);
        s.set(r * 1.35, r * .8, r * .7); mesh.setMatrixAt(i, m.compose(p, q, s));
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
