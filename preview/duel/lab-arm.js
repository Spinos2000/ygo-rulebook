// 番外編：3Dの「手と腕」の見本（試作版だけ）。手のモデルは WebXR Input Profiles の generic-hand（MIT, Copyright (c) 2019 Amazon／models/generic-hand/LICENSE.md）。卓は暫定の9遠近・普段60度。発動（B）の間だけ45度。
// 動き A：左手が手札を扇に持つ／B：右手が1枚抜いて掲げ、盤の置き場へ置いて引く
const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), OUT = .62, FOV = 35;
let step = '読み込み';
main().catch(e => { $('wait').hidden = false; $('wait').textContent = `表示できませんでした（${step}）：${e.message}`; console.error(e); });

async function main() {
  step = '卓を開く';
  const frame = $('table'); frame.src = 'demo3d.html';
  const win = await new Promise((ok, ng) => {
    const t0 = performance.now(), iv = setInterval(() => {
      const w = frame.contentWindow;
      if (w?.__duel?.state && w.fx3dCard && w.document.getElementById('duel-host')?.shadowRoot?.querySelector('#board [data-uid]')) { clearInterval(iv); ok(w); }
      else if (performance.now() - t0 > 90000) { clearInterval(iv); ng(new Error('卓が開けません')); }
    }, 100);
  });
  const doc = win.document, root = doc.getElementById('duel-host').shadowRoot, board = root.getElementById('board');
  const hide = doc.createElement('style'); hide.textContent = '#list,#bar,#opts,#open,#shield{display:none!important}'; doc.head.appendChild(hide);
  await new Promise(ok => setTimeout(ok, 4000));
  { const h = board.getBoundingClientRect().height + 'px'; Object.assign(board.style, { height: h, minHeight: h, maxHeight: h, flex: 'none' }); }
  step = '部品を読み込む';
  const { THREE, environment } = await import('./lab-3d.js');
  const { makeHand, loadHands } = await import('./lab-arm-hand.js?v=20261205175207');
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  step = '手のモデルを読み込む';
  await loadHands();

  // 卓：9遠近の置き方（lab-45 と同じ）
  const W = innerWidth, H = innerHeight, br = board.getBoundingClientRect(), cx = br.left + br.width / 2, cy = br.top + br.height / 2;
  const cells = [...root.querySelectorAll('#board [data-zone], #board [data-pile]')];
  for (const e of cells) {
    const r = e.getBoundingClientRect(), x = r.left + r.width / 2 - cx, y = r.top + r.height / 2 - cy, kind = (e.dataset.zone || '').split(':')[1];
    if (kind === 'fz') { e.style.visibility = 'hidden'; continue; }
    if (e.dataset.pile) { e.style.translate = `${Math.sign(x) * 164.5 - x}px 0`; continue; }
    const who = e.dataset.zone.split(':')[0] === '1' ? -1 : 1, outer = Math.abs(y) > 90, to = who * (43 / 2 + r.height / 2 + (outer ? r.height + 3 : 0));
    e.style.translate = `${Math.round(x / 57) * 57 - x}px ${to - y}px`;
  }
  // 置き先：自分の魔法・罠ゾーンの空いている所（盤の中心からの位置）
  const free = cells.filter(e => (e.dataset.zone || '').startsWith('0:st') && !e.querySelector('[data-uid]')).map(e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2 - cx, y: r.top + r.height / 2 - cy, w: r.width }; }).sort((a, b) => Math.abs(a.x) - Math.abs(b.x))[0] || { x: 0, y: 150, w: 54 };
  for (const e of root.querySelectorAll('#tray, #handHold, #hand0')) { e.style.opacity = '0'; } // 手札は3Dの手が持つ
  const P = H / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  const tiltCss = deg => `translate(${W / 2 - cx}px,${H / 2 - cy}px) perspective(${P}px) translate(${cx - W / 2}px,${cy - H / 2}px) rotateX(${deg}deg)`;
  board.style.transformOrigin = `${cx - br.left}px ${cy - br.top}px`;
  const fitK = deg => {
    board.style.transform = tiltCss(deg);
    const far = Math.max(...cells.filter(e => e.dataset.pile).map(e => { const q = e.getBoundingClientRect(); return Math.abs(q.left + q.width / 2 - W / 2) + q.width * (.5 - OUT); }));
    const main = Math.max(...cells.filter(e => e.dataset.zone && !e.dataset.zone.includes(':fz:')).map(e => { const q = e.getBoundingClientRect(); return Math.max(W / 2 - q.left, q.right - W / 2); }));
    return Math.min(1.35, W / 2 / far, (W / 2 - 1) / main);
  };
  const K30 = fitK(30), K45 = fitK(45);

  step = '3Dの準備';
  // 3D：長さは画面の px、原点は画面の中央、z=0 が画面の面
  const renderer = new THREE.WebGLRenderer({ canvas: $('fx'), alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(1.5, devicePixelRatio || 1)); renderer.setSize(W, H, false); renderer.setClearColor(0, 0);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, W / H, 10, P * 4); camera.position.set(0, 0, P);
  scene.environment = environment(renderer); scene.environmentIntensity = .5;
  scene.add(new THREE.HemisphereLight(0xfff6ea, 0x40485c, .85));
  const sun = new THREE.DirectionalLight(0xfff0dc, 1.7); sun.position.set(-260, 340, 700); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.001; sun.shadow.normalBias = 1.5;
  Object.assign(sun.shadow.camera, { left: -300, right: 300, top: 480, bottom: -480, near: 100, far: 1800 }); scene.add(sun);
  // 盤の面（卓と同じ角度）：影だけを受ける
  const table = new THREE.Group(); table.position.set(cx - W / 2, H / 2 - cy, 0); scene.add(table);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.3, br.height * 1.4), new THREE.ShadowMaterial({ opacity: .34, depthWrite: false })); ground.position.z = 1; ground.receiveShadow = true; table.add(ground);

  // 札（本番の見た目）：表と裏とふちのある厚い札
  const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const back = tex(win.fx3dBack()), S = win.__duel.state;
  const CW = 58, CH = CW * 86 / 59;
  const makeCard = code => {
    const g = new THREE.Group(), face = new THREE.Mesh(new THREE.PlaneGeometry(CW, CH), new THREE.MeshBasicMaterial({ map: tex(win.fx3dCard(code)), transparent: true }));
    const rear = new THREE.Mesh(new THREE.PlaneGeometry(CW, CH), new THREE.MeshBasicMaterial({ map: back, transparent: true })); rear.rotation.y = Math.PI;
    const edge = new THREE.Mesh(new THREE.BoxGeometry(CW * .98, CH * .98, 1.3), new THREE.MeshStandardMaterial({ color: 0xd8c9a0, roughness: .6, transparent: true }));
    face.position.z = .8; rear.position.z = -.8; edge.castShadow = true; g.add(edge, face, rear); scene.add(g);
    g.alpha = a => { for (const m of g.children) m.material.opacity = a; g.visible = a > .01; };
    return g;
  };
  const codes = S.players[0].hand.map(u => S.cards[u].code).slice(0, 5);
  const cards = codes.map(makeCard), PICK = Math.min(3, cards.length - 1);

  let kind = Q.get('k') || 'glove', motion = Q.get('m') === 'B' ? 'B' : 'A';
  const hands = {};
  const pair = k => hands[k] || (hands[k] = (() => { const left = makeHand(k, 'left'), right = makeHand(k, 'right'); scene.add(left, right); return { left, right }; })());

  const io = k => k * k * (3 - 2 * k), clamp = k => Math.max(0, Math.min(1, k)), seg = (t, a, b) => clamp((t - a) / (b - a)), lerp = (a, b, k) => a + (b - a) * k;
  const at = (sx, sy, z = 0) => V((sx - W / 2) * (1 - z / P), (H / 2 - sy) * (1 - z / P), z); // 画面の場所（奥行き z）
  const euler = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'ZYX'));

  // 扇の持ち方：指は札の後ろ、親指だけが手前から札の下の端を押さえる（絵にかぶらない）
  const HOLD = { curl: [.16, .12, .18, .26, .36], spread: .1, thumbIn: .65 };
  const fanPose = (i, n, pivot, size) => { const a = (n > 1 ? .5 - i / (n - 1) : 0) * 1.0, R = CH * size * .4; return { pos: V(pivot.x - Math.sin(a) * R, pivot.y + Math.cos(a) * R, pivot.z - 12 + i * 1.6), quat: euler(0, 0, a) }; };

  const BTIME = 5600;
  const draw = now => {
    const time = now / 1000, { left, right } = pair(kind);
    for (const k of Object.keys(hands)) { const h = hands[k]; h.left.visible = h.right.visible = k === kind; }
    const t = motion === 'B' ? (Q.has('t') ? Number(Q.get('t')) : now % (BTIME + 900)) : 0;
    const enter = motion === 'A' ? io(seg(Q.has('t') ? Number(Q.get('t')) : now - opened, 0, 700)) : 1;
    // 卓の傾き：掲げる所で45度へ、置いて引いたら60度へ
    const tp = motion === 'B' ? io(seg(t, 900, 1250)) - io(seg(t, 4500, 4850)) : 0;
    const deg = 30 + 15 * tp, k = K30 + (K45 - K30) * tp;
    board.style.transform = `scale(${k}) ` + tiltCss(deg);
    table.rotation.x = -THREE.MathUtils.degToRad(deg);
    camera.zoom = k; camera.setViewOffset(W, H, -(cx - W / 2) * (1 - k), -(cy - H / 2) * (1 - k), W, H);
    // 手は盤の拡大の影響を受けないように、画面の場所を拡大の分だけ戻して置く
    const un = (sx, sy, z) => { const v = at(cx + (sx - cx) / k, cy + (sy - cy) / k, z); return v; };
    const breathe = Math.sin(time * 1.6) * 3;

    // 左手と扇
    const hold = un(W * (motion === 'B' ? .36 : .54), H - (motion === 'B' ? 104 : 146) + breathe + (1 - enter) * 340, 190);
    left.rotation.set(-.1, .2, .5); left.scale.setScalar((motion === 'B' ? .82 : .98) / k); left.position.copy(hold);
    left.pose(HOLD); left.set(time, 1);
    // 扇の軸は親指の先
    const thumbAt = left.point('thumb').multiply(left.scale).applyQuaternion(left.quaternion).add(left.position);
    const size = (motion === 'B' ? .98 : 1.16) / k;
    cards.forEach((c, i) => {
      if (motion === 'B' && i === PICK) return;
      const f = fanPose(i, cards.length, thumbAt, size); c.position.copy(f.pos); c.quaternion.copy(f.quat); c.scale.setScalar(size); c.alpha(1);
    });

    // 右手（B）
    right.visible = false;
    if (motion === 'B') {
      const f = fanPose(PICK, cards.length, thumbAt, size), card = cards[PICK];
      const show = un(W * .52, H * .47, 330);
      // 置き場：盤の面の上
      const slot = V(free.x, -free.y, 3).applyAxisAngle(V(1, 0, 0), -THREE.MathUtils.degToRad(deg)).add(table.position);
      const flat = euler(-THREE.MathUtils.degToRad(deg), 0, 0), face = euler(-.14, 0, 0);
      const draw1 = io(seg(t, 700, 1300)), lift = io(seg(t, 1300, 2200)), go = io(seg(t, 2900, 3800));
      const pos = f.pos.clone(), q = f.quat.clone();
      pos.y += draw1 * 52 / k; pos.z += draw1 * 20;
      pos.lerp(show, lift); q.slerp(face, lift);
      // 置き場へは、上から弧を描いて下ろす
      pos.lerp(slot, go); pos.z += Math.sin(go * Math.PI) * 90; q.slerp(flat, go);
      const scale = lerp(lerp(1 / k, 1.75 / k, lift), free.w / CW * .86, go);
      const back_ = seg(t, BTIME, BTIME + 600); // 次の回の前に、置いた札は薄れて手札に戻る
      card.position.copy(pos); card.quaternion.copy(q); card.scale.setScalar(scale); card.alpha(t < BTIME ? 1 : Math.abs(1 - back_ * 2));
      if (back_ > .5) { card.position.copy(f.pos); card.quaternion.copy(f.quat); card.scale.setScalar(size); }

      // 手：下から来て札の下の端をつまみ、一緒に動いて、置いたら指を開いて引き、消える
      const come = io(seg(t, 0, 700)), leave = io(seg(t, 3950, 4750));
      const open = io(seg(t, 3800, 4150));
      const hs = lerp(.82 / k, .98 / k, lift) * lerp(1, .74, go);
      // 札の下の端をつまむ（指がかかるのは端だけ）
      const grip = V(CW * .16, -CH * .43, 0).multiplyScalar(scale).applyQuaternion(q).add(pos);
      const rest = un(W * .86, H + 190, 220);
      const target = leave > 0 ? V(free.x + 12, -free.y, 3).applyAxisAngle(V(1, 0, 0), -THREE.MathUtils.degToRad(deg)).add(table.position).lerp(rest, leave) : rest.clone().lerp(grip, come);
      // 腕はいつも画面の下の外（右寄り）から伸びる向きにする。甲は手前、置く時は指先を盤へ傾ける
      const elbow = un(W * .98, H + 300, 90);
      const yAxis = target.clone().sub(elbow).normalize();
      const zAxis = V(0, -.25 * go, -1).addScaledVector(yAxis, -V(0, -.25 * go, -1).dot(yAxis)).normalize();
      const qq = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(yAxis, zAxis), yAxis, zAxis));
      const c = open * -.28;
      right.pose({ curl: [.42 + c, .4 + c, .62 + c * .6, .78 + c * .4, .86 + c * .4], spread: .2 + open * .5, thumbIn: .75 - open * .4 });
      // 親指と人差し指の間（つまむ点）を目標に合わせる
      const pinch = right.point('thumb').add(right.point('index')).multiplyScalar(.5).multiplyScalar(hs);
      right.position.copy(target).sub(pinch.applyQuaternion(qq)); right.position.z += 4;
      right.quaternion.copy(qq); right.scale.setScalar(hs);
      right.set(time, io(seg(t, 0, 300)) * (1 - io(seg(t, 4400, 4800))));
    }
    renderer.render(scene, camera);
  };

  let opened = performance.now(), raf = 0;
  const loop = () => { draw(performance.now() - opened + (motion === 'A' ? opened : 0)); raf = requestAnimationFrame(loop); };
  const mark = () => { for (const b of document.querySelectorAll('[data-k]')) b.classList.toggle('on', b.dataset.k === kind); for (const b of document.querySelectorAll('[data-m]')) b.classList.toggle('on', b.dataset.m === motion); };
  const restart = () => { opened = performance.now(); cancelAnimationFrame(raf); mark(); if (Q.has('t')) draw(performance.now()); else raf = requestAnimationFrame(loop); };
  for (const b of document.querySelectorAll('[data-k]')) b.onclick = () => { kind = b.dataset.k; mark(); if (Q.has('t')) draw(performance.now()); };
  for (const b of document.querySelectorAll('[data-m]')) b.onclick = () => { motion = b.dataset.m; restart(); };
  document.addEventListener('visibilitychange', () => { cancelAnimationFrame(raf); if (!document.hidden && !Q.has('t')) raf = requestAnimationFrame(loop); });
  addEventListener('resize', () => { if (Q.has('t')) draw(performance.now()); });
  window.__arm = (k, m, t) => { kind = k; motion = m; Q.set('t', t); mark(); draw(performance.now()); return renderer.info.render.triangles; };
  $('wait').hidden = true;
  restart();
}
