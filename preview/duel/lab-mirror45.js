// 聖なるバリア －ミラーフォース－（作り直し・先輩のイメージ。段階①アニメーション、効果音は次の段階）。傾く卓の見本 lab-45.html?card=mirror で使う。
// ①伏せ札がめくれて立ち上がる → ②青白いバリアが現れ、攻撃してきたモンスターの暖色の攻撃が当たる → ③バリアが吸収する
// → ④同じ太さの光で攻撃してきたモンスターを撃ち続ける → ⑤左右から細い光が往復してばら撒かれ、攻撃表示を1体ずつ壊す → ⑥最後に攻撃してきたモンスターが壊れる
// 6素材：メイン背景＝青白い光が奥から満ちる暗い空間／背景エフェクト＝流れる光の粒ともや／メインオブジェクト＝厚みと丸みのある青白いバリア／
// その横＝当たった所へ渦を巻いて吸い込まれる光／サブ＝暖色の攻撃・返す太い光・往復する細い光・割れた札の破片／メインエフェクト＝当たった瞬間と最後の閃光、画面と札の揺れ
import { THREE, LIGHT } from './lab-3d.js';
import { seg, io, out, inn, lerp, SEEDS } from './lab-common.js';
import { begin, stage, tex, makeCard, CW, CH, cardBack, at3d, V } from './lab-momo.js?v=20261205230933';
import { softMotes } from './lab-soft.js?v=20261205230933';

const BAR = 800, CHARGE = 1500, FIRE = 2100, HIT = 2500, QUIT = 3800, RET = 4100, THIN = 4700, FIRST = 5600, STEP = 650;
const R = .25; // 攻撃と返す光の太さ（同じ）
const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };
const PALE = [1.35, 1.8, 2.5], BLUE = [.35, .95, 2.2], ICE = [.8, 1.55, 2.2], WARM = [2.3, 1, .22], EMBER = [2, .42, .08], GOLD = [2.4, 1.7, .6];
const NOISE = `float hash(vec3 p){ p = fract(p * .1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
  float noise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }`;

/** メイン背景：暗い空間。奥（相手側の向こう）から青白い光が、起伏のあるもやになって満ちてくる */
function space(scene) {
  const u = { time: { value: 0 }, alpha: { value: 0 }, fill: { value: 0 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(22, 26, LIGHT ? 48 : 100, LIGHT ? 62 : 130), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    // 色は点で計算して間を埋める（画面いっぱいの1画素ごとの計算をしない＝軽い）
    vertexShader: `varying vec3 c; uniform float time, fill; ${NOISE}
      float cloud(vec2 p){ return noise(vec3(p * .45 + vec2(0., time * .35), time * .12)) * .65 + noise(vec3(p * 1.2 + vec2(0., time * .6), 3.)) * .35; }
      void main(){ vec2 q = position.xy; float n = cloud(q), lit = clamp(1. + (n - cloud(q + vec2(0., .5))) * 2.4, .45, 1.7);
        float far = smoothstep(-5.5, 6.5, q.y + (n - .5) * 3.);
        float wisp = smoothstep(.45, .8, noise(vec3(q.x * 1.6, q.y * .55 + time * .8, time * .2)) * .6 + n * .4);
        c = mix(vec3(.001, .003, .012), vec3(.012, .06, .17), far * fill);
        c += vec3(.05, .17, .34) * wisp * (.25 + far) * fill;
        c += vec3(.2, .36, .62) * pow(far, 3.) * (.35 + wisp * .75) * fill * exp(-q.x * q.x / 30.);
        c *= lit;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(q, -(1. - n) * 1.8 - .25, 1.); }`,
    fragmentShader: `varying vec3 c; uniform float alpha; void main(){ gl_FragColor = vec4(c, alpha); }` }));
  m.renderOrder = -3; m.frustumCulled = false; scene.add(m);
  return { m, u };
}

