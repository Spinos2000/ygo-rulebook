// 【中間版・聖なるバリア －ミラーフォース－（演出 12-20）】点々版（lab-mirror45d.js）の写し。点々版は環境の層を平らな点の絵にしたが、この版は立体も残し、その立体の描く式に電子の質感（点の窓・走査線・ふちの点）を足す（lab-mid-kit.js）。卓は電子盤のまま、環境を真上から撮った点の光は弱めに敷く。
// 【点々版・ミラーフォース（演出 12-20）】lab-mirror45.js の写し。動きと流れはそのまま。背景の空・渦・光の粒・もやは、電子盤の点々で描く（背景の層を真上から撮って点の光にする。lab-battle45fm.js）。札・モンスター・割れなどは立体のまま。
// 聖なるバリア －ミラーフォース－（段階①アニメーション、効果音は次の段階）。傾く卓の見本 lab-45.html?card=mirror で使う。
// 守る範囲は自分の側ぜんぶを覆う見えないドーム。赤い激しい攻撃がドームの上を滑って四方八方へ飛び散り（押し合い）、形が間接的に見える → 弾いた光が無数の粒になって相手の攻撃表示モンスターへ降り注ぎ1体ずつ壊す → 最後に攻撃してきたモンスターが壊れる
// 6素材：メイン背景＝暗い青紫の空と風／背景エフェクト＝彗星の通り道の光の粒・熱で揺らぐ空気／メインオブジェクト＝赤い彗星（光の頭と尾）／その横＝当たった付近に青く光るバリアの表面／サブ＝飛び散る粒・降り注ぐ光・破片／メインエフェクト＝当たった瞬間と最後の閃光、画面と札の揺れ
import { THREE, LIGHT } from './lab-3d.js';
import { seg, io, out, inn, lerp, SEEDS } from './lab-common.js';
import { begin, stage, tex, makeCard, CW, CH, cardBack, at3d, V } from './lab-momo.js?v=20261205230933';
import { softMotes } from './lab-soft.js';
import { digi } from './lab-mid-kit.js?v=20270212000000';
const SKYK = .85;   // 大きな背景（空・地面・水）は、卓の点が透けて見える程度に立体でも残す（前の3Dの量を保つ）
const STAY = () => !!globalThis.__fx3d?.stay; // 見本だけ：墓地（除外）の置き場へ運ぶ所を止める（共通の墓地の演出 lab-grave45.js に置きかえる・12-14）

const BAR = 800, CHARGE = 1500, FIRE = 2100, HIT = 2500, QUIT = 4300, RET = 4600, THIN = 3000, FIRST = 3300, STEP = 450;
const R = .21; // 攻撃と返す光の太さ（同じ）
const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };
const RAIN = [[.5, .8, 2.2], [.8, .5, 2.0], [.4, 1.0, 2.4], [1.0, .7, 2.2], [.6, 1.1, 2.0]], RAIN_HAZE = [[.05, .12, .45], [.15, .08, .5], [.08, .2, .6], [.2, .1, .5], [.1, .15, .55]];
const WHITE = [2.4, 2.1, 1.6], RED = [2.4, .07, .04], ORG = [2.4, .45, .2], ORG2 = [2.1, .12, .06];
const PALE = [1.35, 1.8, 2.5], BLUE = [.35, .95, 2.2], ICE = [.8, 1.55, 2.2], WARM = [2.2, .1, .05], EMBER = [1.6, .05, .03], GOLD = [2.4, 1.5, 1.3];
const NOISE = `float hash(vec3 p){ p = fract(p * .1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
  float noise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }`;

/** メイン背景：虹色の立体的な空間。青緑・水色・紫・淡い橙がゆるく混ざり、球体の周りが明るく、遠くへ深くなる */
function space(scene) {
  const u = { time: { value: 0 }, alpha: { value: 0 }, fill: { value: 0 }, center: { value: new THREE.Vector2() }, hitP: { value: new THREE.Vector2() }, retP: { value: new THREE.Vector2() }, hitK: { value: 0 }, retK: { value: 0 }, red: { value: 0 }, blue: { value: 0 }, shock: { value: -1 }, shk: { value: 0 }, shockP: { value: new THREE.Vector2() } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(34, 42, LIGHT ? 56 : 100, LIGHT ? 72 : 132), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    // 色は点で計算して間を埋める（画面いっぱいの1画素ごとの計算をしない＝軽い）
    vertexShader: `varying vec3 c; uniform float time, fill, hitK, retK, red, blue, shock, shk; uniform vec2 center, hitP, retP, shockP; ${NOISE}
      float cloud(vec2 p){ return noise(vec3(p * .45 + vec2(0., time * .35), time * .12)) * .65 + noise(vec3(p * 1.2 + vec2(0., time * .6), 3.)) * .35; }
      void main(){ vec2 q = position.xy; float n = cloud(q), lit = clamp(1. + (n - cloud(q + vec2(0., .5))) * 2.4, .45, 1.7);
        float far = smoothstep(-5.5, 6.5, q.y + (n - .5) * 3.);
        float wisp = smoothstep(.45, .8, noise(vec3(q.x * 1.6, q.y * .55 + time * .8, time * .2)) * .6 + n * .4);
        // 暗く深い青〜紫の空間。攻撃が当たる所と跳ね返る所だけが明るく浮かび、熱で空気が揺らぐ
        vec2 d1 = q - hitP, d2 = q - retP, ab = retP - hitP; float sl = clamp(dot(q - hitP, ab) / max(.01, dot(ab, ab)), 0., 1.), dl = length(q - hitP - ab * sl);
        float hz = hitK * exp(-dot(d1, d1) / (2.4 + hitK * 3.)), rz = retK * (exp(-dot(d2, d2) / (2.6 + retK * 3.)) + .55 * exp(-dl * dl / 1.3));
        float hue = clamp(.5 + .5 * sin(q.x * .25 + q.y * .2 + n * 3. + time * .1), 0., 1.);
        float depth = .35 + .65 * smoothstep(-6., 6., q.y + (n - .5) * 3.);
        c = mix(vec3(.008, .035, .2), vec3(.02, .07, .32), n) * depth * (.75 + wisp * .2) * fill; // 星も星雲もない、深い青の空気
        c += (vec3(1.3, .1, .05) * hz + vec3(.3, .7, 1.9) * rz) * (.55 + wisp * .5) * fill;
        vec2 ds = q - shockP, dc = q - center; float r1 = length(ds) + (noise(vec3(q * .6, time * 1.3)) - .5) * 1.3;
        float wv = shock < 0. ? 0. : sin(r1 * 2.3 - shock * 15.) * exp(-r1 * .26) * exp(-shock * 1.5);
        c += (vec3(1.1, .05, .03) * red * .7 * exp(-dot(d2, d2) / 14.) + vec3(.03, .22, 1.3) * blue * exp(-dot(dc, dc) / 24.)) * (.6 + wisp * .5) * fill;
        c *= lit * (1. + wv * shk * 1.1);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(q, -(1. - n) * 1.8 - .25 + (hz + rz) * sin(q.x * 3. + q.y * 2. - time * 9.) * .12 + wv * shk * .45, 1.); }`,
    fragmentShader: `varying vec3 c; uniform float alpha; void main(){ gl_FragColor = vec4(c, alpha); }` }));
  m.renderOrder = -3; m.frustumCulled = false; scene.add(m);
  return { m, u };
}

