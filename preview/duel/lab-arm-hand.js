// 手と腕。手の形と骨は WebXR Input Profiles の generic-hand（@webxr-input-profiles/assets 1.0.20、MIT License, Copyright (c) 2019 Amazon。
// models/generic-hand/LICENSE.md を必ず一緒に置く）。腕・袖・飾りと glb の読み込みは自作。
// 手の座標：指は +Y、手のひらは +Z。右手は親指が +X、左手は -X。長さの単位は卓の画面の px
import { THREE } from './lab-3d.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const SCALE = 1050;

/** このモデルに必要な分だけの glb 読み込み（1枚の面・骨25本・画像なし） */
async function readGlb(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`手のモデルを取得できません（${res.status}）`);
  const buf = await res.arrayBuffer(), head = new DataView(buf);
  if (head.getUint32(0, true) !== 0x46546c67) throw new Error('手のモデルの形式が違います');
  const jl = head.getUint32(12, true), json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl))), bin = 20 + jl + 8;
  const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }, TYPE = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
  const read = i => {
    const a = json.accessors[i], v = json.bufferViews[a.bufferView], T = TYPE[a.componentType], n = SIZE[a.type], size = T.BYTES_PER_ELEMENT;
    const stride = v.byteStride || n * size, start = bin + (v.byteOffset || 0) + (a.byteOffset || 0), out = new T(a.count * n), dv = new DataView(buf);
    const get = { 5121: o => dv.getUint8(o), 5123: o => dv.getUint16(o, true), 5125: o => dv.getUint32(o, true), 5126: o => dv.getFloat32(o, true) }[a.componentType];
    for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = get(start + k * stride + c * size);
    return { array: out, n, count: a.count };
  };
  const prim = json.meshes[0].primitives[0], at = prim.attributes, skin = json.skins[0];
  return { pos: read(at.POSITION), normal: read(at.NORMAL), joints: read(at.JOINTS_0), weights: read(at.WEIGHTS_0), index: read(prim.indices), inverse: read(skin.inverseBindMatrices),
    bones: skin.joints.map(i => json.nodes[i]) };
}

let data = null;
export async function loadHands() {
  if (!data) {
    const [left, right] = await Promise.all(['left', 'right'].map(s => readGlb(new URL(`./models/generic-hand/${s}.glb`, import.meta.url))));
    data = { left, right };
  }
}

