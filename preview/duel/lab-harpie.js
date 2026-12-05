// ハーピィの羽根帚（3D・手作り）。怪しい渦の中、一筋の光と薄緑の大きな羽がひらひら降り、金具を上に高速で回る。
// 相手の魔法・罠も回り出し、広がる波紋に触れた札からガラスのように割れて、破片が墓地へ。札1枚につき小さな羽が3枚舞う。
// 6素材：メイン背景＝渦／背景エフェクト＝光の粒／メインオブジェクト＝大きな羽／その横＝一筋の光と風の帯／サブ＝小さな羽／メインエフェクト＝波紋と割れる破壊
import { THREE , LIGHT } from './lab-3d.js';
import { seg, io, out, inn, lerp, SEEDS } from './lab-common.js';
import { fluffy, seaFloor } from './lab-harpie-soft.js?v=20261205142139';
import { begin, stage, tex, makeCard, CW, CH, cardBack, table, at3d, rectIn, FEATHER, V } from './lab-momo.js?v=20261204204445';

const FALL0 = 300, FALL1 = 3000, SPIN = 3150, CARD0 = 3900, RIP = 5500, RIP_V = 3.1, LEAVE = 7300, OFF = 7700, END = 8500;

/** 立体の羽：軸の管と、1本ずつ反った羽枝。根元（金具の側）が y=+len/2、先が下で少し流れる */
function plumeGeo(len, wid, n) {
  const pos = [], col = [];
  const c0 = new THREE.Color(0xf4fff8), c1 = new THREE.Color(0xa8ecc9), c2 = new THREE.Color(0x4fae9a), c = new THREE.Color();
  const spine = v => V(Math.sin(v * v * 2.2) * wid * .55 - wid * .12, len / 2 - v * len, Math.sin(v * Math.PI) * len * .05);
  const push = (p, k) => { pos.push(p.x, p.y, p.z); if (k < .45) c.copy(c0).lerp(c1, k / .45); else c.copy(c1).lerp(c2, (k - .45) / .55); col.push(c.r, c.g, c.b); };
  for (let i = 0; i < n; i++) {
    const [a, b, d] = SEEDS[i % 400], v = .08 + .92 * i / n, side = i % 2 ? 1 : -1;
    const w = wid * (Math.sin(Math.min(1, v * .9 + .06) * Math.PI) ** .6) * (side > 0 ? 1.12 : .82) * (.82 + a * .3);
    const root = spine(v), reach = len * (.12 + b * .06) * (1 - v * .35), STEP = 5;
    let prev = null;
    for (let k = 0; k <= STEP; k++) {
      const s = k / STEP, p = V(root.x + side * w * Math.sin(s * 1.35), root.y - reach * s * s - s * len * .02, root.z + s * s * wid * (.55 + d * .25) - .01);
      const half = len * .011 * (1 - s * .85), pair = [V(p.x, p.y + half, p.z), V(p.x, p.y - half, p.z)], tone = s * .8 + v * .2;
      if (prev) { push(prev.pair[0], prev.tone); push(prev.pair[1], prev.tone); push(pair[0], tone); push(pair[0], tone); push(prev.pair[1], prev.tone); push(pair[1], tone); }
      prev = { pair, tone };
    }
  }
  const g = new THREE.BufferGeometry();
  // 厚み：少し奥に、ひと回り小さく濃い層をもう1枚重ねる
  for (let i = 0, N = pos.length; i < N; i += 3) { pos.push(pos[i] * .9, pos[i + 1] - len * .012, pos[i + 2] - len * .028); col.push(col[i] * .42, col[i + 1] * .55, col[i + 2] * .52); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  g.userData.spine = new THREE.CatmullRomCurve3(Array.from({ length: 20 }, (_, i) => spine(i / 19 * .96)));
  return g;
}
const plumeMat = () => new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .55, metalness: .1, emissive: 0x2f7a5c, emissiveIntensity: .32, transparent: true });

/** 大きな羽：羽枝と軸、先に金の金具（輪・口金・飾り玉） */
function bigFeather(soft) {
  const g = new THREE.Group(), len = 3.3, wid = .78;
  const geo = plumeGeo(len, wid, LIGHT ? 130 : 210), mat = plumeMat();
  const quillMat = new THREE.MeshStandardMaterial({ color: 0xfffbe8, emissive: 0x58684c, roughness: .35, metalness: .3, transparent: true });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc64a, metalness: 1, roughness: .22, emissive: 0x4a2c00, transparent: true });
  const down = soft ? fluffy(len, wid * 1.06, false, true) : null;
  g.add(down || new THREE.Mesh(geo, mat), new THREE.Mesh(new THREE.TubeGeometry(geo.userData.spine, 60, soft ? .022 : .038, 9), quillMat));
  const top = geo.userData.spine.getPoint(0);
  const add = (geometry, y, x = 0) => { const m = new THREE.Mesh(geometry, gold); m.position.set(top.x + x, top.y + y, 0); g.add(m); return m; };
  add(new THREE.CylinderGeometry(.062, .1, .26, 20), .08);
  for (const [y, r] of [[-.05, .1], [.09, .085], [.21, .066]]) add(new THREE.TorusGeometry(r, .022, 10, 32), y).rotation.x = Math.PI / 2;
  add(new THREE.SphereGeometry(.07, 18, 14), .27);
  add(new THREE.TorusGeometry(.19, .042, 14, 44), .5);
  add(new THREE.TorusGeometry(.1, .024, 10, 32), .46, .06).rotation.y = .9;
  const mats = [mat, quillMat, gold];
  g.opacity = a => { for (const m of mats) m.opacity = a; g.visible = a > 0; };
  return { g, geo, down };
}

