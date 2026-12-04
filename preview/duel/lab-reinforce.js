// 増援（3D）。合格した2Dの流れ：山札が光って震える → 扇形に開いて選ぶ → 選んだ1枚が雑に落ちる → 剣が勢いよく刺さる → 剣は光の玉になって消え、カードは手札へ
import { THREE } from './lab-3d.js';
import { seg, io, out, inn, lerp, SEEDS, FADE, fail } from './lab-common.js';
import { stage, tex, makeCard, faceCanvas, backCanvas, shadow, mist, CW, CH } from './lab-momo.js';

const OPEN = 1700, PICKABLE = 2500;

function sword() {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0xdfe6f0, metalness: 1, roughness: .18, transparent: true });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc45a, metalness: 1, roughness: .28, transparent: true });
  const leather = new THREE.MeshStandardMaterial({ color: 0x3a1c14, roughness: .8, transparent: true });
  const add = (geo, m, y, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(0, y, z); g.add(o); return o; };
  const blade = new THREE.Shape(); blade.moveTo(0, 0); blade.lineTo(.11, .26); blade.lineTo(.095, 1.75); blade.lineTo(-.095, 1.75); blade.lineTo(-.11, .26); blade.closePath();
  add(new THREE.ExtrudeGeometry(blade, { depth: .02, bevelEnabled: true, bevelSize: .022, bevelThickness: .022, bevelSegments: 1 }), steel, 0, -.01);
  add(new THREE.BoxGeometry(.03, 1.45, .07), new THREE.MeshStandardMaterial({ color: 0x8c98a8, metalness: 1, roughness: .3, transparent: true }), 1.0);
  const guard = add(new THREE.CylinderGeometry(.05, .05, .62, 14), gold, 1.79); guard.rotation.z = Math.PI / 2;
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(.07, 16, 12), gold, 1.79).position.x = s * .33;
  add(new THREE.CylinderGeometry(.055, .065, .46, 14), leather, 2.04);
  for (let i = 0; i < 5; i++) add(new THREE.TorusGeometry(.062, .008, 8, 20), gold, 1.87 + i * .085).rotation.x = Math.PI / 2;
  add(new THREE.SphereGeometry(.1, 18, 14), gold, 2.34);
  add(new THREE.OctahedronGeometry(.05), new THREE.MeshStandardMaterial({ color: 0x300000, emissive: 0xff3040, emissiveIntensity: 2, transparent: true }), 1.79, .08);
  g.opacity = a => { g.traverse(m => { if (m.material) m.material.opacity = a; }); g.visible = a > 0; };
  return g;
}

