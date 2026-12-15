// 種族ごとのレベル5以上の召喚の演出。属性は色だけを引数で変える。12-15 演出。まず 'warrior'＝戦士族。
// build({ host, race, attr, entry, cards })：札の動き・暗転・揺れは lab-tribe45.js の build() をそのまま使い、置き場の周りの物（theme）だけをここで作る。約1.8秒。音はまだ
// 大きさはリビングデッドの呼び声くらい（先輩 12-15）：召喚した札の置き場とその周りだけ。背景・舞台は出さない。卓は26度のまま
import { build as tribeBuild, kit } from './lab-tribe45.js?v=20261226000000';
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
  const w = U * .74, hc = w * 344 / 236, RX = w * 1.34, RY = w * 1.02, Z = .066;
  mask(here, w * 8);                                                          // 陣より下にある札は見せない（生えてくる）
  SIGILS ||= [0, 1, 2, 3].map(sigil);
  const floor = new THREE.Group(); floor.scale.set(RX, RY, 1); here.add(floor);
  const layers = SIGILS.map((t, i) => { const d = disc(floor, t, p, 2.1, -1.4 + i * .05); d.m.position.z = Z + i * .002; return d; });
  const hover = [[0, .3, .9], [2, .55, 1.25]].map(([i, z, s]) => { const g = new THREE.Group(); g.scale.set(RX, RY, 1); here.add(g); const d = disc(g, SIGILS[i], p, 2.1 * s * .86, 3.2); return { ...d, z: z * w }; });   // 浮いて回る陣
  const bandG = new THREE.Group(); bandG.scale.set(1, RY / RX, 1); here.add(bandG);
  const band = tube(bandG, RX * .9, w * .2, p, runeStrip(), 3.3), pillar = tube(bandG, RX * .5, w * 1.15, p, null, 3.1);
  /* 陣のまわりを回りながら昇る文字の札 */
  const runesGeo = new THREE.PlaneGeometry(w * .17, w * .2);
  const flying = Array.from({ length: LIGHT ? 10 : 16 }, (_, i) => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.translate(32, 32); x.strokeStyle = x.fillStyle = '#fff'; x.lineWidth = 5; x.lineCap = 'round'; x.shadowColor = '#fff'; x.shadowBlur = 6; glyph(x, 46, 500 + i);
    const m = new THREE.Mesh(runesGeo, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: p.col(p.a.light, 1.3), transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    m.renderOrder = 3.4; here.add(m); return m;
  });
  const dust = puffs(here, LIGHT ? 12 : 20, deg);
  const lamp = new THREE.PointLight(p.mainC, 0, w * 7, 1.5); lamp.position.set(0, -hc * .4, w * .8); here.add(lamp);

  return {
    rim: p.m(2),
    dust: [p.d(.8), p.m(2.2)],
    lights: [0x8d8890, 0xf3ece2],
    quakes: [],
    paint(t, time) {
      const gone = io(seg(t, 1470, 1790)), burst = bump(t, SLAM - 10, SLAM + 380), rise = seg(t, 520, 1040);
      layers.forEach((d, i) => {
        const at = [0, 110, 220, 330][i];
        d.u.draw.value = io(seg(t, at, at + 420)) * 1.01; d.u.k.value = (1 - gone) * (.92 + .08 * Math.sin(time * 8 + i)); d.u.flash.value = burst * .7 + bump(t, 480, 700) * .25;
        d.m.rotation.z = (i % 2 ? -1 : 1) * (time * [.5, .7, 1, 1.5][i] + out(seg(t, at, at + 600)) * 1.2);
        d.m.scale.setScalar(lerp(.55, 1, out(seg(t, at, at + 300))) + burst * (i ? .02 : .06)); d.m.visible = d.u.k.value > .01 && t > at;
      });
      hover.forEach((h, i) => { const on = out(seg(t, 450 + i * 130, 800 + i * 130)) * (1 - io(seg(t, 1180 + i * 40, 1450 + i * 40)));
        h.m.position.z = Z + h.z * out(seg(t, 450 + i * 130, 950 + i * 100)) * (1 - inn(seg(t, 1100, SLAM)) * .85); h.u.draw.value = 1.01; h.u.k.value = on * (i ? .22 : .3); h.u.flash.value = burst; h.m.rotation.z = (i ? 1 : -1) * time * 2.1; h.m.visible = on > .01; });
      const up = out(seg(t, 380, 760)) * (1 - io(seg(t, 1150, 1500)));
      band.m.position.z = Z + w * .08 * up; band.m.scale.set(1 + burst * .06, 1 + burst * .06, Math.max(.01, up)); band.u.k.value = up * .6; band.u.turn.value = time * .45; band.m.visible = up > .01;
      pillar.m.position.z = Z; pillar.m.scale.z = Math.max(.01, up + burst * .25); pillar.u.k.value = (up * .2 + burst * .14); pillar.u.turn.value = time; pillar.m.visible = pillar.u.k.value > .01;
      flying.forEach((m, i) => { const born = 320 + H(i + 610) * 560, q = seg(t, born, born + 620 + H(i + 611) * 280), a = i / flying.length * 6.283 + time * (i % 2 ? 2.2 : -1.8), r = .82 + H(i + 612) * .2;
        m.visible = q > 0 && q < 1; m.position.set(Math.cos(a) * RX * r, Math.sin(a) * RY * r, Z + out(q) * w * (.3 + H(i + 613) * .55)); m.rotation.set(deg * .8, Math.sin(time * 4 + i) * .5, 0); m.scale.setScalar(.7 + H(i + 614) * .7); m.material.opacity = Math.sin(q * Math.PI) * (1 - gone); });
      for (let n = 0; n < dust.n; n++) {                                        // 陣から立つ属性の色のもや
        const born = 150 + H(n + 620) * 1000, q = seg(t, born, born + 560 + H(n + 621) * 280); if (q <= 0 || q >= 1) { dust.off(n); continue; }
        const a = H(n + 622) * 6.283, r = .55 + H(n + 623) * .4;
        dust.put(n, Math.cos(a) * RX * r, Math.sin(a) * RY * r, Z + q * w * .28, w * (.34 + H(n + 624) * .34), Math.sin(q * Math.PI) * .42 * (1 - gone), q * .7, p.d(.9), p.m(1.4), a);
      }
      lamp.intensity = w * w * (3 * out(seg(t, 0, 300)) + 5 * bump(t, 500, 1100) + 7 * burst) * (1 - gone);
    },
    motes(t, motes) {
      const k = seg(t, 150, 420) * (1 - seg(t, 1500, 1760));
      for (let n = 0; n < (LIGHT ? 54 : 96); n++) {                             // 線の上から昇る光の粒
        const born = 160 + H(n + 640) * 1100, q = seg(t, born, born + 420 + H(n + 641) * 300); if (q <= 0 || q >= 1) continue;
        const r = [.97, .8, .55, .3][n % 4], a = H(n + 642) * 6.283 + q * 1.5;
        motes.put(Math.cos(a) * RX * r, Math.sin(a) * RY * r, Z + out(q) * w * (.25 + H(n + 643) * .6), w * (.018 + H(n + 644) * .032), n % 3 ? p.m(2.8) : p.l(2.2), Math.sin(q * Math.PI) * k);
      }
      { const q = seg(t, 520, 1060); if (q > 0 && q < 1) for (let n = 0; n < (LIGHT ? 24 : 44); n++) {   // 生え際の光：札が抜けてくる所
        const s = H(n + 660) * 2 - 1, f = (q * 2.4 + H(n + 661)) % 1;
        motes.put(s * w * .56 + Math.sin(f * 6 + n) * w * .04, -hc * .28 + (H(n + 662) - .5) * w * .14, Z + f * w * .45, w * (.02 + H(n + 663) * .035), n % 2 ? p.l(3) : p.m(3.2), (1 - f) * Math.sin(q * Math.PI)); } }
      { const q = seg(t, SLAM, SLAM + 430); if (q > 0 && q < 1) for (let n = 0; n < (LIGHT ? 36 : 70); n++) {   // 着地：札のふちから弾ける光
        const a = H(n + 700) * 6.283, v = w * (.1 + H(n + 701) * .4) * out(q);
        motes.put(Math.cos(a) * (v + w * .5), Math.sin(a) * (v * .6 + hc * .4), Z + Math.sin(q * Math.PI) * H(n + 702) * w * .4, w * (.02 + H(n + 703) * .03), n % 4 ? p.l(2.4) : p.m(3), 1 - q); } }
    },
    /* 札：陣の中から立ったまませり上がって生え、倒れて置き場へ（着地はこの1回） */
    card(t, { card, shadeU, sB, ch, entry }) {
      card.g.visible = t >= 520;
      if (t >= SLAM) return;                                                    // 着地の後は共通の動き
      const g = io(seg(t, 520, 1040)), fall = inn(seg(t, 1100, SLAM)), th = 1.0, base = -ch * .28;
      const along = (g - .5) * ch * 1.01 + bump(t, 1000, 1130) * ch * .07, y = base + Math.cos(th) * along, z = Z + Math.sin(th) * along;
      card.g.position.set(center.x, lerp(center.y + y, center.y, fall), lerp(z, center.z, fall));
      card.g.scale.setScalar(sB * (1 + .06 * bump(t, 900, 1200)));
      card.g.rotation.set(lerp(th, 0, fall), entry === 'advance' ? Math.PI * 2 * io(seg(t, 560, 1060)) : 0, 0);
      card.u.rim.value = Math.max(card.u.rim.value, 1 - seg(t, 1000, 1200));
      shadeU.k.value = .4 * fall;
    },
  };
}

