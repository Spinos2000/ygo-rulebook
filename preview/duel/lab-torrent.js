// 激流葬（3D・手作り）。盤の奥に水がたまって盛り上がり → 大波が立体の壁になって手前へなだれ込む → 場のモンスターが波にのまれ、
// もみくちゃに回りながら押し流される → 泡と水しぶきを残して引いていく
import { THREE , LIGHT } from './lab-3d.js';
import { seg, io, out, inn, lerp, SEEDS, FADE_AT, FADE } from './lab-common.js';
import { begin, debris, stage, tex, makeCard, shadow, mist, CW, CH, cardFace, cardBack, table, at3d, movingCards, V } from './lab-momo.js?v=20261204204445';

const SWELL = 350, SURGE = 1500, PASS = 3900;
/** 波：うねる水の面。先頭 front の所で高く巻き、後ろは薄くなる。泡は白 */
function wave(scene) {
  const u = { time: { value: 0 }, alpha: { value: 0 }, front: { value: 6 }, high: { value: 0 } };
  const noise = `float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }`;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 10, 90, 130), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `uniform float time, front, high; varying vec2 p; varying float h, d; ${noise}
      void main(){ vec3 q = position; p = q.xy;
        float lip = front + (noise(vec2(q.x * 1.3, time * 1.7)) - .5) * .7 + sin(q.x * 2.1 + time * 3.) * .12;
        d = q.y - lip;
        float crest = exp(-pow((d - .35) * 1.35, 2.)) * high * 1.7;
        float roll = sin(q.y * 3.2 + time * 5. + q.x) * .13 + sin(q.x * 4. - time * 4.) * .08 + noise(q.xy * 2.2 + time * 2.) * .24;
        h = crest + roll * step(0., d);
        q.z += h + .15; q.y -= crest * .38;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.); }`,
    fragmentShader: `uniform float time, alpha; varying vec2 p; varying float h, d; ${noise}
      void main(){
        float n = noise(p * 3.2 + vec2(0., time * 2.6)) * .6 + noise(p * 8. + vec2(time, time * 4.)) * .4;
        vec3 deep = vec3(.004,.035,.11), mid = vec3(.015,.2,.4), lite = vec3(.22,.62,.82);
        vec3 c = mix(deep, mid, smoothstep(.1, .9, n)); c = mix(c, lite, smoothstep(.45, 1.5, h));
        float foam = smoothstep(.62, .86, n + smoothstep(.85, 1.7, h) * .22) * smoothstep(-.05, .3, d) + exp(-pow((d - .06) * 7., 2.)) * (.3 + n * .8);
        float line = pow(max(0., sin(p.y * 5. + n * 8. + time * 4.)), 14.) * .5;
        c += vec3(.5,.85,1.) * line; c = mix(c, vec3(.6,.76,.86), clamp(foam, 0., 1.) * .82);
        float a = smoothstep(-.18, .05, d) * mix(.88, .5, smoothstep(.6, 5., d)) * smoothstep(3.7, 3.0, abs(p.x));
        gl_FragColor = vec4(c, clamp(a + foam * .25, 0., 1.) * alpha); }` }));
  m.renderOrder = 2; m.frustumCulled = false; scene.add(m);
  return u;
}
export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene } = st;
  const air = mist(scene, 0x020c1c, 0x1c5a7a);
  const real = movingCards().map(m => ({ code: m.code, p: at3d(m.rect), side: m.side })).filter(m => m.p);
  const list = table || real.length ? real : [['4041', -1.2, 1.7], ['4983', .1, 1.7], ['5504', 1.4, 1.7], ['5503', -.7, -1.6], ['5559', .8, -1.6]].map(([code, x, y]) => ({ code, p: { x, y, w: CW }, side: false }));
  const back = tex(cardBack());
  const cards = list.map(({ code, p, side }, i) => { const c = makeCard(tex(cardFace(code)), back); scene.add(c); return { c, p, side, k: (side ? p.h : p.w) / CW, s: SEEDS[40 + i], sh: shadow(scene, st.dot) }; });
  const water = wave(scene);
  const ps = st.particles(640);

  const pop = debris(scene, { at: SURGE + 600, shape: 'drop', colors: [0x60c8ff, 0xd8f4ff, 0x2080c0], n: 52, size: .16 }); // 威力の飛び出し
  const draw = t => {
    const clock = performance.now() / 1000, end = 1 - io(seg(t, FADE_AT, FADE_AT + FADE));
    air(.5 * io(seg(t, 0, 800)) * end, clock * 2);
    ps.begin();
    const swell = out(seg(t, SWELL, SURGE)), surge = seg(t, SURGE, PASS), s = io(surge);
    // 先頭：奥でたまって盛り上がり、手前へなだれ込む
    const front = lerp(lerp(6.2, 3.5, swell), -6.4, s);
    water.time.value = clock; water.front.value = front; water.high.value = swell * (1 - seg(t, PASS - 600, PASS + 400) * .8); water.alpha.value = io(seg(t, SWELL, SWELL + 500)) * (1 - seg(t, PASS, PASS + 900));
    let shake = .02 * swell * (1 - surge) + .055 * Math.sin(Math.PI * surge);
    cards.forEach(card => {
      const [a, b, cc] = card.s, reached = front < card.p.y + .2;
      // 波が届いた時刻を覚えて、そこから押し流される
      if (!reached) card.hit = null; else if (card.hit == null) card.hit = t;
      const p = card.hit == null ? 0 : seg(t, card.hit, card.hit + 1500), e = inn(p) * .4 + p * .6;
      const quake = seg(t, SWELL + 300, SURGE) * (card.hit == null ? 1 : 0);
      card.c.opacity(io(seg(t, 0, 300)) * (1 - seg(p, .75, 1)));
      card.c.position.set(card.p.x + (a - .5) * 2.6 * e + Math.sin(p * 11 + a * 9) * .35 * p + Math.sin(t / 23 + a * 9) * .045 * quake, card.p.y - e * (4.2 + b * 1.6), .1 + Math.sin(Math.min(1, p * 1.5) * Math.PI) * (1 + cc * .8));
      card.c.rotation.set(p * (6 + a * 5), p * (5 + b * 6), (card.side ? Math.PI / 2 : 0) + p * (cc - .5) * 9);
      card.c.scale.setScalar(card.k);
      card.sh(card.c.position.x + card.c.position.z * .1, card.c.position.y - card.c.position.z * .15, CW * card.k * 1.5, CH * card.k * 1.35, .5 * (1 - p) * end);
      const splash = card.hit == null ? 1 : seg(t, card.hit, card.hit + 600);
      if (splash > 0 && splash < 1) for (let n = 0; n < 40; n++) { const [x, y, z] = SEEDS[(n + Math.round(a * 300)) % 400], g = x * 6.28, r = out(splash) * (.3 + y * 1.3); ps.put(card.p.x + Math.cos(g) * r, card.p.y + Math.sin(g) * r * .7, .6 + Math.sin(splash * Math.PI) * z * 1.8, .05 + z * .11, [1.8, 2.4, 2.8], (1 - splash) * .95); }
    });
    // 先頭の水しぶきと泡
    const spray = swell * (1 - seg(t, PASS - 200, PASS + 500));
    for (let i = 0; i < 260; i++) { const [a, b, c] = SEEDS[i], f = (clock * (1.1 + c) + b) % 1; ps.put((a - .5) * 6.2 + Math.sin(f * 7 + i) * .14, front + .3 - f * .9 + (b - .5) * .5, 1.5 + Math.sin(f * Math.PI) * c * 1.1 - f * .8, .03 + c * .1, i % 3 ? [1.9, 2.5, 2.9] : [1, 1.8, 2.5], spray * (1 - f) * .85); }
    const calm = io(seg(t, PASS - 600, PASS + 200)) * end;
    for (let i = 0; i < 70; i++) { const [a, b, c] = SEEDS[300 + i], f = (clock * (.25 + c * .3) + b) % 1; ps.put((a - .5) * 5.8 + Math.sin(clock * 2 + i) * .1, -4.2 + f * 8, .3 + c, .03 + c * .08, [1.5, 2.2, 2.7], calm * Math.sin(f * Math.PI) * .6); }
    ps.end();
    pop(t, 0, -.6);
    st.render(shake);
  };
  return { ratio: LIGHT ? 1 : 1.75, layout: st.layout, draw, end: FADE_AT + FADE };
}
