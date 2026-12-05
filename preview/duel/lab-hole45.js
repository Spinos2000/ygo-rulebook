// ブラック・ホール（作り直し2・先輩のイメージ。段階①アニメーション、効果音は次の段階）。傾く卓の見本 lab-45.html?card=hole で使う。
// ①小刻みな揺れで札がふわふわ浮く → ②超スローになり画面が宇宙の暗さに → ③中央に真っ黒な球、盤が中心へ引き伸ばされる →
// ④壊れるモンスターは伸びながら吸い込まれて墓地へ（割らない） → ⑤無重力が解け、残りの札がばらばらに落ちて暗さが明ける → ⑥ずれた札がスッと枠へ戻る
// 6素材：メイン背景＝暗い宇宙と斜めに流れる渦（黒緑・青）／背景エフェクト＝超スローの星の粒／メインオブジェクト＝真っ黒な球／
// その横＝青白い輝きと粒の渦／サブ＝浮く・落ちる札と剥がれた光の筋／メインエフェクト＝揺れ・超スロー・暗転・引き伸ばし・着地の揺れ
import { THREE, LIGHT } from './lab-3d.js';
import { seg, io, out, inn, lerp } from './lab-common.js';
import { begin, stage, tex, makeCard, CW, cardBack, at3d, V } from './lab-momo.js?v=20261205230933';
import { softMotes } from './lab-soft.js?v=20261205230933';

const FLOAT = 150, SLOW = 1100, BORN = 2000, PULL = 2900, FIRST = 3100, STEP = 420, SUCK = 1700;
const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };
const PALE = [1.5, 1.9, 2.5], AQUA = [.55, 1.7, 2.1], MINT = [1, 2, 1.45], DEEP = [.1, .75, .55];

/** メイン背景：黒緑と青の渦が斜めに流れる宇宙。中心ほど深く沈み、吸い込みの間は中心へ引き伸ばされる */
function space(scene, w, h) {
  const u = { time: { value: 0 }, alpha: { value: 0 }, sink: { value: 0 }, center: { value: new THREE.Vector2() } };
  const noise = `float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
    float fbm(vec2 p){ return noise(p) * .55 + noise(p * 2.1 + 3.7) * .3 + noise(p * 4.3 + 9.1) * .15; }
    // 中心のまわりにねじり、斜めに流す。吸い込みの間は外の模様が中心へ引き伸ばされる
    vec2 warp(vec2 p, float time, float sink){ float r = length(p), a = (1.4 + sink * 2.6) / (r * .55 + .55) - time * (.42 + .5 / (r * .8 + .9)), c = cos(a), s = sin(a);
      vec2 w = mat2(c, s, -s, c) * p; w *= 1. + sink * 1.1 / (r + .7); return w; }
    vec2 slant(vec2 w){ return vec2((w.x + w.y) * .42, (w.y - w.x) * 1.25); }`;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, LIGHT ? 64 : 110, LIGHT ? 90 : 150), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `varying vec2 q; uniform float time, sink; uniform vec2 center; ${noise}
      void main(){ q = position.xy - center; float r = length(q);
        float z = (fbm(slant(warp(q, time, sink)) * .55) - .5) * .7 - sink * 1.9 * exp(-r * r * .2);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, z, 1.); }`,
    fragmentShader: `varying vec2 q; uniform float time, alpha, sink; ${noise}
      void main(){ float r = length(q); vec2 w = slant(warp(q, time, sink));
        float n = fbm(w * .55 + vec2(time * .1, 0.)), n2 = fbm(w * 1.4 + vec2(time * .16, 11.));
        float fine = fbm(w * 3.1 + vec2(time * .22, 5.)), arm = pow(smoothstep(.46, .8, n * .62 + fine * .38), 2.);
        // 暗部はほぼ黒、渦の筋と星雲は青白く明るく（明暗の差をはっきり）
        vec3 col = vec3(.0004, .0012, .0025);
        col = mix(col, vec3(.002, .035, .026), smoothstep(.42, .66, n));
        col = mix(col, vec3(.006, .07, .21), smoothstep(.55, .74, n) * smoothstep(.35, .6, n2));
        col += vec3(.07, .34, .36) * arm * smoothstep(.4, .7, n2);
        col += vec3(.5, .78, 1.05) * pow(arm, 2.) * smoothstep(.52, .76, n2);
        col += vec3(.18, .5, .3) * pow(smoothstep(.62, .86, fbm(w * .9 + 21.)), 2.) * smoothstep(.45, .7, fine);
        col *= 1. - .75 * smoothstep(.55, .28, fbm(w * 1.05 + 40.));
        col += vec3(.35, .55, .7) * pow(smoothstep(.55, .9, fbm(w * 2.6 - time * .1)), 3.) * sink * exp(-r * .5);
        col *= mix(1., smoothstep(.25, 2.4, r), sink * .85);
        gl_FragColor = vec4(col, alpha); }` }));
  m.renderOrder = -3; scene.add(m);
  return { m, u };
}