/* ---------- 悪魔族：儀式から目覚める ----------
   置き場に黒い石の祭壇がせり上がり、黒い角が突き出て、ろうそくが順に灯る。床の溝を属性の色が外から中心へ満ちていく。
   伏せた札が現れて鎖に縛られ、鼓動のように2回脈打つ → 祭壇の大きな目が開いて光の幕が立ち、鎖が弾け、札が起き上がって表になる → 置き場へ（着地は1回）。
   6素材：メイン背景＝祭壇の床と石の輪／背景エフェクト＝黒い煙・火の粉／メインオブジェクト＝札／その横＝開く目の光／サブ＝角・ろうそく・鎖／メインエフェクト＝弾ける光と石片
   大きさ：横 約2.6w・画面の縦 約1.9w（角の先まで）（w＝場の札の幅。リビングデッドのお墓＝横3.4w以上より小さく） */
let RITE = null;
function riteSeal() {
  const c = document.createElement('canvas'); c.width = c.height = SIZE;
  const x = c.getContext('2d'), R = SIZE / 2.1, TAU = Math.PI * 2;
  x.translate(SIZE / 2, SIZE / 2); x.strokeStyle = x.fillStyle = '#fff'; x.lineCap = x.lineJoin = 'round'; x.shadowColor = '#fff'; x.shadowBlur = SIZE / 160;
  let n = 0; const rnd = () => H(900 + n++ * 1.37);
  const stroke = (ax, ay, bx, by, w, j = .012) => { x.lineWidth = w * R; x.beginPath(); x.moveTo(ax * R, ay * R);
    for (let i = 1; i <= 8; i++) x.lineTo((ax + (bx - ax) * i / 8 + (i < 8 ? (rnd() - .5) * j * 2 : 0)) * R, (ay + (by - ay) * i / 8 + (i < 8 ? (rnd() - .5) * j * 2 : 0)) * R); x.stroke(); };
  const P5 = (i, r) => [Math.cos(Math.PI / 2 + i / 5 * TAU) * r, Math.sin(Math.PI / 2 + i / 5 * TAU) * r];  // 下（手前）を向く頂点
  for (let i = 0; i < 5; i++) { stroke(...P5(i, .86), ...P5(i + 2, .86), .034); stroke(...P5(i, .93), ...P5(i + 2, .93), .008); }
  for (const [r, w] of [[.95, .03], [.87, .009]]) { x.lineWidth = w * R; x.beginPath(); x.arc(0, 0, r * R, 0, TAU); x.stroke(); }
  for (let i = 0; i < 5; i++) { const [px, py] = P5(i, .72); x.lineWidth = R * .016; x.beginPath(); x.arc(px * R, py * R, R * .11, 0, TAU); x.stroke(); x.save(); x.translate(px * R, py * R); x.lineWidth = R * .02; glyph(x, R * .13, 760 + i); x.restore(); }
  for (let i = 0; i < 30; i++) { const a = i / 30 * TAU; stroke(Math.cos(a) * .96, Math.sin(a) * .96, Math.cos(a + .05) * 1.03, Math.sin(a + .05) * 1.03, .014, .006); }
  for (let i = 0; i < 26; i++) { const a = rnd() * TAU, r = .3 + rnd() * .3; let px = Math.cos(a) * r, py = Math.sin(a) * r;       // 枝分かれする溝
    for (let k = 0; k < 3; k++) { const b = a + (rnd() - .5) * 1.6, qx = px + Math.cos(b) * .12, qy = py + Math.sin(b) * .12; stroke(px, py, qx, qy, .012 - k * .003); px = qx; py = qy; } }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}

