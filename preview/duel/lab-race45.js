// 種族ごとのレベル5以上の召喚の演出。属性は色だけを引数で変える。12-15 演出。まず 'warrior'＝戦士族。
// build({ host, race, attr, entry, cards })：札の動き・暗転・揺れは lab-tribe45.js の build() をそのまま使い、置き場の周りの物（theme）だけをここで作る。約1.8秒。音はまだ
// 大きさはリビングデッドの呼び声くらい（先輩 12-15）：召喚した札の置き場とその周りだけ。背景・舞台は出さない。卓は26度のまま
import { build as tribeBuild, kit } from './lab-tribe45.js?v=20270127000000';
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
   大きさの目安（w＝場の札の幅）：荒野も武器も置き場の中心から横±1.35w以内、高さは札より少し高いくらい（リビングデッドのお墓より小さく） */

/* 乾いた土：ふちがちぎれた荒れ地。ひびの奥だけが属性の色に光る（土の色は変えない） */
function wasteland(parent, w, hc, p) {
  const u = { k: { value: 0 }, grow: { value: 0 }, burst: { value: 0 }, time: { value: 0 }, c1: { value: new THREE.Vector3(...p.m(1.15)) }, c2: { value: new THREE.Vector3(...p.l(1.05)) } };
  const m = plane(w * 3.5, w * 2.8, u, 'varying vec2 q; void main(){ q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    `varying vec2 q; uniform float k, grow, burst, time; uniform vec3 c1, c2; ${NOISE}
      vec2 cell(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 8., b = 8.;                     // ひび割れの目（いちばん近い境目）
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), o = g + vec2(h2(i + g), h2(i + g + 17.3)) * .85 - f; float d = dot(o, o); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
        return vec2(sqrt(b) - sqrt(a), a); }
      void main(){ vec2 p = q / ${w.toFixed(4)}; float r = length(vec2(p.x / 1.28, p.y / .92));
        float edge = r + (fb(p * 2.3) - .5) * .4 + (fb(p * 7.) - .5) * .18, on = step(edge, grow * .96); if (on < .5) discard;
        vec2 wp = p + (vec2(fb(p * 3.1), fb(p * 3.1 + 9.)) - .5) * .3, c = cell(wp * 2.7);
        float grain = fb(p * 9.), big = fb(p * 2.);
        vec3 soil = mix(vec3(.065, .036, .018), vec3(.22, .135, .062), big) * (.75 + .5 * grain) + (h2(floor(p * 90.)) - .5) * .07;
        soil *= .82 + .3 * smoothstep(.02, .2, c.x);                                              // 目の中ほどは盛り上がって明るい
        float lip = smoothstep(.035, .075, c.x) * (1. - smoothstep(.075, .13, c.x)); soil += vec3(.06, .045, .025) * lip;
        float crack = 1. - smoothstep(.015, .075 + burst * .015, c.x);
        vec3 glow = mix(c1, c2, burst * .3) * (.5 + burst * .35 + .12 * sin(time * 9. + p.x * 4. + p.y * 5.));
        float under = smoothstep(.45, 1.1, r * 1.5);                                                // 札の下は控えめに
        vec3 col = mix(soil, mix(vec3(.03, .02, .015), glow, .45 + .5 * under), crack);
        col += c1 * burst * .07 * (1. - r);
        col = mix(col, c1, smoothstep(.84, 1.02, edge) * (.6 + .25 * fb(p * 3. + vec2(time * .7, -time * .5))));   // 土のふちを属性の色がなめる
        gl_FragColor = vec4(min(col, vec3(1.)), k); }`);
  m.position.z = .062; m.renderOrder = -2; parent.add(m);   // 低すぎると盤の面に隠れる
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

/* 武器の長さ（刃の光を重ねる高さ） */
const KINDS_LEN = { sword: 1.15, old: 1.15, spear: 1.75, great: 1.65, axe: 1.3, halberd: 1.85, maul: 1.38, broken: .58, arrow: .86 };

/* 刃をつつむ属性の色の光：武器に沿った細い面が、ゆらぎながら立ちのぼる（白くならないよう、足し算ではなく色を重ねる） */
function glowSheath(parent, U, len, p, seed) {
  const u = { k: { value: 0 }, time: { value: 0 }, seed: { value: seed * 3.7 }, c0: { value: new THREE.Vector3(...p.m(1.2)) }, c1: { value: new THREE.Vector3(...p.l(1)) } };
  const geo = new THREE.PlaneGeometry(U * .5, U * len * 1.14).translate(0, U * len * .5, 0).rotateX(Math.PI / 2);
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 v; uniform float k, time, seed; uniform vec3 c0, c1; ${NOISE}
      void main(){ float n = fb(vec2(v.x * 3.5 + seed, v.y * 5. - time * 4.2)), x = abs(v.x - .5 + (n - .5) * .34) * 2.;
        float al = (1. - smoothstep(.1, .95, x)) * smoothstep(0., .1, v.y) * (1. - smoothstep(.62, 1., v.y)) * (.45 + n) * k; if (al < .012) discard;
        gl_FragColor = vec4(mix(c0, c1, (1. - smoothstep(0., .35, x)) * .55), min(.82, al)); }` }));
  m.renderOrder = 2.2; m.userData.glow = u; parent.add(m);
}

/* 札と置き場の周りに立つオーラ：ちぎれた炎のような光を、だ円に沿ってばらばらの高さで立てる */
function auraWisps(parent, w, hc, p, n) {
  return Array.from({ length: n }, (_, i) => {
    const u = { k: { value: 0 }, time: { value: 0 }, seed: { value: H(i + 300) * 30 }, c0: { value: new THREE.Vector3(...p.m(1.15)) }, c1: { value: new THREE.Vector3(...p.l(1)) } };
    const a = i / n * Math.PI * 2 + H(i + 301) * .35, h = w * (.36 + H(i + 302) * .4);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w * (.42 + H(i + 303) * .3), h, 3, 8).translate(0, h / 2, 0).rotateX(Math.PI / 2), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `varying vec2 v; uniform float time, seed; void main(){ v = uv; vec3 q = position; q.x += sin(uv.y * 5. - time * 7. + seed) * uv.y * ${(w * .1).toFixed(4)}; gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.); }`,
      fragmentShader: `varying vec2 v; uniform float k, time, seed; uniform vec3 c0, c1; ${NOISE}
        void main(){ float n = fb(vec2(v.x * 3.2 + seed, v.y * 2.8 - time * 2.6)), x = abs(v.x - .5 + (n - .5) * .45) * 2.;
          float s = 1. - x / max(.1, 1. - v.y * .75) + (n - .55) * 1.4 - v.y * .5, al = smoothstep(0., .45, s) * smoothstep(0., .12, v.y) * k; if (al < .012) discard;
          gl_FragColor = vec4(mix(c0, c1, smoothstep(.55, 1., s) * .6), al * .8); }` }));
    m.position.set(Math.cos(a) * w * .84, Math.sin(a) * w * .66 - w * .04, 0); m.renderOrder = Math.sin(a) > 0 ? 1.6 : 2.4; parent.add(m);
    return { m, u, i, front: Math.sin(a) < -.5 };
  });
}

/* 突き立つ武器の並び：x・y は置き場の中心から（札の幅＝1）。大きさ（札の幅＝1）・横の傾き・奥への傾き・刺さる時刻。札の左右と奥に寄せて、全体はリビングデッドのお墓より小さく */
const PLAN = [
  ['great', -.04, .56, .62, -.08, -.6, 300], ['spear', -.62, .5, .56, -.34, -.55, 390], ['spear', .62, .52, .58, .3, -.55, 460, true], ['halberd', .32, .62, .48, .12, -.6, 560], ['axe', -.34, .62, .54, -.16, -.6, 640],
  ['axe', .84, .16, .64, .46, -.6, 520, false, true], ['sword', -.8, .14, .76, -.3, -.68, 430], ['old', 1.08, -.1, .62, .44, -.62, 700], ['maul', -1.1, -.06, .6, -.46, -.55, 760],
  ['old', -.96, .32, .56, -.3, -.62, 610], ['sword', .78, -.34, .68, .2, -.68, 800], ['sword', -.76, -.36, .62, -.2, -.66, 690], ['broken', -1.04, -.46, .66, -.5, -.5, 660], ['broken', 1.06, -.42, .62, .55, -.45, 850],
  ['sword', -.4, -.7, .42, .24, -.5, 730], ['broken', .24, -.72, .5, -.3, -.45, 880], ['old', .58, -.68, .42, -.3, -.5, 790],
  ['arrow', -1.2, .2, .62, -.3, -.6, 830], ['arrow', -.98, .52, .56, -.14, -.66, 900], ['arrow', 1.16, .3, .62, .34, -.55, 870], ['arrow', -.14, -.76, .46, -.4, -.4, 940], ['arrow', .98, .5, .56, .26, -.5, 960],
];

