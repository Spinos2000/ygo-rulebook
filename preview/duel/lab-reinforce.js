// 増援（3D）。合格した2Dの流れ：山札が光って震える → 扇形に開いて選ぶ → 選んだ1枚が雑に落ちる → 剣が勢いよく刺さる → 剣は光の玉になって消え、カードは手札へ
import { THREE } from './lab-3d.js';
import { seg, io, out, inn, lerp, SEEDS, FADE, fail } from './lab-common.js';
import { debris, stage, tex, canvas, makeCard, shadow, mist, CW, CH, cardFace, cardBack, table, at3d, rectIn } from './lab-momo.js?v=20261204184510';

const OPEN = 1700, PICKABLE = 2500;

/** 刀身の彫り：中央の溝と、古い文字のような刻み */
function runeCanvas() {
  const c = canvas(64, 512), x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 64, 0); g.addColorStop(0, '#5a6678'); g.addColorStop(.35, '#c8d2e0'); g.addColorStop(.5, '#8c98aa'); g.addColorStop(.65, '#c8d2e0'); g.addColorStop(1, '#5a6678');
  x.fillStyle = g; x.fillRect(0, 0, 64, 512);
  x.strokeStyle = '#2a3242'; x.lineWidth = 3;
  for (const px of [6, 58]) { x.beginPath(); x.moveTo(px, 0); x.lineTo(px, 512); x.stroke(); }
  x.lineWidth = 4; x.lineCap = 'round';
  for (let i = 0; i < 12; i++) { const y = 22 + i * 40, [a, b, d] = SEEDS[i + 7]; x.beginPath(); x.moveTo(32, y); x.lineTo(32, y + 28); x.moveTo(18 + a * 8, y + 4 + b * 8); x.lineTo(32, y + 14); x.lineTo(46 - d * 8, y + 4 + a * 14); if (i % 3 === 0) { x.moveTo(22, y + 26); x.lineTo(42, y + 22); } x.stroke(); }
  return c;
}
function sword() {
  const g = new THREE.Group();
  const std = (color, o) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: .22, transparent: true, ...o });
  const steel = std(0xe4ebf5, { roughness: .14 }), dim = std(0x8c98a8, { roughness: .35 }), gold = std(0xffc45a, { roughness: .26 }), bronze = std(0x8a5a16, { roughness: .4 });
  const leather = std(0x3a1218, { metalness: 0, roughness: .75 }), gem = std(0x300000, { metalness: .2, emissive: 0xff2840, emissiveIntensity: 1.6 });
  const add = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  const shape = pts => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
  const extr = (s, depth, b) => { const e = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 2 }); e.translate(0, 0, -depth / 2); return e; };
  // 刀身：先は鋭く、根元は少しくびれてから広がる
  add(extr(shape([[0, 0], [.1, .24], [.105, .9], [.09, 1.4], [.115, 1.6], [.085, 1.76], [-.085, 1.76], [-.115, 1.6], [-.09, 1.4], [-.105, .9], [-.1, .24]]), .018, .03), steel);
  const rune = new THREE.MeshStandardMaterial({ map: tex(runeCanvas()), metalness: .85, roughness: .3, transparent: true });
  for (const z of [.043, -.043]) { const p = add(new THREE.PlaneGeometry(.085, 1.32), rune, 0, .98, z); if (z < 0) p.rotation.y = Math.PI; }
  for (const s of [-1, 1]) add(extr(shape([[0, 0], [.07, .05], [.02, .17], [0, .1]]), .02, .008), dim, s * .09, 1.55).scale.x = s;
  // 鍔：翼のように反った左右の腕と、段になった飾り
  const wing = shape([[0, -.08], [.16, -.05], [.34, -.11], [.5, -.24], [.47, -.08], [.55, -.02], [.42, .02], [.45, .1], [.3, .06], [.16, .09], [0, .1]]);
  for (const s of [-1, 1]) {
    const w = add(extr(wing, .07, .018), gold, 0, 1.82); w.scale.x = s;
    for (const [px, py, len] of [[.2, 0, .2], [.31, -.02, .16], [.4, -.07, .1]]) { const feather = add(new THREE.CylinderGeometry(.007, .014, len, 8), bronze, s * px, 1.82 + py, .056); feather.rotation.z = s * 1.9; }
    add(new THREE.SphereGeometry(.035, 14, 10), gold, s * .5, 1.58);
  }
  add(extr(shape([[0, -.2], [.1, -.04], [.12, .1], [0, .16], [-.12, .1], [-.1, -.04]]), .1, .02), gold, 0, 1.82);
  for (const z of [.085, -.085]) { add(new THREE.TorusGeometry(.062, .014, 10, 28), bronze, 0, 1.84, z); const j = add(new THREE.OctahedronGeometry(.05, 1), gem, 0, 1.84, z); j.scale.set(1, 1.3, .6); }
  // 握り：革を斜めに巻き、金の輪でしめる
  add(new THREE.CylinderGeometry(.05, .062, .46, 18), leather, 0, 2.18);
  const helix = new THREE.CatmullRomCurve3(Array.from({ length: 90 }, (_, i) => { const v = i / 89, a = v * Math.PI * 2 * 7, r = lerp(.065, .054, v); return new THREE.Vector3(Math.cos(a) * r, 1.97 + v * .42, Math.sin(a) * r); }));
  add(new THREE.TubeGeometry(helix, 220, .009, 6), gold);
  for (const y of [1.95, 2.41]) { const r = add(new THREE.TorusGeometry(.065, .018, 10, 28), gold, 0, y); r.rotation.x = Math.PI / 2; }
  // 柄頭：台座に赤い宝石と、小さなとげ
  add(new THREE.CylinderGeometry(.09, .06, .09, 12), gold, 0, 2.47);
  add(new THREE.SphereGeometry(.1, 20, 14), bronze, 0, 2.58);
  for (const z of [.09, -.09]) add(new THREE.OctahedronGeometry(.045, 1), gem, 0, 2.58, z);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; add(new THREE.SphereGeometry(.018, 8, 8), gold, Math.cos(a) * .1, 2.58, Math.sin(a) * .1); }
  add(new THREE.ConeGeometry(.032, .11, 12), gold, 0, 2.72);
  g.opacity = a => { g.traverse(m => { if (m.material) m.material.opacity = a; }); g.visible = a > 0; };
  return g;
}
/** カードに入るひびと、刃が入った裂け目 */
function crackCanvas() {
  const c = canvas(256, 256), x = c.getContext('2d');
  x.translate(128, 128); x.lineCap = 'round';
  for (let i = 0; i < 11; i++) {
    let a = i / 11 * Math.PI * 2 + SEEDS[i][0] * .4, r = 6, px = 0, py = 0;
    for (let k = 0; k < 5; k++) { r += 12 + SEEDS[i * 5 + k][1] * 14; a += (SEEDS[i * 5 + k][2] - .5) * .6; const nx = Math.cos(a) * r, ny = Math.sin(a) * r; x.strokeStyle = 'rgba(20,8,2,.95)'; x.lineWidth = 7 - k * 1.2; x.beginPath(); x.moveTo(px, py); x.lineTo(nx, ny); x.stroke(); x.strokeStyle = 'rgba(255,244,210,.8)'; x.lineWidth = 1.4; x.beginPath(); x.moveTo(px + 3, py + 2); x.lineTo(nx + 3, ny + 2); x.stroke(); px = nx; py = ny; }
  }
  x.fillStyle = '#080301'; x.beginPath(); x.ellipse(0, 0, 30, 11, .6, 0, 7); x.fill();
  return c;
}

