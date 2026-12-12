// 共通の演出（発動・召喚など）の見本ページ。12-13 MOMO。本物の卓を開き、対戦と同じ盤の窓口（fx-plugin の boardWindow）で部品を動かす。
// 場面を足す時は SCENES に1行：{ name, file, hand（手札の一番左に置く札）, zone（置き場） }。部品は lab-stage.js の約束
window.__fx3d = { q: 'sp' }; // 3Dを卓のページの中で描く（透ける面）

const V = '20261213150000';
const SCENES = [
  { name: '魔法の発動', file: 'lab-cast', card: '4342', zone: '0:st:2' },
];
const $ = id => document.getElementById(id), wait = $('wait'), bar = $('scenes'), host = $('duel-host');

// 卓は対戦と同じ角度・大きさ（board-tilt.js：ふだん26度、演出の間45度、遠近900px、大きさと並びは lab-45.js と同じ式）。
// board-tilt.js は名前が「lab-」で始まるページを対象外にしているので、読みこむ間だけ呼び名を変える（本体は変えない）
const here = location.href;
// ?fx=2d は、対戦用の演出の差しこみ口の「先の準備」を止める合図。卓を開くと裏でいくつもの演出を準備して数秒固まるが、この見本では使わない
history.replaceState(history.state, '', 'scenes-table.html?fx=2d');
const [{ mountDuel }, { CARD_POOL }, { createGame }, { cardImg, backImg }, { boardWindow }, stage, { mountHand3d }, { mountTable3d }] = await Promise.all([
  import('./embed.js'), import('./data/cardpool.js'), import('./engine/game.js'), import('./fx.js'), import('./fx-plugin.js'), import('./lab-stage.js'), import(`./lab-hand3d.js?v=${V}`), import(`./lab-table3d.js?v=${V}`),
]);
// 卓の角度を変える部品は、卓が読んだ物と同じ1つを使う（打ち番号が違うと2つになるので、読みこまれた住所から取る）
const tiltUrl = performance.getEntriesByType('resource').map(e => e.name).find(n => /\/board-tilt\.js(\?|$)/.test(n));
const tilt = tiltUrl ? await import(tiltUrl) : null;
mountDuel(host, { demo: true });
history.replaceState(history.state, '', here);

/* 見本の盤面：お互いのモンスター・伏せ札・手札がある中盤（置き場の真ん中は空けておく） */
function board(scene) {
  // 手札の枚数は 5・7・10 で切り替える（左端はいつも発動する札）。手札は自分も相手も、3D演出が完成した札だけ（モンスターは入れない・12-13 先輩）
  // 残りは：ハーピィ・神の宣告・死者蘇生・激流葬・サイクロン・ミラーフォース・暗黒界の取引・光の護封剣・早すぎた埋葬
  const mine = [scene.card, '4678', '4861', '4842', '5114', '4909', '4887', '7002', '4354', '4966'].slice(0, handCount);
  const sc = { mons: [['4041', '7094'], ['4041', '5649']], set: [['4887'], ['5114', '4342']], hand: [mine, ['5400', '5236', '4989']] };
  const s = createGame({ pool: CARD_POOL, decks: [0, 1].map(p => ({ main: [...Array(31).fill('7094'), p ? '5649' : '4041', ...sc.mons[p], ...sc.set[p], ...sc.hand[p]], extra: [] })), seed: 7, firstPlayer: 0, shuffle: false });
  for (const p of [0, 1]) {
    const P = s.players[p];
    for (const u of P.hand) Object.assign(s.cards[u], { zone: 'deck', faceUp: false }); P.deck.push(...P.hand); P.hand = [];
    const take = code => { const u = P.deck.find(x => s.cards[x].code === code); P.deck = P.deck.filter(x => x !== u); return u; };
    sc.mons[p].forEach((code, i) => { const at = [1, 3][i], u = take(code); P.mzone[at] = u; Object.assign(s.cards[u], { zone: 'mzone', index: at, faceUp: true, position: 'atk', controller: p, enteredTurn: 1, summonedTurn: 1 }); });
    sc.set[p].forEach((code, i) => { const at = [0, 4][i], u = take(code); P.szone[at] = u; Object.assign(s.cards[u], { zone: 'szone', index: at, faceUp: false, position: null, controller: p, enteredTurn: 1 }); });
    sc.hand[p].forEach(code => { const u = take(code); P.hand.push(u); Object.assign(s.cards[u], { zone: 'hand', index: P.hand.length - 1, faceUp: false }); });
    // 墓地・除外・EXデッキの束も見えるように、何枚かを移しておく
    const move = (codes, to, faceUp) => codes.forEach(code => { const u = take(code); P[to].push(u); Object.assign(s.cards[u], { zone: to, index: P[to].length - 1, faceUp }); });
    move(['7094', '7094', '7094', p ? '5649' : '4041'], 'gy', true); move(['7094', '7094'], 'banished', true); move(['7094', '7094', '7094', '7094', '7094'], 'extra', false);
    P.deck.forEach((u, i) => { s.cards[u].index = i; });
  }
  Object.assign(s, { turn: 3, turnPlayer: 0, phase: 'main1', window: { kind: 'open', respondDue: false }, chain: [], pending: null, battle: null });
  return s;
}

const sleep = ms => new Promise(ok => setTimeout(ok, ms));
const root = () => host.shadowRoot;
let playing = null, placed = null, hidden = null, run = 0, handCount = 5, shown = SCENES[0];
/* 手札を開く（スマホの手札トレイの取っ手を押すのと同じ） */
function openHand() { const r = root().querySelector('.droot'), h = root().getElementById('trayHandle'); if (r && h && r.classList.contains('tray-closed')) h.click(); }
function reset(scene) {
  if (playing) { playing.handle?.close(); playing.view.restore(); playing = null; }
  placed?.remove(); placed = null;
  if (hidden) { hidden.style.visibility = ''; hidden = null; }
  window.__duel.load(board(scene));
}

