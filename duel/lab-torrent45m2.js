// 【中間版・激流葬（演出 12-20）】点々版（lab-torrent45d.js）の写し。点々版は環境の層を平らな点の絵にしたが、この版は立体も残し、その立体の描く式に電子の質感（点の窓・走査線・ふちの点）を足す（lab-mid-kit.js）。卓は電子盤のまま、環境を真上から撮った点の光は弱めに敷く。
// 【点々版・激流葬（演出 12-20）】lab-torrent45.js の写し。動きと流れはそのまま。背景・水・光の粒・風は、電子盤の点々で描く（それらの層を真上から撮って点の光にする。lab-battle45fm.js）。札・羽・割れた破片は立体のまま。
// 激流葬（段階①アニメーション。効果音は映像のOKの後）。傾く卓の見本 lab-45.html?card=torrent（伏せ札から発動し、場のモンスターを全て砕く）
// 流れ：伏せ札がめくれて発動 → 盤が紺の深海に沈む（水面の光のゆらぎ・紫と緑の光・机を這う霧・泡） → 水が中央へ引き寄せられる →
//      札の絵のとおり下から扇形に噴き上がる → 奥と横から大波が盤を飲みこみ、モンスターが揉まれる → 1体ずつひびが入ってガラスのように
//      砕け散る → 渦が破片を墓地へ運ぶ → 最後に明転して水が引く
// 6素材：メイン背景＝紺の深海の底／背景エフェクト＝紫と緑の光・立体の霧と水中の光の筋／メインオブジェクト＝激流（噴き上がりと大波）
//      ／その横＝水しぶき・しずく・泡／サブ＝割れたガラスの破片（札の絵が割れる）／メインエフェクト＝砕ける衝撃と最後の明転
import { THREE, LIGHT } from './lab-3d.js';
import { seg, io, out, inn, lerp } from './lab-common.js';
import { begin, stage, tex, makeCard, CW, CH, cardBack, at3d, V } from './lab-momo.js?v=20261205230933';
import { softMotes } from './lab-soft.js';
import { digi } from './lab-mid-kit.js?v=20270212000000';
const SKYK = .85;   // 大きな背景（空・地面・水）は、卓の点が透けて見える程度に立体でも残す（前の3Dの量を保つ）
const STAY = () => !!globalThis.__fx3d?.stay; // 見本だけ：墓地（除外）の置き場へ運ぶ所を止める（共通の墓地の演出 lab-grave45.js に置きかえる・12-14）

const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const AQUA = [.3, .7, .76], ICE = [.95, 1.08, 1.16], DEEP = [.015, .12, .22], PURPLE = [.36, .22, .6], GREEN = [.14, .56, .42];

/* 時刻（ミリ秒） */
const END = 9600, CHARGE = 1100, ERUPT = 2300, WAVE1 = 2950, WAVE2 = 3650, CRACK = 4800, STEP = 270, BREAK = 420, GATHER = 6950, FLASH = 7950, DRAIN0 = 6550, DRAIN1 = 8050;   // 水が引く間

const NOISE = `float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ return n3(p) * .55 + n3(p * 2.03 + 7.1) * .3 + n3(p * 4.07 + 3.7) * .15; }`;

/* ---------- 水の色（波と水柱で共通）。flow＝流れ方向の座標、foamK＝白く泡立つ度合い ---------- */
const WATER = `uniform float time, k;
vec4 water(vec3 nv, vec3 ev, vec2 flow, float foamK, float up){
  vec3 n = normalize(nv), e = normalize(ev); if (dot(n, e) < 0.) n = -n;
  float body = fbm(vec3(flow.x * 8., flow.y * 3. - time * 1.9, time * .3));
  float thread = fbm(vec3(flow.x * 30., flow.y * 4.5 - time * 3.6, time * .2));
  vec3 rip = vec3(n3(vec3(flow * 17., time * 2.)), n3(vec3(flow * 17. + 9., time * 2.)), n3(vec3(flow * 17. + 4., time * 2.))) - .5;
  vec3 fine = vec3(n3(vec3(flow * 49., time * 3.4)), n3(vec3(flow * 49. + 5., time * 3.4)), 0.) - vec3(.5, .5, 0.);
  vec3 rn = normalize(n + rip * 1.25 + fine * .55);
  float ndv = clamp(dot(rn, e), 0., 1.);
  float thin = clamp(up * .85 + (body - .5) * 1.1 + pow(1. - abs(dot(n, e)), 2.) * .25, 0., 1.);        // 薄さ（光の透け方）
  vec3 col = mix(vec3(.0001, .0036, .0105), vec3(.0003, .024, .05), smoothstep(.05, .6, thin));
  col = mix(col, vec3(.001, .16, .15), smoothstep(.52, 1., thin));                                    // 波の薄い所に差す青緑
  vec3 r = reflect(-e, rn);
  float sky = smoothstep(-.35, .95, r.y);
  vec3 env = mix(vec3(.001, .008, .019), vec3(.045, .17, .28), sky * sky);                                // 曇った暗い空の映り込み
  env += vec3(.24, .035, .5) * pow(max(dot(r, normalize(vec3(-.85, .2, .35))), 0.), 3.);               // 紫の光（淡く広く）
  env += vec3(.003, .27, .14) * pow(max(dot(r, normalize(vec3(.85, -.2, .35))), 0.), 3.);                // 緑の光
  col = mix(col, env, clamp(.05 + .95 * pow(1. - ndv, 3.), 0., 1.));
  col += (vec3(.075, .006, .17) * smoothstep(.46, .82, body) + vec3(.0, .075, .042) * smoothstep(.52, .86, thread)) * (1. - thin * .5); // 水の中の淡い光
  col += vec3(.006, .1, .13) * pow(smoothstep(.6, .86, thread), 2.) * (.3 + up);                        // 流れの筋
  col += vec3(.8, .9, 1.) * pow(max(dot(r, normalize(vec3(.1, .62, .72))), 0.), 110.) * 3.2;             // 鋭い照り返し
  col += vec3(.55, .66, .74) * pow(max(dot(r, normalize(vec3(-.45, .5, .7))), 0.), 40.) * .55;
  float lace = pow(1. - abs(n3(vec3(flow.x * 46., flow.y * 12. - time * 3.2, time * .8)) * 2. - 1.), 5.);
  float foam = clamp(foamK * (smoothstep(.45, .74, thread * .55 + body * .5) + lace * .55), 0., 1.);
  float grain = n3(vec3(flow.x * 90., flow.y * 26. - time * 6., time));
  col = mix(col, vec3(.48, .59, .66) * (.5 + 1.0 * grain), foam * foam * (3. - 2. * foam));              // 泡：白〜灰の粒立ち
  float a = clamp(.86 + pow(1. - ndv, 2.) * .1 + foam * .14, 0., 1.);
  return vec4(col, a * k);
}`;

/* ---------- 大波：奥（+y）から手前へ進み、先が前に巻いて崩れる水の壁（立体の面。頂点をここで作る） ---------- */
const WAVE_SHAPE = `uniform float Y, Hw, W, L, seed, time, wall;
vec3 wave(float a, float b){
  float taper = smoothstep(0., .14, a) * smoothstep(1., .86, a);
  float hn = n3(vec3(a * 5.5 + seed, time * .9, 0.)); float h = Hw * (mix(.45 + 1.0 * hn * hn, .8 + .35 * hn, wall) + .22 * n3(vec3(a * 14. - seed, time * 1.6, 7.)) + .17 * (n3(vec3(a * 33. + seed, time * 2.4, 3.)) - .5)) * (.35 + .65 * taper);
  float front = Y + (n3(vec3(a * 6. - seed, time * .9, 1.)) - .5) * .9 + sin(a * 3.14159) * -.25;
  vec3 p = vec3((a - .5) * W, 0., 0.);
  if (b < .62) { float q = b / .62; p.y = front + L * (1. - q); p.z = h * q * q * (3. - 2. * q); }
  else { float q = (b - .62) / .38, ph = q * 3.5, R = h * .36; p.y = front - R * sin(ph) * 1.45; p.z = h - R * (1. - cos(ph)); }
  float d = n3(vec3(a * 17. + seed, b * 9. - time * 2.6, time * .6)) - .5 + (n3(vec3(a * 41., b * 23. - time * 4.5, 2.)) - .5) * .45;
  float rg = 1. - abs(n3(vec3(a * 13. - seed, b * 4. - time * 1.8, 4.)) * 2. - 1.);
  p.z += d * (.2 + b * .42) * Hw * .5 + rg * rg * b * .2 * Hw; p.y += d * .3 - rg * rg * b * .22;
  return p;
}`;
function waveMesh(scene, { W, L, Hw, seed, wall = 0 }) {
  const u = { time: { value: 0 }, k: { value: 0 }, Y: { value: 0 }, Hw: { value: Hw }, W: { value: W }, L: { value: L }, seed: { value: seed }, wall: { value: wall } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, LIGHT ? 90 : 150, LIGHT ? 36 : 56), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `${NOISE} ${WAVE_SHAPE}
      varying vec3 nv, ev; varying vec2 st; varying float hz;
      void main(){ float a = position.x + .5, b = position.y + .5; vec3 p = wave(a, b);
        vec3 ta = wave(a + .006, b) - p, tb = wave(a, b + .012) - p;
        vec4 mv = modelViewMatrix * vec4(p, 1.); ev = -mv.xyz; nv = normalize(normalMatrix * cross(ta, tb)); st = vec2(a, b); hz = p.z / max(Hw, .01);
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `${NOISE} ${WATER}
      varying vec3 nv, ev; varying vec2 st; varying float hz;
      void main(){
        float lip = smoothstep(.6, .8, st.y) * smoothstep(.36, .72, fbm(vec3(st.x * 17., st.y * 7. - time * 3., 5.))) * 1.5, tear = n3(vec3(st.x * 120., st.y * 34. - time * 6., time));
        if (st.y > .84 && tear < (st.y - .84) * 5.2) discard;
        if (n3(vec3(st.x * 85. + 4., st.y * 36. - time * 7., time * 1.3)) < smoothstep(.62, .98, st.y) * .42) discard;              // 先端はちぎれて飛ぶ（切り口をそろえない）
        float back = n3(vec3(st.x * 9., st.y * 6. + time, 3.));
        vec4 c = water(nv, ev, st, lip + smoothstep(.16, .0, hz) * .35, smoothstep(.35, 1.05, hz) * .95);
        c.rgb *= mix(.34, 1.25, smoothstep(.05, .9, hz));                                          // 根元は自分の影で暗い
        float glow = smoothstep(.42, 1.05, hz) * (.4 + .9 * fbm(vec3(st.x * 11., st.y * 5. - time * 1.4, 2.)));
        c.rgb += vec3(.0, .085, .095) * glow;                                                      // 薄い波頭に光が透ける
        float ribs = fbm(vec3(st.x * 46., st.y * 9. - time * 3.2, time * .7));
        c.rgb *= .55 + .9 * ribs;                                                                  // 水面の細かいうねり
        float run = smoothstep(.55, .78, fbm(vec3(st.x * 70., st.y * 4.5 - time * 2.7, 1.))) * smoothstep(.12, .7, st.y);
        float grain = n3(vec3(st.x * 260., st.y * 90. - time * 9., time));
        c.rgb = mix(c.rgb, vec3(.34, .46, .53) * (.35 + 1.3 * grain), run * .68);                           // 面を流れ落ちる泡の筋
        float crest = smoothstep(.56, .68, st.y) * smoothstep(.46, .72, fbm(vec3(st.x * 30., st.y * 16. - time * 3.6, 9.)));
        c.rgb = mix(c.rgb, vec3(.6, .72, .8) * (.45 + 1.1 * grain), crest * .9);                    // 砕けかけの波頭の泡
        c.a *= smoothstep(0., .09, st.x) * smoothstep(1., .91, st.x) * smoothstep(0., .22 + back * .2, st.y);
        gl_FragColor = c; }` }));
  m.frustumCulled = false; m.renderOrder = 3; m.visible = false; scene.add(m);
  return { m, u };
}

/* ---------- 水柱：中央から扇のように噴き上がる（札の絵の形）。頂点は道すじのまわりに巻いて、乱れでふくらませる ---------- */
const jetPath = (j, u, C) => {
  const bend = Math.sin(u * 5 + j.seed) * .12 * u;
  return V(C.x + j.dx * j.spread * u + (-j.dy) * bend, C.y + j.dy * j.spread * u + j.dx * bend, .02 + j.h * u * (1.9 - 1.12 * u));
};
function jetMesh(scene, j, C) {
  const u = { time: { value: 0 }, k: { value: 0 }, grow: { value: 0 }, C: { value: new THREE.Vector3(C.x, C.y, 0) }, dir: { value: new THREE.Vector2(j.dx, j.dy) }, spread: { value: j.spread }, Hj: { value: j.h }, R: { value: j.r }, seed: { value: j.seed }, pinch: { value: 1 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, LIGHT ? 40 : 64, LIGHT ? 18 : 28), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `${NOISE}
      uniform vec3 C; uniform vec2 dir; uniform float spread, Hj, R, seed, time, pinch;
      varying vec3 nv, ev; varying vec2 st;
      vec3 path(float u){ float bend = sin(u * 5. + seed) * .12 * u; return vec3(C.x + dir.x * spread * u - dir.y * bend, C.y + dir.y * spread * u + dir.x * bend, .02 + Hj * u * (1.9 - 1.12 * u)); }
      vec3 surf(float u, float v){
        vec3 p = path(u), t = normalize(path(u + .01) - p), s = normalize(cross(t, vec3(.02, .01, 1.)) + vec3(1e-4)), b = cross(s, t);
        float th = v * 6.28318 + u * 2.4;
        float body = R * pinch * (1.25 - .7 * u) * (.55 + .45 * smoothstep(0., .14, u));
        float rough = fbm(vec3(cos(th) * 1.5 + seed, sin(th) * 1.5, u * 3.8 - time * 5.));
        float r = body * (.55 + 1.0 * rough);
        return p + (cos(th) * s + sin(th) * b) * r; }
      void main(){ float u = position.x + .5, v = position.y + .5; vec3 p = surf(u, v), tu = surf(u + .012, v) - p, tv = surf(u, v + .02) - p;
        vec4 mv = modelViewMatrix * vec4(p, 1.); ev = -mv.xyz; nv = normalize(normalMatrix * cross(tu, tv)); st = vec2(v, u); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `${NOISE} ${WATER}
      uniform float grow; varying vec3 nv, ev; varying vec2 st;
      void main(){
        float u = st.y, cut = n3(vec3(sin(st.x * 6.28318) * 12., cos(st.x * 6.28318) * 12., u * 24. - time * 13.));
        if (u > grow || cut < smoothstep(.36, 1., u) * .82) discard;       // 先は細かいしぶきにほどける（とがらせない）
        vec4 c = water(nv, ev, vec2(st.x, u * 1.7), smoothstep(.45, .95, u) * .8 + smoothstep(.3, 0., u), .2 + u * .8);
        c.rgb = mix(c.rgb, vec3(.7, .82, .9), smoothstep(.34, 0., u) * .75);
        c.a *= smoothstep(grow, grow - .18, u) * (1. - smoothstep(.82, 1., u));
        gl_FragColor = c; }` }));
  m.frustumCulled = false; m.renderOrder = 3.1; m.visible = false; scene.add(m);
  return { m, u };
}