/** 厚みと丸みのある青白いバリア。レンズのようにふくらんだ盾を、攻撃の向きへ反らせて立てる。内側の核と外の膜の2層 */
function barrier(scene, W, Hh) {
  const group = new THREE.Group(); scene.add(group);
  const u = { time: { value: 0 }, alpha: { value: 0 }, hit: { value: V(0, 0, 0) }, force: { value: 0 } };
  const shell = (thick, grow, power, order) => {
    const geo = new THREE.SphereGeometry(1, LIGHT ? 48 : 96, LIGHT ? 32 : 64), p = geo.attributes.position;
    const full = v => Math.sign(v) * Math.abs(v) ** .72; // 角の丸い、ふっくらした盾の形
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z) || 1, a = x / r, b = z / r, rr = Math.min(1, r);
      const xx = full(a) * rr * W / 2 * grow, zz = full(b) * rr * Hh / 2 * grow;
      p.setXYZ(i, xx, y * thick - (xx / (W / 2)) ** 2 * .55 - (zz / (Hh / 2)) ** 2 * .22, zz);
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ...u, power: { value: power } }, transparent: true, depthWrite: false,
      vertexShader: `varying vec3 n, e, o; varying float vflow; uniform float time; ${NOISE}
        void main(){ o = position; vec4 mv = modelViewMatrix * vec4(position,1.); n = normalize(normalMatrix * normal); e = -mv.xyz;
          vflow = noise(o * 1.7 + vec3(0., 0., -time * .8)) * .6 + noise(o * 4.2 + vec3(time * .6, 0., time * .3)) * .4; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 n, e, o; varying float vflow; uniform float time, alpha, force, power; uniform vec3 hit;
        void main(){ vec3 nn = normalize(n); float f = abs(dot(nn, normalize(e)));
          float flow = vflow;
          float lamp = max(0., dot(nn, normalize(vec3(-.45, .55, .7))));          // 左上からの光で丸みを出す
          float shine = pow(lamp, 18.);
          float d = length((o - hit) * vec3(1., .4, 1.));
          float wave = force * exp(-d * d * 1.3) + force * .45 * exp(-d * .9) * smoothstep(.45, .75, vflow + .22 * sin(d * 7. - time * 9. + o.x * 3.));
          float rim = pow(1. - f, 1.4) * smoothstep(0., .3, f);                    // ふちは線にせず、外へ向けて溶ける
          vec3 c = mix(vec3(.015, .1, .34), vec3(.2, .62, 1.05), smoothstep(.3, .75, flow) * .8 + lamp * .25);
          c += vec3(.75, 1.15, 1.5) * rim + vec3(1.4, 1.6, 1.8) * shine + vec3(1.1, .62, .3) * wave;
          float a = (.2 + rim * .75 + smoothstep(.5, .8, flow) * .3 + shine * .5 + wave * .4) * smoothstep(0., .22, f);
          gl_FragColor = vec4(c, clamp(a * power, 0., .8) * alpha * .88); }` }));
    m.renderOrder = order; group.add(m); return m;
  };
  shell(.34, 1, 1, 1.5); shell(.16, .84, .6, 1.4);
  return { group, u };
}

