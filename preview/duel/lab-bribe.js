// 魔宮の賄賂（3D）。合格した2Dの流れ：霧の闇 → 金貨3枚を同時に投げる → 相手が受け取る → 無効にした魔法が砕ける → 相手が1枚引く
import { THREE , LIGHT } from './lab-3d.js';
import { seg, io, out, inn, lerp, SEEDS, TOTAL, FADE_AT, FADE } from './lab-common.js';
import { begin, debris, stage, tex, canvas, makeCard, shadow, mist, CW, CH, cardFace, cardBack, table, at3d, rectIn } from './lab-momo.js?v=20261204204445';

const THROW = 700, TAKE = 2500, HIT = 3050, DRAW = 3850;

function coinFace() {
  const c = canvas(256, 256), x = c.getContext('2d');
  const g = x.createRadialGradient(96, 90, 10, 128, 128, 128); g.addColorStop(0, '#fff0b0'); g.addColorStop(.55, '#e0a834'); g.addColorStop(1, '#8a5a0c');
  x.fillStyle = g; x.beginPath(); x.arc(128, 128, 128, 0, 7); x.fill();
  x.strokeStyle = '#6a4206'; x.lineWidth = 7; for (const r of [112, 84]) { x.beginPath(); x.arc(128, 128, r, 0, 7); x.stroke(); }
  x.fillStyle = '#6a4206'; for (let i = 0; i < 32; i++) { const a = i / 32 * Math.PI * 2; x.beginPath(); x.arc(128 + Math.cos(a) * 98, 128 + Math.sin(a) * 98, 5, 0, 7); x.fill(); }
  x.lineWidth = 8; x.beginPath(); for (let i = 0; i <= 8; i++) { const a = i * 3 / 8 * Math.PI * 2 - Math.PI / 2; i ? x.lineTo(128 + Math.cos(a) * 66, 128 + Math.sin(a) * 66) : x.moveTo(128 + Math.cos(a) * 66, 128 + Math.sin(a) * 66); } x.stroke();
  x.fillStyle = '#6a4206'; x.beginPath(); x.ellipse(128, 128, 30, 18, 0, 0, 7); x.fill(); x.fillStyle = '#ffd970'; x.beginPath(); x.arc(128, 128, 9, 0, 7); x.fill();
  return c;
}

