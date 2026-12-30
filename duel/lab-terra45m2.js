// 【中間版・テラ・フォーミング（演出 12-20）】点々版（lab-terra45d.js）の写し。点々版は環境の層を平らな点の絵にしたが、この版は立体も残し、その立体の描く式に電子の質感（点の窓・走査線・ふちの点）を足す（lab-mid-kit.js）。卓は電子盤のまま、環境を真上から撮った点の光は弱めに敷く。
// 【点々版・テラ・フォーミング（演出 12-20）】lab-terra45.js の写し。動きと流れはそのまま。背景・霧・光の粒は、電子盤の点々で描く（それらの層を真上から撮って点の光にする。lab-battle45fm.js）。札・立体物は立体のまま。
// テラ・フォーミング（段階①アニメーション。効果音とBGMは映像の合格後）。傾く卓の見本 lab-45.html?card=terra で使う。
// 流れ：星空の宇宙へ → 荒廃した岩の星が中心に現れる → 光る縁の内側から緑の大地と青い海が蘇り、一気に広がる → 縁からオーロラが立ちのぼる
//      → 山札の側面が青く光り、フィールド魔法が並ぶ（ここで止まって待つ）→ タップした札はその場で消え、蘇りの縁が球の全部へ広がりきって、岩が一つも残らない地球になる
//      → 地球が光のオーブになり、オーブは立体の光の粒に砕けて大きく散る → 粒が再び集まって札の形になり、絵柄が現れて手札へ
// 6素材：メイン背景＝星空の宇宙／背景エフェクト＝またたく星と遠くの惑星（赤い小星・縞の星）／メインオブジェクト＝球の地球（荒廃→蘇り→光のオーブ）
//      ／その横＝蘇る縁の厚い光の帯・立ちのぼるオーロラ・大気の光／サブ＝青く光る山札と、粒が集まってできる札／メインエフェクト＝緑と青が一気に広がる光と、散って集まる光の粒
// 座標（3d-rules の高さ＝Y は、この部品では盤の面から手前へ出る z）。星・帯・オーロラは全部、球の面に沿った立体で、平らな輪は使わない
import { THREE, LIGHT } from './lab-3d.js';
import { seg, io, out, lerp } from './lab-common.js';
import { begin, stage, tex, makeCard, CW, cardBack, at3d, V } from './lab-momo.js?v=20261205230933';
import { softMotes } from './lab-soft.js';
import { cardDiamonds } from './lab-pickmark.js?v=20270304000000';
import { digi } from './lab-mid-kit.js?v=20270212000000';
const SKYK = .85;   // 大きな背景（空・地面・水）は、卓の点が透けて見える程度に立体でも残す（前の3Dの量を保つ）
const STAY = () => !!globalThis.__fx3d?.stay; // 見本だけ：墓地（除外）の置き場へ運ぶ所を止める（共通の墓地の演出 lab-grave45.js に置きかえる・12-14）

const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };
const ease = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };

// 時刻（ms）。0＝発動モーションの後。HOLD で止まって選ぶのを待つ
const BORN = 150, SEED = 1500, BURST = 2750, SPREAD = 3350, DECK = 3900, FAN = 4750, HOLD = 5800;
// 選んだ後：札がその場で消える → FULL0〜FULL 縁が球の全部へ → ORB まで綺麗な地球 → ORBED で光のオーブ → BREAK で粒に散る → GATHER〜SHAPE で札の形に集まる → FACE で絵柄 → LEAVE から手札へ
const FULL0 = HOLD + 350, FULL = HOLD + 1150, ORB = HOLD + 1500, ORBED = HOLD + 2000, BREAK = HOLD + 2100, GATHER = HOLD + 2550, SHAPE = HOLD + 3300, FACE = HOLD + 3550, LEAVE = HOLD + 3800, ARRIVE = HOLD + 4350, CAST = HOLD + 4000, END = HOLD + 5200;

const NOISE = `
float h3(vec3 p){ p = fract(p * .3183099 + vec3(.11, .27, .43)); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++) { v += a * n3(p); p = p * 2.03 + vec3(1.7, 9.2, 4.1); a *= .5; } return v; }`;

/** 星の模様を最初に1回だけ描いておく（経度×緯度の絵）。kind 0＝岩（rgb＝色、a＝高さ）、1＝蘇った側（r＝陸、g＝雲、b＝細かい模様） */
function bake(renderer, kind) {
  const w = LIGHT ? 768 : 1024, h = w / 2;
  const target = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false });
  target.texture.wrapS = THREE.RepeatWrapping;
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 v; ${NOISE}
      void main(){
        float lon = (v.x - .5) * 6.2831853, lat = (v.y - .5) * 3.14159265;
        vec3 d = vec3(cos(lat) * sin(lon), sin(lat), cos(lat) * cos(lon));
        ${kind === 0 ? `
        float base = fbm(d * 2.1), ridge = 1. - abs(fbm(d * 4.3 + 7.) * 2. - 1.), grain = fbm(d * 17.);
        float hgt = base * .62 + ridge * ridge * .22 + grain * .12;
        // くぼみ（クレーター）：大小を3段。縁は盛り上がり、底は沈む
        float pit = 0., lip = 0.;
        for (int s = 0; s < 3; s++) {
          float f = s == 0 ? 2.6 : s == 1 ? 5.5 : 11.;
          vec3 p = d * f + float(s) * 13.1, c = floor(p);
          for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) for (int k = -1; k <= 1; k++) {
            vec3 o = c + vec3(i, j, k), q = o + vec3(h3(o), h3(o + 31.), h3(o + 67.));
            float rad = .18 + .34 * h3(o + 5.), r = length(p - q) / rad;
            if (h3(o + 11.) > .55 && r < 1.5) { float a = 1. / (1. + float(s) * .8); pit += (1. - smoothstep(0., .92, r)) * a; lip += exp(-pow((r - 1.) / .16, 2.)) * a; }
          }
        }
        hgt = clamp(hgt - pit * .17 + lip * .11, 0., 1.);
        float tone = fbm(d * 3.4 - 5.);
        vec3 col = mix(vec3(.085, .055, .040), vec3(.235, .170, .125), smoothstep(.32, .68, tone));
        col = mix(col, vec3(.19, .185, .18), smoothstep(.5, .72, fbm(d * 1.6 + 21.)));
        col *= .72 + .56 * grain + lip * .22 - pit * .2;
        gl_FragColor = vec4(col, hgt);` : `
        vec3 warp = vec3(fbm(d * 2.4), fbm(d * 2.4 + 4.), fbm(d * 2.4 + 8.)) - .5;
        float land = fbm(d * 2.2 + warp * 1.9 + 3.);
        float cloud = fbm(d * vec3(2.6, 6.2, 2.6) + warp * 2.8 + 11.);
        float fine = fbm(d * 15. + warp);
        gl_FragColor = vec4(land + (fine - .5) * .16, cloud, fine, 1.);`}
      }`,
  }));
  const s = new THREE.Scene(); s.add(quad); const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  /* 星の絵は重い（シェーダーの組み立てと描画で約1.7秒止まった・12-23）ので、空の絵で返し、裏で組み立てて、4つの帯に分けて少しずつ描く。先に要る時は、残りをその場で描く（flushBakes） */
  const BANDS = 4, job = { next: 0, done: false, ready: false, step() {
    if (job.done) return;
    const keep = renderer.getRenderTarget(), i = job.next++; target.scissorTest = true; target.scissor.set(0, i * h / BANDS, w, h / BANDS); target.viewport.set(0, 0, w, h);
    renderer.setRenderTarget(target); renderer.render(s, cam); renderer.setRenderTarget(keep); target.scissorTest = false;
    if (job.next >= BANDS) { job.done = true; quad.geometry.dispose(); quad.material.dispose(); }
  } };
  BAKES.push(job);
  (async () => {
    try {
      const keep = renderer.getRenderTarget(); renderer.setRenderTarget(target); await renderer.compileAsync(s, cam); renderer.setRenderTarget(keep); job.ready = true;
      while (!job.done) { await new Promise(r => setTimeout(r, 40)); job.step(); }
    } catch { while (!job.done) job.step(); }
  })();
  return target.texture;
}
const BAKES = [];
const flushBakes = soft => { for (const j of BAKES) { if (soft && !j.ready) continue; while (!j.done) j.step(); } if (BAKES.every(j => j.done)) BAKES.length = 0; };

// 球の面の向き（卓の座標）から、回っている星の模様の場所を引く
const SPINUV = `
uniform float spin;
vec3 turn(vec3 n){ vec3 ax = normalize(vec3(.18, .55, .82)), t1 = normalize(cross(ax, vec3(1., 0., 0.))), t2 = cross(ax, t1);
  float u = dot(n, t1), w = dot(n, t2), c = cos(spin), s = sin(spin);
  return vec3(u * c - w * s, dot(n, ax), u * s + w * c); }
