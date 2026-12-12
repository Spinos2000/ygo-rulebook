// 傾く卓の土台（COLOだけが書く）：普段60度／演出45度（約0.35秒）・卓の大きさ「9遠近」。見本は lab-45。
// この土台に乗る札は lab-table45-list.js に書いた札だけ（ほかの札は今までどおり）。
// 演出の部品の約束（lab-stage.js の約束に足す分）：
//   build({ renderer, scene, camera, host, tex, table }) → { layout(w,h,buf), draw(t), end, lead?, core?, low?, breaks?, dispose?, start?(clock), stop?() }
//     core:true の時はレイヤー2の物を最後に重ねて描く。table.mat＝プレイマットの板（盤と一緒に暗くする時に使う。stop() で戻す）
//     table.leadOK：傾きを part.lead ミリ秒あとから始められる（end は lead 込み）
//     build は傾きを外した状態で呼ぶ（画面の四角がそのまま測れる。後で測る時は table.flat(() => …)）
//     low：カードより下の層に出す物の配列。start(clock)：出た時に1回（clock() は今の時刻ミリ秒。効果音用）。stop()：飛ばした時・片付けの時
//   任意で export async function load()、export const warmAt = [時刻…]（先に1回ずつ描いて準備する場面）
import { THREE, environment, bloomPipeline } from './lab-3d.js';
import { release } from './lab-stage.js';
import { deckStacks, shakeOf } from './lab-deck.js';

const REST = 26, PLAY = 45, TILT = 350, OUT = .62, P = 900; // 傾き（ふだん26度・演出45度）と遠近900px。lab-45.js・board-tilt.js と同じ（12-13）
const fovFor = h => 2 * Math.atan(h / 2 / P) * 180 / Math.PI;
const io = k => k * k * (3 - 2 * k), clamp = k => Math.max(0, Math.min(1, k));
const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

