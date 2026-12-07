// 神の宣告（段階①アニメーション、効果音は次の段階）。傾く卓の見本 lab-45.html?card=decree（モンスターの召喚を無効）／&kind=st（魔法・罠の発動を無効）で使う。
// 流れ：画面が暗くなり、金色の雲間から細い光が無数にさす（オーロラのように揺らぐ）→ 細い光がゆっくり神の宣告へ集まってさし、宣告がふわふわ浮く（自分へ裏を向けたまま）→ 無効にする相手の札の方へ向く
//      → 相手の札は起き上がって立つ（相手に裏を向ける）→ 最後に一番強く太い光がその札に降り注ぎ、同じ色のオーブになって消滅する。青を基調に金の光を織り交ぜる。
// 6素材：メイン背景＝金色の雲をちりばめた、上が明るい天／背景エフェクト＝雲間からさす細い無数の立体の光の帯（オーロラ状に揺れる）・降りる光の粒ともや／メインオブジェクト＝浮かんで相手の札へ向く神の宣告
//      ／その横＝神の宣告に降りる青白い柱と浮く時の淡い光／サブ＝無効にされる相手の札（立つ）／メインエフェクト＝最後に一番強い太い光とオーブになって消滅する演出・揺れ
import { THREE, LIGHT } from './lab-3d.js';
import { seg, io, out, lerp } from './lab-common.js';
import { begin, stage, tex, makeCard, CW, CH, cardBack, at3d, V } from './lab-momo.js?v=20261205230933';
import { softMotes } from './lab-soft.js?v=20261205230933';

const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };
const BLUE = [.55, 1.15, 2.4], PALE = [1.3, 1.8, 2.5], GOLD = [2.4, 1.75, .45], WHITE = [2.2, 2.1, 1.9];
const NOISE = `float hash(vec3 p){ p = fract(p * .1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
  float noise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }`;

// 時刻（ms）。0＝発動モーションの後
const DARK = 150, RAYS = 400, GATHER = 1700, RISE = 1500, LOCK = 3000, STAND = 3300, STRIKE = 4600, MELT = 4950, GONE = 6400, ARRIVE = 6800, BACK = 6900, END = 8700;

