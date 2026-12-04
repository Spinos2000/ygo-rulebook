// 平面に見える物を立体にする共通の部品（先輩の決定「できる限り全部立体に」「影も立体に」）
//   solidify(renderer, scene)：①札に厚み（ふち）を付ける ②本物の影（光源から落ちる、形どおりの影）を卓の面に落とす
// 使い方：札やモデルを scene に入れた後に1回呼ぶ。札は「絵を貼った PlaneGeometry の MeshBasicMaterial」を自動で見分ける
import { THREE } from './lab-3d.js';

export function solidify(renderer, scene, { floor = -.14, opacity = .42, light = null } = {}) {
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  let sun = light;
  if (!sun) scene.traverse(o => { if (!sun && o.isDirectionalLight) sun = o; });
  if (!sun) { sun = new THREE.DirectionalLight(0xffffff, .8); sun.position.set(-1, 1.8, 2.2); scene.add(sun); }
  sun.castShadow = true; sun.shadow.mapSize.set(768, 768);
  Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2.6, bottom: -2.6, near: .3, far: 9 });
  sun.shadow.bias = -.0008; sun.shadow.normalBias = .02;
  const cards = [], solids = [];
  scene.traverse(o => {
    if (!o.isMesh || o.userData.solid) return;
    const m = o.material;
    if (m?.isMeshBasicMaterial && m.map && o.geometry.type === 'PlaneGeometry' && m.blending === THREE.NormalBlending) cards.push(o);
    else if (m?.isMeshStandardMaterial) solids.push(o);
  });
  for (const o of solids) { o.castShadow = true; o.userData.solid = true; }
  for (const o of cards) {
    // 表と裏の2枚を重ねた札には付けない（裏の面の厚みが、表の絵の前にかぶる）
    if (cards.some(x => x !== o && x.parent === o.parent && o.parent !== scene && Math.abs(Math.abs(x.rotation.y) - Math.PI) + Math.abs(Math.abs(o.rotation.y) - Math.PI) <= Math.PI + .01 && Math.abs(x.rotation.y - o.rotation.y) > 3)) { o.userData.solid = true; continue; }
    const { width: w, height: h } = o.geometry.parameters;
    // 札の裏側に、ごく薄い箱（ふちの厚み）。絵の面はそのままなので、札の見た目は変わらない
    const edgeMat = new THREE.MeshStandardMaterial({ color: 0x8a6a3e, roughness: .55, metalness: .15, transparent: true });
    const edge = new THREE.Mesh(new THREE.BoxGeometry(w * .985, h * .99, .018), edgeMat);
    edge.position.z = -.011; edge.castShadow = true; edge.userData.solid = true; edge.renderOrder = o.renderOrder;
    edgeMat.depthTest = o.material.depthTest;
    edge.onBeforeRender = () => { edgeMat.opacity = o.material.opacity; };
    o.add(edge); o.userData.solid = true;
  }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShadowMaterial({ opacity, transparent: true, depthWrite: false }));
  ground.position.z = floor; ground.receiveShadow = true; ground.userData.solid = true; ground.renderOrder = -1; scene.add(ground);
  solidDots(scene);
  return ground;
}

/** 光の粒を立体にする：Points（position・color・size を毎コマ書くもの）と同じ場所に、小さな八面体を置く */
export function solidDots(scene) {
  const list = []; scene.traverse(o => { if (o.isPoints && !o.userData.solid && o.geometry.attributes.size) list.push(o); });
  for (const pts of list) {
    pts.userData.solid = true;
    const g = pts.geometry, n = g.attributes.position.count;
    const mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: pts.material.depthTest, blending: THREE.AdditiveBlending }), n);
    mesh.frustumCulled = false; mesh.renderOrder = pts.renderOrder; mesh.userData.solid = true; mesh.count = 0;
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    scene.add(mesh);
    pts.material.colorWrite = false; // 点は描かない（毎コマの並びを写すためだけに残す）
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), e = new THREE.Euler(), c = new THREE.Color();
    pts.onBeforeRender = () => {
      const P = g.attributes.position.array, C = g.attributes.color.array, S = g.attributes.size.array, count = Math.min(n, g.drawRange.count === Infinity ? n : g.drawRange.count), t = performance.now() / 600;
      for (let i = 0; i < count; i++) {
        p.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); e.set(t + i, t * .7 + i * 2, i); q.setFromEuler(e); s.setScalar(S[i] * .3); s.y *= 1.5;
        mesh.setMatrixAt(i, m.compose(p, q, s)); mesh.setColorAt(i, c.setRGB(C[i * 3] * .8, C[i * 3 + 1] * .8, C[i * 3 + 2] * .8));
      }
      mesh.count = count; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
    };
  }
}
