// 効果発動の光（全部の札に共通・12-16 演出／12-16 作り直し：カードの枠から波紋のように広がる光）。
// build({ host, kind:'spell'|'trap'|'monster', cards:[{ zone, seat, uid, rect?, angle? }] })
//   札は動かさない・本物の札も隠さない（lab-tribe45.js の build の ctx.glow）。札の枠の形の光が、外へ3重の輪になって広がって消える。札の面は覆わない。背景は出さない。卓は26度のまま
//   種類で色が分かれる：魔法＝緑、罠＝赤紫、モンスター効果＝橙。約1.6秒。音はまだ
// 6素材：メイン背景＝床に広がる光の輪・メインオブジェクト＝枠の形の発光する金属の輪（3本）・メインオブジェクトエフェクト＝輪から立ちのぼる光の壁
//        サブオブジェクト＝札の縁で一瞬はじける光の粒・メインエフェクト＝輪を走る光と外へ広がる波・背景エフェクト＝輪から立ちのぼる光の粒と低い霧
import { build as tribeBuild, kit } from './lab-tribe45.js?v=20270102000000';
import { THREE, LIGHT } from './lab-3d.js';

const { H, seg, io, out, lerp, bump, NOISE, puffs } = kit;
const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';

/* 種類ごとの色（main＝光、light＝一番明るい所） */
export const KIND = {
  spell: { label: '魔法', main: [.1, 1, .42], light: [.8, 1, .85], hex: 0x22e070 },
  trap: { label: '罠', main: [1, .2, .72], light: [1, .8, .95], hex: 0xe0289c },
  monster: { label: 'モンスター効果', main: [1, .52, .1], light: [1, .9, .6], hex: 0xff8a1c },
};
export const DUR = 1600;
const RINGS = 3, GAP = 230, SPAN = 920;

/* 角丸の四角の外周を、0〜1で一周する点（枠の形） */
function rrPoint(q, hw, hh, r) {
  const a = hw - r, b = hh - r, sa = 2 * a, sb = 2 * b, arc = Math.PI / 2 * r, L = 2 * sa + 2 * sb + 4 * arc;
  let d = (((q % 1) + 1) % 1) * L;
  const S = Math.sin, C = Math.cos, P = Math.PI / 2;
  const segs = [[sa, f => [-a + f * sa, hh]], [arc, f => [a + S(f * P) * r, b + C(f * P) * r]], [sb, f => [hw, b - f * sb]], [arc, f => [a + C(f * P) * r, -b - S(f * P) * r]],
    [sa, f => [a - f * sa, -hh]], [arc, f => [-a - S(f * P) * r, -b - C(f * P) * r]], [sb, f => [-hw, -b + f * sb]], [arc, f => [-a - C(f * P) * r, b + S(f * P) * r]]];
  for (const [l, fn] of segs) { if (d <= l) return fn(l ? d / l : 0); d -= l; }
  return [-a, hh];
}

