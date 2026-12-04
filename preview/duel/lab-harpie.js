// ハーピィの羽根帚（3D・手作り）。桃色の風の中、大きな羽根帚が舞い降りて相手の場を二度掃き、伏せカードが舞い上がって墓地へ飛んでいく
import { THREE , LIGHT } from './lab-3d.js';
import { seg, io, out, inn, lerp, SEEDS, FADE_AT, FADE } from './lab-common.js';
import { begin, debris, stage, tex, canvas, makeCard, shadow, mist, CW, CH, cardBack, table, at3d, rectIn, V } from './lab-momo.js?v=20261204204445';

/** 羽根1枚の絵：軸と、細かい羽枝。先へ向かって色が変わる */
function featherCanvas(root, tip) {
  const c = canvas(128, 512), x = c.getContext('2d');
  const g = x.createLinearGradient(0, 512, 0, 0); g.addColorStop(0, root); g.addColorStop(.55, tip); g.addColorStop(1, '#fff6fb');
  x.strokeStyle = g; x.lineCap = 'round';
  for (let i = 0; i < 110; i++) {
    const v = i / 110, y = 490 - v * 460, w = Math.sin(Math.min(1, v * .92 + .06) * Math.PI) ** .7 * 58, [a, b] = SEEDS[i];
    for (const s of [-1, 1]) { x.lineWidth = 3 + a * 2.5; x.beginPath(); x.moveTo(64, y); x.quadraticCurveTo(64 + s * w * .55, y - 8 - b * 10, 64 + s * w * (.86 + a * .14), y - 30 - b * 16); x.stroke(); }
  }
  x.strokeStyle = '#fff0f6'; x.lineWidth = 5; x.beginPath(); x.moveTo(64, 510); x.quadraticCurveTo(70, 260, 64, 26); x.stroke();
  return c;
}
/** 反りのある羽根の板（根元が原点、先が +y） */
function featherGeo(len, wid, curl) {
  const g = new THREE.PlaneGeometry(wid, len, 4, 10); g.translate(0, len / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const v = p.getY(i) / len, u = p.getX(i) / wid; p.setZ(i, curl * v * v + Math.abs(u) * -.12); }
  g.computeVertexNormals(); return g;
}
/** 羽根帚：金の持ち手、宝石の口金、結んだ布、そして三重に重なる羽根 */
function duster(maps) {
  const g = new THREE.Group();
  const std = (color, o) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: .26, transparent: true, ...o });
  const gold = std(0xffc45a), rose = std(0xb83a6a, { metalness: .25, roughness: .5 }), gem = std(0x300018, { metalness: .2, emissive: 0xff5aa0, emissiveIntensity: 1.4 });
  const add = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  add(new THREE.CylinderGeometry(.065, .09, 1.5, 18), std(0x6a2440, { metalness: .5, roughness: .35 }), 0, -1.0);
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 120 }, (_, i) => { const v = i / 119, a = v * Math.PI * 14, r = lerp(.094, .07, v); return V(Math.cos(a) * r, -1.72 + v * 1.42, Math.sin(a) * r); })), 300, .012, 6), gold);
  add(new THREE.SphereGeometry(.13, 20, 16), gold, 0, -1.82); add(new THREE.OctahedronGeometry(.07, 1), gem, 0, -1.82, .11);
  add(new THREE.CylinderGeometry(.19, .1, .3, 24), gold, 0, -.18);
  for (const [y, r] of [[-.32, .11], [-.05, .2], [-.19, .15]]) add(new THREE.TorusGeometry(r, .022, 10, 40), gold, 0, y).rotation.x = Math.PI / 2;
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; add(new THREE.OctahedronGeometry(.036, 1), gem, Math.sin(a) * .17, -.16, Math.cos(a) * .17); }
  for (const s of [-1, 1]) add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(s * .1, -.3, .12), V(s * .42, -.45, .16), V(s * .36, -.78, .06), V(s * .62, -1.12, .1)]), 40, .035, 6), rose);
  // 羽根：外側ほど長く開き、内側は短く立つ
  const feathers = [];
  const mats = maps.map(m => new THREE.MeshStandardMaterial({ map: m, transparent: true, alphaTest: .04, depthWrite: false, side: THREE.DoubleSide, roughness: .7, metalness: 0, emissive: 0x2a0a18 }));
  [[22, 1.75, .42, .62, 0], [18, 1.45, .4, .4, 1], [12, 1.15, .36, .2, 2], [7, .9, .32, .06, 0]].forEach(([n, len, wid, spread, m], ring) => {
    for (let i = 0; i < n; i++) {
      const [a, b, c] = SEEDS[ring * 30 + i + 5], ang = i / n * Math.PI * 2 + ring * .4;
      const holder = new THREE.Group(); holder.position.set(Math.sin(ang) * .08, -.08 + ring * .02, Math.cos(ang) * .08); holder.rotation.y = ang;
      const f = new THREE.Mesh(featherGeo(len * (.85 + a * .3), wid * (.85 + b * .3), spread * .45), mats[(m + (i % 2)) % mats.length]);
      f.rotation.x = spread * (.85 + c * .3); holder.add(f); g.add(holder); feathers.push({ f, base: f.rotation.x, phase: a * 6.28 });
    }
  });
  g.opacity = a => { g.traverse(o => { if (o.material) o.material.opacity = a; }); g.visible = a > 0; };
  return { g, feathers };
}

