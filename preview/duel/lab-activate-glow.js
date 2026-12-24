// 効果発動の光（全部の札に共通・12-16 演出／12-16 作り直し：縁にぴったり沿う薄い膜が光り続け、縁から小さな波紋がくり返し広がる）。
// build({ host, kind:'spell'|'trap'|'monster', cards:[{ zone, seat, uid, rect?, angle? }] }) → api（draw(t)・end・dispose に加えて stop()）
//   手札・墓地の札も同じ口：zone:'hand'＋uid（＋seat。0＝画面の下の手札・1＝上）→ 手札の傾いた札そのものの形に合わせる（host.fx3dRoot() の #hand0／#hand1 の中の [data-uid] を測る。
//   見つからなければ host.fx3dView().cards[uid].rect）。相手の手札でも札の面は出さない（光るのは縁だけ）。zone:'grave'（＋seat、持ち主の番号が違う時は owner）→ 墓地の札の束（view.piles の「持ち主:gy」）の一番上に合わせる。'0:gy' と直接書いてもよい
//   光らせ始める＝build して draw(t) を回す。止めるまで光り続ける（api.end はとても大きい）。stop() を呼ぶと0.3秒で消えて api.end がその時刻＋0.3秒になる
//   （対戦では、チェーンの窓が閉じて処理が始まる時に stop() を呼ぶ）。札は動かさない・本物の札も隠さない・札の面は覆わない・背景は出さない・卓は26度のまま
//   種類で色が分かれる：魔法＝緑、罠＝赤紫、モンスター効果＝橙。音はまだ
// 6素材：メイン背景＝縁のすぐ外の床に広がる光と小さな輪・メインオブジェクト＝縁にぴったり沿う発光する薄い金属の縁取り（と小さな波紋の縁）・メインオブジェクトエフェクト＝縁に沿って立つ薄い光の膜
//        サブオブジェクト＝縁の上を走る明るい光の点・メインエフェクト＝縁から少しだけ広がってくり返す波紋・背景エフェクト＝膜から立ちのぼる光の粒と低い霧
import { build as tribeBuild, kit } from './lab-tribe45.js?v=20270142000000';
import { THREE, LIGHT } from './lab-3d.js';

const { H, seg, io, out, lerp, NOISE, puffs } = kit;
const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';

/* 種類ごとの色（main＝光、light＝一番明るい所） */
export const KIND = {
  spell: { label: '魔法', main: [.1, 1, .42], light: [.8, 1, .85], hex: 0x22e070 },
  trap: { label: '罠', main: [1, .2, .72], light: [1, .8, .95], hex: 0xe0289c },
  monster: { label: 'モンスター効果', main: [1, .52, .1], light: [1, .9, .6], hex: 0xff8a1c },
  lock: { label: '使えない手札の原因', main: [1, .16, .14], light: [1, .78, .74], hex: 0xff2a2a },   // 赤い波紋（使えない手札の原因の札：魔法族の里など）。発動の波紋と同じ見た目で、色だけ赤
};
export const FADE = 320, BIG = 1e9;

/* 手札・墓地で発動した札の「場所」を、いまの画面の札の四角に直す（毎回測り直す。手札は傾いた札そのものの大きさと中心・傾き、墓地は札の束のマス） */
const HAND = /^(hand|手札)$/, GRAVE = /^(grave|gy|墓地)$/;
export function placeOf(ctx) {
  const c = ctx.cards && ctx.cards[0];
  if (!c || c.rect) return ctx;
  const z = String(c.zone || ''), seat = c.seat ?? 0, host = ctx.host;
  if (GRAVE.test(z)) return { ...ctx, cards: [{ ...c, zone: `${c.owner ?? seat}:gy` }, ...ctx.cards.slice(1)] };
  if (!HAND.test(z)) return ctx;
  let rect = null, angle = 0;
  try {
    const root = host && host.fx3dRoot && host.fx3dRoot(), els = root ? [...root.querySelectorAll(`#hand${seat} [data-uid]`)].filter(x => x.offsetWidth) : [];
    const el = els.find(x => String(x.dataset.uid) === String(c.uid));
    if (el) {
      const bb = el.getBoundingClientRect(), m = new DOMMatrixReadOnly(getComputedStyle(el).transform), sc = Math.hypot(m.a, m.b) || 1, w0 = el.offsetWidth * sc, h0 = el.offsetHeight * sc, cx = bb.left + bb.width / 2, cy = bb.top + bb.height / 2;
      angle = Math.atan2(m.b, m.a); rect = { left: cx - w0 / 2, top: cy - h0 / 2, width: w0, height: h0 };
    }
  } catch { /* 測れなければ下へ */ }
  if (!rect) { const r = host && host.fx3dView && host.fx3dView().cards[c.uid]?.rect; if (r) { const w0 = Math.min(r.width, 110), h0 = w0 * 344 / 236; rect = { left: r.left + (r.width - w0) / 2, top: r.top + (r.height - h0) / 2, width: w0, height: h0 }; } }
  return rect ? { ...ctx, cards: [{ ...c, zone: `${seat}:mz:2`, rect, angle }, ...ctx.cards.slice(1)] } : ctx;
}
const CYCLE = 1000, RIPPLES = 2;

