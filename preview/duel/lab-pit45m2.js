// 【中間版・奈落の落とし穴（演出 12-20）】点々版（lab-pit45d.js）の写し。点々版は環境の層を平らな点の絵にしたが、この版は立体も残し、その立体の描く式に電子の質感（点の窓・走査線・ふちの点）を足す（lab-mid-kit.js）。卓は電子盤のまま、環境を真上から撮った点の光は弱めに敷く。
// 【点々版・奈落の落とし穴（演出 12-20）】lab-pit45.js の写し。動きと流れはそのまま。背景の空・渦・光の粒・もやは、電子盤の点々で描く（背景の層を真上から撮って点の光にする。lab-battle45fm.js）。札・モンスター・割れなどは立体のまま。
// 奈落の落とし穴（段階①アニメーション、効果音は次の段階）。傾く卓の見本 lab-45.html?card=pit（相手のモンスター1体を除外）で使う。
// 流れ：伏せ札がめくれて発動 → 画面が青と紺に暗くなる → 盤の面（地面）に太く鋭い黒い亀裂が走る → 中央が裂けて、盤の面が砕けた石板になって縁から内側へ傾き落ち込む
//      → 穴は段のついた岩の壁が何層も深く落ち、縁のすぐ内側だけ溶岩のように赤黒く光る → 砕けたカケラが四方八方へ宙に浮かんで漂う → モンスターが縁から傾いて穴の奥へ落ち、深さで暗くなって消える（除外）→ 穴が閉じ、石板が戻る
// 6素材：メイン背景＝暗く重い青紺と赤黒の空間／背景エフェクト＝穴から立ちのぼる赤い火の粉と宙に漂うカケラ／メインオブジェクト＝盤に平行な大きな穴（段のある岩の壁・奥の暗がり）
//      ／その横＝黒い亀裂とその縁の細い赤い光・砕けて傾く石板・縁の溶岩のような発光／サブ＝穴に落ちる相手のモンスター／メインエフェクト＝割れ開く・落とす・閉じる演出と画面の揺れ
import { THREE, LIGHT } from './lab-3d.js';
import { seg, io, out, lerp } from './lab-common.js';
import { begin, stage, tex, makeCard, CW, CH, cardBack, at3d, V } from './lab-momo.js?v=20261205230933';
import { softMotes } from './lab-soft.js';
import { digi } from './lab-mid-kit.js?v=20270210000000';
const SKYK = .85;   // 空は、卓の点が透けて見える程度に立体でも残す（前の3Dの大きな渦・空の量を保つ）
const STAY = () => !!globalThis.__fx3d?.stay; // 見本だけ：墓地（除外）の置き場へ運ぶ所を止める（共通の墓地の演出 lab-grave45.js に置きかえる・12-14）

const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };
const BLUE = [.25, .55, 1.15], NAVY = [.1, .2, .75], RED = [.95, .1, .08], DARKRED = [.5, .03, .05];
const NOISE = `float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }`;

// 穴へ向かって巻き込む暗い渦の腕（ブラック・ホールの背景と同じ作り：内側ほど速く回る、層の違う腕）。NOISE の後に入れる
const SWIRL = `float fb2(vec2 p){ return n2(p) * .55 + n2(p * 2.1 + 3.7) * .3 + n2(p * 4.3 + 9.1) * .15; }
  vec3 swirl(vec2 d, float sc, float time, float spin, float inw, float sink, float hi){
    float r = length(d) / sc + .001, rp = r + inw * .14 + inw * inw * .006, a = atan(d.y, d.x) + (2.4 + sink * .08) * log(r + .35) - spin * .28 - (2.2 * (1. - exp(-time / 2.2)) * .9 + spin * .1) * 1.5 / (r + .9); vec2 w = vec2(cos(a), sin(a));
    float n = fb2(w * 2.1 + vec2(rp * .75, rp * .31)), fine = fb2(w * 5.5 + vec2(-rp * 1.9, rp * 1.1) + 7.);
    float pt = n2(normalize(d + 1e-5) * 2.4 + vec2(r * 1.5 + time * .04, -r * .8) + 11.); // 渦の弧を輪に見せない：方向ごとにまだらに途切れさせる
    float ridge = pow(.5 + .5 * sin(a * 3. + n * 3.2), 2.) * smoothstep(.3, .75, n) * (.3 + .7 * smoothstep(.32, .6, pt));
    float glow = exp(-r * .6);
    vec3 c = vec3(.002, .003, .014);
    c = mix(c, vec3(.006, .03, .15), smoothstep(.12, .45, ridge));
    c = mix(c, vec3(.03, .1, .42), smoothstep(.35, .7, ridge) * smoothstep(.35, .65, fine) * mix(.3, 1., hi));
    c += vec3(.2, .4, 1.) * pow(smoothstep(.65, .99, ridge), 2.2) * smoothstep(.5, .8, fine) * .7 * hi;
    c = mix(c, c * vec3(2.6, .3, .3) + vec3(.1, .008, .012), glow * clamp(.35 + 1.1 * n, 0., 1.));   // 穴の近くは血の赤
    return c * smoothstep(.15, .8, r) * mix(1., .4, smoothstep(5., 12., r)); }
  vec4 vortex(vec2 d, float sc, float time, float spin, float inw, float sink){
    float r = length(d) / sc + .001, rp = r + inw * .14 + inw * inw * .006, a = atan(d.y, d.x) + (2.6 + sink * .12) * log(r + .3) - spin * .28 - (2.2 * (1. - exp(-time / 2.2)) * .9 + spin * .1) * 1.5 / (r + .7); vec2 w = vec2(cos(a), sin(a));
    float n = fb2(w * 2.1 + vec2(rp * .75, rp * .31)), fine = fb2(w * 5.5 + vec2(-rp * 1.9, rp * 1.1) + 7.);
    float band = .5 + .5 * sin(a * 2. + n * 4.2 + fine * 1.6);
    float pt = n2(normalize(d + 1e-5) * 2.4 + vec2(r * 1.5 + time * .04, -r * .8) + 11.);
    float m = smoothstep(.3, .95, band) * (.55 + .45 * n) * (.3 + .7 * smoothstep(.32, .6, pt));
    return vec4(mix(vec3(.002, .006, .045), vec3(.01, .028, .13), m), m); }
  float starDots(vec2 p, float time, float rad){ float s = 0.;
    for (int k = 0; k < 2; k++) { vec2 g = p * (k == 0 ? 6. : 13.), id = floor(g), f = fract(g) - .5; float h = h2(id + float(k) * 17.); vec2 o = (vec2(h2(id + 3.1), h2(id + 7.7)) - .5) * .6;
      s += step(k == 0 ? .8 : .86, h) * smoothstep((k == 0 ? .16 : .1) * rad, 0., length(f - o)) * (.55 + .45 * sin(time * 2. + h * 40.)) * (k == 0 ? 1. : .7); }
    return s; }`;

