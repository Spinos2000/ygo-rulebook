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

const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const AQUA = [.35, 1.05, 1.35], ICE = [1.05, 1.35, 1.5], DEEP = [.05, .28, .75], PURPLE = [.6, .22, 1.05], GREEN = [.16, .95, .6];

/* 時刻（ミリ秒） */
const END = 9600, CHARGE = 1100, ERUPT = 2300, WAVE1 = 2950, WAVE2 = 3650, CRACK = 4850, STEP = 260, BREAK = 340, GATHER = 6950, FLASH = 7950;

const NOISE = `float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ return n3(p) * .55 + n3(p * 2.03 + 7.1) * .3 + n3(p * 4.07 + 3.7) * .15; }`;

/* ---------- 水の色（波と水柱で共通）。flow＝流れ方向の座標、foamK＝白く泡立つ度合い ---------- */
const WATER = `uniform float time, k;
vec4 water(vec3 nv, vec3 ev, vec2 flow, float foamK, float up){
  vec3 n = normalize(nv), e = normalize(ev); if (dot(n, e) < 0.) n = -n;
  float fres = pow(1. - clamp(dot(n, e), 0., 1.), 2.6);
  float body = fbm(vec3(flow.x * 9., flow.y * 3.2 - time * 2.4, time * .35));
  float thread = fbm(vec3(flow.x * 30., flow.y * 4.5 - time * 4.2, time * .2));
  vec3 rn = normalize(n + (vec3(n3(vec3(flow * 26., time * 3.)), n3(vec3(flow * 26. + 9., time * 3.)), n3(vec3(flow * 26. + 4., time * 3.))) - .5) * 1.7);
  float spark = n3(vec3(flow.x * 64., flow.y * 13. - time * 6.5, time * 1.3));
  vec3 col = mix(vec3(.002, .01, .05), vec3(.004, .085, .25), smoothstep(.1, 1., up));
  col += vec3(.012, .27, .45) * smoothstep(.46, .8, body);                          // 透ける水色
  col += vec3(.22, .66, .82) * pow(smoothstep(.6, .87, thread), 3.) * (.3 + .6 * up); // 流れの筋
  col += vec3(.3, .68, .95) * fres * .55;
  col += vec3(.5, .1, .95) * pow(max(dot(rn, normalize(vec3(-.8, .35, .45))), 0.), 5.) * 1.15;  // 紫の光
  col += vec3(.03, .85, .46) * pow(max(dot(rn, normalize(vec3(.85, -.1, .4))), 0.), 6.) * .95;  // 緑の光
  col += vec3(1.) * pow(max(dot(rn, normalize(vec3(.15, .55, .75))), 0.), 70.) * 1.7;           // きらめき
  col += vec3(.7, .95, 1.15) * pow(smoothstep(.7, .93, spark), 2.) * (.18 + up * .5);    // 表面の細かい反射
  float foam = clamp(foamK * smoothstep(.4, .74, thread * .6 + body * .55), 0., 1.);
  col = mix(col, vec3(.72, .9, 1.02), foam);
  float a = clamp(.66 + fres * .26 + foam * .4 + body * .1, 0., 1.);
  return vec4(col, a * k);
}`;

