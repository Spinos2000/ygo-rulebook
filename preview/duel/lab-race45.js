// 種族ごとのレベル5以上の召喚の演出。属性は色だけを引数で変える。12-15 演出。まず 'warrior'＝戦士族。
// build({ host, race, attr, entry, cards })：札の動き・暗転・揺れは lab-tribe45.js の build() をそのまま使い、置き場の周りの物（theme）だけをここで作る。約1.8秒。音はまだ
// 大きさはリビングデッドの呼び声くらい（先輩 12-15）：召喚した札の置き場とその周りだけ。背景・舞台は出さない。卓は26度のまま
import { build as tribeBuild, kit } from './lab-tribe45.js?v=20261222000000';
import { THREE, LIGHT } from './lab-3d.js';

const { H, seg, io, out, inn, lerp, bump, plane, NOISE, rockTex, mask, puffs, sword, spear } = kit;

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

/* ---------- 戦士族：荒野に突き立つ武器 ----------
   召喚した札の置き場の周りだけが乾いた荒野になり、剣・大剣・槍・斧・矛・戦槌・折れた刃・矢が空から降って地面に突き立つ。着地で地割れが光り、砂ぼこりが走る。
   大きさの目安（w＝場の札の幅）：荒野は置き場の中心から横1.9w以内、武器は0.6〜1.9w */