/** 厚みのある光の束：芯・中ほど・外のにじみの3層。ふちは線にせず、流れる濃淡を持つ */
function beam(scene, core, mid, outer, order = 2.2) {
  const group = new THREE.Group(); scene.add(group);
  const u = { time: { value: 0 }, alpha: { value: 0 }, len: { value: 1 } };
  const geo = new THREE.CylinderGeometry(1, 1, 1, LIGHT ? 14 : 26, LIGHT ? 22 : 40, true);
  [[.45, core, 1.1, .95], [1, mid, 1.6, .75], [1.9, outer, 2.8, .45]].forEach(([k, col, soft, op], i) => {
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ...u, tint: { value: new THREE.Vector3(...col) }, soft: { value: soft }, op: { value: op }, phase: { value: i * 2.3 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `varying vec3 n, e; varying float run; uniform float time, len, phase; ${NOISE}
        void main(){ float h = (position.y + .5) * len;
          run = noise(vec3(position.x * 2., position.z * 2., h * 2.2 - time * 9. + phase));
          float swell = 1. + (noise(vec3(position.x * 1.5, h * 2.6 - time * 7., position.z * 1.5 + phase)) - .5) * .55;
          float tip = smoothstep(0., .07, .5 - abs(position.y)) * .75 + .25;
          vec4 mv = modelViewMatrix * vec4(position.x * swell * tip, position.y, position.z * swell * tip, 1.);
          n = normalize(normalMatrix * vec3(position.x, 0., position.z)); e = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 n, e; varying float run; uniform vec3 tint; uniform float alpha, soft, op;
        void main(){ float f = pow(abs(dot(normalize(n), normalize(e))), soft);
          gl_FragColor = vec4(tint * (.65 + run * .8), alpha * op * f * (.5 + run * .7)); }` }));
    m.scale.set(k, 1, k); m.renderOrder = order + i * .01; m.frustumCulled = false; group.add(m);
  });
  const dir = new THREE.Vector3(), up = V(0, 1, 0);
  /** from → to、太さ r、濃さ a */
  return (from, to, r, a, time) => {
    dir.copy(to).sub(from); const len = dir.length();
    group.visible = a > .01 && len > .05 && r > .002;
    if (!group.visible) return;
    group.position.copy(from).addScaledVector(dir, .5); group.quaternion.setFromUnitVectors(up, dir.divideScalar(len));
    group.scale.set(r, len, r); u.alpha.value = a; u.time.value = time; u.len.value = len;
  };
}

/** 閃光：平らな円ではなく、ふちの無い立体の光のかたまり */
function glow(scene, col, order = 4) {
  const u = { alpha: { value: 0 }, tint: { value: new THREE.Vector3(...col) } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 n, e; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); n = normalize(normalMatrix * normal); e = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 n, e; uniform vec3 tint; uniform float alpha; void main(){ float f = pow(abs(dot(normalize(n), normalize(e))), 3.2); gl_FragColor = vec4(tint, alpha * f); }' }));
  m.renderOrder = order; scene.add(m);
  return (p, s, a) => { m.visible = a > .005 && s > .01; if (!m.visible) return; m.position.copy(p); m.scale.setScalar(s); u.alpha.value = a; };
}