// 時刻（ms）。0＝発動モーションの後
const DARK = 150, CRACK = 500, OPEN0 = 700, OPEN = 2000, SHAKE = 2900, PULL = 3300, VANISH = 4700, CLOSE = 5000, BACK = 5900, END = 7500; // OPEN0＝穴が開き始める（亀裂と同時）、OPEN＝亀裂が走り終わり穴が最大

/** メイン背景：青と紺に暗くなる天。下へ向かうほど暗く沈む */
function sky(scene, board) {
  const u = { time: { value: 0 }, alpha: { value: 0 }, fill: { value: 0 }, hc: { value: new THREE.Vector2() }, sc: { value: 3 }, spin: { value: 0 }, inw: { value: 0 }, eat: { value: 0 }, sink: { value: 0 }, flow: { value: 0 }, brd: { value: new THREE.Vector2(board.w * .5, board.h * .46) } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(34, 46, LIGHT ? 30 : 56, LIGHT ? 44 : 84), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `varying vec3 c; varying vec2 vq; uniform float time, fill; ${NOISE}
      void main(){ vec2 q = position.xy; vq = q; float n = n2(q * .35 + vec2(0., time * .2)) * .65 + n2(q * 1. + vec2(time * .3, 3.)) * .35;
        float far = smoothstep(0., 16., q.y);   // 床：遠い（上）ほど暗く霞む
        vec3 deep = vec3(.001, .002, .012), high = vec3(.003, .01, .042);
        c = mix(deep, high, (.2 + n * .5) * (1. - far * .95)) * fill * (1. - far * .6);
        c += vec3(.004, .001, .003) * (1. - smoothstep(-6., 4., q.y)) * fill; // 手前は赤黒い底の気配
        gl_Position = projectionMatrix * modelViewMatrix * vec4(q, -.2, 1.); }`,
    fragmentShader: `varying vec3 c; varying vec2 vq; uniform float alpha, time, fill, sc, spin, inw, eat, sink, flow; uniform vec2 hc, brd; ${NOISE} ${SWIRL}
      void main(){ vec2 d = vq - hc; float r = length(d) / sc; float outS = smoothstep(0., .6, max(abs(vq.x) - brd.x, abs(vq.y) - brd.y)); float Rv = 12. * pow(1. - eat, 1.2), em = 1. - smoothstep(Rv * .7 - .02, Rv + .02, r); float gy = .1, dyc = clamp(d.y, -9., 16.), ew = exp(gy * dyc); vec2 dw = vec2(d.x * exp(gy * clamp(d.y, -9., 16.)), (ew - 1.) / gy + (d.y - dyc) * ew); vec3 add = swirl(dw, sc * .5, time, spin, inw, sink, outS) * (.19 + .09 * sink) * em * (1. - smoothstep(0., 12., vq.y) * .85);
        float farF = smoothstep(2., 14., vq.y); add += vec3(.002, .005, .02) * fb2(dw * .6 + 3.) * (1. - farF * .8) * smoothstep(.5, 1.6, r);   // 星なし：床の濃淡だけ
        gl_FragColor = vec4(c + add * fill, alpha); }` }));
  m.renderOrder = -3; m.frustumCulled = false; scene.add(m);
  return { m, u };
}

/** 穴の形：亀裂が決める。亀裂の腕の先端が進んだ後ろから、そのまわりの地面が崩れて穴が広がる（先端の近くは細く、後ろほど広い）。真ん中は小さな崩れ。負＝穴の中（単位：穴の大きさ S） */
const HOLE = `uniform float open, wid, hwM, rcM; uniform vec4 arm[13]; uniform float grow[13];
  float holeD(vec2 p){
    float a = atan(p.y, p.x);
    float rb = rcM * open * (1. + .2 * sin(a * 3. + 1.3) + .12 * sin(a * 7. + .4) + .07 * sin(a * 13. + 2.1)) + (n2(p * 6.) - .5) * .025 * open;
    float d = length(p) - rb;
    for (int k = 0; k < 13; k++) { float g = grow[k]; if (g < .003) continue;
      vec2 dd = vec2(cos(arm[k].x), sin(arm[k].x)), qq = p - arm[k].zw; float L = arm[k].y, t = dot(qq, dd) / L;
      if (t < -.15 || t > g + .1) continue;
      float pp = dot(qq, vec2(-dd.y, dd.x)) + (n2(vec2(t * 6., float(k) * 5.3)) - .5) * wid * 1.2;
      float tt = clamp(t, 0., g), lag = smoothstep(0., .5, g - tt);
      float hw = hwM * open * lag * (1. - tt * .55) * (.8 + .4 * n2(vec2(tt * 5., float(k) * 3.1)));
      d = min(d, length(vec2((t - tt) * L, pp)) - hw); }
    return d; }`;