const FINGERS = ['thumb', 'index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];

/** 骨を指の親子につないで、動かせる手にする。right：右手 */
function rig(side, material) {
  const d = data[side];
  // モデルの向き → この部品の向き
  const turn = new THREE.Matrix4();
  if (side === 'right') turn.set(0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, 0, 0, 0, 0, 1);
  else turn.set(0, 0, 1, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1);
  const center = side === 'right' ? V(.034, .002, .008) : V(-.034, .002, .008);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(d.pos.array, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(d.normal.array, 3));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(d.joints.array), 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(d.weights.array, 4));
  geo.setIndex(new THREE.BufferAttribute(d.index.array, 1));
  const world = d.bones.map(n => new THREE.Matrix4().compose(V(...(n.translation || [0, 0, 0])), new THREE.Quaternion(...(n.rotation || [0, 0, 0, 1])), V(...(n.scale || [1, 1, 1]))));
  const bones = d.bones.map(n => { const b = new THREE.Bone(); b.name = n.name; return b; });
  const index = Object.fromEntries(d.bones.map((n, i) => [n.name, i]));
  const parent = new Array(bones.length).fill(-1);
  for (const f of FINGERS) {
    const chain = ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].map(p => index[`${f}-${p}`]).filter(i => i != null);
    chain.forEach((i, k) => { parent[i] = k ? chain[k - 1] : index.wrist; });
  }
  bones.forEach((b, i) => {
    const m = parent[i] < 0 ? world[i].clone() : world[parent[i]].clone().invert().multiply(world[i]);
    m.decompose(b.position, b.quaternion, b.scale);
    if (parent[i] >= 0) bones[parent[i]].add(b);
  });
  const mesh = new THREE.SkinnedMesh(geo, material);
  mesh.frustumCulled = false; mesh.castShadow = true;
  const inverses = bones.map((_, i) => new THREE.Matrix4().fromArray(d.inverse.array, i * 16));
  const inner = new THREE.Group(); // モデルの座標のまま
  inner.add(mesh, bones[index.wrist]);
  mesh.bind(new THREE.Skeleton(bones, inverses), new THREE.Matrix4());
  const fit = new THREE.Group(); // 向きと大きさを合わせる
  inner.position.copy(center).negate();
  const orient = new THREE.Group(); orient.quaternion.setFromRotationMatrix(turn); orient.add(inner); fit.add(orient); fit.scale.setScalar(SCALE);

  const rest = bones.map(b => b.quaternion.clone());
  const worldQ = world.map(m => { const q = new THREE.Quaternion(); m.decompose(V(0, 0, 0), q, V(0, 0, 0)); return q; });
  const toModel = turn.clone().transpose();
  const at = i => V(0, 0, 0).setFromMatrixPosition(world[i]);
  /** 手の座標の軸 axis のまわりに、休みの形から angle だけ曲げる（親の曲げはそのまま引き継ぐ） */
  const bend = (name, axis, angle, base) => {
    const i = index[name]; if (i == null) return;
    const a = axis.clone().applyMatrix4(toModel).normalize().applyQuaternion(worldQ[i].clone().invert());
    bones[i].quaternion.copy(base || rest[i]).multiply(new THREE.Quaternion().setFromAxisAngle(a, angle));
  };
  const sx = side === 'right' ? 1 : -1;
  const pose = p => {
    const spread = p.spread ?? 0;
    FINGERS.slice(1).forEach((f, k) => {
      const c = p.curl[k + 1], i = index[`${f}-phalanx-proximal`];
      bend(`${f}-phalanx-proximal`, V(1, 0, 0), c * 1.15);
      bend(`${f}-phalanx-proximal`, V(0, 0, 1), -sx * spread * (1.5 - k) * .09, bones[i].quaternion.clone());
      bend(`${f}-phalanx-intermediate`, V(1, 0, 0), c * 1.4);
      bend(`${f}-phalanx-distal`, V(1, 0, 0), c * .85);
    });
    // 親指：手のひらの前を小指の方へ回り込む
    const td = at(index['thumb-tip']).sub(at(index['thumb-metacarpal'])).applyMatrix4(turn).normalize();
    const axis = V(0, 0, 0).crossVectors(td, V(-sx * .75, 0, .66)).normalize(), c = p.curl[0], tin = p.thumbIn ?? 0;
    bend('thumb-metacarpal', axis, tin * .55);
    bend('thumb-phalanx-proximal', axis, c * .7);
    bend('thumb-phalanx-distal', axis, c * .75);
  };
  return { fit, mesh, bones, index, pose };
}

/** 袖と腕：なめらかに太さが変わる管 */
function tube(material, points, radii, rings = 40, sides = 28, shade) {
  const pos = [], col = [], idx = [], curve = new THREE.CatmullRomCurve3(points, false, 'centripetal'), X = V(1, 0, 0), m = radii.length - 1;
  for (let i = 0; i <= rings; i++) {
    const u = i / rings, f = u * m, k = Math.min(m - 1, Math.floor(f)), w = f - k, s = w * w * (3 - 2 * w), P = curve.getPoint(u), T = curve.getTangent(u);
    const S = X.clone().addScaledVector(T, -X.dot(T)).normalize(), U = V(0, 0, 0).crossVectors(S, T).normalize();
    const rx = radii[k][0] + (radii[k + 1][0] - radii[k][0]) * s, rz = radii[k][1] + (radii[k + 1][1] - radii[k][1]) * s;
    for (let j = 0; j <= sides; j++) {
      const a = j / sides * Math.PI * 2, p = P.clone().addScaledVector(S, Math.cos(a) * rx).addScaledVector(U, Math.sin(a) * rz);
      pos.push(p.x, p.y, p.z); const c = shade ? shade(u, a) : 1; col.push(c, c, c);
    }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) { const a = i * (sides + 1) + j, b = a + sides + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setIndex(idx); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, material); mesh.castShadow = true; mesh.frustumCulled = false; return mesh;
}

