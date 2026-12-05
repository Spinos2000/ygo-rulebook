// ディメンション・マジック（3D・手作り）。背後から両開きの棺が現れて魔法使いを封じ、鎖が棺に沿って巻きつき、ナイフが刺さる
// → すき間から光が四方に散り、鎖が巻き取られて扉が開き、呼ばれた魔法使いが出る（鎖は先輩が「完璧」と言った2Dの動きに合わせる）
import { THREE , LIGHT } from './lab-3d.js';
import { seg, io, out, inn, lerp, SEEDS, FADE_AT, FADE } from './lab-common.js';
import { begin, debris, stage, tex, makeCard, shadow, mist, CW, CH, cardFace, cardBack, table, at3d, rectIn, movingCards, V } from './lab-momo.js?v=20261205230933';

const RISE = 300, SHUT = 1500, CHAIN = 2000, KNIFE = 2800, OPEN = 4100, OUT = 4500;
const OUTLINE = [[-.28, 1.15], [.28, 1.15], [.7, .45], [.34, -1.2], [-.34, -1.2], [-.7, .45]];
/** 棺の、高さ y でのふちの x */
const edgeX = y => (y > .45 ? lerp(.7, .28, (y - .45) / .7) : lerp(.34, .7, (y + 1.2) / 1.65));

function coffin() {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x2a0c14, metalness: .45, roughness: .35, transparent: true });
  const inner = new THREE.MeshStandardMaterial({ color: 0x5a0e1c, roughness: .8, transparent: true });
  const gold = new THREE.MeshStandardMaterial({ color: 0xe0b050, metalness: 1, roughness: .24, transparent: true });
  const gem = new THREE.MeshStandardMaterial({ color: 0x20040a, emissive: 0xff2850, emissiveIntensity: 1.4, transparent: true });
  const shape = pts => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
  const slab = (pts, d, m, z) => { const o = new THREE.Mesh(new THREE.ExtrudeGeometry(shape(pts), { depth: d, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 2 }), m); o.position.z = z; return o; };
  const rim = pts => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y]) => V(x, y, 0)), true, 'catmullrom', .02), 120, .028, 8, true), gold);
  g.add(slab(OUTLINE, .08, wood, -.3), slab(OUTLINE.map(([x, y]) => [x * .86, y * .9]), .02, inner, -.2));
  const back = rim(OUTLINE); back.position.z = -.2; g.add(back);
  const doors = [-1, 1].map(s => {
    const pivot = new THREE.Group(); pivot.position.set(s * .7, 0, .08);
    const half = (s < 0 ? [[-.28, 1.15], [0, 1.15], [0, -1.2], [-.34, -1.2], [-.7, .45]] : [[0, 1.15], [.28, 1.15], [.7, .45], [.34, -1.2], [0, -1.2]]).map(([x, y]) => [x - s * .7, y]);
    pivot.add(slab(half, .1, wood, 0));
    const trim = rim(half); trim.position.z = .13; pivot.add(trim);
    const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x - s * .7, y, z); pivot.add(o); return o; };
    add(new THREE.BoxGeometry(.05, 1.2, .04), gold, s * .09, -.1, .15); add(new THREE.BoxGeometry(.22, .05, .04), gold, s * .1, .18, .16);
    add(new THREE.OctahedronGeometry(.075, 1), gem, s * .25, .55, .16).scale.z = .6;
    add(new THREE.TorusGeometry(.1, .018, 8, 28), gold, s * .25, .55, .15);
    for (const [x, y] of [[.18, 1.0], [.5, .45], [.26, -1.0], [.14, -.55]]) add(new THREE.SphereGeometry(.035, 12, 10), gold, s * x, y, .15);
    for (const k of [0, 1, 2]) add(new THREE.TorusGeometry(.12 + k * .05, .012, 6, 20, Math.PI * .7), gold, s * .24, -.35 - k * .12, .14).rotation.z = s < 0 ? 2.4 : -.5;
    g.add(pivot); return { pivot, s };
  });
  g.opacity = a => { g.traverse(o => { if (o.material) o.material.opacity = a; }); g.visible = a > 0; };
  return { g, doors };
}
/** 鎖：道に沿って輪を並べ、滑るように巻きつく／巻き取られる。背後から回り、前で棺のふちに沿う */
function chain(scene, side) {
  const X = x => x * side;
  const path = new THREE.CatmullRomCurve3([V(X(-.1), 1.35, -.6), V(X(-1.1), 1.0, -.35), V(X(-edgeX(.7) - .06), .72, .1), V(X(-.25), .35, .34), V(X(.25), -.15, .34), V(X(edgeX(-.55) + .06), -.55, .1), V(X(.9), -.9, -.35), V(X(.1), -1.0, -.6)]);
  const steel = new THREE.MeshStandardMaterial({ color: 0xc8d0dc, metalness: 1, roughness: .26, transparent: true });
  const geo = new THREE.TorusGeometry(.068, .02, 8, 20), n = Math.floor(path.getLength() / .095);
  const links = Array.from({ length: n }, () => { const m = new THREE.Mesh(geo, steel); m.scale.x = 1.45; scene.add(m); return m; });
  const q = new THREE.Quaternion(), twist = new THREE.Quaternion();
  return {
    steel,
    set(head, tail, jit, origin, k) {
      links.forEach((m, i) => {
        const u = head - i / n;
        m.visible = u >= tail && u >= 0 && u <= 1;
        if (!m.visible) return;
        const p = path.getPointAt(u), tg = path.getTangentAt(u);
        m.position.set(origin.x + p.x * k + Math.sin(i * 7 + performance.now() / 20) * jit, origin.y + p.y * k, origin.z + p.z * k);
        q.setFromUnitVectors(V(1, 0, 0), tg); twist.setFromAxisAngle(V(1, 0, 0), i % 2 ? Math.PI / 2 : 0); m.quaternion.copy(q).multiply(twist); m.scale.set(1.45 * k, k, k);
      });
    },
  };
}
function knife() {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0xe8eef6, metalness: 1, roughness: .14, transparent: true });
  const grip = new THREE.MeshStandardMaterial({ color: 0x2a0a12, roughness: .7, transparent: true });
  const gold = new THREE.MeshStandardMaterial({ color: 0xe0b050, metalness: 1, roughness: .3, transparent: true });
  const add = (geo, m, y) => { const o = new THREE.Mesh(geo, m); o.position.y = y; g.add(o); return o; };
  add(new THREE.ConeGeometry(.07, .62, 4), steel, .31).rotation.x = Math.PI; g.children[0].scale.z = .35;
  add(new THREE.BoxGeometry(.24, .045, .07), gold, .64); add(new THREE.CylinderGeometry(.03, .036, .26, 10), grip, .79); add(new THREE.SphereGeometry(.05, 12, 10), gold, .95);
  g.opacity = a => { g.traverse(o => { if (o.material) o.material.opacity = a; }); g.visible = a > 0; };
  return g;
}