/* 角丸の四角の外周を、0〜1で一周する点（枠の形） */
export function rrPoint(q, hw, hh, r) {
  const a = hw - r, b = hh - r, sa = 2 * a, sb = 2 * b, arc = Math.PI / 2 * r, L = 2 * sa + 2 * sb + 4 * arc;
  let d = (((q % 1) + 1) % 1) * L;
  const S = Math.sin, C = Math.cos, P = Math.PI / 2;
  const segs = [[sa, f => [-a + f * sa, hh]], [arc, f => [a + S(f * P) * r, b + C(f * P) * r]], [sb, f => [hw, b - f * sb]], [arc, f => [a + C(f * P) * r, -b - S(f * P) * r]],
    [sa, f => [a - f * sa, -hh]], [arc, f => [-a - S(f * P) * r, -b - C(f * P) * r]], [sb, f => [-hw, -b + f * sb]], [arc, f => [-a - C(f * P) * r, b + S(f * P) * r]]];
  for (const [l, fn] of segs) { if (d <= l) return fn(l ? d / l : 0); d -= l; }
  return [-a, hh];
}

function glowTheme({ here, U, deg, cw, ch }, kind, ctl) {
  const K = KIND[kind] || KIND.spell, w = Math.min(cw, ch * 236 / 344), hc = ch, gap = w * .028, hw = cw * .5 + gap, hh = ch * .5 + gap, rc = w * .075, tubeR = w * .02, wallH = w * .15, spread = w * .2;
  const c0 = new THREE.Vector3(...K.main), c1 = new THREE.Vector3(...K.light), mainC = new THREE.Color(...K.main);
  const N = 140;

  /* ① 床：縁のすぐ外の光と、小さな波紋の輪（札の面の上は光らせない） */
  const fu = { k: { value: 0 }, O: { value: new THREE.Vector3() }, A: { value: new THREE.Vector3() }, flash: { value: 0 }, c0: { value: c0 }, c1: { value: c1 }, hlf: { value: new THREE.Vector2(hw, hh) }, time: { value: 0 }, sweep: { value: 0 }, iw: { value: 1 / w }, fsz: { value: new THREE.Vector2(cw + w * 1.4, ch + w * 1.4) }, rcv: { value: rc } };   // 札の大きさの数字は文に埋めず uniform で渡す（大きさが違うたびにシェーダーを組み直していた・1回93ms・演出係 12-24）
  const FW = cw + w * 1.4, FH = ch + w * 1.4;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(FW, FH), new THREE.ShaderMaterial({
    uniforms: fu, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: VS,
    fragmentShader: `varying vec2 v; uniform float k, flash, time, sweep, iw, rcv; uniform vec3 O, A, c0, c1; uniform vec2 hlf, fsz; float sq(float x){ return x * x; } ${NOISE}
      float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
      float ring(float d, float o, float a){ float x = (d - o) * 46. * iw; return exp(-x * x) * a + exp(-sq((d - o) * 14. * iw)) * a * .3; }
      void main(){ vec2 p = (v - .5) * fsz; float d = box(p, hlf, rcv);
        if (d < 0.) discard;
        float ang = atan(p.y, p.x) / 6.2832 + .5, run = .75 + .5 * exp(-sq(fract(ang - sweep + .5) - .5) * 40.);
        float nz = .8 + .2 * fb(p * 4. * iw + time);
        float r = ring(d, O.x, A.x) + ring(d, O.y, A.y) + ring(d, O.z, A.z);
        float edge = exp(-d * 26. * iw) * (.55 + flash);
        float al = (r * run * nz + edge * run * nz * .75) * k;
        if (al < .01) discard; gl_FragColor = vec4(mix(c0, c1, clamp(edge * .5 + r * .3, 0., 1.)) * al, min(1., al)); }` }));
  floor.position.z = .058; floor.renderOrder = -1.4; here.add(floor);

  /* ② 縁にぴったり沿う発光する薄い金属の縁取り（0番＝ずっと光る膜の縁／1・2番＝くり返す波紋）＋ ③ 縁に沿って立つ薄い光の膜 */
  class RR extends THREE.Curve { getPoint(t, tg = new THREE.Vector3()) { const p = rrPoint(t, hw, hh, rc); return tg.set(p[0], p[1], 0); } }
  const tubeG = new THREE.TubeGeometry(new RR(), N, tubeR, 8, true);
  const wallG = (() => {
    const g = new THREE.BufferGeometry(), pos = [], uvs = [], idx = [];
    for (let i = 0; i <= N; i++) { const p = rrPoint(i / N, hw, hh, rc); pos.push(p[0], p[1], 0, p[0], p[1], wallH); uvs.push(i / N, 0, i / N, 1); if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); return g;
  })();
  const rings = Array.from({ length: RIPPLES + 1 }, (_, i) => {
    const mat = new THREE.MeshStandardMaterial({ color: 0x22232a, metalness: .85, roughness: .28, envMapIntensity: 1.6, emissive: mainC, emissiveIntensity: 0, transparent: true, opacity: 0, depthWrite: false });
    const tube = new THREE.Mesh(tubeG, mat); tube.position.z = .06 + tubeR; tube.renderOrder = 3.2; here.add(tube);
    const wu = { k: { value: 0 }, sweep: { value: 0 }, time: { value: 0 }, c0: { value: c0 }, c1: { value: c1 }, seed: { value: i * 3.7 } };
    const wall = new THREE.Mesh(wallG, new THREE.ShaderMaterial({
      uniforms: wu, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: VS,
      fragmentShader: `varying vec2 v; uniform float k, sweep, time, seed; uniform vec3 c0, c1; float sq(float x){ return x * x; } ${NOISE}
        void main(){ float n = fb(vec2(v.x * 16. + seed, v.y * 2.2 - time * 1.8)); float body = pow(1. - v.y, 1.3) * smoothstep(.05, .55, n + .3);
          float run = exp(-sq(fract(v.x - sweep + .5) - .5) * 60.); float a = (body * (.5 + run * 1.1) + exp(-v.y * 12.) * .7) * k; if (a < .01) discard;
          gl_FragColor = vec4(mix(c0, c1, clamp(exp(-v.y * 6.) * .6 + run * .5, 0., 1.)) * a, min(1., a)); }` }));
    wall.position.z = .058; wall.renderOrder = 3.3; here.add(wall);
    return { tube, mat, wall, wu };
  });

  const mist = puffs(here, LIGHT ? 4 : 7, deg);
  const lamp = new THREE.PointLight(mainC, 0, w * 5, 1.5); lamp.position.set(0, 0, w * .7); here.add(lamp);

  /* いまの状態：0番＝縁にぴったり（ずっと）、1・2番＝縁から少しだけ広がって消える波紋（CYCLE ごとにくり返す） */
  const state = t => {
    const tail = ctl.stopT == null ? 1 : 1 - io(seg(t, ctl.stopT, ctl.stopT + FADE)), intro = seg(t, 0, 180);
    const R = [{ o: 0, a: intro * (.8 + .2 * Math.sin(t / 1000 * 7)), s: 0 }];
    for (let j = 0; j < RIPPLES; j++) {
      const ph = (((t + j * CYCLE / RIPPLES) % CYCLE) / CYCLE), live = t > j * CYCLE / RIPPLES;
      R.push({ o: out(ph) * spread, a: live ? intro * Math.pow(1 - ph, 1.4) * seg(ph, 0, .06) * .9 : 0, s: ph });
    }
    for (const r of R) { r.sx = (hw + r.o) / hw; r.sy = (hh + r.o) / hh; }
    return { R, tail, intro };
  };

  return {
    rim: K.main, dust: [K.main, K.main], quakes: [],
    lights: [0x909098, 0xf2f2f6],
    paint(t, time) {
      const { R, tail, intro } = state(t), flash = 1 - seg(t, 0, 420);
      fu.O.value.set(R[0].o, R[1].o, R[2].o); fu.A.value.set(R[0].a * .5, R[1].a, R[2].a); fu.flash.value = flash; fu.k.value = tail * intro; fu.time.value = time % 50; fu.sweep.value = t / 1000 * .7 % 1;
      rings.forEach((r, i) => {
        const s = R[i], on = s.a > .01 && tail > .005;
        r.tube.visible = r.wall.visible = on; if (!on) return;
        r.tube.scale.set(s.sx, s.sy, 1); r.wall.scale.set(s.sx, s.sy, i ? .55 : 1);
        r.mat.opacity = Math.min(1, s.a * 1.5) * tail; r.mat.emissiveIntensity = (i ? 2 : 2.3 + .6 * Math.sin(time * 6)) * s.a * tail;
        r.wu.k.value = s.a * tail * (1.15 + .15 * Math.sin(time * 9)) * (i ? .9 : 1.15); r.wu.sweep.value = (t / 1000 * .7 + i * .3) % 1; r.wu.time.value = time % 50;
      });
      for (let n = 0; n < mist.n; n++) {
        const per = 1600 + H(n + 301) * 900, q = ((t + H(n + 300) * per) % per) / per, r = rrPoint(H(n + 302), hw, hh, rc);
        mist.put(n, r[0], r[1], .07 + q * w * .1, w * (.16 + H(n + 303) * .14), Math.sin(q * Math.PI) * .1 * tail * intro, q, K.main.map(x => x * .35), K.main, H(n + 304) * 6);
      }
      lamp.intensity = w * w * (.5 + .25 * Math.sin(time * 6) + flash * 1.2) * tail * intro;
    },
    motes(t, motes) {
      const { tail, intro } = state(t);
      for (let n = 0; n < (LIGHT ? 26 : 44); n++) {                              // 膜から立ちのぼる光の粒（くり返し）
        const per = 700 + H(n + 61) * 500, q = ((t + H(n + 60) * per) % per) / per, r = rrPoint(H(n + 62), hw, hh, rc);
        motes.put(r[0], r[1], .07 + out(q) * w * (.1 + H(n + 63) * .22), w * (.016 + H(n + 64) * .022), n % 3 ? K.main.map(x => x * 2.6) : K.light.map(x => x * 2.2), Math.sin(q * Math.PI) * tail * intro);
      }
      for (let n = 0; n < 3; n++) {                                               // 縁の上を走る明るい光の点（サブオブジェクト）
        const r = rrPoint((t / 1600 + n / 3) % 1, hw, hh, rc); motes.put(r[0], r[1], .08 + tubeR, w * .05, K.light.map(x => x * 3), tail * intro);
      }
    },
  };
}

