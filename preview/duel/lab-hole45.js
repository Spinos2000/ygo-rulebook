// ブラック・ホール（作り直し・段階①アニメーションの再構成。効果音は次の段階）。傾く卓の見本 lab-45.html?card=hole で使う。
// 卓が夜の宇宙に沈む → 中央の少し上に光を飲む黒い球 → 星屑と卓の破片が渦を巻いて吸われる →
// 自分と相手のモンスターが引きずられて浮き、1枚ずつ砕けて飲まれ、墓地へ → 球が一点に縮み、閃光のあと静けさ
// 6素材：メイン背景＝プレイマット全体の立体の星雲／背景エフェクト＝流れ込む星屑／メインオブジェクト＝黒い球／
// その横＝球を巻く粒ともやの分厚い渦／サブ＝剥がれて浮く卓の破片／メインエフェクト＝空間の歪み・収縮の閃光・揺れ
import { THREE, LIGHT } from './lab-3d.js';
import { seg, io, out, inn, lerp, SEEDS } from './lab-common.js';
import { begin, stage, tex, makeCard, CW, CH, cardBack, at3d, V } from './lab-momo.js?v=20261205230933';
import { softMotes } from './lab-soft.js?v=20261205230933';

const BORN = 250, SWIRL = 900, PULL = 2300, FIRST = 3500, STEP = 520, DRAG = 1150;
const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };

/** メイン背景：プレイマット全体の星雲。雲の濃い所が盛り上がり、中心へ向かって渦を巻いて沈む */
function nebula(scene, w, h) {
  const u = { time: { value: 0 }, alpha: { value: 0 }, sink: { value: 0 }, center: { value: new THREE.Vector2() } };
  const noise = `float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
    float fbm(vec2 p){ return noise(p) * .55 + noise(p * 2.1 + 3.7) * .3 + noise(p * 4.3 + 9.1) * .15; }`;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, LIGHT ? 64 : 110, LIGHT ? 90 : 150), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `varying vec2 q; varying float high; uniform float time, sink; uniform vec2 center; ${noise}
      vec2 twist(vec2 p){ float r = length(p), a = sink * 3.2 / (r * .55 + .6) + time * .05, c = cos(a), s = sin(a); return mat2(c, s, -s, c) * p; }
      void main(){ q = position.xy - center; float r = length(q); high = fbm(twist(q) * .62);
        float z = (high - .5) * .9 - sink * 1.6 * exp(-r * r * .22);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, z, 1.); }`,
    fragmentShader: `varying vec2 q; varying float high; uniform float time, alpha, sink; ${noise}
      void main(){ float r = length(q), a = sink * 3.2 / (r * .55 + .6) + time * .05, c = cos(a), s = sin(a); vec2 w = mat2(c, s, -s, c) * q;
        float n = fbm(w * .62), n2 = fbm(w * 1.5 + vec2(time * .04, 11.));
        vec3 col = vec3(.006, .008, .028);
        col = mix(col, vec3(.03, .045, .16), smoothstep(.3, .62, n));
        col = mix(col, vec3(.17, .05, .27), smoothstep(.55, .8, n) * (.4 + n2));
        col += vec3(.02, .12, .17) * smoothstep(.6, .85, n2) * (1. - n);
        float star = step(.985, hash(floor(w * 22.))) * (.35 + .65 * abs(sin(time * 2. + hash(floor(w * 22.) + 4.) * 6.28)));
        vec2 f = fract(w * 22.) - .5; col += vec3(.8, .85, 1.) * star * smoothstep(.45, .05, length(f));
        col *= mix(1., smoothstep(.2, 2.6, r), sink * .8);
        gl_FragColor = vec4(col, alpha); }` }));
  m.position.z = .02; m.renderOrder = -3; scene.add(m);
  return { m, u };
}

