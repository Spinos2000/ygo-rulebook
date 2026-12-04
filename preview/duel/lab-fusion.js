// 融合（3D・手作り）。藍の渦（水色と濃い青、外に橙の炎。先輩が合格した2Dの色）が盤に開く → 素材2体が渦のふちを回りながら
// 中心へ引きこまれて混ざる → 素材の属性の2色の光が選んだ場所に広がり、融合モンスターが立ち上がる
import { THREE , LIGHT } from './lab-3d.js';
import { seg, io, out, inn, lerp, SEEDS, FADE_AT, FADE } from './lab-common.js';
import { begin, debris, stage, tex, makeCard, shadow, mist, CW, CH, cardFace, cardBack, table, at3d, rectIn, V, FEATHER } from './lab-momo.js?v=20261204204445';

const OPEN = 200, GATHER = 800, MIX = 2700, BORN = 3000, LAND = 4200;
function vortex(scene) {
  const u = { time: { value: 0 }, alpha: { value: 0 }, grow: { value: 0 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(14, 18, 120, 150), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false,
    // 漏斗の形：中心へ深く落ちこみ、腕の所が盛り上がる
    vertexShader: `varying vec2 p; varying float lit; uniform float time, grow;
      void main(){ p = position.xy; float r = length(p), a = atan(p.y, p.x), tw = a + 5.5 / (r + .9) - time * .9;
        float arm = sin(tw * 3.) * smoothstep(.2, 1.4, r) * smoothstep(5., 2.5, r);
        lit = 1. + .32 * cos(tw * 3.) - .4 * exp(-r * r / .5);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, (arm * .38 - 3. * exp(-r * r / 2.6)) * grow, 1.); }`,
    fragmentShader: `varying vec2 p; varying float lit; uniform float time, alpha, grow;
      float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ return noise(p) * .55 + noise(p * 2.1 + 7.) * .3 + noise(p * 4.3 + 19.) * .15; }
      vec3 lin(float r, float g, float b){ return pow(vec3(r, g, b) / 255., vec3(2.2)); }
      void main(){
        float r = length(p), a = atan(p.y, p.x);
        float tw = a + 5.5 / (r + .9) - time * .9;
        vec2 ring = vec2(cos(tw), sin(tw));
        float n = fbm(ring * 1.7 + r * .75), n2 = fbm(ring * 3.1 - r * 1.2 + 5.);
        float w = sin(tw * 3. + (n - .5) * 5.2) * .5 + .5;
        vec3 c = mix(lin(22.,30.,110.), lin(27.,47.,168.), n);
        c = mix(c, lin(47.,184.,236.), smoothstep(.25, .85, w));
        c = mix(c, lin(95.,216.,255.), smoothstep(.6, 1., w) * smoothstep(.35, .75, n2));
        c = mix(c, lin(189.,239.,255.), smoothstep(1.3, .1, r));
        float ft = a - 3. / (r + .9) + time * 1.1;
        float flame = pow(max(0., cos(ft * 2. + (n2 - .5) * 4.)), 5.) * smoothstep(1.6, 2.4, r) * smoothstep(4.4, 3.0, r) * (.45 + n);
        c = mix(c, mix(lin(240.,100.,42.), lin(255.,179.,71.), smoothstep(.5, 1., flame)), clamp(flame, 0., 1.));
        float edge = smoothstep(grow * 6.5, grow * 6.5 - 1.4, r);
        ${FEATHER}
        gl_FragColor = vec4(c * 1.15 * lit, alpha * edge * feather * (.82 + .18 * w));
      }` }));
  m.position.z = .06; m.renderOrder = -2; scene.add(m);
  return { u, m };
}
export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene } = st;
  const v = vortex(scene);
  let to = { x: 0, y: -1.2, w: CW }, born = '5628', mats = ['4041', '4983'];
  if (table) { const S = table.__duel.state, u = S.players[0].mzone.find(u => u !== null && S.cards[u].enteredTurn === S.turn); if (u !== undefined && u !== null) { born = S.cards[u].code; const p = at3d(rectIn(`#board [data-uid="${u}"]`)); if (p) to = p; } const gy = S.players[0].gy.map(x => S.cards[x].code).filter(c => c !== '4837').slice(-2); if (gy.length === 2) mats = gy; }
  // 卓では本当に起きたことだけ：素材・融合モンスターがまだ決まっていない時は裏向き（null）
  if (table) {
    const got = (table.fx3dThrown ? table.fx3dThrown(0) : []).filter(c => c !== '4837').slice(-2), nm = table.fx3dNewMonster && table.fx3dNewMonster(0);
    mats = got.length === 2 ? got : [null, null]; born = nm ? nm.code : null; if (nm && at3d(nm.rect)) to = at3d(nm.rect);
  }
  const k = to.w / CW, back = tex(cardBack());
  const face = c => (c ? tex(cardFace(c)) : back);
  const pile = (name, x, y) => (table && at3d(rectIn(`[data-pile="0:${name}"]`))) || { x, y, w: CW };
  const gyAt = pile('gy', 2.1, -1.2), exAt = pile('extra', -2.1, -2.3);
  const parts = mats.map((c, i) => { const m = makeCard(face(c), back); scene.add(m); return { m, i, sh: shadow(scene, st.dot) }; });
  const fused = makeCard(face(born), back); scene.add(fused);
  const sh = shadow(scene, st.dot);
  const rings = [0, 1, 2, 3].map(i => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, .035, 8, 90), new THREE.MeshBasicMaterial({ color: i % 2 ? new THREE.Color(1.8, .8, 3) : new THREE.Color(3, 2.3, .9), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(m); return m; });
  const ps = st.particles(620);

  const pop = debris(scene, { at: MIX, shape: 'gem', colors: [0x50d0ff, 0xff9a40, 0xb080ff], glow: .8 }); // 威力の飛び出し
  const draw = t => {
    const clock = performance.now() / 1000, end = 1 - io(seg(t, FADE_AT, FADE_AT + FADE));
    v.u.time.value = clock; v.u.grow.value = out(seg(t, OPEN, OPEN + 1000)); v.u.alpha.value = .9 * end * (1 - seg(t, BORN + 200, BORN + 900) * .75);
    ps.begin();
    let shake = 0;
    // 素材：浮かび上がって渦のふちへ → 回りながら中心へ
    parts.forEach(({ m, i, sh: s }) => {
      const rise = out(seg(t, 300 + i * 120, GATHER + 200)), spiral = seg(t, GATHER + 200, MIX), q = inn(spiral);
      const ang = (i ? 0 : Math.PI) + q * 9 + spiral * 2.4, r = 1.7 * (1 - q * .96) * rise + (1 - rise) * 2.4;
      // 墓地の山から飛び出して渦へ
      const x = lerp(gyAt.x, Math.cos(ang) * r, rise), y = lerp(gyAt.y, .2 + Math.sin(ang) * r * .8, rise);
      m.opacity(t < MIX ? io(seg(t, 150, 450)) : 0);
      m.position.set(x, y, .5 + rise * .5 + Math.sin(spiral * Math.PI) * .4); m.rotation.set(q * 1.4, spiral * 5 * (i ? 1 : -1), ang * .5 * spiral); m.scale.setScalar(lerp(gyAt.w / CW, 1.15, rise) * (1 - q * .8));
      s(x + .15, y - .2, CW * 1.4, CH * 1.25, m.visible ? .35 : 0);
      if (spiral > 0 && spiral < 1) for (let n = 1; n < 22; n++) { const sp = Math.max(0, spiral - n * .016), qq = inn(sp), a2 = (i ? 0 : Math.PI) + qq * 9 + sp * 2.4, r2 = 1.7 * (1 - qq * .96); ps.put(Math.cos(a2) * r2, .2 + Math.sin(a2) * r2 * .8, .8, .32 - n * .012, i ? [3, 1.9, .6] : [1.7, .8, 3], (1 - n / 22) * .75); }
    });
    for (let i = 0; i < 160; i++) { const [a, b, c] = SEEDS[i], f = (clock * (.3 + c * .35) + b) % 1, r = (1 - f) * 3.4, g = a * 6.28 + f * 6 + clock; ps.put(Math.cos(g) * r, .2 + Math.sin(g) * r * .8, .3 + c * .8, .03 + c * .08, i % 4 ? [1.4, 2.4, 3] : [3, 1.8, .7], Math.sin(f * Math.PI) * io(seg(t, 500, 1200)) * (1 - seg(t, MIX, MIX + 500)) * .9); }
    // 混ざりきって、はじける
    const boom = seg(t, MIX, MIX + 700);
    if (boom > 0 && boom < 1) { shake = .11 * (1 - boom); ps.put(0, .2, 1.2, 3.6 * out(boom), [2.6, 3, 3.4], (1 - boom) * .85); for (let n = 0; n < 120; n++) { const [a, b, c] = SEEDS[200 + n], g = a * 6.28, r = out(boom) * (.4 + b * 3); ps.put(Math.cos(g) * r, .2 + Math.sin(g) * r, .5 + c, .06 + c * .13, n % 3 === 0 ? [1.8, .8, 3] : n % 3 === 1 ? [3, 2.2, .8] : [2.4, 3, 3.2], 1 - boom); } }
    // 2色の光が、呼び出す場所を中心に広がる
    rings.forEach((m, i) => { const p = seg(t, BORN + i * 220, BORN + 1200 + i * 220); m.visible = p > 0 && p < 1; m.position.set(to.x, to.y, .15); m.scale.setScalar(.2 + out(p) * 3.4); m.material.opacity = (1 - p) * end; });
    // EXの山から渦の上へ
    const leave = out(seg(t, BORN - 300, BORN + 600));
    const come = seg(t, BORN - 300, BORN + 900), down = inn(seg(t, BORN + 500, LAND));
    const bounce = t > LAND && t < LAND + 450 ? Math.abs(Math.sin((t - LAND) / 140)) * .14 * (1 - (t - LAND) / 450) : 0;
    fused.opacity(come > 0 ? Math.min(1, come * 3) * end : 0);
    fused.position.set(lerp(lerp(exAt.x, 0, leave), to.x, io(seg(t, BORN + 600, LAND))), lerp(lerp(exAt.y, .2, leave), to.y, io(seg(t, BORN + 600, LAND))) + bounce, lerp(lerp(.5, 2.3, out(come)), .1, down));
    fused.rotation.set((1 - down) * -.25, (1 - out(seg(t, BORN, LAND - 200))) * Math.PI * 4, 0); fused.scale.setScalar(k * lerp(lerp(.3, 1.9, out(come)), 1, down));
    sh(fused.position.x + .1, fused.position.y - .15, CW * k * 1.7, CH * k * 1.45, fused.visible ? .5 * end : 0);
    const land = seg(t, LAND, LAND + 650);
    if (land > 0 && land < 1) { shake = Math.max(shake, .08 * (1 - land)); for (let n = 0; n < 60; n++) { const [a, b, c] = SEEDS[n + 60], g = a * 6.28, r = out(land) * (.6 + b * 1.6); ps.put(to.x + Math.cos(g) * r, to.y + Math.sin(g) * r * .65, .1 + c * .5, .05 + c * .1, n % 2 ? [1.8, 1, 3] : [3, 2.2, .9], 1 - land); } }
    ps.end();
    pop(t, 0, .2);
    st.render(shake);
  };
  return { ratio: LIGHT ? 1 : 1.75, layout: st.layout, draw, end: FADE_AT + FADE };
}