/** 盤の面に寝た穴の上の層（1枚の平面）：太く鋭い黒い亀裂（縁だけ細く赤く光る）、穴の縁の発光と、まわりを照らす赤い光。穴の中は下の立体の穴が見える（ここは抜く） */
function pit(scene, S, cx, cy, board) {
  const u = { time: { value: 0 }, open: { value: 0 }, cr: { value: 0 }, arm: { value: Array.from({ length: 13 }, () => new THREE.Vector4()) }, grow: { value: new Array(13).fill(0) }, wid: { value: .07 }, hwM: { value: .1 }, rcM: { value: .3 }, bb: { value: new THREE.Vector4(board.x, board.y, board.w * .48, board.h * .44) } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 p, wp; void main(){ p = position.xy * 2.; wp = (modelMatrix * vec4(position, 1.)).xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    extensions: { derivatives: true }, fragmentShader: `varying vec2 p, wp; uniform float time, cr; uniform vec4 bb; ${NOISE} ${HOLE}
      void main(){
        if (abs(wp.x - bb.x) > bb.z || abs(wp.y - bb.y) > bb.w) discard;
        float Lp = length(p);
        float d = open > .01 ? holeD(p) : 1.;
        vec2 gdH = normalize(vec2(dFdx(d), dFdy(d)) + 1e-6), Lg = normalize(vec2(-.55, .6)); float rk = n2(p * 38.) * .5 + n2(p * 90.) * .5; // 縁の岩のふち：光は左上
        vec3 col = vec3(0.); float al = 0.;
        if (open > .01 && d < 0.) discard; // 穴の中は下の立体の穴
        // 割れた地面のまわりを暗く
        col = vec3(.02, 0., .008); al = (1. - smoothstep(0., .45, Lp)) * .45 * max(cr, open);
        // 太く鋭い黒い亀裂：ギザギザ、縁だけ細く赤く光る。縁に影の壁（段差・厚み）
        float best = 9., bw = 1., bside = 0.;
        for (int k = 0; k < 13; k++) { float g = grow[k]; if (g < .003) continue;
          vec2 dd = vec2(cos(arm[k].x), sin(arm[k].x)), qq = p - arm[k].zw; float t = dot(qq, dd) / arm[k].y;
          if (t < -.02 || t > g) continue;
          float pp = dot(qq, vec2(-dd.y, dd.x)) + (n2(vec2(t * 6., float(k) * 5.3)) - .5) * wid * 2.6;
          float w = wid * pow(1. - clamp(t, 0., 1.), .7) * (.5 + 1.1 * n2(vec2(t * 11., float(k) * 3.7))) + .004 * (1. - t), sd = abs(pp) - w;
          if (sd < best) { best = sd; bw = w; bside = pp; } }
        vec2 gdC = normalize(vec2(dFdx(best), dFdy(best)) + 1e-6);
        if (best < .06) {
          if (best < 0.) { float dpt = clamp(-best / bw, 0., 1.); float glow = 1. - smoothstep(0., .2, dpt); col = vec3(.005, 0., .002) + vec3(.8, .12, .035) * glow * glow * .6; al = 1.; }
          else if (best < .0035) { col = vec3(.75, .12, .04); al = .75; }
          else if (best < .034) { float lit = clamp(dot(-gdC, Lg) * .5 + .5, 0., 1.), th = 1. - smoothstep(.0035, .034, best); col = mix(vec3(.008, .002, .004), vec3(.14, .06, .065), lit * lit * (.4 + .6 * th)) * (.55 + .7 * rk); al = mix(.6, .94, th); } // 岩のふち：厚みの斜面（光側は明るく、反対側は影）
          else { float lip = 1. - smoothstep(.034, .06, best); al = max(al, lip * (bside > 0. ? .45 : .7)); col = vec3(.015, 0., .006); }
        }
        if (open > .01) {
          float lg = 1. - smoothstep(.012, .055, d); if (lg > 0.) { float lit = clamp(dot(-gdH, Lg) * .5 + .5, 0., 1.); col = mix(col, mix(vec3(.008, .002, .004), vec3(.14, .06, .065), lit * lit * (.4 + .6 * lg)) * (.55 + .7 * rk), lg * .92); al = max(al, lg * .94); } // 穴の縁の岩のふち
          float rim = (1. - smoothstep(0., .011, d)) * (.65 + .5 * n2(p * 16. + vec2(time * 2., 0.))); // 縁の赤橙の溶岩の光
          col = mix(col, vec3(1., .16, .04), min(1., rim)); al = max(al, min(1., rim * 1.1));
          float lava = exp(-d * 26.) * .22 * min(1., open * 1.5); col += vec3(.45, .02, .03) * lava; al = max(al, lava * .6); // 縁のまわりを赤く照らす
        }
        if (al < .02) discard;
        gl_FragColor = vec4(min(col, vec3(1.)), al); }` }));
  mesh.position.set(cx, cy, .02); mesh.scale.set(S * 2, S * 2, 1); mesh.renderOrder = -1.7; mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh);
  return { mesh, u };
}

/** 穴の立体：亀裂の形の穴の中へ、段のついた岩の壁が落ち込む（高さ場）。縁の内側だけ溶岩の赤橙、奥は黒 */
function shaft(scene, S, D, cx, cy, board, shared) {
  const N = LIGHT ? 60 : 88, pos = [], idx = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) pos.push(i / N * 2 - 1, j / N * 2 - 1, 0);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * (N + 1) + i; idx.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
  const u = { time: { value: 0 }, S: { value: S }, D: { value: D }, cc: { value: new THREE.Vector2(cx, cy) }, bb: { value: new THREE.Vector4(board.x, board.y, board.w * .48, board.h * .44) }, ...shared };
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: true, side: THREE.DoubleSide,
    vertexShader: `varying float vS, vD; varying vec2 vP; uniform float S, D, time; ${NOISE} ${HOLE}
      void main(){ vec2 p = position.xy; float d = open > .005 ? holeD(p) : 1.;
        float x = clamp(-d / (rcM * .6), 0., 1.);
        float s = x * 5. + (n2(p * 14.) - .5) * .5 * x; float f = fract(s), st = floor(s) + smoothstep(.55, .9, f); // 段（亀裂の形に沿って）
        float z = d < 0. ? -D * st / 5. * smoothstep(0., .5, open) : 0.;
        vD = d; vS = s; vP = p;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p * S, z, 1.); }`,
    fragmentShader: `varying float vS, vD; varying vec2 vP; uniform float time, S, open; uniform vec2 cc; uniform vec4 bb; ${NOISE}
      void main(){ if (open < .012 || vD > 0.) discard;
        vec2 w = cc + vP * S; if (abs(w.x - bb.x) > bb.z || abs(w.y - bb.y) > bb.w) discard;
        float f = fract(vS), dep = clamp(vS / 5., 0., 1.);
        float riser = smoothstep(.5, .62, f) * (1. - smoothstep(.86, .92, f));
        float rock = n2(vP * 11.) * .6 + n2(vP * 27.) * .4;
        vec3 tread = vec3(.012, .006, .009) * (.5 + rock), face = vec3(.15, .012, .01) * (.2 + rock);
        float stepK = exp(-vS * 1.15) * (1. - dep * .85); // 段ごとに暗さを落とす（赤紫にしない）
        vec3 col = mix(tread, face, riser) * stepK;
        col += vec3(1., .2, .035) * exp(-vS * 9.) * (.85 + .5 * sin(vP.x * 23. + vP.y * 17. + time * 2. + rock * 4.)); // 縁のすぐ内側だけ溶岩の赤橙
        col += vec3(.3, .015, .015) * exp(-vS * 2.) * .15 * riser;
        col *= 1. - smoothstep(.2, .7, dep) * .93; // 奥は真っ黒に近づける
        gl_FragColor = vec4(min(col, vec3(1.)), 1.); }` }));
  mesh.position.set(cx, cy, .0); mesh.renderOrder = -1.8; mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh);
  return { mesh, u };
}