/** targets：壊れる札（相手の攻撃表示モンスター）[{ at, face, gy, to, attacker }]／cast：{ face, from, to, gy } */
export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene, camera } = st;
  const board = at3d(ctx.board) || { x: 0, y: 0, w: 5.6, h: 8 };
  const list = ctx.targets || [];
  const at = list.findIndex(c => c.attacker), main = at < 0 ? 0 : at;   
  const others = list.map((c, i) => i).filter(i => i !== main).sort((a, b) => list[a].at.x - list[b].at.x);
  const FINAL = others.length ? FIRST + (others.length - 1) * STEP + 1250 : RET + 1300, END = FINAL + 2300;
  const brk = list.map((c, i) => i === main ? FINAL : FIRST + others.indexOf(i) * STEP);

  const back = tex(cardBack()), dot = SEEDS;
  const bg = space(scene);
  const drift = softMotes(scene, LIGHT ? 420 : 700, { order: -1 });
  const haze = softMotes(scene, 40, { order: -2 });

  const wallY = board.y - 1.15, W = Math.min(4.4, board.w * .8), Hh = 1.55;
  const wall = barrier(scene, W, Hh);
  const attacker = list[main] ? list[main].at : { x: 0, y: board.y + 1.6, w: .8, h: 1.1 };
  const WZ = .82;
  const impact = V(board.x - (attacker.x - board.x) * .25 - .35, wallY + .22, WZ);      // バリアの相手側の面
  const muzzle = V(attacker.x, attacker.y, .75);
  wall.u.hit.value.set(impact.x - board.x, .22, 0);
  const swirl = softMotes(scene, LIGHT ? 600 : 900, { order: 3 });
  const wallDust = softMotes(scene, 420, { order: 1.7 });
  const sparks = softMotes(scene, LIGHT ? 900 : 1300, { order: 3.2 });

  const attack = beam(scene, [1.7, .9, .2], [1.25, .3, .01], [.6, .05, .0]);
  const reply = beam(scene, [1.15, 1.6, 2.1], [.12, .65, 1.7], [.02, .14, .75], 2.3);
  const N = LIGHT ? 7 : 9, thin = Array.from({ length: N }, () => beam(scene, [.8, 1.2, 1.7], [.1, .5, 1.3], [.01, .12, .55], 2.4));
  const flash = glow(scene, [1.7, 1.9, 2.3]), boom = glow(scene, [1.5, 1.8, 2.4]), charge = glow(scene, [2.2, .85, .12], 2.6), seed = glow(scene, [.9, 1.5, 2.4], 2.7);

  const make = face => { const holder = new THREE.Group(), card = makeCard(tex(face), back); holder.add(card); scene.add(holder); return { holder, card, face }; };
  // 壊れる札と、その破片（札の絵のまま割れる）
  const NX = 3, NY = 4;
  const foes = list.map((c, i) => {
    const o = make(c.face), map = tex(c.face), k = Math.min(c.at.w, c.at.h) / CW;
    const P = [], shards = [];
    for (let j = 0; j <= NY; j++) for (let n = 0; n <= NX; n++) { const s = dot[(i * 40 + j * (NX + 1) + n) % 400]; P.push([(n / NX - .5) * CW + (n && n < NX ? (s[0] - .5) * CW / NX * .7 : 0), (j / NY - .5) * CH + (j && j < NY ? (s[1] - .5) * CH / NY * .7 : 0)]); }
    const side = new THREE.MeshStandardMaterial({ color: 0xcdbb92, roughness: .5, transparent: true });
    const skin = new THREE.MeshBasicMaterial({ map, transparent: true });
    for (let j = 0; j < NY; j++) for (let n = 0; n < NX; n++) {
      const q = [j * (NX + 1) + n, j * (NX + 1) + n + 1, (j + 1) * (NX + 1) + n + 1, (j + 1) * (NX + 1) + n];
      for (const tri of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) {
        const pts = tri.map(v => P[v]), cx = (pts[0][0] + pts[1][0] + pts[2][0]) / 3, cy = (pts[0][1] + pts[1][1] + pts[2][1]) / 3;
        const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x - cx, y - cy)));
        const geo = new THREE.ExtrudeGeometry(shape, { depth: .045, bevelEnabled: false });
        const p = geo.attributes.position, uv = geo.attributes.uv;
        for (let v = 0; v < p.count; v++) uv.setXY(v, (p.getX(v) + cx) / CW + .5, (p.getY(v) + cy) / CH + .5);
        const m = new THREE.Mesh(geo, [skin, side]); m.visible = false; scene.add(m);
        shards.push({ m, cx, cy, s: dot[(i * 61 + shards.length * 3 + 9) % 400] });
      }
    }
    return { ...c, ...o, i, k, base: c.at.w > c.at.h ? Math.PI / 2 : 0, shards, skin, side, at_: brk[i] };
  });
  const cast = ctx.cast ? make(ctx.cast.face) : null;

  const place = (o, x, y, z, rx, ry, rz, k) => { o.holder.position.set(x, y, z); o.card.rotation.set(rx, ry, rz); o.card.scale.setScalar(k); };
  const A = new THREE.Vector3(), B = new THREE.Vector3(), E = new THREE.Vector3();
  const rowY = list.length ? list.reduce((a, c) => a + c.at.y, 0) / list.length : attacker.y;

  /** 細い光の先：盤の相手側を左右に何往復もし、壊す瞬間はその札へ向く */
  const aim = (j, t, p) => {
    const s = (t - THIN) / 1000, w = 4.2 + H(j + 3) * 3.4, x = board.x + Math.sin(s * w + j * 2.1 + H(j) * 2) * board.w * (.36 + H(j + 5) * .14), y = rowY + Math.sin(s * w * .57 + j * 1.3) * .75 + .15;
    p.set(x, y, .06);
    others.forEach((i, n) => {
      if (n % N !== j && (n + 4) % N !== j) return;
      const k = io(seg(t, brk[i] - 420, brk[i] - 130)) * (1 - io(seg(t, brk[i] + 60, brk[i] + 320)));
      p.x = lerp(p.x, list[i].at.x, k); p.y = lerp(p.y, list[i].at.y, k); p.z = lerp(p.z, .2, k);
    });
    return p;
  };

  const draw = t => {
    const time = Math.max(0, t) / 1000;
    const dark = io(seg(t, 250, 1100)) * (1 - io(seg(t, END - 1000, END - 150)));
    bg.u.time.value = time; bg.u.alpha.value = .975 * dark; bg.u.fill.value = io(seg(t, 350, 1900)); bg.m.visible = dark > .002;
    bg.m.position.set(board.x, board.y, 0);

    // 背景エフェクト：ゆっくり流れる光の粒ともや（奥から手前へ）
    drift.begin(); haze.begin();
    if (dark > .002) {
      for (let i = 0, n = LIGHT ? 420 : 700; i < n; i++) {
        const f = (H(i) + time * (.03 + H(i + 1) * .05)) % 1, y = board.y + 6.5 - f * 12;
        drift.put(board.x + (H(i + 2) - .5) * 9 + Math.sin(time * .6 + i) * .15, y, .08 + H(i + 3) ** 2 * 2.6, .018 + H(i + 4) ** 3 * .1, i % 5 ? PALE : BLUE, dark * Math.sin(f * Math.PI) * .75);
      }
      for (let i = 0; i < 40; i++) {
        const f = (H(i + 800) + time * .022) % 1;
        haze.put(board.x + (H(i + 801) - .5) * 8 + Math.sin(time * .3 + i) * .4, board.y + 6 - f * 11, .1 + H(i + 802) * .9, 1 + H(i + 803) * 1.5, i % 3 ? [.14, .4, .85] : [.35, .6, 1], dark * Math.sin(f * Math.PI) * .09);
      }
    }
    drift.end(); haze.end();

    // メインオブジェクト：バリア。下から厚みを持って立ち上がり、受けると押されて揺れる
    const born = out(seg(t, BAR, BAR + 800)), gone = io(seg(t, FINAL + 500, FINAL + 1300));
    const taking = io(seg(t, HIT, HIT + 120)) * (1 - io(seg(t, QUIT, QUIT + 300)));
    const push = Math.max(0, 1 - Math.abs(t - HIT - 90) / 260);
    wall.group.visible = born > 0 && gone < 1;
    wall.group.position.set(board.x + Math.sin(t / 23) * .018 * taking, wallY - push * .22 + Math.cos(t / 31) * .015 * taking, WZ * born);
    wall.group.scale.set(.35 + .65 * born, .4 + .6 * born, (.12 + .88 * born) * (1 + .012 * Math.sin(time * 4)));
    wall.u.time.value = time; wall.u.alpha.value = born * (1 - gone);
    wall.u.force.value = Math.max(taking * (.75 + .25 * Math.sin(t / 47)), push, .55 * io(seg(t, RET - 250, RET)) * (1 - io(seg(t, FINAL, FINAL + 500))));
    wallDust.begin();
    const near = born * (1 - gone), scatter = gone;
    for (let i = 0; i < 420 && born > 0; i++) {
      const u = (H(i + 30) + time * (.08 + H(i + 31) * .16)) % 1, x = (H(i + 32) - .5) * W * 1.04, z = (u - .5) * Hh * 1.05;
      const y = -.55 * (x / (W / 2)) ** 2 + (H(i + 33) > .5 ? .38 : -.38) * (.7 + H(i + 34) * .6);
      const come = 1 - born;
      wallDust.put(board.x + x * (1 + come * 1.4 + scatter * .5), wallY + y + (H(i + 35) - .5) * (come * 3 + scatter * 2), WZ * born + z + scatter * H(i + 36) * 1.4, .02 + H(i + 37) ** 3 * .1, i % 4 ? ICE : PALE, Math.sin(u * Math.PI) * (near > 0 || scatter < 1 ? 1 - scatter : 0) * .8);
    }
    wallDust.end();

    // 暖色の攻撃：攻撃してきた札の前で力をためて、バリアへ撃つ。吸い込まれて細っていく
    const gather = io(seg(t, CHARGE, FIRE)) * (1 - io(seg(t, FIRE + 250, FIRE + 600)));
    charge(muzzle, .5 * gather, gather * .6);
    const reach = inn(seg(t, FIRE, HIT)), drain = inn(seg(t, QUIT - 350, QUIT + 150));
    A.copy(muzzle).lerp(impact, drain); B.copy(muzzle).lerp(impact, reach);
    attack(A, B, R * (1 - drain * .55), t > FIRE && drain < 1 ? 1 : 0, time);

    // バリアの横：当たった所へ、攻撃が渦を巻いて吸い込まれる光
    swirl.begin();
    if (taking > 0) {
      for (let i = 0, n = LIGHT ? 520 : 800; i < n; i++) {
        const u = (H(i + 10) + time * (.7 + H(i + 11) * .8)) % 1, q = 1 - u, r = .08 + q ** 1.3 * (.5 + H(i + 12) * .9), g = (i % 4) / 4 * 6.283 + q * 5.2 + time * 5 + (H(i + 13) - .5) * .8;
        swirl.put(impact.x + Math.cos(g) * r, impact.y + .08 + q * .4 + (H(i + 14) - .5) * .2, impact.z + Math.sin(g) * r * .85, .018 + H(i + 15) ** 2 * .07 * (.4 + u), u > .93 ? GOLD : i % 3 ? WARM : EMBER, taking * Math.sin(Math.min(1, u * 1.05) * Math.PI) * .6);
      }
      for (let i = 0; i < 80; i++) { // 弾けて散る火の粉
        const u = (H(i + 60) + time * (1.1 + H(i + 61))) % 1, g = H(i + 62) * 6.283, r = out(u) * (.4 + H(i + 63) * 1.3);
        swirl.put(impact.x + Math.cos(g) * r, impact.y + .25 + u * .5, impact.z + Math.sin(g) * r - u * u * .6, .05 * (1 - u) + .015, i % 2 ? EMBER : GOLD, taking * (1 - u));
      }
    }
    swirl.end();
    // 吸い込んだ光が、バリアの中でたまってから撃ち返される
    const store = io(seg(t, HIT, QUIT)) * (1 - io(seg(t, RET + 150, RET + 600)));
    seed(impact, .22 + .26 * store + .04 * Math.sin(t / 60), store * .35);

    // 返す光：当たった攻撃と同じ太さで、攻撃してきた札を撃ち続ける。最後にひときわ太くなる
    const ret = out(seg(t, RET, RET + 300)), surge = io(seg(t, FINAL - 450, FINAL)), off = io(seg(t, FINAL + 120, FINAL + 520));
    E.set(attacker.x, attacker.y, .15);
    B.copy(impact).lerp(E, ret);
    reply(impact, B, R * (1 + .06 * Math.sin(t / 37) + surge * .55) * (1 - off), t > RET ? 1 - off : 0, time);
    // 細い光：太い光の左右から、何本も向きを変えながら
    thin.forEach((set, j) => {
      const born_ = io(seg(t, THIN + j * 90, THIN + j * 90 + 260)), end_ = io(seg(t, FINAL - 700 + j * 25, FINAL - 350 + j * 25));
      const a = others.length ? born_ * (1 - end_) : 0;
      if (a <= .01) { set(A, A, 0, 0, time); return; }
      const u = .1 + (j >> 1) / Math.max(1, (N - 1) >> 1) * .75, side = j % 2 ? 1 : -1;
      A.copy(impact).lerp(E, u); A.x += side * R * 2.4; A.z += (H(j + 71) - .5) * R * 2;
      aim(j, t, B);
      set(A, E.clone().copy(A).lerp(B, born_), .05 * (.8 + H(j + 72) * .5), a, time + j);
      E.set(attacker.x, attacker.y, .15);
    });

    // 当たっている所の光の粒（太い光・細い光の先）
    sparks.begin();
    const burn = ret >= 1 ? 1 - off : 0;
    for (let i = 0; i < 90 && burn > 0; i++) { const u = (H(i + 90) + time * (1.4 + H(i + 91))) % 1, g = H(i + 92) * 6.283, r = out(u) * (.25 + H(i + 93) * .8); sparks.put(attacker.x + Math.cos(g) * r, attacker.y + Math.sin(g) * r * .8, .12 + u * (.3 + H(i + 94) * .9), .09 * (1 - u) + .015, i % 3 ? BLUE : ICE, burn * (1 - u) * .6); }
    if (others.length && t > THIN && t < FINAL) for (let j = 0; j < N; j++) {
      const a = io(seg(t, THIN + j * 90 + 200, THIN + j * 90 + 400)) * (1 - io(seg(t, FINAL - 700 + j * 25, FINAL - 350 + j * 25)));
      for (let n = 0; n < 22 && a > 0; n++) { // 先がなぞった跡に、粒が舞い上がって残る
        const old = t - n * 22; aim(j, old, B);
        sparks.put(B.x + (H(j * 30 + n) - .5) * .16, B.y + (H(j * 30 + n + 1) - .5) * .16, .08 + n * .018 * (1 + H(j + n)), .09 * (1 - n / 24), n % 3 ? BLUE : ICE, a * (1 - n / 22) * .55);
      }
    }

    // 壊れる札：受けて震え、割れて、光の粒が持ち主の墓地へ
    let shake = 0, light = 0;
    foes.forEach(f => {
      const { x, y } = f.at, K = f.at_, isMain = f.i === main;
      const quake = isMain ? io(seg(t, RET + 250, RET + 420)) * (t < K ? 1 : 0) : seg(t, K - 200, K) * (t < K ? 1 : 0);
      const lift = isMain ? io(seg(t, CHARGE - 200, CHARGE + 200)) : 0; // 攻撃してきた札は身を起こす
      place(f, x + Math.sin(t / 17) * .045 * quake, y + Math.cos(t / 23) * .035 * quake, .09 + lift * .4 + quake * .06, -lift * .38 + Math.sin(t / 29) * .1 * quake, Math.sin(t / 41) * .12 * quake, f.base, f.k);
      f.card.opacity(t >= 0 && t < K ? 1 : 0);
      const crack = seg(t, K, K + 1000);
      f.shards.forEach(h => {
        h.m.visible = t >= K && crack < 1;
        if (!h.m.visible) return;
        const [a, b, c] = h.s, d = out(crack) * (.7 + a * 1.9), n = Math.hypot(h.cx, h.cy) || 1;
        h.m.position.set(x + (h.cx + h.cx / n * d) * f.k, y + (h.cy + h.cy / n * d) * f.k - crack * .35, .12 + Math.sin(Math.min(1, crack * 1.1) * Math.PI) * (.4 + c * 1.5));
        h.m.rotation.set(crack * (a - .5) * 13, crack * (b - .5) * 13, f.base + crack * (c - .5) * 8);
        h.m.scale.setScalar(f.k);
      });
      f.skin.opacity = f.side.opacity = 1 - seg(crack, .6, 1);
      const b = seg(t, K, K + 750);
      if (b > 0 && b < 1) {
        shake = Math.max(shake, (isMain ? .16 : .065) * (1 - b));
        for (let n = 0; n < (isMain ? 150 : 50); n++) { const g = H(n + f.i * 50) * 6.283, r = out(b) * (.2 + H(n + f.i * 50 + 1) * (isMain ? 2.6 : 1.1)); sparks.put(x + Math.cos(g) * r, y + Math.sin(g) * r, .15 + H(n + 2) * (isMain ? 2 : 1) * out(b), (.03 + H(n + 3) * .11) * (1 - b * .5), n % 4 === 0 ? GOLD : n % 2 ? ICE : PALE, 1 - b); }
      }
      if (!isMain) light = Math.max(light, 1 - Math.abs(t - K - 60) / 220);
      const go = seg(t, K + 300, K + 1100);
      if (go > 0 && go < 1) for (let n = 0; n < 24; n++) { const e = io(Math.max(0, Math.min(1, go * 1.25 - n * .01))); sparks.put(lerp(x, f.gy.x, e) + (H(n + f.i * 9) - .5) * .25 * (1 - e), lerp(y, f.gy.y, e) + (H(n + f.i * 9 + 1) - .5) * .25 * (1 - e), lerp(.5, .15, e) + Math.sin(e * Math.PI) * .7, (n % 6 ? .06 : .18) * (1 - n / 40), n % 2 ? ICE : PALE, Math.sin(go * Math.PI) * (1 - n / 28)); }
      const put = seg(t, K + 1000, K + 1600);
      if (put > 0 && put < 1) for (let n = 0; n < 16; n++) { const g = H(n + f.i * 17) * 6.283, r = Math.sqrt(H(n + f.i * 17 + 1)) * (.18 + out(put) * .34); sparks.put(f.gy.x + Math.cos(g) * r, f.gy.y + Math.sin(g) * r, .1 + H(n + f.i * 17 + 2) * .5 + put * .3, .05 + H(n + f.i * 17 + 3) * (n % 5 ? .08 : .26), n % 2 ? PALE : ICE, (1 - put) * (n % 5 ? .85 : .25)); }
    });
    sparks.end();

    // メインエフェクト：当たった瞬間と最後の閃光
    const first = seg(t, HIT - 20, HIT + 380), last = seg(t, FINAL - 30, FINAL + 800);
    flash(impact, .3 + out(first) * 1.7, first > 0 && first < 1 ? (1 - first) * .28 : 0);
    E.set(attacker.x, attacker.y, .5);
    boom(E, .5 + out(last) * 3.8, last > 0 && last < 1 ? (1 - last) * .55 : 0);

    // 発動した札：伏せ札がめくれた後、立ち上がって見せる → バリアの手前で寝る → 墓地へ
    if (cast) {
      const { to, gy } = ctx.cast, k = to.w / CW, up = io(seg(t, 0, 380)) * (1 - io(seg(t, BAR + 500, BAR + 1100))), outK = io(seg(t, END - 650, END - 40)), hop = Math.sin(outK * Math.PI) * 1.4;
      const big = 1 + up * .45, rx = up * .95;
      if (outK > 0) place(cast, lerp(to.x, gy.x, outK), lerp(to.y, gy.y, outK), .09 + hop, hop * .18, 0, 0, lerp(to.w, gy.w, outK) / CW);
      else place(cast, to.x, to.y, .09 + Math.sin(rx) * CH * k * big / 2 + up * .1, rx, 0, 0, k * big);
      cast.card.opacity(t >= 0 && outK < 1 ? 1 : 0);
    }

    const hitShake = .15 * Math.max(0, 1 - Math.max(0, t - HIT) / 450) * (t > HIT ? 1 : 0);
    const beamShake = .022 * taking + .028 * burn;
    st.render(Math.max(shake, hitShake, beamShake));
  };

  const layout = (W_, H_, buf) => st.layout(W_, H_, buf);
  return {
    end: END, breaks: brk.slice().sort((a, b) => a - b), layout, draw, low: [bg.m, drift.mesh, haze.mesh],
    arrive: list.map((c, i) => brk[i] + 1100),
    light: t => 1 - .4 * io(seg(t, 250, 1100)) * (1 - io(seg(t, END - 1000, END - 150))),
    warm: [300, 1300, HIT + 200, RET + 400, FIRST, FINAL + 200],
  };
}