function battlefield({ here, U, SLAM, deg }, p) {
  const w = U * .74, hc = w * 344 / 236;                                     // 場の札の幅と高さ
  mask(here, w * 8);
  const std = o => new THREE.MeshStandardMaterial(o);
  const M = {
    steel: std({ color: 0xcfd3dc, metalness: .93, roughness: .27, envMapIntensity: 2, emissive: p.mainC, emissiveIntensity: .5 }),
    iron: std({ color: 0x7c7a80, metalness: .85, roughness: .42, envMapIntensity: 1.6, emissive: p.mainC, emissiveIntensity: .3 }),
    rust: std({ map: rockTex('#8b6a55', 'rgba(190,100,50,.55)'), metalness: .6, roughness: .55, envMapIntensity: 1.3, emissive: p.mainC, emissiveIntensity: .24 }),
    brass: std({ color: 0xb8893e, metalness: .88, roughness: .34, envMapIntensity: 1.6, emissive: 0x160b00 }),
    wood: std({ map: rockTex('#76502f', 'rgba(200,150,100,.4)'), roughness: .72, metalness: .03 }),
    leather: std({ color: 0x4a2a1a, roughness: .66, metalness: .15 }),
    cloth: std({ color: p.mainC, roughness: .8, metalness: .02, side: THREE.DoubleSide, emissive: p.mainC, emissiveIntensity: .2 }),
    stone: std({ map: rockTex('#76604a', 'rgba(215,190,150,.5)'), roughness: .92, metalness: .02, flatShading: true }),
  };
  const ground = wasteland(here, w, hc, p);
  const flags = [];
  const aura = auraWisps(here, w, hc, p, LIGHT ? 14 : 20);
  const weapons = PLAN.map(([kind, x, y, s, ly, lx, at, flag, mirror], i) => {
    const holder = new THREE.Group(); here.add(holder);
    const sk = w * s * .93, g = KINDS[kind](holder, sk, M); glowSheath(holder, sk, KINDS_LEN[kind], p, i); g.scale.set(mirror ? -1.3 : 1.3, 1.3, 1);                     // 上から見ても形が分かる太さ
    if (flag) flags.push({ wave: pennant(g, sk, p.mainC), i });
    return { holder, x: x * w, y: y * w * .9, s: s * w * .93, ly, lx, at, i };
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
    weapons, M,
    rim: p.m(1.9),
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
      { const on = out(seg(t, 180, 620)) * (1 - io(seg(t, 1480, 1760)));
        for (const a of aura) { a.u.k.value = on * (a.front ? .3 : .6) * (.8 + .2 * Math.sin(time * 13 + a.i)) + burst * .25; a.u.time.value = time; a.m.scale.z = .35 + on * .65 + burst * .3; a.m.visible = a.u.k.value > .02; } }
      for (const q of weapons) for (const c of q.holder.children) { const g = c.userData.glow; if (g) { g.k.value = seg(t, q.at - 120, q.at + 60) * (1 - io(seg(t, 1470, 1700))) * (.75 + .25 * Math.sin(time * 11 + q.i)) + burst * .3; g.time.value = time; } }
      for (let i = 0; i < NS; i++) {
        let x, y, s, born;
        if (i < 46) { const a = H(i + 3) * 6.283, r = .72 + H(i + 4) * .38; x = Math.cos(a) * r * w * 1.15; y = Math.sin(a) * r * w * .8; s = w * (.03 + H(i + 5) ** 3 * .14); born = 60 + r * 240; }
        else { const q = weapons[(i - 46) >> 2], a = (i % 4) * 1.57 + H(i) * 1.2; x = q.x + Math.cos(a) * w * .085; y = q.y + Math.sin(a) * w * .065; s = w * (.035 + H(i + 6) * .045); born = q.at - 20; }
        const v = out(seg(t, born, born + 130)) * (1 - io(seg(t, 1540, 1780)));
        if (Math.abs(x) < w * .6 && Math.abs(y) < w * .82) s = 0;                  // 札にかぶる石は置かない
        dummy.position.set(x, y, .066 + s * .25); dummy.rotation.set(H(i + 7) * 6, H(i + 8) * 6, H(i + 9) * 6); dummy.scale.set(s * v, s * v * .85, s * v * .55); dummy.updateMatrix(); stones.setMatrixAt(i, dummy.matrix);
      }
      stones.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < NC; i++) {                                             // 突き立つたびに跳ねる土くれ
        const q0 = weapons[i % weapons.length], q = seg(t, q0.at, q0.at + 260 + H(i + 31) * 220), a = H(i + 32) * 6.283, r = (.06 + out(q) * (.16 + H(i + 33) * .4)) * w;
        dummy.position.set(q0.x + Math.cos(a) * r, q0.y + Math.sin(a) * r * .7, .066 + w * (q * (1 + H(i + 34) * .8) - q * q * (1.1 + H(i + 34) * .8)));
        dummy.rotation.set(q * 7 + i, q * 5 + i * 2, i); dummy.scale.setScalar(q > 0 && q < 1 ? w * (.018 + H(i + 35) ** 2 * .055) * (1 - q * .4) : 0); dummy.updateMatrix(); clods.setMatrixAt(i, dummy.matrix);
      }
      clods.instanceMatrix.needsUpdate = true;
      for (let n = 0; n < dust.n; n++) {
        const kind = n % 4;
        if (kind < 2) {                                                          // 荒野を吹き抜ける砂ぼこり
          const born = H(n + 500) * 1150, q = seg(t, born, born + 520 + H(n + 501) * 300); if (q <= 0 || q >= 1) { dust.off(n); continue; }
          const x = lerp(-1.9, 1.5, H(n + 502) * .35 + q * .65) * w, y = (H(n + 503) - .5) * hc * 2.2;
          const tint = kind === 1; dust.put(n, x * .55, (y + Math.sin(q * 4 + n) * w * .12) * .36, .04 + H(n + 504) ** 2 * w * .3, w * (.42 + H(n + 505) * .5), Math.sin(q * Math.PI) * (tint ? .34 : .12) * k, q * .7, tint ? p.d(.7) : SAND, tint ? p.m(1.15) : SAND_HI, (H(n + 506) - .5) * .7);
        } else if (kind === 2) {                                                 // 突き立った所の土煙
          const q0 = weapons[(n * 5) % weapons.length], q = seg(t, q0.at - 10, q0.at + 330); if (q <= 0 || q >= 1) { dust.off(n); continue; }
          dust.put(n, q0.x + (H(n + 7) - .5) * w * .3, q0.y + (H(n + 8) - .5) * w * .2, .05 + out(q) * w * .2, w * (.25 + out(q) * .45), (1 - q) * .34, q, mix(SAND, p.d(.8), .55), mix(SAND_HI, p.m(1.1), .55), H(n + 9) * 6);
        } else {                                                                 // 着地で外へ走る砂の波
          const born = SLAM + H(n + 510) * 60, q = seg(t, born, born + 380 + H(n + 511) * 160); if (q <= 0 || q >= 1) { dust.off(n); continue; }
          const a = H(n + 512) * 6.283, r = .4 + out(q) * (.3 + H(n + 513) * .2);
          dust.put(n, Math.cos(a) * r * w * 1.1, Math.sin(a) * r * hc * .9, .05 + out(q) * w * .25 * H(n + 514), w * (.35 + q * .45), (1 - q) * .3, q * .8, p.d(.8), p.m(1.15), a);
        }
      }
      lamp.intensity = w * w * (3 * k + 7 * burst);
      flash.intensity = 3 * w * w * burst;
    },
    motes(t, motes) {
      const k = seg(t, 160, 420) * (1 - seg(t, 1500, 1760));
      for (let n = 0; n < (LIGHT ? 56 : 100); n++) {                             // ひびから昇る属性の粒
        const born = 180 + H(n + 60) * 1150, q = seg(t, born, born + 460 + H(n + 61) * 280); if (q <= 0 || q >= 1) continue;
        const a = H(n + 62) * 6.283, r = .4 + H(n + 63) * .6;
        motes.put(Math.cos(a) * r * w * 1.1, Math.sin(a) * r * w * .7, out(q) * w * (.25 + H(n + 64) * .5), w * (.022 + H(n + 65) * .045), n % 4 ? p.m(2.6) : p.l(2), Math.sin(q * Math.PI) * k);
      }
      for (const Q of weapons) { const q = seg(t, Q.at, Q.at + 240); if (q <= 0 || q >= 1) continue;   // 刺さる火花
        for (let n = 0; n < (LIGHT ? 5 : 9); n++) { const a = H(Q.i * 20 + n) * 6.283, v = w * (.1 + H(Q.i * 20 + n + 1) * .35) * out(q);
          motes.put(Q.x + Math.cos(a) * v, Q.y + Math.sin(a) * v * .7, w * (q * (.8 + H(n + Q.i) * .6) - q * q) + .03, w * .024, n % 3 ? p.l(3) : p.m(3.2), 1 - q); } }
      { const q = seg(t, SLAM, SLAM + 430); if (q > 0 && q < 1) for (let n = 0; n < (LIGHT ? 36 : 70); n++) {   // 着地：足元から外へ弾ける光
        const a = H(n + 700) * 6.283, v = w * (.1 + H(n + 701) * .35) * out(q);
        motes.put(Math.cos(a) * (v + w * .45), Math.sin(a) * (v * .5 + hc * .36), w * (.04 + Math.sin(q * Math.PI) * H(n + 702) * .6), w * (.02 + H(n + 703) * .035), n % 4 ? p.l(2.4) : p.m(3), 1 - q); } }
    },
  };
}

/* 戦士族の重厚版：荒野に小さな武器が刺さる → 太い大剣・槍・戦斧が順に落ちて地面を割る → 暗転してためる → 衝撃波と一緒に札が飛び出し、置き場へ叩きつける（着地は1回）。
   土台の荒野と小さな武器は battlefield をそのまま使い、時間だけゆっくりにする。盾は使わない */
