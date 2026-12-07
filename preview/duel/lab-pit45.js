// 奈落の落とし穴（段階①アニメーション、効果音は次の段階）。傾く卓の見本 lab-45.html?card=pit（相手のモンスター1体を除外）で使う。
// 流れ：伏せ札がめくれて発動 → 画面が青と紺に暗くなる → 相手のモンスターの足元に、立体の漏斗状のワームホールが開く（縁は青・紺、底へ向かって赤黒いグラデーション）
//      → 青と紺の炎のような気がゆらぎながら渦を巻いて赤黒い底へ吸い込まれる → モンスターが回りながら穴へ引きずり込まれて消える（除外）→ 穴が閉じ、発動した罠は自分の墓地へ
// 6素材：メイン背景＝青と紺に暗くなる天と、赤黒い底へ続く奥行き／背景エフェクト＝青と紺の炎のような気（立体の塊）が穴へ吸い込まれる／メインオブジェクト＝ワームホール（立体の漏斗・赤黒い底）
//      ／その横＝穴の縁と底の光・吸い込まれる渦／サブ＝吸い込まれる相手のモンスター／メインエフェクト＝引きずり込まれて消える演出（除外）と穴が閉じる演出
import { THREE, LIGHT } from './lab-3d.js';
import { seg, io, out, lerp } from './lab-common.js';
import { begin, stage, tex, makeCard, CW, CH, cardBack, at3d, V } from './lab-momo.js?v=20261205230933';
import { softMotes } from './lab-soft.js?v=20261205230933';

const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };
const BLUE = [.25, .55, 1.15], NAVY = [.1, .2, .75], RED = [.95, .1, .08], DARKRED = [.5, .03, .05];
const NOISE = `float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }`;

// 時刻（ms）。0＝発動モーションの後
const DARK = 150, OPEN = 800, WISP = 1300, SHAKE = 2300, PULL = 2800, VANISH = 4300, CLOSE = 4700, BACK = 5600, END = 7200;

/** メイン背景：青と紺に暗くなる天。下へ向かうほど暗く沈む */
function sky(scene) {
  const u = { time: { value: 0 }, alpha: { value: 0 }, fill: { value: 0 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(34, 46, LIGHT ? 30 : 56, LIGHT ? 44 : 84), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `varying vec3 c; uniform float time, fill; ${NOISE}
      void main(){ vec2 q = position.xy; float n = n2(q * .35 + vec2(0., time * .2)) * .65 + n2(q * 1. + vec2(time * .3, 3.)) * .35;
        float far = smoothstep(-6., 7., q.y + (n - .5) * 3.);
        vec3 deep = vec3(.004, .008, .06), high = vec3(.02, .07, .3);
        c = mix(deep, high, far * (.55 + n * .5)) * fill * (.3 + .7 * far);
        c += vec3(.06, .02, .0) * (1. - far) * fill; // 下は赤黒い底の気配
        gl_Position = projectionMatrix * modelViewMatrix * vec4(q, -(1. - n) * 1.4 - .3, 1.); }`,
    fragmentShader: 'varying vec3 c; uniform float alpha; void main(){ gl_FragColor = vec4(c, alpha); }' }));
  m.renderOrder = -3; m.frustumCulled = false; scene.add(m);
  return { m, u };
}

