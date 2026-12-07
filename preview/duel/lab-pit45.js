// 奈落の落とし穴（段階①アニメーション、効果音は次の段階）。傾く卓の見本 lab-45.html?card=pit（相手のモンスター1体を除外）で使う。
// 流れ：伏せ札がめくれて発動 → 画面が青と紺に暗くなる → 相手のモンスターのマスに、盤の面に寝た赤黒い穴が割れて開く（縁は不規則な割れ目、中は暗い赤黒く深い）
//      → 盤の面を漂う青紺のもやが、盤に沿って滑って穴へ吸い込まれる → モンスターが縁から傾いて穴へ落ち、見えなくなる（除外）→ 穴が閉じ、発動した罠は自分の墓地へ
// 6素材：メイン背景＝暗く重い青紺と赤黒の空間／背景エフェクト＝盤の面を漂う青紺のもやが穴へ吸い込まれる／メインオブジェクト＝盤に寝た赤黒い穴（立ち上がらない）
//      ／その横＝穴の縁の赤黒い光と割れ目・底からの光（盤の面に乗せる）／サブ＝穴に落ちていく相手のモンスター／メインエフェクト＝落ちて消え（除外）穴が閉じる演出
import { THREE, LIGHT } from './lab-3d.js';
import { seg, io, out, lerp } from './lab-common.js';
import { begin, stage, tex, makeCard, CW, CH, cardBack, at3d, V } from './lab-momo.js?v=20261205230933';
import { softMotes } from './lab-soft.js?v=20261205230933';

const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };
const BLUE = [.25, .55, 1.15], NAVY = [.1, .2, .75], RED = [.95, .1, .08], DARKRED = [.5, .03, .05];
const NOISE = `float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }`;

// 時刻（ms）。0＝発動モーションの後
const DARK = 150, CRACK = 500, OPEN = 2000, WISP = 2300, SHAKE = 3100, PULL = 3500, VANISH = 5000, CLOSE = 5400, BACK = 6300, END = 7900;

/** メイン背景：青と紺に暗くなる天。下へ向かうほど暗く沈む */
function sky(scene) {
  const u = { time: { value: 0 }, alpha: { value: 0 }, fill: { value: 0 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(34, 46, LIGHT ? 30 : 56, LIGHT ? 44 : 84), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `varying vec3 c; uniform float time, fill; ${NOISE}
      void main(){ vec2 q = position.xy; float n = n2(q * .35 + vec2(0., time * .2)) * .65 + n2(q * 1. + vec2(time * .3, 3.)) * .35;
        float far = smoothstep(-6., 7., q.y + (n - .5) * 3.);
        vec3 deep = vec3(.002, .004, .035), high = vec3(.012, .04, .18);
        c = mix(deep, high, far * (.55 + n * .5)) * fill * (.3 + .7 * far);
        c += vec3(.04, .004, .008) * (1. - far) * fill; // 下は赤黒い底の気配
        gl_Position = projectionMatrix * modelViewMatrix * vec4(q, -(1. - n) * 1.4 - .3, 1.); }`,
    fragmentShader: 'varying vec3 c; uniform float alpha; void main(){ gl_FragColor = vec4(c, alpha); }' }));
  m.renderOrder = -3; m.frustumCulled = false; scene.add(m);
  return { m, u };
}

