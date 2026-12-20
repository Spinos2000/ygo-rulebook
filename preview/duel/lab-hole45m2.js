// 【中間版・ブラック・ホール（演出 12-20）】点々版（lab-hole45d.js）の写し。点々版は環境の層を平らな点の絵にしたが、この版は立体も残し、その立体の描く式に電子の質感（点の窓・走査線・ふちの点）を足す（lab-mid-kit.js）。卓は電子盤のまま、環境を真上から撮った点の光は弱めに敷く。
// 【点々版・ブラック・ホール（演出 12-20）】lab-hole45m.js（lab-hole45.js の写し）の、さらに写し。動きと流れはそのまま。空の渦・光の粒・星・筋・吹き飛ぶ粉は、電子盤の点々で描く（環境の層を真上から撮って点の光にする。lab-battle45fm.js）。黒い球と札は立体のまま。
// ブラック・ホール（作り直し2・先輩のイメージ。段階①アニメーション、効果音は次の段階）。傾く卓の見本 lab-45.html?card=hole で使う。
// ①小刻みな揺れで札がふわふわ浮く → ②超スローになり画面が宇宙の暗さに → ③中央に真っ黒な球、盤が中心へ引き伸ばされる →
// ④壊れるモンスターは伸びながら吸い込まれて墓地へ（割らない） → ⑤無重力が解け、残りの札がばらばらに落ちて暗さが明ける → ⑥ずれた札がスッと枠へ戻る
// 6素材：メイン背景＝暗い宇宙と斜めに流れる渦（黒緑・青）／背景エフェクト＝超スローの星の粒／メインオブジェクト＝真っ黒な球／
// その横＝青白い輝きと粒の渦／サブ＝浮く・落ちる札と剥がれた光の筋／メインエフェクト＝揺れ・超スロー・暗転・引き伸ばし・着地の揺れ
import { THREE, LIGHT } from './lab-3d.js';
import { seg, io, out, inn, lerp } from './lab-common.js';
import { begin, stage, tex, makeCard, CW, cardBack, at3d, V } from './lab-momo.js?v=20261205230933';
import { softMotes } from './lab-soft.js';
import { digi } from './lab-mid-kit.js?v=20270210000000';
const SKYK = .6;   // 空は、卓の点が透けて見える程度に立体でも残す（前の3Dの大きな渦・空の量を保つ）
const STAY = () => !!globalThis.__fx3d?.stay; // 見本だけ：墓地（除外）の置き場へ運ぶ所を止める（共通の墓地の演出 lab-grave45.js に置きかえる・12-14）

const FLOAT = 150, SLOW = 1100, BORN = 2000, PULL = 2900, FIRST = 3100, STEP = 420, SUCK = 1700;
const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };
const PALE = [1.5, 1.9, 2.5], AQUA = [.55, 1.7, 2.1], MINT = [1, 2, 1.45], DEEP = [.1, .75, .55];