vec2 map(vec3 n){ vec3 d = turn(n); return vec2(atan(d.x, d.z) / 6.2831853 + .5, asin(clamp(d.y, -1., 1.)) / 3.14159265 + .5); }`;

/** メインオブジェクト：球の星。capDir を中心に reach の角度まで蘇る */
function globe(scene, rockMap, lifeMap, capDir) {
  const u = { rock: { value: rockMap }, life: { value: lifeMap }, spin: { value: 0 }, reach: { value: 0 }, lum: { value: 0 }, time: { value: 0 },
    flare: { value: 0 }, dir: { value: capDir }, sun: { value: V(-.55, .25, .8).normalize() } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, LIGHT ? 96 : 144, LIGHT ? 72 : 108), new THREE.ShaderMaterial({
    uniforms: u, transparent: true,
    vertexShader: `uniform sampler2D rock; uniform vec3 dir; uniform float reach; varying vec3 vn, ve; ${SPINUV}
      void main(){
        vn = normalize(position);
        float ang = acos(clamp(dot(vn, dir), -1., 1.)), alive = 1. - smoothstep(reach - .06, reach + .02, ang);
        float h = textureLod(rock, map(vn), 0.).a;
        vec3 p = vn * (1. + mix((h - .5) * .13, (h - .5) * .018, alive));   // 蘇った所は、でこぼこがならされる
        vec4 mv = modelViewMatrix * vec4(p, 1.); ve = -mv.xyz; gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform sampler2D rock, life; uniform vec3 dir, sun; uniform float reach, lum, time, flare; varying vec3 vn, ve; ${SPINUV} ${NOISE}
      void main(){
        vec3 n = normalize(vn); vec2 q = map(n);
        vec3 east = normalize(cross(vec3(0., 0., 1.), n) + vec3(1e-4)), north = cross(n, east);
        vec4 r = texture2D(rock, q);
        float step_ = .006;
        float he = texture2D(rock, map(normalize(n + east * step_))).a - r.a, hn = texture2D(rock, map(normalize(n + north * step_))).a - r.a;
        float wob = (n3(n * 7. + vec3(0., 0., time * .35)) - .5) * .17 + (n3(n * 19. - time * .2) - .5) * .06;
        float ang = acos(clamp(dot(n, dir), -1., 1.)) + wob * smoothstep(0., .25, reach);
        float alive = reach > .001 ? 1. - smoothstep(reach - .025, reach + .012, ang) : 0.;
        vec3 view = normalize(ve);
        // 荒廃した岩
        vec3 bn = normalize(n - (east * he + north * hn) * 8.5);
        float lit = max(dot(bn, sun), 0.);
        vec3 dead = r.rgb * vec3(1.18, 1.02, .88) * (.10 + 2.15 * lit) + vec3(.014, .010, .010) * (1. - lit);
        // 割れ目の熱が、死んだ星の名残のようにかすかに残る
        float vein = 1. - abs(n3(turn(n) * 9.) * 2. - 1.);
        dead += vec3(.5, .13, .02) * pow(vein, 30.) * smoothstep(.6, .78, n3(turn(n) * 2.3 + 5.)) * (1. - lit * .7) * .13;
        // 蘇った大地と海
        vec4 lf = texture2D(life, q);
        float isLand = smoothstep(.472, .492, lf.r), shore = exp(-pow((lf.r - .472) / .016, 2.));
        vec3 sea = mix(vec3(.003, .024, .15), vec3(.010, .17, .46), smoothstep(.32, .47, lf.r));
        vec3 green = mix(vec3(.022, .19, .022), vec3(.17, .46, .045), smoothstep(.40, .66, lf.b));
        green = mix(green, vec3(.20, .21, .085), smoothstep(.60, .68, lf.r));
        float soft = max(dot(n, sun), 0.);
        float landLit = max(dot(normalize(n - (east * he + north * hn) * 2.2), sun), 0.);
        vec3 living = mix(sea * (.22 + 1.2 * soft), green * (.18 + 1.45 * landLit), isLand) + vec3(.03, .20, .22) * shore * (.3 + soft);
        vec3 half_ = normalize(sun + view);
        living += vec3(.7, .95, 1.25) * pow(max(dot(n, half_), 0.), 90.) * (1. - isLand) * .85;
        float cloud = smoothstep(.54, .76, texture2D(life, q + vec2(time * .004, 0.)).g);
        living = mix(living, vec3(.62, .72, .80) * (.2 + .95 * soft), cloud * .5);
        living += vec3(.015, .11, .30) * pow(1. - max(dot(n, view), 0.), 2.2) * 1.6;
        vec3 col = mix(dead, living, alive);
        // 蘇りの前線：縁は白緑に燃え、外の岩へ光がにじむ
        float lick = smoothstep(.36, .68, n3(n * 4.1 + vec3(-time * .45, time * .38, time * .27)));   // 縁の明るい所はまだらで、流れて移る
        float front = exp(-pow((ang - reach) / (.022 + .06 * n3(n * 7. + time * .5)), 2.)) * (.05 + 1.6 * lick * lick), spill = exp(-max(ang - reach, 0.) / .09) * step(reach, ang) * (.35 + 1.2 * lick);
        float on = smoothstep(0., .12, reach);
        col += (vec3(.18, 1.0, .78) * front * (.2 + 1.5 * n3(n * 9. + time * .8) * n3(n * 27. - time * 1.4) * 1.6) + vec3(.01, .17, .20) * spill) * on;
        col += vec3(.03, .20, .13) * flare * alive;
        // 光に変わる：陸の形が、内からの光に溶けていく
        if (lum > .001) {
          float face_ = max(dot(n, view), 0.), swirl = n3(n * 5. + vec3(time * .9, -time * .6, time * .4));
          vec3 light_ = col * 1.15 + vec3(.02, .24, .24) * (.2 + 1.1 * swirl * swirl) + vec3(.04, .40, .8) * pow(1. - face_, 2.6);
          float k = clamp(lum * 1.7 - n3(n * 8.) * .7, 0., 1.);
          col = mix(col, light_, k) + vec3(.1, .9, .7) * exp(-pow((k - .5) / .16, 2.)) * .55;
        }
        gl_FragColor = vec4(col, 1.);
      }`,
  }));
  m.frustumCulled = false; scene.add(m);
  return { m, u };
}

/** 球をおおう薄い光の層。band＝蘇る縁の厚い帯、dome＝蘇った所の青い丸天井、air＝星全体の大気 */
function shell(scene, kind, capDir, scale, order) {
  const u = { reach: { value: 0 }, alpha: { value: 0 }, time: { value: 0 }, dir: { value: capDir } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(scale, 72, 52), new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: kind === 'air' ? THREE.FrontSide : THREE.DoubleSide,
    vertexShader: 'varying vec3 vn, vv, ve; void main(){ vn = normalize(position); vv = normalize(normalMatrix * vn); vec4 mv = modelViewMatrix * vec4(position, 1.); ve = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform float reach, alpha, time; uniform vec3 dir; varying vec3 vn, vv, ve; ${NOISE}
      void main(){
        vec3 n = normalize(vn);
        float rim = 1. - abs(dot(normalize(vv), normalize(ve)));
        float ang = acos(clamp(dot(n, dir), -1., 1.)) + (n3(n * 6. + time * .3) - .5) * .1;
        float flow = .55 + .9 * n3(n * 11. - vec3(0., time * .55, time * .3));
        ${kind === 'band' ? `
        float wav = ang + (n3(n * 3.2 + vec3(time * .22, -time * .31, time * .17)) - .5) * .38 + (n3(n * 8.5 - time * .6) - .5) * .14;
        float lick = smoothstep(.36, .68, n3(n * 4.1 + vec3(-time * .45, time * .38, time * .27)));   // 球の表面の縁と同じまだら
        float in_ = smoothstep(reach - .12, reach + .02, wav), out_ = 1. - smoothstep(reach + .04, reach + .12 + .2 * lick, wav);
        float a = in_ * out_ * (.16 + .95 * pow(rim, 1.4)) * smoothstep(1., .62, rim) * flow * flow * smoothstep(.05, .3, reach) * (.04 + 1.9 * lick * lick);
        vec3 col = mix(vec3(.30, 1.5, 1.35), vec3(.05, .45, .95), smoothstep(reach, reach + .18, wav));` : kind === 'dome' ? `
        float a = (1. - smoothstep(reach - .08, reach + .02, ang)) * (.02 + .8 * pow(rim, 2.2)) * smoothstep(1., .66, rim) * flow * smoothstep(.1, .5, reach);
        vec3 col = mix(vec3(.05, .30, 1.0), vec3(.25, 1.1, 1.3), pow(rim, 3.));` : `
        float near_ = 1. - smoothstep(reach - .15, reach + .32, ang);
        float a = exp(-pow((rim - .47) / .17, 2.)) * smoothstep(1., .72, rim) * (.14 + near_ * smoothstep(0., .3, reach) * .55);
        vec3 col = mix(vec3(.55, .30, .20) * .7, vec3(.08, .65, 1.05), near_ * smoothstep(0., .3, reach));`}
        gl_FragColor = vec4(col, a * alpha);
      }`,
  }));
  m.frustumCulled = false; m.renderOrder = order; scene.add(m);
  return { m, u };
}