export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene } = st;
  const veil = mist(scene, 0x12020c, 0x4a1048);
  let from = { x: -1.1, y: -.7 }, code = '4041', old = '5649';
  if (table) {
    const S = table.__duel.state, u = S.players[0].mzone.find(u => u !== null && S.cards[u].enteredTurn === S.turn);
    if (u !== undefined && u !== null) { code = S.cards[u].code; const p = at3d(rectIn(`#board [data-uid="${u}"]`)); if (p) from = p; }
    const m = movingCards()[0]; if (m) old = m.code;
  }
  const back = tex(cardBack());
  const mage = makeCard(tex(cardFace(old)), back), born = makeCard(tex(cardFace(code)), back); scene.add(mage, born);
  const box = coffin(); scene.add(box.g);
  const chains = [chain(scene, 1), chain(scene, -1)];
  const knives = [[-.42, .62, -2.3], [.46, -.22, .85], [.4, .75, 2.4], [-.36, -.5, -.7]].map(([x, y, a]) => { const k = knife(); scene.add(k); return { k, x, y, a }; });
  const rays = Array.from({ length: 22 }, (_, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(i % 5 === 2 ? 1.4 : 2.6, i % 5 === 2 ? 1 : 2.1, i % 5 === 2 ? 3 : 1.2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: tex(rayCanvas()) })); m.geometry.translate(0, .5, 0); scene.add(m); return m; });
  const sh = shadow(scene, st.dot);
  const ps = st.particles(420);
  const K = 1.28, O = V(from.x * .5, from.y * .4 + .3, .75);

  const pop = debris(scene, { at: OPEN, shape: 'splinter', colors: [0x7a4a28, 0xd8a840, 0x3a2010], size: .2 }); // 威力の飛び出し
  const draw = t => {
    const clock = performance.now() / 1000, end = 1 - io(seg(t, FADE_AT + 400, FADE_AT + 400 + FADE));
    veil(.62 * io(seg(t, 0, 900)) * end, clock);
    ps.begin();
    let shake = 0;
    const rise = io(seg(t, RISE, RISE + 1100)), shut = inn(seg(t, SHUT, SHUT + 420)), open = out(seg(t, OPEN + 200, OPEN + 900)), gone = seg(t, OUT + 700, OUT + 1300);
    const quake = (t > OPEN - 500 && t < OPEN + 300 ? 1 : 0) * Math.sin(t / 16) * .04;
    box.g.opacity(rise * (1 - gone) * end);
    box.g.position.set(O.x + quake, lerp(O.y - 1.6, O.y, rise), lerp(-.2, O.z, rise));
    box.g.scale.setScalar(K * lerp(.45, 1, rise)); box.g.rotation.set(-.1, Math.sin(clock * .8) * .1 * (1 - shut), quake);
    box.doors.forEach(d => { d.pivot.rotation.y = d.s * (lerp(2.2, 0, shut) + open * 2.1); });
    if (t > SHUT + 400 && t < SHUT + 650) shake = .07;
    // 封じられる魔法使い
    const inside = io(seg(t, RISE + 800, SHUT));
    mage.opacity(t < SHUT + 420 ? io(seg(t, 0, 300)) : 0);
    mage.position.set(lerp(from.x, O.x, inside), lerp(from.y, O.y, inside), lerp(.1, O.z, inside)); mage.rotation.y = Math.sin(inside * Math.PI) * .8;
    sh(O.x + .2, O.y - 1.35 * K, 2, .7, .5 * rise * (1 - gone) * end);
    // 鎖：背後から巻きつき、後で先頭の方向へジャリジャリ巻き取られる
    chains.forEach((c, i) => {
      const w = io(seg(t, CHAIN + i * 150, CHAIN + 800 + i * 150)), u = seg(t, OPEN - 650 + i * 120, OPEN + 250 + i * 120);
      c.steel.opacity = end;
      c.set(w + u * 1.05, u * 1.05, (w > 0 && w < 1) || (u > 0 && u < 1) ? .012 : 0, V(O.x + quake, O.y, O.z), K);
    });
    knives.forEach((n, i) => {
      const at = KNIFE + i * 160, p = inn(seg(t, at - 200, at)), wob = t > at ? Math.sin((t - at) / 22) * .18 * Math.max(0, 1 - (t - at) / 450) : 0, fade = seg(t, OPEN - 650, OPEN - 250);
      const dir = V(-Math.sin(n.a), Math.cos(n.a), 1.15).normalize(), far = (1 - p) * 4 + fade * 1.5;
      n.k.opacity(p > 0 ? 1 - fade : 0);
      n.k.position.set(O.x + n.x * K + dir.x * far, O.y + n.y * K + dir.y * far, O.z + .12 + dir.z * far);
      n.k.quaternion.setFromUnitVectors(V(0, 1, 0), dir); n.k.rotateZ(wob);
      const hit = seg(t, at, at + 260);
      if (hit > 0 && hit < 1) { shake = Math.max(shake, .05 * (1 - hit)); ps.put(O.x + n.x * K, O.y + n.y * K, O.z + .3, .9 * out(hit), [3, 1, 1.6], 1 - hit); }
    });
    // すき間から四方へ光
    const shine = io(seg(t, OPEN - 300, OPEN + 500)) * (1 - seg(t, OUT + 300, OUT + 1000));
    rays.forEach((m, i) => {
      const [a, b] = SEEDS[i + 40];
      m.visible = shine > 0; m.position.set(O.x, O.y + (b - .5) * 1.2, O.z + .2); m.rotation.z = i / rays.length * Math.PI * 2 + (a - .5) * .25 + clock * .12;
      m.scale.set(.16 + a * .22, (1.6 + b * 2) * shine, 1); m.material.opacity = shine * .75 * end;
    });
    if (shine > 0) ps.put(O.x, O.y, O.z + .35, 1.6 * shine, [2.8, 2.4, 1.6], .5 * shine);
    // 呼ばれた魔法使いが棺から出る
    const appear = seg(t, OUT, OUT + 900), a = io(appear);
    born.opacity(appear > 0 ? Math.min(1, appear * 4) * end : 0);
    born.position.set(lerp(O.x, from.x, io(seg(t, OUT + 600, OUT + 1300))), lerp(O.y, from.y, io(seg(t, OUT + 600, OUT + 1300))), lerp(O.z, .1, io(seg(t, OUT + 700, OUT + 1300))) + Math.sin(a * Math.PI) * 1.1);
    born.rotation.y = (1 - out(appear)) * Math.PI * 2; born.scale.setScalar(lerp(.7, 1, a) + Math.sin(a * Math.PI) * .5);
    for (let i = 0; i < 90; i++) { const [x, y, c] = SEEDS[i + 200], f = (clock * (.2 + c * .25) + y) % 1, g = x * 6.28 + f * 3; ps.put(O.x + Math.cos(g) * (1.3 + c), O.y - 1.4 + f * 3.2, O.z + Math.sin(g) * .6, .03 + c * .06, i % 3 ? [1.8, .7, 2.6] : [2.8, 1, 1.4], io(seg(t, 500, 1400)) * end * Math.sin(f * Math.PI) * .8); }
    ps.end();
    pop(t, O.x, O.y);
    st.render(shake);
  };
  return { ratio: LIGHT ? 1 : 1.75, layout: st.layout, draw, end: FADE_AT + FADE };
}
function rayCanvas() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 256, 0, 0);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.55, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.beginPath(); x.moveTo(30, 256); x.lineTo(2, 0); x.lineTo(62, 0); x.lineTo(34, 256); x.fill(); return c;
}
