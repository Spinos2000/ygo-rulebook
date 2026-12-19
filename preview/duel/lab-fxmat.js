// 卓ごと45度に傾けた実際のプレイ画面で、羽根帚を通しで見るデモ（試作版だけ）。今の卓（demo3d.html）を開き、この画面の中だけで重ね方を変える。
// 低い順：レイヤー1（渦）→ 配置の枠 → レイヤー2（光の粒）＝下の描画面 → カード（本物の卓の札）→ レイヤー3・4＝上の描画面。名前・LP・手札・ボタンは傾けず一番手前
// 傾き（真上からの角度）：演出中は45度の見下ろし。普段は 60度（30傾ける）／平ら／45度 を切り替えて比べる
// 斜め盤面（先輩が選んだ見え方。斜め版 lab-handhold-tilt と同じカメラ：遠近900px・26度）。?view=old で、従来の60度⇄45度に傾ける版（比較用）
// 斜め盤面にして見え方を1枚ずつ確かめ終えた札（ここに入った札は既定で斜め盤面。それ以外は ?view=tilt で試せる）
const OBL_READY = ['', 'pit', 'decree', 'hole', 'mirror', 'burial', 'reborn', 'cyclone', 'living', 'terra', 'dimension', 'sword', 'premature', 'dealing', 'fusion', 'torrent'], V = new URLSearchParams(location.search), OBL_P = 900;
const OBL = V.get('view') ? V.get('view') !== 'old' : OBL_READY.includes(V.get('card') || '');
const MATV = '20270195000000', PLAN0 = new URLSearchParams(location.search).get('plan') || '1';
const PLAY = +new URLSearchParams(location.search).get('play') || 45, TILT = 350, HOLD = 1300, BASE = { sixty: OBL ? 26 : 30 };
// 演出の間は（先輩の暫定採用の案3）：画面全体が舞台になり、LP欄は細く、手札は下がって、卓が中央に大きくなる。
// 左右のデッキ・墓地などの列は切れないように、盤の上下の横並びへなめらかに移る
const $ = id => document.getElementById(id);
// 卓の大きさは暫定の「9遠近」：左右の列を画面の外へはみ出させて中央5列を大きく、遠近あり。OUT は手前の列の隠れる割合
// 手札を下にしまうと確認ボタンが出る（lab-hand.js）
const OUT = .62;
// ?card=hole でブラック・ホール（部品は lab-hole45.js）。指定が無ければ羽根帚
// ?card=decree で神の宣告（部品は lab-decree45.js。伏せ札から発動し、相手のモンスター（既定）か、&kind=st で相手の魔法・罠を無効にする）
// ?card=mirror で聖なるバリア －ミラーフォース－（部品は lab-mirror45.js。伏せ札から発動する）
// ?card=reborn で死者蘇生（部品は lab-reborn45.js。墓地のモンスターをタップし、画面のどこでも横に滑らせると攻撃表示⇔守備表示、光るマスをタップで召喚。選ぶまで止まって待つ）
// ?card=cyclone でサイクロン（部品は lab-cyclone45.js。場の魔法・罠をタップすると雷が落ちて壊す。選ぶまで止まって待つ）
// ?card=burial でおろかな埋葬（部品は lab-burial45.js。山札のモンスターをタップすると、お墓の前の渦の穴へ入る。選ぶまで止まって待つ。腕の模型は lab-arm-hand.js と models/generic-hand）
// ?card=living でリビングデッドの呼び声（部品は lab-living45.js。伏せ札から発動し、自分の墓地のモンスター→光るマスの順にタップ。攻撃表示で出て、札は場に残る）
const CARD = new URLSearchParams(location.search).get('card'), HOLE = CARD === 'hole', MIRROR = CARD === 'mirror', PIT = CARD === 'pit', DECREE = CARD === 'decree' || PIT, KIND = new URLSearchParams(location.search).get('kind'), REBORN = CARD === 'reborn', CYCLONE = CARD === 'cyclone', LIVING = CARD === 'living', TERRA = CARD === 'terra', BURIAL = CARD === 'burial', DIM = CARD === 'dimension', SWORD = CARD === 'sword', PREM = CARD === 'premature', DEAL = CARD === 'dealing', FUSION = CARD === 'fusion', TORRENT = CARD === 'torrent', PICKS = FUSION || DEAL || REBORN || CYCLONE || LIVING || TERRA || BURIAL || DIM || PREM, AIMED = HOLE || MIRROR || DECREE || PICKS || SWORD || TORRENT, CODE = TORRENT ? '5114' : FUSION ? '4837' : DEAL ? '7002' : PREM ? '4966' : SWORD ? '4354' : DIM ? '5752' : BURIAL ? '5236' : TERRA ? '5537' : LIVING ? '4989' : CYCLONE ? '4909' : REBORN ? '4842' : HOLE ? '4342' : MIRROR ? '4887' : PIT ? '5400' : DECREE ? '4861' : '4678';
// 失敗した時は、どこで何が起きたかと「もう一度読み込む」を出す（先輩の端末での失敗を調べられるように）
let step = '読み込みの開始';
const fail = e => {
  console.error(e);
  const w = $('wait'); w.hidden = false; w.textContent = '';
  const p = document.createElement('p'); p.textContent = `表示できませんでした（${step}）：${e && e.message || e}`;
  const b = document.createElement('button'); b.type = 'button'; b.textContent = 'もう一度読み込む';
  b.onclick = () => location.replace(`lab-fxmat.html?${AIMED ? `card=${CARD}&` : ''}r=${Date.now()}`); // 古い保存分を使わずに読み直す
  w.append(p, b);
};
// 古いHTMLと新しいJSが混ざって読まれても動くように、無い部品はここで作る
const need = (id, tag, parent) => { let e = $(id); if (!e) { e = document.createElement(tag); e.id = id; (parent || document.body).appendChild(e); } return e; };
need('wait', 'div'); need('ui', 'div').style.cssText ||= 'position:fixed;inset:0;pointer-events:none';
need('again', 'button', need('keys', 'nav')).textContent ||= '▶ もう一度';
main().catch(fail);

