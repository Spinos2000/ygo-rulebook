// 卓の大きさの見比べ（試作版だけ）。置き場の位置関係はどの案も同じで、大きさと間隔と傾きだけを変える。
// s=中央のマスの倍率／pitch=中央の列の間隔／side=左右の列の中心（盤の中心から）／half=左右の列の見える半幅／mid=自分と相手の間／gap=同じ側の段の間／rest=待機中の傾き
const PLANS = [
  { name: '今のまま', s: .9, pitch: 53, side: 152.5, half: 20, mid: 43, gap: 12, rest: 30 },
  { name: '案1 横を詰めて札を大きく', s: 1, pitch: 54.5, side: 157.5, half: 20, mid: 43, gap: 8, rest: 30 },
  { name: '案2 左右の列を細く', s: 1.02, pitch: 60, side: 162.5, half: 10, mid: 43, gap: 10, rest: 30 },
  { name: '案3 傾きを軽く（70度）', s: .9, pitch: 53, side: 152.5, half: 20, mid: 43, gap: 12, rest: 20 },
  { name: '案4 案1＋案2', s: 1.1, pitch: 60.5, side: 162.5, half: 10, mid: 43, gap: 6, rest: 30 },
  { name: '案5 前の大きさ＋間だけ離す', s: 1, pitch: 57, side: 164.5, half: 20, mid: 43, gap: 3, rest: 30 },
  // 案6：遠近を弱める（同じ角度のままカメラを遠くして画角を狭める）
  { name: '案6 案5を横いっぱい（遠近を弱く）', s: 1, pitch: 57, side: 164.5, half: 20, mid: 43, gap: 3, rest: 30, fov: 9 },
  // 案7：遠近はそのままで、奥の段ほど横に広げて大きくし、画面でほぼ長方形にする
  { name: '案7 案5を横いっぱい（奥を広げる）', s: 1, pitch: 57, side: 164.5, half: 20, mid: 43, gap: 3, rest: 30, flatten: true },
  // 見切れ版：案6のまま、左右の列を画面の外へはみ出させて中央を大きくする。out は列の札の隠れる割合
  { name: '案8 見切れ少し（列の7〜8割が見える）', s: 1, pitch: 57, side: 164.5, half: 20, mid: 43, gap: 3, rest: 30, fov: 9, out: .24 },
  { name: '案9 見切れ大きめ（列の約半分が見える）', s: 1, pitch: 57, side: 164.5, half: 20, mid: 43, gap: 3, rest: 30, fov: 9, out: .5 },
  { name: '案9（遠近あり）', s: 1, pitch: 57, side: 164.5, half: 20, mid: 43, gap: 3, rest: 30, out: .62 },
];
const PLAY = 45, STILL = 7700;
const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search);
main().catch(e => { $('wait').hidden = false; $('wait').textContent = '表示できませんでした：' + e.message; console.error(e); });