/** 盤の面の暗転：穴から離れるほど暗く、穴のまわりだけ赤く照らす（盤の枠の内側だけ） */
function veil(scene, S, cx, cy, board) {
  const u = { k: { value: 0 }, c: { value: new THREE.Vector2(cx, cy) }, S: { value: S }, time: { value: 0 }, spin: { value: 0 }, inw: { value: 0 }, eat: { value: 0 }, sink: { value: 0 }, flow: { value: 0 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(board.w * .96, board.h * .88), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 wp, vq; void main(){ vq = uv; wp = (modelMatrix * vec4(position, 1.)).xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 wp, vq; uniform vec2 c; uniform float k, S, time, spin, inw, eat, sink, flow; ${NOISE} ${SWIRL}
      void main(){ float r = length(wp - c) / S; float dk = smoothstep(.1, .95, r) * 1.0, rg = exp(-r * 6.) * (.8 + .2 * sin(time * 3.));
        vec3 col = mix(vec3(0., 0., .008), vec3(.55, .03, .03), clamp(rg * 1.2, 0., 1.)); float Rv = 1.5 * pow(1. - eat, 1.2), em = 1. - smoothstep(Rv * .7 - .02, Rv + .02, r); vec3 sw = swirl(wp - c, S * .5, time, spin, inw, sink, 0.) * .3 * em; col = min(col + sw * (1. - rg) * 1.5, vec3(1.)); float al = min(.97, max(dk, rg * .3)) * k; al *= 1. - smoothstep(.42, 1., length((vq - .5) * 2.)); if (al < .01) discard; gl_FragColor = vec4(col, al); }` }));
  m.position.set(board.x, board.y, .012); m.renderOrder = -1.9; m.frustumCulled = false; m.visible = false; scene.add(m);
  return { m, u };
}

/** 穴の手前（盤の上）に重なって中心へ巻き込まれる暗い青紺の渦。穴の縁にかぶさり、中心へ向かって薄れて消える。明るい線や弧は出さない */
function vortex(scene, S, cx, cy, board) {
  // 2枚重ねの立体のもや：下の層（盤のすぐ上）と、少し浮いた上の層（回る速さ・広がり・濃さが違う。傾いた画面で視差が出て、もやの厚みに見える）
  const mk = lay => {
    const u = { k: { value: 0 }, c: { value: new THREE.Vector2(cx, cy) }, S: { value: S }, time: { value: 0 }, spin: { value: 0 }, inw: { value: 0 }, eat: { value: 0 }, sink: { value: 0 }, lay: { value: lay } };
    const m = new THREE.Mesh(new THREE.PlaneGeometry(board.w * .96, board.h * .88), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
      vertexShader: 'varying vec2 wp, vq; void main(){ vq = uv; wp = (modelMatrix * vec4(position, 1.)).xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 wp, vq; uniform vec2 c; uniform float k, S, time, spin, inw, eat, sink, lay; ${NOISE} ${SWIRL}
        void main(){ float r = length(wp - c) / S; float Rv = 1.5 * pow(1. - eat, 1.2), em = 1. - smoothstep(Rv * .7 - .02, Rv + .02, r); float win = em * smoothstep(.03, .2, r) * (1. - smoothstep(.55, 1.25 + .35 * lay, r)); vec4 v = vortex(wp - c, S * .5 * (1. + .35 * lay), time * (1. - .25 * lay) + lay * 3., spin * (1. - .3 * lay) - lay * .5, inw * (1. - .2 * lay), sink); float al = v.a * win * k * mix(.8, .38, lay); al *= 1. - smoothstep(.42, 1., length((vq - .5) * 2.)); if (al < .01) discard; gl_FragColor = vec4(v.rgb * mix(1., 1.35, lay), al); }` }));
    m.position.set(board.x, board.y, lay ? .55 : .03); m.renderOrder = lay ? -1.55 : -1.6; m.frustumCulled = false; m.visible = false; scene.add(m);
    return { m, u };
  };
  const lo = mk(0), hi = mk(1);
  return { m: lo.m, u: lo.u, hi, sync() { for (const key of ['k', 'time', 'spin', 'inw', 'eat', 'sink']) hi.u[key].value = lo.u[key].value; hi.m.visible = lo.m.visible; } };
}

/** 立体の小さな塊（石板・カケラ）をまとめて描く。多面体にやわらかい陰影と縁の光をつける */
function solids(scene, geo, n, o) {
  const u = { alpha: { value: o.alpha }, rim: { value: new THREE.Vector3(...o.rim) }, rimK: { value: o.rimK } };
  const mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: o.alpha < 1, depthWrite: o.alpha >= 1,
    vertexShader: 'varying vec3 n, nw, vc; void main(){ vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.); mat3 im = mat3(instanceMatrix); vec3 sc = vec3(length(im[0]), length(im[1]), length(im[2])); nw = normalize(im * (normal / sc)); n = normalize(normalMatrix * nw); vc = instanceColor; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 n, nw, vc; uniform vec3 rim; uniform float alpha, rimK; void main(){ vec3 N = normalize(n); float dif = .03 + 1.6 * pow(max(dot(normalize(nw), normalize(vec3(-.45, -.3, .8))), 0.), 2.); float r = pow(1. - abs(N.z), 2.2); gl_FragColor = vec4(vc * dif + rim * r * rimK, alpha); }' }), n);
  mesh.frustumCulled = false; mesh.renderOrder = o.order; mesh.count = n;
  for (let i = 0; i < n; i++) mesh.setColorAt(i, new THREE.Color(0, 0, 0));
  scene.add(mesh);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), Sc = new THREE.Vector3(), C = new THREE.Color();
  return { mesh, put(i, x, y, z, sx, sy, sz, q, col) { Sc.set(Math.max(1e-4, sx), Math.max(1e-4, sy), Math.max(1e-4, sz)); M.compose(P.set(x, y, z), q || Q.identity(), Sc); mesh.setMatrixAt(i, M); mesh.setColorAt(i, C.setRGB(col[0], col[1], col[2])); }, end() { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; } };
}