async function main() {
  window.__started = true;
  window.__fx3d = { q: 'sp', stay: true }; // stay：札は墓地へ運ばず、場に残った所で終わる（墓地へ行く演出は別・12-14）
  // 幅860pxをまたぐと卓が丸ごと作り直され、覚えているマスや見本の墓地が消える（死者蘇生は札も出すマスも選べなくなる）ので、読み込み直す
  if (PICKS) matchMedia('(max-width: 860px)').addEventListener('change', () => location.reload());
  step = '卓を開く';
  const frame = $('table'), seen = [];
  // 卓の中で起きたエラーも理由に出せるように控える
  frame.addEventListener('load', () => { try { const w = frame.contentWindow; w.addEventListener('error', e => seen.push(e.message)); w.addEventListener('unhandledrejection', e => seen.push(String(e.reason?.message || e.reason))); } catch (e) { /* 読めない時は控えない */ } });
  frame.src = 'demo3d.html';
  const win = await new Promise((ok, ng) => {
    const t0 = performance.now(), iv = setInterval(() => {
      const w = frame.contentWindow;
      if (w?.__duel?.state && w.fx3dBoard && w.document.getElementById('duel-host')?.shadowRoot?.querySelector('#board [data-uid]')) { clearInterval(iv); ok(w); }
      else if (performance.now() - t0 > 90000) { clearInterval(iv); ng(new Error(`90秒待っても卓が開けません（${!w?.__duel ? '卓の読み込みが終わっていない' : !w.fx3dBoard ? 'デモの準備が終わっていない' : '盤面の札が出ていない'}${seen.length ? '・' + seen[0] : ''}）`)); }
      else $('wait').textContent = `読み込み中…（卓 ${Math.round((performance.now() - t0) / 1000)}秒）`;
    }, 100);
  });
  const doc = win.document, root = doc.getElementById('duel-host').shadowRoot;
  const { deckStacks, shakeOf } = await import('./lab-deck.js?v=20261205233405'); deckStacks(root); // デッキの厚み（部品はCOLO）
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

  step = '3Dの部品を読み込む'; $('wait').textContent = '読み込み中…（3Dの部品）';
  const { THREE, environment, bloomPipeline } = await import('./lab-3d.js');
  const momo = await import('./lab-momo.js?v=20261205230933');
  const part = await import(TORRENT ? './lab-torrent45.js?v=20261215002000' : FUSION ? './lab-fusion45.js?v=20261212230500' : DEAL ? './lab-dealing45.js?v=20261212205000' : PREM ? './lab-premature45.js?v=20261212060000' : SWORD ? './lab-sword45.js?v=20261212060000' : DIM ? './lab-dimension45.js?v=20261212060000' : BURIAL ? './lab-burial45.js?v=20261209911000' : TERRA ? './lab-terra45.js?v=20261209780000' : LIVING ? (PLAN0 === '2' ? './lab-living45d.js?v=20270195000000' : './lab-living45.js?v=20261209780000') : CYCLONE ? './lab-cyclone45.js?v=20261209790000' : REBORN ? './lab-reborn45.js?v=20261209790000' : HOLE ? (PLAN0 === '2' ? './lab-hole45d.js?v=20270195000000' : './lab-hole45.js?v=20261206033225') : PIT ? './lab-pit45.js?v=20261209260200' : DECREE ? './lab-decree45.js?v=20261209330900' : MIRROR ? './lab-mirror45.js?v=20261210120000' : './lab-harpie.js?v=20261206011954');
  step = '演出の準備'; $('wait').textContent = '読み込み中…（演出の準備）';
  const S = win.__duel.state, board = root.getElementById('board');
  // 見本：相手の伏せ札を「このあと壊れる札」にする（卓の状態は変えず、演出に渡す写しだけ）
  const cards = { ...S.cards };
""  // ミラーフォースの見本：往復する光が分かるように、相手の攻撃表示モンスターを1体足して3体にする（この画面の写しだけ。卓の状態は変えない）
  if (MIRROR) {
    const one = root.querySelector('#board [data-zone^="1:mz"] [data-uid]'), empty = [...root.querySelectorAll('#board [data-zone^="1:mz"]')].find(z => !z.querySelector('[data-uid]'));
    if (one && empty) { const copy = one.cloneNode(true); copy.dataset.uid = '99001'; cards[99001] = { ...S.cards[one.dataset.uid], uid: 99001 }; empty.appendChild(copy); }
  }
  // 激流葬の見本：両者のモンスターが流されるので、この画面の写しだけ各3体まで足す（卓の状態は変えない）
  if (TORRENT) for (const [side, order] of [[0, [1, 3, 2]], [1, [2, 1, 3]]]) {
    const have = () => root.querySelectorAll(`#board [data-zone^="${side}:mz"] [data-uid]`).length;
    const zones = [...root.querySelectorAll(`#board [data-zone^="${side}:mz"]`)], source = [...root.querySelectorAll('#board [data-zone*=":mz"] [data-uid]')];
    for (const n of order) {
      const z = zones[n]; if (have() >= 3 || !source.length || !z || z.querySelector('[data-uid]')) continue;
      const src = source[(n + side) % source.length], uid = 99010 + side * 10 + n, copy = src.cloneNode(true); copy.dataset.uid = String(uid); cards[uid] = { ...(cards[src.dataset.uid] || S.cards[src.dataset.uid]), uid, owner: side }; z.appendChild(copy);
    }
  }
  // 発動する伏せ札（ミラーフォース）
  const trap = MIRROR ? [...root.querySelectorAll('#board [data-zone^="0:st"] [data-uid]')].find(e => S.cards[e.dataset.uid]?.code === CODE) : DECREE || LIVING || TORRENT ? root.querySelector('#board [data-zone^="0:st"] [data-uid]') : null; // 神の宣告：自分の伏せ札の1枚（伏せたままの絵は同じ）が発動する
  // 演出が持ち出す札：羽根帚は相手の魔法・罠（壊れる）、ブラック・ホールは盤の札すべて（壊れるのは両者のモンスターだけ）
  const theirs = PICKS || SWORD ? [] : [...root.querySelectorAll(TORRENT ? '#board [data-zone*=":mz"] [data-uid], #board [data-zone*=":emz"] [data-uid]' : DECREE ? (KIND === 'st' ? '#board [data-zone^="1:st"] [data-uid]' : '#board [data-zone^="1:mz"] [data-uid], #board [data-zone^="1:emz"] [data-uid]') : MIRROR ? '#board [data-zone^="1:mz"] [data-uid], #board [data-zone^="1:emz"] [data-uid]' : HOLE ? '#board [data-zone]:not([data-zone*=":fz:"]) [data-uid]' : '#board [data-zone^="1:st"] [data-uid]')];
  const doomed = e => /:(mz|emz)/.test(e.closest('[data-zone]').dataset.zone);
  const { labelled } = await import('./lab-harpie-solid.js?v=20261205230533');
  if (!AIMED) for (const e of theirs) cards[e.dataset.uid] = { ...S.cards[e.dataset.uid], zone: 'gy', owner: 1 };
  const host = { __duel: { state: { ...S, cards } }, document: doc, fx3dBoard: win.fx3dBoard, fx3dCard: win.fx3dCard, fx3dBack: win.fx3dBack, fx3dPicked: () => CODE };
  if (DECREE) theirs.splice(1); // 無効にするのは1枚
  // 攻撃表示だけが壊れる（守備表示は横向き）
  if (MIRROR) for (let n = theirs.length - 1; n >= 0; n--) { const r = theirs[n].getBoundingClientRect(); if (r.width > r.height) theirs.splice(n, 1); }
  // このデモの間は盤の大きさを固定する（傾けた後の見かけの大きさで、卓が盤を組み直さないように）
  { const h = board.getBoundingClientRect().height + 'px'; Object.assign(board.style, { height: h, minHeight: h, maxHeight: h, flex: 'none' }); }
  // 置き場の間（このデモの中だけ）：各マスを少し小さくし、相手の列は上へ・自分の列は下へ。横は列どうしを少し詰め、
  // デッキ・墓地・除外・EXなどの左右の列は元の位置関係のまま内側へ寄せる（端が切れないように）
  // 置き場：位置関係は今の卓のまま、自分と相手の間を離し、左右の列は外側へ。フィールド魔法ゾーンの枠は無し
  {
    const b = board.getBoundingClientRect(), mx = b.left + b.width / 2, my = b.top + b.height / 2;
    for (const e of board.querySelectorAll('[data-zone], [data-pile]')) {
      const r = e.getBoundingClientRect(), x = r.left + r.width / 2 - mx, y = r.top + r.height / 2 - my, kind = (e.dataset.zone || '').split(':')[1];
      if (kind === 'fz') { e.style.visibility = 'hidden'; continue; }
      if (e.dataset.pile) { e.style.translate = `${Math.sign(x) * 164.5 - x}px 0`; continue; }
      const who = e.dataset.zone.split(':')[0] === '1' ? -1 : 1, outer = PICKS ? kind === 'st' : Math.abs(y) > 90, // 死者蘇生とサイクロンは低い画面でもモンスターと魔法・罠の列が重ならないように、列の種類で決める
        to = who * (43 / 2 + r.height / 2 + (outer ? r.height + 3 : 0));
      e.style.translate = `${Math.round(x / 57) * 57 - x}px ${to - y}px`;
    }
  }
  const cells = [...root.querySelectorAll('#board [data-zone]:not([data-zone*=":fz:"]), #board [data-pile]')], zones = cells.map(e => e.getBoundingClientRect());
  const handLabel = [...root.querySelectorAll('#handHold, #tray')];

  // 描画面2枚を卓の中に差し込む：下（カードより下）→ #board → 上
  const surface = z => { const c = doc.createElement('canvas'); c.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:' + z; board.parentNode.insertBefore(c, board); return c; };
  const make = z => { const r = new THREE.WebGLRenderer({ canvas: surface(z), alpha: true, antialias: false }); r.setClearColor(0x000000, 0); return { r, post: bloomPipeline(r) }; };
  const low = make(0), high = make(3);
  // プレイマットの色は渦より下の板に移す（卓の盤の上にあると渦が隠れるので）
  const painted = [board, ...board.querySelectorAll('*')].filter(e => win.getComputedStyle(e).backgroundImage.startsWith('radial-gradient') && e.getBoundingClientRect().width > Math.min(innerWidth, board.getBoundingClientRect().width) * .8);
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
  // ---- 電子盤（本物の対戦と同じ部品の写し lab-fxmat-mat.js）を、この卓の盤の下に敷く ----
  const PLAN = new URLSearchParams(location.search).get('plan') || '1';     // 1＝演出の間だけ今までの卓へ溶けて戻す／2＝電子盤の点々で演出を描く／0＝電子盤のまま（今の対戦）
  let pm = null;
  try {
    const sc = doc.createElement('script'); sc.type = 'module';
    sc.textContent = "import { mountPanelMat } from './lab-fxmat-mat.js?v=" + MATV + "'; window.__pm = mountPanelMat({ root: document.getElementById('duel-host').shadowRoot, detail: 3, shape: 'round' }); window.__pmDone = 1;";
    doc.head.appendChild(sc);
    const t0m = performance.now(); while (!win.__pmDone && performance.now() - t0m < 15000) await new Promise(r => setTimeout(r, 50));
    pm = win.__pm || null; pm?.setTurn(true); if (pm) mat.style.opacity = '0';
  } catch (e) { console.warn('電子盤を敷けません', e); }
  window.__pmApi = pm;

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, .1, 400);
  // 死者蘇生だけ：外の部品（光の筋・ゆがみ・SMAA・火花と煙）を足す。読めない時や ?ext=0 では今までのまま
  let ext = null;
  if ((REBORN || LIVING || PREM) && new URLSearchParams(location.search).get('ext') !== '0') try {
    $('wait').textContent = '読み込み中…（追加の部品）';
    const mod = await import('./lab-reborn-fx.js?v=20261209400000');
    ext = { mod, ...await mod.load() };
    if (ext.pp) { const post = mod.pipeline(ext.pp, high.r, camera, high.post); high.post = post; ext.look = post.look; }
  } catch (e) { console.warn('追加の部品を使えません', e); }
  // サイクロン：衝撃のゆがみと輪郭のなめらか化（postprocessing）、火花（three.quarks）。読めない時や ?ext=0 では使わない
  if (CYCLONE && new URLSearchParams(location.search).get('ext') !== '0') try {
    $('wait').textContent = '読み込み中…（追加の部品）';
    const mod = await import('./lab-reborn-fx.js?v=20261209400000');
    ext = { mod, ...await part.loadExt() };
    if (ext.pp) { const post = mod.pipeline(ext.pp, high.r, camera, high.post); high.post = post; ext.look = post.look; }
  } catch (e) { console.warn('追加の部品を使えません', e); }
  // 破片が散る動きの部品（cannon-es）。読めない時や ?ext=0 では、はね返りの無い放物線
  let physics = null;
  if (CYCLONE) { const mod = await import('./lab-physics.js?v=20261209413000'); physics = { bake: mod.bake, lib: new URLSearchParams(location.search).get('ext') === '0' ? null : await mod.load() }; }
  // お墓と札と煙の前後が正しく隠れるように、上の描画面に奥行きの記録を持たせる（スマホ用の描き方は持っていないので）
  if (TORRENT || LIVING || TERRA || BURIAL || DIM || SWORD || PREM || DEAL || FUSION) high.post.target.depthBuffer = true;
  const env = environment(high.r);
  const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const gyPile = root.querySelector('[data-pile="1:gy"]'), gyAt = gyPile.style.translate;
  { const g = gyPile.getBoundingClientRect(), mid = g.left + g.width / 2, need = Math.max(0, 22 - mid); if (need) gyPile.style.translate = `${parseFloat(gyAt) + need}px 0`; }
  // 発動する札：自分の手札の中央から、自分の空いている魔法・罠の場所へ。終わりに自分の墓地へ
  const { at3d } = await import('./lab-momo.js?v=20261205230933');
  
  const slot = trap ? trap.closest('[data-zone]') : [...root.querySelectorAll('#board [data-zone^="0:st"]')].find(e => !e.querySelector('[data-uid]'));
  const myGy = root.querySelector('[data-pile="0:gy"]'), handBox = root.getElementById('hand0').getBoundingClientRect();
  // 3D の座標は盤の部品と同じ測り方（舞台を置いた後に測る）
  const cast = { face: win.fx3dCard(CODE), placed: true }; // 置くところは発動モーションで先に見せる
  const sceneCast = () => { const s = at3d(slot.getBoundingClientRect()); if (PICKS) s.w = Math.min(s.w, s.h); /* 横長の画面はマスが横に広いので、札の大きさは高さに合わせる */ const g = at3d(myGy.getBoundingClientRect()), h = at3d(handBox); return { from: { x: h.x, y: h.y, w: s.w }, to: { x: s.x, y: s.y, w: s.w * .86 }, gy: { x: g.x, y: g.y, w: s.w * .7 } }; };
  Object.defineProperties(cast, { from: { get: () => (cast.at ||= sceneCast()).from }, to: { get: () => (cast.at ||= sceneCast()).to }, gy: { get: () => (cast.at ||= sceneCast()).gy } });
  // ブラック・ホールに渡す札の場所と絵（傾ける前に測る）。座標は舞台を置いた後に読むので、読んだ時に作る
  let aimed = null;
  const aim = () => aimed ||= theirs.map(e => {
    const c = cards[e.dataset.uid], owner = Number(e.closest('[data-zone]').dataset.zone.split(':')[0]);
    return { owner, destroy: doomed(e), attacker: MIRROR && e === [...theirs].sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)[Math.floor(theirs.length / 2)], at: at3d(e.getBoundingClientRect()), face: e.classList.contains('back') && !DECREE ? labelled(win.fx3dBack(), e) : win.fx3dCard(c.code), gy: at3d(root.querySelector(`[data-pile="${c.owner ?? owner}:gy"]`).getBoundingClientRect()), ban: (b => b && at3d(b.getBoundingClientRect()))(root.querySelector(`[data-pile="${c.owner ?? owner}:banished"]`)), to: c.owner ?? owner };
  });
  // ミラーフォース：攻撃されたモンスター（自分のモンスター）。?direct=1 は直接攻撃（札なし・自分の側の中央）
  const DIRECT = MIRROR && new URLSearchParams(location.search).has('direct');
  let mine = null;
  if (MIRROR && !DIRECT) {
    const own = [...root.querySelectorAll('#board [data-zone^="0:mz"] [data-uid], #board [data-zone^="0:emz"] [data-uid]')];
    mine = own[Math.floor(own.length / 2)] || null;
    if (!mine) { // 見本の卓に自分のモンスターが無い時は、この画面の写しだけ1体置く
      const src = root.querySelector('#board [data-zone^="1:mz"] [data-uid]'), spot = root.querySelectorAll('#board [data-zone^="0:mz"]')[2];
      if (src && spot) { mine = src.cloneNode(true); mine.dataset.uid = '99002'; cards[99002] = { ...cards[src.dataset.uid], uid: 99002 }; spot.appendChild(mine); }
    }
  }
  if (DIRECT) for (const e of root.querySelectorAll('#board [data-zone^="0:mz"] [data-uid], #board [data-zone^="0:emz"] [data-uid]')) e.style.visibility = 'hidden'; // 直接攻撃の見本：この画面だけ自分のモンスターを消す
  const middle = MIRROR ? root.querySelectorAll('#board [data-zone^="0:mz"]')[2] : null;
  let guarded = null;
  const guard = () => guarded ||= mine ? { at: at3d(mine.getBoundingClientRect()), face: mine.classList.contains('back') ? win.fx3dBack() : win.fx3dCard(cards[mine.dataset.uid].code) } : middle ? { at: at3d(middle.getBoundingClientRect()) } : null;
  const boardRect = board.getBoundingClientRect();
  // 死者蘇生の見本：墓地の中身（卓の状態は空なので、この画面だけの写し）と、出現できる自分の空きマス。召喚した札はこの画面の盤に残す
  let reborn = null, shown = 0;
  if (REBORN || LIVING || PREM) {
    const { CARD_POOL: pool } = await import('./data/cardpool.js');
    const code = n => Object.keys(pool).find(c => pool[c].name === n);
    const graves = [['熟練の黒魔術師', '青眼の白龍', 'クリッター', '黒き森のウィッチ', '手札抹殺', 'サイクロン', '魔宮の賄賂'], ['ボマー・ドラゴン', 'ブラック・マジシャン', '激流葬', '神の宣告']].map(g => g.map(code).filter(Boolean));
    const piles = [0, 1].map(p => root.querySelector(`[data-pile="${p}:gy"]`));
    const standing = [...root.querySelectorAll('#board [data-uid]')].find(e => (q => q.height > q.width)(e.getBoundingClientRect()));
    let placed = null, label = null, live = null;
    // 守備表示（横向き）の札の大きさ：卓の決まりのまま置いてみて測る
    const zones = [...root.querySelectorAll('#board [data-zone^="0:mz"]')].map((el, col) => ({ el, col })).filter(z => !z.el.querySelector('[data-uid]'));
    const probe = doc.createElement('button'); probe.className = 'card f-effect def'; zones[0].el.appendChild(probe);
    const defRatio = probe.offsetWidth / standing.offsetWidth || 1; probe.remove();
    reborn = {
      defRatio, zones,
      ui: $('ui'), piles, counts: piles.map(e => e.querySelector('.cnt')), base: graves.map(g => g.length), graves, sample: standing,
      monsters: graves.flatMap((g, owner) => ((LIVING || PREM) && owner ? [] : g.filter(c => pool[c].kind === 'monster')).map(c => ({ code: c, owner, def: pool[c], face: win.fx3dCard(c) }))),
      put(z, m, def) { // 卓の場の札と同じ形で、そのマスに残す（守備表示は横向き）。墓地の一覧からは抜き、死者蘇生が入る
        const key = z.col + ':' + m.owner + ':' + m.code + ':' + !!def; if (placed?.dataset.key === key && placed.isConnected) return; reborn.clear();
        const d = m.def, color = { 闇: '#534ab7', 光: '#b8902a', 地: '#8a6a3a', 水: '#2f6fb0', 炎: '#c4473a', 風: '#2e8b57', 神: '#a9841f' }[d.attribute] || '#6a6e7e';
        const ch = { ドラゴン族: '竜', 魔法使い族: '魔', 機械族: '機', 戦士族: '戦', 悪魔族: '悪' }[d.race] || d.race.charAt(0), kind = { normal: '通常', effect: '効果', ritual: '儀式', fusion: '融合' }[d.frame] || '効果';
        placed = doc.createElement('button'); placed.type = 'button'; placed.className = `card f-${d.frame} r-n${def ? ' def' : ''}`; placed.dataset.uid = '99003'; placed.dataset.key = key; placed.setAttribute('aria-label', d.name + (def ? '（表側守備表示）' : '（攻撃表示）'));
        placed.innerHTML = `<span class="top"><span class="n">${d.name}</span><b class="at" style="background:${color}">${d.attribute}</b></span><span class="lv">${'<i></i>'.repeat(d.level)}</span><span class="art" style="--atc:${color}">${ch}</span><span class="tb"><b>【${d.race}／${kind}】</b><span class="ad"><span><i>ATK/</i>${d.atk}</span><span><i>DEF/</i>${d.def}</span></span></span>`;
        label = z.el.querySelector('.zl'); if (label) label.style.display = 'none';
        z.el.appendChild(placed);
        const now = graves.map((g, p) => { const l = [...g]; if (p === m.owner) l.splice(l.indexOf(m.code), 1); if (p === 0 && !LIVING && !PREM) l.push(CODE); return l; });
        hand?.set(now);
      },
      clear() { if (!placed) return; placed.remove(); placed = null; if (label) label.style.display = ''; hand?.set(graves); },
      // リビングデッドの呼び声は永続罠：伏せ札の代わりに、表になった札を同じマスに残す（卓の魔法・罠の表の形）
      live() {
        if (live?.isConnected) return live;
        const d = pool[CODE];
        live = doc.createElement('button'); live.type = 'button'; live.className = 'card f-trap r-n'; live.dataset.uid = '99004'; live.setAttribute('aria-label', d.name);
        live.innerHTML = `<span class="top"><span class="n">${d.name}</span><b class="at" style="background:#993556">罠</b></span><span class="sp">【罠カード】∞</span><span class="art" style="--atc:#ff4fae">∞</span><span class="tb"><b>${d.text.replace(/^[①-⑳]：/, '').replace(/s+/g, '').slice(0, 24)}</b><span class="kd">${d.subtype}罠</span></span>`;
        trap.style.display = 'none'; trap.parentNode.appendChild(live); return live;
      },
      unlive() { if (!live) return; live.remove(); live = null; if (trap) trap.style.display = ''; },
    };
    if (PREM) { // 早すぎた埋葬：装備魔法は表のまま魔法・罠ゾーンに残る（モンスターの隣）。LPの表示と、置ける魔法・罠ゾーン
      const lpEl = root.querySelector('#side0 .lp');
      reborn.stZones = [...root.querySelectorAll('#board [data-zone^="0:st"]')].filter(e => !e.querySelector('[data-uid]')).map(el => ({ el, col: Number(el.dataset.zone.split(':')[2]) }));
      reborn.lp = v => { const s = String(v); if (lpEl && lpEl.textContent !== s) lpEl.textContent = s; };
      reborn.live = el => {
        el ||= slot;
        if (live?.isConnected && live.parentNode === el) return live;
        reborn.unlive();
        const d = pool[CODE];
        live = doc.createElement('button'); live.type = 'button'; live.className = 'card f-spell r-n'; live.dataset.uid = '99004'; live.setAttribute('aria-label', d.name);
        live.innerHTML = `<span class="top"><span class="n">${d.name}</span><b class="at" style="background:#1d9e75">魔</b></span><span class="sp">【魔法カード】</span><span class="art" style="--atc:#3fd9a5">✦</span><span class="tb"><b>${d.text.replace(/^[①-⑳]：/, '').replace(/s+/g, '').slice(0, 24)}</b><span class="kd">${d.subtype}魔法</span></span>`;
        el.appendChild(live); return live;
      };
    }
  }
  // テラ・フォーミング（?card=terra。部品は lab-terra45.js）：デッキのフィールド魔法を選んで手札に加える。見本の卓のデッキには無いので、この画面だけの写し
  let terra = null;
  if (TERRA) {
    const { CARD_POOL: pool } = await import('./data/cardpool.js');
    const fields = ['死皇帝の陵墓', 'チキンレース', '王家の眠る谷－ネクロバレー', '幽獄の時計塔'].map(n => Object.keys(pool).find(c => pool[c].name === n)).filter(Boolean).map(c => ({ code: c, name: pool[c].name, def: pool[c], face: win.fx3dCard(c) }));
    const deck = root.querySelector('[data-pile="0:deck"]'), grave = root.querySelector('[data-pile="0:gy"]'), hold = root.getElementById('hand0');
    const deckWas = deck.querySelector('.cnt')?.textContent, graveWas = grave.querySelector('.cnt')?.textContent;
    let added = null, kept = [];
    const meta = () => root.querySelector('#side0 .meta'), metaWas = meta()?.textContent, handWas = hold.querySelectorAll(':scope > [data-uid]').length; // 上の欄の「手札・デッキ」
    terra = {
      ui: $('ui'), fields, deck, hand: hold,
      add(i) { // 手札の右端に1枚足して、扇を詰め直す
        terra.remove();
        const f = fields[i], old = [...hold.querySelectorAll(':scope > [data-uid]')];
        kept = old.map(e => [e, e.getAttribute('style')]);
        const num = (e, k) => parseFloat(e.style.getPropertyValue(k)) || 0, first = old[0], last = old[old.length - 1], n = old.length;
        added = doc.createElement('button'); added.type = 'button'; added.className = 'card f-spell r-n'; added.dataset.uid = '99005'; added.setAttribute('aria-label', f.name);
        added.innerHTML = `<span class="top"><span class="n">${f.name}</span><b class="at" style="background:#1d9e75">魔</b></span><span class="sp">【魔法カード】</span><span class="art" style="--atc:#3fd9a5">✦</span><span class="tb"><b>${f.def.text.replace(/^[①-⑳]：/, '').replace(/\s+/g, '').slice(0, 24)}</b><span class="kd">フィールド魔法</span></span>`;
        added.setAttribute('style', last?.getAttribute('style') || '');
        hold.appendChild(added);
        if (n > 1) {
          const x0 = num(first, '--tx'), x1 = num(last, '--tx'), r0 = num(first, '--rot'), r1 = num(last, '--rot'), y = old.map(e => num(e, '--ty')), lo = Math.min(...y), hi = Math.max(...y);
          [...old, added].forEach((e, k) => { const u = k / n; e.style.setProperty('--tx', (x0 + (x1 - x0) * u).toFixed(1) + 'px'); e.style.setProperty('--rot', (r0 + (r1 - r0) * u).toFixed(1) + 'deg'); e.style.setProperty('--ty', (lo + (hi - lo) * (u * 2 - 1) ** 2).toFixed(1) + 'px'); e.style.setProperty('--z', String(k + 1)); });
        }
        return added;
      },
      remove() { if (!added) return; added.remove(); added = null; for (const [e, s] of kept) s == null ? e.removeAttribute('style') : e.setAttribute('style', s); },
      counts(drawn, buried) {
        const d = deck.querySelector('.cnt'), g = grave.querySelector('.cnt'), left = String(Number(deckWas) - (drawn ? 1 : 0)), got = String(Number(graveWas) + (buried ? 1 : 0));
        if (d && d.textContent !== left) d.textContent = left;
        if (g && g.textContent !== got) g.textContent = got;
        const m = meta();
        if (m && metaWas) { const text = drawn ? metaWas.replace(/手札[0-9]+/, '手札' + (handWas + 1)).replace(/デッキ[0-9]+/, 'デッキ' + left) : metaWas; if (m.textContent !== text) m.textContent = text; }
      },
    };
  }
  // おろかな埋葬（?card=burial。部品は lab-burial45.js）：デッキのモンスターを1体墓地へ。見本の卓の自分の墓地は0枚なので、この画面の墓地の確認の中身も合わせる
  let burial = null;
  if (BURIAL) {
    const { CARD_POOL: pool } = await import('./data/cardpool.js');
    const code = n => Object.keys(pool).find(c => pool[c].name === n);
    const monsters = ['クリッター', '黒き森のウィッチ', 'ブラック・マジシャン', 'ボマー・ドラゴン'].map(code).filter(Boolean).map(c => ({ code: c, name: pool[c].name, face: win.fx3dCard(c) }));
    const opp = ['激流葬', '神の宣告', 'ボマー・ドラゴン'].map(code).filter(Boolean);
    const deck = root.querySelector('[data-pile="0:deck"]'), grave = root.querySelector('[data-pile="0:gy"]');
    const deckWas = deck.querySelector('.cnt')?.textContent, graveWas = grave.querySelector('.cnt')?.textContent;
    const meta = () => root.querySelector('#side0 .meta'), metaWas = meta()?.textContent;
    const write = (n, s) => { if (n && n.textContent !== s) n.textContent = s; };
    let listed = '';
    // 地面から出る腕。模型が読めない時は、腕なしで続ける
    let armOf = null;
    try { const kit = await import('./lab-arm-hand.js?v=20261209810000'); await kit.loadHands(); armOf = side => kit.makeHand('dig', side); } catch (e) { console.warn('手の模型を使えません', e); }
    burial = {
      arm: armOf,
      ui: $('ui'), monsters, deck, grave, hand: root.getElementById('hand0'), graves: [[], opp],
      counts(left, sent, cast, i) { // 山札から抜けた／墓地に届いた／おろかな埋葬も墓地へ
        const d = String(Number(deckWas) - (left ? 1 : 0)), got = sent && i >= 0 ? [monsters[i].code] : [];
        if (cast) got.push(CODE);
        write(deck.querySelector('.cnt'), d);
        write(grave.querySelector('.cnt'), String(Number(graveWas) + got.length));
        if (metaWas) write(meta(), left ? metaWas.replace(/デッキ[0-9]+/, 'デッキ' + d) : metaWas);
        const key = got.join() + '/' + d;
        if (key !== listed) { listed = key; hand?.set([got, opp], Number(d)); }
      },
    };
  }
  // サイクロン：選べるのは場の魔法・罠（自分・相手の両方。発動するサイクロンはこれから置くので含まれない）。盤の他の札は選ぶ間だけ沈める
  let cyclone = null;
  if (CYCLONE) {
    const { CARD_POOL: pool } = await import('./data/cardpool.js');
    const targets = [...root.querySelectorAll('#board [data-zone^="1:st"] [data-uid], #board [data-zone^="0:st"] [data-uid]')].map(el => {
      const zone = el.closest('[data-zone]').dataset.zone.split(':'), side = Number(zone[0]), c = cards[el.dataset.uid], faceUp = !el.classList.contains('back') && !!c.faceUp;
      return { el, side, owner: c.owner ?? side, col: Number(zone[2]), faceUp, name: pool[c.code]?.name || 'カード', face: win.fx3dCard(c.code) };
    });
    const piles = [0, 1].map(p => root.querySelector(`[data-pile="${p}:gy"]`)), counts = piles.map(e => e.querySelector('.cnt'));
    cyclone = { ui: $('ui'), targets, others: [...root.querySelectorAll('#board [data-uid]')].filter(e => !targets.some(t => t.el === e)), piles, counts, base: counts.map(n => Number(n?.textContent) || 0) };
  }
  // ディメンション・マジック（?card=dimension。部品は lab-dimension45.js、卓の用意は lab-dimension-table.js）：リリースする魔法使い・手札の魔法使い・壊す相手を順にタップ
  let dimension = null, dealing = null, fusion = null;
  if (FUSION) fusion = { ...(await (await import('./lab-fusion-table.js?v=20261212230500')).prepare({ win, doc, root, cards })), ui: $('ui') };
  if (DEAL) dealing = { ...(await (await import('./lab-dealing-table.js?v=20261212184000')).prepare({ win, doc, root, cards })), ui: $('ui') };
  if (DIM) dimension = { ...(await (await import('./lab-dimension-table.js?v=20261212060000')).prepare({ win, doc, root, cards })), ui: $('ui') };
  let hand = null;
  const fx = part.build({ renderer: high.r, scene, camera, host, tex, stand: true, wide: true, chain: true, reborn, cyclone, terra, burial, dimension, dealing, fusion, physics, ext, redraw: () => { if (!raf) draw(shown); }, cast: slot && myGy ? cast : null, get guard() { return MIRROR ? guard() : null; }, get board() { return boardRect; }, get targets() { return AIMED ? aim() : null; } });
  gyPile.style.translate = gyAt;
  low.r.shadowMap.enabled = false;
  for (const o of fx.low) { const dotLayer = o.layers.isEnabled(3); o.layers.set(1); if (dotLayer) o.layers.set(3); }   // 点々版は、環境の層を点の地図（層3）にだけ描く
  const world = new THREE.Group();
  for (const o of [...scene.children]) if (!o.isLight) world.add(o);
  scene.add(world); window.__scene = scene;
  // 画面全体が舞台：盤の外に、高さのちがう雲と光の粒を置いて奥行きを出す
  const sky = new THREE.Group(), puffs = [];
  {
    const { SEEDS } = await import('./lab-common.js'), { puff3d } = await import('./lab-harpie-solid.js?v=20261205223933');
    const gem = new THREE.IcosahedronGeometry(.45, 2);
    for (let i = 0; i < 54; i++) {
      const [a, b, c, d] = SEEDS[(i * 3 + 7) % 400], glow = i % 3 === 0;
      const m = glow ? new THREE.Mesh(gem, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })) : puff3d(i);
      m.traverse(o => o.layers.set(1)); m.renderOrder = -1; sky.add(m); puffs.push({ m, a: a * 6.283, rad: 3.4 + b * 3.2, z: .3 + c * 2.6, glow, size: glow ? .08 + d * .14 : 1.4 + d * 2.4 });
    }
    sky.visible = !AIMED; world.add(sky);
  }
  const weather = (t, on) => {
    const dim = Math.min(1, Math.max(0, t) / 500) * Math.max(0, Math.min(1, (fx.end - t) / 900)), k = Math.max(0, Math.min(1, (t - 3900) / 1500));
    for (const p of puffs) {
      const a = p.a + t / 1000 * (.06 + k * .35) * (p.glow ? 1.6 : 1);
      p.m.position.set(Math.cos(a) * p.rad, Math.sin(a) * p.rad * 1.35, p.z + Math.sin(t / 900 + p.a * 3) * .15);
      const s = p.size * (p.glow ? .6 : .8); p.m.scale.set(s, s * (p.glow ? 1.4 : .62), s * .8); p.m.rotation.z = p.glow ? a * 3 : 0;
      p.m.material.color.setRGB(...(p.glow ? (k < .5 ? [.7, 1.5, 1.5] : [1.6, .6, .9]) : [.55 - k * .3, .75 - k * .7, .8 - k * .65]));
      p.m.material.opacity = on ? dim * (p.glow ? .8 : .36) : 0;
    }
  };


  // 発動モーション：手札から出して置き、札をしっかり見せてから、演出と卓の傾きを始める
  const { activation, LEAD } = await import('./lab-activate.js?v=20261207010000');
  let act = null;
  let W, H, camHome;
  const frames = new THREE.Group(); world.add(frames);
  const size = () => {
    W = innerWidth; H = innerHeight;
    const ratio = Math.min(1.25, devicePixelRatio || 1);
    for (const s of [low, high]) { s.r.setPixelRatio(ratio); s.r.setSize(W, H, false); const b = s.r.getDrawingBufferSize(new THREE.Vector2()); s.post.size(b.x, b.y); }
    if (OBL) camera.fov = 2 * Math.atan(H / 2 / OBL_P) * 180 / Math.PI;   // 画面の高さごとに、遠近を900pxに保つ（卓のCSSの遠近と同じ）
    camera.aspect = W / H; camera.updateProjectionMatrix();
    fx.layout(W, H, high.r.getDrawingBufferSize(new THREE.Vector2()));
    camHome = camera.position.clone();
  };
  size();
  if (slot && myGy) cast.at = sceneCast(); // 傾ける前の位置を測る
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
    // 卓の大きさは左右の端が切れない倍率まで（普段と演出中で傾きが違うので別々）。中心は少し上へ
    const k = kRest + (kPlay - kRest) * p, dy = ((PICKS ? Math.min(392, H * .4645) : 392) - cy) * p; // 死者蘇生とサイクロンは出現先のマスを押すので、低い画面でも手前の列が下に隠れない高さに
    board.style.transform = mat.style.transform = `translate(0px,${dy}px) scale(${k}) ` + (board.style.transform === 'none' ? '' : board.style.transform);
    // 演出の絵も同じだけ縮めて上へ（描画面は画面いっぱいのまま、盤の外の舞台が端まで残る）
    camera.zoom = k; camera.setViewOffset(W, H, -(cx - W / 2) * (1 - k), -((cy - H / 2) * (1 - k) + dy), W, H);
    q1('header').style.opacity = 1 - p;
    for (const [id, ox] of [['#side1', 'left'], ['#side0', 'right']]) { const e = q1(id); e.style.transformOrigin = ox + ' top'; e.style.transform = `translateY(${-50 * p}px) scale(${1 - .0 * p}, ${1 - .45 * p})`; }
    const opp = q1('#hand1'); opp.style.transformOrigin = '50% 0'; opp.style.transform = `translateY(${-92 * p}px) scale(${1 - .4 * p})`; opp.style.opacity = 1 - .5 * p;
    for (const e of handLabel) if (!hand.stowed) e.style.translate = p ? `0 ${96 * p}px` : '';
  };

  // 傾けた時に左右の端（枚数の丸も）が画面に収まる倍率
  // 傾けた時の倍率：左右の列は決まった割合まではみ出してよいが、中央の5列は切らない
  const fitK = deg => {
    tilt(deg);
    const half = innerWidth / 2;
    const far = Math.max(...[...board.querySelectorAll('[data-pile]')].map(e => { const q = e.getBoundingClientRect(); return Math.abs(q.left + q.width / 2 - half) + q.width * (.5 - (TERRA && deg === PLAY ? -.1 : OUT)); }));   // テラ・フォーミングは山札が光るので、演出中は山札を画面に入れる
    const main = Math.max(...[...board.querySelectorAll('[data-zone]:not([data-zone*=":fz:"])')].map(e => { const q = e.getBoundingClientRect(); return Math.max(half - q.left, q.right - half); }));
    return Math.min(1.35, half / far, (half - 1) / main);
  };
  let kRest = 1, kPlay = 1;
  const io = k => k * k * (3 - 2 * k), clamp = k => Math.max(0, Math.min(1, k));
  const base = BASE.sixty; let t0 = 0, raf = 0;
  const wo = document.createElement('div'); wo.style.cssText = 'position:fixed;inset:0;background:#fff;pointer-events:none;opacity:0;z-index:40'; document.body.append(wo); // 明転（最後の敵が割れる大爆発）
  // ---- 電子盤と演出のつなぎ（演出 12-20）----
  // 案1：演出の間だけ、点が1つずつ消えて今までの卓へ溶けて移る（終わりに逆）／案2：電子盤のまま、環境の層（空・渦・光の粒・煙）を真上から撮って、点の光にする／0：今の対戦（電子盤のまま、演出は立体）
  const bwld = momo.at3d(boardRect);
  let rt = null, buf = null, dotCam = null;
  const blendMat = (t, on) => {
    if (!pm) return;
    const mine_ = HOLE || LIVING;
    let p = 0;
    if (PLAN === '1' && mine_) p = io(clamp((t + 150) / 650)) * (1 - io(clamp((t - fx.end + 250) / 750)));
    pm.setDis(p); mat.style.opacity = String(Math.min(1, p * 1.7));
    frames.visible = p > .02; frameMat.opacity = .9 * Math.min(1, p * 1.4);
    const inf = pm.info(), amt0 = PLAN === '2' && mine_ && on ? Math.min(1, globalThis.__fxAmt || 0) : 0;
    const amt = amt0; if (PLAN === '2' && mine_) page(amt); if (!inf || !inf.cols || amt < .003) { pm.setFx(null, 0); return; }
    if (!rt || rt.width !== inf.cols || rt.height !== inf.rows) { rt?.dispose(); rt = new THREE.WebGLRenderTarget(inf.cols, inf.rows, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }); buf = new Uint8Array(inf.cols * inf.rows * 4); dotCam ||= new THREE.OrthographicCamera(-1, 1, 1, -1, -50, 50); dotCam.layers.set(3); }
    const s = board.offsetWidth / bwld.w, hw = inf.W / 2 / s, hh = inf.H / 2 / s;
    dotCam.left = -hw; dotCam.right = hw; dotCam.top = hh; dotCam.bottom = -hh; dotCam.position.set(bwld.x, bwld.y + inf.oy / s, 10); dotCam.updateProjectionMatrix(); dotCam.updateMatrixWorld();
    const rot = world.rotation.x, env0 = scene.environment, ac = high.r.autoClear, tm = high.r.toneMapping; world.rotation.x = 0; world.updateMatrixWorld(true); scene.environment = null;
    high.r.toneMapping = THREE.NoToneMapping; high.r.setRenderTarget(rt); high.r.setClearColor(0x000000, 1); high.r.autoClear = true; high.r.clear(); high.r.render(scene, dotCam);
    high.r.readRenderTargetPixels(rt, 0, 0, inf.cols, inf.rows, buf);
    high.r.setRenderTarget(null); high.r.setClearColor(0x000000, 0); high.r.autoClear = ac; high.r.toneMapping = tm; scene.environment = env0; world.rotation.x = rot; world.updateMatrixWorld(true);
    pm.setFx(buf, amt);
  };
  // 案2：画面全体が舞台になるように、電子盤の外のページも演出の間は暗くする
  const page = (amt) => { const c = Math.round(245 - 240 * amt), c2 = Math.round(242 - 236 * amt), c3 = Math.round(235 - 228 * amt), s = `rgb(${c},${c2},${c3})`; doc.documentElement.style.background = doc.body.style.background = s; document.body.style.background = s; };
  const draw = at_ => {
    shown = at_;
    const t = at_ - LEAD, back = clamp((t - fx.end) / TILT); // 演出は傾き始めと同時に始める
    const deg = base + (PLAY - base) * (io(clamp(t / TILT)) - io(back));
    camera.zoom = 1; camera.clearViewOffset(); tilt(deg); roomy(io(clamp(t / TILT)) - io(back));
    { const on_ = t >= 0 && (SWORD || t < fx.end); for (const e of [board, ...painted]) { e.style.borderColor = on_ ? 'transparent' : ''; e.style.boxShadow = on_ ? 'none' : ''; } }
    inside(t);
    // 演出の札に入れ替えるのは動き始める瞬間（同じ場所・同じ向き）
    for (const e of theirs) e.style.visibility = t >= 0 && !(HOLE && t >= fx.end && !doomed(e)) ? 'hidden' : '';
    if (trap) trap.style.visibility = at_ >= 0 && !(at_ === 0 && !raf) ? 'hidden' : ''; // 伏せ札は発動モーションの札に入れ替わり、終わりには墓地へ
    const on = t >= 0 && (SWORD || t <= fx.end);
    fx.draw(SWORD ? Math.max(0, t) : Math.max(0, Math.min(fx.end, t))); weather(t, on && !AIMED); blendMat(t, on);
    if (on) { const [sx, sy] = shakeOf(camera, camHome, H); if (sx || sy) board.style.transform = mat.style.transform = `translate(${sx}px,${sy}px) ${board.style.transform}`; } // 画面の揺れは盤の札も一緒に
    // 禍々しい間は盤と札も暗くする（LP・手札は暗くしない）。壊したあとは、ぱっと明るく戻る
    if (AIMED) {
      { const L_ = on ? fx.light(t) : 1; board.style.filter = mat.style.filter = on && !(SWORD && Math.abs(L_ - 1) < .004) ? `brightness(${L_})` : ''; }   // 光の護封剣：通常の明るさに戻ったら、フィルターそのものを外す（iPhone Safariで明るさの値だけ変えても描き直されない時の対策）
      wo.style.opacity = on && fx.white ? fx.white(t) : 0;
      // 置き場の枠は画面の揺れでは札と一緒に揺れる。吸い込みの引き伸ばしはかけない（形と位置はそのまま）
    } else {
      const dark = Math.max(0, Math.min(1, (t - 3900) / 900)) * (1 - Math.max(0, Math.min(1, (t - 7750) / 600)));
      const shine = Math.max(0, 1 - Math.abs(t - 8300) / 700);
      board.style.filter = mat.style.filter = on && (dark || shine) ? `brightness(${1 - .52 * dark + .28 * shine})` : '';
      high.r.domElement.style.filter = '';
    }
    act?.draw(at_);
    for (const o of world.children) if (o !== frames && o !== act?.group) o.userData.was = o.visible;
    if (!on) for (const o of world.children) if (o !== frames && o !== act?.group) o.visible = false;
    scene.environment = null; camera.layers.set(1); low.post.render(scene, camera);
    scene.environment = env; camera.layers.set(0); high.post.render(scene, camera);
    // 黒い球の芯は、光のにじみを足した後に描く（灰色にならない本当の黒）
    if (HOLE) { const keep = high.r.autoClear; high.r.autoClear = false; high.r.setRenderTarget(null); high.r.clearDepth(); camera.layers.set(2); high.r.render(scene, camera); camera.layers.set(0); high.r.autoClear = keep; }
    if (!on) for (const o of world.children) if (o !== frames && o !== act?.group) o.visible = o.userData.was;
  };
  window.__draw = draw; // 確かめ用（1コマの計算時間を測る）
  window.__fxInfo = () => ({ shown, end: fx.end, hold: fx.hold || 0, chosen: !!(fx.chosen && fx.chosen()), lead: LEAD });   // 撮影用
  const total = LEAD + fx.end + TILT + HOLD;
  if (slot && myGy) act = activation(world, { from: cast.at.from, to: cast.at.to, face: tex(cast.face), back: tex(momo.cardBack()), set: MIRROR || DECREE || LIVING || TORRENT, flat: MIRROR || DECREE || LIVING || TORRENT });
  kPlay = fitK(PLAY);
  const rest = () => { kRest = fitK(base); };
  const { CARD_POOL } = await import('./data/cardpool.js'), { setupHand } = await import('./lab-hand.js?v=20261209800000');
  hand = setupHand({ win, root, board, CARD_POOL, ui: $('ui'), graves: reborn?.graves || burial?.graves });
  // 見切れる列の枚数と名前は画面の内側へ。墓地は札が届いた時に光って枚数が増える（このデモの中だけの見せ方）
  const tags = [...board.querySelectorAll('[data-pile] .cnt, [data-pile] .pl, [data-zone*=":fz:"] .cnt')], gyCount = gyPile.querySelector('.cnt'), gyWas = gyCount?.textContent;
  const myCount = myGy?.querySelector('.cnt'), myWas = myCount?.textContent;
  const put = (n, s) => { if (n.textContent !== s) n.textContent = s; };   // 同じ数は書き直さない（書くたびに卓の並べ直しが走って重くなる）
  const inside = t => {
    const k = camera.zoom;
    for (const n of tags) {
      n.style.translate = '';
      if (win.getComputedStyle(n).display === 'inline') n.style.display = 'inline-block';
      const q = n.getBoundingClientRect(), move = q.left < 2 ? 2 - q.left : q.right > innerWidth - 2 ? innerWidth - 2 - q.right : 0;
      if (move) n.style.translate = `${move / k}px 0`;
    }
    if (SWORD) { if (myCount && fx.gone) put(myCount, fx.gone(t) ? String(Number(myWas) + 1) : myWas); return; }   // 光の護封剣：札が墓地へ着いたら、自分の墓地の枚数が1増える
    if (PICKS) return; // 死者蘇生とサイクロンの墓地の枚数は部品が書き換える
    if (AIMED) return holeCounts(t);
    const got = t > 8200, glow = got ? Math.max(0, 1 - Math.abs(t - 9000) / 900) : 0;
    gyPile.style.outline = glow ? `3px solid rgba(125,255,208,${glow})` : ''; gyPile.style.outlineOffset = '2px';
    // 発動した羽根帚も、終わりに自分の墓地へ
    if (myCount) put(myCount, t > fx.end - 150 ? String(Number(myWas) + 1) : myWas);
    if (gyCount) { put(gyCount, got ? String(Number(gyWas) + theirs.length) : gyWas); gyCount.style.scale = String(1 + glow * .6); }
  };
  // 墓地：持ち主ごとに、光が届いた順に枚数が増えて光る
  const graves = [0, 1].map(p => { const pile = root.querySelector(`[data-pile="${p}:gy"]`), n = pile?.querySelector('.cnt'); return { pile, n, was: n?.textContent }; });
  const holeCounts = t => graves.forEach((g, p) => {
    if (!g.n) return;
    const times = (aimed || []).flatMap((x, i) => x.to === p && fx.arrive[i] != null ? [fx.arrive[i]] : []), got = times.filter(at => t > at).length;
    const glow = times.reduce((m, at) => Math.max(m, 1 - Math.abs(t - at - 120) / 420), 0), mine = p === 0 && t > fx.end - 150 ? 1 : 0;
    put(g.n, got + mine ? String(Number(g.was) + got + mine) : g.was); g.n.style.scale = String(1 + Math.max(0, glow) * .6);
  });
  rest();
  const { cardSound } = await import('./lab-sfx45.js?v=20261209700000'); const sound = TORRENT || BURIAL || DIM || SWORD || PREM || DEAL || FUSION ? { unlock() {}, play() {}, stop() {}, frame() {}, ui() {}, ready: Promise.resolve() } /* 効果音とBGMは映像の合格後 */ : TERRA ? (await import('./lab-bgmterra.js?v=20261209770002')).withBgm((await import('./lab-sfxterra.js?v=20261209770002')).terraSound(fx.times, LEAD), fx.times, LEAD) : LIVING ? (await import('./lab-bgmliving.js?v=20261209580000')).withBgm((await import('./lab-sfxliving.js?v=20261209550000')).livingSound(fx.times, LEAD), fx.times, LEAD) : CYCLONE ? (await import('./lab-bgmcyclone.js?v=20261209650000')).withBgm((await import('./lab-sfxcyclone.js?v=20261209640000')).cycloneSound(fx.times, LEAD), fx.times, LEAD) : REBORN ? (await import('./lab-bgmreborn.js?v=20261209631000')).withBgm((await import('./lab-sfxreborn.js?v=20261209610000')).rebornSound(fx.times, LEAD), fx.times, LEAD) : PIT ? (await import('./lab-bgmpit.js?v=20261209680000')).withBgm((await import('./lab-sfxpit.js?v=20261209680000')).pitSound(fx.cues, LEAD / 1000), fx.cues, LEAD / 1000) : DECREE ? (await import('./lab-bgmdecree.js?v=20261209600000')).withBgm((await import('./lab-sfxdecree.js?v=20261209600000')).decreeSound(fx.cues, LEAD / 1000), fx.cues, LEAD / 1000) : MIRROR ? (await import('./lab-bgmmirror.js?v=20261209670000')).withBgm((await import('./lab-sfxmirror.js?v=20261209660000')).mirrorSound(fx.cues, LEAD / 1000), fx.cues, LEAD / 1000) : HOLE ? (await import('./lab-bgmhole.js?v=20261209690000')).withBgm((await import('./lab-sfxhole.js?v=20261209690000')).holeSound(fx.cues, LEAD / 1000), fx.cues, LEAD / 1000) : (await import('./lab-bgmharpie.js?v=20261209700000')).withBgm(cardSound(fx.breaks.map(ms => ms / 1000)), fx.breaks.map(ms => ms / 1000)); let elapsed = 0; // ブラック・ホールの音は札を置く所から
  let sounded = false, from = 0;
  if (PICKS) { fx.listen(k => sound.ui(k)); await Promise.race([sound.ready, new Promise(ok => setTimeout(ok, 6000))]); } // 音を作り終えてから始める（始まりの引っかかりを避ける）
  // ?perf の時だけ：隅に1コマの時間のメーター（付けない時は読み込みもしない）
  const perf = new URLSearchParams(location.search).has('perf') ? await import('./lab-perf.js?v=20261209390000').then(m => m.meter()).catch(e => { console.warn('メーターを使えません', e); return null; }) : null;
  // ?edit の時だけ（死者蘇生）：強さや速さのつまみと時間の線（付けない時は読み込みもしない）
  const edit = REBORN && new URLSearchParams(location.search).has('edit') ? await import('./lab-edit.js?v=20261209401000').then(m => m.editor({ tune: fx.tune, seconds: fx.end / 1000,
    marks: [['アンク', fx.times.ANKH], ['墓地', fx.times.GY], ['選ぶ', fx.times.HOLD], ['出現', fx.times.EMERGE], ['一撃', fx.times.HIT], ['余韻', fx.times.CAST]],
    seek: ms => { cancelAnimationFrame(raf); raf = 0; sound.stop(); hand.busy(false); draw(ms + LEAD); keysShow(true); },
    resume: ms => { cancelAnimationFrame(raf); edit.restart(); t0 = 0; from = ms + LEAD; sound.stop(); sound.play(); hand.busy(true); keysShow(false); raf = requestAnimationFrame(loop); }, redraw: () => { if (!raf && shown != null) draw(shown); } }))
    .catch(e => { console.warn('調整画面を使えません', e); return null; }) : null;
  const keysShow = on => { if (DEAL || FUSION) { const k = $('keys'); k.style.opacity = on ? .9 : 0; k.style.pointerEvents = on ? '' : 'none'; return; } if (SWORD) { const k = $('keys'); k.style.opacity = on ? .9 : .3; return; }   /* 光の護封剣：再生中はボタン列をうすくして、盤面を隠さない */ const k = $('keys'); k.style.opacity = on ? 1 : MIRROR || DECREE || PICKS ? 0 : .3; k.style.pointerEvents = on || !(MIRROR || DECREE || PICKS) ? '' : 'none'; }; // ミラーフォースは演出中、ボタンを隠す（終わったら戻す）
  const loop = now => { if (edit) now = edit.clock(now); if (!t0) { t0 = now - from; from = 0; } let el = now - t0; if (fx.hold && !fx.chosen() && el > LEAD + fx.hold) { el = LEAD + fx.hold; t0 = now - el; } /* 選ぶまで、この場面で止まる */ elapsed = el - LEAD; if (PICKS) { if (!edit || edit.speed === 1) sound.frame(el, fx.chosen()); else sound.stop(); } edit?.at(elapsed); if (!AIMED && !sounded && el >= LEAD) { sounded = true; sound.play(() => elapsed); } perf?.begin(); draw(SWORD ? el : Math.min(el, total)); perf?.end(now); raf = SWORD || el < total ? requestAnimationFrame(loop) : 0; if (!raf) { edit?.done(); hand.busy(false); keysShow(true); } };
  const play = () => { cancelAnimationFrame(raf); fx.reset?.(); perf?.reset(); edit?.restart(); t0 = 0; elapsed = 0; sounded = false; sound.stop(); hand.busy(true); keysShow(false); raf = requestAnimationFrame(loop); if (HOLE || MIRROR || DECREE) { elapsed = -LEAD; sound.play(() => elapsed + LEAD); } if (PICKS) sound.play(); };
  // 画面を一度でも押したら、以後は音が出せる。演出中のダブルタップは最後まで飛ばす（音も止める）
  let tapped = 0;
  for (const target of [document, doc]) target.addEventListener('pointerdown', e => {
    if (edit?.owns(e)) return;
    sound.unlock(); const now = performance.now(), twice = now - tapped < 320; tapped = twice ? 0 : now;
    if (fx.hold && !fx.chosen() && raf) { // 選ぶ所は飛ばさない。その前のダブルタップは選ぶ所まで進む
      if (shown >= LEAD + fx.hold - 1) { tapped = 0; return; }
      if (twice) t0 = now - (LEAD + fx.hold);
      return;
    }
    if (twice && raf) { cancelAnimationFrame(raf); raf = 0; sound.stop(); draw(total); hand.busy(false); keysShow(true); }
  }, true);
  window.__sfx = sound;
  $('again').onclick = play;
  let endTimer = 0;
  if (DEAL || FUSION) { // 暗黒界の取引・融合：ボタン列は盤の下の空きへ（演出と手札・LP欄にかぶらない）
    $('keys').style.cssText += ';flex-direction:row;flex-wrap:wrap;justify-content:center;gap:3px;left:6px;right:6px;top:auto;bottom:136px;opacity:.85;padding:3px';
    { const sty = document.createElement('style'); sty.textContent = '#keys button{font-size:11px;min-height:26px;padding:1px 7px;border-width:1px;white-space:nowrap}'; document.head.append(sty); }
  }
  if (SWORD) { // 光の護封剣の見本：発動の通し再生と、ターン経過・フェード・破壊を見られるボタン
    $('keys').style.cssText += ';flex-direction:row;flex-wrap:wrap;justify-content:center;gap:3px;left:6px;right:6px;top:auto;bottom:136px;opacity:.85;padding:3px'; // 手札・LP欄と演出（盤の上）にかぶらない、盤の下の空き
    { const sty = document.createElement('style'); sty.textContent = '#keys button{font-size:11px;min-height:26px;padding:1px 7px;border-width:1px;white-space:nowrap}'; document.head.append(sty); }
    for (const [label, m] of [['発動（通し）', 'activate'], ['1ターン経過', 'turn1'], ['2ターン経過', 'turn2'], ['3ターン経過', 'turn3'], ['フェード', 'fade'], ['サイクロン破壊', 'break']]) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.style.cssText += ';font-size:11px;min-height:26px;padding:1px 7px;border-width:1px;white-space:nowrap'; b.title = m === 'turn3' ? '3ターン経過（消える）' : m === 'fade' ? '他のカードの効果でフェード' : m === 'break' ? 'サイクロンで破壊（割れる）' : label;
      b.onclick = () => { from = m === 'activate' ? 0 : LEAD; play(); fx.mode(m); clearTimeout(endTimer); endTimer = setTimeout(() => { keysShow(true); if (m !== 'activate' && m !== 'fade' && !/^turn[12]$/.test(m)) { board.style.filter = mat.style.filter = ''; void board.offsetWidth; } }, fx.end + 500); }; $('keys').append(b);
    }
  }
  { const sw = document.createElement('button'); sw.type = 'button'; sw.textContent = OBL ? '従来の盤面' : '斜め盤面'; sw.onclick = () => { const u = new URL(location.href); u.searchParams.set('view', OBL ? 'old' : 'tilt'); location.replace(u); }; $('keys').append(sw); }
  if (MIRROR) { // 見本の切り替え：モンスターを守る／直接攻撃
    const swap = document.createElement('button'); swap.type = 'button'; swap.textContent = DIRECT ? 'モンスターを守る' : '直接攻撃';
    swap.onclick = () => location.replace('lab-fxmat.html?card=mirror' + (DIRECT ? '' : '&direct=1')); $('keys').append(swap);
  }
  addEventListener('resize', () => { size(); kPlay = fitK(PLAY); rest(); if (!raf) draw(new URLSearchParams(location.search).has('t') ? Number(new URLSearchParams(location.search).get('t')) + LEAD : total); });
  // 始まってから重くならないように、読み込み中のうちに主な場面を1回ずつ描いて準備しておく
  step = '描く準備';
  if (REBORN) document.title = '卓を45度にした死者蘇生';
  if (CYCLONE) document.title = '卓を45度にしたサイクロン';
  if (TERRA) document.title = '卓を45度にしたテラ・フォーミング';
  if (BURIAL) document.title = '卓を45度にしたおろかな埋葬';
  if (SWORD) document.title = '卓を45度にした光の護封剣';
  if (PREM) document.title = '卓を45度にした早すぎた埋葬';
  if (TORRENT) document.title = '卓を45度にした激流葬';
  if (FUSION) document.title = '卓を45度にした融合';
  if (DEAL) document.title = '卓を45度にした暗黒界の取引';
  if (DIM) document.title = '卓を45度にしたディメンション・マジック';
  if (LIVING) document.title = '卓を45度にしたリビングデッドの呼び声';
  if (HOLE) document.title = '卓を45度にしたブラック・ホール';
  if (MIRROR) document.title = '卓を45度にしたミラーフォース';
  if (DECREE) document.title = PIT ? '卓を45度にした奈落の落とし穴' : '卓を45度にした神の宣告';
  for (const t of fx.warm || [300, 2000, 4300, 5600, 6650, 6900, 7600, 8700]) { draw(t + LEAD); await new Promise(ok => setTimeout(ok, 30)); }
  draw(300); draw(1200);
  // 開いた直後は、普段の60度を少し見せてから始める
  $('wait').hidden = true;
  hand.busy(false);
  if (SWORD && V.get('mode')) fx.mode(V.get('mode'));
  const at = new URLSearchParams(location.search).get('t'); // 確かめ用：その時刻の絵で止める
  if (at != null) draw(Number(at) + LEAD); else { draw(-1); setTimeout(() => { if (!raf) play(); }, 900); }
}