/** ふちを光らせる（暗い卓の上でも形が分かるように） */
function rimmed(material, color, power, strength) {
  material.onBeforeCompile = s => {
    s.uniforms.rimColor = { value: new THREE.Color(color) };
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec3 rimColor;\nvoid main() {')
      .replace('#include <opaque_fragment>', `outgoingLight += rimColor * pow(1. - abs(dot(normal, normalize(vViewPosition))), ${power.toFixed(2)}) * ${strength.toFixed(2)};\n#include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `rim${color}${power}${strength}`;
  return material;
}

/** 地面の高さの切り面（腕が地面から生えて見えるように、地面より下は描かない）。uGM＝画面の座標→場の座標、z＝地面の高さ、on＝使う時だけ1 */
export const GROUND = { m: { value: new THREE.Matrix4() }, z: { value: 0 }, on: { value: 0 } };

/** 土を掘る腕の肌：濃淡・赤み・土の汚れ。unit＝形の座標を px にする倍率。low＝手首より下ほど泥が多い（腕の管だけ） */
function soiled(unit, low) {
  const m = new THREE.MeshStandardMaterial({ color: 0xa8714b, roughness: .7, metalness: 0, emissive: 0x170803, emissiveIntensity: .6 });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vSk; varying float vGz; uniform mat4 uGM;`).replace('#include <begin_vertex>', `#include <begin_vertex>
      vSk = position * ${unit.toFixed(1)};`).replace('#include <project_vertex>', `#include <project_vertex>
      vGz = (uGM * mvPosition).z;`);
    s.uniforms.uGM = GROUND.m; s.uniforms.uGz = GROUND.z; s.uniforms.uGon = GROUND.on;
    s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      if (uGon > .5 && vGz < uGz) discard;`).replace('#include <common>', `#include <common>
      varying vec3 vSk; varying float vGz; uniform float uGz, uGon;
      float skH(vec3 p){ p = fract(p * .3183099 + vec3(.11, .27, .43)); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float skN(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
        return mix(mix(mix(skH(i), skH(i + vec3(1,0,0)), f.x), mix(skH(i + vec3(0,1,0)), skH(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(skH(i + vec3(0,0,1)), skH(i + vec3(1,0,1)), f.x), mix(skH(i + vec3(0,1,1)), skH(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float a = skN(vSk * .055), b = skN(vSk * .16 + 5.), c = skN(vSk * .5 + 9.);
          diffuseColor.rgb *= .74 + .36 * a + .18 * b;
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.14, .72, .66), smoothstep(.55, .82, skN(vSk * .032 + 13.)) * .8);
          float dirt = smoothstep(.62, .86, b * .6 + c * .4)${low ? ' + 1. - smoothstep(-240., -90., vSk.y + (a - .5) * 90.)' : ''};
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.075, .038, .018) * (.6 + .9 * c), clamp(dirt, 0., 1.) * .82); }`)
      .replace('#include <opaque_fragment>', `outgoingLight += vec3(.36, .55, 1.) * pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.6) * .3;
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `soiled2${unit}${low}`;
  return m;
}

/**
 * 手と腕を作る（先に loadHands() が要る）。kind：'glove'｜'light'｜'bare'｜'dig'（袖も飾りも無い土気色の腕。地面から出る場面用）、side：'left'｜'right'
 * g.pose({ curl:[親指,人差し指,中指,薬指,小指], spread, thumbIn })、g.point('thumb'|'index') は指先の位置（g の座標）
 */
export function makeHand(kind, side) {
  const g = new THREE.Group(), mats = [], keep = m => { m.transparent = true; mats.push(m); return m; };
  const light = kind === 'light', dig = kind === 'dig', sx = side === 'right' ? 1 : -1;
  // 光の手：先に奥行きだけを描いてから重ねる（指の中の重なりや継ぎ目が透けて見えないように）
  const glow = () => {
    const m = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x0b4a63, roughness: 1, depthWrite: false });
    m.onBeforeCompile = s => {
      s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>',
        'float rim = pow(1. - abs(dot(normal, normalize(vViewPosition))), 1.5); outgoingLight = mix(vec3(.03,.36,.52), vec3(.75,1.,1.), rim) + vec3(.25,.18,.02) * pow(rim, 4.);\ndiffuseColor.a = opacity * clamp(.34 + rim * .66, 0., .96);\n#include <opaque_fragment>');
    };
    return m;
  };
  const skin = keep(light ? glow() : dig ? soiled(SCALE, false) : kind === 'glove'
    ? rimmed(new THREE.MeshStandardMaterial({ color: 0x3a4670, roughness: .46, metalness: .2 }), 0xffd98a, 2.4, .85)
    : rimmed(new THREE.MeshStandardMaterial({ color: 0xd99b7c, roughness: .58, metalness: 0, emissive: 0x2c0c05, emissiveIntensity: .55 }), 0xffb89a, 2.6, .22));
  const hand = rig(side, skin);
  g.add(hand.fit);
  const solid = [];
  if (light) {
    const depth = new THREE.SkinnedMesh(hand.mesh.geometry, new THREE.MeshBasicMaterial({ colorWrite: false }));
    depth.frustumCulled = false; depth.renderOrder = 1; depth.bind(hand.mesh.skeleton, new THREE.Matrix4()); hand.mesh.parent.add(depth);
    hand.mesh.renderOrder = 2; hand.mesh.castShadow = false; solid.push(depth);
  }
  const add = o => { o.traverse?.(x => { if (x.isMesh) { x.castShadow = !light; x.frustumCulled = false; if (light) x.renderOrder = 2; } }); g.add(o); return o; };
  const cx = -2 * sx;
  // 腕：手首の太さに合わせて始め、画面の下まで伸ばす
  const arm = (y0, r) => [[V(cx, y0, 0), V(cx, -130, -2), V(cx - 3 * sx, -300, -16), V(cx - 14 * sx, -1000, -60)], r];
  if (light) add(tube(skin, ...arm(-70, [[26.5, 14.5], [31, 22], [42, 34], [50, 42]])));
  else if (dig) {
    const dm = keep(soiled(1, true)), mk = len => { const k = len / 1000; return tube(dm, [V(cx, -62, 0), V(cx, -130, -2), V(cx - 3 * sx, -62 - 238 * k, -16 * k), V(cx - 14 * sx, -62 - 938 * k, -60 * k)], [[27, 16], [34, 25], [47, 38], [56, 46]], 60, 32); };
    let armMesh = add(mk(1000));
    g.armLength = len => { const old = armMesh.geometry; armMesh.geometry = mk(len).geometry; old.dispose(); };   // 腕の長さ（初めは1000。短くすると手首から先が自然な前腕の長さになる）
  }
  else {
    if (kind === 'bare') add(tube(skin, ...arm(-66, [[27, 15], [32, 22], [40, 33], [48, 40]]), 40, 28));
    else add(tube(skin, [V(cx, -64, 0), V(cx, -84, 0), V(cx, -102, 0)], [[28, 16], [29, 18], [30, 20]], 8));
    const cloth = keep(new THREE.MeshStandardMaterial({ color: kind === 'glove' ? 0x4a2f66 : 0xe9e6df, roughness: .76, vertexColors: true }));
    const from = kind === 'glove' ? -92 : -132;
    add(tube(rimmed(cloth, kind === 'glove' ? 0xb48cff : 0xffffff, 3, .25), [V(cx, from, 0), V(cx, from - 70, -4), V(cx - 5 * sx, -360, -22), V(cx - 16 * sx, -1000, -60)], [[33, 23], [39, 30], [52, 44], [66, 56]], 56, 30,
      (u, a) => 1 - .24 * Math.max(0, Math.sin(u * 60 + a * 2.5)) * Math.min(1, u * 8)));
  }
  const gold = keep(light ? new THREE.MeshBasicMaterial({ color: 0xffe6a0, blending: THREE.AdditiveBlending, depthWrite: false })
    : new THREE.MeshStandardMaterial({ color: kind === 'glove' ? 0xe0b04a : 0xf4f2ec, metalness: kind === 'glove' ? .9 : .02, roughness: kind === 'glove' ? .26 : .7, emissive: kind === 'glove' ? 0x3a2500 : 0 }));
  const ring = (y, rx, rz, thick) => { const o = new THREE.Mesh(new THREE.TorusGeometry(1, thick / rx, 10, 56), gold); o.scale.set(rx, rz, rx); o.rotation.x = Math.PI / 2; o.position.set(cx, y, 0); add(o); };
  if (dig) { /* 腕輪も袖も付けない */ } else if (kind === 'glove') { ring(-76, 30.5, 19, 3.4); ring(-96, 34, 24, 4.2); } else if (kind === 'bare') { ring(-133, 34, 25, 3.4); ring(-146, 36, 27, 2.4); } else { ring(-72, 29, 18, 1.6); ring(-90, 31, 21, 1.1); }
  if (kind === 'glove') { // 手の甲の飾り
    const plate = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 16), gold); plate.scale.set(15, 20, 4.5); plate.position.set(cx, -12, -20); add(plate);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(7.5), keep(new THREE.MeshStandardMaterial({ color: 0x35d6b0, emissive: 0x108a6a, metalness: .4, roughness: .15 }))); gem.position.set(cx, -12, -25); gem.scale.z = .6; add(gem);
  }
  g.ground = GROUND;
  g.pose = p => hand.pose(p);
  g.point = name => {
    const bone = hand.bones[hand.index[name === 'thumb' ? 'thumb-tip' : 'index-finger-tip']];
    g.updateWorldMatrix(true, false); hand.fit.updateMatrixWorld(true);
    return g.worldToLocal(bone.getWorldPosition(V(0, 0, 0)));
  };
  g.set = (time, alpha) => {
    g.visible = alpha > .01;
    for (const m of mats) { m.opacity = alpha; if (!light) { m.depthWrite = true; m.transparent = alpha < .99; } }
  };
  g.pose({ curl: [.2, .2, .25, .3, .35] });
  return g;
}