/** オーロラ：蘇る縁（球の面の上）から、ひだのある光の幕が立ちのぼる。切れ目とむらがあり、つながった輪にはしない */
function aurora(scene, capDir, layer) {
  const e1 = V(1, 0, 0).addScaledVector(capDir, -capDir.x).normalize(), e2 = new THREE.Vector3().crossVectors(capDir, e1);
  const u = { reach: { value: 0 }, alpha: { value: 0 }, time: { value: 0 }, tall: { value: 0 }, center: { value: V(0, 0, 0) }, radius: { value: 1 },
    d: { value: capDir }, a: { value: e1 }, b: { value: e2 }, layer: { value: layer } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, LIGHT ? 150 : 220, 14), new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `uniform float reach, time, tall, radius, layer; uniform vec3 center, d, a, b; varying vec2 vq; varying float vf; ${NOISE}
      void main(){
        vq = uv;
        float th = uv.x * 6.2831853, v = uv.y;
        float g = reach + .015 + layer * .075 + (n3(vec3(cos(th) * 2.4, sin(th) * 2.4, time * .35 + layer * 9.)) - .5) * .16;
        vec3 ring = a * cos(th) + b * sin(th), nrm = d * cos(g) + ring * sin(g);
        vf = .16 + .84 * smoothstep(-.75, .45, ring.y);
        vec3 lift = normalize(nrm * .55 + vec3(0., .62, .62));
        float pk = n3(vec3(cos(th) * 3.3 + layer * 4., sin(th) * 3.3, time * .55));
        float hh = tall * (.2 + 1.6 * pk * pk);
        vec3 side = normalize(cross(nrm, ring) + vec3(1e-4));
        vec3 p = center + nrm * radius * 1.015 + lift * v * hh * radius
          + side * sin(th * 11. + time * 1.7 + v * 4. + layer * 3.) * .075 * v * radius + ring * sin(th * 7. - time * 1.2 + v * 6.) * .06 * v * radius;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `uniform float alpha, time, layer, reach; varying vec2 vq; varying float vf; ${NOISE}
      void main(){
        float th = vq.x * 6.2831853, v = vq.y;
        vec2 c = vec2(cos(th), sin(th));
        float patch_ = smoothstep(.40, .64, n3(vec3(c * 2.6 + layer * 5., time * .28)));
        float ray = n3(vec3(c * 17. + v * .5, time * .9 + layer)) * .68 + n3(vec3(c * 52., time * 1.6)) * .32;
        ray = .08 + 2.9 * pow(smoothstep(.3, .82, ray), 1.6);
        float foot = n3(vec3(c * 5.5 + layer * 3., time * .6));   // 根元の高さと明るさは場所で違い、流れて移る（一続きの線にしない）
        float body = smoothstep(0., .06 + .22 * (1. - foot), v) * pow(1. - v, 1.05) + exp(-pow((v - .06 - .1 * foot) / .07, 2.)) * .5 * smoothstep(.45, .75, foot);
        vec3 col = mix(vec3(.10, 2.0, .62), vec3(.04, 1.15, 1.35), smoothstep(.14, .52, v));
        col = mix(col, vec3(.85, .18, 1.35), smoothstep(.42, .9, v));
        gl_FragColor = vec4(col, alpha * body * ray * (.02 + .98 * patch_) * vf * smoothstep(.12, .72, reach));
      }`,
  }));
  m.frustumCulled = false; m.renderOrder = 3.3; scene.add(m);
  return { m, u };
}

/** メイン背景：星空の宇宙。奥にうすい星雲の帯 */
function space(scene) {
  const u = { alpha: { value: 0 }, time: { value: 0 }, hush: { value: 0 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(34, 46), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vq; void main(){ vq = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, -1.1, 1.); }',
    fragmentShader: `varying vec2 vq; uniform float alpha, time, hush; ${NOISE}
      void main(){
        float band = exp(-pow((vq.y - vq.x * .75 - .6) / 2.3, 2.));
        float cloud = fbm(vec3(vq * .55, time * .02)), dust = fbm(vec3(vq * 1.6 + 9., 0.));
        vec3 col = vec3(.0012, .0016, .0055);
        col += (vec3(.014, .011, .042) * cloud + vec3(.004, .020, .030) * dust) * band * 1.7;
        col += vec3(.020, .007, .018) * smoothstep(.52, .8, fbm(vec3(vq * .3 - 4., 1.))) * .8;
        float s = h3(vec3(floor(vq * 17.), 3.));
        col += vec3(.5, .62, .8) * step(.985, s) * smoothstep(.5, .1, length(fract(vq * 17.) - .5)) * (.25 + h3(vec3(floor(vq * 17.), 7.))) * (1. - hush);
        gl_FragColor = vec4(col, alpha);
      }`,
  }));
  m.position.z = 0; m.renderOrder = -3; m.frustumCulled = false; scene.add(m);
  return { m, u };
}

/** 遠くの惑星（kind 0＝赤い小さな星、1＝縞の星） */
function farPlanet(scene, kind) {
  const u = { alpha: { value: 0 }, time: { value: 0 } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 30), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vn; void main(){ vn = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vn; uniform float alpha, time; ${NOISE}
      void main(){
        vec3 n = normalize(vn); float lit = max(dot(n, normalize(vec3(-.55, .25, .8))), 0.);
        ${kind === 0 ? 'vec3 col = mix(vec3(.20, .022, .018), vec3(.55, .13, .075), fbm(n * 4.));'
      : `float y = n.y + n.x * .22 + (fbm(n * 3.) - .5) * .17;
        vec3 col = mix(vec3(.55, .34, .17), vec3(.80, .66, .45), .5 + .5 * sin(y * 17.));
        col = mix(col, vec3(.30, .12, .065), smoothstep(.55, .95, sin(y * 9.5 + 1.2)));`}
        gl_FragColor = vec4(col * (.05 + 1.05 * lit), alpha);
      }`,
  }));
  m.renderOrder = -2; m.frustumCulled = false; scene.add(m);
  return { m, u };
}

/** やわらかい光のかたまり（立体の球。縁は無く、中心が明るい） */
function glow(scene, color, order) {
  const u = { alpha: { value: 0 }, color: { value: new THREE.Color(...color) } };
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 n, e; void main(){ n = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.); e = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform float alpha; uniform vec3 color; varying vec3 n, e; void main(){ float f = pow(abs(dot(normalize(n), normalize(e))), 3.4); gl_FragColor = vec4(color, alpha * f); }' }));
  m.renderOrder = order; m.visible = false; m.frustumCulled = false; scene.add(m);
  return { m, set(x, y, z, s, a) { m.visible = a > .004; m.position.set(x, y, z); m.scale.setScalar(s); u.alpha.value = a; } };
}