/* 光らせ始める＝build して draw(t) を回す／止める＝api.stop()。stop() の後 api.end は「止めた時刻＋0.3秒」になる（呼び出し側は draw(t) を回し続け、t >= api.end で dispose する） */
export function build(ctx) {
  /* 画面の大きさ（向き）が変わったら、卓の位置が変わるので、札の位置を測り直して作り直す。
     host.fx3dView() が「その時の」画面の位置を返す物なら、そのまま測り直せる（古い写しを返す物だと直らない） */
  const kind = ctx.kind in KIND ? ctx.kind : 'spell', ctl = { stopT: null };
  const make = () => tribeBuild({ ...placeOf(ctx), kind: 'glow', glow: true, dur: BIG, slam: 99999, small: true, theme: e => glowTheme(e, kind, ctl) });
  const size = () => (globalThis.innerWidth || 0) + 'x' + (globalThis.innerHeight || 0);
  let cur = make(), key = size(), changeAt = null, last = 0, end = BIG, dead = false;
  const api = {
    get end() { return end; }, set end(v) { end = v; },
    layout: (...a) => cur.layout?.(...a),
    compile: (...a) => cur.compile(...a),
    draw(t) {
      last = t;
      const k = size();
      if (k !== key) { if (changeAt == null || k !== api._pend) { changeAt = t; api._pend = k; } }
      else changeAt = null;
      if (changeAt != null && t - changeAt >= 600 && !dead) {   // 大きさが落ち着いたら作り直す（回転・ウィンドウの引っぱり中は待つ）
        key = k; changeAt = null; const old = cur;
        try { cur = make(); old.dispose(); } catch (e) { cur = old; }
      }
      return cur.draw(t);
    },
    dispose() { dead = true; return cur.dispose(); },
    stop() { if (ctl.stopT != null || end === 0) return; ctl.stopT = last; end = last + FADE; },
  };
  return api;
}