/* 乾いた土：ふちがちぎれた荒れ地。ひびの奥だけが属性の色に光る（土の色は変えない） */
function wasteland(parent, w, hc, p) {
  const u = { k: { value: 0 }, grow: { value: 0 }, burst: { value: 0 }, time: { value: 0 }, c1: { value: new THREE.Vector3(...p.m(1.15)) }, c2: { value: new THREE.Vector3(...p.l(1.05)) } };
  const m = plane(w * 4.8, hc * 3.6, u, 'varying vec2 q; void main(){ q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    `varying vec2 q; uniform float k, grow, burst, time; uniform vec3 c1, c2; ${NOISE}
      vec2 cell(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 8., b = 8.;                     // ひび割れの目（いちばん近い境目）
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), o = g + vec2(h2(i + g), h2(i + g + 17.3)) * .85 - f; float d = dot(o, o); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
        return vec2(sqrt(b) - sqrt(a), a); }
      void main(){ vec2 p = q / ${w.toFixed(4)}; float r = length(vec2(p.x / 1.95, q.y / ${(hc * 1.45).toFixed(4)}));
        float edge = r + (fb(p * 2.3) - .5) * .9 + (fb(p * 7.) - .5) * .3, on = 1. - smoothstep(grow * .9 - .06, grow * .9, edge); if (on < .01) discard;
        vec2 wp = p + (vec2(fb(p * 3.1), fb(p * 3.1 + 9.)) - .5) * .3, c = cell(wp * 2.7);
        float grain = fb(p * 9.), big = fb(p * 2.);
        vec3 soil = mix(vec3(.13, .075, .04), vec3(.4, .25, .12), big) * (.75 + .5 * grain) + (h2(floor(p * 90.)) - .5) * .07;
        soil *= .82 + .3 * smoothstep(.02, .2, c.x);                                              // 目の中ほどは盛り上がって明るい
        float lip = smoothstep(.035, .075, c.x) * (1. - smoothstep(.075, .13, c.x)); soil += vec3(.06, .045, .025) * lip;
        float crack = 1. - smoothstep(.008, .036 + burst * .012, c.x);
        vec3 glow = mix(c1, c2, burst * .3) * (.5 + burst * .35 + .12 * sin(time * 9. + p.x * 4. + p.y * 5.));
        float under = smoothstep(.45, 1.1, r * 1.9);                                                // 札の下は控えめに
        vec3 col = mix(soil, mix(vec3(.03, .02, .015), glow * .85, .2 + .6 * under), crack);
        col += c1 * burst * .07 * (1. - r);
        gl_FragColor = vec4(min(col, vec3(1.)), on * (1. - smoothstep(.78, 1., edge)) * k); }`);
  m.position.z = .004; m.renderOrder = -2; parent.add(m);
  return { m, u };
}

/* 厚みを持たせた板の形（刃・斧の頭・矢羽）：x＝横、z＝高さ */
const flat = (U, pts, d, mat, bevel = .016) => new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x * U, z * U))), { depth: U * d, bevelEnabled: true, bevelThickness: U * bevel, bevelSize: U * bevel * .8, bevelSegments: 1 }).translate(0, 0, -U * d / 2).rotateX(Math.PI / 2), mat);
const rod = (U, r, len, z, mat) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(U * r, U * r, U * len, 10).rotateX(Math.PI / 2), mat); m.position.z = U * z; return m; };
const group = (parent, ...kids) => { const g = new THREE.Group(); g.add(...kids); parent.add(g); return g; };
/* どれも z=0 が地面に刺さる点 */
const KINDS = {
  sword: (P, U, M) => sword(P, U, M.steel, M.brass, M.leather),
  old: (P, U, M) => sword(P, U, M.rust, M.iron, M.leather),
  spear: (P, U, M) => spear(P, U, M.steel, M.brass, M.wood),
  great: (P, U, M) => group(P, flat(U, [[0, -.02], [.14, .22], [.12, 1.12], [.19, 1.2], [-.19, 1.2], [-.12, 1.12], [-.14, .22]], .03, M.iron), flat(U, [[-.024, .3], [.024, .3], [.024, 1.1], [-.024, 1.1]], .075, M.brass, .004),
    flat(U, [[-.34, 1.2], [.34, 1.2], [.4, 1.3], [.1, 1.28], [-.1, 1.28], [-.4, 1.3]], .09, M.iron), rod(U, .045, .36, 1.46, M.leather), rod(U, .062, .06, 1.66, M.iron)),
  axe: (P, U, M) => group(P, rod(U, .042, 1.25, .72, M.wood), flat(U, [[.02, .12], [.2, .06], [.46, -.04], [.52, .26], [.44, .55], [.2, .42], [.02, .4]], .06, M.iron, .022), flat(U, [[.4, -.02], [.47, -.03], [.54, .26], [.46, .54], [.4, .5], [.46, .26]], .02, M.steel, .008),
    flat(U, [[-.02, .14], [-.17, .2], [-.17, .34], [-.02, .38]], .06, M.iron), rod(U, .056, .09, .14, M.iron), rod(U, .056, .07, 1.32, M.iron)),
  halberd: (P, U, M) => group(P, rod(U, .03, 1.5, 1.1, M.wood), flat(U, [[0, -.02], [.07, .24], [.035, .42], [-.035, .42], [-.07, .24]], .022, M.steel),
    flat(U, [[.02, .38], [.3, .22], [.36, .5], [.28, .76], [.02, .6]], .03, M.iron), flat(U, [[-.02, .46], [-.3, .4], [-.02, .58]], .024, M.steel), rod(U, .048, .06, .62, M.brass), rod(U, .045, .06, 1.86, M.brass)),
  maul: (P, U, M) => group(P, rod(U, .045, 1.15, .82, M.wood), (() => { const b = new THREE.Mesh(new THREE.BoxGeometry(U * .5, U * .26, U * .28), M.iron); b.position.z = U * .14; return b; })(),
    ...[-.26, .26].map(x => { const c = new THREE.Mesh(new THREE.BoxGeometry(U * .06, U * .31, U * .33), M.steel); c.position.set(x * U, 0, U * .14); return c; }), rod(U, .062, .07, 1.4, M.iron), rod(U, .056, .24, 1.22, M.leather)),
  broken: (P, U, M) => group(P, flat(U, [[0, -.02], [.09, .16], [.085, .52], [.03, .42], [-.005, .6], [-.04, .46], [-.085, .54], [-.09, .16]], .028, M.rust)),
  arrow: (P, U, M) => group(P, rod(U, .018, .82, .39, M.wood), ...[0, 1].map(i => { const f = flat(U, [[0, .58], [.085, .68], [.075, .86], [0, .78], [-.075, .86], [-.085, .68]], .008, M.cloth, .003); f.rotation.z = i * Math.PI / 2; return f; }), rod(U, .026, .04, .84, M.iron)),
};

/* 槍に結んだ、ちぎれた旗布（属性の色） */
function pennant(parent, U, color) {
  const geo = new THREE.PlaneGeometry(U * .7, U * .34, 14, 4).translate(U * .35, 0, 0).rotateX(Math.PI / 2), pos = geo.attributes.position, base = pos.array.slice();
  for (let i = 0; i < pos.count; i++) { const x = base[i * 3] / (U * .7), z = base[i * 3 + 2]; base[i * 3 + 2] = z * (1 - x * .55) + (x > .9 ? (H(i + 3) - .5) * U * .2 : 0); }
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: .8, metalness: .05, side: THREE.DoubleSide, emissive: color, emissiveIntensity: .28 }));
  m.position.z = U * 1.66; parent.add(m);
  return (time, seed) => { for (let i = 0; i < pos.count; i++) { const x = base[i * 3] / (U * .7); pos.setXYZ(i, base[i * 3], base[i * 3 + 1] + Math.sin(x * 7 - time * 11 + seed) * x * U * .09, base[i * 3 + 2] - x * x * U * .08); } pos.needsUpdate = true; geo.computeVertexNormals(); };
}

/* 突き立つ武器の並び：x は札の幅、y は札の高さを1とした置き場からの位置。大きさ（札の幅＝1）・横の傾き・奥への傾き・刺さる時刻 */
const PLAN = [
  ['great', -.12, .9, 1.12, -.1, -.62, 300], ['spear', -1.02, .74, 1.05, -.34, -.55, 390], ['spear', .98, .82, 1.1, .3, -.55, 460, true], ['halberd', .52, .98, .9, .12, -.6, 560], ['axe', -.66, .62, 1.02, -.3, -.6, 640],
  ['axe', 1.12, .3, .98, .5, -.6, 520, false, true], ['sword', -1.14, .2, 1.18, -.3, -.7, 430], ['old', 1.5, -.02, .98, .42, -.62, 700], ['maul', -1.52, -.14, .95, -.46, -.55, 760],
  ['old', -.98, -.32, .9, .2, -.66, 610], ['sword', 1.0, -.36, 1.02, -.16, -.7, 800], ['broken', -1.36, -.6, 1.05, -.5, -.5, 660], ['broken', 1.4, -.56, .9, .55, -.45, 850],
  ['sword', -.66, -.9, .66, .24, -.55, 730], ['broken', .2, -.94, .72, -.3, -.5, 880], ['old', .84, -.86, .62, -.3, -.55, 790],
  ['arrow', -1.66, .42, .95, -.3, -.6, 830], ['arrow', -1.5, .56, .85, -.12, -.72, 900], ['arrow', 1.62, .46, .92, .34, -.55, 870], ['arrow', -.36, -.86, .7, -.5, -.4, 940], ['arrow', 1.28, -.78, .72, .3, -.5, 960],
];

function battlefield({ here, U, SLAM, deg }, p) {
  const w = U * .74, hc = w * 344 / 236;                                     // 場の札の幅と高さ
  mask(here, w * 8);
  const std = o => new THREE.MeshStandardMaterial(o);
  const M = {
    steel: std({ color: 0xcfd3dc, metalness: .93, roughness: .27, envMapIntensity: 2, emissive: p.mainC, emissiveIntensity: .05 }),
    iron: std({ color: 0x7c7a80, metalness: .85, roughness: .42, envMapIntensity: 1.6, emissive: 0x0b0a0c }),
    rust: std({ map: rockTex('#8b6a55', 'rgba(190,100,50,.55)'), metalness: .6, roughness: .55, envMapIntensity: 1.3 }),
    brass: std({ color: 0xb8893e, metalness: .88, roughness: .34, envMapIntensity: 1.6, emissive: 0x160b00 }),
    wood: std({ map: rockTex('#76502f', 'rgba(200,150,100,.4)'), roughness: .72, metalness: .03 }),
    leather: std({ color: 0x4a2a1a, roughness: .66, metalness: .15 }),
    cloth: std({ color: p.mainC, roughness: .8, metalness: .02, side: THREE.DoubleSide, emissive: p.mainC, emissiveIntensity: .2 }),
    stone: std({ map: rockTex('#76604a', 'rgba(215,190,150,.5)'), roughness: .92, metalness: .02, flatShading: true }),
  };
  const ground = wasteland(here, w, hc, p);
  const flags = [];
  const weapons = PLAN.map(([kind, x, y, s, ly, lx, at, flag, mirror], i) => {
    const holder = new THREE.Group(); here.add(holder);
    const g = KINDS[kind](holder, w * s, M); g.scale.set(mirror ? -1.3 : 1.3, 1.3, 1);                     // 上から見ても形が分かる太さ
    if (flag) flags.push({ wave: pennant(g, w * s, p.mainC), i });
    return { holder, x: x * w, y: y * hc, s: s * w, ly, lx, at, i };
  });
  /* 地面の石と土くれ：まわりに転がる石と、刺さった根元の盛り土 */
  const NS = 46 + PLAN.length * 4, stones = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), M.stone, NS), dummy = new THREE.Object3D();
  stones.frustumCulled = false; here.add(stones);
  const NC = LIGHT ? 50 : 90, clods = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), M.stone, NC); clods.frustumCulled = false; here.add(clods);
  const dust = puffs(here, LIGHT ? 24 : 40, deg);
  const lamp = new THREE.PointLight(p.mainC, 0, w * 7, 1.5); lamp.position.set(0, -hc * .3, w * .9); here.add(lamp);
  const flash = new THREE.PointLight(p.lightC, 0, w * 8, 1.4); flash.position.set(0, -hc * .6, w * 1.5); here.add(flash);
  const SAND = [.27, .17, .09], SAND_HI = [.62, .44, .25], mix = (a, b, q) => a.map((v, i) => v + (b[i] - v) * q);

  return {
    rim: p.l(1.3),
    dust: [[.34, .24, .14], p.l(2.2)],
    lights: [0x948a80, 0xfff0da],
    quakes: [[520, 2, 160], [760, 2, 160]],
    paint(t, time) {
      const k = io(seg(t, 0, 200)) * (1 - io(seg(t, 1560, 1795))), burst = bump(t, SLAM - 10, SLAM + 400);
      ground.u.k.value = k; ground.u.grow.value = out(seg(t, 0, 420)) * 1.12; ground.u.burst.value = burst; ground.u.time.value = time; ground.m.visible = k > .004;
      for (const q of weapons) {                                                 // 空から降って突き立ち、震えて止まる → 土にもぐる
        const fall = inn(seg(t, q.at - 170, q.at)), since = t - q.at, hit = t > SLAM ? Math.exp(-(t - SLAM) / 90) * Math.sin((t - SLAM) / 21 + q.i) : 0;
        const shiver = since > 0 ? Math.exp(-since / 90) * Math.sin(since / 16) : 0, sink = io(seg(t, 1470 + q.i * 7, 1720 + q.i * 4));
        q.holder.visible = t > q.at - 170 && sink < .98;
        q.holder.position.set(q.x, q.y, -q.s * .1 + (1 - fall) * w * 2.4 - sink * q.s * 1.5 + Math.max(0, hit) * w * .07);
        q.holder.rotation.set(q.lx + shiver * .08 + hit * .05, q.ly + shiver * .15 + hit * .07, 0);
      }
      for (const f of flags) f.wave(time, f.i);
      for (let i = 0; i < NS; i++) {
        let x, y, s, born;
        if (i < 46) { const a = H(i + 3) * 6.283, r = .45 + H(i + 4) * .55; x = Math.cos(a) * r * w * 1.85; y = Math.sin(a) * r * hc * 1.35; s = w * (.03 + H(i + 5) ** 3 * .14); born = 60 + r * 240; }
        else { const q = weapons[(i - 46) >> 2], a = (i % 4) * 1.57 + H(i) * 1.2; x = q.x + Math.cos(a) * w * .085; y = q.y + Math.sin(a) * w * .065; s = w * (.035 + H(i + 6) * .045); born = q.at - 20; }
        const v = out(seg(t, born, born + 130)) * (1 - io(seg(t, 1540, 1780)));
        dummy.position.set(x, y, s * .2); dummy.rotation.set(H(i + 7) * 6, H(i + 8) * 6, H(i + 9) * 6); dummy.scale.set(s * v, s * v * .85, s * v * .55); dummy.updateMatrix(); stones.setMatrixAt(i, dummy.matrix);
      }
      stones.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < NC; i++) {                                             // 突き立つたびに跳ねる土くれ
        const q0 = weapons[i % weapons.length], q = seg(t, q0.at, q0.at + 260 + H(i + 31) * 220), a = H(i + 32) * 6.283, r = (.06 + out(q) * (.16 + H(i + 33) * .4)) * w;
        dummy.position.set(q0.x + Math.cos(a) * r, q0.y + Math.sin(a) * r * .7, w * (q * (1 + H(i + 34) * .8) - q * q * (1.1 + H(i + 34) * .8)));
        dummy.rotation.set(q * 7 + i, q * 5 + i * 2, i); dummy.scale.setScalar(q > 0 && q < 1 ? w * (.018 + H(i + 35) ** 2 * .055) * (1 - q * .4) : 0); dummy.updateMatrix(); clods.setMatrixAt(i, dummy.matrix);
      }
      clods.instanceMatrix.needsUpdate = true;
      for (let n = 0; n < dust.n; n++) {
        const kind = n % 4;
        if (kind < 2) {                                                          // 荒野を吹き抜ける砂ぼこり
          const born = H(n + 500) * 1150, q = seg(t, born, born + 520 + H(n + 501) * 300); if (q <= 0 || q >= 1) { dust.off(n); continue; }
          const x = lerp(-1.9, 1.5, H(n + 502) * .35 + q * .65) * w, y = (H(n + 503) - .5) * hc * 2.2;
          dust.put(n, x, y + Math.sin(q * 4 + n) * w * .12, .04 + H(n + 504) ** 2 * w * .35, w * (.55 + H(n + 505) * .7), Math.sin(q * Math.PI) * .24 * k, q * .7, SAND, mix(SAND_HI, p.l(.8), .22), (H(n + 506) - .5) * .7);
        } else if (kind === 2) {                                                 // 突き立った所の土煙
          const q0 = weapons[(n * 5) % weapons.length], q = seg(t, q0.at - 10, q0.at + 330); if (q <= 0 || q >= 1) { dust.off(n); continue; }
          dust.put(n, q0.x + (H(n + 7) - .5) * w * .3, q0.y + (H(n + 8) - .5) * w * .2, .05 + out(q) * w * .2, w * (.25 + out(q) * .45), (1 - q) * .45, q, SAND, SAND_HI, H(n + 9) * 6);
        } else {                                                                 // 着地で外へ走る砂の波
          const born = SLAM + H(n + 510) * 60, q = seg(t, born, born + 380 + H(n + 511) * 160); if (q <= 0 || q >= 1) { dust.off(n); continue; }
          const a = H(n + 512) * 6.283, r = .5 + out(q) * (.8 + H(n + 513) * .6);
          dust.put(n, Math.cos(a) * r * w * 1.15, Math.sin(a) * r * hc * .9, .05 + out(q) * w * .25 * H(n + 514), w * (.35 + q * .45), (1 - q) * .3, q * .8, mix(SAND, p.d(.6), .45), mix(SAND_HI, p.m(.9), .4), a);
        }
      }
      lamp.intensity = w * w * (3 * k + 7 * burst);
      flash.intensity = 3 * w * w * burst;
    },
    motes(t, motes) {
      const k = seg(t, 160, 420) * (1 - seg(t, 1500, 1760));
      for (let n = 0; n < (LIGHT ? 30 : 56); n++) {                              // ひびから昇る属性の粒
        const born = 180 + H(n + 60) * 1150, q = seg(t, born, born + 460 + H(n + 61) * 280); if (q <= 0 || q >= 1) continue;
        const a = H(n + 62) * 6.283, r = .4 + H(n + 63) * .6;
        motes.put(Math.cos(a) * r * w * 1.5, Math.sin(a) * r * hc * 1.1, out(q) * w * (.3 + H(n + 64) * .8), w * (.016 + H(n + 65) * .03), n % 2 ? p.l(2.4) : p.m(3), Math.sin(q * Math.PI) * k);
      }
      for (const Q of weapons) { const q = seg(t, Q.at, Q.at + 240); if (q <= 0 || q >= 1) continue;   // 刺さる火花
        for (let n = 0; n < (LIGHT ? 5 : 9); n++) { const a = H(Q.i * 20 + n) * 6.283, v = w * (.1 + H(Q.i * 20 + n + 1) * .35) * out(q);
          motes.put(Q.x + Math.cos(a) * v, Q.y + Math.sin(a) * v * .7, w * (q * (.8 + H(n + Q.i) * .6) - q * q) + .03, w * .024, n % 3 ? p.l(3) : p.m(3.2), 1 - q); } }
      { const q = seg(t, SLAM, SLAM + 430); if (q > 0 && q < 1) for (let n = 0; n < (LIGHT ? 36 : 70); n++) {   // 着地：足元から外へ弾ける光
        const a = H(n + 700) * 6.283, v = w * (.2 + H(n + 701) * 1.1) * out(q);
        motes.put(Math.cos(a) * (v * 1.1 + w * .45), Math.sin(a) * (v + hc * .45), w * (.04 + Math.sin(q * Math.PI) * H(n + 702) * .6), w * (.02 + H(n + 703) * .035), n % 4 ? p.l(2.4) : p.m(3), 1 - q); } }
    },
  };
}

export const RACE = { warrior: { label: '戦士族', theme: battlefield } };

export function build(ctx) {
  const race = RACE[ctx.race] || RACE.warrior, p = palette(ctx.attr);
  return tribeBuild({ ...ctx, kind: 'race', dur: 1800, small: true, theme: e => race.theme(e, p) });
}