/** ワームホール：立体の漏斗（縁が平らなリングに見えないよう、縁へ向かって溶ける）。縁は青・紺、底へ向かって赤黒く。炎のむらが渦を巻いて底へ流れる */
function funnel(scene, R, DEPTH) {
  const pts = []; const N = 26;
  pts.push(new THREE.Vector2(R * 1.14, .06)); // ふくらんだ縁（丸み）
  for (let i = 0; i <= N; i++) { const u = i / N; pts.push(new THREE.Vector2(R * Math.pow(1 - u, 1.75) + .1, -DEPTH * u)); }
  const geo = new THREE.LatheGeometry(pts, LIGHT ? 28 : 48); geo.rotateX(Math.PI / 2);
  const u = { time: { value: 0 }, alpha: { value: 0 }, depth: { value: DEPTH } };
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying float v, ang; varying vec3 n, e; uniform float depth; void main(){ v = clamp(-position.z / depth, 0., 1.); ang = atan(position.y, position.x); vec4 mv = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * vec3(position.x, position.y, 0.)); e = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `varying float v, ang; varying vec3 n, e; uniform float time, alpha; ${NOISE}
      void main(){ float aa = ang + v * 4. - time * 1.5; // 底へ向かって渦を巻く
        float f1 = n2(vec2(cos(aa) * 2.4, sin(aa) * 2.4 + v * 6. - time * 2.6)), f2 = n2(vec2(cos(aa * 2.) * 3. + time * .7, sin(aa * 2.) * 3. + v * 9. - time * 3.4));
        float flame = smoothstep(.35, .95, f1 * .65 + f2 * .45); // 炎のむら
        vec3 navy = vec3(.02, .05, .3), blue = vec3(.2, .45, 1.), red = vec3(.5, .03, .05), black = vec3(.07, 0., .015);
        vec3 base = mix(mix(navy, blue, smoothstep(0., .3, v)), mix(red, black, smoothstep(.75, 1., v)), smoothstep(.35, .75, v)); // 青・紺 → 赤黒い底
        vec3 col = base * (.6 + 1.0 * flame) + vec3(.6, .06, .05) * flame * smoothstep(.5, 1., v) * .6;
        float edge = pow(abs(dot(normalize(n), normalize(e))), .6);
        gl_FragColor = vec4(min(col, vec3(1.25)), alpha * smoothstep(0., .1, v) * (.85 + .15 * edge)); }` }));
  mesh.renderOrder = -1.8; mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh);
  return { mesh, u };
}

/** 光のかたまり（ふちの無い立体・つぶせる） */
function glow(scene, col, order, low) {
  const u = { alpha: { value: 0 }, tint: { value: new THREE.Vector3(...col) } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 n, e; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); n = normalize(normalMatrix * normal); e = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 n, e; uniform vec3 tint; uniform float alpha; void main(){ float f = pow(abs(dot(normalize(n), normalize(e))), 2.6); gl_FragColor = vec4(tint, alpha * f); }' }));
  m.renderOrder = order; scene.add(m); low.push(m);
  return (p, sx, sy, sz, a) => { m.visible = a > .005; if (!m.visible) return; m.position.copy(p); m.scale.set(sx, sy, sz); u.alpha.value = a; };
}

