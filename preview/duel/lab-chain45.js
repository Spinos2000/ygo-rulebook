// チェーンの演出（12-16 演出）。チェーンに乗った札ごとに、金属の鎖が札の周りをぐるぐる回り、札の角に立体のチェーン番号が浮かぶ。
// start({ host, links:[{ uid, zone, seat, n, rect? }] }) → api（draw(t)・end・dispose）＋ add(link)・resolve(uid)・stop()
//   add(link)＝チェーンが積まれた：新しい札に鎖と番号が出る（床に光の輪が広がる）／resolve(uid)＝その札の処理が終わった：鎖がほどけて番号が消える（処理は大きい番号から）
//   stop()＝全部を0.3秒で消す（api.end が止めた時刻＋0.3秒になる。呼び出し側は draw(t) を回し、t >= api.end で dispose）
//   rect＝札の画面の四角（無ければ view の札→置き場の順に探す）。札は動かさない・本物の札も隠さない・伏せ札の中身には触れない・卓は26度のまま。音はまだ
// 6素材：メイン背景＝札の外の床に出る鎖の影と、魔法陣のような二重の輪／背景エフェクト＝その輪の淡い光とゆっくり回る刻み／メインオブジェクト＝札の縁を回る本物の輪の鎖（輪がつながる立体）
//        メインオブジェクトエフェクト＝鎖の金属の照り返しと、回る光の点／サブオブジェクト＝札の角に浮かぶ厚みのあるチェーン番号／メインエフェクト＝積まれた瞬間に床を走る光の輪
import { build as tribeBuild, kit } from './lab-tribe45.js?v=20270136000000';
import { rrPoint } from './lab-activate-glow.js?v=20270136000000';
import { THREE, LIGHT } from './lab-3d.js';

const { H, seg, io, out, lerp, NOISE } = kit;
const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
export const FADE = 320, BIG = 1e9, INTRO = 520, UNRAVEL = 760;
const RING = [.82, .4, 1], RING_L = [1, .86, 1];   // 輪の色（紫がかった桃）。鎖は銀、番号は金

/* チェーン番号の絵（白＝形。厚みは何枚も重ねて出す） */
const digitTex = {};
const digit = n => digitTex[n] || (digitTex[n] = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const s = String(n); x.font = `900 ${s.length > 1 ? 168 : 214}px "Arial Black", Impact, "Hiragino Sans", sans-serif`; x.fillText(s, 128, 138);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
})());