/** 盤に敷く立体の渦：渦の腕がうねって盛り上がり、中心は沈み、山が斜め上の光で谷に影を落とす。ふちは盤の高さに戻して端まで敷く */
const floorVertex = f => `varying vec2 p; varying vec3 col; varying float far; uniform float time; uniform vec2 center;
  float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
  float high(vec2 q){ float r = length(q), a = atan(q.y, q.x + .0001);
    float n = noise(q * 1.1 + vec2(time * .2, -time * .15)) - .5;
    float arm = sin(a * 3. + r * 3.4 - time * 2.2 + n * 2.5);
    float fine = noise(vec2(a * 5. + r * 4. - time, r * 5.5 - time * .6)) * .6 + noise(q * 3.3 + time * .3) * .4 - .5;
    return arm * .24 * smoothstep(.1, 1.1, r) + n * .36 + fine * .2 * smoothstep(.2, 1., r) - .75 * exp(-r * r * .7); }
  void main(){ p = position.xy; vec2 q = p - center; float r = length(q), h = high(q); far = r;
    vec2 g = vec2(high(q + vec2(.08, 0.)) - h, high(q + vec2(0., .08)) - h) / .08;
    vec3 nr = normalize(vec3(-g, 1.)), L = normalize(vec3(-.55, .6, .55));
    float shade = 0.; for (int i = 1; i <= 4; i++) { float d = float(i) * .17; shade = max(shade, high(q + L.xy * d) - h - d * .55); }
    float lit = (.25 + 1.35 * max(0., dot(nr, L))) * (1. - clamp(shade * 4., 0., .75));
    float t = clamp(h * 1.5 + .5, 0., 1.);
    col = mix(vec3(.014, .0, .016), vec3(.12, .002, .058), smoothstep(.1, .42, t));
    col = mix(col, vec3(.38, .006, .058), smoothstep(.42, .72, t));
    col = mix(col, vec3(.58, .045, .22), smoothstep(.72, .95, t));
    col = col * lit * .88 + vec3(.35, .12, .22) * pow(max(0., dot(nr, normalize(L + vec3(0., -.5, .8)))), 24.) * (1. - clamp(shade * 4., 0., 1.));
    float edge = smoothstep(0., .55, min(${(f.w / 2).toFixed(3)} - abs(p.x), ${(f.h / 2).toFixed(3)} - abs(p.y)));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, h * edge, 1.); }`;

/** 怪しい背景：赤紫と黒がうねる渦。中心ほど奥へ沈み、うねりの山と谷に陰が付く */
function vortex(scene, floor) {
  const u = { time: { value: 0 }, alpha: { value: 0 }, open: { value: 0 }, center: { value: new THREE.Vector2() } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(floor ? floor.w : 14, floor ? floor.h : 18, LIGHT ? 70 : 110, LIGHT ? 90 : 140), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: !!floor, depthTest: !!floor,
    vertexShader: floor ? floorVertex(floor) : `varying vec2 p; varying vec3 col; varying float far; uniform float time; uniform vec2 center;
      float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
      float wave(vec2 q){ float r = length(q), a = r * .75 - time * .35, c = cos(a), s = sin(a); vec2 w = mat2(c, s, -s, c) * q;
        w += vec2(noise(w * .9 + time * .12), noise(w * .9 - time * .1)) * 1.5;
        return noise(w * .8) * .65 + noise(w * 1.9 + time * .15) * .35; }
      void main(){ p = position.xy; vec2 q = p - center; float h = wave(q), r = length(q);
        far = r; float lit = clamp(1. + (wave(q + vec2(.18, 0.)) - wave(q + vec2(0., .18))) * 5., .25, 2.);
        col = mix(vec3(.012, .0, .014), vec3(.11, .002, .055), smoothstep(.3, .56, h));
        col = mix(col, vec3(.36, .006, .055), smoothstep(.56, .74, h));
        col = mix(col, vec3(.55, .035, .2), smoothstep(.73, .86, h));
        col *= lit * mix(.35, 1., smoothstep(.2, 2.2, r));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, -(1. - h) * 2.4 - 2.2 * exp(-r * r * .35), 1.); }`,
    fragmentShader: `varying vec2 p; varying vec3 col; varying float far; uniform float alpha, open;
      void main(){ ${floor ? 'float feather = 1.;' : FEATHER} float rim = exp(-pow((far - open) * 3., 2.)) * step(open, 8.8); gl_FragColor = vec4(col + vec3(.9, .15, .4) * rim, alpha * feather * (1. - smoothstep(open - .6, open + .1, far))); }` }));
  m.position.z = .02; m.renderOrder = -3; scene.add(m);
  const set = (alpha, time, x, y, open) => { m.visible = alpha > 0; u.open.value = open; u.alpha.value = alpha; u.time.value = time; u.center.value.set(x, y); };
  set.mesh = m;
  return set;
}

