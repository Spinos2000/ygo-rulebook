// 神の宣告（段階①アニメーション、効果音は次の段階）。傾く卓の見本 lab-45.html?card=decree（モンスターの召喚を無効）／&kind=st（魔法・罠の発動を無効）で使う。
// 流れ：画面が暗くなり、金色の雲間から細い光が無数にさす（オーロラのように揺らぐ）→ 細い光がゆっくり神の宣告へ集まってさし、宣告がふわふわ浮く（自分へ裏を向けたまま）→ 無効にする相手の札の方へ向く
//      → 相手の札は起き上がって立つ（相手に裏を向ける）→ 最後に一番強く太い光がその札に降り注ぎ、同じ色のオーブになって消滅する。青を基調に金の光を織り交ぜる。
// 6素材：メイン背景＝金色の雲をちりばめた、上が明るい天／背景エフェクト＝雲間からさす細い無数の立体の光の帯（オーロラ状に揺れる）・降りる光の粒ともや／メインオブジェクト＝浮かんで相手の札へ向く神の宣告
//      ／その横＝神の宣告に降りる青白い柱と浮く時の淡い光／サブ＝無効にされる相手の札（立つ）／メインエフェクト＝最後に一番強い太い光とオーブになって消滅する演出・揺れ
import { THREE, LIGHT } from './lab-3d.js';
import { seg, io, out, lerp } from './lab-common.js';
import { begin, stage, tex, makeCard, CW, CH, cardBack, at3d, V } from './lab-momo.js?v=20261205230933';
import { softMotes } from './lab-soft.js?v=20261205230933';

const smoother = x => x * x * x * (x * (x * 6 - 15) + 10); // 始めも終わりも速さ・加速が0（カクつかない）
const TAN = Math.tan(10 * Math.PI / 180); // 光の傾き（全部同じ向きに約10度、動かない）
/** 雲間の光の強弱：光ごとにばらばらの周期・振幅で、時々すっと明るくなりすっと弱まる（ゼロまでは消えない） */
const flick = (seed, time) => .62 + .16 * Math.sin(time * (.8 + H(seed) * 1.2) + H(seed + 1) * 6.28) + .34 * Math.pow(Math.max(0, Math.sin(time * (.45 + H(seed + 2) * .6) + H(seed + 3) * 6.28)), 6);
const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };
const BLUE = [.55, 1.15, 2.4], PALE = [1.3, 1.8, 2.5], GOLD = [2.4, 1.75, .45], WHITE = [2.2, 2.1, 1.9];
const NOISE = `float hash(vec3 p){ p = fract(p * .1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
  float noise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }`;

// 時刻（ms）。0＝発動モーションの後
// 流れ：細い光が順に差す → 宣告が浮かぶ → 向く → ワンテンポ → 太い光が相手の札に落ち、揺れと白が徐々に強まる → 一気に明転して消滅 → 宣告は墓地へ
const DARK = 150, RAYS = 300, GATHER = 1700, RISE = 3000, LOCK = 3800, STAND = 3700, STRIKE = 6200, MELT = 8700, GONE = 9350, ARRIVE = 10550, BACK = 9500, END = 11200;

/** メイン背景：深い夜の青の天。雲は別の層（cloudLayer）で重ねる */
function sky(scene) {
  const u = { time: { value: 0 }, alpha: { value: 0 }, fill: { value: 0 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(34, 46), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vq; void main(){ vq = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, -1.1, 1.); }',
    fragmentShader: `varying vec2 vq; uniform float time, alpha, fill;
      void main(){
        float far = smoothstep(-6., 9., vq.y);
        vec3 col = mix(vec3(.001, .002, .014), vec3(.002, .009, .064), far);
        col += vec3(.002, .01, .05) * exp(-pow((vq.y + 5.6) * .42, 2.));                      // 下の雲海の向こうの、青い地平の明るみ
        col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .004; // 段々の縞を散らす
        gl_FragColor = vec4(max(col * fill, 0.), alpha); }` }));
  m.renderOrder = -3; m.frustumCulled = false; scene.add(m);
  return { m, u };
}

