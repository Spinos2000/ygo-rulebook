// ブラック・ホール（3D・手作り）。空間が歪んで暗くなり、光の円盤が渦を巻く黒い穴が開く → 場のモンスターが引きはがされ、
// 引き伸ばされながら渦を回って吸い込まれる → 穴が一点につぶれ、衝撃の輪が走る
import { THREE , LIGHT } from './lab-3d.js';
import { seg, io, out, inn, lerp, SEEDS, FADE_AT, FADE } from './lab-common.js';
import { begin, debris, stage, tex, makeCard, shadow, mist, CW, CH, cardFace, cardBack, table, at3d, movingCards, V } from './lab-momo.js?v=20261204204445';

const OPEN = 400, PULL = 1500, CRUSH = 4100;

/** 円盤：内側ほど熱く速く回る筋。中心は真っ黒 */
function disk(scene) {
  const u = { time: { value: 0 }, alpha: { value: 0 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 96, 96), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false,
    // 立体の円盤：中心は深い穴、まわりは盛り上がった輪と渦の腕
    vertexShader: `varying vec2 p; varying float lit; uniform float time;
      void main(){ p = position.xy; float r = length(p), a = atan(p.y, p.x);
        float arm = sin((a + 2.6 / (r + .22) - time * 1.4) * 3.) * smoothstep(.25, .45, r) * smoothstep(1., .55, r);
        float z = -.6 * exp(-r * r * 11.) + .17 * exp(-pow((r - .42) * 5., 2.)) + .07 * arm;
        lit = 1. + .35 * arm;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, z, 1.); }`,
    fragmentShader: `varying vec2 p; varying float lit; uniform float time, alpha;
      float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
      void main(){
        float r = length(p), a = atan(p.y, p.x);
        float sw = a + 2.6 / (r + .22) - time * (1.2 + .5 / (r + .2));
        vec2 ring = vec2(cos(sw), sin(sw));
        float n = noise(ring * 2.4 + r * 7.) * .55 + noise(ring * 6. - r * 15.) * .3 + noise(ring * 13. + r * 30.) * .15;
        float band = smoothstep(.22, .34, r) * smoothstep(1., .46, r);
        vec3 hot = mix(vec3(.35,.05,.6), vec3(1.4,.5,.9), smoothstep(.6, .34, r));
        hot = mix(hot, vec3(2.6,1.9,1.5), smoothstep(.38, .27, r));
        vec3 c = hot * pow(n, 2.2) * 2.3 * band;
        float rim = exp(-pow((r - .255) * 46., 2.));
        c += vec3(2.8,2.2,2.6) * rim;
        float core = smoothstep(.262, .235, r);
        c *= 1. - core;
        float al = max(max(core, band * (.35 + n * .75)), rim) + smoothstep(.95, .25, r) * .35;
        gl_FragColor = vec4(c * lit, clamp(al, 0., 1.) * alpha);
      }` }));
  m.renderOrder = 2; scene.add(m);
  return { m, u };
}