/* ---------- 引き寄せの渦：外から中央へ巻き込む太い水の腕（立体の管。水の面で塗る） ---------- */
function armMesh(scene, { a0, U, C, seed }) {
  const u = { time: { value: 0 }, k: { value: 0 }, grow: { value: 0 }, a0: { value: a0 }, U: { value: U }, C: { value: new THREE.Vector3(C.x, C.y, 0) }, seed: { value: seed } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, LIGHT ? 64 : 100, LIGHT ? 14 : 22), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `${NOISE}
      uniform vec3 C; uniform float a0, U, seed, time;
      varying vec3 nv, ev; varying vec2 st;
      vec3 path(float q){ float a = a0 + q * 3.9 - time * 1.5, R = (1. - q) * 2.9 * U + .1;
        return C + vec3(cos(a) * R, sin(a) * R * .9, .1 + q * q * .85 * U + sin(q * 9. - time * 7. + seed) * .07 * U); }
      vec3 surf(float q, float v){
        vec3 p = path(q), t = normalize(path(q + .01) - p), s = normalize(cross(t, vec3(.02, .01, 1.)) + vec3(1e-4)), b = cross(s, t);
        float th = v * 6.28318 + q * 9. - time * 5.;
        float rough = fbm(vec3(cos(th) * 1.4 + seed, sin(th) * 1.4, q * 9. - time * 5.));
        float r = .25 * U * pow(sin(3.14159 * clamp(q * .9 + .06, 0., 1.)), .7) * (.25 + 1.6 * rough);
        return p + (cos(th) * s * 1.35 + sin(th) * b * .8) * r; }
      void main(){ float q = position.x + .5, v = position.y + .5; vec3 p = surf(q, v), tu = surf(q + .008, v) - p, tv = surf(q, v + .025) - p;
        vec4 mv = modelViewMatrix * vec4(p, 1.); ev = -mv.xyz; nv = normalize(normalMatrix * cross(tu, tv)); st = vec2(v, q); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `${NOISE} ${WATER}
      uniform float grow; varying vec3 nv, ev; varying vec2 st;
      void main(){
        float q = st.y, cut = n3(vec3(sin(st.x * 6.28318) * 9., cos(st.x * 6.28318) * 9., q * 30. - time * 11.));
        if (q > grow || cut < (1. - smoothstep(0., .42, q)) * .8) discard;               // 外の端は細かいしぶきにほどける
        vec4 c = water(nv, ev, vec2(st.x, q * 3.2), smoothstep(.55, 1., q) * .8 + .18, .3 + q * .7);
        c.a *= smoothstep(0., .12, q) * (1. - smoothstep(.9, 1., q));
        gl_FragColor = c; }` }));
  m.frustumCulled = false; m.renderOrder = 3.15; m.visible = false; scene.add(m);
  return { m, u };
}

/* ---------- 王冠の形に立ち上がる水の膜：外へ広がりながら、先が指のようにちぎれる ---------- */
function crownMesh(scene, { R0, R1, Hc, seed, inward = 0 }) {
  const u = { inw: { value: inward }, time: { value: 0 }, k: { value: 0 }, p: { value: 0 }, R0: { value: R0 }, R1: { value: R1 }, Hc: { value: Hc }, seed: { value: seed } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, LIGHT ? 72 : 120, LIGHT ? 12 : 18), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `${NOISE}
      uniform float p, R0, R1, Hc, seed, time, inw;
      varying vec3 nv, ev; varying vec2 st;
      vec3 surf(float a, float v){
        float th = a * 6.28318, grow = mix(1. - pow(1. - p, 3.), p * p, inw), cs = cos(th), sn = sin(th);
        float wob = fbm(vec3(cs * 2.4 + seed, sn * 2.4, v * 1.5 - time * 2.5));
        float finger = pow(n3(vec3(cs * 7. + seed, sn * 7., p * 2.)), 2.);
        float r = mix(R0, R1, grow) * (.82 + .36 * wob) + v * v * (R1 - R0) * .38 * grow;
        float z = Hc * sin(3.14159 * min(1., p * .92 + .05)) * v * (.45 + 1.5 * finger) * (1. - .35 * v * p);
        return vec3(cs * r, sn * r * .9, .02 + z); }
      void main(){ float a = position.x + .5, v = position.y + .5; vec3 q = surf(a, v), ta = surf(a + .006, v) - q, tb = surf(a, v + .03) - q;
        vec4 mv = modelViewMatrix * vec4(q, 1.); ev = -mv.xyz; nv = normalize(normalMatrix * cross(ta, tb)); st = vec2(a, v); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `${NOISE} ${WATER}
      uniform float p; varying vec3 nv, ev; varying vec2 st;
      void main(){
        float th = st.x * 6.28318, tear = n3(vec3(cos(th) * 22., sin(th) * 22., st.y * 7. - time * 5.));
        if (tear < smoothstep(.42, 1., st.y) * .72 + smoothstep(.5, 1., p) * .5) discard;
        vec4 c = water(nv, ev, vec2(st.x * 2., st.y), smoothstep(.45, .95, st.y) * 1.1, .4 + st.y * .6);
        c.a *= (1. - smoothstep(.8, 1., st.y)) * smoothstep(0., .1, st.y) * (1. - smoothstep(.65, 1., p));
        gl_FragColor = c; }` }));
  m.frustumCulled = false; m.renderOrder = 3.2; m.visible = false; scene.add(m);
  return { m, u };
}

