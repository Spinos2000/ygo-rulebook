// 砂塵のバリア（3D）。砂漠の自然のご加護：砂丘が盛り上がり、太陽の紋が昇る → 砂が巻き上がって半球の守りの壁になる
// → 攻め込んだ相手の3体が壁にぶつかって弾かれ、壁がほどけた砂嵐に飲まれて、順に裏返って横向きになる
import { THREE, BOARD , LIGHT } from './lab-3d.js';
import { seg, io, out, inn, lerp, SEEDS, FADE_AT, FADE } from './lab-common.js';
import { begin, debris, stage, tex, canvas, makeCard, shadow, mist, CW, CH, cardFace, cardBack, table, at3d, movingCards } from './lab-momo.js?v=20261205230933';

const WALL = 600, CLASH = 2300, BLOW = 2650, FLIPS = 3050;
const BASE = -1.9, RAD = 2.75;

/** 砂の煙のかたまり */
function puffCanvas() {
  const c = canvas(128, 128), x = c.getContext('2d');
  for (let i = 0; i < 60; i++) { const [a, b, d] = SEEDS[i], px = 64 + (a - .5) * 66, py = 64 + (b - .5) * 66, r = 10 + d * 20, g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(255,255,255,.16)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); }
  return c;
}
/** 太陽：輪や線は引かず、にじむ光と、ゆらぐ暖かいもやの粒 */
function sunCanvas() {
  const c = canvas(512, 512), x = c.getContext('2d'); x.translate(256, 256);
  const blot = (px, py, r, rgb, a) => { const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)'); x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); };
  blot(0, 0, 250, '255,180,70', .5); blot(0, 0, 130, '255,225,150', .7); blot(0, 0, 60, '255,246,215', .9);
  let s = 11; const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < 170; i++) { const a = rnd() * 7, r = 50 + rnd() * rnd() * 180; blot(Math.cos(a) * r, Math.sin(a) * r * .8, 5 + rnd() * 24, '255,214,130', .1 + rnd() * .2); }
  return c;
}

/** 砂の守りの壁：半球。下から上へ編み上がり、砂の筋が流れ、ふちほど濃い。ぶつかった所から波紋が走る */
function dome(scene) {
  const u = { time: { value: 0 }, alpha: { value: 0 }, grow: { value: 0 }, hit: { value: 0 }, hitAt: { value: new THREE.Vector3(0, 1, 0) } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(RAD, 64, 32, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 n, o; varying vec3 view; void main(){ o = normalize(position); n = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position,1.); view = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `varying vec3 n, o, view; uniform float time, alpha, grow, hit; uniform vec3 hitAt;
      float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
      void main(){
        float rim = pow(1. - abs(dot(normalize(n), normalize(view))), 1.6);
        float a = atan(o.x, o.z), h = o.y;
        float flow = noise(vec2(a * 3.2 - time * 2.2, h * 9. + sin(a * 2. + time) * 1.2)) * .65 + noise(vec2(a * 11. - time * 4., h * 24.)) * .35;
        float up = smoothstep(0., .22, grow * 1.35 - h * .95);
        float edge = smoothstep(.1, 0., abs(grow * 1.35 - h * .95 - .08)) * step(grow, .98);
        float wave = hit > 0. && hit < 1. ? smoothstep(.16, 0., abs(distance(o, hitAt) - hit * 1.9)) * (1. - hit) : 0.;
        vec3 c = mix(vec3(.30,.14,.03), vec3(1.0,.66,.22), smoothstep(.35, .8, flow)) + vec3(2.2,1.7,.8) * (edge + wave) + vec3(.7,.45,.14) * rim;
        float al = (.08 + rim * .55 + flow * .24) * up + edge + wave + smoothstep(.12, 0., h) * .5 * up;
        gl_FragColor = vec4(c, clamp(al, 0., .92) * alpha);
      }` }));
  m.position.set(0, BASE, 0); m.rotation.y = -Math.PI / 2; m.rotation.order = 'XYZ';
  const g = new THREE.Group(); g.position.set(0, BASE, 0); m.position.set(0, 0, 0); g.add(m); g.renderOrder = 2; scene.add(g);
  // 球の前半分を、画面の手前側へ向ける
  m.rotation.set(0, 0, 0);
  return { u, g };
}