/** targets：除外する相手のモンスター [{ at, face, gy, ban, to }]（1枚）／cast：{ face, from, to, gy } */
export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene } = st;
  let ENV = false; const addOrig = scene.add.bind(scene); scene.add = (...os) => { for (const o of os) if (ENV || o.renderOrder < 0) o.traverse(c => (c.layers.enable(3), digi(c.material))); return addOrig(...os); };   // 空・渦・光の粒など背景の層は、普通の絵には描かず、点々の地図（層3）にだけ描く
  const ENVW = fn => (...a) => { ENV = true; try { return fn(...a); } finally { ENV = false; } };
  const board = at3d(ctx.board) || { x: 0, y: 0, w: 5.6, h: 8 };
  const tg = (ctx.targets || [])[0];
  const back = tex(cardBack());
  const lows = [];
  const bg = ENVW(sky)(scene, board); lows.push(bg.m); digi(bg.m.material, SKYK, .3);
  const foeAt = tg ? tg.at : { x: board.x, y: board.y + 1.6, w: .8, h: 1.1 };
  const to = ctx.cast ? ctx.cast.to : { x: board.x, y: board.y - 1.3, w: .8 }, gyMine = ctx.cast ? ctx.cast.gy : to;
  // 穴の中心＝相手モンスターのカード中心（foeAt）。穴と亀裂はマス3〜4つ分、盤の枠の内側
  const U = Math.max(foeAt.w, foeAt.h || foeAt.w * 1.4), S = Math.min(U * 3.3, board.w * .6), D = S * .42;
  const vl = veil(scene, S, foeAt.x, foeAt.y, board); lows.push(vl.m); digi(vl.m.material, 1, 0);
  const vx = vortex(scene, S, foeAt.x, foeAt.y, board); lows.push(vx.m, vx.hi.m); digi(vx.m.material, 1, .25); digi(vx.hi.m.material, 1, .25);
  bg.u.hc.value.set(foeAt.x - board.x, foeAt.y - board.y); bg.u.sc.value = S;
  const hole = pit(scene, S, foeAt.x, foeAt.y, board); lows.push(hole.mesh);
  const deep = shaft(scene, S, D, foeAt.x, foeAt.y, board, { open: hole.u.open, wid: hole.u.wid, hwM: hole.u.hwM, rcM: hole.u.rcM, arm: hole.u.arm, grow: hole.u.grow }); lows.push(deep.mesh);
  hole.mesh.layers.set(0); deep.mesh.layers.set(0); digi(hole.mesh.material, 1, 0); digi(deep.mesh.material, 1, 0);   // 穴（縁のひびと、深い立体の筒）は、今までの奈落と同じ立体のまま。点々の床の上に、そのまま描く（筒の壁にモンスターが隠れながら落ちる）
  const NA = 7, NBR = 6, SLPER = LIGHT ? 2 : 3, NSL = NA * SLPER, NS = LIGHT ? 24 : 40, NDB = LIGHT ? 14 : 26;
  const slabs = solids(scene, new THREE.BoxGeometry(1, 1, 1), NSL, { alpha: 1, rim: [1, .08, .1], rimK: 1.6, order: -1.6 });
  const orbs = ENVW(softMotes)(scene, LIGHT ? 300 : 520, { order: -1.3 });
  // 地面を這う風の帯（細い帯を CPU で毎コマ更新）
  const debris = solids(scene, new THREE.OctahedronGeometry(1, 0), NDB, { alpha: 1, rim: [1, .25, .06], rimK: 1.1, order: -1.5 });
  lows.push(slabs.mesh, debris.mesh, orbs.mesh);
  const make = face => { const holder = new THREE.Group(), card = makeCard(tex(face), back); holder.add(card); scene.add(holder); return { holder, card }; };
  const cast = ctx.cast ? make(ctx.cast.face) : null;
  const foe = tg ? make(tg.face) : null;
  if (foe) foe.holder.traverse(o => o.layers.set(1)); // 穴の中へ沈むので、カードより下の面（レイヤー2側）に描く
  const kc = to.w / CW, kf = Math.min(foeAt.w, foeAt.h || foeAt.w * 1.4) / CW;
  const ban = tg ? (tg.ban || tg.gy) : gyMine;
  const inBoard = (x, y) => Math.abs(x - board.x) < board.w * .47 && Math.abs(y - board.y) < board.h * .43;
  // 亀裂の腕：穴の中心から数本の太い亀裂＋短い枝。盤の枠の内側で止まる
  const armLen = [], armDir = [], armOx = [], armOy = [], armAng = [], t0s = [], durs = [];
  for (let k = 0; k < NA + NBR; k++) {
    const main = k < NA, kk = main ? k : k - NA; let ang, L, ox = foeAt.x, oy = foeAt.y;
    if (main) { ang = kk / NA * 6.283 + (H(kk + 80) - .5) * .5; L = U * (1.5 + H(kk + 81) * .9); armDir[k] = ang; }
    else { const pk = (kk * 2 + 1) % NA, f = .35 + H(kk + 82) * .2; ang = armDir[pk] + (kk % 2 ? .7 : -.7); L = U * (.9 + H(kk + 83) * .6); ox += Math.cos(armDir[pk]) * armLen[pk] * f; oy += Math.sin(armDir[pk]) * armLen[pk] * f; }
    let ok = 1; for (let q = 1; q <= 10; q++) if (!inBoard(ox + Math.cos(ang) * L * q / 10, oy + Math.sin(ang) * L * q / 10)) { ok = (q - 1) / 10; break; }
    armLen[k] = L * ok; armOx[k] = ox; armOy[k] = oy; armAng[k] = ang; t0s[k] = CRACK + (main ? kk * 130 : 450 + kk * 110); durs[k] = main ? 760 : 620; hole.u.arm.value[k].set(ang, Math.max(.01, armLen[k] / S), (ox - foeAt.x) / S, (oy - foeAt.y) / S);
  }
  hole.u.wid.value = U * .1 / S; hole.u.hwM.value = hole.u.wid.value * 2.9; hole.u.rcM.value = .3;
  const hwMW = hole.u.hwM.value * S; // 穴の幅の最大（世界座標）
  const AXX = new THREE.Vector3(1, 0, 0), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), ax = new THREE.Vector3(), AZ = new THREE.Vector3(0, 0, 1), AY = new THREE.Vector3(0, 1, 0);
  const edgeAt = a => (.5 + .12 * Math.sin(a * 3 + 1.3) + .08 * Math.sin(a * 7 + .4) + .045 * Math.sin(a * 13 + 2.1)) * .78;
  const NW = LIGHT ? 22 : 40, TRW = LIGHT ? 5 : 8, WIND = [.03, .1, .5], WINDHEAD = [.14, .34, 1], WINDHOT = [1, .38, .08], smoothstep01 = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  const SHARD = [[.1, .07, .09], [.7, .05, .07], [.07, .15, .6], [.14, .1, .12]];
  const quake = (t, t0, amp, dur) => t < t0 || t > t0 + dur ? 0 : amp * Math.exp(-(t - t0) / dur * 3.2) * (.6 + .4 * Math.abs(Math.sin((t - t0) / 38)));

  // 渦の位相：回転（符号つき）と、中心へ流れ込む位相（常に増える）。最初はゆっくり→吸い込み直前までなめらかに加速→吸い込み開始で急ブレーキして逆回転へ、そのまま急加速
  const TS = PULL - 200, TR = 420, V0 = 6, PD0 = TS - OPEN0, FW = x => { x = Math.min(Math.max(x, 0), PD0); return x + 5 * PD0 * Math.pow(x / PD0, 3) / 3; };
  const fwd = t => t < OPEN0 ? Math.max(0, t) : OPEN0 + FW(t - OPEN0), TAU = 600;
  const inflowPh = t => { let p = fwd(t); if (t > TS) { const d = t - TS; p += V0 * d + 8 * (d - TAU * (1 - Math.exp(-d / TAU))); } return p / 1000; };
  const rotPh = t => { let p = fwd(t); if (t > TS) { if (t < TS + TR) p += V0 * TR * Math.sin(Math.PI * (t - TS) / TR) / Math.PI; else { const d = t - TS - TR; p -= V0 * d + 14 * (d - TAU * (1 - Math.exp(-d / TAU))); } } return p / 1000; };
  const draw0 = t => {
    const time = Math.max(0, t) / 1000;
    const spinT = rotPh(t), inwT = inflowPh(t), eatK = io(seg(t, VANISH - 700, VANISH + 200)), suck = seg(t, PULL - 300, VANISH), pullIn = .82 * Math.pow(suck, 1.8) * (1 - io(seg(t, VANISH, VANISH + 300)) * 0); // 粒・カケラが穴へ吸い込まれる割合
    const dark = io(seg(t, DARK, 900)) * (1 - io(seg(t, END - 1500, END - 300))); globalThis.__fxAmt = dark;
    bg.u.spin.value = spinT; bg.u.inw.value = inwT; bg.u.eat.value = eatK; bg.u.sink.value = Math.pow(suck, 1.4) * (1 - io(seg(t, VANISH, VANISH + 700))); bg.u.flow.value = Math.min(.9, (inwT - time) * .035) * (1 - io(seg(t, CLOSE, CLOSE + 1000))); bg.u.time.value = time; bg.u.alpha.value = .98 * dark; bg.u.fill.value = io(seg(t, 300, 1400)); bg.m.visible = dark > .002; bg.m.position.set(board.x, board.y, 0);
    const open = io(seg(t, OPEN0, OPEN + 100)) * (1 - io(seg(t, CLOSE, CLOSE + 520))); // 穴の開き具合
    const cr = io(seg(t, CRACK, OPEN)) * (1 - io(seg(t, CLOSE, CLOSE + 450)));
    const closeK = 1 - io(seg(t, CLOSE, CLOSE + 420));
    vl.u.spin.value = bg.u.spin.value; vl.u.inw.value = inwT; vl.u.eat.value = eatK; vl.u.sink.value = bg.u.sink.value; vl.u.flow.value = bg.u.flow.value; vl.m.visible = dark > .01; vl.u.k.value = dark * (1 - seg(t, CLOSE, CLOSE + 900) * .6) * (1 + .25 * io(seg(t, PULL, VANISH)) * (1 - io(seg(t, VANISH, VANISH + 600)))); vl.u.time.value = time;
    vx.u.spin.value = spinT; vx.u.inw.value = inwT; vx.u.eat.value = eatK; vx.u.sink.value = bg.u.sink.value; vx.u.time.value = time; vx.u.k.value = dark * io(seg(t, OPEN0 - 100, OPEN + 500)) * (.45 + .55 * io(seg(t, PULL - 800, PULL + 700))) * (1 - io(seg(t, VANISH + 100, VANISH + 300))); vx.m.visible = vx.u.k.value > .01; vx.sync();
    let shake = 0;

    // メインオブジェクト：亀裂（黒・縁だけ赤い光）→ 穴（段のある岩の壁）
    hole.mesh.visible = t > CRACK; hole.u.open.value = open; hole.u.cr.value = cr; hole.u.time.value = time;
    deep.mesh.visible = open > .012; deep.u.open.value = open; deep.u.time.value = time;
    for (let k = 0; k < NA + NBR; k++) {
      const main = k < NA, kk = main ? k : k - NA, t0 = CRACK + (main ? kk * 130 : 450 + kk * 110), g = io(seg(t, t0, t0 + (main ? 760 : 620))) * closeK;
      hole.u.grow.value[k] = g; if (main) shake = Math.max(shake, quake(t, t0 + 120, .07, 380));
    }

    // 砕けた石板：亀裂の先端が通り過ぎた後ろで、亀裂の両側の地面が割れて、亀裂（穴）の方へ傾いて沈む
    for (let i = 0; i < NSL; i++) {
      const k = i % NA, j = (i / NA) | 0, tpos = .16 + ((j + H(i + 100)) / SLPER) * .62, side = i % 2 ? 1 : -1;
      const gk = io(seg(t, t0s[k], t0s[k] + durs[k])), coll = io(seg(gk - tpos, 0, .5)) * open, vis = io(seg(gk - tpos, -.04, .06));
      const len = U * (.7 + H(i + 101) * .5), wd = U * (.42 + H(i + 102) * .4), th = U * .14, tilt = coll * (.85 + H(i + 104) * .4);
      const hwHere = hwMW * (1 - tpos * .55) * coll, lat = side * (hwHere + wd * .5 * Math.cos(tilt) + .015 * U), al = armLen[k] * tpos, dx = Math.cos(armAng[k]), dy = Math.sin(armAng[k]);
      const x = armOx[k] + dx * al - dy * lat, y = armOy[k] + dy * al + dx * lat, sm = inBoard(x, y) ? vis * closeK : 0;
      qa.setFromAxisAngle(AZ, armAng[k]); qb.setFromAxisAngle(AXX, side * tilt); qa.multiply(qb);
      slabs.put(i, x, y, .04 - coll * U * .17, len * sm, wd * sm, th * sm, qa, i % 3 ? [.95, .86, .95] : [1, .66, .68]);
    }
    slabs.end();

    // 崩れ落ちる石片：亀裂の縁から外れて、穴の中へ加速して落ちる
    for (let i = 0; i < NDB; i++) {
      const k = i % NA, tpos = .1 + H(i + 600) * .7, side = H(i + 601) < .5 ? -1 : 1, tb = t0s[k] + durs[k] * (tpos + .28), life = 800 + H(i + 602) * 500, age = (t - tb) / life;
      if (age < 0 || age > 1) { debris.put(i, 0, 0, -9, 0, 0, 0, null, SHARD[0]); continue; }
      const lat = side * (hwMW * (1 - tpos * .55) * Math.max(open, .3) + .02 * U) * (1 - age * .9), al = armLen[k] * tpos, dx = Math.cos(armAng[k]), dy = Math.sin(armAng[k]);
      const x = armOx[k] + dx * al - dy * lat, y = armOy[k] + dy * al + dx * lat, z = .06 - age * age * D * 1.2, sz = inBoard(x, y) ? U * (.05 + H(i + 603) * .06) * (1 - Math.pow(age, 1.6)) * closeK : 0;
      ax.set(H(i + 604) - .5, H(i + 605) - .5, H(i + 606) - .5).normalize(); qa.setFromAxisAngle(ax, age * (4 + H(i + 607) * 5) + i);
      debris.put(i, x, y, z, sz * 1.3, sz, sz * 1.5, qa, SHARD[(i + 1) % 4]);
    }
    debris.end();

    // 穴から立ちのぼる赤い火の粉（ゆっくり、重く）
    orbs.begin();
    if (open > .05) for (let n = 0; n < (LIGHT ? 36 : 60); n++) {
      const life = 2600 + H(n + 200) * 2000, age = ((t - OPEN - H(n + 201) * life) % life + life) % life / life, a = H(n + 202) * 6.283, rr = Math.sqrt(H(n + 203)) * edgeAt(a) * S * .85;
      const x = foeAt.x + Math.cos(a) * rr + Math.sin(time * .6 + n) * .05, y = foeAt.y + Math.sin(a) * rr, z = -D * .3 + age * (D * .3 + .9 + H(n + 204) * .6);
      if (!inBoard(x, y)) continue;
      orbs.put(x, y, z, .03 + H(n + 205) * .04, n % 5 === 0 ? BLUE : RED, Math.sin(age * Math.PI) ** .8 * .8 * open * dark);
    }

    // 高さ違いの粒子の層：穴のまわりを漂う灰（中）と、高く舞い上がって穴へ吸い込まれる火の粉（上）
    if (open > .05) {
      for (let n = 0; n < (LIGHT ? 26 : 50); n++) {
        const life = 4200 + H(n + 400) * 3000, age = ((t - OPEN - H(n + 401) * life) % life + life) % life / life, a = H(n + 402) * 6.283 + time * (.08 + H(n + 407) * .1) * (n % 2 ? 1 : -1), rr = S * (.5 + H(n + 403) * 1.1) * (1 - age * .45);
        const x = foeAt.x + Math.cos(a) * rr, y = foeAt.y + Math.sin(a) * rr; if (!inBoard(x, y)) continue;
        orbs.put(x, y, .25 + H(n + 404) * .5 + Math.sin(time * .9 + n) * .08, .035 + H(n + 405) * .035, n % 4 === 0 ? NAVY : DARKRED, Math.sin(age * Math.PI) * .55 * open * dark * closeK);
      }
      for (let n = 0; n < (LIGHT ? 14 : 30); n++) {
        const life = 3000 + H(n + 410) * 2200, age = ((t - OPEN - H(n + 411) * life) % life + life) % life / life, a = H(n + 412) * 6.283, rr = S * (.35 + H(n + 413) * .95) * (1 - age * age * .75);
        const x = foeAt.x + Math.cos(a + age * 1.6) * rr, y = foeAt.y + Math.sin(a + age * 1.6) * rr; if (!inBoard(x, y)) continue;
        orbs.put(x, y, 1.1 + H(n + 414) * 1.1 - age * 1.7, .045 + H(n + 415) * .04, n % 3 === 0 ? [1, .35, .08] : RED, Math.sin(age * Math.PI) ** .7 * .85 * open * dark * closeK);
      }
    }

    // 穴の底から重くたちのぼる暗い赤の煙と、開く瞬間の砂ぼこり
    if (open > .05) for (let n = 0; n < (LIGHT ? 14 : 24); n++) {
      const life = 3600 + H(n + 300) * 2000, age = ((t - OPEN - H(n + 301) * life) % life + life) % life / life, a = H(n + 302) * 6.283, rr = Math.sqrt(H(n + 303)) * edgeAt(a) * S * .7;
      const x = foeAt.x + Math.cos(a) * rr, y = foeAt.y + Math.sin(a) * rr; if (!inBoard(x, y)) continue;
      orbs.put(x, y, -D * .2 + age * (.7 + H(n + 304) * .5), S * (.14 + H(n + 305) * .1) * (.6 + age * .8), DARKRED, Math.sin(age * Math.PI) * .13 * open * dark);
    }
    for (let n = 0; n < 28; n++) { const age = (t - OPEN - H(n + 310) * 250) / 1400; if (age < 0 || age > 1) continue; const a = H(n + 311) * 6.283, rr = edgeAt(a) * S * (.7 + age * .7);
      const x = foeAt.x + Math.cos(a) * rr, y = foeAt.y + Math.sin(a) * rr; if (!inBoard(x, y)) continue; orbs.put(x, y, .05 + age * .4, S * (.07 + H(n + 312) * .05), DARKRED, (1 - age) * .35); }

    // サブオブジェクト：相手のモンスター。穴の上で震え、縁から傾いて穴の奥へ落ち、深さで暗くなって消える（除外）
    if (foe) {
      const trem = io(seg(t, SHAKE, PULL)) * (1 - seg(t, PULL, PULL + 200)) * .03, pull = Math.pow(seg(t, PULL, VANISH), 2.1); // 最初は縁でためらい、一気に急加速で穴へ
      foe.holder.quaternion.identity();
      foe.holder.position.set(foeAt.x + Math.sin(t / 23) * trem, foeAt.y + Math.cos(t / 29) * trem * .6, .06 + .1 * io(seg(t, OPEN0 + 900, SHAKE)) * (1 - pull) - Math.pow(pull, 1.4) * D * .9);
      foe.card.rotation.set(.8 * Math.pow(pull, .7), .35 * Math.sin(pull * 3.1), .4 * pull + 2.2 * pull * pull);
      foe.card.scale.setScalar(kf * (1 + .06 * io(seg(t, OPEN0 + 900, SHAKE))) * (1 - .9 * Math.pow(pull, 1.1)));
      foe.card.opacity(t >= 0 && pull < .995 ? 1 - io(seg(pull, .5, .97)) : 0);
      // 画面の揺れ：亀裂のたびに小さく → 穴が開く瞬間に大きく → 落ちる間は重く揺れ続ける → 消える瞬間と閉じ切る時にずしん
      shake = Math.max(shake, quake(t, OPEN, .13, 800), .05 * io(seg(t, OPEN0, OPEN)) * (1 - io(seg(t, OPEN + 300, OPEN + 900))) * (.7 + .3 * Math.sin(t / 41)), .03 * io(seg(t, OPEN + 600, SHAKE)) * (1 - io(seg(t, PULL, PULL + 300))) * (.7 + .3 * Math.sin(t / 53)),
        (.05 + .14 * Math.pow(seg(t, PULL, VANISH - 100), 2)) * (.8 + .2 * Math.sin(t / 37) * Math.sin(t / 97)) * io(seg(t, PULL, PULL + 400)) * (1 - seg(t, VANISH - 100, VANISH + 100)), quake(t, VANISH, .15, 700), quake(t, CLOSE + 1000, .07, 500));
      // 除外：消えた所から青と赤黒い光の粒が盤の面を滑って、除外ゾーンへ向かう
      for (let n = 0; n < 24; n++) {
        const tb = VANISH - 300 + H(n + 70) * 600, age = (t - tb) / 1300; if (age < 0 || age > 1) continue;
        const a = H(n + 71) * 6.283, rr = S * .2 * H(n + 72) * (1 - age * .5), g = n % 3 === 0 ? io(seg(t, tb + 500, tb + 1300)) : 0;
        const x = lerp(foeAt.x + Math.cos(a) * rr, ban.x, g), y = lerp(foeAt.y + Math.sin(a) * rr, ban.y, g), z = .1 + age * .5 * (1 - g) + g * .25;
        orbs.put(x, y, z, .05 + H(n + 74) * .06, n % 3 === 0 ? RED : n % 3 === 1 ? BLUE : NAVY, Math.sin(Math.min(1, age * 1.1) * Math.PI) ** .6 * .9);
      }
    }
    orbs.end();

    // 発動した罠：置いた場所で少し浮かんで見守り、穴が閉じたあとに自分の墓地へ弧を描いて入る
    if (cast) {
      const up = io(seg(t, 200, 1100)), outK = io(seg(t, BACK, END - 120)), hop = STAY() ? 0 : Math.sin(outK * Math.PI) * 1.1, home = STAY() ? to : gyMine; // 見本：墓地へ行かず、置き場へ戻る
      cast.holder.quaternion.identity();
      cast.holder.position.set(lerp(to.x, home.x, outK), lerp(to.y, home.y, outK), .09 + .35 * up * (1 - outK) + Math.sin(t / 520) * .06 * up * (1 - outK) + hop);
      cast.card.rotation.set(0, 0, 0); cast.card.scale.setScalar(lerp(kc, STAY() ? kc : gyMine.w / CW, outK));
      cast.card.opacity(t >= 0 ? 1 : 0);
    }
    st.render(shake);
  };
  const draw = t => { try { draw0(t); } catch (e) { console.error('PIT ' + e.stack); try { parent.document.title = 'PITERR ' + e.message; } catch (e2) {} } };

  const layout = (W_, H_, buf) => st.layout(W_, H_, buf);
  return {
    end: END, layout, draw, low: lows,
    arrive: (ctx.targets || []).map(() => null),
    light: t => 1 - (.64 + .1 * io(seg(t, PULL, PULL + 600)) * (1 - io(seg(t, VANISH, VANISH + 600)))) * io(seg(t, DARK, 900)) * (1 - io(seg(t, END - 1500, END - 300))),
    // 効果音（lab-sfxpit.js）に渡す時刻（秒。演出の始まりから）。x は盤の中心からの左右（-1〜1）
    cues: (() => {
      const bx = x => Math.max(-1, Math.min(1, (x - board.x) / (board.w * .5)));
      const arms = Array.from({ length: NA + NBR }, (_, k) => ({ t: t0s[k] / 1000, dur: durs[k] / 1000, main: k < NA, x: bx(armOx[k] + Math.cos(armAng[k]) * armLen[k] * .5) }));
      const slabsT = Array.from({ length: NSL }, (_, i) => { const k = i % NA, j = (i / NA) | 0, tpos = .16 + ((j + H(i + 100)) / SLPER) * .62; return { t: (t0s[k] + durs[k] * (tpos + .08)) / 1000, x: bx(armOx[k] + Math.cos(armAng[k]) * armLen[k] * tpos) }; });
      const debrisT = Array.from({ length: NDB }, (_, i) => { const k = i % NA, tpos = .1 + H(i + 600) * .7; return { t: (t0s[k] + durs[k] * (tpos + .28)) / 1000 + .5, x: bx(armOx[k] + Math.cos(armAng[k]) * armLen[k] * tpos), v: H(i + 602) }; });
      const glints = Array.from({ length: 24 }, (_, n) => ({ t: (VANISH - 300 + H(n + 70) * 600) / 1000 + .3, ban: n % 3 === 0, x: bx(foeAt.x + Math.cos(H(n + 71) * 6.283) * S * .1) }));
      return { crack: CRACK / 1000, open0: OPEN0 / 1000, open: OPEN / 1000, shake: SHAKE / 1000, ts: TS / 1000, tr: TR / 1000, pull: PULL / 1000, eat0: (VANISH - 700) / 1000, eat1: (VANISH + 200) / 1000, vanish: VANISH / 1000, close: CLOSE / 1000, back: BACK / 1000, end: END / 1000,
        arms, slabs: slabsT, debris: debrisT, glints, hole: bx(foeAt.x), ban: bx(ban.x), gy: bx(gyMine.x), rot: ms => rotPh(ms * 1000) };
    })(),
    warm: [300, 1000, 2000, 2800, 3500, 4300, 5000, 6000, 7000],
  };
}
