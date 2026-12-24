// 共通の演出「魔法の発動（手札から出して発動する動き）」。12-13 MOMO（先輩の依頼）。lab-stage.js の部品の形。
// 伏せた罠の発動も同じ流れ・長さで、色だけ赤紫（ctx.trap。12-14 先輩）
// 卓の角度は変えない（発動モーションの決まり）。手札の札が立ち上がる → 正面で厚みと光沢を見せる → 裏返らず読めるまま飛んで置かれる → 置いた札が分かる間。
// 6素材：①メイン背景＝置き場から卓に広がる緑の魔力の光（水面のようにゆらぐ） ②背景エフェクト＝机を這う立体の霧 ③メインオブジェクト＝札そのもの（厚み・光沢）
//        ④その横＝軌跡に沿う光の粒の尾 ⑤サブ＝札からはがれて舞う薄い光の欠片 ⑥メインエフェクト＝着地の衝撃（卓の札も揺れる）と短い明るさ
// 盤面は host の窓口（fx3dSnapshot・fx3dView・fx3dMount・fx3dHide・fx3dLook・fx3dCard・fx3dBack）だけで知る。音はまだ
// ctx.chain（見本の「発動→効果」・12-13）：置いた所で終わらず、札が浮き光・霧・粒が流れ続ける（効果の演出へ移るまで）。
//   chain＝{ surfaces: 自分の描く面, fit: 置いた札の幅（マスの幅に対する割合） }。返り値の aim(view) で盤の傾きに付いていき、quiet=true で盤の見た目に触らなくなる
import { THREE } from './lab-3d.js';
import { geometry, dummyView, surfaces, compileBit } from './lab-battle45.js?v=20261218010000';
import { softMotes } from './lab-soft.js';
import { pickMarks } from './lab-pickmark.js?v=20270304000000';

const P = 900, CW = .9, CH = CW * 344 / 236, THICK = .065;
export const LIFT = 620, SHOW = 1220, LAND = 1640, END = 3100;

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const io = p => p < .5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
const out = p => 1 - (1 - p) ** 3;
const lerp = (a, b, p) => a + (b - a) * p;
const hash = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

const NOISE = `
  float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1.,0.)), f.x), mix(hash(i + vec2(0.,1.)), hash(i + vec2(1.,1.)), f.x), f.y); }
  float fbm(vec2 p){ return noise(p) * .55 + noise(p * 2.07 + 7.3) * .3 + noise(p * 4.13 - 3.1) * .15; }`;

/* 色：魔法は緑、罠は赤紫。形と動きは同じ */
export const TONE = {
  spell: { lightA: [.015, .22, .15], lightB: [.1, .8, .52], water: [.45, .75, .6], fogA: [.03, .16, .12], fogB: [.36, .72, .58], edge: 0x14392a, gloss: [.75, 1, .9], halo: [.35, 1.3, .85], flakeA: [.25, 1.25, .7], flakeB: [1.5, 1.9, 1.6], lamp: 0x58ffb0,
    riseBig: [.2, .75, .5], rise: [.8, 1.55, 1.2], tailBig: [.25, .9, .6], tail: [.75, 1.5, 1.15], dustBig: [.2, .75, .5], dust: [.9, 1.6, 1.25], shade: [0, .02, .015], blank: '#1d9e74' },
  /* 闇（早すぎた埋葬：墓から引きずり出す、青黒い紫の霧）：ctx.dark で選ぶ */
  dark: { lightA: [.05, .025, .22], lightB: [.3, .14, .7], water: [.5, .38, .95], fogA: [.08, .05, .24], fogB: [.34, .24, .7], edge: 0x1a1238, gloss: [.85, .8, 1], halo: [.55, .35, 1.3], flakeA: [.5, .3, 1.2], flakeB: [1.2, 1.2, 1.9], lamp: 0x8a6aff,
    riseBig: [.35, .2, .8], rise: [.9, .8, 1.6], tailBig: [.4, .25, .9], tail: [.95, .8, 1.5], dustBig: [.35, .2, .8], dust: [1, .9, 1.6], shade: [0, 0, .025], blank: '#3a2a7a' },
  trap: { lightA: [.17, .012, .16], lightB: [.78, .1, .55], water: [.8, .45, .75], fogA: [.1, .02, .14], fogB: [.66, .34, .74], edge: 0x3a1238, gloss: [1, .78, .95], halo: [1.3, .3, 1.05], flakeA: [1.2, .22, .9], flakeB: [1.9, 1.4, 1.9], lamp: 0xff4fd0,
    riseBig: [.7, .12, .55], rise: [1.5, .8, 1.45], tailBig: [.85, .16, .65], tail: [1.5, .7, 1.35], dustBig: [.7, .12, .55], dust: [1.55, .85, 1.45], shade: [.015, 0, .02], blank: '#b0286f' },
};
const v3 = a => `vec3(${a.map(n => n.toFixed(3)).join(', ')})`;

