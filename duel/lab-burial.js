// 早すぎた埋葬（3D・手作り）。命（800LP）の赤い光が墓へ吸われる → 土が割れて古い墓石がせり上がり → 土の中から腕のような根がカードを
// つかんで無理やり引き上げる → 土を振りまきながら場へ放り出す
import { THREE , LIGHT } from './lab-3d.js';
import { seg, io, out, inn, lerp, SEEDS, FADE_AT, FADE } from './lab-common.js';
import { begin, debris, stage, tex, canvas, makeCard, shadow, mist, CW, CH, cardFace, cardBack, table, at3d, rectIn, V } from './lab-momo.js?v=20261205230933';

const PAY = 300, CRACK = 1200, DRAG = 2300, THROW = 3500, LAND = 4200;
function stoneCanvas() {
  const c = canvas(256, 256), x = c.getContext('2d'); x.fillStyle = '#7a7c84'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 700; i++) { const [a, b, d] = SEEDS[i % 400]; x.fillStyle = i % 2 ? 'rgba(40,42,50,.35)' : 'rgba(200,204,214,.22)'; x.beginPath(); x.arc((a * 977 + i * 13) % 256, (b * 613 + i * 7) % 256, 1 + d * 3.4, 0, 7); x.fill(); }
  x.strokeStyle = '#2e3038'; x.lineWidth = 3; for (let k = 0; k < 4; k++) { let px = 40 + k * 58, py = 0; x.beginPath(); x.moveTo(px, py); for (let n = 0; n < 6; n++) { px += (SEEDS[k * 9 + n][0] - .5) * 40; py += 22 + SEEDS[k * 9 + n][1] * 24; x.lineTo(px, py); } x.stroke(); }
  return c;
}
export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene } = st;
  const night = mist(scene, 0x07040e, 0x2c3a30);
  let gy = { x: 1.25, y: -.9 }, to = { x: -.4, y: -.5, w: CW }, code = '4983';
  if (table) {
    const S = table.__duel.state, u = S.players[0].mzone.find(u => u !== null && S.cards[u].enteredTurn === S.turn);
    const g = at3d(rectIn('[data-pile="0:gy"]')); if (g) gy = g;
    if (u !== undefined && u !== null) { code = S.cards[u].code; const p = at3d(rectIn(`#board [data-uid="${u}"]`)); if (p) to = p; }
  }
  const stoneMap = tex(stoneCanvas());
  const stone = new THREE.MeshStandardMaterial({ map: stoneMap, bumpMap: stoneMap, bumpScale: 5, roughness: .88, metalness: .08, transparent: true });
  const dirt = new THREE.MeshStandardMaterial({ color: 0x4a3222, roughness: .95, flatShading: true, transparent: true });
  const root = new THREE.MeshStandardMaterial({ color: 0x8a6a42, roughness: .85, flatShading: true, transparent: true });
  // 墓石（丸い頭と十字の彫り）と、まわりの小さな石
  const s = new THREE.Shape(); s.moveTo(-.55, -.7); s.lineTo(-.55, .45); s.quadraticCurveTo(-.55, 1, 0, 1); s.quadraticCurveTo(.55, 1, .55, .45); s.lineTo(.55, -.7); s.closePath();
  const tomb = new THREE.Group();
  const slab = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .24, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 2 }), stone); tomb.add(slab);
  for (const [w, h, y] of [[.13, .72, .24], [.46, .13, .42]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, .07), new THREE.MeshStandardMaterial({ color: 0x4a4c56, roughness: .8, transparent: true })); m.position.set(0, y, .31); tomb.add(m); }
  scene.add(tomb);
  // 土くれ
  const clods = Array.from({ length: 60 }, (_, i) => { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(.05 + SEEDS[i][3] * .11), dirt); scene.add(m); return m; });
  // すり鉢に掘れた墓穴と、まわりに盛られた土くれ
  const pit = new THREE.LatheGeometry([[0, -.55], [.45, -.45], [.82, -.2], [1, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 40); pit.rotateX(Math.PI / 2);
  const hole = new THREE.Mesh(pit, new THREE.MeshBasicMaterial({ color: 0x050302, transparent: true, depthWrite: false, side: THREE.DoubleSide })); scene.add(hole);
  const soil = new THREE.MeshStandardMaterial({ color: 0x4a3624, roughness: .95, flatShading: true, transparent: true });
  for (let i = 0; i < 38; i++) { const [p, q, r] = SEEDS[i + 90], g = i / 38 * Math.PI * 2 + p * .2, o = new THREE.Mesh(new THREE.DodecahedronGeometry(.08 + q * .09), soil); o.position.set(Math.cos(g) * (1.02 + r * .1), Math.sin(g) * (1.02 + r * .1), .02 + q * .06); o.rotation.set(p * 6, q * 6, r * 6); hole.add(o); }
  const card = makeCard(tex(cardFace(code)), tex(cardBack())); scene.add(card);
  const sh = shadow(scene, st.dot);
  // 根の腕：先が細くなる、節くれた管
  const arms = Array.from({ length: 5 }, (_, i) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), root); m.frustumCulled = false; scene.add(m); return { m, a: i / 5 * Math.PI * 2 + .4, s: SEEDS[90 + i] }; });
  const ps = st.particles(420);
  const heart = (table && at3d(rectIn('#hand0'))) || { x: 0, y: -3.8 };

  const pop = debris(scene, { at: CRACK, shape: 'rock', colors: [0x5a4430, 0x8a8478, 0x302418] }); // 威力の飛び出し
  const draw = t => {
    const clock = performance.now() / 1000, end = 1 - io(seg(t, FADE_AT, FADE_AT + FADE));
    night(.62 * io(seg(t, 0, 900)) * end, clock);
    ps.begin();
    let shake = 0;
    // 命の光が墓へ
    for (let i = 0; i < 90; i++) { const [a, b, c] = SEEDS[i], p = seg(t, PAY + a * 700, PAY + a * 700 + 800); if (p <= 0 || p >= 1) continue; const e = io(p); ps.put(lerp(heart.x + (b - .5) * 1.6, gy.x, e) + Math.sin(p * Math.PI) * (c - .5) * 2.4, lerp(heart.y, gy.y, e) + Math.sin(p * Math.PI) * .9, .6 + Math.sin(p * Math.PI) * c, .07 + c * .1, [3, .35, .45], Math.sin(p * Math.PI)); }
    const open = out(seg(t, CRACK, CRACK + 600)), close = io(seg(t, LAND, LAND + 700));
    hole.position.set(gy.x, gy.y, .08); hole.scale.set(1.3 * open * (1 - close), .85 * open * (1 - close), 1); hole.material.opacity = .95 * end; soil.opacity = end;
    // 墓石がせり上がる
    const up = out(seg(t, CRACK + 100, CRACK + 800));
    tomb.visible = up > 0 && end > 0; stone.opacity = end;
    tomb.position.set(Math.min(2.1, gy.x + .15), gy.y + .35 - (1 - up) * 1.1, .2 + up * .25); tomb.rotation.set(-.42, -.28 + Math.sin(t / 30) * .03 * (up < 1 ? 1 : 0), -.1); tomb.scale.set(1.3, 1.3 * Math.max(.05, up), 1.3);
    if (t > CRACK && t < CRACK + 800) shake = .07 * (1 - seg(t, CRACK, CRACK + 800));
    // カードを引き上げる → 場へ放る
    const pull = seg(t, DRAG, THROW), jerk = pull > 0 && pull < 1 ? Math.abs(Math.sin(pull * Math.PI * 5)) * .12 : 0, lift = io(pull), fly = seg(t, THROW, LAND), e = out(fly);
    const hx = gy.x, hy = gy.y + lift * .5 + jerk, hz = lerp(.05, 1.5, lift);
    const x = lerp(hx, to.x, e), y = lerp(hy, to.y, e), z = lerp(hz, .1, inn(fly)) + Math.sin(fly * Math.PI) * 1.2;
    const bounce = t > LAND && t < LAND + 450 ? Math.abs(Math.sin((t - LAND) / 140)) * .16 * (1 - (t - LAND) / 450) : 0;
    const k = (to.w / CW);
    card.opacity(pull > 0 ? Math.min(1, pull * 4) * end : 0);
    card.position.set(x + (pull < 1 ? Math.sin(t / 24) * .05 : 0), y + bounce, z + bounce);
    card.rotation.set((1 - fly) * -.5, fly * Math.PI * 2, (1 - fly) * Math.sin(t / 90) * .18 + Math.sin(fly * Math.PI) * -.4);
    card.scale.setScalar(k * (1 + Math.sin(fly * Math.PI) * .4));
    sh(card.position.x + card.position.z * .12, card.position.y - card.position.z * .18, CW * k * 1.6, CH * k * 1.4, card.visible ? Math.max(.1, .55 - card.position.z * .22) * end : 0);
    root.opacity = end;
    const reach = out(seg(t, DRAG - 500, DRAG + 100)), letGo = io(seg(t, THROW - 50, THROW + 500));
    arms.forEach((arm, i) => {
      const len = reach * (1 - letGo);
      arm.m.visible = len > .02;
      if (!arm.m.visible) return;
      const [a, b] = arm.s, base = V(gy.x + Math.cos(arm.a) * .95, gy.y + Math.sin(arm.a) * .65, .05);
      const grip = V(hx + Math.cos(arm.a) * .3, hy + Math.sin(arm.a) * .45, hz + .1);
      const tip = base.clone().lerp(grip, len);
      const mid = base.clone().lerp(tip, .5).add(V(Math.cos(arm.a) * .45 + Math.sin(clock * 6 + i) * .1, Math.sin(arm.a) * .3, .5 * a));
      const curve = new THREE.CatmullRomCurve3([base, mid, tip]);
      const g = new THREE.TubeGeometry(curve, 26, .15, 7), p = g.attributes.position;
      for (let n = 0; n < p.count; n++) { const seg_ = Math.floor(n / 8) / 26, c = curve.getPointAt(Math.min(1, seg_)), s2 = (1 - seg_ * .75) * (1 + .22 * Math.sin(seg_ * 38 + b * 9)); p.setXYZ(n, c.x + (p.getX(n) - c.x) * s2, c.y + (p.getY(n) - c.y) * s2, c.z + (p.getZ(n) - c.z) * s2); }
      g.computeVertexNormals(); arm.m.geometry.dispose(); arm.m.geometry = g;
    });
    clods.forEach((m, i) => {
      const [a, b, c] = SEEDS[i], born = i < 36 ? CRACK + a * 500 : DRAG + a * 1300, p = seg(t, born, born + 900);
      m.visible = p > 0 && p < 1;
      const g = b * 6.28, r = .4 + c * 1.3;
      m.position.set(gy.x + Math.cos(g) * r * p, gy.y + Math.sin(g) * r * p * .6 + Math.sin(p * Math.PI) * (.5 + a), .1 + Math.sin(p * Math.PI) * (.4 + c)); m.rotation.set(p * 9 * a, p * 7 * b, 0);
    });
    dirt.opacity = end;
    const hit = seg(t, LAND, LAND + 600);
    if (hit > 0 && hit < 1) { shake = Math.max(shake, .08 * (1 - hit)); for (let n = 0; n < 50; n++) { const [a, b, c] = SEEDS[n + 150], g = a * 6.28, r = out(hit) * (.4 + b * 1.4); ps.put(to.x + Math.cos(g) * r, to.y + Math.sin(g) * r * .6, .1 + c * .3, .1 + c * .16, [.7, .5, .3], 1 - hit); } }
    // 墓の上をただよう青白い鬼火
    for (let i = 0; i < 12; i++) { const [a, b, c] = SEEDS[i + 300]; ps.put(gy.x + (a - .5) * 3 + Math.sin(clock * (1 + c) + i) * .3, gy.y + (b - .5) * 2.6 + Math.cos(clock * (.8 + a) + i) * .25, .8, .2 + c * .18, [.5, 1.6, 2.2], .7 * io(seg(t, 600, 1500)) * end); }
    ps.end();
    pop(t, 0, -.6);
    st.render(shake);
  };
  return { ratio: LIGHT ? 1 : 1.75, layout: st.layout, draw, end: FADE_AT + FADE };
}