/* ---------- 大波：奥（+y）から手前へ進み、先が前に巻いて崩れる水の壁（立体の面。頂点をここで作る） ---------- */
const WAVE_SHAPE = `uniform float Y, Hw, W, L, seed, time;
vec3 wave(float a, float b){
  float taper = smoothstep(0., .14, a) * smoothstep(1., .86, a);
  float h = Hw * (.62 + .62 * n3(vec3(a * 4.5 + seed, time * .7, 0.))) * (.35 + .65 * taper);
  float front = Y + (n3(vec3(a * 6. - seed, time * .9, 1.)) - .5) * .9 + sin(a * 3.14159) * -.25;
  vec3 p = vec3((a - .5) * W, 0., 0.);
  if (b < .62) { float q = b / .62; p.y = front + L * (1. - q); p.z = h * q * q * (3. - 2. * q); }
  else { float q = (b - .62) / .38, ph = q * 3.5, R = h * .36; p.y = front - R * sin(ph) * 1.45; p.z = h - R * (1. - cos(ph)); }
  float d = n3(vec3(a * 17. + seed, b * 9. - time * 2.6, time * .6)) - .5 + (n3(vec3(a * 41., b * 23. - time * 4.5, 2.)) - .5) * .45;
  float rg = 1. - abs(n3(vec3(a * 13. - seed, b * 4. - time * 1.8, 4.)) * 2. - 1.);
  p.z += d * (.2 + b * .42) * Hw * .5 + rg * rg * b * .2 * Hw; p.y += d * .3 - rg * rg * b * .22;
  return p;
}`;
function waveMesh(scene, { W, L, Hw, seed }) {
  const u = { time: { value: 0 }, k: { value: 0 }, Y: { value: 0 }, Hw: { value: Hw }, W: { value: W }, L: { value: L }, seed: { value: seed } };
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
        float lip = smoothstep(.57, .72, st.y) * (.65 + .6 * n3(vec3(st.x * 23., st.y * 6. - time * 2., 5.))), tear = n3(vec3(st.x * 46., st.y * 11. - time * 3.4, time));
        if (st.y > .84 && tear < (st.y - .84) * 5.2) discard;              // 先端はちぎれて飛ぶ（切り口をそろえない）
        float back = n3(vec3(st.x * 9., st.y * 6. + time, 3.));
        vec4 c = water(nv, ev, st, lip * 1.15 + smoothstep(.8, 1., st.y) * .5 + smoothstep(.16, .0, hz) * .5, hz);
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
        vec4 c = water(nv, ev, vec2(st.x, u * 1.7), smoothstep(.3, .92, u) * 1.05 + smoothstep(.1, 0., u) * .7, .35 + u * .65);
        c.a *= smoothstep(grow, grow - .18, u) * (1. - smoothstep(.82, 1., u));
        gl_FragColor = c; }` }));
  m.frustumCulled = false; m.renderOrder = 3.1; m.visible = false; scene.add(m);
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

/* ---------- 深海の底（レイヤー1）：水面の光のゆらぎ・紫と緑の光・中央の渦と寄せる波紋 ---------- */
function seabed(scene, board) {
  const u = { time: { value: 0 }, k: { value: 0 }, c: { value: new THREE.Vector2(board.x, board.y) }, sc: { value: board.w * .5 }, pull: { value: 0 }, burst: { value: 0 }, whirl: { value: 0 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(board.w * 5, board.h * 4), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 wp; void main(){ vec4 w = vec4(position, 1.); wp = (position.xy); gl_Position = projectionMatrix * modelViewMatrix * w; }',
    fragmentShader: `${NOISE} varying vec2 wp; uniform float time, k, sc, pull, burst, whirl; uniform vec2 c;
      float caustic(vec2 p, float t){ vec2 w = p + (vec2(n3(vec3(p * 1.3, t * .5)), n3(vec3(p * 1.3 + 5., t * .5))) - .5) * 1.1;
        float a = abs(n3(vec3(w * 2.1, t * .65)) - .5), b = abs(n3(vec3(w * 2.6 + 11., -t * .55)) - .5); return pow(1. - clamp((a + b) * 1.9, 0., 1.), 3.2); }
      void main(){
        vec2 d = wp; float r = length(d) / sc, an = atan(d.y, d.x);
        float swirlA = an + whirl * (2.6 / (r + .35));
        vec2 p = mix(d, vec2(cos(swirlA), sin(swirlA)) * length(d), step(.001, whirl)) / sc;
        float deep = fbm(vec3(p * 1.4, time * .12));
        vec3 col = mix(vec3(.002, .008, .038), vec3(.004, .04, .14), smoothstep(.3, .75, deep));
        col += vec3(.02, .3, .48) * caustic(p * 1.5, time) * (.8 + burst * .8);
        col += vec3(.14, .02, .3) * smoothstep(.5, .82, fbm(vec3(p * 1.1 + 3., time * .09))) * .85;   // 紫の光
        col += vec3(.0, .2, .13) * smoothstep(.54, .84, fbm(vec3(p * 1.25 - 5., time * .11))) * .85;  // 緑の光
        float rip = pow(.5 + .5 * sin(r * 17. + time * 9. + n3(vec3(p * 3., time)) * 3.), 5.) * exp(-r * 1.15);
        col += vec3(.08, .55, .75) * rip * pull;                                                        // 中央へ寄せる波
        float arm = pow(.5 + .5 * sin(swirlA * 3. + r * 6.5 + deep * 4.), 3.);
        col += vec3(.2, .7, .85) * arm * min(1., whirl * .9) * exp(-r * .75) * (.3 + .7 * fbm(vec3(p * 6., time)));
        col += vec3(.45, .9, 1.) * exp(-r * r * 9.) * (pull * .5 + burst * 1.1);
        col *= mix(1., .28, smoothstep(1.6, 4.6, r));
        gl_FragColor = vec4(col, k); }` }));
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
          vec3 fc = mix(mix(vec3(.2, .05, .45), vec3(.02, .2, .36), smoothstep(.0, .5, side)), vec3(.0, .3, .18), smoothstep(.55, 1., side));
          vec3 rc = mix(vec3(.3, .75, .95), mix(vec3(.55, .25, .95), vec3(.15, .85, .6), side), .4);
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

/* ---------- ひび（札の上に重ねる絵）：打たれた点から枝分かれして走る ---------- */
function crackTexture(seed) {
  const c = document.createElement('canvas'); c.width = 236; c.height = 344; const g = c.getContext('2d');
  const ox = 236 * (.35 + H(seed) * .3), oy = 344 * (.35 + H(seed + 1) * .3);
  const branch = (x, y, a, len, w, n) => {
    for (let i = 0; i < n; i++) {
      const nx = x + Math.cos(a) * len, ny = y + Math.sin(a) * len;
      g.strokeStyle = 'rgba(90,210,255,.55)'; g.lineWidth = w * 3.2; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
      g.strokeStyle = '#f2fdff'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
      x = nx; y = ny; a += (H(seed + i * 7.3 + w * 11 + a) - .5) * 1.1; w *= .86;
      if (n > 3 && (i === 1 || i === 3)) branch(x, y, a + (H(seed + a + i) > .5 ? .9 : -.9), len * .75, w * .7, 3);
    }
  };
  g.lineCap = 'round';
  for (let k = 0; k < 8; k++) branch(ox, oy, k / 8 * 6.283 + H(seed + k) * .6, 30 + H(seed + k + 3) * 18, 3.2, 6);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* ---------- ガラスの破片：札を三角に割った厚みのある欠片（1枚の札＝1回の描画。動きは頂点で作る） ---------- */
function shardGeometry(seed) {
  const NX = 3, NY = 4, P = [];
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
    const inner = i > 0 && i < NX && j > 0 && j < NY;
    P.push([(i / NX - .5 + (inner ? (H(seed + i * 17 + j * 3) - .5) * .85 / NX : 0)) * CW, (j / NY - .5 + (inner ? (H(seed + i * 5 + j * 29) - .5) * .85 / NY : 0)) * CH]);
  }
  const pos = [], uv = [], cen = [], rnd = [], face = [], nor = [];
  const T = .03;
  let id = 0;
  const tri = (a, b, c) => {
    const cx = (a[0] + b[0] + c[0]) / 3, cy = (a[1] + b[1] + c[1]) / 3, r = [H(seed + id * 3.1), H(seed + id * 5.7), H(seed + id * 7.9), H(seed + id * 11.3)]; id++;
    const s = q => [cx + (q[0] - cx) * .975, cy + (q[1] - cy) * .975]; // すき間（割れ目が見える）
    const [A, B, C] = [s(a), s(b), s(c)];
    const vert = (p, z, u, f, n) => { pos.push(p[0], p[1], z); uv.push(u[0], u[1]); cen.push(cx, cy, 0); rnd.push(...r); face.push(f); nor.push(...n); };
    const U = p => [p[0] / CW + .5, p[1] / CH + .5], Ub = p => [.5 - p[0] / CW, p[1] / CH + .5];
    for (const p of [A, B, C]) vert(p, T / 2, U(p), 0, [0, 0, 1]);
    for (const p of [A, C, B]) vert(p, -T / 2, Ub(p), 1, [0, 0, -1]);
    for (const [p, q] of [[A, B], [B, C], [C, A]]) {
      const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, n = [dy / l, -dx / l, 0];
      for (const [v, z] of [[p, T / 2], [p, -T / 2], [q, -T / 2], [p, T / 2], [q, -T / 2], [q, T / 2]]) vert(v, z, U(v), 2, n);
    }
  };
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const a = P[j * (NX + 1) + i], b = P[j * (NX + 1) + i + 1], c = P[(j + 1) * (NX + 1) + i + 1], d = P[(j + 1) * (NX + 1) + i];
    if (H(seed + i + j * 9) > .5) { tri(a, b, c); tri(a, c, d); } else { tri(a, b, d); tri(b, c, d); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aC', new THREE.Float32BufferAttribute(cen, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(rnd, 4));
  g.setAttribute('aF', new THREE.Float32BufferAttribute(face, 1)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}
function shards(scene, seed, face, back) {
  const u = { d: { value: 0 }, gather: { value: 0 }, to: { value: new THREE.Vector3() }, map: { value: face }, mapB: { value: back }, k: { value: 1 }, spin: { value: 1 } };
  const m = new THREE.Mesh(shardGeometry(seed), new THREE.ShaderMaterial({ uniforms: u, transparent: true, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aC; attribute vec4 aR; attribute float aF; uniform float d, gather, spin; uniform vec3 to;
      varying vec2 st; varying vec3 nv, ev; varying float f, flash, rr;
      vec3 rot(vec3 v, vec3 ax, float an){ return v * cos(an) + cross(ax, v) * sin(an) + ax * dot(ax, v) * (1. - cos(an)); }
      void main(){
        vec3 ax = normalize(aR.xyz - .5 + vec3(.001)); float e = max(0., d - .085 - aR.w * .03), go = (1. - exp(-e * 2.6)) / 2.6, an = go * (1.2 + aR.w * 8.) + e * 1.6 * (aR.y - .5);
        vec3 local = rot(position - aC, ax, an), nn = rot(normal, ax, an);
        vec2 outw = normalize(aC.xy + (aR.xy - .5) * .35 + .001);
        vec3 c = aC + vec3(outw * (1.1 + aR.x * 2.6), 1.2 + aR.z * 3.4) * go + vec3(0., 0., -1.25) * e * e * (1. - gather);
        float sw = go * 2.4 * spin; c.xy = mat2(cos(sw), sin(sw), -sin(sw), cos(sw)) * c.xy;
        c.z = max(c.z, .06 + aR.x * .1);                                                   // 盤の下へは落ちない
        float g = clamp(gather * (1.35 + aR.z * .5) - aR.z * .35, 0., 1.); g = g * g * (3. - 2. * g);
        float a2 = (1. - g) * (5. + aR.x * 4.) * g;
        vec3 orbit = vec3(cos(a2 + aR.y * 6.28), sin(a2 + aR.y * 6.28), .35) * sin(g * 3.14159) * (.5 + aR.x * .8);
        vec3 p = mix(c, to, g) + orbit + local * mix(1., .18, g);
        vec4 mv = modelViewMatrix * vec4(p, 1.); ev = -mv.xyz; nv = normalize(normalMatrix * nn); st = uv; f = aF; rr = aR.w;
        flash = exp(-d * 5.); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map, mapB; uniform float k, d, gather; varying vec2 st; varying vec3 nv, ev; varying float f, flash, rr;
      void main(){
        vec3 n = normalize(nv), e = normalize(ev); if (dot(n, e) < 0.) n = -n;
        float fres = pow(1. - clamp(dot(n, e), 0., 1.), 2.), gl = pow(max(dot(n, normalize(vec3(-.3, .55, .75))), 0.), 24.), gl2 = pow(max(dot(n, normalize(vec3(.6, -.2, .6))), 0.), 18.);
        vec3 col; float a = 1.;
        if (f < 1.5) { vec4 t = f < .5 ? texture2D(map, st) : texture2D(mapB, st); col = t.rgb * 1.18;
          float glass = clamp((d - .25) * 1.4, 0., 1.);                                           // 砕けるほど青く透けるガラスになる
          col = mix(col, col * vec3(.7, 1.0, 1.2) + vec3(.008, .05, .11), glass); a = mix(1., .86, glass);
          float rim = pow(max(0., sin(dot(st, vec2(9., 6.)) + rr * 6. + d * 5.)), 18.); col += vec3(.5, .85, 1.1) * rim * glass; }   // 面を走る反射の帯
        else { col = vec3(.3, .72, 1.0); a = .8; }
        col += vec3(.45, .8, 1.05) * fres * .45 * clamp(d * 3., 0., 1.) + vec3(.9) * gl + vec3(.45, .18, .8) * gl2 + vec3(.6, .95, 1.2) * flash * .2;
        gl_FragColor = vec4(col, a * k * (1. - smoothstep(.93, 1., gather))); }` }));
  m.frustumCulled = false; m.renderOrder = 1.5; m.visible = false; scene.add(m);
  return { m, u };
}