/* 炎の舌：2枚の板を十字に立てて、ゆらぐ */
function flame(parent, w, h, p, seed) {
  const u = { k: { value: 0 }, time: { value: 0 }, seed: { value: seed }, c0: { value: new THREE.Vector3(...p.m(1.05)) }, c1: { value: new THREE.Vector3(...p.l(.7)) } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 v; uniform float time, seed; void main(){ v = uv; vec3 q = position; q.x += sin(time * 13. + seed + uv.y * 4.) * uv.y * uv.y * ${(w * .22).toFixed(4)}; gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.); }`,
    fragmentShader: `varying vec2 v; uniform float k, time, seed; uniform vec3 c0, c1; ${NOISE}
      void main(){ float n = fb(vec2(v.x * 3. + seed, v.y * 3. - time * 5.)), y = v.y, width = sin(min(1., y * 1.6 + .18) * 1.5708) * (1. - smoothstep(.45, 1., y));
        float x = abs(v.x - .5 + (n - .5) * .38 * y) * 2., s = 1. - x / max(.02, width), al = smoothstep(0., .45, s) * smoothstep(0., .08, y) * k; if (al < .012) discard;
        gl_FragColor = vec4(mix(c0, c1, smoothstep(.45, 1., s) * (1. - y)), al); }` });
  const geo = new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0).rotateX(Math.PI / 2);
  const g = new THREE.Group(), a = new THREE.Mesh(geo, mat), b = new THREE.Mesh(geo, mat); b.rotation.z = Math.PI / 2; a.renderOrder = b.renderOrder = 3.6; g.add(a, b); parent.add(g);
  return { g, u };
}

/* 先の細る、曲がった黒い角（節の段がある） */
function horn(len, r, bend, seg = 26, rad = 9) {
  const pos = [], uvs = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, z = len * Math.sin(t * 1.25) / Math.sin(1.25), x = bend * t * t, rr = r * Math.pow(1 - t, .85) * (1 + .13 * Math.sin(t * 34) * (1 - t)) + r * .015;
    for (let j = 0; j <= rad; j++) { const a = j / rad * Math.PI * 2; pos.push(x + Math.cos(a) * rr, Math.sin(a) * rr * .82, z); uvs.push(j / rad, t * 2); }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) { const a = i * (rad + 1) + j, b = a + rad + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

function ritual({ here, U, SLAM, deg, center }, p) {
  const w = U * .74, hc = w * 344 / 236, RX = w * 1.2, RY = w * .72, Z = .066, TAU = Math.PI * 2;
  mask(here, w * 8);
  RITE ||= riteSeal();
  const std = o => new THREE.MeshStandardMaterial(o);
  const M = {
    stone: std({ map: rockTex('#57505f', 'rgba(185,175,200,.55)'), roughness: .72, metalness: .25, flatShading: true, envMapIntensity: 1.1, emissive: p.mainC, emissiveIntensity: .09 }),
    horn: std({ map: rockTex('#453c50', 'rgba(215,195,235,.6)'), roughness: .26, metalness: .66, envMapIntensity: 1.8, emissive: p.mainC, emissiveIntensity: .09 }),
    iron: std({ color: 0x8b8794, metalness: .9, roughness: .3, envMapIntensity: 2, emissive: p.mainC, emissiveIntensity: .2 }),
    wax: std({ color: p.col(p.a.main, 1.15), roughness: .48, metalness: .05, emissive: p.mainC, emissiveIntensity: .28 }),
  };

  // 卓の面は z≈.05。祭壇の物はすべてその上（base）に立てる（下に置くと卓に隠れて映らない）
  const base = new THREE.Group(); base.position.z = .056; here.add(base);

  /* 祭壇の床：ひび割れた黒い石。溝を属性の色が外から満ちていく */
  const floor = new THREE.Group(); floor.scale.set(RX, RY, 1); base.add(floor);
  const fu = { map: { value: RITE }, show: { value: 0 }, dim: { value: 0 }, fill: { value: 0 }, beat: { value: 0 }, flash: { value: 0 }, time: { value: 0 }, c0: { value: new THREE.Vector3(...p.m(.8)) }, c1: { value: new THREE.Vector3(...p.l(.55)) }, cd: { value: new THREE.Vector3(...p.d(.35)) } };
  const fm = new THREE.Mesh(new THREE.PlaneGeometry(2.16, 2.16), new THREE.ShaderMaterial({ uniforms: fu, // 不透明で先に描く（透明にすると後から描かれて、角やろうそくを塗りつぶす）
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 v; uniform sampler2D map; uniform float show, fill, beat, flash, time, dim; uniform vec3 c0, c1, cd; ${NOISE}
      float sq(float x){ return x * x; }
      void main(){ vec2 q = (v - .5) * 2.16; float r = length(q), n = fb(q * 4.), edge = r + (n - .5) * .3;
        if (edge > show * 1.12 || show < .01) discard;
        
        float tex = texture2D(map, v).a, groove = smoothstep(.55, .92, tex);
        float crack = 1. - smoothstep(0., .045, abs(fb(q * 2.6 + 7.) - .5));                                  // ひび
        float slab = fb(q * 9.) ;
        vec3 col = vec3(.018, .014, .024) + vec3(.05, .042, .062) * slab + cd * (.25 + .5 * fb(q * 2.5 - time * .3));
        col *= 1. - .55 * (crack + smoothstep(.15, .55, tex) - groove);
        float front = 1.15 - fill * 1.15, done = smoothstep(front - .06, front + .06, edge);                   // 外から中心へ
        float flow = fb(q * 6. + normalize(q + 1e-4) * time * 1.6);
        vec3 glow = mix(c0, c1, smoothstep(.55, .85, flow)) * (.75 + .5 * flow);
        col = mix(col, glow, clamp(groove * done + crack * done * .35, 0., 1.));
        col += c1 * exp(-sq((edge - front) / .05)) * step(.02, fill) * step(fill, .98) * (.12 + groove * .5);
        col += c0 * (groove * .06 + exp(-sq((r - beat * 1.25) / .08)) * step(.001, beat) * .35 + flash * groove * .45);
        col += c0 * .1 * smoothstep(.9, 1.04, edge);
        gl_FragColor = vec4(col * (1. - dim * .7), 1.); }` }));
  fm.position.z = .004; fm.renderOrder = -1.4; floor.add(fm);

  /* 石の輪：角ばった黒い石がせり上がる。上の面に文字が光る */
  const NB = 16, blocks = Array.from({ length: NB }, (_, i) => {
    const a = (i + .5) / NB * TAU, g = new THREE.Group(), a0 = -TAU / NB * .43, a1 = -a0, s = new THREE.Shape();
    const R0 = .97, R1 = 1.13 + H(i + 30) * .05, pt = (ang, rr) => [Math.cos(a + ang) * RX * rr, Math.sin(a + ang) * RY * rr];
    s.moveTo(...pt(a0, R0)); s.lineTo(...pt(0, R0 - .02)); s.lineTo(...pt(a1, R0)); s.lineTo(...pt(a1, R1)); s.lineTo(...pt(0, R1 + .03 * H(i + 50))); s.lineTo(...pt(a0, R1)); s.closePath();
    const h = w * (.14 + H(i + 70) * .11), m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelThickness: w * .016, bevelSize: w * .016, bevelSegments: 1 }), M.stone);
    g.add(m);
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.translate(32, 32); x.strokeStyle = x.fillStyle = '#fff'; x.lineWidth = 6; x.lineCap = 'round'; x.shadowColor = '#fff'; x.shadowBlur = 6; glyph(x, 46, 600 + i);
    const gm = new THREE.Mesh(new THREE.PlaneGeometry(w * .14, w * .14), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: p.col(p.a.light, 1.4), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    const [gx, gy] = pt(0, (R0 + R1) / 2); gm.position.set(gx, gy, h + w * .02); gm.rotation.z = a + Math.PI / 2; gm.renderOrder = 2.6; g.add(gm);
    base.add(g);
    return { g, gm, at: 20 + Math.abs(Math.sin(a * 1.5)) * 80 + H(i + 90) * 200 };
  });

  /* 黒い角：祭壇の外から内へ曲がって突き出る。奥は高く、手前は低く */
  const horns = [[55, .7], [125, .7], [10, .6], [170, .6], [222, .36], [318, .36]].map(([d, len], i) => {
    const a = d * Math.PI / 180, g = new THREE.Group(), m = new THREE.Mesh(horn(w * len, w * (.09 + len * .07), w * len * .42), M.horn);
    m.rotation.z = a; g.add(m); g.position.set(Math.cos(a) * RX * 1.06, Math.sin(a) * RY * 1.06, 0); base.add(g);
    return { g, at: 130 + i * 40 };
  });

  /* ろうそくの束：3本ずつ、ろうの垂れと溜まり */
  const candles = [30, 150, 205, 335, 270].map((d, i) => {
    const a = d * Math.PI / 180, x = Math.cos(a) * RX * .86, y = Math.sin(a) * RY * .86, g = new THREE.Group(), flames = [], tall = y > 0 ? 1.25 : .8;
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(w * .1, w * .13, w * .03, 11).rotateX(Math.PI / 2), M.wax); pool.position.z = w * .015; g.add(pool);
    [[0, 0, .2, .046], [.075, .02, .13, .036], [-.06, -.045, .09, .032]].forEach(([dx, dy, h, r], k) => {
      h *= tall; const body = new THREE.Mesh(new THREE.CylinderGeometry(w * r * .9, w * r, w * h, 12).rotateX(Math.PI / 2), M.wax); body.position.set(dx * w, dy * w, w * h / 2); g.add(body);
      for (let j = 0; j < 4; j++) { const b = H(i * 31 + k * 7 + j) * TAU, L = .02 + H(i + k * 3 + j * 11) * h * .55, drip = new THREE.Mesh(new THREE.CapsuleGeometry(w * r * .24, w * L, 3, 6).rotateX(Math.PI / 2), M.wax); drip.position.set(dx * w + Math.cos(b) * w * r * .95, dy * w + Math.sin(b) * w * r * .95, w * (h - L / 2)); g.add(drip); }
      const f = flame(g, w * r * 3.1, w * (.13 + r * 1.6), p, i * 2.7 + k); f.g.position.set(dx * w, dy * w, w * h); f.g.rotation.x = -.35; flames.push(f);
    });
    g.position.set(x, y, 0); g.scale.setScalar(1.3); g.rotation.x = y > 0 ? -.5 : -.3; base.add(g);
    return { g, flames, x, y, lit: 200 + [0, 1, 3, 4, 2][i] * 80 };
  });

  /* 鎖：4方から札の角へ伸びて縛り、目覚めで弾ける */
  const linkGeo = new THREE.TorusGeometry(w * .062, w * .02, 6, 14), NL = 9;
  const chains = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sy], i) => ({
    from: new THREE.Vector3(sx * RX * .92, sy * RY * .66, w * (sy > 0 ? .34 : .16)), to: new THREE.Vector3(sx * w * .3, sy * hc * .25, Z - .056 + w * .06),
    links: Array.from({ length: NL }, (_, k) => { const m = new THREE.Mesh(linkGeo, M.iron); m.renderOrder = 4.5; const g = new THREE.Group(); g.renderOrder = 4.5; g.add(m); base.add(g); return g; }), i,
  }));
  const posts = chains.map(c => { const m = new THREE.Mesh(new THREE.CylinderGeometry(w * .035, w * .06, c.from.z, 7).rotateX(Math.PI / 2), M.iron); m.position.set(c.from.x, c.from.y, c.from.z / 2); base.add(m); return m; });
  const dir = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0);

  /* 祭壇の目：上下のまぶたの線から光の幕が立つ */
  const NE = 40, lids = [1, -1].map(side => {
    const geo = new THREE.BufferGeometry(), pos = new Float32Array((NE + 1) * 6), uvs = [], idx = [];
    for (let i = 0; i <= NE; i++) uvs.push(i / NE, 0, i / NE, 1);
    for (let i = 0; i < NE; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); geo.setIndex(idx);
    const u = { k: { value: 0 }, time: { value: 0 }, c0: { value: new THREE.Vector3(...p.m(2)) }, c1: { value: new THREE.Vector3(...p.l(1.7)) } };
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 v; uniform float k, time; uniform vec3 c0, c1; ${NOISE} void main(){ float n = fb(vec2(v.x * 26., v.y * 3. - time * 4.)), end = smoothstep(0., .14, v.x) * smoothstep(1., .86, v.x);
        float line = 1. - smoothstep(.04, .34, v.y), al = (line * 1.3 + pow(1. - v.y, 1.7) * smoothstep(.35, .75, n)) * end * k; if (al < .008) discard; gl_FragColor = vec4(mix(c0, c1, line), min(1., al)); }` }));
    m.renderOrder = 4.8; m.frustumCulled = false; const g = new THREE.Group(); g.renderOrder = 4.8; g.add(m); base.add(g);
    return { side, m, u, pos, geo };
  });

  const rubble = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), M.stone, LIGHT ? 26 : 44), dummy = new THREE.Object3D(); rubble.frustumCulled = false; base.add(rubble);
  const dust = puffs(here, LIGHT ? 22 : 36, deg);
  const lamp = new THREE.PointLight(p.mainC, 0, w * 7, 1.5); lamp.position.set(0, -hc * .2, w * .7); here.add(lamp);
  const flash = new THREE.PointLight(p.lightC, 0, w * 8, 1.4); flash.position.set(0, -hc * .6, w * 1.5); here.add(flash);
  const fill = new THREE.PointLight(0xffffff, 0, w * 8, 1.3); fill.position.set(-w * 1.4, -w * 1.6, w * 1.8); here.add(fill);
  const BEATS = [700, 870], BREAK = 1010;
  
  

  return {
    rim: p.m(2.2),
    dust: [p.d(.8), p.m(2.2)],
    lights: [0x8a8292, 0xece4f0],
    quakes: [[60, 2, 320], [700, 1.8, 130], [870, 2.6, 140], [BREAK, 3.2, 200]],
    paint(t, time) {
      const gone = io(seg(t, 1500, 1795)), burst = bump(t, SLAM - 10, SLAM + 380), open = out(seg(t, 940, 1090));
      const pulse = BEATS.reduce((a, b) => a + bump(t, b, b + 160), 0), since = BEATS.filter(b => t >= b).pop();
      fu.dim.value = seg(t, 930, 1000) * (1 - seg(t, 1180, 1260)); fu.show.value = out(seg(t, 0, 380)) * (1 - gone); fu.fill.value = io(seg(t, 160, 900)); fu.time.value = time; fu.flash.value = pulse * .6 + burst * .8 + open * .25;
      fu.beat.value = since && t - since < 260 ? (t - since) / 260 : burst > .01 ? seg(t, SLAM, SLAM + 300) : 0; fm.visible = fu.show.value > .01;
      for (const b of blocks) {
        const up = out(seg(t, b.at, b.at + 240)), sink = io(seg(t, 1500, 1770));
        b.g.position.z = -w * .3 * (1 - up) - w * .34 * sink + w * .02 * pulse; b.g.visible = up > .01 && sink < .99;
        b.gm.material.opacity = seg(t, b.at + 260, b.at + 420) * (.55 + .45 * pulse + burst * .4) * (1 - gone);
      }
      for (const h of horns) { const up = out(seg(t, h.at, h.at + 300)), sink = io(seg(t, 1480, 1760)); h.g.position.z = -w * .7 * (1 - up) - w * .75 * sink; h.g.visible = up > .01 && sink < .99; }
      for (const c of candles) {
        const up = out(seg(t, c.lit - 180, c.lit)), on = out(seg(t, c.lit, c.lit + 130)), sink = io(seg(t, 1520, 1780));
        c.g.visible = up > .02 && sink < .98; c.g.position.z = -w * .4 * (1 - up) - w * .5 * sink;
        c.flames.forEach((f, k) => { f.u.k.value = on * (1 - io(seg(t, 1470, 1640))) * (.85 + .15 * Math.sin(time * 21 + c.x * 9 + k)); f.u.time.value = time; f.g.visible = f.u.k.value > .01;
          f.g.scale.setScalar(on * (1 + .6 * bump(t, c.lit, c.lit + 260) + pulse * .3 + open * .35 * (1 - gone))); });
      }
      for (const c of chains) {
        const reach = out(seg(t, 540 + c.i * 35, 690 + c.i * 35)), q = seg(t, BREAK + c.i * 12, BREAK + 420), slack = (1 - Math.min(1, pulse)) * w * .08;
        dir.subVectors(c.to, c.from); const L = dir.length(); dir.divideScalar(L);
        c.links.forEach((g, k) => {
          const f = (k + .5) / NL, m = g.children[0]; g.visible = reach > f * .96 && q < 1;
          g.position.copy(c.from).addScaledVector(dir, L * f); g.position.z -= Math.sin(f * Math.PI) * slack;
          g.quaternion.setFromUnitVectors(X, dir); m.rotation.set(k % 2 ? Math.PI / 2 : .25, 0, 0); g.scale.setScalar(1);
          if (q > 0) { const s = c.i * 17 + k; g.position.x += (H(s) - .3) * Math.sign(c.from.x) * w * .9 * out(q); g.position.y += (H(s + 1) - .3) * Math.sign(c.from.y) * w * .8 * out(q); g.position.z += w * (.2 + H(s + 2) * .6) * Math.sin(q * Math.PI * .85); m.rotation.x += q * (6 + H(s + 3) * 8); m.rotation.y += q * 9 * H(s + 4); g.scale.setScalar(1 - q * q); }
        });
      }
      posts.forEach((m, i) => { const up = out(seg(t, 420 + i * 30, 560 + i * 30)), sink = io(seg(t, 1400, 1650)); m.position.z = chains[i].from.z * (up - .5) - w * .5 * (sink + (1 - up)); m.visible = up > .01 && sink < .99; });
      const eyeK = seg(t, 930, 990) * (1 - io(seg(t, 1400, 1640)));
      for (const l of lids) {
        const EX = RX * 1.06, amp = RY * (.06 + .96 * open) * l.side, tall = w * (.16 + .42 * bump(t, 950, 1500) + .12 * burst);
        for (let i = 0; i <= NE; i++) { const s = i / NE * 2 - 1, x = s * EX, y = amp * (1 - s * s) + w * .05; l.pos.set([x, y, .016, x * 1.03, y * 1.06, .016 + tall * (.35 + .65 * (1 - s * s))], i * 6); }
        l.geo.attributes.position.needsUpdate = true; l.u.k.value = eyeK; l.u.time.value = time; l.m.visible = eyeK > .01;
      }
      for (let n = 0; n < rubble.count; n++) {                           // せり上がる時と目覚めの時に飛ぶ石片
        const late = n % 2, born = late ? BREAK + H(n + 800) * 90 : 30 + H(n + 800) * 260, q = seg(t, born, born + (late ? 520 : 380)), a = H(n + 801) * TAU;
        const r = late ? .95 + out(q) * (.2 + H(n + 802) * .3) : 1 + out(q) * .12, s = q > 0 && q < 1 ? w * (.018 + H(n + 803) * .04) * Math.min(1, (1 - q) * 3) : 0;
        dummy.position.set(Math.cos(a) * RX * r, Math.sin(a) * RY * r, .01 + Math.sin(q * Math.PI) * w * (.12 + H(n + 804) * (late ? .55 : .3)));
        dummy.rotation.set(q * 7 + n, q * 5, n); dummy.scale.setScalar(s); dummy.updateMatrix(); rubble.setMatrixAt(n, dummy.matrix);
      }
      rubble.instanceMatrix.needsUpdate = true;
      for (let n = 0; n < dust.n; n++) {
        const boom = n % 3 === 0, born = boom ? SLAM - 30 + H(n + 820) * 80 : 40 + H(n + 820) * 1150, q = seg(t, born, born + (boom ? 500 : 640 + H(n + 821) * 300)); if (q <= 0 || q >= 1) { dust.off(n); continue; }
        const a = H(n + 822) * TAU + (boom ? 0 : q * 1.4), r = boom ? .5 + out(q) * .65 : (.6 + H(n + 823) * .5) * (1 - q * .3), dark = n % 2 === 0;
        dust.put(n, Math.cos(a) * RX * r, Math.sin(a) * RY * r, Z + q * w * (boom ? .16 : .34), w * (.34 + H(n + 824) * .36) * (.7 + q * .6), Math.sin(q * Math.PI) * (dark ? .55 : .4) * (1 - gone), q * .7, dark ? p.d(.25) : p.d(1), dark ? p.d(.85) : p.m(1.45), a);
      }
      lamp.intensity = w * w * (1.5 * seg(t, 200, 650) + 3 * pulse + 4 * burst) * (1 - gone);
      flash.intensity = w * w * (6 * bump(t, BREAK - 40, BREAK + 260) + 4 * burst);
      fill.intensity = w * w * 3.2 * seg(t, 0, 200) * (1 - gone);
    },
    motes(t, motes) {
      const k = seg(t, 200, 450) * (1 - seg(t, 1500, 1760));
      for (let n = 0; n < (LIGHT ? 60 : 110); n++) {                      // 溝から昇る火の粉
        const born = 200 + H(n + 840) * 1100, q = seg(t, born, born + 450 + H(n + 841) * 300); if (q <= 0 || q >= 1) continue;
        const a = H(n + 842) * TAU, r = .2 + H(n + 843) * .75;
        motes.put(Math.cos(a) * RX * r + Math.sin(q * 7 + n) * w * .05, Math.sin(a) * RY * r, Z + out(q) * w * (.3 + H(n + 844) * .6), w * (.016 + H(n + 845) * .03), n % 3 ? p.m(3) : p.l(2.2), Math.sin(q * Math.PI) * k);
      }
      for (const c of candles) { const q = seg(t, c.lit, c.lit + 260); if (q <= 0 || q >= 1) continue;   // 火が灯る瞬間
        for (let n = 0; n < (LIGHT ? 6 : 10); n++) { const a = n * .7 + c.x * 5, v = w * (.05 + H(n + c.lit) * .2) * out(q);
          motes.put(c.x + Math.cos(a) * v, c.y + Math.sin(a) * v * .6, w * .25 + w * q * .25, w * .026, p.l(3), 1 - q); } }
      { const q = seg(t, BREAK, BREAK + 380); if (q > 0 && q < 1) for (let n = 0; n < (LIGHT ? 30 : 60); n++) {   // 鎖が切れる火花
        const a = H(n + 870) * TAU, v = w * (.2 + H(n + 871) * .75) * out(q);
        motes.put(Math.cos(a) * v, Math.sin(a) * v * .75, Z + w * .25 + Math.sin(q * Math.PI) * w * (H(n + 872) - .2) * .5, w * (.018 + H(n + 873) * .03), p.l(3), 1 - q); } }
      { const q = seg(t, SLAM, SLAM + 430); if (q > 0 && q < 1) for (let n = 0; n < (LIGHT ? 36 : 70); n++) {
        const a = H(n + 860) * TAU, v = w * (.1 + H(n + 861) * .4) * out(q);
        motes.put(Math.cos(a) * (v + w * .5), Math.sin(a) * (v * .6 + hc * .4), Z + Math.sin(q * Math.PI) * H(n + 862) * w * .4, w * (.02 + H(n + 863) * .03), n % 4 ? p.m(3) : p.l(2.4), 1 - q); } }
    },
    /* 札：伏せたまま現れて鎖の下で脈打つ → 鎖が弾けて起き上がり、表になる → 置き場へ（着地はこの1回） */
    card(t, { card, shadeU, sB }) {
      card.g.visible = t >= 330;
      if (t >= SLAM) return;
      const show = out(seg(t, 330, 520)), rise = io(seg(t, BREAK - 30, 1140)), fall = inn(seg(t, 1140, SLAM));
      const pulse = BEATS.reduce((a, b) => a + bump(t, b, b + 160), 0), up = rise * (1 - fall);
      card.g.position.set(center.x + Math.sin(t / 19) * w * .012 * pulse, center.y + w * .1 * up, center.z + Z + w * .62 * up + w * .03 * pulse);
      card.g.scale.setScalar(sB * (lerp(.6, .74, show) + .26 * rise + .07 * pulse + .12 * up));
      card.g.rotation.set(deg * .7 * up, Math.PI * (1 - io(seg(t, BREAK - 10, 1130))), 0);
      card.u.rim.value = Math.max(Math.min(1, pulse) * .55, bump(t, BREAK - 70, 1300) * .8);
      shadeU.k.value = .4 * show;
    },
  };
}

export const RACE = { warrior: { label: '戦士族', theme: battlefield }, mage: { label: '魔法使い族', theme: spellcircle }, fiend: { label: '悪魔族', theme: ritual } };

export function build(ctx) {
  const race = RACE[ctx.race] || RACE.warrior, p = palette(ctx.attr);
  return tribeBuild({ ...ctx, kind: 'race', dur: 1800, small: true, theme: e => race.theme(e, p) });
}