export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene } = st;
  const wind = mist(scene, 0x3a0a2a, 0xa05a86);
  const maps = [['#b0306a', '#ff8ac0'], ['#7a2a8a', '#e8a0f0'], ['#d85a8a', '#ffd0e4']].map(([a, b]) => tex(featherCanvas(a, b)));
  const broom = duster(maps); scene.add(broom.g);
  const back = tex(cardBack());
  // 掃かれる札：卓で使った時は、いま隠れている相手の魔法・罠（本物の場所）。見本では伏せ3枚
  let real = [];
  if (table) {
    const S = table.__duel.state, root = table.document.getElementById('duel-host').shadowRoot;
    real = [...root.querySelectorAll('#board [data-uid]')].filter(e => e.style.visibility === 'hidden').map(e => { const c = S.cards[Number(e.dataset.uid)]; return c && c.zone !== 'mzone' ? at3d(e.getBoundingClientRect()) : null; }).filter(Boolean);
  }
  const spots = real.length ? real : [-1.25, 0, 1.25].map(x => ({ x, y: 2.1, w: CW }));
  const gyAt = (table && at3d(rectIn('[data-pile="1:gy"]'))) || { x: -2.5, y: 1.2 };
  const cards = spots.map((p, i) => { const c = makeCard(back, back); scene.add(c); return { c, p, k: p.w / CW, sh: shadow(scene, st.dot), s: SEEDS[200 + i] }; });
  const small = new THREE.MeshStandardMaterial({ map: maps[0], transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: .7, emissive: 0x2a0a18 });
  const loose = Array.from({ length: 36 }, (_, i) => { const m = new THREE.Mesh(featherGeo(.5, .16, .12), small.clone()); m.material.map = maps[i % 3]; scene.add(m); return m; });
  const ps = st.particles(420);
  const cy = spots.reduce((a, p) => a + p.y, 0) / spots.length;
  // 掃く道すじ：右上から現れ → 左へ一掃き → 返して右へ二掃き → 舞い上がる
  const path = new THREE.CatmullRomCurve3([V(4.2, cy + 2.6, 2.2), V(2.6, cy + .5, 1.2), V(.2, cy - .35, .9), V(-2.4, cy + .35, 1.1), V(-2.9, cy + 1.2, 1.7), V(-1.2, cy + .1, 1), V(1.2, cy - .3, .9), V(2.8, cy + .6, 1.4), V(4.8, cy + 3.2, 2.4)], false, 'catmullrom', .5);
  const T0 = 450, T1 = 3500;

  const pop = debris(scene, { at: 2100, shape: 'splinter', colors: [0xff9ac8, 0xffd9ea, 0xe0a840], size: .12 }); // 威力の飛び出し
  const draw = t => {
    const clock = performance.now() / 1000, end = 1 - io(seg(t, FADE_AT, FADE_AT + FADE));
    wind(.5 * io(seg(t, 0, 800)) * end, clock * 3);
    ps.begin();
    let shake = 0;
    const u = io(seg(t, T0, T1)), pos = path.getPoint(u), tan = path.getTangent(u);
    broom.g.opacity(t > T0 - 100 && u < 1 ? Math.min(1, seg(t, T0 - 100, T0 + 300)) * (1 - seg(u, .9, 1)) : 0);
    // 持ち手を上に、羽根を下の場へ向けて、掃く向きに傾ける
    broom.g.position.set(pos.x * .82, pos.y + .45, pos.z);
    broom.g.rotation.set(Math.PI - .55, Math.sin(clock * 2.2) * .35, -tan.x * .85);
    broom.g.scale.setScalar(.9);
    const speed = Math.sin(Math.PI * seg(t, T0, T1));
    broom.feathers.forEach(({ f, base, phase }) => { f.rotation.x = base + Math.sin(clock * 11 + phase) * .06 * speed - .12 * speed * Math.cos(phase); });
    // 羽根の通り道に、光の粒と抜けた羽根
    for (let i = 0; i < 90; i++) { const [a, b, c] = SEEDS[i], q = Math.max(0, u - a * .14); if (u <= 0 || u >= 1) break; const p = path.getPoint(q); ps.put(p.x + (b - .5) * 1.1, p.y + (c - .5) * 1.1 - a * .3, p.z - .3 + c * .4, .04 + b * .08, i % 3 ? [2.4, 1.1, 1.8] : [2.6, 2.2, 2.4], (1 - a) * .9); }
    loose.forEach((m, i) => {
      const [a, b, c, d] = SEEDS[100 + i], born = T0 + 350 + a * (T1 - T0 - 700), age = (t - born) / 1700;
      m.visible = age > 0 && age < 1;
      if (!m.visible) return;
      const p = path.getPoint(io(seg(born, T0, T1)));
      m.position.set(p.x + (b - .5) * 1.2 - age * (b - .3) * 2.2, p.y - age * (1.2 + c * 1.6) + Math.sin(age * 9 + i) * .18, p.z - .2 + Math.sin(age * 7 + i) * .3);
      m.rotation.set(Math.sin(age * 8 + i) * 1.2, age * 6 * (d - .5), 2.4 + Math.sin(age * 6 + i * 2));
      m.material.opacity = Math.min(1, age * 6) * (1 - seg(age, .6, 1)) * end;
    });
    // 風の筋
    const gale = Math.sin(Math.PI * seg(t, 700, 3600));
    for (let i = 0; i < 110; i++) { const [a, b, c] = SEEDS[200 + i], f = (a + clock * (.7 + c)) % 1, x = 3.6 - f * 7.2, y = cy + (b - .5) * 2.8 + Math.sin(f * 7 + i) * .15; for (let k = 0; k < 3; k++) ps.put(x + k * .13, y, .3 + c, .05 - k * .01, [2.2, 1.7, 2.1], gale * Math.sin(f * Math.PI) * (.55 - k * .16)); }
    // 掃かれた札：震えて、舞い上がり、回りながら墓地へ
    cards.forEach((card, i) => {
      // 一掃き目が右から左へ通るので、右の札ほど先に飛ぶ
      const when = 1150 + (2.2 - card.p.x) * 170, quake = seg(t, when - 450, when) * (t < when ? 1 : 0), fly = seg(t, when, when + 1300), e = io(fly);
      const [a, b, c] = card.s;
      card.c.opacity(io(seg(t, 0, 350)) * (1 - seg(fly, .85, 1)));
      const swirl = Math.sin(fly * Math.PI);
      card.c.position.set(lerp(card.p.x, gyAt.x, e) - swirl * (.8 + a * .8), lerp(card.p.y, gyAt.y, e) + swirl * (1.1 + b) + Math.cos(t / 23 + i) * .04 * quake, .08 + swirl * (1.8 + c) + Math.sin(t / 19 + i) * .04 * quake);
      card.c.rotation.set(fly * (5 + a * 5), fly * (6 + b * 5), Math.sin(t / 27 + i) * .1 * quake + fly * (c - .5) * 7);
      card.c.scale.setScalar(card.k * (1 - e * .35));
      card.sh(card.c.position.x + card.c.position.z * .12, card.c.position.y - card.c.position.z * .18, CW * card.k * 1.5, CH * card.k * 1.35, Math.max(0, .55 - card.c.position.z * .22) * (1 - fly));
      const hit = seg(t, when, when + 450);
      if (hit > 0 && hit < 1) { shake = Math.max(shake, .06 * (1 - hit)); for (let n = 0; n < 24; n++) { const [p, q, r] = SEEDS[240 + i * 24 + n], g = p * 6.28, d = out(hit) * (.3 + q); ps.put(card.p.x + Math.cos(g) * d, card.p.y + Math.sin(g) * d, .2 + r, .05 + r * .1, [2.8, 1.2, 2], 1 - hit); } }
    });
    ps.end();
    pop(t, 0, 2);
    st.render(shake);
  };
  return { ratio: LIGHT ? 1 : 1.75, layout: st.layout, draw, end: FADE_AT + FADE };
}
