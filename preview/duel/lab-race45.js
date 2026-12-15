// 種族ごとのレベル5以上の召喚の演出。属性は色だけを引数で変える。12-15 演出。まず 'warrior'＝戦士族。
// build({ host, race, attr, entry, cards })：札の動き・暗転・揺れは lab-tribe45.js の build() をそのまま使い、置き場の周りの物（theme）だけをここで作る。約1.8秒。音はまだ
// 大きさはリビングデッドの呼び声くらい（先輩 12-15）：召喚した札の置き場とその周りだけ。背景・舞台は出さない。卓は26度のまま
import { build as tribeBuild, kit } from './lab-tribe45.js?v=20261227000000';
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

/* ---------- 悪魔族：モノクロの死後の世界から、無数の手と一緒に出てくる ----------
   置き場の周りだけが色の抜けた死後の世界になり（灰の地面・ひび・底の見えない裂け目・灰の霧）、そこから無数の手が伸び上がる。
   札は裂け目の中から手に押し上げられてせり上がり、手を離れて置き場へ収まる（着地は1回）。
   色：世界と手は白黒。手の縁と指先の光・札の周りのオーラだけが属性の色。
   6素材：メイン背景＝死後の地面と裂け目／背景エフェクト＝灰の霧・舞う灰／メインオブジェクト＝札／その横＝属性のオーラ／サブ＝無数の手・砕けた岩／メインエフェクト＝裂け目から噴く霧と着地の衝撃
   大きさ：横 約2.6w・画面の縦 約1.9w（w＝場の札の幅。リビングデッドのお墓＝横3.4w以上より小さく） */

/* 手の形（長さ約1、上が+z、手のひらは手前-y）。curl＝指の曲がり、spread＝指の開き。tip＝指先ほど1（光らせる） */
function handGeo(curl, spread) {
  const pos = [], nor = [], tip = [], idx = [];
  const add = (g, m, tv) => { g.applyMatrix4(m); const base = pos.length / 3, p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); tip.push(tv); }
    for (const k of g.index.array) idx.push(base + k); g.dispose(); };
  const M = new THREE.Matrix4(), Y = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), V = (x, y, z) => new THREE.Vector3(x, y, z);
  const bone = (a, b, r0, r1, tv) => { const d = b.clone().sub(a), L = d.length(); q.setFromUnitVectors(Y, d.normalize());
    add(new THREE.CylinderGeometry(r1, r0, L, 9, 1, true), M.compose(a.clone().lerp(b, .5), q, one), tv);
    add(new THREE.SphereGeometry(r1 * 1.08, 9, 7), M.compose(b, q, one), tv); };
  bone(V(0, 0, -.08), V(0, .01, .3), .13, .082, 0);                       // 腕（手首でくびれる）
  bone(V(0, .01, .3), V(0, 0, .54), .082, .075, 0);
  add(new THREE.SphereGeometry(1, 14, 10), M.compose(V(0, 0, .66), q.identity(), V(.175, .08, .17)), 0);   // 手のひら
  [[-.13, .78, .9], [-.044, .82, 1.04], [.044, .81, .98], [.128, .76, .8]].forEach(([x, z, len]) => {
    let p = V(x, 0, z - .06), a = 0; const sx = x * spread * 1.25;
    [[.17, .054, .048, 0], [.15, .048, .04, .35], [.13, .04, .018, 1]].forEach(([l, r0, r1, tv], i) => {
      a += curl * [.5, 1, 1.15][i];
      const e = p.clone().add(V(sx * l * 4, -Math.sin(a) * l * len, Math.cos(a) * l * len)); bone(p, e, r0, r1, tv); p = e; });
  });
  let p = V(-.11, -.01, .6); const t1 = V(-.24, -.05 - curl * .1, .72), t2 = V(-.29 - spread * .04, -.09 - curl * .2, .84);
  bone(p, t1, .07, .054, .2); bone(t1, t2, .054, .022, 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('tip', new THREE.Float32BufferAttribute(tip, 1)); g.setIndex(idx);
  return g;
}
/* 手の肌：灰色の陰影。色が付くのは縁と指先だけ */
function handMat(p) {
  const u = { time: { value: 0 }, glow: { value: 0 }, c0: { value: new THREE.Vector3(...p.m(.5)) }, c1: { value: new THREE.Vector3(...p.m(1.05)) } };
  return { u, m: new THREE.ShaderMaterial({ uniforms: u,
    vertexShader: `attribute float tip; varying float vt; varying vec3 vn, vv, vp;
      void main(){ vec4 q = vec4(position, 1.); vec3 n = normal;
        #ifdef USE_INSTANCING
          q = instanceMatrix * q; n = mat3(instanceMatrix) * n;
        #endif
        vt = tip; vp = position; vec4 mv = modelViewMatrix * q; vv = -mv.xyz; vn = normalize(normalMatrix * n); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vt; varying vec3 vn, vv, vp; uniform float time, glow; uniform vec3 c0, c1; ${NOISE}
      void main(){ vec3 n = normalize(vn), v = normalize(vv);
        float lit = max(dot(n, normalize(vec3(-.45, .65, .6))), 0.), back = max(dot(n, normalize(vec3(.7, -.2, .35))), 0.);
        float skin = fb(vp.xz * 22. + vp.y * 17.), root = smoothstep(-.05, .6, vp.z);
        float g = (.02 + .52 * lit * lit + .1 * back) * (.62 + .76 * skin) * (.22 + .78 * root);
        float rim = pow(clamp(1. - abs(dot(n, v)), 0., 1.), 3.);
        vec3 col = vec3(g) + c0 * rim * (.25 + .75 * root) * (.85 + .5 * glow) + c1 * vt * vt * (.42 + .5 * glow + .12 * sin(time * 9. + vp.x * 30.));
        gl_FragColor = vec4(col, 1.); }` }) };
}