/* ---------- 深淵：盤の中央が底知れない渦になって落ちこむ（立体のすり鉢。重いうねり・渦を巻いて落ちる泡の筋・中心は光の届かない黒） ---------- */
function abyss(scene, { U, C }) {
  const u = { time: { value: 0 }, k: { value: 0 }, R: { value: U }, D: { value: 0 }, U: { value: U }, C: { value: new THREE.Vector3(C.x, C.y, 0) }, drain: { value: 0 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, LIGHT ? 96 : 180, LIGHT ? 32 : 60), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `${NOISE}
      uniform vec3 C; uniform float R, D, U, time, drain;
      varying vec3 nv, ev; varying vec2 st;
      vec3 surf(float a, float q){
        float th = a * 6.28318, sw = th + 2.3 * log(q + .08) - time * 1.25;
        float swell = (n3(vec3(cos(sw) * 2.2, sin(sw) * 2.2, q * 3.2 - time * .55)) - .5) * .85 + (n3(vec3(cos(sw) * 6., sin(sw) * 6., q * 9. + time * .9)) - .5) * .26;
        float rim = exp(-pow((q - .74) / .13, 2.)) * (.2 + .85 * n3(vec3(cos(th) * 3. - time * .5, sin(th) * 3., time * .7)));
        float z = -D * pow(1. - smoothstep(0., .8, q), 1.6) + (swell * (1. - drain * .75) * smoothstep(.06, .4, q) + rim * .55 * (1. - smoothstep(0., .6, drain))) * U * (1. - smoothstep(.86, 1., q));   // 勢いが落ちて水位が下がる
        return C + vec3(cos(th) * q * R, sin(th) * q * R * .92, z + .012); }
      void main(){ float a = position.x + .5, q = position.y + .5; vec3 p = surf(a, q), ta = surf(a + .004, q) - p, tq = surf(a, q + .012) - p;
        vec4 mv = modelViewMatrix * vec4(p, 1.); ev = -mv.xyz; nv = normalize(normalMatrix * cross(ta, tq + vec3(1e-5))); st = vec2(a, q); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `${NOISE} ${WATER}
      varying vec3 nv, ev; varying vec2 st; uniform float drain;
      void main(){
        if (st.y > .93 || k < .004) discard;
        float q = st.y, th = st.x * 6.28318, sw = th + 2.3 * log(q + .08) - time * 1.25;
        vec2 flow = vec2(cos(sw) * .3 + q * .5, sin(sw) * .3 + q * 1.5);
        vec4 c = water(nv, ev, flow, smoothstep(.62, .76, q) * (1. - smoothstep(.82, .95, q)) * .75, q * .55);
        float streak = fbm(vec3(cos(sw * 1.) * 7., sin(sw) * 7., q * 4.5 + time * 1.1));
        float line = smoothstep(.56, .8, streak) * smoothstep(.12, .5, q) * (1. - smoothstep(.8, .98, q));
        float grain = n3(vec3(cos(th) * 40., sin(th) * 40., q * 60. + time * 9.));
        c.rgb = mix(c.rgb, vec3(.17, .34, .42) * (.4 + 1.2 * grain), line * .75);                  // 渦に引きこまれる泡の筋
        float dark = smoothstep(.06 * (1. - drain), .62 * (1. - .7 * drain), q);
        c.rgb += (vec3(.07, .006, .16) * smoothstep(.45, .8, fbm(vec3(cos(sw) * 1.6, sin(sw) * 1.6, q * 2. - time * .2))) + vec3(.0, .075, .045) * smoothstep(.5, .85, fbm(vec3(cos(sw) * 2.1 + 4., sin(sw) * 2.1, q * 2.6 + time * .25)))) * smoothstep(.18, .5, q);   // 底から差す淡い光
        c.rgb *= .015 + .985 * dark * dark;                                                      // 底は光が届かない
        float edge = n3(vec3(cos(th) * 5., sin(th) * 5., time * .8));
        c.a = k * (1. - smoothstep(.68 + edge * .16, 1., q)) * mix(1., c.a, dark);
        if (drain > .001) {
          // 外の端から舌の形に引いていき、膜は渦を巻く筋にちぎれて細くなる
          vec3 sp = vec3(cos(sw) * 5.5, sin(sw) * 5.5, q * 2.4 + time * 1.3);
          float fil = fbm(sp) * .7 + n3(sp * vec3(2.4, 2.4, 1.7)) * .3;
          float line = mix(1.14, -.02, drain * drain * .5 + drain * .5) + (fbm(vec3(cos(th) * 3.2, sin(th) * 3.2, 4.)) - .5) * .55 * min(1., drain * 3.);
          float body = 1. - smoothstep(line - .16, line, q);                                  // まだ水がある内側
          float cut = mix(.1, .64, smoothstep(.15, 1., drain + (q - .5) * .45 * drain));
          float streak = smoothstep(cut - .045, cut + .045, fil);
          float thread = smoothstep(cut + .06, cut + .13, fil) * (1. - smoothstep(line, line + .3, q));  // 引いた跡に残る細い筋
          float keep = max(body * mix(1., streak, smoothstep(.2, .85, drain)), thread * (1. - body) * .9);
          float lipf = max((1. - smoothstep(cut + .01, cut + .13, fil)) * streak * body, (1. - smoothstep(0., .07, abs(q - line + .05))) * .8) * smoothstep(.05, .3, drain);
          c.rgb = mix(c.rgb, vec3(.33, .45, .53) * (.5 + 1.1 * grain), lipf * .75);             // 膜の縁の泡と照り
          c.a *= keep * mix(1., .82, drain);
        }
        gl_FragColor = c; }` }));
  m.frustumCulled = false; m.renderOrder = -1; m.visible = false; scene.add(m);
  return { m, u };
}

/* ---------- 水が引いた跡：机に残る泡の網目と濡れ（中央へ寄りながら、ぷつぷつ消える） ---------- */
function residue(scene, { U, C }) {
  const u = { line: { value: 1.2 }, since: { value: 0 }, fade: { value: 0 }, k: { value: 0 }, R: { value: 3.25 * U }, U: { value: U } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(7.6 * U, 7.2 * U), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 d; void main(){ d = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `${NOISE} varying vec2 d; uniform float line, since, fade, k, R, U;
      // 泡の粒の並び：いちばん近い2粒との差が小さい所が、泡の膜の縁
      vec3 cells(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 8., b = 8., id = 0.;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)); vec3 c = vec3(i + g, 1.);
          vec2 o = vec2(h3(c), h3(c + 17.3)); float l = length(g + o - f); if (l < a) { b = a; a = l; id = h3(c + 5.1); } else if (l < b) b = l; }
        return vec3(a, b - a, id); }
      void main(){
        float r = length(d * vec2(1., 1.08)) / R;
        if (r > 1.25 || k < .004) discard;
        float th = atan(d.y, d.x), a = th + since * .5 * (1.2 - min(r, 1.));
        vec2 p = vec2(cos(a), sin(a)) * length(d) / U * (1. + since * .14);                        // 泡は中央へ寄っていく
        float patch_ = smoothstep(.4, .72, fbm(vec3(p * 1.15, 2.)) + (n3(vec3(p * 5., 6.)) - .5) * .3);
        vec2 warp = vec2(n3(vec3(p * 3., since * .3)), n3(vec3(p * 3. + 7., since * .3))) - .5;
        vec3 big = cells(p * 6.5 + warp * 1.4), tiny = cells(p * 17. + warp * 2.5);
        float froth = (1. - smoothstep(.02, .14, big.y)) * .7 * step(.3, big.z) + (1. - smoothstep(.04, .26, tiny.y)) * .55 + (1. - smoothstep(.1, .3, tiny.x)) * step(.72, tiny.z) * .9;
        float shown = smoothstep(line - .04, line + .14, r) * (1. - smoothstep(.86, 1.18, r + (n3(vec3(p * 1.7, 1.)) - .5) * .35));
        float live = smoothstep(fade * 1.15 - .14, fade * 1.15 + .02, n3(vec3(p * 3.6, 11.)) * .7 + tiny.z * .3);
        float foam = shown * live * clamp(froth * patch_, 0., 1.);
        float wet = shown * (1. - fade) * (.16 + .2 * smoothstep(.45, .75, fbm(vec3(p * .9 + 4., since * .2))));
        float sheen = pow(smoothstep(.62, .92, fbm(vec3(p * 2.3, since * .35 + 3.))), 2.) * shown * (1. - fade) * .6;
        vec3 col = mix(vec3(.001, .02, .035), vec3(.42, .53, .62), clamp(foam + sheen * .45, 0., 1.));
        gl_FragColor = vec4(col, k * clamp(foam * .68 + wet + sheen * .16, 0., 1.)); }` }));
  m.position.set(C.x, C.y, .016); m.renderOrder = .7; m.frustumCulled = false; m.visible = false; scene.add(m);
  return { m, u };
}

/* ---------- 大波が落とす影（波の手前に広がる暗がり） ---------- */
function waveShadow(scene) {
  const u = { k: { value: 0 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 st; void main(){ st = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `${NOISE} varying vec2 st; uniform float k;
      void main(){ float a = smoothstep(0., .72, st.y) * (1. - smoothstep(.9, 1., st.y)) * smoothstep(0., .2, st.x) * smoothstep(1., .8, st.x);
        a *= .75 + .5 * fbm(vec3(st * 4., 1.));
        gl_FragColor = vec4(.0002, .0014, .004, min(.88, a) * k); }` }));
  m.renderOrder = .6; m.frustumCulled = false; m.visible = false; scene.add(m);
  return { m, u };
}

/* ---------- 深海の底（レイヤー1）：水面の光のゆらぎ・紫と緑の光・中央の渦と寄せる波紋 ---------- */
function seabed(scene, board) {
  const u = { time: { value: 0 }, k: { value: 0 }, c: { value: new THREE.Vector2(board.x, board.y) }, sc: { value: board.w * .5 }, pull: { value: 0 }, burst: { value: 0 }, whirl: { value: 0 }, ebb: { value: 0 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(board.w * 5, board.h * 4), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 wp; void main(){ vec4 w = vec4(position, 1.); wp = (position.xy); gl_Position = projectionMatrix * modelViewMatrix * w; }',
    fragmentShader: `${NOISE} varying vec2 wp; uniform float time, k, sc, pull, burst, whirl, ebb; uniform vec2 c;
      float caustic(vec2 p, float t){ vec2 w = p + (vec2(n3(vec3(p * 1.3, t * .5)), n3(vec3(p * 1.3 + 5., t * .5))) - .5) * 1.1;
        float a = abs(n3(vec3(w * 2.1, t * .65)) - .5), b = abs(n3(vec3(w * 2.6 + 11., -t * .55)) - .5); return pow(1. - clamp((a + b) * 1.9, 0., 1.), 3.2); }
      void main(){
        vec2 d = wp; float r = length(d) / sc, an = atan(d.y, d.x);
        float swirlA = an + whirl * (2.6 / (r + .35));
        vec2 p = mix(d, vec2(cos(swirlA), sin(swirlA)) * length(d), step(.001, whirl)) / sc;
        float deep = fbm(vec3(p * 1.4, time * .12));
        vec3 col = mix(vec3(.0001, .0004, .0014), vec3(.0004, .0046, .0105), smoothstep(.3, .75, deep));
        col += vec3(.004, .032, .042) * pow(caustic(p * 1.5, time), 1.6) * (.7 + burst * .9) * smoothstep(.15, .8, r);      // 細い光のゆらぎ
        col += vec3(.016, .004, .04) * smoothstep(.5, .9, fbm(vec3(p * 1.1 + 3., time * .09)));   // 紫の光
        col += vec3(.001, .02, .015) * smoothstep(.52, .9, fbm(vec3(p * 1.25 - 5., time * .11)));   // 緑の光
        float rip = pow(.5 + .5 * sin(r * 17. + time * 9. + n3(vec3(p * 3., time)) * 5.), 5.) * exp(-r * 1.3) * smoothstep(.35, .7, fbm(vec3(p * 5., time)));
        col += vec3(.012, .075, .095) * rip * pull;                                                   // 中央へ寄せる波
        float arm = pow(.5 + .5 * sin(swirlA * 3. + r * 6.5 + deep * 4.), 4.);
        col += vec3(.014, .09, .11) * arm * min(1., whirl * .9) * exp(-r * .8) * (.2 + 1.2 * fbm(vec3(p * 6., time)));
        col += vec3(.16, .3, .38) * exp(-r * r * 12.) * burst * .7;
        col *= mix(1., .06, smoothstep(.9, 3.4, r));
        float a = k;
        if (ebb > .001) {
          float line = mix(6., -.4, ebb) + (fbm(vec3(cos(an) * 3.4, sin(an) * 3.4, time * .25)) - .5) * .8;
          a *= (1. - smoothstep(line - 2.4, line, r)) * (1. - .45 * smoothstep(.25, 1., ebb));
          col += vec3(.02, .07, .09) * (1. - smoothstep(0., .14, abs(r - line + .28))) * smoothstep(.45, .75, fbm(vec3(p * 9., time)));   // 引き際の水の照り
        }
        gl_FragColor = vec4(col, a); }` }));
  m.position.set(board.x, board.y, -.05); m.renderOrder = -3; m.frustumCulled = false; m.visible = false; scene.add(m);
  return { m, u };
}

/* ---------- 机を這う霧と、水の中に差す光の筋（レイヤー2。箱の中を少しずつ進んで描く立体） ---------- */
function deepFog(scene, board) {
  const size = new THREE.Vector3(board.w * 1.7, board.h * 1.25, 3.1);
  const u = { time: { value: 0 }, k: { value: 0 }, cam: { value: new THREE.Vector3() }, hsz: { value: size.clone().multiplyScalar(.5) }, pull: { value: 0 } };
  const STEPS = LIGHT ? 14 : 24;
  const m = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, side: THREE.BackSide,
    vertexShader: 'varying vec3 lp; void main(){ lp = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `${NOISE} varying vec3 lp; uniform vec3 cam, hsz; uniform float time, k, pull;
      void main(){
        vec3 ro = cam, rd = normalize(lp - cam), inv = 1. / rd;
        vec3 t0 = (-hsz - ro) * inv, t1 = (hsz - ro) * inv, lo = min(t0, t1), hi = max(t0, t1);
        float a = max(max(lo.x, lo.y), max(lo.z, 0.)), b = min(min(hi.x, hi.y), hi.z); if (b <= a) discard;
        float dt = (b - a) / float(${STEPS}), t = a + dt * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        vec3 sum = vec3(0.); float trans = 1.;
        for (int i = 0; i < ${STEPS}; i++) {
          vec3 p = ro + rd * t; float z = p.z + hsz.z; t += dt;
          vec2 q = p.xy; float r = length(q);
          q += normalize(q + 1e-4) * time * (.35 + pull * 1.5);                       // 霧は中央へ流れる
          float fog = smoothstep(.46, .82, fbm(vec3(q * 1.15, z * 2.2 - time * .25))) * exp(-z * 4.2) * 2.3;
          float ray = smoothstep(.6, .84, n3(vec3((p.x + z * .42) * 2.3, p.y * .55 + z * .2, time * .45))) * smoothstep(0., .5, z) * (1. - smoothstep(1.6, 3.1, z)) * .19;
          float side = smoothstep(-hsz.x * .6, hsz.x * .6, p.x + sin(time * .6 + p.y) * .8);
          vec3 fc = mix(mix(vec3(.012, .004, .035), vec3(.001, .012, .026), smoothstep(.0, .5, side)), vec3(.001, .022, .016), smoothstep(.55, 1., side));
          vec3 rc = mix(vec3(.025, .085, .11), mix(vec3(.055, .022, .12), vec3(.008, .08, .055), side), .5);
          float dens = (fog + ray * .5) * dt; sum += trans * (fc * fog + rc * ray) * dt * 1.5; trans *= exp(-dens * .9);
          if (trans < .06) break;
        }
        float edge = smoothstep(1.02, .78, abs(lp.x) / hsz.x) * smoothstep(1.02, .78, abs(lp.y) / hsz.y);
        gl_FragColor = vec4(sum / max(1. - trans, .001), (1. - trans) * k * mix(.6, 1., edge)); }` }));
  m.position.set(board.x, board.y, size.z / 2 + .01); m.renderOrder = -1.4; m.frustumCulled = false; m.visible = false; scene.add(m);
  return { m, u };
}

/* ---------- 水のしずく・泡（本物の立体の球。ふちが光る） ---------- */
function beads(scene, n, { order = 3.4, body = [.2, .7, .95], rim = [1.1, 1.4, 1.6], hollow = false } = {}) {
  const u = { k: { value: 1 } };
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 nv, ev; void main(){ vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.); nv = normalize(normalMatrix * mat3(instanceMatrix) * normal); ev = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform float k; varying vec3 nv, ev; void main(){ vec3 n = normalize(nv), e = normalize(ev); float f = pow(1. - clamp(abs(dot(n, e)), 0., 1.), 2.);
      float s = pow(max(dot(n, normalize(vec3(-.35, .6, .7))), 0.), 30.);
      vec3 c = vec3(${body}) * ${hollow ? '.15' : '.55'} + vec3(${rim}) * f + vec3(2.) * s;
      gl_FragColor = vec4(c, k * clamp(${hollow ? '.06' : '.45'} + f * ${hollow ? '.75' : '.6'} + s, 0., 1.)); }` }), n);
  mesh.frustumCulled = false; mesh.renderOrder = order; mesh.count = 0; scene.add(mesh);
  const o = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(); let i = 0;
  return {
    mesh, begin() { i = 0; },
    /** vx,vy,vz＝進む向き（速いほど細長く伸びる） */
    put(x, y, z, r, vx = 0, vy = 0, vz = 0) {
      if (i >= n || r <= 0) return;
      const v = Math.hypot(vx, vy, vz), st = 1 + Math.min(3.6, v * .5);
      o.position.set(x, y, z); if (v > .01) o.quaternion.setFromUnitVectors(up, dir.set(vx / v, vy / v, vz / v)); else o.quaternion.identity();
      o.scale.set(r / Math.sqrt(st), r * st, r / Math.sqrt(st)); o.updateMatrix(); mesh.setMatrixAt(i++, o.matrix);
    },
    end() { mesh.count = i; mesh.instanceMatrix.needsUpdate = true; mesh.visible = i > 0; },
  };
}

