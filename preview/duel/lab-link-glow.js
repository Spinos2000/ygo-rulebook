// つながりの光（12-16 演出）。装備魔法・ユニオン・対象をとる罠などで「付けた札」と「モンスター」を結ぶ。
// build({ host, pairs:[{ from:{ zone, seat, uid, rect? }, to:{ zone, seat, uid, rect? }, buff?:true|false|null（または kind:'buff'|'debuff'|'plain'。既定はバフ。null・plain＝結びつくだけで、炎と矢印は出さない） }] }) → api（draw(t)・end・dispose・pulse()・stop()）
//   付いた瞬間：付けた札からモンスターへ、光の線が1本走って消える／場にある間：両方の札の縁を、組ごとに同じ色の太い光で囲み続ける／
//   pulse()＝札を押した時などに線をもう一度走らせる／stop()＝0.3秒で消えて api.end が止めた時刻＋0.3秒になる（発動の光と同じ形。呼び出し側は draw(t) を回し、t >= api.end で dispose）
//   rect＝札の画面の四角（無ければ view の札→置き場の順に探す）。札は動かさない・本物の札も隠さない・背景は出さない・卓は26度のまま
//   色は組ごと：水色・青紫・黄・白（発動の光の緑・赤紫・橙とまぎれない）。音はまだ
// 6素材：メイン背景＝札の縁のすぐ外の床にしみる光・メインオブジェクト＝札の縁に沿う太い発光する金属の縁取り（12-16 先輩「もっと太く強調」）・メインオブジェクトエフェクト＝縁に沿って立つ薄い光の膜
//        サブオブジェクト＝縁を回る明るい光の点と、線の先頭の光の玉・メインエフェクト＝札から札へ卓の上を走る光の線（先頭が明るく尾を引く）・背景エフェクト＝線と縁から立ちのぼる光の粒
import { build as tribeBuild, kit } from './lab-tribe45.js?v=20270142000000';
import { rrPoint } from './lab-activate-glow.js?v=20270180000000';
import { THREE, LIGHT } from './lab-3d.js';

const { H, seg, io, out, lerp, bump, NOISE } = kit;
const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
export const FADE = 320, BIG = 1e9, RUN = 700, HOLD = 300;

/* 組ごとの色（main＝光、light＝一番明るい所） */
export const COLORS = [
  { label: '水色', main: [.1, .82, 1], light: [.82, .97, 1] },
  { label: '緑', main: [.4, 1, .55], light: [.85, 1, .88] },
  { label: '紫', main: [.75, .45, 1], light: [.93, .82, 1] },
  { label: '白', main: [.85, .9, 1], light: [1, 1, 1] },
];

