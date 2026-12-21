// 【中間版・死者蘇生（演出 12-20）】点々版（lab-reborn45d.js）の写し。点々版は環境の層を平らな点の絵にしたが、この版は立体も残し、その立体の描く式に電子の質感（点の窓・走査線・ふちの点）を足す（lab-mid-kit.js）。卓は電子盤のまま、環境を真上から撮った点の光は弱めに敷く。
// 【点々版・死者蘇生（演出 12-20）】lab-reborn45.js の写し。動きと流れはそのまま。背景の空・渦・光の粒・もやは、電子盤の点々で描く（背景の層を真上から撮って点の光にする。lab-battle45fm.js）。札・モンスター・割れなどは立体のまま。
// 死者蘇生（段階①アニメーション。効果音は次の段階）。傾く卓の見本 lab-45.html?card=reborn で使う。
// 流れ：暗転（深い青緑）→ 発動した札の上に立体のアンクが現れて浮く → 青緑に輝き、四方八方へ立体の光 → 墓地が光り、墓地のモンスターだけが扇に広がる
//      →（ここで止まって待つ）扇の札をタップ → 光っているマスをタップ＝攻撃表示／横にフリック＝表側守備表示（裏側守備は選べない） → 地面が裂けて、裏を自分へ向けた札が生えてくる → 回って表になる → 叩きつけるように召喚（衝撃・揺れ・光の柱・粒）
// 6素材：メイン背景＝暗転した深い青緑の空間と霧／背景エフェクト＝漂う青緑の気と光の粒／メインオブジェクト＝立体のアンク／その横＝アンクの輝きと四方への立体の光
//      ／サブ＝墓地の扇と蘇る札／メインエフェクト＝地面の裂け目と光・回転・召喚の衝撃と揺れ
import { THREE, LIGHT } from './lab-3d.js';
import { seg, io, out, lerp } from './lab-common.js';
import { begin, stage, tex, makeCard, CW, CH, cardBack, at3d, V } from './lab-momo.js?v=20261205230933';
import { softMotes } from './lab-soft.js';
import { chooser } from './lab-pickmark.js?v=20270304000000';
import { digi } from './lab-mid-kit.js?v=20270211000000';
const SKYK = .85;   // 大きな背景（空・地面・水）は、卓の点が透けて見える程度に立体でも残す（前の3Dの量を保つ）
const STAY = () => !!globalThis.__fx3d?.stay; // 見本だけ：墓地（除外）の置き場へ運ぶ所を止める（共通の墓地の演出 lab-grave45.js に置きかえる・12-14）

const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };
const smoother = x => x * x * x * (x * (x * 6 - 15) + 10);
const TEAL = [.05, 1.7, 1.35], MINT = [.7, 2.3, 1.95], DEEP = [.1, .75, .8], WARM = [2.1, 1.8, .9];

// 時刻（ms）。0＝発動モーションの後。HOLD で止まって選ぶのを待つ。そこから後が召喚
const ANKH = 250, BLOOM = 1150, GY = 2300, FAN = 2750, HOLD = 4300;
const CRACK = HOLD + 450, EMERGE = HOLD + 950, SPIN = HOLD + 2350, SLAM = HOLD + 3250, HIT = HOLD + 3600, CAST = HOLD + 4700, END = HOLD + 6300;
const SWAP = END - 320, FIT = END - 620;   // FIT から蘇った札を盤の札の位置と大きさへ合わせ、SWAP から入れ替える
// 強さの倍率（?edit の調整画面で決めた値は、ここの1行を入れ替える）
const TUNE = { rays: 1, glow: 1, wave: 1, shake: 1, ankh: 1, words: 1 };

/* ---------- 背景 ---------- */
/** メイン背景：深い青緑の闇。奥の中央がかすかに明るい */
function sky(scene) {
  const u = { alpha: { value: 0 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(34, 46), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vq; void main(){ vq = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, -1.1, 1.); }',
    fragmentShader: `varying vec2 vq; uniform float alpha;
      void main(){
        vec3 col = mix(vec3(.0004, .004, .007), vec3(.001, .017, .022), smoothstep(-8., 8., vq.y));
        float r = length(vq * vec2(.3, .17) - vec2(0., .25)); col += vec3(.0, .02, .019) * exp(-r * r * 1.4);
        col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .003;
        gl_FragColor = vec4(max(col, 0.), alpha); }` }));
  m.renderOrder = -3; m.frustumCulled = false; scene.add(m);
  return { m, u };
}

/** 霧と気の模様（継ぎ目なくくり返せる、256角）。1回だけ作る */
let NOISE = null;
function noiseTex() {
  if (NOISE) return NOISE;
  const S = 256, d = new Uint8Array(S * S * 4);
  for (let ch = 0; ch < 2; ch++) {
    const acc = new Float32Array(S * S);
    for (let oct = 0, per = 4, amp = .52; oct < 5; oct++, per *= 2, amp *= .52) {
      const R = new Float32Array(per * per); for (let i = 0; i < R.length; i++) R[i] = H(i * .613 + oct * 71 + ch * 997);
      const step = per / S;
      for (let y = 0; y < S; y++) { const fy = y * step, yi = fy | 0, ty = fy - yi, b = ty * ty * (3 - 2 * ty), r0 = yi * per, r1 = ((yi + 1) % per) * per;
        for (let x = 0; x < S; x++) { const fx = x * step, xi = fx | 0, tx = fx - xi, a = tx * tx * (3 - 2 * tx), x1 = (xi + 1) % per;
          acc[y * S + x] += amp * ((R[r0 + xi] * (1 - a) + R[r0 + x1] * a) * (1 - b) + (R[r1 + xi] * (1 - a) + R[r1 + x1] * a) * b); } }
    }
    let lo = 9, hi = -9; for (const v of acc) { if (v < lo) lo = v; if (v > hi) hi = v; }
    for (let i = 0; i < S * S; i++) { d[i * 4 + ch] = 255 * (acc[i] - lo) / (hi - lo); d[i * 4 + 3] = 255; }
  }
  NOISE = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
  NOISE.wrapS = NOISE.wrapT = THREE.RepeatWrapping; NOISE.magFilter = THREE.LinearFilter; NOISE.minFilter = THREE.LinearMipmapLinearFilter; NOISE.generateMipmaps = true; NOISE.needsUpdate = true;
  return NOISE;
}

/** 霧の層：高さの違う面に、ねじれた気の筋がゆっくり流れる。中心（光源）に近い霧は光を受けて明るくなる */
function mist(scene, order, scale, vx, vy) {
  const u = { map: { value: noiseTex() }, time: { value: 0 }, alpha: { value: 0 }, col: { value: new THREE.Vector3() }, lit: { value: new THREE.Vector3() }, src: { value: new THREE.Vector3(0, 0, 0) } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(30, 40), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec2 wp; void main(){ wp = position.xy + modelMatrix[3].xy; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D map; uniform float time, alpha; uniform vec3 col, lit, src; varying vec2 wp;
      void main(){
        vec2 q = wp * ${scale.toFixed(4)};
        float w = texture2D(map, q * 1.7 + vec2(time * ${(-vx * .7).toFixed(4)}, .31)).g, w2 = texture2D(map, q * .9 + vec2(.5, time * ${(vy * 1.3).toFixed(4)})).g;
        float n = texture2D(map, q * vec2(.8, 1.15) + vec2(w, w2) * .34 + vec2(time * ${vx.toFixed(4)}, time * ${vy.toFixed(4)})).r;
        float d = smoothstep(.48, .92, n), thread = exp(-pow((n - .66) * 9., 2.)) * .35;      // やわらかいかたまりと、淡い気の筋
        float near = exp(-dot(wp - src.xy, wp - src.xy) * .16) * src.z;
        gl_FragColor = vec4(mix(col, lit, clamp(near * (d + thread) + thread * .25, 0., 1.)), alpha * (d * .8 + thread * .55) * (1. + near * .7)); }` }));
  m.renderOrder = order; m.frustumCulled = false; scene.add(m);
  return { mesh: m, u };
}

/** 立ちのぼる気：曲がりくねった帯の立体（管）。中を模様が流れ、ふちは溶ける */
function wisps(scene, list, order) {
  const u = { map: { value: noiseTex() }, time: { value: 0 }, alpha: { value: 0 }, rise: { value: 0 } };
  const meshes = list.map(({ pts, r, ph }) => {
    const curve = new THREE.CatmullRomCurve3(pts), geo = new THREE.TubeGeometry(curve, LIGHT ? 36 : 56, r, 8, false);
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { map: u.map, time: u.time, alpha: u.alpha, rise: u.rise, ph: { value: ph } }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      vertexShader: `varying vec3 n, e; varying vec2 vu; uniform float time, ph; void main(){ vu = uv; vec3 p = position + vec3(sin(uv.x * 9. + time * 1.3 + ph), cos(uv.x * 7. - time * 1.1 + ph), 0.) * .16 * sin(uv.x * 3.14);
        p -= normal * ${r.toFixed(3)} * (1. - sin(clamp(uv.x, .02, .98) * 3.14159));                                  // 両端は細く消える
        vec4 mv = modelViewMatrix * vec4(p, 1.); n = normalize(normalMatrix * normal); e = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D map; uniform float time, alpha, rise, ph; varying vec3 n, e; varying vec2 vu;
        void main(){ float k = abs(dot(normalize(n), normalize(e)));
          float f1 = texture2D(map, vec2(vu.x * 1.6 - time * .16 + ph, vu.y * 1. + vu.x * .8)).r, f2 = texture2D(map, vec2(vu.x * 3.4 - time * .31, vu.y * 2. - vu.x + ph)).g;
          float a = pow(k, 2.4) * smoothstep(.4, .82, f1 * .62 + f2 * .38) * sin(clamp(vu.x, 0., 1.) * 3.14159) * smoothstep(vu.x - .25, vu.x, rise);
          gl_FragColor = vec4(mix(vec3(.01, .42, .4), vec3(.35, 1.1, .9), f2 * f1), alpha * a); }` }));
    m.renderOrder = order; m.frustumCulled = false; scene.add(m); return m;
  });
  return { meshes, set(time, a, rise) { u.time.value = time; u.alpha.value = a; u.rise.value = rise; for (const m of meshes) m.visible = a > .004; } };
}

/* ---------- 光 ---------- */
/** 立体の光の筋（円錐のかたまり）：アンクから四方へ・墓地の光柱・出現先の光・召喚の柱を、まとめて1回で描く。put(根元, 先, 根元の太さ, 先の太さ, 濃さ, 色, 位相) */
function shafts(scene, N, order) {
  const geo = new THREE.CylinderGeometry(1, 1, 1, 10, LIGHT ? 8 : 12, true); geo.rotateX(Math.PI / 2);
  const prm = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); geo.setAttribute('prm', prm);
  const u = { time: { value: 0 }, map: { value: noiseTex() } };
  const mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 prm; varying vec3 n, e, ax, c; varying float vz, a, p;
      void main(){ vz = position.z + .5; a = prm.z; p = prm.w; c = instanceColor; vec3 q = position; q.xy *= mix(prm.x, prm.y, vz);
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(q, 1.); mat3 M = normalMatrix * mat3(instanceMatrix); n = normalize(M * vec3(position.xy, 0.)); ax = normalize(M * vec3(0., 0., 1.)); e = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 n, e, ax, c; varying float vz, a, p; uniform float time; uniform sampler2D map;
      void main(){ vec3 A = normalize(ax); float k = abs(dot(normalize(n), normalize(e - A * dot(e, A))));
        float mi = smoothstep(.3, .8, texture2D(map, gl_FragCoord.xy * vec2(.0026, .0022) + vec2(time * .05 + p, -time * .035)).r);   // 霧が光を受けた濃淡
        float fade = smoothstep(0., .08, vz) * pow(1. - smoothstep(.12, 1., vz), 1.3);
        float body = pow(k, 5.) * (.35 + .9 * mi), core = pow(k, 28.) * .7;
        gl_FragColor = vec4(mix(c, vec3(.55, 1.5, 1.3), core), a * (body * .6 + core * .75) * fade); }` }), N);
  mesh.frustumCulled = false; mesh.renderOrder = order; mesh.count = 0; const o = new THREE.Object3D(), d = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), col = new THREE.Color(); let n = 0;
  mesh.setColorAt(0, col); scene.add(mesh);
  return { mesh,
    begin(time) { n = 0; u.time.value = time; },
    put(from, to, r0, r1, a, rgb, phase) { if (n >= N || a <= .005) return; d.copy(to).sub(from); const len = d.length(); if (len < .05) return; o.position.copy(from).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(Z, d.divideScalar(len)); o.scale.set(1, 1, len); o.updateMatrix(); mesh.setMatrixAt(n, o.matrix); prm.array.set([r0, r1, a, phase], n * 4); mesh.setColorAt(n++, col.setRGB(rgb[0], rgb[1], rgb[2])); },
    end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; prm.needsUpdate = true; mesh.visible = n > 0; } };
}