/** 卓（shadow root）を傾く卓にする。1ページに1回 */
export async function setupTable(root) {
  const board = root.getElementById('board'), q1 = s => root.querySelector(s);
  // 左右の列は画面の外へ見切れるので、ページが横に広がらないようにする
  for (const e of [document.documentElement, document.body]) e.style.overflow = 'hidden';
  // 盤の大きさが落ち着くまで待つ
  await new Promise(ok => {
    let last = '', same = 0; const t0 = performance.now(), iv = setInterval(() => {
      const b = board.getBoundingClientRect(), now = [b.top, b.height].map(Math.round).join();
      same = now === last ? same + 100 : 0; last = now;
      if ((same >= 600 && performance.now() - t0 > 900) || performance.now() - t0 > 6000) { clearInterval(iv); ok(); }
    }, 100);
  });
  { const h = board.getBoundingClientRect().height + 'px'; Object.assign(board.style, { height: h, minHeight: h, maxHeight: h, flex: 'none' }); }
  // 置き場の間を少し離す（位置関係はそのまま）。描き直しで消えないように、マスの名前で指定した決まりとして書く
  const sheet = document.createElement('style');
  {
    const b = board.getBoundingClientRect(), mx = b.left + b.width / 2, my = b.top + b.height / 2, rules = [];
    for (const e of board.querySelectorAll('[data-zone], [data-pile]')) {
      const r = e.getBoundingClientRect(), x = r.left + r.width / 2 - mx, y = r.top + r.height / 2 - my;
      const sel = e.dataset.pile ? `#board [data-pile="${e.dataset.pile}"]` : `#board [data-zone="${e.dataset.zone}"]`, kind = (e.dataset.zone || '').split(':')[1];
      if (kind === 'fz') { rules.push(`${sel}{visibility:hidden!important}`); continue; }
      if (e.dataset.pile) { rules.push(`${sel}{translate:${Math.sign(x) * 164.5 - x}px 0}`); continue; }
      const who = e.dataset.zone.split(':')[0] === '1' ? -1 : 1, to = who * (43 / 2 + r.height / 2 + (Math.abs(y) > 90 ? r.height + 3 : 0));
      rules.push(`${sel}{translate:${Math.round(x / 57) * 57 - x}px ${to - y}px}`);
    }
    sheet.textContent = rules.join('\n');
  }
  root.appendChild(sheet);
  deckStacks(root); // デッキは残り枚数の厚みの束に
  // 描画面2枚：下（カードより下）→ #board → 上。間にプレイマットの色の板
  const surface = z => { const c = document.createElement('canvas'); c.style.cssText = `position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;visibility:hidden;z-index:${z}`; board.parentNode.insertBefore(c, board); return c; };
  const make = z => { const r = new THREE.WebGLRenderer({ canvas: surface(z), alpha: true, antialias: false }); r.setClearColor(0x000000, 0); return { r, post: bloomPipeline(r) }; };
  const low = make(0), high = make(3), env = environment(high.r);
  const painted = [board, ...board.querySelectorAll('*')].filter(e => getComputedStyle(e).backgroundImage.startsWith('radial-gradient') && e.getBoundingClientRect().width > innerWidth * .8);
  const mat = document.createElement('div'), br = board.getBoundingClientRect();
  mat.style.cssText = `position:fixed;left:${br.left}px;top:${br.top}px;width:${br.width}px;height:${br.height}px;z-index:0;pointer-events:none`;
  if (painted[0]) mat.style.backgroundImage = getComputedStyle(painted[0]).backgroundImage;
  board.parentNode.insertBefore(mat, low.r.domElement);
  for (const e of painted) e.style.backgroundImage = 'none';
  for (const e of [board, ...root.querySelectorAll('header, #side0, #side1, #hand1, #tray, #hand0, #handHold')]) {
    if (getComputedStyle(e).position === 'static') e.style.position = 'relative';
    e.style.zIndex = e === board ? 1 : /^(tray|hand0|handHold)$/.test(e.id) ? 30 : 5; // 自分の手札はいつも一番手前
  }
  // 演出の間は、卓の枠の線と塗りを消して3Dの枠に替える
  const bare = document.createElement('style'); bare.disabled = true;
  root.appendChild(bare);
  bare.textContent = '#board,#board [data-zone],#board [data-pile]{background:transparent!important;border-color:transparent!important;box-shadow:none!important}';

  let cx = 0, cy = 0, W = innerWidth, H = innerHeight, kRest = 1, kPlay = 1, live = null, raf = 0;
  const camera0 = new THREE.PerspectiveCamera(35, W / H, .1, 400);
  const tilt = (deg, camera) => {
    if (live) live.world.rotation.x = -THREE.MathUtils.degToRad(deg);
    const P = H / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), dx = W / 2 - cx, dy = H / 2 - cy;
    board.style.transform = mat.style.transform = `translate(${dx}px,${dy}px) perspective(${P}px) translate(${-dx}px,${-dy}px) rotateX(${deg}deg)`;
  };
  /* p：0＝普段 → 1＝演出中。LP欄は細く、相手の手札は薄く小さく、卓を大きく中央へ */
  const pose = (p, camera = live?.camera || camera0) => {
    camera.zoom = 1; camera.clearViewOffset(); tilt(REST + (PLAY - REST) * p, camera);
    const k = kRest + (kPlay - kRest) * p, dy = (H * 392 / 812 - cy) * p;
    board.style.transform = mat.style.transform = `translate(0px,${dy}px) scale(${k}) ${board.style.transform}`;
    camera.zoom = k; camera.setViewOffset(W, H, -(cx - W / 2) * (1 - k), -((cy - H / 2) * (1 - k) + dy), W, H);
    const head = q1('header'); if (head) head.style.opacity = 1 - p;
    for (const [id, ox] of [['#side1', 'left'], ['#side0', 'right']]) { const e = q1(id); if (e) { e.style.transformOrigin = ox + ' top'; e.style.transform = p ? `translateY(${-58 * p}px) scaleY(${1 - .45 * p})` : ''; } }
    const opp = q1('#hand1'); if (opp) { opp.style.transformOrigin = '50% 0'; opp.style.transform = p ? `translateY(${-92 * p}px) scale(${1 - .4 * p})` : ''; opp.style.opacity = 1 - .5 * p; }
    for (const e of root.querySelectorAll('#handHold, #tray')) e.style.translate = p ? `0 ${96 * p}px` : '';
    inside(k);
  };
  /* 見切れる列の枚数と名前は画面の内側へ */
  const inside = k => {
    for (const n of board.querySelectorAll('[data-pile] .cnt, [data-pile] .pl')) {
      n.style.translate = '';
      if (getComputedStyle(n).display === 'inline') n.style.display = 'inline-block';
      const q = n.getBoundingClientRect(), move = q.left < 2 ? 2 - q.left : q.right > innerWidth - 2 ? innerWidth - 2 - q.right : 0;
      if (move) n.style.translate = `${move / k}px 0`;
    }
  };
  const flat = fn => { const was = board.style.transform; board.style.transform = 'none'; try { return fn(); } finally { board.style.transform = was; } };
  /* 左右の列は決まった割合まではみ出してよいが、中央の5列は切らない倍率 */
  const fit = deg => {
    tilt(deg, camera0);
    const half = innerWidth / 2;
    const far = Math.max(...[...board.querySelectorAll('[data-pile]')].map(e => { const q = e.getBoundingClientRect(); return Math.abs(q.left + q.width / 2 - half) + q.width * (.5 - OUT); }));
    const main = Math.max(...[...board.querySelectorAll('[data-zone]:not([data-zone*=":fz:"])')].map(e => { const q = e.getBoundingClientRect(); return Math.max(half - q.left, q.right - half); }));
    return Math.min(1.35, half / far, (half - 1) / main);
  };
  const measure = () => {
    W = innerWidth; H = innerHeight; camera0.aspect = W / H; camera0.fov = fovFor(H); camera0.updateProjectionMatrix();
    flat(() => { const r = board.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; });
    board.style.transformOrigin = mat.style.transformOrigin = `${board.offsetWidth / 2}px ${board.offsetHeight / 2}px`;
    kPlay = fit(PLAY); kRest = fit(REST); pose(0, camera0);
  };
  measure();
  setInterval(() => { if (!live) inside(kRest); }, 300);

  function build(mod, host) {
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(fovFor(innerHeight), innerWidth / innerHeight, .1, 400);
    const part = flat(() => mod.build({ renderer: high.r, scene, camera, host, tex, table: { flat, root, board, low: low.r, mat, leadOK: true } }));
    for (const o of part.low || []) o.traverse(c => c.layers.set(1));
    const world = new THREE.Group();
    for (const o of [...scene.children]) if (!o.isLight) world.add(o);
    scene.add(world);
    // 配置の枠：厚みのある立体の枠（下の層）
    const frames = new THREE.Group(); world.add(frames);
    const ratio = Math.min(1.25, devicePixelRatio || 1);
    for (const s of [low, high]) { s.r.setPixelRatio(ratio); s.r.setSize(W, H, false); const b = s.r.getDrawingBufferSize(new THREE.Vector2()); s.post.size(b.x, b.y); }
    camera.aspect = W / H; camera.updateProjectionMatrix();
    flat(() => {
      part.layout?.(W, H, high.r.getDrawingBufferSize(new THREE.Vector2())); camera.updateProjectionMatrix();
      // 画面の四角 → 場所（原点の面で、カメラから見て同じ所になるように）
      const h = 2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), px = h / H;
      const frameMat = new THREE.MeshBasicMaterial({ color: 0x5c8c78, transparent: true, opacity: .9, depthWrite: false, depthTest: false });
      for (const e of board.querySelectorAll('[data-zone]:not([data-zone*=":fz:"]), [data-pile]')) {
        const r = e.getBoundingClientRect(), x = (r.left + r.width / 2 - W / 2) * px, y = (H / 2 - r.top - r.height / 2) * px, w = r.width * px, hh = r.height * px, T = 2.5 * px;
        for (const [a, b, dx, dy] of [[w, T, 0, hh / 2], [w, T, 0, -hh / 2], [T, hh, w / 2, 0], [T, hh, -w / 2, 0]]) {
          const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, 4 * px), frameMat); m.position.set(x + dx, y + dy, .03); m.renderOrder = -2; m.layers.set(1); frames.add(m);
        }
      }
    });
    return { part, scene, camera, world, frames, base: camera.position.clone() };
  }
  const render = p => {
    const { scene, camera } = p;
    low.r.shadowMap.enabled = false;
    scene.environment = null; camera.layers.set(1); low.post.render(scene, camera);
    scene.environment = env; camera.layers.set(0); high.post.render(scene, camera);
    // part.core：レイヤー2（黒い球の芯など）は、光のにじみを足した後に描く（灰色にならない）
    if (p.part.core) { const R = high.r, keep = R.autoClear; R.autoClear = false; R.setRenderTarget(null); R.clearDepth(); camera.layers.set(2); R.render(scene, camera); camera.layers.set(0); R.autoClear = keep; }
  };
  const show = on => { for (const s of [low, high]) s.r.domElement.style.visibility = on ? 'visible' : 'hidden'; bare.disabled = !on; };
  const drop = () => { cancelAnimationFrame(raf); if (!live) return; const p = live; live = null; p.part.stop?.(); release(p); show(false); pose(0, camera0); };

  return {
    /** 発動の前に：1回作って主な場面を描き、捨てる */
    async prepare(mod, host) {
      drop();
      const p = build(mod, host);
      for (const t of mod.warmAt || [0, p.part.end * .25, p.part.end * .5, p.part.end * .75]) { p.part.draw(t); render(p); await new Promise(ok => setTimeout(ok, 20)); }
      p.part.stop?.(); release(p); low.r.clear(); high.r.clear();
    },
    /** 演出を出す。傾き始めと同時に始め（part.lead がある時はその分あとで傾ける）、終わったら約0.35秒で普段へ戻って onDone。返り値の close() で飛ばす */
    play(mod, host, onDone) {
      drop();
      const p = live = build(mod, host);
      let t0 = null, el = 0;
      const frame = () => {
        const back = clamp((el - p.part.end) / TILT);
        pose(io(clamp((el - (p.part.lead || 0)) / TILT)) - io(back), p.camera); // lead＝札を置いて見せる間は傾けない
        const on = el <= p.part.end; show(on);
        if (on) {
          p.part.draw(el);
          // 画面が揺れる時は盤の札も同じ量・同じ時刻で（LP欄は動かさない）。次のコマの pose が元の位置から書き直すので、ずれは残らない
          const [sx, sy] = shakeOf(p.camera, p.base, H);
          if (sx || sy) board.style.transform = mat.style.transform = `translate(${sx}px,${sy}px) ${board.style.transform}`;
          render(p);
        }
      };
      show(true); frame(); p.part.start?.(() => el);
      const tick = now => {
        if (live !== p) return;
        t0 ??= now; el = now - t0; frame();
        if (el < p.part.end + TILT) raf = requestAnimationFrame(tick); else { drop(); onDone?.(); }
      };
      raf = requestAnimationFrame(tick);
      return { close() { if (live === p) drop(); } };
    },
    measure, flat,
  };
}