/** 真っ黒な球と、ふちににじむ青白い輝き（線の輪は引かない） */
function ball(scene) {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(1, 56, 40), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
  const u = { alpha: { value: 0 }, time: { value: 0 } };
  const haze = new THREE.Mesh(new THREE.SphereGeometry(1.8, 56, 40), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 n, e, o; void main(){ o = position; vec4 mv = modelViewMatrix * vec4(position,1.); n = normalize(normalMatrix * normal); e = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 n, e, o; uniform float alpha, time; void main(){ float f = abs(dot(normalize(n), normalize(e))); float edge = smoothstep(.0, .8, f) * (1. - smoothstep(.79, .831, f)); float flow = .72 + .28 * sin(o.x * 4. + o.y * 3. + time * 4.) * sin(o.y * 5. - o.x * 2. - time * 3.); vec3 c = mix(vec3(.08,.5,.42), vec3(.55,.95,1.25), smoothstep(.45,.78,f)); c = mix(c, vec3(1.5,1.8,2.1), smoothstep(.7,.8,f)); gl_FragColor = vec4(c, alpha * edge * edge * flow); }' }));
  core.renderOrder = 20; haze.renderOrder = 2; core.layers.set(2); g.add(core, haze); scene.add(g); // 芯はにじみ処理の後に別に描く（lab-45 側）
  return { g, u };
}

/** cards：盤の札すべて [{ at:{x,y,w,h}, face:canvas, gy:{x,y}, destroy }]／cast：{ face, from, to, gy } */
export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene, camera } = st;
  const board = at3d(ctx.board) || { x: 0, y: 0, w: 5.6, h: 8 };
  const list = ctx.targets || [];
  const doomed = list.filter(c => c.destroy).length;
  const lastIn = FIRST + Math.max(0, doomed - 1) * STEP + SUCK;
  const FALL = Math.max(5600, lastIn + 350), BACK = FALL + 1700, END = BACK + 1100;

  const bg = space(scene, board.w * 2.4, board.h * 3.2); bg.m.position.set(board.x, board.y, .02);
  const stars = softMotes(scene, LIGHT ? 480 : 800, { order: -1 });
  const swirl = softMotes(scene, LIGHT ? 850 : 1400, { order: 3 });
  const streaks = softMotes(scene, 640, { order: 2.5 });
  const dustFx = softMotes(scene, 400, { order: 5 });
  const orb = ball(scene);
  const back = tex(cardBack());

  const make = face => { const holder = new THREE.Group(), card = makeCard(tex(face), back); holder.add(card); scene.add(holder); return { holder, card }; };
  let order = 0;
  const cards = list.map((c, i) => ({ ...c, ...make(c.face), i, k: Math.min(c.at.w, c.at.h) / CW, base: c.at.w > c.at.h ? Math.PI / 2 : 0, start: c.destroy ? FIRST + order++ * STEP : 0, r: [0, 1, 2, 3, 4, 5].map(n => H(i * 13 + n)) }));
  const cast = ctx.cast ? { ...make(ctx.cast.face), r: [.4, .7, .2, .8, .5, .3] } : null;

  const C = V(0, 0, 2.1);
  // 超スローの時計：浮き始めは普通の速さ → 遅くなる → 落ちる時に戻る
  const STEPMS = 20, table = [0];
  const rate = t => lerp(1, .16, io(seg(t, SLOW, SLOW + 800)) * (1 - io(seg(t, FALL - 100, FALL + 400))));
  for (let t = 0; t < END + 600; t += STEPMS) table.push(table[table.length - 1] + rate(t) * STEPMS / 1000);
  const slow = t => { const x = Math.max(0, Math.min(table.length - 2, t / STEPMS)), i = Math.floor(x); return lerp(table[i], table[i + 1], x - i); };

  /** 渦の道すじ：中心へ f=0→1 */
  const spiral = (a, f, R, z0, turn) => {
    const r = R * (1 - f) + .45 * f, g = a + f * turn;
    return V(C.x + Math.cos(g) * r, C.y + Math.sin(g) * r * .92, lerp(z0, C.z, f * f) + Math.sin(g) * r * .14);
  };
  /** 浮いた札の位置と傾き */
  const floating = (c, x, y, t) => {
    const s = slow(t), lift = io(seg(t, FLOAT + c.r[0] * 500, FLOAT + 1300 + c.r[0] * 500));
    return {
      x: x + Math.sin(s * (1.7 + c.r[1]) + c.r[2] * 6) * .09 * lift, y: y + Math.cos(s * (1.4 + c.r[2]) + c.r[3] * 6) * .08 * lift,
      z: .09 + lift * (.45 + c.r[3] * .55 + Math.sin(s * 2.1 + c.r[4] * 6) * .1),
      rx: lift * (-.18 + (c.r[4] - .5) * .3 + Math.sin(s * 1.3 + c.r[5] * 6) * .1), ry: lift * ((c.r[5] - .5) * .8 + Math.cos(s * 1.1 + c.r[1] * 6) * .18), rz: lift * ((c.r[1] - .5) * .5 + Math.sin(s * .9) * .1),
    };
  };
  /** 落ちる → 着地 → 枠へ戻る */
  const settle = (c, x, y, t) => {
    const from = floating(c, x, y, FALL), start = FALL + c.r[2] * 520, dur = 430 + c.r[3] * 200, p = seg(t, start, start + dur);
    if (t < start) { const f = floating(c, x, y, t); return { ...f, x: lerp(f.x, x, 0), land: -1 }; }
    const ox = x + (c.r[4] - .5) * .55, oy = y + (c.r[5] - .5) * .45, oz = (c.r[0] - .5) * .9;
    const home = io(seg(t, BACK + c.r[1] * 250, BACK + 550 + c.r[1] * 250));
    const after = t - start - dur, rattle = after > 0 && after < 380 ? Math.sin(after / 38) * (1 - after / 380) : 0;
    const bounce = after > 0 && after < 300 ? Math.sin(after / 300 * Math.PI) * .16 * (1 - after / 300) : 0;
    return {
      x: lerp(lerp(from.x, ox, p), x, home), y: lerp(lerp(from.y, oy, p), y, home), z: lerp(from.z, .09, inn(p)) + bounce,
      rx: from.rx * (1 - inn(p)) + rattle * .35, ry: from.ry * (1 - inn(p)) + rattle * (c.r[2] - .5) * .5, rz: lerp(lerp(from.rz, oz, p), 0, home), land: after,
    };
  };

  const draw = t => {
    const s = slow(t);
    const dark = io(seg(t, SLOW, SLOW + 900)) * (1 - io(seg(t, FALL, FALL + 900)));
    const born = out(seg(t, BORN, BORN + 900)), gone = io(seg(t, FALL - 250, FALL + 350));
    const power = born * (1 - gone);
    const pulling = io(seg(t, PULL, PULL + 900)) * (1 - io(seg(t, FALL - 100, FALL + 350)));

    bg.u.time.value = t / 1000; bg.u.alpha.value = .985 * dark; // 背景の渦は超スローにしない bg.u.sink.value = pulling; bg.u.center.value.set(C.x - board.x, C.y - board.y); bg.m.visible = dark > .002;

    let size = .78 * born * (1 + .025 * Math.sin(s * 5)) * (1 - inn(gone));
    for (const c of cards) if (c.destroy) { const d = t - (c.start + SUCK); if (d > 0 && d < 420) size *= 1 + .09 * Math.sin(d / 420 * Math.PI); }
    orb.g.position.copy(C); orb.g.scale.setScalar(Math.max(.001, size)); orb.g.visible = size > .01;
    orb.u.alpha.value = power; orb.u.time.value = s * 2;

    // 背景エフェクト：超スローの星の粒（吸い込み中は中心へ寄りながら尾を引く）
    stars.begin();
    for (let i = 0, n = LIGHT ? 420 : 700; i < n; i++) {
      const f = (H(i) + s * (.035 + H(i + 1) * .06)) % 1, k = pulling * f * f;
      const p = spiral(H(i + 2) * 6.283 + s * .08, k, 1 + H(i + 3) * 5.4, .2 + H(i + 4) * 2.8, 2.4);
      const tier = i % 23 === 0 ? 2 : i % 4 === 0 ? 1 : 0, twinkle = .75 + .25 * Math.sin(s * (3 + H(i + 6) * 7) + i);
      const size = tier === 2 ? .12 + H(i + 5) * .1 : tier === 1 ? .045 + H(i + 5) * .05 : .014 + H(i + 5) * .022;
      const tone = tier === 2 ? [2.6, 3, 3.6] : i % 6 === 0 ? AQUA : i % 7 === 0 ? MINT : PALE;
      stars.put(p.x, p.y, tier === 0 ? .08 + H(i + 4) * .7 : tier === 1 ? .6 + H(i + 4) * 1.5 : 1.4 + H(i + 4) * 1.9, size, tone, dark * Math.sin(Math.min(1, f * 1.05) * Math.PI) * twinkle * (tier ? 1 : .6));
      if (tier === 2) stars.put(p.x, p.y, 1.4 + H(i + 4) * 1.9, size * 3.6, AQUA, dark * Math.sin(Math.min(1, f * 1.05) * Math.PI) * twinkle * .13);
    }
    stars.end();

    // 球の周りの輝きと粒の渦：腕の濃淡と厚みで、輪には見せない
    swirl.begin();
    if (power > 0) for (let i = 0, n = LIGHT ? 850 : 1400; i < n; i++) {
      const u = (H(i + 10) + s * (.07 + H(i + 11) * .13)) % 1, q = u * u;
      const r = (.8 + (1 - q) * (1.7 + H(i + 12) * .9)) * (.45 + .55 * born);
      const g = (i % 4) / 4 * 6.283 + q * 4.6 + s * .55 + (H(i + 13) - .5) * .95;
      const thick = (H(i + 14) - .5) * (.3 + (1 - q) * .6), big = i % 12 === 0, hot = q * q;
      const tone = i % 6 === 0 ? MINT : i % 3 === 0 ? DEEP : AQUA;
      swirl.put(C.x + Math.cos(g) * r, C.y + Math.sin(g) * r * .93, C.z + thick + Math.sin(g) * r * .19,
        big ? .34 + H(i + 15) * .38 : .022 + H(i + 15) ** 2 * .085, [lerp(tone[0], 1.8, hot), lerp(tone[1], 2.2, hot), lerp(tone[2], 2.5, hot)],
        power * Math.sin(Math.min(1, u * 1.08) * Math.PI) * (big ? .12 : .82));
    }
    swirl.end();

    // サブ：盤から剥がれた光の筋が、中心へ引き伸ばされる
    streaks.begin();
    if (pulling > 0) for (let i = 0; i < 40; i++) {
      const head = (H(i + 200) + s * (.16 + H(i + 201) * .2)) % 1, sx = board.x + (H(i + 202) - .5) * board.w * 1.2, sy = board.y + (H(i + 203) - .5) * board.h * 1.1;
      const a = Math.atan2(sy - C.y, sx - C.x), R = Math.hypot(sx - C.x, sy - C.y), tone = i % 3 === 0 ? MINT : i % 3 === 1 ? AQUA : PALE;
      for (let n = 0; n < 16; n++) {
        const f = head - n * .018; if (f <= 0) break;
        const p = spiral(a, inn(f), R, .1, 1.9);
        streaks.put(p.x, p.y, p.z, (.075 - n * .0035) * (1 - f * .4), tone, pulling * (1 - n / 16) * Math.sin(head * Math.PI) * .85);
      }
    }
    streaks.end();

    // 札
    dustFx.begin();
    let land = 0;
    const place = (o, f, k, base) => { o.holder.position.set(f.x, f.y, f.z); o.holder.rotation.z = 0; o.holder.scale.set(1, 1, 1); o.card.rotation.set(f.rx, f.ry, base + f.rz); o.card.scale.setScalar(k); };
    cards.forEach(c => {
      const { x, y } = c.at;
      if (!c.destroy) {
        const f = settle(c, x, y, t);
        // 吸い込みの間は中心の方へ少し引かれて伸びる
        const th = Math.atan2(C.y - f.y, C.x - f.x), st_ = 1 + pulling * .22;
        if (pulling > 0 && f.land < 0) { f.x += Math.cos(th) * pulling * .22; f.y += Math.sin(th) * pulling * .22; }
        place(c, f, c.k, c.base);
        if (pulling > .001 && f.land < 0) { c.holder.rotation.z = th; c.holder.scale.set(st_, 1 / Math.sqrt(st_), 1); c.card.rotation.z -= th; }
        c.card.opacity(t >= 0 && t < END ? 1 : 0);
        if (f.land >= 0 && f.land < 450) { land = Math.max(land, 1 - f.land / 450); const e = f.land / 450; for (let n = 0; n < 12; n++) { const g = H(n + c.i * 30) * 6.283, r = .3 + out(e) * (.2 + H(n + 3) * .35); dustFx.put(f.x + Math.cos(g) * r, f.y + Math.sin(g) * r, .06 + H(n + 4) * .12, .06 + H(n + 5) * .14, [.5, .75, .75], (1 - e) * .5); } }
        return;
      }
      // 壊れる札：割れずに、中心へ長く伸びながら渦に乗って吸い込まれる
      const f = floating(c, x, y, Math.min(t, c.start)), p = seg(t, c.start, c.start + SUCK), pull = inn(p);
      const dx = f.x - C.x, dy = f.y - C.y, R = Math.hypot(dx, dy), a = Math.atan2(dy, dx), g = a + pull * 2.1, r = R * (1 - pull);
      f.x = C.x + Math.cos(g) * r; f.y = C.y + Math.sin(g) * r * (1 - .07 * pull); f.z = lerp(f.z, C.z, pull) + Math.sin(p * Math.PI) * .35;
      const th = g + Math.PI + pull * .6, stretch = 1 + io(seg(p, .12, .9)) * 3.4, small = 1 - io(seg(p, .55, 1)) * .93;
      place(c, f, c.k * small, c.base);
      if (p > 0) { const k = io(seg(p, 0, .3)); c.holder.rotation.z = th * 1; c.holder.scale.set(1 + (stretch - 1), 1 / Math.sqrt(stretch), 1); c.card.rotation.set(f.rx * (1 - k), f.ry * (1 - k), c.base + f.rz - th); }
      c.card.opacity(t >= 0 && p < 1 ? 1 - seg(p, .9, 1) : 0);
      if (p > .05 && p < 1) for (let n = 1; n < 18; n++) { const q = inn(Math.max(0, p - n * .022)), gg = a + q * 2.1, rr = R * (1 - q); dustFx.put(C.x + Math.cos(gg) * rr + (H(n + c.i) - .5) * .18, C.y + Math.sin(gg) * rr + (H(n + c.i + 1) - .5) * .18, lerp(1, C.z, q), .13 - n * .006, n % 2 ? AQUA : PALE, (1 - n / 18) * .65); }
      // 吸い込まれた後、光が持ち主の墓地へ
      const go = seg(t, c.start + SUCK, c.start + SUCK + 900);
      if (go > 0 && go < 1) for (let n = 0; n < 24; n++) {
        const e = io(Math.max(0, Math.min(1, go * 1.25 - n * .01)));
        dustFx.put(lerp(C.x, c.gy.x, e) + (H(n + c.i * 9) - .5) * .25 * (1 - e), lerp(C.y, c.gy.y, e) + (H(n + c.i * 9 + 1) - .5) * .25 * (1 - e), lerp(C.z, .15, e) + Math.sin(e * Math.PI) * .6, (n % 6 ? .06 : .2) * (1 - n / 40), n % 2 ? MINT : AQUA, Math.sin(go * Math.PI) * (1 - n / 28));
      }
    });
    dustFx.end();

    // 発動した札：手札から魔法・罠の場所へ → 一緒に浮いて落ち、戻ってから墓地へ
    if (cast) {
      const { from, to, gy } = ctx.cast, inK = ctx.cast.placed ? 1 : io(seg(t, 0, 650)), outK = io(seg(t, END - 650, END - 40));
      const f = t < 650 ? floating(cast, to.x, to.y, 0) : settle(cast, to.x, to.y, t);
      const k = to.w / CW;
      if (inK < 1) { const hop = Math.sin(inK * Math.PI) * 1.8; place(cast, { x: lerp(from.x, to.x, inK), y: lerp(from.y, to.y, inK), z: .09 + hop, rx: hop * .18, ry: 0, rz: 0 }, lerp(from.w, to.w, inK) / CW, 0); }
      else if (outK > 0) { const hop = Math.sin(outK * Math.PI) * 1.4; place(cast, { x: lerp(to.x, gy.x, outK), y: lerp(to.y, gy.y, outK), z: .09 + hop, rx: hop * .18, ry: 0, rz: 0 }, lerp(to.w, gy.w, outK) / CW, 0); }
      else place(cast, f, k, 0);
      cast.card.opacity(t >= 0 && outK < 1 ? 1 : 0);
    }

    // 揺れ：始まりの小刻みな揺れ → 超スロー中はゆっくり小さく → 着地の小さな揺れ
    const shiver = .034 * io(seg(t, 0, 250)) * (1 - io(seg(t, SLOW, SLOW + 700)));
    const quake = pulling * (.085 + .03 * Math.sin(t / 47) * Math.sin(t / 131));
    st.render(Math.max(shiver, quake, .04 * land));
  };

  const layout = (W, H_, buf) => { st.layout(W, H_, buf); C.set(camera.position.x, camera.position.y + 1.25, 2.9); };
  return {
    end: END, breaks: [], layout, draw, low: [bg.m, stars.mesh],
    arrive: list.map(c => c.destroy ? FIRST + list.filter(x => x.destroy).indexOf(c) * STEP + SUCK + 800 : null),
    light: t => 1 - .62 * io(seg(t, SLOW, SLOW + 900)) * (1 - io(seg(t, FALL, FALL + 900))),
    /** 盤の枠が中心へ引き伸ばされる強さ（0〜1）と中心 */
    pull: t => ({ k: io(seg(t, PULL, PULL + 1200)) * (1 - io(seg(t, FALL - 100, FALL + 600))), x: C.x, y: C.y }),
    warm: [300, BORN, 3900, 5000, FALL + 500, BACK + 300],
  };
}