/** cards：盤の札すべて [{ at:{x,y,w,h}, face:canvas, gy:{x,y}, destroy }]／cast：{ face, from, to, gy } */
export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene, camera } = st;
  const board = at3d(ctx.board) || { x: 0, y: 0, w: 5.6, h: 8 };
  const C = V(board.x, board.y, 0);
  const back = tex(cardBack());
  const make = face => { const holder = new THREE.Group(), t = tex(face), card = makeCard(t, back); card.traverse(o => { o.renderOrder = 1; }); holder.add(card); scene.add(holder); return { holder, card, t }; };
  const list = ctx.targets || [];
  let order = 0;
  const cards = list.map((c, i) => {
    const o = { ...c, ...make(c.face), i, k: Math.min(c.at.w, c.at.h) / CW, base: c.at.w > c.at.h ? Math.PI / 2 : 0, r: [0, 1, 2, 3, 4, 5].map(n => H(i * 13 + n + 2)) };
    if (c.destroy) {
      o.crackAt = CRACK + order++ * STEP; o.breakAt = o.crackAt + BREAK;
      o.crack = new THREE.Mesh(new THREE.PlaneGeometry(CW, CH), new THREE.MeshBasicMaterial({ map: crackTexture(i * 31 + 5), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
      o.crack.position.z = .03; o.crack.renderOrder = 1.6; o.holder.add(o.crack);
      o.shard = shards(scene, i * 47 + 3, o.t, back);
    }
    return o;
  });
  const cast = ctx.cast ? { ...make(ctx.cast.face) } : null;

  const bed = seabed(scene, board), fog = deepFog(scene, board);
  const lows = [bed.m, fog.m];
  const U = board.w / 5.6;   // 大きさの単位（卓の幅に合わせる）
  const waves = [
    { ...waveMesh(scene, { W: board.w * 1.55, L: 2.6 * U, Hw: 2.05 * U, seed: 1.3 }), t0: WAVE1, dur: 1800, from: board.h * .74, to: -board.h * .46, turn: 0, peak: 1 },
    { ...waveMesh(scene, { W: board.h * 1.15, L: 2.1 * U, Hw: 1.2 * U, seed: 7.7 }), t0: WAVE2, dur: 1550, from: board.w * .86, to: -board.w * .7, turn: -1.3, peak: .9 },
    { ...waveMesh(scene, { W: board.h * 1.05, L: 1.9 * U, Hw: 1.0 * U, seed: 4.1 }), t0: WAVE2 + 350, dur: 1500, from: board.w * .86, to: -board.w * .65, turn: 1.42, peak: .8 },
  ];
  for (const w of waves) { w.m.position.set(C.x, C.y, 0); w.m.rotation.z = w.turn; }

  // 水柱：中央の太い1本と、まわりの扇（札の絵の形）
  const JETS = [{ dx: 0, dy: 1, spread: .3 * U, h: 4.3 * U, r: .6 * U, seed: .5, t: 0 }];
  const NJ = LIGHT ? 8 : 11;
  for (let n = 0; n < NJ; n++) {
    const a = (n + .5) / NJ * 6.283 + (H(n + 3) - .5) * .35, far = n % 2;
    JETS.push({ dx: Math.cos(a), dy: Math.sin(a) * .8, spread: (far ? 3.0 : 1.8) * U * (.85 + H(n + 9) * .3), h: (far ? 2.3 : 3.4) * U * (.85 + H(n + 5) * .3), r: (far ? .27 : .36) * U, seed: n * 2.3 + 1, t: 40 + H(n + 7) * 170 });
  }
  const jets = JETS.map(j => ({ ...j, ...jetMesh(scene, j, C) }));
  const crowns = [
    { ...crownMesh(scene, { R0: 2.7 * U, R1: .28 * U, Hc: .85 * U, seed: 9.3, inward: 1 }), t0: CHARGE - 100, dur: 1400 },
    { ...crownMesh(scene, { R0: .25 * U, R1: 2.9 * U, Hc: 1.25 * U, seed: 2.2 }), t0: ERUPT - 40, dur: 1250 },
    { ...crownMesh(scene, { R0: .15 * U, R1: 1.35 * U, Hc: 2.0 * U, seed: 5.6 }), t0: ERUPT + 90, dur: 1100 },
    ...cards.filter(c => c.destroy).map(c => ({ ...crownMesh(scene, { R0: .12 * U, R1: .95 * U, Hc: .6 * U, seed: c.i * 3.7 + 1 }), t0: c.breakAt + 70, dur: 620, card: c })),
  ];
  for (const w of crowns) w.m.position.set(C.x, C.y, 0);

  const spray = softMotes(scene, LIGHT ? 1500 : 2600, { order: 3.5, additive: false });
  const glints = softMotes(scene, LIGHT ? 620 : 900, { order: 3.7 });
  const drops = beads(scene, LIGHT ? 300 : 460);
  const bubbles = beads(scene, LIGHT ? 60 : 110, { order: -1, hollow: true, rim: [.5, 1.0, 1.25], body: [.1, .5, .8] });
  lows.push(bubbles.mesh);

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
    const deep = io(seg(t, 0, 800)) * (1 - io(seg(t, FLASH + 150, FLASH + 1100)));
    const pull = io(seg(t, CHARGE, ERUPT - 150)) * (1 - io(seg(t, ERUPT, ERUPT + 500)));
    const burst = seg(t, ERUPT, ERUPT + 160) * (1 - .65 * io(seg(t, ERUPT + 200, ERUPT + 1400))) * (1 - io(seg(t, GATHER, FLASH)));
    const whirl = io(seg(t, GATHER - 500, GATHER + 500)) * (1 - io(seg(t, FLASH, FLASH + 500)));

    bed.u.time.value = s; bed.u.k.value = deep; bed.u.pull.value = pull; bed.u.burst.value = burst; bed.u.whirl.value = whirl * (1 + seg(t, GATHER, FLASH) * 1.6); bed.m.visible = deep > .002;
    fog.u.time.value = s; fog.u.k.value = deep; fog.u.pull.value = pull + whirl; fog.m.visible = deep > .002;
    fog.m.updateWorldMatrix(true, false); camera.updateWorldMatrix(true, false);
    fog.u.cam.value.copy(camera.position).applyMatrix4(inv.copy(fog.m.matrixWorld).invert());

    // 水柱
    for (const j of jets) {
      const a = t - (ERUPT + j.t), alive = a > 0 && t < WAVE2 + 500;
      j.m.visible = alive; if (!alive) continue;
      j.u.time.value = s; j.u.grow.value = out(seg(a, 0, 430)) * 1.12;
      j.u.pinch.value = (.5 + .5 * out(seg(a, 0, 300))) * (1 - .75 * io(seg(t, WAVE1 + 500, WAVE2 + 500)));
      j.u.k.value = 1 - io(seg(t, WAVE2 - 200, WAVE2 + 480));
    }
    // 大波
    for (const w of waves) {
      const p = seg(t, w.t0, w.t0 + w.dur), on = p > 0 && p < 1;
      w.m.visible = on; if (!on) continue;
      w.u.time.value = s + w.peak; w.u.k.value = io(seg(p, 0, .14)) * (1 - io(seg(p, .78, 1))) * .97;
      w.u.Y.value = lerp(w.from, w.to, p * .55 + io(p) * .45);
      w.u.Hw.value = (w.peak === 1 ? 2.05 : w.peak > .85 ? 1.2 : 1.0) * U * (.45 + .55 * out(seg(p, 0, .35))) * (1 - .55 * io(seg(p, .7, 1)));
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
      const jitter = seg(t, c.crackAt, c.breakAt); if (jitter > 0 && !broke) { const face = io(seg(t, c.crackAt - 320, c.crackAt + 60)); f.rx *= 1 - .8 * face; f.ry *= 1 - face; f.z += .28 * face; f.x += Math.sin(t / 13) * .035 * jitter; f.y += Math.cos(t / 11) * .03 * jitter; }
      place(c, f, c.k);
      c.card.opacity(t >= 0 && !broke ? 1 : 0);
      c.crack.visible = !broke && t >= c.crackAt; c.crack.material.opacity = out(seg(t, c.crackAt, c.crackAt + 130));
      c.crack.scale.setScalar(.35 + .65 * out(seg(t, c.crackAt, c.breakAt - 40)));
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
          const big = i % 9 === 0;
          spray.put(x, y, z, (big ? .32 + age * .55 : .045 + H(i + 40) * .11) * U, big ? [.5, .8, .95] : [.84, .97, 1.06], (1 - age) * (big ? .2 : .92));
          if (i % 4 === 0) glints.put(x, y, z, (.025 + H(i + 60) * .03) * U, i % 8 ? ICE : AQUA, (1 - age) * .8);
        }
      });
      // 大波の先から飛ぶしぶき
      for (const w of waves) {
        if (!w.m.visible) continue;
        const Y = w.u.Y.value, h = w.u.Hw.value, W = w.u.W.value, cz = Math.cos(w.turn), sz = Math.sin(w.turn), N = LIGHT ? 170 : 330;
        for (let i = 0; i < N; i++) {
          const age = (s * (1.1 + H(i + 3) * .9) + H(i + 5)) % 1, a = H(i + 11), lx = (a - .5) * W * .92 + (H(i + 12) - .5) * .25;
          const ly = Y - h * .42 - age * (.5 + H(i + 13) * 1.3) * U, z = h * (.86 + H(i + 14) * .25) + age * (.9 + H(i + 15)) * U - 2.4 * age * age * U;
          if (z < 0) continue;
          const x = C.x + lx * cz - ly * sz, y = C.y + lx * sz + ly * cz, big = i % 11 === 0;
          spray.put(x, y, z, (big ? .3 + age * .45 : .04 + H(i + 16) * .11) * U, [.8, .95, 1.05], (1 - age) * w.u.k.value * (big ? .2 : .9));
          if (i % 3 === 0) glints.put(x, y, z + .03, .03 * U, i % 9 ? ICE : i % 2 ? PURPLE : GREEN, (1 - age) * w.u.k.value);
        }
      }
    }
    // 砕けた瞬間の光と、きらめく欠片の粉
    for (const c of cards) if (c.destroy) {
      const a = (t - c.breakAt) / 700; if (a <= 0 || a >= 1) continue;
      const p = c.holder.position;
      glints.put(p.x, p.y, p.z + .15, (.3 + out(a) * 1.3) * c.k, ICE, (1 - a) ** 3 * seg(t, c.breakAt + 40, c.breakAt + 130) * .5);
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
    {
      const core = seg(t, ERUPT - 60, ERUPT + 120) * (1 - io(seg(t, ERUPT + 700, WAVE1 + 500)));
      if (core > 0) for (let i = 0; i < (LIGHT ? 70 : 120); i++) {
        const f = (s * (1.1 + H(i + 700)) + H(i + 701)) % 1, a = H(i + 702) * 6.283, r = (.08 + H(i + 703) * .34 + f * .35) * U;
        spray.put(C.x + Math.cos(a) * r, C.y + Math.sin(a) * r * .8, .1 + f * f * 2.7 * U + H(i + 704) * .25, (.16 + H(i + 705) * .34) * U * (1 - f * .6), [1.0, 1.08, 1.15], core * (1 - f) * .42);
      }
    }
    spray.end(); glints.end();

    // しずく：噴き上がりで大きな玉が飛び、手前（画面の方）へも迫る
    drops.begin();
    {
      const a = (t - ERUPT) / 1000;
      if (a > 0 && a < 2.6) for (let i = 0; i < (LIGHT ? 200 : 340); i++) {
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
    drops.end();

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
      const { to, gy } = ctx.cast, outK = io(seg(t, FLASH - 100, END - 500)), bob = io(seg(t, ERUPT, ERUPT + 700)) * (1 - io(seg(t, GATHER, FLASH)));
      const hop = Math.sin(outK * Math.PI) * 1.4;
      place(cast, { x: lerp(to.x, gy.x, outK), y: lerp(to.y, gy.y, outK), z: .09 + hop + bob * (.22 + Math.sin(s * 3) * .06), rx: hop * .18 + bob * Math.sin(s * 2.3) * .12, ry: bob * Math.sin(s * 1.7) * .18, rz: 0 }, lerp(to.w, gy.w || to.w, outK) / CW);
      cast.card.opacity(t >= 0 && t < END - 200 ? 1 : 0);
    }

    // 揺れ
    const shake = .03 * pull + .13 * seg(t, ERUPT, ERUPT + 90) * Math.exp(-Math.max(0, t - ERUPT) / 420) + .055 * io(seg(t, WAVE1 + 300, WAVE1 + 800)) * (1 - io(seg(t, GATHER - 300, GATHER + 300)))
      + cards.reduce((m, c) => m + (c.destroy && t >= c.breakAt && t < c.breakAt + 260 ? .06 * (1 - (t - c.breakAt) / 260) : 0), 0);
    st.render(shake);
  };

  const layout = (W, H_, buf) => st.layout(W, H_, buf);
  return {
    end: END, layout, draw, low: lows,
    arrive: list.map(c => c.destroy ? FLASH : null),
    /** 盤の明るさ：深海に沈むと暗く、明転で戻る */
    light: t => 1 - .55 * io(seg(t, 100, 900)) * (1 - io(seg(t, FLASH, FLASH + 900))) + .2 * Math.max(0, 1 - Math.abs(t - FLASH - 350) / 450),
    /** 画面の白い光：噴き出す瞬間に短く、最後の明転で大きく */
    white: t => Math.max(.3 * Math.max(0, 1 - Math.abs(t - ERUPT - 60) / 130), t < FLASH ? io(seg(t, FLASH - 260, FLASH)) * .92 : .92 * (1 - io(seg(t, FLASH + 60, FLASH + 800)))),
    // 効果音（映像のOKの後に作る）に渡す時刻（秒）
    cues: { charge: CHARGE / 1000, erupt: ERUPT / 1000, waves: [WAVE1 / 1000, WAVE2 / 1000], breaks: order ? Array.from({ length: order }, (_, i) => (CRACK + i * STEP + BREAK) / 1000) : [], gather: GATHER / 1000, flash: FLASH / 1000 },
    warm: [400, 1800, 2600, 3600, 4300, 5300, 6000, 7200, 8200],
  };
}