async function play(scene) {
  const my = ++run; shown = scene;
  for (const b of bar.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.textContent === scene.name));
  try {
    reset(scene);
    const mod = await import(`./${scene.file}.js?v=${V}`);
    openHand(); await sleep(450); if (my !== run) return;
    const uid = window.__duel.state.players[0].hand[0];
    const view = boardWindow(root(), window), face = cardImg(CARD_POOL[scene.card]);
    const snap = Object.freeze({ me: true, uid, selfAt: scene.zone, self: Object.freeze({ uid, code: scene.card }) });
    const win = {
      fx3dSnapshot: () => snap, fx3dCard: code => cardImg(CARD_POOL[code]), fx3dCardFull: code => cardImg(CARD_POOL[code], undefined, undefined, true), fx3dBack: () => backImg(),
      fx3dView: () => view.view(), fx3dMount: (low, high) => view.mount(low, high), fx3dHide: (u, back) => view.hide(u, back), fx3dLook: (l, x, y) => view.look(l, x, y),
    };
    playing = { view, handle: null };
    playing.handle = stage.play(scene.file, mod, win, () => setTimeout(() => { if (my === run) settle(scene, uid, face); }, 60));
  } catch (e) { console.error(e); wait.hidden = false; wait.textContent = '表示できませんでした：' + (e && e.message || e); }
}

/* 終わり：盤の見た目を戻して、置いた札を卓の上に残す（対戦では本物の札がここに出る） */
function settle(scene, uid, face) {
  if (!playing) return;
  playing.handle?.close(); playing.view.restore(); playing = null;
  const zone = root().querySelector(`#board [data-zone="${scene.zone}"]`);
  hidden = root().querySelector(`#hand0 [data-uid="${uid}"]`); if (hidden) hidden.style.visibility = 'hidden';
  if (!zone) return;
  const el = document.createElement('canvas'), w = zone.offsetWidth * .91;
  el.className = 'placed3d';
  el.width = face.width; el.height = face.height; el.getContext('2d').drawImage(face, 0, 0);
  if (getComputedStyle(zone).position === 'static') zone.style.position = 'relative';
  el.style.cssText = `position:absolute;left:50%;top:50%;width:${w}px;height:${w * 86 / 59}px;transform:translate(-50%,-50%);border-radius:5px;z-index:2;pointer-events:none`;
  zone.appendChild(el); placed = el;
}

for (const scene of SCENES) { const b = document.createElement('button'); b.type = 'button'; b.textContent = scene.name; b.onclick = () => play(scene); bar.appendChild(b); }
/* 手札の枚数：押すと盤を組み直して、手札を開いて見せる（演出は流さない） */
const counts = document.createElement('span'); counts.className = 'counts'; counts.innerHTML = '<b>手札</b>';
for (const n of [5, 7, 10]) {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = n + '枚'; b.setAttribute('aria-pressed', String(n === handCount));
  b.onclick = async () => { handCount = n; ++run; for (const x of counts.querySelectorAll('button')) x.setAttribute('aria-pressed', String(x === b)); reset(shown); await sleep(60); openHand(); };
  counts.appendChild(b);
}
/* 演出の時の角度（45度）を、止めて見るためのボタン。発動の動きでは角度は変えない決まり */
if (tilt) {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = '45度'; b.setAttribute('aria-pressed', 'false');
  b.onclick = () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); tilt.tiltTo(root().querySelector('#board'), on); };
  bar.appendChild(b);
}
bar.appendChild(counts);
bar.title = '手札と卓の札はいつも立体。演出は2回押すと飛ばす・音はまだ';

/* 手札の立体：どの札にどの絵を出すか（本物の札の番号から。閉じた手の絵は並び順から） */
const backFace = { key: 'back', image: () => backImg() }, faces = new Map();
function face(el) {
  if (el.classList.contains('back')) return { ...backFace, back: backFace };
  let uid = el.dataset.uid;
  if (!uid) { const hold = el.closest('.hand-hold'); uid = hold?.dataset.key?.split(',')[[...hold.querySelectorAll('.hh-card')].indexOf(el)]; }
  const code = window.__duel.state.cards[uid]?.code;
  if (!code) return null;
  // 攻守は本物の札に出ている今の値を使う（上がり下がりも同じ）
  const nums = [...el.querySelectorAll('.ad i')].map(i => parseInt(i.textContent.replace(/\D+/g, ''), 10));
  const [atk, def] = nums.length === 2 && nums.every(Number.isFinite) ? nums : [undefined, undefined];
  const key = [code, atk, def].join('/');
  let f = faces.get(key);
  if (!f) faces.set(key, f = { key, image: () => cardImg(CARD_POOL[code], atk, def, true), back: backFace });
  return f;
}
window.__hand3d = mountHand3d({ root: host.shadowRoot, face });
window.__table3d = mountTable3d({ root: host.shadowRoot });

/* 先に部品を読んで、描く準備をしておく（発動の瞬間に固まらないように） */
window.__duel.load(board(SCENES[0]));
try { const mod = await import(`./${SCENES[0].file}.js?v=${V}`); await stage.prepare(SCENES[0].file, mod); } catch (e) { console.warn('描く準備に失敗', e); }
wait.hidden = true; wait.classList.remove('cover'); // この後の知らせ（表示できない時）は小さい枠で出す
play(SCENES[0]);
