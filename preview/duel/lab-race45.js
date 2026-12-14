// 種族ごとのレベル5以上の召喚の演出。属性は色だけを引数で変える。12-15 演出。まず 'warrior'＝戦士族。
// build({ host, race, attr, entry, cards })：札の動き・暗転・揺れは lab-tribe45.js の build() をそのまま使い、置き場の周りの物（theme）だけをここで作る。約1.8秒。音はまだ
// 大きさはリビングデッドの呼び声くらい（先輩 12-15）：召喚した札の置き場とその周りだけ。背景・舞台は出さない。卓は26度のまま
import { build as tribeBuild, kit } from './lab-tribe45.js?v=20261221000000';
import { THREE, LIGHT } from './lab-3d.js';

const { H, seg, io, out, inn, lerp, bump, plane, NOISE, rockTex, mask, puffs, sword, heater } = kit;

/* 属性の色：main＝主の色、light＝光の色、gain＝光の強さ。石や鉄の素地の色は、属性で変えない */
export const ATTR = {
  '闇': { main: '#7B3FC4', light: '#D9B3FF', gain: 1.2 },
  '光': { main: '#E0B73A', light: '#FFF1C4', gain: .8 },
  '地': { main: '#A0582A', light: '#EDB57C', gain: 1.15 },
  '水': { main: '#1F6FD0', light: '#A8E6FF', gain: 1 },
  '炎': { main: '#D8391F', light: '#FFB067', gain: .95 },
  '風': { main: '#1F9E6A', light: '#C4F5D0', gain: .95 },
};
function palette(attr) {
  const a = ATTR[attr] || ATTR['闇'], v = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const main = v(a.main), light = v(a.light), g = a.gain, mul = (c, k) => c.map(x => x * k * g);
  const deep = main.map(x => x ** 1.7);                                   // 光の芯より深い色（霧・すき間の底）
  const col = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);
  return { a, g, main, light, deep, mul, m: k => mul(main, k), l: k => mul(light, k), d: k => mul(deep, k), col, mainC: col(a.main), lightC: col(a.light) };
}

/* ---------- 戦士族：大盾と剣 ----------
   置き場の奥に、交差した2本の剣を背負った大盾が地面からせり上がり、札の周りに剣が空から突き立つ。着地で盾の宝石が光り、足元を属性の色の光と煙が走る。
   大きさの目安（w＝場の札の幅）：盾の高さ約1.8w、剣は0.9〜1.7w、光と煙は置き場の中心から2.2w以内（リビングデッドのお墓と煙と同じくらい） */

