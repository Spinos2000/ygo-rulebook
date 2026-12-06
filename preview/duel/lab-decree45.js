// 神の宣告（段階①アニメーション、効果音は次の段階）。傾く卓の見本 lab-45.html?card=decree（モンスターの召喚を無効）／&kind=st（魔法・罠の発動を無効）で使う。
// 流れ：画面が暗くなり天から太い光の柱が差し込む → 表向きの神の宣告に青白い柱が降り、ふわふわ浮く（自分へ裏を向けたまま）→ 無効にする相手の札の方へ向く
//      → 相手の札は起き上がって立つ（相手に裏を向ける）→ 太い柱が降り、同じ色のオーブになって消えていく。青を基調に黄色の光を織り交ぜる。
// 6素材：メイン背景＝暗くなった画面と天の奥行き／背景エフェクト＝天から差し込む立体の光の柱・漂う光の粒ともや／メインオブジェクト＝浮かんで相手の札へ向く神の宣告
//      ／その横＝神の宣告に降りる青白い柱と浮く時の淡い光／サブ＝無効にされる相手の札（立つ）／メインエフェクト＝その札に降りる太い柱と、オーブになって消える演出・揺れ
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
const DARK = 150, PILL = 600, RISE = 500, LOCK = 1900, STAND = 2000, STRIKE = 2900, MELT = 3300, GONE = 4500, ARRIVE = 5000, BACK = 5300, END = 6900;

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
    vertexShader: `varying vec3 nn, e; varying float vz, ang; uniform float wide; void main(){ vz = position.z + .5; ang = atan(position.y, position.x);
      vec4 mv = modelViewMatrix * vec4(position, 1.); nn = normalize(normalMatrix * vec3(position.x, position.y, 0.)); e = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 nn, e; varying float vz, ang; uniform float time, alpha, soft, op, ph, mixY;
      void main(){ float f = pow(abs(dot(normalize(nn), normalize(e))), soft);
        float streak = .6 + .4 * sin(ang * 3. + vz * 5. - time * 1.1 + ph) * sin(ang * 2. - time * .6 + ph * 1.7);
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
  const bgP = pillars(scene, LIGHT ? 6 : 10, -1.5); // 背景：天から差し込む柱（カードより下の層）
  const mainP = pillars(scene, 1, 3.2)[0], tgtP = pillars(scene, 1, 3.3)[0]; // 神の宣告に降りる柱／無効にされる札に降りる柱
  const sparks = softMotes(scene, LIGHT ? 200 : 300, { order: 3.4 }), orbs = softMotes(scene, LIGHT ? 70 : 110, { order: 3.5 });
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
  // 背景の柱の立つ場所：盤の相手側〜中ほどの高さに、左右ばらばらに（手札の高さより下には置かない）
  const PX = (LIGHT ? [-.46, -.28, -.08, .12, .32, .5] : [-.48, -.36, -.22, -.08, .06, .2, .33, .44, .52, -.15]).map((f, i) => [board.x + f * board.w, board.y + (H(i + 5) - .3) * board.h * .5 + .6]);
  const yMin = board.y - board.h * .4;
  const P = V(0, 0, 0);

  const draw = t => {
    const time = Math.max(0, t) / 1000;
    const dark = io(seg(t, DARK, 900)) * (1 - io(seg(t, END - 1500, END - 300)));
    bg.u.time.value = time; bg.u.alpha.value = .98 * dark; bg.u.fill.value = io(seg(t, 300, 1500)); bg.m.visible = dark > .002; bg.m.position.set(board.x, board.y, 0);
    let shake = 0;

    // 背景エフェクト：天から差し込む太い光の柱。順に降りてきて、長くとどまり、終わりに消える
    PX.forEach(([x, y], i) => {
      const grow = io(seg(t, PILL + i * 170, PILL + i * 170 + 900)), gone = io(seg(t, END - 1700 + i * 80, END - 500));
      const sway = Math.sin(time * .6 + i * 2.3) * .18, breath = .75 + .25 * Math.sin(time * 1.3 + i * 1.7);
      bgP[i](x + sway, Math.max(yMin, y), 8.2 * (1 - grow), 9, (.3 + H(i + 9) * .22) * (1 - gone * .3), .22 * grow * (1 - gone) * breath, time + i, .45);
    });
    drift.begin(); haze.begin();
    if (dark > .002) {
      for (let i = 0, n = LIGHT ? 50 : 90; i < n; i++) { // 上から降りてくる光の粒（ゆっくり）
        const h = (H(i + 1) * 4 + time * (.2 + H(i + 2) * .3)) % 4, a = H(i + 3) * 6.283 + time * (.1 + H(i + 4) * .2);
        drift.put(board.x + Math.cos(a) * (.4 + H(i + 5) * 3.4), Math.max(yMin, board.y + (H(i + 6) - .4) * board.h * .5 + Math.sin(a) * .8), .1 + (4 - h) * 1.5, .04 + H(i + 7) ** 3 * .1, i % 3 ? BLUE : GOLD, dark * Math.sin(h / 4 * Math.PI) * .55);
      }
      for (let i = 0; i < 34; i++) { const h = (H(i + 810) * 3 + time * .15) % 3; haze.put(board.x + (H(i + 811) - .5) * board.w * .95, Math.max(yMin, board.y + (H(i + 812) - .35) * board.h * .55), .2 + h * .7, 1.3 + H(i + 813) * 1.6, i % 3 ? [.08, .2, .6] : [.45, .34, .08], dark * Math.sin(h / 3 * Math.PI) * .07); }
    }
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
      const cx = cast.holder.position.x, cy = cast.holder.position.y, cz = cast.holder.position.z;
      const pl = io(seg(t, 900, 1700)) * (1 - io(seg(t, BACK - 200, BACK + 500)));
      mainP(cx, cy, 8.2 * (1 - pl), 9, .38 + .03 * Math.sin(time * 5), .85 * pl, time, .35);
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
      const rise = io(seg(t, STAND, STAND + 800)), hit = seg(t, STRIKE, STRIKE + 400), melt = seg(t, MELT, GONE - 300);
      foe.holder.quaternion.copy(Q0.identity()).slerp(stand(toMe, Qs), rise);
      const tr = (1 - melt) * io(seg(t, STRIKE - 100, STRIKE + 300)) * .035;
      const fx_ = foeAt.x + Math.sin(t / 23) * tr, fy_ = foeAt.y + Math.cos(t / 31) * tr * .6, fz_ = .09 + rise * (CH * kf * .5 + .35) + Math.sin(t / 600) * .05 * rise + out(melt) * .5;
      foe.holder.position.set(fx_, fy_, fz_); foe.card.rotation.set(0, 0, 0); foe.card.scale.setScalar(kf * (1 + .18 * rise));
      const fade = 1 - seg(melt, .25, 1);
      foe.card.opacity(t >= 0 && fade > 0 ? fade : 0);
      // メインエフェクト：太い光の柱が降りて札を打つ
      const pl = io(seg(t, STRIKE - 450, STRIKE)) * (1 - io(seg(t, GONE - 500, GONE + 300)));
      tgtP(foeAt.x, foeAt.y, 8.2 * (1 - pl), 9, .5 + .05 * Math.sin(time * 6) + hit * .1, .95 * pl, time, .4);
      tHalo(A.set(foeAt.x, foeAt.y, fz_), 1.2 + melt * 1.2, (.2 * rise + .5 * Math.sin(Math.min(1, hit) * Math.PI)) * (1 - io(seg(t, GONE - 400, GONE + 200))) * (t > STAND ? 1 : 0));
      shake = Math.max(shake, .16 * Math.max(0, 1 - (t - STRIKE) / 520) * (t > STRIKE ? 1 : 0) + .05 * Math.sin(Math.PI * melt) * (melt > 0 && melt < 1 ? 1 : 0));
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
    flash(A.set(foeAt.x, foeAt.y, .6), .5 + out(seg(t, STRIKE, STRIKE + 500)) * 1.6, (t > STRIKE && t < STRIKE + 500) ? (1 - seg(t, STRIKE, STRIKE + 500)) * .22 : 0);
    st.render(shake);
  };

  const layout = (W_, H_, buf) => st.layout(W_, H_, buf);
  return {
    end: END, layout, draw, low: [bg.m, drift.mesh, haze.mesh, ...bgP.flatMap(f => f.meshes)],
    arrive: (ctx.targets || []).map(() => ARRIVE),
    light: t => 1 - .8 * io(seg(t, DARK, 900)) * (1 - io(seg(t, END - 1500, END - 300))),
    warm: [300, 1500, 2300, 3000, 3800, 5400],
  };
}