/** 雲の絵（4種）：球をいくつも重ねた高さから、もくもくの輪郭と陰影を計算で作る（上と左は金の照り、下の面は青紫の影）。1回だけ作る */
let ATLAS = null;
function cloudAtlas() {
  if (ATLAS) return ATLAS;
  const W = 384, Hh = 240, cv = document.createElement('canvas'); cv.width = W * 2; cv.height = Hh * 2; const g = cv.getContext('2d');
  const R = new Float32Array(65536); for (let i = 0; i < 65536; i++) R[i] = H(i * .731 + 3);
  const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, a = xf * xf * (3 - 2 * xf), b = yf * yf * (3 - 2 * yf), i = xi & 255, j = (yi & 255) * 256, i1 = (xi + 1) & 255, j1 = ((yi + 1) & 255) * 256;
    return (R[j + i] * (1 - a) + R[j + i1] * a) * (1 - b) + (R[j1 + i] * (1 - a) + R[j1 + i1] * a) * b; };
  const RAMP = [[0, 38, 42, 96], [.28, 70, 66, 124], [.5, 140, 108, 128], [.68, 220, 162, 108], [.86, 255, 212, 130], [1, 255, 242, 206]];
  const field = new Float32Array(W * Hh), lx = -.42, ly = -.76, lz = .5, ll = Math.hypot(lx, ly, lz);
  for (let k = 0; k < 4; k++) {
    const base = Hh * .73, balls = [], rnd = n => H(k * 101 + n);
    for (let i = 0; i < 9; i++) { const t = (i + .5) / 9, bump = Math.sin(Math.PI * t), r = Hh * (.1 + .17 * bump * (.55 + rnd(i) * .75)); balls.push([W * (.15 + .7 * t) + (rnd(i + 20) - .5) * 22, base - r * .6 - rnd(i + 40) * Hh * .05 * bump, r]); }
    for (let i = 0; i < 9; i++) { const t = .22 + .56 * rnd(i + 60), r = Hh * (.07 + .1 * rnd(i + 80)); balls.push([W * t, Math.max(r + 18, base - Hh * (.16 + .3 * rnd(i + 100) * Math.sin(Math.PI * t))), r]); }
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      const wx = x + (vn(x / 24 + k * 7, y / 24) - .5) * 24 + (vn(x / 9, y / 9 + k * 5) - .5) * 5, wy = y + (vn(x / 24 + 31, y / 24 + k * 3) - .5) * 24 + (vn(x / 9 + 17, y / 9) - .5) * 5;
      let s4 = 0; for (const [cx, cy, r] of balls) { const d2 = (wx - cx) * (wx - cx) + (wy - cy) * (wy - cy); if (d2 < r * r) { const q = r * r - d2; s4 += q * q; } }
      let h = Math.sqrt(Math.sqrt(s4));
      if (h > 0) h += (vn(x / 15 + 9, y / 15 + k) - .5) * 8 * Math.min(1, h / 14);
      if (wy > base) h *= Math.max(0, 1 - (wy - base) / 26);
      field[y * W + x] = Math.max(0, h);
    }
    // 高さを2回ならして、陰影をふんわりさせる（岩のように固く見せない）
    const tmp = new Float32Array(W * Hh), RB = 4;
    for (let pass = 0; pass < 2; pass++) {
      for (let y = 0; y < Hh; y++) { let sum = 0; for (let x = -RB; x < W; x++) { if (x + RB < W) sum += field[y * W + x + RB]; if (x - RB - 1 >= 0) sum -= field[y * W + x - RB - 1]; if (x >= 0) tmp[y * W + x] = sum / (RB * 2 + 1); } }
      for (let x = 0; x < W; x++) { let sum = 0; for (let y = -RB; y < Hh; y++) { if (y + RB < Hh) sum += tmp[(y + RB) * W + x]; if (y - RB - 1 >= 0) sum -= tmp[(y - RB - 1) * W + x]; if (y >= 0) field[y * W + x] = sum / (RB * 2 + 1); } }
    }
    const img = g.createImageData(W, Hh), d = img.data;
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      const h = field[y * W + x]; if (h <= 0) continue;
      const gx = (field[y * W + Math.min(W - 1, x + 7)] - field[y * W + Math.max(0, x - 7)]) / 14, gy = (field[Math.min(Hh - 1, y + 7) * W + x] - field[Math.max(0, y - 7) * W + x]) / 14;
      const nl = Math.hypot(gx, gy, .9), diff = Math.max(0, (-gx * lx - gy * ly + .9 * lz) / nl / ll), v = Math.min(1, Math.max(0, (y - base * .4) / (base * .65)));
      let sh = Math.min(1, diff * 1.08) * (1 - .66 * v * v) + (vn(x / 17 + 40, y / 17) - .5) * .14;
      if (h < 18 && gy > .15) sh = Math.max(sh, (.92 - v * .5) * (1 - Math.max(0, h - 10) / 8)); // 上の縁の金の照り
      sh = Math.min(1, Math.max(0, sh)); let j = 1; while (j < RAMP.length - 1 && sh > RAMP[j][0]) j++;
      const a = RAMP[j - 1], b = RAMP[j], f = (sh - a[0]) / (b[0] - a[0]), o = (y * W + x) * 4, edge = Math.min(1, Math.min(x, W - 1 - x, y, Hh - 1 - y) / 20);
      d[o] = a[1] + (b[1] - a[1]) * f; d[o + 1] = a[2] + (b[2] - a[2]) * f; d[o + 2] = a[3] + (b[3] - a[3]) * f; const t_ = Math.min(1, h / 26), soft = t_ * t_ * (3 - 2 * t_); d[o + 3] = 255 * soft * (.86 + .14 * vn(x / 11, y / 11 + 60)) * Math.max(0, edge);
    }
    g.putImageData(img, (k % 2) * W, ((k / 2) | 0) * Hh);
  }
  ATLAS = new THREE.CanvasTexture(cv); ATLAS.colorSpace = THREE.SRGBColorSpace; ATLAS.anisotropy = 4;
  return ATLAS;
}

/** 雲の層：いつも画面の方を向く雲を、高さと奥行きを変えて並べる（流れる速さの差で視差が出る） */
function cloudLayer(scene, order, list) {
  const N = list.length, geo = new THREE.PlaneGeometry(1, .625), al = new THREE.InstancedBufferAttribute(new Float32Array(N), 1), cell = new THREE.InstancedBufferAttribute(new Float32Array(N), 1);
  geo.setAttribute('al', al); geo.setAttribute('cell', cell);
  const u = { map: { value: cloudAtlas() }, tint: { value: new THREE.Vector3(1, 1, 1) } };
  const mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false,
    vertexShader: 'attribute float al, cell; varying vec2 vu; varying float a; void main(){ vec4 c = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.); c.xy += position.xy * vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz)); vu = (uv + vec2(mod(cell, 2.), 1. - floor(cell * .5))) * .5; a = al; gl_Position = projectionMatrix * c; }',
    fragmentShader: 'uniform sampler2D map; uniform vec3 tint; varying vec2 vu; varying float a; void main(){ vec4 t = texture2D(map, vu); if (t.a * a < .004) discard; gl_FragColor = vec4(t.rgb * tint, t.a * a); }' }), N);
  mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh);
  list.sort((p, q) => q.y - p.y); // 奥（上）の雲から先に描き、手前の雲が重なる
  const o = new THREE.Object3D(); list.forEach((c, i) => { cell.array[i] = c.v; });
  return { mesh, set(time, a, tint) {
    mesh.visible = a > .004; if (!mesh.visible) return; u.tint.value.set(tint[0], tint[1], tint[2]);
    list.forEach((c, i) => { o.position.set(c.x + time * c.spd, c.y + Math.sin(time * .35 + i * 1.7) * .04, c.z); o.scale.set(c.w, c.w * (c.tall || 1), 1); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); al.array[i] = a * c.a; });
    mesh.instanceMatrix.needsUpdate = true; al.needsUpdate = true;
  } };
}