/** 盤の面に寝た穴：地面（盤の面）にヒビが段階的に入り、中央が裂けて次元の穴が開く。縁は不規則な割れ目、中は暗い赤黒く深い。縁は赤黒い光で縁取る（1枚の平面。盤の外には出さない） */
function pit(scene, S, cx, cy, board) {
  const u = { time: { value: 0 }, open: { value: 0 }, cr: { value: 0 }, arm: { value: Array.from({ length: 13 }, () => new THREE.Vector4()) }, grow: { value: new Array(13).fill(0) }, wid: { value: .07 }, bb: { value: new THREE.Vector4(board.x, board.y, board.w * .48, board.h * .44) } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: true,
    vertexShader: 'varying vec2 p, wp; void main(){ p = position.xy * 2.; wp = (modelMatrix * vec4(position, 1.)).xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 p, wp; uniform float time, open, cr, wid; uniform vec4 bb; uniform vec4 arm[13]; uniform float grow[13]; ${NOISE}
      void main(){
        if ((open < .01 && cr < .02) || abs(wp.x - bb.x) > bb.z || abs(wp.y - bb.y) > bb.w) discard;
        float Lp = length(p);
        vec2 q = vec2(p.x * mix(3.4, 1., pow(open, .6)), p.y); // 開き始めは細い裂け目、広がって穴になる
        float a = atan(q.y, q.x), L = length(q);
        float edge = (.5 + .12 * sin(a * 3. + 1.3) + .08 * sin(a * 7. + .4) + .045 * sin(a * 13. + 2.1) + (n2(vec2(a * 4., 2.)) - .5) * .16 + (n2(vec2(a * 17., 7.)) - .5) * .05) * open * .78;
        float d = L - edge;
        float sw = n2(p * 3. + vec2(time * .35, -time * .25));
        vec3 col = vec3(0.); float al = 0.;
        if (open > .01 && d < 0.) { // 穴の中：縁は血のような赤黒、奥はほぼ黒、底からかすかな赤い光
          float dv = clamp(-d / max(edge, .05), 0., 1.);
          col = mix(vec3(.13, .005, .01), vec3(.004, 0., .002), smoothstep(0., .4, dv)) + vec3(.2, .008, .016) * pow(dv, 2.4) * (.3 + .6 * sw) * (.85 + .15 * sin(time * 3.));
          al = 1.;
          float inl = 1. - smoothstep(0., .035, -d); col = mix(col, vec3(.8, .035, .045), inl * (.5 + .5 * n2(vec2(a * 9., time * 2.))));
        } else {
          float dk = (1. - smoothstep(0., .4, Lp)) * .4 * max(cr, open); col = vec3(.03, 0., .012); al = dk; // 割れ目のまわりを少し暗く
          // 太くて鋭い亀裂：ギザギザの割れ目。中は赤黒く光り、縁に影の壁と盛り上がった縁（段差・厚み）が見える
          float best = 9., bw = 1., bside = 0.;
          for (int k = 0; k < 13; k++) { float g = grow[k]; if (g < .003) continue;
            vec2 dd = vec2(cos(arm[k].x), sin(arm[k].x)), qq = p - arm[k].zw; float t = dot(qq, dd) / arm[k].y, pp = dot(qq, vec2(-dd.y, dd.x)) + (n2(vec2(t * 6., float(k) * 5.3)) - .5) * wid * 2.6;
            if (t < -.02 || t > g) continue;
            float w = wid * pow(1. - clamp(t, 0., 1.), .7) * (.5 + 1.1 * n2(vec2(t * 11., float(k) * 3.7))) + .004 * (1. - t), sd = abs(pp) - w;
            if (sd < best) { best = sd; bw = w; bside = pp; } }
          if (best < .045) {
            if (best < 0.) { float dpt = clamp(-best / bw, 0., 1.); col = mix(vec3(.1, 0., .012), vec3(.9, .04, .06), pow(dpt, 1.4) * .8); al = 1.; }
            else if (best < .012) { col = vec3(.02, 0., .006); al = .95; }
            else { float lip = 1. - smoothstep(.012, .045, best); col = bside > 0. ? vec3(.55, .09, .11) : vec3(.02, 0., .008); al = max(al, lip * (bside > 0. ? .8 : .6)); }
          }
          if (open > .01) { float rim = (1. - smoothstep(0., .075, d)) * (.65 + .5 * n2(vec2(a * 10., time * 2.))); // 縁の赤黒い光
            col = mix(col, vec3(.95, .04, .05), min(1., rim)); al = max(al, min(1., rim * 1.1)); }
        }
        if (al < .02) discard;
        gl_FragColor = vec4(min(col, vec3(1.)), al); }` }));
  mesh.position.set(cx, cy, .015); mesh.scale.set(S * 2, S * 2, 1); mesh.renderOrder = -1.8; mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh);
  return { mesh, u };
}

/** 立体の小さな塊（雲・トゲ・カケラ）をまとめて描く。多面体にやわらかい陰影と縁の光をつける（盤の面に乗せる） */
function solids(scene, geo, n, o) {
  const u = { alpha: { value: o.alpha }, rim: { value: new THREE.Vector3(...o.rim) }, rimK: { value: o.rimK }, lump: { value: o.lump || 0 } };
  const mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: o.alpha < 1, depthWrite: o.alpha >= 1, side: o.double ? THREE.DoubleSide : THREE.FrontSide,
    vertexShader: 'varying vec3 n, vc; uniform float lump; void main(){ vec3 pos = position * (1. + lump * sin(position.x * 5. + position.y * 4.) * sin(position.z * 6. + position.x * 3.)); vec4 mv = modelViewMatrix * instanceMatrix * vec4(pos, 1.); n = normalize(normalMatrix * mat3(instanceMatrix) * normal); vc = instanceColor; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 n, vc; uniform vec3 rim; uniform float alpha, rimK; void main(){ vec3 N = normalize(n); if (!gl_FrontFacing) N = -N; float dif = .3 + .7 * max(dot(N, normalize(vec3(.35, .55, .75))), 0.); float r = pow(1. - abs(N.z), 2.2); gl_FragColor = vec4(vc * dif + rim * r * rimK, alpha); }' }), n);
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
  const board = at3d(ctx.board) || { x: 0, y: 0, w: 5.6, h: 8 };
  const tg = (ctx.targets || [])[0];
  const back = tex(cardBack());
  const lows = [];
  const bg = sky(scene); lows.push(bg.m);
  const foeAt = tg ? tg.at : { x: board.x, y: board.y + 1.6, w: .8, h: 1.1 };
  const to = ctx.cast ? ctx.cast.to : { x: board.x, y: board.y - 1.3, w: .8 }, gyMine = ctx.cast ? ctx.cast.gy : to;
  // 穴の中心＝相手モンスターのカード中心（foeAt）。大きさはマス1つ分ほど（カード約1.1倍）
  const U = Math.max(foeAt.w, foeAt.h || foeAt.w * 1.4), S = Math.min(U * 3.3, board.w * .6); // 穴と亀裂はマス3〜4つ分（カード約2〜2.5倍）、盤の枠の内側
  const hole = pit(scene, S, foeAt.x, foeAt.y, board); lows.push(hole.mesh);
  const NK = LIGHT ? 10 : 16, NS = LIGHT ? 24 : 40, NT = LIGHT ? 8 : 12, NA = 7, NBR = 6;
  const geoSpike = new THREE.ConeGeometry(1, 1, 5, 1); geoSpike.translate(0, .5, 0);
  const claws = solids(scene, geoSpike, NK + NT, { alpha: 1, rim: [1, .05, .07], rimK: 1.6, order: -1.6 });
  const shards = solids(scene, new THREE.OctahedronGeometry(1, 0), NS, { alpha: 1, rim: [.9, .1, .12], rimK: .9, order: -1.4 });
  const orbs = softMotes(scene, 30, { order: -1.3 });
  lows.push(claws.mesh, orbs.mesh); // カケラは宙に舞うので、盤の札より上の面に描く
  const make = face => { const holder = new THREE.Group(), card = makeCard(tex(face), back); holder.add(card); scene.add(holder); return { holder, card }; };
  const cast = ctx.cast ? make(ctx.cast.face) : null;
  const foe = tg ? make(tg.face) : null;
  if (foe) foe.holder.traverse(o => o.layers.set(1)); // 穴の中へ沈むので、カードより下の面（レイヤー2側）に描く
  const kc = to.w / CW, kf = Math.min(foeAt.w, foeAt.h || foeAt.w * 1.4) / CW;
  const ban = tg ? (tg.ban || tg.gy) : gyMine;
  const inBoard = (x, y) => Math.abs(x - board.x) < board.w * .47 && Math.abs(y - board.y) < board.h * .43;
  // 亀裂の腕：穴の中心から数本の太い亀裂＋短い枝。盤の枠の内側で止まる
  const armLen = [], armDir = [];
  for (let k = 0; k < NA + NBR; k++) {
    const main = k < NA, kk = main ? k : k - NA; let ang, L, ox = foeAt.x, oy = foeAt.y;
    if (main) { ang = kk / NA * 6.283 + (H(kk + 80) - .5) * .5; L = U * (1.5 + H(kk + 81) * .9); armDir[k] = ang; }
    else { const pk = (kk * 2 + 1) % NA, f = .35 + H(kk + 82) * .2; ang = armDir[pk] + (kk % 2 ? .7 : -.7); L = U * (.9 + H(kk + 83) * .6); ox += Math.cos(armDir[pk]) * armLen[pk] * f; oy += Math.sin(armDir[pk]) * armLen[pk] * f; }
    let ok = 1; for (let q = 1; q <= 10; q++) if (!inBoard(ox + Math.cos(ang) * L * q / 10, oy + Math.sin(ang) * L * q / 10)) { ok = (q - 1) / 10; break; }
    armLen[k] = L * ok; hole.u.arm.value[k].set(ang, Math.max(.01, armLen[k] / S), (ox - foeAt.x) / S, (oy - foeAt.y) / S);
  }
  hole.u.wid.value = U * .1 / S;
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), ax = new THREE.Vector3(), AZ = new THREE.Vector3(0, 0, 1), AX = new THREE.Vector3(1, 0, 0);
  const edgeAt = a => (.5 + .12 * Math.sin(a * 3 + 1.3) + .08 * Math.sin(a * 7 + .4) + .045 * Math.sin(a * 13 + 2.1)) * .78;
  const SHARD = [[.1, .06, .12], [.75, .05, .07], [.08, .2, .7], [.35, .03, .06]];

  const draw0 = t => {
    const time = Math.max(0, t) / 1000;
    const dark = io(seg(t, DARK, 900)) * (1 - io(seg(t, END - 1500, END - 300)));
    bg.u.time.value = time; bg.u.alpha.value = .98 * dark; bg.u.fill.value = io(seg(t, 300, 1400)); bg.m.visible = dark > .002; bg.m.position.set(board.x, board.y, 0);
    const open = io(seg(t, OPEN, OPEN + 1100)) * (1 - io(seg(t, CLOSE, CLOSE + 1100))); // 穴の開き具合
    const cr = io(seg(t, CRACK, OPEN + 300)) * (1 - io(seg(t, CLOSE + 500, CLOSE + 1400))); // ヒビの進み具合（細い筋→太く枝分かれ→中央が裂ける）
    let shake = Math.max(.03 * io(seg(t, CRACK + 300, CRACK + 600)) * (1 - seg(t, CRACK + 600, CRACK + 900)), .05 * io(seg(t, OPEN - 100, OPEN + 200)) * (1 - seg(t, OPEN + 200, OPEN + 700)));

    // メインオブジェクト：盤の面に寝た穴（ヒビ・縁の光・底の光を1枚のシェーダーで）
    hole.mesh.visible = open > .012 || cr > .02 || t > CRACK; hole.u.open.value = open; hole.u.cr.value = cr; hole.u.time.value = time;

    const closeK = 1 - io(seg(t, CLOSE + 400, CLOSE + 1300));
    for (let k = 0; k < NA + NBR; k++) {
      const main = k < NA, kk = main ? k : k - NA, t0 = CRACK + (main ? kk * 110 : 500 + kk * 110), g = io(seg(t, t0, t0 + 520)) * closeK;
      hole.u.grow.value[k] = g; if (g > .05 && g < .95) shake = Math.max(shake, .035 * Math.sin(Math.PI * g));
    }

    // 穴の縁の禍々しい立体の装飾：トゲ状の爪と黒いとげ（穴に合わせて伸びる）
    for (let i = 0; i < NK + NT; i++) {
      const big = i < NK, a = (big ? i / NK : (i - NK + .5) / NT) * 6.283 + (H(i + 40) - .5) * .35, e = edgeAt(a) * S * (big ? 1.02 : 1.08), g = io(seg(open, .25 + (i % 4) * .08, 1));
      const len = U * (big ? .36 + H(i + 41) * .2 : .16 + H(i + 42) * .1) * g, rb = U * (big ? .06 : .035) * g, el = big ? .55 + H(i + 43) * .35 : 1.0 + H(i + 44) * .3;
      qa.setFromAxisAngle(AZ, a - Math.PI / 2); qb.setFromAxisAngle(AX, el); qa.multiply(qb);
      claws.put(i, foeAt.x + Math.cos(a) * e, foeAt.y + Math.sin(a) * e, 0.02, rb, len, rb, qa, big ? [.3, .04, .06] : [.12, .03, .1]);
    }
    claws.end();

    // 砕け散った地面のカケラ：穴の割れ目から、四方八方へ不規則に、ゆっくり回りながら低い空中を漂って遠ざかり、薄れて消える
    for (let i = 0; i < NS; i++) {
      const tb = OPEN - 100 + H(i + 50) * 2300, life = 3200 + H(i + 51) * 1800, age = (t - tb) / life;
      if (age < 0 || age > 1) { shards.put(i, 0, 0, -9, 0, 0, 0, null, SHARD[0]); continue; }
      const a = H(i + 52) * 6.283, va = H(i + 60) * 6.283, e = 1 - Math.pow(1 - age, 2), far = U * (1.2 + H(i + 53) * 2.6) * e;
      const x = foeAt.x + Math.cos(a) * edgeAt(a) * S * .8 + Math.cos(va) * far, y = foeAt.y + Math.sin(a) * edgeAt(a) * S * .8 + Math.sin(va) * far;
      const z = .05 + (.1 + H(i + 54) * .3) * Math.sin(Math.min(1, age * 1.4) * Math.PI * .5) + Math.sin(time * 1.1 + i * 2.1) * .02;
      const sz = inBoard(x, y) ? U * (.05 + H(i + 55) * .06) * io(seg(age, 0, .12)) * (1 - io(seg(age, .6, 1))) : 0;
      ax.set(H(i + 56) - .5, H(i + 57) - .5, H(i + 58) - .5).normalize(); qa.setFromAxisAngle(ax, time * (.3 + H(i + 59) * .7) + i);
      shards.put(i, x, y, z, sz * 1.3, sz, sz * 1.5, qa, SHARD[i % 4]);
    }
    shards.end();

    // サブオブジェクト：相手のモンスター。穴の上で震え、穴の中心で傾いて小さく暗く沈み、見えなくなる（除外）
    orbs.begin();
    if (foe) {
      const trem = io(seg(t, SHAKE, PULL)) * (1 - seg(t, PULL, PULL + 200)) * .03, pull = io(seg(t, PULL, VANISH));
      foe.holder.quaternion.identity();
      foe.holder.position.set(foeAt.x + Math.sin(t / 23) * trem, foeAt.y + Math.cos(t / 29) * trem * .6, .06 + .1 * io(seg(t, OPEN + 600, SHAKE)) * (1 - pull) - .04 * pull);
      foe.card.rotation.set(.7 * Math.pow(pull, .7), .3 * Math.sin(pull * 3.1), .35 * pull);
      foe.card.scale.setScalar(kf * (1 + .06 * io(seg(t, OPEN + 600, SHAKE))) * (1 - .93 * Math.pow(pull, 1.1)));
      foe.card.opacity(t >= 0 && pull < .995 ? 1 - io(seg(pull, .5, .97)) : 0);
      shake = Math.max(shake, .04 * open * (.7 + .3 * Math.sin(t / 90)), .08 * io(seg(t, SHAKE, PULL)) * (1 - seg(t, VANISH, VANISH + 600)) + .05 * io(seg(t, PULL, VANISH)) * (1 - seg(t, VANISH, VANISH + 600)));
      // 除外：消えた所から青と赤黒い光の粒が盤の面を滑って、除外ゾーンへ向かう
      for (let n = 0; n < 30; n++) {
        const tb = VANISH - 300 + H(n + 70) * 600, age = (t - tb) / 1300; if (age < 0 || age > 1) continue;
        const a = H(n + 71) * 6.283, rr = S * .3 * H(n + 72) * (1 - age * .5), g = n % 3 === 0 ? io(seg(t, tb + 500, tb + 1300)) : 0;
        const x = lerp(foeAt.x + Math.cos(a) * rr, ban.x, g), y = lerp(foeAt.y + Math.sin(a) * rr, ban.y, g), z = .1 + age * .5 * (1 - g) + g * .25;
        orbs.put(x, y, z, .05 + H(n + 74) * .06, n % 3 === 0 ? RED : n % 3 === 1 ? BLUE : NAVY, Math.sin(Math.min(1, age * 1.1) * Math.PI) ** .6 * .9);
      }
    }
    orbs.end();

    // 発動した罠：置いた場所で少し浮かんで見守り、穴が閉じたあとに自分の墓地へ弧を描いて入る
    if (cast) {
      const up = io(seg(t, 200, 1100)), outK = io(seg(t, BACK, END - 120)), hop = Math.sin(outK * Math.PI) * 1.1;
      cast.holder.quaternion.identity();
      cast.holder.position.set(lerp(to.x, gyMine.x, outK), lerp(to.y, gyMine.y, outK), .09 + .35 * up * (1 - outK) + Math.sin(t / 520) * .06 * up * (1 - outK) + hop);
      cast.card.rotation.set(0, 0, 0); cast.card.scale.setScalar(lerp(kc, gyMine.w / CW, outK));
      cast.card.opacity(t >= 0 ? 1 : 0);
    }
    st.render(shake);
  };
  const draw = t => { try { draw0(t); } catch (e) { console.error('PIT ' + e.stack); try { parent.document.title = 'PITERR ' + e.message; } catch (e2) {} } };

  const layout = (W_, H_, buf) => st.layout(W_, H_, buf);
  return {
    end: END, layout, draw, low: lows,
    arrive: (ctx.targets || []).map(() => null),
    light: t => 1 - .7 * io(seg(t, DARK, 900)) * (1 - io(seg(t, END - 1500, END - 300))),
    cues: { crack: CRACK / 1000, open: OPEN / 1000, pull: PULL / 1000, vanish: VANISH / 1000, close: CLOSE / 1000, back: BACK / 1000, end: END / 1000 },
    warm: [300, 1000, 2000, 2800, 3500, 4300, 5000, 6000, 7000],
  };
}