function makeImpl({ here, deg, env }, ctl) {
  const { view, G, at, onTable, sB } = env;
  const CWH = 344 / 236, cardW = .9 * sB, cardH = cardW * CWH;
  const spot = ref => {
    const cc = ref.rect ? { rect: ref.rect } : view.cards[ref.uid]?.rect ? view.cards[ref.uid] : Object.values(view.cards).find(x => x.zone === ref.zone && x.rect);
    const rect = cc?.rect || view.zones[ref.zone];
    if (!rect) return null;
    const P = onTable(rect.left + rect.width / 2, rect.top + rect.height / 2, .04), f = at(G.flat(rect));
    const real = !!cc?.rect, cw = real ? f.w : cardW, ch = real ? f.h : cardH;
    return { x: P.x, y: P.y, cw, ch };
  };
  const hx = () => here.position.x, hy = () => here.position.y;
  const steel = new THREE.MeshStandardMaterial({ color: 0xaeb4c4, metalness: .97, roughness: .22, envMapIntensity: 2.6, emissive: new THREE.Color(.22, .08, .36), emissiveIntensity: .3 });
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), UP = new THREE.Vector3(0, 0, 1);
  const lamp = new THREE.PointLight(0xfff0ff, 0, 4, 1.5); here.parent.add(lamp);

  /* 鎖の輪ひとつ：細長い円（走る向きに長い）を本物の管で作る。全部の札で同じ形（大きさは札ごとに倍率で変える） */
  class Stadium extends THREE.Curve {
    constructor(s, r) { super(); this.s = s; this.r = r; this.L = 2 * s + 2 * Math.PI * r; }
    getPoint(t, tg = new THREE.Vector3()) {
      const { s, r, L } = this, d = t * L, a = s / 2;
      if (d < s) return tg.set(-a + d, r, 0);
      if (d < s + Math.PI * r) { const f = (d - s) / r; return tg.set(a + Math.sin(f) * r, Math.cos(f) * r, 0); }
      if (d < 2 * s + Math.PI * r) return tg.set(a - (d - s - Math.PI * r), -r, 0);
      const f = (d - 2 * s - Math.PI * r) / r; return tg.set(-a - Math.sin(f) * r, -Math.cos(f) * r, 0);
    }
  }
  const linkGeo = {};   // 札の大きさごとに1つ

  const slots = [];
  const mk = (rec, t) => {
    const s = spot(rec.link); if (!s) return null;
    const w = Math.min(s.cw, s.ch * 236 / 344), gap = w * .055, hw = s.cw / 2 + gap, hh = s.ch / 2 + gap, rc = w * .09;
    const perim = 4 * (hw - rc) + 4 * (hh - rc) + 2 * Math.PI * rc, pitch0 = w * .15, N = Math.max(12, Math.round(perim / pitch0)), pitch = perim / N;
    const tubeR = w * .021, inner = tubeR * 1.55, sLen = pitch * 1.18 - 2 * inner - 2 * tubeR, key = Math.round(w * 1000);
    const geo = linkGeo[key] || (linkGeo[key] = new THREE.TubeGeometry(new Stadium(Math.max(sLen, tubeR), inner), 44, tubeR, 10, true));
    const g = new THREE.Group(); g.position.set(s.x, s.y, 0); here.parent.add(g);
    const chain = new THREE.InstancedMesh(geo, steel, N); chain.frustumCulled = false; chain.renderOrder = 3.3; g.add(chain);
    /* 床：鎖の影＋二重の輪（回る刻み）＋積まれた瞬間に広がる光の輪 */
    const FW = 2 * hw + w * 1.0, FH = 2 * hh + w * 1.0, fu = { k: { value: 0 }, time: { value: 0 }, age: { value: 0 }, hf: { value: new THREE.Vector2(hw, hh) }, c0: { value: new THREE.Vector3(...RING) }, c1: { value: new THREE.Vector3(...RING_L) } };
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(FW, FH), new THREE.ShaderMaterial({
      uniforms: fu, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: VS,
      fragmentShader: `varying vec2 v; uniform float k, time, age; uniform vec3 c0, c1; uniform vec2 hf; float sq(float x){ return x * x; } ${NOISE}
        float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
        void main(){ vec2 p = (v - .5) * vec2(${FW.toFixed(4)}, ${FH.toFixed(4)}); float d = box(p, hf, ${rc.toFixed(4)}); float W = ${w.toFixed(4)};
          float ang = atan(p.y, p.x) / 6.2832 + .5;
          float r1 = exp(-sq((d - W * .1) / (W * .006))), r2 = exp(-sq((d - W * .2) / (W * .012)));
          float dash = smoothstep(.35, .5, abs(fract(ang * 36. - time * .05) - .5) * 2.), tick = step(.86, fract(ang * 72. + time * .08)) * exp(-sq((d - W * .155) / (W * .016)));
          float haze = exp(-sq((d - W * .15) / (W * .09))) * (.6 + .4 * fb(p * ${(5 / w).toFixed(3)} + time * .3));
          float a = (r1 * .9 + r2 * (.35 + .6 * dash) + tick * .8 + haze * .22) * smoothstep(0., W * .03, d);
          float ring = exp(-sq((d - age * W * 1.1) / (W * .035))) * (1. - smoothstep(.0, .55, age)) * smoothstep(0., W * .02, d);   // 積まれた瞬間に外へ広がる光の輪
          a = (a + ring * 1.8) * k; if (a < .01) discard; gl_FragColor = vec4(mix(c0, c1, clamp(r1 * .7 + ring, 0., 1.)) * a, min(1., a)); }` }));
    floor.position.z = .052; floor.renderOrder = -1.3; g.add(floor);
    const su = { k: { value: 0 }, hf: { value: new THREE.Vector2(hw, hh) } };
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(FW, FH), new THREE.ShaderMaterial({
      uniforms: su, transparent: true, depthWrite: false, vertexShader: VS,
      fragmentShader: `varying vec2 v; uniform float k; uniform vec2 hf; float sq(float x){ return x * x; }
        float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
        void main(){ vec2 p = (v - .5) * vec2(${FW.toFixed(4)}, ${FH.toFixed(4)}) - vec2(${(w * .012).toFixed(4)}, ${(-w * .02).toFixed(4)}); float d = box(p, hf, ${rc.toFixed(4)});
          float a = exp(-sq(d / (${(w * .03).toFixed(4)}))) * .55 * k; if (a < .01) discard; gl_FragColor = vec4(0., 0., .02, min(.6, a)); }` }));
    shadow.position.z = .05; shadow.renderOrder = -1.35; g.add(shadow);
    /* 番号：札の右上の角に、厚みのある数字を浮かべる（札の絵と数字の上にはかけない）。文字の形の板を何枚も重ねて厚みを出す */
    const dS = w * .5, layers = 11, dz = dS * .02, tex = digit(rec.link.n), numG = new THREE.Group(); numG.position.set(s.cw / 2 + w * .0, s.ch / 2 + w * .12, dS * .5); numG.rotation.x = .5; g.add(numG);
    const nm = [];
    for (let i = 0; i < layers; i++) {
      const f = i / (layers - 1), front = i === layers - 1;
      const m = new THREE.MeshStandardMaterial({ color: front ? 0xffe9a0 : new THREE.Color().setRGB(lerp(.35, .92, f), lerp(.22, .66, f), lerp(.08, .2, f)), metalness: front ? .55 : .8, roughness: front ? .35 : .32, envMapIntensity: 1.8, emissive: new THREE.Color(1, .62, .12), emissiveIntensity: front ? .55 : .12, alphaMap: tex, alphaTest: .5 });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(dS, dS), m); mesh.position.z = i * dz - layers * dz * .5; mesh.scale.setScalar(lerp(1.05, .97, f)); mesh.renderOrder = 3.6; numG.add(mesh); nm.push(m);
    }
    const hu = { k: { value: 0 } };
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(dS * 2.3, dS * 2.3), new THREE.ShaderMaterial({
      uniforms: hu, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: VS,
      fragmentShader: `varying vec2 v; uniform float k; void main(){ float d = length(v - .5) * 2.; float a = exp(-d * d * 3.2) * .5 * k; if (a < .01) discard; gl_FragColor = vec4(vec3(.8, .4, 1.) * a, min(1., a)); }` }));
    halo.position.z = -layers * dz; halo.renderOrder = 3.5; numG.add(halo);
    return { rec, s, w, hw, hh, rc, N, pitch, tubeR, inner, g, chain, fu, su, floor, shadow, numG, nm, hu, dS, addT: t, dir: rec.link.n % 2 ? 1 : -1 };
  };

  const link = (sl, i, u, k, pose) => {   // 鎖の輪 i の位置・向きを決める（u＝縁に沿った位置、k＝大きさ、pose＝ほどける・降りる動き）
    const a = rrPoint(u - .0012, sl.hw, sl.hh, sl.rc), b = rrPoint(u + .0012, sl.hw, sl.hh, sl.rc), c = rrPoint(u, sl.hw, sl.hh, sl.rc);
    X.set(b[0] - a[0], b[1] - a[1], 0).normalize();
    if (i % 2) { Y.copy(UP); Z.set(X.y, -X.x, 0); } else { Y.set(-X.y, X.x, 0); Z.copy(UP); }
    tmpM.makeBasis(X, Y, Z); tmpQ.setFromRotationMatrix(tmpM);
    const nx = c[0] / sl.hw, ny = c[1] / sl.hh, nl = Math.hypot(nx, ny) || 1;
    const lift = pose.lift, out_ = pose.out, z0 = (i % 2 ? sl.inner + sl.tubeR : sl.tubeR) + .045;
    P.set(c[0] + nx / nl * out_, c[1] + ny / nl * out_, z0 + lift);
    if (pose.spin) { tmpQ.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), pose.spin)); }
    S.setScalar(Math.max(.0001, k)); tmpM.compose(P, tmpQ, S); sl.chain.setMatrixAt(i, tmpM);
  };

  const live = [];   // いま描く札
  return {
    paint(t, time) {
      const stopK = ctl.stopT == null ? 1 : 1 - io(seg(t, ctl.stopT, ctl.stopT + FADE));
      /* 新しく積まれた札の準備（卓の位置が測れる時） */
      for (const rec of ctl.recs) if (!rec.slot && !rec.dead) { const s = mk(rec, rec.addT); if (s) { rec.slot = s; live.push(s); } }
      let lampAt = null, lampI = 0;
      for (const sl of live) {
        const rec = sl.rec, age = (t - rec.addT) / 1000, ms = t - rec.addT, res = rec.resT == null ? 0 : (t - rec.resT) / UNRAVEL;
        const fade = Math.max(0, stopK * (1 - io(seg(res, .55, 1)))), on = fade > .004 && ms >= 0;
        sl.g.visible = on; if (!on) { if (res >= 1 || stopK <= .004) { rec.dead = true; } continue; }
        const grow = out(seg(ms, 0, 280));
        sl.fu.k.value = grow * fade * (.85 + .15 * Math.sin(time * 2.6 + rec.link.n)); sl.fu.time.value = time % 50; sl.fu.age.value = age; sl.su.k.value = grow * fade;
        for (let i = 0; i < sl.N; i++) {
          const pi = seg(res * 1000 - i / sl.N * UNRAVEL * .5, 0, UNRAVEL * .5), ip = out(seg(ms - i / sl.N * INTRO * .8, 0, INTRO * .2));
          const u = ((i / sl.N + time * .055 * sl.dir) % 1 + 1) % 1;
          link(sl, i, u, ip * (1 - io(pi) * .92), { lift: (1 - ip) * sl.w * .35 + io(pi) * sl.w * .22, out: io(pi) * sl.w * .34, spin: io(pi) * 5 + (1 - ip) * 1.5 });
        }
        sl.chain.instanceMatrix.needsUpdate = true;
        /* 番号：積まれた時にぽんと現れ、ふわふわ浮かぶ。処理されたら上へ昇って消える */
        const pop = out(seg(ms - 120, 0, 420)), bob = Math.sin(time * 2.2 + rec.link.n * 1.3) * sl.w * .012, up = io(seg(res, 0, .5));
        sl.numG.visible = pop > .01 && res < .6; sl.numG.scale.setScalar(lerp(.2, 1, pop) * (1 + (1 - out(seg(ms - 120, 0, 700))) * .35) * (1 - up * .6));
        sl.numG.position.z = sl.dS * .5 + bob + up * sl.w * .3; sl.numG.rotation.z = Math.sin(time * 1.2 + rec.link.n) * .05;
        const nk = fade * pop * (1 - up); for (const m of sl.nm) { m.opacity = 1; } sl.hu.k.value = nk * (.8 + .2 * Math.sin(time * 3 + rec.link.n));
        if (!lampAt) { const u = ((time * .055 * sl.dir * -1 + .1) % 1 + 1) % 1, p = rrPoint(u, sl.hw, sl.hh, sl.rc); lampAt = [sl.g.position.x + p[0], sl.g.position.y + p[1]]; lampI = .9 * fade * grow * (1 - Math.min(1, res * 2)); }
      }
      if (lampAt) { lamp.position.set(lampAt[0], lampAt[1], .25); } lamp.intensity = lampI;
      steel.emissiveIntensity = .35 + .1 * Math.sin(time * 3);
    },
    motes(t, motes) {
      const stopK = ctl.stopT == null ? 1 : 1 - io(seg(t, ctl.stopT, ctl.stopT + FADE));
      for (const sl of live) {
        const rec = sl.rec, ms = t - rec.addT, res = rec.resT == null ? 0 : (t - rec.resT) / UNRAVEL, fade = stopK * (1 - io(seg(res, .55, 1))); if (ms < 0 || fade < .01) continue;
        const grow = out(seg(ms, 0, 280));
        for (let n = 0; n < (LIGHT ? 3 : 6); n++) {   // 鎖の上を走る金属の照り返しの光の点
          const u = (((t / 1000) * .11 * sl.dir + n / (LIGHT ? 3 : 6) + H(n + 5 + rec.link.n * 3) * .08) % 1 + 1) % 1, p = rrPoint(u, sl.hw, sl.hh, sl.rc);
          motes.put(sl.g.position.x + p[0] - hx(), sl.g.position.y + p[1] - hy(), .045 + sl.tubeR * 3.2 + (n % 2) * sl.inner, sl.w * (.016 + H(n + 9) * .012), RING_L.map(x => x * 2.6), fade * grow * (.55 + .45 * Math.sin(t / 220 + n * 2)));
        }
        if (ms < 600) for (let n = 0; n < (LIGHT ? 8 : 16); n++) {   // 積まれた瞬間：鎖から光の粒がはじける
          const u = H(n + 21 + rec.link.n * 7), p = rrPoint(u, sl.hw, sl.hh, sl.rc), q = out(seg(ms, 0, 600)), nx = p[0] / sl.hw, ny = p[1] / sl.hh, nl = Math.hypot(nx, ny) || 1;
          motes.put(sl.g.position.x + p[0] + nx / nl * q * sl.w * .3 - hx(), sl.g.position.y + p[1] + ny / nl * q * sl.w * .3 - hy(), .06 + q * sl.w * .12, sl.w * (.014 + H(n + 22) * .016), [2.6, 2.2, 1], (1 - q) * stopK);
        }
        if (res > 0 && res < 1) for (let n = 0; n < (LIGHT ? 6 : 12); n++) {   // ほどける時：金属のかけらの光が散る
          const u = H(n + 41 + rec.link.n * 5), p = rrPoint(u, sl.hw, sl.hh, sl.rc), q = out(seg(res, H(n + 42) * .4, 1)), nx = p[0] / sl.hw, ny = p[1] / sl.hh, nl = Math.hypot(nx, ny) || 1;
          motes.put(sl.g.position.x + p[0] + nx / nl * q * sl.w * .4 - hx(), sl.g.position.y + p[1] + ny / nl * q * sl.w * .4 - hy(), .06 + q * sl.w * .2, sl.w * (.012 + H(n + 43) * .014), [1.6, 1.4, 2.4], (1 - q) * stopK);
        }
      }
    },
  };
}