/** メイン背景：暗い深い青の天。奥（上）ほど淡く、金の光がにじむ */
function sky(scene) {
  const u = { time: { value: 0 }, alpha: { value: 0 }, fill: { value: 0 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(22, 26, LIGHT ? 30 : 56, LIGHT ? 38 : 72), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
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
      p.xy += vec2(sin(vz * 4. - time * .9 + ph), cos(vz * 3. - time * .7 + ph * 1.6)) * .22 * smoothstep(0., .4, vz); // ゆるい揺らぎ
      vec4 mv = modelViewMatrix * vec4(p, 1.); nn = normalize(normalMatrix * vec3(position.x, position.y, 0.)); e = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 nn, e; varying float vz, ang; varying vec2 lp; uniform float time, alpha, soft, op, ph, mixY;
      void main(){ float f = pow(abs(dot(normalize(nn), normalize(e))), soft);
        vec2 cell = floor(vec2(lp.x * 3. + ph, vz * 40. - time * 1.1)); float dh = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
        float dust = smoothstep(.92, 1., dh) * 1.4; // 光の中に舞うちり
        float mott = .55 + .45 * sin(vz * 8. - time * .5 + ph * 2.) * sin(vz * 3.3 + ph); // 明暗のむら
        float streak = (.6 + .4 * sin(ang * 3. + vz * 5. - time * 1.1 + ph) * sin(ang * 2. - time * .6 + ph * 1.7)) * mott + dust;
        float flow = .5 + .5 * sin(vz * 6. - time * 1.6 + ph * 2.);
        vec3 col = mix(vec3(.55, 1.15, 2.4), vec3(2.4, 1.75, .45), flow * mixY + smoothstep(.75, 1., vz) * .15) * (.55 + streak * .35);
        float fade = smoothstep(0., .3, vz) * (.5 + .5 * vz); // 上が明るく、下は地面の近くで溶けて消える
        gl_FragColor = vec4(col, alpha * op * f * (.5 + streak * .6) * fade); }` }));
  return Array.from({ length: n }, (_, i) => {
    const g = new THREE.Group(); scene.add(g);
    const meshes = [mk(.55, 1.2, .95, i * 2.1), mk(1, 1.7, .7, i * 1.3 + 1), mk(1.9, 2.8, .42, i * .7 + 2)].map((m, j) => { m.scale.set(1, 1, 1); m.renderOrder = order + j * .01; m.frustumCulled = false; g.add(m); return m; });
    const fn = (x, y, zb, zt, r, a, time, mixY = .3) => {
      g.visible = a > .01 && zt - zb > .05 && r > .01; if (!g.visible) return;
      g.position.set(x, y, (zb + zt) / 2);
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
        q.xy += vec2(sin(vz * 4. - time * .9 + ph), cos(vz * 3. - time * .7 + ph * 1.7)) * 2.6 * smoothstep(0., .35, vz);
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(q, 1.); n = normalize(normalMatrix * mat3(instanceMatrix) * vec3(position.xy, 0.)); e = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 n, e; varying float vz, a, p; varying vec2 lp; uniform float time;
      void main(){ float f = pow(abs(dot(normalize(n), normalize(e))), 1.9);
        vec2 cell = floor(vec2(lp.x * 2.5 + p, vz * 38. - time * 1.2)); float dh = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
        float dust = smoothstep(.9, 1., dh) * 1.3; // 光の中に舞うちり
        float mott = .5 + .5 * sin(vz * 9. - time * .6 + p * 2.) * sin(vz * 3.7 + p);
        float k = .5 + .5 * sin(vz * 6. - time * 1.1 + p), g = smoothstep(.55, .95, .5 + .5 * sin(p * 2.3 + time * .35 + vz * 2.));
        vec3 col = mix(mix(vec3(.45, 1., 2.3), vec3(.5, 1.9, 1.7), k), vec3(2.3, 1.7, .5), g);
        float fade = smoothstep(0., .32, vz) * (.45 + .55 * vz);
        gl_FragColor = vec4(col, a * f * fade * ((.45 + .55 * mott) * (.75 + .25 * sin(time * 1.7 + p * 3. + vz * 4.)) + dust * f)); }` }), N);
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
  return (p, s, a) => { m.visible = a > .005 && s > .01; if (!m.visible) return; m.position.copy(p); m.scale.setScalar(s); u.alpha.value = a; };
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
  const NR = LIGHT ? 16 : 28, ray = rays(scene, NR, -1.5), clouds = softMotes(scene, LIGHT ? 70 : 110, { order: -1.8 }); // 背景：雲間からさす細い光の帯（カードより下の層）と金色の雲
  const mainP = pillars(scene, 1, 3.2)[0], tgtP = pillars(scene, 1, 3.3)[0]; // 神の宣告に降りる柱／無効にされる札に降りる柱
  const sparks = softMotes(scene, LIGHT ? 200 : 300, { order: 3.4 }), orbs = softMotes(scene, LIGHT ? 90 : 150, { order: 3.5 });
  const halo = glow(scene, [.45, .9, 2.2], 3.1), halo2 = glow(scene, [2., 1.5, .4], 3.15), tHalo = glow(scene, [.6, 1.1, 2.3], 3.25), flash = glow(scene, [1.6, 1.8, 2.3], 4);
  const make = face => { const holder = new THREE.Group(), card = makeCard(tex(face), back); holder.add(card); scene.add(holder); return { holder, card }; };
  const cast = ctx.cast ? make(ctx.cast.face) : null;
  const foe = tg ? make(tg.face) : null;
  const A = V(0, 0, 0), UP = V(0, 0, 1), Q0 = new THREE.Quaternion(), Qs = new THREE.Quaternion(), M4 = new THREE.Matrix4(), R3 = V(0, 0, 0), N3 = V(0, 0, 0);
  /** 立つ向き：札の絵の面が角度 a（卓の面の上）を向き、札の上は高さ方向 */
  const stand = (a, q) => { N3.set(Math.cos(a), Math.sin(a), 0); R3.copy(UP).cross(N3); M4.makeBasis(R3, UP, N3); return q.setFromRotationMatrix(M4); };
  const to = ctx.cast ? ctx.cast.to : { x: board.x, y: board.y - 1.3, w: .8 }, gyMine = ctx.cast ? ctx.cast.gy : to;
  const foeAt = tg ? tg.at : { x: board.x, y: board.y + 1.6, w: .8, h: 1.1 };
  const toFoe = Math.atan2(foeAt.y - to.y, foeAt.x - to.x), toMe = toFoe + Math.PI;
  const kc = to.w / CW, kf = Math.min(foeAt.w, foeAt.h || foeAt.w * 1.4) / CW;
  const yMin = board.y - board.h * .4;
  const P = V(0, 0, 0);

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
      for (let j = 0; j < 5; j++) clouds.put(cx + (j - 2) * sz * .32 + (H(i * 7 + j) - .5) * .4, cy + (H(i * 7 + j + 3) - .5) * sz * .3, z + (H(i * 7 + j + 6) - .5) * .4, sz * (.55 + H(i * 7 + j + 9) * .5), j % 3 ? [2.2, 1.55, .4] : [1.9, 1.5, .85], dark * (.05 + top * .07) * (.8 + .2 * Math.sin(time * .5 + i + j)));
    }
    clouds.end();
    drift.end(); haze.end();

    // メインオブジェクト：神の宣告。表で現れ、ふわふわ浮き上がり、自分へ裏を向けたまま相手の札の方へ向く。終わりに墓地へ
    if (cast) {
      const up = io(seg(t, RISE, RISE + 1000)), turn = io(seg(t, LOCK, LOCK + 800)), outK = io(seg(t, BACK, END - 350)), p = up * (1 - outK), hop = Math.sin(outK * Math.PI) * 1.2;
      const a = Math.PI / 2 + (toFoe - Math.PI / 2) * turn + .32 * Math.sin(t / 360) * (1 - turn) * up; // 初めは自分と同じ向き（背を向けたまま）、相手の札へ向く
      cast.holder.quaternion.copy(Q0.identity()).slerp(stand(a, Qs), p);
      const bob = Math.sin(t / 520) * .12 * p, h = p * (CH * kc * .6 * 1.25 + .5);
      cast.holder.position.set(lerp(to.x, gyMine.x, outK), lerp(to.y, gyMine.y, outK), .09 + h + bob + hop);
      cast.card.rotation.set(0, 0, 0); cast.card.scale.setScalar(lerp(kc * (1 + .25 * up), gyMine.w / CW, outK));
      cast.card.opacity(t >= 0 && outK < 1 ? 1 : 0);
      // メインオブジェクトエフェクト：青白い柱が降りて宣告の札を貫き、淡い光が札を包む
      const cx = cast.holder.position.x, cy = cast.holder.position.y, cz = cast.holder.position.z; decX = cx; decY = cy; decZ = cz;
      const pl = io(seg(t, GATHER + 200, GATHER + 1600)) * (1 - io(seg(t, BACK - 200, BACK + 500)));
      mainP(cx, cy, 8.2 * (1 - pl), 9, .38 + .03 * Math.sin(time * 5), .4 * pl, time, .35);
      halo(A.set(cx, cy, cz), 1.3 + .1 * Math.sin(time * 3), .24 * up * (1 - outK) * (.8 + .2 * Math.sin(time * 4)));
      halo2(A.set(cx, cy, cz + .1), .95, .22 * up * (1 - outK) * (.7 + .3 * Math.sin(time * 5 + 1)));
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
      const tr = (1 - melt) * io(seg(t, STRIKE - 100, STRIKE + 300)) * .035;
      const fx_ = foeAt.x + Math.sin(t / 23) * tr, fy_ = foeAt.y + Math.cos(t / 31) * tr * .6, fz_ = .09 + rise * (CH * kf * .5 + .35) + Math.sin(t / 600) * .05 * rise + out(melt) * .5;
      foe.holder.position.set(fx_, fy_, fz_); foe.card.rotation.set(0, 0, 0); foe.card.scale.setScalar(kf * (1 + .18 * rise));
      const fade = 1 - seg(melt, .25, 1);
      foe.card.opacity(t >= 0 && fade > 0 ? fade : 0);
      // メインエフェクト：太い光の柱が降りて札を打つ
      const pl = io(seg(t, STRIKE - 450, STRIKE)) * (1 - io(seg(t, GONE - 500, GONE + 300)));
      tgtP(foeAt.x, foeAt.y, 8.2 * (1 - pl), 9, .8 + .06 * Math.sin(time * 6) + hit * .25, 1.5 * pl, time, .5);
      tHalo(A.set(foeAt.x, foeAt.y, fz_), 1.2 + melt * 1.2, (.2 * rise + .5 * Math.sin(Math.min(1, hit) * Math.PI)) * (1 - io(seg(t, GONE - 400, GONE + 200))) * (t > STAND ? 1 : 0));
      shake = Math.max(shake, .3 * Math.max(0, 1 - (t - STRIKE) / 700) * (t > STRIKE ? 1 : 0) + .05 * Math.sin(Math.PI * melt) * (melt > 0 && melt < 1 ? 1 : 0));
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
    // 細い無数の光：最初は天から広くさし、ゆっくり神の宣告へ集まり、最後は強い一撃のために相手の札へ集まる
    ray.begin(time);
    for (let i = 0; i < NR; i++) {
      const g = io(seg(t, RAYS + i * 40, RAYS + i * 40 + 1100)), c = io(seg(t, GATHER, GATHER + 1800)), k = io(seg(t, STRIKE - 800, STRIKE - 150)), gone = io(seg(t, STRIKE + 600, STRIKE + 1500)) , bye = io(seg(t, END - 1700, END - 500));
      const b0x = board.x + (H(i + 20) - .5) * board.w * .95, b0y = Math.max(yMin, board.y + (H(i + 21) - .3) * board.h * .5 + .6);
      const dx = decX + (H(i + 22) - .5) * .6, dy = decY + (H(i + 23) - .5) * .35, dz = Math.max(.15, decZ + (H(i + 24) - .5) * 1.1);
      const fx2 = foeAt.x + (H(i + 25) - .5) * .5, fy2 = foeAt.y + (H(i + 26) - .5) * .3, fz2 = .3 + H(i + 27) * 1.0;
      const bx = lerp(lerp(b0x, dx, c), fx2, k), by = lerp(lerp(b0y, dy, c), fy2, k), bz = lerp(lerp(.1, dz, c), fz2, k);
      const ci = i % (LIGHT ? 14 : 22), ccx = board.x + (H(ci + 900) - .5) * board.w * 1.7 + Math.sin(time * .08 + ci) * .5; // 根元は金色の雲の切れ目の位置に合わせ、ななめに少しずつ角度を変えてほぼ平行に並べる
      A.set(ccx + (b0x - board.x) * .1 + 1.3 + (H(i + 28) - .5) * .5, by + 1.5 + H(i + 29) * .8, 9); P.set(bx, by, bz);
      ray.put(A, P.set(lerp(A.x, bx, g), lerp(A.y, by, g), lerp(9, bz, g)), .045 + H(i + 30) * .06, dark * (.19 + .15 * c) * (1 - gone * .8) * (1 - bye), i * 1.7);
    }
    ray.end();
    flash(A.set(foeAt.x, foeAt.y, .6), .6 + out(seg(t, STRIKE, STRIKE + 700)) * 3.2, (t > STRIKE && t < STRIKE + 700) ? (1 - seg(t, STRIKE, STRIKE + 700)) * .4 : 0);
    st.render(shake);
  };

  const layout = (W_, H_, buf) => st.layout(W_, H_, buf);
  return {
    end: END, layout, draw, low: [bg.m, drift.mesh, haze.mesh, ray.mesh, clouds.mesh],
    arrive: (ctx.targets || []).map(() => ARRIVE),
    light: t => 1 - .8 * io(seg(t, DARK, 900)) * (1 - io(seg(t, END - 1500, END - 300))),
    warm: [300, 1200, 2300, 3300, 4300, 4800, 5600, 7000],
  };
}