function warfield(ctx, p) {
  const base = battlefield(ctx, p), { here, U, SLAM, deg, center } = ctx, w = U * .74, TAU = Math.PI * 2, IGN = 1000, M = base.M;
  base.weapons.forEach((q, i) => { if (![3, 4, 6, 9, 10, 15].includes(i)) q.holder.scale.setScalar(0); });      // 小さな武器は少しだけ残す
  const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
  const dk = shadeMat0(VS), dim = new THREE.Mesh(new THREE.PlaneGeometry(w * 4.2, w * 3.8), dk); dim.position.z = .056; dim.renderOrder = -1.55; here.add(dim);

  /* 太い武器：奥に大剣、左に槍、右に戦斧 */
  const giants = [['great', 0, .86, 1.55, -.72, 0, 330], ['spear', -1.12, -.05, 1.3, -.26, -.46, 520], ['axe', 1.14, -.12, 1.55, -.26, .46, 720]].map(([kind, x, y, s, lx, ly, at], i) => {
    const holder = new THREE.Group(); here.add(holder);
    const sk = w * s, g = KINDS[kind](holder, sk, M); glowSheath(holder, sk, KINDS_LEN[kind], p, 30 + i); g.scale.set(1.55, 1.55, 1);
    return { holder, x: x * w, y: y * w, s: sk, lx, ly, at, i };
  });

  /* 武器が刺さった所から地面が割れる。割れ目の奥は属性の色 */
  const EW = w * 4, cu = { hit: { value: giants.map(g => new THREE.Vector3(g.x / w, g.y / w, 0)) }, glow: { value: new THREE.Vector3(...p.m(1.3)) }, ember: { value: 0 }, core: { value: 0 }, k: { value: 0 }, time: { value: 0 } };
  const cm = new THREE.Mesh(new THREE.PlaneGeometry(EW, EW), new THREE.ShaderMaterial({ uniforms: cu, transparent: true, depthWrite: false, vertexShader: VS,
    fragmentShader: `varying vec2 v; uniform vec3 hit[3]; uniform vec3 glow; uniform float ember, core, k, time; ${NOISE}
      float cracks(vec2 q){ float c = 0.;
        for (int i = 0; i < 3; i++) { vec2 s = q - hit[i].xy; float d = length(s), reach = hit[i].z; if (reach < .01 || d > reach) continue;
          float a = atan(s.y, s.x), ray = 1. - smoothstep(.02, .2 - d * .08, abs(sin(a * 3.5 + float(i) * 2.1 + fb(q * 2.6) * 3.6)));
          float net = 1. - smoothstep(0., .03, abs(fb(q * 2.4 + float(i) * 7.) - .5));
          c = max(c, max(ray * (1. - smoothstep(reach * .5, reach, d)), net * (1. - smoothstep(reach * .2, reach * .7, d)))); }
        return clamp(c, 0., 1.); }
      void main(){ vec2 q = (v - .5) * 4.; float r = length(q), c = cracks(q), lip = clamp(cracks(q + vec2(.03, -.03)) - c, 0., 1.);
        float spot = exp(-r * r * 4.) * core, al = max(max(c, lip * .7), min(1., spot)) * k; if (al < .01) discard;
        vec3 col = mix(vec3(.3, .26, .22), vec3(0.), c);
        col = mix(col, glow * (.45 + .8 * fb(q * 6. - time * 1.5)), c * ember * (1. - smoothstep(.4, 1.9, r)));
        col = mix(col, glow * 1.1 + vec3(.5) * exp(-r * r * 22.), min(1., spot));
        gl_FragColor = vec4(col, al); }` }));
  cm.position.z = .069; cm.renderOrder = -1.2; here.add(cm);

  /* 衝撃波：地面から立ち上がる輪の壁 */
  const su = { k: { value: 0 }, time: { value: 0 }, c0: { value: new THREE.Vector3(...p.m(1.2)) }, c1: { value: new THREE.Vector3(...p.l(1.2)) } };
  const wallGeo = new THREE.CylinderGeometry(1.14, 1, 1, 64, 1, true).rotateX(Math.PI / 2); wallGeo.translate(0, 0, .5);
  const wall = new THREE.Mesh(wallGeo, new THREE.ShaderMaterial({ uniforms: su, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: VS,
    fragmentShader: `varying vec2 v; uniform float k, time; uniform vec3 c0, c1; ${NOISE}
      void main(){ float a = v.x * 6.2832; float n = fb(vec2(cos(a), sin(a)) * 4. + vec2(0., v.y * 2. - time * 4.)), al = smoothstep(.3 + v.y * .35, .85, n) * (1. - v.y) * k * 1.7;
        if (al < .01) discard; gl_FragColor = vec4(mix(c0, c1, smoothstep(.6, .9, n)), min(1., al)); }` }));
  wall.position.z = .066; wall.renderOrder = 3.3; here.add(wall);

  /* 衝撃で飛ぶ岩 */
  const NR = LIGHT ? 26 : 40, debris = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), M.stone, NR), dummy = new THREE.Object3D(); debris.frustumCulled = false; here.add(debris);
  const dust = puffs(here, LIGHT ? 48 : 64, deg);
  const lamp = new THREE.PointLight(p.mainC, 0, w * 7, 1.4); lamp.position.set(0, -w * .2, w * .7); here.add(lamp);
  const SAND = [.16, .11, .07], SAND_HI = [.55, .4, .25];
  const slow = t => t < 1150 ? t : t < 2150 ? 1150 + (t - 1150) * .32 : 1470 + (t - 2150) * 1.12;           // ため：時が止まったように

  return {
    rim: p.m(2.2),
    dust: [[.34, .24, .14], p.l(2.2)],
    lights: [0x6c6660, 0xfff0da],
    quakes: [[330, 4, 260], [520, 3.8, 240], [720, 4.6, 280], [IGN, 5, 380], [SLAM, 4, 280]],
    paint(t, time) {
      base.paint(slow(t), time);
      const gone = io(seg(t, 2150, 2440)), burst = bump(t, IGN - 10, IGN + 400), hush = seg(t, 790, 900) * (1 - seg(t, IGN - 15, IGN + 30)), boom = bump(t, SLAM - 10, SLAM + 380), ign = seg(t, IGN, IGN + 120);
      dk.uniforms.k.value = (.62 * seg(t, 150, 450) + .25 * hush) * (1 - io(seg(t, 1950, 2400)));
      giants.forEach((g, i) => {
        const fall = inn(seg(t, g.at - 170, g.at)), since = t - g.at, shiver = since > 0 ? Math.exp(-since / 110) * Math.sin(since / 17) : 0, sink = inn(seg(t, 2140 + i * 40, 2420 + i * 10));
        const jolt = bump(t, IGN, IGN + 220) + bump(t, SLAM, SLAM + 200);
        g.holder.visible = t > g.at - 170 && sink < .98;
        g.holder.position.set(g.x, g.y, (i === 0 ? g.s * .12 : -g.s * .04) + (1 - fall) * w * 3.2 - sink * g.s * 1.7 + jolt * w * .07);
        g.holder.rotation.set(g.lx + shiver * .09, g.ly + shiver * .14 + jolt * .05 * (i - 1), 0);
        cu.hit.value[i].z = out(seg(t, g.at, g.at + 150)) * 1.25 + out(ign) * .55;
        for (const c of g.holder.children) { const u = c.userData.glow; if (u) { u.k.value = seg(t, g.at - 80, g.at + 80) * (1 - hush * .7) * (1 - io(seg(t, 2050, 2300))) * (.8 + .2 * Math.sin(time * 11 + i)) + burst * .5 + boom * .4; u.time.value = time; } }
      });
      cu.k.value = 1 - gone; cu.time.value = time; cm.visible = cu.k.value > .01 && t > 300;
      cu.ember.value = seg(t, 330, 500) * (.45 - hush * .25) + ign * .75 * (1 - seg(t, 1900, 2250)) + boom * .4;
      cu.core.value = (.35 * hush + bump(t, IGN - 20, IGN + 420) * .9 + .25 * ign * (1 - seg(t, 1500, 1900)) + boom * .5) * (1 - gone);
      const q = seg(t, IGN, IGN + 520), q2 = seg(t, SLAM, SLAM + 420), on = q > 0 && q < 1, on2 = q2 > 0 && q2 < 1;
      wall.visible = on || on2; const R = on ? lerp(.25, 1.75, out(q)) : lerp(.5, 1.5, out(q2));
      wall.scale.set(w * R, w * R * .85, w * (on ? .75 - q * .4 : .35 - q2 * .2)); su.k.value = on ? (1 - q * q) : (1 - q2) * .8; su.time.value = time;
      for (let i = 0; i < NR; i++) {
        const born = IGN + H(i + 900) * 60, v = seg(t, born, born + 520 + H(i + 901) * 300), a = H(i + 902) * TAU, r = (.35 + out(v) * (.6 + H(i + 903) * .8)) * w;
        const s = v > 0 && v < 1 ? w * (.035 + H(i + 904) * .07) * (1 - v * v) : 0;
        dummy.position.set(Math.cos(a) * r, Math.sin(a) * r * .8, .08 + Math.sin(v * Math.PI) * w * (.25 + H(i + 905) * .8)); dummy.rotation.set(v * 8 + i, v * 6, i); dummy.scale.setScalar(s); dummy.updateMatrix(); debris.setMatrixAt(i, dummy.matrix);
      }
      debris.instanceMatrix.needsUpdate = true;
      let n = 0;
      const PN = LIGHT ? 7 : 10;
      for (const g of giants) for (let k = 0; k < PN; k++, n++) {                        // 太い武器が刺さる土煙
        const v = seg(t, g.at, g.at + 500); if (v <= 0 || v >= 1) { dust.off(n); continue; }
        const a = k / PN * TAU + g.i, d = w * (.12 + out(v) * .65);
        dust.put(n, g.x + Math.cos(a) * d, g.y + Math.sin(a) * d * .75, .08 + v * w * .2, w * (.25 + H(n + 910) * .28) * (.6 + v), (1 - v) * .8, v * .8, SAND, SAND_HI, a);
      }
      for (let k = 0; n < dust.n; n++, k++) {                                            // 衝撃波の砂煙（属性の色まじり）
        const born = (k % 3 === 2 ? SLAM : IGN) + H(k + 920) * 80, v = seg(t, born, born + 560); if (v <= 0 || v >= 1) { dust.off(n); continue; }
        const a = H(k + 921) * TAU, r = (.3 + out(v) * 1.35) * w;
        dust.put(n, Math.cos(a) * r, Math.sin(a) * r * .82, .08 + v * w * .2, w * (.32 + H(k + 922) * .36), Math.sin(v * Math.PI) * .62 * (1 - gone), v * .8, k % 2 ? p.d(.8) : SAND, k % 2 ? p.m(1.3) : SAND_HI, a);
      }
      lamp.intensity = w * w * (.8 * hush + 3 * burst + 1.2 * ign * (1 - seg(t, 1900, 2200)) + 1.5 * boom);
    },
    motes(t, motes) {
      base.motes(slow(t), motes);
      for (let n = 0; n < (LIGHT ? 16 : 26); n++) {                                      // ため：光が中心へ集まる
        const born = 790 + H(n + 940) * 90, v = seg(t, born, IGN); if (v <= 0 || v >= 1) continue;
        const a = H(n + 941) * TAU + v * 1.4, r = (1.5 - H(n + 942) * .4) * (1 - inn(v)) * w;
        motes.put(Math.cos(a) * r, Math.sin(a) * r * .8, .15 + Math.sin(v * Math.PI) * w * .2, w * (.032 + H(n + 943) * .025), n % 3 ? p.m(3) : p.l(2.6), Math.min(1, v * 3));
      }
      for (let n = 0; n < (LIGHT ? 30 : 50); n++) {                                      // 解放：太い火花
        const born = IGN + H(n + 950) * 70, v = seg(t, born, born + 450 + H(n + 951) * 350); if (v <= 0 || v >= 1) continue;
        const a = H(n + 952) * TAU, r = (.3 + out(v) * (.7 + H(n + 953) * .7)) * w;
        motes.put(Math.cos(a) * r, Math.sin(a) * r * .8, .1 + Math.sin(v * Math.PI) * w * H(n + 954), w * (.03 + H(n + 955) * .035), n % 3 ? p.m(3) : p.l(2.6), 1 - v * v);
      }
    },
    /* 札：衝撃波と一緒に地面から飛び出し、置き場へ叩きつける（着地はこの1回） */
    card(t, { card, shadeU, sB, entry }) {
      card.g.visible = t >= IGN;
      if (t >= SLAM) return;
      const g = out(seg(t, IGN, IGN + 380)), fall = inn(seg(t, SLAM - 140, SLAM)), float = Math.sin(t / 130) * w * .025 * g;
      card.g.position.set(center.x, center.y + U * .08 * g * (1 - fall), lerp(.08 + g * U * .72 + float, center.z, fall));
      card.g.scale.setScalar(sB * lerp(lerp(.45, 1.12, g), 1, fall));
      card.g.rotation.set(deg * g * (1 - fall), entry === 'advance' ? Math.PI * 2 * io(seg(t, IGN + 60, IGN + 540)) : 0, 0);
      card.u.rim.value = bump(t, IGN - 100, SLAM + 100); card.u.sheen.value = lerp(-.2, 1.2, seg(t, IGN + 250, IGN + 560)); card.u.shine.value = bump(t, IGN + 250, IGN + 560) * .4;
      shadeU.k.value = .45 * fall;
    },
  };
}

/* ---------- 魔法使い族：幾重もの魔法陣から札が生える ----------
   置き場に、何重もの輪・文字・星形の線が順に描かれて回る。陣の中から札が立ったまませり上がって生え、最後に倒れて置き場へ収まる（着地は1回）。
   大きさ：陣は横 約2.4w・画面の縦 約1.8w（w＝場の札の幅。リビングデッドのお墓＝横3.4w以上・縦1.9w より小さく） */

