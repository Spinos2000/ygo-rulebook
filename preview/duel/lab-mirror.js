// 聖なるバリア －ミラーフォース－（3D・手作り）。六角の鏡の板が一枚ずつ飛んできて組み上がり、天の光を受けて虹に輝く壁になる
// → 相手の攻撃がぶつかり、壁が受け止めて光を溜める → はね返した光の槍が、攻撃表示の相手を1体ずつ貫いて砕く
import { THREE , LIGHT } from './lab-3d.js';
import { seg, io, out, inn, lerp, SEEDS, FADE_AT, FADE } from './lab-common.js';
import { begin, debris, stage, tex, canvas, makeCard, shadow, mist, CW, CH, cardFace, table, at3d, movingCards, V } from './lab-momo.js?v=20261204204445';

const BUILD = 250, CHARGE = 1500, STRIKE = 2100, BACK = 2750;
const WALL_Y = -.55;

/** 鏡の板の面：中心から広がる切子の線と、うっすら虹 */
function facetCanvas() {
  const c = canvas(256, 256), x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 256, 256); ['#ffd6e8', '#fff2c0', '#d0ffe0', '#c8ecff', '#e4d4ff'].forEach((col, i) => g.addColorStop(i / 4, col)); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; x.fillStyle = i % 2 ? 'rgba(255,255,255,.55)' : 'rgba(120,150,210,.28)'; x.beginPath(); x.moveTo(128, 128); x.lineTo(128 + Math.cos(a) * 190, 128 + Math.sin(a) * 190); x.lineTo(128 + Math.cos(a + .52) * 190, 128 + Math.sin(a + .52) * 190); x.fill(); }
  x.strokeStyle = '#ffffff'; x.lineWidth = 4; for (const r of [96, 56]) { x.beginPath(); for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 6; i ? x.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r) : x.moveTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } x.stroke(); }
  return c;
}