/** 黒い球：光を返さない芯と、ふちににじむ紫の光（輪の線は引かない） */
function ball(scene) {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  const u = { alpha: { value: 0 }, time: { value: 0 } };
  const haze = new THREE.Mesh(new THREE.SphereGeometry(1.75, 48, 32), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 n, e, o; void main(){ o = position; vec4 mv = modelViewMatrix * vec4(position,1.); n = normalize(normalMatrix * normal); e = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 n, e, o; uniform float alpha, time; void main(){ float f = abs(dot(normalize(n), normalize(e))); float edge = smoothstep(.0, .82, f) * smoothstep(1., .8, f); float flick = .75 + .25 * sin(o.x * 5. + time * 3.) * sin(o.y * 4. - time * 2.2) ; gl_FragColor = vec4(mix(vec3(.4,.12,1.), vec3(1.2,.75,1.), smoothstep(.55,.82,f)), alpha * edge * edge * flick); }' }));
  core.renderOrder = 1; haze.renderOrder = 2; g.add(core, haze); scene.add(g);
  return { g, u };
}

/** 札を厚みのある破片に分ける（表の絵を保ったまま、ふぞろいな形で割れる） */
function shards(scene, face, back) {
  const NX = 3, NY = 4, pts = [];
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
    const edgeX = i === 0 || i === NX, edgeY = j === 0 || j === NY;
    pts.push([i / NX + (edgeX ? 0 : (H(i * 7 + j * 13) - .5) * .22), j / NY + (edgeY ? 0 : (H(i * 17 + j * 5) - .5) * .16)]);
  }
  const front = new THREE.MeshBasicMaterial({ map: face, transparent: true }), rear = new THREE.MeshBasicMaterial({ map: back, transparent: true }), side = new THREE.MeshBasicMaterial({ color: 0xcdbb92, transparent: true });
  const list = [];
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const c = [pts[j * 4 + i], pts[j * 4 + i + 1], pts[(j + 1) * 4 + i + 1], pts[(j + 1) * 4 + i]];
    const mid = [c.reduce((s, p) => s + p[0], 0) / 4, c.reduce((s, p) => s + p[1], 0) / 4];
    const shape = new THREE.Shape(c.map(p => new THREE.Vector2((p[0] - mid[0]) * CW, (p[1] - mid[1]) * CH)));
    const geo = new THREE.ExtrudeGeometry(shape, { depth: .035, bevelEnabled: false });
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let k = 0; k < pos.count; k++) uv.setXY(k, mid[0] + pos.getX(k) / CW, mid[1] + pos.getY(k) / CH);
    // ExtrudeGeometry の面の組：0＝表裏（前半が裏、後半が表）、1＝側面
    const g0 = geo.groups[0], half = g0.count / 2, g1 = geo.groups[1];
    geo.clearGroups(); geo.addGroup(g0.start, half, 1); geo.addGroup(g0.start + half, half, 0); geo.addGroup(g1.start, g1.count, 2);
    const mesh = new THREE.Mesh(geo, [front, rear, side]); mesh.visible = false; scene.add(mesh);
    list.push({ mesh, x: (mid[0] - .5) * CW, y: (mid[1] - .5) * CH, n: list.length });
  }
  return { list, mats: [front, rear, side] };
}