/* 架空の文字（線・弧・点の組み合わせ） */
function glyph(x, s, seed) {
  const g = i => [(Math.floor(H(seed * 7.3 + i) * 3) - 1) * s * .34, (Math.floor(H(seed * 3.1 + i * 5) * 4) - 1.5) * s * .3];
  x.beginPath(); for (let i = 0; i < 3; i++) { const a = g(i * 2 + 1), b = g(i * 2 + 2); x.moveTo(...a); x.lineTo(...b); }
  if (H(seed + 40) > .45) { const c = g(9); x.moveTo(c[0] + s * .2, c[1]); x.arc(c[0], c[1], s * .2, 0, Math.PI * (1 + H(seed + 41))); }
  x.stroke();
  if (H(seed + 42) > .6) { const d = g(11); x.beginPath(); x.arc(d[0], d[1], s * .07, 0, 6.3); x.fill(); }
}
/* 魔法陣の絵（4枚を重ねて、別々の速さで回す）。白い線で描き、色は描く時に属性で付ける */
const SIZE = LIGHT ? 768 : 1280;
function sigil(layer) {
  const c = document.createElement('canvas'); c.width = c.height = SIZE;
  const x = c.getContext('2d'), R = SIZE / 2.1, TAU = Math.PI * 2;
  x.translate(SIZE / 2, SIZE / 2); x.strokeStyle = x.fillStyle = '#fff'; x.lineCap = x.lineJoin = 'round'; x.shadowColor = '#fff'; x.shadowBlur = SIZE / 220;
  const ring = (r, w, dash) => { x.lineWidth = w * R * 1.7; x.setLineDash(dash ? dash.map(v => v * R) : []); x.beginPath(); x.arc(0, 0, r * R, 0, TAU); x.stroke(); x.setLineDash([]); };
  const at = (a, r) => [Math.cos(a) * r * R, Math.sin(a) * r * R];
  const star = (n, step, r, w, turn = 0) => { x.lineWidth = w * R * 1.7; x.beginPath(); for (let i = 0; i < n; i++) { x.moveTo(...at(turn + i / n * TAU, r)); x.lineTo(...at(turn + (i + step) / n * TAU, r)); } x.stroke(); };
  const runes = (n, r, s, seed) => { for (let i = 0; i < n; i++) { const a = i / n * TAU; x.save(); x.translate(...at(a, r)); x.rotate(a + Math.PI / 2); x.lineWidth = s * R * .18; glyph(x, s * R, seed + i); x.restore(); } };
  if (layer === 0) {                                   // いちばん外：二重の輪・目盛り・文字の帯
    ring(.99, .016); ring(.955, .006); ring(.845, .007); ring(.82, .004, [.02, .016]);
    for (let i = 0; i < 120; i++) { const a = i / 120 * TAU; x.lineWidth = R * (i % 5 ? .008 : .016); x.beginPath(); x.moveTo(...at(a, .955)); x.lineTo(...at(a, i % 5 ? .975 : .988)); x.stroke(); }
    runes(34, .9, .08, 3);
    for (let i = 0; i < 4; i++) { const [px, py] = at(i / 4 * TAU + .4, .9); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(px, py, R * .075, 0, TAU); x.fill(); x.globalCompositeOperation = 'source-over'; x.lineWidth = R * .008; x.beginPath(); x.arc(px, py, R * .068, 0, TAU); x.stroke(); x.beginPath(); x.arc(px, py, R * .045, 0, TAU); x.stroke(); x.save(); x.translate(px, py); x.lineWidth = R * .008; glyph(x, R * .07, 90 + i); x.restore(); }
  } else if (layer === 1) {                            // 星形：二つの六芒星と、頂点の小さな陣
    ring(.8, .008); star(6, 2, .8, .009); star(6, 2, .8, .006, TAU / 12); star(12, 5, .8, .0025);
    for (let i = 0; i < 6; i++) { const [px, py] = at(i / 6 * TAU, .7); x.save(); x.translate(px, py); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(0, 0, R * .1, 0, TAU); x.fill(); x.globalCompositeOperation = 'source-over';
      for (const [r, w] of [[.098, .007], [.078, .003]]) { x.lineWidth = w * R; x.beginPath(); x.arc(0, 0, r * R, 0, TAU); x.stroke(); }
      x.lineWidth = R * .004; x.beginPath(); for (let k = 0; k < 5; k++) { const a = k * TAU * 2 / 5 + i; x[k ? 'lineTo' : 'moveTo'](Math.cos(a) * R * .078, Math.sin(a) * R * .078); } x.closePath(); x.stroke();
      x.lineWidth = R * .008; glyph(x, R * .06, 120 + i); x.restore(); }
  } else if (layer === 2) {                            // 中の文字の帯と八芒星
    ring(.565, .009); ring(.545, .003); ring(.455, .006); ring(.43, .003, [.008, .012]);
    runes(26, .505, .062, 57); star(8, 3, .43, .006); star(4, 1, .43, .004, TAU / 8);
    for (let i = 0; i < 16; i++) { x.beginPath(); x.arc(...at(i / 16 * TAU, .595), R * (i % 2 ? .008 : .015), 0, TAU); x.fill(); }
  } else {                                             // 中心
    ring(.3, .008); ring(.27, .003); ring(.13, .006); star(3, 1, .27, .006, -TAU / 4); star(3, 1, .27, .006, TAU / 4); runes(10, .2, .05, 200);
    for (let i = 0; i < 36; i++) { const a = i / 36 * TAU; x.lineWidth = R * .003; x.beginPath(); x.moveTo(...at(a, .3)); x.lineTo(...at(a, i % 3 ? .34 : .37)); x.stroke(); }
  }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}
let SIGILS = null;
const runeStrip = (() => { let t = null; return () => { if (t) return t; const c = document.createElement('canvas'); c.width = 1024; c.height = 96; const x = c.getContext('2d'); x.strokeStyle = x.fillStyle = '#fff'; x.lineCap = 'round'; x.shadowColor = '#fff'; x.shadowBlur = 8;
  x.lineWidth = 3; for (const y of [8, 88]) { x.beginPath(); x.moveTo(0, y); x.lineTo(1024, y); x.stroke(); }
  for (let i = 0; i < 16; i++) { x.save(); x.translate(32 + i * 64, 48); x.lineWidth = 5; glyph(x, 50, 300 + i); x.restore(); }
  t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; return t; }; })();