/** 盤の面に沿う光と影（まだらで、板の端は必ず透明） */
function pools(scene, N, order, additive = true) {
  const geo = new THREE.PlaneGeometry(2, 2), al = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); geo.setAttribute('al', al);
  const mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: 'attribute float al; varying vec3 c; varying float a; varying vec2 lp, wp; void main(){ lp = position.xy; c = instanceColor; a = al; vec4 w = instanceMatrix * vec4(position.xy, 0., 1.); wp = w.xy; gl_Position = projectionMatrix * modelViewMatrix * w; }',
    fragmentShader: `varying vec3 c; varying float a; varying vec2 lp, wp;
      void main(){ float r2 = dot(lp, lp); if (r2 >= 1.) discard;
        float m = sin(wp.x * 7.3 + sin(wp.y * 5.7) * 2.1) * sin(wp.y * 8.1 + sin(wp.x * 6.3) * 1.9), m2 = sin(wp.x * 19.7 + wp.y * 7.1 + m * 2.) * sin(wp.y * 21.3 - wp.x * 5.3);
        float r = r2 * (1. + .5 * m + .25 * m2);
        gl_FragColor = vec4(c, a * exp(-r * 2.8) * (1. - r2) * (1. - r2) * (.8 + .2 * m2 + .15 * m)); }` }), N);
  mesh.frustumCulled = false; mesh.renderOrder = order; mesh.count = 0;
  const o = new THREE.Object3D(), col = new THREE.Color(); let n = 0; mesh.setColorAt(0, col); scene.add(mesh);
  return { mesh, begin() { n = 0; },
    put(x, y, z, sx, sy, rot, rgb, a) { if (n >= N || a <= .004) return; o.position.set(x, y, z); o.rotation.set(0, 0, rot); o.scale.set(sx, sy, 1); o.updateMatrix(); mesh.setMatrixAt(n, o.matrix); al.array[n] = Math.min(1, a); mesh.setColorAt(n++, col.setRGB(rgb[0], rgb[1], rgb[2])); },
    end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; al.needsUpdate = true; mesh.visible = n > 0; } };
}

/** 光のかたまり（ふちの無い立体） */
function glow(scene, rgb, order) {
  const u = { alpha: { value: 0 }, tint: { value: new THREE.Vector3(...rgb) } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 n, e; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); n = normalize(normalMatrix * normal); e = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 n, e; uniform vec3 tint; uniform float alpha; void main(){ float f = pow(abs(dot(normalize(n), normalize(e))), 3.4); gl_FragColor = vec4(tint, alpha * f); }' }));
  m.renderOrder = order; scene.add(m);
  return (p, s, a) => { m.visible = a > .005 && s > .01; if (!m.visible) return; m.position.copy(p); m.scale.setScalar(s); u.alpha.value = a; };
}

