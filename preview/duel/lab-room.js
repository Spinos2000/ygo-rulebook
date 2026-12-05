// 見比べ（試作版だけ）：lab-45 の同じ場面で、盤の外と画面の使い方を3案で比べる。v=0 今のまま／1 画面全体が舞台／2 場所を広げる／3 両方。s=sea（着水）／murk（渦）
const PLAY = 45, TILT = 350, HOLD = 1300, BASE = 30, SCENE = { sea: 5200, murk: 7700 };
const Q = new URLSearchParams(location.search), V = Number(Q.get('v')) || 0, WIDE = (V & 1) > 0, ROOM = (V & 2) > 0;
const $ = id => document.getElementById(id);
main().catch(e => { $('wait').hidden = false; $('wait').textContent = '表示できませんでした：' + e.message; console.error(e); });

async function main() {
  window.__fx3d = { q: 'sp' };
  const frame = $('table');
  frame.src = 'demo3d.html';
  const win = await new Promise((ok, ng) => {
    const t0 = performance.now(), iv = setInterval(() => {
      const w = frame.contentWindow;
      if (w?.__duel?.state && w.fx3dBoard && w.document.getElementById('duel-host')?.shadowRoot?.querySelector('#board [data-uid]')) { clearInterval(iv); ok(w); }
      else if (performance.now() - t0 > 20000) { clearInterval(iv); ng(new Error('卓が開けません')); }
    }, 100);
  });
  const doc = win.document, root = doc.getElementById('duel-host').shadowRoot;
  const hide = doc.createElement('style'); hide.textContent = '#list,#bar,#opts,#open,#shield{display:none!important}'; doc.head.appendChild(hide);
  // 札の並びが落ち着くまで（手札が開くと盤の大きさが変わるので、2秒変わらなくなるまで待つ）
  await new Promise(ok => {
    let last = '', same = 0;
    const t0 = performance.now(), iv = setInterval(() => {
      const b = root.getElementById('board').getBoundingClientRect(), now = [b.top, b.height].map(Math.round).join();
      same = now === last ? same + 250 : 0; last = now;
      if ((same >= 2000 && performance.now() - t0 > 3500) || performance.now() - t0 > 12000) { clearInterval(iv); ok(); }
    }, 250);
  });

  const { THREE, environment, bloomPipeline } = await import('./lab-3d.js');
  const momo = await import('./lab-momo.js?v=20261204204445');
  const part = await import('./lab-harpie.js?v=20261205121657');
  const S = win.__duel.state, board = root.getElementById('board');
  // 見本：相手の伏せ札を「このあと壊れる札」にする（卓の状態は変えず、演出に渡す写しだけ）
  const cards = { ...S.cards }, theirs = [...root.querySelectorAll('#board [data-zone^="1:st"] [data-uid]')];
  for (const e of theirs) cards[e.dataset.uid] = { ...S.cards[e.dataset.uid], zone: 'gy', owner: 1 };
  const host = { __duel: { state: { ...S, cards } }, document: doc, fx3dBoard: win.fx3dBoard, fx3dCard: win.fx3dCard, fx3dBack: win.fx3dBack, fx3dPicked: () => '4678' };
  const handLabel = [...root.querySelectorAll('#handHold, #tray')];
  // このデモの間は盤の大きさを固定する（傾けた後の見かけの大きさで、卓が盤を組み直さないように）
  { const h = board.getBoundingClientRect().height + 'px'; Object.assign(board.style, { height: h, minHeight: h, maxHeight: h, flex: 'none' }); }
  const zones = [...root.querySelectorAll('#board [data-zone], #board [data-pile]')].map(e => e.getBoundingClientRect());

  // 描画面2枚を卓の中に差し込む：下（カードより下）→ #board → 上
  const surface = z => { const c = doc.createElement('canvas'); c.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:' + z; board.parentNode.insertBefore(c, board); return c; };
  const make = z => { const r = new THREE.WebGLRenderer({ canvas: surface(z), alpha: true, antialias: false }); r.setClearColor(0x000000, 0); return { r, post: bloomPipeline(r) }; };
  const low = make(0), high = make(2);
  // プレイマットの色は渦より下の板に移す（卓の盤の上にあると渦が隠れるので）
  const painted = [board, ...board.querySelectorAll('*')].filter(e => win.getComputedStyle(e).backgroundImage.startsWith('radial-gradient') && e.getBoundingClientRect().width > innerWidth * .8);
  const mat = doc.createElement('div'), br = board.getBoundingClientRect();
  mat.style.cssText = `position:fixed;left:${br.left}px;top:${br.top}px;width:${br.width}px;height:${br.height}px;z-index:0;pointer-events:none`;
  if (painted[0]) mat.style.backgroundImage = win.getComputedStyle(painted[0]).backgroundImage;
  board.parentNode.insertBefore(mat, board.parentNode.querySelector('canvas'));
  for (const e of painted) e.style.backgroundImage = 'none';
  for (const e of [board, ...root.querySelectorAll('header, #side0, #side1, #hand1, #tray, #hand0, #handHold')]) {
    if (win.getComputedStyle(e).position === 'static') e.style.position = 'relative';
    e.style.zIndex = e === board ? 1 : /^(tray|hand0|handHold)$/.test(e.id) ? 30 : 5; // 自分の手札はいつも一番手前
  }
  const flat = doc.createElement('style');
  flat.textContent = '#board [data-zone],#board [data-pile]{background:transparent!important;border-color:transparent!important;box-shadow:none!important}';
  root.appendChild(flat);
  // 卓側の指定が強いので、枠の中の塗りは要素に直接はずす（背景が枠の中にも敷かれるように）
  for (const e of root.querySelectorAll('#board [data-zone], #board [data-pile]')) for (const [k, v] of [['background', 'transparent'], ['border-color', 'transparent'], ['box-shadow', 'none']]) e.style.setProperty(k, v, 'important');

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, .1, 100);
  const env = environment(high.r);
  const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const fx = part.build({ renderer: high.r, scene, camera, host, tex, stand: true, wide: WIDE });
  low.r.shadowMap.enabled = false;
  for (const o of fx.low) o.layers.set(1);
  const world = new THREE.Group();
  for (const o of [...scene.children]) if (!o.isLight) world.add(o);
  scene.add(world);
  // 画面全体が舞台：盤の外に、高さのちがう雲と光の粒を置いて奥行きを出す
  const sky = new THREE.Group(), puffs = [];
  if (WIDE) {
    const { dotCanvas, SEEDS } = await import('./lab-common.js'), dot = tex(dotCanvas());
    for (let i = 0; i < 90; i++) {
      const [a, b, c, d] = SEEDS[(i * 3 + 7) % 400], glow = i % 3 === 0;
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, transparent: true, depthWrite: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending }));
      m.layers.set(1); m.renderOrder = -1; sky.add(m); puffs.push({ m, a: a * 6.283, rad: 3.4 + b * 3.2, z: .3 + c * 2.6, glow, size: glow ? .08 + d * .14 : 1.4 + d * 2.4 });
    }
    world.add(sky);
  }
  const weather = (t, on) => {
    const dim = Math.min(1, Math.max(0, t) / 500) * Math.max(0, Math.min(1, (fx.end - t) / 900)), k = Math.max(0, Math.min(1, (t - 5800) / 1500));
    for (const p of puffs) {
      const a = p.a + t / 1000 * (.06 + k * .35) * (p.glow ? 1.6 : 1);
      p.m.position.set(Math.cos(a) * p.rad, Math.sin(a) * p.rad * 1.35, p.z + Math.sin(t / 900 + p.a * 3) * .15);
      p.m.scale.set(p.size, p.size * (p.glow ? 1 : .62), 1);
      p.m.material.color.setRGB(...(p.glow ? (k < .5 ? [.7, 1.5, 1.5] : [1.6, .6, .9]) : [.55 - k * .3, .75 - k * .7, .8 - k * .65]));
      p.m.material.opacity = on ? dim * (p.glow ? .8 : .3) : 0;
    }
  };

  let W, H;
  const frames = new THREE.Group(); world.add(frames);
  const size = () => {
    W = innerWidth; H = innerHeight;
    const ratio = Math.min(1.25, devicePixelRatio || 1);
    for (const s of [low, high]) { s.r.setPixelRatio(ratio); s.r.setSize(W, H, false); const b = s.r.getDrawingBufferSize(new THREE.Vector2()); s.post.size(b.x, b.y); }
    camera.aspect = W / H; camera.updateProjectionMatrix();
    fx.layout(W, H, high.r.getDrawingBufferSize(new THREE.Vector2()));
  };
  size();
  // 配置の枠：厚みのある立体の枠（渦より手前、光の粒より奥、カードより下）
  const frameMat = new THREE.MeshBasicMaterial({ color: 0x5c8c78, transparent: true, opacity: .9, depthWrite: false, depthTest: false });
  for (const z of zones) {
    const a = momo.at3d(z); if (!a) continue;
    const T = .03;
    for (const [w, h, x, y] of [[a.w, T, 0, a.h / 2], [a.w, T, 0, -a.h / 2], [T, a.h, a.w / 2, 0], [T, a.h, -a.w / 2, 0]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, .05), frameMat); m.position.set(a.x + x, a.y + y, .03); m.renderOrder = -2; m.layers.set(1); frames.add(m);
    }
  }

  // 傾き：卓の札は CSS の3D、演出は同じ角度の回転。中心は盤の中心、遠近は演出のカメラと同じ
  const rect = win.fx3dBoard().board, b0 = board.getBoundingClientRect();
  const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
  board.style.transformOrigin = mat.style.transformOrigin = `${cx - b0.left}px ${cy - b0.top}px`;
  const tilt = deg => {
    world.rotation.x = -THREE.MathUtils.degToRad(deg);
    const P = H / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), dx = W / 2 - cx, dy = H / 2 - cy;
    board.style.transform = mat.style.transform = deg ? `translate(${dx}px,${dy}px) perspective(${P}px) translate(${-dx}px,${-dy}px) rotateX(${deg}deg)` : 'none';
  };

  // 場所を広げる：LP欄は上端の細い帯へ、手札は下へ、相手の手札は薄く小さく。空いた分、卓を大きく中央へ（p は 0→1）
  const q1 = s => root.querySelector(s), roomy = p => {
    if (!ROOM) return;
    const k = 1 + .14 * p, dy = (392 - cy) * p;
    board.style.transform = mat.style.transform = `translate(0px,${dy}px) scale(${k}) ` + (board.style.transform === 'none' ? '' : board.style.transform);
    for (const c of [low.r.domElement, high.r.domElement]) { c.style.transformOrigin = '0 0'; c.style.transform = `translate(${cx}px,${cy + dy}px) scale(${k}) translate(${-cx}px,${-cy}px)`; }
    q1('header').style.opacity = 1 - p;
    for (const [id, ox] of [['#side1', 'left'], ['#side0', 'right']]) { const e = q1(id); e.style.transformOrigin = ox + ' top'; e.style.transform = `translateY(${-58 * p}px) scale(${1 - .0 * p}, ${1 - .45 * p})`; }
    const opp = q1('#hand1'); opp.style.transformOrigin = '50% 0'; opp.style.transform = `translateY(${-92 * p}px) scale(${1 - .4 * p})`; opp.style.opacity = 1 - .5 * p;
    for (const e of handLabel) e.style.translate = `0 ${96 * p}px`;
  };

  const io = k => k * k * (3 - 2 * k), clamp = k => Math.max(0, Math.min(1, k));
  let base = BASE, t0 = 0, raf = 0, still = SCENE[Q.get('s')] || SCENE.sea;
  const draw = el => {
    const t = el, back = clamp((t - fx.end) / TILT); // 演出は傾き始めと同時に始める
    const deg = base + (PLAY - base) * (io(clamp(el / TILT)) - io(back));
    tilt(deg); roomy(io(clamp(el / TILT)) - io(back));
    if (WIDE) { const on_ = el >= 0 && el < fx.end; for (const e of [board, ...painted]) { e.style.borderColor = on_ ? 'transparent' : ''; e.style.boxShadow = on_ ? 'none' : ''; } }
    // 演出の札に入れ替えるのは動き始める瞬間（同じ場所・同じ向き）
    for (const e of theirs) e.style.visibility = t >= 0 ? 'hidden' : '';
    const on = t >= 0 && t <= fx.end;
    fx.draw(Math.max(0, Math.min(fx.end, t))); weather(t, on);
    for (const o of world.children) if (o !== frames) o.userData.was = o.visible;
    if (!on) for (const o of world.children) if (o !== frames) o.visible = false;
    scene.environment = null; camera.layers.set(1); low.post.render(scene, camera);
    scene.environment = env; camera.layers.set(0); high.post.render(scene, camera);
    if (!on) for (const o of world.children) if (o !== frames) o.visible = o.userData.was;
  };
  const total = fx.end + TILT + HOLD;
  const loop = now => { if (!t0) t0 = now; const el = now - t0; draw(Math.min(el, total)); raf = el < total ? requestAnimationFrame(loop) : 0; };
  const play = () => { cancelAnimationFrame(raf); t0 = 0; raf = requestAnimationFrame(loop); };
  if (Q.has('shot')) $('keys').hidden = true;
  // 動かしている間はボタンを隠して、手札まで見えるようにする。終わったら戻る
  $('again').onclick = () => { $('keys').hidden = true; play(); setTimeout(function back() { if (raf) setTimeout(back, 500); else $('keys').hidden = false; }, 800); };
  for (const b of document.querySelectorAll('[data-v]')) { b.classList.toggle('on', Number(b.dataset.v) === V); b.onclick = () => location.replace(`lab-room.html?v=${b.dataset.v}&s=${still === SCENE.murk ? 'murk' : 'sea'}&full=1`); }
  const marks = () => { for (const b of document.querySelectorAll('[data-s]')) b.classList.toggle('on', SCENE[b.dataset.s] === still); };
  for (const b of document.querySelectorAll('[data-s]')) b.onclick = () => { cancelAnimationFrame(raf); raf = 0; still = SCENE[b.dataset.s]; marks(); draw(still); };
  $('close').onclick = () => { if (parent !== window) parent.postMessage('room:close', location.origin); else location.href = 'lab-room.html'; };
  addEventListener('resize', () => { size(); if (!raf) draw(still); });
  $('wait').hidden = true; marks(); draw(still);
}
