// 柔らかい立体の表現（必須事項13：平らでパキパキした図形のエフェクトは使わない）。
// 光の粒・もや・風の輪郭のないかたまりで、輪・後光・閃光の代わりをする。全カードで使える部品。
import { THREE } from './lab-3d.js';

const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };

/** 光の粒：ふちがぼけた丸い立体。begin / put(x,y,z,直径,[r,g,b],濃さ) / end */
export function softMotes(scene, N, { order = 3, additive = true } = {}) {
  const geo = new THREE.IcosahedronGeometry(1, 1), al = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); geo.setAttribute('al', al);
  const mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: 'attribute float al; varying vec3 c, n, e; varying float a; void main(){ vec4 mv = modelViewMatrix * instanceMatrix * vec4(position,1.); n = normalize(normalMatrix * mat3(instanceMatrix) * normal); e = -mv.xyz; c = instanceColor; a = al; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 c, n, e; varying float a; void main(){ float f = pow(abs(dot(normalize(n), normalize(e))), 2.2); gl_FragColor = vec4(c, a * f); }' }), N);
  mesh.frustumCulled = false; mesh.renderOrder = order; mesh.count = 0;
  const o = new THREE.Object3D(), col = new THREE.Color(); let n = 0;
  mesh.setColorAt(0, col); scene.add(mesh);
  return {
    mesh,
    begin() { n = 0; },
    put(x, y, z, s, rgb, a) {
      if (n >= N || a <= 0) return;
      o.position.set(x, y, z); o.scale.setScalar(s * .5); o.updateMatrix(); mesh.setMatrixAt(n, o.matrix);
      al.array[n] = Math.min(1, a); mesh.setColorAt(n++, col.setRGB(rgb[0], rgb[1], rgb[2]));
    },
    end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; al.needsUpdate = true; mesh.visible = n > 0; },
  };
}

/** 広がる風：輪の線ではなく、散らばった粒ともやが外へ押し出される。set(x,y,z, 広がり, 太さ, 濃さ, [r,g,b]?) */
export function gust(scene, { color = [.45, 1.3, .95], seed = 0, order = 3 } = {}) {
  const dust = softMotes(scene, 230, { order });
  return (x, y, z, R, w, alpha, rgb = color) => {
    dust.begin();
    alpha *= Math.min(1, .12 + R * R * .35); // 出始めは中心に重なるので薄く
    if (alpha > 0 && R > 0) {
      for (let i = 0; i < 60; i++) { // もや（大きく薄い）
        const a = H(seed + i) * 6.283 + R * .25, r = R + (H(seed + i + 71) - .5) * (w * 4 + R * .22);
        dust.put(x + Math.cos(a) * r, y + Math.sin(a) * r, z + (H(seed + i + 137) - .3) * (w * 3), w * (3 + H(seed + i + 9) * 3.5), rgb, alpha * .16);
      }
      for (let i = 0; i < 170; i++) { // 細かい粒（前後と高さをばらす）
        const a = H(seed + i + 300) * 6.283 + R * .5, r = R * (.78 + H(seed + i + 401) * .3) + (H(seed + i + 5) - .5) * w * 3;
        dust.put(x + Math.cos(a) * r, y + Math.sin(a) * r, z + H(seed + i + 503) * (.25 + w * 3), w * (.2 + H(seed + i + 3) * .55), rgb, alpha * (.3 + H(seed + i + 11) * .55));
      }
    }
    dust.end();
  };
}

/** 後光：輪と筋ではなく、ぼんやりした光のもやと、まわりを巡って昇る粒。set(濃さ, 時計(秒), x, y, z) */
export function aura(scene, { warm = [1.5, 1.15, .45], cool = [.35, 1.25, .8], size = 1, order = 3.05 } = {}) {
  const dust = softMotes(scene, 190, { order });
  return (a, time, x, y, z) => {
    dust.begin();
    if (a > .01) {
      for (let i = 0; i < 46; i++) { // もや
        const t = H(i) * 6.283 + time * (.25 + H(i + 1) * .35), r = H(i + 2) ** .7 * .85 * size;
        dust.put(x + Math.cos(t) * r, y + (H(i + 3) - .5) * 1.9 * size, z + Math.sin(t) * r * .6 - .25, (.55 + H(i + 4) * .7) * size, i % 3 ? cool : warm, a * (.05 + H(i + 5) * .05));
      }
      for (let i = 0; i < 140; i++) { // 昇る粒
        const u = (H(i + 20) + time * (.14 + H(i + 21) * .22)) % 1, t = H(i + 22) * 6.283 + time * (.8 + H(i + 23) * 1.4), r = (.35 + H(i + 24) * .85) * size * (1 - u * .35);
        dust.put(x + Math.cos(t) * r, y + (u - .5) * 2.6 * size, z + Math.sin(t) * r * .7, (.025 + H(i + 25) * .06) * size, i % 4 ? warm : cool, a * Math.sin(u * Math.PI) * .85);
      }
    }
    dust.end();
  };
}

/** 輪や魔法陣の代わり：ばらけた光の雲（半径およそ1）。Mesh と同じように position / scale / rotation と material.opacity で使う */
export function glowCloud(scene, color, { n = 190, seed = 5 } = {}) {
  const c = new THREE.Color(color), rgb = [c.r * 1.25, c.g * 1.25, c.b * 1.25];
  const group = new THREE.Group(); scene.add(group);
  const dust = softMotes(group, n);
  let op = -1;
  const paint = v => {
    if (v === op) return; op = v; dust.begin();
    for (let i = 0; i < n; i++) {
      const a = H(seed + i) * 6.283, big = i % 9 === 0, r = big ? H(seed + i + 31) * .75 : .08 + H(seed + i + 31) ** .75 * 1.05;
      dust.put(Math.cos(a) * r, Math.sin(a) * r, (H(seed + i + 67) - .35) * .45 * (big ? .5 : 1), big ? .45 + H(seed + i + 2) * .45 : .025 + H(seed + i + 3) ** 2 * .13, rgb, v * (big ? .13 : .35 + H(seed + i + 4) * .55));
    }
    dust.end();
  };
  group.material = { set opacity(v) { paint(v); }, get opacity() { return op; } };
  paint(0);
  return group;
}