/** 液体のような半透明の球体。表面そのものがゆれ、当たると当たった所から波打つ（輪の線は描かない）。奥の面と手前の面の2枚 */
function barrier(scene) {
  const group = new THREE.Group(); scene.add(group);
  const u = { time: { value: 0 }, alpha: { value: 0 }, hit: { value: V(0, 1, 0) }, force: { value: 0 }, dent: { value: 0 }, core: { value: 0 } };
  const geo = new THREE.SphereGeometry(1, LIGHT ? 56 : 88, LIGHT ? 40 : 60);
  for (const [side, power, order] of [[THREE.BackSide, .55, 1.4], [THREE.FrontSide, 1, 1.5]]) {
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ...u, power: { value: power } }, transparent: true, depthWrite: false, side,
      vertexShader: `varying vec3 n, e, o; varying float vflow, vwave; uniform float time, force, dent; uniform vec3 hit; ${NOISE}
        float surf(vec3 d, out float wv){
          float slow = noise(d * 1.8 + vec3(0., time * .7, time * .4)) - .5, fine = noise(d * 3.6 - vec3(time * .9, 0., time * .6)) - .5;
          float a = acos(clamp(dot(d, hit), -1., 1.)), bend = noise(d * 2.6 + time * 1.3) * 2.6; // 波の間隔と向きは液面の乱れでくずす
          wv = force * sin(a * 11. - time * 17. + bend * 2.) * exp(-a * .95);
          return 1. + slow * .012 + fine * .006 + wv * .15 - dent * .2 * exp(-a * a * 5.); }
        void main(){ vec3 d = normalize(position), t = normalize(cross(d, abs(d.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), b = cross(d, t); float w0, w1;
          float r = surf(d, w0); vec3 p = d * r, d1 = normalize(d + t * .05), d2 = normalize(d + b * .05);
          vec3 nn = normalize(cross(d1 * surf(d1, w1) - p, d2 * surf(d2, w1) - p));
          if(dot(nn, d) < 0.) nn = -nn;
          o = d; vwave = w0; vflow = noise(d * 2.2 + vec3(time * .35, -time * .55, 0.)) * .65 + noise(d * 5. + time * .8) * .35;
          vec4 mv = modelViewMatrix * vec4(p, 1.); n = normalize(normalMatrix * nn); e = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 n, e, o; varying float vflow, vwave; uniform float alpha, force, power, core; uniform vec3 hit;
        void main(){ vec3 nn = normalize(n), v = normalize(e); if(!gl_FrontFacing) nn = -nn;
          float f = abs(dot(nn, v)), rim = pow(1. - f, 2.1);
          float s1 = pow(max(0., dot(nn, normalize(vec3(-.45, .6, .65)))), 26.), s2 = pow(max(0., dot(nn, normalize(vec3(.6, -.2, .75)))), 60.);
          float vein = smoothstep(.62, .85, vflow) * .5;
          float near = force * pow(max(0., dot(o, hit)), 5.);
          float crest = smoothstep(.1, .8, vwave), trough = smoothstep(.1, .8, -vwave);
          vec3 c = mix(vec3(.03, .28, 1.), vec3(.2, .62, 1.3), f * .5 + core * .3);
          c += vec3(.2, .55, 1.3) * rim + vec3(.75, 1.05, 1.6) * (s1 + s2 * .8) + vec3(.1, .4, .95) * vein + vec3(1.25, 1.1, .85) * (near * .55 + crest * .6);
          c *= 1. - trough * .62;
          float a = .06 + rim * .7 + vein * .14 + s1 * .55 + s2 * .45 + near * .22 + crest * .4 + trough * .38;
          gl_FragColor = vec4(c, clamp(a * power, 0., .85) * alpha); }` }));
    m.renderOrder = order; group.add(m);
  }
  return { group, u };
}

/** 厚みのある光の束：芯・中ほど・外のにじみの3層。ふちは線にせず、流れる濃淡を持つ */
function beam(scene, core, mid, outer, order = 2.2, seg_ = LIGHT ? 14 : 22) {
  const group = new THREE.Group(); scene.add(group);
  const u = { time: { value: 0 }, alpha: { value: 0 }, len: { value: 1 }, wig: { value: 0 }, inv: { value: 1 }, seed: { value: 0 } };
  const geo = new THREE.CylinderGeometry(1, 1, 1, seg_, LIGHT ? 26 : 40, true);
  [[.45, core, 1.1, .95], [1, mid, 1.6, .75], [1.9, outer, 2.8, .45]].forEach(([k, col, soft, op], i) => {
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ...u, wide: { value: k }, tint: { value: new THREE.Vector3(...col) }, soft: { value: soft }, op: { value: op }, phase: { value: i * 2.3 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `varying vec3 n, e; varying float run; uniform float time, len, phase, wig, inv, seed, wide; ${NOISE}
        void main(){ float h = (position.y + .5) * len;
          run = noise(vec3(position.x * 2., position.z * 2., h * 2.2 - time * 9. + phase));
          float swell = 1. + (noise(vec3(position.x * 1.5, h * 2.6 - time * 7., position.z * 1.5 + phase)) - .5) * .55;
          float tip = smoothstep(0., .07, .5 - abs(position.y)) * .75 + .25;
          float s = position.y + .5, amp = wig * sin(s * 3.14159) * inv / wide; // うねり：根元と先は動かさず、間だけ波打つ
          vec2 sway = vec2(sin(s * 8.5 - time * 9. + seed), cos(s * 6. - time * 7. + seed * 1.7)) * amp;
          vec4 mv = modelViewMatrix * vec4(position.x * swell * tip + sway.x, position.y, position.z * swell * tip + sway.y, 1.);
          n = normalize(normalMatrix * vec3(position.x, 0., position.z)); e = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 n, e; varying float run; uniform vec3 tint; uniform float alpha, soft, op;
        void main(){ float f = pow(abs(dot(normalize(n), normalize(e))), soft);
          gl_FragColor = vec4(tint * (.65 + run * .8), alpha * op * f * (.5 + run * .7)); }` }));
    m.scale.set(k, 1, k); m.renderOrder = order + i * .01; m.frustumCulled = false; group.add(m);
  });
  const dir = new THREE.Vector3(), up = V(0, 1, 0);
  /** from → to、太さ r、濃さ a */
  return (from, to, r, a, time, wig = 0, seed = 0) => {
    dir.copy(to).sub(from); const len = dir.length();
    group.visible = a > .01 && len > .05 && r > .002;
    if (!group.visible) return;
    group.position.copy(from).addScaledVector(dir, .5); group.quaternion.setFromUnitVectors(up, dir.divideScalar(len));
    group.scale.set(r, len, r); u.alpha.value = a; u.time.value = time; u.len.value = len; u.wig.value = wig; u.inv.value = 1 / r; u.seed.value = seed;
  };
}

