// 効果発動の光（全部の札に共通・12-16 演出）。効果を発動した札のまわりだけが、立体の光で縁どられる。
// build({ host, kind:'spell'|'trap'|'monster', cards:[{ zone, seat, uid, rect?, angle? }] })
//   札は動かさない・本物の札も隠さない（lab-tribe45.js の build の ctx.glow）。置き場（zone）か、手札の札の位置（rect）のまわりだけ。背景は出さない。卓は26度のまま
//   種類で色が分かれる：魔法＝緑、罠＝赤紫、モンスター効果＝橙。約1.6秒。音はまだ
// 6素材：メイン背景＝床に広がる光の縁・メインオブジェクト＝札を囲む太い枠と四隅の結晶・メインオブジェクトエフェクト＝枠から立ちのぼる光のカーテン
//        サブオブジェクト＝四隅の結晶・メインエフェクト＝枠を走る光と外へ広がる波・背景エフェクト＝立ちのぼる光の粒と低い霧
import { build as tribeBuild, kit } from './lab-tribe45.js?v=20270102000000';
import { THREE, LIGHT } from './lab-3d.js';

const { H, seg, io, out, inn, lerp, bump, NOISE, puffs } = kit;
const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const TAU = Math.PI * 2;

/* 種類ごとの色（main＝光、deep＝縁の暗い所、light＝一番明るい所）と、四隅の結晶の形 */
export const KIND = {
  spell: { label: '魔法', main: [.1, 1, .42], light: [.8, 1, .85], hex: 0x22e070, crystal: () => new THREE.OctahedronGeometry(1, 0) },
  trap: { label: '罠', main: [1, .2, .72], light: [1, .8, .95], hex: 0xe0289c, crystal: () => new THREE.ConeGeometry(.75, 1.9, 4) },
  monster: { label: 'モンスター効果', main: [1, .52, .1], light: [1, .9, .6], hex: 0xff8a1c, crystal: () => new THREE.DodecahedronGeometry(1, 0) },
};
export const DUR = 1600;