/** メイン背景：中心へ落ち込むすり鉢の立体の渦。渦の腕は盛り上がり、内側ほど速く回る。画面の外まで広がる */
const FUNNEL = 3.4, funnelZ = r => -FUNNEL * Math.exp(-r * r / 7) - .25;
function space(scene) {
  const u = { time: { value: 0 }, alpha: { value: 0 }, sink: { value: 0 } };
  const noise = `float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
    float fbm(vec2 p){ return noise(p) * .55 + noise(p * 2.1 + 3.7) * .3 + noise(p * 4.3 + 9.1) * .15; }
    // 腕の形：(半径, 回した角度) の模様。内側ほど速く回る
    vec2 arms(vec2 p, float time){ float r = length(p), a = atan(p.y, p.x) + 2.4 * log(r + .35) - time * (.28 + 1.5 / (r + .9));
      vec2 w = vec2(cos(a), sin(a)); float n = fbm(w * 2.1 + vec2(r * .75, r * .31)), fine = fbm(w * 5.5 + vec2(-r * 1.9, r * 1.1) + 7.);
      float ridge = .5 + .5 * sin(a * 3. + n * 3.2); return vec2(pow(ridge, 2.) * smoothstep(.3, .75, n) , fine); }`;
  // 中心ほど目の細かい、円い網
  const RS = LIGHT ? 56 : 80, AS = LIGHT ? 96 : 144, pos = [], idx = [];
  for (let i = 0; i <= RS; i++) { const r = .12 + 17 * (i / RS) ** 1.8; for (let j = 0; j <= AS; j++) { const a = j / AS * Math.PI * 2; pos.push(Math.cos(a) * r, Math.sin(a) * r, 0); } }
  for (let i = 0; i < RS; i++) for (let j = 0; j < AS; j++) { const k = i * (AS + 1) + j; idx.push(k, k + AS + 1, k + 1, k + 1, k + AS + 1, k + AS + 2); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `varying vec2 q; varying float lit; uniform float time, sink; ${noise}
      void main(){ q = position.xy; float r = length(q); vec2 h = arms(q, time);
        vec2 h2 = arms(q + vec2(-.16, .16), time); lit = clamp(1. + (h.x - h2.x) * 2.6, .25, 2.1);
        float z = -${FUNNEL.toFixed(2)} * (1. + sink * .35) * exp(-r * r / 7.) - .25 + (h.x - .35) * .8 * smoothstep(.3, 2., r);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(q, z, 1.); }`,
    fragmentShader: `varying vec2 q; varying float lit; uniform float time, alpha, sink; ${noise}
      void main(){ float r = length(q); vec2 h = arms(q, time); float arm = h.x, fine = h.y;
        // 暗部はほぼ黒、渦の筋は青白く明るく
        vec3 col = vec3(.0004, .0012, .0025);
        col = mix(col, vec3(.002, .04, .03), smoothstep(.08, .38, arm));
        col = mix(col, vec3(.008, .09, .24), smoothstep(.28, .6, arm) * smoothstep(.3, .62, fine));
        col += vec3(.08, .36, .38) * smoothstep(.45, .85, arm) * smoothstep(.42, .7, fine);
        col += vec3(.55, .82, 1.05) * pow(smoothstep(.6, .98, arm), 2.) * smoothstep(.52, .78, fine);
        col += vec3(.16, .46, .28) * pow(smoothstep(.62, .88, fine), 2.) * smoothstep(.2, .55, arm);
        col *= lit;
        col *= smoothstep(.15, 1.5, r) * mix(1., .35, smoothstep(5., 13., r));   // 底の喉と遠くは闇へ
        col += vec3(.3, .55, .7) * exp(-pow((r - 1.15) * 1.7, 2.)) * smoothstep(.4, .8, fine) * (.35 + sink * .5);
        gl_FragColor = vec4(col, alpha); }` }));
  m.renderOrder = -3; m.frustumCulled = false; scene.add(m);
  return { m, u };
}

