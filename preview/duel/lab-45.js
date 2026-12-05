// 卓ごと45度に傾けた実際のプレイ画面で、羽根帚を通しで見るデモ（試作版だけ）。今の卓（demo3d.html）を開き、この画面の中だけで重ね方を変える。
// 低い順：レイヤー1（渦）→ 配置の枠 → レイヤー2（光の粒）＝下の描画面 → カード（本物の卓の札）→ レイヤー3・4＝上の描画面。名前・LP・手札・ボタンは傾けず一番手前
// 傾き（真上からの角度）：演出中は45度の見下ろし。普段は 60度（30傾ける）／平ら／45度 を切り替えて比べる
const PLAY = 45, TILT = 350, HOLD = 1300, BASE = { sixty: 30, flat: 0, keep: 45 };
// 演出の間は（先輩の暫定採用の案3）：画面全体が舞台になり、LP欄は細く、手札は下がって、卓が中央に大きくなる。
// 左右のデッキ・墓地などの列は切れないように、盤の上下の横並びへなめらかに移る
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
  // このデモの間は盤の大きさを固定する（傾けた後の見かけの大きさで、卓が盤を組み直さないように）
  { const h = board.getBoundingClientRect().height + 'px'; Object.assign(board.style, { height: h, minHeight: h, maxHeight: h, flex: 'none' }); }
  // 置き場の間をあける（このデモの中だけ）：各マスを少し小さくし、相手の列は上へ・自分の列は下へ寄せて、境目を大きく離す
  for (const e of board.querySelectorAll('[data-zone]')) {
    const [who, kind] = e.dataset.zone.split(':'); if (kind === 'fz') continue;
    e.style.scale = '.9'; e.style.translate = `0 ${who === '1' ? -20 : 20}px`;
  }
  const cells = [...root.querySelectorAll('#board [data-zone], #board [data-pile]')], before = cells.map(e => e.getBoundingClientRect());
  const owner = e => (e.dataset.zone || e.dataset.pile).split(':')[0];
  const isSide = (e, i) => !!e.dataset.pile || /:fz:/.test(e.dataset.zone || '');
  const grid = before.filter((b, i) => !isSide(cells[i], i));
  const gl = Math.min(...grid.map(b => b.left)), gr = Math.max(...grid.map(b => b.right)), gt = Math.min(...grid.map(b => b.top)), gb = Math.max(...grid.map(b => b.bottom));
  const moves = [];
  for (const who of ['1', '0']) {
    const list = cells.map((e, i) => ({ e, b: before[i] })).filter((c, i) => isSide(cells[i], i) && owner(cells[i]) === who).sort((a, b) => a.b.left - b.b.left || a.b.top - b.b.top);
    const slot = (gr - gl) / Math.max(1, list.length);
    list.forEach(({ e, b }, i) => {
      const k = Math.min(.66, slot * .92 / b.width, 62 / b.height), y = who === '1' ? gt - b.height * k / 2 - 5 : gb + b.height * k / 2 + 5;
      moves.push({ e, dx: gl + slot * (i + .5) - (b.left + b.width / 2), dy: y - (b.top + b.height / 2), k });
    });
  }
  const shift = p => { for (const m of moves) { m.e.style.translate = p ? `${m.dx * p}px ${m.dy * p}px` : ''; m.e.style.scale = p ? String(1 + (m.k - 1) * p) : ''; } };
  shift(1);
  const zones = cells.map(e => e.getBoundingClientRect());
  // 部品（墓地の場所など）は移った先で作るので、作り終わるまで移したままにする
  const handLabel = [...root.querySelectorAll('#handHold, #tray')];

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
  const fx = part.build({ renderer: high.r, scene, camera, host, tex, stand: true, wide: true });
  shift(0);
  low.r.shadowMap.enabled = false;
  for (const o of fx.low) o.layers.set(1);
  const world = new THREE.Group();
  for (const o of [...scene.children]) if (!o.isLight) world.add(o);
  scene.add(world);
  // 画面全体が舞台：盤の外に、高さのちがう雲と光の粒を置いて奥行きを出す
  const sky = new THREE.Group(), puffs = [];
  {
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
  const framed = [];
  before.forEach((z, i) => {
    const a = momo.at3d(z), b = momo.at3d(zones[i]); if (!a || !b) return;
    const T = .03, g = new THREE.Group(); g.position.set(a.x, a.y, .03); frames.add(g); framed.push({ g, a, b });
    for (const [w, h, x, y] of [[a.w, T, 0, a.h / 2], [a.w, T, 0, -a.h / 2], [T, a.h, a.w / 2, 0], [T, a.h, -a.w / 2, 0]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, .05), frameMat); m.position.set(x, y, 0); m.renderOrder = -2; m.layers.set(1); g.add(m);
    }
  });
  // 卓を大きくする倍率：5列の幅が、傾いて手前が広がっても画面に収まるまで
  const grow = Math.max(1, Math.min(1.24, (innerWidth - 6) / ((gr - gl) * 1.12))) - 1;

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
    shift(p);
    for (const f of framed) { f.g.position.set(f.a.x + (f.b.x - f.a.x) * p, f.a.y + (f.b.y - f.a.y) * p, .03); f.g.scale.set(1 + (f.b.w / f.a.w - 1) * p, 1 + (f.b.h / f.a.h - 1) * p, 1); }
    const k = 1 + grow * p, dy = (392 - cy) * p;
    board.style.transform = mat.style.transform = `translate(0px,${dy}px) scale(${k}) ` + (board.style.transform === 'none' ? '' : board.style.transform);
    for (const c of [low.r.domElement, high.r.domElement]) { c.style.transformOrigin = '0 0'; c.style.transform = `translate(${cx}px,${cy + dy}px) scale(${k}) translate(${-cx}px,${-cy}px)`; }
    q1('header').style.opacity = 1 - p;
    for (const [id, ox] of [['#side1', 'left'], ['#side0', 'right']]) { const e = q1(id); e.style.transformOrigin = ox + ' top'; e.style.transform = `translateY(${-58 * p}px) scale(${1 - .0 * p}, ${1 - .45 * p})`; }
    const opp = q1('#hand1'); opp.style.transformOrigin = '50% 0'; opp.style.transform = `translateY(${-92 * p}px) scale(${1 - .4 * p})`; opp.style.opacity = 1 - .5 * p;
    for (const e of handLabel) e.style.translate = `0 ${96 * p}px`;
  };

  const io = k => k * k * (3 - 2 * k), clamp = k => Math.max(0, Math.min(1, k));
  let base = BASE.sixty, t0 = 0, raf = 0;
  const draw = el => {
    const t = el, back = clamp((t - fx.end) / TILT); // 演出は傾き始めと同時に始める
    const deg = base + (PLAY - base) * (io(clamp(el / TILT)) - io(back));
    tilt(deg); roomy(io(clamp(el / TILT)) - io(back));
    { const on_ = el >= 0 && el < fx.end; for (const e of [board, ...painted]) { e.style.borderColor = on_ ? 'transparent' : ''; e.style.boxShadow = on_ ? 'none' : ''; } }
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
  const loop = now => { if (!t0) t0 = now; const el = now - t0; draw(Math.min(el, total)); raf = el < total ? requestAnimationFrame(loop) : 0; if (!raf) $('keys').style.opacity = 1; };
  const play = () => { cancelAnimationFrame(raf); t0 = 0; $('keys').style.opacity = 0; raf = requestAnimationFrame(loop); };
  $('again').onclick = play;
  // 切り替えたら、その普段の角度から通しで見直す
  for (const b of document.querySelectorAll('[data-base]')) b.onclick = () => {
    base = BASE[b.dataset.base];
    for (const o of document.querySelectorAll('[data-base]')) o.classList.toggle('on', o === b);
    play();
  };
  addEventListener('resize', () => { size(); if (!raf) draw(Number(new URLSearchParams(location.search).get('t') ?? total)); });
  // 開いた直後は、普段の60度を少し見せてから始める
  $('wait').hidden = true;
  const at = new URLSearchParams(location.search).get('t'); // 確かめ用：その時刻の絵で止める
  if (at != null) draw(Number(at)); else { draw(-1); setTimeout(() => { if (!raf) play(); }, 900); }
}