/** targets：除外する相手のモンスター [{ at, face, gy, ban, to }]（1枚）／cast：{ face, from, to, gy } */
export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene } = st;
  const board = at3d(ctx.board) || { x: 0, y: 0, w: 5.6, h: 8 };
  const tg = (ctx.targets || [])[0];
  const back = tex(cardBack());
  const lows = [];
  const bg = sky(scene); lows.push(bg.m);
  const foeAt = tg ? tg.at : { x: board.x, y: board.y + 1.6, w: .8, h: 1.1 };
  const to = ctx.cast ? ctx.cast.to : { x: board.x, y: board.y - 1.3, w: .8 }, gyMine = ctx.cast ? ctx.cast.gy : to;
  const R = Math.max(foeAt.w, foeAt.h || foeAt.w * 1.4) * .95, DEPTH = R * 2.7;
  const hole = funnel(scene, R, DEPTH); lows.push(hole.mesh);
  const NW = LIGHT ? 90 : 150, NB = LIGHT ? 24 : 40;
  const wisps = softMotes(scene, NW, { order: -1.5 }), blobs = softMotes(scene, NB, { order: -1.6 }), drift = softMotes(scene, LIGHT ? 40 : 70, { order: -1.4 }), orbs = softMotes(scene, 40, { order: -1.3 });
  lows.push(wisps.mesh, blobs.mesh, drift.mesh, orbs.mesh);
  const rimGlow = glow(scene, [.12, .3, .9], -1.7, lows), deepGlow = glow(scene, [1.3, .06, .08], -1.65, lows);
  const make = face => { const holder = new THREE.Group(), card = makeCard(tex(face), back); holder.add(card); scene.add(holder); return { holder, card }; };
  const cast = ctx.cast ? make(ctx.cast.face) : null;
  const foe = tg ? make(tg.face) : null;
  if (foe) foe.holder.traverse(o => o.layers.set(1)); // 穴の中へ沈むので、カードより下の面（レイヤー2側）に描く
  const A = V(0, 0, 0);
  const kc = to.w / CW, kf = Math.min(foeAt.w, foeAt.h || foeAt.w * 1.4) / CW;
  const yMin = board.y - board.h * .4;
  const ban = tg ? (tg.ban || tg.gy) : gyMine;

  const draw = t => {
    const time = Math.max(0, t) / 1000;
    const dark = io(seg(t, DARK, 900)) * (1 - io(seg(t, END - 1500, END - 300)));
    bg.u.time.value = time; bg.u.alpha.value = .98 * dark; bg.u.fill.value = io(seg(t, 300, 1400)); bg.m.visible = dark > .002; bg.m.position.set(board.x, board.y, 0);
    const open = io(seg(t, OPEN, OPEN + 1500)) * (1 - io(seg(t, CLOSE, CLOSE + 1100))); // ワームホールの開き具合
    let shake = 0;

    // メインオブジェクト：ワームホール（立体の漏斗）。開く時は小さな口から広がり、底が深くなる
    hole.mesh.visible = open > .01;
    if (hole.mesh.visible) { hole.mesh.position.set(foeAt.x, foeAt.y, 0); hole.mesh.scale.set(open, open, .35 + .65 * open); hole.u.time.value = time; hole.u.alpha.value = .95 * dark; }
    rimGlow(A.set(foeAt.x, foeAt.y, .05), R * 1.5 * open, R * 1.5 * open, .4, open * dark * (.22 + .08 * Math.sin(time * 3)));
    deepGlow(A.set(foeAt.x, foeAt.y, -DEPTH * .75 * open), R * .8 * open, R * .8 * open, R * .8 * open, open * dark * (.3 + .1 * Math.sin(time * 4.3)) * (1 + .5 * io(seg(t, PULL, VANISH))));

    // 背景エフェクト：青と紺の炎のような気。穴の上でゆらぎ、渦を巻いて赤黒い底へ吸い込まれる
    wisps.begin(); blobs.begin(); drift.begin();
    const flowK = io(seg(t, WISP, WISP + 900)) * (1 - io(seg(t, CLOSE + 200, CLOSE + 1000)));
    if (flowK > .01) {
      for (let i = 0; i < NW; i++) {
        const sp = .1 + H(i + 3) * .1, p = (H(i + 1) + time * sp * (1 + .8 * io(seg(t, PULL, VANISH)))) % 1, a = H(i + 2) * 6.283 + p * (2.4 + H(i + 4) * 1.2) + time * .3;
        const r = R * (1.7 * Math.pow(1 - p, 1.4)) + .12, z = (.15 + H(i + 5) * 1.6) * (1 - p) - DEPTH * Math.pow(p, 1.5) * open;
        const col = p > .72 ? (i % 2 ? RED : DARKRED) : (i % 3 ? BLUE : NAVY);
        wisps.put(foeAt.x + Math.cos(a) * r, Math.max(yMin - 1, foeAt.y + Math.sin(a) * r * .95), z, (.2 + H(i + 6) * .24) * (1 - p * .5), col, flowK * Math.sin(Math.PI * Math.min(1, p * 1.05)) ** .7 * (.5 + .35 * Math.sin(time * 6 + i * 1.7)) * .9);
      }
      for (let i = 0; i < NB; i++) { // 大きな炎の塊（ふくらみ）：ゆっくり立ち上がり、渦に引かれる
        const p = (H(i + 60) + time * (.05 + H(i + 61) * .05)) % 1, a = H(i + 62) * 6.283 + p * 1.8, r = R * 1.4 * (1 - p) ** 1.2 + .3;
        blobs.put(foeAt.x + Math.cos(a) * r, Math.max(yMin - 1, foeAt.y + Math.sin(a) * r * .95), (.2 + H(i + 63) * 1.2) * (1 - p) - DEPTH * .5 * p * p * open, .7 + H(i + 64) * .8, i % 3 ? NAVY : BLUE, flowK * Math.sin(Math.PI * p) * .12 * (.7 + .3 * Math.sin(time * 3 + i)));
      }
      for (let i = 0, n = LIGHT ? 40 : 70; i < n; i++) { const h = (H(i + 90) * 3 + time * (.15 + H(i + 91) * .2)) % 3; drift.put(board.x + (H(i + 92) - .5) * board.w * .95, Math.max(yMin, board.y + (H(i + 93) - .35) * board.h * .55), .1 + h * .6, .04 + H(i + 94) ** 3 * .09, i % 3 ? BLUE : NAVY, dark * Math.sin(h / 3 * Math.PI) * .5); }
    }
    wisps.end(); blobs.end(); drift.end();

    // サブオブジェクト：吸い込まれる相手のモンスター。穴の上で震え、回りながら小さくなって沈み、消える（除外）
    orbs.begin();
    if (foe) {
      const trem = io(seg(t, SHAKE, PULL)) * (1 - seg(t, PULL, PULL + 200)) * .03, pull = io(seg(t, PULL, VANISH)), fade = 1 - seg(pull, .55, 1);
      foe.holder.quaternion.identity();
      const spin = pull * Math.PI * 5, sink = Math.pow(pull, 1.5);
      foe.holder.position.set(foeAt.x + Math.sin(t / 23) * trem + (1 - pull) * 0 , foeAt.y + Math.cos(t / 29) * trem * .6, .09 + .25 * io(seg(t, OPEN + 600, SHAKE)) * (1 - pull) - sink * DEPTH * .8);
      foe.card.rotation.set(.5 * pull * Math.sin(time * 5), .35 * pull * Math.cos(time * 4), spin);
      foe.card.scale.setScalar(kf * (1 + .1 * io(seg(t, OPEN + 600, SHAKE))) * (1 - .8 * sink));
      foe.card.opacity(t >= 0 && fade > 0 ? fade : 0);
      shake = Math.max(shake, .1 * io(seg(t, SHAKE, PULL)) * (1 - seg(t, VANISH, VANISH + 600)) + .06 * io(seg(t, PULL, VANISH)) * (1 - seg(t, VANISH, VANISH + 600)));
      // 除外：消える所から青と赤黒い光の粒が立ちのぼり、一部は除外ゾーンへ向かう
      for (let n = 0; n < 40; n++) {
        const tb = VANISH - 300 + H(n + 70) * 600, age = (t - tb) / 1300; if (age < 0 || age > 1) continue;
        const a = H(n + 71) * 6.283, rr = R * .5 * H(n + 72) * (1 - age * .5);
        let x = foeAt.x + Math.cos(a) * rr, y = foeAt.y + Math.sin(a) * rr, z = .2 + age * (1.2 + H(n + 73) * 1.8) - (1 - out(Math.min(1, age * 3))) * 0;
        if (n % 4 === 0) { const g = io(seg(t, tb + 500, tb + 1300)); x = lerp(x, ban.x, g); y = lerp(y, ban.y, g); z = lerp(z, .3, g); }
        orbs.put(x, Math.max(yMin - .6, y), Math.min(4, z), .06 + H(n + 74) * .08, n % 3 === 0 ? RED : n % 3 === 1 ? BLUE : NAVY, Math.sin(Math.min(1, age * 1.1) * Math.PI) ** .6 * .9);
      }
    }
    orbs.end();

    // 発動した罠：置いた場所で少し浮かんで見守り、穴が閉じたあとに自分の墓地へ弧を描いて入る
    if (cast) {
      const up = io(seg(t, 200, 1100)), outK = io(seg(t, BACK, END - 120)), hop = Math.sin(outK * Math.PI) * 1.1;
      cast.holder.quaternion.identity();
      cast.holder.position.set(lerp(to.x, gyMine.x, outK), lerp(to.y, gyMine.y, outK), .09 + .35 * up * (1 - outK) + Math.sin(t / 520) * .06 * up * (1 - outK) + hop);
      cast.card.rotation.set(0, 0, 0); cast.card.scale.setScalar(lerp(kc, gyMine.w / CW, outK));
      cast.card.opacity(t >= 0 ? 1 : 0);
    }
    st.render(shake);
  };

  const layout = (W_, H_, buf) => st.layout(W_, H_, buf);
  return {
    end: END, layout, draw, low: lows,
    arrive: (ctx.targets || []).map(() => null),
    light: t => 1 - .8 * io(seg(t, DARK, 900)) * (1 - io(seg(t, END - 1500, END - 300))),
    cues: { open: OPEN / 1000, pull: PULL / 1000, vanish: VANISH / 1000, close: CLOSE / 1000, back: BACK / 1000, end: END / 1000 },
    warm: [300, 1000, 2000, 2800, 3500, 4300, 5000, 6000],
  };
}