function makeImpl({ here, deg, env }, pairs, ctl) {
  const { view, G, at, onTable, sB } = env;
  const CWH = 344 / 236, cardW = .9 * sB, cardH = cardW * CWH;
  /* 札の置き場所と大きさ：画面の四角の中心の真下の卓の面に置き、大きさは卓の平らな座標に直した四角から */
  const spot = ref => {
    const cc = ref.rect ? { rect: ref.rect } : view.cards[ref.uid]?.rect ? view.cards[ref.uid] : Object.values(view.cards).find(x => x.zone === ref.zone && x.rect);
    const rect = cc?.rect || view.zones[ref.zone];
    if (!rect) return null;
    const P = onTable(rect.left + rect.width / 2, rect.top + rect.height / 2, .04), f = at(G.flat(rect));
    const real = !!cc?.rect, cw = real ? f.w : cardW, ch = real ? f.h : cardH;
    return { x: P.x, y: P.y, cw, ch };
  };
  const items = pairs.map((p, i) => {
    const a = spot(p.from), b = spot(p.to), K = COLORS[i % COLORS.length];
    return a && b ? { i, K, plain: p.kind ? p.kind === 'plain' : p.buff === null, buff: p.kind ? p.kind !== 'debuff' : p.buff !== false, a, b, c0: new THREE.Vector3(...K.main), c1: new THREE.Vector3(...K.light), mainC: new THREE.Color(...K.main) } : null;
  }).filter(Boolean);

  /* 札ひとつぶんの縁取り（太い金属の縁・床にしみる光・薄い膜）*/
  const frames = [];
  for (const it of items) for (const s of [it.a, it.b]) {
    const w = Math.min(s.cw, s.ch * 236 / 344), gap = w * .036, hw = s.cw / 2 + gap, hh = s.ch / 2 + gap, rc = w * .075, tubeR = w * .027, wallH = w * .13, N = 120;
    const g = new THREE.Group(); g.position.set(s.x, s.y, 0); here.parent.add(g);
    const fu = { k: { value: 0 }, c0: { value: it.c0 }, c1: { value: it.c1 }, hf: { value: new THREE.Vector2(hw, hh) }, time: { value: 0 }, sweep: { value: 0 } };
    const FW = s.cw + w * .8, FH = s.ch + w * .8;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(FW, FH), new THREE.ShaderMaterial({
      uniforms: fu, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: VS,
      fragmentShader: `varying vec2 v; uniform float k, time, sweep; uniform vec3 c0, c1; uniform vec2 hf; float sq(float x){ return x * x; } ${NOISE}
        float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
        void main(){ vec2 p = (v - .5) * vec2(${FW.toFixed(4)}, ${FH.toFixed(4)}); float d = box(p, hf, ${rc.toFixed(4)}); if (d < 0.) discard;
          float ang = atan(p.y, p.x) / 6.2832 + .5, run = .7 + .6 * exp(-sq(fract(ang - sweep + .5) - .5) * 30.);
          float nz = .8 + .2 * fb(p * ${(4 / w).toFixed(3)} + time);
          float al = (exp(-d * ${(20 / w).toFixed(3)}) * .95 + exp(-d * ${(7 / w).toFixed(3)}) * .3) * run * nz * k;
          if (al < .01) discard; gl_FragColor = vec4(mix(c0, c1, clamp(exp(-d * ${(60 / w).toFixed(3)}) * .6, 0., 1.)) * al, min(1., al)); }` }));
    floor.position.z = .058; floor.renderOrder = -1.4; g.add(floor);
    class RR extends THREE.Curve { getPoint(t, tg = new THREE.Vector3()) { const p = rrPoint(t, hw, hh, rc); return tg.set(p[0], p[1], 0); } }
    const mat = new THREE.MeshStandardMaterial({ color: 0x22232a, metalness: .85, roughness: .3, envMapIntensity: 1.6, emissive: it.mainC, emissiveIntensity: 0, transparent: true, opacity: 0, depthWrite: false });
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new RR(), N, tubeR, 8, true), mat); tube.position.z = .06 + tubeR; tube.renderOrder = 3.2; g.add(tube);
    const wg = new THREE.BufferGeometry(), pos = [], uvs = [], idx = [];
    for (let n = 0; n <= N; n++) { const p = rrPoint(n / N, hw, hh, rc); pos.push(p[0], p[1], 0, p[0], p[1], wallH); uvs.push(n / N, 0, n / N, 1); if (n < N) { const q = n * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
    wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); wg.setIndex(idx);
    const wu = { k: { value: 0 }, sweep: { value: 0 }, time: { value: 0 }, c0: { value: it.c0 }, c1: { value: it.c1 }, seed: { value: it.i * 5.3 + frames.length } };
    const wall = new THREE.Mesh(wg, new THREE.ShaderMaterial({
      uniforms: wu, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: VS,
      fragmentShader: `varying vec2 v; uniform float k, sweep, time, seed; uniform vec3 c0, c1; float sq(float x){ return x * x; } ${NOISE}
        void main(){ float n = fb(vec2(v.x * 16. + seed, v.y * 2. - time * 1.4)); float body = pow(1. - v.y, 1.4) * smoothstep(.05, .5, n + .3);
          float run = exp(-sq(fract(v.x - sweep + .5) - .5) * 50.); float a = (body * (.4 + run * .9) + exp(-v.y * 12.) * .55) * k; if (a < .01) discard;
          gl_FragColor = vec4(mix(c0, c1, clamp(exp(-v.y * 6.) * .5 + run * .5, 0., 1.)) * a, min(1., a)); }` }));
    wall.position.z = .058; wall.renderOrder = 3.3; g.add(wall);
    /* 付けられたモンスター（to）だけ、上下の向きで見分ける。
       バフ＝金・白の光の炎が、札の縁から勢いよく上（画面の奥）へ立ちのぼる／デバフ＝暗い紫のもやが、上から札へ重く沈みこむ（下向きに流れ、札が少し暗くなる）。どちらも手前の下の縁は出さず、札の絵と数字は読める */
    const auras = [];
    if (s === it.b && !it.plain) {
      const bf = it.buff;
      for (let Ly = 0; Ly < 3; Ly++) {
        const sc = 1 + Ly * .03, H2 = s.ch * (bf ? [.44, .34, .23][Ly] : [.34, .27, .19][Ly]), ag = new THREE.BufferGeometry(), ap = [], au = [], ai = [];
        for (let n = 0; n <= N; n++) { const p = rrPoint(n / N, hw * sc, hh * sc, rc); { const nx = p[0] / hw, ny = p[1] / hh, nl = Math.hypot(nx, ny) || 1; ap.push(p[0], p[1], 0, p[0] + nx / nl * H2 * .2, p[1] + ny / nl * H2 * .2 + H2 * .55, H2 * .75); } au.push(n / N, 0, n / N, 1); if (n < N) { const q = n * 2; ai.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
        ag.setAttribute('position', new THREE.Float32BufferAttribute(ap, 3)); ag.setAttribute('uv', new THREE.Float32BufferAttribute(au, 2)); ag.setIndex(ai);
        const uu = { k: { value: 0 }, time: { value: 0 }, c0: { value: it.c0 }, c1: { value: it.c1 }, seed: { value: it.i * 7.1 + Ly * 3.7 }, spd: { value: 1 + Ly * .35 }, fs: { value: 1 + Ly * .7 }, hh: { value: hh }, cs: { value: new THREE.Vector2(s.cw / 2, s.ch / 2) } };
        const COMMON = 'varying vec2 v; varying vec2 lp; uniform vec2 cs; uniform float k, time, seed, spd, hh, fs; uniform vec3 c0, c1; float sq(float x){ return x * x; } ' + NOISE + ' ';
        const buffFrag = `void main(){ float u = v.y, t = time * spd * 2.6;
            float sw = sin(u * 5. - t * 2. + v.x * 11. + seed) * .012; float n = fb(vec2((v.x + sw) * 17. * fs + seed, u * 3.2 - t * 2.1)), m = fb(vec2(v.x * 9. - seed, u * 1.6 - t * 1.3 + 3.1)); float lick = fb(vec2(v.x * 60. * fs - seed, u * 6. - t * 3.4));
            float e = n * .55 + m * .5 + lick * .22 - u * .95 + .5; float a = pow(clamp(e * 1.8, 0., 1.), 1.5) * pow(1. - u, 1.1) * smoothstep(1., .35, u + (n - .5) * .5);
            a *= mix(.12, 1., smoothstep(-hh * .12, hh * .14, max(abs(lp.x) - cs.x, abs(lp.y) - cs.y))) * k; if (a < .01) discard;
            vec3 c = mix(vec3(.9, .05, .01), vec3(1., .38, .04), clamp(pow(1. - u, 1.1) * .85 + n * .3, 0., 1.)); c = mix(c, vec3(1., .6, .15), exp(-u * 8.) * .22); gl_FragColor = vec4(c * (.8 + exp(-u * 6.) * .25), min(1., a * 1.2)); }`;
        const debFrag = `void main(){ float u = v.y, t = time * spd * .9;
            float n = fb(vec2(v.x * 11. + seed, u * 2.6 + t * 1.5)), m = fb(vec2(v.x * 4.5 - seed + t * .15, u * 1.3 + t * .9 + 1.7)), r = fb(vec2(v.x * 30. * fs + seed * 2., u * 2.2 + t * 1.8));
            float e = n * .5 + m * .55 + r * .42 + u * .3 - .08; float a = pow(clamp(e * 1.35, 0., 1.), 1.7);
            a *= smoothstep(1., .35, u + (r - .5) * .55 + (m - .5) * .4);          // 上の縁は揺れてほどけ、まっすぐな板の縁にならない
            a *= mix(.12, 1., smoothstep(-hh * .12, hh * .14, max(abs(lp.x) - cs.x, abs(lp.y) - cs.y))) * (.6 + .4 * m) * k * (1. - step(abs(lp.x), cs.x * 1.02) * step(-cs.y * 1.02, lp.y) * (1. - smoothstep(-cs.y * .5, -cs.y * .32, lp.y))); if (a < .01) discard;   // 下の数字の帯の上は、もやをかけない
            vec3 c = mix(vec3(.06, .12, .3), vec3(.01, .02, .08), clamp(n * 1.1, 0., 1.)); c += vec3(.1, .3, .6) * exp(-u * 7.) * .55; gl_FragColor = vec4(c, min(.95, a * 1.5)); }`;
        const am = new THREE.Mesh(ag, new THREE.ShaderMaterial({
          uniforms: uu, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: bf ? THREE.AdditiveBlending : THREE.NormalBlending,
          vertexShader: 'varying vec2 v; varying vec2 lp; void main(){ v = uv; lp = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
          fragmentShader: COMMON + (bf ? buffFrag : debFrag) }));
        am.position.z = .06; am.renderOrder = 3.1 + Ly * .05; g.add(am); auras.push(uu);
      }
      { const PW = s.cw * 1.9, PH = s.ch * 1.9, ru = { k: { value: 0 }, time: { value: 0 }, c0: { value: it.c0 }, seed: { value: it.i * 5.3 }, cs: { value: new THREE.Vector2(s.cw / 2, s.ch / 2) }, bf: { value: bf ? 1 : 0 } };   // 卓に落ちる照り返し：バフは金、デバフは暗い紫のにじみ
        const rm = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), new THREE.ShaderMaterial({ uniforms: ru, transparent: true, depthWrite: false, blending: bf ? THREE.AdditiveBlending : THREE.NormalBlending,
          vertexShader: 'varying vec2 lp; void main(){ lp = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
          fragmentShader: `varying vec2 lp; uniform vec2 cs; uniform float k, time, seed, bf; uniform vec3 c0; float sq(float x){ return x * x; } ${NOISE}
            void main(){ float d = max(abs(lp.x) - cs.x, abs(lp.y) - cs.y); if (d < 0.) discard; float u = d / cs.x; float n = fb(vec2(lp.x / cs.x * 3. + seed, lp.y / cs.y * 3. - time * (bf > .5 ? 1.6 : -.5))); float a = exp(-u * 5.5) * (.55 + .7 * n) * k;
              if (a < .01) discard; if (bf > .5) gl_FragColor = vec4(vec3(1., .3, .06) * a * .8, min(1., a)); else gl_FragColor = vec4(vec3(.02, .05, .16), min(.75, a * .95)); }` }));
        rm.position.z = .035; rm.renderOrder = 3.02; g.add(rm); auras.push(ru); }
      for (let Ay = 0; Ay < 2; Ay++) {   // 矢印の光：バフ＝∧が下から上へ／デバフ＝∨が上から下へ、2〜3個が間をあけて流れ続ける（札の面に沿う。Ay=0は広くやわらかい光・Ay=1は細い芯で、厚みと奥行きを出す）
        const au2 = { k: { value: 0 }, time: { value: 0 }, bf: { value: bf ? 1 : 0 }, ay: { value: Ay }, seed: { value: it.i * 2.1 }, ar: { value: s.ch / s.cw } };
        const am2 = new THREE.Mesh(new THREE.PlaneGeometry(s.cw, s.ch), new THREE.ShaderMaterial({ uniforms: au2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: VS,
          fragmentShader: `varying vec2 v; uniform float k, time, bf, ay, seed, ar; float sq(float x){ return x * x; } ${NOISE}
            float arrow(vec2 p, float y0, float dir, float th){   // 折れ線（く）の中心までの距離。dir=+1:∧ -1:∨
              float ax = abs(p.x); float yc = y0 - dir * .62 * ax; float d = abs(p.y - yc) * .85; float cut = 1. - smoothstep(.3, .36, ax);
              return d / th + (1. - cut) * 3.; }
            void main(){ vec2 p = vec2((v.x - .5), (v.y - .5) * ar); float dir = bf > .5 ? 1. : -1.; float sp = .2; float acc = 0., hot = 0.;
              for (int i = 0; i < 3; i++) { float ph = fract(time * sp + float(i) / 3. + ay * .06); float y0 = dir * (ph - .5) * ar * 1.25 + dir * .12;
                float fade = sin(3.1416 * ph); fade = pow(fade, 1.3); float d = arrow(p, y0, dir, ay < .5 ? .08 : .036);
                float bevel = pow(clamp(1. - d, 0., 1.), ay < .5 ? 1.6 : 1.1);
                acc += bevel * fade; hot += pow(clamp(1. - d * 1.6, 0., 1.), 2.) * fade; }
              float n = fb(vec2(v.x * 8. + seed, v.y * 8. - time * dir * .8)); float a = acc * (.62 + .38 * n) * (ay < .5 ? .6 : .85) * k;
              if (a < .01) discard;
              vec3 c = bf > .5 ? mix(vec3(1., .66, .15), vec3(1., .95, .7), clamp(hot, 0., 1.)) : mix(vec3(.5, .18, .95), vec3(.86, .65, 1.), clamp(hot, 0., 1.));
              gl_FragColor = vec4(c * 1.25, min(1., a)); }` }));
        am2.position.z = .09 + Ay * .035; am2.renderOrder = 3.5 + Ay * .01; g.add(am2); auras.push(au2);
      }
      if (!bf) {   // デバフ：札の上に、上から下へ流れ落ちる暗い紫のもや（札を少し暗くする。薄いので絵と数字は読める）
        const FW2 = s.cw + w * .1, FH2 = s.ch + w * .1, wu2 = { k: { value: 0 }, time: { value: 0 }, seed: { value: it.i * 3.3 } };
        const dm = new THREE.Mesh(new THREE.PlaneGeometry(FW2, FH2), new THREE.ShaderMaterial({ uniforms: wu2, transparent: true, depthWrite: false, vertexShader: VS,
          fragmentShader: `varying vec2 v; uniform float k, time, seed; float sq(float x){ return x * x; } ${NOISE}
            void main(){ vec2 q = (v - .5) * 2.; float edge = 1. - smoothstep(.82, 1., max(abs(q.x), abs(q.y)));
              float n = fb(vec2(v.x * 5. + seed, v.y * 3. + time * 1.1)); float top = smoothstep(.1, 1., v.y) * smoothstep(.2, .34, v.y);   // 数字の帯（札の下）は暗くしない
              float a = (.17 + .15 * top + .12 * n) * edge * k; if (a < .01) discard; gl_FragColor = vec4(vec3(.0, .02, .1), min(.55, a * 1.1)); }` }));
        dm.position.z = .075; dm.renderOrder = 3.08; g.add(dm); auras.push(wu2);
      }
    }
    frames.push({ it, g, fu, mat, wu, tube, wall, hw, hh, rc, w, s, auras });
  }

  /* 札から札へ走る光の線：卓の上をゆるい弧で（先頭が明るく、尾を引く） */
  const lines = items.map(it => {
    const A = new THREE.Vector3(it.a.x, it.a.y, .08), B = new THREE.Vector3(it.b.x, it.b.y, .08), len = A.distanceTo(B), lift = Math.min(.55, .16 + len * .06) * Math.min(it.a.cw, it.b.cw) * 1.3;
    const curve = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, n) => { const u = n / 8; return new THREE.Vector3(lerp(A.x, B.x, u), lerp(A.y, B.y, u), .08 + Math.sin(u * Math.PI) * lift); }));
    const wLine = Math.min(it.a.cw, it.b.cw);
    const lu = { head: { value: 0 }, tail: { value: .28 }, k: { value: 0 }, c0: { value: it.c0 }, c1: { value: it.c1 }, time: { value: 0 } };
    const mk = (r, boost) => new THREE.Mesh(new THREE.TubeGeometry(curve, 60, r, 8, false), new THREE.ShaderMaterial({
      uniforms: lu, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: VS,
      fragmentShader: `varying vec2 v; uniform float head, tail, k, time; uniform vec3 c0, c1;
        void main(){ float s = (v.x - (head - tail)) / tail; if (s < 0. || v.x > head) discard; float body = pow(clamp(s, 0., 1.), 2.2), tip = exp(-(head - v.x) * 36.);
          float side = .55 + .45 * cos(v.y * 6.2832), a = (body * .9 + tip * 1.4) * side * k * ${boost.toFixed(2)}; if (a < .01) discard;
          gl_FragColor = vec4(mix(c0, c1, clamp(tip * .9 + body * .2, 0., 1.)) * a, min(1., a)); }` }));
    const core = mk(wLine * .02, 1.3), halo = mk(wLine * .05, .32);
    core.renderOrder = halo.renderOrder = 3.4; here.parent.add(core); here.parent.add(halo);
    return { it, core, halo, lu, curve, A, B };
  });
  const lamp = new THREE.PointLight(0xffffff, 0, 3, 1.5); here.parent.add(lamp);

  const hx = () => here.position.x, hy = () => here.position.y;
  const onFrame = (f, q) => { const p = rrPoint(q, f.hw, f.hh, f.rc); return [f.g.position.x + p[0], f.g.position.y + p[1]]; };

  const state = t => {
    const tail = ctl.stopT == null ? 1 : 1 - io(seg(t, ctl.stopT, ctl.stopT + FADE)), intro = seg(t, 0, 320), tl = t - ctl.lineT, boost = bump(tl, 0, 700);
    return { tail, intro, tl, boost };
  };
  return {
    paint(t, time) {
      const { tail, intro, tl, boost } = state(t);
      const grow = out(intro);
      for (const f of frames) {
        const on = tail > .005; f.g.visible = on; if (!on) continue;
        const br = .8 + .2 * Math.sin(time * 3 + f.it.i * 1.7) + boost * .9, a = grow * tail;
        f.fu.k.value = a * br * .9; f.fu.time.value = time % 50; f.fu.sweep.value = (t / 1000 * .45 + f.it.i * .25) % 1;
        f.mat.opacity = Math.min(1, a * 1.3); f.mat.emissiveIntensity = (1.6 + boost * 1.6 + .4 * Math.sin(time * 4 + f.it.i)) * a;
        f.wu.k.value = a * (.8 + boost * .8); f.wu.sweep.value = (t / 1000 * .45 + f.it.i * .25) % 1; f.wu.time.value = time % 50;
        f.tube.scale.setScalar(1);
        for (const u of f.auras) { u.k.value = a * (1 + boost * .5); u.time.value = time % 50; }
      }
      let lampI = 0, lampAt = null;
      lines.forEach((l, n) => {
        const head = out(seg(tl, 0, RUN)), vis = tl >= 0 && tl < RUN + HOLD && tail > .005, fade = 1 - io(seg(tl, RUN, RUN + HOLD));
        l.core.visible = l.halo.visible = vis; if (!vis) return;
        l.lu.head.value = head * 1.28; l.lu.k.value = fade * tail * grow; l.lu.time.value = time % 50;
        if (head < .995 && !lampAt) { const p = l.curve.getPoint(Math.min(1, head)); lampAt = p; lampI = .7 * fade; }
      });
      if (lampAt) { lamp.position.copy(lampAt); lamp.position.z += .15; lamp.color.setRGB(1, 1, 1); } lamp.intensity = lampI;
    },
    motes(t, motes) {
      const { tail, intro, tl, boost } = state(t);
      for (const f of frames) {
        for (let n = 0; n < (LIGHT ? 8 : 14); n++) {                              // 縁から立ちのぼる光の粒
          const per = 1100 + H(n + 61 + f.it.i * 7) * 700, q = ((t + H(n + 60) * per) % per) / per, p = rrPoint(H(n + 62 + f.it.i), f.hw, f.hh, f.rc);
          motes.put(f.g.position.x + p[0] - hx(), f.g.position.y + p[1] - hy(), .07 + out(q) * f.w * (.08 + H(n + 63) * .16), f.w * (.012 + H(n + 64) * .014), f.it.K.main.map(x => x * 2.4), Math.sin(q * Math.PI) * tail * intro * (.7 + boost));
        }
        if (f.auras.length) for (let n = 0; n < (LIGHT ? 2 : 4); n++) {                          // バフ：上へ昇る金の火の粉／デバフ：上から降りて沈む暗い紫の粒
          const per = 1300 + H(n + 81 + f.it.i * 5) * 800, q = ((t + H(n + 80) * per) % per) / per, p = rrPoint(H(n + 82 + f.it.i), f.hw, f.hh, f.rc), bf = f.it.buff;
          const dy = bf ? out(q) * f.s.ch * (.12 + H(n + 83) * .16) : (1 - q) * f.s.ch * (.15 + H(n + 83) * .2);
          motes.put(f.g.position.x + p[0] - hx(), f.g.position.y + p[1] * (bf ? 1 : .6) + dy - hy(), .075 + (bf ? q * .1 : (1 - q) * .08), f.w * (.012 + H(n + 84) * .016), bf ? [2.9, 1.1, .25] : [.3, .6, 1.5], Math.sin(q * Math.PI) * tail * intro * (bf ? 1 : .6));
        }
        const r = onFrame(f, (t / 2400 + f.it.i * .31 + (f.s === f.it.b ? .5 : 0)) % 1);   // 縁を回る明るい光の点（サブオブジェクト）
        motes.put(r[0] - hx(), r[1] - hy(), .075 + f.w * .01, f.w * .042, f.it.K.light.map(x => x * 3), tail * intro);
      }
      lines.forEach(l => {
        const head = out(seg(tl, 0, RUN)), vis = tl >= 0 && tl < RUN + HOLD, fade = 1 - io(seg(tl, RUN, RUN + HOLD)); if (!vis) return;
        const p = l.curve.getPoint(Math.min(1, head));                              // 先頭の光の玉と、こぼれる光の粒
        motes.put(p.x - hx(), p.y - hy(), p.z, l.it.a.cw * .1, l.it.K.light.map(x => x * 3.2), fade * tail * (head < .999 ? 1 : .5));
        for (let n = 0; n < (LIGHT ? 6 : 10); n++) {
          const u = Math.max(0, head - H(n + 70) * .26), q = p.z, pp = l.curve.getPoint(u), a = 1 - H(n + 71) * .8;
          motes.put(pp.x - hx() + (H(n + 72) - .5) * l.it.a.cw * .1, pp.y - hy() + (H(n + 73) - .5) * l.it.a.cw * .1, pp.z + H(n + 74) * .06, l.it.a.cw * (.012 + H(n + 75) * .02), l.it.K.main.map(x => x * 2.6), a * fade * tail * (q > 0 ? 1 : 0));
        }
      });
    },
  };
}