function main() {
  const st = stage(), { scene, camera, renderer } = st;
  const fog = mist(scene, 0x0a1430, 0x6a4a10);
  const back = tex(backCanvas());
  const DECK = { x: 2.15, y: -2.6 };
  const deck = Array.from({ length: 14 }, (_, i) => { const c = makeCard(back, back); c.scale.setScalar(.85); scene.add(c); return c; });
  const deckShadow = shadow(scene, st.dot);
  const names = ['戦士A', '戦士B', '戦士C', '戦士D', '戦士E'];
  const fan = names.map((n, i) => { const c = makeCard(tex(faceCanvas(n, '#c99d4c', 20 + i * 62)), back); scene.add(c); return c; });
  const sw = sword(); scene.add(sw);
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

  const draw = (t, picked, since) => {
    const clock = performance.now() / 1000, chosen = picked >= 0;
    const end = chosen ? io(seg(since, 3600, 3600 + FADE)) : 0;
    fog(.62 * io(seg(t, 0, 800)) * (1 - end), clock);
    ps.begin();
    let shake = 0;
    // 山札：光って震え、扇が開く
    const charge = seg(t, 300, OPEN) * (1 - seg(t, OPEN, OPEN + 500));
    deck.forEach((c, i) => {
      const s = SEEDS[i], q = charge * (i / 14);
      c.opacity(1);
      c.position.set(DECK.x + Math.sin(t / 19 + i) * .05 * charge * s[0], DECK.y + i * .006 + Math.cos(t / 23 + i * 2) * .035 * charge, .02 + i * .022 + q * .22 * Math.abs(Math.sin(t / 60 + i)));
      c.rotation.set(0, Math.PI, Math.sin(t / 27 + i) * .09 * charge * (s[1] - .5) * 2);
    });
    deckShadow(DECK.x + .1, DECK.y - .1, CW * 1.4, CH * 1.3, .5);
    if (charge > 0) {
      ps.put(DECK.x, DECK.y, .45, 2.4 * charge, [2.6, 2, .7], .7 * charge);
      for (let n = 0; n < 60; n++) { const [a, b, c] = SEEDS[60 + n], f = (clock * (.9 + c) + b) % 1; ps.put(DECK.x + (a - .5) * 1.1, DECK.y + (b - .5) * 1.3 + f * .5, .3 + f * 1.4, .04 + c * .08, [3, 2.3, .8], charge * (1 - f)); }
      if (t > 1200) shake = .018 * charge;
    }
    const landed = chosen ? seg(since, 650, 1250) : 0, stab = chosen ? seg(since, 1500, 1680) : 0, melt = chosen ? seg(since, 2200, 2900) : 0, go = chosen ? io(seg(since, 3100, 3800)) : 0;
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
        c.position.set(lerp(x, 0, go), lerp(y, -4.9, go), z + Math.sin(go * Math.PI) * 1.2);
        c.rotation.set((1 - drop) * -.9 * lift + kick, drop * (1 - drop) * 2.4, lerp(-k * .13, TILT, drop) + (1 - drop) * lift * 2.2 + kick);
        c.scale.setScalar(1.15 - go * .35); a = 1 - seg(since, 3650, 3850);
        cardShadow(c.position.x + c.position.z * .1, c.position.y - c.position.z * .14, CW * 1.5 + c.position.z * .2, CH * 1.35 + c.position.z * .2, a * Math.max(.1, .55 - c.position.z * .15));
      }
      c.opacity(a);
    });
    if (!chosen) cardShadow(0, 0, 1, 1, 0);

    // 剣：斜め上の高い所から勢いよく突き刺さる → 震える → 光の玉になって消える
    const into = inn(stab), wob = since > 1680 ? Math.sin((since - 1680) / 24) * .09 * Math.max(0, 1 - (since - 1680) / 600) : 0;
    const lean = -.55, dx = -Math.sin(lean), dy = Math.cos(lean), far = (1 - into) * 6;
    sw.opacity(chosen && since >= 1500 ? 1 - seg(melt, .25, .75) : 0);
    sw.position.set(LAND.x + dx * far, LAND.y + dy * far, .02 + far * .5);
    sw.rotation.set(.5, 0, lean + wob); sw.scale.setScalar(1.12);
    swordShadow(LAND.x + .35 + dx * far, LAND.y - .15 + dy * far * .6, .45, 1.2, sw.visible ? .4 * into : 0);
    const hit = chosen ? seg(since, 1680, 2200) : 0;
    if (hit > 0 && hit < 1) {
      shake = Math.max(shake, .11 * (1 - hit));
      ps.put(LAND.x, LAND.y, .3, 3 * out(hit), [3, 2.7, 1.6], (1 - hit) * .9);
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
    st.render(shake);
  };

  draw(900, -1, 0);
  let prev = 0, work = 0, gap = 0, n = 0, worst = 0, shown = 0;
  const tick = stamp => {
    now = stamp; if (t0 === null) { t0 = stamp; worst = 0; }
    const t = time(), p = fixedPick === null ? pick : 2, since = fixedPick === null ? t - pickAt : Number(fixedPick);
    const a = performance.now(); draw(t, p, since); const ms = performance.now() - a;
    if (prev && stamp - prev < 500) { work += ms; gap += stamp - prev; n++; if (t > 100) worst = Math.max(worst, stamp - prev); }
    prev = stamp;
    if (stamp - shown > 400 && n) { hud.textContent = `1コマ：計算 ${(work / n).toFixed(1)}ms ／ 間隔 ${(gap / n).toFixed(1)}ms（いちばん遅い ${worst.toFixed(0)}ms）`; work = gap = n = 0; shown = stamp; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
try { main(); } catch (e) { fail(e); }