/** 六角形パネルの球：正二十面体を細かく割った点の双対（サッカーボール状。六角形＋12個の五角形）。パネルごとに厚みと隙間があり、球面に沿って曲がる */
function hexSphere(detail) {
  const ico = new THREE.IcosahedronGeometry(1, detail).toNonIndexed ? new THREE.IcosahedronGeometry(1, detail) : null, pa = ico.attributes.position;
  const key = i => pa.getX(i).toFixed(4) + ',' + pa.getY(i).toFixed(4) + ',' + pa.getZ(i).toFixed(4), vid = new Map(), verts = [], faces = [];
  for (let f = 0; f < pa.count; f += 3) { const ids = [0, 1, 2].map(k => { const kk = key(f + k); if (!vid.has(kk)) { vid.set(kk, verts.length); verts.push(new THREE.Vector3(pa.getX(f + k), pa.getY(f + k), pa.getZ(f + k)).normalize()); } return vid.get(kk); });
    faces.push({ ids, c: new THREE.Vector3().add(verts[ids[0]]).add(verts[ids[1]]).add(verts[ids[2]]).normalize() }); }
  const around = verts.map(() => []); faces.forEach(f => f.ids.forEach(i => around[i].push(f.c)));
  const pos = [], R = [], E = [], C = [], P = [], idx = [], GAP = .9, TH = .93;
  const add = (p, r, e, c, id) => { pos.push(p.x, p.y, p.z); R.push(r); E.push(e); C.push(c.x, c.y, c.z); P.push(id); return R.length - 1; };
  verts.forEach((c, vi) => {
    const t1 = Math.abs(c.y) < .9 ? new THREE.Vector3(0, 1, 0).cross(c).normalize() : new THREE.Vector3(1, 0, 0).cross(c).normalize(), t2 = c.clone().cross(t1);
    const cs = around[vi].map(f => ({ f, a: Math.atan2(f.dot(t2), f.dot(t1)) })).sort((x, y) => x.a - y.a).map(o => c.clone().lerp(o.f, GAP).normalize());
    const id = ((vi * 37) % verts.length) / verts.length, ci = add(c, 1, 0, c, id), top = cs.map(p => add(p, 1, 1, c, id)), low = cs.map(p => add(p, TH, 1, c, id));
    for (let k = 0; k < cs.length; k++) { const k2 = (k + 1) % cs.length; idx.push(ci, top[k], top[k2], top[k], low[k], top[k2], top[k2], low[k], low[k2]); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(R, 1)); g.setAttribute('aEdge', new THREE.Float32BufferAttribute(E, 1));
  g.setAttribute('aCtr', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aPid', new THREE.Float32BufferAttribute(P, 1)); g.setIndex(idx); return g;
}

/** 大きな球のバリア：六角形パネルの集合。陰影（上・手前からの光）・手前と奥の二重の面・パネルの縁の光。当たった所から光の波がパネルを伝わる。卓との接地の光と影つき */
function domeGlow(scene, dome, hitD) {
  const u = { time: { value: 0 }, alpha: { value: 0 }, shell: { value: 0 }, force: { value: 0 }, build: { value: 0 }, hitT: { value: -1 }, hitD: { value: hitD }, sc: { value: V(dome.a, dome.b, dome.z) } };
  const geo = hexSphere(LIGHT ? 4 : 6);
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `attribute float aR, aEdge, aPid; attribute vec3 aCtr; varying vec3 n, e; varying float ang, edge, ap, wp, flow; uniform float time, force, build, hitT; uniform vec3 hitD, sc; ${NOISE}
      void main(){ vec3 d = normalize(position); ang = acos(clamp(dot(d, hitD), -1., 1.)); float angC = acos(clamp(dot(aCtr, hitD), -1., 1.));
        float bend = noise(d * 2.4 + time * .8) * 2.6, vw = force * sin(ang * 13. - time * 19. + bend * 2.) * exp(-ang * 2.1);
        float Rv = .25 + build * .85; ap = smoothstep(Rv, Rv * .55, angC) * step(.01, build);                                   // 当たった点の周りのパネルだけが現れる（球全体は見えない）
        float fm = mod(hitT * 1.7, 1.4); wp = force * (hitT < 0. ? 0. : exp(-pow((angC - fm) * 4., 2.)) * 1.1) + force * exp(-angC * angC * 28.) * .8; // 当たった所から球面に沿って伝わる光の波
        flow = .5 + .5 * sin(time * 1.7 + aPid * 40. + aCtr.y * 3.);                                                           // ゆっくり脈打つ光の流れ
        vec4 mv = modelViewMatrix * vec4(d * (aR * (1. + vw * .05) + (1. - ap) * .22) * sc, 1.); n = normalize(normalMatrix * normalize(d / sc)); e = -mv.xyz; edge = aEdge; gl_Position = ap < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * mv; } // 見えないパネルは描かない`,
    fragmentShader: `varying vec3 n, e; varying float ang, edge, ap, wp, flow; uniform float alpha, shell;
      void main(){ bool fr = gl_FrontFacing; vec3 nn = normalize(n), v = normalize(e); if (!fr) nn = -nn;
        float ndv = abs(dot(nn, v)), rim = pow(1. - ndv, 1.6), core = exp(-ang * ang * 28.);
        vec3 L = normalize(vec3(-.35, .6, .72)), hv = normalize(L + v); float dif = max(dot(nn, L), 0.);
        float sp1 = pow(max(dot(nn, hv), 0.), 12.) * .35, sp2 = pow(max(dot(nn, hv), 0.), 100.) * .7;
        float ed = pow(edge, 3.);                                                                                              // パネルの縁は明るい青白い光
        float face = (fr ? .025 + dif * .05 : .018 + (1. - dif) * .018) + flow * .012;   // 面はよく透ける
        float sh = (face * (1. - ed * .4) + ed * (fr ? 1.5 : .8) + rim * .25 + (fr ? sp1 + sp2 : 0.) + wp * .35 * (.5 + ed) + alpha * core * .5 * (.5 + ed)) * shell * ap * .28;
        vec3 col = fr ? mix(vec3(.05, .3, 1.9), vec3(.35, .9, 2.4), dif) : vec3(.03, .14, 1.1);
        col = mix(col, vec3(.8, 1.5, 2.5), clamp(ed * .5 + sp1 + sp2 + wp * .5, 0., 1.));
        gl_FragColor = vec4(col, min(1., sh)); }` }));
  m.renderOrder = 1.9; m.frustumCulled = false; m.position.copy(dome.c); scene.add(m);
  // 卓との接地：卓の面に沿った楕円の、青い光（ふちの無いやわらかな光）と影
  const gu = { alpha: { value: 0 } };
  const gp = (blend, frag, order) => { const g = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: gu, transparent: true, depthWrite: false, depthTest: false, blending: blend,
    vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: frag }));
    g.position.set(dome.c.x, dome.c.y, .02); g.scale.set(dome.a * .98, dome.b * .98, 1); g.renderOrder = order; g.frustumCulled = false; scene.add(g); return g; };
  const shadow = gp(THREE.NormalBlending, 'varying vec2 p; uniform float alpha; void main(){ float r = length(p); gl_FragColor = vec4(0., 0., .03, alpha * .42 * smoothstep(1., .25, r) * (1. - smoothstep(.9, 1., r))); }', 1.7);
  const lit = gp(THREE.AdditiveBlending, 'varying vec2 p; uniform float alpha; void main(){ float r = length(p); float g = exp(-r * r * 2.2) * .1 + smoothstep(.55, .95, r) * (1. - smoothstep(.95, 1., r)) * .12; gl_FragColor = vec4(.1, .5, 2.2, alpha * g); }', 1.75);
  return { m, u, gu, ground: [shadow, lit] };
}

/** 閃光：平らな円ではなく、ふちの無い立体の光のかたまり */
function glow(scene, col, order = 4) {
  const u = { alpha: { value: 0 }, tint: { value: new THREE.Vector3(...col) } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 n, e; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); n = normalize(normalMatrix * normal); e = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 n, e; uniform vec3 tint; uniform float alpha; void main(){ float f = pow(abs(dot(normalize(n), normalize(e))), 3.2); gl_FragColor = vec4(tint, alpha * f); }' }));
  m.renderOrder = order; scene.add(m);
  return (p, s, a) => { m.visible = a > .005 && s > .01; if (!m.visible) return; m.position.copy(p); m.scale.setScalar(s); u.alpha.value = a; };
}

