// カメラ角度の見比べ（試作版だけ）。今の卓（demo3d.html）の上に、羽根帚の部品をそのまま描き、角度だけ変えて見る。部品も土台も書きかえない。
// A：卓は平らなまま。床（盤の面）は実際の札にぴったりで、高さのある物だけ、その角度から見たように上へずれる
// B：卓（CSS の3D）と演出を、盤の中心を軸に同じだけ傾ける
const ANGLES = [90, 60, 45, 30], STILL = 6050, name = a => a + '度' + (a === 90 ? '（今）' : '');
const q = new URLSearchParams(location.search), $ = id => document.getElementById(id);
const mark = (root, m) => { for (const b of root.querySelectorAll('[data-m]')) b.classList.toggle('on', b.dataset.m === m); };

if (!q.has('a')) list(); else view().catch(e => { $('tag').textContent = '表示できませんでした：' + e.message; console.error(e); });

function list() {
  let mode = 'A';
  $('list').hidden = false;
  const W = innerWidth, H = innerHeight, cells = ANGLES.map(a => {
    const c = document.createElement('div'); c.className = 'cell';
    c.innerHTML = `<b>${name(a)}</b><div class="box"><iframe title="${name(a)}" tabindex="-1" scrolling="no"></iframe><button type="button" class="hit" aria-label="${name(a)}を全画面で見る"></button></div>`;
    $('grid').appendChild(c);
    c.querySelector('.hit').onclick = () => { const f = $('full'); f.src = `lab-angle.html?a=${a}&m=${mode}&full=1`; f.hidden = false; };
    return { a, box: c.querySelector('.box'), f: c.querySelector('iframe') };
  });
  const fit = () => { for (const { box, f } of cells) { const k = box.clientWidth / W; box.style.height = H * k + 'px'; Object.assign(f.style, { width: W + 'px', height: H + 'px', transform: `scale(${k})` }); } };
  fit(); addEventListener('resize', fit);
  // 4つを順番に読む（いちどに描くと固まるので）
  const load = async () => { mark($('list'), mode); for (const { a, f } of cells) await new Promise(ok => { f.onload = () => setTimeout(ok, 900); f.src = `lab-angle.html?a=${a}&m=${mode}`; setTimeout(ok, 6000); }); };
  for (const b of $('list').querySelectorAll('[data-m]')) b.onclick = () => { mode = b.dataset.m; load(); };
  addEventListener('message', e => { if (e.origin === location.origin && e.data === 'angle:close') { $('full').hidden = true; $('full').src = 'about:blank'; } });
  load();
}