/* ① メイン背景：置き場から卓全体へ広がる、魔力の光。水面のようにゆらぐ（輪や筋は作らない：前線は雑音でちぎる） */
export function manaLight(half, tone) {
  const u = { c: { value: new THREE.Vector2() }, R: { value: 0 }, k: { value: 0 }, t: { value: 0 }, hm: { value: new THREE.Vector2(...half) } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(half[0] * 2 + 1.4, half[1] * 2 + 1.4), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 p; uniform vec2 c, hm; uniform float R, k, t; ${NOISE}
      void main(){
        vec2 w = p + (vec2(fbm(p * .8 + vec2(t * .22, 0.)), fbm(p * .8 - vec2(0., t * .19))) - .5) * 1.6;
        float d = length((p - c) * vec2(1., .82)) + (fbm(p * 1.4 - t * .35) - .5) * 1.9;
        float mask = smoothstep(R, R - 1.8, d);
        float a1 = 1. - abs(fbm(w * 1.7 + vec2(t * .31, -t * .23)) * 2. - 1.), a2 = 1. - abs(fbm(w * 2.6 - vec2(t * .2, t * .27)) * 2. - 1.);
        float water = pow(clamp(a1 * a2, 0., 1.), 2.4);                 // 水面の底に映るような、ゆらぐ明るみ
        float near = exp(-length(p - c) * .62);
        vec3 col = mix(${v3(tone.lightA)}, ${v3(tone.lightB)}, clamp(water * 1.1 + near * .5, 0., 1.));
        col += ${v3(tone.water)} * water * near;
        float feather = smoothstep(hm.x + .12, hm.x - .55, abs(p.x)) * smoothstep(hm.y + .12, hm.y - .55, abs(p.y));
        gl_FragColor = vec4(col, mask * k * feather * clamp(.3 + water * .75 + near * .45, 0., .92));
      }` }));
  m.position.z = .004; m.renderOrder = -5;
  return { m, set(cx, cy, R, k, t) { u.c.value.set(cx, cy); u.R.value = R; u.k.value = k; u.t.value = t; m.visible = k > .002 && R > .05; } };
}

/* ② 背景エフェクト：机を這う立体の霧。雑音の高さで盛り上がる面を2枚重ね、斜面に光を当てる（平らな板にも丸の集まりにもしない） */
export function creepFog(half, tone, { z, scale, height, alpha, seed, order }) {
  const u = { c: { value: new THREE.Vector2() }, R: { value: 0 }, push: { value: 0 }, k: { value: 0 }, t: { value: 0 }, hm: { value: new THREE.Vector2(...half) } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(half[0] * 2 + 1.2, half[1] * 2 + 1.2, 72, 96), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false,
    vertexShader: `varying float vA, vLit, vH; uniform vec2 c, hm; uniform float R, push, k, t; ${NOISE}
      float dens(vec2 q){ vec2 flow = vec2(t * .16, -t * .11) + ${seed.toFixed(1)}; vec2 w = q * ${scale.toFixed(2)} + flow; w += (vec2(noise(w * 1.3 + t * .13), noise(w * 1.3 - t * .1)) - .5) * 1.3; return fbm(w); }
      void main(){
        vec2 p = position.xy, away = p - c; float d = length(away);
        vec2 q = p - (d > .001 ? away / d : vec2(0.)) * push;          // 着地の風で外へ押される
        float h = dens(q), hx = dens(q + vec2(.14, 0.)), hy = dens(q + vec2(0., .14));
        float mask = smoothstep(R, R - 1.9, d + (noise(p * 1.1 + t * .2) - .5) * 1.4) * smoothstep(.15, .85, d + push);
        float feather = smoothstep(hm.x + .1, hm.x - .6, abs(p.x)) * smoothstep(hm.y + .1, hm.y - .6, abs(p.y));
        float body = smoothstep(.42, .72, h);
        vA = body * mask * feather * k; vH = body;
        vLit = clamp(.72 + ((h - hx) * .6 + (hy - h)) * 4.2, .25, 1.35);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, body * mask * ${height.toFixed(2)}, 1.);
      }`,
    fragmentShader: `varying float vA, vLit, vH;
      void main(){ vec3 col = mix(${v3(tone.fogA)}, ${v3(tone.fogB)}, clamp(vLit * vH, 0., 1.)); gl_FragColor = vec4(col, vA * ${alpha.toFixed(2)}); }` }));
  m.position.z = z; m.renderOrder = order; m.frustumCulled = false;
  return { m, set(cx, cy, R, push, k, t) { u.c.value.set(cx, cy); u.R.value = R; u.push.value = push; u.k.value = k; u.t.value = t; m.visible = k > .002; } };
}

/* ③ メインオブジェクト：札そのもの。厚み（縁の金属）・表裏の絵・表面をなでる広い光沢 */
export function theCard(face, back, tone) {
  const g = new THREE.Group();
  const w = CW * .984, h = CH * .989, r = CW * .068, x = -w / 2, y = -h / 2, round = new THREE.Shape();
  round.moveTo(x + r, y); round.lineTo(x + w - r, y); round.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); round.lineTo(x + w, y + h - r); round.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  round.lineTo(x + r, y + h); round.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); round.lineTo(x, y + r); round.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  const slab = new THREE.ExtrudeGeometry(round, { depth: THICK, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -THICK / 2);
  const edge = new THREE.Mesh(slab, new THREE.MeshStandardMaterial({ color: 0xd9c38c, metalness: .85, roughness: .32, emissive: tone.edge, emissiveIntensity: .5 }));
  const geo = new THREE.PlaneGeometry(CW, CH);
  const f = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: face, transparent: true, alphaTest: .02 })); f.position.z = THICK / 2 + .002;
  const b = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: back, transparent: true, alphaTest: .02 })); b.rotation.y = Math.PI; b.position.z = -THICK / 2 - .002;
  const u = { at: { value: -1 }, k: { value: 0 } };
  const gloss = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 v; uniform float at, k; void main(){ vec2 d = max(abs(v - .5) * vec2(1., 1.4576) - (vec2(.5, .7288) - .068), 0.); if (length(d) > .066) discard; float s = v.x * .75 + v.y * .45; float wide = exp(-pow((s - at) / .2, 2.)), core = exp(-pow((s - at - .03) / .05, 2.)); gl_FragColor = vec4(${v3(tone.gloss)}, (wide * .3 + core * .28) * k); }` }));
  gloss.position.z = THICK / 2 + .005;
  g.add(edge, f, b, gloss);
  // 手札の時の絵を重ねる（k=1 で手札の絵、0 で卓の札の絵）
  const dress = map => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: .02, depthWrite: false })); m.position.z = THICK / 2 + .0035; g.add(m); return k => { m.material.opacity = k; m.visible = k > .02; }; };
  return { g, dress, gloss(at, k) { u.at.value = at; u.k.value = k; gloss.visible = k > .002; }, glow(k) { edge.material.emissiveIntensity = .5 + k * 2.2; } };
}