/** targets：壊れる札（相手の攻撃表示モンスター）[{ at, face, gy, to, attacker }]／cast：{ face, from, to, gy } */
export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene, camera } = st;
  let ENV = false; const addOrig = scene.add.bind(scene); scene.add = (...os) => { for (const o of os) if (ENV || o.renderOrder < 0) o.traverse(c => (c.layers.enable(3), digi(c.material))); return addOrig(...os); };   // 空・渦・光の粒など背景の層は、普通の絵には描かず、点々の地図（層3）にだけ描く
  const ENVW = fn => (...a) => { ENV = true; try { return fn(...a); } finally { ENV = false; } };
  const board = at3d(ctx.board) || { x: 0, y: 0, w: 5.6, h: 8 };
  const list = ctx.targets || [];
  const at = list.findIndex(c => c.attacker), main = at < 0 ? 0 : at;   
  const others = list.map((c, i) => i).filter(i => i !== main).sort((a, b) => list[a].at.x - list[b].at.x);
  const LASTB = FIRST + Math.max(0, others.length - 1) * STEP, FINAL = RET + 1300, END = FINAL + 2300;
  const brk = list.map((c, i) => i === main ? FINAL : FIRST + others.indexOf(i) * STEP);

  /* 相手が使った時（ctx.foe）：土台が部品の立体を盤の中心で半回転する。渡される場所は点対称にしてあるので流れはそのままで、
     札の向き・背景の向き・手札の手前に出さない側だけを直す */
  const flip = ctx.foe ? Math.PI : 0, S = ctx.foe ? -1 : 1;
  const keep_ = y => (ctx.foe ? Math.min(board.y + board.h * .55, y) : Math.max(board.y - board.h * .55, y));   // 自分の手札の手前には出さない
  const back = tex(cardBack()), dot = SEEDS;
  const bg = ENVW(space)(scene); bg.m.rotation.z = flip; digi(bg.m.material, SKYK, .3);
  const drift = ENVW(softMotes)(scene, LIGHT ? 40 : 55, { order: -1 });
  const haze = ENVW(softMotes)(scene, 30, { order: -2 });

  // 守る範囲は、自分の側ぜんぶを覆う見えないドーム（半楕円体）。見えるのは、赤い攻撃がドームの上を滑って四方八方へ飛び散る様子だけ（直接攻撃でも、モンスターへの攻撃でも同じ）
  const guard = ctx.guard || { at: { x: board.x, y: board.y - 1.3, w: .8, h: 1.1 } };
  const attacker = list[main] ? list[main].at : { x: 0, y: board.y + 1.6, w: .8, h: 1.1 };
  const muzzle = V(attacker.x, attacker.y, .75);
  const dome = { c: V(board.x, guard.at.y - 1.15, 0), a: Math.min(board.w * .55, 3.1), b: 2.7, z: 2.6 }; // 自分のフィールドぜんぶを包む大きな球（奥の半分は札の後ろ、手前の半分は札の前。プレイヤーを守る）
  const onDome = (v, o) => o.set(dome.c.x + v.x * dome.a, dome.c.y + v.y * dome.b, Math.max(0, v.z) * dome.z + .03);
  const d0 = V((muzzle.x - dome.c.x) / dome.a, (muzzle.y - dome.c.y) / dome.b, .55).normalize();
  const t1 = V(0, 0, 1).cross(d0).normalize(), t2 = d0.clone().cross(t1);
  const impact = onDome(d0, V(0, 0, 0)), W3 = V(0, 0, 0);
  const dg = domeGlow(scene, dome, d0);
  const n0 = V(d0.x / dome.a, d0.y / dome.b, d0.z / dome.z).normalize(), inc = impact.clone().sub(muzzle).normalize();
  const refl = inc.clone().addScaledVector(n0, -2 * inc.dot(n0)); if (refl.z < .15) refl.z = .15 + Math.abs(refl.z) * .5; refl.normalize();
  const NC = LIGHT ? 20 : 32, TL = LIGHT ? 6 : 7, comet = ENVW(softMotes)(scene, NC * (TL + 12) + 80, { order: 3.1 });
  const shockP = ENVW(softMotes)(scene, LIGHT ? 110 : 170, { order: 3.15 }), bl = ENVW(softMotes)(scene, LIGHT ? 90 : 130, { order: 3.16 });
  const swirl = ENVW(softMotes)(scene, LIGHT ? 180 : 260, { order: 3 });
  const blast = ENVW(softMotes)(scene, LIGHT ? 90 : 140, { order: 3.4 }), bang = glow(scene, [2.3, 1.6, 1.2], 4.1);
  const sparks = ENVW(softMotes)(scene, LIGHT ? 320 : 420, { order: 3.2 });

  const attack = beam(scene, [2.4, 1.7, 1.5], [2.3, .22, .1], [1.1, .04, .02]); // 攻撃の色：赤が主役、白を添える
  // 弾かれて、軸に沿って（真横・真上・斜め）まっすぐ跳ね返る太い光の棒6本
  const LZ = Array.from({ length: 6 }, (_, i) => HIT + 250 + i * 250), LD = [[1, 0], [0, 1], [-1, 0], [1, 1], [-1, 1], [1, .3]], lz = LZ.map(() => beam(scene, [2.4, 2., 1.7], [2.3, .42, .16], [1.1, .09, .03], 2.25));
  const reply = beam(scene, [1.15, 1.6, 2.1], [.12, .65, 1.7], [.02, .14, .75], 2.3);
  const N = LIGHT ? 7 : 9, thin = []; // 細い光線は、降り注ぐ光の粒（rain）に置き換えた
  const rain = ENVW(softMotes)(scene, LIGHT ? 120 : 170, { order: 3.3 });
  const flash = glow(scene, [1.7, 1.9, 2.3]), boom = glow(scene, [1.5, 1.8, 2.4]), charge = glow(scene, [2.2, .85, .12], 2.6), seed = glow(scene, [2., .5, .3], 2.7);

  const make = face => { const holder = new THREE.Group(), card = makeCard(tex(face), back); holder.add(card); holder.rotation.z = flip; scene.add(holder); return { holder, card, face }; };
  // 壊れる札と、その破片（札の絵のまま割れる）
  const NX = 3, NY = 4;
  const foes = list.map((c, i) => {
    const o = make(c.face), map = tex(c.face), k = Math.min(c.at.w, c.at.h) / CW;
    const P = [], shards = [];
    for (let j = 0; j <= NY; j++) for (let n = 0; n <= NX; n++) { const s = dot[(i * 40 + j * (NX + 1) + n) % 400]; P.push([(n / NX - .5) * CW + (n && n < NX ? (s[0] - .5) * CW / NX * .7 : 0), (j / NY - .5) * CH + (j && j < NY ? (s[1] - .5) * CH / NY * .7 : 0)]); }
    const side = new THREE.MeshStandardMaterial({ color: 0xcdbb92, roughness: .5, transparent: true });
    const skin = new THREE.MeshBasicMaterial({ map, transparent: true });
    for (let j = 0; j < NY; j++) for (let n = 0; n < NX; n++) {
      const q = [j * (NX + 1) + n, j * (NX + 1) + n + 1, (j + 1) * (NX + 1) + n + 1, (j + 1) * (NX + 1) + n];
      for (const tri of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) {
        const pts = tri.map(v => P[v]), cx = (pts[0][0] + pts[1][0] + pts[2][0]) / 3, cy = (pts[0][1] + pts[1][1] + pts[2][1]) / 3;
        const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x - cx, y - cy)));
        const geo = new THREE.ExtrudeGeometry(shape, { depth: .045, bevelEnabled: false });
        const p = geo.attributes.position, uv = geo.attributes.uv;
        for (let v = 0; v < p.count; v++) uv.setXY(v, (p.getX(v) + cx) / CW + .5, (p.getY(v) + cy) / CH + .5);
        const m = new THREE.Mesh(geo, [skin, side]); m.visible = false; scene.add(m);
        shards.push({ m, cx, cy, s: dot[(i * 61 + shards.length * 3 + 9) % 400] });
      }
    }
    return { ...c, ...o, i, k, base: c.at.w > c.at.h ? Math.PI / 2 : 0, shards, skin, side, at_: brk[i] };
  });
  const cast = ctx.cast ? make(ctx.cast.face) : null;

  const place = (o, x, y, z, rx, ry, rz, k) => { o.holder.position.set(x, y, z); o.card.rotation.set(rx, ry, rz); o.card.scale.setScalar(k); };
  const A = new THREE.Vector3(), B = new THREE.Vector3(), E = new THREE.Vector3();
  const rowY = list.length ? list.reduce((a, c) => a + c.at.y, 0) / list.length : attacker.y;

  /** 細い光の先：盤の相手側を左右に何往復もし、壊す瞬間はその札へ向く */
  const aim = (j, t, p) => {
    const s = (t - THIN) / 1000, w = 4.2 + H(j + 3) * 3.4, x = board.x + Math.sin(s * w + j * 2.1 + H(j) * 2) * board.w * (.36 + H(j + 5) * .14), y = rowY + Math.sin(s * w * .57 + j * 1.3) * .75 + .15;
    p.set(x, y, .06);
    others.forEach((i, n) => {
      if (n % N !== j && (n + 4) % N !== j) return;
      const k = io(seg(t, brk[i] - 420, brk[i] - 130)) * (1 - io(seg(t, brk[i] + 60, brk[i] + 320)));
      p.x = lerp(p.x, list[i].at.x, k); p.y = lerp(p.y, list[i].at.y, k); p.z = lerp(p.z, .2, k);
    });
    return p;
  };

  const draw = t => {
    const time = Math.max(0, t) / 1000;
    const dark = io(seg(t, 250, 1100)) * (1 - io(seg(t, END - 1000, END - 150))); globalThis.__fxAmt = dark;
    bg.u.time.value = time; bg.u.alpha.value = .975 * dark; bg.u.fill.value = io(seg(t, 350, 1900)); bg.m.visible = dark > .002;
    bg.m.position.set(board.x, board.y, 0); bg.u.center.value.set((dome.c.x - board.x) * S, (dome.c.y - board.y) * S);

    // 背景エフェクト：ゆっくり流れる光の粒ともや（奥から手前へ）
    drift.begin(); haze.begin();
    if (dark > .002) {
      // 風：弾く衝撃で吹き荒れる。3つの渦が高さ（奥行き）を持って巻き上がり、粒と空気の流れを巻き込む。威力が高いほど速く強く巻く
      const energy = Math.max(io(seg(t, HIT, HIT + 120)) * (1 - io(seg(t, QUIT, QUIT + 300))), io(seg(t, RET - 50, RET + 250)) * (1 - io(seg(t, FINAL + 200, FINAL + 800))), .15);
      const VX = [-2.3, 2.5, .2], VY = [board.y + 1.6, board.y + .1, board.y + 3.6];
      for (let i = 0, n = LIGHT ? 40 : 55; i < n; i++) { // 風に巻かれる粒
        const v = i % 3, dir = v === 1 ? -1 : 1, h = (H(i + 1) * 5 + time * (.5 + energy * 1.8)) % 5, r = (.5 + H(i + 2) * 2.4) * (1 + h * .08);
        const ang = H(i + 3) * 6.283 + dir * time * (.6 + H(i + 4) * .8) * (1 + energy * 3.5) + h * .6;
        drift.put(board.x + VX[v] + Math.cos(ang) * r * 1.2 + h * .25 * dir, VY[v] + Math.sin(ang) * r * .55 + h * .12, .1 + h * .72, .05 + H(i + 5) ** 3 * .1, RAIN[i % 5], dark * Math.sin(h / 5 * Math.PI) * (.12 + energy * .3));
      }
      for (let i = 0; i < 30; i++) { // 渦を巻く空気の流れ（大きくやわらかい粒。奥ほど大きく、手前は小さく見える）
        const v = i % 3, dir = v === 1 ? -1 : 1, h = (H(i + 810) * 5 + time * (.35 + energy * 1.2)) % 5, r = .8 + H(i + 811) * 2.2;
        const ang = H(i + 812) * 6.283 + dir * time * (.4 + H(i + 813) * .5) * (1 + energy * 3) + h * .5;
        haze.put(board.x + VX[v] + Math.cos(ang) * r * 1.3, VY[v] + Math.sin(ang) * r * .6, .2 + h * .8, 1.1 + H(i + 814) * 1.6, RAIN_HAZE[i % 5], dark * Math.sin(h / 5 * Math.PI) * (.05 + energy * .08));
      }
    }
    drift.end(); haze.end();

    // 見えないドーム：描かない。攻撃が当たる所・滑る所だけが見える
    const taking = io(seg(t, HIT, HIT + 120)) * (1 - io(seg(t, QUIT, QUIT + 300)));
    const push = Math.max(0, 1 - Math.abs(t - HIT - 90) / 260);
    const kick = t > RET ? Math.exp(-(t - RET) / 380) : 0; // 跳ね返した反動
    const clash = io(seg(t, HIT, HIT + 700)) * (1 - io(seg(t, QUIT - 200, QUIT + 200)));
    const store = io(seg(t, HIT, QUIT)) * (1 - io(seg(t, RET + 150, RET + 600)));
    const born = 1, gone = 0;

    // 暖色の攻撃：攻撃してきた札の前で力をためて、バリアへ撃つ。吸い込まれて細っていく
    const gather = io(seg(t, CHARGE, FIRE)) * (1 - io(seg(t, FIRE + 250, FIRE + 600)));
    charge(muzzle, .45 * gather, gather * .45);
    const reach = inn(seg(t, FIRE, HIT)), drain = inn(seg(t, QUIT - 350, QUIT + 150));
    A.copy(muzzle).lerp(impact, drain); B.copy(muzzle).lerp(impact, reach).lerp(muzzle, clash * (.07 + .04 * Math.sin(t / 33))); // 押し合って、先が少し戻される
    attack(A, B, R * (1 + .22 * clash) * (1 - drain * .55), t > FIRE && drain < 1 ? 1 : 0, time);

    // 弾かれて直線に跳ね返るレーザー：当たった所から、頭が伸びて尾が追いかける
    for (let i = 0; i < 6; i++) {
      const u = (t - LZ[i]) / 560, [dx, dy] = LD[i], nn = Math.hypot(dx, dy), L = (LIGHT ? 2.3 : 2.9) * (.85 + H(i + 310) * .3), ox = (H(i + 301) - .5) * .5, oy = (H(i + 302) - .5) * .35;
      if (u < 0 || u > 1) { lz[i](A, A, 0, 0, time); continue; }
      const hd = out(seg(u, 0, .38)), tl = io(seg(u, .4, 1));
      const p0 = V(impact.x + ox, keep_(impact.y + oy), impact.z + .05), p1 = V(p0.x + dx / nn * L * tl, keep_(p0.y + dy / nn * L * tl), p0.z), p2 = V(p0.x + dx / nn * L * hd, keep_(p0.y + dy / nn * L * hd), p0.z);
      lz[i](p1, p2, R * .72 * (1 - .35 * u), (1 - u * u * .6) * Math.min(1, u * 14), time, 0, i);
    }

    // 弾かれた攻撃＝彗星：明るい頭と長い尾を持つ光の玉が、当たった所から手前・奥・上・横へ放射状に飛び散る。遠いほど小さくなる
    comet.begin();
    const sl = io(seg(t, HIT, HIT + 150)) * (1 - io(seg(t, QUIT, QUIT + 500))), tt = Math.max(0, t - HIT) / 1000;
    const pos = (D, dist, u, o) => o.set(impact.x + D.x * dist, keep_(impact.y + D.y * dist), Math.min(4.2, impact.z + D.z * dist + Math.sin(u * Math.PI) * .6)); // 手札の手前には出さない
    if (sl > .01) for (let i = 0; i < NC; i++) {
      const sp = 1.5 + H(i + 301) * 1.2, q = H(i + 302) + tt * sp, cyc = Math.floor(q), u = q - cyc, sd = i * 7 + cyc * 13;
      const az = H(sd) * 6.283, el = .12 + H(sd + 1) * 1.25, ce = Math.cos(el);
      W3.set(ce * Math.cos(az), ce * Math.sin(az), Math.sin(el)).addScaledVector(refl, .8).normalize(); if (W3.z < .08) W3.z = .08;
      const far = 8 + H(sd + 2) * 10, hs = (.9 + H(sd + 3) * .3) * (1 - u * .7), a = sl * (1 - io(seg(u, .78, 1))) * io(seg(u, 0, .06));
      for (let k = 0; k < TL; k++) {
        const uk = u - k * .06; if (uk < 0) break;
        pos(W3, out(uk) * far, uk, B);
        const f = 1 - k / TL;
        comet.put(B.x, B.y, B.z, hs * (k === 0 ? 1 : (.25 + f * .55)), k === 0 ? RED : k < 6 ? RED : WARM, a * (k === 0 ? 1 : .35 + f * .6));
        if (k === 0) {
          comet.put(B.x, B.y, B.z + .01, hs * .42, WHITE, a);
          const fl = Math.floor(t / 70); // 頭から赤と白の粒を散らす
          for (let m = 0; m < 2; m++) comet.put(B.x + (H(sd + m * 5 + fl) - .5) * hs * 2.2, B.y + (H(sd + m * 5 + fl + 1) - .5) * hs * 2.2, B.z + (H(sd + m * 5 + fl + 2) - .5) * hs * 1.5, hs * .16 * (1 + H(sd + m)), m ? WHITE : RED, a * .9);
        }
        else if (k % 4 === 0) comet.put(B.x + (H(sd + k) - .5) * .1, B.y + (H(sd + k + 9) - .5) * .1, B.z, hs * .22, GOLD, a * f * .6); // 通り道に残る光の粒
      }
      if (i % 3 === 0) for (let m = 1; m <= 4; m++) { // 通り道に残る光（しばらく光って消える）
        const uk = u - TL * .06 - m * .12; if (uk < 0) break;
        pos(W3, out(uk) * far, uk, B); comet.put(B.x + (H(sd + m * 3) - .5) * .12, B.y + (H(sd + m * 3 + 1) - .5) * .12, B.z, hs * .32, m < 3 ? RED : EMBER, a * (1 - m / 5) * .45);
      }
    }
    // 弾き返された敵自身の攻撃：赤い彗星が次々に最後の敵へ飛び、当たって割れる
    const rs = io(seg(t, RET, RET + 200)) * (1 - io(seg(t, FINAL + 40, FINAL + 240)));
    if (rs > .01) for (let j = 0, M = LIGHT ? 5 : 8; j < M; j++) {
      const q = (H(j + 900) + (t - RET) / 1000 * (1.2 + H(j + 901) * .6)) % 1, side = (H(j + 902) - .5) * 1.6, hs = (.7 + H(j + 903) * .3) * (.55 + .45 * q);
      for (let k = 0; k < (LIGHT ? 6 : 7); k++) {
        const qk = q - k * .06; if (qk < 0) break;
        const e = inn(qk), f = 1 - k / 7;
        comet.put(lerp(impact.x, attacker.x, e) + side * Math.sin(qk * Math.PI), lerp(impact.y, attacker.y, e), lerp(impact.z, .15, e) + Math.sin(qk * Math.PI) * .7, hs * (k === 0 ? 1 : .25 + f * .55), RED, rs * (k === 0 ? 1 : .35 + f * .6));
        if (k === 0) comet.put(lerp(impact.x, attacker.x, e) + side * Math.sin(qk * Math.PI), lerp(impact.y, attacker.y, e), lerp(impact.z, .15, e) + Math.sin(qk * Math.PI) * .7 + .01, hs * .42, WHITE, rs);
      }
    }
    comet.end();
    // 衝撃波の粒：弾く瞬間と跳ね返す瞬間に、空間を渡って地面の粒と破片を吹き飛ばす
    shockP.begin();
    for (const [T0, O, big] of [[HIT, impact, 1], [RET, attacker, .7]]) {
      const su = (t - T0) / 1100; if (su < 0 || su > 1) continue;
      for (let i = 0, n = LIGHT ? 40 : 60; i < n; i++) {
        const g = H(i + 700 + T0) * 6.283, r = out(su) * (1.2 + H(i + 701) * 5.8) * big;
        shockP.put(O.x + Math.cos(g) * r, O.y + Math.sin(g) * r * .85, .06 + Math.sin(su * Math.PI) * (.2 + H(i + 702) * 1.1), (.07 + H(i + 703) * .08) * (1 - su) + .015, i % 3 ? ICE : i % 3 === 0 && big === 1 ? RED : WHITE, (1 - su) * .8);
      }
    }
    shockP.end();
    // 青いドーム表面を走る青い粒
    bl.begin();
    const bk = io(seg(t, HIT, HIT + 200)) * (1 - io(seg(t, FINAL, FINAL + 300)));
    if (bk > .01) for (let i = 0, K = LIGHT ? 50 : 80; i < K; i++) {
      const psi = H(i + 800) * 6.283, u = (H(i + 801) + tt * (.6 + H(i + 802) * .9)) % 1, s_ = out(u) * 1.6, c_ = Math.cos(s_), sn = Math.sin(s_);
      W3.set(d0.x * c_ + (t1.x * Math.cos(psi) + t2.x * Math.sin(psi)) * sn, d0.y * c_ + (t1.y * Math.cos(psi) + t2.y * Math.sin(psi)) * sn, d0.z * c_ + (t1.z * Math.cos(psi) + t2.z * Math.sin(psi)) * sn);
      if (W3.z < -.04) continue;
      onDome(W3, B); bl.put(B.x, B.y, B.z, .06 * (1 - u * .6) + .02, i % 3 ? ICE : BLUE, bk * (1 - u) * .9);
    }
    bl.end();
    const keep = io(seg(t, HIT - 80, HIT + 120)) * (1 - io(seg(t, FINAL + 60, FINAL + 380))); // 最後の敵が割れるまでバリアを保つ
    dg.u.time.value = time; dg.u.alpha.value = keep * (.8 + .2 * Math.sin(t / 37));
    dg.u.shell.value = .9 + .1 * Math.sin(t / 53);
    dg.gu.alpha.value = 0; dg.u.build.value = io(seg(t, HIT - 60, HIT + 450)) * (1 - io(seg(t, FINAL + 60, FINAL + 500))); dg.u.hitT.value = t < HIT ? -1 : (t - HIT) / 1000;
    dg.u.force.value = push * 1.2 + clash * (.8 + .2 * Math.sin(t / 43)) + keep * .5 * (.8 + .2 * Math.sin(t / 51));

    // 当たった所：赤い火の粉（攻撃のぶつかる所）
    swirl.begin();
    if (taking > 0) {
      for (let i = 0, n = LIGHT ? 200 : 320; i < n; i++) {
        const u = (H(i + 10) + time * (.7 + H(i + 11) * .8)) % 1, q = 1 - u, r = .08 + q ** 1.3 * (.5 + H(i + 12) * .9), g = (i % 4) / 4 * 6.283 + q * 5.2 + time * 5 + (H(i + 13) - .5) * .8;
        swirl.put(impact.x + Math.cos(g) * r, impact.y + .08 + q * .4 + (H(i + 14) - .5) * .2, impact.z + Math.sin(g) * r * .85, .014 + H(i + 15) ** 2 * .045 * (.4 + u), u > .93 ? GOLD : i % 3 ? WARM : EMBER, taking * Math.sin(Math.min(1, u * 1.05) * Math.PI) * .42);
      }
      for (let i = 0, n = 80 + Math.round(clash * 90); i < n; i++) { // 弾けて散る火の粉（鍔迫り合いでは数が増える）
        const u = (H(i + 60) + time * (1.1 + H(i + 61))) % 1, g = H(i + 62) * 6.283, r = out(u) * (.4 + H(i + 63) * 1.3);
        swirl.put(impact.x + Math.cos(g) * r, impact.y + .25 + u * .5, impact.z + Math.sin(g) * r - u * u * .6, (.05 + clash * .03) * (1 - u) + .015, i % 2 ? EMBER : GOLD, taking * (1 - u));
      }
    }
    swirl.end();
    // 吸い込んだ光が、バリアの中でたまってから撃ち返される
    seed(impact, .15 + .16 * store + .04 * Math.sin(t / 60), store * .35);

    // 返す光：当たった攻撃と同じ太さで、攻撃してきた札を撃ち続ける。最後にひときわ太くなる
    const ret = out(seg(t, RET, RET + 300)), surge = io(seg(t, FINAL - 450, FINAL)), off = io(seg(t, FINAL + 120, FINAL + 520));
    E.set(attacker.x, attacker.y, .15);
    B.copy(impact).lerp(E, ret);
    reply(impact, B, R * (1.15 + .06 * Math.sin(t / 37) + kick * .4 + surge * .5) * (1 - off), 0, time); // 青い光の筋はやめ、敵自身の赤い彗星で当てる
    // 細い光：根元は太い光と同じ所。うねりながら、左右へ往復する
    thin.forEach((set, j) => {
      const born_ = io(seg(t, THIN + j * 90, THIN + j * 90 + 260)), end_ = io(seg(t, FINAL - 700 + j * 25, FINAL - 350 + j * 25));
      const a = others.length ? born_ * (1 - end_) : 0;
      if (a <= .01) { set(impact, impact, 0, 0, time); return; }
      aim(j, t, B);
      A.copy(impact).lerp(B, born_);
      set(impact, A, .05 * (.8 + H(j + 72) * .5), a, time + j, .16 + H(j + 73) * .22, j * 2.1);
    });

    // 弾かれた攻撃：同じ根元（球体の当たった所）から、無数の光の粒が弧を描いて、相手の攻撃表示モンスターに降り注ぐ
    {
      const on = others.length ? io(seg(t, THIN, THIN + 300)) * (1 - io(seg(t, LASTB + 150, LASTB + 450))) : 0, FL = 620;
      rain.begin();
      for (let i = 0, M = LIGHT ? 120 : 170; i < M && on > .01; i++) {
        const u = (H(i + 200) + time * (.9 + H(i + 201) * .5)) % 1, te = t - u * FL;
        if (te < THIN) continue;
        aim(i % N, te, B);
        const e = io(u), arc = Math.sin(u * Math.PI) * (.35 + H(i + 202) * .9), side = (H(i + 203) - .5) * .5 * Math.sin(u * Math.PI);
        rain.put(lerp(impact.x, B.x, e) + side, lerp(impact.y, B.y, e) + side * .4, lerp(impact.z, B.z + .12, e) + arc, (.04 + H(i + 204) ** 2 * .08) * (1 - u * .35), i % 5 === 0 ? WHITE : i % 3 ? ORG : ORG2, on * (u > .88 ? (1 - u) / .12 : 1) * 1.1);
      }
      rain.end();
    }

    // 当たっている所の光の粒（太い光・細い光の先）
    sparks.begin();
    for (let i = 0; i < 6; i++) { // 弾かれた所：空気の揺れ（大きくうすい光）と火花の粒
      const u = (t - LZ[i]) / 700; if (u < 0 || u > 1) continue;
      const ox = impact.x + (H(i + 301) - .5) * .5, oy = keep_(impact.y + (H(i + 302) - .5) * .35);
      sparks.put(ox, oy, impact.z + .06, .5 + .6 * out(u), WARM, .16 * (1 - u));
      for (let n = 0; n < 12; n++) { const g = H(i * 20 + n + 320) * 6.283, r = out(u) * (.2 + H(i * 20 + n + 340) * .7); sparks.put(ox + Math.cos(g) * r, keep_(oy + Math.sin(g) * r), impact.z + .06 + H(n + i) * .3 * u, .05 * (1 - u) + .012, n % 3 ? WARM : WHITE, (1 - u) * .9); }
    }
    const burn = ret >= 1 ? 1 - off : 0;
    for (let i = 0; i < 90 && burn > 0; i++) { const u = (H(i + 90) + time * (1.4 + H(i + 91))) % 1, g = H(i + 92) * 6.283, r = out(u) * (.25 + H(i + 93) * .8); sparks.put(attacker.x + Math.cos(g) * r, attacker.y + Math.sin(g) * r * .8, .12 + u * (.3 + H(i + 94) * .9), .09 * (1 - u) + .015, i % 3 ? RED : WHITE, burn * (1 - u) * .6); }
    if (others.length && t > THIN && t < LASTB + 500) for (let j = 0; j < N; j++) {
      const a = io(seg(t, THIN + j * 90 + 200, THIN + j * 90 + 400)) * (1 - io(seg(t, LASTB + 100, LASTB + 400)));
      for (let n = 0; n < 22 && a > 0; n++) { // 先がなぞった跡に、粒が舞い上がって残る
        const old = t - n * 22; aim(j, old, B);
        sparks.put(B.x + (H(j * 30 + n) - .5) * .16, B.y + (H(j * 30 + n + 1) - .5) * .16, .08 + n * .018 * (1 + H(j + n)), .09 * (1 - n / 24), n % 3 ? WARM : WHITE, a * (1 - n / 22) * .5);
      }
    }

    // 壊れる札：受けて震え、割れて、光の粒が持ち主の墓地へ
    let shake = 0, light = 0;
    foes.forEach(f => {
      const { x, y } = f.at, K = f.at_, isMain = f.i === main;
      const quake = isMain ? io(seg(t, RET + 250, RET + 420)) * (t < K ? 1 : 0) : seg(t, K - 200, K) * (t < K ? 1 : 0);
      const lift = isMain ? io(seg(t, CHARGE - 200, CHARGE + 200)) : 0; // 攻撃してきた札は身を起こす
      place(f, x + Math.sin(t / 17) * .045 * quake, y + Math.cos(t / 23) * .035 * quake, .09 + lift * .4 + quake * .06, -lift * .38 + Math.sin(t / 29) * .1 * quake, Math.sin(t / 41) * .12 * quake, f.base, f.k);
      f.card.opacity(t >= 0 && t < K ? 1 : 0);
      const crack = seg(t, K, K + 1000);
      f.shards.forEach(h => {
        h.m.visible = t >= K && crack < 1;
        if (!h.m.visible) return;
        const [a, b, c] = h.s, d = out(crack) * (.7 + a * 1.9), n = Math.hypot(h.cx, h.cy) || 1;
        h.m.position.set(x + S * (h.cx + h.cx / n * d) * f.k, y + S * ((h.cy + h.cy / n * d) * f.k - crack * .35), .12 + Math.sin(Math.min(1, crack * 1.1) * Math.PI) * (.4 + c * 1.5));
        h.m.rotation.set(crack * (a - .5) * 13, crack * (b - .5) * 13, flip + f.base + crack * (c - .5) * 8);
        h.m.scale.setScalar(f.k);
      });
      f.skin.opacity = f.side.opacity = 1 - seg(crack, .6, 1);
      const b = seg(t, K, K + 750);
      if (b > 0 && b < 1) {
        shake = Math.max(shake, (isMain ? .16 : .065) * (1 - b));
        for (let n = 0; n < (isMain ? 150 : 50); n++) { const g = H(n + f.i * 50) * 6.283, r = out(b) * (.2 + H(n + f.i * 50 + 1) * (isMain ? 2.6 : 1.1)); sparks.put(x + Math.cos(g) * r, y + Math.sin(g) * r, .15 + H(n + 2) * (isMain ? 2 : 1) * out(b), (.03 + H(n + 3) * .11) * (1 - b * .5), n % 4 === 0 ? GOLD : n % 2 ? ICE : PALE, 1 - b); }
      }
      if (!isMain) light = Math.max(light, 1 - Math.abs(t - K - 60) / 220);
      const go = seg(t, K + 300, K + 1100);
      if (go > 0 && go < 1) for (let n = 0; n < 24; n++) { const e = io(Math.max(0, Math.min(1, go * 1.25 - n * .01))); sparks.put(lerp(x, f.gy.x, e) + (H(n + f.i * 9) - .5) * .25 * (1 - e), lerp(y, f.gy.y, e) + (H(n + f.i * 9 + 1) - .5) * .25 * (1 - e), lerp(.5, .15, e) + Math.sin(e * Math.PI) * .7, (n % 6 ? .06 : .18) * (1 - n / 40), n % 2 ? ICE : PALE, Math.sin(go * Math.PI) * (1 - n / 28)); }
      const put = seg(t, K + 1000, K + 1600);
      if (put > 0 && put < 1) for (let n = 0; n < 16; n++) { const g = H(n + f.i * 17) * 6.283, r = Math.sqrt(H(n + f.i * 17 + 1)) * (.18 + out(put) * .34); sparks.put(f.gy.x + Math.cos(g) * r, f.gy.y + Math.sin(g) * r, .1 + H(n + f.i * 17 + 2) * .5 + put * .3, .05 + H(n + f.i * 17 + 3) * (n % 5 ? .08 : .26), n % 2 ? PALE : ICE, (1 - put) * (n % 5 ? .85 : .25)); }
    });
    sparks.end();

    // メインエフェクト：当たった瞬間と最後の閃光
    const first = seg(t, HIT - 20, HIT + 380), last = seg(t, FINAL - 30, FINAL + 800);
    const back_ = seg(t, RET - 20, RET + 420);
    if (back_ > 0 && back_ < 1) flash(impact, .35 + out(back_) * 1.6, (1 - back_) * .17);
    else flash(impact, .3 + out(first) * 1.5, first > 0 && first < 1 ? (1 - first) * .16 : 0);
    E.set(attacker.x, attacker.y, .5);
    boom(E, .5 + out(last) * 5.5, last > 0 && last < 1 ? (1 - last) * .9 : 0);
    // 大爆発：最後の敵が割れる瞬間、光の球が急に膨らみ、破片と粒が四方八方・手前へ飛ぶ（手札より手前には出さない）
    const bu = seg(t, FINAL, FINAL + 1200);
    bang(E, .3 + out(bu) * 7, bu > 0 && bu < 1 ? (1 - bu) * .85 : 0);
    blast.begin();
    if (bu > 0 && bu < 1) for (let i = 0, NB = LIGHT ? 90 : 140; i < NB; i++) {
      const g = H(i + 1200) * 6.283, el = H(i + 1201) * 1.25, sp = (1.6 + H(i + 1202) * 5) * out(bu), ce = Math.cos(el);
      blast.put(attacker.x + Math.cos(g) * ce * sp, keep_(attacker.y + Math.sin(g) * ce * sp * .9), Math.min(4, .3 + Math.sin(el) * sp * .9), (.07 + H(i + 1203) ** 2 * .16) * (1 - bu * .6), i % 3 ? WHITE : i % 3 === 0 && i % 2 ? GOLD : RED, (1 - bu) * .95);
    }
    blast.end();

    // 発動した札：伏せ札がその場で平らにめくれた後、そのまま見せる → バリアの手前で寝る → 墓地へ
    if (cast) {
      const { to, gy } = ctx.cast, k = to.w / CW, up = io(seg(t, 0, 380)) * (1 - io(seg(t, BAR + 500, BAR + 1100))), outK = STAY() ? 0 : io(seg(t, END - 650, END - 40)), hop = Math.sin(outK * Math.PI) * 1.4;
      const big = 1 + up * .1, rx = 0; // 起き上がらず、平らなまま
      if (outK > 0) place(cast, lerp(to.x, gy.x, outK), lerp(to.y, gy.y, outK), .09 + hop, hop * .18, 0, 0, lerp(to.w, gy.w, outK) / CW);
      else place(cast, to.x, to.y, .09 + Math.sin(rx) * CH * k * big / 2 + up * .1, rx, 0, 0, k * big);
      cast.card.opacity(t >= 0 && outK < 1 ? 1 : 0);
    }

    const hitShake = .24 * Math.max(0, 1 - Math.max(0, t - HIT) / 450) * (t > HIT ? 1 : 0);
    const beamShake = .022 * taking + .028 * burn + .1 * io(seg(t, HIT, HIT + 250)) * (1 - io(seg(t, RET + 200, RET + 1000))) * (.75 + .25 * Math.sin(t / 29)); // 弾いている間は揺れつづけ、跳ね返しの後に収まる
    // 背景へ：攻撃が当たる所（暖色）と跳ね返る所（青白）だけ明るくする
    bg.u.hitP.value.set((impact.x - board.x) * S, (impact.y - board.y) * S); bg.u.retP.value.set((attacker.x - board.x) * S, (attacker.y - board.y) * S);
    bg.u.hitK.value = Math.max(taking * (.7 + .3 * clash), push) * (1 - io(seg(t, RET - 300, RET + 100)));
    { const w = io(seg(t, HIT, HIT + 400)) * (1 - io(seg(t, FINAL, FINAL + 700))) * (.85 + .15 * Math.sin(t / 61)); bg.u.red.value = w * .9; bg.u.blue.value = w * .85;
      const ph = t >= RET; bg.u.shock.value = t < HIT ? -1 : (t - (ph ? RET : HIT)) / 1000; bg.u.shockP.value.set(((ph ? attacker.x : impact.x) - board.x) * S, ((ph ? attacker.y : impact.y) - board.y) * S); bg.u.shk.value = t < HIT || t > RET + 1400 ? 0 : 1; }
    bg.u.retK.value = io(seg(t, RET - 50, RET + 250)) * (1 - io(seg(t, FINAL + 200, FINAL + 800))) * (.8 + .2 * Math.sin(t / 45));
    const bangShake = .5 * (t >= FINAL - 20 ? Math.max(0, 1 - (t - FINAL) / 1300) : 0); // 大爆発の揺れは最大、明転から戻る頃に収まる
    st.render(Math.max(shake, hitShake, beamShake, bangShake, .2 * Math.max(0, 1 - Math.max(0, t - RET) / 420) * (t > RET ? 1 : 0)));
  };

  const layout = (W_, H_, buf) => st.layout(W_, H_, buf);
  return {
    end: END, breaks: brk.slice().sort((a, b) => a - b), layout, draw, low: [bg.m, drift.mesh, haze.mesh],
    arrive: list.map((c, i) => brk[i] + 1100),
    white: t => io(seg(t, FINAL - 40, FINAL + 110)) * (1 - io(seg(t, FINAL + 280, FINAL + 1500))), // 明転：急に白へ、ピークで一瞬保ち、なめらかに戻る
    cues: { open: HIT / 1000 - .5, fire: FIRE / 1000, hit: HIT / 1000, clash: [.4, .8, 1.2, 1.6].map(d => HIT / 1000 + d), quit: QUIT / 1000, ret: RET / 1000, comets: [...Array.from({ length: 9 }, (_, i) => HIT / 1000 + .1 + i * .22), ...Array.from({ length: 4 }, (_, i) => RET / 1000 + .1 + i * .28)], breaks: brk.slice().sort((a, b) => a - b).map(v => v / 1000), final: FINAL / 1000, lasers: LZ.map(v => v / 1000), end: END / 1000 }, // 効果音の時刻（秒）
    light: t => 1 - .4 * io(seg(t, 250, 1100)) * (1 - io(seg(t, END - 1000, END - 150))),
    warm: [300, 1700, HIT + 200, RET + 400, FIRST, FINAL + 200],
  };
}