async function view() {
  let angle = Number(q.get('a')) || 90, mode = q.get('m') === 'B' ? 'B' : 'A';
  const full = q.has('full');
  $('view').hidden = false;
  window.__fx3d = { q: 'sp' };
  // 今の卓を開いて、一覧や操作の帯を隠す
  const frame = $('table');
  frame.src = 'demo3d.html';
  const win = await new Promise((ok, ng) => {
    const t0 = performance.now(), iv = setInterval(() => {
      const w = frame.contentWindow;
      if (w?.__duel?.state && w.fx3dBoard && w.document.getElementById('duel-host')?.shadowRoot?.querySelector('#board [data-uid]')) { clearInterval(iv); ok(w); }
      else if (performance.now() - t0 > 20000) { clearInterval(iv); ng(new Error('卓が開けません')); }
    }, 100);
  });
  const st = win.document.createElement('style'); st.textContent = '#list,#bar,#opts,#open,#shield{display:none!important}'; win.document.head.appendChild(st);
  await new Promise(ok => setTimeout(ok, 700)); // 札の並びが落ち着くまで

  const { THREE, environment, bloomPipeline } = await import('./lab-3d.js');
  const part = await import('./lab-harpie.js?v=20261205090531');
  const root = win.document.getElementById('duel-host').shadowRoot, S = win.__duel.state;
  // 見比べ用：相手の伏せ札を「このあと壊れる札」にする（卓の状態は変えず、演出に渡す写しだけ）
  const cards = { ...S.cards }, theirs = [...root.querySelectorAll('#board [data-zone^="1:st"] [data-uid]')];
  for (const e of theirs) cards[e.dataset.uid] = { ...S.cards[e.dataset.uid], zone: 'gy', owner: 1 };
  const host = { __duel: { state: { ...S, cards } }, document: win.document, fx3dBoard: win.fx3dBoard, fx3dCard: win.fx3dCard, fx3dBack: win.fx3dBack, fx3dPicked: () => '4678' };

  const canvas = $('fx');
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, preserveDrawingBuffer: !full });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, .1, 100), post = bloomPipeline(renderer);
  scene.environment = environment(renderer);
  const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const fx = part.build({ renderer, scene, camera, host, tex });
  for (const e of theirs) e.style.visibility = 'hidden'; // 演出の札と二重にしない
  const world = new THREE.Group();
  for (const o of [...scene.children]) if (!o.isLight) world.add(o);
  scene.add(world);

  let W, H;
  const size = () => {
    W = innerWidth; H = innerHeight;
    renderer.setPixelRatio(Math.min(full ? 1.25 : 1, devicePixelRatio || 1)); renderer.setSize(W, H, false); camera.aspect = W / H;
    const buf = renderer.getDrawingBufferSize(new THREE.Vector2()); post.size(buf.x, buf.y); fx.layout(W, H, buf);
  };
  const move = new THREE.Matrix4(), shear = new THREE.Matrix4(), back = new THREE.Matrix4();
  const draw = t => {
    if (innerWidth !== W || innerHeight !== H) size();
    const tilt = THREE.MathUtils.degToRad(90 - angle);
    world.rotation.x = mode === 'B' ? -tilt : 0;
    fx.draw(t);
    camera.updateProjectionMatrix();
    if (mode === 'A' && tilt > 0) {
      const p = camera.position;
      shear.makeShear(0, 0, 0, Math.tan(tilt), 0, 0); // 高さ z の分だけ画面の上へ
      camera.projectionMatrix.multiply(move.makeTranslation(-p.x, -p.y, -p.z)).multiply(shear).multiply(back.makeTranslation(p.x, p.y, p.z));
    }
    post.render(scene, camera);
  };
  // 卓の傾き：盤の中心を軸に、演出のカメラと同じ遠近で傾ける
  const tiltTable = () => {
    const el = $('tilt');
    if (mode !== 'B' || angle === 90) { el.style.transform = ''; $('view').style.perspective = ''; return; }
    const b = win.fx3dBoard().board;
    $('view').style.perspective = innerHeight / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) + 'px';
    el.style.transformOrigin = `${b.left + b.width / 2}px ${b.top + b.height / 2}px`;
    el.style.transform = `rotateX(${90 - angle}deg)`;
  };

  let playing = false, t0 = 0;
  const loop = now => { if (!playing) return; if (!t0) t0 = now; draw((now - t0) % (fx.end + 600)); requestAnimationFrame(loop); };
  const show = () => {
    $('tag').textContent = `${name(angle)}　${mode}`;
    mark($('keys'), mode);
    for (const b of $('angles').children) b.classList.toggle('on', Number(b.dataset.a) === angle);
    tiltTable(); if (!playing) draw(STILL);
  };
  size();
  if (full) {
    $('keys').hidden = false;
    for (const a of ANGLES) { const b = document.createElement('button'); b.type = 'button'; b.dataset.a = a; b.textContent = name(a); b.onclick = () => { angle = a; show(); }; $('angles').appendChild(b); }
    for (const b of $('keys').querySelectorAll('[data-m]')) b.onclick = () => { mode = b.dataset.m; show(); };
    $('move').onclick = () => { playing = !playing; $('move').textContent = playing ? '■ 止める' : '▶ 動かす'; if (playing) { t0 = 0; requestAnimationFrame(loop); } else draw(STILL); };
    $('close').onclick = () => { playing = false; if (parent !== window) parent.postMessage('angle:close', location.origin); else location.href = 'lab-angle.html'; };
  }
  addEventListener('resize', show);
  show();
}