/* 足元の地割れの光：札の周りだけ。まだらの筋で、端は消える */
function cracks(parent, w, p) {
  const u = { k: { value: 0 }, grow: { value: 0 }, burst: { value: 0 }, time: { value: 0 }, c0: { value: new THREE.Vector3(...p.d(.8)) }, c1: { value: new THREE.Vector3(...p.m(1.25)) }, c2: { value: new THREE.Vector3(...p.l(1.1)) } };
  const m = plane(w * 4.4, w * 4.4, u, 'varying vec2 q; void main(){ q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    `varying vec2 q; uniform float k, grow, burst, time; uniform vec3 c0, c1, c2; ${NOISE}
      void main(){ vec2 p = q / ${w.toFixed(4)}; float r = length(p * vec2(1.05, .92));
        float n = fb(p * 2.6 + 4.), crack = 1. - smoothstep(.0, .045 + burst * .03, abs(n - .5)), reach = 1. - smoothstep(grow * 1.2, grow * 1.9 + .01, r);
        float haze = smoothstep(.35, .8, fb(p * 1.7 + vec2(time * .5, -time * .3))) * (1. - smoothstep(.6, 1.7, r));
        float under = smoothstep(.45, .95, r);                               // 札の下は控えめに
        vec3 col = mix(c0, c1, crack) + c2 * crack * (burst * .9 + .1);
        float al = max(crack * reach * (.75 + burst * .25), haze * (.42 + burst * .35)) * (.35 + .65 * under) * (1. - smoothstep(1.25, 1.95, r)) * k; if (al < .01) discard;
        gl_FragColor = vec4(min(col, vec3(1.)), al); }`);
  m.position.z = .004; m.renderOrder = -2; parent.add(m);
  return { m, u };
}

function arms({ here, U, SLAM, deg, center }, p) {
  const w = U * .74, hc = w * 344 / 236;                                     // 場の札の幅と高さ
  mask(here, w * 7);
  const std = o => new THREE.MeshStandardMaterial(o);
  const blade = std({ color: 0xe4e8f2, metalness: .95, roughness: .18, envMapIntensity: 2.2, emissive: p.mainC, emissiveIntensity: .12 });
  const silver = std({ color: 0xc3cad9, metalness: .9, roughness: .26, envMapIntensity: 1.9, emissive: 0x0c0e16 });
  const gold = std({ color: 0xd8a445, metalness: .9, roughness: .28, envMapIntensity: 1.8, emissive: 0x1c0e00 });
  const leather = std({ color: 0x4d2c1a, roughness: .65, metalness: .2 });
  const gem = std({ color: p.mainC, metalness: .4, roughness: .12, envMapIntensity: 2, emissive: p.mainC, emissiveIntensity: .8, flatShading: true });
  const stone = std({ map: rockTex('#56515c', 'rgba(190,180,200,.45)'), roughness: .9, metalness: .06, flatShading: true });

  /* 大盾と、背の後ろで交差する2本の剣 */
  const crest = new THREE.Group(); crest.position.set(0, hc * .84, 0); here.add(crest);
  const lean = new THREE.Group(); lean.rotation.x = -.66; crest.add(lean);                  // 卓は26度（ほぼ真上から見る）ので、奥へ寝かせて面を見せる
  const face = heater(lean, w * 1.42, silver, gold, gem); face.rotation.x = Math.PI / 2;
  const backs = [-1, 1].map(s => { const g = sword(lean, w * 1.85, blade, gold, leather); g.scale.set(1.3, 1.3, 1); return { s, g }; });
  /* 周りに突き立つ剣：x は札の幅、y は札の高さを1とした置き場からの位置 */
  const PLANTS = [[-1.2, .2, 1.45, .24, -.72, 330], [1.2, .2, 1.45, -.24, -.72, 420], [-1.36, -.42, 1.18, .44, -.66, 540], [1.36, -.42, 1.18, -.44, -.66, 620], [-.78, -.92, .9, .28, -.6, 720], [.78, -.92, .9, -.28, -.6, 790]]
    .map(([x, y, s, ly, lx, at], i) => ({ x: x * w, y: y * hc, s: s * w, ly, lx, at, i, g: sword(here, s * w, blade, gold, leather) }));
  for (const q of PLANTS) q.g.scale.set(1.5, 1.5, 1);                          // 上から見ても形が分かる太さ

  const NR = LIGHT ? 40 : 70, soil = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), stone, NR), dummy = new THREE.Object3D();
  soil.frustumCulled = false; here.add(soil);
  const ground = cracks(here, w, p);
  const smoke = puffs(here, LIGHT ? 26 : 44, deg);
  const lamp = new THREE.PointLight(p.mainC, 0, w * 7, 1.5); lamp.position.set(0, -hc * .2, w * .9); here.add(lamp);
  const flash = new THREE.PointLight(p.lightC, 0, w * 8, 1.4); flash.position.set(0, -hc * .5, w * 1.5); here.add(flash);

  return {
    rim: p.l(1.4),
    dust: [p.d(.45), p.l(2.4)],
    lights: [0x8d8890, 0xf3ece2],
    quakes: [[520, 2, 160]],
    paint(t, time) {
      const k = io(seg(t, 0, 220)) * (1 - io(seg(t, 1520, 1790))), burst = bump(t, SLAM - 10, SLAM + 400), down = io(seg(t, 1450, 1760));
      ground.u.k.value = k; ground.u.grow.value = out(seg(t, 0, 420)); ground.u.burst.value = burst; ground.u.time.value = time; ground.m.visible = k > .004;
      /* 盾：地面を割ってせり上がる → 着地で小さく跳ねる → もぐる */
      { const up = out(seg(t, 170, 700)), v = up * (1 - down), jolt = t > SLAM ? Math.exp(-(t - SLAM) / 80) * Math.sin((t - SLAM) / 26) : 0;
        crest.visible = v > .01; crest.position.z = -w * 1.75 * (1 - v);
        face.position.set(0, 0, w * .9 + Math.max(0, jolt) * w * .12); face.rotation.set(Math.PI / 2, 0, (1 - up) * .5 + jolt * .04);
        for (const b of backs) { const cross = out(seg(t, 420, 820)), a = b.s * (.12 + cross * .48 + jolt * .05), L = w * 1.85 * .72;
          b.g.position.set(-Math.sin(a) * L, w * (.2 + b.s * .02), w * .95 - Math.cos(a) * L); b.g.rotation.set(0, a, 0); } }
      gem.emissiveIntensity = .3 + .35 * bump(t, SLAM - 30, SLAM + 420) + .2 * bump(t, 640, 900);
      blade.emissiveIntensity = .08 + .3 * burst;
      /* 剣：上から降って突き立ち、震えて止まる */
      for (const q of PLANTS) {
        const fall = inn(seg(t, q.at, q.at + 190)), since = t - q.at - 190, shiver = since > 0 ? Math.exp(-since / 90) * Math.sin(since / 17) : 0, sink = io(seg(t, 1440 + q.i * 14, 1700 + q.i * 14));
        q.g.visible = t > q.at && sink < .99;
        q.g.position.set(q.x, q.y, -q.s * .16 + (1 - fall) * w * 2.2 - sink * q.s * 1.3);
        q.g.rotation.set(q.lx + shiver * .08, q.ly + shiver * .14, (1 - fall) * 2.4 * (q.i % 2 ? 1 : -1));
      }
      for (let i = 0; i < NR; i++) {                                             // 突き立った所と盾の根元から跳ねる土くれ
        const from = i % 10, P = from < 6 ? PLANTS[from] : null, born = P ? P.at + 180 : 190 + H(i + 9) * 260;
        const q = seg(t, born, born + 300 + H(i + 31) * 200), a = H(i + 32) * 6.283, r = (.08 + out(q) * (.2 + H(i + 33) * .45)) * w;
        const bx = P ? P.x : (H(i + 36) - .5) * w * 1.1, by = P ? P.y : hc * .84;
        dummy.position.set(bx + Math.cos(a) * r, by + Math.sin(a) * r * .7, w * (q * (1.1 + H(i + 34)) - q * q * (1.2 + H(i + 34))));
        dummy.rotation.set(q * 7 + i, q * 5 + i * 2, i); dummy.scale.setScalar(q > 0 && q < 1 ? w * (.02 + H(i + 35) ** 2 * .06) * (1 - q * .4) : 0); dummy.updateMatrix(); soil.setMatrixAt(i, dummy.matrix);
      }
      soil.instanceMatrix.needsUpdate = true;
      for (let n = 0; n < smoke.n; n++) {
        const early = n % 3, born = early ? 80 + H(n + 500) * 1000 : SLAM + H(n + 510) * 70, q = seg(t, born, born + (early ? 520 : 380) + H(n + 501) * 240); if (q <= 0 || q >= 1) { smoke.off(n); continue; }
        const a = H(n + 512) * 6.283 + (early ? q * 1.4 : 0), r = w * (early ? .8 + H(n + 513) * .9 : .7 + out(q) * (.7 + H(n + 514) * .7));
        smoke.put(n, Math.cos(a) * r, Math.sin(a) * r * 1.05, .04 + H(n + 504) * w * .14 + (early ? 0 : out(q) * w * .2), w * (.6 + H(n + 505) * .55 + q * .35), (early ? Math.sin(q * Math.PI) * .6 : (1 - q) * .85) * k, q * .7, p.d(.35), p.m(.85), a);
      }
      lamp.intensity = w * w * (5 * k + 9 * burst);
      flash.intensity = 2.5 * w * w * burst;
    },
    motes(t, motes) {
      const k = seg(t, 160, 420) * (1 - seg(t, 1500, 1760));
      for (let n = 0; n < (LIGHT ? 34 : 60); n++) {                              // 足元から昇る光の粒
        const born = 160 + H(n + 60) * 1150, q = seg(t, born, born + 480 + H(n + 61) * 300); if (q <= 0 || q >= 1) continue;
        const a = H(n + 62) * 6.283, r = w * (.55 + H(n + 63) * .85);
        motes.put(Math.cos(a) * r, Math.sin(a) * r, out(q) * w * (.4 + H(n + 64) * .9), w * (.018 + H(n + 65) * .035), n % 2 ? p.l(2.4) : p.m(3), Math.sin(q * Math.PI) * k);
      }
      for (const P of PLANTS) { const q = seg(t, P.at + 180, P.at + 520); if (q <= 0 || q >= 1) continue;   // 突き立つ火花
        for (let n = 0; n < (LIGHT ? 8 : 14); n++) { const a = H(P.i * 20 + n) * 6.283, v = w * (.15 + H(P.i * 20 + n + 1) * .5) * out(q);
          motes.put(P.x + Math.cos(a) * v, P.y + Math.sin(a) * v * .7, w * (q * (1 + H(n + P.i)) - q * q * 1.3) + .03, w * .03, n % 3 ? p.l(3) : p.m(3.2), 1 - q); } }
      { const q = seg(t, SLAM, SLAM + 430); if (q > 0 && q < 1) for (let n = 0; n < (LIGHT ? 36 : 70); n++) {   // 着地：足元から外へ弾ける光
        const a = H(n + 700) * 6.283, v = w * (.2 + H(n + 701) * 1.1) * out(q);
        motes.put(Math.cos(a) * (v * 1.1 + w * .45), Math.sin(a) * (v + hc * .45), w * (.04 + Math.sin(q * Math.PI) * H(n + 702) * .6), w * (.02 + H(n + 703) * .035), n % 4 ? p.l(2.4) : p.m(3), 1 - q); } }
    },
  };
}

export const RACE = { warrior: { label: '戦士族', theme: arms } };

export function build(ctx) {
  const race = RACE[ctx.race] || RACE.warrior, p = palette(ctx.attr);
  return tribeBuild({ ...ctx, kind: 'race', dur: 1800, small: true, theme: e => race.theme(e, p) });
}