function glowTheme({ here, U, deg }, kind) {
  const K = KIND[kind] || KIND.spell, w = U * .74, hc = w * 344 / 236, gap = w * .08, hw = w * .5 + gap, hh = hc * .5 + gap, bar = w * .12;
  const c0 = new THREE.Vector3(...K.main), c1 = new THREE.Vector3(...K.light), mainC = new THREE.Color(...K.main);
  const std = o => new THREE.MeshStandardMaterial(o);

  /* ① 床：枠のすぐ外に広がる光の縁と、外へ走る波 */
  const fu = { k: { value: 0 }, wave: { value: 0 }, sweep: { value: 0 }, c0: { value: c0 }, c1: { value: c1 }, half: { value: new THREE.Vector2(hw, hh) }, time: { value: 0 } };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w * 3.2, hc * 2.3), new THREE.ShaderMaterial({
    uniforms: fu, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: VS,
    fragmentShader: `varying vec2 v; uniform float k, wave, sweep, time; uniform vec3 c0, c1; uniform vec2 half; float sq(float x){ return x * x; } ${NOISE}
      float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
      void main(){ vec2 p = (v - .5) * vec2(${(w * 3.2).toFixed(4)}, ${(hc * 2.3).toFixed(4)}); float d = box(p, half, ${(w * .12).toFixed(4)});
        float edge = exp(-max(d, 0.) * ${(9 / w).toFixed(3)}) * step(-.01, d) * .9 + smoothstep(${(-w * .08).toFixed(4)}, 0., d) * (1. - step(0., d)) * .35;
        float a = atan(p.y, p.x) / 6.2832 + .5, run = exp(-sq(fract(a - sweep + .5) - .5) * 70.);
        float ring = exp(-sq((d - wave * ${(w * .9).toFixed(4)}) * ${(14 / w).toFixed(3)})) * (1. - wave) * step(.001, wave);
        float nz = .75 + .25 * fb(p * ${(3 / w).toFixed(3)} + time);
        float al = (edge * (.55 + run * 1.2) * nz + ring * 1.4) * k;
        if (al < .01) discard; gl_FragColor = vec4(mix(c0, c1, clamp(run * .8 + ring * .6, 0., 1.)) * al, min(1., al)); }` }));
  floor.position.z = .058; floor.renderOrder = -1.4; here.add(floor);

  /* ② 札を囲む太い金属の枠（発光）：四辺が角から伸びて閉じる */
  const frameM = std({ color: 0x22232a, metalness: .85, roughness: .3, envMapIntensity: 1.6, emissive: mainC, emissiveIntensity: 0 });
  const frame = new THREE.Group(); here.add(frame);
  const edges = [[0, hh, hw * 2 + bar, bar, 1], [0, -hh, hw * 2 + bar, bar, 1], [-hw, 0, bar, hh * 2 + bar, 0], [hw, 0, bar, hh * 2 + bar, 0]].map(([x, y, sx, sy, horiz], i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, w * .16), frameM); m.position.set(x, y, .056 + w * .08); m.userData = { horiz, sx, sy }; frame.add(m); return m;
  });

  /* ③ 四隅の結晶（サブオブジェクト）：枠の角にうく */
  const crystalM = std({ color: 0x9aa0a8, metalness: .55, roughness: .22, envMapIntensity: 2, emissive: mainC, emissiveIntensity: 0, flatShading: true });
  const crystals = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sy], i) => {
    const m = new THREE.Mesh(K.crystal(), crystalM); m.userData = { x: sx * hw, y: sy * hh, i }; if (kind === 'trap') m.rotation.x = Math.PI / 2; here.add(m); return m;
  });

  /* ④ 枠から立ちのぼる光のカーテン（メインオブジェクトエフェクト） */
  const cu = { k: { value: 0 }, sweep: { value: 0 }, time: { value: 0 }, c0: { value: c0 }, c1: { value: c1 } };
  const geo = new THREE.CylinderGeometry(.7071, .7071, 1, 4, 1, true).rotateY(Math.PI / 4).rotateX(Math.PI / 2); geo.translate(0, 0, .5);
  const curtain = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: cu, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: VS,
    fragmentShader: `varying vec2 v; uniform float k, sweep, time; uniform vec3 c0, c1; float sq(float x){ return x * x; } ${NOISE}
      void main(){ float u = v.x * 4.; float n = fb(vec2(u * 3., v.y * 2.4 - time * 2.6));
        float body = pow(1. - v.y, 1.6) * smoothstep(.12, .65, n + .25) , run = exp(-sq(fract(v.x - sweep + .5) - .5) * 60.);
        float a = (body * (.45 + run * 1.2) + exp(-v.y * 14.) * .9) * k; if (a < .01) discard;
        gl_FragColor = vec4(mix(c0, c1, clamp(exp(-v.y * 7.) * .7 + run * .5, 0., 1.)) * a, min(1., a)); }` }));
  curtain.position.z = .058; curtain.scale.set(hw * 2 * 1.02 + bar * .4, hh * 2 * 1.02 + bar * .4, w * 1.15); curtain.renderOrder = 3.3; here.add(curtain);

  const mist = puffs(here, LIGHT ? 8 : 14, deg);
  const lamp = new THREE.PointLight(mainC, 0, w * 6, 1.5); lamp.position.set(0, 0, w * .8); here.add(lamp);

  const perim = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
  const onRim = q => { const L = (hw + hh) * 4, d = (((q % 1) + 1) % 1) * L; let acc = 0; for (let i = 0; i < 4; i++) { const a = perim[i], b = perim[(i + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d <= acc + l) { const f = (d - acc) / l; return [lerp(a[0], b[0], f), lerp(a[1], b[1], f)]; } acc += l; } return perim[0]; };

  return {
    rim: K.main, dust: [K.main, K.main], quakes: [],
    lights: [0x909098, 0xf2f2f6],
    paint(t, time) {
      const fade = 1 - io(seg(t, 1180, 1580)), grow = out(seg(t, 0, 340)), flare = bump(t, 140, 520), pulse = .85 + .15 * Math.sin(time * 14);
      fu.k.value = out(seg(t, 0, 200)) * fade * (1 + .3 * flare); fu.wave.value = out(seg(t, 40, 700)); fu.sweep.value = t / 1000 * .9; fu.time.value = time;
      cu.k.value = out(seg(t, 90, 460)) * fade * pulse * (.95 + .5 * flare); cu.sweep.value = t / 1000 * .9; cu.time.value = time;
      frameM.emissiveIntensity = (.7 + 1.6 * flare + .4 * Math.sin(time * 12)) * seg(t, 0, 200) * fade * 1.3;
      frame.visible = fade > .01;
      for (const e of edges) { const g = e.userData; e.scale.set(g.horiz ? grow : 1, g.horiz ? 1 : grow, 1); e.position.z = .056 + w * .08 + w * .03 * flare; }
      const rise = out(seg(t, 60, 520));
      for (const m of crystals) { const g = m.userData, s = w * (kind === 'trap' ? .2 : .24) * rise * fade;
        m.visible = s > .001; m.scale.setScalar(Math.max(s, .0001)); m.position.set(g.x, g.y, .06 + w * (.3 + .06 * Math.sin(time * 5 + g.i * 1.7)) * rise);
        m.rotation.z = time * 2.2 + g.i; if (kind !== 'trap') m.rotation.y = time * 1.4 + g.i; }
      crystalM.emissiveIntensity = (.6 + 1.6 * flare) * rise * fade;
      for (let n = 0; n < mist.n; n++) {
        const born = H(n + 300) * 700, q = seg(t, born, born + 620 + H(n + 301) * 200); if (q <= 0 || q >= 1) { mist.off(n); continue; }
        const r = onRim(H(n + 302)); mist.put(n, r[0], r[1], .07 + q * w * .12, w * (.22 + H(n + 303) * .2), Math.sin(q * Math.PI) * .22 * fade, q, K.main.map(x => x * .35), K.main, H(n + 304) * 6);
      }
      lamp.intensity = w * w * (1.4 + 3 * flare) * rise * fade;
    },
    motes(t, motes) {
      const fade = 1 - io(seg(t, 1250, 1600));
      for (let n = 0; n < (LIGHT ? 40 : 70); n++) {                              // 枠から立ちのぼる光の粒
        const born = H(n + 60) * 1050, q = seg(t, born, born + 480 + H(n + 61) * 300); if (q <= 0 || q >= 1) continue;
        const r = onRim(H(n + 62)); motes.put(r[0], r[1], .07 + out(q) * w * (.25 + H(n + 63) * .55), w * (.026 + H(n + 64) * .038), n % 3 ? K.main.map(x => x * 2.6) : K.light.map(x => x * 2.2), Math.sin(q * Math.PI) * fade);
      }
      const f = seg(t, 80, 420); if (f > 0 && f < 1) for (let n = 0; n < (LIGHT ? 24 : 40); n++) {   // 始まりの火花：角から外へ
        const g = perim[n % 4], a = H(n + 90) * TAU, d = out(f) * w * (.1 + H(n + 91) * .35);
        motes.put(g[0] + Math.cos(a) * d, g[1] + Math.sin(a) * d, .08 + Math.sin(f * Math.PI) * w * H(n + 92) * .3, w * (.03 + H(n + 93) * .03), K.light.map(x => x * 2.4), 1 - f);
      }
    },
  };
}

export function build(ctx) {
  const kind = ctx.kind in KIND ? ctx.kind : 'spell';
  return tribeBuild({ ...ctx, kind: 'glow', glow: true, dur: DUR, slam: 99999, small: true, theme: e => glowTheme(e, kind) });
}