/** 上から差す一筋の光（ふちが薄れる光の筒を二重に） */
function beam(scene) {
  const u = { alpha: { value: 0 }, time: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 v; varying vec3 n, e; void main(){ v = uv; vec4 mv = modelViewMatrix * vec4(position,1.); n = normalize(normalMatrix * normal); e = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec2 v; varying vec3 n, e; uniform float alpha, time; void main(){ float f = pow(abs(dot(normalize(n), normalize(e))), 2.6); float ray = .75 + .25 * sin(v.x * 44. + time * 1.7) * sin(v.x * 19. - time); gl_FragColor = vec4(vec3(.78,1.,.9), alpha * f * ray * smoothstep(0., .22, v.y) * smoothstep(1., .7, v.y)); }' });
  const g = new THREE.Group();
  for (const [top, bottom, k] of [[.22, .95, 1], [.07, .34, 1]]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(top * k, bottom * k, 11, 40, 1, true), mat); m.renderOrder = 2; g.add(m); }
  scene.add(g);
  return (alpha, time, x, y, z, stand) => { g.visible = alpha > 0; u.alpha.value = alpha * .19; u.time.value = time; if (stand) { g.position.set(x, y, 5.4); g.rotation.x = Math.PI / 2; } else { g.position.set(x, y + 2.4, z - .5); g.rotation.x = .1; } };
}

/** 後光：輪の形に光る面と、放射状の細い光。主役の羽の後ろに描く */
function haloSprite(scene) {
  const make = draw => { const c = document.createElement('canvas'); c.width = c.height = 256; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending })); };
  const ring = make(x => { const g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(60,255,170,.10)'); g.addColorStop(.34, 'rgba(90,255,190,.34)'); g.addColorStop(.52, 'rgba(255,224,140,.55)'); g.addColorStop(.7, 'rgba(255,200,110,.14)'); g.addColorStop(1, 'rgba(255,200,110,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); });
  const beams = make(x => { x.translate(128, 128); for (let i = 0; i < 28; i++) { x.rotate(Math.PI / 14); const len = i % 2 ? 126 : 92, g = x.createLinearGradient(36, 0, len, 0); g.addColorStop(0, 'rgba(255,236,170,.75)'); g.addColorStop(1, 'rgba(255,236,170,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(36, -2.6); x.lineTo(len, -.4); x.lineTo(len, .4); x.lineTo(36, 2.6); x.fill(); } });
  for (const [s, order] of [[beams, 3.05], [ring, 3.1]]) { s.renderOrder = order; scene.add(s); }
  return (a, time, x, y, z) => {
    ring.visible = beams.visible = a > .01;
    const beat = 1 + Math.sin(time * 3.2) * .05;
    ring.position.set(x, y, z); ring.scale.set(2.5 * beat, 3.5 * beat, 1); ring.material.opacity = a * .9;
    beams.position.set(x, y, z); beams.scale.set(3.9, 4.6, 1); beams.material.opacity = a * .6; beams.material.rotation = time * .35;
  };
}

/** 空が開ける光の筋：高い所から盤へ斜めに差す光の筒 */
function skyRays(scene) {
  const list = [[-2.2, 1.4, -.28, .55], [-.8, -2, -.14, .8], [.4, 2.4, .08, .5], [1.5, -.6, .2, .7], [2.5, 1.8, .34, .45]].map(([x, y, lean, wide]) => {
    const mat = new THREE.ShaderMaterial({ uniforms: { alpha: { value: 0 } }, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 v; varying vec3 n, e; void main(){ v = uv; vec4 mv = modelViewMatrix * vec4(position,1.); n = normalize(normalMatrix * normal); e = -mv.xyz; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'varying vec2 v; varying vec3 n, e; uniform float alpha; void main(){ float f = pow(abs(dot(normalize(n), normalize(e))), 2.4); gl_FragColor = vec4(1., .97, .82, alpha * f * smoothstep(0., .25, v.y) * smoothstep(1., .55, v.y)); }' });
    const m = new THREE.Mesh(new THREE.CylinderGeometry(wide * .35, wide, 10, 24, 1, true), mat); m.renderOrder = 4; m.rotation.set(Math.PI / 2, 0, 0); scene.add(m);
    return { m, mat, x, y, lean };
  });
  return (alpha, time, cx, cy) => list.forEach((r, i) => { r.m.visible = alpha > .01; r.mat.uniforms.alpha.value = alpha * (.3 + .08 * Math.sin(time * 3 + i * 2)); r.m.position.set(cx + r.x, cy + r.y, 4.2); r.m.rotation.set(Math.PI / 2, 0, r.lean); });
}

/** 回る羽の横を巻く風の帯：太さのあるらせんの管を3本 */
function ribbons(scene, tube = .028) {
  const mat = new THREE.MeshBasicMaterial({ color: 0x8affd0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true });
  const list = [0, 1, 2].map(i => {
    const pts = Array.from({ length: 70 }, (_, k) => { const v = k / 69, a = v * Math.PI * 3.2 + i * 2.1, rad = .55 + Math.sin(v * Math.PI) * .5 + i * .08; return V(Math.cos(a) * rad, -1.9 + v * 3.6, Math.sin(a) * rad); });
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 140, tube, 6), uv = geo.attributes.uv, col = new Float32Array(uv.count * 3);
    for (let k = 0; k < uv.count; k++) col.fill(Math.sin(uv.getX(k) * Math.PI) ** 3, k * 3, k * 3 + 3);
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.Mesh(geo, mat); m.renderOrder = 3; scene.add(m); return m;
  });
  return (alpha, clock, x, y, z) => { mat.opacity = alpha * .6; list.forEach((m, i) => { m.visible = alpha > 0; m.position.set(x, y, z); m.rotation.y = -clock * (7 + i * 1.3); }); };
}

/** 波紋：太さのある輪が広がる（半径だけ大きくなって、太さは保つ） */
function ripple(scene) {
  const u = { R: { value: 0 }, w: { value: .1 }, alpha: { value: 0 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 128, 12), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'uniform float R, w; varying float k; void main(){ float a = uv.x * 6.2831853, b = uv.y * 6.2831853; k = sin(b); float r = R + cos(b) * w; gl_Position = projectionMatrix * modelViewMatrix * vec4(cos(a) * r, sin(a) * r, sin(b) * w, 1.); }',
    fragmentShader: 'uniform float alpha; varying float k; void main(){ float f = pow(max(k, 0.), 3.); gl_FragColor = vec4(mix(vec3(.2,.8,.58), vec3(1.05,1.25,1.15), f), alpha * (.1 + .7 * f)); }' }));
  m.frustumCulled = false; m.renderOrder = 3; scene.add(m);
  return (x, y, z, R, w, alpha) => { m.visible = alpha > 0 && R > 0; m.position.set(x, y, z); u.R.value = R; u.w.value = w; u.alpha.value = alpha; };
}

/** 札の絵が付いたガラスの破片。割れて手前へ飛び（p）、そのあと墓地へ吸い込まれる（q） */
function shatterMesh(scene, map, w, h, seed) {
  const NX = 3, NY = LIGHT ? 4 : 5, pts = [];
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
    const [a, b] = SEEDS[(seed + j * (NX + 1) + i) % 400];
    pts.push([(i + (i && i < NX ? (a - .5) * .8 : 0)) / NX, (j + (j && j < NY ? (b - .5) * .8 : 0)) / NY]);
  }
  const pos = [], uv = [], mid = [], rnd = [], bary = [], nor = [], TH = .035;
  let n = 0;
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const at = (x, y) => pts[y * (NX + 1) + x], q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
    for (const tri of (i + j) % 2 ? [[q[0], q[1], q[2]], [q[0], q[2], q[3]]] : [[q[0], q[1], q[3]], [q[1], q[2], q[3]]]) {
      const m = [0, 1].map(k => (tri[0][k] + tri[1][k] + tri[2][k]) / 3), r = SEEDS[(seed + n++ * 3 + 17) % 400];
      const put = (p, z, nx, ny, nz, bc) => { pos.push((p[0] - m[0]) * w, (p[1] - m[1]) * h, z); uv.push(p[0], p[1]); mid.push((m[0] - .5) * w, (m[1] - .5) * h, 0); rnd.push(...r); nor.push(nx, ny, nz); bary.push(...bc); };
      const BC = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
      tri.forEach((p, k) => put(p, TH, 0, 0, 1, BC[k]));
      tri.forEach((p, k) => put(p, -TH, 0, 0, -1, BC[k]));
      for (let k = 0; k < 3; k++) { // 割れ口の側面（ガラスの厚み）
        const a = tri[k], b = tri[(k + 1) % 3], dx = (b[0] - a[0]) * w, dy = (b[1] - a[1]) * h, L = Math.hypot(dx, dy) || 1, side = [9, 9, 9];
        for (const [p, z] of [[a, TH], [a, -TH], [b, TH], [b, TH], [a, -TH], [b, -TH]]) put(p, z, dy / L, -dx / L, 0, side);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, data, size] of [['position', pos, 3], ['uv', uv, 2], ['mid', mid, 3], ['rnd', rnd, 4], ['bary', bary, 3], ['nrm', nor, 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
  const u = { map: { value: map }, gone: { value: 0 }, p: { value: 0 }, q: { value: 0 }, gy: { value: new THREE.Vector3() } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 mid, bary, nrm; attribute vec4 rnd; uniform float p, q; uniform vec3 gy; varying vec2 v; varying vec3 b; varying float shine, fade, lit, side;
      mat3 turn(vec3 a, float t){ float s = sin(t), c = cos(t), o = 1. - c; return mat3(o*a.x*a.x+c, o*a.x*a.y+a.z*s, o*a.z*a.x-a.y*s, o*a.x*a.y-a.z*s, o*a.y*a.y+c, o*a.y*a.z+a.x*s, o*a.z*a.x+a.y*s, o*a.y*a.z-a.x*s, o*a.z*a.z+c); }
      void main(){ v = uv; b = bary;
        float e = 1. - pow(1. - clamp(p, 0., 1.), 3.);
        float k = clamp(q * 1.6 - rnd.w * .6, 0., 1.); k = k * k * (3. - 2. * k);
        vec3 axis = normalize(rnd.xyz - .5 + vec3(.01));
        mat3 R = turn(axis, (e * 5. + p * 1.5) * (rnd.z + .4) * (1. - k));
        vec3 away = vec3(normalize(mid.xy + (rnd.xy - .5) * .3 + vec2(.001)) * (.25 + rnd.x * 1.1), (rnd.w > .8 ? 3.2 : .3) + rnd.y * 1.6);
        vec3 c = mid + away * e + vec3(0., -.35 * p * p, 0.);
        vec3 local = R * position * (1. - .65 * k);
        vec4 world = modelMatrix * vec4(c + local, 1.);
        vec3 center = (modelMatrix * vec4(c, 1.)).xyz;
        vec3 target = gy + vec3((rnd.x - .5) * .25, (rnd.y - .5) * .35, 0.);
        vec3 path = mix(center, target, k) + vec3(0., 0., sin(k * 3.14159) * (1. + rnd.z));
        world.xyz += path - center;
        vec3 n = R * nrm, L = normalize(vec3(-.4, .6, 1.));
        side = step(abs(nrm.z), .5);
        lit = .45 + .75 * abs(dot(n, L));
        shine = pow(abs(dot(n, L)), 18.) * step(.001, p);
        #ifdef SHADOW
        world.xy -= max(world.z, 0.) * L.xy / L.z; world.z = .015;
        #endif
        fade = 1. - smoothstep(.9, 1., k);
        gl_Position = projectionMatrix * viewMatrix * world; }`,
    fragmentShader: `uniform sampler2D map; uniform float p, gone; varying vec2 v; varying vec3 b; varying float shine, fade, lit, side;
      void main(){ vec4 c = texture2D(map, v); float edge = 1. - smoothstep(.0, .045, min(b.x, min(b.y, b.z)));
        vec3 col = mix(c.rgb * 1.15, vec3(.7, 1., .92), .08) + vec3(.55, .95, .85) * edge * step(.001, p) + vec3(1.8) * shine + vec3(.8) * max(0., 1. - p * 6.) * step(.001, p);
        col = mix(col * lit, vec3(.25, .62, .55) * lit + vec3(1.) * shine, side);
        #ifdef SHADOW
        gl_FragColor = vec4(0., 0., 0., .3 * c.a * fade * (1. - gone));
        #else
        gl_FragColor = vec4(col, c.a * fade * (1. - gone));
        #endif
      }` }));
  m.frustumCulled = false; m.renderOrder = 2; m.visible = false; scene.add(m);
  // 影：同じ形と動きを、光の向きに盤へ落とす（子にして一緒に出し入れする）
  const sm = m.material.clone(); sm.uniforms = u; sm.defines = { SHADOW: '' }; sm.depthWrite = false;
  const sh = new THREE.Mesh(g, sm); sh.frustumCulled = false; sh.renderOrder = -1; m.add(sh);
  return { m, u };
}

import { motes3d, halo3d, labelled } from './lab-harpie-solid.js?v=20261205223933';

// ctx.stand：卓ごと傾けて見る時。羽・光・風を盤の上に立て（高さ＝盤の法線）、背景は床にする
export function build(ctx) {
  const stand = !!ctx.stand, HOVER = stand ? (ctx.chain ? 3.2 : 2.15) : 2.35; // chain：中央の札が隠れないように、大きな羽を高く舞わせる
  // 傾く見せ方：ふわふわとゆっくり舞い（LAND で着水）→ ひと呼吸 → 起き上がって激しく回る。回り始めから後の長さは同じ（D だけ後ろへ）
  const D = stand ? 1100 : 0, LAND = 3100, SIZE = stand ? .65 : 1, WATER = .2;
  const spinAt = SPIN + D, cardAt = CARD0 + D, ripAt = RIP + D, leaveAt = LEAVE + D, offAt = OFF + D, endAt = END + D;
  // 傾く見せ方では、傾き始めと同時に背景・光が立ち上がり、羽も降り始める（降りた後の時間は同じ）
  const F0 = stand ? -450 : FALL0, FADE = stand ? 220 : 400, DIM = stand ? 450 : 700, OPEN = stand ? 700 : 1100, L0 = stand ? 0 : 150, L1 = stand ? 450 : 900;
  begin(ctx);
  const st = stage(ctx), { scene, camera } = st;
  // 傾けて見る時の背景は、プレイマット（盤）の端までちょうど敷く
  let floor = stand && ctx.host?.fx3dBoard ? at3d(ctx.host.fx3dBoard().board) : null;
  // ctx.wide：盤の外（画面の端の先）まで演出の空間にする見比べ用（lab-room）
  if (floor && ctx.wide) floor = { ...floor, w: floor.w * 2.4, h: floor.h * 4.2, inner: { w: floor.w, h: floor.h } };
  const sea = floor ? seaFloor(scene, floor) : null, bg = sea || vortex(scene, floor), light = beam(scene), waves = [ripple(scene), ripple(scene), ripple(scene)];
  const back = tex(cardBack());

  // 壊す札：卓で使った時は、画面にまだ残っている相手の魔法・罠のうち、状態では墓地へ行った物（本物の場所・枚数・表裏）。見本では伏せ3枚
  const real = [];
  if (table) {
    const S = table.__duel.state, root = table.document.getElementById('duel-host').shadowRoot;
    // 使った側＝羽根帚を発動した札の持ち主。壊すのはその相手の魔法・罠とフィールド魔法（自分の札は残る）
    const used = Object.values(S.cards).filter(c => c.code === '4678'), caster = (used.find(c => c.zone === 'szone') || used.find(c => c.zone === 'gy'))?.controller ?? 0;
    for (const e of root.querySelectorAll('#board [data-zone] [data-uid]')) {
      const [p, kind] = e.closest('[data-zone]').dataset.zone.split(':'), card = S.cards[Number(e.dataset.uid)];
      if (p !== String(1 - caster) || (kind !== 'st' && kind !== 'fz') || !card || card.zone === 'szone' || card.zone === 'fzone') continue;
      const at = at3d(e.getBoundingClientRect()); if (!at) continue;
      const face = e.classList.contains('back') ? (ctx.chain ? tex(labelled(cardBack(), e)) : null) : tex(table.fx3dCard(card.code));
      const gy = at3d(rectIn(`[data-pile="${card.owner ?? 1}:gy"]`));
      real.push({ x: at.x, y: at.y, w: at.w, face, gy });
    }
  }
  // 実際の卓では、壊れた札が無ければ何も割らない（見本の札を出さない）
  const spots = real.length || table ? real : [-1.25, 0, 1.25].map(x => ({ x, y: 2.1, w: CW, face: null, gy: null }));

  const targets = spots.map((s, i) => {
    const map = s.face || back, k = s.w / CW;
    const card = makeCard(map, back); card.position.set(s.x, s.y, .08); card.scale.setScalar(k); scene.add(card);
    const glass = shatterMesh(scene, map, CW, CH, 40 + i * 71); glass.m.scale.setScalar(k);
    const gy = s.gy || { x: -2.5, y: 3.1 }; glass.u.gy.value.set(gy.x, gy.y, .1);
    return { s, k, card, glass, hit: ripAt };
  });

  const big = bigFeather(stand), holder = new THREE.Group(); scene.add(holder); holder.add(big.g);
  if (stand) holder.rotation.x = Math.PI / 2;
  const ghostGeo = big.geo;
  const ghosts = [1, 2, 3].map(i => { const m = new THREE.Mesh(ghostGeo, new THREE.MeshBasicMaterial({ color: 0x63d8a8, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); holder.add(m); return { m, i }; });
  const smallGeo = plumeGeo(.62, .15, LIGHT ? 40 : 60);
  const smalls = targets.flatMap((tg, i) => [0, 1, 2].map(k => { const n = i * 3 + k; const m = stand ? fluffy(.78, .23) : new THREE.Mesh(smallGeo, plumeMat()); scene.add(m); return { m, tg, k, n, s: SEEDS[(250 + i * 7 + k) % 400] }; }));
  // ctx.chain：波紋に近い順に1枚ずつ割る（lab-45）。枚数が多い時は間を詰めて、全部で 0.75 秒までに収める
  const STEP = targets.length > 1 ? Math.min(150, 750 / (targets.length - 1)) : 0;
  const breaks = ctx.chain && targets.length ? targets.map((_, i) => ripAt + i * STEP) : null;
  const rays = stand ? skyRays(scene) : null, halo = stand ? (ctx.chain ? halo3d(scene) : haloSprite(scene)) : null;
  const dots = n => ctx.chain ? motes3d(scene, n) : st.particles(n);
  const motes = dots(stand ? (LIGHT ? 1700 : 2400) : LIGHT ? 220 : 420), air = dots(LIGHT ? 90 : 170);
  // 発動した羽根帚の札（ctx.cast）：手札から出て魔法・罠の場所に置かれ、終わりに自分の墓地へ向かう
  const cast = ctx.cast ? makeCard(tex(ctx.cast.face), back) : null; if (cast) scene.add(cast);
  const windRoot = new THREE.Group(); scene.add(windRoot); if (stand) windRoot.rotation.x = Math.PI / 2;
  const winds = ribbons(windRoot);
  // 傾ける見せ方：羽を中心に、外側にもう一段の太い風の渦
  const outerRoot = new THREE.Group(); scene.add(outerRoot); outerRoot.rotation.x = Math.PI / 2;
  const outer = stand ? ribbons(outerRoot, .05) : null;
  const giantRoot = new THREE.Group(); scene.add(giantRoot); giantRoot.rotation.x = Math.PI / 2;
  const giant = stand ? ribbons(giantRoot, .022) : null;
  if (!stand) giantRoot.visible = false;
  if (!stand) outerRoot.visible = false;

  let cx = 0, cy = 0;
  const FZ = 2; // 大きな羽が舞う高さ
  const draw = t => {
    const clock = t / 1000;
    const dim = io(seg(t, 0, DIM)) * (1 - io(stand ? seg(t, endAt - 600, endAt) : seg(t, leaveAt - 200, offAt + 500)));
    // 着水の波紋から荒れ始め、そのまま渦を巻いて禍々しくなる
    const storm = stand ? io(seg(t, LAND + 150, spinAt + 700)) : 0, murk = stand ? io(seg(t, spinAt - 350, spinAt + 1250)) : 1;
    if (sea) sea(dim * .94, clock, cx, cy, (t - LAND) / 1000, storm * (1 - murk * .4), murk, io(seg(t, ripAt + 1150, ripAt + 1850)));
    else bg(dim * .92, clock * 1.6, cx, cy, out(seg(t, 0, OPEN)) * 9);
    motes.begin(); air.begin();
    for (let i = 0; i < (LIGHT ? 90 : 170); i++) {
      const [a, b, c, d] = SEEDS[i], ang = a * 6.283 + clock * (.15 + c * .35), r = .3 + b * 3.6;
      const px = cx + Math.cos(ang) * r, py = cy + Math.sin(ang) * r * 1.35;
      air.put(floor ? Math.max(-floor.w / 2, Math.min(floor.w / 2, px)) : px, floor ? Math.max(-floor.h / 2, Math.min(floor.h / 2, py)) : py, stand ? .05 + d * d * 1.5 : -.6 + d * 2.4, .025 + c * c * .07, murk < .5 ? (i % 3 ? [.8, 1.7, 1.6] : [1.8, 2, 1.9]) : i % 3 ? [1.8, .75, 1.1] : [2, 1.8, 1.5], dim * (.35 + .65 * Math.abs(Math.sin(clock * (1 + d * 2) + i))));
    }
    air.end();

    // 大きな羽：左右に揺れながら降りる → まっすぐ立つ → 金具を上に高速で回る → 上へ抜けて消える
    const fall = seg(t, F0, FALL1), calm = 1 - io(seg(t, FALL0 + 1500, FALL1)), sway = Math.sin(fall * Math.PI * 4.2);
    // 舞い：左右に大きくゆらゆら（振り子のように端で少し浮く）→ 端から横へスッと滑って着水 → 回り始めの前後で起き上がる
    // 左上から右端へ滑る（TURN で折り返し）→ 中心へ向かって左へ戻りながら、緩やかに着水
    const TURN = 1400, S0 = -350;
    const u1 = seg(t, S0, TURN), u2 = seg(t, TURN, LAND), arc = Math.sin(Math.PI * (t < TURN ? u1 : u2)) ** 2;
    const pathX = at => (at < TURN ? lerp(-2.1, 1.85, io(seg(at, S0, TURN))) : lerp(1.85, 0, io(seg(at, TURN, LAND))));
    const sideX = pathX(t), soft = 1 - io(seg(t, LAND - 700, LAND));
    const bankIn = Math.max(-1, Math.min(1, (pathX(t + 60) - pathX(t - 60)) * 3.2)), rise = io(seg(t, spinAt - 650, spinAt + 550));
    // 最後：主役の羽は飛び去らず、光になって消える
    const melt = stand ? io(seg(t, offAt - 500, offAt + 550)) : 0, dawn = stand ? io(seg(t, ripAt + 1150, ripAt + 1850)) : 0;
    const spin = Math.max(0, t - spinAt) / 1000, ramp = io(seg(t, spinAt, spinAt + 1200)), up = stand ? 0 : inn(seg(t, leaveAt, offAt + 500));
    // 傾ける見せ方は最高速度を約1.75倍に
    const angle = stand ? (spin < 1.2 ? 15.8 * spin * spin : 22.75 + 38 * (spin - 1.2)) : spin < 1.2 ? 9 * spin * spin : 12.96 + 21.6 * (spin - 1.2);
    const fx = cx + sway * 1.25 * calm, fy = cy + (1 - (fall * .7 + out(fall) * .3)) * 5.6 + Math.abs(sway) * .28 * calm + up * 6;
    if (stand) {
      const bob = Math.sin(clock * (2.1 + storm * 5)) * (.035 + storm * .12) * (1 - rise); // 水面でゆらゆら（荒れると大きく）
      // 振り子の弧を2回：1回ごとに加速して沈み、減速して少し浮いて止まる
      const high = (t < TURN ? lerp(5.5, 3.3, io(u1)) - arc * .85 : lerp(3.3, WATER, io(u2)) - arc * .45) + bob * seg(t, LAND - 400, LAND);
      holder.position.set(cx + sideX, cy + arc * (t < TURN ? .45 : -.3), lerp(high, HOVER, rise) + up * 7);
      // 舞う間は進む向きへ傾き、着水で水面に寝る → 起き上がって金具が上
      holder.rotation.set((Math.PI / 2) * lerp((.2 + .14 * arc) * soft + .02, 1, rise), (bankIn * .7 + Math.sin(clock * 5.5) * .1 * storm) * (1 - rise), 0);
      big.g.rotation.set(0, angle + .3 * (1 - rise), (-sideX * .24 * soft + .75) * (1 - rise));
      big.g.scale.set(SIZE, SIZE * (1 + up * .5), SIZE);
    } else {
      big.g.position.set(fx, fy, FZ + Math.cos(fall * 9) * .6 * calm);
      big.g.rotation.set(Math.sin(fall * 11) * .55 * calm, angle + Math.sin(fall * 6.5) * .9 * calm, Math.cos(fall * Math.PI * 4.2) * .95 * calm);
      big.g.scale.set(1, 1 + up * .5, 1);
    }
    // 着水のしぶき（ほんの少し、静かに）
    if (stand && t > LAND && t < LAND + 900) { const e = (t - LAND) / 900; for (let n = 0; n < 24; n++) { const [p, q] = SEEDS[60 + n], ang = p * 6.283, d = .25 + out(e) * (.4 + q * .8); motes.put(cx + Math.cos(ang) * d, cy + Math.sin(ang) * d, WATER + Math.sin(e * Math.PI) * q * .45, .035 + q * .04, [1.3, 2, 1.9], (1 - e) * .8); } }
    const shown = io(seg(t, Math.max(0, F0), Math.max(0, F0) + FADE)) * (stand ? 1 - melt : 1 - seg(t, offAt, endAt - 200));
    big.g.opacity(shown);
    // 降りる間は毛先をほとんど揺らさない（震えて見えないように）
    const holy = stand ? io(seg(t, spinAt - 500, spinAt + 500)) * (1 - melt) : 0;
    if (big.down) big.down.userData.set(clock, .04 + .75 * storm * (1 - ramp) + .35 * ramp, shown, ramp, holy);
    for (const g of ghosts) {
      g.m.position.copy(big.g.position); g.m.rotation.set(0, angle - g.i * .42, 0); g.m.scale.copy(big.g.scale);
      g.m.material.opacity = .2 * ramp * shown * (1 - g.i * .25); g.m.visible = !stand && g.m.material.opacity > .002;
    }
    // 回る羽のまわりの風：らせんに上る光の筋
    const wind = ramp * (1 - seg(t, leaveAt, offAt));
    // 荒れ始めると風が起こる：水面すれすれを巻く光の筋
    if (stand) { const gust = storm * (1 - seg(t, leaveAt - 600, leaveAt)); for (let i = 0; i < (LIGHT ? 90 : 160); i++) { const [a, b, c] = SEEDS[40 + i % 160], ang = a * 6.283 + clock * (2.2 + c * 3), rad = .5 + b * 2.4; for (let k = 0; k < 3; k++) motes.put(cx + Math.cos(ang - k * .09) * rad, cy + Math.sin(ang - k * .09) * rad * 1.2, .15 + c * c * 1.5 + Math.sin(ang * 2) * .1, .05 - k * .011, [1.1, 1.7, 1.6], gust * (.5 - k * .13)); } }
    if (stand) { const w = Math.max(wind, storm * .55 * (1 - ramp)); windRoot.position.set(cx, cy, lerp(.7, HOVER, ramp)); windRoot.scale.set(lerp(1.7, .66, ramp), lerp(.35, .72, ramp), lerp(1.7, .66, ramp)); winds(w, clock * 1.9, 0, 0, 0);
      // 強い風：外側の渦は逆向きにねじれて広がり、床すれすれを風が吹き出し、長い筋が羽へ巻き上がる
      const gale = ramp * (1 - seg(t, leaveAt, offAt));
      outerRoot.position.set(cx, cy, HOVER * .8); outerRoot.scale.set(1.75 + Math.sin(clock * 9) * .08, .86, 1.75 + Math.cos(clock * 8) * .08);
      outer(gale * .85, clock * 2.3 + 2, 0, 0, 0);
      // 盤の全体を巻き込む大きな渦
      giantRoot.position.set(cx, cy, .9); giantRoot.scale.set(3.4 + Math.sin(clock * 6) * .15, .55, 3.4 + Math.cos(clock * 5) * .15);
      giant(gale * .55, clock * 1.7 + 4, 0, 0, 0);
      if (gale > 0) {
        // 高く巻き上がる筋
        for (let i = 0; i < 56; i++) { const [a, b, c] = SEEDS[(i * 11 + 33) % 400], u = (b + clock * (1.1 + c)) % 1, rad = .5 + u * u * 1.9, ang = a * 6.283 + clock * (8 + c * 3) + u * 6; for (let j = 0; j < 6; j++) { const v = Math.max(0, u - j * .025); motes.put(cx + Math.cos(ang - j * .1) * rad, cy + Math.sin(ang - j * .1) * rad, .2 + v * 5.6, .1 - j * .013, [1.5, 2.3, 2], gale * Math.sin(u * Math.PI) * (.8 - j * .12)); } }
        // 水しぶき：床から斜め上へ吹き上がって落ちる
        for (let i = 0; i < (LIGHT ? 220 : 320); i++) { const [a, b, c, d] = SEEDS[(i * 7 + 51) % 400], u = (d + clock * (1.1 + b * .8) + (i % 5) * .13) % 1, ang = a * 6.283 + clock * 1.8 + u * 1.2, rad = .7 + c * 2.3 + u * (.6 + b); motes.put(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad * 1.2, .08 + Math.sin(u * Math.PI) * (.35 + b * 1.7), .035 + c * .07, i % 3 ? [1.5, 2, 2.2] : [2.3, 2.5, 2.5], gale * (1 - u * u) * .9); }
        // 床を押し広げる風の輪
        for (let k = 0; k < 3; k++) { const u = (clock * 1.25 + k / 3) % 1, R = .4 + u * 3.6; for (let n = 0; n < 60; n++) { const ang = n / 60 * 6.283 + clock * 3 + k; motes.put(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R * 1.15, .12, .07 * (1 - u) + .02, [1.2, 1.9, 1.8], gale * (1 - u) * .85); } }
      }
      if (gale > 0) {
        for (let i = 0; i < (LIGHT ? 80 : 130); i++) {
          const [a, b, c] = SEEDS[(i * 3 + 100) % 400], u = (b + clock * (.9 + c * .8)) % 1, rad = .45 + (1 - u) * 2.5, z = .12 + u * u * (2.6 + c * 1.4), ang = a * 6.283 + clock * (6 + c * 3) + u * 7;
          for (let j = 0; j < 5; j++) motes.put(cx + Math.cos(ang - j * .12) * rad, cy + Math.sin(ang - j * .12) * rad, z - j * .025, .085 - j * .013, [1.1, 2.1, 1.7], gale * Math.sin(u * Math.PI) * (.75 - j * .13));
        }
        for (let n = 0; n < 90; n++) { const [a, b] = SEEDS[(n * 7 + 20) % 400], u = (b + clock * 1.5) % 1, rad = .5 + u * 3.4, ang = a * 6.283 + u * 2.2 + clock * 1.5; motes.put(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad * 1.15, .1 + b * .18, .05 + b * .05, [1.5, 1.8, 1.8], gale * (1 - u) * .7); }
      }
    } else winds(wind, clock, cx, cy, FZ);
    for (let i = 0; i < (LIGHT ? 80 : 160); i++) {
      const [a, b, c] = SEEDS[200 + i % 200], f = (a + clock * (.35 + c * .5)) % 1, ang = b * 6.283 + clock * 7 + f * 5, r = .4 + f * .35 + c * .8;
      if (stand) motes.put(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r * .7, HOVER - 1.8 + f * 3.7, .03 + c * .05, [1, 2.2, 1.6], wind * Math.sin(f * Math.PI) * .8);
      else motes.put(cx + Math.cos(ang) * r, cy - 1.8 + f * 3.7, FZ + Math.sin(ang) * r * .7, .03 + c * .05, [1, 2.2, 1.6], wind * Math.sin(f * Math.PI) * .8);
    }
    light(io(seg(t, L0, L1)) * (1 - .55 * seg(t, ripAt, ripAt + 900)) * (1 - seg(t, leaveAt, offAt + 300)), clock, stand ? cx + sideX * .3 : cx + sway * .3 * calm, cy, FZ, stand);

    // 波紋：羽の中心から3重に広がる
    const rz = .45;
    waves.forEach((w, i) => {
      const age = (t - ripAt - i * 260) / 1000, R = age * RIP_V;
      w(cx, cy, rz, Math.max(0, R), (.17 - i * .045) * (1 + R * .16), age > 0 && R < 6.5 ? (1 - R / 6.5) ** 1.3 * (1 - i * .22) : 0);
      if (i === 0 && age > 0 && R < 3.8) for (let n = 0; n < 70; n++) { const [a, b] = SEEDS[n + 120], ang = n / 70 * 6.283 + a * .2; motes.put(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R, rz + (b - .5) * .6, .025 + b * .045, [1.2, 2, 1.6], 1 - R / 3.8); }
    });

    // 相手の札：浮いて高速で回る → 波紋が触れた札から割れる → 破片が墓地へ
    let shake = 0;
    const far = tg => Math.hypot(tg.s.x - cx, tg.s.y - cy);
    if (breaks) [...targets].sort((a, b) => far(a) - far(b) || a.s.x - b.s.x).forEach((tg, i) => { tg.hit = breaks[i]; });
    for (const tg of targets) {
      const { s, k, card, glass } = tg;
      if (!breaks) tg.hit = ripAt + far(tg) / RIP_V * 1000;
      const turn = seg(t, cardAt, tg.hit), lift = io(seg(t, cardAt - 250, cardAt + 700));
      const z = .08 + lift * .75, y = s.y + lift * Math.sin(clock * 3 + s.x * 2) * .05;
      const whole = t < tg.hit;
      card.opacity(whole ? 1 : 0);
      card.position.set(s.x, y, z);
      // 回る回数は整数なので、割れる瞬間はちょうど正面を向く
      card.rotation.y = Math.PI * 2 * 8 * turn * turn;
      const p = (t - tg.hit) / 900, q = seg(t, tg.hit + 800, tg.hit + 1900);
      // 傾ける見せ方では墓地へ飛ばさず、散ったその場で薄れて消える（墓地の枚数は卓側が増やす）
      const gone = stand && !breaks ? io(seg(t, tg.hit + 750, tg.hit + 1850)) : 0;
      glass.m.visible = !whole && (stand && !breaks ? gone < 1 : q < 1); glass.m.position.set(s.x, y, z);
      glass.u.p.value = Math.max(0, p); glass.u.q.value = stand && !breaks ? 0 : q; glass.u.gone.value = gone;
      const since = t - tg.hit;
      if (since > 0 && since < 450) {
        shake = Math.max(shake, .07 * (1 - since / 450));
        for (let n = 0; n < 30; n++) { const [a, b, c] = SEEDS[(n * 5 + Math.round((s.x + 4) * 31)) % 400], ang = a * 6.283, d = out(since / 450) * (.3 + b * 1.3) * k; motes.put(s.x + Math.cos(ang) * d, y + Math.sin(ang) * d, z + c * 1.2, .05 + c * .1, [1.8, 2.6, 2.4], 1 - since / 450); }
      }
      if ((!stand || breaks) && q > 0 && q < 1) for (let n = 0; n < 6; n++) { const [a, b] = SEEDS[300 + n], e = io(Math.max(0, q - n * .05)), gx = glass.u.gy.value; motes.put(lerp(s.x, gx.x, e) + (a - .5) * .3, lerp(y, gx.y, e) + (b - .5) * .3, Math.sin(e * Math.PI) * 1.4 + .2, .1, [1.2, 2.2, 1.7], Math.sin(q * Math.PI)); }
    }
    // 小さな羽：札1枚につき3枚。割れた所から舞い上がって、ひらひら落ちる
    for (const f of smalls) {
      const { s } = f.tg, [a, b, c, d] = f.s, [e1, e2, e3, e4] = SEEDS[(f.n * 29 + 11) % 400];
      const age = stand ? (t - f.tg.hit - e1 * (breaks ? 60 : 200)) / (1500 + e2 * 450) : (t - f.tg.hit - f.k * 90) / 2100;
      f.m.visible = age > 0 && age < 1;
      if (!f.m.visible) continue;
      const dir = (f.k - 1) + (a - .5) * .8, swing = Math.sin(age * 10 + f.k * 2.1);
      f.m.position.set(s.x + dir * out(Math.min(1, age * 2)) * .65 + swing * .22 * age, s.y + out(Math.min(1, age * 3)) * (.5 + b * .6) - age * age * 1.5, .9 + out(Math.min(1, age * 2)) * (.5 + c));
      if (stand) { // 割れた所から舞い上がって、高さを落ちる
        // ガラス片といっしょに弾け出て、そのあと面を見せたままふわふわゆっくり落ちる
        // 四方八方へ弾け、高さも奥行きもちがう所を、それぞれの速さで揺れて落ちる
        const ang = (f.n * 2.4 + a * 1.8), burst = out(Math.min(1, age * (1.8 + e3 * 2.4))), reach = .45 + b * 1.35;
        const sway = Math.sin(age * (4 + e4 * 8) + d * 6.28), sway2 = Math.cos(age * (3 + c * 7) + e1 * 6.28);
        f.m.position.set(s.x + Math.cos(ang) * reach * burst + sway * (.12 + e2 * .3) * age, s.y + Math.sin(ang) * reach * .85 * burst + sway2 * .25 * age, Math.max(.3, .8 + burst * (.25 + e3 * 2.5) + (e4 - .3) * age - age * age * (.5 + c * 1.3)));
        f.m.rotation.set(Math.PI / 2 - .7 + d * 1.4 + sway2 * .5 + age * (e1 - .5) * 3, (a - .5) * 2 + sway * .7 + age * (e2 - .5) * 6, (c - .5) * 3 + age * (e4 - .5) * 7);
      } else f.m.rotation.set(swing * .5, age * (4 + c * 5), 2.2 + dir * .6 + swing * .8);
      f.m.scale.setScalar(Math.min(1, age * 7) * (stand ? .8 + SEEDS[(f.n * 13 + 3) % 400][1] * .45 : 1));
      if (stand) {
        f.m.userData.set(clock + f.k, .9, 1 - seg(age, .55, .9));
        const q = seg(age, .55, 1); // ほどけて光の粒に
        if (q > 0 && q < 1) for (let n = 0; n < 14; n++) { const [u, v, w] = SEEDS[(f.n * 31 + n * 3) % 400]; motes.put(f.m.position.x + (u - .5) * .35 * (1 + q), f.m.position.y + (v - .5) * .3 * (1 + q), f.m.position.z + (w - .5) * .3 + q * (.3 + u * .9), .04 + w * .07, [1.9, 2.5, 2], Math.sin(q * Math.PI)); }
      } else f.m.material.opacity = 1 - seg(age, .72, 1);
    }
    if (halo) {
      // 暗い中でも神々しく：後ろに輪の形の後光（中心は薄くして、翡翠の色を白く飛ばさない）と、まわりを巡る金の粒
      const holy = io(seg(t, spinAt - 500, spinAt + 500)) * (1 - melt), p = holder.position;
      halo(holy, clock, p.x, p.y, p.z);
      if (holy > 0) for (let n = 0; n < 44; n++) { const [a, b, c] = SEEDS[(n * 9 + 5) % 400], ang = a * 6.283 + clock * (1.4 + c * 2), up_ = (b + clock * (.25 + c * .3)) % 1; motes.put(p.x + Math.cos(ang) * (.55 + c * .35), p.y + Math.sin(ang) * (.4 + c * .25), p.z - 1.2 + up_ * 2.6, .035 + c * .05, [2.4, 2, .9], holy * Math.sin(up_ * Math.PI)); }
    }
    if (rays) rays(dawn * (1 - io(seg(t, endAt - 550, endAt))), clock, cx, cy);
    if (stand) {
      // 主役の羽がほどけて、光の粒になって昇る
      const go = seg(t, offAt - 550, endAt);
      if (go > 0 && go < 1) for (let n = 0; n < 220; n++) {
        const [a, b, c, d] = SEEDS[(n * 3 + 7) % 400], q = Math.max(0, Math.min(1, (go - a * .35) * 1.7));
        if (q <= 0 || q >= 1) continue;
        motes.put(cx + (b - .5) * .8 + Math.sin(q * 5 + d * 6.28) * q * .9, cy + (c - .5) * .6 + Math.cos(q * 4 + a * 6.28) * q * .5, HOVER + (d - .5) * 1.8 + q * q * (1 + c * 3.5), .05 + c * .09, n % 3 ? [1.6, 2.4, 1.9] : [2.4, 2.3, 1.7], Math.sin(q * Math.PI));
      }
    }
    if (cast) {
      const { from, to, gy } = ctx.cast, inK = io(seg(t, 0, 650)), outK = io(seg(t, offAt - 300, endAt - 150));
      const a = outK > 0 ? to : from, b = outK > 0 ? gy : to, k = outK > 0 ? outK : inK, hop = Math.sin(k * Math.PI) * (outK > 0 ? 1.4 : 1.8);
      cast.position.set(lerp(a.x, b.x, k), lerp(a.y, b.y, k), .09 + hop); cast.scale.setScalar(lerp(a.w, b.w, k) / CW);
      cast.rotation.set(hop * .18, 0, 0); cast.visible = t >= 0 && outK < 1;
      if (outK > 0 && outK < 1) for (let n = 0; n < 8; n++) { const e = Math.max(0, outK - n * .045), [u, v] = SEEDS[330 + n]; motes.put(lerp(to.x, gy.x, e) + (u - .5) * .2, lerp(to.y, gy.y, e) + (v - .5) * .2, .1 + Math.sin(e * Math.PI) * 1.4, .13, [1.2, 2.2, 1.7], Math.sin(outK * Math.PI)); }
    }
    motes.end();
    if (stand) shake = Math.max(shake, .028 * ramp * (1 - seg(t, leaveAt, offAt))); // 風の力で画面が震える
    st.render(shake);
  };
  const layout = (W, H, buf) => { st.layout(W, H, buf); cx = camera.position.x; cy = camera.position.y; };
  // low：カードより下に描く物（レイヤー1の渦、レイヤー2の光の粒）。air は最後に足した粒の面
  const airPoints = air.mesh || scene.children.filter(o => o.isPoints).pop();
  return { ratio: LIGHT ? 1 : 1.6, layout, draw, end: endAt, breaks, low: [bg.mesh, airPoints] };
}
