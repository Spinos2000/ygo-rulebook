// 羽根帚（lab-45）の部品：平らだった物を立体にしたもの（光の粒・もや・後光）と、札の名前の帯、発動した札の動き
import { THREE } from './lab-3d.js';
import { SEEDS } from './lab-common.js';

/** 光の粒：小さな八面体。st.particles と同じ begin / put / end で使える（size は直径の目安） */
export function motes3d(scene, N) {
  // 濃さは頂点ごとに渡す（透明な描画面に重ねても、薄い粒が黒い点にならないように）
  const geo = new THREE.OctahedronGeometry(1), al = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); geo.setAttribute('al', al);
  const mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float al; varying vec4 c; void main(){ vec4 mv = modelViewMatrix * instanceMatrix * vec4(position,1.); float f = .75 + .5 * abs(position.z - position.x + position.y * .5); c = vec4(instanceColor * f, al); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec4 c; void main(){ gl_FragColor = c; }' }), N);
  mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.count = 0;
  const o = new THREE.Object3D(), c = new THREE.Color(); let n = 0;
  mesh.setColorAt(0, c); scene.add(mesh);
  return {
    mesh,
    begin() { n = 0; },
    put(x, y, z, s, rgb, a) {
      if (n >= N || a <= 0) return;
      o.position.set(x, y, z); o.rotation.set(n * 1.7 + x, n * 2.3 + y, n); o.scale.set(s * .24, s * .36, s * .24); o.updateMatrix(); mesh.setMatrixAt(n, o.matrix);
      al.array[n] = Math.min(1, a) * .9; mesh.setColorAt(n++, c.setRGB(rgb[0], rgb[1], rgb[2]));
    },
    end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; al.needsUpdate = true; },
  };
}

/** もや：丸いかたまりを4つ寄せた立体。ふちほど透ける。material.color / material.opacity で色と濃さ */
export function puff3d(seed) {
  const group = new THREE.Group(), u = { color: { value: new THREE.Color() }, alpha: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 n, e; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); n = normalize(normalMatrix * normal); e = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 color; uniform float alpha; varying vec3 n, e; void main(){ vec3 N = normalize(n); float f = pow(abs(dot(N, normalize(e))), 2.5); gl_FragColor = vec4(color * (.75 + .35 * N.y), alpha * f * .75); }' });
  const geo = puff3d.geo || (puff3d.geo = new THREE.IcosahedronGeometry(.5, 2));
  for (let i = 0; i < 4; i++) { const [a, b, c, d] = SEEDS[(seed * 5 + i * 17) % 400], m = new THREE.Mesh(geo, mat); m.position.set((i - 1.5) * .28 + (a - .5) * .15, (b - .5) * .25, (c - .5) * .3); m.scale.setScalar(.55 + d * .45); m.renderOrder = -1; group.add(m); }
  group.material = { set opacity(v) { u.alpha.value = v; group.visible = v > .005; }, color: u.color.value };
  return group;
}

/** 後光：立体の輪2本と、放射状に伸びる細い円すい */
export function halo3d(scene) {
  const g = new THREE.Group(), gold = new THREE.MeshBasicMaterial({ color: 0xffdf8a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), jade = gold.clone(), ray = gold.clone();
  jade.color.set(0x63ffbd);
  const add = (geo, m) => { const o = new THREE.Mesh(geo, m); o.renderOrder = 3.05; g.add(o); return o; };
  add(new THREE.TorusGeometry(1.05, .028, 10, 90), gold); add(new THREE.TorusGeometry(.82, .018, 8, 80), jade);
  const cone = new THREE.ConeGeometry(.035, 1, 8, 1, true); cone.translate(0, .5, 0);
  for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, o = add(cone, ray); o.position.set(Math.cos(a) * 1.12, Math.sin(a) * 1.12, 0); o.rotation.z = a - Math.PI / 2; o.scale.y = i % 2 ? .85 : .5; }
  scene.add(g);
  return (a, time, x, y, z) => {
    g.visible = a > .01; const beat = 1 + Math.sin(time * 3.2) * .05;
    g.position.set(x, y, z - .15); g.scale.set(1.15 * beat, 1.55 * beat, 1.2); g.rotation.z = time * .35 * 0;
    g.children.forEach((o, i) => { if (i > 1) o.rotation.z = (i - 2) / 28 * Math.PI * 2 - Math.PI / 2 + Math.sin(time * 1.3 + i) * .05; });
    gold.opacity = a * .75; jade.opacity = a * .6; ray.opacity = a * .35;
  };
}

/** 裏向きの札の絵に、卓の札と同じ名前の帯を重ねる（el＝卓の裏向きの札） */
export function labelled(back, el) {
  const bn = el.querySelector('.bn'); if (!bn || !bn.textContent) return back;
  const w = el.ownerDocument.defaultView, W = back.width, H = back.height, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); x.drawImage(back, 0, 0);
  const cs = w.getComputedStyle(bn), k = W / el.offsetWidth, bw = bn.offsetWidth * k, bh = bn.offsetHeight * k, bx = bn.offsetLeft * k, by = bn.offsetTop * (H / el.offsetHeight);
  x.fillStyle = cs.backgroundColor; x.fillRect(bx, by, bw, bh);
  x.fillStyle = cs.color; x.font = `500 ${parseFloat(cs.fontSize) * k}px ${cs.fontFamily}`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(bn.textContent, bx + bw / 2, by + bh / 2, bw);
  return c;
}