/** 光の当たり：盤の面に沿って落ちる光。中心がいちばん明るく、外へなめらかに消える（板の端は必ず透明＝四角や線の縁は出ない） */
function pools(scene, N, order, additive = true) {
  const geo = new THREE.PlaneGeometry(2, 2), al = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); geo.setAttribute('al', al);
  const mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: 'attribute float al; varying vec3 c; varying float a; varying vec2 lp, wp; void main(){ lp = position.xy; c = instanceColor; a = al; vec4 w = instanceMatrix * vec4(position.xy, 0., 1.); wp = w.xy; gl_Position = projectionMatrix * modelViewMatrix * w; }',
    fragmentShader: `varying vec3 c; varying float a; varying vec2 lp, wp;
      void main(){ float r2 = dot(lp, lp); if (r2 >= 1.) discard;
        float m = sin(wp.x * 5.3 + sin(wp.y * 3.7) * 2.1) * sin(wp.y * 6.1 + sin(wp.x * 4.3) * 1.9), m2 = sin(wp.x * 12.7 + wp.y * 4.1 + m * 2.) * sin(wp.y * 14.3 - wp.x * 3.3);
        float r = r2 * (1. + .55 * m + .2 * m2);                                   // 輪郭は雲の切れ間の形にくずす
        float f = exp(-r * 2.6) * (1. - r2) * (1. - r2) * (.78 + .22 * m2 + .14 * m); // 盤の面にまだらに当たる（板の端は必ず透明）
        gl_FragColor = vec4(c, a * f); }` }), N);
  mesh.frustumCulled = false; mesh.renderOrder = order; mesh.count = 0;
  const o = new THREE.Object3D(), col = new THREE.Color(); let n = 0; mesh.setColorAt(0, col); scene.add(mesh);
  return { mesh, begin() { n = 0; },
    put(x, y, z, sx, sy, rot, rgb, a) { if (n >= N || a <= .004) return; o.position.set(x, y, z); o.rotation.set(0, 0, rot); o.scale.set(sx, sy, 1); o.updateMatrix(); mesh.setMatrixAt(n, o.matrix); al.array[n] = Math.min(1, a); mesh.setColorAt(n++, col.setRGB(rgb[0], rgb[1], rgb[2])); },
    end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; al.needsUpdate = true; mesh.visible = n > 0; } };
}