/** targets：[{ at:{x,y,w,h}, face:canvas, gy:{x,y} }]／cast：{ face, from, to, gy } */
export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene, camera } = st;
  const board = at3d(ctx.board) || { x: 0, y: 0, w: 5.6, h: 8 };
  const targets = ctx.targets || [];
  const N = targets.length;
  const breaks = targets.map((_, i) => FIRST + i * STEP);
  const lastBreak = N ? breaks[N - 1] : FIRST;
  const CRUSH = lastBreak + 900, BOOM = CRUSH + 520, END = BOOM + 1500;

  const bg = nebula(scene, board.w * 2.4, board.h * 3.2); bg.m.position.set(board.x, board.y, .02);
  const dust = softMotes(scene, LIGHT ? 420 : 700, { order: -1 });   // 背景エフェクト：流れ込む星屑（札より奥）
  const swirl = softMotes(scene, LIGHT ? 800 : 1300, { order: 3 });  // 球を巻く分厚い渦
  const fx = softMotes(scene, 520, { order: 5 });                    // 手前の光（尾・閃光）
  const orb = ball(scene);
  const back = tex(cardBack());

  // サブオブジェクト：剥がれて浮く卓の破片（厚みのある不ぞろいな石板）
  const slabMat = new THREE.MeshStandardMaterial({ color: 0x4a7a6c, roughness: .7, metalness: .15, flatShading: true, transparent: true });
  const slabs = Array.from({ length: LIGHT ? 22 : 34 }, (_, i) => {
    const geo = new THREE.IcosahedronGeometry(1, 0), p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) { const s = .7 + H(Math.round(p.getX(k) * 91 + p.getY(k) * 57 + p.getZ(k) * 31) + i * 3) * .6; p.setXYZ(k, p.getX(k) * s, p.getY(k) * s * .75, p.getZ(k) * s * .3); }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, slabMat); scene.add(m);
    return { m, x: board.x + (H(i + 1) - .5) * board.w * 1.05, y: board.y + (H(i + 2) - .5) * board.h * 1.05, size: .06 + H(i + 3) ** 2 * .17, start: SWIRL + H(i + 4) * (BOOM - SWIRL - 2000), dur: 1500 + H(i + 5) * 900, a: H(i + 6) };
  });

  const cards = targets.map((tg, i) => {
    const face = tex(tg.face), card = makeCard(face, back); scene.add(card);
    return { ...tg, i, card, broken: shards(scene, face, back), hit: breaks[i], s: SEEDS[40 + i], k: Math.min(tg.at.w, tg.at.h) / CW, side: tg.at.w > tg.at.h };
  });
  const cast = ctx.cast ? makeCard(tex(ctx.cast.face), back) : null; if (cast) scene.add(cast);

  let cx = 0, cy = 0;
  const C = V(0, 0, 2.2);

  /** 渦の道すじ：中心へ f=0→1。腕が巻き込み、中心ほど高さが球に寄る */
  const spiral = (a, f, R, z0, turn) => {
    const r = R * (1 - f) + .5 * f, g = a + f * turn;
    return V(C.x + Math.cos(g) * r, C.y + Math.sin(g) * r * .92, lerp(z0, C.z, f * f) + Math.sin(g) * r * .16);
  };

  const draw = t => {
    const clock = t / 1000;
    const born = out(seg(t, BORN, BORN + 700)), crush = inn(seg(t, CRUSH, BOOM)), calm = io(seg(t, BOOM + 150, BOOM + 900));
    const power = born * (1 - crush);
    // 背景
    bg.u.time.value = clock; bg.u.alpha.value = .93 * io(seg(t, 0, 800)) * (1 - io(seg(t, BOOM + 500, END - 100)));
    bg.u.sink.value = io(seg(t, SWIRL, FIRST + 600)) * (1 - calm); bg.u.center.value.set(C.x - board.x, C.y - board.y);
    bg.m.visible = bg.u.alpha.value > .002;
    // 黒い球
    const pulse = 1 + .045 * Math.sin(clock * 9) * power;
    let size = .62 * born * (1 + .5 * io(seg(t, FIRST, lastBreak + 400))) * pulse * (1 - crush);
    for (const b of breaks) { const d = t - b - 380; if (d > 0 && d < 260) size *= 1 + .13 * Math.sin(d / 260 * Math.PI); } // 飲むたびに脈打つ
    orb.g.position.copy(C); orb.g.scale.setScalar(Math.max(.001, size)); orb.g.visible = size > .01;
    orb.u.alpha.value = .9 * born * (1 - seg(t, BOOM - 120, BOOM)); orb.u.time.value = clock;

    // 流れ込む星屑（高さの層をばらす。中心へ向かうほど速く）
    dust.begin();
    const dustOn = io(seg(t, 150, 900)) * (1 - calm);
    for (let i = 0, n = LIGHT ? 420 : 700; i < n; i++) {
      const f = (H(i) + clock * (.1 + H(i + 1) * .16) * (1 + io(seg(t, SWIRL, FIRST)) * 1.6)) % 1;
      const p = spiral(H(i + 2) * 6.283, f * f, 2.4 + H(i + 3) * 4.4, .15 + H(i + 4) * 2.6, 4.2);
      dust.put(p.x, p.y, p.z, .025 + H(i + 5) ** 3 * .11, i % 5 === 0 ? [1.4, 1.1, 2.2] : i % 7 === 0 ? [.6, 1.7, 2] : [1.5, 1.6, 2.1], dustOn * Math.sin(Math.min(1, f * 1.05) * Math.PI) * .85);
    }
    // 流れ星：静けさの中にわずかに残る
    for (let i = 0; i < 40; i++) dust.put(board.x + (H(i + 800) - .5) * board.w * 1.3, board.y + (H(i + 801) - .5) * board.h * 1.1, .4 + H(i + 802) * 2 + calm * .3, .03 + H(i + 803) * .05, [1.7, 1.8, 2.4], calm * (1 - seg(t, END - 700, END)) * .8);
    dust.end();

    // 球を巻く分厚い渦：3本の腕。半径・厚みをばらし、輪に見えないようにする。球の手前と奥に重なる
    swirl.begin();
    const spin = clock * 1.6 + io(seg(t, SWIRL, CRUSH)) * clock * .9, reach = (.35 + .65 * io(seg(t, BORN + 200, FIRST))) * (1 - crush);
    if (born > 0 && t < BOOM) for (let i = 0, n = LIGHT ? 800 : 1300; i < n; i++) {
      const u = (H(i + 10) + clock * (.12 + H(i + 11) * .2)) % 1, in_ = u * u;           // 外 → 内
      const r = (.62 + (1 - in_) * (1.9 + H(i + 12) * .7)) * (.4 + .6 * reach) * (1 - crush * .9);
      const arm = (i % 3) / 3 * 6.283, g = arm + in_ * 5.2 + spin + (H(i + 13) - .5) * 1.05;
      const thick = (H(i + 14) - .5) * (.35 + (1 - in_) * .55);
      const big = i % 13 === 0;
      const hot = in_ * in_;
      swirl.put(C.x + Math.cos(g) * r, C.y + Math.sin(g) * r * .93, C.z + thick + Math.sin(g) * r * .2,
        big ? .38 + H(i + 15) * .36 : .025 + H(i + 15) ** 2 * .09,
        [lerp(.45, 2.4, hot), lerp(.2, 1.5, hot), lerp(1.5, 2.5, hot)], power * Math.sin(Math.min(1, u * 1.1) * Math.PI) * (big ? .13 : .8));
    }
    swirl.end();

    // 卓の破片：剥がれて浮き、回りながら吸われる
    slabs.forEach(s => {
      const lift = out(seg(t, s.start, s.start + 500)), f = inn(seg(t, s.start + 350, s.start + 350 + s.dur));
      s.m.visible = lift > 0 && f < 1 && t < BOOM;
      if (!s.m.visible) return;
      const dx = s.x - C.x, dy = s.y - C.y, p = spiral(Math.atan2(dy, dx), f, Math.hypot(dx, dy), .1 + lift * (.5 + s.a * .9), 3.4);
      s.m.position.copy(p); s.m.rotation.set(t / 600 * (s.a - .3) * lift, t / 500 * lift * (.4 + s.a), s.a * 6 + f * 5);
      s.m.scale.setScalar(s.size * Math.min(1, lift * 2) * (1 - f * .8) * (1 - crush));
    });

    // モンスター：引きずられる → 浮く → 球の手前で1枚ずつ砕ける → 破片は飲まれ、光は持ち主の墓地へ
    fx.begin();
    cards.forEach(c => {
      const [a, b] = c.s, start = c.hit - DRAG;
      const tremble = io(seg(t, PULL, start)) * (1 - io(seg(t, start, start + 300)));
      const p = seg(t, start, c.hit), drag = io(seg(p, 0, .45)), up = inn(seg(p, .25, 1));
      const dx = C.x - c.at.x, dy = C.y - c.at.y, d = Math.hypot(dx, dy) || 1;
      const slide = drag * .38 + io(seg(t, PULL, start)) * .12;          // 床を引きずられる分
      const stop = V(C.x - dx / d * .55, C.y - dy / d * .55 - .25, C.z - .25); // 砕ける場所（球の手前）
      const from = V(c.at.x + dx / d * slide, c.at.y + dy / d * slide, .09 + drag * .45 + tremble * .05);
      const pos = from.clone().lerp(stop, up); pos.z += Math.sin(up * Math.PI) * (.5 + b * .4);
      pos.x += Math.sin(t / 19 + a * 9) * .035 * tremble; pos.y += Math.cos(t / 23 + b * 9) * .03 * tremble;
      const whole = t < c.hit;
      c.card.opacity(whole && t >= 0 ? 1 : 0);
      c.card.position.copy(pos);
      c.card.rotation.set(-drag * .55 * (dy > 0 ? -1 : 1) - up * (a - .5), up * (b - .5) * 1.7, (c.side ? Math.PI / 2 : 0) + (c.owner ? Math.PI : 0) * 0 + up * (a - .5) * 2.4);
      c.card.scale.setScalar(c.k * (1 + up * .12));
      // 引きずった跡の土ぼこりと尾
      if (p > 0 && whole) for (let n = 0; n < 14; n++) { const q = seg(p - n * .025, 0, 1), e = inn(seg(q, .25, 1)); const trail = from.clone().lerp(stop, e); fx.put(trail.x + (H(n + c.i * 20) - .5) * .35 * (1 - e), trail.y + (H(n + c.i * 20 + 1) - .5) * .35, trail.z - .1, .07 + H(n + 3) * .09, [1.2, .7, 2.2], (1 - n / 14) * .55 * Math.min(1, p * 4)); }
      const q = (t - c.hit) / 900;
      for (const s of c.broken.list) {
        const on = q >= 0 && q < 1; s.mesh.visible = on;
        if (!on) continue;
        const r1 = H(s.n + c.i * 31), r2 = H(s.n * 7 + c.i), burst = out(Math.min(1, q * 2.6)), eat = inn(seg(q, .18, 1));
        const off = V(s.x * c.card.scale.x, s.y * c.card.scale.x, 0).applyEuler(c.card.rotation);
        const flown = pos.clone().add(off).add(V(off.x * burst * 2.2 + (r1 - .5) * burst * .5, off.y * burst * 2.2 + (r2 - .5) * burst * .5, burst * (r1 - .25) * .9));
        const g = Math.atan2(flown.y - C.y, flown.x - C.x) + eat * (2.2 + r2 * 1.6), rad = Math.hypot(flown.x - C.x, flown.y - C.y) * (1 - eat);
        s.mesh.position.set(C.x + Math.cos(g) * rad, C.y + Math.sin(g) * rad, lerp(flown.z, C.z, eat));
        s.mesh.rotation.set(c.card.rotation.x + q * (r1 - .5) * 9, c.card.rotation.y + q * (r2 - .5) * 9, c.card.rotation.z + q * (r1 - r2) * 4);
        s.mesh.scale.setScalar(c.card.scale.x * (1 - eat * .85));
      }
      // 砕けた瞬間の光と、持ち主の墓地へ向かう光の帯
      const since = t - c.hit;
      if (since >= 0 && since < 320) { const e = since / 320; for (let n = 0; n < 40; n++) { const g = H(n + c.i * 50) * 6.283, r = out(e) * (.1 + H(n + 9) * .85); fx.put(pos.x + Math.cos(g) * r, pos.y + Math.sin(g) * r, pos.z + (H(n + 4) - .5) * r, n % 8 ? .035 + H(n + 2) * .06 : .3, [1.5, 1.1, 2.4], (1 - e) * (n % 8 ? .8 : .12)); } }
      const go = seg(t, c.hit + 180, c.hit + 1000);
      if (go > 0 && go < 1) for (let n = 0; n < 26; n++) {
        const e = io(Math.max(0, Math.min(1, go * 1.25 - n * .009))), lift = Math.sin(e * Math.PI) * 1.1;
        fx.put(lerp(pos.x, c.gy.x, e) + (H(n + c.i * 9) - .5) * .28 * (1 - e), lerp(pos.y, c.gy.y, e) + (H(n + c.i * 9 + 1) - .5) * .28 * (1 - e), lerp(pos.z, .15, e) + lift, (n % 6 ? .06 : .2) * (1 - n / 40), [1.5, 1.2, 2.6], Math.sin(go * Math.PI) * (1 - n / 30));
      }
    });
    // 球が一点に縮む → やわらかい閃光 → 静けさ
    if (crush > 0 && t < BOOM) for (let n = 0; n < 110; n++) { const g = H(n + 600) * 6.283 + crush * 3, r = (1 - crush) * (.6 + H(n + 601) * 2.8); fx.put(C.x + Math.cos(g) * r, C.y + Math.sin(g) * r, C.z + (H(n + 602) - .5) * r, .04 + H(n + 603) * .08, [2.2, 1.8, 3], crush * .9); }
    const boom = seg(t, BOOM, BOOM + 900);
    if (boom > 0 && boom < 1) {
      const e = out(boom);
      fx.put(C.x, C.y, C.z, .8 + e * 4.6, [1.5, 1.25, 2.4], (1 - boom) ** 2 * .45);
      for (let n = 0; n < 220; n++) { const g = H(n + 700) * 6.283, k = H(n + 701) * 2 - 1, s = Math.sqrt(1 - k * k), r = e * (.4 + H(n + 702) * 3.8); fx.put(C.x + Math.cos(g) * s * r, C.y + Math.sin(g) * s * r, C.z + k * r * .55, n % 14 ? .035 + H(n + 703) * .09 : .38, n % 3 ? [1.7, 1.4, 3] : [2.8, 2.7, 3], (1 - boom) * (n % 14 ? .95 : .2)); }
    }
    fx.end();

    // 発動したブラック・ホールの札：手札から魔法・罠の場所へ。終わりに自分の墓地へ
    if (cast) {
      const { from, to, gy } = ctx.cast, inK = io(seg(t, 0, 650)), outK = io(seg(t, END - 800, END - 80));
      const a = outK > 0 ? to : from, b = outK > 0 ? gy : to, k = outK > 0 ? outK : inK, hop = Math.sin(k * Math.PI) * (outK > 0 ? 1.4 : 1.8);
      cast.position.set(lerp(a.x, b.x, k), lerp(a.y, b.y, k), .09 + hop); cast.scale.setScalar(lerp(a.w, b.w, k) / CW);
      cast.rotation.set(hop * .18, 0, 0); cast.visible = t >= 0 && outK < 1;
    }

    // 揺れ：吸い込みの強まり・1枚砕けるごと・閃光
    let shake = .028 * io(seg(t, SWIRL, FIRST)) * (1 - seg(t, CRUSH, BOOM));
    for (const b of breaks) { const d = t - b; if (d >= 0 && d < 380) shake = Math.max(shake, .085 * (1 - d / 380)); }
    if (boom > 0 && boom < .6) shake = Math.max(shake, .17 * (1 - boom / .6));
    st.render(shake);
  };

  const layout = (W, H_, buf) => { st.layout(W, H_, buf); cx = camera.position.x; cy = camera.position.y; C.set(cx, cy + .55, 2.2); };
  const dim = t => io(seg(t, 0, 900)) * (1 - io(seg(t, BOOM + 150, BOOM + 800)));
  return {
    end: END, breaks, layout, draw, low: [bg.m, dust.mesh],
    arrive: breaks.map(b => b + 1000),
    // 盤と札の明るさ：夜に沈む → 閃光で一瞬明るく → 戻る
    light: t => 1 - .5 * dim(t) + .35 * Math.max(0, 1 - Math.abs(t - BOOM - 120) / 320),
    // 空間の歪み：吸い込みが強い間、盤がわずかにねじれて引き込まれる
    warp: t => { const k = io(seg(t, FIRST - 900, FIRST + 400)) * (1 - io(seg(t, CRUSH, BOOM + 250))); return k ? ` rotateZ(${(Math.sin(t / 260) * .9 + .5) * k}deg) scale(${1 - .018 * k - .006 * k * Math.sin(t / 130)})` : ''; },
  };
}
