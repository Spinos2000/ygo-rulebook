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
const DARK = 150, OPEN = 800, WISP = 1300, SHAKE = 2300, PULL = 2800, VANISH = 4300, CLOSE = 4700, BACK = 5600, END = 7200;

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

/** 盤の面に寝た穴：縁は不規則な割れ目、中は暗い赤黒く深い。縁を赤黒い光で縁取り、まわりに割れ目が走る（1枚の平面に描く。盤の外には出さない） */
function pit(scene, S, cx, cy, board) {
  const u = { time: { value: 0 }, open: { value: 0 }, bb: { value: new THREE.Vector4(board.x, board.y, board.w * .48, board.h * .44) } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: true,
    vertexShader: 'varying vec2 p, wp; void main(){ p = position.xy * 2.; wp = (modelMatrix * vec4(position, 1.)).xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 p, wp; uniform float time, open; uniform vec4 bb; ${NOISE}
      void main(){
        if (open < .01 || abs(wp.x - bb.x) > bb.z || abs(wp.y - bb.y) > bb.w) discard;
        float a = atan(p.y, p.x), L = length(p);
        float edge = (.5 + .12 * sin(a * 3. + 1.3) + .08 * sin(a * 7. + .4) + .045 * sin(a * 13. + 2.1) + (n2(vec2(a * 4., 2.)) - .5) * .16 + (n2(vec2(a * 17., 7.)) - .5) * .05) * open; // 縁を大きく不規則にゆがめる
        float d = L - edge;
        float sw = n2(p * 3. + vec2(time * .35, -time * .25));
        vec3 col = vec3(0.); float al = 0.;
        if (d < 0.) { // 穴の中：縁は血のような赤黒、奥は黒、底からかすかな禍々しい赤い光
          float dv = clamp(-d / max(edge, .05), 0., 1.);
          col = mix(vec3(.2, .008, .014), vec3(.008, 0., .004), smoothstep(0., .45, dv)) + vec3(.4, .015, .03) * pow(dv, 2.2) * (.35 + .8 * sw) * (.85 + .15 * sin(time * 3.));
          col += vec3(.012, .02, .09) * smoothstep(.15, .5, dv) * (1. - smoothstep(.5, .9, dv)) * sw; // 中ほどに青紺の気配
          al = 1.;
          float inl = 1. - smoothstep(0., .035, -d); col = mix(col, vec3(.85, .04, .05), inl * (.5 + .5 * n2(vec2(a * 9., time * 2.))));
        } else {
          float dk = (1. - smoothstep(0., .3, d)) * .5 * open; col = vec3(.03, 0., .012); al = dk; // 縁のまわりを少し暗く（明るい縁を際立たせる）
          float cr = 1. - abs(n2(p * 6. + 3.) * 2. - 1.), cr2 = 1. - abs(n2(p * 11. + 9.) * 2. - 1.);
          float thin = max(smoothstep(.925, .985, cr), smoothstep(.95, .99, cr2) * .7), halo = smoothstep(.8, .93, cr) * .5;
          float mk = 1. - smoothstep(.03, .08 + .34 * open, d);
          col = mix(col, vec3(.45, .015, .03), halo * mk); al = max(al, halo * mk * .6);
          col = mix(col, vec3(1., .05, .06) * (.7 + .5 * sin(time * 3. + L * 9.)), thin * mk); al = max(al, thin * mk);
          float rim = (1. - smoothstep(0., .075, d)) * (.65 + .5 * n2(vec2(a * 10., time * 2.))); // 縁の赤黒い光
          col = mix(col, vec3(.95, .04, .05), min(1., rim)); al = max(al, min(1., rim * 1.1));
        }
        if (al < .02) discard;
        gl_FragColor = vec4(min(col, vec3(1.)), al); }` }));
  mesh.position.set(cx, cy, .015); mesh.scale.set(S * 2, S * 2, 1); mesh.renderOrder = -1.8; mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh);
  return { mesh, u };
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
  // 穴の大きさ：相手モンスターのマス（カード）より大きめ。盤の幅の中に収める。座標は神の宣告の光と同じ foeAt（盤面座標）
  const U = Math.max(foeAt.w, foeAt.h || foeAt.w * 1.4), R = Math.min(U * .62, board.w * .12), S = Math.min(U * 1.12, board.w * .22); // 穴はマス1つ分ほど（カード約1.2倍）。割れ目も穴のすぐまわりだけ
  const hole = pit(scene, S, foeAt.x, foeAt.y, board); lows.push(hole.mesh);
  const NM = LIGHT ? 80 : 130;
  const mist = softMotes(scene, NM, { order: -1.5 }), orbs = softMotes(scene, 30, { order: -1.3 });
  lows.push(mist.mesh, orbs.mesh);
  const make = face => { const holder = new THREE.Group(), card = makeCard(tex(face), back); holder.add(card); scene.add(holder); return { holder, card }; };
  const cast = ctx.cast ? make(ctx.cast.face) : null;
  const foe = tg ? make(tg.face) : null;
  if (foe) foe.holder.traverse(o => o.layers.set(1)); // 穴の中へ沈むので、カードより下の面（レイヤー2側）に描く
  const kc = to.w / CW, kf = Math.min(foeAt.w, foeAt.h || foeAt.w * 1.4) / CW;
  const ban = tg ? (tg.ban || tg.gy) : gyMine;
  const inBoard = (x, y) => Math.abs(x - board.x) < board.w * .47 && Math.abs(y - board.y) < board.h * .43;

  const draw = t => { try { draw0(t); } catch (e) { console.error('PIT ' + e.stack); } };
  const draw0 = t => {
    const time = Math.max(0, t) / 1000;
    const dark = io(seg(t, DARK, 900)) * (1 - io(seg(t, END - 1500, END - 300)));
    bg.u.time.value = time; bg.u.alpha.value = .98 * dark; bg.u.fill.value = io(seg(t, 300, 1400)); bg.m.visible = dark > .002; bg.m.position.set(board.x, board.y, 0);
    const open = io(seg(t, OPEN, OPEN + 1500)) * (1 - io(seg(t, CLOSE, CLOSE + 1100))); // 穴の開き具合
    let shake = 0;

    // メインオブジェクト：盤の面に寝た穴（縁の割れ目・光、底からの光まで1枚のシェーダー）
    hole.mesh.visible = open > .012; hole.u.open.value = open; hole.u.time.value = time;

    // 背景エフェクト：盤の面に最初から漂う青紺のもや（低く平たい塊）。穴が開くと盤に沿って滑って穴へ集まり、縁で暗い赤黒に変わって消える
    mist.begin();
    const suck = io(seg(t, WISP, WISP + 1200)) * (1 - io(seg(t, CLOSE, CLOSE + 900))), amb = (.55 + .45 * dark) * (1 - io(seg(t, END - 1200, END - 200)));
    for (let i = 0; i < NM; i++) {
      const sp = .08 + H(i + 3) * .07, p = (H(i + 1) + Math.max(0, time - WISP / 1000) * sp) % 1, pe = p * suck;
      const hx = board.x + (H(i + 11) - .5) * board.w * .9 + Math.sin(time * .35 + i) * U * .25, hy = board.y + (H(i + 12) - .5) * board.h * .74 + Math.cos(time * .3 + i * 1.3) * U * .2;
      const k = Math.pow(1 - pe, 1.8), x = foeAt.x + (hx - foeAt.x) * k, y = foeAt.y + (hy - foeAt.y) * k, r = Math.hypot(hx - foeAt.x, hy - foeAt.y) * k;
      if (!inBoard(x, y)) continue;
      const near = io(seg(r, U * .35, U * .95)), env = lerp(1, Math.sin(Math.PI * p) ** .6, suck); // 穴に入るところで薄れて消える
      mist.put(x, y, .05 + H(i + 5) * .06, U * (.55 + H(i + 6) * .75) * (1 - pe * .4), r < U * 1.2 && suck > .2 ? DARKRED : i % 3 ? BLUE : NAVY, amb * env * near * .16 * (.75 + .25 * Math.sin(time * 1.7 + i * 1.7)));
    }
    mist.end();

    // サブオブジェクト：相手のモンスター。穴の上で震え、縁から傾いて落ち、穴の中で見えなくなる（除外）
    orbs.begin();
    if (foe) {
      const trem = io(seg(t, SHAKE, PULL)) * (1 - seg(t, PULL, PULL + 200)) * .03, pull = io(seg(t, PULL, VANISH));
      foe.holder.quaternion.identity();
      // 穴の中心（マスの中心）へ寄り、縁から傾いて、小さく暗く沈んで見えなくなる。立ったまま・穴の外に残らない
      foe.holder.position.set(foeAt.x + Math.sin(t / 23) * trem, foeAt.y + Math.cos(t / 29) * trem * .6, .06 + .1 * io(seg(t, OPEN + 600, SHAKE)) * (1 - pull) - .04 * pull);
      foe.card.rotation.set(.7 * Math.pow(pull, .7), .3 * Math.sin(pull * 3.1), .35 * pull);
      foe.card.scale.setScalar(kf * (1 + .06 * io(seg(t, OPEN + 600, SHAKE))) * (1 - .93 * Math.pow(pull, 1.1)));
      foe.card.opacity(t >= 0 && pull < .995 ? 1 - io(seg(pull, .5, .97)) : 0);
      shake = Math.max(shake, .04 * open * (.7 + .3 * Math.sin(t / 90)), .08 * io(seg(t, SHAKE, PULL)) * (1 - seg(t, VANISH, VANISH + 600)) + .05 * io(seg(t, PULL, VANISH)) * (1 - seg(t, VANISH, VANISH + 600)));
      // 除外：消えた所から青と赤黒い光の粒が盤の面を滑って、除外ゾーンへ向かう
      for (let n = 0; n < 30; n++) {
        const tb = VANISH - 300 + H(n + 70) * 600, age = (t - tb) / 1300; if (age < 0 || age > 1) continue;
        const a = H(n + 71) * 6.283, rr = R * .5 * H(n + 72) * (1 - age * .5), g = n % 3 === 0 ? io(seg(t, tb + 500, tb + 1300)) : 0;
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

  const layout = (W_, H_, buf) => st.layout(W_, H_, buf);
  return {
    end: END, layout, draw, low: lows,
    arrive: (ctx.targets || []).map(() => null),
    light: t => 1 - .7 * io(seg(t, DARK, 900)) * (1 - io(seg(t, END - 1500, END - 300))),
    cues: { open: OPEN / 1000, pull: PULL / 1000, vanish: VANISH / 1000, close: CLOSE / 1000, back: BACK / 1000, end: END / 1000 },
    warm: [300, 1000, 2000, 2800, 3500, 4300, 5000, 6000],
  };
}