export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene } = st;
  const fog = mist(scene, 0x3a2408, 0xa87c40);
  const back = tex(cardBack());
  // 卓で使った時は、裏返る本物のモンスター（場所・大きさ・向き）に合わせる
  const real = movingCards().map(m => ({ code: m.code, p: at3d(m.rect), side: m.side })).filter(m => m.p);
  const list = table ? real : ['4041', '4983', '5504'].map((code, i) => ({ code, p: { x: (i - 1) * 1.25, y: 2.1 }, side: false }));
  const cards = list.map(({ code, p, side }) => {
    const card = makeCard(tex(cardFace(code)), back); scene.add(card);
    const k = p.w ? (side ? p.h : p.w) / CW : 1; card.scale.setScalar(k);
    return { card, k, side, sh: shadow(scene, st.dot), x: p.x, y: p.y };
  });
  const sun = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), new THREE.MeshBasicMaterial({ map: tex(sunCanvas()), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  sun.renderOrder = 1; scene.add(sun);
  const shield = dome(scene);
  const smoke = st.particles(480, false), grain = st.particles(700, true);
  smoke.u.map.value = tex(puffCanvas());

  const pop = debris(scene, { at: CLASH, shape: 'rock', colors: [0xd8b070, 0xa87c40, 0xf0d8a0], n: 46, size: .13 }); // 威力の飛び出し
  const draw = t => {
    const clock = performance.now() / 1000, end = 1 - io(seg(t, FADE_AT + 300, FADE_AT + 300 + FADE));
    fog(.46 * io(seg(t, 0, 900)) * end, clock * 1.6);
    smoke.begin(); grain.begin();
    let shake = 0;
    const rise = out(seg(t, 150, 1100)), grow = io(seg(t, WALL, WALL + 1100)), blow = io(seg(t, BLOW, BLOW + 900));
    // 手前の砂：切り抜きの形は置かず、盛り上がる砂煙のかたまり（3段）
    for (let i = 0; i < 210; i++) { const [a, b, c] = SEEDS[(i * 7 + 3) % 400], row = i % 3, x = (a - .5) * 7 + Math.sin(clock * .5 + row * 2 + b * 6) * .18, top = (BOARD ? -2.6 - row * .3 : -3.5 - row * .42) + Math.sin(x * (1.1 + row * .35) + row * 2.1) * .26; smoke.put(x, lerp(-6.2, top - b * b * 1.3, rise), .2 + row * .22 + c * .1, .55 + c * .8, [[.85, .66, .38], [.72, .52, .26], [.55, .36, .15]][row], end * (BOARD ? .4 : .55) * rise); }
    sun.position.set(0, lerp(-3.4, .35, io(seg(t, 250, 1600))), .06); sun.rotation.z = Math.sin(clock * .3) * .04;
    sun.material.opacity = io(seg(t, 250, 1300)) * end * (.85 + .15 * Math.sin(clock * 2.4));
    sun.scale.setScalar(1 + .25 * Math.sin(Math.PI * seg(t, CLASH, CLASH + 600)));
    // 守りの壁：編み上がる → 受け止めて光る → ほどけて嵐になり、前へ
    shield.u.time.value = clock; shield.u.grow.value = grow; shield.u.alpha.value = (1 - blow) * end * (t >= WALL ? 1 : 0);
    shield.u.hit.value = seg(t, CLASH, CLASH + 800); shield.u.hitAt.value.set(0, .93, .36);
    shield.g.position.set(0, BASE + blow * 2.2, 0); shield.g.scale.set(1 + blow * .8, 1 + blow * .9, .75 + blow * .3); shield.g.rotation.x = .22;
    if (t > CLASH && t < CLASH + 300) shake = .09 * (1 - (t - CLASH) / 300);
    // 壁の足もとから巻き上がる砂（らせん）
    const swirl = io(seg(t, WALL - 200, WALL + 500)) * (1 - blow) * end;
    for (let i = 0; i < 320; i++) {
      const [a, b, c] = SEEDS[i], h = (b + clock * (.22 + c * .35)) % 1, g = a * 6.28 + clock * (1.4 + c) + h * 3, r = RAD * Math.sqrt(Math.max(0, 1 - h * h)) * (1.02 + c * .12) * (1 + blow);
      const front = Math.sin(g);
      grain.put(Math.cos(g) * r, BASE + h * RAD * grow + front * .18, front * r * .75 + .1, .03 + c * .06, [2, 1.45, .65], swirl * grow * Math.sin(h * Math.PI) * (front > 0 ? .9 : .4));
    }
    for (let i = 0; i < 70; i++) { const [a, b, c] = SEEDS[i + 40], g = a * 6.28 + clock * (.8 + c * .6); smoke.put(Math.cos(g) * RAD * (1 + b * .2), BASE + Math.sin(g) * .25 - .1 + b * .5, Math.sin(g) * 1.6 + .4, .8 + c, [.78, .6, .34], .38 * swirl); }
    // ほどけた砂嵐が前へ押し寄せる
    const storm = seg(t, BLOW, FLIPS + 900);
    if (storm > 0 && storm < 1) {
      const front = lerp(.4, 4.6, out(storm));
      for (let i = 0; i < 150; i++) { const [a, b, c, d] = SEEDS[i + 100]; smoke.put((a - .5) * 6.4 + Math.sin(clock * 3 + i) * .2, front - b * b * 2.6, .3 + c * 1.5, 1 + d * 1.6, i % 3 ? [.76, .58, .32] : [.46, .31, .15], .6 * Math.sin(storm * Math.PI)); }
      for (let i = 0; i < 260; i++) { const [a, b, c] = SEEDS[i % 400], f = (a + clock * (.5 + c)) % 1; grain.put(f * 7 - 3.5, front - b * 2.4 + Math.sin(f * 9 + i) * .2, .5 + c * 1.8, .03 + c * .06, [2.1, 1.55, .75], Math.sin(f * Math.PI) * Math.sin(storm * Math.PI)); }
      shake = Math.max(shake, .025 * Math.sin(storm * Math.PI));
    }
    // ご加護の光の粒：太陽の紋から降る
    for (let i = 0; i < 60; i++) { const [a, b, c] = SEEDS[i + 330], f = (clock * (.12 + c * .14) + b) % 1; grain.put((a - .5) * 4.6, 2.2 - f * 5, .8 + c, .04 + c * .07, [2.6, 2.1, 1], Math.sin(f * Math.PI) * .8 * io(seg(t, 500, 1300)) * end); }
    // 相手の3体：攻め込んで壁にぶつかり、弾き返されて、嵐の中で裏返る
    cards.forEach((c, i) => {
      const lunge = inn(seg(t, CLASH - 520 + i * 40, CLASH)), repel = out(seg(t, CLASH, CLASH + 380));
      const at = FLIPS + i * 170, flip = io(seg(t, at, at + 760)), quake = seg(t, at - 260, at) * (1 - flip), up = Math.sin(flip * Math.PI);
      const press = lunge * (1 - repel);
      c.card.position.set(c.x * (1 - press * .35) + Math.sin(t / 21 + i) * .07 * quake, c.y - press * 1.55 + Math.sin(repel * Math.PI) * .3 + up * .35, .12 + press * 1.7 + up * 1.4);
      c.card.rotation.set(-press * .5 + Math.sin(repel * Math.PI) * .8 + up * .5, 0, 0);
      c.card.rotateZ((c.side ? 1 : flip) * Math.PI / 2 + Math.sin(repel * Math.PI) * (i - 1) * .4 + Math.sin(t / 33 + i) * .09 * quake);
      c.card.rotateY(flip * Math.PI);
      c.card.opacity(io(seg(t, 0, 400)) * end);
      c.sh(c.card.position.x + c.card.position.z * .1, c.card.position.y - c.card.position.z * .15, lerp(CW, CH, flip) * 1.5 * c.k, lerp(CH, CW, flip) * 1.4 * c.k, Math.max(.1, .55 - c.card.position.z * .2) * end);
    });
    const spark = seg(t, CLASH, CLASH + 600);
    if (spark > 0 && spark < 1) for (let n = 0; n < 90; n++) { const [a, b, d] = SEEDS[n + 200], g = a * 6.28, r = out(spark) * (.3 + b * 2); grain.put(Math.cos(g) * r, BASE + RAD * .95 + Math.sin(g) * r * .45, 1 + d, .06 + d * .1, [3, 2.4, 1], 1 - spark); }
    smoke.end(); grain.end();
    pop(t, 0, .4);
    st.render(shake);
  };
  return { ratio: LIGHT ? 1 : 1.75, layout: st.layout, draw, end: FADE_AT + FADE };
}