/* 1枚の陣：角度の順に一筆で描かれ、描き先が明るく走る */
function disc(parent, tex, p, size, order) {
  const u = { map: { value: tex }, k: { value: 0 }, draw: { value: 0 }, flash: { value: 0 }, c0: { value: new THREE.Vector3(...p.m(1.25)) }, c1: { value: new THREE.Vector3(...p.l(.95)) } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 v; uniform sampler2D map; uniform float k, draw, flash; uniform vec3 c0, c1;
      float sq(float x){ return x * x; }
      void main(){ vec2 q = v - .5; float a = fract(atan(q.y, q.x) / 6.28318 + .25), d = draw * 1.08 - a; float shown = smoothstep(0., .03, d), head = exp(-sq(d / .05)) * (1. - step(1., draw));
        float l = clamp(pow(texture2D(map, v).a, 1.5) * 1.35, 0., 1.); float al = l * (shown + head * 1.5) * k; if (al < .008) discard;
        gl_FragColor = vec4(mix(c0, c1, clamp(head + flash * .5, 0., 1.)) * (1. + flash * .3), min(1., al)); }` }));
  m.renderOrder = order; parent.add(m);
  return { m, u };
}
/* 立つ帯・光の柱：上下のふちが消える筒 */
function tube(parent, r, h, p, tex, order) {
  const u = { map: { value: tex }, k: { value: 0 }, turn: { value: 0 }, c0: { value: new THREE.Vector3(...p.m(1.2)) }, c1: { value: new THREE.Vector3(...p.l(1.1)) } };
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 64, 1, true).translate(0, h / 2, 0).rotateX(Math.PI / 2), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: tex ? 'varying vec2 v; uniform sampler2D map; uniform float k, turn; uniform vec3 c0, c1; void main(){ float l = texture2D(map, vec2(v.x * 2. + turn, v.y)).a, al = l * k; if (al < .008) discard; gl_FragColor = vec4(mix(c0, c1, l * .5), al); }'
      : `varying vec2 v; uniform float k, turn; uniform vec3 c0, c1; ${NOISE} void main(){ float n = fb(vec2(v.x * 22., v.y * 2. - turn * 6.)), al = pow(1. - v.y, 1.6) * (.25 + .9 * smoothstep(.45, .85, n)) * k; if (al < .008) discard; gl_FragColor = vec4(mix(c0, c1, n * .4), al); }` }));
  m.renderOrder = order; parent.add(m);
  return { m, u };
}

function spellcircle({ here, U, SLAM, deg, center }, p) {
  const w = U * .74, hc = w * 344 / 236, RX = w * 1.2, RY = w * .98, TOP = .096, TAU = Math.PI * 2, { IGN, OFF } = RITE;
  mask(here, w * 8);                                                          // 陣より下にある札は見せない（生えてくる）
  SIGILS ||= [0, 1, 2, 3].map(sigil);
  const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
  const dk = shadeMat0(VS), dim = new THREE.Mesh(new THREE.PlaneGeometry(w * 3.9, w * 3.6), dk); dim.position.z = .056; dim.renderOrder = -1.5; here.add(dim);

  /* 石の床：地面からせり上がる分厚い石の円盤。上の面に魔法陣が太く彫り込まれていて、合図で溝に光が一気に流れる */
  const stone = new THREE.MeshStandardMaterial({ map: rockTex('#55535a', 'rgba(225,222,235,.45)'), roughness: .82, metalness: .08, flatShading: true });
  const slab = new THREE.Group(); here.add(slab);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.07, 1, 40, 1, true).rotateX(Math.PI / 2), stone); drum.scale.set(RX, RY, w * .14); drum.position.z = TOP - w * .07; slab.add(drum);
  const fu = { m0: { value: SIGILS[0] }, m1: { value: SIGILS[1] }, m2: { value: SIGILS[2] }, m3: { value: SIGILS[3] }, carve: { value: 0 }, draw: { value: 0 }, flash: { value: 0 }, core: { value: 0 }, lit: { value: .5 }, time: { value: 0 }, c0: { value: new THREE.Vector3(...p.m(.55)) }, c1: { value: new THREE.Vector3(...p.m(1.15)) } };
  const top = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.ShaderMaterial({ uniforms: fu, vertexShader: VS,
    fragmentShader: `varying vec2 v; uniform sampler2D m0, m1, m2, m3; uniform float carve, draw, flash, core, lit, time; uniform vec3 c0, c1; ${NOISE}
      float sq(float x){ return x * x; }
      float lines(vec2 q){ vec2 t = q * .5 / 1.02 + .5; float e = .0042, a = 0.;
        for (int i = 0; i < 5; i++) { vec2 o = i == 0 ? vec2(0.) : i == 1 ? vec2(e, 0.) : i == 2 ? vec2(-e, 0.) : i == 3 ? vec2(0., e) : vec2(0., -e);      // 線を太らせる
          a = max(a, max(max(texture2D(m0, t + o).a, texture2D(m1, t + o).a * .85), max(texture2D(m2, t + o).a, texture2D(m3, t + o).a))); }
        return clamp(a * 1.5, 0., 1.); }
      float hgt(vec2 q){ return fb(q * 4.5) * .7 + fb(q * 15.) * .3; }
      void main(){ vec2 q = (v - .5) * 2.; float r = length(q), a = fract(atan(q.y, q.x) / 6.28318 + .25);
        float h0 = hgt(q); vec3 n = normalize(vec3(h0 - hgt(q + vec2(.04, 0.)), h0 - hgt(q + vec2(0., .04)), .12));
        float dif = max(dot(n, normalize(vec3(-.55, .6, .55))), 0.), inner = max(dot(n, normalize(vec3(-q, .4))), 0.);
        float g = (.015 + .24 * dif * dif * lit + .06 * smoothstep(.6, .85, fb(q * 12.))) * (.75 + .5 * fb(q * 2.3));
        vec3 col = vec3(g * .96, g * .95, g) + c0 * inner * inner * core * .35 / (1. + r * r * 3.);
        float show = step(a, carve), l = lines(q) * show, hi = clamp(lines(q + vec2(.012, -.012)) * show - l, 0., 1.), lo = clamp(lines(q - vec2(.012, -.012)) * show - l, 0., 1.);
        col = mix(col, vec3(.004), l); col += vec3(.3) * hi * lit; col = mix(col, vec3(0.), lo * .8);
        float on = step(r, draw * 1.25), front = exp(-sq((r - draw * 1.25) / .09)) * (1. - step(1., draw));
        float nz = fb(q * 9. + vec2(time * 1.2, -time * 1.7));
        col = mix(col, mix(c0, c1, smoothstep(.35, .75, nz)) + vec3(.45) * (front + flash * .2), l * on);
        col += c1 * front * .6;
        col += (c0 * exp(-r * r * 13.) * (.4 + .6 * nz) * .8 + vec3(.5) * exp(-r * r * 70.)) * core * (1. - l * on * .6);
        col += vec3(.16) * smoothstep(.93, .97, r) * (1. - smoothstep(.985, 1., r)) * lit;
        gl_FragColor = vec4(col, 1.); }` }));
  top.scale.set(RX, RY, 1); top.position.z = TOP; slab.add(top);

  /* 水晶の柱（3本）：石の根元ごと地面を割って突き上がる。奥に1本、手前の左右に2本 */
  const gem = new THREE.MeshStandardMaterial({ color: p.col(p.a.main, .75), emissive: p.col(p.a.main, .55), emissiveIntensity: .5, roughness: .12, metalness: .45, flatShading: true });
  const pillars = [[90, .23, 1.35, 650], [214, .18, .95, 330], [326, .18, .95, 480]].map(([ang, r0, h0, up], i) => {
    const a = ang * Math.PI / 180, r = w * r0, h = w * h0, g = new THREE.Group(); here.add(g);
    const add = (geo, mat, x, y, z, s = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.setScalar(s); g.add(m); return m; };
    add(new THREE.CylinderGeometry(r, r * 1.08, h * .72, 6).rotateX(Math.PI / 2), gem, 0, 0, h * .36);
    add(new THREE.ConeGeometry(r, h * .28, 6).rotateX(Math.PI / 2), gem, 0, 0, h * .86);
    add(new THREE.CylinderGeometry(r * 1.45, r * 1.75, w * .16, 7).rotateX(Math.PI / 2), stone, 0, 0, w * .08);
    for (let k = 0; k < 4; k++) { const b = k * 1.7 + i, m = add(new THREE.ConeGeometry(r * .42, h * (.24 + H(i * 9 + k) * .18), 5).rotateX(Math.PI / 2), k % 2 ? gem : stone, Math.cos(b) * r * 1.45, Math.sin(b) * r * 1.45, w * .15); m.rotation.set(-Math.sin(b) * .55, Math.cos(b) * .55, 0); }
    const x = Math.cos(a) * RX * .9, y = Math.sin(a) * RY * .9; g.rotation.set(-.16, x / RX * .16, 0, 'XYZ');
    return { g, x, y, h, r, up, i };
  });
  /* 水晶から中心へ走る太い光 */
  const bu = { k: { value: 0 }, time: { value: 0 }, c0: { value: new THREE.Vector3(...p.m(1.1)) } };
  const beamMat = new THREE.ShaderMaterial({ uniforms: bu, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: VS,
    fragmentShader: `varying vec2 v; uniform float k, time; uniform vec3 c0; ${NOISE} void main(){ float n = fb(vec2(v.y * 9. - time * 9., v.x * 7.)), al = k * (.3 + .9 * smoothstep(.35, .75, n)); if (al < .01) discard; gl_FragColor = vec4(c0 + vec3(.6) * smoothstep(.65, .9, n), min(1., al)); }` });
  const Y = new THREE.Vector3(0, 1, 0), beams = pillars.map(s => { const a = new THREE.Vector3(s.x, s.y, s.h * .86), b = new THREE.Vector3(0, 0, TOP), d = b.clone().sub(a), len = d.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(w * .035, w * .075, len, 12, 1, true), beamMat); m.quaternion.setFromUnitVectors(Y, d.normalize()); m.position.copy(a).lerp(b, .5); m.renderOrder = 3.2; here.add(m); return m; });

  /* 浮いて回る陣と、立つ文字の帯・中心の光の柱（点火で一気に立ち上がる） */
  const hover = [[0, .26, .86], [2, .52, 1.2]].map(([i, z, s]) => { const g = new THREE.Group(); g.scale.set(RX, RY, 1); here.add(g); const d = disc(g, SIGILS[i], p, 2.1 * s * .86, 3.2); return { ...d, z: z * w }; });
  const bandG = new THREE.Group(); bandG.scale.set(1, RY / RX, 1); here.add(bandG);
  const band = tube(bandG, RX * .84, w * .24, p, runeStrip(), 3.3), shaft = tube(bandG, RX * .42, w * 1.6, p, null, 3.1);

  const dust = puffs(here, LIGHT ? 44 : 60, deg);
  const lamp = new THREE.PointLight(p.mainC, 0, w * 5, 1.5); lamp.position.set(0, 0, w * .55); here.add(lamp);
  const key = new THREE.PointLight(0xffffff, 0, w * 8, 1.3); key.position.set(-w * 1.5, -w * .8, w * 1.6); here.add(key);
  const gray = v => [v, v, v], G1 = gray(.07), G2 = gray(.3), G3 = gray(.5);

  return {
    rim: p.m(2.2),
    dust: [p.d(.8), p.m(2.2)],
    lights: [0x626266, 0xf4f2ee],
    quakes: [[230, 3.6, 220], [330, 2.8, 180], [480, 2.8, 180], [650, 3.4, 220], [IGN, 4.5, 340], [SLAM, 4, 280]],
    paint(t, time) {
      const gone = io(seg(t, 2150, 2440)), ign = seg(t, IGN, IGN + 200), burst = bump(t, IGN - 10, IGN + 340), boom = bump(t, SLAM - 10, SLAM + 380), hush = seg(t, 690, 790) * (1 - seg(t, IGN - 15, IGN + 40));
      dk.uniforms.k.value = .86 * seg(t, 0, 300) * (1 - io(seg(t, 1950, 2400)));
      const rise = inn(seg(t, 40, 230)), sink = inn(seg(t, 2130, 2430));
      slab.position.z = -(1 - rise) * w * .22 - sink * w * .22 - bump(t, 230, 380) * w * .02; slab.visible = t > 40 && sink < .99;
      fu.carve.value = seg(t, 180, 690) * 1.02; fu.draw.value = t < IGN ? 0 : out(seg(t, IGN, IGN + 240)) * 1.02; fu.flash.value = burst * .6 + boom * .6; fu.time.value = time;
      fu.lit.value = 1 - hush * .85;
      fu.core.value = (.2 * hush + .45 * ign * (1 - seg(t, 1650, 2050)) + burst * .35 + boom * .3) * (1 - gone);
      pillars.forEach((s, i) => { const q = out(seg(t, s.up - 110, s.up)), over = bump(t, s.up - 20, s.up + 160) * .09, dn = inn(seg(t, 2080 + i * 40, 2360 + i * 40));
        s.g.visible = t > s.up - 110 && dn < .99; s.g.position.set(s.x, s.y, .056 - (1 - q + dn) * (s.h + w * .15) + over * w);
      });
      gem.emissiveIntensity = .22 * (1 - hush * .7) + 1.1 * ign * (1 - seg(t, 1800, 2150)) + burst * .8 + boom * .6;
      bu.k.value = ign * (1 - io(seg(t, 1250, 1600))); bu.time.value = time; beams.forEach(b => b.visible = bu.k.value > .01);
      hover.forEach((h, i) => { const on = out(seg(t, IGN + i * 60, IGN + 240 + i * 60)) * (1 - io(seg(t, 1620 + i * 40, 1900 + i * 40)));
        h.m.position.z = TOP + h.z * out(seg(t, IGN + i * 60, IGN + 330 + i * 60)) * (1 - inn(seg(t, 1620, SLAM)) * .85); h.u.draw.value = 1.01; h.u.k.value = on * (i ? .13 : .19); h.u.flash.value = 0; h.m.rotation.z = (i ? 1 : -1) * time * 2.3; h.m.visible = on > .01; });
      const up = out(seg(t, IGN, IGN + 220)) * (1 - io(seg(t, 1650, 1980)));
      band.m.position.z = TOP + w * .06 * up; band.m.scale.set(1 + burst * .08, 1 + burst * .08, Math.max(.01, up)); band.u.k.value = up * .4; band.u.turn.value = time * .45; band.m.visible = up > .01;
      shaft.m.position.z = TOP; shaft.m.scale.z = Math.max(.01, up * (.55 + burst * .6 + boom * .3)); shaft.u.k.value = up * (.08 + burst * .22 + boom * .15); shaft.u.turn.value = time; shaft.m.visible = shaft.u.k.value > .01;
      let n = 0;
      const PN = LIGHT ? 7 : 10;
      [[0, 0, 230, RX], ...pillars.map(s => [s.x, s.y, s.up - 60, s.r * 2])].forEach(([px, py, at, rad]) => { for (let k = 0; k < PN; k++, n++) {   // せり出す時の土ぼこり
        const q = seg(t, at, at + 460); if (q <= 0 || q >= 1) { dust.off(n); continue; }
        const a = k / PN * TAU + at, d = rad * (1 + out(q) * (rad > w ? .2 : 1.3));
        dust.put(n, px + Math.cos(a) * d, py + Math.sin(a) * d * (rad > w ? RY / RX : .8), TOP + q * w * .14, w * (.18 + H(n + 620) * .2) * (.6 + q), (1 - q) * .7, q * .8, G1, G3, a); } });
      for (let k = 0; n < dust.n; n++, k++) {                                        // 点火と着地で噴き出す属性色のもや
        const born = (k % 2 ? SLAM - 30 : IGN - 10) + H(k + 621) * 90, q = seg(t, born, born + 560); if (q <= 0 || q >= 1) { dust.off(n); continue; }
        const a = H(k + 622) * TAU + q * .7, r = .7 + out(q) * .55;
        dust.put(n, Math.cos(a) * RX * r, Math.sin(a) * RY * r, TOP + q * w * .28, w * (.3 + H(k + 624) * .3), Math.sin(q * Math.PI) * .6 * (1 - gone), q * .7, p.d(.9), p.m(1.4), a);
      }
      lamp.intensity = w * w * (.4 * hush + 1 * ign * (1 - seg(t, 1900, 2200)) + 1.3 * burst + 1 * boom) * (1 - gone);
      key.intensity = w * w * 3.4 * seg(t, 0, 200) * (1 - hush * .75) * (1 - gone);
    },
    motes(t, motes) {
      for (let n = 0; n < (LIGHT ? 18 : 30); n++) {                       // ため：光の粒が中心へ吸い込まれる
        const born = 620 + H(n + 840) * 130, q = seg(t, born, IGN); if (q <= 0 || q >= 1) continue;
        const a = H(n + 841) * TAU + q * 1.8, r = (1.25 - H(n + 842) * .3) * (1 - inn(q));
        motes.put(Math.cos(a) * RX * r, Math.sin(a) * RY * r, TOP + w * .08 + Math.sin(q * Math.PI) * w * .2, w * (.03 + H(n + 843) * .025), n % 3 ? p.m(3) : p.l(2.6), Math.min(1, q * 3));
      }
      for (let n = 0; n < (LIGHT ? 30 : 52); n++) {                       // 一気に：光が噴き上がる
        const born = (n % 3 === 2 ? SLAM : IGN) + H(n + 850) * 90, q = seg(t, born, born + 450 + H(n + 851) * 450); if (q <= 0 || q >= 1) continue;
        const a = H(n + 852) * TAU + q, r = .3 + H(n + 853) * .75 + out(q) * .25;
        motes.put(Math.cos(a) * RX * r, Math.sin(a) * RY * r, TOP + out(q) * w * (.4 + H(n + 854) * 1.1), w * (.028 + H(n + 855) * .038) * (1 - q * .5), n % 4 ? p.m(3) : p.l(2.6), 1 - q * q);
      }
    },
    /* 札：光った陣の中心から立ったまませり上がって生え、倒れて置き場へ（着地はこの1回） */
    card(t, { card, shadeU, sB, ch, entry }) {
      const tc = t - OFF;
      card.g.visible = tc >= 520;
      if (t >= SLAM) return;                                                    // 着地の後は共通の動き
      const g = io(seg(tc, 520, 1040)), fall = inn(seg(t, SLAM - 150, SLAM)), th = 1.0, base = -ch * .28;
      const along = (g - .5) * ch * 1.01 + bump(tc, 1000, 1130) * ch * .07, y = base + Math.cos(th) * along, z = TOP + Math.sin(th) * along;
      card.g.position.set(center.x, lerp(center.y + y, center.y, fall), lerp(z, center.z, fall));
      card.g.scale.setScalar(sB * (1 + .06 * bump(tc, 900, 1200)));
      card.g.rotation.set(lerp(th, 0, fall), entry === 'advance' ? Math.PI * 2 * io(seg(tc, 560, 1060)) : 0, 0);
      card.u.rim.value = 1 - seg(tc, 1000, 1200);
      shadeU.k.value = .45 * fall;
    },
  };
}

/* ---------- 悪魔族：悪魔の儀式 ----------
   ①太いろうそくが1本ずつ落ちてきて地面に突き刺さり、地面が割れる ②静まり返り、火の粉が中心へ吸い込まれる（ため）
   ③一気に印が燃え上がり、炎が立ち、中心の強い光の中から札がゆっくり浮かぶ ④置き場へ叩きつける（着地は1回）→ろうそくが地面に沈む。
   色：世界は白黒。印の火・炎・中心の光・札のオーラだけが属性の色。
   6素材：メイン背景＝焼け焦げて割れた地面／背景エフェクト＝黒い煙と土ぼこり／メインオブジェクト＝札／その横＝属性のオーラ／サブ＝ろうそく5本と鉄の受け皿・鉄の輪／メインエフェクト＝焼き付く儀式の印と中心の光
   大きさ：ろうそくと印は置き場の枠の中（横 約1.45w）。焦げ跡を入れて横 約2.4w（w＝場の札の幅。リビングデッドのお墓＝横3.4w以上より小さい） */

/* 儀式の印の絵。緑の値＝灯る順番（0〜1）、透明度＝線の形。上が奥、逆さ五芒星の先は手前。線は少なく太く */
function ritualSeal() {
  const N = SIZE, K = N / 2.4, TAU = Math.PI * 2;
  const paint = glow => { const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d');
    x.translate(N / 2, N / 2); x.lineCap = x.lineJoin = 'round';
    const ink = order => { const col = 'rgb(255,' + Math.round(order * 255) + ',0)'; x.strokeStyle = x.fillStyle = col; x.shadowColor = col; x.shadowBlur = glow ? N / 24 : 0; };
    const P = (a, r) => [Math.cos(a) * r * K, Math.sin(a) * r * K];
    for (let i = 0; i < 40; i++) { ink(i / 40 * .25); x.lineWidth = .085 * K; x.beginPath(); x.arc(0, 0, .9 * K, Math.PI / 2 + i / 40 * TAU, Math.PI / 2 + (i + 1.15) / 40 * TAU); x.stroke(); }
    const tip = k => P(Math.PI / 2 + k * TAU / 5, .9);
    [0, 2, 4, 1, 3].forEach((k, n) => { const a = tip(k), b = tip(k + 2);                               // 逆さ五芒星
      for (let i = 0; i < 14; i++) { ink(.2 + (n + i / 14) * .12); x.lineWidth = .12 * K; x.beginPath();
        x.moveTo(a[0] + (b[0] - a[0]) * i / 14, a[1] + (b[1] - a[1]) * i / 14); x.lineTo(a[0] + (b[0] - a[0]) * (i + 1) / 14, a[1] + (b[1] - a[1]) * (i + 1) / 14); x.stroke(); } });
    for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + (i + .5) / 5 * TAU; ink(.55 + i * .08);        // 悪魔の文字（5つ・太く）
      x.save(); x.translate(...P(a, .66)); x.rotate(a - Math.PI / 2); x.lineWidth = .062 * K; glyph(x, .26 * K, 41 + i * 3); x.restore(); }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; };
  return { line: paint(false), halo: paint(true) };
}
/* ろうそくの炎（下端が芯。高さは伸び縮みする） */
function ritualFlame(p, seed) {
  const u = { k: { value: 0 }, time: { value: 0 }, c0: { value: new THREE.Vector3(...p.m(.8)) }, c1: { value: new THREE.Vector3(...p.m(1.25)) } };
  const g = new THREE.PlaneGeometry(1, 1, 1, 1); g.translate(0, .42, 0);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 v; uniform float k, time; uniform vec3 c0, c1; ${NOISE}
      void main(){ float y = v.y, n = fb(vec2(v.x * 3.5 + ${seed.toFixed(1)}, y * 2.6 - time * 4.6));
        float x = (v.x - .5) * 2. + (fb(vec2(y * 2.2 - time * 3., ${seed.toFixed(1)})) - .5) * 1. * y;
        float wid = 1.02 * sqrt(clamp(y * 3.2, 0., 1.)) * clamp(1. - y, 0., 1.) + .06;
        float body = 1. - smoothstep(wid * .55, wid, abs(x) + (n - .5) * .38 * y);
        float core = 1. - smoothstep(.0, .46, length(vec2(x * 1.45, (y - .2) * 2.1)));
        float al = (body * (.8 + .5 * n) + core) * smoothstep(0., .07, y) * k; if (al < .01) discard;
        gl_FragColor = vec4(mix(mix(c0, c1, smoothstep(.35, .82, body * n)), vec3(1.3), core * .65), min(1., al)); }` }));
  m.frustumCulled = false; return { m, u };
}
/* ろうの肌：垂れた筋・上のすす・足元の汚れ */
function waxTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#b9b5ac'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 70; i++) { const X = H(i + 500) * 256, w = 3 + H(i + 501) * 12, len = 30 + H(i + 502) * 200;
    x.strokeStyle = i % 2 ? 'rgba(255,252,244,.55)' : 'rgba(60,56,50,.28)'; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(X, -10); x.lineTo(X + (H(i + 503) - .5) * 14, len); x.stroke(); }
  for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(40,36,32,${.08 + H(i + 600) * .22})`; x.fillRect(H(i + 601) * 256, H(i + 602) * 256, 2, 2); }
  const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, 'rgba(20,16,14,.55)'); g.addColorStop(.18, 'rgba(20,16,14,0)'); g.addColorStop(.7, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(10,8,8,.6)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

const shadeMat0 = vs => new THREE.ShaderMaterial({ uniforms: { k: { value: 0 } }, transparent: true, depthWrite: false, vertexShader: vs,
  fragmentShader: 'varying vec2 v; uniform float k; void main(){ float d = length((v - .5) * 2.); float al = (1. - smoothstep(.3, 1., d)) * k; if (al < .01) discard; gl_FragColor = vec4(0., 0., .008, al); }' });
const RITE = { IGN: 850, OFF: 520, SLAM: 1770, DUR: 2450 };
function demonRite({ here, U, SLAM, deg, center }, p) {
  const w = U * .74, ch = w * 344 / 236, RX = w * .71, RY = w * 1.04, Z = .066, TAU = Math.PI * 2, BZ = .056, { IGN, OFF } = RITE;
  mask(here, w * 8);
  const base = new THREE.Group(); base.position.z = BZ; here.add(base);       // 卓の面は z≈.05。立体はその上
  const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';

  /* ろうそくの場所：五芒星の先（置き場の枠の中）。手前から時計回りに1本おきに落とす */
  const seats = [0, 1, 2, 3, 4].map(k => { const a = -Math.PI / 2 + k * TAU / 5; return { a, x: Math.cos(a) * RX * .9, y: Math.sin(a) * RY * .9 }; });
  const order = [2, 4, 1, 3, 0].map(k => [0, 1, 2, 3, 4].indexOf(k));
  const land = i => 270 + [4, 1, 3, 2, 0][i] * 90;                            // 地面に刺さる時刻（奥から手前へ）

  /* 焼け焦げて割れた地面：黒い灰の盛り上がりを中心の光が照らし、ろうそくが刺さった所から割れる。割れ目の奥だけ属性の色 */
  const floor = new THREE.Group(); floor.scale.set(RX, RY, 1); base.add(floor);
  const fu = { show: { value: 0 }, time: { value: 0 }, lit: { value: .25 }, ember: { value: 0 }, core: { value: 0 }, hit: { value: seats.map(s => new THREE.Vector3(s.x / RX, s.y / RY, 0)) }, glow: { value: new THREE.Vector3(...p.m(1)) } };
  const fm = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), new THREE.ShaderMaterial({ uniforms: fu, vertexShader: VS,
    fragmentShader: `varying vec2 v; uniform float show, time, lit, ember, core; uniform vec3 hit[5]; uniform vec3 glow; ${NOISE}
      float sq(float x){ return x * x; }
      float hgt(vec2 q){ return fb(q * 5.) * .7 + fb(q * 14.) * .3; }
      float cracks(vec2 q){ float c = 0.;
        for (int i = 0; i < 5; i++) { float d = length((q - hit[i].xy) * vec2(.8, 1.05)), reach = hit[i].z; if (reach < .01 || d > reach) continue;
          vec2 s = q - hit[i].xy; float a = atan(s.y, s.x);
          float ray = 1. - smoothstep(.0, .12, abs(sin(a * 3. + float(i) * 1.7 + fb(q * 4.) * 4.)));        // 刺さった所から四方に走る
          float net = 1. - smoothstep(.0, .028, abs(fb(q * 3.1 + float(i) * 7.) - .5));
          c = max(c, max(ray * (1. - smoothstep(.1, reach, d)), net * (1. - smoothstep(reach * .4, reach, d)))); }
        return clamp(c, 0., 1.); }
      void main(){ vec2 q = (v - .5) * 3.4; float r = length(q * vec2(1., 1.05)), edge = r + (fb(q * 4.2) - .5) * .42;
        if (edge > show * 1.45 || show < .01) discard;
        float e = .04, h0 = hgt(q); vec3 n = normalize(vec3(h0 - hgt(q + vec2(e, 0.)), h0 - hgt(q + vec2(0., e)), .11));
        vec3 toL = normalize(vec3(-q, .42)); float fall = 1. / (1. + r * r * 2.6);
        float dif = max(dot(n, toL), 0.), side = max(dot(n, normalize(vec3(-.6, .7, .5))), 0.);
        float g = .006 + (.02 + .3 * lit) * dif * dif * fall + .05 * side * side + .05 * smoothstep(.62, .85, fb(q * 11.)) * fall;
        vec3 col = vec3(g);
        float c = cracks(q), lip = clamp(cracks(q + vec2(.022, -.022)) - c, 0., 1.);
        col = mix(col, vec3(.0), c); col += vec3(.2) * lip * (.35 + fall);
        col += glow * c * ember * (.35 + .65 * fb(q * 6. - time)) * fall * 1.6;
        float spot = exp(-r * r * 9.), hot = exp(-r * r * 42.);
        col += (glow * spot * (.25 + .5 * fb(q * 8. - time * 2.)) * .8 + vec3(.8) * hot) * core;
        gl_FragColor = vec4(col, 1.); }` }));
  fm.position.z = .004; fm.renderOrder = -1.4; floor.add(fm);

  /* まわりの卓を沈ませる黒い影（光の一点を際立たせる） */
  const dk = shadeMat0(VS); const dim = new THREE.Mesh(new THREE.PlaneGeometry(w * 3.3, w * 3.8), dk); dim.position.z = .002; dim.renderOrder = -1.5; base.add(dim);

  /* 儀式の印：先に地面へ深く彫り込まれ、合図で溶けた火が一気に流れ込む */
  const seal = ritualSeal();
  const su = { line: { value: seal.line }, halo: { value: seal.halo }, carve: { value: 0 }, draw: { value: 0 }, fade: { value: 1 }, flash: { value: 0 }, time: { value: 0 }, c0: { value: new THREE.Vector3(...p.m(.3)) }, c1: { value: new THREE.Vector3(...p.m(1.15)) } };
  const sm = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.ShaderMaterial({ uniforms: su, transparent: true, depthWrite: false, vertexShader: VS,
    fragmentShader: `varying vec2 v; uniform sampler2D line, halo; uniform float carve, draw, fade, flash, time; uniform vec3 c0, c1; ${NOISE}
      void main(){ vec4 l = texture2D(line, v), h = texture2D(halo, v), up = texture2D(line, v + vec2(-.006, .009)), dn = texture2D(line, v + vec2(.006, -.009));
        float cut = l.a * step(l.g, carve), lipA = clamp(dn.a - l.a, 0., 1.) * step(dn.g, carve), lipB = clamp(up.a - l.a, 0., 1.) * step(up.g, carve);
        float on = l.a * step(l.g, draw), fresh = 1. - smoothstep(0., .16, draw - l.g), n = fb(v * 24. + vec2(time * .9, -time * 1.6));
        float soft = h.a * step(h.g, draw) * .12;
        vec3 col = vec3(.004); float al = cut * .95;
        col = mix(col, vec3(.36), lipA); al = max(al, lipA * .9); col = mix(col, vec3(.0), lipB); al = max(al, lipB * .9);
        vec3 molten = mix(c0, c1, smoothstep(.3, .75, n)); molten = mix(molten, vec3(1.25), clamp(fresh * .8 + flash * .35, 0., 1.));
        col = mix(col, molten, on); al = max(al, on);
        col = mix(c1 * .8, col, clamp(al, 0., 1.)); al = max(al, soft);
        al *= fade; if (al < .01) discard; gl_FragColor = vec4(col, min(1., al)); }` }));
  sm.position.z = .007; sm.renderOrder = -1.3; floor.add(sm);

  /* 中心の光（札はここから出る） */
  const lamp = new THREE.PointLight(p.mainC, 0, w * 4, 1.5); lamp.position.set(0, 0, w * .42); here.add(lamp);
  const key = new THREE.PointLight(0xffffff, 0, w * 8, 1.3); key.position.set(-w * 1.5, -w * .9, w * 1.5); here.add(key);

  /* 鉄の輪と鋲 */
  const iron = new THREE.MeshStandardMaterial({ map: rockTex('#3c3c3e', 'rgba(215,215,220,.4)'), roughness: .36, metalness: .72 });
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(1.04, .055, 10, 90), iron); hoop.scale.set(RX, RY, w * .62); hoop.position.z = .012; base.add(hoop);
  const studs = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i + .5) * TAU / 10, m = new THREE.Mesh(new THREE.ConeGeometry(w * .032, w * .1, 6).rotateX(Math.PI / 2), iron); m.position.set(Math.cos(a) * RX * 1.04, Math.sin(a) * RY * 1.04, w * .06); base.add(m); return m; });

  /* ろうそく：太い5本。鉄の受け皿に立ち、ろうが垂れて足元にたまる */
  const waxMap = waxTex();
  const wax = new THREE.MeshStandardMaterial({ map: waxMap, roughness: .42, metalness: 0, emissive: 0x070707 });
  const melt = new THREE.MeshStandardMaterial({ color: 0x8e8a82, roughness: .28 });
  const wick = new THREE.MeshBasicMaterial({ color: 0x030303 });
  const shadeMat = () => new THREE.ShaderMaterial({ uniforms: { k: { value: 0 } }, transparent: true, depthWrite: false, vertexShader: VS,
    fragmentShader: 'varying vec2 v; uniform float k; void main(){ float d = length((v - .5) * 2.); float al = (1. - smoothstep(.2, 1., d)) * k; if (al < .01) discard; gl_FragColor = vec4(0., 0., 0., al); }' });
  const fire = new THREE.Group(); fire.renderOrder = 4.6; base.add(fire);
  const candles = seats.map((s, i) => {
    const r = w * .108, h = w * (i === 0 ? .4 : i === 1 || i === 4 ? .6 : 1.02);   // 奥の2本は札の上に炎が出る高さ
    const g = new THREE.Group(); base.add(g); g.rotation.x = -.3;
    const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
    add(new THREE.CylinderGeometry(r * 1.34, r * 1.12, w * .06, 20).rotateX(Math.PI / 2), iron, 0, 0, w * .03);           // 鉄の受け皿
    add(new THREE.TorusGeometry(r * 1.34, r * .13, 8, 24), iron, 0, 0, w * .065);
    const body = new THREE.CylinderGeometry(r * .93, r * 1.02, h, 22, 8, true).rotateX(Math.PI / 2); body.translate(0, 0, h / 2);
    const rim = a => h - r * .1 + (H(Math.round((a + 4) * 5) + i * 40) - .5) * r * .9;                                      // 溶けてでこぼこの縁
    { const v = body.attributes.position; for (let n = 0; n < v.count; n++) { const x = v.getX(n), y = v.getY(n), z = v.getZ(n), a = Math.atan2(y, x), k = 1 + (H(Math.round((a + 4) * 4) + Math.round(z / h * 7) * 13 + i) - .5) * .14;
      v.setXYZ(n, x * k, y * k, z > h - .001 ? rim(a) : z); } body.computeVertexNormals(); }
    add(body, wax, 0, 0, 0);
    add(new THREE.CircleGeometry(r * .86, 22), melt, 0, 0, h - r * .34);                                                    // 溶けたろうの池
    for (let k = 0; k < 7; k++) { const a = (k + H(i * 9 + k) * .7) / 7 * TAU, len = h * (.14 + H(i * 9 + k + 40) * .6), rr = r * (.15 + H(i * 9 + k + 80) * .12), top = rim(a) - rr * .4;
      add(new THREE.CapsuleGeometry(rr, len, 4, 9).rotateX(Math.PI / 2), wax, Math.cos(a) * r * .96, Math.sin(a) * r * .96, top - len / 2);
      add(new THREE.SphereGeometry(rr * 1.45, 9, 8), wax, Math.cos(a) * r * .98, Math.sin(a) * r * .98, top - len); }
    for (let k = 0; k < 5; k++) { const a = H(i * 5 + k + 7) * TAU, q = r * (.75 + H(i * 5 + k + 8) * .55);                 // 足元のろうだまり
      add(new THREE.SphereGeometry(r * (.35 + H(i * 5 + k + 9) * .3), 12, 8), wax, Math.cos(a) * q, Math.sin(a) * q, w * .06).scale.z = .34; }
    add(new THREE.CylinderGeometry(r * .065, r * .08, r * .8, 6).rotateX(Math.PI / 2), wick, 0, 0, h + r * .05);
    const f = ritualFlame(p, 3.1 + i * 1.7); fire.add(f.m); f.m.rotation.x = deg;
    const out_ = s.a, sh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shadeMat()); base.add(sh);                          // 中心の光が作る黒い影（外へ伸びる）
    sh.rotation.z = out_; sh.position.set(s.x + Math.cos(out_) * r * 1.9, s.y + Math.sin(out_) * r * 1.9, .009); sh.scale.set(r * 6.4, r * 3.1, 1); sh.renderOrder = -1.2;
    return { g, f, sh, r, h, s, land: land(i) };
  });

  /* 属性のオーラ：札の周りだけ */
  const au = { k: { value: 0 }, time: { value: 0 }, c0: { value: new THREE.Vector3(...p.m(1)) }, c1: { value: new THREE.Vector3(...p.l(.8)) } };
  const aura = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.42, ch * 1.32), new THREE.ShaderMaterial({ uniforms: au, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: VS,
    fragmentShader: `varying vec2 v; uniform float k, time; uniform vec3 c0, c1; ${NOISE}
      void main(){ vec2 q = (v - .5) * 2.; vec2 d = abs(q) - vec2(.56, .66); float out_ = length(max(d, 0.)) + min(max(d.x, d.y), 0.);
        float n = fb(vec2(q.x * 4., q.y * 3. - time * 2.6)), al = smoothstep(.4, 0., out_ - (n - .5) * .5) * smoothstep(-.12, .02, out_) * (.3 + n) * k; if (al < .008) discard;
        gl_FragColor = vec4(mix(c0, c1, smoothstep(.55, .9, n)), min(1., al)); }` }));
  aura.renderOrder = 3.5; here.add(aura);
  /* 闇の膜：浮かび始めの札は闇に沈んでいて、上がるにつれて姿が現れる */
  const vu = { k: { value: 0 } };
  const veil = plane(w * 1.02, ch * 1.02, vu, VS, 'uniform float k; varying vec2 v; void main(){ gl_FragColor = vec4(.004, .004, .005, k); }');
  veil.material.depthWrite = false; const veilTop = new THREE.Group(); veilTop.renderOrder = 4.2; veilTop.add(veil); here.add(veilTop);

  const dust = puffs(here, LIGHT ? 56 : 72, deg);
  const gray = v => [v, v, v];   // 粒と霧の色は配列で渡す
  const G0 = gray(.008), G1 = gray(.07), G2 = gray(.3), G3 = gray(.55);

  return {
    rim: p.m(2.2),
    dust: [gray(.2), p.m(2.2)],
    lights: [0x5e5e5e, 0xf4f4f4],
    quakes: [...[0, 1, 2, 3, 4].map(i => [land(i), i === 0 ? 3.4 : 2.6, 170]), [IGN, 4.5, 340], [SLAM, 4, 280]],
    paint(t, time) {
      const gone = io(seg(t, 2180, 2440)), ign = seg(t, IGN, IGN + 190), burst = bump(t, IGN - 10, IGN + 340), boom = bump(t, SLAM - 10, SLAM + 380), hush = seg(t, 640, 760) * (1 - seg(t, IGN - 20, IGN + 40));
      dk.uniforms.k.value = .88 * seg(t, 0, 320) * (1 - io(seg(t, 1950, 2400)));
      fu.show.value = out(seg(t, 0, 260)) * (1 - gone); fu.time.value = time; fm.visible = fu.show.value > .01;
      fu.lit.value = .3 * (1 - hush * .85) + .7 * ign * (1 - seg(t, 1900, 2200)) + burst * .5 + boom * .4;
      fu.ember.value = ign * (1 - seg(t, 1950, 2300)) + boom * .6;
      fu.core.value = (.3 * hush + .65 * ign * (1 - seg(t, 1350, 1700)) + burst * .7 + boom * .5) * (1 - gone);
      candles.forEach((c, i) => fu.hit.value[i].z = out(seg(t, c.land, c.land + 130)) * 1.05 + burst * .18);
      su.carve.value = seg(t, 230, 690) * 1.02; su.draw.value = t < IGN ? 0 : out(seg(t, IGN, IGN + 190)) * 1.05; su.fade.value = 1 - io(seg(t, 2120, 2400)); su.flash.value = burst + boom; su.time.value = time; sm.visible = su.fade.value > .01;
      const hoopIn = inn(seg(t, 40, 250)), sinkAll = inn(seg(t, 2150, 2420));
      hoop.position.z = .012 + (1 - hoopIn) * w * 1.1 - sinkAll * w * .2; hoop.visible = t > 40 && gone < .99;
      studs.forEach((m, i) => { const q = inn(seg(t, 120 + i * 18, 260 + i * 18)); m.visible = t > 120 + i * 18 && gone < .99; m.position.z = w * .06 + (1 - q) * w * .8 - sinkAll * w * .16; });
      candles.forEach((c, i) => {
        const q = inn(seg(t, c.land - 170, c.land)), hopI = bump(t, IGN, IGN + 200) * w * .06 + bump(t, SLAM, SLAM + 220) * w * .1, sink = inn(seg(t, 2150 + i * 22, 2380 + i * 22));
        const squash = 1 - .2 * bump(t, c.land, c.land + 150);
        c.g.visible = t > c.land - 170 && sink < .99;
        c.g.position.set(c.s.x, c.s.y, (1 - q) * w * 1.7 + hopI - sink * (c.h + w * .25));
        c.g.scale.set(1 / squash, 1 / squash, squash);
        c.sh.material.uniforms.k.value = .92 * q * (1 - sink);
        const pilot = .55 * seg(t, c.land + 60, c.land + 160) * (1 - hush * .45), lit = Math.max(pilot, out(seg(t, IGN, IGN + 90))) * (1 - seg(t, 2040 + i * 20, 2160 + i * 20));
        const flick = 1 + .1 * Math.sin(time * 23 + i * 2.1) + .08 * Math.sin(time * 41 + i);
        const tall = c.r * (t < IGN ? 1.5 - hush * .5 : 4 + 2.2 * bump(t, IGN, IGN + 420) + 1.6 * boom) * flick * (i === 2 || i === 3 ? 1.4 : 1);
        c.f.u.k.value = Math.min(1, lit); c.f.u.time.value = time; c.f.m.visible = lit > .01;
        const top = c.h + c.r * .18, lean = c.g.rotation.x;
        c.f.m.position.set(c.s.x, c.s.y - Math.sin(lean) * top, c.g.position.z + Math.cos(lean) * top);
        c.f.m.scale.set(c.r * (t < IGN ? 1.5 : 2.2 + burst * .8), tall * .92, 1);
      });
      let n = 0;
      const PN = LIGHT ? 5 : 7;
      candles.forEach((c, i) => { for (let k = 0; k < PN; k++, n++) {                                  // 落ちた衝撃の土ぼこり
        const q = seg(t, c.land, c.land + 420); if (q <= 0 || q >= 1) { dust.off(n); continue; }
        const a = k / PN * TAU + i, d = c.r * (1 + out(q) * 2.4);
        dust.put(n, c.s.x + Math.cos(a) * d, c.s.y + Math.sin(a) * d * .8, Z + q * w * .12, w * (.14 + H(n + 820) * .16) * (.6 + q), (1 - q) * .75, q * .8, G1, G3, a); } });
      for (let k = 0; n < dust.n; n++, k++) {                                                          // 黒い煙：点火と着地で輪になって噴き、ろうそくの間から昇る
        const type = k % 3, born = type === 0 ? IGN - 20 + H(k + 830) * 80 : type === 1 ? SLAM - 30 + H(k + 830) * 80 : 900 + H(k + 830) * 750, q = seg(t, born, born + (type === 2 ? 800 : 520)); if (q <= 0 || q >= 1) { dust.off(n); continue; }
        const a = H(k + 831) * TAU + q * .7, r = type === 2 ? 1 + H(k + 832) * .25 : .5 + out(q) * .95;
        dust.put(n, Math.cos(a) * RX * r, Math.sin(a) * RY * r, Z + q * w * (type === 2 ? .7 : .2), w * (.24 + H(k + 833) * .3) * (.6 + q * .8), Math.sin(q * Math.PI) * .72 * (1 - gone), q * .9, G0, k % 2 ? G2 : G1, a);
      }
      au.k.value = seg(t, IGN + 90, IGN + 350) * (1 - seg(t, 1850, 2150)) * .55; au.time.value = time; aura.visible = au.k.value > .01;
      lamp.intensity = w * w * (.5 * hush + 1.7 * ign * (1 - seg(t, 1900, 2200)) + 2.4 * burst + 2 * boom);
      key.intensity = w * w * 3.4 * seg(t, 0, 200) * (1 - hush * .7) * (1 - gone);
    },
    motes(t, motes) {
      for (let n = 0; n < (LIGHT ? 16 : 26); n++) {                       // ため：火の粉が中心へ吸い込まれる
        const born = 560 + H(n + 840) * 180, q = seg(t, born, IGN); if (q <= 0 || q >= 1) continue;
        const a = H(n + 841) * TAU + q * 1.6, r = (1.3 - H(n + 842) * .3) * (1 - inn(q));
        motes.put(Math.cos(a) * RX * r, Math.sin(a) * RY * r, Z + w * .08 + Math.sin(q * Math.PI) * w * .18, w * (.03 + H(n + 843) * .025), n % 3 ? p.m(3) : p.l(2.6), Math.min(1, q * 3));
      }
      for (let n = 0; n < (LIGHT ? 26 : 44); n++) {                       // 一気に：太い火の粉が噴き上がる
        const born = (n % 3 === 2 ? SLAM : IGN) + H(n + 850) * 90, q = seg(t, born, born + 450 + H(n + 851) * 450); if (q <= 0 || q >= 1) continue;
        const a = H(n + 852) * TAU, r = .35 + H(n + 853) * .9 + out(q) * .35;
        motes.put(Math.cos(a) * RX * r, Math.sin(a) * RY * r, Z + out(q) * w * (.35 + H(n + 854) * .9) - q * q * w * .3, w * (.03 + H(n + 855) * .04) * (1 - q * .5), n % 4 ? p.m(3) : p.l(2.6), 1 - q * q);
      }
    },
    /* 札：印が燃え上がった中心の光からゆっくり浮かび上がり、そのまま置き場へ（着地はこの1回） */
    card(t, { card, shadeU, sB, ch: hc, entry }) {
      const tc = t - OFF, g = io(seg(tc, 330, 1130)), fall = inn(seg(t, SLAM - 120, SLAM)), th = .74 * io(seg(tc, 420, 1000));
      const size = lerp(.3, 1.02, g), float = Math.sin(t / 130) * hc * .025 * g;
      card.g.visible = t >= IGN;
      if (t < SLAM) {
        card.g.position.set(center.x, center.y - hc * .08 * (1 - g) * (1 - fall), lerp(Z + .006 + g * hc * .68 + float, center.z, fall));
        card.g.scale.setScalar(sB * lerp(size, 1, fall));
        card.g.rotation.set(lerp(th, 0, fall), entry === 'advance' ? Math.PI * 2 * io(seg(tc, 420, 1060)) : Math.sin(t / 170) * .16 * g * (1 - fall), Math.sin(t / 210) * .09 * (1 - g));
        card.u.rim.value = bump(tc, 420, 1330);
        card.u.sheen.value = lerp(-.2, 1.2, seg(tc, 860, 1110)); card.u.shine.value = bump(tc, 860, 1110) * .4;
        shadeU.k.value = .5 * fall;
      }
      aura.position.set(card.g.position.x - center.x, card.g.position.y - center.y, card.g.position.z - .012); aura.rotation.x = card.g.rotation.x;
      aura.scale.setScalar(card.g.scale.x / sB);
      const a = card.g.rotation.x;
      vu.k.value = 1 - io(seg(tc, 370, 760)); veil.visible = card.g.visible && vu.k.value > .01;
      veil.position.set(card.g.position.x - center.x, card.g.position.y - center.y - Math.sin(a) * .008, card.g.position.z + Math.cos(a) * .008);
      veil.rotation.copy(card.g.rotation); veil.scale.setScalar(card.g.scale.x / sB);
    },
  };
}

export const RACE = { warrior: { label: '戦士族', theme: warfield, slam: RITE.SLAM, dur: RITE.DUR }, mage: { label: '魔法使い族', theme: spellcircle, slam: RITE.SLAM, dur: RITE.DUR }, fiend: { label: '悪魔族', theme: demonRite, slam: RITE.SLAM, dur: RITE.DUR } };

export function build(ctx) {
  const race = RACE[ctx.race] || RACE.warrior, p = palette(ctx.attr);
  return tribeBuild({ ...ctx, kind: 'race', dur: race.dur || 1800, slam: race.slam, small: true, theme: e => race.theme(e, p) });
}