/* ---------- 飛沫：水のかたまりの絵（細かい粒と尾）を、飛ぶ向きに引き伸ばして大量に飛ばす ---------- */
function splashAtlas() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S * 2; const g = c.getContext('2d');
  let n = 11; const R = () => H(n++);
  const blob = (x, y, r, lum, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${lum},${lum},${lum},${a})`); gr.addColorStop(.55, `rgba(${lum},${lum},${lum},${a * .55})`); gr.addColorStop(1, `rgba(${lum},${lum},${lum},0)`); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); };
  for (let cell = 0; cell < 4; cell++) {
    const cx = (cell % 2) * S + S / 2, cy = Math.floor(cell / 2) * S + S / 2;
    for (let i = 0; i < 26; i++) { const a = R() * 6.283, d = R() ** 1.3 * 44; blob(cx + Math.cos(a) * d * .7, cy + Math.sin(a) * d * 1.3, 14 + R() * 26, 80 + (R() * 90 | 0), .27); }
    for (let i = 0; i < 90; i++) { // ちぎれた尾：上へ細く伸びる
      const x = cx + (R() - .5) * 108, y = cy + (R() - .35) * 130, len = 6 + R() * 34, w = .6 + R() ** 2 * 2.8, lum = 150 + (R() * 105 | 0);
      g.strokeStyle = `rgba(${lum},${lum},${lum},${.35 + R() * .5})`; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y);
      g.quadraticCurveTo(x + (x - cx) * .06, y - len * .5, x + (x - cx) * .2, Math.max(cy - 122, y - len)); g.stroke();
    }
    for (let i = 0; i < 420; i++) { const a = R() * 6.283, d = R() ** .75 * 116, r = .6 + R() ** 5 * 6.5; blob(cx + Math.cos(a) * d * .75, cy + Math.sin(a) * d, r * 1.5, 210 + (R() * 45 | 0), .95 * (1 - d / 150)); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t;
}
function splashes(scene, atlas, N, { order = 3.45 } = {}) {
  const geo = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(1, 1); geo.index = q.index; geo.setAttribute('position', q.attributes.position); geo.setAttribute('uv', q.attributes.uv);
  const attr = n => new THREE.InstancedBufferAttribute(new Float32Array(N * n), n).setUsage(THREE.DynamicDrawUsage);
  const at = attr(3), vel = attr(3), col = attr(4), par = attr(3);
  geo.setAttribute('aP', at); geo.setAttribute('aV', vel); geo.setAttribute('aC', col); geo.setAttribute('aS', par);
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { map: { value: atlas } }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec3 aP, aV, aS; attribute vec4 aC; varying vec2 st; varying vec4 c; varying float core;
      void main(){
        vec4 mv = modelViewMatrix * vec4(aP, 1.); vec2 v = (modelViewMatrix * vec4(aV, 0.)).xy; float sp = length(v);
        vec2 up = sp > .001 ? v / sp : vec2(0., 1.), right = vec2(up.y, -up.x); float stretch = 1. + min(1.3, sp * .22);
        mv.xy += right * position.x * aS.x / sqrt(stretch) + up * position.y * aS.x * stretch;
        float cell = aS.y; st = uv * .5 + vec2(mod(cell, 2.), floor(cell / 2.)) * .5; c = aC; core = aS.z;
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map; varying vec2 st; varying vec4 c; varying float core;
      void main(){ vec4 t = texture2D(map, st); float a = t.a * c.a; if (a < .02) discard;
        vec3 col = c.rgb * (.3 + 1.05 * t.r) + vec3(.76, .86, .94) * pow(t.r, 6.) * core;
        gl_FragColor = vec4(col, min(1., a * 1.25)); }` }));
  m.frustumCulled = false; m.renderOrder = order; scene.add(m);
  let i = 0;
  return {
    mesh: m, begin() { i = 0; },
    put(x, y, z, size, vx, vy, vz, rgb, a, core = 0, cell = 0) {
      if (i >= N || a <= .01) return;
      at.setXYZ(i, x, y, z); vel.setXYZ(i, vx, vy, vz); col.setXYZW(i, rgb[0], rgb[1], rgb[2], a); par.setXYZ(i, size, cell & 3, core); i++;
    },
    end() { geo.instanceCount = i; for (const b of [at, vel, col, par]) b.needsUpdate = true; m.visible = i > 0; },
  };
}

/* ---------- ガラスの割れ方：打たれた点から放射状の割れ目と、それを横切る割れ目。ひびの線と破片の形は同じもの ---------- */
export function fracture(seed) {
  const W = CW / 2, Hh = CH / 2, O = [(H(seed + 1) - .5) * CW * .3, (H(seed + 2) - .3) * CH * .28];
  const B = [[-W, -Hh], [W, -Hh], [W, Hh], [-W, Hh], [(H(seed + 3) - .5) * CW * .5, -Hh], [(H(seed + 4) - .5) * CW * .5, Hh], [-W, (H(seed + 5) - .5) * CH * .6], [W, (H(seed + 6) - .5) * CH * .6], [-W, (H(seed + 7) - .2) * Hh], [W, -(H(seed + 8) - .2) * Hh]];
  B.sort((p, q) => Math.atan2(p[1] - O[1], p[0] - O[0]) - Math.atan2(q[1] - O[1], q[0] - O[0]));
  const M = B.map((b, i) => { const f = .34 + H(seed + 20 + i) * .28; return [O[0] + (b[0] - O[0]) * f + (H(seed + 40 + i) - .5) * .05, O[1] + (b[1] - O[1]) * f + (H(seed + 60 + i) - .5) * .05]; });
  const pieces = [];
  for (let i = 0; i < B.length; i++) { const j = (i + 1) % B.length; pieces.push([O, M[i], M[j]]); pieces.push([M[i], B[i], B[j], M[j]]); }
  return { O, pieces };
}
export function crackPlane({ O, pieces }) {
  const c = document.createElement('canvas'); c.width = 354; c.height = 516; const g = c.getContext('2d');
  const X = p => (p[0] / CW + .5) * 354, Y = p => (.5 - p[1] / CH) * 516;
  g.lineJoin = 'round';
  const trace = () => { for (const poly of pieces) { g.beginPath(); poly.forEach((p, i) => i ? g.lineTo(X(p), Y(p)) : g.moveTo(X(p), Y(p))); g.closePath(); g.stroke(); } };
  g.strokeStyle = 'rgba(70,190,255,.28)'; g.lineWidth = 13; trace();
  g.strokeStyle = 'rgba(0,10,30,.85)'; g.lineWidth = 5.5; trace();
  g.strokeStyle = '#eafaff'; g.lineWidth = 2.4; trace();
  { const gr = g.createRadialGradient(X(O), Y(O), 0, X(O), Y(O), 75); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(.3, 'rgba(160,225,255,.5)'); gr.addColorStop(1, 'rgba(80,190,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(X(O), Y(O), 75, 0, 6.283); g.fill(); }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const u = { map: { value: map }, r: { value: 0 }, o: { value: new THREE.Vector2(O[0] / CW + .5, O[1] / CH + .5) } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(CW, CH), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 st; void main(){ st = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform sampler2D map; uniform float r; uniform vec2 o; varying vec2 st; void main(){ vec4 t = texture2D(map, st); float d = distance(st * vec2(.69, 1.), o * vec2(.69, 1.)); gl_FragColor = vec4(t.rgb * 1.3, t.a * (1. - smoothstep(r - .08, r, d))); }' }));
  m.position.z = .03; m.renderOrder = 1.6; m.visible = false;
  return { m, u };
}