function underworld({ here, U, SLAM, deg, center }, p) {
  const w = U * .74, ch = w * 344 / 236, RX = w * 1.38, RY = w * .9, Z = .066, TAU = Math.PI * 2, BZ = .056;
  mask(here, w * 8);
  const base = new THREE.Group(); base.position.z = BZ; here.add(base);       // 卓の面は z≈.05。立体はその上

  /* 死後の地面：色の抜けた灰の土が中心から広がる。中ほどは底の見えない裂け目 */
  const floor = new THREE.Group(); floor.scale.set(RX, RY, 1); base.add(floor);
  const fu = { show: { value: 0 }, time: { value: 0 }, gape: { value: 0 }, flash: { value: 0 } };
  const fm = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.ShaderMaterial({ uniforms: fu,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 v; uniform float show, time, gape, flash; ${NOISE}
      float sq(float x){ return x * x; }
      void main(){ vec2 q = (v - .5) * 2.4; float r = length(q), a = atan(q.y, q.x), n = fb(q * 3.3), edge = r + (n - .5) * .55;
        if (edge > show * 1.12 || show < .01) discard;
        float soil = fb(q * 7.) * .6 + fb(q * 19.) * .4;
        float crack = 1. - smoothstep(0., .035, abs(fb(q * 2.4 + 3.) - .5));
        float ray = 1. - smoothstep(0., .09 + .1 * r, abs(sin(a * 4.5 + fb(q * 2.) * 5.)));                    // 裂け目から走るひび
        float g = .035 + .2 * soil * soil * step(0., soil) + .05 * smoothstep(.55, .8, fb(q * 1.4 - time * .12));
        g *= 1. - .8 * max(crack, ray * (1. - smoothstep(.35, 1.05, r)));
        float hole = 1. - smoothstep(-.04, .04, r - gape * (.52 + (fb(q * 3.1 + 11.) - .5) * .34));
        float lip = exp(-sq((r - gape * .56) / .07)) * (.5 + soil);
        float depth = fb(vec2(a * 3. + time * .7, log(r + .25) * 2.4 + time * 1.1));
        g = mix(g + lip * .2 + flash * .12 * soil, .001 + .05 * sq(depth) * smoothstep(.05, .5, r), hole);
        g += .22 * exp(-sq((edge - show * 1.08) / .04));                                                     // 色が抜けていく境目
        gl_FragColor = vec4(vec3(g), 1.); }` }));
  fm.position.z = .004; fm.renderOrder = -1.4; floor.add(fm);

  /* 無数の手：3つの形を使い分ける。奥から手前の順に並べる */
  const skin = handMat(p);
  const geos = [handGeo(.1, 1), handGeo(.34, .7), handGeo(.62, .35)];
  const N = LIGHT ? 17 : 20, seats = [];
  for (let i = 0; i < N; i++) {
    const ring = i % 3, a = (i * .618034 % 1) * TAU + ring * .4, rr = [1, .76, .6][ring] + (H(i + 900) - .5) * .12;
    let x = Math.cos(a) * RX * rr, y = Math.sin(a) * RY * rr;
    if (Math.abs(x) < w * .58 && y > -w * .62 && y < w * .35) x = Math.sign(x || 1) * (w * .58 + H(i + 901) * w * .14);   // 札の通り道は空ける
    const low = y < -w * .1; if (low && Math.abs(x) < w * .85) { x = Math.sign(x || 1) * (w * .62 + H(i + 906) * w * .4); y = -RY * (.72 + H(i + 907) * .3); }   // 手前の手は札の左右へ寄せる
    seats.push({ x, y, s: w * (ring === 0 ? .74 : .94) * (.82 + H(i + 902) * .36) * (low ? .6 : 1), front: low, born: 180 + H(i + 903) * 420 + (ring === 0 ? 0 : 90), v: i % 7 % 3, roll: (H(i + 904) - .5) * 1.5, ph: H(i + 905) * TAU });
  }
  seats.sort((m, n) => n.y - m.y);
  const herd = geos.map((g, v) => { const list = seats.filter(s => s.v === v), m = new THREE.InstancedMesh(g, skin.m, list.length); m.frustumCulled = false; base.add(m); return { m, list }; });
  /* 札を押し上げる手（左右と下） */
  const holders = [[-.54, -.14, -.6, 1], [.54, -.14, .6, 1], [-.4, -.64, -.34, 0], [.4, -.64, .34, 0]].map(([fx, fy, lean, v], i) => {
    const m = new THREE.Mesh(geos[v], skin.m); if (fx > 0) m.scale.x = -1; base.add(m); return { m, fx, fy, lean, s: w * (i < 2 ? .86 : .7), i }; });
  const dummy = new THREE.Object3D(), up = new THREE.Vector3(0, 0, 1), dir = new THREE.Vector3(), turn = new THREE.Quaternion();
  const aim = (o, dx, dy, dz, roll) => { o.quaternion.setFromUnitVectors(up, dir.set(dx, dy, dz).normalize()); o.quaternion.multiply(turn.setFromAxisAngle(up, roll)); };

  /* ふちの砕けた岩（灰色） */
  const stone = new THREE.MeshStandardMaterial({ map: rockTex('#6c6c6c', 'rgba(215,215,215,.55)'), roughness: .9, metalness: .03, flatShading: true });
  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), stone, LIGHT ? 34 : 54); rocks.frustumCulled = false; base.add(rocks);

  /* 属性のオーラ：札の周りだけ */
  const au = { k: { value: 0 }, time: { value: 0 }, c0: { value: new THREE.Vector3(...p.m(1.3)) }, c1: { value: new THREE.Vector3(...p.l(1.1)) } };
  const aura = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.75, ch * 1.55), new THREE.ShaderMaterial({ uniforms: au, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 v; uniform float k, time; uniform vec3 c0, c1; ${NOISE}
      void main(){ vec2 q = (v - .5) * 2.; vec2 d = abs(q) - vec2(.5, .6); float out_ = length(max(d, 0.)) + min(max(d.x, d.y), 0.);
        float n = fb(vec2(q.x * 4., q.y * 3. - time * 2.6)), al = smoothstep(.46, 0., out_ - (n - .5) * .5) * smoothstep(-.14, .02, out_) * (.35 + n) * k; if (al < .008) discard;
        gl_FragColor = vec4(mix(c0, c1, smoothstep(.55, .9, n)), min(1., al)); }` }));
  aura.renderOrder = 3.5; here.add(aura);

  const dust = puffs(here, LIGHT ? 26 : 42, deg);
  const key = new THREE.PointLight(0xffffff, 0, w * 8, 1.3); key.position.set(-w * 1.3, -w * 1.2, w * 1.7); here.add(key);
  const lamp = new THREE.PointLight(p.mainC, 0, w * 3.5, 1.6); lamp.position.set(0, -ch * .2, w * .55); here.add(lamp);
  const gray = v => [v, v, v];   // 粒と霧の色は配列で渡す
  const G0 = gray(.02), G1 = gray(.16), G2 = gray(.4);

  return {
    rim: p.m(2.2),
    dust: [gray(.25), p.m(2.2)],
    lights: [0x8c8c8c, 0xededed],
    quakes: [[40, 2.4, 380], [520, 2, 300], [SLAM, 3, 220]],
    paint(t, time) {
      const gone = io(seg(t, 1450, 1795)), burst = bump(t, SLAM - 10, SLAM + 380);
      fu.show.value = out(seg(t, 0, 330)) * (1 - gone); fu.time.value = time; fu.gape.value = out(seg(t, 90, 420)) * (1 - io(seg(t, 1400, 1650))); fu.flash.value = burst; fm.visible = fu.show.value > .01;
      skin.u.time.value = time; skin.u.glow.value = bump(t, 700, 1150) * .7 + burst;
      for (const h of herd) { h.list.forEach((s, i) => {
        const rise = out(seg(t, s.born, s.born + 300)), over = bump(t, s.born + 230, s.born + 440) * .09, sink = s.front ? io(seg(t, 1060 + H(i + 60) * 80, 1300)) * .92 + inn(seg(t, 1500, 1720)) * .08 : inn(seg(t, 1250 + H(i + 60) * 150, 1640));
        const grab = Math.sin(time * 5.5 + s.ph) * .14, flinch = burst * .45;
        dummy.position.set(s.x * (1 + burst * .07), s.y * (1 + burst * .07), -s.s * 1.15 * (1 - rise + sink) + s.s * over);
        aim(dummy, s.x / RX * .34 + grab + s.x / RX * flinch, (s.front ? -.12 : .34 - s.y / RY * .1) + Math.cos(time * 4.3 + s.ph) * .1 + s.y / RY * flinch, .9, s.roll * .6 + Math.sin(time * 3 + s.ph) * .25);
        dummy.scale.setScalar(rise > .001 && sink < .999 ? s.s : 0); dummy.updateMatrix(); h.m.setMatrixAt(i, dummy.matrix);
      }); h.m.instanceMatrix.needsUpdate = true; }
      const g = io(seg(t, 520, 1040)), let_ = io(seg(t, 1120, 1330)), sink = inn(seg(t, 1380, 1720));
      for (const h of holders) {
        const rise = out(seg(t, 400 + h.i * 30, 640 + h.i * 30)), lift = g * w * (h.i < 2 ? .42 : .3);
        h.m.visible = rise > .01 && sink < .99;
        h.m.position.set(h.fx * w * (1.1 + let_ * (h.i < 2 ? .5 : 1.1)), h.fy * ch * .62 - w * .02 + lift * .25 - let_ * w * .1, -h.s * 1.05 * (1 - rise + sink) + lift * (1 - let_) - let_ * h.s * (h.i < 2 ? .55 : 1.1));
        aim(h.m, -h.lean * (.75 - let_ * 1.2), .42, .82, -h.lean * .7);
        h.m.scale.set(h.fx > 0 ? -h.s : h.s, h.s, h.s);
      }
      for (let n = 0; n < rocks.count; n++) {
        const born = 20 + H(n + 800) * 280, q = seg(t, born, born + 340), a = n / rocks.count * TAU + H(n + 801) * .2, hop = Math.sin(q * Math.PI) * w * .28 + bump(t, SLAM, SLAM + 260) * w * .08 * H(n + 802);
        const r = .97 + H(n + 803) * .18, s = w * (.03 + H(n + 804) * .06) * Math.min(1, q * 2) * (1 - gone);
        dummy.position.set(Math.cos(a) * RX * r, Math.sin(a) * RY * r, s * .5 + hop); dummy.quaternion.setFromEuler(dummy.rotation.set(n + q * 3, n * 2.3, n * 1.1)); dummy.scale.set(s, s, s * (.6 + H(n + 805) * .9)); dummy.updateMatrix(); rocks.setMatrixAt(n, dummy.matrix);
      }
      rocks.instanceMatrix.needsUpdate = true;
      for (let n = 0; n < dust.n; n++) {                                  // 灰の霧：裂け目から湧き、地面を流れる。着地で噴き出す
        const boom = n % 4 === 0, born = boom ? SLAM - 30 + H(n + 820) * 80 : 40 + H(n + 820) * 1100, q = seg(t, born, born + (boom ? 500 : 650 + H(n + 821) * 300)); if (q <= 0 || q >= 1) { dust.off(n); continue; }
        const a = H(n + 822) * TAU + q * .7, r = boom ? .45 + out(q) * .75 : .25 + H(n + 823) * .6 + q * .4;
        dust.put(n, Math.cos(a) * RX * r, Math.sin(a) * RY * r, Z + q * w * (boom ? .14 : .2), w * (.3 + H(n + 824) * .34) * (.7 + q * .7), Math.sin(q * Math.PI) * (boom ? .45 : .24) * (1 - gone), q * .7, G1, n % 3 ? G2 : G0, a);
      }
      au.k.value = seg(t, 560, 800) * (1 - seg(t, 1300, 1600)) * (1 + .4 * bump(t, 900, 1150)); au.time.value = time; aura.visible = au.k.value > .01;
      key.intensity = w * w * 3 * seg(t, 0, 200) * (1 - gone);
      lamp.intensity = w * w * (2.5 * seg(t, 500, 900) + 4 * burst) * (1 - gone);
    },
    motes(t, motes) {
      const k = seg(t, 150, 420) * (1 - seg(t, 1500, 1760)), ash = [1.1, 1.1, 1.1];
      for (let n = 0; n < (LIGHT ? 44 : 80); n++) {                       // 舞う灰（白黒）
        const born = 120 + H(n + 840) * 1150, q = seg(t, born, born + 500 + H(n + 841) * 300); if (q <= 0 || q >= 1) continue;
        const a = H(n + 842) * TAU, r = .15 + H(n + 843) * .9;
        motes.put(Math.cos(a) * RX * r + Math.sin(q * 6 + n) * w * .07, Math.sin(a) * RY * r, Z + q * w * (.3 + H(n + 844) * .5), w * (.012 + H(n + 845) * .022), ash, Math.sin(q * Math.PI) * k * .8);
      }
      { const q = seg(t, 560, 1150); if (q > 0 && q < 1) for (let n = 0; n < (LIGHT ? 26 : 46); n++) {   // 札の周りを昇る属性の光
        const f = (q * 2.2 + H(n + 861)) % 1, s = H(n + 860) * 2 - 1, side = n % 2 ? 1 : -1;
        motes.put(n % 3 ? side * w * (.55 + H(n + 862) * .12) : s * w * .55, -ch * .2 + (n % 3 ? s * ch * .35 : -ch * .2) + f * w * .25, Z + f * w * .7, w * (.018 + H(n + 863) * .032), n % 2 ? p.l(2.6) : p.m(3), (1 - f) * Math.sin(q * Math.PI)); } }
      { const q = seg(t, SLAM, SLAM + 430); if (q > 0 && q < 1) for (let n = 0; n < (LIGHT ? 36 : 70); n++) {
        const a = H(n + 870) * TAU, v = w * (.1 + H(n + 871) * .4) * out(q);
        motes.put(Math.cos(a) * (v + w * .5), Math.sin(a) * (v * .6 + ch * .4), Z + Math.sin(q * Math.PI) * H(n + 872) * w * .4, w * (.02 + H(n + 873) * .03), n % 3 ? p.m(3) : ash, 1 - q); } }
    },
    /* 札：裂け目の中から手に押し上げられてせり上がり、手を離れて置き場へ（着地はこの1回） */
    card(t, { card, shadeU, sB, ch: hc, entry }) {
      card.g.visible = t >= 520;
      aura.position.set(card.g.position.x - center.x, card.g.position.y - center.y, card.g.position.z - .012); aura.rotation.x = card.g.rotation.x;
      if (t >= SLAM) return;
      const g = io(seg(t, 520, 1040)), fall = inn(seg(t, 1120, SLAM)), th = 1.0, root = -hc * .24;
      const along = (g - .5) * hc * 1.04 + bump(t, 1000, 1140) * hc * .09, y = root + Math.cos(th) * along, z = Z + Math.sin(th) * along;
      card.g.position.set(center.x + Math.sin(t / 23) * w * .016 * (1 - g), lerp(center.y + y, center.y, fall), lerp(z, center.z, fall));
      card.g.scale.setScalar(sB * (1 + .08 * bump(t, 900, 1220)));
      card.g.rotation.set(lerp(th, 0, fall), entry === 'advance' ? Math.PI * 2 * io(seg(t, 560, 1060)) : 0, Math.sin(t / 61) * .05 * (1 - g));
      card.u.rim.value = Math.max(card.u.rim.value, bump(t, 620, 1330));
      shadeU.k.value = .4 * fall;
      aura.position.set(card.g.position.x - center.x, card.g.position.y - center.y, card.g.position.z - .012); aura.rotation.x = card.g.rotation.x;
    },
  };
}

export const RACE = { warrior: { label: '戦士族', theme: battlefield }, mage: { label: '魔法使い族', theme: spellcircle }, fiend: { label: '悪魔族', theme: underworld } };

export function build(ctx) {
  const race = RACE[ctx.race] || RACE.warrior, p = palette(ctx.attr);
  return tribeBuild({ ...ctx, kind: 'race', dur: 1800, small: true, theme: e => race.theme(e, p) });
}