/* 札の下に落ちる、ふちの柔らかい影（高さがあるほど薄く広く） */
export function softShadow(tone) {
  const u = { k: { value: 0 }, soft: { value: .1 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 v; void main(){ v = uv - .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 v; uniform float k, soft; void main(){ vec2 d = abs(v) - (.36 - soft * .5); float r = length(max(d, 0.)); gl_FragColor = vec4(${v3(tone.shade)}, k * (1. - smoothstep(0., .14 + soft * .5, r))); }` }));
  m.renderOrder = -1;
  return { m, set(x, y, w, h, k, soft) { m.position.set(x, y, .006); m.scale.set(w * 1.4, h * 1.4, 1); u.k.value = k; u.soft.value = soft; m.visible = k > .002; } };
}

/* 置いた札のまわりの、柔らかい明るみ（置いた札がひと目で分かるように） */
export function softHalo(tone) {
  const u = { k: { value: 0 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 v; void main(){ v = uv - .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 v; uniform float k; void main(){ vec2 d = abs(v) - vec2(.27, .3); float r = length(max(d, 0.)); float g = exp(-r * r / .007); gl_FragColor = vec4(${v3(tone.halo)}, g * k * .8); }` }));
  m.renderOrder = -.5;
  return { m, set(x, y, w, h, k) { m.position.set(x, y, .008); m.scale.set(w * 1.85, h * 1.65, 1); u.k.value = k; m.visible = k > .002; } };
}

/* ⑤ サブ：札からはがれて舞う、薄い光の欠片（形はふぞろい。透けて、裏返りながら消える） */
export function shards(n, tone) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-.62, -.16, 0, .08, -.34, .04, .66, .07, 0, -.62, -.16, 0, .66, .07, 0, -.08, .27, -.05], 3));
  geo.computeVertexNormals();
  const al = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); geo.setAttribute('al', al);
  const mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float al; varying float a, f; varying vec2 q; void main(){ a = al; q = position.xy; vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.); vec3 nn = normalize(normalMatrix * mat3(instanceMatrix) * normal); f = pow(abs(dot(nn, normalize(-mv.xyz))), 3.); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `varying float a, f; varying vec2 q; void main(){ float soft = 1. - smoothstep(.12, .6, length(q * vec2(.85, 1.9))); gl_FragColor = vec4(mix(${v3(tone.flakeA)}, ${v3(tone.flakeB)}, f), a * soft * (.6 + f * .4)); }` }), n);
  mesh.frustumCulled = false; mesh.renderOrder = 4;
  const o = new THREE.Object3D(); let i = 0;
  return {
    mesh, begin() { i = 0; },
    put(x, y, z, s, rx, ry, rz, a) { if (i >= n || a <= .004) return; o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.setScalar(s); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); al.array[i++] = a; },
    end() { mesh.count = i; mesh.instanceMatrix.needsUpdate = true; al.needsUpdate = true; mesh.visible = i > 0; },
  };
}