async function main() {
  window.__fx3d = { q: 'sp' };
  const frame = $('table'); frame.src = 'demo3d.html';
  const win = await new Promise((ok, ng) => {
    const t0 = performance.now(), iv = setInterval(() => {
      const w = frame.contentWindow;
      if (w?.__duel?.state && w.fx3dBoard && w.document.getElementById('duel-host')?.shadowRoot?.querySelector('#board [data-uid]')) { clearInterval(iv); ok(w); }
      else if (performance.now() - t0 > 20000) { clearInterval(iv); ng(new Error('卓が開けません')); }
    }, 100);
  });
  const doc = win.document, root = doc.getElementById('duel-host').shadowRoot, board = root.getElementById('board');
  const hide = doc.createElement('style'); hide.textContent = '#list,#bar,#opts,#open,#shield{display:none!important}'; doc.head.appendChild(hide);
  await new Promise(ok => setTimeout(ok, 4000)); // 手札が開いて盤の大きさが決まるまで
  { const h = board.getBoundingClientRect().height + 'px'; Object.assign(board.style, { height: h, minHeight: h, maxHeight: h, flex: 'none' }); }
  const { THREE, environment, bloomPipeline } = await import('./lab-3d.js');
  const momo = await import('./lab-momo.js?v=20261204204445');
  const part = await import('./lab-harpie.js?v=20261205121657');
  const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const S = win.__duel.state, theirs = [...root.querySelectorAll('#board [data-zone^="1:st"] [data-uid]')];
  const cards = { ...S.cards }; for (const e of theirs) cards[e.dataset.uid] = { ...S.cards[e.dataset.uid], zone: 'gy', owner: 1 };
  const host = { __duel: { state: { ...S, cards } }, document: doc, fx3dBoard: win.fx3dBoard, fx3dCard: win.fx3dCard, fx3dBack: win.fx3dBack, fx3dPicked: () => '4678' };

  // 元の場所（傾けも寄せもしていない状態）
  const W = innerWidth, H = innerHeight, br = board.getBoundingClientRect(), cx = br.left + br.width / 2, cy = br.top + br.height / 2;
  const cells = [...root.querySelectorAll('#board [data-zone], #board [data-pile]')].map(e => { const r = e.getBoundingClientRect(); return { e, x: r.left + r.width / 2 - cx, y: r.top + r.height / 2 - cy, w: r.width, h: r.height, side: !!e.dataset.pile || /:fz:/.test(e.dataset.zone || '') }; });

  // 重ね方：プレイマットの色 → 下の描画面（背景と枠）→ 盤（札）→ 上の描画面 → LP・手札
  const surface = z => { const c = doc.createElement('canvas'); c.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:' + z; board.parentNode.insertBefore(c, board); return c; };
  const make = z => { const r = new THREE.WebGLRenderer({ canvas: surface(z), alpha: true, antialias: false }); r.setClearColor(0x000000, 0); r.setPixelRatio(Math.min(1.25, devicePixelRatio || 1)); r.setSize(W, H, false); const p = bloomPipeline(r), b = r.getDrawingBufferSize(new THREE.Vector2()); p.size(b.x, b.y); return { r, post: p, buf: b }; };
  const low = make(0), high = make(2);
  const painted = [board, ...board.querySelectorAll('*')].filter(e => win.getComputedStyle(e).backgroundImage.startsWith('radial-gradient') && e.getBoundingClientRect().width > W * .8);
  const mat = doc.createElement('div'); mat.style.cssText = `position:fixed;left:${br.left}px;top:${br.top}px;width:${br.width}px;height:${br.height}px;z-index:0;pointer-events:none`;
  if (painted[0]) mat.style.backgroundImage = win.getComputedStyle(painted[0]).backgroundImage;
  board.parentNode.insertBefore(mat, board.parentNode.querySelector('canvas'));
  for (const e of painted) e.style.backgroundImage = 'none';
  for (const e of [board, ...root.querySelectorAll('header, #side0, #side1, #hand1, #tray, #hand0, #handHold')]) {
    if (win.getComputedStyle(e).position === 'static') e.style.position = 'relative';
    e.style.zIndex = e === board ? 1 : /^(tray|hand0|handHold)$/.test(e.id) ? 30 : 5;
  }
  const flat = doc.createElement('style'); flat.textContent = '#board [data-zone],#board [data-pile]{transition:none!important}'; root.appendChild(flat);
  for (const c of cells) for (const [k, v] of [['background', 'transparent'], ['border-color', 'transparent'], ['box-shadow', 'none']]) c.e.style.setProperty(k, v, 'important');
  board.style.transformOrigin = mat.style.transformOrigin = `${cx - br.left}px ${cy - br.top}px`;
  const env = environment(high.r);

  const camera = new THREE.PerspectiveCamera(35, W / H, .1, 400);
  let P = 0;
  const lens = fov => { camera.fov = fov || 35; camera.updateProjectionMatrix(); P = H / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); };
  lens();
  const tiltCss = deg => `translate(${W / 2 - cx}px,${H / 2 - cy}px) perspective(${P}px) translate(${cx - W / 2}px,${cy - H / 2}px) rotateX(${deg}deg)`;

  // 案どおりに置き場を並べる
  const arrange = (p, deg = p.rest) => {
    // 傾けた時の遠近の分を打ち消す倍率（盤の中心から下へ y の段。いちばん手前の段を1にする）
    const w = y => (p.flatten ? (P - y * Math.sin(deg * Math.PI / 180)) / (P - 230 * Math.sin(deg * Math.PI / 180)) : 1);
    for (const c of cells) {
      const e = c.e;
      if (c.side) {
        const f = w(c.y);
        e.style.scale = p.flatten ? String(f) : ''; e.style.translate = `${Math.sign(c.x) * p.side * f - c.x}px 0`;
        const cut = p.half < c.w / 2 ? `inset(0 ${(1 - p.half * 2 / c.w) * 50}% 0 ${(1 - p.half * 2 / c.w) * 50}%)` : '';
        for (const k of e.children) if (!k.classList.contains('cnt')) k.style.clipPath = cut;
        continue;
      }
      const who = e.dataset.zone.split(':')[0] === '1' ? -1 : 1, col = Math.round(c.x / 57), outer = Math.abs(c.y) > 90;
      const y = who * (p.mid / 2 + c.h * p.s / 2 + (outer ? c.h * p.s + p.gap : 0));
      const f = w(y);
      e.style.scale = String(p.s * f); e.style.translate = `${col * p.pitch * f - c.x}px ${y - c.y}px`;
    }
  };
  // 傾けた時に左右の端（枚数の丸も）が画面に収まる倍率
  const fitK = (p, deg) => {
    board.style.transform = mat.style.transform = tiltCss(deg);
    let ext = 0;
    if (p.out) {
      for (const c of cells) if (c.side) { const r = c.e.getBoundingClientRect(); ext = Math.max(ext, Math.abs(r.left + r.width / 2 - W / 2) + r.width * (.5 - p.out)); }
      let main = 0;
      for (const c of cells) if (!c.side) { const r = c.e.getBoundingClientRect(); main = Math.max(main, W / 2 - r.left, r.right - W / 2); }
      return Math.min(1.35, W / 2 / ext, (W / 2 - 1) / main);
    }
    for (const c of cells) if (c.side) {
      const r = c.e.getBoundingClientRect(), mid = r.left + r.width / 2, half = r.width / 2 * Math.min(1, p.half * 2 / c.w);
      ext = Math.max(ext, Math.abs(mid - W / 2) + half);
      for (const n of c.e.querySelectorAll('.cnt')) { const q = n.getBoundingClientRect(); ext = Math.max(ext, W / 2 - q.left, q.right - W / 2); }
    }
    return Math.min(1.3, (W / 2 - 2) / ext);
  };

  let scene, fx, world, frames, weather, K = { rest: 1, play: 1 }, plan = PLANS[0];
  const build = async () => {
    board.style.transform = mat.style.transform = 'none'; lens(plan.fov); arrange(plan, mode === 'play' ? PLAY : plan.rest);
    scene = new THREE.Scene();
    for (const e of theirs) e.style.visibility = '';
    fx = part.build({ renderer: high.r, scene, camera, host, tex, stand: true, wide: true });
    low.r.shadowMap.enabled = false;
    for (const o of fx.low) o.layers.set(1);
    world = new THREE.Group(); for (const o of [...scene.children]) if (!o.isLight) world.add(o); scene.add(world);
    fx.layout(W, H, high.buf);
    frames = new THREE.Group(); world.add(frames);
    const frameMat = new THREE.MeshBasicMaterial({ color: 0x5c8c78, transparent: true, opacity: .9, depthWrite: false, depthTest: false });
    for (const c of cells) {
      let r = c.e.getBoundingClientRect();
      if (c.side && plan.half < c.w / 2) r = { left: r.left + r.width / 2 - p_half(c), top: r.top, width: p_half(c) * 2, height: r.height };
      const a = momo.at3d(r); if (!a) continue;
      for (const [w, h, x, y] of [[a.w, .03, 0, a.h / 2], [a.w, .03, 0, -a.h / 2], [.03, a.h, a.w / 2, 0], [.03, a.h, -a.w / 2, 0]]) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, .05), frameMat); m.position.set(a.x + x, a.y + y, .03); m.renderOrder = -2; m.layers.set(1); frames.add(m);
      }
    }
    K = { rest: fitK(plan, plan.rest), play: fitK(plan, PLAY) };
  };
  const p_half = c => Math.min(plan.half, c.w / 2);

  let mode = Q.get('m') === 'play' ? 'play' : 'rest';
  const q1 = s => root.querySelector(s);
  const show = () => {
    const play = mode === 'play', deg = play ? PLAY : plan.rest, k = K[mode], dy = play ? 392 - cy : 0, p = play ? 1 : 0;
    const wide = plan.flatten ? br.width * .13 : 0; mat.style.left = `${br.left - wide}px`; mat.style.width = `${br.width + wide * 2}px`; mat.style.transformOrigin = `${cx - br.left + wide}px ${cy - br.top}px`;
    board.style.transform = mat.style.transform = `translate(0px,${dy}px) scale(${k}) ` + tiltCss(deg);
    q1('header').style.opacity = 1 - p;
    for (const [id, ox] of [['#side1', 'left'], ['#side0', 'right']]) { const e = q1(id); e.style.transformOrigin = ox + ' top'; e.style.transform = play ? 'translateY(-58px) scale(1,.55)' : ''; }
    const opp = q1('#hand1'); opp.style.transformOrigin = '50% 0'; opp.style.transform = play ? 'translateY(-92px) scale(.6)' : ''; opp.style.opacity = 1 - .5 * p;
    for (const e of root.querySelectorAll('#handHold, #tray')) e.style.translate = play ? '0 60px' : '';
    for (const e of [board, ...painted]) { e.style.borderColor = play || plan.flatten ? 'transparent' : ''; e.style.boxShadow = play || plan.flatten ? 'none' : ''; }
    for (const e of theirs) e.style.visibility = play ? 'hidden' : '';
    camera.zoom = k; camera.setViewOffset(W, H, -(cx - W / 2) * (1 - k), -((cy - H / 2) * (1 - k) + dy), W, H);
    world.rotation.x = -THREE.MathUtils.degToRad(deg);
    fx.draw(play ? STILL : 0);
    const was = world.children.map(o => o.visible);
    if (!play) for (const o of world.children) o.visible = o === frames;
    scene.environment = null; camera.layers.set(1); low.post.render(scene, camera);
    scene.environment = env; camera.layers.set(0); high.post.render(scene, camera);
    world.children.forEach((o, i) => { o.visible = was[i]; });
    // 見切れる列の枚数の数字と名前は、画面の内側へ置き直す
    for (const n of board.querySelectorAll('[data-pile] .cnt, [data-pile] .pl, [data-pile] .zl, [data-zone*=":fz:"] .cnt, [data-zone*=":fz:"] .zl')) {
      n.style.translate = '';
      if (!plan.out) continue;
      if (win.getComputedStyle(n).display === 'inline') n.style.display = 'inline-block';
      const q = n.getBoundingClientRect(), move = q.left < 2 ? 2 - q.left : q.right > W - 2 ? W - 2 - q.right : 0;
      if (move) n.style.translate = `${move / k}px 0`;
    }
    // 中央の札の横幅（自分のモンスターのうち中央に近い1枚の、画面での幅）
    const mine = [...root.querySelectorAll('#board [data-zone^="0:mz"] [data-uid]')].map(e => e.getBoundingClientRect()).sort((a, b) => Math.abs(a.left + a.width / 2 - W / 2) - Math.abs(b.left + b.width / 2 - W / 2))[0];
    $('px').textContent = mine ? `札の幅 ${Math.round(mine.width)}px` : '';
    const seen = [...board.querySelectorAll('[data-pile]')].map(e => { const q = e.getBoundingClientRect(); return (Math.min(W, q.right) - Math.max(0, q.left)); });
    const far = [...root.querySelectorAll('#board [data-zone^="1:mz"] [data-uid]')].map(e => e.getBoundingClientRect().width)[0];
    if (mine && far) $('px').textContent = `札 手前${Math.round(mine.width)}／奥${Math.round(far)}px`;
    window.__size = { far: Math.round((far || 0) * 10) / 10, seen: Math.round(Math.min(...seen)), top: Math.round(Math.min(...cells.map(c => c.e.getBoundingClientRect().top))), bottom: Math.round(Math.max(...cells.map(c => c.e.getBoundingClientRect().bottom))), plan: plan.name, mode, card: mine ? Math.round(mine.width * 10) / 10 : 0, k: Math.round(k * 1000) / 1000 };
    for (const b of document.querySelectorAll('[data-v]')) b.classList.toggle('on', PLANS[Number(b.dataset.v)] === plan);
    for (const b of document.querySelectorAll('[data-m]')) b.classList.toggle('on', b.dataset.m === mode);
  };
  const choose = async i => { plan = PLANS[i] || PLANS[0]; await build(); show(); };
  for (const b of document.querySelectorAll('[data-v]')) b.onclick = () => choose(Number(b.dataset.v));
  for (const b of document.querySelectorAll('[data-m]')) b.onclick = async () => { mode = b.dataset.m; if (plan.flatten) await build(); show(); };
  addEventListener('resize', () => show());
  window.__choose = async (i, m) => { mode = m; await choose(i); const side = [...board.querySelectorAll('[data-pile]')].map(e => e.getBoundingClientRect()); return { ...window.__size, left: Math.round(Math.min(...side.map(r => r.left))), right: Math.round(Math.max(...side.map(r => r.right))) }; };
  await choose(Number(Q.get('v')) || 0);
  $('wait').hidden = true;
}