function glowTheme({ here, U, deg }, kind) {
  const K = KIND[kind] || KIND.spell, w = U * .74, hc = w * 344 / 236, gap = w * .05, hw = w * .5 + gap, hh = hc * .5 + gap, rc = w * .09, tubeR = w * .045, wallH = w * .3, spread = w * .85;
  const c0 = new THREE.Vector3(...K.main), c1 = new THREE.Vector3(...K.light), mainC = new THREE.Color(...K.main);
  const N = 140;

  /* ① 床：枠の形の光の輪が外へ広がる（札の面の上は光らせない） */
  const fu = { k: { value: 0 }, O: { value: new THREE.Vector3() }, A: { value: new THREE.Vector3() }, flash: { value: 0 }, c0: { value: c0 }, c1: { value: c1 }, half: { value: new THREE.Vector2(hw, hh) }, time: { value: 0 }, sweep: { value: 0 } };
  const FW = w * 3.6, FH = hc * 2.5;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(FW, FH), new THREE.ShaderMaterial({
    uniforms: fu, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: VS,
    fragmentShader: `varying vec2 v; uniform float k, flash, time, sweep; uniform vec3 O, A, c0, c1; uniform vec2 half; float sq(float x){ return x * x; } ${NOISE}
      float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
      float ring(float d, float o, float a){ float x = (d - o) * ${(16 / w).toFixed(3)}; return exp(-x * x) * a + exp(-sq((d - o) * ${(5 / w).toFixed(3)})) * a * .25; }
      void main(){ vec2 p = (v - .5) * vec2(${FW.toFixed(4)}, ${FH.toFixed(4)}); float d = box(p, half, ${rc.toFixed(4)});
        if (d < 0.) discard;
        float ang = atan(p.y, p.x) / 6.2832 + .5, run = .6 + .6 * exp(-sq(fract(ang - sweep + .5) - .5) * 40.);
        float nz = .7 + .3 * fb(p * ${(3 / w).toFixed(3)} + time);
        float r = ring(d, O.x, A.x) + ring(d, O.y, A.y) + ring(d, O.z, A.z);
        float edge = exp(-d * ${(14 / w).toFixed(3)}) * flash;
        float al = (r * run * nz + edge) * k;
        if (al < .01) discard; gl_FragColor = vec4(mix(c0, c1, clamp(edge * .6 + r * .35, 0., 1.)) * al, min(1., al)); }` }));
  floor.position.z = .058; floor.renderOrder = -1.4; here.add(floor);

  /* ② 枠の形の太い光の輪（発光する金属）3本 ＋ ③ 輪から立ちのぼる光の壁 */
  class RR extends THREE.Curve { getPoint(t, tg = new THREE.Vector3()) { const p = rrPoint(t, hw, hh, rc); return tg.set(p[0], p[1], 0); } }
  const tubeG = new THREE.TubeGeometry(new RR(), N, tubeR, 8, true);
  const wallG = (() => {
    const g = new THREE.BufferGeometry(), pos = [], uvs = [], idx = [];
    for (let i = 0; i <= N; i++) { const p = rrPoint(i / N, hw, hh, rc); pos.push(p[0], p[1], 0, p[0], p[1], wallH); uvs.push(i / N, 0, i / N, 1); if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); return g;
  })();
  const rings = Array.from({ length: RINGS }, (_, i) => {
    const mat = new THREE.MeshStandardMaterial({ color: 0x22232a, metalness: .85, roughness: .28, envMapIntensity: 1.6, emissive: mainC, emissiveIntensity: 0, transparent: true, opacity: 0, depthWrite: false });
    const tube = new THREE.Mesh(tubeG, mat); tube.position.z = .06 + tubeR; tube.renderOrder = 3.2; here.add(tube);
    const wu = { k: { value: 0 }, sweep: { value: 0 }, time: { value: 0 }, c0: { value: c0 }, c1: { value: c1 }, seed: { value: i * 3.7 } };
    const wall = new THREE.Mesh(wallG, new THREE.ShaderMaterial({
      uniforms: wu, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: VS,
      fragmentShader: `varying vec2 v; uniform float k, sweep, time, seed; uniform vec3 c0, c1; float sq(float x){ return x * x; } ${NOISE}
        void main(){ float n = fb(vec2(v.x * 14. + seed, v.y * 2.4 - time * 2.4)); float body = pow(1. - v.y, 1.5) * smoothstep(.1, .62, n + .28);
          float run = exp(-sq(fract(v.x - sweep + .5) - .5) * 50.); float a = (body * (.5 + run * 1.2) + exp(-v.y * 16.) * .8) * k; if (a < .01) discard;
          gl_FragColor = vec4(mix(c0, c1, clamp(exp(-v.y * 7.) * .6 + run * .5, 0., 1.)) * a, min(1., a)); }` }));
    wall.position.z = .058; wall.renderOrder = 3.3; here.add(wall);
    return { tube, mat, wall, wu };
  });

  const mist = puffs(here, LIGHT ? 6 : 10, deg);
  const lamp = new THREE.PointLight(mainC, 0, w * 6, 1.5); lamp.position.set(0, 0, w * .8); here.add(lamp);

  const ringState = t => Array.from({ length: RINGS }, (_, i) => {
    const t0 = i * GAP, tt = seg(t, t0, t0 + SPAN), o = out(tt) * spread * (1 - i * .08);
    return { tt, o, a: seg(t, t0, t0 + 70) * (1 - io(seg(t, t0 + SPAN * .45, t0 + SPAN + 140))) * (1 - i * .12), sx: (hw + o) / hw, sy: (hh + o) / hh };
  });

  return {
    rim: K.main, dust: [K.main, K.main], quakes: [],
    lights: [0x909098, 0xf2f2f6],
    paint(t, time) {
      const R = ringState(t), flash = bump(t, 0, 380) * 1.3, tail = 1 - io(seg(t, 1350, 1600));
      fu.O.value.set(R[0].o, R[1].o, R[2].o); fu.A.value.set(R[0].a, R[1].a, R[2].a); fu.flash.value = flash; fu.k.value = tail; fu.time.value = time; fu.sweep.value = t / 1000 * .9;
      rings.forEach((r, i) => {
        const s = R[i], on = s.a > .01 && s.tt < 1;
        r.tube.visible = r.wall.visible = on; if (!on) return;
        r.tube.scale.set(s.sx, s.sy, 1); r.wall.scale.set(s.sx, s.sy, 1);
        r.mat.opacity = Math.min(1, s.a * 1.4); r.mat.emissiveIntensity = (1.4 + 1.6 * (1 - s.tt) + .3 * Math.sin(time * 12 + i)) * s.a * tail;
        r.wu.k.value = s.a * tail * (.9 + .15 * Math.sin(time * 14)); r.wu.sweep.value = t / 1000 * .8 + i * .3; r.wu.time.value = time;
      });
      for (let n = 0; n < mist.n; n++) {
        const i = n % RINGS, s = R[i], born = i * GAP + H(n + 300) * 300, q = seg(t, born, born + 600 + H(n + 301) * 200); if (q <= 0 || q >= 1) { mist.off(n); continue; }
        const r = rrPoint(H(n + 302), hw + s.o, hh + s.o, rc + s.o); mist.put(n, r[0], r[1], .07 + q * w * .1, w * (.2 + H(n + 303) * .18), Math.sin(q * Math.PI) * .2 * tail, q, K.main.map(x => x * .35), K.main, H(n + 304) * 6);
      }
      lamp.intensity = w * w * (.8 + 2.4 * flash) * tail * Math.max(R[0].a, R[1].a, R[2].a);
    },
    motes(t, motes) {
      const R = ringState(t), tail = 1 - io(seg(t, 1300, 1600));
      for (let n = 0; n < (LIGHT ? 48 : 84); n++) {                              // 輪から立ちのぼる光の粒
        const i = n % RINGS, s = R[i], born = i * GAP + 40 + H(n + 60) * 560, q = seg(t, born, born + 420 + H(n + 61) * 260); if (q <= 0 || q >= 1) continue;
        const r = rrPoint(H(n + 62), hw + s.o, hh + s.o, rc + s.o);
        motes.put(r[0], r[1], .07 + out(q) * w * (.15 + H(n + 63) * .4), w * (.024 + H(n + 64) * .034), n % 3 ? K.main.map(x => x * 2.6) : K.light.map(x => x * 2.2), Math.sin(q * Math.PI) * tail);
      }
      const f = seg(t, 0, 380); if (f > 0 && f < 1) for (let n = 0; n < (LIGHT ? 20 : 36); n++) {   // 札の縁で一瞬はじける光
        const e = rrPoint(H(n + 90), hw, hh, rc), a = Math.atan2(e[1], e[0]), d = out(f) * w * (.05 + H(n + 91) * .22);
        motes.put(e[0] + Math.cos(a) * d, e[1] + Math.sin(a) * d, .08 + Math.sin(f * Math.PI) * w * H(n + 92) * .22, w * (.028 + H(n + 93) * .028), K.light.map(x => x * 2.4), 1 - f);
      }
    },
  };
}

export function build(ctx) {
  const kind = ctx.kind in KIND ? ctx.kind : 'spell';
  return tribeBuild({ ...ctx, kind: 'glow', glow: true, dur: DUR, slam: 99999, small: true, theme: e => glowTheme(e, kind) });
}