export function build(ctx) {
  const host = ctx.host || null, snap = host ? host.fx3dSnapshot() : null;
  const tone = ctx.trap ? TONE.trap : (ctx.dark || String(snap?.self?.code ?? snap?.code) === '4966') ? TONE.dark : TONE.spell;
  const view = host ? host.fx3dView() : dummyView(), G = geometry(view), chain = ctx.chain || null, { low, high, env } = chain?.surfaces || surfaces();
  const W = innerWidth, H = innerHeight, deg = G.deg;
  const K = Math.min(G.board.width / 5.8, G.board.height / 7.6); // 画面の何px が 1（札の横幅くらい）か
  const at = r => ({ x: (r.left + r.width / 2 - view.cx) / K, y: -(r.top + r.height / 2 - view.cy) / K, w: r.width / K, h: r.height / K });

  /* 発動した札・置き場・手札の場所 */
  const uid = snap?.self?.uid ?? snap?.uid ?? 0, code = snap?.self?.code ?? snap?.code ?? null;
  const me = snap ? !!snap.me : true, mineSeat = (view.zones['0:st:2']?.top ?? 1) >= (view.zones['1:st:2']?.top ?? 0) ? 0 : 1, seat = me ? mineSeat : 1 - mineSeat;
  const seen = view.cards[uid], used = Object.values(view.cards).map(c => c.zone);
  const empty = [2, 1, 3, 0, 4].map(i => `${seat}:st:${i}`).find(z => view.zones[z] && !used.includes(z)) || `${seat}:st:2`;
  const zone = seen?.zone && /:(st|fz)/.test(seen.zone) ? seen.zone : (snap?.selfAt && view.zones[snap.selfAt] ? snap.selfAt : empty);
  const slot = at(G.flat(view.zones[zone]));
  const inHand = seen && !seen.zone ? seen.rect : null, hb = seat === mineSeat ? view.hand0 : view.hand1;
  // 対戦（lab-castwait.js）：発動した時には卓が描き直されていて手札に札が無いので、前の場所（from）をもらう。伏せ札からは、置き場で起き上がって表になる
  const fromSet = !!snap?.fromSet;
  const handRect = snap?.from || inHand || { left: (hb ? hb.left + hb.width / 2 : W / 2) - 27, top: (hb ? hb.top + hb.height / 2 : H - 90) - 39, width: 54, height: 78 };

  /* カメラ：傾いた盤面と同じ角度・大きさ・上下の位置 */
  const camera = new THREE.PerspectiveCamera(2 * Math.atan(H / 2 / P) * 180 / Math.PI, W / H, .1, 200);
  camera.position.set(-(view.cx - W / 2) / K, (view.cy - H / 2) / K, P / K);
  camera.zoom = G.k;
  camera.setViewOffset(W, H, -(view.cx - W / 2) * (1 - G.k), -((view.cy - H / 2) * (1 - G.k) + G.up), W, H);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();

  const lowScene = new THREE.Scene(), highScene = new THREE.Scene(), lowW = new THREE.Group(), highW = new THREE.Group();
  lowW.rotation.x = highW.rotation.x = -deg; lowScene.add(lowW); highScene.add(highW); highScene.environment = env;
  highScene.add(new THREE.AmbientLight(0xffffff, .5));
  const sun = new THREE.DirectionalLight(0xfff2da, 1.6); sun.position.set(-2.5, 3, 6); highScene.add(sun);
  const lamp = new THREE.PointLight(tone.lamp, 0, 9, 1.4); highW.add(lamp);
  highW.updateMatrixWorld(true);

  /* 画面の点 → 卓の上の高さ z の点 ／ そこでの 1 の長さ（px） */
  const ray = new THREE.Raycaster(), inv = new THREE.Matrix4().copy(highW.matrixWorld).invert(), v = new THREE.Vector3();
  const onTable = (X, Y, z) => { ray.setFromCamera({ x: X / W * 2 - 1, y: 1 - Y / H * 2 }, camera); const r = ray.ray.clone().applyMatrix4(inv); return r.at((z - r.origin.z) / r.direction.z, new THREE.Vector3()); };
  const screen = p => { v.copy(p).applyMatrix4(highW.matrixWorld).project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };
  const unit = p => { const a = screen(p), b = screen(new THREE.Vector3(p.x + 1, p.y, p.z)); return Math.hypot(b[0] - a[0], b[1] - a[1]); };
  const sized = (p, px) => px / (CW * unit(p));

  /* 3つの場面：手札の上／正面で見せる所／置き場 */
  const A0 = onTable(handRect.left + handRect.width / 2, handRect.top + handRect.height / 2, .6), sA0 = sized(A0, handRect.width);
  // 置いた時の大きさは卓の札に合わせる（本物が盤にあればその幅。無ければ、マスの幅の91%＝卓の札と同じ）
  const C = new THREE.Vector3(slot.x, slot.y, THICK / 2 + .006), sC = (seen?.zone && seen.rect ? at(G.flat(seen.rect)).w : slot.w * (chain?.fit ?? .91)) / CW;
  const [, slotY] = screen(C), showY = clamp(slotY - H * .16, H * .34, H * .52), showPx = Math.min(W * .47, H * .25);
  const B = onTable(W / 2, showY, 1.7), sB = sized(B, showPx);
  const A = fromSet ? C.clone() : A0, sA = fromSet ? sC : sA0, up = new THREE.Vector3(0, 1, 0);

  /** 時刻 t の札の姿 */
  const pose = t => {
    const o = { p: new THREE.Vector3(), s: 1, rx: deg, ry: 0, rz: 0 };
    if (t < LIFT) {
      const u = out(seg(t, 0, LIFT)), e = io(seg(t, 0, LIFT));
      o.p.lerpVectors(A, B, e); o.p.z += Math.sin(e * Math.PI) * .35; o.s = lerp(sA, sB, u); if (fromSet) o.rx = deg * e; o.ry = fromSet ? Math.PI * (1 - io(seg(t, 80, LIFT))) : -Math.sin(u * Math.PI) * .42; o.rz = Math.sin(e * Math.PI) * .05;
    } else if (t < SHOW) {
      const q = seg(t, LIFT, SHOW);
      o.p.copy(B); o.p.z += Math.sin(q * Math.PI) * .16; o.s = sB * (1 + .035 * Math.sin(q * Math.PI));
      o.ry = Math.sin(q * Math.PI * 2) * .42 * (1 - q * .2); o.rx = deg - Math.sin(q * Math.PI) * .09;
    } else if (t < LAND) {
      const q = seg(t, SHOW, LAND), e = q * q * (2.2 - 1.2 * q); // 溜めてから一気に落ちる
      o.p.lerpVectors(B, C, e); o.p.z += Math.sin(q * Math.PI) * .42 + Math.sin(seg(q, 0, .4) * Math.PI) * .22;
      o.s = lerp(sB, sC, e); o.rx = deg * (1 - io(q)); o.ry = Math.sin(q * Math.PI) * .16;
    } else {
      const q = seg(t, LAND, LAND + 190);
      o.p.copy(C); o.p.z += Math.sin(q * Math.PI) * .11 * (1 - q * .4); o.s = sC * (1 + Math.sin(q * Math.PI) * .045); o.rx = Math.sin(q * Math.PI * 2) * .06 * (1 - q);
    }
    return o;
  };

  /* 下の面：①光 → 盤の枠 → ②霧 */
  const half = [G.board.width / 2 / K, G.board.height / 2 / K];
  const light = manaLight(half, tone); lowW.add(light.m);
  // 置き場の枠は本物の盤と同じ色・破線にする（始めと終わりで見た目が切り替わらないように）
  const slotTex = new Map();
  const slotImg = (w, h, line, solid) => {
    const key = [Math.round(w), Math.round(h), line, solid].join();
    if (!slotTex.has(key)) {
      const c = document.createElement('canvas'), S = 3; c.width = Math.max(1, Math.round(w * S)); c.height = Math.max(1, Math.round(h * S));
      const x = c.getContext('2d'); x.scale(S, S); x.beginPath(); x.roundRect(.5, .5, w - 1, h - 1, 7); x.fillStyle = '#0b1324'; x.fill();
      if (!solid) x.setLineDash([3, 3]); x.lineWidth = .7; x.strokeStyle = line; x.stroke();
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      slotTex.set(key, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
    }
    return slotTex.get(key);
  };
  for (const [list, pile] of chain?.frames === false ? [] : [[view.zones, false], [view.piles, true]]) {
    for (const [key, r] of Object.entries(list)) {
      if (!r) continue;
      const a = at(G.flat(r)); if (!(a.w > 0)) continue;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(a.w, a.h), slotImg(a.w * K, a.h * K, key.startsWith('1:') ? '#3f61a1' : '#4a5a7c', pile));
      m.position.set(a.x, a.y, .004); m.renderOrder = -3; lowW.add(m);
    }
  }
  const fogs = [creepFog(half, tone, { z: .03, scale: .72, height: .5, alpha: .5, seed: 2.3, order: -2 }), creepFog(half, tone, { z: .06, scale: 1.5, height: .34, alpha: .42, seed: 11.7, order: -1 })];
  for (const f of fogs) lowW.add(f.m);

  /* 上の面：③札と影 ④尾 ⑤欠片 ⑥着地の粒 */
  const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const face = host ? host.fx3dCard(code) : blank(tone.blank), back = host ? host.fx3dBack() : blank('#6b3a14');
  const card = theCard(tex(face), tex(back), tone); highW.add(card.g);
  const full = host?.fx3dCardFull?.(code), dressHand = full ? card.dress(tex(full)) : null;
  const shade = softShadow(tone); highW.add(shade.m);
  const halo = softHalo(tone); highW.add(halo.m);
  const tail = softMotes(highW, 230, { order: 3.5 }), dust = softMotes(highW, 300, { order: 3.6 }), flakes = shards(150, tone); highW.add(flakes.mesh);
  const rising = softMotes(highW, 90, { order: 3.55 });
  /* 待ちの間：置いた札のまわりから光の粒が立ちのぼり続ける（粒ごとに周期がずれ、出る時と消える時は透けるので、継ぎ目が無い） */
  const drawRising = (t, k) => {
    rising.begin();
    if (k > .002) for (let i = 0; i < 90; i++) {
      const life = 1700 + hash(i + 610) * 1500, p = (t / life + hash(i + 620)) % 1, a = hash(i + 630) * 6.283 + p * (hash(i + 640) - .5) * 2.2, r = .28 + hash(i + 650) * .75, big = i % 13 === 0;
      rising.put(C.x + Math.cos(a) * sC * CW * r, C.y + Math.sin(a) * sC * CH * r * .8, .04 + p * (.5 + hash(i + 660) * .9), big ? .2 + hash(i) * .14 : .022 + hash(i + 670) ** 2 * .07,
        big ? tone.riseBig : tone.rise, Math.sin(p * Math.PI) * k * (big ? .15 : .7));
    }
    rising.end();
  };
  const HOLD = LAND + 420; // ここから先は、光と霧と札の明るみを消さずに保つ


  /* 尾：少し前の時刻の札の場所に粒を残す（札が動いている間だけ濃い） */
  const speed = t => t <= 0 || t >= LAND ? 0 : pose(t).p.distanceTo(pose(Math.max(0, t - 30)).p);
  const drawTail = t => {
    tail.begin();
    for (let i = 0; i < 230; i++) {
      const age = (i % 46) * 9.5 + hash(i) * 9, tau = t - age;
      if (tau <= 0 || tau >= LAND) continue;
      const sp = clamp(speed(tau) / .22); if (sp < .02) continue;
      const o = pose(tau), life = 1 - age / 450, spread = o.s * (1 - age / 900);
      const x = o.p.x + (hash(i + 7) - .5) * CW * spread * .95, y = o.p.y + (hash(i + 13) - .5) * CH * spread * .8, z = o.p.z - .06 - hash(i + 23) * .22 + age / 2600;
      const big = i % 17 === 0;
      tail.put(x + Math.sin(age / 90 + i) * .05, y, z, (big ? .2 : .035 + hash(i + 31) * .075) * (.5 + life * .5), big ? tone.tailBig : tone.tail, sp * life * (big ? .2 : .8));
    }
    tail.end();
  };

  /* 欠片：見せている間に札の面からはがれる／着地で足元から吹き上がる */
  const born = Array.from({ length: 150 }, (_, i) => {
    const landing = i >= 90, t0 = landing ? LAND + hash(i) * 70 : 300 + hash(i) * (LAND - 500), o = pose(landing ? LAND : t0), a = hash(i + 3) * 6.283;
    const ox = (hash(i + 5) - .5) * CW * o.s, oy = (hash(i + 6) - .5) * CH * o.s;
    const dir = new THREE.Vector3(ox, oy, 0).applyEuler(new THREE.Euler(o.rx, o.ry, 0));
    return {
      t0, life: 620 + hash(i + 9) * 620,
      from: landing ? new THREE.Vector3(C.x + Math.cos(a) * sC * CW * .55, C.y + Math.sin(a) * sC * CH * .55, .08) : o.p.clone().add(dir),
      vel: landing ? new THREE.Vector3(Math.cos(a) * (.8 + hash(i + 11) * 1.8), Math.sin(a) * (.8 + hash(i + 12) * 1.8), .5 + hash(i + 13) * 1.6)
        : new THREE.Vector3(dir.x * (1.1 + hash(i + 11)), dir.y * (.7 + hash(i + 12) * .8) + .25, .15 + hash(i + 13) * .7),
      s: (.09 + hash(i + 17) ** 2 * .2) * (landing ? 1 : Math.min(1.3, o.s)), spin: [hash(i + 18) * 9, hash(i + 19) * 9, hash(i + 20) * 6], landing,
    };
  });
  const drawFlakes = t => {
    flakes.begin();
    for (const f of born) {
      const q = (t - f.t0) / f.life; if (q <= 0 || q >= 1) continue;
      const s = f.life / 1000, run = out(q) * s * 1.2;
      const x = f.from.x + f.vel.x * run + Math.sin(q * 7 + f.spin[0]) * .06, y = f.from.y + f.vel.y * run, z = f.from.z + f.vel.z * run - (f.landing ? q * q * .75 : -q * q * .3);
      flakes.put(x, y, Math.max(.03, z), f.s * (1 - q * .35), f.spin[0] + q * 5, f.spin[1] + q * 7, f.spin[2], Math.sin(Math.min(1, q * 1.5) * Math.PI * .5) * (1 - q) * .95);
    }
    flakes.end();
  };

  /* 着地：足元から低く外へ走る光の粒（ばらばらの半径＝輪にしない） */
  const drawDust = t => {
    dust.begin();
    const q = (t - LAND) / 720;
    if (q > 0 && q < 1) for (let i = 0; i < 300; i++) {
      const a = hash(i + 100) * 6.283, far = .25 + hash(i + 200) * 2.4, r = sC * CW * .45 + out(clamp(q * (.8 + hash(i + 300) * .6))) * far, big = i % 14 === 0;
      dust.put(C.x + Math.cos(a) * r, C.y + Math.sin(a) * r * 1.1, .04 + hash(i + 400) * .55 * Math.sin(q * Math.PI) * (big ? .4 : 1), big ? .26 + hash(i) * .2 : .025 + hash(i + 500) ** 2 * .11,
        big ? tone.dustBig : tone.dust, (1 - q) * (big ? .16 : .75));
    }
    dust.end();
  };

  const size = () => {
    for (const [x, ratio] of [[low, Math.min(1.25, devicePixelRatio || 1)], [high, Math.min(2, devicePixelRatio || 1)]]) { x.r.setPixelRatio(ratio); x.r.setSize(W, H, false); const b = x.r.getDrawingBufferSize(new THREE.Vector2()); x.post.size(b.x, b.y); }
    const t = high.post.target; if (!t.depthBuffer) { t.depthBuffer = true; t.dispose(); } // 札の表・縁・裏の前後
  };
  size();

  /** 盤面の明るさ：見せている間は少し落とし、着地で短く明るく、すぐ戻す */
  const lightAt = t => t < LAND ? 1 - .28 * io(seg(t, 0, 520)) : lerp(.72, 1, io(seg(t, LAND, LAND + 620))) + .62 * Math.sin(clamp((t - LAND) / 360) * Math.PI) * (t < LAND + 360 ? 1 : 0);

  const paint = (t, cx, cy) => {
    const time = t / 1000, o = pose(t), tt = chain ? Math.min(t, HOLD) : t; // tt＝消えていく流れの時刻（待ちの間は止めて保つ）
    const amp = chain ? io(seg(t, LAND + 200, LAND + 1000)) : 0; // 置いた後、少しずつ浮き始める
    if (amp) { o.p.z += amp * (.13 + .05 * Math.sin(t / 430)); o.rx += amp * .07 * Math.sin(t / 610); o.ry += amp * .1 * Math.sin(t / 830); o.rz += amp * .02 * Math.sin(t / 990); }
    drawRising(t, amp); paintPick(time);
    card.g.position.copy(o.p); card.g.scale.setScalar(o.s); card.g.rotation.set(o.rx, o.ry, o.rz);
    dressHand?.(1 - io(seg(t, SHOW + 40, LAND - 60))); // 手札の絵 → 卓の札の絵
    card.gloss(lerp(-.35, 1.55, io(seg(t, LIFT - 140, SHOW - 40))), t < SHOW + 100 ? 1 : 0);
    card.glow(Math.sin(seg(t, LIFT - 200, SHOW) * Math.PI) * .7 + (t >= LAND ? (1 - seg(t, LAND, LAND + 700)) * .8 : 0) + amp * (.35 + .15 * Math.sin(t / 520)));
    const height = Math.max(0, o.p.z);
    shade.set(o.p.x + height * .1, o.p.y - height * .18, CW * o.s, CH * o.s * Math.max(.45, Math.cos(o.rx)), (.55 - clamp(height / 3) * .35) * (1 - seg(t, END - 250, END)) * seg(t, 0, 200), clamp(height / 3) * .5);
    lamp.position.set(o.p.x, o.p.y, o.p.z + .7); lamp.intensity = Math.max(5 * Math.sin(seg(t, 100, LAND + 500) * Math.PI), amp * (1.8 + .5 * Math.sin(t / 520)));
    drawTail(t); drawFlakes(t); drawDust(t);
    // ① 光：見せている間に置き場から滲み出て、着地で卓いっぱいに広がり、置いた札が分かる間に引いていく
    const R = lerp(0, 2.6, out(seg(tt, 250, LAND))) + out(seg(tt, LAND, LAND + 520)) * 7.5;
    const k = seg(t, 200, 700) * (tt < LAND ? .8 : .78 + .3 * (1 - seg(tt, LAND, LAND + 450))) * (1 - io(seg(tt, LAND + 420, END - 120))) * (1 + amp * .1 * Math.sin(t / 700));
    halo.set(C.x, C.y, CW * sC, CH * sC, seg(t, LAND, LAND + 120) * (1 - io(seg(tt, END - 420, END - 20))) * (1 - amp * (.18 + .12 * Math.sin(t / 560))));
    light.set(cx, cy, R, k, time);
    const push = out(seg(tt, LAND, LAND + 650)) * 1.1, fk = seg(t, 250, 900) * (1 - io(seg(tt, LAND + 620, END - 40)));
    for (const [i, f] of fogs.entries()) f.set(cx, cy, lerp(.8, 3.4, out(seg(tt, 250, LAND))) + out(seg(tt, LAND, LAND + 800)) * 4.2, push * (i ? 1.3 : 1), fk, time);
  };
  /* ---- 発動の中で対象を選ぶ（12-21 先輩：発動の光と霧が動いたまま、その中にダイヤを出して1回だけ選ぶ）----
   * api.choose(items, onDone)：3Dで出すのは盤に無い札（墓地など）だけ。items[i]＝{ face（並べて見せる札の絵）, side:'own'|'foe' }。盤の札（el を持つ物）はここでは扱わない（ダイヤは札の子として呼ぶ側が付ける。画面の四角に合わせて重ねない）
   * 候補が選ばれたら onDone(i) を1回だけ呼ぶ。api.pickAt(clientX, clientY)＝画面の点が候補のどれか（無ければ -1）。api.chooseOff()＝印を消す */
  const pm = chain ? pickMarks(highW, camera, { max: 16 }) : null, rowG = new THREE.Group(); highW.add(rowG);
  let pick = null;
  const frameCard = (face, w) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * CH / CW), new THREE.MeshBasicMaterial({ map: tex(face), transparent: true, depthWrite: false, toneMapped: false })); m.renderOrder = 3.4; return m; };
  const paintPick = (time) => {
    if (!pick) return;
    const now = performance.now(), k = io(clamp((now - pick.at0) / 450)) * (pick.doneAt ? 1 - clamp((now - pick.doneAt) / 300) : 1);
    pick.list.forEach((G, i) => { if (G) pm.show(i, { ...G, noGem: true }, k, time); });
    pick.meshes.forEach((m, i) => { if (!m) return; m.visible = k > .004; m.material.opacity = k; m.position.z = .16 + Math.sin(time * 2.4 + i) * .03; });
    if (pick.doneAt && k <= 0) { pm.hideAll(); rowG.clear(); pick = null; }
  };
  const render = () => { low.post.render(lowScene, camera); high.post.render(highScene, camera); };

  /* 盤の傾きが変わっても付いていく（待ちの演出から効果の演出へ移る時に、卓が45度へ起きる） */
  const aim = v => {
    const g = geometry(v);
    lowW.rotation.x = highW.rotation.x = -g.deg;
    camera.position.set(-(v.cx - W / 2) / K, (v.cy - H / 2) / K, P / K); camera.zoom = g.k;
    camera.setViewOffset(W, H, -(v.cx - W / 2) * (1 - g.k), -((v.cy - H / 2) * (1 - g.k) + g.up), W, H);
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  };

  /* 卓の電子盤（点の面）へ、光と霧の真上の姿を渡す（対象を選ぶ間、卓全体が札の色に包まれて見えるように）。点の面の大きさ inf（panelmat の info()）に合わせて描き、画素の列を返す。呼ぶ側（lab-castwait.js）が pm.setFx へ渡す */
  let fRt = null, fBuf = null, fCam = null, fLut = null, fBusy = false, fGot = null, fGen = 0; // fGot：読み戻しが届いた最新の姿（158番）
  const feed = inf => {
    if (!inf || !inf.cols || !inf.rows) return null;
    if (!fRt || fRt.width !== inf.cols || fRt.height !== inf.rows) { fRt?.dispose(); fRt = new THREE.WebGLRenderTarget(inf.cols, inf.rows, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }); fBuf = new Uint8Array(inf.cols * inf.rows * 4); fCam ||= new THREE.OrthographicCamera(-1, 1, 1, -1, -50, 50); }
    const hw = inf.W / 2 / K, hh = inf.H / 2 / K;
    fCam.left = -hw; fCam.right = hw; fCam.top = hh; fCam.bottom = -hh; fCam.position.set(0, inf.oy / K, 10); fCam.updateProjectionMatrix(); fCam.updateMatrixWorld();
    const R = low.r, rot = lowW.rotation.x, ac = R.autoClear;
    lowW.rotation.x = 0; lowW.updateMatrixWorld(true);
    R.setRenderTarget(fRt); R.setClearColor(0x000000, 1); R.autoClear = true; R.clear(); R.render(lowScene, fCam);
    const lut = b => { if (tone === TONE.dark) { if (!fLut) { fLut = new Uint8Array(256); for (let i = 0; i < 256; i++) fLut[i] = Math.round(255 * Math.pow(i / 255, .62)); } for (let i = 0; i < b.length; i += 4) { b[i] = fLut[b[i]]; b[i + 1] = fLut[b[i + 1]]; b[i + 2] = fLut[b[i + 2]]; } } return b; };
    if (R.readRenderTargetPixelsAsync && R.capabilities.isWebGL2) { // 158番：GPUの終わりを待たない読み戻し（届いた最新の姿を返す）
      if (!fBusy) { fBusy = true; const g = fGen, n = inf.cols * inf.rows * 4, out = new Uint8Array(n); R.readRenderTargetPixelsAsync(fRt, 0, 0, inf.cols, inf.rows, out).then(() => { if (g === fGen) fGot = lut(out); }).catch(() => {}).finally(() => { fBusy = false; }); }
      R.setRenderTarget(null); R.setClearColor(0x000000, 0); R.autoClear = ac; lowW.rotation.x = rot; lowW.updateMatrixWorld(true);
      return fGot && fGot.length === inf.cols * inf.rows * 4 ? fGot : null;
    }
    R.readRenderTargetPixels(fRt, 0, 0, inf.cols, inf.rows, fBuf);
    R.setRenderTarget(null); R.setClearColor(0x000000, 0); R.autoClear = ac; lowW.rotation.x = rot; lowW.updateMatrixWorld(true);
    if (tone === TONE.dark) { if (!fLut) { fLut = new Uint8Array(256); for (let i = 0; i < 256; i++) fLut[i] = Math.round(255 * Math.pow(i / 255, .62)); } for (let i = 0; i < fBuf.length; i += 4) { fBuf[i] = fLut[fBuf[i]]; fBuf[i + 1] = fLut[fBuf[i + 1]]; fBuf[i + 2] = fLut[fBuf[i + 2]]; } }   // 暗い色は点にすると消えるので持ち上げる
    return fBuf;
  };

  let mounted = false, failed = false, ended = false, shook = '';
  const api = {
    end: chain ? Infinity : END,
    quiet: false,
    aim, feed,
    layout() {},
    /** 描く前に、シェーダーを裏で用意する（lab-battle45.js の compileBit。対戦の卓だけが使う） */
    async compile(stopped) {
      const steps = [LIFT, SHOW - 80, LAND + 150, LAND + 2000].map(x => () => paint(x, C.x, C.y));
      if (!(await compileBit(lowScene, camera, [[low.r, low.post.target, 0, null]], steps, stopped))) return false;
      return compileBit(highScene, camera, [[high.r, high.post.target, 0, env]], steps, stopped);
    },
    draw(t) {
      if (failed || ended) return; // 最後のコマを出した後は、盤の見た目にもう触らない（片づけた後に札を隠し直さないように）
      try {
        if (!host) { for (const x of [LIFT, SHOW - 80, LAND + 150]) { paint(x, C.x, C.y); render(); } return; } // 描く準備
        paint(t, C.x, C.y);
        if (!mounted) {
          mounted = true;
          host.fx3dMount(low.r.domElement, high.r.domElement);
          for (const c of [low.r.domElement, high.r.domElement]) { c.style.transition = 'none'; c.style.opacity = '1'; } // 手札の札と入れ替わる瞬間に、薄くならないように
        }
        render();
        if (api.quiet) return; // 効果の演出へ移った後は、盤の見た目にも重なりの順にも触らない
        if (seen) host.fx3dHide(uid, true); // 本物の札（手札または置き場）は、演出の間は隠して終わったら戻す
        const q = seg(t, LAND, LAND + 420), amp = (t >= LAND && t < LAND + 420 ? 7 * (1 - q) ** 2 : 0), sx = amp * Math.sin(t / 15), sy = amp * Math.cos(t / 11);
        host.fx3dLook(lightAt(t), sx, sy);
        const m = amp ? `${sx}px ${sy}px` : '';
        if (m !== shook) { shook = m; low.r.domElement.style.translate = high.r.domElement.style.translate = m; } // 札と卓は一緒に揺れる
        // 札が手札の上にある間だけ手札より手前。離れたら手札の後ろ（演出は手札より手前に出さない）
        const z = t < LIFT ? '31' : '3'; if (high.r.domElement.style.zIndex !== z) high.r.domElement.style.zIndex = z;
        if (!chain && t >= END) ended = true;
      } catch (e) {
        if (!host || !mounted) throw e; // 描く準備・最初のコマの失敗は投げる：差しこみ口が今の演出に戻す
        console.warn('[演出] 途中で描けない→切り上げ', e && e.message || e); failed = true; this.end = 0; low.r.clear(); high.r.clear();
      }
    },
    /** 札だけ消して描き直す（光と霧は残る）。効果の演出が札を描き始める時に、2枚に見えないように */
    choose(items, onDone) {
      if (!pm || pick) return;
      const rowless = items.map((x, i) => (x.face ? i : -1)).filter(i => i >= 0), n = rowless.length, cols = n > 6 ? Math.ceil(n / 2) : n, rows = n > 6 ? 2 : 1;
      const w0 = Math.min(.9, half[0] * 1.7 / Math.max(1, cols) * .92), meshes = [];
      const list = items.map((x, i) => {
        if (!x.face) return null;
        const j = rowless.indexOf(i), c = j % cols, rr = Math.floor(j / cols), m = frameCard(x.face, w0); meshes[i] = m; rowG.add(m);
        const at0 = { x: (c - (cols - 1) / 2) * w0 * 1.2, y: .55 + ((rows - 1) / 2 - rr) * w0 * (CH / CW) * 1.12 }; m.position.set(at0.x, at0.y, .16); return { at: at0, w: w0, side: x.side };
      });
      pick = { list, meshes, at0: performance.now(), doneAt: 0, onDone, finished: false };
    },
    pickAt(cx, cy) { return pick && !pick.doneAt ? pm.hit(cx, cy, pick.list) : -1; },
    take(i) { if (!pick || pick.doneAt) return; pick.doneAt = performance.now(); pick.onDone?.(i); },
    chooseOff() { if (pick) pick.doneAt = pick.doneAt || performance.now(); },
    get picking() { return !!pick && !pick.doneAt; },
    bare() { if (!mounted || failed) return; card.g.visible = false; render(); },
    dispose() {
      fRt?.dispose(); fRt = null;
      for (const x of [low, high]) { x.r.setRenderTarget(null); x.r.clear(); x.r.domElement.style.translate = ''; }
      for (const s of [lowScene, highScene]) s.traverse(o => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); for (const m of [o.material].flat()) { if (!m) continue; m.map?.dispose(); } });
    },
  };
  return api;
}

/** 描く準備・見本の札（本物の絵が無い時） */
function blank(color) { const c = document.createElement('canvas'); c.width = 236; c.height = 344; const x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, 236, 344); return c; }