/** 真っ黒な球と、ふちににじむ青白い輝き（線の輪は引かない） */
function ball(scene) {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(1, 56, 40), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
  const u = { alpha: { value: 0 }, time: { value: 0 } };
  const haze = new THREE.Mesh(new THREE.SphereGeometry(1.8, 56, 40), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 n, e, o; void main(){ o = position; vec4 mv = modelViewMatrix * vec4(position,1.); n = normalize(normalMatrix * normal); e = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 n, e, o; uniform float alpha, time; void main(){ float f = abs(dot(normalize(n), normalize(e))); vec3 d = normalize(o); float clump = .5 + .5 * sin(d.x * 7. + d.z * 3. + time * 1.7) * sin(d.y * 6. - d.x * 4. - time * 1.3) + .3 * sin(d.x * 13. - d.y * 11. + time * 2.9); float edge = pow(smoothstep(.0, .85, f + (clump - .5) * .12), 1.7) * (1. - smoothstep(.8, .98, f)) * (.2 + 1.1 * max(0., clump)); float flow = .72 + .28 * sin(o.x * 4. + o.y * 3. + time * 4.) * sin(o.y * 5. - o.x * 2. - time * 3.); vec3 c = mix(vec3(.08,.5,.42), vec3(.55,.95,1.25), smoothstep(.45,.78,f)); c = mix(c, vec3(1.5,1.8,2.1), smoothstep(.7,.8,f)); gl_FragColor = vec4(c, alpha * edge * edge * flow); }' }));
  core.renderOrder = 20; haze.renderOrder = 2; core.layers.set(2); g.add(core, haze); scene.add(g); // 芯はにじみ処理の後に別に描く（lab-45 側）
  return { g, u };
}

/** cards：盤の札すべて [{ at:{x,y,w,h}, face:canvas, gy:{x,y}, destroy }]／cast：{ face, from, to, gy } */
export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene, camera } = st;
  let ENV = false; const addOrig = scene.add.bind(scene); scene.add = (...os) => { if (ENV) for (const o of os) o.traverse(c => (c.layers.enable(3), digi(c.material))); return addOrig(...os); };   // 環境の層（空・渦・光の粒・もや・煙）は、普通の絵には描かず、点々の地図（層3）にだけ描く
  const board = at3d(ctx.board) || { x: 0, y: 0, w: 5.6, h: 8 };
  const list = ctx.targets || [];
  const doomed = list.filter(c => c.destroy).length;
  const lastIn = FIRST + Math.max(0, doomed - 1) * STEP + SUCK;
  const FALL = Math.max(5600, lastIn + 350), BACK = FALL + 1700, END = BACK + 1100;

  ENV = true;
  const bg = space(scene); digi(bg.m.material, SKYK);
  // 高さの違う何層もの渦の腕（粒・もや・光の筋）と、らせんに沈んでいく粒
  const vortex = softMotes(scene, LIGHT ? 700 : 1100, { order: -2 });
  const eye = V(0, 0, 0);
  const stars = softMotes(scene, LIGHT ? 480 : 800, { order: -1 });
  const swirl = softMotes(scene, LIGHT ? 850 : 1400, { order: 3 });
  const streaks = softMotes(scene, 640, { order: 2.5 });
  const dustFx = softMotes(scene, 400, { order: 5 });
  ENV = false;
  const orb = ball(scene); orb.g.traverse(c => c.layers.enable(3));
  const back = tex(cardBack());

  const make = face => { const holder = new THREE.Group(), card = makeCard(tex(face), back); holder.add(card); scene.add(holder); return { holder, card }; };
  let order = 0;
  const cards = list.map((c, i) => ({ ...c, ...make(c.face), i, k: Math.min(c.at.w, c.at.h) / CW, base: c.at.w > c.at.h ? Math.PI / 2 : 0, start: c.destroy ? FIRST + order++ * STEP : 0, r: [0, 1, 2, 3, 4, 5].map(n => H(i * 13 + n)) }));
  const cast = ctx.cast ? { ...make(ctx.cast.face), r: [.4, .7, .2, .8, .5, .3] } : null;

  const QP = new URLSearchParams(location.search), C = V(0, 0, 2.1);   // 穴の中心：卓の真ん中（デモの位置合わせ。lab-fxmat-hole.js）
  // 超スローの時計：浮き始めは普通の速さ → 遅くなる → 落ちる時に戻る
  const STEPMS = 20, table = [0];
  const rate = t => lerp(1, .16, io(seg(t, SLOW, SLOW + 800)) * (1 - io(seg(t, FALL - 100, FALL + 400))));
  for (let t = 0; t < END + 600; t += STEPMS) table.push(table[table.length - 1] + rate(t) * STEPMS / 1000);
  const slow = t => { const x = Math.max(0, Math.min(table.length - 2, t / STEPMS)), i = Math.floor(x); return lerp(table[i], table[i + 1], x - i); };

  /** 渦の道すじ：中心へ f=0→1 */
  const spiral = (a, f, R, z0, turn) => {
    const r = R * (1 - f) + .45 * f, g = a + f * turn;
    return V(C.x + Math.cos(g) * r, C.y + Math.sin(g) * r * .92, lerp(z0, C.z, f * f) + Math.sin(g) * r * .14);
  };
  /** 浮いた札の位置と傾き */
  const floating = (c, x, y, t) => {
    const s = slow(t), lift = io(seg(t, FLOAT + c.r[0] * 500, FLOAT + 1300 + c.r[0] * 500));
    return {
      x: x + Math.sin(s * (1.7 + c.r[1]) + c.r[2] * 6) * .09 * lift, y: y + Math.cos(s * (1.4 + c.r[2]) + c.r[3] * 6) * .08 * lift,
      z: .09 + lift * (.45 + c.r[3] * .55 + Math.sin(s * 2.1 + c.r[4] * 6) * .1),
      rx: lift * (-.18 + (c.r[4] - .5) * .3 + Math.sin(s * 1.3 + c.r[5] * 6) * .1), ry: lift * ((c.r[5] - .5) * .8 + Math.cos(s * 1.1 + c.r[1] * 6) * .18), rz: lift * ((c.r[1] - .5) * .5 + Math.sin(s * .9) * .1),
    };
  };
  /** 落ちる → 着地 → 枠へ戻る */
  const settle = (c, x, y, t) => {
    const start = FALL + c.r[2] * 520, from = floating(c, x, y, start), dur = 430 + c.r[3] * 200, p = seg(t, start, start + dur);
    if (t < start) { const f = floating(c, x, y, t); return { ...f, x: lerp(f.x, x, 0), land: -1 }; }
    const ox = x + (c.r[4] - .5) * .55, oy = y + (c.r[5] - .5) * .45, oz = (c.r[0] - .5) * .9;
    const home = io(seg(t, BACK + c.r[1] * 250, BACK + 550 + c.r[1] * 250));
    const after = t - start - dur, rattle = after > 0 && after < 380 ? Math.sin(after / 38) * (1 - after / 380) : 0;
    const bounce = after > 0 && after < 300 ? Math.sin(after / 300 * Math.PI) * .16 * (1 - after / 300) : 0;
    return {
      x: lerp(lerp(from.x, ox, p), x, home), y: lerp(lerp(from.y, oy, p), y, home), z: lerp(from.z, .09, inn(p)) + bounce,
      rx: from.rx * (1 - inn(p)) + rattle * .35, ry: from.ry * (1 - inn(p)) + rattle * (c.r[2] - .5) * .5, rz: lerp(lerp(from.rz, oz, p), 0, home), land: after,
    };
  };

  const draw = t => {
    const s = slow(t);
    const dark = io(seg(t, SLOW, SLOW + 900)) * (1 - io(seg(t, FALL, FALL + 900)));
    const born = out(seg(t, BORN, BORN + 900)), gone = io(seg(t, FALL - 250, FALL + 350));
    const power = born * (1 - gone);
    const pulling = io(seg(t, PULL, PULL + 900)) * (1 - io(seg(t, FALL - 100, FALL + 350)));

    bg.u.time.value = t / 1000; bg.u.alpha.value = .985 * dark; // 背景の渦は超スローにしない
    bg.u.sink.value = pulling; bg.m.visible = dark > .002; globalThis.__fxAmt = dark;
    // 漏斗の喉は、球の真後ろに見える場所へ（目の位置と球を結んだ先）
    if (bg.m.parent) {
      bg.m.parent.updateMatrixWorld(); const cam = bg.m.parent.worldToLocal(camera.position.clone()), k = (cam.z + 1.6) / (cam.z - C.z);
      eye.set(cam.x + (C.x - cam.x) * k, cam.y + (C.y - cam.y) * k, 0); eye.lerp(V(C.x, C.y, 0), +(QP.get('lp') ?? .12)); bg.m.position.set(eye.x, eye.y, 0);
    }
    vortex.begin();
    if (dark > .002) {
      const time = t / 1000;
      const put = (r, a, lift, size, rgb, al) => vortex.put(eye.x + Math.cos(a) * r, eye.y + Math.sin(a) * r, funnelZ(r) * (1 + pulling * .35) + lift, size, rgb, al * dark);
      // 光の筋：腕に沿って連なる粒（3層の高さ）
      for (let i = 0, n = LIGHT ? 36 : 54; i < n; i++) {
        const layer = i % 3, f = (H(i + 900) + time * (.06 + H(i + 901) * .09)) % 1;
        for (let k = 0; k < 11; k++) {
          const g = f - k * .012; if (g <= 0) break;
          const r = .35 + 8.5 * (1 - g) ** 1.7, a = (i % 6) / 6 * 6.283 + H(i + 902) * .7 - 2.4 * Math.log(r + .35) + time * (.28 + 1.5 / (r + .9));
          put(r, a, .25 + layer * .5 + (H(i + 903) - .5) * .3, (.11 - k * .007) * (.7 + layer * .3), i % 5 === 0 ? MINT : i % 2 ? AQUA : PALE, Math.sin(f * Math.PI) * (1 - k / 11) * .8);
        }
      }
      // もや：腕の上に浮く大きく薄いかたまり
      for (let i = 0, n = LIGHT ? 70 : 110; i < n; i++) {
        const f = (H(i + 1100) + time * .035) % 1, r = .8 + 7 * (1 - f) ** 1.5, a = (i % 3) / 3 * 6.283 + (H(i + 1101) - .5) * 1.1 - 2.4 * Math.log(r + .35) + time * (.28 + 1.5 / (r + .9));
        put(r, a, .2 + H(i + 1102) * 1.1, .6 + H(i + 1103) * 1.1, i % 3 ? DEEP : [.2, .55, 1.1], Math.sin(f * Math.PI) * .11);
      }
      // 沈んでいく粒
      for (let i = 0, n = LIGHT ? 230 : 380; i < n; i++) {
        const f = (H(i + 1300) + time * (.1 + H(i + 1301) * .14)) % 1, r = .25 + 7.5 * (1 - f) ** 1.6;
        const a = (i % 3) / 3 * 6.283 + (H(i + 1302) - .5) * 1.5 - 2.4 * Math.log(r + .35) + time * (.28 + 1.5 / (r + .9));
        put(r, a, .1 + H(i + 1303) ** 2 * 1.6, .02 + H(i + 1304) ** 3 * .1, i % 4 === 0 ? AQUA : PALE, Math.sin(f * Math.PI) * .9);
      }
    }
    vortex.end();

    let size = .64 * born * (1 + .025 * Math.sin(s * 5)) * (1 - inn(gone));
    for (const c of cards) if (c.destroy) { const d = t - (c.start + SUCK); if (d > 0 && d < 420) size *= 1 + .09 * Math.sin(d / 420 * Math.PI); }
    orb.g.position.copy(C); orb.g.scale.setScalar(Math.max(.001, size)); orb.g.visible = size > .01;
    orb.u.alpha.value = power; orb.u.time.value = s * 2;

    // 背景エフェクト：超スローの星の粒（吸い込み中は中心へ寄りながら尾を引く）
    stars.begin();
    for (let i = 0, n = LIGHT ? 420 : 700; i < n; i++) {
      const f = (H(i) + s * (.035 + H(i + 1) * .06)) % 1, k = pulling * f * f;
      const p = spiral(H(i + 2) * 6.283 + s * .08, k, 1 + H(i + 3) * 5.4, .2 + H(i + 4) * 2.8, 2.4);
      const tier = i % 23 === 0 ? 2 : i % 4 === 0 ? 1 : 0, twinkle = .75 + .25 * Math.sin(s * (3 + H(i + 6) * 7) + i);
      const size = tier === 2 ? .12 + H(i + 5) * .1 : tier === 1 ? .045 + H(i + 5) * .05 : .014 + H(i + 5) * .022;
      const tone = tier === 2 ? [2.6, 3, 3.6] : i % 6 === 0 ? AQUA : i % 7 === 0 ? MINT : PALE;
      stars.put(p.x, p.y, tier === 0 ? .08 + H(i + 4) * .7 : tier === 1 ? .6 + H(i + 4) * 1.5 : 1.4 + H(i + 4) * 1.9, size, tone, dark * Math.sin(Math.min(1, f * 1.05) * Math.PI) * twinkle * (tier ? 1 : .6));
      if (tier === 2) stars.put(p.x, p.y, 1.4 + H(i + 4) * 1.9, size * 3.6, AQUA, dark * Math.sin(Math.min(1, f * 1.05) * Math.PI) * twinkle * .13);
    }
    stars.end();

    // 球の周りの輝きと粒の渦：腕の濃淡と厚みで、輪には見せない
    swirl.begin();
    if (power > 0) for (let i = 0, n = LIGHT ? 850 : 1400; i < n; i++) {
      const u = (H(i + 10) + s * (.07 + H(i + 11) * .13)) % 1, q = u * u;
      const r = (.8 + (1 - q) * (1.7 + H(i + 12) * .9)) * (.45 + .55 * born);
      const g = (i % 4) / 4 * 6.283 + q * 4.6 + s * .55 + (H(i + 13) - .5) * .95;
      const thick = (H(i + 14) - .5) * (.3 + (1 - q) * .6), big = i % 12 === 0, hot = q * q;
      const tone = i % 6 === 0 ? MINT : i % 3 === 0 ? DEEP : AQUA;
      swirl.put(C.x + Math.cos(g) * r, C.y + Math.sin(g) * r * .93, C.z + thick + Math.sin(g) * r * .19,
        big ? .34 + H(i + 15) * .38 : .022 + H(i + 15) ** 2 * .085, [lerp(tone[0], 1.8, hot), lerp(tone[1], 2.2, hot), lerp(tone[2], 2.5, hot)],
        power * Math.sin(Math.min(1, u * 1.08) * Math.PI) * (big ? .12 : .82));
    }
    swirl.end();

    // サブ：盤から剥がれた光の筋が、中心へ引き伸ばされる
    streaks.begin();
    if (pulling > 0) for (let i = 0; i < 40; i++) {
      const head = (H(i + 200) + s * (.16 + H(i + 201) * .2)) % 1, sx = board.x + (H(i + 202) - .5) * board.w * 1.2, sy = board.y + (H(i + 203) - .5) * board.h * 1.1;
      const a = Math.atan2(sy - C.y, sx - C.x), R = Math.hypot(sx - C.x, sy - C.y), tone = i % 3 === 0 ? MINT : i % 3 === 1 ? AQUA : PALE;
      for (let n = 0; n < 16; n++) {
        const f = head - n * .018; if (f <= 0) break;
        const p = spiral(a, inn(f), R, .1, 1.9);
        streaks.put(p.x, p.y, p.z, (.075 - n * .0035) * (1 - f * .4), tone, pulling * (1 - n / 16) * Math.sin(head * Math.PI) * .85);
      }
    }
    streaks.end();

    // 札
    dustFx.begin();
    let land = 0;
    const place = (o, f, k, base) => { o.holder.position.set(f.x, f.y, f.z); o.holder.rotation.z = 0; o.holder.scale.set(1, 1, 1); o.card.rotation.set(f.rx, f.ry, base + f.rz); o.card.scale.setScalar(k); };
    cards.forEach(c => {
      const { x, y } = c.at;
      if (!c.destroy) {
        const f = settle(c, x, y, t);
        // 吸い込みの間は中心の方へ少し引かれて伸びる
        const th = Math.atan2(C.y - f.y, C.x - f.x), st_ = 1 + pulling * .22;
        if (pulling > 0 && f.land < 0) { f.x += Math.cos(th) * pulling * .22; f.y += Math.sin(th) * pulling * .22; }
        place(c, f, c.k, c.base);
        if (pulling > .001 && f.land < 0) { c.holder.rotation.z = th; c.holder.scale.set(st_, 1 / Math.sqrt(st_), 1); c.card.rotation.z -= th; }
        c.card.opacity(t >= 0 && t < END ? 1 : 0);
        if (f.land >= 0 && f.land < 450) { land = Math.max(land, 1 - f.land / 450); const e = f.land / 450; for (let n = 0; n < 12; n++) { const g = H(n + c.i * 30) * 6.283, r = .3 + out(e) * (.2 + H(n + 3) * .35); dustFx.put(f.x + Math.cos(g) * r, f.y + Math.sin(g) * r, .06 + H(n + 4) * .12, .06 + H(n + 5) * .14, [.5, .75, .75], (1 - e) * .5); } }
        return;
      }
      // 壊れる札：割れずに、中心へ長く伸びながら渦に乗って吸い込まれる
      const f = floating(c, x, y, Math.min(t, c.start)), p = seg(t, c.start, c.start + SUCK), pull = inn(p);
      const dx = f.x - C.x, dy = f.y - C.y, R = Math.hypot(dx, dy), a = Math.atan2(dy, dx), g = a + pull * 2.1, r = R * (1 - pull);
      f.x = C.x + Math.cos(g) * r; f.y = C.y + Math.sin(g) * r * (1 - .07 * pull); f.z = lerp(f.z, C.z, pull) + Math.sin(p * Math.PI) * .35;
      const th = g + Math.PI + pull * .6, stretch = 1 + io(seg(p, .12, .9)) * 3.4, small = 1 - io(seg(p, .55, 1)) * .93;
      place(c, f, c.k * small, c.base);
      if (p > 0) { const k = io(seg(p, 0, .3)); c.holder.rotation.z = th * 1; c.holder.scale.set(1 + (stretch - 1), 1 / Math.sqrt(stretch), 1); c.card.rotation.set(f.rx * (1 - k), f.ry * (1 - k), c.base + f.rz - th); }
      c.card.opacity(t >= 0 && p < 1 ? 1 - seg(p, .9, 1) : 0);
      if (p > .05 && p < 1) for (let n = 1; n < 18; n++) { const q = inn(Math.max(0, p - n * .022)), gg = a + q * 2.1, rr = R * (1 - q); dustFx.put(C.x + Math.cos(gg) * rr + (H(n + c.i) - .5) * .18, C.y + Math.sin(gg) * rr + (H(n + c.i + 1) - .5) * .18, lerp(1, C.z, q), .13 - n * .006, n % 2 ? AQUA : PALE, (1 - n / 18) * .65); }
      // 吸い込まれた後、光が持ち主の墓地へ
      const go = seg(t, c.start + SUCK, c.start + SUCK + 900);
      if (go > 0 && go < 1) for (let n = 0; n < 24; n++) {
        const e = io(Math.max(0, Math.min(1, go * 1.25 - n * .01)));
        dustFx.put(lerp(C.x, c.gy.x, e) + (H(n + c.i * 9) - .5) * .25 * (1 - e), lerp(C.y, c.gy.y, e) + (H(n + c.i * 9 + 1) - .5) * .25 * (1 - e), lerp(C.z, .15, e) + Math.sin(e * Math.PI) * .6, (n % 6 ? .06 : .2) * (1 - n / 40), n % 2 ? MINT : AQUA, Math.sin(go * Math.PI) * (1 - n / 28));
      }
    });
    // 墓地に光が届いた所：立体の光の粒がふわっと散る（線の枠は使わない）
    for (const c of cards) if (c.destroy) {
      const e = seg(t, c.start + SUCK + 700, c.start + SUCK + 1350);
      if (e > 0 && e < 1) for (let n = 0; n < 16; n++) { const g = H(n + c.i * 17) * 6.283, r = Math.sqrt(H(n + c.i * 17 + 1)) * (.18 + out(e) * .34); dustFx.put(c.gy.x + Math.cos(g) * r, c.gy.y + Math.sin(g) * r, .1 + H(n + c.i * 17 + 2) * .5 + e * .3, .05 + H(n + c.i * 17 + 3) * (n % 5 ? .08 : .3), n % 2 ? AQUA : MINT, (1 - e) * (n % 5 ? .85 : .25)); }
    }
    dustFx.end();

    // 発動した札：手札から魔法・罠の場所へ → 一緒に浮いて落ち、戻ってから墓地へ
    if (cast) {
      const { from, to, gy } = ctx.cast, inK = ctx.cast.placed ? 1 : io(seg(t, 0, 650)), outK = STAY() ? 0 : io(seg(t, END - 650, END - 40));
      const f = !ctx.cast.placed && t < 650 ? floating(cast, to.x, to.y, 0) : settle(cast, to.x, to.y, Math.max(0, t));
      const k = to.w / CW;
      if (inK < 1) { const hop = Math.sin(inK * Math.PI) * 1.8; place(cast, { x: lerp(from.x, to.x, inK), y: lerp(from.y, to.y, inK), z: .09 + hop, rx: hop * .18, ry: 0, rz: 0 }, lerp(from.w, to.w, inK) / CW, 0); }
      else if (outK > 0) { const hop = Math.sin(outK * Math.PI) * 1.4; place(cast, { x: lerp(to.x, gy.x, outK), y: lerp(to.y, gy.y, outK), z: .09 + hop, rx: hop * .18, ry: 0, rz: 0 }, lerp(to.w, gy.w, outK) / CW, 0); }
      else place(cast, f, k, 0);
      cast.card.opacity(t >= 0 && outK < 1 ? 1 : 0);
    }

    // 揺れ：始まりの小刻みな揺れ → 超スロー中はゆっくり小さく → 着地の小さな揺れ
    const shiver = .034 * io(seg(t, 0, 250)) * (1 - io(seg(t, SLOW, SLOW + 700)));
    const quake = pulling * (.085 + .03 * Math.sin(t / 47) * Math.sin(t / 131));
    st.render(Math.max(shiver, quake, .04 * land));
  };

  const layout = (W, H_, buf) => { st.layout(W, H_, buf); C.set(board.x, board.y + +(QP.get('cy') ?? -4), +(QP.get('cz') ?? 2.9)); };
  return {
    // 効果音の時刻（秒）：消える・落ちる・枠へ戻る。x は左右の位置（-1〜1）
    cues: (() => {
      const side = c => Math.max(-.8, Math.min(.8, ((c.at ? c.at.x : ctx.cast.to.x) - board.x) / (board.w / 2 || 1)));
      const rest = [...cards.filter(c => !c.destroy), ...(cast ? [cast] : [])];
      return {
        end: END / 1000, fall: FALL / 1000, lastIn: lastIn / 1000,
        gone: cards.filter(c => c.destroy).map(c => (c.start + SUCK) / 1000),
        get falls() { return rest.map(c => ({ at: (FALL + c.r[2] * 520 + 430 + c.r[3] * 200) / 1000, x: side(c) })); },
        get home() { return rest.map(c => ({ at: (BACK + c.r[1] * 250 + 480) / 1000, x: side(c) })); },
      };
    })(),
    end: END, breaks: [], layout, draw, low: [bg.m, vortex.mesh, stars.mesh],
    arrive: list.map(c => c.destroy ? FIRST + list.filter(x => x.destroy).indexOf(c) * STEP + SUCK + 800 : null),
    light: t => 1 - .62 * io(seg(t, SLOW, SLOW + 900)) * (1 - io(seg(t, FALL, FALL + 900))),
    /** 盤の枠が中心へ引き伸ばされる強さ（0〜1）と中心 */
    pull: t => ({ k: io(seg(t, PULL, PULL + 1200)) * (1 - io(seg(t, FALL - 100, FALL + 600))), x: C.x, y: C.y }),
    warm: [300, BORN, 3900, 5000, FALL + 500, BACK + 300],
  };
}
