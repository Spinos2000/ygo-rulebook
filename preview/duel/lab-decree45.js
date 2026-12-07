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

/** メイン背景：暗い深い青の天。奥（上）ほど淡く、金の光がにじむ */
function sky(scene) {
  const u = { time: { value: 0 }, alpha: { value: 0 }, fill: { value: 0 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(34, 46, LIGHT ? 30 : 56, LIGHT ? 44 : 84), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `varying vec3 c; uniform float time, fill; ${NOISE}
      void main(){ vec2 q = position.xy; float n = noise(vec3(q * .4 + vec2(0., time * .25), time * .1)) * .65 + noise(vec3(q * 1.1 + vec2(0., time * .5), 3.)) * .35;
        float far = smoothstep(-6., 7., q.y + (n - .5) * 3.5);
        vec3 deep = vec3(.006, .02, .12), high = vec3(.03, .09, .32);
        c = mix(deep, high, far * (.6 + n * .5)) * fill * (.3 + .7 * far);
        c += vec3(.8, .58, .12) * pow(far, 2.2) * (.3 + n * .45) * fill; // 天の奥の金のにじみ
        gl_Position = projectionMatrix * modelViewMatrix * vec4(q, -(1. - n) * 1.6 - .3, 1.); }`,
    fragmentShader: 'varying vec3 c; uniform float alpha; void main(){ gl_FragColor = vec4(c, alpha); }' }));
  m.renderOrder = -3; m.frustumCulled = false; scene.add(m);
  return { m, u };
}