export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene } = st;
  const sky = mist(scene, 0x101a40, 0x6a7ac0);
  const map = tex(facetCanvas());
  // 六角の鏡：少し丸く反った壁に、すき間なく並べる
  const R = .36, hexS = new THREE.Shape();
  for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 6; i ? hexS.lineTo(Math.cos(a) * R, Math.sin(a) * R) : hexS.moveTo(Math.cos(a) * R, Math.sin(a) * R); }
  const plate = new THREE.ExtrudeGeometry(hexS, { depth: .04, bevelEnabled: true, bevelSize: .018, bevelThickness: .024, bevelSegments: 1 });
  const uv = plate.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / (R * 2) + .5, uv.getY(i) / (R * 2) + .5);
  const edge = new THREE.EdgesGeometry(new THREE.ShapeGeometry(hexS));
  const tiles = [];
  for (let row = -2; row <= 2; row++) for (let col = -4; col <= 4; col++) {
    const x = col * R * 1.74 + (row & 1 ? R * .87 : 0), y = row * R * 1.52;
    if (Math.abs(x) > 2.75 || (Math.abs(row) === 2 && Math.abs(x) > 2.0)) continue;
    const g = new THREE.Group();
    const m = new THREE.Mesh(plate, new THREE.MeshStandardMaterial({ map, metalness: .7, roughness: .08, transparent: true, depthWrite: false, emissive: 0xd8dcf0, emissiveMap: map, emissiveIntensity: .28 }));
    const line = new THREE.LineLoop(edge, new THREE.LineBasicMaterial({ color: new THREE.Color(1.8, 2, 2.6), transparent: true, blending: THREE.AdditiveBlending })); line.position.z = .07;
    g.add(m, line); scene.add(g);
    tiles.push({ g, m, line, x, y, d: Math.hypot(x, y * 1.4), s: SEEDS[tiles.length + 3] });
  }
  // 相手の攻撃表示モンスター。卓で使った時は、いま壊れる本物の札
  const real = movingCards().map(m => ({ code: m.code, p: at3d(m.rect) })).filter(m => m.p);
  const list = table || real.length ? real : [['4041', -1.25], ['4983', 0], ['5504', 1.25]].map(([code, x]) => ({ code, p: { x, y: 2.15, w: CW } }));
  const NX = 4, NY = 5;
  const foes = list.map(({ code, p }, i) => {
    const face = tex(cardFace(code)), card = makeCard(face, face), k = p.w / CW; card.scale.setScalar(k); scene.add(card);
    // 砕けるかけら
    const P = [], shards = [];
    for (let j = 0; j <= NY; j++) for (let n = 0; n <= NX; n++) { const s = SEEDS[(i * 40 + j * (NX + 1) + n) % 400]; P.push([(n / NX - .5) * CW + (n && n < NX ? (s[0] - .5) * CW / NX * .7 : 0), (j / NY - .5) * CH + (j && j < NY ? (s[1] - .5) * CH / NY * .7 : 0)]); }
    for (let j = 0; j < NY; j++) for (let n = 0; n < NX; n++) {
      const q = [j * (NX + 1) + n, j * (NX + 1) + n + 1, (j + 1) * (NX + 1) + n + 1, (j + 1) * (NX + 1) + n];
      for (const tri of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) {
        const pts = tri.map(v => P[v]), cx = (pts[0][0] + pts[1][0] + pts[2][0]) / 3, cy = (pts[0][1] + pts[1][1] + pts[2][1]) / 3;
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flatMap(([x, y]) => [x - cx, y - cy, 0]), 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(pts.flatMap(([x, y]) => [x / CW + .5, y / CH + .5]), 2));
        const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: face, transparent: true, side: THREE.DoubleSide })); scene.add(m);
        shards.push({ m, cx, cy, s: SEEDS[(i * 61 + shards.length * 3 + 9) % 400] });
      }
    }
    // はね返す光の槍
    const spear = new THREE.Mesh(new THREE.CylinderGeometry(.015, .11, 1, 12, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL(.12 + i * .27, .8, .75).multiplyScalar(2.6), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(spear);
    return { card, k, p, shards, spear, at: BACK + i * 220, sh: shadow(scene, st.dot) };
  });
  const ps = st.particles(600);
  const mid = foes.reduce((a, f) => a + f.p.x, 0) / Math.max(1, foes.length);

  const pop = debris(scene, { at: STRIKE, shape: 'shard', colors: [0xdfeeff, 0x9ac4ff, 0xffffff], n: 44, size: .22 }); // 威力の飛び出し
  const draw = t => {
    const clock = performance.now() / 1000, end = 1 - io(seg(t, FADE_AT, FADE_AT + FADE));
    sky(.55 * io(seg(t, 0, 800)) * end, clock);
    ps.begin();
    let shake = 0;
    const hit = seg(t, STRIKE, STRIKE + 700), charge = io(seg(t, STRIKE, BACK));
    // 壁：板が遠くから回りながら飛んで来て、はまる。受けた衝撃は中心から波になる
    tiles.forEach(tile => {
      const [a, b, c] = tile.s, start = BUILD + tile.d * 240 + a * 160, p = seg(t, start, start + 620), e = out(p);
      const wave = hit > 0 && hit < 1 ? Math.max(0, 1 - Math.abs(Math.hypot(tile.x - mid, tile.y - .5) - hit * 3.6) * 1.6) : 0;
      const sweep = Math.max(0, 1 - Math.abs((tile.x + tile.y) - (((t - CHARGE) / 650) * 7 - 3.5)) * 1.4) * (t > CHARGE && t < CHARGE + 700 ? 1 : 0);
      tile.g.visible = p > 0 && end > 0;
      tile.g.position.set(lerp(tile.x + (a - .5) * 5, tile.x, e), lerp(WALL_Y + tile.y - 3 - b * 3, WALL_Y + tile.y, e), lerp(3 + c * 2, 1 - tile.x * tile.x * .09, e) - wave * .55);
      tile.g.rotation.set((1 - e) * 6 * (a - .5) - .12 + wave * (b - .5), (1 - e) * 6 * (b - .5) + tile.x * .17, (1 - e) * 4 * (c - .5));
      const lock = seg(t, start + 520, start + 800), flash = lock > 0 && lock < 1 ? 1 - lock : 0;
      tile.m.material.opacity = (.5 + flash * .3 + wave * .5 + sweep * .35 + charge * .12 * (1 - seg(t, BACK, BACK + 600))) * end * Math.min(1, p * 3);
      tile.m.material.emissiveIntensity = .24 + flash * .7 + wave * .55 + sweep * .6 + charge * (1 - seg(t, BACK, BACK + 700)) * .2;
      tile.line.material.opacity = (.5 + flash + wave + sweep) * end * Math.min(1, p * 3);
    });
    // 攻撃：中央の1体が壁へ突っ込む
    const lunge = inn(seg(t, STRIKE - 380, STRIKE)), back = out(seg(t, STRIKE, STRIKE + 450));
    foes.forEach((f, i) => {
      const attacker = i === (foes.length > 1 ? 1 : 0), press = attacker ? lunge * (1 - back) : 0;
      const struck = seg(t, f.at, f.at + 150), crack = seg(t, f.at + 150, f.at + 1250);
      const quake = seg(t, f.at - 80, f.at + 150) * (t < f.at + 150 ? 1 : 0);
      f.card.opacity(t < f.at + 150 ? io(seg(t, 0, 350)) : 0);
      f.card.position.set(f.p.x * (1 - press * .3) + Math.sin(t / 17) * .09 * quake, f.p.y - press * 2.0 + Math.cos(t / 23) * .06 * quake, .1 + press * 1.5);
      f.card.rotation.set(-press * .6, 0, press * .2 + Math.sin(t / 29) * .12 * quake);
      f.sh(f.card.position.x + f.card.position.z * .1, f.card.position.y - f.card.position.z * .15, CW * f.k * 1.5, CH * f.k * 1.35, t < f.at + 150 ? .5 : 0);
      // 光の槍：壁の中心から、狙う札へ
      const from = V(mid, WALL_Y + .6, 1.2), to = V(f.p.x, f.p.y, .15), shoot = out(seg(t, f.at - 130, f.at + 40)), gone = seg(t, f.at + 150, f.at + 550);
      const tip = from.clone().lerp(to, shoot), len = tip.distanceTo(from);
      f.spear.visible = shoot > 0 && gone < 1;
      if (f.spear.visible && len > .01) { f.spear.position.copy(from).lerp(tip, .5); f.spear.scale.set(1 - gone * .8, len, 1 - gone * .8); f.spear.quaternion.setFromUnitVectors(V(0, 1, 0), tip.clone().sub(from).normalize()); f.spear.material.opacity = (1 - gone) * end; ps.put(tip.x, tip.y, tip.z + .1, .8 * (1 - gone), [3, 3, 3], 1 - gone); }
      if (struck > 0 && crack < 1) shake = Math.max(shake, .09 * (1 - crack));
      f.shards.forEach(h => {
        h.m.visible = t >= f.at + 150 && crack < 1;
        if (!h.m.visible) return;
        const [a, b, c] = h.s, d = out(crack) * (1 + a * 2.4), n = Math.hypot(h.cx, h.cy) || 1;
        h.m.position.set(f.p.x + (h.cx + h.cx / n * d) * f.k, f.p.y + (h.cy + h.cy / n * d) * f.k + d * .25 - crack * crack * (1.2 + b), .15 + (c - .2) * d);
        h.m.rotation.set(crack * (a - .5) * 14, crack * (b - .5) * 14, crack * (c - .5) * 9);
        h.m.scale.setScalar(f.k); h.m.material.opacity = 1 - seg(crack, .55, 1);
      });
      const boom = seg(t, f.at + 120, f.at + 800);
      if (boom > 0 && boom < 1) for (let n = 0; n < 46; n++) { const [a, b, c] = SEEDS[(i * 46 + n + 20) % 400], g = a * 6.28, r = out(boom) * (.3 + b * 1.5), col = n % 3 === 0 ? [3, 1.8, 2.6] : n % 3 === 1 ? [1.6, 2.8, 3] : [3, 2.8, 1.6]; ps.put(f.p.x + Math.cos(g) * r, f.p.y + Math.sin(g) * r, .2 + c, .05 + c * .1, col, 1 - boom); }
    });
    // 受け止めた瞬間と、溜まる光
    if (hit > 0 && hit < 1) { shake = Math.max(shake, .1 * (1 - hit)); ps.put(mid, WALL_Y + .75, 1.4, 2 * out(hit), [2.2, 2.6, 3.2], (1 - hit) * .55); }
    const gather = io(seg(t, STRIKE + 100, BACK)) * (1 - seg(t, BACK + 500, BACK + 900));
    if (gather > 0) { ps.put(mid, WALL_Y + .6, 1.3, 1.1 * gather, [2.4, 2.6, 3], .6 * gather); for (let i = 0; i < 90; i++) { const [a, b, c] = SEEDS[200 + i], f = (clock * (1.2 + c) + b) % 1, g = a * 6.28, r = (1 - f) * 2.6; ps.put(mid + Math.cos(g) * r, WALL_Y + .6 + Math.sin(g) * r * .6, 1.2, .04 + c * .07, [2.2, 2.6, 3], gather * f); } }
    // 天から降る聖なる光の粒
    const holy = io(seg(t, 300, 1200)) * end;
    for (let i = 0; i < 80; i++) { const [a, b, c] = SEEDS[300 + i], f = (clock * (.1 + c * .12) + b) % 1; ps.put((a - .5) * 5.6, 4.4 - f * 6.4, .5 + c, .03 + c * .08, [2.4, 2.4, 2.8], holy * Math.sin(f * Math.PI) * .7); }
    ps.end();
    pop(t, 0, 1.4);
    st.render(shake);
  };
  return { ratio: LIGHT ? 1 : 1.75, layout: st.layout, draw, end: FADE_AT + FADE };
}
