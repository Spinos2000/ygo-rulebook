// 光の護封剣（3D・手作り）。天が白く裂け → 大きな光の剣が相手の場へ次々と勢いよく突き刺さり、剣どうしを光の帯が結んで檻になる
// → 裏側のモンスターは表になって、檻の中で動けない
import { THREE , LIGHT } from './lab-3d.js';
import { seg, io, out, inn, lerp, SEEDS, FADE_AT, FADE } from './lab-common.js';
import { begin, debris, stage, tex, makeCard, shadow, mist, CW, CH, cardFace, cardBack, table, at3d, rectIn, V } from './lab-momo.js?v=20261204204445';

const FIRST = 800, STEP = 330, BIND = 2800, FLIP = 3200;
function sword() {
  const g = new THREE.Group();
  const light = new THREE.MeshStandardMaterial({ color: 0xfff2b0, emissive: 0xffd860, emissiveIntensity: 1.25, metalness: .8, roughness: .12, transparent: true });
  const core = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4d0, emissiveIntensity: 2.2, transparent: true });
  const add = (geo, m, y, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(0, y, z); g.add(o); return o; };
  const s = new THREE.Shape(); [[0, 0], [.16, .34], [.12, 2], [-.12, 2], [-.16, .34]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath();
  const blade = new THREE.ExtrudeGeometry(s, { depth: .02, bevelEnabled: true, bevelSize: .03, bevelThickness: .035, bevelSegments: 1 }); blade.translate(0, 0, -.01); add(blade, light, 0);
  add(new THREE.BoxGeometry(.035, 1.55, .1), core, 1.15);
  const guard = new THREE.Shape(); [[-.55, .2], [-.34, 0], [-.1, .04], [0, -.08], [.1, .04], [.34, 0], [.55, .2], [.3, .13], [.1, .17], [-.1, .17], [-.3, .13]].forEach(([x, y], i) => (i ? guard.lineTo(x, y) : guard.moveTo(x, y))); guard.closePath();
  const gg = new THREE.ExtrudeGeometry(guard, { depth: .08, bevelEnabled: true, bevelSize: .015, bevelThickness: .015 }); gg.translate(0, 0, -.04); add(gg, light, 2);
  add(new THREE.CylinderGeometry(.045, .055, .46, 12), light, 2.4); for (let i = 0; i < 5; i++) add(new THREE.TorusGeometry(.056, .011, 6, 20), core, 2.22 + i * .09).rotation.x = Math.PI / 2;
  add(new THREE.OctahedronGeometry(.13), core, 2.75); add(new THREE.TorusGeometry(.17, .018, 8, 32), light, 2.75);
  g.opacity = a => { light.opacity = core.opacity = a; g.visible = a > 0; };
  return g;
}
export function build(ctx) {
  begin(ctx);
  const st = stage(ctx), { scene } = st;
  const sky = mist(scene, 0x101030, 0xc8b060);
  let foes = [];
  if (table) { const S = table.__duel.state; foes = S.players[1].mzone.filter(u => u !== null).map(u => ({ code: S.cards[u].code, p: at3d(rectIn(`#board [data-uid="${u}"]`)) })).filter(f => f.p); }
  const list = foes.length ? foes : [['4041', -1.2], ['4983', 0], ['5504', 1.2]].map(([code, x]) => ({ code, p: { x, y: 1.5, w: CW } }));
  const cy = list.reduce((a, f) => a + f.p.y, 0) / list.length;
  const back = tex(cardBack());
  const cards = list.map(({ code, p }) => { const c = makeCard(tex(cardFace(code)), back); scene.add(c); return { c, p, k: p.w / CW, sh: shadow(scene, st.dot) }; });
  const spots = [[-2.05, -.85, 0], [-1.05, .55, 1], [0, -1.05, 2], [1.05, .55, 3], [2.05, -.85, 4]];
  const order = [0, 4, 1, 3, 2];
  const swords = spots.map(([x, dy, i]) => { const s = sword(); scene.add(s); return { s, x, y: cy + dy, at: FIRST + order.indexOf(i) * STEP, lean: -x * .09 }; });
  const bands = swords.slice(1).map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1, 8, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.2, 1), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(m); return m; });
  const bands2 = bands.map(m => { const c = m.clone(); c.material = m.material.clone(); scene.add(c); return c; });
  const ps = st.particles(560);

  const pop = debris(scene, { at: FIRST + 4 * STEP, shape: 'gem', colors: [0xfff0a0, 0xffd050], glow: .8, size: .12 }); // 威力の飛び出し
  const draw = t => {
    const clock = performance.now() / 1000, end = 1 - io(seg(t, FADE_AT, FADE_AT + FADE));
    sky(.5 * io(seg(t, 0, 800)) * end, clock);
    ps.begin();
    let shake = 0;
    // 天の裂け目
    const rift = io(seg(t, 200, 700)) * (1 - seg(t, BIND, BIND + 700));
    for (let i = 0; i < 60; i++) { const [a, b] = SEEDS[i]; ps.put((a - .5) * 5, 4.1 + (b - .5) * .35 + Math.sin(a * 9 + clock * 3) * .08, .8, .5 * rift * (1 - Math.abs(a - .5)), [2.6, 2.4, 1.7], rift * .55); }
    swords.forEach((w, i) => {
      const p = inn(seg(t, w.at - 260, w.at)), after = t - w.at, wob = after > 0 ? Math.sin(after / 24) * .09 * Math.max(0, 1 - after / 500) : 0;
      w.s.opacity(p > 0 ? end : 0);
      // 刃先は盤に沈み、柄は少し手前へ
      w.s.position.set(w.x + w.lean * (1 - p) * 4, w.y + (1 - p) * 7 - .2, -.12 + (1 - p) * 2);
      w.s.rotation.set(.38 + wob, Math.sin(clock * 1.2 + i) * .08, w.lean * .6 + wob);
      w.s.scale.setScalar(.98);
      const hit = seg(t, w.at, w.at + 450);
      if (hit > 0 && hit < 1) { shake = Math.max(shake, .09 * (1 - hit)); ps.put(w.x, w.y - .2, .2, 1.5 * out(hit), [3, 2.6, 1.4], (1 - hit) * .7); for (let n = 0; n < 30; n++) { const [a, b, c] = SEEDS[(i * 30 + n + 80) % 400], g = a * 6.28, r = out(hit) * (.2 + b * 1.1); ps.put(w.x + Math.cos(g) * r, w.y - .2 + Math.sin(g) * r * .55, .1 + Math.sin(hit * Math.PI) * c, .05 + c * .08, [3, 2.5, 1.1], 1 - hit); } }
      // 降る途中の光の尾
      if (p > 0 && p < 1) for (let n = 1; n < 9; n++) ps.put(w.s.position.x, w.s.position.y + 2.6 + n * .28, w.s.position.z, .3 - n * .026, [3, 2.6, 1.3], 1 - n / 9);
    });
    // 剣を結ぶ光の帯
    [bands, bands2].forEach((set, k) => set.forEach((m, i) => {
      const a = swords[i], b = swords[i + 1], grow = out(seg(t, BIND + i * 90, BIND + 500 + i * 90));
      const h = k ? 1.85 : .85, from = V(a.x - a.lean * .6 * h, a.y - .2 + h, .35 + k * .25), to = V(b.x - b.lean * .6 * h, b.y - .2 + h, .35 + k * .25), tip = from.clone().lerp(to, grow), len = tip.distanceTo(from);
      m.visible = grow > 0 && len > .01;
      if (m.visible) { m.position.copy(from).lerp(tip, .5); m.scale.set(1 + .5 * Math.sin(clock * 9 + i + k), len, 1 + .5 * Math.sin(clock * 9 + i + k)); m.quaternion.setFromUnitVectors(V(0, 1, 0), tip.clone().sub(from).normalize()); m.material.opacity = (.65 + .3 * Math.sin(clock * 6 + i)) * end; }
    }));
    // 裏から表へ返され、檻の中で震える
    cards.forEach((c, i) => {
      const f = io(seg(t, FLIP + i * 130, FLIP + 700 + i * 130)), bind = seg(t, BIND, BIND + 400);
      c.c.opacity(io(seg(t, 0, 350)) * end);
      c.c.position.set(c.p.x + Math.sin(t / 29 + i * 2) * .018 * bind, c.p.y, .12 + Math.sin(f * Math.PI) * .9);
      c.c.rotation.set(0, (1 - f) * Math.PI, Math.sin(t / 37 + i) * .025 * bind); c.c.scale.setScalar(c.k);
      c.sh(c.c.position.x + .08, c.c.position.y - .14, CW * c.k * 1.5, CH * c.k * 1.35, .5 * end);
    });
    for (let i = 0; i < 110; i++) { const [a, b, c] = SEEDS[200 + i], f = (clock * (.1 + c * .15) + b) % 1; ps.put((a - .5) * 5.4, cy - 1.5 + f * 3.6, .4 + c, .03 + c * .06, [2.8, 2.4, 1.2], Math.sin(f * Math.PI) * .8 * io(seg(t, 600, 1500)) * end); }
    ps.end();
    pop(t, 0, cy);
    st.render(shake);
  };
  return { ratio: LIGHT ? 1 : 1.75, layout: st.layout, draw, end: FADE_AT + FADE };
}