export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene } = st;
  const space = mist(scene, 0x020006, 0x1c0634);
  const back = tex(cardBack());
  const hole = disk(scene);
  // 吸い込むモンスター。卓で使った時は、いま壊れる本物の札（両方の場）
  const real = movingCards().map(m => ({ code: m.code, p: at3d(m.rect), side: m.side })).filter(m => m.p);
  // 卓で使った時は本当に巻きこまれる札だけ（見本の札は出さない）
  const list = table || real.length ? real : [['4041', -1.25, 2.1], ['4983', .1, 2.1], ['5504', 1.4, 2.1], ['5503', -.8, -1.9], ['5559', .8, -1.9]].map(([code, x, y]) => ({ code, p: { x, y, w: CW }, side: false }));
  const C = V(0, list.reduce((a, c) => a + c.p.y, 0) / Math.max(1, list.length) * (real.length ? .35 : 0), .25);
  const cards = list.map(({ code, p, side }, i) => {
    const c = makeCard(tex(cardFace(code)), back); scene.add(c);
    const dx = p.x - C.x, dy = p.y - C.y;
    return { c, p, side, k: (side ? p.h : p.w) / CW, r0: Math.hypot(dx, dy), a0: Math.atan2(dy, dx), start: PULL + i * 190, s: SEEDS[30 + i], sh: shadow(scene, st.dot) };
  });
  // 引き寄せられる岩と破片
  const rockM = new THREE.MeshStandardMaterial({ color: 0x5a4a70, metalness: .35, roughness: .6, flatShading: true, transparent: true });
  const rocks = Array.from({ length: 34 }, (_, i) => { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(.07 + SEEDS[i][3] * .13), rockM); scene.add(m); return m; });
  const rings = [0, 1, 2].map(i => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, .018 + (2 - i) * .012, 8, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(i === 1 ? 1.1 : 1.8, .8, 2.4), transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending })); scene.add(m); return m; });
  const ps = st.particles(560);

  const pop = debris(scene, { at: CRUSH, shape: 'rock', colors: [0x3a1a5a, 0x6a3aa8, 0x16081f], n: 48, size: .2, glow: .4 }); // 威力の飛び出し
  const draw = t => {
    const clock = performance.now() / 1000, end = 1 - io(seg(t, FADE_AT, FADE_AT + FADE));
    space(.78 * io(seg(t, 0, 900)) * (1 - seg(t, CRUSH + 300, CRUSH + 1200)), clock * 1.5);
    ps.begin();
    const open = out(seg(t, OPEN, OPEN + 900)), crush = inn(seg(t, CRUSH, CRUSH + 450)), size = open * (1 - crush) * (1 + .06 * Math.sin(clock * 7));
    hole.u.time.value = clock; hole.u.alpha.value = open * (1 - seg(crush, .85, 1));
    hole.m.visible = size > .001;
    hole.m.position.copy(C); hole.m.scale.setScalar(2.35 * size); hole.m.rotation.x = -.38;
    let shake = .018 * open * (1 - seg(t, CRUSH, CRUSH + 200));
    cards.forEach(card => {
      const [a, b] = card.s, p = seg(t, card.start, card.start + 1500), pull = inn(p), tremble = io(seg(t, OPEN + 200, card.start)) * (1 - p);
      const ang = card.a0 + pull * (4.4 + a * 2) + p * .8, r = card.r0 * (1 - pull);
      card.c.opacity(io(seg(t, 0, 300)) * (1 - seg(p, .86, 1)));
      card.c.position.set(C.x + Math.cos(ang) * r + Math.sin(t / 19 + a * 9) * .06 * tremble, C.y + Math.sin(ang) * r + Math.cos(t / 23 + b * 9) * .05 * tremble, .1 + Math.sin(p * Math.PI) * (.9 + b * .7) + tremble * .12);
      // 穴の方を向いて、細く長く引き伸ばされる
      const face = ang + Math.PI / 2, stretch = 1 + pull * pull * 2.4, base = card.side ? Math.PI / 2 : 0;
      card.c.rotation.set(0, 0, lerp(base + Math.sin(t / 31 + a) * .1 * tremble, face, io(seg(p, 0, .45))));
      card.c.rotateX(Math.sin(p * Math.PI) * (a - .5) * 1.6); card.c.rotateY(Math.sin(p * Math.PI * 2) * (b - .5));
      const k = card.k * (1 - pull * .88); card.c.scale.set(k / Math.sqrt(stretch), k * stretch, k);
      card.sh(card.c.position.x + card.c.position.z * .12, card.c.position.y - card.c.position.z * .18, CW * card.k * 1.5, CH * card.k * 1.35, Math.max(0, .5 - card.c.position.z * .3) * (1 - p));
      if (p > 0 && p < 1) for (let n = 1; n < 9; n++) { const q = inn(Math.max(0, p - n * .028)), g = card.a0 + q * (4.4 + a * 2) + Math.max(0, p - n * .028) * .8, rr = card.r0 * (1 - q); ps.put(C.x + Math.cos(g) * rr, C.y + Math.sin(g) * rr, .35, .26 - n * .024, [1.8, .8, 2.8], (1 - n / 9) * .6 * Math.min(1, p * 4)); }
    });
    rocks.forEach((m, i) => {
      const [a, b, c] = SEEDS[i], f = ((t - OPEN) / (1500 + c * 900) + b) % 1, r = (1 - f * f) * 3.7, g = a * 6.28 + f * f * 6 + clock * .3;
      m.visible = t > OPEN + b * 600 && size > .05;
      m.position.set(C.x + Math.cos(g) * r, C.y + Math.sin(g) * r * .85, .2 + c * 1.2 * (1 - f)); m.rotation.set(clock * (1 + a * 3), clock * (b * 3), 0); m.scale.setScalar((1 - f * .8) * (1 - crush));
    });
    rockM.opacity = io(seg(t, OPEN, OPEN + 600));
    for (let i = 0; i < 300; i++) {
      const [a, b, c] = SEEDS[i], f = (clock * (.22 + c * .3) + b) % 1, r = (1 - f) * (3.8 - crush * 2), g = a * 6.28 + f * f * 8 + clock * .8;
      ps.put(C.x + Math.cos(g) * r, C.y + Math.sin(g) * r * .8, .15 + c * .8 * (1 - f), .025 + c * .07 * (1 - f * .5), i % 3 ? [1.8, 1, 3] : [2.8, 2.2, 2.6], open * (1 - crush) * Math.sin(f * Math.PI) * .95);
    }
    // つぶれて、衝撃の輪
    const boom = seg(t, CRUSH + 400, CRUSH + 1500);
    rings.forEach((m, i) => { const q = seg(t, CRUSH + 400 + i * 130, CRUSH + 1400 + i * 130); m.visible = q > 0 && q < 1; m.position.copy(C); m.scale.setScalar(.1 + out(q) * (4.5 - i * .6)); m.rotation.x = -.5 + i * .45; m.material.opacity = (1 - q) * end; });
    if (crush > 0 && boom < 1) ps.put(C.x, C.y, .5, .4 + 1.8 * Math.sin(Math.PI * seg(t, CRUSH + 250, CRUSH + 800)), [2.2, 1.5, 3], .75 * (1 - boom));
    if (boom > 0 && boom < 1) { shake = Math.max(shake, .12 * (1 - boom)); for (let n = 0; n < 120; n++) { const [a, b, c] = SEEDS[260 + n], g = a * 6.28, r = out(boom) * (.6 + b * 3.4); ps.put(C.x + Math.cos(g) * r, C.y + Math.sin(g) * r * .8, .2 + (c - .3) * r * .4, .05 + c * .11, n % 2 ? [2.8, 1.6, 3.2] : [3, 2.8, 3], 1 - boom); } }
    ps.end();
    pop(t, 0, 0);
    st.render(shake);
  };
  return { ratio: LIGHT ? 1 : 1.75, layout: st.layout, draw, end: FADE_AT + FADE };
}