function chainTheme(e, ctl) {
  let impl = null; const get = () => impl || (impl = makeImpl(e, ctl));
  return { rim: [.9, .7, 1], dust: [[.9, .7, 1], [.9, .7, 1]], quakes: [], lights: [0x909098, 0xf2f2f6], paint: (t, time) => get().paint(t, time), motes: (t, motes) => get().motes(t, motes) };
}

/* 始める＝build して draw(t) を回す／チェーンが積まれる＝api.add(link)／処理された＝api.resolve(uid)／全部消す＝api.stop() */
export function build(ctx) {
  const ctl = { stopT: null, recs: [] };
  const first = (ctx.links && ctx.links[0]) || { zone: '0:mz:2', seat: 0, uid: 0 };
  let last = 0;
  const add = (link, at) => { if (ctl.recs.some(r => r.link.uid === link.uid && !r.dead && r.link.uid != null && link.uid !== -1)) return; ctl.recs.push({ link, addT: at ?? last, resT: null, slot: null, dead: false }); };
  for (const l of ctx.links || []) add(l, 0);
  const api = tribeBuild({ ...ctx, kind: 'glow', glow: true, cards: [{ ...first, rect: undefined }], dur: BIG, slam: 99999, small: true, theme: e => chainTheme(e, ctl) });
  const draw = api.draw;
  api.end = BIG;
  api.draw = function (t) { last = t; return draw.call(this, t); };
  api.add = function (link) { add(link, last); };
  api.resolve = function (uid) { const r = [...ctl.recs].reverse().find(x => x.link.uid === uid && x.resT == null && !x.dead); if (r) r.resT = last; };
  api.stop = function () { if (ctl.stopT != null || this.end === 0) return; ctl.stopT = last; this.end = last + FADE; };
  return api;
}
export const start = build;
