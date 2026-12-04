// 魔宮の賄賂（3D）。合格した2Dの流れ：霧の闇 → 金貨3枚を同時に投げる → 相手が受け取る → 無効にした魔法が砕ける → 相手が1枚引く
import { THREE } from './lab-3d.js';
import { seg, io, out, inn, lerp, SEEDS, TOTAL, FADE_AT, FADE, run, fail } from './lab-common.js';
import { stage, tex, canvas, makeCard, faceCanvas, backCanvas, shadow, mist, CW, CH } from './lab-momo.js';

const THROW = 700, LAND = 1750, TAKE = 2300, HIT = 2800, DRAW = 3600;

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

function main() {
  const st = stage(), { scene } = st;
  const fog = mist(scene, 0x1c0628, 0x1c4a2c);
  const face = tex(coinFace()), R = .42;
  const side = new THREE.MeshStandardMaterial({ color: 0xd9a032, metalness: 1, roughness: .28 });
  const cap = new THREE.MeshStandardMaterial({ map: face, bumpMap: face, bumpScale: 3, metalness: .85, roughness: .3 });
  const disk = new THREE.CylinderGeometry(R, R, .09, 48); disk.rotateX(Math.PI / 2);
  const rim = new THREE.TorusGeometry(R - .012, .024, 10, 48);
  const coins = [-1, 0, 1].map((k, i) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(disk, [side, cap, cap]));
    for (const z of [.045, -.045]) { const m = new THREE.Mesh(rim, side); m.position.z = z; g.add(m); }
    for (let n = 0; n < 24; n++) { const a = n / 24 * Math.PI * 2, tick = new THREE.Mesh(new THREE.BoxGeometry(.016, .03, .08), side); tick.position.set(Math.cos(a) * R, Math.sin(a) * R, 0); tick.rotation.z = a - Math.PI / 2; g.add(tick); }
    scene.add(g);
    const [a, b, c, d] = SEEDS[10 + i];
    return { g, sh: shadow(scene, st.dot), to: new THREE.Vector3(k * (1.05 + a * .4), 2.1 + (b - .5) * .8, .08), fly: 820 + c * 230, arc: 1.1 + d * 1.4, turns: 2 + a * 3, axis: new THREE.Vector3(1, (b - .5) * 1.2, (c - .5)).normalize(), tilt: (d - .5) * .5 };
  });
  const back = tex(backCanvas());
  const spell = makeCard(tex(faceCanvas('相手の魔法', '#1d9e74', 280)), back); scene.add(spell);
  const draw1 = makeCard(back, back); scene.add(draw1);
  // 砕けるかけら：魔法カードを三角に割る
  const faceT = tex(faceCanvas('相手の魔法', '#1d9e74', 280));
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
  const ps = st.particles(420);
  const TARGET = { x: 0, y: .9 };

  run(t => {
    const clock = performance.now() / 1000, out2 = 1 - io(seg(t, FADE_AT, FADE_AT + FADE));
    fog(.72 * io(seg(t, 0, 900)) * out2, clock);
    ps.begin();
    let shake = 0;

    coins.forEach((c, i) => {
      const p = seg(t, THROW, THROW + c.fly), take = inn(seg(t, TAKE + i * 60, TAKE + 480 + i * 60));
      c.g.visible = t >= THROW - 400 && take < 1;
      const from = new THREE.Vector3((i - 1) * .4, -3.1, .5);
      const bounce = p >= 1 ? Math.abs(Math.sin((t - THROW - c.fly) / 95)) * .35 * Math.max(0, 1 - (t - THROW - c.fly) / 420) : 0;
      const e = out(p);
      let x = lerp(from.x, c.to.x, e), y = lerp(from.y, c.to.y, io(p)), z = lerp(from.z, c.to.z, p) + Math.sin(p * Math.PI) * c.arc + bounce;
      if (p === 0) { const pop = out(seg(t, THROW - 400, THROW)); y = lerp(-4.4, from.y, pop); }
      // 受け取る：相手の手元へ吸い寄せられる
      x = lerp(x, 0, take); y = lerp(y, 4.4, take); z += take * .6;
      c.g.position.set(x, y, z);
      c.g.quaternion.setFromAxisAngle(c.axis, (1 - out(p)) * c.turns * Math.PI * 2);
      c.g.rotateX(c.tilt * Math.sin(p * Math.PI) - .22 * (1 - take)); c.g.rotateY(Math.sin(clock * 2 + i * 2) * .12 * p);
      c.g.scale.setScalar(1 - take * .55);
      c.sh(x + z * .12, y - z * .16, R * 2.3 + z * .3, R * 2.3 + z * .3, c.g.visible ? Math.max(.08, .55 - z * .18) : 0);
      // 落ちた瞬間の火花
      const hit = seg(t, THROW + c.fly, THROW + c.fly + 420);
      if (hit > 0 && hit < 1) for (let n = 0; n < 22; n++) { const [a, b, d] = SEEDS[120 + i * 22 + n], g = a * 6.28, r = out(hit) * (.35 + b * .8); ps.put(c.to.x + Math.cos(g) * r, c.to.y + Math.sin(g) * r, .2 + d * .5 * (1 - hit), .05 + d * .09, [3, 2.2, .8], 1 - hit); }
      // 飛んでいる間の光の尾
      if (p > 0 && p < 1) for (let n = 1; n < 8; n++) { const q = Math.max(0, p - n * .025); ps.put(lerp(from.x, c.to.x, out(q)), lerp(from.y, c.to.y, io(q)), lerp(from.z, c.to.z, q) + Math.sin(q * Math.PI) * c.arc, .2 - n * .018, [2.2, 1.6, .5], .35 * (1 - n / 8)); }
      if (t > THROW + c.fly - 20 && t < THROW + c.fly + 160) shake = Math.max(shake, .02);
    });

    // 相手の魔法：震えて、砕ける
    const appear = out(seg(t, 200, 700)), crack = seg(t, HIT, HIT + 1100), quake = seg(t, HIT - 450, HIT);
    spell.opacity(t < HIT ? appear : 0);
    spell.position.set(TARGET.x + Math.sin(t / 22) * .05 * quake, TARGET.y, .12 + .15 * quake);
    spell.rotation.set(0, Math.sin(clock) * .1, Math.sin(t / 31) * .05 * quake);
    sp(TARGET.x + .06, TARGET.y - .1, CW * 1.5, CH * 1.35, t < HIT ? .5 * appear : 0);
    shards.forEach(h => {
      h.m.visible = t >= HIT && crack < 1;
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
    draw1.opacity(d > 0 && d < 1 ? Math.min(1, d * 6) * (1 - seg(d, .85, 1)) : 0);
    draw1.position.set(lerp(2.35, 0, de), lerp(2.9, 4.3, de), .2 + Math.sin(d * Math.PI) * 1.1);
    draw1.rotation.set(0, Math.sin(d * Math.PI) * 1.4, lerp(0, .5, de)); draw1.scale.setScalar(.75);

    // 宙にただよう金の粉
    for (let n = 0; n < 70; n++) { const [a, b, c] = SEEDS[300 + n], f = (clock * (.03 + c * .04) + b) % 1; ps.put((a - .5) * 5.6 + Math.sin(clock + n) * .15, 4.2 - f * 8.4, .3 + c, .03 + c * .05, [2, 1.5, .5], Math.sin(f * Math.PI) * .6 * io(seg(t, 300, 1200)) * out2); }
    ps.end();
    st.render(shake);
  });
}
try { main(); } catch (e) { fail(e); }