/** サブオブジェクト：山札の側面の青い光（束の高さのぶんの、立体の壁。高さの向きは盤の面から手前） */
function deckGlow(scene, at, w, h, thick) {
  const u = { alpha: { value: 0 }, time: { value: 0 } };
  const group = new THREE.Group(); group.position.set(at.x, at.y, 0); scene.add(group);
  // wall：束の側面（くっきり）。rise：側面から上へ薄れて立つ光
  const mat = (tall, rise, power) => new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vp, vn; void main(){ vp = position; vn = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float alpha, time; varying vec3 vp, vn; ${NOISE}
      void main(){
        if (abs(vn.z) > .5) discard;
        float up = vp.z / ${tall.toFixed(4)} + .5, along = abs(vn.x) > .5 ? vp.y : vp.x;
        float flow = .5 + n3(vec3(along * 13. - time * 2.4, up * 5. - time * 1.5, time)) * 1.2;
        float shape = ${rise ? 'pow(1. - up, 2.4) * (.35 + 1.3 * smoothstep(.45, .8, n3(vec3(along * 22. + vn.x * 5., time * 1.1, 0.))))' : '(.75 + .5 * smoothstep(.34, .5, abs(fract(up * 5.) - .5)))'};
        gl_FragColor = vec4(vec3(.10, .85, 2.9) * flow * shape, alpha * ${power.toFixed(2)});
      }` });
  const wall = new THREE.Mesh(new THREE.BoxGeometry(w * 1.01, h * 1.01, thick), mat(thick, false, 1)); wall.position.z = thick / 2;
  const rise = [[1.03, 4.5, .75], [1.16, 2.6, .4]].map(([g, k, p]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w * g, h * g, thick * k), mat(thick * k, true, p)); m.position.z = thick * k / 2; return m; });
  for (const m of [wall, ...rise]) { m.renderOrder = 3.5; m.frustumCulled = false; group.add(m); }
  return { group, u };
}

/** 光のオーブ：大陸の光が中で渦巻く玉 */
function orb(scene, lifeMap) {
  const u = { alpha: { value: 0 }, time: { value: 0 }, r: { value: 1 }, life: { value: lifeMap } };
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, LIGHT ? 56 : 80, LIGHT ? 40 : 60), new THREE.ShaderMaterial({
    uniforms: u, transparent: true,
    vertexShader: `uniform float r, time; varying vec3 vn, ve, vo; ${NOISE}
      void main(){
        vo = normalize(position);
        vec3 p = vo * r * (1. + (n3(vo * 3.2 + time * 1.6) - .5) * .13);
        vn = normalize(normalMatrix * vo);
        vec4 mv = modelViewMatrix * vec4(p, 1.); ve = -mv.xyz; gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float alpha, time; uniform sampler2D life; varying vec3 vn, ve, vo; ${NOISE}
      void main(){
        vec3 nn = normalize(vn), ev = normalize(ve);
        float facing = abs(dot(nn, ev)), lit = max(dot(nn, normalize(vec3(-.45, .55, .70))), 0.);
        vec3 d = normalize(vo + (vec3(n3(vo * 2.6 + time * .7), n3(vo * 2.6 + 7. - time * .5), n3(vo * 2.6 + 13.)) - .5) * .55);
        float a_ = time * 1.5, c_ = cos(a_), s_ = sin(a_); vec3 sp = vec3(d.x * c_ - d.z * s_, d.y, d.x * s_ + d.z * c_);
        float land = smoothstep(.47, .52, texture2D(life, vec2(atan(sp.x, sp.z) / 6.2831853 + .5, asin(clamp(sp.y, -1., 1.)) / 3.14159265 + .5)).r);
        float vein = pow(1. - abs(n3(sp * 4.2 + vec3(0., time * .9, 0.)) * 2. - 1.), 7.);
        vec3 col = mix(vec3(.006, .075, .30), vec3(.035, .50, .17), land) * (.35 + 1.0 * lit);
        col += vec3(.12, .95, .80) * vein * (.35 + .65 * facing) + vec3(.55, 1.15, .95) * pow(max(dot(nn, normalize(vec3(-.30, .38, .87))), 0.), 14.) * .7;
        col += vec3(.04, .55, 1.0) * pow(1. - facing, 2.6) * 1.15 + vec3(.10, .40, .34) * pow(facing, 5.) * (.5 + n3(vo * 9. - time * 1.7));
        gl_FragColor = vec4(col, alpha);
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 3.65; mesh.visible = false; scene.add(mesh);
  return { mesh, u };
}

/** 光の粒子：オーブから奥行きのある雲に大きく散って（burst）、渦を巻きながら札の形に集まる（gather）。丸いにじむ光で、大きさに差。
 *  集まる先は、札の面にばらばらに散らした点と、輪郭にそった点（並びにしないので、四角の並びには見えない） */
function grains(scene) {
  const face = LIGHT ? 760 : 1100, rim = LIGHT ? 440 : 620, list = [], tall = 344 / 236;
  const add = (x, y, z, kind) => {
    const n = list.length, a = H(n * 3 + 11) * 6.2832, c = H(n * 3 + 12) * 2 - 1, q = Math.sqrt(1 - c * c), r = .3 + .95 * Math.cbrt(H(n * 3 + 13));
    const a0 = H(n + 901) * 6.2832, c0 = H(n + 902) * 2 - 1, q0 = Math.sqrt(1 - c0 * c0), r0 = .55 + .45 * H(n + 903);
    list.push({ start: [q0 * Math.cos(a0) * r0, q0 * Math.sin(a0) * r0, c0 * r0], wide: [q * Math.cos(a) * r, q * Math.sin(a) * r, c * r], end: [x, y, z], seed: [H(n + 21), H(n + 22), H(n + 23), kind] });
  };
  for (let i = 0; i < face; i++) add((H(i * 2 + 5001) - .5) * .95, (H(i * 2 + 5002) - .5) * .96 * tall, (H(i + 7001) - .5) * .06, 0);
  for (let i = 0; i < rim; i++) { // 輪郭：4辺を長さに合わせて
    const k = (i + H(i + 8001)) / rim * 2 * (1 + tall), jx = (H(i + 8101) - .5) * .025, jz = (H(i + 8201) - .5) * .08;
    if (k < 1) add(k - .5, tall / 2 + jx, jz, 1);
    else if (k < 1 + tall) add(.5 + jx, tall / 2 - (k - 1), jz, 1);
    else if (k < 2 + tall) add(.5 - (k - 1 - tall), -tall / 2 + jx, jz, 1);
    else add(-.5 + jx, -tall / 2 + (k - 2 - tall), jz, 1);
  }
  const u = { burst: { value: 0 }, gather: { value: 0 }, alpha: { value: 0 }, time: { value: 0 }, orbPos: { value: V(0, 0, 0) }, orbR: { value: 1 },
    cardPos: { value: V(0, 0, 0) }, W: { value: 1 }, spread: { value: V(1, 1, 1) }, flip: { value: 1 } };
  const base = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry();
  g.index = base.index; g.setAttribute('position', base.attributes.position);
  for (const [name, key, size] of [['aStart', 'start', 3], ['aWide', 'wide', 3], ['aEnd', 'end', 3], ['aSeed', 'seed', 4]])
    g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(p => p[key])), size));
  g.instanceCount = list.length;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float burst, gather, time, orbR, W, flip; uniform vec3 orbPos, cardPos, spread; attribute vec3 aStart, aWide, aEnd; attribute vec4 aSeed;
      varying vec3 vc; varying vec2 vq; varying float va;
      void main(){
        mat3 TILT = mat3(flip, 0., 0., 0., flip * .70710678, .70710678, 0., -flip * .70710678, .70710678);   // 札の向き（手前へ45度。相手が使った時は半回転を打ち消す）
        float B = clamp((burst - aSeed.x * .2) / .8, 0., 1.); B = 1. - pow(1. - B, 3.);
        float G = clamp((gather - aSeed.y * .34) / .66, 0., 1.); G = G * G * (3. - 2. * G);
        float turn = (burst * .5 + gather * 2.2) * (.5 + aSeed.z) + time * .2;
        vec3 off = aWide * spread; off.xz = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * off.xz;
        off += vec3(sin(time * 2.1 + aSeed.x * 31.), sin(time * 1.7 + aSeed.y * 27.), sin(time * 2.6 + aSeed.z * 23.)) * W * .07;
        vec3 p = mix(mix(orbPos + aStart * orbR, orbPos + TILT * off, B), cardPos + TILT * (aEnd * W), G);
        p += TILT * vec3(cos(aSeed.z * 6.2832 + G * 4.), sin(aSeed.z * 6.2832 + G * 4.), 1.) * W * .22 * sin(G * 3.14159265) * aSeed.x;
        // 大きさに差：ほとんどは小さく、ときどき大きくふわっとした玉。集まると小さくそろう
        float big = pow(aSeed.x, 5.);
        float loose = W * (.05 + .05 * aSeed.y + .22 * big);
        float tight = W * (aSeed.w > .5 ? .042 + .035 * big : .062 + .06 * big);
        float size = mix(mix(W * .075, loose, B), tight, G);
        // 白〜青緑のやわらかい光
        vec3 c = aSeed.z < .18 ? vec3(1.05, 1.45, 1.40) : aSeed.z < .68 ? vec3(.05, 1.20, .98) : vec3(.04, .66, 1.60);
        float twinkle = .78 + .22 * sin(time * (3. + aSeed.y * 5.) + aSeed.x * 40.);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        float depth = clamp(1. + (TILT * off).z * .12 * B * (1. - G), .55, 1.35);   // 手前の粒は明るく、奥は淡く
        va = twinkle * depth * (1. - big * .45) * mix(1., aSeed.w > .5 ? .85 : .55, G * G);
        vc = c; vq = position.xy;
        mv.xy += position.xy * size;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float alpha; varying vec3 vc; varying vec2 vq; varying float va;
      void main(){
        float d = dot(vq, vq); if (d > 1.) discard;
        float core = exp(-d * 22.), soft = exp(-d * 4.2) - .015;
        gl_FragColor = vec4(vc + vec3(.4) * core, clamp(core * .8 + soft * .46, 0., 1.) * va * alpha);
      }` }));
  mesh.frustumCulled = false; mesh.renderOrder = 3.75; mesh.visible = false; scene.add(mesh);
  return { u, count: list.length, show(on) { mesh.visible = on; } };
}

/** 画面の部品：デッキから並ぶフィールド魔法と、手札へ飛ぶ1枚 */
function panel(T, pick) {
  const box = document.createElement('div'); box.id = 'terra-ui'; box.style.cssText = 'position:fixed;inset:0;pointer-events:none;display:none;perspective:900px';
  const style = document.createElement('style');
  style.textContent = '#terra-ui button .n{position:absolute;right:-3px;bottom:-5px;min-width:26px;padding:1px 6px 2px;border-radius:10px;background:rgba(24,10,44,.94);border:2px solid #c9b3ff;color:#fff;font-size:14px;font-weight:900;line-height:1.25;text-align:center;pointer-events:none;box-shadow:0 0 8px rgba(0,0,0,.6)}#terra-ui button,#terra-ui .fly{position:absolute;left:0;top:0;padding:0;border:0;background:transparent;border-radius:6px;transform-style:preserve-3d;touch-action:manipulation;cursor:pointer}'
    + '#terra-ui img{display:block;width:100%;height:100%;border-radius:6px;box-shadow:0 0 14px 3px rgba(70,170,255,.85),0 6px 14px rgba(0,0,0,.6)}'
    + '#terra-ui p{position:absolute;left:0;right:0;margin:0;text-align:center;color:#eaffff;font-weight:800;font-size:15px;text-shadow:0 0 6px #003a55,0 2px 4px #000}'
    + '#terra-ui p small{display:block;font-weight:700;font-size:12px;color:#b8e6ff}';
  document.head.append(style); T.ui.append(box);
  const img = face => { const e = document.createElement('img'); e.src = face.toDataURL(); e.alt = ''; return e; };
  const cards = T.fields.map((f, i) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', f.name + 'を手札に加える'); b.append(img(f.face)); if (f.n > 1) { const n = document.createElement('span'); n.className = 'n'; n.textContent = '×' + f.n; n.setAttribute('aria-hidden', 'true'); b.append(n); } b.addEventListener('click', () => pick(i)); box.append(b); return b; });
  const fly = document.createElement('div'); fly.className = 'fly'; fly.style.pointerEvents = 'none'; box.append(fly);
  const say = document.createElement('p'); say.innerHTML = '手札に加えるフィールド魔法をタップ<small>デッキから1枚</small>'; box.append(say);
  const set = (el, w, h, x, y, rz, ry, s, a) => {
    el.style.width = w + 'px'; el.style.height = h + 'px';
    el.style.transform = `translate3d(${x - w / 2}px,${y - h / 2}px,0) rotateZ(${rz}deg) rotateY(${ry}deg) scale(${s})`;
    el.style.opacity = a; el.style.visibility = a > .02 ? 'visible' : 'hidden';
  };
  return { box, cards, fly, say, set, img };
}

/** ctx.terra：{ ui, fields:[{code, name, face}], deck（山札の置き場の要素）, hand（自分の手札の要素）, add(i)（手札に札を足す。要素を返す）, remove(), counts(drawn, buried) } */
export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene } = st, T = ctx.terra;
  let ENV = false; const addOrig = scene.add.bind(scene); scene.add = (...os) => { for (const o of os) if (ENV || o.renderOrder < 0) o.traverse(c => (c.layers.enable(3), digi(c.material))); return addOrig(...os); };   // 背景・霧・光の粒など札以外の層は、普通の絵には描かず、点々の地図（層3）にだけ描く
  const ENVW = fn => (...a) => { ENV = true; try { return fn(...a); } finally { ENV = false; } };
  const board = at3d(ctx.board) || { x: 0, y: 0, w: 5.6, h: 8 };
  const bx = board.x, by = board.y, bw = board.w, bh = board.h;
  const R = Math.min(bw * .31, bh * .22, 1.8), C = V(bx, by - bh * .15, R * 1.02);   // 星の半径と中心
  const capDir = V(-.17, -.43, .886).normalize();                                     // 蘇る中心（見る側の中心の少し左上）
  const cc = ctx.cast, to = cc ? cc.to : { x: bx, y: by - bh * .28, w: .7 };

  const sky = ENVW(space)(scene); digi(sky.m.material, SKYK, .3);
  const stars = ENVW(softMotes)(scene, LIGHT ? 150 : 240, { order: -2.5 });
  const red = farPlanet(scene, 0), striped = farPlanet(scene, 1);
  const lifeTex = bake(ctx.renderer, 1), planet = globe(scene, bake(ctx.renderer, 0), lifeTex, capDir);
  const air = shell(scene, 'air', capDir, 1.13, 3.1), dome = shell(scene, 'dome', capDir, 1.075, 3.15), band = shell(scene, 'band', capDir, 1.105, 3.2), band2 = shell(scene, 'band', capDir, 1.19, 3.21);
  const veils = [aurora(scene, capDir, 0), aurora(scene, capDir, 1)];
  const motes = ENVW(softMotes)(scene, LIGHT ? 380 : 620, { order: 3.45 }), dust = ENVW(softMotes)(scene, LIGHT ? 90 : 150, { order: 3.05 });
  const flash = glow(scene, [.15, 1.4, 1.0], 3.6), heart = glow(scene, [1.2, 2.3, 2.1], 3.55), shine = glow(scene, [.15, .75, 1.3], 2.85);
  const deckAt = at3d(T.deck.getBoundingClientRect()), sample = { w: to.w, h: to.w * 1.46 };
  const thick = Math.max(.04, (Math.min(24, Math.max(2, Math.round((Number(T.deck.querySelector('.cnt')?.textContent) || 20) * .7)))) / (T.deck.getBoundingClientRect().width / deckAt.w));
  const wide = Math.max(R * .92, sample.w * 1.7);   // オーブから変わる札の幅
  const pile = deckGlow(scene, deckAt, sample.w * 1.02, sample.h * 1.01, thick);
  const backTex = tex(cardBack());
  const faces = T.fields.map(f => tex(f.face)), ball = orb(scene, lifeTex), dots = grains(scene);
  const sprouts = faces.map(map => { const holder = new THREE.Group(), card = makeCard(map, backTex); holder.add(card); holder.visible = false; holder.traverse(o => { if (o.isMesh) o.renderOrder = 3.7; }); scene.add(holder); return { holder, card }; });
  const castCard = cc ? (() => { const holder = new THREE.Group(), card = makeCard(tex(cc.face), backTex); holder.add(card); holder.visible = false; scene.add(holder); return { holder, card }; })() : null;

  /* ---- 選ぶ ---- */
  // T.skipPick＝{card}：対戦で選び終えている時。扇が開いたらすぐ、選んだ札へ進む（選び直す場面・自動の指は無し）。T.onDone(i)＝人が選び終えた時に選んだ番号を返す（候補は全部・同じ名前もまとめない）
  const SKIP = !!T.skipPick, T1 = FAN + 650, SKW = HOLD - T1;
  const tb = t0 => (SKIP ? t0 + SKW * io(seg(t0, T1, T1 + 350)) : t0);
  const sel = { card: -1, at: 0 };
  let cur = 0, added = null, onUi = () => {};
  const now = () => performance.now();
  const choosing = () => cur >= HOLD - 1 && cur <= HOLD + 1 && sel.card < 0;
  const ui = panel(T, i => { if (!choosing()) return; sel.card = i; T.onDone?.(i); sel.at = now(); onUi('pick'); ctx.redraw?.(); });

  let measured = null;
  const layoutFan = () => {
    if (measured && measured.W === innerWidth && measured.Hh === innerHeight) return measured;
    const W = innerWidth, Hh = innerHeight, n = T.fields.length, d = T.deck.getBoundingClientRect();
    let cw = Math.min(104, (W - 24) / (n * 1.07)), ch = cw * 344 / 236, mid = W / 2;
    let y = Math.min(Hh * .765, Math.max(Hh * .70, d.bottom + ch / 2 + 6));
    if (W > 860) { // 横長（卓の横に欄がある並び）：手札が下に大きく出るので、案内（約42px）ごと手札より上に置き、卓の中央に寄せる
      const top = Math.min(Hh, ...[...T.hand.querySelectorAll(':scope > [data-uid]')].map(e => e.getBoundingClientRect().top));
      cw = Math.min(cw, Math.max(48, (top - 100) * 236 / 344)); ch = cw * 344 / 236;
      y = top - 74 - ch / 2;
      const half = n * cw * 1.07 / 2 + 8, b = ctx.board;
      mid = Math.min(W - half, Math.max(half, b.left + b.width / 2));
    }
    measured = { W, Hh, cw, ch, y, mid, deck: { x: Math.min(W - 24, Math.max(24, d.left + d.width / 2)), y: d.top + d.height / 2 }, slots: T.fields.map((_, i) => { const k = i - (n - 1) / 2; return { x: mid + k * cw * 1.07, y: y + k * k * 5, rz: k * 4.5, ry: -k * 7 }; }) };
    if (T.foe) { measured.y = measured.Hh - measured.y; for (const q of measured.slots) { q.y = measured.Hh - q.y; q.rz = -q.rz; } }
    return measured;
  };
  const screenOf = v => { const p = v.clone().project(ctx.camera); return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight }; };

  /* ---- 描く ---- */
  const surface = (th, ph, r = 1) => { // capDir のまわりの角度で、球の面の点
    const e1 = V(1, 0, 0).addScaledVector(capDir, -capDir.x).normalize(), e2 = new THREE.Vector3().crossVectors(capDir, e1);
    return capDir.clone().multiplyScalar(Math.cos(th)).addScaledVector(e1, Math.sin(th) * Math.cos(ph)).addScaledVector(e2, Math.sin(th) * Math.sin(ph)).multiplyScalar(R * r).add(C);
  };
  const seeds = Array.from({ length: LIGHT ? 380 : 620 }, (_, i) => { const y = 1 - 2 * H(i + 1), r = Math.sqrt(1 - y * y), a = H(i + 2) * 6.2832; return { n: V(r * Math.cos(a), y, r * Math.sin(a)), a: H(i + 3), b: H(i + 4), c: H(i + 5) }; });
  const reachAt = t => .24 * ease(seg(t, SEED, SEED + 700)) + .12 * ease(seg(t, SEED + 700, BURST)) + .36 * out(seg(t, BURST, BURST + 460)) + .08 * ease(seg(t, BURST + 400, DECK + 600)) + 2.65 * io(seg(t, FULL0, FULL));   // 選ぶ間は 0.8（まわりに岩肌）。選んだ後は 3.45 まで＝球の全部

  const smooth01 = r => Math.min(1, r * 3);
  const smoothstep_ = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const draw = t0 => {
    if (t0 >= 1300) flushBakes(!!globalThis.__fxQuiet);   // 星が見える前に、裏の絵が描き終わっていなければここで描く
    const t = tb(t0);
    cur = t;
    if (SKIP && sel.card < 0 && t >= HOLD - 1) { sel.card = T.skipPick.card; sel.at = now(); }   // 選び終えている：すぐ選んだ札へ
    const clock = now() / 1000, chosen = sel.card >= 0 ? sel.card : t > HOLD + 1 ? (SKIP ? T.skipPick.card : Math.floor(T.fields.length / 2)) : -1;
    const dim = ease(seg(t0, 0, 650)), done = ease(seg(t, END - 1000, END - 150)), veil = dim * (1 - done); globalThis.__fxAmt = veil;
    const lum = ease(seg(t, ORB, ORB + 340)), shrink = io(seg(t, ORB + 50, ORBED)), swap = ease(seg(t, ORB + 240, ORB + 450));   // 地球→光→縮んでオーブ
    const hush = seg(t, BREAK - 200, BREAK + 100) * (1 - seg(t, SHAPE, FACE + 100)) * .8;
    sky.u.alpha.value = .985 * veil; sky.u.time.value = clock; sky.u.hush.value = hush;

    // 背景：またたく星と、遠くの惑星
    stars.begin();
    for (let i = 0; i < (LIGHT ? 150 : 240); i++) {
      const a = H(i + 301), b = H(i + 302), c = H(i + 303), tw = .55 + .45 * Math.sin(clock * (1.2 + c * 3.4) + a * 40);
      stars.put(bx + (a - .5) * bw * 1.75, by + (b - .5) * bh * 1.5, -.8 + H(i + 304) * .75, (.018 + c * c * .075) * (.8 + .3 * tw), i % 11 === 0 ? [2.0, 1.3, .8] : i % 7 === 0 ? [.8, 1.2, 2.4] : [1.5, 1.65, 1.9], veil * tw * (1 - hush));
    }
    stars.end();
    red.u.alpha.value = veil; red.m.position.set(bx - bw * .35 + Math.sin(clock * .21) * .05, by + bh * .27, .5); red.m.scale.setScalar(R * .14);
    striped.u.alpha.value = veil; striped.m.position.set(bx + bw * .40, by + bh * .13 + Math.cos(clock * .17) * .05, .35); striped.m.scale.setScalar(R * .22);

    // 星：奥から迫り出して現れ、ゆっくり回る
    const born = out(seg(t, BORN, BORN + 1000)), pulse = Math.exp(-(((t - BURST - 190) / 190) ** 2));
    const side = ease(seg(t, DECK, FAN + 500)) * (1 - ease(seg(t, HOLD, HOLD + 650)));   // 札を選ぶ間は、星を少し上へ
    const cx = C.x, cy = C.y + side * bh * .055 + Math.sin(clock * .8) * .025, cz = lerp(-.2, C.z, born);
    const done_ = Math.exp(-(((t - FULL) / 230) ** 2));   // 全部が蘇りきった瞬間
    const size = R * lerp(.12, 1, born) * (1 + pulse * .035 + done_ * .03) * (1 - side * .07) * lerp(1, .64, shrink);
    const showGlobe = t >= BORN && swap < 1;
    const reach = reachAt(t);
    planet.m.visible = showGlobe; planet.m.position.set(cx, cy, cz); planet.m.scale.setScalar(size); planet.m.renderOrder = 2.9;
    planet.u.spin.value = clock * .085 + t * .00012; planet.u.reach.value = reach; planet.u.lum.value = lum; planet.u.time.value = clock; planet.u.flare.value = pulse + done_ * .8;
    const a0 = born * (1 - ease(seg(t, ORB, ORB + 300)));
    const whole = smoothstep_(.9, 3, reach);
    for (const [s, k, grow] of [[air, .8 - whole * .34, 1], [dome, .6 - whole * .45, 1], [band, .52, 1], [band2, .26, 1]]) {
      s.m.visible = showGlobe && a0 > .01; s.m.position.set(cx, cy, cz); s.m.scale.setScalar(size * grow);
      s.u.alpha.value = a0 * k * (1 + pulse * .12); s.u.reach.value = reach; s.u.time.value = clock;
    }
    // オーロラ：蘇る縁から立ちのぼる。選ぶ間は少し低く、ほどける時は高く昇って消える
    const rise = (ease(seg(t, SEED + 500, BURST)) * .4 + ease(seg(t, BURST, BURST + 900)) * .6) * (1 - smoothstep_(1.5, 2.35, reach));   // 縁が裏側へ回ったら消える
    veils.forEach((v, i) => {
      v.m.visible = t > SEED && t < FULL;
      v.u.center.value.set(cx, cy, cz); v.u.radius.value = size; v.u.reach.value = reach; v.u.time.value = clock + i * 3.7;
      v.u.tall.value = (i ? .8 : 1.25) * rise * (1 - side * .3) * (1 + pulse * .25);
      v.u.alpha.value = (i ? .85 : 1.15) * rise * (1 - pulse * .4) * (1 - side * .25);
    });
    shine.set(cx, cy, cz - R * .5, size * 2.1, (.17 + done_ * .2) * born * (reach > .1 ? 1 : .35) * (1 - lum));

    // 緑と青が一気に広がる光
    const top = surface(0, 0, 1.05); top.x += cx - C.x; top.y += cy - C.y; top.z += cz - C.z;
    flash.set(top.x, top.y, top.z, R * (.45 + 1.5 * out(seg(t, BURST, BURST + 520))), pulse * .16 * (t >= BURST ? 1 : seg(t, BURST - 90, BURST)));
    const seedGlow = ease(seg(t, SEED - 250, SEED)) * (1 - ease(seg(t, SEED + 200, SEED + 800)));

    // 光の粒
    motes.begin();
    // 広がる瞬間：蘇った面から吹き上がる
    const burstAge = (t - BURST) / 1100;
    if (burstAge > 0 && burstAge < 1) for (let i = 0; i < (LIGHT ? 150 : 240); i++) {
      const s = seeds[i], th = .35 + s.a * .8, ph = s.b * 6.2832, k = out(burstAge) * (.5 + s.c);
      const p = surface(th * (1 + k * .22), ph + k * .5, 1.02 + k * .55);
      motes.put(p.x, p.y + side * bh * .055, p.z + k * .35, .03 + s.c * .055, i % 3 === 0 ? [1.9, 2.4, 2.1] : i % 3 === 1 ? [.3, 2.2, .9] : [.2, 1.3, 2.4], (1 - burstAge) * .8);
    }
    // 蘇りの前線に、芽吹きの粒
    if (t > SEED && t < FULL) for (let i = 0; i < 110; i++) {
      const s = seeds[(i * 5) % seeds.length], age = (clock * (.45 + s.c * .5) + s.a) % 1;
      const p = surface(reach + (s.b - .5) * .12, s.a * 6.2832 + clock * .12, 1.03 + age * .22);
      motes.put(p.x + (cx - C.x), p.y + (cy - C.y), p.z + age * .4 * s.c, .018 + s.b * .035, i % 2 ? [.5, 2.3, 1.2] : [.4, 1.8, 2.3], Math.sin(age * Math.PI) * .75 * smooth01(reach) * (1 - smoothstep_(2.2, 3, reach)));
    }
    // 蘇りきった瞬間：地球のまわりに緑と青のきらめき
    const sparkle = (t - FULL + 100) / 550;
    if (sparkle > 0 && sparkle < 1) for (let i = 0; i < (LIGHT ? 130 : 200); i++) {
      const s = seeds[i + 130], k = 1.04 + out(sparkle) * (.12 + s.c * .45);
      motes.put(cx + s.n.x * R * k, cy + s.n.y * R * k, cz + s.n.z * R * k, .02 + s.a * .05, i % 3 === 0 ? [1.8, 2.4, 2.0] : i % 3 === 1 ? [.3, 2.2, .9] : [.25, 1.4, 2.5], Math.sin(sparkle * Math.PI) * .9);
    }
    // 地球が光になる間：まわりの光が渦を巻いてオーブへ集まる
    if (t > ORB - 100 && t < BREAK) for (let i = 0; i < (LIGHT ? 240 : 380); i++) {
      const s = seeds[i], age = seg(t, ORB - 80 + s.a * 330, ORB - 80 + s.a * 330 + 380);
      if (age <= 0 || age >= 1) continue;
      const turn = (1 - age) * (2.2 + s.b), c = Math.cos(turn), sn = Math.sin(turn), x = s.n.x * c - s.n.y * sn, y = s.n.x * sn + s.n.y * c, rr = R * lerp(1.45 + s.c * .6, .45, io(age));
      motes.put(cx + x * rr, cy + y * rr, cz + s.n.z * rr, (.025 + s.c * .05) * (1 - age * .45), i % 3 === 0 ? [1.6, 2.4, 2.2] : i % 3 === 1 ? [.2, 2.1, 1.1] : [.2, 1.4, 2.5], Math.sin(age * Math.PI) * .9);
    }
    // 山札の青い光の粒
    const deckOn = ease(seg(t, DECK, DECK + 450)) * (1 - ease(seg(t, FULL0 + 300, FULL0 + 900)));
    if (deckOn > .01) for (let i = 0; i < 46; i++) {
      const s = seeds[i + 40], age = (clock * (.5 + s.c * .6) + s.a) % 1, edge = i % 4;
      const ex = edge < 2 ? (s.b - .5) * sample.w : (edge === 2 ? -.55 : .55) * sample.w, ey = edge < 2 ? (edge ? .54 : -.54) * sample.h : (s.b - .5) * sample.h;
      motes.put(deckAt.x + ex, deckAt.y + ey, thick * s.a + age * .75, .02 + s.c * .03, [.25, 1.3, 2.6], deckOn * Math.sin(age * Math.PI));
    }
    motes.end();
    dust.begin();
    if (born > .05 && lum < .95) for (let i = 0; i < (LIGHT ? 90 : 150); i++) { // 星のまわりを回る岩くず（蘇るにつれて光の粒に変わる）
      const s = seeds[(i * 3 + 7) % seeds.length], a = s.a * 6.2832 + clock * (.12 + s.c * .14), rr = R * (1.28 + s.b * .5), alive = reach > .5 + s.c * .5;
      dust.put(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * .55 + (s.c - .5) * R * .9, cz + Math.sin(a) * rr * .45, .016 + s.b * s.b * .06, alive ? [.4, 1.8, 1.6] : [.35, .24, .17], born * (1 - lum) * (alive ? .75 : .95));
    }
    dust.end();

    // 山札の側面
    pile.u.alpha.value = deckOn * (.72 + .28 * Math.sin(clock * 5.2)); pile.u.time.value = clock; pile.group.visible = deckOn > .01;

    // 並ぶ札
    const showing = t >= FAN && t < ARRIVE + 250;
    ui.box.style.display = showing ? '' : 'none';
    if (showing) {
      const L = layoutFan(), since = sel.card >= 0 ? (now() - sel.at) / 1000 : 9;
      const waiting = t >= HOLD - 1 && t <= HOLD + 1 && sel.card < 0;
      cardDiamonds(ui.cards, waiting);   // 選べる札の上にダイヤ（札の子。札と一緒に傾く）
      ui.cards.forEach((b, i) => {
        const st = Math.min(120, 380 / Math.max(1, ui.cards.length - 1)), s = L.slots[i], p = ease(seg(t, FAN + i * st, FAN + i * st + 650));   // 候補が多くても、選ぶ待ちの時刻（HOLD）までに全部並び終える
        let x = lerp(L.deck.x, s.x, p), y = lerp(L.deck.y, s.y, p) - Math.sin(p * Math.PI) * 60 + Math.sin(clock * 1.7 + i * 1.4) * 3 * p, rz = s.rz * p, ry = s.ry * p - 110 * (1 - p), sc = lerp(.25, 1, p), a = Math.min(1, p * 3);
        if (chosen >= 0) {
          const k = SKIP ? ease(seg(t, HOLD - 1, HOLD + 350)) : t <= HOLD + 1 ? ease(since / .45) : 1;
          if (i === chosen) { // 選んだ札は、その場で少し浮いて光り、消える
            const go = seg(t, HOLD + 60, HOLD + 380);
            y -= 16 * k; sc *= 1 + .08 * k + .07 * go; rz = lerp(rz, 0, k); ry = lerp(ry, 0, k); a *= 1 - ease(go);
            b.style.filter = go > 0 ? `brightness(${1 + go * 2.2}) saturate(${1 - go * .6})` : '';
          } else { x = lerp(x, L.deck.x, k); y = lerp(y, L.deck.y, k); sc = lerp(sc, .2, k); ry = lerp(ry, -100, k); a = 1 - seg(k, .5, 1); }
        }
        b.style.pointerEvents = waiting ? 'auto' : 'none';
        if (chosen !== i) b.style.filter = '';
        ui.set(b, L.cw, L.ch, x, y, rz, ry, sc, a);
      });
      ui.say.style.top = (L.y + L.ch / 2 + 18) + 'px'; ui.say.style.transform = `translateX(${L.mid - L.W / 2}px)`; ui.say.style.opacity = waiting ? ease(seg(t, HOLD - 500, HOLD)) : 0;
    }

    // 光のオーブ → 粒に散る → 集まって札の形 → 手札へ
    sprouts.forEach(s => { s.holder.visible = false; });
    ui.fly.style.visibility = 'hidden';
    heart.set(top.x, top.y, top.z, R * .35, seedGlow * .85);
    ball.mesh.visible = false; dots.show(false);
    if (chosen >= 0 && t >= HOLD) {
      const s = sprouts[chosen], lift = io(seg(t, BREAK, GATHER + 350)), tall = CW * 344 / 236;
      const centre = V(cx, cy, cz), pos = V(cx, cy - R * .3, cz + R * .62 + Math.sin(clock * 2.1) * .03 * seg(t, SHAPE, FACE));
      const orbR = R * lerp(.65, .56, ease(seg(t, ORB + 400, BREAK))) * (1 + Math.sin(clock * 7) * .025) * (1 - .12 * ease(seg(t, ORBED, BREAK)));   // 散る直前に、いったん縮む
      if (swap > 0 && t < BREAK + 130) {
        ball.mesh.visible = true; ball.mesh.position.copy(centre); ball.u.alpha.value = swap * (1 - seg(t, BREAK, BREAK + 130)); ball.u.time.value = clock; ball.u.r.value = orbR;
      }
      if (t >= BREAK && t < FACE + 200) {
        const d = dots.u;
        dots.show(true);
        d.time.value = clock; d.orbPos.value.copy(centre); d.orbR.value = orbR; d.cardPos.value.copy(centre).lerp(pos, lift);
        d.flip.value = T.foe ? -1 : 1; d.W.value = wide; d.spread.value.set(R * 1.85, R * 2.15, R * .95);
        d.burst.value = seg(t, BREAK, GATHER + 100); d.gather.value = seg(t, GATHER, SHAPE);
        d.alpha.value = seg(t, BREAK, BREAK + 80) * (1 - ease(seg(t, SHAPE, FACE + 200)));
      }
      const solid = ease(seg(t, SHAPE - 130, FACE + 60));   // 粒が集まりきるのに合わせて、光の中から絵柄が現れる
      s.holder.visible = solid > 0 && t < LEAVE;
      s.holder.position.set(pos.x, pos.y, pos.z + wide * .03);
      s.holder.rotation.set(Math.PI / 4, 0, T.foe ? Math.PI : 0, 'ZXY'); /* 相手が使った時は部品ごと半回転しているので、札はこちらへ向け直す */ s.card.rotation.y = 0; s.card.scale.setScalar(wide / CW); s.card.opacity(solid);
      // オーブを包むやわらかい光。砕ける瞬間にふくらみ、札が集まる時にもう一度ともる
      const crack = Math.exp(-(((t - BREAK - 60) / 130) ** 2)), meet = Math.exp(-(((t - SHAPE) / 200) ** 2)), at = t < GATHER ? centre : pos;
      heart.set(at.x, at.y, at.z, R * (1.05 + .05 * Math.sin(clock * 9) + crack * .9), t < GATHER ? swap * (1 - seg(t, BREAK + 100, BREAK + 500)) * .26 + crack * .3 : meet * .22);
      // 手札へ：画面の札に持ち替えて、手札の場所へ降りる
      if (t >= LEAVE) {
        if (!added) added = T.add(chosen);
        const go = ease(seg(t, LEAVE, ARRIVE)), parentM = s.holder.parent;
        parentM.updateMatrixWorld();
        const from = screenOf(parentM.localToWorld(s.holder.position.clone())), edge = screenOf(parentM.localToWorld(s.holder.position.clone().add(V(wide / 2, 0, 0))));
        const w0 = Math.max(30, Math.abs(edge.x - from.x) * 2), r = added.getBoundingClientRect(), x1 = r.left + r.width / 2, y1 = r.top + r.height / 2;
        const x = lerp(from.x, x1, go), y = lerp(from.y, y1, go) - Math.sin(go * Math.PI) * 50, w = lerp(w0, added.offsetWidth || r.width, go);
        if (ui.fly.dataset.i !== String(chosen)) { ui.fly.dataset.i = String(chosen); ui.fly.textContent = ''; ui.fly.append(ui.cards[chosen].firstChild.cloneNode()); }
        const land = seg(t, ARRIVE, ARRIVE + 220);
        added.style.visibility = land > 0 ? '' : 'hidden';
        ui.set(ui.fly, w, w * tall / CW, x, y, 0, 0, 1, t < ARRIVE + 220 ? 1 - land : 0);
      }
    }
    if (t < LEAVE && added) { T.remove(); added = null; }

    // テラ・フォーミングの札は、役目を終えて墓地へ
    if (castCard) {
      const go = STAY() ? 0 : ease(seg(t, CAST, CAST + 900)), g = cc.gy;
      castCard.holder.visible = t >= 0 && (STAY() || t < CAST + 910);
      castCard.holder.position.set(lerp(to.x, g.x, go), lerp(to.y, g.y, go), .09 + Math.sin(go * Math.PI) * 1.2);
      castCard.card.scale.setScalar(lerp(to.w, g.w, go) / CW); castCard.card.opacity(1);
    }
    T.counts(t >= ARRIVE, !STAY() && t >= CAST + 900);   // 山札と手札の数は、札が手札に加わった時に変える

    const shake = Math.exp(-(((t - BURST - 120) / 170) ** 2)) * .8 + Math.exp(-(((t - FULL - 60) / 180) ** 2)) * .4 + Math.exp(-(((t - BREAK - 90) / 150) ** 2)) * .45;
    st.render(shake);
  };
  st.render(0);
  return {
    end: END - (SKIP ? SKW : 0), hold: SKIP ? 0 : HOLD, layout: (W, H_, buf) => st.layout(W, H_, buf), draw,
    low: [sky.m, stars.mesh, red.m, striped.m],
    light: t0 => { const t = tb(t0), dim = io(seg(t0, 0, 700)), back = io(seg(t, END - 1100, END - 200)), pop = Math.max(Math.exp(-(((t - BURST - 200) / 300) ** 2)), Math.exp(-(((t - FULL) / 320) ** 2)), .7 * Math.exp(-(((t - BREAK - 100) / 350) ** 2)), .6 * Math.exp(-(((t - SHAPE) / 300) ** 2))); return 1 - dim * (.66 - .24 * pop) * (1 - back); },
    chosen: () => sel.card >= 0,
    times: { BORN, SEED, BURST, SPREAD, DECK, FAN, HOLD, FULL, ORB, ORBED, BREAK, GATHER, SHAPE, FACE, LEAVE, ARRIVE, CAST, END },
    listen(f) { onUi = f; },
    reset() { sel.card = -1; if (added) { T.remove(); added = null; } T.counts(false, false); ui.fly.dataset.i = ''; },
    close() { ui.box.style.display = 'none'; },
    warm: [300, 1400, 2400, 2900, 3600, HOLD, FULL, ORB + 650, BREAK + 400, SHAPE - 300, FACE + 100],
    cues: [], breaks: [], arrive: [],
  };
}