export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene } = st;
  const fog = mist(scene, 0x1c0628, 0x1c4a2c);
  const face = tex(coinFace()), R = .42;
  const side = new THREE.MeshStandardMaterial({ color: 0xd9a032, metalness: 1, roughness: .28 });
  const cap = new THREE.MeshStandardMaterial({ map: face, bumpMap: face, bumpScale: 3, metalness: .85, roughness: .3 });
  const disk = new THREE.CylinderGeometry(R, R, .09, 48); disk.rotateX(Math.PI / 2);
  const rim = new THREE.TorusGeometry(R - .012, .024, 10, 48);
  // ポーカーのチップのように雑に放る：ばらばらの間で、低く、平らに回りながら飛び、着いて滑って、カチャカチャ揺れて落ち着く
  const THROWS = [
    { at: 0, land: [-.55, 1.95], rest: [-1.25, 2.5], from: [-.5, -3.1], arc: 1.0, fly: 520, spin: 9.5, tilt: .5 },
    { at: 170, land: [.95, 1.45], rest: [.5, 2.15], from: [.2, -3.2], arc: .65, fly: 470, spin: -7, tilt: -.7 },
    { at: 290, land: [-.1, .95], rest: [.12, 1.9], from: [.55, -3.05], arc: 1.5, fly: 640, spin: 12, tilt: .35 },
  ];
  const coins = THROWS.map((k, i) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(disk, [side, cap, cap]));
    for (const z of [.045, -.045]) { const m = new THREE.Mesh(rim, side); m.position.z = z; g.add(m); }
    for (let n = 0; n < 24; n++) { const a = n / 24 * Math.PI * 2, tick = new THREE.Mesh(new THREE.BoxGeometry(.016, .03, .08), side); tick.position.set(Math.cos(a) * R, Math.sin(a) * R, 0); tick.rotation.z = a - Math.PI / 2; g.add(tick); }
    scene.add(g);
    return { g, sh: shadow(scene, st.dot), ...k };
  });
  const back = tex(cardBack());
  const spell = makeCard(tex(cardFace('4342')), back); scene.add(spell);
  const draw1 = makeCard(back, back); scene.add(draw1);
  // 砕けるかけら：魔法カードを三角に割る
  const faceT = tex(cardFace('4342'));
  const shards = [];
  const nx = 4, ny = 5, P = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const s = SEEDS[40 + j * (nx + 1) + i]; P.push([(i / nx - .5) * CW + (i && i < nx ? (s[0] - .5) * CW / nx * .7 : 0), (j / ny - .5) * CH + (j && j < ny ? (s[1] - .5) * CH / ny * .7 : 0)]); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const q = [j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i];
    for (const tri of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) {
      const pts = tri.map(n => P[n]), cx = (pts[0][0] + pts[1][0] + pts[2][0]) / 3, cy = (pts[0][1] + pts[1][1] + pts[2][1]) / 3;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flatMap(([x, y]) => [x - cx, y - cy, 0]), 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(pts.flatMap(([x, y]) => [x / CW + .5, y / CH + .5]), 2));
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: faceT, transparent: true, side: THREE.DoubleSide }));
      scene.add(m); shards.push({ m, cx, cy, s: SEEDS[80 + shards.length] });
    }
  }
  const sp = shadow(scene, st.dot);
  if (table) {
    const a = at3d(rectIn('#hand0')), z = at3d(rectIn('#hand1'));
    coins.forEach((c, i) => { if (a) c.from = [a.x + (i - 1) * .4, a.y + .3]; if (z) { c.rest = [z.x + (i - 1) * .55, z.y - .7 - (i % 2) * .3]; c.land = [z.x + (i - 1) * .9, z.y - 1.5 - i * .25]; } });
  }
  const ps = st.particles(420);
  const TARGET = { x: 0, y: .9 };

  const pop = debris(scene, { at: HIT, shape: 'coin', colors: [0xffcf50, 0xc8902a] }); // 威力の飛び出し
  const draw = t => {
    const clock = performance.now() / 1000, out2 = 1 - io(seg(t, FADE_AT, FADE_AT + FADE));
    fog(.72 * io(seg(t, 0, 900)) * out2, clock);
    ps.begin();
    let shake = 0;

    coins.forEach((c, i) => {
      const start = THROW + c.at, p = seg(t, start, start + c.fly), after = t - start - c.fly;
      const slide = out(seg(after, 0, 520)), take = io(seg(t, TAKE + i * 90, TAKE + 520 + i * 90));
      c.g.visible = t >= start - 260 && take < 1;
      let x = lerp(c.from[0], c.land[0], p), y = lerp(c.from[1], c.land[1], p), z = lerp(.7, .1 + i * .035, p) + Math.sin(p * Math.PI) * c.arc;
      if (p === 0) y = lerp(-4.6, c.from[1], out(seg(t, start - 260, start)));
      let rx = c.tilt * Math.sin(p * Math.PI) + Math.sin(p * 14 + i) * .28 * Math.sin(p * Math.PI), ry = Math.cos(p * 11 + i * 2) * .3 * Math.sin(p * Math.PI), rz = c.spin * p;
      if (after > 0) {
        // 着地：2回小さく跳ねながら滑り、傾いたままくるくる回って止まる
        x = lerp(c.land[0], c.rest[0], slide); y = lerp(c.land[1], c.rest[1], slide);
        z += after < 340 ? Math.abs(Math.sin(after / 340 * Math.PI * 2)) * .22 * (1 - after / 340) : 0;
        const wob = Math.max(0, 1 - after / 900) ** 2, ph = after / 55 * (1 + seg(after, 0, 900) * 1.5);
        rx = Math.sin(ph + i) * .5 * wob; ry = Math.cos(ph + i) * .5 * wob; rz = c.spin + Math.sign(c.spin) * out(seg(after, 0, 900)) * 3;
      }
      // 受け取る：手でかき寄せるように、まとめて相手の端へ滑らせる
      x = lerp(x, (i - 1) * .22, take); y = lerp(y, 4.6, take * take); rz += take * (i - 1) * 2;
      c.g.position.set(x, y, z); c.g.rotation.set(rx, ry, rz);
      c.sh(x + z * .12, y - z * .16, R * 2.3 + z * .3, R * 2.3 + z * .3, c.g.visible ? Math.max(.08, .58 - z * .2) : 0);
      const clink = seg(after, 0, 300);
      if (clink > 0 && clink < 1) for (let n = 0; n < 9; n++) { const [a, b] = SEEDS[120 + i * 9 + n], g = a * 6.28, r = R + out(clink) * (.15 + b * .35); ps.put(c.land[0] + Math.cos(g) * r, c.land[1] + Math.sin(g) * r, .15, .04 + b * .05, [2.4, 1.8, .7], (1 - clink) * .9); }
      if (after > 0 && after < 120) shake = Math.max(shake, .016);
    });

    // 相手の魔法：震えて、砕ける
    const appear = out(seg(t, 200, 700)), crack = seg(t, HIT, HIT + 1100), quake = seg(t, HIT - 450, HIT);
    spell.opacity(!table && t < HIT ? appear : 0);
    spell.position.set(TARGET.x + Math.sin(t / 22) * .05 * quake, TARGET.y, .12 + .15 * quake);
    spell.rotation.set(0, Math.sin(clock) * .1, Math.sin(t / 31) * .05 * quake);
    sp(TARGET.x + .06, TARGET.y - .1, CW * 1.5, CH * 1.35, !table && t < HIT ? .5 * appear : 0);
    shards.forEach(h => {
      h.m.visible = !table && t >= HIT && crack < 1;
      const [a, b, c] = h.s, d = out(crack) * (1.2 + a * 2.2), len = Math.hypot(h.cx, h.cy) || 1;
      h.m.position.set(TARGET.x + h.cx + h.cx / len * d, TARGET.y + h.cy + h.cy / len * d - crack * crack * (1 + b), .2 + (c - .3) * d);
      h.m.rotation.set(crack * (a - .5) * 12, crack * (b - .5) * 12, crack * (c - .5) * 8);
      h.m.material.opacity = 1 - seg(crack, .55, 1);
    });
    const boom = seg(t, HIT, HIT + 700);
    if (boom > 0 && boom < 1) {
      shake = Math.max(shake, .09 * (1 - boom));
      for (let n = 0; n < 120; n++) { const [a, b, d] = SEEDS[200 + n], g = a * 6.28, r = out(boom) * (.4 + b * 2.4); ps.put(TARGET.x + Math.cos(g) * r, TARGET.y + Math.sin(g) * r, .2 + (d - .3) * r, .06 + d * .14, n % 3 ? [3, 2.1, .7] : [2.6, 2.6, 2.8], 1 - boom); }
      ps.put(TARGET.x, TARGET.y, .5, 3.5 * out(boom), [3, 2.3, 1], (1 - boom) * .8);
    }

    // 相手が1枚引く
    const d = seg(t, DRAW, DRAW + 800), de = io(d);
    draw1.opacity(!table && d > 0 && d < 1 ? Math.min(1, d * 6) * (1 - seg(d, .85, 1)) : 0);
    draw1.position.set(lerp(2.35, 0, de), lerp(2.9, 4.3, de), .2 + Math.sin(d * Math.PI) * 1.1);
    draw1.rotation.set(0, Math.sin(d * Math.PI) * 1.4, lerp(0, .5, de)); draw1.scale.setScalar(.75);

    // 宙にただよう金の粉
    for (let n = 0; n < 70; n++) { const [a, b, c] = SEEDS[300 + n], f = (clock * (.03 + c * .04) + b) % 1; ps.put((a - .5) * 5.6 + Math.sin(clock + n) * .15, 4.2 - f * 8.4, .3 + c, .03 + c * .05, [2, 1.5, .5], Math.sin(f * Math.PI) * .6 * io(seg(t, 300, 1200)) * out2); }
    ps.end();
    pop(t, TARGET.x, TARGET.y);
    st.render(shake);
  };
  return { ratio: LIGHT ? 1 : 1.75, layout: st.layout, draw, end: FADE_AT + FADE };
}