/* ---------- アンク ---------- */
/** 立体のアンク：上の輪（しずく形）・末広がりの横棒と縦棒。厚みと面取りのある青緑の金属。まわりに淡い光の殻 */
function ankh(scene) {
  const shape = f => { const s = new THREE.Shape(); f(s); return s; };
  const loop = shape(s => { s.moveTo(-.085, .04); s.bezierCurveTo(-.13, .22, -.37, .38, -.34, .66); s.bezierCurveTo(-.31, .9, -.16, .99, 0, .99); s.bezierCurveTo(.16, .99, .31, .9, .34, .66); s.bezierCurveTo(.37, .38, .13, .22, .085, .04); s.lineTo(-.085, .04); });
  const hole = new THREE.Path(); hole.moveTo(0, .22); hole.bezierCurveTo(.05, .36, .165, .47, .16, .64); hole.bezierCurveTo(.15, .76, .08, .81, 0, .81); hole.bezierCurveTo(-.08, .81, -.15, .76, -.16, .64); hole.bezierCurveTo(-.165, .47, -.05, .36, 0, .22); loop.holes.push(hole);
  const arm = side => shape(s => { s.moveTo(side * .03, .075); s.quadraticCurveTo(side * .3, .075, side * .63, .15); s.lineTo(side * .65, -.17); s.quadraticCurveTo(side * .3, -.1, side * .03, -.1); s.lineTo(side * .03, .075); });
  const stem = shape(s => { s.moveTo(-.07, -.03); s.lineTo(.07, -.03); s.quadraticCurveTo(.085, -.55, .145, -1.04); s.lineTo(-.145, -1.04); s.quadraticCurveTo(-.085, -.55, -.07, -.03); });
  const hub = shape(s => { s.moveTo(-.115, .09); s.lineTo(.115, .09); s.lineTo(.09, -.12); s.lineTo(-.09, -.12); s.lineTo(-.115, .09); });
  const metal = new THREE.MeshStandardMaterial({ color: 0x0aa596, metalness: .93, roughness: .2, emissive: 0x035a52, emissiveIntensity: .5, envMapIntensity: 1.5, transparent: true });
  const bright = new THREE.MeshStandardMaterial({ color: 0x8cf0d8, metalness: .96, roughness: .14, emissive: 0x0b6656, emissiveIntensity: .45, envMapIntensity: 1.7, transparent: true });
  const shellU = { alpha: { value: 0 }, grow: { value: .06 }, time: { value: 0 } };
  const shellMat = new THREE.ShaderMaterial({ uniforms: shellU, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.BackSide,   // 裏の面だけ＝輪郭の外へにじむ光
    vertexShader: 'varying vec3 n, e, wp; uniform float grow; void main(){ vec3 p = position + normal * grow; vec4 mv = modelViewMatrix * vec4(p, 1.); n = normalize(normalMatrix * normal); e = -mv.xyz; wp = p; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 n, e, wp; uniform float alpha, time; void main(){ float k = abs(dot(normalize(n), normalize(e))); float flow = .7 + .3 * sin(wp.y * 9. - time * 4. + sin(wp.x * 11.)); gl_FragColor = vec4(.1, 1.4, 1.1, alpha * pow(k, 1.7) * flow); }' });
  const soft = geo => { // 殻は面の継ぎ目が割れないように、同じ点の向きをならす
    const g = geo.clone(), p = g.attributes.position, nm = g.attributes.normal, sum = new Map(), key = i => `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    for (let i = 0; i < p.count; i++) { const k = key(i); let v = sum.get(k); if (!v) sum.set(k, v = new THREE.Vector3()); v.x += nm.getX(i); v.y += nm.getY(i); v.z += nm.getZ(i); }
    for (let i = 0; i < p.count; i++) { const v = sum.get(key(i)), l = v.length() || 1; nm.setXYZ(i, v.x / l, v.y / l, v.z / l); }
    return g;
  };
  const g = new THREE.Group(), shells = new THREE.Group(); scene.add(g); g.add(shells);
  for (const [s, d, z, m] of [[loop, .19, 0, metal], [arm(-1), .17, .005, metal], [arm(1), .17, .005, metal], [stem, .18, 0, metal], [hub, .22, -.005, bright]]) {
    const geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: .05, bevelSize: .032, bevelOffset: -.012, bevelSegments: 2, curveSegments: LIGHT ? 14 : 22 });
    geo.translate(0, 0, -d / 2 + z);
    const mesh = new THREE.Mesh(geo, m); mesh.renderOrder = 3.3; g.add(mesh);
    const sh = new THREE.Mesh(soft(geo), shellMat); sh.renderOrder = 3.2; shells.add(sh);
  }
  // 稜線：面の中央に明るい峰を立てて、金属の面が分かるようにする
  for (const [len, x, y, rot] of [[.46, -.36, -.012, Math.PI / 2], [.46, .36, -.012, -Math.PI / 2], [.86, 0, -.55, 0]]) {
    const ridge = new THREE.Mesh(new THREE.ConeGeometry(.05, len, 4, 1), bright); ridge.position.set(x, y, .135); ridge.rotation.z = rot + Math.PI; ridge.scale.z = .55; ridge.renderOrder = 3.31; g.add(ridge);
  }
  const lamp = new THREE.PointLight(0xbfffee, 0, 6), rig = new THREE.Group(); rig.add(lamp); scene.add(rig); // 光源も卓と一緒に傾くように、入れ物に入れる
  return { g, set(p, scale, yaw, tilt, a, shine, time) {
    g.visible = a > .005; lamp.intensity = a * (4 + shine * 8); if (!g.visible) return;
    g.position.copy(p); g.scale.setScalar(scale); g.quaternion.setFromAxisAngle(V(1, 0, 0), tilt).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw));
    metal.opacity = bright.opacity = a; metal.emissiveIntensity = .2 + shine * .55; bright.emissiveIntensity = .25 + shine * .9;
    shellU.alpha.value = a * (.35 + shine * .75); shellU.grow.value = .07 + shine * .07; shellU.time.value = time;
    lamp.position.set(p.x + Math.cos(time * 1.7) * 1.1, p.y - .7 + Math.sin(time * 1.3) * .5, p.z + .9 + Math.sin(time * 2.1) * .4);
  } };
}

/* ---------- 地面から盛り上がる土くれ ---------- */
function rocks(scene, N) {
  const geo = new THREE.DodecahedronGeometry(1, 0), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const s = .7 + .6 * H(Math.round(p.getX(i) * 37) + Math.round(p.getY(i) * 91) + Math.round(p.getZ(i) * 53)); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s); }
  geo.computeVertexNormals();
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0x3a4b48, roughness: .85, metalness: .12, flatShading: true, emissive: 0x04231f }), N);
  mesh.frustumCulled = false; mesh.renderOrder = 3.1; mesh.count = 0; scene.add(mesh);
  const o = new THREE.Object3D(); let n = 0;
  return { mesh, begin() { n = 0; }, put(x, y, z, s, rx, ry) { if (n >= N || s <= .003) return; o.position.set(x, y, z); o.rotation.set(rx, ry, rx + ry); o.scale.set(s, s * .8, s * .75); o.updateMatrix(); mesh.setMatrixAt(n++, o.matrix); }, end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.visible = n > 0; } };
}

/* ---------- 扇の札と案内（画面の文字がくっきり読めるように、卓の札と同じ絵を立体に傾けて重ねる） ---------- */
function panel(R, pick, place, back_, turn) {
  const doc = document, box = doc.createElement('div');
  box.id = 'reborn'; box.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:8;perspective:900px;perspective-origin:50% 40%';
  const css = doc.createElement('style');
  css.textContent = `#reborn{user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
#reborn button{position:absolute;left:0;top:0;margin:0;padding:0;border:0;background:none;min-height:0;touch-action:none;pointer-events:auto;cursor:pointer;transform-style:preserve-3d}
#reborn .pad{position:absolute;inset:0;pointer-events:auto;touch-action:none}
#reborn .c canvas{display:block;width:100%;height:100%;border-radius:5px;box-shadow:1px 1px 0 #cdbb92,2px 2px 0 #a8966f,3px 3px 0 #7c6d4d,0 10px 22px rgba(0,0,0,.65),0 0 20px rgba(70,255,214,.5)}
#reborn .c .cap{position:absolute;left:50%;top:calc(100% + 5px);transform:translateX(-50%);padding:2px 9px 3px;border-radius:9px;background:#2f52a8;color:#fff;font-size:11px;font-weight:800;line-height:1.35;white-space:nowrap}
#reborn .c.opp .cap{background:#a63f47}
#reborn .say{position:absolute;left:50%;top:54px;transform:translateX(-50%);max-width:94vw;padding:5px 14px 6px;border-radius:12px;background:rgba(24,10,44,.88);border:2px solid #c9b3ff;color:#fff;font-size:15px;font-weight:800;line-height:1.35;white-space:nowrap;box-shadow:0 0 18px rgba(120,70,255,.6);pointer-events:none}
#reborn .say i{font-style:normal;font-size:12px;opacity:.8;margin-left:8px}
#reborn button.back{left:50%;top:96px;transform:translateX(-50%);padding:6px 16px 7px;min-height:44px;border-radius:12px;background:rgba(24,10,44,.92);border:2px solid #c9b3ff;color:#fff;font-size:14px;font-weight:800;line-height:1.3;white-space:nowrap;box-shadow:0 0 14px rgba(120,70,255,.5)}
#reborn .z{background:transparent}
#reborn .mode{position:absolute;left:0;top:0;transform:translate(-50%,0);white-space:nowrap;padding:2px 12px 3px;border-radius:11px;border:2px solid #ffb45c;background:rgba(52,22,4,.95);color:#fff2e2;font-size:13px;font-weight:800;line-height:1.5;box-shadow:0 0 16px rgba(255,170,80,.55);font-variant-numeric:tabular-nums}
#reborn .mode b{font-size:15px;font-weight:900;margin-right:8px}
#reborn .mode small{font-size:11px;font-weight:700;margin-left:8px;opacity:.85}
#reborn .mode.def{border-color:#7fc4ff;background:rgba(5,28,52,.95);color:#eaf6ff;box-shadow:0 0 16px rgba(110,190,255,.55)}`;
  box.appendChild(css);
  // 札を選んだ後は画面のどこを滑らせても効くように、いちばん下に画面いっぱいの受け皿を敷く
  const pad = doc.createElement('div'); pad.className = 'pad'; pad.style.display = 'none'; box.appendChild(pad);
  const say = doc.createElement('div'); say.className = 'say'; say.setAttribute('role', 'status'); box.appendChild(say);
  const cards = R.monsters.map((m, i) => {
    const b = doc.createElement('button'); b.type = 'button'; b.className = 'c' + (m.owner ? ' opp' : '');
    const who = m.owner ? '相手' : '自分';
    b.setAttribute('aria-label', `${who}の墓地の${m.def.name}　攻撃力${m.def.atk}　守備力${m.def.def}`);
    const cv = doc.createElement('canvas'); cv.width = m.face.width; cv.height = m.face.height; cv.getContext('2d').drawImage(m.face, 0, 0);
    const cap = doc.createElement('div'); cap.className = 'cap';
    cap.textContent = who + 'の墓地';
    b.append(cv, cap); b.dataset.card = i; box.appendChild(b); return { b, cap };
  });
  const spots = R.zones.map((_, i) => {
    const b = doc.createElement('button'); b.type = 'button'; b.className = 'z'; b.dataset.zone = i;
    box.appendChild(b); return b;
  });
  const backBtn = doc.createElement('button'); backBtn.type = 'button'; backBtn.className = 'back'; backBtn.dataset.back = '1'; backBtn.textContent = '↩ 選び直す'; backBtn.setAttribute('aria-label', '墓地の札を選び直す'); backBtn.style.display = 'none'; box.appendChild(backBtn);
  const mode = doc.createElement('div'); mode.className = 'mode'; mode.setAttribute('role', 'status'); mode.style.visibility = 'hidden'; box.appendChild(mode);
  // 指（マウス）の動きは、扇の札・出すマス・背景の分をここ1か所で受ける。区切りは卓の「置いた後の切り替え」と同じ：
  // 横に30pxより大きく滑らせる＝攻撃表示⇔守備表示（召喚はしない）／30px以内で離す＝押した／下に40pxより大きく払う＝やめて扇に戻る
  const tap = el => { if (el.dataset.back) back_(); else if (el.dataset.card !== undefined) pick(+el.dataset.card); else if (el.dataset.zone !== undefined) place(+el.dataset.zone); };
  let from = null;
  box.addEventListener('pointerdown', e => {
    const el = e.target.closest('button, .pad'); if (!el || !e.isPrimary || e.button > 0) return;
    from = { x: e.clientX, y: e.clientY, id: e.pointerId, el }; try { el.setPointerCapture(e.pointerId); } catch (_) { /* つかめない時はそのまま */ }
  });
  box.addEventListener('pointercancel', () => { from = null; });
  box.addEventListener('pointerup', e => {
    if (!from || e.pointerId !== from.id) return;
    const dx = e.clientX - from.x, dy = e.clientY - from.y, el = from.el; from = null;
    if (dy > 40 && dy > Math.abs(dx)) back_();
    else if (Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(dy)) turn();
    else if (Math.hypot(dx, dy) <= 30) tap(el);
  });
  box.addEventListener('click', e => { const el = e.target.closest('button'); if (el && e.detail === 0) tap(el); });   // キーボードで押した時
  R.ui.appendChild(box);
  // 守備で出た直後だけ、読める向きで守備力を出す（盤の札の数字は横向きで小さいので）
  const tag = doc.createElement('div'); tag.id = 'reborn-def';
  tag.style.cssText = 'position:fixed;left:0;top:0;z-index:8;pointer-events:none;visibility:hidden;transform:translate(-50%,-100%);white-space:nowrap;padding:4px 11px 5px;border-radius:10px;border:2px solid #7fc4ff;background:rgba(5,22,38,.93);color:#eaf6ff;font-size:14px;font-weight:800;box-shadow:0 0 18px rgba(110,190,255,.5);font-variant-numeric:tabular-nums';
  R.ui.appendChild(tag);
  return { box, pad, say, cards, spots, mode, tag, backBtn };
}

/** ctx.reborn：{ ui, monsters:[{code, owner, def, face}], zones:[{el, col}], sample（場の札の大きさの要素）, defRatio（守備の札の大きさ÷攻撃の札の大きさ）, piles:[自分の墓地, 相手の墓地], counts:[数字の要素, 数字の要素], base:[枚数, 枚数], put(zone, monster, 守備か), clear() }／cast：{ face, from, to, gy } */
export function build(ctx) {
  begin(ctx);
  const K = { ...TUNE };   // ?edit の時は調整画面がここを書き換える
  const st = stage(ctx), { scene } = st, R = ctx.reborn;
  let ENV = false; const addOrig = scene.add.bind(scene); scene.add = (...os) => { for (const o of os) if (ENV || o.renderOrder < 0) o.traverse(c => (c.layers.enable(3), digi(c.material))); return addOrig(...os); };   // 空・渦・光の粒など背景の層は、普通の絵には描かず、点々の地図（層3）にだけ描く
  const ENVW = fn => (...a) => { ENV = true; try { return fn(...a); } finally { ENV = false; } };
  ctx.renderer.localClippingEnabled = true;
  const board = at3d(ctx.board) || { x: 0, y: 0, w: 5.6, h: 8 };
  const bx = board.x, by = board.y, bw = board.w, bh = board.h;
  const back = tex(cardBack());
  const cc = ctx.cast, to = cc ? cc.to : { x: bx, y: by - bh * .28, w: .7 }, kc = to.w / CW;
  const sample = at3d(R.sample.getBoundingClientRect()) || { w: .7 };
  const ZONES = R.zones.map(z => { const at = at3d(z.el.getBoundingClientRect()); return { ...z, at: { ...at, w: Math.min(at.w, sample.w * 1.18), h: Math.min(at.h, sample.w * 1.5) } }; }); // 横長の画面ではマスが横に広いので、光は札の大きさに合わせる
  const kz = sample.w / CW;                     // 召喚する札の大きさ＝場の札と同じ
  const gyAt = R.piles.map(e => at3d(e.getBoundingClientRect()));

  // 背景
  const bg = ENVW(sky)(scene); digi(bg.m.material, SKYK, .3);
  const mFar = mist(scene, -2.8, .075, .006, .003), mMid = mist(scene, -2.4, .11, -.01, .007), mFront = mist(scene, 3.0, .09, .012, .005);
  mFar.mesh.position.set(bx, by, -.6); mFar.u.col.value.set(.0, .017, .022); mFar.u.lit.value.set(.012, .17, .15);
  mMid.mesh.position.set(bx, by, .12); mMid.u.col.value.set(.001, .034, .038); mMid.u.lit.value.set(.05, .32, .27);
  mFront.mesh.position.set(bx, by, 1.1); mFront.u.col.value.set(.002, .05, .056); mFront.u.lit.value.set(.1, .42, .37);
  const curl = (i, side) => { const x0 = bx + side * bw * (.52 - H(i) * .14), y0 = by - bh * (.5 - H(i + 1) * .5); return { pts: [0, 1, 2, 3, 4].map(k => V(x0 - side * (Math.sin(k * 1.3 + i) * .75 + k * .1 * bw * H(i + 2)), y0 + k * bh * (.11 + H(i + 3) * .07), -.4 + k * .52 + Math.cos(k * 1.7 + i) * .4)), r: .26 + H(i + 4) * .3, ph: H(i + 5) * 6 }; };
  const aura = wisps(scene, Array.from({ length: LIGHT ? 6 : 10 }, (_, i) => curl(i * 7 + 3, i % 2 ? 1 : -1)), -2.0);
  const halo2 = ENVW(softMotes)(scene, 8, { order: 3.42 }), motes = ENVW(softMotes)(scene, LIGHT ? 90 : 150, { order: -1.1 }), sparks = ENVW(softMotes)(scene, LIGHT ? 240 : 380, { order: 3.5 }), dust = ENVW(softMotes)(scene, LIGHT ? 40 : 64, { order: 3.2, additive: false });
  const floor = ENVW(pools)(scene, 48, -1.5), dark = ENVW(pools)(scene, 16, -1.56, false), lift = ENVW(pools)(scene, 24, 3.05);
  const beam = shafts(scene, 52, 3.15), low = shafts(scene, 14, -1.45);
  const cross = ankh(scene);
  const halo = glow(scene, [.15, 1.3, 1.05], 3.12), heart = glow(scene, [1.3, 2.2, 2.0], 3.4), flash = glow(scene, [.8, 2.0, 1.7], 3.6);
  const stones = rocks(scene, LIGHT ? 52 : 84);
  const gemMat = new THREE.MeshStandardMaterial({ color: 0x7fffe0, metalness: .6, roughness: .15, emissive: 0x14c39c, emissiveIntensity: .9, flatShading: true });
  // 消える時に薄れるように（描く順は不透明の物のまま。濃さ1なら前と同じ見え方）
  Object.assign(gemMat, { blending: THREE.CustomBlending, blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor, blendAlpha: 1 });
  const gems = ZONES.map(() => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), gemMat); m.renderOrder = 3.45; m.visible = false; scene.add(m); return m; }); // 出現先を指し示す光の結晶
  const make = face => { const holder = new THREE.Group(), card = makeCard(tex(face), back); holder.add(card); scene.add(holder); holder.visible = false; return { holder, card }; };
  // 外の部品（lab-reborn-fx.js）。読めない時や ?ext=0 では null のままで、今までの描き方
  const look = ctx.ext?.look || null;
  let grains = null;
  if (ctx.ext?.tq) try { grains = ctx.ext.mod.particles(ctx.ext.tq, scene, sample.w); } catch (e) { console.warn('粒の部品を使えません', e); }
  let words = null;   // 召喚した札の名前と攻撃力（3Dの文字）。読めない時は今までの表示
  if (ctx.ext?.tx) try { words = ctx.ext.mod.labels(ctx.ext.tx, scene, sample.w); } catch (e) { console.warn('3Dの文字を使えません', e); }
  let ankhLight = null, slit = null;   // 光の筋の出どころ（アンクと同じ形／地面の裂け目）。画面には描かない
  if (look) {
    const lit = new THREE.MeshBasicMaterial({ color: new THREE.Color(.22, .95, .78), transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide });
    const parts = cross.g.children.filter(o => o.isMesh);
    ankhLight = new THREE.Mesh(parts[0].geometry, lit);
    for (const p of parts.slice(1)) { const m = new THREE.Mesh(p.geometry, lit); m.position.copy(p.position); m.rotation.copy(p.rotation); m.scale.copy(p.scale); ankhLight.add(m); }
    slit = new THREE.Mesh(new THREE.CircleGeometry(.5, 24), lit);
    for (const o of [ankhLight, slit]) { o.visible = false; scene.add(o); }
  }
  const castCard = cc ? make(cc.face) : null;
  const revived = R.monsters.map(m => make(m.face));
  const clip = new THREE.Plane(), CLIP0 = new THREE.Plane(new THREE.Vector3(0, 0, 1), -.012);
  for (const r of revived) for (const m of r.card.children) m.material.clippingPlanes = [clip];

  /* ---- 選ぶ ---- */
  // R.skipPick＝{card, zone, def}：対戦で選び終えている時。扇が開いたらすぐ、選んだ札が選んだマスへ進む（選び直す場面・自動の指は無し）。R.onDone({card, zone, def})＝人が選び終えた時に返す
  const SKIP = !!R.skipPick, HUMAN = SKIP && R.skipPick.zone === undefined, T1 = FAN + 900, SKW = HOLD - T1;   // HUMAN＝札は決まっていて、出すマスと向きは人が3Dの中で選ぶ（R.skipPick に zone が無い時）
  const tb = t0 => (SKIP ? t0 + SKW * io(seg(t0, T1, T1 + 400)) : t0);
  let H0 = 0; if (HUMAN) { let lo = T1, hi = T1 + 400; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (m + SKW * io(seg(m, T1, T1 + 400)) < HOLD) lo = m; else hi = m; } H0 = lo; }   // 選ぶ所で待つ時刻（早送りの後に、部品の時刻が HOLD になる所）
  const sel = { card: -1, zone: -1, def: false, at: 0, turnFrom: 0, turnAt: 0, left: null, moved: 0 };
  let waitFrom = 0, idle = 0, cur = 0;
  const now = () => performance.now();
  // 出せるマスの光（k＝形の育ち、a＝濃さ）。出る時は約0.35秒で育ち、消える時は押した時の形のまま約0.3秒で薄れる
  const DARK = { k: 0, a: 1 };
  let lamp = { from: 0, on: 0, at: 0 };
  const lampNow = () => { const p = Math.min(1, (now() - lamp.at) / (lamp.on ? 350 : 300)); return lamp.on ? { k: lerp(lamp.from, 1, p), a: 1 } : { k: lamp.from, a: 1 - smoother(p) }; };
  const light = on => { const c = lampNow(); lamp = { from: c.k * c.a, on, at: now() }; };
  const zoneLight = t => {
    if (t < HOLD - 1) return DARK;
    if (sel.zone >= 0) return { k: sel.left.k, a: sel.left.a * (1 - smoother(seg(t, HOLD, HOLD + 300))) };   // 召喚のマスを押した後
    return t <= HOLD + 1 ? lampNow() : DARK;
  };
  const upright = () => { sel.def = false; sel.turnFrom = 0; sel.turnAt = 0; };   // 札を選び直したら攻撃表示から
  const turned = () => lerp(sel.turnFrom, sel.def ? 1 : 0, smoother(Math.min(1, (now() - sel.turnAt) / 240)));   // 浮いている札の向き（0＝縦／1＝横）
  let onUi = () => {};   // 操作の反応音（lab-sfxreborn.js）
  const ui = panel(R, i => { if (!choosing()) return; sel.card = sel.card === i ? -1 : i; upright(); light(sel.card < 0 ? 0 : 1); sel.at = now(); onUi(sel.card < 0 ? 'back' : 'pick'); render(); },
    i => { if (!choosing() || sel.card < 0) return; if (HUMAN && !defDone) { pendZone = i; return; }   // 人が選ぶ時は、マスの次に向き（ダイヤ2つ）
      sel.left = lampNow(); sel.moved = smoother(Math.min(1, (now() - sel.at) / 420)); sel.zone = i; sel.at = now(); onUi('place'); R.onDone?.({ card: sel.card, zone: i, def: sel.def }); render(); },
    () => { if (!choosing() || sel.card < 0) return; pendZone = -1; sel.card = -1; upright(); light(0); sel.at = now(); onUi('back'); render(); },
    () => { if (!choosing() || sel.card < 0) return; sel.turnFrom = turned(); sel.def = !sel.def; sel.turnAt = now(); onUi(sel.def ? 'def' : 'atk'); render(); });
  const choosing = () => cur >= HOLD - 1 && cur <= HOLD + 1 && sel.zone < 0;
  const defaults = () => ({ card: sel.card >= 0 ? sel.card : SKIP ? R.skipPick.card : 0, zone: sel.zone >= 0 ? sel.zone : SKIP && !HUMAN ? R.skipPick.zone : Math.floor((ZONES.length - 1) / 2), def: sel.zone >= 0 || !SKIP || HUMAN ? sel.def : !!R.skipPick.def });
  const render = () => ctx.redraw?.();   // 動いている間は次のコマで描かれる

  /* ---- 扇の置き場所（画面の px）。部品の位置は画面の大きさごとに1回だけ測る（毎コマ測ると重い）。卓が傾き終わった後に呼ぶ ---- */
  let measured = null;
  const layoutFan = () => {
    if (measured && measured.W === innerWidth && measured.Hh === innerHeight) return measured;
    const zr = ZONES.map(z => z.el.getBoundingClientRect()), pr = R.piles.map(e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    const W = innerWidth, Hh = innerHeight, n = R.monsters.length, tall = W / Hh < .9, rows = tall && n > 3 ? 2 : 1;
    const per = Math.ceil(n / rows), cw = Math.min(118, (W - 26) / (tall ? Math.max(3, per) * 1.04 : n * 1.08 + .4)), chh = cw * 342 / 234;
    const y0 = rows === 2 ? Math.max(200 + chh / 2, Hh * .36) : Math.min(Hh * .43, 160 + chh * .75);
    const slots = R.monsters.map((_, i) => {
      const row = Math.floor(i / per), m = row === rows - 1 ? n - per * (rows - 1) : per, k = i - row * per, uu = k - (m - 1) / 2;
      return { x: W / 2 + uu * cw * 1.05, y: y0 + row * (chh + 36) + uu * uu * 7, z: -Math.abs(uu) * 16 + row * 24, rz: uu * 5.5, ry: -uu * 8 };
    });
    const say2 = Math.min(...zr.map(r => r.top)) - (W < 480 ? 88 : 68), ws = Math.min(.8, (say2 - 30 - 76) / chh);   // 選んだ札は出現先のマスより上に
    return measured = { zr, pr, W, Hh, cw, chh, slots, sayY: y0 + (rows - 1) * (chh + 36) + chh / 2 + (rows === 2 ? 34 : 52), say2, ws, wait: { x: W / 2, y: say2 - 30 - chh * ws / 2 } };
  };
  const put = (el, w, h, x, y, z, rx, ry, rz, s, a) => {
    el.style.width = w + 'px'; el.style.height = h + 'px';
    el.style.transform = `translate3d(${x - w / 2}px,${y - h / 2}px,${z}px) rotateZ(${rz}deg) rotateY(${ry}deg) rotateX(${rx}deg) scale(${s})`;
    el.style.opacity = a; el.style.visibility = a > .02 ? 'visible' : 'hidden';
  };
  const drawPanel = (t, pickNow, clock) => {
    const showing = t >= FAN && t < HOLD + 900;
    if (ui.box.style.display !== (showing ? '' : 'none')) ui.box.style.display = showing ? '' : 'none';
    if (!showing) return;
    const L = layoutFan(), waiting = t >= HOLD - 1 && t <= HOLD + 1 && sel.zone < 0, since = (now() - sel.at) / 1000;
    const chosen = sel.card >= 0 ? sel.card : t > HOLD + 1 ? pickNow.card : -1;
    ui.cards.forEach(({ b, cap }, i) => {
      const m = R.monsters[i], s = L.slots[i], p = smoother(seg(t, FAN + i * 110, FAN + i * 110 + 850)), g = L.pr[m.owner];
      let x = lerp(g.x, s.x, p), y = lerp(g.y, s.y, p) - Math.sin(p * Math.PI) * 70, z = s.z * p, rz = s.rz * p, ry = s.ry * p - 115 * (1 - p), rx = 8 * p, sc = lerp(.22, 1, p), a = Math.min(1, p * 3);
      y += Math.sin(clock * 1.7 + i * 1.3) * 3 * p;
      if (chosen >= 0) {
        const k = sel.zone >= 0 ? lerp(sel.moved, 1, smoother(seg(t, HOLD, HOLD + 300))) : t > HOLD + 1 ? 1 : smoother(Math.min(1, since / .42));
        if (i === chosen) {
          x = lerp(x, L.wait.x, k); y = lerp(y, L.wait.y + Math.sin(clock * 2.2) * 4, k); z = lerp(z, 40, k); rz = lerp(rz, 90 * turned(), k); ry = lerp(ry, Math.sin(clock * 1.4) * 9, k); sc = lerp(sc, L.ws, k);
          const d = smoother(seg(t, HOLD, HOLD + 800)); // 札は光になって、選んだマスの地面へ沈む
          if (d > 0) { const zr = L.zr[pickNow.zone]; x = lerp(x, zr.left + zr.width / 2, d); y = lerp(y, zr.top + zr.height / 2, d) - Math.sin(d * Math.PI) * 40; rx = lerp(rx, 62, d); sc = lerp(sc, zr.width / L.cw * .7, d); a = 1 - seg(d, .6, 1); }
        } else { x = lerp(x, g.x, k); y = lerp(y, g.y, k); sc = lerp(sc, .2, k); ry = lerp(ry, -100, k); a = 1 - seg(k, .55, 1); }
      }
      b.style.filter = i === chosen && (waiting || (sel.zone >= 0 && t < HOLD + 300)) ? `brightness(${1 + .12 * (1 - seg(t, HOLD, HOLD + 300))})` : '';
      cap.style.opacity = chosen < 0 ? seg(p, .75, 1) : 0;   // 選んだ札の持ち主は、下の向きの札に書く（札と一緒に回らないように）
      b.style.pointerEvents = waiting && (chosen < 0 || i === chosen) ? 'auto' : 'none';
      put(b, L.cw, L.chh, x, y, z, rx, ry, rz, sc, a);
    });
    // 選んだ札の下に、今の向き（攻撃表示／守備表示）と持ち主
    const ma = chosen < 0 ? 0 : sel.zone >= 0 ? sel.moved * (1 - seg(t, HOLD, HOLD + 200)) : (t > HOLD + 1 ? 1 - seg(t, HOLD, HOLD + 200) : smoother(Math.min(1, since / .42)));
    ui.mode.style.visibility = ma > .02 ? 'visible' : 'hidden';
    if (ma > .02) {
      const m = R.monsters[chosen], key = chosen + ':' + sel.def;
      if (ui.mode.dataset.k !== key) { ui.mode.dataset.k = key; ui.mode.classList.toggle('def', sel.def); ui.mode.innerHTML = `<b>${sel.def ? '守備表示' : '攻撃表示'}</b>${sel.def ? 'DEF ' + m.def.def : 'ATK ' + m.def.atk}<small>${m.owner ? '相手' : '自分'}の墓地</small>`; }
      ui.mode.style.opacity = ma; ui.mode.style.left = L.wait.x + 'px'; ui.mode.style.top = (L.wait.y + L.chh * L.ws / 2 + 3) + 'px';
    }
    ui.pad.style.display = waiting && sel.card >= 0 ? '' : 'none';
    ui.spots.forEach((b, i) => {
      const r = L.zr[i], on = waiting && sel.card >= 0;
      if (on && b.dataset.def !== String(sel.def)) { b.dataset.def = String(sel.def); b.setAttribute('aria-label', `左から${R.zones[i].col + 1}番目のモンスターゾーンに${sel.def ? '守備' : '攻撃'}表示で召喚`); }
      b.style.display = on ? '' : 'none';
      if (on) { b.style.width = r.width + 'px'; b.style.height = r.height + 'px'; b.style.transform = `translate(${r.left}px,${r.top}px)`; }
    });
    const text = sel.card < 0 ? '① 蘇らせるモンスターを選ぶ 1/2<i>自分と相手の墓地から1体</i>' : pendZone >= 0 ? '② 向きを選ぶ 2/2<i>攻撃 か 守備</i>' : '② 出すマスを選ぶ 2/2<i>横にスライドで守備⇔攻撃</i>';
    const sk = sel.card < 0 ? 'a' : pendZone >= 0 ? 'c' : 'b'; if (ui.say.dataset.k !== sk) { ui.say.dataset.k = sk; ui.say.innerHTML = text; }
    const sa = seg(t, HOLD - 500, HOLD - 100) * (1 - seg(t, HOLD, HOLD + 200));
    ui.say.style.opacity = sa; ui.say.style.visibility = sa > .02 ? 'visible' : 'hidden';
    ui.backBtn.style.display = waiting && sel.card >= 0 && sa > .5 ? '' : 'none';
  };

  /* ---- 画面の位置 → 卓の上の高さ z の点（控えるアンクを、扇の上の空いた所に置くため） ---- */
  const ray = new THREE.Raycaster(), inv = new THREE.Matrix4(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const onScreen = (sx, sy, z, out_) => {
    const parent = cross.g.parent; parent.updateMatrixWorld(); ctx.camera.updateMatrixWorld();
    ray.setFromCamera(ndc.set(sx / innerWidth * 2 - 1, 1 - sy / innerHeight * 2), ctx.camera); ray.ray.applyMatrix4(inv.copy(parent.matrixWorld).invert());
    plane.constant = -z; return ray.ray.intersectPlane(plane, out_) || out_.set(bx, by + bh * .3, z);
  };
  const park = V(0, 0, 0), fit = V(0, 0, 0), corner = V(0, 0, 0);
  // 蘇った札を、盤に置いた札の画面の位置と大きさへ k の割合で合わせる（横長の画面では、もとの大きさが盤の札より小さい）
  const settle = (mon, el, k) => {
    const r = el.getBoundingClientRect(); if (!r.width) return;
    const parent = mon.holder.parent; parent.updateMatrixWorld(); ctx.camera.updateMatrixWorld(); mon.holder.updateMatrixWorld(true);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      corner.set(sx * CW / 2, sy * CH / 2, .012).applyMatrix4(mon.card.matrixWorld).project(ctx.camera);
      const px = (corner.x + 1) / 2 * innerWidth, py = (1 - corner.y) / 2 * innerHeight;
      x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
    }
    onScreen(r.left + r.width / 2, r.top + r.height / 2, mon.holder.position.z, fit);
    mon.holder.position.lerp(fit, k);
    mon.holder.scale.set(lerp(1, r.width / (x1 - x0), k), lerp(1, r.height / (y1 - y0), k), 1);
  };

  /* ---- 3D ---- */
  const A = V(0, 0, 0), B = V(0, 0, 0), Q = new THREE.Quaternion(), Qx = new THREE.Quaternion(), AX = V(1, 0, 0), AZ = V(0, 0, 1);
  const home = V(to.x, to.y + .15, 1.75), high = V(bx, by - bh * .1, 2.45);
  /* ---- 人が出すマスと向きを選ぶ：空きマスの上にダイヤ。盤の面の座標で置くので盤と一緒に傾く（lab-pickmark.js の chooser） ---- */
  const ch = chooser(scene, ctx.camera, { max: Math.max(ZONES.length, 2), gemScale: 1.7, zScale: 1.15 });
  let chMode = '', chAt = 0, pendZone = -1, defDone = false;
  const defPick = d => { sel.turnFrom = turned(); sel.def = d; sel.turnAt = now(); defDone = true; const z = pendZone; pendZone = -1; ui.spots[z].click(); };
  const onPress3d = e => {
    if (!HUMAN || !choosing() || sel.card < 0 || !chMode) return;
    const i = ch.hit(e.clientX, e.clientY); if (i < 0) return;
    e.stopPropagation(); e.preventDefault();
    if (chMode === 'def') defPick(i === 1); else ui.spots[i].click();
  };
  addEventListener('pointerdown', onPress3d, true);
  const paintChooser = () => {
    const want = !HUMAN || !choosing() || sel.card < 0 ? '' : pendZone >= 0 ? 'def' : 'zone';
    if (want !== chMode) {
      chMode = want; chAt = now();
      if (!want) ch.clear();
      else if (want === 'zone') ch.set(ZONES.map(z => ({ at: { x: z.at.x, y: z.at.y }, w: sample.w })));
      else { const z = ZONES[pendZone].at, d = sample.w * 1.2; ch.set([{ at: { x: z.x - d, y: z.y }, w: sample.w, label: '表側攻撃' }, { at: { x: z.x + d, y: z.y }, w: sample.w, label: '守備' }]); }
    }
    if (want) ch.draw(io(seg(now() - chAt, 0, 450)), now() / 1000);
  };
  const draw = t0 => {
    const t = tb(t0); cur = t;
    if (HUMAN) { if (sel.card < 0 && t >= HOLD - 1) { sel.card = R.skipPick.card; light(1); sel.at = now(); } paintChooser(); }   // 札は決まっている：扇からすぐ札が浮いて、出すマスのダイヤを待つ
    else if (SKIP && sel.zone < 0 && t >= HOLD - 1) { Object.assign(sel, { card: R.skipPick.card, zone: R.skipPick.zone, def: !!R.skipPick.def, left: { k: 0, a: 0 }, moved: 0, at: now() }); }   // 選び終えている：光らせずに、すぐ札がマスへ
    if (t >= HOLD - 1 && t <= HOLD + 1 && sel.zone < 0) { if (!waitFrom) waitFrom = now(); idle = (now() - waitFrom) / 1000; }
    else if (t < HOLD - 1) { waitFrom = 0; idle = 0; }
    const clock = Math.max(0, t) / 1000 + idle, pickNow = defaults(), zone = ZONES[pickNow.zone], mon = revived[pickNow.card];
    const dim = io(seg(t0, 0, 650)) * (1 - io(seg(t, END - 1200, END - 250))); globalThis.__fxAmt = dim;
    const waiting = t >= HOLD - 1 && t <= HOLD + 1;
    const after = io(seg(t, HIT, HIT + 300));                    // 召喚の瞬間より後
    const zl = zoneLight(t), pickK = zl.k * zl.a;   // 出せるマスの光の強さ（アンクがよける量も同じ）
    let shake = 0;

    // メイン背景と霧
    bg.u.alpha.value = .96 * dim; bg.m.visible = dim > .002; bg.m.position.set(bx, by, 0);
    const rise = io(seg(t, ANKH, BLOOM + 700));
    const bloom = io(seg(t, BLOOM, BLOOM + 800)) * (1 - .45 * io(seg(t, FAN, HOLD)));
    // アンクの場所：発動した札の上に現れ → 中央へ昇る → 選ぶ間は上へ控える → 召喚のマスの上へ
    const lift2 = io(seg(t, FAN - 300, FAN + 800)), toZone = io(seg(t, HOLD, EMERGE));
    const P = A.copy(home).lerp(high, io(seg(t, BLOOM - 200, BLOOM + 900))).lerp(lift2 > 0 && toZone < 1 ? onScreen(innerWidth / 2 - (innerWidth > innerHeight ? 190 * pickK : 0), (46 + layoutFan().slots[0].y - layoutFan().chh / 2) / 2 + 8, 2.2, park) : park, lift2).lerp(V(zone.at.x * .45, zone.at.y + 2.1, 2.6), toZone);
    P.z += Math.sin(clock * 1.8) * .09; P.x += Math.sin(clock * 1.1) * .05;
    const aAnkh = io(seg(t, ANKH, ANKH + 600)) * (1 - io(seg(t, HIT + 500, HIT + 1400))) * (1 - .1 * lift2 * (1 - toZone));
    const aScale = lerp(.55, 1.5, io(seg(t, ANKH, BLOOM + 300))) * (1 - .36 * lift2) * (1 + .1 * toZone) * K.ankh;
    const shine = Math.max(bloom, .35 + .15 * Math.sin(clock * 3), seg(t, SPIN, HIT) * (1 - seg(t, HIT, HIT + 600)));
    const yaw = Math.sin(clock * 1.25 + .9) * .56 + (1 - out(seg(t, ANKH, ANKH + 900))) * 3.4;
    cross.set(P, aScale, yaw, .84, aAnkh, shine, clock);
    halo(B.set(P.x, P.y + .02, P.z - .6), aScale * (1.55 + .4 * bloom), aAnkh * (.1 + .17 * shine) * K.glow);
    heart(B.set(P.x, P.y, P.z), aScale * .42, aAnkh * (.03 + .3 * Math.sin(seg(t, BLOOM, BLOOM + 700) * Math.PI)) * K.glow);
    for (const [m, a] of [[mFar, .6], [mMid, .26], [mFront, .1]]) { m.u.time.value = clock; m.u.alpha.value = a * dim; m.mesh.visible = dim > .004; m.u.src.value.set(P.x, P.y, aAnkh * (.5 + shine)); }
    aura.set(clock, dim * (.5 + .4 * bloom + .3 * after * (1 - seg(t, HIT + 600, END - 800))), seg(t, 200, 2200) * 1.25);

    // 背景の光の粒（下から昇る）
    motes.begin();
    if (dim > .002) for (let i = 0, n = LIGHT ? 90 : 150; i < n; i++) {
      const l = (H(i + 1) + clock * (.05 + H(i + 2) * .09)) % 1;
      motes.put(bx + (H(i + 3) - .5) * bw * 1.5 + Math.sin(clock * .8 + i) * .22, by + (H(i + 4) - .5) * bh * 1.15 + l * .5, -.3 + l * 3.4, .02 + H(i + 5) ** 4 * .13, i % 4 ? TEAL : MINT, dim * Math.sin(l * Math.PI) * (.35 + .5 * H(i + 6)));
    }
    motes.end();

    halo2.begin(); sparks.begin(); beam.begin(clock); low.begin(clock); floor.begin(); dark.begin(); lift.begin(); stones.begin(); dust.begin();

    // 発動した札（死者蘇生）：場で青緑に光り、終わりに墓地へ
    if (castCard) {
      const go = STAY() ? 0 : io(seg(t, CAST, CAST + 950)), g = cc.gy;
      castCard.holder.visible = t >= 0 && (STAY() || t < CAST + 960);
      castCard.holder.position.set(lerp(to.x, g.x, go), lerp(to.y, g.y, go), .09 + Math.sin(go * Math.PI) * 1.1);
      castCard.card.scale.setScalar(lerp(kc, g.w / CW, go)); castCard.card.opacity(1);
      const lit = io(seg(t, 80, 700)) * (1 - io(seg(t, FAN, HOLD))) ;
      const [, face] = castCard.card.children; face.material.color.setRGB(1, 1 + lit * .22, 1 + lit * .18);
      lift.put(to.x, to.y, .13, to.w * 1.2, to.w * 1.5, 0, [.1, .9, .72], lit * .22);
      for (let n = 0; n < 40 && t < BLOOM + 500; n++) { // 札から光がほどけて昇り、アンクになる
        const p = seg(t, 120 + H(n + 20) * 700, 520 + H(n + 20) * 700 + 380); if (p <= 0 || p >= 1) continue;
        const sx = to.x + (H(n + 21) - .5) * to.w, sy = to.y + (H(n + 22) - .5) * to.w * 1.4, e = io(p);
        sparks.put(lerp(sx, P.x + (H(n + 23) - .5) * .5, e) + Math.sin(p * 6 + n) * .18 * (1 - p), lerp(sy, P.y + (H(n + 24) - .5) * .8, e), lerp(.15, P.z, e), .05 + H(n + 25) * .07, n % 3 ? TEAL : MINT, Math.sin(p * Math.PI));
      }
    }

    // アンクから四方八方への立体の光（長さも向きもばらばら。ゆっくり回りながら、霧が光を受ける）
    const burst = io(seg(t, BLOOM, BLOOM + 650)), keep = burst * (1 - .6 * lift2) * (1 - after) * aAnkh * (1 + .6 * seg(t, SPIN, HIT)) * K.glow;
    for (let i = 0, n = LIGHT ? 18 : 28; i < n && keep > .01; i++) {
      const yy = 1 - (i + .5) / n * 2, rr = Math.sqrt(1 - yy * yy), g = i * 2.39996 + clock * (.14 + H(i + 31) * .08) * (i % 2 ? 1 : -1);
      const len = (1.7 + H(i + 32) * 2.8) * (.35 + .65 * out(seg(t, BLOOM, BLOOM + 900))) * (1 - .25 * lift2), flick = .6 + .4 * Math.sin(clock * (1.4 + H(i + 33) * 2) + i * 2.1);
      beam.put(P, B.set(P.x + Math.cos(g) * rr * len, P.y + yy * len, Math.max(.1, P.z + Math.sin(g) * rr * len * .55)), .03, .2 + H(i + 34) * .42, keep * flick * (.55 + H(i + 35) * .55), i % 3 ? TEAL : MINT, H(i + 36) * 9);
    }
    // はじけた瞬間の光の粒
    const pop = seg(t, BLOOM, BLOOM + 1100);
    for (let n = 0; n < 90 && pop > 0 && pop < 1; n++) {
      const yy = H(n + 41) * 2 - 1, rr = Math.sqrt(1 - yy * yy), g = H(n + 42) * 6.283, r = out(pop) * (.6 + H(n + 43) * 3);
      sparks.put(P.x + Math.cos(g) * rr * r, P.y + yy * r, Math.max(.08, P.z + Math.sin(g) * rr * r), (.03 + H(n + 44) ** 2 * .1) * (1 - pop * .4), n % 4 ? TEAL : MINT, (1 - pop) * .95);
    }
    // アンクのまわりを巡る粒
    for (let n = 0; n < 46 && aAnkh > .02; n++) {
      const l = (H(n + 51) + clock * (.16 + H(n + 52) * .2)) % 1, g = H(n + 53) * 6.283 + clock * (.7 + H(n + 54)), r = (.35 + H(n + 55) * .7) * aScale;
      sparks.put(P.x + Math.cos(g) * r, P.y + (l - .5) * 2.1 * aScale, P.z + Math.sin(g) * r * .8, .025 + H(n + 56) * .05, n % 5 ? MINT : WARM, aAnkh * Math.sin(l * Math.PI) * .8);
    }
    // アンクの下の床に落ちる光
    floor.put(P.x, P.y - .35, .06, 2.6 * aScale, 1.9 * aScale, 0, [.02, .62, .5], aAnkh * (.3 + .3 * shine));

    // 墓地が神々しく光る（光の柱・足元の光・立ちのぼる粒）。選ぶと静まる
    const gyOn = io(seg(t, GY, GY + 600)) * (1 - io(seg(t, HOLD + 100, HOLD + 700))) * (1 - .8 * (t > HOLD + 1 || sel.zone >= 0 ? 1 : pickK));
    if (gyOn > .01 && cc) for (const o of [0, 1]) {
      const g = gyAt[o], pulse = .85 + .15 * Math.sin(clock * 3.2 + o * 2);
      low.put(B.set(g.x, g.y, .05), V(g.x, g.y, 3.8), g.w * .62, g.w * 1.25, gyOn * .9 * pulse, TEAL, o * 3.1);
      beam.put(B.set(g.x, g.y, .05), V(g.x, g.y, 2.6), g.w * .3, g.w * .75, gyOn * .55 * pulse, MINT, o * 5.7);
      floor.put(g.x, g.y, .07, g.w * 2.4, g.w * 2.4, 0, [.02, .8, .62], gyOn * .8);
      floor.put(g.x, g.y, .075, g.w * 1.1, g.w * 1.2, 0, [.5, 1.5, 1.2], gyOn * .55 * pulse);
      for (let n = 0; n < 36; n++) { const l = (H(n + o * 90) + clock * (.28 + H(n + 61) * .4)) % 1, a = H(n + 62 + o * 7) * 6.283 + clock * 1.1 + l * 3, r = g.w * (.2 + H(n + 63) * .65) * (1 - l * .4); sparks.put(g.x + Math.cos(a) * r, g.y + Math.sin(a) * r, .08 + l * 2.6, .025 + H(n + 64) * .055, n % 3 ? TEAL : MINT, gyOn * Math.sin(l * Math.PI)); }
    }

    // 出現先（自分の空いているモンスターゾーン）を光らせる：床の光・立ちのぼる光・浮かぶ結晶
    ZONES.forEach((z, i) => {
      gems[i].visible = pickK > .004; if (!gems[i].visible) return;
      const k = pickK, p = .75 + .25 * Math.sin(clock * 4.2 + i * 1.4), w = z.at.w, bob = Math.sin(clock * 3.1 + i * 1.7) * .09;
      floor.put(z.at.x, z.at.y, .06, w * .9, z.at.h * .92, 0, [.1, 1.8, 1.4], k * p);
      floor.put(z.at.x, z.at.y, .065, w * .6, z.at.h * .62, 0, [.5, 2.0, 1.6], k * p);
      lift.put(z.at.x, z.at.y, .1, w * .8, z.at.h * .82, 0, [.05, 1.1, .85], k * p * .62);
      beam.put(B.set(z.at.x, z.at.y, .04), V(z.at.x, z.at.y, .8), w * .46, w * .56, k * p * .5, TEAL, i * 2.3);
      gems[i].position.set(z.at.x, z.at.y, 1.15 + bob); gems[i].scale.set(w * .13, w * .13, w * .27 * zl.k); gemMat.blendAlpha = zl.a; gems[i].rotation.set(0, 0, clock * 2 + i);
      halo2.put(z.at.x, z.at.y, 1.15 + bob, w * .5, TEAL, k * .22 * p);
      for (let n = 0; n < 18; n++) { const l = (H(n + i * 31) + clock * (.4 + H(n + 71) * .4)) % 1; sparks.put(z.at.x + (H(n + 72 + i) - .5) * w * .85, z.at.y + (H(n + 73 + i) - .5) * z.at.h * .8, .06 + l * 1.5, .03 + H(n + 74) * .045, MINT, k * Math.sin(l * Math.PI)); }
    });
    halo2.end();

    // ここから召喚：沈んだ光が地面を走り、土が盛り上がって裂ける
    const zx = zone.at.x, zy = zone.at.y, w = sample.w, hc = CH * kz;
    const fw = pickNow.def ? hc * R.defRatio : w, fh = pickNow.def ? w * R.defRatio : hc;   // 置いた札の横幅と縦幅（守備は横向き）
    const sink = seg(t, HOLD + 200, CRACK + 250);
    for (let n = 0; n < 50 && sink > 0 && sink < 1; n++) { const l = seg(sink * 1.5 - H(n + 81) * .5, 0, 1); if (l <= 0 || l >= 1) continue; sparks.put(zx + (H(n + 82) - .5) * w * 1.3 * (1 - l * .6), zy + (H(n + 83) - .5) * w * (1 - l), lerp(1.2 + H(n + 84), .05, io(l)), .04 + H(n + 85) * .06, n % 3 ? TEAL : MINT, Math.sin(l * Math.PI)); }
    const crack = io(seg(t, CRACK, EMERGE + 200)) * (1 - io(seg(t, HIT + 400, HIT + 1500)));
    if (crack > .01) {
      const pulse = .85 + .15 * Math.sin(t / 55), open = out(seg(t, CRACK, EMERGE + 500));
      dark.put(zx, zy, .045, w * 2.0, w * 1.4, 0, [0, .004, .006], crack * .95);
      lift.put(zx, zy, .1, w * (.9 + .3 * open), w * .17, 0, [.5, 1.9, 1.5], crack * .75 * pulse * (1 - seg(t, SPIN, SLAM)));
      floor.put(zx, zy, .055, w * (1.0 + .5 * open), w * .2 * (1 + open * .5), 0, [.1, 1.5, 1.15], crack * pulse);
      floor.put(zx, zy, .06, w * .74, w * .075, 0, [1.2, 2.2, 1.9], crack * pulse);
      for (let n = 0; n < 9; n++) { const side = n % 2 ? 1 : -1, ox = (H(n + 91) - .5) * w * 1.1, ang = side * (.55 + H(n + 92) * .8) + (H(n + 93) - .5) * .4, len = w * (.22 + H(n + 94) * .36) * open; floor.put(zx + ox + Math.cos(ang) * len * .6, zy + Math.sin(ang) * len * .6, .058, len, w * .035, ang, [.2, 1.5, 1.15], crack * .85 * pulse); }
      low.put(B.set(zx, zy, .02), V(zx, zy, 1.2 + open), w * .55, w * .75, crack * .45 * pulse, TEAL, 4.4);
      for (let n = 0; n < 30; n++) { const l = (H(n + 101) + clock * (.9 + H(n + 102))) % 1; sparks.put(zx + (H(n + 103) - .5) * w * 1.1, zy + (H(n + 104) - .5) * w * .3, .05 + l * (.5 + H(n + 105) * .9), .025 + H(n + 106) * .035, TEAL, crack * Math.sin(l * Math.PI)); }
    }
    // 土くれ：裂け目のまわりで盛り上がり、召喚の衝撃で飛び散る
    const heave = out(seg(t, CRACK, EMERGE + 700)), blow = seg(t, HIT, HIT + 900);
    for (let n = 0, nn = LIGHT ? 52 : 84; n < nn && heave > 0 && blow < 1; n++) {
      const u = H(n + 111) - .5, side = n % 2 ? 1 : -1, big = H(n + 112);
      let x = zx + u * w * 1.45, y = zy + side * w * (.14 + H(n + 113) * .52) * (1 - Math.abs(u) * .6), z = .02 + heave * (.05 + big * .22) * (1 - Math.abs(u)) + Math.sin(t / 40 + n) * .006 * (1 - blow);
      let s = (.04 + big * big * .15) * heave;
      if (blow > 0) { const d = .4 + H(n + 114) * 1.5, g = Math.atan2(y - zy, x - zx) + (H(n + 115) - .5); x += Math.cos(g) * d * out(blow); y += Math.sin(g) * d * out(blow); z += Math.sin(blow * Math.PI) * (.4 + H(n + 116) * 1.3); s *= 1 - blow * blow; }
      stones.put(x, y, z, s, n + blow * 7 + heave, n * 1.7 + blow * 5);
    }

    // 盤の札：入れ替えの少し前に見えない状態で置いて位置を測り、SWAP から見せる（上の3Dの札が薄れて入れ替わる）
    let onBoard = null;
    if (t >= FIT) { R.put(ZONES[pickNow.zone], R.monsters[pickNow.card], pickNow.def); onBoard = R.sample.getRootNode().querySelector('[data-uid="99003"]'); if (onBoard) onBoard.style.visibility = t >= SWAP ? '' : 'hidden'; }
    else R.clear();

    // 蘇る札：裏を自分へ向けたまま地面から生えてきて、回って表になり、叩きつけられる
    for (const r of revived) { r.holder.visible = false; r.holder.scale.set(1, 1, 1); }
    if (t >= EMERGE && t < END - 20) {
      const up = seg(t, EMERGE, SPIN - 100), upE = up < 1 ? 1 - Math.pow(1 - up, 2.2) : 1, spin = smoother(seg(t, SPIN, SLAM)), fall = seg(t, SLAM, HIT), fallE = fall * fall * fall;
      const standZ = hc * .5 + .06, hover = Math.sin(spin * Math.PI * .5) * 1.15;
      let z = lerp(-hc * .52, standZ, upE) + hover;
      z = lerp(z, .09, fallE);
      z = lerp(z, .016, smoother(seg(t, FIT, SWAP)));   // 盤の札と重なる高さへ下ろしてから入れ替える
      const jolt = up > 0 && up < 1 ? Math.sin(t / 26) * .018 * (1 - up * .6) : 0;
      const roll = pickNow.def ? smoother(seg(t, SPIN + 520, SLAM + 90)) : 0;   // 守備表示：表を見せてから横向きになる（盤の札と同じ右回り）
      mon.card.rotation.z = -Math.PI / 2 * roll;
      mon.holder.visible = true;
      mon.holder.position.set(zx + jolt, zy, z);
      mon.holder.quaternion.setFromAxisAngle(AZ, Math.PI * (1 + 3 * spin)).multiply(Qx.setFromAxisAngle(AX, Math.PI / 2 * (1 - fallE)));
      mon.card.scale.setScalar(kz * lerp(1, R.defRatio, roll) * (1 + .85 * io(seg(t, SPIN, SPIN + 500)) * (1 - fallE) + .16 * Math.sin(seg(t, HIT, HIT + 220) * Math.PI)));
      const gone = smoother(seg(t, SWAP, END - 20));   // 下に置いた盤の札へ、約0.3秒で重ねて替える
      mon.card.opacity(1 - gone); mon.card.children[0].material.opacity = (1 - gone) ** 3;   // 厚みの板は先に薄くする（札の色が濁らないように）
      if (onBoard) settle(mon, onBoard, smoother(seg(t, FIT, SWAP)));
      const parent = mon.holder.parent; parent.updateMatrixWorld(); clip.copy(CLIP0).applyMatrix4(parent.matrixWorld); if (t > HIT) clip.constant += 1;   // 出た後は地面で切らない
      const [, face, rear] = mon.card.children, hot = Math.max(1 - seg(t, HIT, HIT + 900), 0) * seg(t, SPIN, HIT);
      face.material.color.setRGB(1 + hot * .1, 1 + hot * .35, 1 + hot * .3); rear.material.color.setRGB(1 + spin * .3, 1 + spin * 1.0, 1 + spin * .85);
      // 札のまわりの光（生える間は足元、回る間は渦を巻いて昇る）
      for (let n = 0; n < 54 && t < HIT; n++) { const l = (H(n + 121) + clock * (.7 + H(n + 122) * .6)) % 1, g = H(n + 123) * 6.283 + clock * (3 + spin * 5) + l * 4, r = w * (.55 + H(n + 124) * .4) * (1 - l * .3); sparks.put(zx + Math.cos(g) * r, zy + Math.sin(g) * r * .6, .06 + l * (z + hc * .5), .025 + H(n + 125) * .05, n % 4 ? TEAL : MINT, upE * Math.sin(l * Math.PI) * (.55 + .45 * spin)); }
      lift.put(zx, zy, .12, w * 1.1, w * .8, 0, [.1, .95, .75], upE * .35 * (1 - fall));
    }

    // 召喚の衝撃：光の柱・床の光・粒の爆発・土煙・揺れ
    const hit = seg(t, HIT, HIT + 1300), pillar = t > HIT - 60 ? Math.sin(Math.min(1, seg(t, HIT - 60, HIT + 1100)) * Math.PI) ** .6 * K.glow : 0, burn = 1 - seg(t, HIT + 40, HIT + 420);
    if (pillar > .01) {
      beam.put(B.set(zx, zy, .04), V(zx, zy, 6.2), w * (.7 - .2 * hit), w * 1.0, pillar * (.18 + .55 * burn), TEAL, 1.2);       // 芯は一瞬だけ強く
      for (let n = 0; n < 8; n++) { const g = n / 8 * 6.283 + clock * 1.4, rx = Math.cos(g) * fw * .68, ry = Math.sin(g) * fh * .56; beam.put(B.set(zx + rx, zy + ry, .04), V(zx + rx * 1.25, zy + ry * 1.25, 2.4 + H(n + 133) * 2.6), w * .09, w * .17, pillar * (.6 + .4 * H(n + 134)), n % 2 ? TEAL : MINT, n * 1.9); }
      for (let n = 0; n < 7; n++) { const g = n * 2.4 + clock * .5; beam.put(B.set(zx + Math.cos(g) * w * .5, zy + Math.sin(g) * w * .6, .1), V(zx + Math.cos(g) * (1.2 + H(n + 131) * 1.3), zy + Math.sin(g) * (1.2 + H(n + 131) * 1.3), 1.4 + H(n + 132) * 2.2), .04, .24, pillar * .55 * (1 - hit), TEAL, n); }
    }
    if (t >= HIT && hit < 1) {
      for (let n = 0, nn = (LIGHT ? 120 : 200) * (grains ? .4 : 1); n < nn; n++) { const g = H(n + 141) * 6.283, sp = out(Math.min(1, hit * (1 + H(n + 142)))), r = sp * (.25 + H(n + 143) ** .7 * 2.7), vz = H(n + 144); sparks.put(zx + Math.cos(g) * r, zy + Math.sin(g) * r * .85, Math.max(.05, .1 + vz * 2.4 * sp - hit * hit * 1.1), (.025 + H(n + 145) ** 3 * .14) * (1 - hit * .5), n % 5 === 0 ? WARM : n % 3 ? TEAL : MINT, (1 - hit) * .95); }
      for (let n = 0; n < (LIGHT ? 40 : 64); n++) { const g = H(n + 151) * 6.283, r = out(hit) * (.35 + H(n + 152) * 1.5); dust.put(zx + Math.cos(g) * r, zy + Math.sin(g) * r * .8, .08 + H(n + 153) * .4 * out(hit), .25 + H(n + 154) * .55 + hit * .4, [.02, .12, .11], (1 - hit) * (1 - hit) * .5 * seg(hit, 0, .08)); }
      shake = Math.max(shake, .3 * (1 - seg(t, HIT, HIT + 650)));
    }
    if (t >= HIT) {
      const calm = 1 - io(seg(t, HIT + 700, END - 500));
      floor.put(zx, zy, .065, w * (1.6 + out(hit) * 1.6), w * (1.6 + out(hit) * 1.6), 0, [.04, .9, .7], calm * (.85 - .35 * hit));
      lift.put(zx, zy, .11, fw * 1.05, fh * .8, 0, [.2, 1.2, .95], calm * .35 * (1 - seg(t, HIT + 100, HIT + 600)));
      for (let n = 0; n < 30 && calm > .01; n++) { const l = (H(n + 161) + clock * (.25 + H(n + 162) * .35)) % 1; sparks.put(zx + (H(n + 163) - .5) * fw * 1.2, zy + (H(n + 164) - .5) * fh, .1 + l * 1.7, .025 + H(n + 165) * .045, n % 4 ? TEAL : WARM, calm * Math.sin(l * Math.PI) * .85); }
    }
    flash(B.set(zx, zy, .5), w * (1.2 + out(seg(t, HIT, HIT + 450)) * 3), t >= HIT && t < HIT + 450 ? (1 - seg(t, HIT, HIT + 450)) * .34 * K.glow : 0);
    if (t > CRACK && t < SLAM) shake = Math.max(shake, .022 * (1 - seg(t, SPIN - 300, SPIN)));

    sparks.end(); beam.end(); low.end(); floor.end(); dark.end(); lift.end(); stones.end(); dust.end();

    // 外の部品：光の筋の強さと出どころ、召喚の瞬間の画面のゆがみ、煙と火花
    if (look) {
      let src = null, k = 0;
      if (t < CRACK) { src = ankhLight; ankhLight.position.copy(cross.g.position); ankhLight.quaternion.copy(cross.g.quaternion); ankhLight.scale.copy(cross.g.scale); k = aAnkh * (.4 + .6 * Math.sin(seg(t, BLOOM - 300, BLOOM + 1300) * Math.PI)) * (1 - .55 * io(seg(t, FAN, HOLD))); }
      else if (t < SPIN + 400) { src = slit; slit.position.set(zx, zy, .1); slit.scale.set(w * 1.15, w * .22, 1); k = .34 * crack * (1 - seg(t, SPIN, SPIN + 400)); }
      else if (t >= HIT && t < HIT + 850) { src = slit; slit.position.set(zx, zy, .12); slit.scale.set(fw * .55, fh * .3, 1); k = .22 * (1 - seg(t, HIT, HIT + 850)) * seg(t, HIT, HIT + 60); }
      look.source = src; look.rays = k * K.rays; look.waveGain = K.wave;
      look.wave = t >= HIT && t < HIT + 750 ? (t - HIT) / 1000 : -1;
      if (look.wave >= 0) { const parent = cross.g.parent; parent.updateMatrixWorld(); look.waveAt.set(zx, zy, .2).applyMatrix4(parent.matrixWorld); }
    }
    grains?.draw(t, EMERGE - 150, HIT, zx, zy);

    // 墓地の枚数：選んだ札が出ると持ち主の墓地が1減り、最後に死者蘇生が自分の墓地へ入る
    const outOf = t > HOLD + 1 ? R.monsters[pickNow.card].owner : -1;
    for (const o of [0, 1]) { const n = R.counts[o]; if (n) { const s = String(R.base[o] - (outOf === o ? 1 : 0) + (o === 0 && !STAY() && t >= CAST + 930 ? 1 : 0)); if (n.textContent !== s) n.textContent = s; } }   // 同じ数は書き直さない（並べ直しで重くなる）
    if (words) {
      if (t > HOLD + 1) words.set(R.monsters[pickNow.card], pickNow.def);
      const k = t > HOLD + 1 ? seg(t, HIT + 260, HIT + 560) * (1 - seg(t, END - 280, END - 40)) : 0;
      words.draw(k, zx, zy + sample.w * .55, .55, ctx.camera, K.words);
    }
    const note = pickNow.def && !words?.ready() ? seg(t, HIT + 250, HIT + 500) * (1 - seg(t, END - 260, END - 20)) : 0;
    ui.tag.style.visibility = note > .02 ? 'visible' : 'hidden';
    if (note > .02) {
      const r = layoutFan().zr[pickNow.zone], text = `守備表示　DEF ${R.monsters[pickNow.card].def.def}`;
      if (ui.tag.textContent !== text) ui.tag.textContent = text;
      ui.tag.style.opacity = note; ui.tag.style.left = Math.min(innerWidth - 78, Math.max(78, r.left + r.width / 2)) + 'px'; ui.tag.style.top = (r.top - 4) + 'px';
    }
    drawPanel(t, pickNow, clock);
    st.render(shake * K.shake);
  };

  st.render(0); cross.g.traverse(o => { o.castShadow = false; });   // アンクは盤に影を落とさない（光る物の下の黒い染みになるので）
  const layout = (W_, H_, buf) => st.layout(W_, H_, buf);
  return {
    end: END - (SKIP ? SKW : 0), hold: HUMAN ? H0 : SKIP ? 0 : HOLD, layout, draw,
    low: [bg.m, mFar.mesh, mMid.mesh, ...aura.meshes, motes.mesh, floor.mesh, dark.mesh, low.mesh],
    light: t0 => { const t = tb(t0), dim = io(seg(t0, 0, 700)), back = io(seg(t, HIT, HIT + 300)), done = io(seg(t, END - 1200, END - 250)), pick = seg(t, HOLD - 600, HOLD) * (1 - seg(t, CRACK, EMERGE)); return 1 - dim * (.84 - .22 * pick - .4 * back) * (1 - done); },
    chosen: () => sel.zone >= 0,
    times: { ANKH, BLOOM, GY, FAN, HOLD, CRACK, EMERGE, SPIN, SLAM, HIT, CAST, END },
    listen(f) { onUi = f; },
    tune: K,
    reset() { pendZone = -1; defDone = false; chMode = ''; ch.clear(); sel.card = -1; sel.zone = -1; lamp = { from: 0, on: 0, at: 0 }; upright(); waitFrom = 0; idle = 0; ui.say.dataset.k = ''; },
    close() { removeEventListener('pointerdown', onPress3d, true); ch.clear(); ui.box.style.display = 'none'; ui.tag.style.visibility = 'hidden'; },
    result: () => { const d = defaults(); return R.monsters[d.card]; },
    warm: [300, 900, 1500, 2600, 3500, HOLD, CRACK + 500, EMERGE + 700, SPIN + 400, HIT + 200, HIT + 900],
    cues: [], breaks: [], arrive: [],
  };
}