/* ---------- ガラスの破片：厚みのある欠片に札の絵が残る（1枚の札＝1回の描画。動きは頂点で作る） ---------- */
function shardGeometry({ O, pieces }, seed) {
  const pos = [], uv = [], cen = [], rnd = [], face = [], nor = [];
  const T = .045;
  pieces.forEach((poly, id) => {
    const cx = poly.reduce((a, p) => a + p[0], 0) / poly.length, cy = poly.reduce((a, p) => a + p[1], 0) / poly.length;
    const r = [H(seed + id * 3.1), H(seed + id * 5.7), H(seed + id * 7.9), H(seed + id * 11.3)];
    const P = poly.map(q => [cx + (q[0] - cx) * .985, cy + (q[1] - cy) * .985]);
    const area = P.reduce((a, p, i) => { const q = P[(i + 1) % P.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0);
    if (area < 0) P.reverse();
    const vert = (p, z, u, f, n) => { pos.push(p[0], p[1], z); uv.push(u[0], u[1]); cen.push(cx, cy, 0); rnd.push(...r); face.push(f); nor.push(...n); };
    const U = p => [p[0] / CW + .5, p[1] / CH + .5], Ub = p => [.5 - p[0] / CW, p[1] / CH + .5];
    for (let i = 1; i < P.length - 1; i++) {
      for (const p of [P[0], P[i], P[i + 1]]) vert(p, T / 2, U(p), 0, [0, 0, 1]);
      for (const p of [P[0], P[i + 1], P[i]]) vert(p, -T / 2, Ub(p), 1, [0, 0, -1]);
    }
    P.forEach((p, i) => {
      const q = P[(i + 1) % P.length], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, n = [dy / l, -dx / l, 0];
      for (const [v, z] of [[p, T / 2], [p, -T / 2], [q, -T / 2], [p, T / 2], [q, -T / 2], [q, T / 2]]) vert(v, z, U(v), 2, n);
    });
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aC', new THREE.Float32BufferAttribute(cen, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(rnd, 4));
  g.setAttribute('aF', new THREE.Float32BufferAttribute(face, 1)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}
export function shards(scene, frac, seed, face, back) {
  const u = { d: { value: 0 }, gather: { value: 0 }, to: { value: new THREE.Vector3() }, map: { value: face }, mapB: { value: back }, k: { value: 1 }, spin: { value: 1 }, O: { value: new THREE.Vector2(...frac.O) } };
  const m = new THREE.Mesh(shardGeometry(frac, seed), new THREE.ShaderMaterial({ uniforms: u, transparent: true, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aC; attribute vec4 aR; attribute float aF; uniform float d, gather, spin; uniform vec3 to; uniform vec2 O;
      varying vec2 st; varying vec3 nv, ev; varying float f, rr;
      vec3 rot(vec3 v, vec3 ax, float an){ return v * cos(an) + cross(ax, v) * sin(an) + ax * dot(ax, v) * (1. - cos(an)); }
      void main(){
        vec3 ax = normalize(vec3(aR.x - .5, aR.y - .5, (aR.z - .5) * .5) + vec3(.001));
        float go = (1. - exp(-d * 4.2)) / 4.2;                                            // はじけてから、水の中でゆっくりになる
        float an = go * (.4 + aR.w * 2.6) + d * (.12 + aR.x * .22) * (aR.y > .5 ? 1. : -1.);
        vec3 local = rot(position - aC, ax, an), nn = rot(normal, ax, an);
        vec2 from = aC.xy - O; float near = exp(-length(from) * 4.);
        vec3 c = aC + vec3(normalize(from + .001) * (1.9 + aR.x * 3.), 1.2 + near * 4.6 + aR.z * 2.6) * go;
        float sw = d * d * .28 * spin; c.xy = mat2(cos(sw), sin(sw), -sin(sw), cos(sw)) * c.xy;   // 水に巻かれて流れる
        c.xy += vec2(sin(d * 2.4 + aR.w * 6.), cos(d * 2. + aR.z * 6.)) * .09 * min(1., d);
        c.z += d * d * .12;
        float g = clamp(gather * (1.35 + aR.z * .5) - aR.z * .35, 0., 1.); g = g * g * (3. - 2. * g);
        float a2 = (1. - g) * (5. + aR.x * 4.) * g;
        vec3 orbit = vec3(cos(a2 + aR.y * 6.28), sin(a2 + aR.y * 6.28), .35) * sin(g * 3.14159) * (.5 + aR.x * .8);
        vec3 p = mix(c, to, g) + orbit + local * mix(1. + go * 1.6, .2, g);
        vec4 mv = modelViewMatrix * vec4(p, 1.); ev = -mv.xyz; nv = normalize(normalMatrix * nn); st = uv; f = aF; rr = aR.w;
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map, mapB; uniform float k, d, gather; varying vec2 st; varying vec3 nv, ev; varying float f, rr;
      void main(){
        vec3 n = normalize(nv), e = normalize(ev); if (dot(n, e) < 0.) n = -n;
        float fres = pow(1. - clamp(dot(n, e), 0., 1.), 2.4);
        vec3 refl = reflect(-e, n);
        float gl = pow(max(dot(refl, normalize(vec3(-.35, .55, .75))), 0.), 22.), gl2 = pow(max(dot(refl, normalize(vec3(.6, -.15, .7))), 0.), 16.);
        float flash = exp(-d * 9.);
        vec3 col; float a;
        if (f < 1.5) {
          vec2 off = n.xy * .022 * min(1., d * 8.);                                          // ガラス越しに絵がずれて色がにじむ
          if (f < .5) col = vec3(texture2D(map, st + off).r, texture2D(map, st).g, texture2D(map, st - off).b);
          else col = texture2D(mapB, st + off).rgb;
          col = pow(col, vec3(.8)) * vec3(1.0, 1.06, 1.14);
          float band = pow(max(0., sin(dot(st, vec2(8., 5.)) - d * 5. + rr * 6.28)), 24.);    // 面を走る反射
          col += vec3(.08, .2, .27) * band * .28 + vec3(.02, .08, .13) * fres * .7;
          a = .97;
        } else { col = vec3(.012, .085, .13) + vec3(.6, .76, .86) * gl; a = .9; }
        col += vec3(.9) * gl + vec3(.1, .045, .24) * gl2 * .5 + vec3(.7, .85, .95) * flash * .06;
        gl_FragColor = vec4(col, a * k * (1. - smoothstep(.93, 1., gather))); }` }));
  m.frustumCulled = false; m.renderOrder = 1.5; m.visible = false; scene.add(m);
  return { m, u };
}

/** cards：盤の札すべて [{ at:{x,y,w,h}, face:canvas, gy:{x,y}, destroy }]／cast：{ face, from, to, gy } */
export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene, camera } = st;
  let ENV = false; const addOrig = scene.add.bind(scene); scene.add = (...os) => { for (const o of os) if (ENV || o.renderOrder < 0) o.traverse(c => (c.layers.enable(3), digi(c.material))); return addOrig(...os); };   // 背景・水・光の粒など札以外の層は、普通の絵には描かず、点々の地図（層3）にだけ描く
  const ENVW = fn => (...a) => { ENV = true; try { return fn(...a); } finally { ENV = false; } };
  const board = at3d(ctx.board) || { x: 0, y: 0, w: 5.6, h: 8 };
  const C = V(board.x, board.y, 0);
  const back = tex(cardBack());
  const make = face => { const holder = new THREE.Group(), t = tex(face), card = makeCard(t, back); card.traverse(o => { if (o.isMesh) o.renderOrder = 1; }); holder.add(card); scene.add(holder); return { holder, card, t }; };
  const list = ctx.targets || [];
  let order = 0;
  const step = Math.min(STEP, 1350 / Math.max(1, list.filter(c => c.destroy).length - 1)); // 7体以上の対戦でも、渦が集め始める前に全部割れる（6体までは見本どおり）
  const cards = list.map((c, i) => {
    const o = { ...c, ...make(c.face), i, k: Math.min(c.at.w, c.at.h) / CW, base: c.at.w > c.at.h ? Math.PI / 2 : 0, r: [0, 1, 2, 3, 4, 5].map(n => H(i * 13 + n + 2)) };
    if (c.destroy) {
      o.crackAt = CRACK + order++ * step; o.breakAt = o.crackAt + BREAK;
      const frac = fracture(i * 31 + 5);
      o.crack = crackPlane(frac); o.holder.add(o.crack.m);
      o.shard = shards(scene, frac, i * 47 + 3, o.t, back);
    }
    return o;
  });
  const cast = ctx.cast ? { ...make(ctx.cast.face) } : null;

  const bed = ENVW(seabed)(scene, board), fog = ENVW(deepFog)(scene, board); digi(bed.m.material, SKYK, .3); digi(fog.m.material, 1, .3);
  const lows = [bed.m, fog.m];
  const U = board.w / 5.6;   // 大きさの単位（卓の幅に合わせる）
  const waves = [
    { ...ENVW(waveMesh)(scene, { W: board.w * 1.9, L: 3.1 * U, Hw: 3.0 * U, seed: 1.3, wall: 1 }), t0: ERUPT + 260, dur: 2500, from: board.h * .7, to: -board.h * .46, turn: 0, peak: 1 },
    { ...ENVW(waveMesh)(scene, { W: board.h * 1.15, L: 2.1 * U, Hw: 1.55 * U, seed: 7.7 }), t0: WAVE2, dur: 1550, from: board.w * .86, to: -board.w * .7, turn: -1.3, peak: .9 },
    { ...ENVW(waveMesh)(scene, { W: board.h * 1.05, L: 1.9 * U, Hw: 1.3 * U, seed: 4.1 }), t0: WAVE2 + 350, dur: 1500, from: board.w * .86, to: -board.w * .65, turn: 1.42, peak: .8 },
  ];
  for (const w of waves) { w.m.position.set(C.x, C.y, 0); w.m.rotation.z = w.turn; }

  // 水柱：中央の太い1本と、まわりの扇（札の絵の形）
  const JETS = [{ dx: 0, dy: 1, spread: .3 * U, h: 4.3 * U, r: .4 * U, seed: .5, t: 0 }];
  const NJ = LIGHT ? 5 : 11;
  for (let n = 0; n < NJ; n++) {
    const a = (n + .5) / NJ * 6.283 + (H(n + 3) - .5) * .35, far = n % 2;
    JETS.push({ dx: Math.cos(a), dy: Math.sin(a) * .8, spread: (far ? 3.0 : 1.8) * U * (.85 + H(n + 9) * .3), h: (far ? 2.3 : 3.4) * U * (.85 + H(n + 5) * .3), r: (far ? .27 : .36) * U, seed: n * 2.3 + 1, t: 40 + H(n + 7) * 170 });
  }
  const jets = JETS.map(j => ({ ...j, ...ENVW(jetMesh)(scene, j, C) }));
  const arms = Array.from({ length: 5 }, (_, i) => ENVW(armMesh)(scene, { a0: i / 5 * 6.283, U, C, seed: i * 1.9 + .4 }));
  const pit = ENVW(abyss)(scene, { U, C }), shade = ENVW(waveShadow)(scene), left = ENVW(residue)(scene, { U, C });
  const crowns = [
    { ...ENVW(crownMesh)(scene, { R0: .25 * U, R1: 2.9 * U, Hc: 1.25 * U, seed: 2.2 }), t0: ERUPT - 40, dur: 1250 },
    { ...ENVW(crownMesh)(scene, { R0: .15 * U, R1: 1.35 * U, Hc: 2.0 * U, seed: 5.6 }), t0: ERUPT + 90, dur: 1100 },
  ];
  for (const w of crowns) w.m.position.set(C.x, C.y, 0);

  const spray = ENVW(softMotes)(scene, LIGHT ? 1500 : 2600, { order: 3.5, additive: false });
  const glints = ENVW(softMotes)(scene, LIGHT ? 620 : 900, { order: 3.7 });
  const drops = ENVW(beads)(scene, LIGHT ? 300 : 460, { body: [.005, .045, .07], rim: [.52, .68, .78] });
  const bubbles = ENVW(beads)(scene, LIGHT ? 60 : 110, { order: -1, hollow: true, rim: [.18, .3, .38], body: [.005, .035, .06] });
  lows.push(bubbles.mesh);
  const splash = ENVW(splashes)(scene, splashAtlas(), LIGHT ? 1300 : 2000);
  const WHITE = [.92, 1.0, 1.06], CYAN = [.025, .28, .34], BLUE = [.002, .075, .145], NAVY = [.0005, .014, .042];
  const mix3 = (a, b, p) => [lerp(a[0], b[0], p), lerp(a[1], b[1], p), lerp(a[2], b[2], p)];

  const gyFor = c => V((c.gy || ctx.cast?.gy || board).x, (c.gy || ctx.cast?.gy || board).y, .12);
  const v = new THREE.Vector3(), inv = new THREE.Matrix4();

  /** 札の姿勢（水に持ち上げられて揉まれる） */
  const pose = (c, t) => {
    const lift = io(seg(t, ERUPT + c.r[0] * 260, ERUPT + 900 + c.r[0] * 260)), s = t / 1000;
    const hit = io(seg(t, WAVE1 + 500 + c.r[1] * 500, WAVE1 + 1100 + c.r[1] * 500));
    const dx = c.at.x - C.x, dy = c.at.y - C.y, R = Math.hypot(dx, dy) || 1, sw = hit * (.5 + c.r[2] * .5) * seg(t, WAVE1, GATHER);
    const cs = Math.cos(sw), sn = Math.sin(sw), push = 1 + lift * .12 - hit * .1;
    return {
      x: C.x + (dx * cs - dy * sn) * push + Math.sin(s * 3.1 + c.r[3] * 6) * .1 * lift,
      y: C.y + (dx * sn + dy * cs) * push + Math.cos(s * 2.6 + c.r[4] * 6) * .09 * lift,
      z: .09 + lift * (.55 + c.r[3] * .5) + Math.sin(s * 4.2 + c.r[5] * 6) * .14 * lift + hit * .2,
      rx: lift * ((c.r[4] - .5) * .6 + Math.sin(s * 3.4 + c.r[5] * 6) * .28) - hit * .25, ry: lift * (Math.sin(s * 2.7 + c.r[1] * 6) * .5 + (c.r[2] - .5) * hit), rz: c.base + lift * ((c.r[1] - .5) * .5) + sw * .7,
    };
  };
  const place = (o, f, k) => { o.holder.position.set(f.x, f.y, f.z); o.holder.rotation.set(f.rx, f.ry, f.rz); o.holder.scale.setScalar(k); };

  const draw = t => {
    const s = t / 1000;
    const deep = io(seg(t, 0, 800)) * (1 - io(seg(t, 8500, 9150)));
    const drain = Math.pow(seg(t, DRAIN0, DRAIN1), 1.15), ebb = io(seg(t, 7100, 8900));
    const slow = Math.max(0, Math.min(s, 8.3) - 6.55), flowT = s - slow * slow * .15 - Math.max(0, s - 8.3) * .52;      // 勢いが落ちる
    const pull = io(seg(t, CHARGE, ERUPT - 150)) * (1 - io(seg(t, ERUPT, ERUPT + 500)));
    const burst = seg(t, ERUPT, ERUPT + 160) * (1 - .65 * io(seg(t, ERUPT + 200, ERUPT + 1400))) * (1 - io(seg(t, GATHER, FLASH)));
    const whirl = io(seg(t, GATHER - 500, GATHER + 500)) * (1 - io(seg(t, FLASH, FLASH + 500)));

    bed.u.time.value = s; bed.u.k.value = deep; bed.u.pull.value = pull; bed.u.burst.value = burst; bed.u.whirl.value = whirl * (1 + seg(t, GATHER, FLASH) * 1.6); bed.m.visible = deep > .002; bed.u.ebb.value = ebb; globalThis.__fxAmt = deep;
    fog.u.time.value = s; fog.u.k.value = deep * (1 - ebb); fog.u.pull.value = pull + whirl; fog.m.visible = deep > .002;
    fog.m.updateWorldMatrix(true, false); camera.updateWorldMatrix(true, false);
    fog.u.cam.value.copy(camera.position).applyMatrix4(inv.copy(fog.m.matrixWorld).invert());

    // 水柱
    for (const j of jets) {
      const a = t - (ERUPT + j.t), alive = a > 0 && t < WAVE2 + 500;
      j.m.visible = alive; if (!alive) continue;
      j.u.time.value = s; j.u.grow.value = out(seg(a, 0, 430)) * 1.12;
      j.u.pinch.value = (.5 + .5 * out(seg(a, 0, 300))) * (1 - .75 * io(seg(t, WAVE1 + 500, WAVE2 + 500)));
      j.u.k.value = .46 * io(seg(a, 60, 320)) * (1 - io(seg(t, WAVE2 - 200, WAVE2 + 480)));
    }
    // 大波
    for (const w of waves) {
      const p = seg(t, w.t0, w.t0 + w.dur), on = p > 0 && p < 1;
      w.m.visible = on; if (!on) continue;
      w.u.time.value = s + w.peak; w.u.k.value = io(seg(p, 0, .14)) * (1 - io(seg(p, .78, 1))) * .97;
      const big = w.peak === 1;
      w.u.Y.value = lerp(w.from, w.to, big ? Math.pow(p, 2.1) * .8 + p * .2 : p * .55 + io(p) * .45);                  // 大波はゆっくり迫り、最後に一気に落ちる
      w.u.Hw.value = (big ? 3.0 : w.peak > .85 ? 1.55 : 1.3) * U * (big ? .5 + .5 * io(seg(p, 0, .48)) : .45 + .55 * out(seg(p, 0, .35))) * (1 - .6 * io(seg(p, big ? .76 : .7, 1)));
      if (big) w.u.k.value = io(seg(p, .03, .3)) * (1 - io(seg(p, .84, 1)));
    }

    // 札
    for (const c of cards) {
      const broke = c.destroy && t >= c.breakAt;
      if (!c.destroy) { // 魔法・罠は壊れない：水に揺られて、元の場所へ戻る
        const f = pose(c, Math.min(t, GATHER)), b = io(seg(t, GATHER, FLASH + 300));
        place(c, b > 0 ? { x: lerp(f.x, c.at.x, b), y: lerp(f.y, c.at.y, b), z: lerp(f.z, .09, b), rx: f.rx * (1 - b), ry: f.ry * (1 - b), rz: lerp(f.rz, c.base, b) } : f, c.k);
        c.card.opacity(t >= 0 ? 1 : 0); continue;
      }
      const f = pose(c, Math.min(t, c.breakAt));
      const jitter = seg(t, c.crackAt, c.crackAt + 130) * (1 - seg(t, c.crackAt + 150, c.crackAt + 260)); const face = io(seg(t, c.crackAt - 380, c.crackAt + 20)); f.rx *= 1 - .8 * face; f.ry *= 1 - face; f.z += .28 * face;
      if (jitter > 0 && !broke) { f.x += Math.sin(t / 13) * .035 * jitter; f.y += Math.cos(t / 11) * .03 * jitter; }
      place(c, f, c.k);
      c.card.opacity(t >= 0 && !broke ? 1 : 0);
      // ひび：打たれた点から一気に走る → 一瞬止まる → 砕ける
      c.crack.m.visible = !broke && t >= c.crackAt; c.crack.u.r.value = out(seg(t, c.crackAt, c.crackAt + 150)) * 1.3;
      const sh = c.shard; sh.m.visible = broke && t < FLASH + 250;
      if (sh.m.visible) {
        sh.m.position.copy(c.holder.position); sh.m.rotation.copy(c.holder.rotation); sh.m.scale.copy(c.holder.scale); sh.m.updateMatrix();
        sh.u.d.value = (t - c.breakAt) / 1000;
 sh.u.gather.value = seg(t, GATHER, FLASH); sh.u.spin.value = c.i % 2 ? 1 : -1;
        sh.u.to.value.copy(gyFor(c)).applyMatrix4(inv.copy(sh.m.matrix).invert());
      }
    }

    // しぶき（白い水の粒）と光る粒
    spray.begin(); glints.begin();
    if (t > ERUPT && t < FLASH) {
      const NS = LIGHT ? 68 : 110;
      jets.forEach((j, jn) => {
        const life = 900;
        for (let i = 0; i < NS; i++) {
          const born = ERUPT + j.t + 110 + ((i / NS) + H(i + jn * 101) / NS) * 2100, age = (t - born) / life;
          if (age <= 0 || age >= 1) continue;
          const u0 = .42 + H(i * 3 + jn) * .55, p = jetPath(j, u0, C), a = H(i * 7 + jn * 13) * 6.283, sp = .25 + H(i + jn * 5) * 1.25, sec = age * life / 1000;
          const x = p.x + (j.dx * j.spread * .9 + Math.cos(a) * sp) * sec, y = p.y + (j.dy * j.spread * .9 + Math.sin(a) * sp) * sec, z = p.z + (1.3 + H(i + jn) * 2.2) * U * sec - 4.6 * sec * sec;
          if (z < 0) continue;
          spray.put(x, y, z, (.012 + H(i + 40) ** 3 * .085) * U, [.5, .66, .76], (1 - age) * .72);
          if (i % 4 === 0) glints.put(x, y, z, (.025 + H(i + 60) * .03) * U, i % 8 ? ICE : AQUA, (1 - age) * .8);
        }
      });
      // 大波の先から飛ぶしぶき
      for (const w of waves) {
        if (!w.m.visible) continue;
        const Y = w.u.Y.value, h = w.u.Hw.value, W = w.u.W.value, cz = Math.cos(w.turn), sz = Math.sin(w.turn), N = LIGHT ? 170 : 330;
        for (let i = 0; i < N; i++) {
          const age = (s * (1.1 + H(i + 3) * .9) + H(i + 5)) % 1, a = H(i + 11), lx = (a - .5) * W * .92 + (H(i + 12) - .5) * .25;
          const ly = Y - h * .42 - age * (.5 + H(i + 13) * 1.3) * U, z = h * (.55 + H(i + 14) * .6) + age * (.9 + H(i + 15)) * U - 2.4 * age * age * U;
          if (z < 0) continue;
          const x = C.x + lx * cz - ly * sz, y = C.y + lx * sz + ly * cz;
          spray.put(x, y, z, (.03 + H(i + 16) * .09) * U, [.6, .92, 1.12], (1 - age) * w.u.k.value * .9);
          if (i % 3 === 0) glints.put(x, y, z + .03, .03 * U, i % 9 ? ICE : i % 2 ? PURPLE : GREEN, (1 - age) * w.u.k.value);
        }
      }
    }
    // 砕けた瞬間の光と、きらめく欠片の粉
    for (const c of cards) if (c.destroy) {
      const a = (t - c.breakAt) / 700; if (a <= 0 || a >= 1) continue;
      const p = c.holder.position;
      glints.put(p.x, p.y, p.z + .15, (.3 + out(a) * 1.1) * c.k, ICE, (1 - a) ** 3 * seg(t, c.breakAt + 40, c.breakAt + 130) * .28);
      for (let n = 0; n < 34; n++) {
        const g = H(n + c.i * 19) * 6.283, el = H(n + c.i * 23 + 1) * 1.5 - .2, sp = (.5 + H(n + c.i + 2) * 1.8) * out(a);
        glints.put(p.x + Math.cos(g) * Math.cos(el) * sp, p.y + Math.sin(g) * Math.cos(el) * sp, p.z + Math.sin(el) * sp - a * a * .6, (.02 + H(n + 9) * .05) * (1 - a), n % 5 === 0 ? PURPLE : ICE, 1 - a);
      }
    }
    // 中央：引き寄せられて光る水と、噴き出す瞬間のまぶしさ
    if (pull > .01) for (let i = 0; i < (LIGHT ? 90 : 170); i++) {
      const f = (s * (.7 + H(i + 1) * .7) + H(i + 2)) % 1, a = H(i + 3) * 6.283 + f * 2.4, R = (1 - f) * (1.1 + H(i + 4) * 2.2) * U;
      glints.put(C.x + Math.cos(a) * R, C.y + Math.sin(a) * R * .9, .08 + f * f * .7 * H(i + 5), (.025 + H(i + 6) * .05) * U, i % 7 === 0 ? PURPLE : i % 5 === 0 ? GREEN : AQUA, pull * Math.sin(f * Math.PI));
    }
    if (pull > .01) glints.put(C.x, C.y, .2, (.3 + pull * 1.1) * U, AQUA, pull * .55);
    spray.end(); glints.end();

    // 水のかたまり：噴き上がり（紺の外側→水色→白い芯の順に重ねる）・大波の波頭・砕ける衝撃
    splash.begin();
    if (t > ERUPT - 80 && t < WAVE2 + 1200) {
      const NE = LIGHT ? 780 : 1200;
      for (let kind = 0; kind < 3; kind++) for (let i = kind; i < NE; i += 3) {
        const born = ERUPT - 70 + Math.pow(H(i * 3 + 901), 2.1) * 1800, life = 560 + H(i * 3 + 902) * 640, a = (t - born) / life;
        if (a <= 0 || a >= 1) continue;
        const sec = a * life / 1000, th = kind === 2 ? H(i + 903) * .34 : kind === 1 ? .1 + H(i + 903) * .62 : .3 + H(i + 903) * .85, ph = H(i + 904) * 6.283;
        const v0 = (kind === 2 ? 7 + H(i + 905) * 5.5 : kind === 1 ? 5.4 + H(i + 905) * 5 : 4 + H(i + 905) * 5) * U;
        const dx = Math.sin(th) * Math.cos(ph), dy = Math.sin(th) * Math.sin(ph) * .62, dz = Math.cos(th);
        const run = v0 * (1 - Math.exp(-2.2 * sec)) / 2.2, now = v0 * Math.exp(-2.2 * sec), r0 = H(i + 906) * .3 * U;
        const z = .12 + dz * run - 1.9 * sec * sec * U; if (z < 0) continue;
        let rgb = kind === 2 ? mix3(WHITE, CYAN, a * a) : kind === 1 ? mix3(CYAN, BLUE, a) : mix3(BLUE, NAVY, a);
        if (kind === 1 && i % 7 === 1) rgb = [.085, .035, .2]; if (kind === 1 && i % 11 === 1) rgb = [.01, .13, .1];
        splash.put(C.x + Math.cos(ph) * r0 + dx * run, C.y + Math.sin(ph) * r0 * .7 + dy * run, z,
          (kind === 2 ? .3 + H(i + 907) * .42 : kind === 1 ? .42 + H(i + 907) * .6 : .65 + H(i + 907) * .9) * U * (.55 + a * 1.05),
          dx * now, dy * now, dz * now - 3.8 * sec * U, rgb, Math.min(1, a * 9) * Math.pow(1 - a, .65) * (kind === 2 ? .62 : .84), kind === 2 ? .55 * (1 - a) : kind === 1 ? .25 : 0, i);
      }
    }
    if (t > CHARGE - 150 && t < ERUPT + 250) {
      const gk = io(seg(t, CHARGE - 150, CHARGE + 500)) * (1 - io(seg(t, ERUPT - 60, ERUPT + 250)));
      for (let i = 0; i < (LIGHT ? 220 : 340); i++) {
        const f = (s * (.6 + H(i + 1001) * .14) + H(i + 1002)) % 1, ff = f * f * .7 + f * .3, a0 = (i % 5) / 5 * 6.283 + (H(i + 1003) - .5) * .8 * (1 - ff) - s * 1.5;
        const a = a0 + ff * 3.9, R = (1 - ff) * (2.7 + H(i + 1004) * .8) * U + .12, z = .08 + (H(i + 1005) * .22 + ff * ff * 1.1 * H(i + 1006)) * U;
        const vx = -Math.cos(a) * 2.6 - Math.sin(a) * 2.2, vy = -Math.sin(a) * 2.6 + Math.cos(a) * 2.2;
        splash.put(C.x + Math.cos(a) * R, C.y + Math.sin(a) * R * .9, z, (.09 + H(i + 1007) * .2) * U * (1.15 - ff * .5), vx * .5, vy * .5, ff,
          i % 9 === 0 ? [.085, .035, .2] : i % 13 === 0 ? [.01, .13, .1] : i % 3 === 0 ? mix3(CYAN, WHITE, ff) : mix3(BLUE, CYAN, ff), gk * Math.sin(Math.min(1, f * 1.08) * Math.PI) * .95, i % 3 === 0 ? .4 * ff : 0, i);
      }
    }
    for (const [t0, R1, Hc, dur] of [[ERUPT - 40, 2.9, 1.25, 1250], [ERUPT + 90, 1.35, 2.0, 1100]]) {
      const p = (t - t0) / dur; if (p <= 0 || p >= 1) continue;
      const grow = 1 - (1 - p) ** 3;
      for (let i = 0; i < (LIGHT ? 90 : 150); i++) {
        const th = H(i + 981) * 6.283, v = .35 + H(i + 982) * .75, rr = (lerp(.25, R1, grow) * (.85 + H(i + 983) * .3) + v * v * R1 * .36 * grow) * U;
        const z = Hc * U * Math.sin(Math.PI * Math.min(1, p * .92 + .05)) * v * (.7 + H(i + 984)), out_ = 3 * (1 - p);
        splash.put(C.x + Math.cos(th) * rr, C.y + Math.sin(th) * rr * .9, .08 + z, (.2 + H(i + 985) * .4) * U * (.7 + p), Math.cos(th) * out_, Math.sin(th) * out_, 2.5 - 6 * p,
          i % 4 === 0 ? mix3(WHITE, CYAN, p) : i % 4 === 1 ? mix3(CYAN, BLUE, p) : mix3(BLUE, NAVY, p), (1 - p) ** .8 * .8, i % 4 === 0 ? .4 : 0, i);
      }
    }
    for (const w of waves) {
      if (!w.m.visible) continue;
      const Y = w.u.Y.value, h = w.u.Hw.value, W = w.u.W.value, cz = Math.cos(w.turn), sz = Math.sin(w.turn), N = LIGHT ? 140 : 220, k = w.u.k.value;
      for (let i = 0; i < N; i++) {
        const age = (s * (1.3 + H(i + 951) * 1.1) + H(i + 952)) % 1, lx = (H(i + 953) - .5) * W * .9, ly = Y - h * .3 - age * .7 * U;
        const z = h * (.3 + H(i + 954) * .85) + age * .9 * U - 1.9 * age * age * U; if (z < 0) continue;
        const up = 1.8 - 4.5 * age, fw = -3.2;
        splash.put(C.x + lx * cz - ly * sz, C.y + lx * sz + ly * cz, z, (.14 + H(i + 955) * .3) * U * (.7 + age * .7), -fw * sz, fw * cz, up,
          i % 3 === 0 ? mix3(WHITE, CYAN, age) : mix3(CYAN, NAVY, age * .8), k * (1 - age) * Math.min(1, age * 8) * .72, i % 3 === 0 ? .6 : .1, i);
      }
    }
    for (const c of cards) if (c.destroy) {
      const d = (t - c.breakAt) / 1000; if (d < 0 || d > .7) continue;
      const p = c.holder.position, f = d / .7;
      for (let i = 0; i < 44; i++) {
        const g = H(i + c.i * 61) * 6.283, el = -.15 + H(i + c.i * 67 + 1) * 1.35, v0 = (2.4 + H(i + c.i * 71 + 2) * 5) * U;
        const dx = Math.cos(el) * Math.cos(g), dy = Math.cos(el) * Math.sin(g), dz = Math.sin(el), run = v0 * (1 - Math.exp(-5 * d)) / 5, now = v0 * Math.exp(-5 * d);
        splash.put(p.x + dx * (run + .42 * U), p.y + dy * (run + .5 * U), p.z + dz * run, (.2 + H(i + c.i * 73) * .42) * U * (.7 + f), dx * now, dy * now, dz * now,
          mix3(WHITE, BLUE, Math.min(1, f * 1.2 + (i % 3) * .25)), Math.pow(1 - f, 1.3) * .9, .7 * (1 - f), i);
      }
    }
    splash.end();

    // しずく：噴き上がりで大きな玉が飛び、手前（画面の方）へも迫る
    drops.begin();
    {
      const a = (t - ERUPT) / 1000;
      if (a > 0 && a < 2.6) for (let i = 0; i < (LIGHT ? 120 : 200); i++) {
        const d = a - H(i + 300) * .7; if (d <= 0) continue;
        const g = H(i + 301) * 6.283, sp = .5 + H(i + 302) * 2.6, up = 2.2 + H(i + 303) * 4.6;
        const x = C.x + Math.cos(g) * sp * d, y = C.y + Math.sin(g) * sp * .8 * d - (i % 6 === 0 ? d * 1.6 : 0), z = .2 + (up * d - 2.5 * d * d) * U;
        if (z < 0) continue;
        drops.put(x, y, z, (.011 + H(i + 304) ** 4 * .062) * U, Math.cos(g) * sp, Math.sin(g) * sp * .8, up - 5 * d);
      }
    }
    for (const c of cards) if (c.destroy) {
      const d = (t - c.breakAt) / 1000; if (d <= 0 || d > 1) continue;
      const p = c.holder.position;
      for (let i = 0; i < 16; i++) {
        const g = H(i + c.i * 41) * 6.283, sp = .5 + H(i + c.i * 43 + 1) * 1.6, up = 1 + H(i + c.i * 47 + 2) * 3;
        const z = p.z + (up * d - 3.2 * d * d) * U; if (z < 0) continue;
        drops.put(p.x + Math.cos(g) * sp * d, p.y + Math.sin(g) * sp * d, z, (.018 + H(i + c.i) ** 2 * .06) * U * (1 - d * .7), Math.cos(g) * sp, Math.sin(g) * sp, up - 6.4 * d);
      }
    }
    {
      const gulp = (t - (DRAIN1 - 330)) / 1000;                                                    // 渦が閉じる時のひと跳ね
      if (gulp > 0 && gulp < 1) for (let i = 0; i < (LIGHT ? 26 : 40); i++) {
        const g = H(i + 1201) * 6.283, sp = .15 + H(i + 1202) * .9, up = 1.4 + H(i + 1203) * 2.6, z = .05 + (up * gulp - 3.6 * gulp * gulp) * U; if (z < 0) continue;
        drops.put(C.x + Math.cos(g) * sp * gulp, C.y + Math.sin(g) * sp * gulp, z, (.012 + H(i + 1204) ** 3 * .05) * U, Math.cos(g) * sp, Math.sin(g) * sp, up - 7.2 * gulp);
      }
      if (t > DRAIN0 && t < 9350) {                                                                // 机に残る水滴（少しずつ小さくなる）
        const line = lerp(1.12, -.06, drain);
        for (let i = 0; i < (LIGHT ? 46 : 70); i++) {
          const g = H(i + 1301) * 6.283, q = .15 + H(i + 1302) * .85; if (q < line) continue;
          const life = 1 - io(seg(t, 8100 + H(i + 1303) * 700, 8750 + H(i + 1304) * 600)); if (life <= 0) continue;
          const R = q * 3.0 * U * (1 - .05 * seg(t, DRAIN0, 9350));
          drops.put(C.x + Math.cos(g) * R, C.y + Math.sin(g) * R * .92, .03, (.008 + H(i + 1305) ** 4 * .045) * U * life, .02, .02, .01);
        }
      }
    }
    drops.end();

    // 引き寄せの渦の腕
    for (const w of arms) {
      const on = t > CHARGE - 150 && t < ERUPT + 260; w.m.visible = on; if (!on) continue;
      w.u.time.value = s; w.u.grow.value = out(seg(t, CHARGE - 150, CHARGE + 620)) * 1.05;
      w.u.k.value = io(seg(t, CHARGE - 150, CHARGE + 300)) * (1 - io(seg(t, ERUPT - 40, ERUPT + 260)));
    }

    // 深淵：引き寄せで口を開け、明転で閉じる
    {
      const on = t > CHARGE - 350 && t < DRAIN1 + 300; pit.m.visible = on;
      if (on) {
        const open = io(seg(t, CHARGE - 350, ERUPT + 500));
        pit.u.time.value = flowT; pit.u.drain.value = drain; pit.u.k.value = io(seg(t, CHARGE - 350, CHARGE + 350)) * (1 - io(seg(t, DRAIN1 - 200, DRAIN1 + 280)));
        pit.u.R.value = (1.5 + 1.9 * open) * U * (1 - .12 * drain); pit.u.D.value = 2.9 * U * open * (1 - .45 * io(seg(drain, .35, 1)));
      }
    }
    // 大波の影：波より先に盤と札へ落ちる
    {
      const w = waves[0], on = w.m.visible; shade.m.visible = on;
      let dim = 0;
      if (on) {
        const p = seg(t, w.t0, w.t0 + w.dur), len = 5.2 * U, k = io(seg(p, .06, .42)) * (1 - io(seg(p, .7, .9)));
        shade.m.position.set(C.x, w.u.Y.value - len * .42, .02); shade.m.scale.set(board.w * 1.6, len, 1); shade.u.k.value = k; dim = k;
      }
      for (const c of cards) c.card.traverse(o => { if (o.isMesh && o.material.color) { if (!o.userData.col) o.userData.col = o.material.color.clone(); o.material.color.copy(o.userData.col).multiplyScalar(1 - .5 * dim); } });
    }

    // 水が引く：筋になった水が渦の中心へ流れ落ち、最後にひと跳ねして閉じる。机には泡と水滴が少し残って消える
    {
      const on = t > DRAIN0 && t < 9350; left.m.visible = on;
      if (on) {
        left.u.line.value = lerp(1.12, -.06, drain); left.u.since.value = (t - DRAIN0) / 1000;
        left.u.fade.value = io(seg(t, 8050, 9300)); left.u.k.value = io(seg(t, DRAIN0, DRAIN0 + 500)) * (1 - io(seg(t, 9000, 9350)));
      }
      if (t > DRAIN0 && t < DRAIN1) {
        const gk = io(seg(t, DRAIN0, DRAIN0 + 350)) * (1 - io(seg(t, DRAIN1 - 450, DRAIN1))), reach = lerp(3.0, .5, drain) * U;
        for (let i = 0; i < (LIGHT ? 110 : 180); i++) {
          const f = ((t - DRAIN0) / (620 + H(i + 1101) * 420) + H(i + 1102)) % 1, ff = f * f, a = (i % 9) / 9 * 6.283 + H(i + 1103) * .45 + f * 2.6 - flowT * 1.25;
          const R = (1 - ff) * reach * (.75 + H(i + 1104) * .45) + .06, sp = 1 + 3.4 * f;
          splash.put(C.x + Math.cos(a) * R, C.y + Math.sin(a) * R * .9, .03 + H(i + 1105) * .1 * U - ff * .55 * U, (.07 + H(i + 1106) * .17) * U * (1.1 - ff * .55),
            (-Math.cos(a) - Math.sin(a) * .8) * sp, (-Math.sin(a) + Math.cos(a) * .8) * sp, -ff * 2, i % 3 === 0 ? mix3(WHITE, CYAN, .35) : mix3(CYAN, BLUE, H(i + 1107)), gk * Math.sin(Math.PI * f) * .75, i % 3 === 0 ? .3 : 0, i);
        }
      }
    }

    // 王冠の水しぶき
    for (const w of crowns) {
      const p = seg(t, w.t0, w.t0 + w.dur), on = p > 0 && p < 1;
      w.m.visible = on; if (!on) continue;
      w.u.time.value = s; w.u.p.value = p; w.u.k.value = w.card ? .72 : .97;
      if (w.card) w.m.position.set(w.card.holder.position.x, w.card.holder.position.y, 0);
    }

    // 泡：深海に沈んでいる間、底からゆらゆら上がる
    bubbles.begin();
    if (deep > .05) for (let i = 0; i < (LIGHT ? 60 : 110); i++) {
      const f = (s * (.16 + H(i + 500) * .3) + H(i + 501)) % 1;
      const x = board.x + (H(i + 502) - .5) * board.w * 1.3 + Math.sin(s * 2 + i) * .06, y = board.y + (H(i + 503) - .5) * board.h * 1.05;
      bubbles.put(x, y, .05 + f * 2.2, (.018 + H(i + 504) ** 2 * .07) * U * Math.sin(Math.min(1, f * 1.15) * Math.PI) * deep);
    }
    bubbles.end();

    // 発動した札：置かれた場所で水に浮き、最後に墓地へ
    if (cast) {
      const { to, gy: pile } = ctx.cast, gy = STAY() ? to : pile, outK = io(seg(t, FLASH - 100, END - 500)), bob = io(seg(t, ERUPT, ERUPT + 700)) * (1 - io(seg(t, GATHER, FLASH)));
      const hop = STAY() ? 0 : Math.sin(outK * Math.PI) * 1.4;
      place(cast, { x: lerp(to.x, gy.x, outK), y: lerp(to.y, gy.y, outK), z: .09 + hop + bob * (.22 + Math.sin(s * 3) * .06), rx: hop * .18 + bob * Math.sin(s * 2.3) * .12, ry: bob * Math.sin(s * 1.7) * .18, rz: 0 }, lerp(to.w, gy.w || to.w, outK) / CW);
      cast.card.opacity(t >= 0 && (STAY() || t < END - 200) ? 1 : 0);
    }

    // 揺れ
    const shake = .03 * pull + .13 * seg(t, ERUPT, ERUPT + 90) * Math.exp(-Math.max(0, t - ERUPT) / 420) + .055 * io(seg(t, WAVE1 + 300, WAVE1 + 800)) * (1 - io(seg(t, GATHER - 300, GATHER + 300)))
      + cards.reduce((m, c) => m + (c.destroy && t >= c.breakAt && t < c.breakAt + 300 ? .14 * (1 - (t - c.breakAt) / 300) : 0), 0);
    st.render(shake);
  };

  const layout = (W, H_, buf) => st.layout(W, H_, buf);
  return {
    end: END, layout, draw, low: lows,
    arrive: list.map(c => c.destroy ? FLASH : null),
    /** 盤の明るさ：深海に沈むと暗く、明転で戻る */
    light: t => 1 - .8 * io(seg(t, 100, 900)) * (1 - io(seg(t, FLASH, FLASH + 900))) + .2 * Math.max(0, 1 - Math.abs(t - FLASH - 350) / 450),
    /** 画面の白い光：噴き出す瞬間に短く、最後の明転で大きく */
    white: t => Math.max(.16 * Math.max(0, 1 - Math.abs(t - ERUPT - 60) / 130), ...cards.filter(c => c.destroy).map(c => t < c.breakAt ? 0 : .11 * Math.max(0, 1 - (t - c.breakAt) / 160)), t < FLASH + 60 ? io(seg(t, FLASH - 380, FLASH + 60)) * .56 : .56 * (1 - io(seg(t, FLASH + 60, FLASH + 850)))),
    // 効果音（映像のOKの後に作る）に渡す時刻（秒）
    cues: { charge: CHARGE / 1000, erupt: ERUPT / 1000, waves: [WAVE1 / 1000, WAVE2 / 1000], breaks: order ? Array.from({ length: order }, (_, i) => (CRACK + i * step + BREAK) / 1000) : [], gather: GATHER / 1000, flash: FLASH / 1000 },
    warm: [400, 1800, 2600, 3600, 4300, 5300, 6000, 7200, 8200],
  };
}