/* 卓の置き場所は、最初に描く時（卓の用意ができてから）に測る */
function linkTheme(e, pairs, ctl) {
  let impl = null; const get = () => impl || (impl = makeImpl(e, pairs, ctl));
  return { rim: [.5, .8, 1], dust: [[.5, .8, 1], [.5, .8, 1]], quakes: [], lights: [0x909098, 0xf2f2f6], paint: (t, time) => get().paint(t, time), motes: (t, motes) => get().motes(t, motes) };
}

/* 光らせ始める＝build して draw(t) を回す／線をもう一度走らせる＝api.pulse()／止める＝api.stop() */
export function build(ctx) {
  const pairs = ctx.pairs || [], ctl = { stopT: null, lineT: 0 };
  const first = pairs[0]?.from || { zone: '0:mz:2', seat: 0, uid: 0 };
  const api = tribeBuild({ ...ctx, kind: 'glow', glow: true, cards: [{ ...first, rect: undefined }], dur: BIG, slam: 99999, small: true, theme: e => linkTheme(e, pairs, ctl) });
  let last = 0; const draw = api.draw;
  api.end = BIG;
  api.draw = function (t) { last = t; return draw.call(this, t); };
  api.pulse = function () { if (ctl.stopT == null) ctl.lineT = last; };
  api.stop = function () { if (ctl.stopT != null || this.end === 0) return; ctl.stopT = last; this.end = last + FADE; };
  return api;
}
export const start = build;