/** 立体の太い光の柱：高さ方向（Z）の円柱。ふちは線にせず、縁へ向けて溶ける。青白に黄色の光が流れて混ざる。2層（芯・外のにじみ） */
function pillars(scene, n, order) {
  const geo = new THREE.CylinderGeometry(1, 1, 1, LIGHT ? 16 : 28, 1, true); geo.rotateX(Math.PI / 2);
  const mk = (wide, soft, op, ph) => new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, alpha: { value: 0 }, wide: { value: wide }, soft: { value: soft }, op: { value: op }, ph: { value: ph }, mixY: { value: .3 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying vec3 nn, e; varying float vz, ang; varying vec2 lp; uniform float wide, time, ph; void main(){ vz = position.z + .5; ang = atan(position.y, position.x); lp = position.xy;
      vec3 p = position; p.xy *= 1.7 - .85 * vz; // 薄明光線：上（雲間）は細く、下へ向かって少し広がる
      vec4 mv = modelViewMatrix * vec4(p, 1.); nn = normalize(normalMatrix * vec3(position.x, position.y, 0.)); e = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 nn, e; varying float vz, ang; varying vec2 lp; uniform float time, alpha, soft, op, ph, mixY;
      void main(){ float f = pow(abs(dot(normalize(nn), normalize(e))), soft * .4); f = smoothstep(.0, .5, f); // 縁ははっきり
        vec2 cell = floor(vec2(lp.x * 3. + ph, vz * 40. - time * 1.1)); float dh = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
        float dust = smoothstep(.92, 1., dh) * .5; // 光の中に舞うちり
        float mott = .45 + .55 * sin(vz * 8. - time * .5 + ph * 2.) * sin(vz * 3.3 + ph); // 明暗のむら
        float band = .5 + .5 * sin(ang * 24. + ph * 3. + vz * 1.5 - time * .3), band2 = .5 + .5 * sin(ang * 9. - ph * 2. + vz * 2. + time * .2); // 縦に細かい明暗のすじ（オーロラの帯）
        float fl = .5 + .5 * sin(vz * 15. + time * 3.6 + ang * 2. + ph), fl2 = .5 + .5 * sin(vz * 6. + time * 2.2 - ph * 2.); // 筋が上から下へ流れ落ち続ける
        float streak = (.3 + .7 * band * (.45 + .55 * band2)) * mott * (.55 + .3 * fl + .15 * fl2) * 1.5 + dust;
        float flow = .5 + .5 * sin(vz * 6. - time * 1.6 + ph * 2.);
        vec3 col = mix(mix(vec3(.95, .9, .7), vec3(1., .72, .18), mixY + smoothstep(.75, 1., vz) * .15), vec3(.9, .55, .08), band2 * .55); // 白・黄・金の濃淡（1以下で白に飽和させない）
        float fade = smoothstep(0., .3, vz) * (.5 + .5 * vz); // 上が明るく、下は地面の近くで溶けて消える
        gl_FragColor = vec4(col, alpha * op * f * (.35 + streak * .75) * fade); }` }));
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
        q.xy *= 2.1 - 1.4 * vz; // 薄明光線：雲間の根元は細く、下へ向かって広がる
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(q, 1.); n = normalize(normalMatrix * mat3(instanceMatrix) * vec3(position.xy, 0.)); e = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 n, e; varying float vz, a, p; varying vec2 lp; uniform float time;
      void main(){ float f = smoothstep(.0, .45, pow(abs(dot(normalize(n), normalize(e))), .9));
        vec2 cell = floor(vec2(lp.x * 2.5 + p, vz * 38. - time * 1.2)); float dh = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
        float dust = smoothstep(.9, 1., dh) * 1.3; // 光の中に舞うちり
        float mott = .5 + .5 * sin(vz * 9. - time * .6 + p * 2.) * sin(vz * 3.7 + p);
        float g = .5 + .5 * sin(p * 2.3 + vz * 1.2); // 白と黄色の2系統（動かない）
        vec3 col = mix(vec3(.95, .9, .72), vec3(1., .7, .16), g);
        float fade = smoothstep(0., .32, vz) * (.45 + .55 * vz);
        gl_FragColor = vec4(col, a * f * fade * ((.2 + .8 * (.5 + .5 * sin(atan(lp.y, lp.x) * 14. + p * 3. + vz * 1.2))) * (.4 + .6 * mott) * (.6 + .4 * sin(vz * 12. + time * 2.8 + p * 2.)) + dust * f * .4)); }` }), N);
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
  const drift = softMotes(scene, LIGHT ? 50 : 90, { order: -1 }), haze = softMotes(scene, 34, { order: -2 });
  const NR = 11, ray = rays(scene, NR, -1.5), clouds = softMotes(scene, LIGHT ? 70 : 110, { order: -1.8 }), NF = LIGHT ? 16 : 28, fog = softMotes(scene, NF, { order: -2.5 }), NF2 = LIGHT ? 12 : 20, fog2 = softMotes(scene, NF2, { order: -1.6 }), NC2 = LIGHT ? 10 : 16, cloud2 = softMotes(scene, NC2 * 5, { order: -1.55 }); // 背景：雲間からさす細い光の帯（カードより下の層）と金色の雲
  const mainP = pillars(scene, 1, 3.2)[0], tgtP = pillars(scene, 1, 3.3)[0]; // 神の宣告に降りる柱／無効にされる札に降りる柱
  const sparks = softMotes(scene, LIGHT ? 200 : 300, { order: 3.4 }), orbs = softMotes(scene, LIGHT ? 90 : 150, { order: 3.5 });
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
  const RP = []; for (let tries = 0; RP.length < 11 && tries < 800; tries++) { const n = RP.length, own = n >= 2 && n % 2 === 0, x = board.x + (Math.random() - .5) * board.w * .9, y = board.y + (n < 2 ? (Math.random() - .5) * .5 : own ? -.35 + Math.random() * .3 : .02 + Math.random() * .3) * board.h; if (RP.every(r => Math.hypot(r.x - x, r.y - y) > board.w * (tries < 400 ? .13 : .07))) RP.push({ x, y, r: n < 2 ? .24 : .07 }); } // 太い2本＋細い9本（相手側5・自分側4）

  const draw = t => {
    const time = Math.max(0, t) / 1000;
    const dark = io(seg(t, DARK, 900)) * (1 - io(seg(t, END - 1500, END - 300)));
    bg.u.time.value = time; bg.u.alpha.value = .98 * dark; bg.u.fill.value = io(seg(t, 300, 1500)); bg.m.visible = dark > .002; bg.m.position.set(board.x, board.y, 0);
    let shake = 0, decX = to.x, decY = to.y, decZ = .5;

    drift.begin(); haze.begin();
    if (dark > .002) {
      for (let i = 0, n = LIGHT ? 50 : 90; i < n; i++) { // 上から降りてくる光の粒（ゆっくり）
        const h = (H(i + 1) * 4 + time * (.2 + H(i + 2) * .3)) % 4, a = H(i + 3) * 6.283 + time * (.1 + H(i + 4) * .2);
        drift.put(board.x + Math.cos(a) * (.4 + H(i + 5) * 3.4), Math.max(yMin, board.y + (H(i + 6) - .4) * board.h * .5 + Math.sin(a) * .8), .1 + (4 - h) * 1.5, .04 + H(i + 7) ** 3 * .1, i % 3 ? BLUE : GOLD, dark * Math.sin(h / 4 * Math.PI) * .55);
      }
      for (let i = 0; i < 34; i++) { const h = (H(i + 810) * 3 + time * .15) % 3; haze.put(board.x + (H(i + 811) - .5) * board.w * .95, Math.max(yMin, board.y + (H(i + 812) - .35) * board.h * .55), .2 + h * .7, 1.3 + H(i + 813) * 1.6, i % 3 ? [.08, .2, .6] : [.45, .34, .08], dark * Math.sin(h / 3 * Math.PI) * .07); }
    }
    clouds.begin(); // 金色の雲（ふくらみのある塊をいくつか寄せたもの）。上ほど明るい
    if (dark > .002) for (let i = 0; i < (LIGHT ? 14 : 22); i++) {
      const cx = board.x + (H(i + 900) - .5) * board.w * 1.7 + Math.sin(time * .08 + i) * .5, cy = board.y + board.h * (.02 + H(i + 901) * .55), top = Math.min(1, Math.max(0, (cy - board.y) / (board.h * .45))), z = .3 + H(i + 902) * 1.8, sz = 1.4 + H(i + 903) * 1.5;
      for (let j = 0; j < 5; j++) clouds.put(cx + (j - 2) * sz * .32 + (H(i * 7 + j) - .5) * .4, cy + (H(i * 7 + j + 3) - .5) * sz * .3, z + (H(i * 7 + j + 6) - .5) * .4, sz * (.55 + H(i * 7 + j + 9) * .5), j % 3 ? [1.1, .75, .2] : [1., .8, .45], dark * (.05 + top * .06) * (.8 + .2 * Math.sin(time * .5 + i + j)));
    }
    clouds.end();
    fog.begin(); // 立体の霧：ふくらみのある大きな塊がゆっくり漂う。天（上）ほど明るく、下は青く沈む。カードの文字が読める薄さ
    if (dark > .002) for (let i = 0; i < NF; i++) {
      const y = board.y + (H(i + 951) - .45) * board.h * .95 + Math.cos(time * .09 + i) * .5, top = Math.min(1, Math.max(0, (y - board.y) / board.h + .5));
      fog.put(board.x + (H(i + 950) - .5) * board.w * 1.5 + Math.sin(time * .12 + i * 1.7) * .8, y, .25 + H(i + 952) * .9, 2 + H(i + 953) * 1.8, top > .55 ? [.9, .85, .65] : [.45, .55, .8], dark * (.01 + top * .02) * (.8 + .2 * Math.sin(time * .4 + i)));
    }
    fog.end();
    fog2.begin(); // レイヤー2の霧：枠の上・カードの下に低く浮かぶ立体の霧。枠線が読める薄さ
    if (dark > .002) for (let i = 0; i < NF2; i++) fog2.put(board.x + (H(i + 960) - .5) * board.w * 1.2 + Math.sin(time * .15 + i * 2.1) * .6, board.y + (H(i + 961) - .5) * board.h * .8 + Math.cos(time * .11 + i) * .4, .12 + H(i + 962) * .35, 1.5 + H(i + 963) * 1.3, i % 3 ? [.8, .8, .7] : [.9, .8, .55], dark * .014 * (.75 + .25 * Math.sin(time * .5 + i)));
    fog2.end();
    cloud2.begin(); // 枠の上（レイヤー2）の金色の雲：大きなふくらみの塊を、枠の上のフィールド全体に点在させる。上が明るく下が暗い金色。カードの下
    if (dark > .002) for (let i = 0; i < NC2; i++) {
      const rows = Math.ceil(NC2 / 4), cx = board.x + (((i % 4) + .5) / 4 - .5) * board.w * 1.15 + (H(i + 970) - .5) * 1.2 + Math.sin(time * .1 + i * 1.9) * .5, cy = board.y + ((((i / 4) | 0) + .5) / rows - .5) * board.h * .85 + (H(i + 971) - .5) * 1.2 + Math.cos(time * .08 + i) * .3, z = .12 + H(i + 972) * .45, sz = 1.5 + H(i + 973) * 1.2;
      for (let j = 0; j < 5; j++) { const dy = (j % 2 ? .22 : -.1) * sz + (H(i * 5 + j + 3) - .5) * .25 * sz, up = (j % 2 ? 1 : 0); cloud2.put(cx + (j - 2) * sz * .38 + (H(i * 5 + j) - .5) * .3, cy + dy, z + up * .1, sz * (.55 + H(i * 5 + j + 7) * .45), up ? [1.5, 1.15, .5] : [.8, .5, .12], dark * (up ? .22 : .26) * (.8 + .2 * Math.sin(time * .5 + i + j))); }
    }
    cloud2.end();
    drift.end(); haze.end();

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
      sparks.begin();
    } else { orbs.end(); tgtP(0, 0, 0, 0, 0, 0, 0); }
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
      ray.put(A, thick ? P : P.set(lerp(A.x, r.x, g), r.y, lerp(9, .1, g)), r.r, dark * f * (thick ? g : 1) * flick(i * 5 + 30, time) * (thick ? .5 : .42) * (1 - gone * .8) * (1 - bye), i * 1.7);
    }
    ray.end();
    flash(A.set(foeAt.x, foeAt.y, .6), .6 + out(seg(t, STRIKE, STRIKE + 700)) * 3.2, (t > STRIKE && t < STRIKE + 700) ? (1 - seg(t, STRIKE, STRIKE + 700)) * .2 : 0);
    st.render(shake);
  };

  const layout = (W_, H_, buf) => st.layout(W_, H_, buf);
  return {
    end: END, layout, draw, low: [bg.m, drift.mesh, haze.mesh, ray.mesh, clouds.mesh, fog.mesh, fog2.mesh, cloud2.mesh],
    arrive: (ctx.targets || []).map(() => ARRIVE),
    white: t => Math.max(.3 * Math.pow(seg(t, STRIKE, MELT - 150), 1.5), io(seg(t, MELT - 120, MELT + 90))) * (1 - io(seg(t, MELT + 380, MELT + 1700))), // 明転：徐々に白くなり、最後に一気に全画面白、白から戻る
    // 明転：相手の札を打つ光で画面が白くなり、白の中で札が消え、白から戻る
    light: t => 1 - .85 * io(seg(t, DARK, 900)) * (1 - io(seg(t, END - 1500, END - 300))),
    cues: { thin: Array.from({ length: 9 }, (_, i) => (RAYS + i * 250) / 1000), rise: RISE / 1000, turn: [(LOCK - 200) / 1000, (LOCK + 1300) / 1000], beam: (STRIKE - 450) / 1000, strike: STRIKE / 1000, melt: MELT / 1000, back: BACK / 1000, end: END / 1000 },
    warm: [300, 1200, 2300, 3300, 4300, 5700, 7500, 8300, 9500],
  };
}