/** 立体の太い光の柱：高さ方向（Z）の円柱。ふちは線にせず、縁へ向けて溶ける。青白に黄色の光が流れて混ざる。2層（芯・外のにじみ） */
function pillars(scene, n, order) {
  const geo = new THREE.CylinderGeometry(1, 1, 1, LIGHT ? 16 : 28, 1, true); geo.rotateX(Math.PI / 2);
  const mk = (wide, soft, op, ph) => new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, alpha: { value: 0 }, wide: { value: wide }, soft: { value: soft }, op: { value: op }, ph: { value: ph }, mixY: { value: .3 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying vec3 nn, e; varying float vz, ang; varying vec2 lp; uniform float wide, time, ph; void main(){ vz = position.z + .5; ang = atan(position.y, position.x); lp = position.xy;
      vec3 p = position; p.xy *= 1.7 - .85 * vz; // 薄明光線：上（雲間）は細く、下へ向かって少し広がる
      vec4 mv = modelViewMatrix * vec4(p, 1.); nn = normalize(normalMatrix * vec3(position.x, position.y, 0.)); e = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 nn, e; varying float vz, ang; varying vec2 lp; uniform float time, alpha, soft, op, ph, mixY;
      void main(){ float k = abs(dot(normalize(nn), normalize(e)));
        float body = smoothstep(.02, .75, k), core = pow(k, 6.);                                   // 縁（金）→ 胴（白黄）→ 芯（白）
        vec2 cell = floor(vec2(lp.x * 3. + ph, vz * 40. - time * 1.1)); float dh = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
        float dust = smoothstep(.93, 1., dh) * .55;                                                // 光の中に舞うちり
        float flow = .84 + .16 * sin(vz * 7. + time * 3.2 + ph * 2. + sin(ang * 3. + ph)) * sin(vz * 2.6 + time * 1.4 - ph);
        float lobe = .86 + .14 * sin(ang * 5. + ph * 3. + vz * 1.2 - time * .4);                    // ゆるい濃淡（細い縞にしない）
        vec3 col = mix(vec3(1., .56, .05), vec3(1., .84, .34), body); col = mix(col, vec3(1., .98, .86), core);
        float fade = smoothstep(0., .22, vz) * (.55 + .45 * vz) * (1. - smoothstep(.72, 1., vz));  // 上の端も溶かす（切り口を出さない）
        gl_FragColor = vec4(col, alpha * op * (body * .55 * flow * lobe + core * .55 + dust * body) * fade); }` }));
  return Array.from({ length: n }, (_, i) => {
    const g = new THREE.Group(); scene.add(g);
    const meshes = [mk(.55, 1.2, .95, i * 2.1), mk(1, 1.7, .7, i * 1.3 + 1), mk(1.9, 2.8, .42, i * .7 + 2)].map((m, j) => { m.scale.set(1, 1, 1); m.renderOrder = order + j * .01; m.frustumCulled = false; g.add(m); return m; });
    const fn = (x, y, zb, zt, r, a, time, mixY = .3) => {
      g.visible = a > .01 && zt - zb > .05 && r > .01; if (!g.visible) return;
      g.rotation.y = Math.atan(TAN); g.position.set(x + ((zb + zt) / 2 - .4) * TAN, y, (zb + zt) / 2);
      meshes.forEach((m, j) => { const k = [.45, 1, 1.9][j]; m.scale.set(r * k, r * k, zt - zb); m.material.uniforms.alpha.value = a; m.material.uniforms.time.value = time; m.material.uniforms.mixY.value = mixY; });
    };
    g.visible = false; fn.group = g; fn.meshes = meshes; return fn;
  });
}

/** 細い光の帯（立体）：上から下へ、オーロラのようにゆらゆら揺れ、青・青緑・金に移ろう。1回の描画でまとめて描く。put(上の点, 下の点, 太さ, 濃さ, 位相) */
function rays(scene, N, order) {
  const geo = new THREE.CylinderGeometry(1, 1, 1, 5, LIGHT ? 8 : 14, true); geo.rotateX(Math.PI / 2);
  const al = new THREE.InstancedBufferAttribute(new Float32Array(N), 1), ph = new THREE.InstancedBufferAttribute(new Float32Array(N), 1);
  geo.setAttribute('al', al); geo.setAttribute('ph', ph);
  const u = { time: { value: 0 } };
  const mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `attribute float al, ph; varying vec3 n, e; varying float vz, a, p; varying vec2 lp; uniform float time;
      void main(){ vz = position.z + .5; a = al; p = ph; lp = position.xy; vec3 q = position;
        q.xy *= (2.1 - 1.4 * vz) * 2.3; // 薄明光線（外側は淡いにじみの分だけ太く描く）：雲間の根元は細く、下へ向かって広がる
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(q, 1.); n = normalize(normalMatrix * mat3(instanceMatrix) * vec3(position.xy, 0.)); e = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 n, e; varying float vz, a, p; varying vec2 lp; uniform float time;
      void main(){ float k = abs(dot(normalize(n), normalize(e)));
        float body = pow(k, 5.), core = pow(k, 22.), haze = k * k * k;      // 芯は細いまま、外へ淡くにじむ
        vec2 cell = floor(vec2(lp.x * 2.5 + p, vz * 38. - time * 1.2)); float dh = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
        float dust = smoothstep(.91, 1., dh) * .9;
        float flow = .82 + .18 * sin(vz * 9. + time * 2.8 + p * 2.) * sin(vz * 3.7 + p);
        vec3 col = mix(vec3(1., .56, .01), vec3(1., .85, .2), body); col = mix(col, vec3(1., .99, .8), core); // 夜の青に重ねても灰茶にならないよう、青みを抜いた黄
        float fade = smoothstep(0., .26, vz) * (.55 + .45 * vz) * (1. - smoothstep(.84, 1., vz));  // 上の端も溶かす（切り口を出さない）
        gl_FragColor = vec4(col, a * (haze * .14 + body * 1.05 * flow + core * 1.25 + dust * body * .5) * fade); }` }), N);
  mesh.frustumCulled = false; mesh.renderOrder = order; mesh.count = 0; scene.add(mesh);
  const o = new THREE.Object3D(), d = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1); let n = 0;
  return { mesh,
    begin(time) { n = 0; u.time.value = time; },
    put(top, bot, r, a, phase) { if (n >= N || a <= .005) return; d.copy(top).sub(bot); const len = d.length(); if (len < .1) return; o.position.copy(bot).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(Z, d.divideScalar(len)); o.scale.set(r, r, len); o.updateMatrix(); mesh.setMatrixAt(n, o.matrix); al.array[n] = a; ph.array[n] = phase; n++; },
    end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; al.needsUpdate = true; ph.needsUpdate = true; mesh.visible = n > 0; } };
}

/** 光のかたまり（ふちの無い立体） */
function glow(scene, col, order = 4) {
  const u = { alpha: { value: 0 }, tint: { value: new THREE.Vector3(...col) } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 n, e; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); n = normalize(normalMatrix * normal); e = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 n, e; uniform vec3 tint; uniform float alpha; void main(){ float f = pow(abs(dot(normalize(n), normalize(e))), 3.2); gl_FragColor = vec4(tint, alpha * f); }' }));
  m.renderOrder = order; scene.add(m);
  return (p, s, a, q, sy, sz) => { m.visible = a > .005 && s > .01; if (!m.visible) return; m.position.copy(p); m.scale.set(s, sy ?? s, sz ?? s); if (q) m.quaternion.copy(q); else m.quaternion.identity(); u.alpha.value = a; };
}

/** 光の足元の影：地面すれすれに平らにつぶした暗い球（立体）。柱が降りる所の明るさを引き立てる */
function shade(scene, order = 3) {
  const u = { alpha: { value: 0 } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: true,
    vertexShader: 'varying vec3 n, e; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); n = normalize(normalMatrix * normal); e = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 n, e; uniform float alpha; void main(){ float f = pow(abs(dot(normalize(n), normalize(e))), 1.4); gl_FragColor = vec4(.01, .015, .05, alpha * f); }' }));
  m.renderOrder = order; scene.add(m);
  return (p, s, a) => { m.visible = a > .005; if (!m.visible) return; m.position.copy(p); m.scale.set(s, s * 1.15, s * .22); u.alpha.value = a; };
}

/** targets：無効にする相手の札 [{ at, face, gy, to }]（1枚）／cast：{ face, from, to, gy } */
export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene } = st;
  const board = at3d(ctx.board) || { x: 0, y: 0, w: 5.6, h: 8 };
  const tg = (ctx.targets || [])[0];
  const back = tex(cardBack());
  const bg = sky(scene);
  const drift = softMotes(scene, LIGHT ? 50 : 90, { order: -1 });
  const NR = 11, ray = rays(scene, NR, -1.5), NF = LIGHT ? 16 : 28, fog = softMotes(scene, NF, { order: -2.5 }), NF2 = LIGHT ? 12 : 20, fog2 = softMotes(scene, NF2, { order: -1.6 }); // 背景：雲間からさす細い光の帯（カードより下の層）と霧
  const mainP = pillars(scene, 1, 3.2)[0], tgtP = pillars(scene, 1, 3.3)[0]; // 神の宣告に降りる柱／無効にされる札に降りる柱
  const sparks = softMotes(scene, LIGHT ? 200 : 300, { order: 3.4 }), orbs = softMotes(scene, LIGHT ? 90 : 150, { order: 3.5 });
  const floorPool = pools(scene, 11 * 3 + 6, -1.52), cardLight = pools(scene, 11 + 6, 3.05), floorDark = pools(scene, 14, -1.56, false); // 光溜まり（床）／札と枠に当たる光（手前の層）／雲の落とす影
  const bx = board.x, by = board.y, bw = board.w, bh = board.h, wide = Math.min(1, Math.max(0, innerWidth / Math.max(1, innerHeight) - .5)); // 横長ほど雲を大きく・多く（まばらな小島にしない）
  const bank = (n, seed, f) => Array.from({ length: Math.round(n * (1 + .5 * wide)) }, (_, i) => { const c = { v: (i + seed) % 4, a: 1, spd: 0, ...f(i % n, k => H(seed * 37 + i * 11 + k), n) }; c.w *= 1 + .6 * wide; if (i >= n) { c.x += (i % 2 ? -1 : 1) * bw * .37; c.y -= bh * .09; } return c; });
  const cFar = cloudLayer(scene, -2.8, bank(LIGHT ? 12 : 18, 1, (i, r, n) => ({ x: bx + (((i * .618) % 1) - .5) * bw * 2.1 + (r(1) - .5) * .5, y: by + bh * (-.02 + .66 * ((i + r(2)) / n)), z: -.9, w: 1.5 + r(3) * 1.5, spd: .025 + r(4) * .03 })));
  const cSea = cloudLayer(scene, -2.6, bank(LIGHT ? 14 : 20, 2, (i, r, n) => ({ x: bx + (((i * .618) % 1) - .5) * bw * 1.9 + (r(1) - .5) * .6, y: by - bh * (.34 + .52 * ((i + r(2)) / n)), z: -.8 + r(3) * .5, w: 2 + r(4) * 1.9, spd: .03 + r(5) * .05 })));
  const cMid = cloudLayer(scene, -2.2, bank(7, 3, (i, r) => ({ x: bx + (i % 2 ? 1 : -1) * bw * (.24 + r(1) * .46), y: by + bh * (.08 + .5 * ((i + r(2)) / 7)), z: .1 + r(3) * .8, w: 1.9 + r(4) * 1.5, spd: (i % 2 ? -1 : 1) * (.06 + r(5) * .06) })));
  const cOver = cloudLayer(scene, -1.4, bank(4, 4, (i, r) => ({ x: bx + [-.62, -.16, .3, .66][i] * bw + (r(1) - .5) * .4, y: by + bh * [.56, .72, .5, .66][i], z: .5 + r(3) * .7, w: 1.8 + r(4) * 1.2, spd: .05 + r(5) * .07, a: .96 })));
  const cSide = cloudLayer(scene, -1.55, bank(10, 5, (i, r) => ({ x: bx + (i % 2 ? 1 : -1) * bw * (.5 + r(1) * .14), y: by + bh * (((i + r(2)) / 10 - .5) * .98), z: .12 + r(3) * .35, w: 1.2 + r(4) * 1, spd: (i % 2 ? -1 : 1) * .035, a: .82 })));
  const footShade = shade(scene, 3.0), halo = glow(scene, [2., 1.55, .5], 3.1), halo2 = glow(scene, [2.2, 2.05, 1.6], 3.15), tHalo = glow(scene, [1., .72, .22], 3.25), flash = glow(scene, [1., .85, .45], 4);
  const make = face => { const holder = new THREE.Group(), card = makeCard(tex(face), back); holder.add(card); scene.add(holder); return { holder, card }; };
  const cast = ctx.cast ? make(ctx.cast.face) : null;
  const foe = tg ? make(tg.face) : null;
  const Qz = new THREE.Quaternion(), Qx = new THREE.Quaternion(), AZ = V(0, 0, 1), AX = V(1, 0, 0), A = V(0, 0, 0), UP = V(0, 0, 1), Q0 = new THREE.Quaternion(), Qs = new THREE.Quaternion(), M4 = new THREE.Matrix4(), R3 = V(0, 0, 0), N3 = V(0, 0, 0);
  /** 立つ向き：札の絵の面が角度 a（卓の面の上）を向き、札の上は高さ方向 */
  const stand = (a, q) => { N3.set(Math.cos(a), Math.sin(a), 0); R3.copy(UP).cross(N3); M4.makeBasis(R3, UP, N3); return q.setFromRotationMatrix(M4); };
  const to = ctx.cast ? ctx.cast.to : { x: board.x, y: board.y - 1.3, w: .8 }, gyMine = ctx.cast ? ctx.cast.gy : to;
  const foeAt = tg ? tg.at : { x: board.x, y: board.y + 1.6, w: .8, h: 1.1 };
  const toFoe = Math.atan2(foeAt.y - to.y, foeAt.x - to.x), toMe = toFoe + Math.PI;
  const kc = to.w / CW, kf = Math.min(foeAt.w, foeAt.h || foeAt.w * 1.4) / CW;
  const yMin = board.y - board.h * .4;
  const P = V(0, 0, 0);
  // 背景の光：太い2本＋細い5本を再生ごとにランダムな位置に垂直に立てる（互いに近すぎない・動かない）
  const RP = []; for (let tries = 0; RP.length < 11 && tries < 800; tries++) { const n = RP.length, own = n >= 2 && n % 2 === 0, x = board.x + (Math.random() - .5) * board.w * .9, y = board.y + (n < 2 ? (Math.random() - .5) * .5 : own ? -.35 + Math.random() * .3 : .02 + Math.random() * .3) * board.h; if (RP.every(r => Math.hypot(r.x - x, r.y - y) > board.w * (tries < 400 ? .13 : .07))) RP.push({ x, y, r: n < 2 ? .25 : .105 }); } // 太い2本＋細い9本（相手側5・自分側4）

  const draw = t => {
    const time = Math.max(0, t) / 1000;
    const dark = io(seg(t, DARK, 900)) * (1 - io(seg(t, END - 1500, END - 300)));
    bg.u.time.value = time; bg.u.alpha.value = .98 * dark; bg.u.fill.value = io(seg(t, 300, 1500)); bg.m.visible = dark > .002; bg.m.position.set(board.x, board.y, 0);
    let shake = 0, decX = to.x, decY = to.y, decZ = .5;

    drift.begin();
    if (dark > .002) for (let i = 0, n = LIGHT ? 50 : 90; i < n; i++) { // 上から降りてくる光の粒（ゆっくり）
      const h = (H(i + 1) * 4 + time * (.2 + H(i + 2) * .3)) % 4, a = H(i + 3) * 6.283 + time * (.1 + H(i + 4) * .2);
      drift.put(board.x + Math.cos(a) * (.4 + H(i + 5) * 3.4), Math.max(yMin, board.y + (H(i + 6) - .4) * board.h * .5 + Math.sin(a) * .8), .1 + (4 - h) * 1.5, .03 + H(i + 7) ** 3 * .08, i % 3 ? BLUE : GOLD, dark * Math.sin(h / 4 * Math.PI) * .55);
    }
    drift.end();
    // 金色の雲：打つ光が強まるほど、雲も明るく照らされる
    const lit = Math.pow(seg(t, STRIKE - 450, MELT), 1.2) * (1 - io(seg(t, MELT + 200, MELT + 900))), grow = io(seg(t, 300, 1500)), ca = dark * grow;
    cFar.set(time, ca * .96, [.3 + .25 * lit, .3 + .2 * lit, .46 + .1 * lit]);
    cSea.set(time, ca * .97, [.34 + .3 * lit, .32 + .24 * lit, .5 + .12 * lit]);
    cMid.set(time, ca * .97, [.74 + .3 * lit, .68 + .28 * lit, .66 + .16 * lit]);
    cOver.set(time, ca * .97, [.86 + .24 * lit, .8 + .22 * lit, .74 + .16 * lit]);
    cSide.set(time, ca * .9, [.6 + .3 * lit, .54 + .28 * lit, .56 + .16 * lit]);
    fog.begin(); // 立体の霧：ふくらみのある大きな塊がゆっくり漂う。青く薄く（灰色に濁らせない）
    if (dark > .002) for (let i = 0; i < NF; i++) {
      const y = board.y + (H(i + 951) - .45) * board.h * .95 + Math.cos(time * .09 + i) * .5;
      fog.put(board.x + (H(i + 950) - .5) * board.w * 1.5 + Math.sin(time * .12 + i * 1.7) * .8, y, .25 + H(i + 952) * .9, 2 + H(i + 953) * 1.8, [.1, .2, .75], dark * .008 * (.8 + .2 * Math.sin(time * .4 + i)));
    }
    fog.end();
    fog2.begin(); // レイヤー2の霧：枠の上・カードの下に低く浮かぶ立体の霧。枠線が読める薄さ
    if (dark > .002) for (let i = 0; i < NF2; i++) fog2.put(board.x + (H(i + 960) - .5) * board.w * 1.2 + Math.sin(time * .15 + i * 2.1) * .6, board.y + (H(i + 961) - .5) * board.h * .8 + Math.cos(time * .11 + i) * .4, .12 + H(i + 962) * .35, 1.5 + H(i + 963) * 1.3, i % 3 ? [.18, .3, .8] : [.8, .6, .2], dark * .009 * (.75 + .25 * Math.sin(time * .5 + i)));
    fog2.end();

    // メインオブジェクト：神の宣告。表で現れ、ふわふわ浮き上がり、自分へ裏を向けたまま相手の札の方へ向く。終わりに墓地へ
    if (cast) {
      const up = io(seg(t, RISE, RISE + 1000)), turn = smoother(seg(t, LOCK - 200, LOCK + 1300)), outK = io(seg(t, BACK, END - 120)), p = up * (1 - outK), hop = Math.sin(outK * Math.PI) * 1.2;
      const dA = ((toFoe - Math.PI / 2 + 3 * Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI, a = Math.PI / 2 + dA * turn + .22 * Math.sin(t / 360) * (1 - .7 * turn) * up; // 向く間も浮遊のゆれは続く（ゆっくり始まりゆっくり止まる） // 初めは自分と同じ向き（背を向けたまま）、相手の札へ向く
      cast.holder.quaternion.copy(Qz.setFromAxisAngle(AZ, (a - Math.PI / 2) * (1 - outK) + Math.PI * p)).multiply(Qx.setFromAxisAngle(AX, Math.PI / 2 * p)); // 起き上がり→向きを、軸を固定した合成で回す（寝た札→立つ札が真後ろ180°で、球面補間の回り方が反転して飛ぶのを避ける）
      const bob = Math.sin(t / 520) * .12 * p, h = p * (CH * kc * .6 * 1.25 + .5);
      const adv = turn * .3, px = lerp(to.x, foeAt.x, adv), py = lerp(to.y, foeAt.y, adv), sideway = Math.sin(turn * Math.PI) * .25; // 回りながら相手へ少し進む弧
      cast.holder.position.set(lerp(px - Math.sin(toFoe) * sideway, gyMine.x, outK), lerp(py + Math.cos(toFoe) * sideway, gyMine.y, outK), .09 + h + bob + hop);
      cast.card.rotation.set(0, 0, 0); cast.card.scale.setScalar(lerp(kc * (1 + .25 * up), gyMine.w / CW, outK));
      cast.card.opacity(t >= 0 ? 1 : 0); // 墓地に着くまで（終わりまで）同じ札が見え続ける
      // メインオブジェクトエフェクト：宣告そのものが内側から金白に光り始める。向く間も光り続け、相手の札が消えたあと墓地へ行く間に静まる
      const cx = cast.holder.position.x, cy = cast.holder.position.y, cz = cast.holder.position.z; decX = cx; decY = cy; decZ = cz;
      mainP(0, 0, 0, 0, 0, 0, 0);
      const gl = io(seg(t, RISE, STRIKE)) * (1 - io(seg(t, MELT + 500, END - 500))) * (.88 + .12 * Math.sin(time * 3.1));
      const [ce, cf, cb] = cast.card.children; cf.material.color.setRGB(1 + gl * .9, 1 + gl * .8, 1 + gl * .35); cb.material.color.setRGB(1 + gl * .9, 1 + gl * .8, 1 + gl * .35); ce.material.emissive.setRGB(1, .8, .35); ce.material.emissiveIntensity = gl * 1.6; // 内側からじわじわ強くなる光
      const sk = cast.card.scale.x;
      halo(A.set(cx, cy, cz), CW * sk * .78, gl * .34, cast.holder.quaternion, CH * sk * .78, .45);
      halo2(A.set(cx, cy, cz), CW * sk * .52, gl * .3, cast.holder.quaternion, CH * sk * .52, .3);
      sparks.begin();
      for (let n = 0; n < 72 && gl > .02; n++) { // ふちから立ちのぼる光のちり（札の形に沿って生まれ、ばらけながら昇って消える）
        const q = ((n / 72 + H(n + 520) * .03 + time * .06) % 1) * 4, e = q % 1, life = (H(n + 521) + time * (.35 + H(n + 522) * .5)) % 1, w = CW * sk * .53, h2_ = CH * sk * .53;
        R3.set(q < 1 ? lerp(-w, w, e) : q < 2 ? w : q < 3 ? lerp(w, -w, e) : -w, q < 1 ? h2_ : q < 2 ? lerp(h2_, -h2_, e) : q < 3 ? -h2_ : lerp(-h2_, h2_, e), .03).applyQuaternion(cast.holder.quaternion);
        const tw = .5 + .5 * Math.sin(time * 5 + n * 1.7);
        sparks.put(cx + R3.x * (1 + life * .22 * H(n + 523)), cy + R3.y * (1 + life * .22 * H(n + 524)), cz + R3.z + life * life * (.2 + H(n + 525) * .5), (.03 + .1 * Math.pow(H(n + 530), 3) + .02 * tw) * (1 - life * .5) * sk / kc, n % 3 ? GOLD : WHITE, gl * (.35 + .55 * tw) * (1 - life) * (1 - outK * .6));
      }
      for (let n = 0; n < 36 && up > .05 && outK < 1; n++) { // 浮く時の光の粒（札のまわりでゆるく立ちのぼる）
        const u = (H(n + 40) + time * (.2 + H(n + 41) * .3)) % 1, g = H(n + 42) * 6.283 + time * .5;
        sparks.put(cx + Math.cos(g) * (.35 + H(n + 43) * .5), cy + Math.sin(g) * (.2 + H(n + 44) * .35), cz - .4 + u * 1.5, .03 + H(n + 45) * .05, n % 3 ? PALE : GOLD, up * (1 - outK) * Math.sin(u * Math.PI) * .8);
      }
      sparks.end();
    } else { sparks.begin(); sparks.end(); mainP(0, 0, 0, 0, 0, 0, 0); }

    // サブオブジェクト：無効にされる相手の札。相手に裏を向けて起き上がり、柱に打たれて震え、オーブになって消える
    orbs.begin();
    if (foe) {
      const rise = io(seg(t, STAND, STAND + 800)), hit = seg(t, STRIKE, STRIKE + 400), melt = seg(t, MELT, MELT + 1300);
      foe.holder.quaternion.copy(Q0.identity()).slerp(stand(toMe, Qs), rise);
      const tr = (1 - melt) * io(seg(t, STRIKE - 100, STRIKE + 300)) * (.4 + .6 * seg(t, STRIKE, MELT)) * .04;
      const fx_ = foeAt.x + Math.sin(t / 23) * tr, fy_ = foeAt.y + Math.cos(t / 31) * tr * .6, fz_ = .09 + rise * (CH * kf * .5 + .35) + Math.sin(t / 600) * .05 * rise + out(melt) * .5;
      foe.holder.position.set(fx_, fy_, fz_); foe.card.rotation.set(0, 0, 0); foe.card.scale.setScalar(kf * (1 + .18 * rise));
      const fade = 1 - seg(melt, .25, 1);
      foe.card.opacity(t >= 0 && fade > 0 ? fade : 0);
      // メインエフェクト：太い光の柱が降りて札を打つ
      const gw = Math.pow(seg(t, STRIKE, MELT), 1.2), pl = io(seg(t, STRIKE - 450, STRIKE)) * (1 - io(seg(t, MELT + 100, MELT + 500)));
      tgtP(foeAt.x, foeAt.y, 8.2 * (1 - pl), 9, .7 + .06 * Math.sin(time * 6) + hit * .1 + gw * .25, 1.5 * pl * (.7 + .3 * gw) * (.88 + .12 * flick(12, time)), time, .5);
      footShade(A.set(foeAt.x, foeAt.y, .12), 2.6, .62 * pl * (.6 + .4 * gw)); // 光が降りる足元のまわりを暗くして明暗をくっきりさせる
      tHalo(A.set(foeAt.x, foeAt.y, fz_), 1.2 + melt * 1.2, (.12 * rise + .22 * Math.sin(Math.min(1, hit) * Math.PI)) * (1 - io(seg(t, MELT + 100, MELT + 600))) * (t > STAND ? 1 : 0));
      shake = Math.max(shake, t > STRIKE - 300 ? (.05 + .27 * gw) * (1 - io(seg(t, MELT + 250, MELT + 600))) * (.85 + .15 * Math.sin(t / 45)) : 0); // 強い光がさしている間、揺れは徐々に大きくなる
      // 札と同じ色のオーブ：札の形からほどけて立ちのぼり、消えていく。一部は相手の墓地へ向かう
      const NO = LIGHT ? 56 : 96, rv = V(-Math.sin(toMe), Math.cos(toMe), 0);
      for (let n = 0; n < NO && melt > 0; n++) {
        const tb = MELT + 100 + H(n + 70) * 900, age = (t - tb) / 1500; if (age < 0 || age > 1) continue;
        const u = H(n + 71), v = H(n + 72), ox = (u - .5) * foeAt.w * 1.05, oz = v * CH * kf * 1.18, sp = out(age);
        let x = foeAt.x + rv.x * ox + Math.sin(age * 5 + n) * .25 * sp, y = foeAt.y + rv.y * ox + Math.cos(age * 4 + n * 2) * .2 * sp, z = fz_ - CH * kf * .4 + oz + sp * (1.2 + H(n + 73) * 2.4);
        if (n % 6 === 0) { const g = io(seg(t, tb + 700, ARRIVE)), gy = tg.gy; x = lerp(x, gy.x, g); y = lerp(y, gy.y, g); z = lerp(z, .3, g) + Math.sin(g * Math.PI) * .6; }
        orbs.put(x, Math.max(yMin - .6, y), Math.min(5, z), (.05 + H(n + 74) * .09) * (1 - age * .3), n % 3 === 0 ? GOLD : n % 3 === 1 ? BLUE : PALE, Math.sin(Math.min(1, age * 1.15) * Math.PI) ** .6 * .95);
      }
    } else { orbs.end(); tgtP(0, 0, 0, 0, 0, 0, 0); } // 光の粒は宣告のまわりの分へ続けて足す（ここで始め直すと宣告の粒が消える）
    if (foe) {
      // 柱が札を打つ瞬間の光の粒（打たれた所から外へ舞う）
      const hs = seg(t, STRIKE, STRIKE + 800);
      for (let n = 0; n < 60 && hs > 0 && hs < 1; n++) { const g = H(n + 90) * 6.283, r = out(hs) * (.2 + H(n + 91) * 1.2); sparks.put(foeAt.x + Math.cos(g) * r, Math.max(yMin - .6, foeAt.y + Math.sin(g) * r * .8), .2 + H(n + 92) * 1.4 * out(hs), (.03 + H(n + 93) * .06) * (1 - hs * .5), n % 3 ? PALE : GOLD, (1 - hs) * .9); }
      sparks.end(); orbs.end();
    }
    // 背景の光：太い2本は先に立ち、細い5本は1本ずつ空から落ちてきて立つ（伸びきったら固定）。少し斜め・強弱あり
    ray.begin(time);
    for (let i = 0; i < RP.length; i++) {
      const r = RP[i], thick = i < 2, g = io(seg(t, thick ? STRIKE - 450 + i * 300 : RAYS + (i - 2) * 250, thick ? STRIKE + 350 + i * 300 : RAYS + (i - 2) * 250 + 1000)), gone = io(seg(t, MELT, MELT + 900)), bye = io(seg(t, END - 1700, END - 500));
      A.set(r.x + 8.9 * TAN, r.y, 9); P.set(r.x, r.y, .1);
      const f = thick ? 1 : seg(g, 0, .08);
      ray.put(A, thick ? P : P.set(lerp(A.x, r.x, g), r.y, lerp(9, .1, g)), r.r, dark * f * (thick ? g : 1) * flick(i * 5 + 30, time) * (thick ? .5 : .52) * (1 - gone * .8) * (1 - bye), i * 1.7);
    }
    ray.end();
    floorPool.begin(); cardLight.begin(); floorDark.begin();
    if (dark > .002) {
      const bye = io(seg(t, END - 1700, END - 500)), gone = io(seg(t, MELT, MELT + 900));
      for (let i = 0; i < RP.length; i++) { // 光が地面に着いた所だけが明るくなる（強弱は光と同じ）
        const r = RP[i], thick = i < 2, g = io(seg(t, thick ? STRIKE - 450 + i * 300 : RAYS + (i - 2) * 250, thick ? STRIKE + 350 + i * 300 : RAYS + (i - 2) * 250 + 1000)), on = seg(g, .82, 1) * dark * flick(i * 5 + 30, time) * (1 - gone * .8) * (1 - bye), k = thick ? 2 : 1;
        if (on <= .004) continue;
        floorPool.put(r.x - .22 * k, r.y, .05, 1.5 * k, .74 * k, 0, [1., .64, .12], on * .46); // 斜めに差す光の当たりは、差す向きに長く伸びる
        floorPool.put(r.x - .02 * k, r.y, .056, .46 * k, .3 * k, 0, [1., .9, .6], on * .3);
        cardLight.put(r.x, r.y, .1, .85 * k, .55 * k, 0, [1., .76, .3], on * (thick ? .13 : .085));
      }
      const pl = io(seg(t, STRIKE - 450, STRIKE)) * (1 - io(seg(t, MELT + 100, MELT + 500))), gw = Math.pow(seg(t, STRIKE, MELT), 1.2);
      if (pl > .01) {
        floorPool.put(foeAt.x, foeAt.y, .08, 1.7 + gw * 1.2, 1.8 + gw * 1.2, 0, [1., .6, .08], pl * (.55 + .25 * gw));
        floorPool.put(foeAt.x, foeAt.y, .086, .8 + gw * .6, .9 + gw * .6, 0, [1., .94, .72], pl * (.6 + .3 * gw));
        cardLight.put(foeAt.x, foeAt.y, .14, 1.2 + gw * .8, 1.3 + gw * .8, 0, [1., .84, .45], pl * (.1 + .12 * gw));
      }
      for (let i = 0; i < 8; i++) floorDark.put(board.x + (((H(i + 730) + time * (.012 + H(i + 731) * .012)) % 1) - .5) * board.w * 1.3, board.y + (H(i + 732) - .5) * board.h * .9, .04, 1.3 + H(i + 733) * 1.1, .9 + H(i + 734) * .6, H(i + 735) * 3.14, [.002, .004, .022], dark * .55 * (1 - bye));
    }
    floorPool.end(); cardLight.end(); floorDark.end();
    flash(A.set(foeAt.x, foeAt.y, .6), .6 + out(seg(t, STRIKE, STRIKE + 700)) * 3.2, (t > STRIKE && t < STRIKE + 700) ? (1 - seg(t, STRIKE, STRIKE + 700)) * .2 : 0);
    st.render(shake);
  };

  const layout = (W_, H_, buf) => st.layout(W_, H_, buf);
  return {
    end: END, layout, draw, low: [bg.m, drift.mesh, ray.mesh, cFar.mesh, cSea.mesh, cMid.mesh, cOver.mesh, cSide.mesh, fog.mesh, fog2.mesh, floorPool.mesh, floorDark.mesh],
    arrive: (ctx.targets || []).map(() => ARRIVE),
    white: t => Math.max(.3 * Math.pow(seg(t, STRIKE, MELT - 150), 1.5), io(seg(t, MELT - 120, MELT + 90))) * (1 - io(seg(t, MELT + 380, MELT + 1700))), // 明転：徐々に白くなり、最後に一気に全画面白、白から戻る
    // 明転：相手の札を打つ光で画面が白くなり、白の中で札が消え、白から戻る
    light: t => 1 - .85 * io(seg(t, DARK, 900)) * (1 - io(seg(t, END - 1500, END - 300))),
    cues: { thin: Array.from({ length: 9 }, (_, i) => (RAYS + i * 250) / 1000), rise: RISE / 1000, turn: [(LOCK - 200) / 1000, (LOCK + 1300) / 1000], beam: (STRIKE - 450) / 1000, strike: STRIKE / 1000, melt: MELT / 1000, back: BACK / 1000, end: END / 1000 },
    warm: [300, 1200, 2300, 3300, 4300, 5700, 7500, 8300, 9500],
  };
}