function main() {
  const st = stage(), { scene, camera, renderer } = st;
  const fog = mist(scene, 0x0a1430, 0x6a4a10);
  const back = tex(cardBack());
  const DECK = { x: 2.15, y: -2.6 };
  const deck = Array.from({ length: 14 }, (_, i) => { const c = makeCard(back, back); c.scale.setScalar(.85); scene.add(c); return c; });
  const deckShadow = shadow(scene, st.dot);
  const codes = ['5503', '5559', '4983', '4368', '5503']; // 戦士族
  const fan = codes.map(n => { const c = makeCard(tex(cardFace(n)), back); scene.add(c); return c; });
  const sw = sword(); scene.add(sw);
  // 卓の上に重ねる時（?board=1）はタップできないので、選んだカードが無くても自動で進める
  const chosenCode = (table && table.fx3dPicked()) || (new URLSearchParams(location.search).has('board') ? 'auto' : null);
  if (chosenCode) { fan[2].children[1].material.map = tex(cardFace(chosenCode)); }
  const crack = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.25), new THREE.MeshBasicMaterial({ map: tex(crackCanvas()), transparent: true, depthWrite: false })); crack.renderOrder = 2; scene.add(crack);
  const cardShadow = shadow(scene, st.dot), swordShadow = shadow(scene, st.dot);
  const ps = st.particles(420);

  const say = document.getElementById('say'), hud = document.getElementById('ms');
  const params = new URLSearchParams(location.search), fixed = params.get('t'), fixedPick = params.get('pick');
  let t0 = null, now = 0, pick = -1, pickAt = 0;
  const time = () => fixed === null ? now - t0 : Number(fixed);
  document.getElementById('again').addEventListener('click', () => { t0 = null; pick = -1; });
  const ray = new THREE.Raycaster();
  renderer.domElement.addEventListener('pointerdown', e => {
    if (pick >= 0 || t0 === null || time() < PICKABLE) return;
    ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera);
    const hit = ray.intersectObjects(fan, true)[0]; if (hit) { pick = fan.indexOf(hit.object.parent); pickAt = time(); }
  });

  const pop = debris(scene, { at: 1680, shape: 'rock', colors: [0x8a8070, 0xb0a890, 0x504838], size: .15 }); // 威力の飛び出し
  const draw = (t, picked, since) => {
    const clock = performance.now() / 1000, chosen = picked >= 0;
    const end = chosen ? io(seg(since, 4300, 4300 + FADE)) : 0;
    fog(.62 * io(seg(t, 0, 800)) * (1 - end), clock);
    ps.begin();
    let shake = 0;
    // 山札：光って震え、扇が開く
    const charge = seg(t, 300, OPEN) * (1 - seg(t, OPEN, OPEN + 500));
    deck.forEach((c, i) => {
      const s = SEEDS[i], q = charge * (i / 14);
      c.opacity(chosenCode ? 0 : 1);
      c.position.set(DECK.x + Math.sin(t / 19 + i) * .05 * charge * s[0], DECK.y + i * .006 + Math.cos(t / 23 + i * 2) * .035 * charge, .02 + i * .022 + q * .22 * Math.abs(Math.sin(t / 60 + i)));
      c.rotation.set(0, Math.PI, Math.sin(t / 27 + i) * .09 * charge * (s[1] - .5) * 2);
    });
    deckShadow(DECK.x + .1, DECK.y - .1, CW * 1.4, CH * 1.3, chosenCode ? 0 : .5);
    if (charge > 0) {
      ps.put(DECK.x, DECK.y, .45, 2.4 * charge, [2.6, 2, .7], .7 * charge);
      for (let n = 0; n < 60; n++) { const [a, b, c] = SEEDS[60 + n], f = (clock * (.9 + c) + b) % 1; ps.put(DECK.x + (a - .5) * 1.1, DECK.y + (b - .5) * 1.3 + f * .5, .3 + f * 1.4, .04 + c * .08, [3, 2.3, .8], charge * (1 - f)); }
      if (t > 1200) shake = .018 * charge;
    }
    const landed = chosen ? seg(since, 650, 1250) : 0, stab = chosen ? seg(since, 1500, 1680) : 0, melt = chosen ? seg(since, 2900, 3600) : 0, go = chosen ? io(seg(since, 3800, 4500)) : 0;
    const LAND = { x: 0, y: -.1 }, TILT = .23;
    fan.forEach((c, i) => {
      const k = i - 2, fly = seg(t, OPEN + i * 90, OPEN + i * 90 + 620), e = out(fly);
      const fx = k * .98, fy = .55 - k * k * .13, idle = Math.sin(clock * 1.7 + i) * .03 * seg(t, PICKABLE - 300, PICKABLE);
      let a = t >= OPEN + i * 90 ? 1 : 0;
      c.position.set(lerp(DECK.x, fx, e), lerp(DECK.y, fy, e) + idle, lerp(.4, .25 + i * .03, e) + Math.sin(fly * Math.PI) * 1.2);
      c.rotation.set((1 - e) * 1.4, Math.PI * (1 - out(seg(fly, .35, 1))), -k * .13 * e + (1 - e) * 2);
      c.scale.setScalar(lerp(.85, 1.08, e));
      if (chosen && i !== picked) { const r = io(seg(since, 80 + i * 40, 700 + i * 40)); c.position.set(lerp(fx, DECK.x, r), lerp(fy, DECK.y, r), .3 + Math.sin(r * Math.PI) * .6); c.rotation.set(0, Math.PI * r, -k * .13 * (1 - r)); c.scale.setScalar(lerp(1.08, .85, r)); a = 1 - seg(r, .85, 1); }
      if (chosen && i === picked) {
        // いったん手前に持ち上がり、回りながら雑に落ちる
        const lift = out(seg(since, 0, 400)), drop = inn(landed), bounce = since > 1250 ? Math.abs(Math.sin((since - 1250) / 80)) * .18 * Math.max(0, 1 - (since - 1250) / 260) : 0;
        let x = lerp(fx, LAND.x - .35, lift), y = lerp(fy, LAND.y + .5, lift), z = lerp(.3, 2.6, lift);
        x = lerp(x, LAND.x, drop); y = lerp(y, LAND.y, drop); z = lerp(z, .06, drop) + bounce;
        const kick = since > 1660 && since < 1900 ? Math.sin((since - 1660) / 18) * .06 * (1 - (since - 1660) / 240) : 0;
        const hand = chosenCode && at3d(rectIn('#hand0')), hx = hand ? hand.x : 0, hy = hand ? hand.y : -4.9;
        c.position.set(lerp(x, hx, go), lerp(y, hy, go), z + Math.sin(go * Math.PI) * 1.2);
        c.rotation.set((1 - drop) * -.9 * lift + kick, drop * (1 - drop) * 2.4, lerp(-k * .13, TILT, drop) + (1 - drop) * lift * 2.2 + kick);
        c.scale.setScalar(1.15 - go * .35); a = 1 - seg(since, 4350, 4550);
        cardShadow(c.position.x + c.position.z * .1, c.position.y - c.position.z * .14, CW * 1.5 + c.position.z * .2, CH * 1.35 + c.position.z * .2, a * Math.max(.1, .55 - c.position.z * .15));
      }
      c.opacity(chosenCode && i !== 2 ? 0 : a);
    });
    if (!chosen) cardShadow(0, 0, 1, 1, 0);

    // 剣：手前の高い所から勢いよく突き刺さる。刃先はカードを貫いて盤に沈み、柄が手前に突き出たまま震える
    const into = inn(stab), wob = since > 1680 ? Math.sin((since - 1680) / 22) * .13 * Math.max(0, 1 - (since - 1680) / 700) : 0;
    sw.rotation.set(.92 + wob, wob * .4, -.62 + wob * .5);
    const axis = new THREE.Vector3(0, 1, 0).applyEuler(sw.rotation), far = (1 - into) * 6.5, sink = .42;
    sw.opacity(chosen && since >= 1500 ? 1 - seg(melt, .3, .8) : 0);
    sw.position.set(LAND.x + axis.x * (far - sink), LAND.y + axis.y * (far - sink), .07 + axis.z * (far - sink));
    sw.scale.setScalar(1.12);
    crack.visible = chosen && since >= 1680 && melt < 1;
    crack.position.set(LAND.x, LAND.y, .085); crack.scale.setScalar(.6 + .4 * out(seg(since, 1680, 1800))); crack.material.opacity = 1 - seg(melt, .4, 1);
    swordShadow(LAND.x + .45 + axis.x * far, LAND.y - .35 + axis.y * far * .6, .35, 1.5, sw.visible ? .45 * into : 0);
    const dx = -Math.sin(-.62), dy = Math.cos(-.62);
    const hit = chosen ? seg(since, 1680, 2050) : 0;
    if (hit > 0 && hit < 1) {
      shake = Math.max(shake, .11 * (1 - hit));
      ps.put(LAND.x, LAND.y, .15, 1.5 * out(hit), [3, 2.7, 1.6], (1 - hit) * .6);
      for (let n = 0; n < 70; n++) { const [a, b, c] = SEEDS[130 + n], g = a * 6.28, r = out(hit) * (.3 + b * 2.2); ps.put(LAND.x + Math.cos(g) * r, LAND.y + Math.sin(g) * r, .1 + c * 1.2 * Math.sin(hit * Math.PI), .05 + c * .1, n % 2 ? [3, 2.4, 1] : [2.4, 2.6, 3], 1 - hit); }
    }
    if (melt > 0 && melt < 1) {
      const rise = io(seg(melt, .5, 1));
      for (let n = 0; n < 90; n++) { const [a, b, c] = SEEDS[220 + n], along = a * 2.6, gather = io(seg(melt, .1, .55)); ps.put(lerp(LAND.x + dx * along + (b - .5) * .3, LAND.x + dx * 1.1, gather), lerp(LAND.y + dy * along + (c - .5) * .3, LAND.y + dy * 1.1 + rise * 1.6, gather), .5 + gather * .4, .06 + c * .1, [3, 2.5, 1.1], Math.sin(Math.min(1, melt * 1.4) * Math.PI)); }
      ps.put(LAND.x + dx * 1.1, LAND.y + dy * 1.1 + rise * 1.6, .9, 1.8 * Math.sin(melt * Math.PI), [3, 2.7, 1.4], 1 - seg(melt, .75, 1));
    }
    for (let n = 0; n < 50; n++) { const [a, b, c] = SEEDS[320 + n], f = (clock * (.03 + c * .05) + b) % 1; ps.put((a - .5) * 5.6, -4.2 + f * 8.4, .3 + c, .03 + c * .05, [2, 1.6, .7], Math.sin(f * Math.PI) * .5 * io(seg(t, 200, 900)) * (1 - end)); }
    ps.end();
    say.textContent = !chosen && t >= PICKABLE ? '加える戦士族をタップで選ぶ' : '';
    pop(since, LAND.x, LAND.y);
    st.render(shake);
  };

  draw(900, -1, 0);
  let prev = 0, work = 0, gap = 0, n = 0, worst = 0, shown = 0, told = false;
  const tick = stamp => {
    now = stamp; if (t0 === null) { t0 = stamp; worst = 0; }
    if (chosenCode && pick < 0) { pick = 2; pickAt = time(); t0 -= 0; }
    const t = chosenCode ? time() + PICKABLE : time(), p = fixedPick === null ? pick : 2, since = fixedPick === null ? (chosenCode ? time() - pickAt : t - pickAt) : Number(fixedPick);
    // 卓の上で開いている時は、終わったら知らせて閉じてもらう
    if (!told && fixed === null && p >= 0 && since >= 4300 + FADE && parent !== window) { told = true; parent.postMessage({ fx3d: 'done' }, location.origin); }
    const a = performance.now(); draw(t, p, since); const ms = performance.now() - a;
    if (prev && stamp - prev < 500) { work += ms; gap += stamp - prev; n++; if (t > 100) worst = Math.max(worst, stamp - prev); }
    prev = stamp;
    if (stamp - shown > 400 && n) { hud.textContent = `1コマ：計算 ${(work / n).toFixed(1)}ms ／ 間隔 ${(gap / n).toFixed(1)}ms（いちばん遅い ${worst.toFixed(0)}ms）`; work = gap = n = 0; shown = stamp; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
try { main(); } catch (e) { fail(e); }
