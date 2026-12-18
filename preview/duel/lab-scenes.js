// 共通の演出（発動 → 効果）の見本ページ。12-13 MOMO。本物の卓を開き、対戦と同じ盤の窓口（fx-plugin の boardWindow）で部品を動かす。
// 流れ：手札の札を押す → 「発動」→ 発動の演出（lab-cast.js）→ 置いた所で光・霧・粒・札の浮遊が流れ続ける（相手が考え中＝チェーン待ち）
//      → 数秒で自動的に（ボタンは無い・12-13 先輩）卓が26度から45度へ起き、発動の演出に重ねて各札の専用演出が始まる（盤は途中でふだんに戻らない）
// 札を足す時は CARDS に1行：{ code, name, file（lab-stage.js の約束の部品）, hold（卓に残る演出） } と、info() にその札へ渡す中身
window.__fx3d = { q: 'sp', stay: true }; // 3Dを卓のページの中で描く（透ける面）。stay：各札の演出は、墓地へ運ぶ前で止まる（墓地へ行く演出は共通の lab-grave45.js）

const V = '20261218120000';
const THINK = 4000; // 「相手が考え中…」の長さ（ミリ秒）。対戦では、相手がチェーンしないと決まった時に進む
const CARDS = [
  { code: '4342', name: 'ブラック・ホール', file: 'lab-bt-hole' },
  { code: '4678', name: 'ハーピィの羽根帚', file: 'lab-bt-harpie' },
  { code: '4842', name: '死者蘇生', file: 'lab-bt-reborn' },
  { code: '4909', name: 'サイクロン', file: 'lab-bt-cyclone' },
  { code: '5537', name: 'テラ・フォーミング', file: 'lab-bt-terra' },
  { code: '5236', name: 'おろかな埋葬', file: 'lab-bt-foolish' },
  { code: '5752', name: 'ディメンション・マジック', file: 'lab-bt-dimension' },
  { code: '4354', name: '光の護封剣', file: 'lab-bt-sword', hold: true },
  { code: '4966', name: '早すぎた埋葬', file: 'lab-bt-premature' },
  { code: '7002', name: '暗黒界の取引', file: 'lab-bt-dealing' },
];
const SLOT = '0:st:2', LAND_ZONE = '0:mz:2';
const $ = id => document.getElementById(id), wait = $('wait'), bar = $('scenes'), host = $('duel-host'), act = $('act'), hint = $('hint');

// 卓は対戦と同じ角度・大きさ（board-tilt.js：ふだん26度、演出の間45度、遠近900px、大きさと並びは lab-45.js と同じ式）。
// board-tilt.js は名前が「lab-」で始まるページを対象外にしているので、読みこむ間だけ呼び名を変える（本体は変えない）
const here = location.href;
// ?fx=2d は、対戦用の演出の差しこみ口の「先の準備」を止める合図。この見本は、選んだ札の分だけをここで準備する
history.replaceState(history.state, '', 'scenes-table.html?fx=2d');
const [{ mountDuel }, { CARD_POOL }, { createGame }, { cardImg, backImg }, { boardWindow, snapshotOf }, stage, { mountHand3d }, { mountTable3d }, { THREE, environment, bloomPipeline }, castMod, dealingTable, { LEAD }, graveMod, summonMod, tribeMod, raceMod, glowMod, linkMod, chainMod, panelMod] = await Promise.all([
  import('./embed.js'), import('./data/cardpool.js'), import('./engine/game.js'), import('./fx.js'), import('./fx-plugin.js'), import(`./lab-stage.js?v=${V}`), import(`./lab-hand3d.js?v=${V}`), import(`./lab-table3d.js?v=${V}`),
  import('./lab-3d.js'), import('./lab-cast.js?v=20261218010000'), import('./lab-dealing-table.js?v=20261212184000'), import('./lab-activate.js?v=20261207010000'), import('./lab-grave45.js?v=20270106000000'), import('./lab-summon45.js?v=20270104000000'), import('./lab-tribe45.js?v=20270142000000'), import('./lab-race45.js?v=20270142000000'), import('./lab-activate-glow.js?v=20270158000000'), import('./lab-link-glow.js?v=20270173000000'), import('./lab-chain45.js?v=20270142000000'), import('./lab-panelmat.js?v=20270173000000'),
]);
// 卓の角度を変える部品は、卓が読んだ物と同じ1つを使う（打ち番号が違うと2つになるので、読みこまれた住所から取る）
const tiltUrl = performance.getEntriesByType('resource').map(e => e.name).find(n => /\/board-tilt\.js(\?|$)/.test(n));
const tilt = tiltUrl ? await import(tiltUrl) : null;
mountDuel(host, { demo: true });
history.replaceState(history.state, '', here);

const sleep = ms => new Promise(ok => setTimeout(ok, ms));
const root = () => host.shadowRoot, boardEl = () => root().querySelector('#board');
const def = code => ({ ...CARD_POOL[code], code });
let handCount = 10;

/* 見本の盤面：お互いのモンスター・伏せ札・手札がある中盤（置き場の真ん中は空けておく） */
function board() {
  // 手札は自分も相手も、3D演出が完成した札だけ（モンスターは入れない・12-13 先輩）。自分の手札は CARDS の順
  const mine = CARDS.slice(0, handCount).map(c => c.code);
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

/* 専用演出に渡す中身（対戦で app.js が渡すのと同じ形）。場所は今の画面で測るので、卓を起こした後に呼ぶ */
function info(card, uid) {
  const S = window.__duel.state, r = root(), rect = e => (e ? e.getBoundingClientRect() : null);
  const of = u => { const c = S.cards[u], d = def(c.code); return { uid: u, d, rect: rect(r.querySelector(`#board [data-uid="${u}"]`)), faceUp: !!c.faceUp, defPos: c.position === 'def', atk: d.atk, def: d.def }; };
  const list = a => a.filter(u => u !== null && u !== undefined).map(of);
  const mons = p => list(S.players[p].mzone), sts = p => list(S.players[p].szone);
  const zoneOf = c => `${S.cards[c.uid].controller}:mz:${S.cards[c.uid].index}`;
  const out = { key: '', name: card.name, uid, me: true, speed: 1, board: rect(boardEl()), self: { uid, d: def(card.code), rect: rect(r.querySelector(`#board [data-zone="${SLOT}"]`)), faceUp: true }, selfAt: SLOT };
  const pickFrom = (codes, at) => ({ list: codes.map((code, i) => { const d = def(code); return { uid: 9001 + i, d, atk: d.atk, def: d.def }; }), pick: 9001 + at, count: S.players[0].deck.length });
  if (card.code === '4342') out.dest = [...mons(0), ...mons(1)];
  if (card.code === '4678') out.dest = sts(1);
  if (card.code === '4909') out.traps = [...sts(1), ...sts(0)]; // 指で選べる札（場の魔法・罠ぜんぶ）
  if (card.code === '4842' || card.code === '4966') {
    out.graves = [0, 1].map(p => S.players[p].gy.map(of));
    out.tgtUid = S.players[0].gy.find(u => S.cards[u].code === '4041'); out.landAt = { zone: LAND_ZONE, def: false };
  }
  if (card.code === '5537') out.deckPick = pickFrom(Object.keys(CARD_POOL).filter(c => CARD_POOL[c].kind === 'spell' && CARD_POOL[c].subtype === 'フィールド').slice(0, 4), 1);
  if (card.code === '5236') out.deckPick = pickFrom(['4041', '7094', '5649'], 0);
  if (card.code === '5752') {
    const rel = mons(0)[0], foes = mons(1).map(c => ({ ...c, zone: zoneOf(c) })), bm = def('4041');
    out.dim = { rel: { ...rel, zone: zoneOf(rel) }, hand: [{ uid: 9101, d: bm, atk: bm.atk, def: bm.def }], foes, pick: 9101, zone: zoneOf(rel), def: false, foe: foes[0].uid };
  }
  return out;
}

/* ---------- 盤と手札 ---------- */
/* 手札を開く（スマホの手札トレイの取っ手を押すのと同じ） */
function openHand() { const r = root().querySelector('.droot'), h = root().getElementById('trayHandle'); if (r && h && r.classList.contains('tray-closed')) h.click(); }

let run = 0, busy = false, picked = null;
let cast = null, fx = null, sword = null, table = null; // cast＝発動の演出、fx＝専用演出、sword＝卓に残る剣
const placed = [], hidden = [];
const hide = el => { if (el) { el.style.visibility = 'hidden'; hidden.push(el); } };

/* 発動の演出と専用演出が変えた盤の見た目を戻す。後に変えた方から戻し、卓の角度（transform）は今のまま残す（戻すのは tiltTo がなめらかに） */
const keepAngle = fn => { const b = boardEl(), angle = b.style.transform; fn(); b.style.transform = angle; };
function dropCast() { keepAngle(() => cast?.view.restore()); cast = null; }
function unwind() {
  if (fx) fx.dead = true; // 閉じた演出は、消えきるまでの間も描き続ける。戻した盤に触らせない
  keepAngle(() => fx?.view.restore()); fx = null;
  dropCast();
}
/* マスに札の絵を置く。大きさは卓のモンスターの札と同じ（fit を渡した時は、マスの幅に対する割合） */
function putCard(zoneName, code, fit) {
  const zone = root().querySelector(`#board [data-zone="${zoneName}"]`);
  if (!zone) return;
  const like = !fit && root().querySelector('#board [data-zone*=":mz:"] [data-uid]');
  const face = faceOf(code), el = document.createElement('canvas'), w = like ? like.offsetWidth : zone.offsetWidth * (fit || .72);
  el.width = face.width; el.height = face.height; el.getContext('2d').drawImage(face, 0, 0);
  if (getComputedStyle(zone).position === 'static') zone.style.position = 'relative';
  el.style.cssText = `position:absolute;left:50%;top:50%;width:${w}px;height:${w * 86 / 59}px;transform:translate(-50%,-50%);border-radius:5px;z-index:2;pointer-events:none`;
  zone.appendChild(el); placed.push(el); return el;
}
/* 全部片づけて、最初の盤面に戻す */
let panelM = null;   // 電子パネルのマット（見本の「電子パネル ▶」ページ）
function reset() {
  panelM?.stop(); panelM = null;
  run++; busy = false; picked = null; act.hidden = true; say(''); 
  stopCast(); fx?.handle?.close();
  sword?.close(); sword = null;
  unwind();
  table?.restore(); table = null;
  for (const el of placed.splice(0)) el.remove();
  for (const el of hidden.splice(0)) el.style.visibility = '';
  tilt?.tiltTo(boardEl(), false);
  window.__duel.load(board());
}

/* ---------- 準備（選んだ札の分だけ。描く部品は裏で作るので、画面は止まりにくい） ---------- */
const ready = new Map();
function prepare(card) {
  if (!ready.has(card.code)) ready.set(card.code, (async () => {
    const mod = await import(`./${card.file}.js?v=${V}`);
    await mod.load?.();
    if (card.hold) await mod.prepare(); else while ((await stage.prepare(`${card.file}.js`, mod, { keepLive: true })) === false) await sleep(200);
    return mod;
  })().catch(e => { ready.delete(card.code); throw e; }));
  return ready.get(card.code);
}

/* ---------- 発動の演出（自分の描く面を持つ：専用演出へ移る時に、重ねて消せるように） ---------- */
let own = null;
function castSurfaces() {
  if (own) return own;
  const make = () => { const r = new THREE.WebGLRenderer({ alpha: true, antialias: false }); r.setClearColor(0x000000, 0); r.debug.checkShaderErrors = false; return { r, post: bloomPipeline(r) }; };
  const low = make(), high = make();
  return own = { low, high, env: environment(high.r) };
}
const chainOpt = () => ({ surfaces: castSurfaces(), fit: .86 }); // 置いた札の大きさは、専用演出の札に合わせる
const faceOf = code => cardImg(CARD_POOL[code]);

function startCast(card, uid, { trap = false, snap: given } = {}) {
  const view = boardWindow(root(), window);
  const snap = Object.freeze({ ...(given || { me: true, uid, selfAt: SLOT, self: Object.freeze({ uid, code: card.code }) }) });
  const c = { view, api: null, raf: 0, t0: null, canvases: [], bare: null, tick: null };
  const win = {
    fx3dSnapshot: () => snap, fx3dCard: faceOf, fx3dCardFull: code => cardImg(CARD_POOL[code], undefined, undefined, true), fx3dBack: () => backImg(),
    fx3dView: () => view.view(), fx3dHide: (u, back) => view.hide(u, back), fx3dLook: (l, x, y) => view.look(l, x, y),
    fx3dMount: (low, high) => {
      const before = new Set(root().querySelectorAll('style'));
      view.mount(low, high);
      c.canvases = [low, high]; c.bare = [...root().querySelectorAll('style')].find(s => !before.has(s)); // 盤の地を透かす <style>
    },
  };
  c.api = castMod.build({ host: win, chain: chainOpt(), trap });
  c.tick = now => {
    c.raf = requestAnimationFrame(c.tick);
    if (c.t0 === null) c.t0 = now;
    const t = now - c.t0;
    c.api.aim(view.view()); c.api.draw(t); // 盤が傾く間も付いていく
    if (t >= castMod.LAND + 450) c.onWait?.();
  };
  c.raf = requestAnimationFrame(c.tick);
  return c;
}
function stopCast() {
  if (!cast || !cast.api) return;
  cancelAnimationFrame(cast.raf); cast.api.dispose(); cast.api = null;
  for (const e of cast.canvases) { e.style.opacity = '0'; e.remove(); }
}
/* 専用演出が描き始めたら：発動の光と霧を一番手前の重なりに移して、重ねたまま消していく */
function fadeCast(after) {
  const c = cast, b = boardEl();
  if (!c?.api) return;
  c.api.quiet = true;
  for (const e of c.canvases) { b.parentNode.insertBefore(e, b); e.style.transition = 'opacity .7s ease'; }
  requestAnimationFrame(() => { for (const e of c.canvases) e.style.opacity = '0'; });
  const my = run;
  setTimeout(() => { if (my === run && cast === c) { stopCast(); after?.(); } }, 800);
}
/* 専用演出が盤の地の色を覚える時は、発動の演出の「透かし」を一瞬はずす（地が透明のまま覚えないように） */
function withBoardBack(fn) { const s = cast?.bare; if (s?.sheet) s.sheet.disabled = true; try { return fn(); } finally { if (s?.sheet) s.sheet.disabled = false; } }

/* ---------- 流れ ---------- */
function say(text, think = false) { hint.textContent = text; hint.className = think ? 'think' : ''; }
function choose(uid) {
  if (busy) return;
  const code = window.__duel.state.cards[uid]?.code, card = CARDS.find(c => c.code === code);
  if (!card) return;
  for (const e of root().querySelectorAll('#hand0 .lab-pick')) e.classList.remove('lab-pick');
  root().querySelector(`#hand0 [data-uid="${uid}"]`)?.classList.add('lab-pick');
  const my = run;
  picked = { card, uid };
  act.hidden = false; act.disabled = true; act.textContent = '準備中…';
  prepare(card).then(() => { if (my === run && picked?.uid === uid && !busy) { act.disabled = false; act.textContent = `「${card.name}」を発動`; act.onclick = () => activate(card, uid); } },
    e => fail(e));
}
function fail(e) { console.error(e); hint.textContent = '表示できませんでした：' + (e && e.message || e); }

function activate(card, uid) {
  if (busy) return;
  busy = true; act.hidden = true; say('');
  const my = run;
  root().querySelector(`#hand0 [data-uid="${uid}"]`)?.classList.remove('lab-pick');
  try {
    cast = startCast(card, uid);
    cast.onWait = () => {
      cast.onWait = null;
      if (my !== run) return;
      say('相手が考え中…', true);
      setTimeout(() => { if (my === run) resolve(card, uid); }, THINK);
    };
  } catch (e) { fail(e); }
}

async function resolve(card, uid) {
  say('');
  const my = run;
  try {
    const mod = await prepare(card);
    if (my !== run) return;
    const handCard = root().querySelector(`#hand0 [data-uid="${uid}"]`);
    handCard?.remove(); // 出した札は手札に残さない（暗黒界の取引の「捨てる札」に選ばれないように）
    if (card.code === '7002') {
      table = await dealingTable.prepare({ win: { fx3dCard: faceOf }, doc: document, root: root(), cards: window.__duel.state.cards });
      if (my !== run) return;
    }
    // 卓を45度へ起こし終わってから組み立てる（傾く途中の形を測ると、札の場所がずれる）。その間も発動の光と霧は流れ続ける
    const tilted = tilt ? tilt.tiltTo(boardEl(), true) : Promise.resolve();
    // 発動の演出の次のコマは、傾きの動きが始まった後に描く（1コマだけ先に45度で描かないように）
    cancelAnimationFrame(cast.raf); cast.raf = requestAnimationFrame(cast.tick);
    await tilted;
    if (my !== run) return;
    const { snap } = snapshotOf(info(card, uid));
    const view = boardWindow(root(), window), me = { view, handle: null, dead: false };
    const live = f => (...a) => (me.dead ? undefined : f(...a)); // 盤の見た目を変える窓口は、片づけた後は何もしない
    const win = {
      fx3dSnapshot: () => snap, fx3dCard: faceOf, fx3dBack: () => backImg(), fx3dChosen: () => snap.dest[0] || snap.target || null, fx3dBoard: () => snap.board,
      fx3dView: () => view.view(), fx3dHide: live((u, back) => view.hide(u, back)), fx3dLook: live((l, x, y) => view.look(l, x, y)), fx3dPlace: live((k, c, d, u) => view.place(k, c, d, u)), fx3dUnplace: el => view.unplace(el),
      fx3dRoot: () => root(), fx3dDealing: () => table,
      // サイクロンだけが使う：指で選ぶのを待つ間の案内（これがあると、部品は自動で進まない）
      ...(card.code === '4909' ? { fx3dChoose: on => { if (my === run) say(on ? '壊す魔法・罠を押してください' : ''); } } : {}),
      // 描く面はすぐ出す（ゆっくり出すと、本物の札を隠した直後に一瞬だけ札が消える）。発動の光と霧は、上に重ねたまま消す
      fx3dMount: live((low, high) => { withBoardBack(() => view.mount(low, high)); for (const e of [low, high]) { e.style.transition = 'none'; e.style.opacity = '1'; } fadeCast(); }),
    };
    // 対戦では、壊れる札・リリースする札は演出の前に卓から消えている。見本は本物の札をここで隠す（演出が描く写しと入れ替わる）
    const real = list => { for (const c of list) hide(root().querySelector(`#board [data-uid="${c.uid}"]`)); };
    const vanish = () => { if (card.code === '5752') real([snap.dim.rel, ...snap.dim.foes]); };
    fx = me;
    if (card.hold) {
      sword = withBoardBack(() => mod.hold(win, { activate: true, zone: SLOT, skipLead: true }));
      fadeCast();
      sword.done.then(() => { if (my === run) settle(card); });
    } else {
      // 発動の演出（lab-battle45.js の部品は先頭に発動の動きを持つ）の分は飛ばして、効果の始まりから
      fx.handle = stage.play(`${card.file}.js`, mod, win, () => setTimeout(() => { if (my === run) settle(card); }, 60), LEAD);
      vanish();
    }
  } catch (e) { fail(e); }
}

/* 終わり：盤の見た目を戻して、卓をふだんの角度へ。出てきたモンスターは卓の上に残す */
function settle(card) {
  stopCast();
  const summoned = card.code === '4842' || card.code === '4966' ? ['4041', LAND_ZONE] : card.code === '5752' ? ['4041', '0:mz:1'] : null;
  if (!card.hold) fx?.handle?.close();
  unwind();
  table?.restore(); table = null;
  if (summoned) putCard(summoned[1], summoned[0]);
  const tilted = tilt ? tilt.tiltTo(boardEl(), false) : Promise.resolve(); // 墓地へ行く演出は、ふだんの26度のまま
  const done = () => {
    act.hidden = false; act.disabled = false; act.textContent = 'もう一度（最初の盤面に戻す）';
    act.onclick = () => { reset(); setTimeout(openHand, 60); hint.textContent = '手札の札を押して選んでください'; };
  };
  // 卓に残る札（光の護封剣・早すぎた埋葬）は墓地へ行かない
  if (card.hold || card.code === '4966') { if (!card.hold) putCard(SLOT, card.code, .86); done(); return; }
  // 発動した札そのものは、効果の処理が済んだら、共通の「使い終わり」で消えて墓地へ
  const my = run, el = putCard(SLOT, card.code, .86);
  tilted.then(() => sleep(60)).then(() => {
    if (my !== run) return;
    cast = startGrave('spent', [{ uid: null, code: card.code, type: CARD_POOL[card.code].kind, seat: 0, zone: SLOT }], () => { if (my !== run) return; stopCast(); unwind(); done(); }, () => el?.remove());
  }).catch(fail);
}

/* ---------- ボタンと手札の札 ---------- */
{ const b = document.createElement('button'); b.type = 'button'; b.textContent = '手札から';
  b.onclick = () => { reset(); const my = run; setTimeout(() => { if (my !== run) return; openHand(); const u = window.__duel.state.players[0].hand[0]; choose(u); }, 80); };
  bar.appendChild(b); }
/* 罠の発動と魔法の発動（どちらも lab-cast.js。色ちがい）を、自分側・相手側で */
function closeHand() { const r = root().querySelector('.droot'), h = root().getElementById('trayHandle'); if (r && h && !r.classList.contains('tray-closed')) h.click(); } // 手札を開いたままだと、卓の札が隠れる
function scene(kind, mine) {
  reset(); busy = true; closeHand();
  const my = run, seat = mine ? 0 : 1, S = window.__duel.state, trap = kind === 'trap';
  const list = (trap ? S.players[seat].szone : S.players[seat].hand).filter(u => u !== null && u !== undefined);
  const uid = list.find(u => CARD_POOL[S.cards[u].code].kind === (trap ? 'trap' : 'spell')), code = S.cards[uid].code;
  say(`${mine ? '自分' : '相手'}の${trap ? '罠' : '魔法'}`);
  try {
    cast = startCast({ code }, uid, { trap, snap: { me: mine, uid, fromSet: trap, selfAt: `${seat}:st:${trap ? S.cards[uid].index : 2}`, self: { uid, code } } });
    cast.onWait = () => {
      cast.onWait = null;
      if (my !== run) return;
      say(mine ? '相手が考え中…' : `相手の${trap ? '罠' : '魔法'}が発動`, mine);
      setTimeout(() => { if (my !== run) return; say(''); act.hidden = false; act.disabled = false; act.textContent = 'もう一度'; act.onclick = () => scene(kind, mine); }, THINK);
    };
  } catch (e) { fail(e); }
}
const button = (label, onclick) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onclick = onclick; bar.appendChild(b); return b; };
for (const [label, kind, mine] of [['罠（自分）', 'trap', true], ['罠（相手）', 'trap', false], ['魔法（自分）', 'spell', true], ['魔法（相手）', 'spell', false]]) button(label, () => setTimeout(() => scene(kind, mine), 80));
/* 手札の枚数：押すと盤を組み直して、手札を開いて見せる */
const counts = document.createElement('span'); counts.className = 'counts'; counts.innerHTML = '<b>手札</b>';
for (const n of [5, 7, 10]) {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = n + '枚'; b.setAttribute('aria-pressed', String(n === handCount));
  b.onclick = async () => { handCount = n; for (const x of counts.querySelectorAll('button')) x.setAttribute('aria-pressed', String(x === b)); reset(); await sleep(60); openHand(); };
  counts.appendChild(b);
}
/* 演出の時の角度（45度）を、止めて見るためのボタン */
if (tilt) {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = '45度'; b.setAttribute('aria-pressed', 'false');
  b.onclick = () => { if (busy) return; const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); tilt.tiltTo(boardEl(), on); };
  bar.appendChild(b);
}
bar.appendChild(counts);
bar.title = '手札の札を押して発動。演出中は2回押すと飛ばす';

/* 演出が始まってから「もう一度」を押すまでは、下の対戦の卓に指を渡さない（盤を押すと手札トレイが閉じて、操作欄が出てしまう・12-13）。
 * 下の操作欄（エンドへ など）は見本では使わないので、いつも渡さない。見本の自分のボタンとサイクロンの選ぶボタンは卓の外なので、そのまま押せる */
for (const type of ['pointerdown', 'pointerup', 'click', 'dblclick', 'touchstart', 'touchend', 'contextmenu']) root().addEventListener(type, e => {
  if (!busy && !e.target.closest?.('#dock')) return;
  e.stopPropagation();
  if (type === 'contextmenu') e.preventDefault();
}, { capture: true, passive: type !== 'contextmenu' });

/* 手札の札を押す：卓のふだんの操作は止めて、この見本の「選ぶ」にする */
for (const type of ['pointerdown', 'pointerup', 'click', 'dblclick']) root().addEventListener(type, e => {
  const el = e.target.closest?.('#hand0 [data-uid]');
  if (!el) return;
  e.stopPropagation();
  if (type === 'click') choose(Number(el.dataset.uid));
}, true);
{ const s = document.createElement('style'); s.textContent = '#hand0 [data-uid].lab-pick{translate:0 -18px;outline:3px solid #f1c95b;outline-offset:2px}'; root().appendChild(s); }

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
  const [atk, d] = nums.length === 2 && nums.every(Number.isFinite) ? nums : [undefined, undefined];
  const key = [code, atk, d].join('/');
  let f = faces.get(key);
  if (!f) faces.set(key, f = { key, image: () => cardImg(CARD_POOL[code], atk, d, true), back: backFace });
  return f;
}
window.__hand3d = mountHand3d({ root: host.shadowRoot, face });
window.__table3d = mountTable3d({ root: host.shadowRoot });

/* ---------- 墓地へ行く共通の演出（lab-grave45.js）の見本：6場面を、自分側・相手側で ---------- */
const GRAVE = [['break', '①破壊'], ['release', '②リリース'], ['banish', '③除外'], ['spent', '④使い終わり'], ['discard', '⑤捨てる'], ['mill', '⑥デッキ']];
let side = 0;
async function graveScene(kind) {
  reset(); busy = true; closeHand();
  const my = run, seat = side, state = () => window.__duel.state, P = () => state().players[seat];
  const filled = list => list.filter(u => u !== null && u !== undefined);
  const uids = kind === 'break' ? filled(P().mzone) : kind === 'release' ? filled(P().mzone).slice(0, 1) : kind === 'banish' ? filled(P().mzone).slice(-1)
    : kind === 'spent' ? filled(P().szone).slice(-1) : kind === 'discard' ? [P().hand.at(-1)] : [P().deck[0]];
  const cards = uids.map(uid => { const c = state().cards[uid], field = c.zone === 'mzone' || c.zone === 'szone';
    return { uid, code: c.code, type: CARD_POOL[c.code].kind, seat, zone: field ? `${seat}:${c.zone === 'mzone' ? 'mz' : 'st'}:${c.index}` : null }; });
  const name = GRAVE.find(g => g[0] === kind)[1];
  say(`${seat ? '相手' : '自分'}の${name}`);
  try {
    let picked = null;
    if (kind === 'discard') { // 手札を開いて札を選び、その札が手札の場所で消える
      if (!seat) { openHand(); await sleep(520); if (my !== run) return; }
      picked = root().querySelector(`#hand${seat} [data-uid="${uids[0]}"]`);
      if (picked && !seat) { picked.classList.add('lab-pick'); await sleep(550); if (my !== run) return; }
      const el = picked || root().querySelector(`#hand${seat}`), r = el.getBoundingClientRect(), w = Math.min(el.offsetWidth || r.width, seat ? 40 : 200);
      cards[0].rect = { left: r.left + (r.width - w) / 2, top: r.top + (r.height - w * 86 / 59) / 2, width: w, height: w * 86 / 59 };
      cards[0].angle = tiltOf(el);
    }
    await sleep(60); // 卓はふだんの26度のまま
    if (my !== run) return;
    cast = startGrave(kind, cards, () => { if (my === run) graveDone(kind, seat, cards); }, () => { if (picked) { picked.classList.remove('lab-pick'); picked.style.visibility = 'hidden'; } });
  } catch (e) { fail(e); }
}
/* 手札の札の傾き（扇の形に開いている分） */
function tiltOf(el) {
  let a = 0;
  for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const s = getComputedStyle(e); if (s.transform !== 'none') { const m = new DOMMatrix(s.transform); if (m.is2D) a += Math.atan2(m.b, m.a); } if (s.rotate && s.rotate !== 'none') a += (parseFloat(s.rotate) || 0) * Math.PI / 180; }
  return a;
}
function startGrave(kind, cards, done, shown) {
  const view = boardWindow(root(), window), c = { view, api: null, raf: 0, t0: null, canvases: [], bare: null };
  const win = {
    fx3dCard: faceOf, fx3dCardFull: code => cardImg(CARD_POOL[code], undefined, undefined, true), fx3dBack: () => backImg(),
    fx3dView: () => view.view(), fx3dHide: (u, back) => view.hide(u, back),
    fx3dOverlay: canvas => { root().appendChild(canvas); shown?.(); }, // 盤の見た目はさわらず、札の面を一番上に重ねるだけ
  };
  c.api = graveMod.build({ host: win, kind, cards });
  const tick = now => {
    c.raf = requestAnimationFrame(tick);
    if (c.t0 === null) c.t0 = now;
    const t = now - c.t0;
    c.api.draw(t);
    if (t >= c.api.end + 80) { cancelAnimationFrame(c.raf); done(); }
  };
  c.raf = requestAnimationFrame(tick);
  return c;
}
/* 終わり：盤の見た目を戻し、札を墓地（除外はゲームから除外）の束へ移した盤にする */
function graveDone(kind, seat, cards) {
  stopCast(); unwind();
  const state = window.__duel.state, p = state.players[seat], to = kind === 'banish' ? 'banished' : 'gy';
  for (const c of cards) {
    for (const list of [p.mzone, p.szone]) { const i = list.indexOf(c.uid); if (i >= 0) list[i] = null; }
    p.deck = p.deck.filter(u => u !== c.uid); if (p.hand.includes(c.uid)) { p.hand = p.hand.filter(u => u !== c.uid); p.hand.forEach((u, i) => { state.cards[u].index = i; }); } p[to].push(c.uid);
    Object.assign(state.cards[c.uid], { zone: to, index: p[to].length - 1, faceUp: true });
  }
  window.__duel.load(state);
  if (kind === 'discard') closeHand();
  say('');
  act.hidden = false; act.disabled = false; act.textContent = 'もう一度'; act.onclick = () => graveScene(kind);
}
{ const enter = button('墓地へ ▶', () => { reset(); bar.dataset.page = 'grave'; });
  enter.className = 'enter';
  const add = (label, onclick) => { const b = button(label, onclick); b.classList.add('gv'); return b; };
  add('◀', () => { reset(); delete bar.dataset.page; }).setAttribute('aria-label', '戻る');
  const sides = ['自分', '相手'].map((label, i) => add(label, () => { side = i; sides.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i))); reset(); }));
  sides[0].setAttribute('aria-pressed', 'true'); sides[1].setAttribute('aria-pressed', 'false');
  for (const [kind, label] of GRAVE) add(label, () => setTimeout(() => graveScene(kind), 80));
}

/* ---------- 普通の召喚の共通の演出（lab-summon45.js）の見本：4場面を、自分側・相手側で ---------- */
const SUMMON = [['normal', '①通常召喚'], ['advance', '②アドバンス'], ['set', '③セット'], ['flip', '④反転召喚'], ['high', '⑤レベル5以上'], ['highgy', '⑥レベル5以上（墓地から）'], ['dfiend', '①闇・悪魔族'], ['dmage', '②闇・魔法使い族'], ['lmech', '③光・機械族'], ['dwar', '④闇・戦士族'], ['ddragon', '⑤闇・ドラゴン族'], ['ewar', '⑥地・戦士族'], ['ldragon', '⑦光・ドラゴン族'], ['edino', '⑧地・恐竜族'], ['dmech', '⑨闇・機械族'], ['lwar', '⑩光・戦士族'], ['lmage', '⑪光・魔法使い族'], ['lthunder', '⑫光・雷族'], ['ebug', '⑬地・昆虫族'], ['bwar', '⑭地・獣戦士族'], ['beast', '⑮地・獣族'], ['erock', '⑯地・岩石族']];
const LV5 = { dfiend: { code: '7516', name: '闇・悪魔族' }, dmage: { code: '4041', name: '闇・魔法使い族' }, lmech: { code: '6484', name: '光・機械族' }, dwar: { code: '6757', name: '闇・戦士族' }, ddragon: { code: '7557', name: '闇・ドラゴン族' }, ewar: { code: '4983', name: '地・戦士族' }, ldragon: { code: '4007', name: '光・ドラゴン族' }, edino: { code: '6777', name: '地・恐竜族' }, dmech: { code: '4758', name: '闇・機械族' }, lwar: { code: '5559', name: '光・戦士族' }, lmage: { code: '6170', name: '光・魔法使い族' }, lthunder: { code: '6176', name: '光・雷族' }, ebug: { code: '6122', name: '地・昆虫族' }, bwar: { code: '7346', name: '地・獣戦士族' }, beast: { code: '6124', name: '地・獣族' }, erock: { code: '5422', name: '地・岩石族' } };
let sumSide = 0, lvEntry = 'advance'; // レベル5以上の入り方（見本の切りかえ）
const ENTRY = { normal: '通常', advance: 'アドバンス', flip: '反転' };
/* 盤の窓口。召喚の部品を、今の盤で1回流す */
function startSummon(kind, cards, done, shown) {
  const view = boardWindow(root(), window), c = { view, api: null, raf: 0, t0: null, canvases: [], bare: null };
  const win = { fx3dCard: faceOf, fx3dBack: () => backImg(), fx3dRoot: () => root(), fx3dView: () => view.view(), fx3dHide: (u, back) => view.hide(u, back), fx3dOverlay: canvas => { root().appendChild(canvas); shown?.(); } };
  c.api = summonMod.build({ host: win, kind, cards });
  const tick = now => {
    c.raf = requestAnimationFrame(tick);
    if (c.t0 === null) c.t0 = now;
    const t = now - c.t0;
    c.api.draw(t);
    if (t >= c.api.end + 60) { cancelAnimationFrame(c.raf); done(); }
  };
  c.raf = requestAnimationFrame(tick);
  return c;
}
async function summonScene(kind) {
  reset(); busy = true; closeHand();
  const my = run, seat = sumSide, state = window.__duel.state, P = state.players[seat];
  const lv5 = LV5[kind]; // レベル5以上：普通の召喚の着地は流さず、属性×種族の演出が札を受け取る（着地は1回）
  const entry = lv5 ? lvEntry : kind, flip = entry === 'flip';
  const code = lv5 ? lv5.code : kind === 'advance' || kind.startsWith('high') ? '4041' : seat ? '5649' : '7094';
  const uid = flip ? P.mzone[1] : P.hand.at(-1), index = entry === 'advance' || flip ? 1 : 2, released = entry === 'advance' ? P.mzone[1] : null;
  state.cards[uid].code = code;
  if (flip) Object.assign(state.cards[uid], { faceUp: false, position: 'def' });
  window.__duel.load(state);
  say(`${seat ? '相手' : '自分'}の${lv5?.label || SUMMON.find(g => g[0] === kind)[1]}${lv5 ? `（${ENTRY[entry]}）` : ''}`);
  try {
    const card = { uid, code: seat && kind === 'set' ? null : code, seat, zone: `${seat}:mz:${index}`, atk: CARD_POOL[code].atk, def: CARD_POOL[code].def };
    let picked = null;
    if (kind === 'highgy') card.from = 'grave'; else if (kind === 'high') card.from = 'hand'; // レベル5以上の共通の動き（12-16 CODE）：墓地からは置き場の真上に現れる
    if (!flip && kind !== 'highgy') { // 手札の札が出発点
      if (!seat) { openHand(); await sleep(520); if (my !== run) return; }
      picked = root().querySelector(`#hand${seat} [data-uid="${uid}"]`);
      if (picked && !seat) { picked.classList.add('lab-pick'); await sleep(450); if (my !== run) return; }
      const el = picked || root().querySelector(`#hand${seat}`), r = el.getBoundingClientRect(), w = Math.min(el.offsetWidth || r.width, seat ? 40 : 200);
      card.rect = { left: r.left + (r.width - w) / 2, top: r.top + (r.height - w * 86 / 59) / 2, width: w, height: w * 86 / 59 };
      card.angle = tiltOf(el);
    }
    await sleep(60);
    if (my !== run) return;
    const gone = () => { if (picked) { picked.classList.remove('lab-pick'); picked.style.visibility = 'hidden'; } };
    const summon = () => {
      if (lv5) { bar.classList.remove('playing'); void bar.offsetWidth; bar.classList.add('playing'); return tribeScene(kind, card, my, entry, index, gone); } // 流れる間はボタンを薄くする（相手側の召喚が隠れないように）
      cast = startSummon(kind === 'highgy' ? 'high' : kind, [card], () => { if (my === run) summonDone(kind, seat, uid, index, null, kind); }, gone);
    };
    if (entry !== 'advance') return summon();
    // 先にリリースの演出。終わりぎわに、続けて召喚
    const rc = state.cards[released];
    const rel = startGrave('release', [{ uid: released, code: rc.code, type: 'monster', seat, zone: `${seat}:mz:1` }], () => { rel.api.dispose(); }, null);
    await sleep(1100);
    if (my !== run) return;
    P.mzone[1] = null; P.gy.push(released); Object.assign(rc, { zone: 'gy', index: P.gy.length - 1, faceUp: true });
    summon();
  } catch (e) { fail(e); }
}
/* 終わり：札を置き場に置いた盤にする */
function summonDone(kind, seat, uid, index, next, again = kind) {
  stopCast(); unwind();
  const state = window.__duel.state, P = state.players[seat];
  if (kind !== 'flip') { P.hand = P.hand.filter(u => u !== uid); P.hand.forEach((u, i) => { state.cards[u].index = i; }); P.mzone[index] = uid; }
  Object.assign(state.cards[uid], { zone: 'mzone', index, controller: seat, faceUp: kind !== 'set', position: kind === 'set' ? 'def' : 'atk', enteredTurn: state.turn, summonedTurn: state.turn });
  window.__duel.load(state);
  if (kind !== 'flip') closeHand();
  say('');
  act.hidden = false; act.disabled = false; act.textContent = 'もう一度'; act.onclick = () => summonScene(again);
  next?.();
}
/* レベル5以上の演出：卓が45度に起きるのと同時に、札が出どころから動き出す。終わったら札を置き場に置いて、ふだんの角度へ */
async function tribeScene(kind, card, my, entry, index, gone) {
  say(`${card.seat ? '相手' : '自分'}の${LV5[kind].name}（${ENTRY[entry]}）`);
  try {
    if (my !== run) return;
    if (!LV5[kind].race) tilt?.tiltTo(boardEl(), true); // 種族別は26度のまま（置き場の周りだけの演出）。待たない：傾き終わりの形はすぐ決まるので、そのまま置き場を測って流し始める
    const view = boardWindow(root(), window), c = { view, api: null, raf: 0, t0: null, canvases: [], bare: null };
    const win = { fx3dCard: faceOf, fx3dBack: () => backImg(), fx3dRoot: () => root(), fx3dView: () => view.view(), fx3dHide: (u, back) => view.hide(u, back), fx3dLook: (l, x, y) => view.look(l, x, y), fx3dOverlay: canvas => { root().appendChild(canvas); gone(); } };
    c.api = LV5[kind].race ? raceMod.build({ host: win, race: LV5[kind].race, attr: LV5[kind].attr, entry, cards: [card] }) : tribeMod.build({ host: win, kind, entry, cards: [card] });
    cast = c;
    const tick = async now => {
      c.raf = requestAnimationFrame(tick);
      if (c.t0 === null) c.t0 = now;
      const t = now - c.t0;
      c.api.draw(t);
      if (t >= c.api.end + 60) { cancelAnimationFrame(c.raf); if (my !== run) return; stopCast(); unwind(); summonDone(entry === 'flip' ? 'flip' : 'advance', card.seat, card.uid, index, null, kind); await tilt?.tiltTo(boardEl(), false); }
    };
    c.raf = requestAnimationFrame(tick);
  } catch (e) { fail(e); }
}
{ const enter = button('召喚 ▶', () => { reset(); bar.dataset.page = 'summon'; });
  enter.className = 'enter';
  const add = (label, onclick) => { const b = button(label, onclick); b.classList.add('sm'); return b; };
  add('◀ 戻る', () => { reset(); delete bar.dataset.page; });
  const sides = ['自分', '相手'].map((label, i) => add(label, () => { sumSide = i; sides.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i))); reset(); }));
  sides[0].setAttribute('aria-pressed', 'true'); sides[1].setAttribute('aria-pressed', 'false');
  for (const [kind, label] of SUMMON.filter(g => !LV5[g[0]])) add(label, () => setTimeout(() => summonScene(kind), 80));
}
/* レベル5以上の演出は、別のページ（組み合わせが増えても、LPや手札にボタンがかからないように） */
{ const enter = button('レベル5以上 ▶', () => { reset(); bar.dataset.page = 'lv5'; });
  enter.className = 'enter'; enter.remove(); // 先輩 12-16「属性種族ごとのやつ消して」：入口だけ消す（作った物は残す）
  const add = (label, onclick) => { const b = button(label, onclick); b.classList.add('lv'); return b; };
  add('◀ 戻る', () => { reset(); delete bar.dataset.page; });
  const sides = ['自分', '相手'].map((label, i) => add(label, () => { sumSide = i; sides.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i))); reset(); }));
  sides[0].setAttribute('aria-pressed', 'true'); sides[1].setAttribute('aria-pressed', 'false');
  for (const [kind, label] of SUMMON.filter(g => LV5[g[0]])) add(label, () => setTimeout(() => summonScene(kind), 80));
  const way = add(ENTRY[lvEntry], () => { const keys = Object.keys(ENTRY); lvEntry = keys[(keys.indexOf(lvEntry) + 1) % keys.length]; way.textContent = ENTRY[lvEntry]; way.setAttribute('aria-label', `入り方：${ENTRY[lvEntry]}召喚`); reset(); });
  way.setAttribute('aria-label', `入り方：${ENTRY[lvEntry]}召喚`); way.style.borderStyle = 'dashed'; // 入り方の切りかえ
}

/* 種族ごとの演出（lab-race45.js）：種族と属性を選ぶと流れる。属性は色だけが変わる */
{ const enter = button('種族別 ▶', () => { reset(); bar.dataset.page = 'race'; });
  enter.className = 'enter'; enter.remove(); // 先輩 12-16「属性種族ごとのやつ消して」：入口だけ消す（作った物は残す）
  const add = (label, onclick) => { const b = button(label, onclick); b.classList.add('rc'); return b; };
  add('◀ 戻る', () => { reset(); delete bar.dataset.page; });
  const side = add('自分', () => { sumSide = sumSide ? 0 : 1; side.textContent = sumSide ? '相手' : '自分'; side.setAttribute('aria-label', `出す側：${side.textContent}`); reset(); });
  side.style.borderStyle = 'dashed'; side.setAttribute('aria-label', '出す側：自分');
  const pick = (name, list) => { const s = document.createElement('select'); s.className = 'rc'; s.setAttribute('aria-label', name); for (const [value, label] of list) { const o = document.createElement('option'); o.value = value; o.textContent = label; s.appendChild(o); } bar.appendChild(s); return s; };
  const race = pick('種族', Object.entries(raceMod.RACE).map(([k, v]) => [k, v.label]));
  const attr = pick('属性', Object.keys(raceMod.ATTR).map(k => [k, `${k}属性`]));
  /* 見本の札：その属性の札があれば使う（水・炎・風は戦士族のレベル5以上が無いので、地の札を借りる） */
  const SAMPLE = { warrior: { '闇': '6757', '光': '6454', '地': '4983' }, mage: { '闇': '4041', '光': '6170', '地': '4041' }, fiend: { '闇': '7516', '地': '7516' } };
  const play = () => { LV5.race = { race: race.value, attr: attr.value, code: SAMPLE[race.value][attr.value] || SAMPLE[race.value]['地'], name: `${raceMod.RACE[race.value].label}・${attr.value}`, label: `${raceMod.RACE[race.value].label}（${attr.value}）` }; setTimeout(() => summonScene('race'), 80); };
  race.onchange = play; attr.onchange = play;
  const way = add(ENTRY[lvEntry], () => { const keys = Object.keys(ENTRY); lvEntry = keys[(keys.indexOf(lvEntry) + 1) % keys.length]; way.textContent = ENTRY[lvEntry]; way.setAttribute('aria-label', `入り方：${ENTRY[lvEntry]}召喚`); reset(); });
  way.style.borderStyle = 'dashed'; way.setAttribute('aria-label', `入り方：${ENTRY[lvEntry]}召喚`);
  add('流す', play);
}

/* 効果発動の光（lab-activate-glow.js・全部の札に共通）：札は動かさず、そのまわりだけを立体の光で縁どる。魔法＝緑・罠＝赤紫・モンスター効果＝橙 */
{ const enter = button('発動の光 ▶', () => { reset(); bar.dataset.page = 'glow'; });
  enter.className = 'enter';
  const add = (label, onclick) => { const b = button(label, onclick); b.classList.add('gl'); return b; };
  add('◀ 戻る', () => { reset(); delete bar.dataset.page; });
  const PLACE = { field: '場', hand: '手札', grave: '墓地' }; let place = 'field', gSide = 0;
  const CODE = { spell: CARDS[0].code, trap: '4887', monster: '4041' };
  let glowC = null;                                      // いま光っているもの（「処理へ」で api.stop() を呼ぶ）
  let glowKey = null, glowRz = 0;   // 大きさが変わったら、見本は札の四角を測り直してやり直す
  addEventListener('resize', () => { if (!glowC || bar.dataset.page !== 'glow' || !glowKey) return; clearTimeout(glowRz); glowRz = setTimeout(() => glowScene(glowKey), 900); });
  const glowScene = async kind => {
    glowKey = kind;
    reset(); busy = true; if (place === 'hand') openHand(); else closeHand();
    const my = run, seat = gSide, zone = place === 'grave' ? `${seat}:gy` : place === 'hand' ? `${seat}:mz:2` : kind === 'monster' ? `${seat}:mz:${seat ? 3 : 1}` : `${seat}:st:2`;
    if (place === 'field' && kind !== 'monster') putCard(zone, CODE[kind]);
    say(`${seat ? '相手' : '自分'}の${glowMod.KIND[kind].label}（${PLACE[place]}）`);
    try {
      await sleep(place === 'hand' ? 300 : 200);
      if (place === 'hand') { let last = ''; for (let i = 0; i < 40; i++) {   // 手札が扇に広がって止まるまで待つ（閉じている間は札が重なっていて、位置が測れない）
        const els = [...root().querySelectorAll(`#hand${seat} [data-uid]`)].filter(x => x.offsetWidth), a = els[0]?.getBoundingClientRect(), b = els[2]?.getBoundingClientRect(), k = b ? JSON.stringify(b) : '';
        if (k && k === last && Math.abs(a.left - b.left) > 20) break; last = k; await sleep(80); } }
      if (my !== run) return;
      const el = place === 'hand' ? [...root().querySelectorAll(`#hand${seat} [data-uid]`)].filter(x => x.offsetWidth)[2] : null;   // 手札の札：傾いた札の四角の外枠ではなく、札そのものの大きさ（傾ける前の幅・高さ）と中心で渡す
      const view = boardWindow(root(), window), c = { view, api: null, raf: 0, t0: null, canvases: [], bare: null };
      const win = { fx3dCard: faceOf, fx3dBack: () => backImg(), fx3dRoot: () => root(), fx3dView: () => view.view(), fx3dHide: () => {}, fx3dLook: () => {}, fx3dOverlay: canvas => { if (place === 'hand') { canvas.style.zIndex = '9999'; document.body.appendChild(canvas); } else root().appendChild(canvas); } };
      const fe = place === 'field' && kind !== 'monster' ? root().querySelector(`#board [data-zone="${zone}"] canvas`) : null, ze = fe ? fe.parentElement : null, zv = view.view().zones[zone];   // 見本で置いた札（本物の対戦では view.cards の四角が使われる）。置き場の四角（傾きを外して測ったもの）を、札と置き場の大きさの比で小さくする
      const fieldRect = fe && zv && ze.offsetWidth ? (() => { const w0 = zv.width * fe.offsetWidth / ze.offsetWidth, h0 = zv.height * fe.offsetHeight / ze.offsetHeight, cx = zv.left + zv.width / 2, cy = zv.top + zv.height / 2; return { left: cx - w0 / 2, top: cy - h0 / 2, width: w0, height: h0, right: cx + w0 / 2, bottom: cy + h0 / 2 }; })() : null;
      // 手札・墓地は部品へ「zone:'hand'＋uid」「zone:'grave'」だけを渡す（傾きと大きさは部品が測る）
      const card = place === 'hand' ? { uid: el.dataset.uid, code: CODE[kind], seat, zone: 'hand' } : place === 'grave' ? { uid: 0, code: CODE[kind], seat, zone: 'grave' } : { uid: 0, code: CODE[kind], seat, zone, fieldRect };
      c.api = glowMod.build({ host: win, kind, cards: [card] });
      cast = c; glowC = c;
      const tick = now => {
        c.raf = requestAnimationFrame(tick);
        if (c.t0 === null) c.t0 = now;
        const t = now - c.t0;
        c.api.draw(t);
        if (t >= c.api.end + 60) { cancelAnimationFrame(c.raf); if (my !== run) return; stopCast(); unwind(); busy = false; act.hidden = false; act.disabled = false; act.textContent = 'もう一度'; act.onclick = () => glowScene(kind); }
      };
      c.raf = requestAnimationFrame(tick);
    } catch (e) { fail(e); }
  };
  for (const [kind, label] of [['spell', '魔法'], ['trap', '罠'], ['monster', 'モンスター効果']]) add(label, () => setTimeout(() => glowScene(kind), 80));
  add('処理へ', () => { if (glowC?.api?.stop) glowC.api.stop(); });   // チェーンの窓が閉じて処理が始まる時の見本：光がすっと消える
  const where = add('場', () => { const keys = Object.keys(PLACE); place = keys[(keys.indexOf(place) + 1) % keys.length]; where.textContent = PLACE[place]; where.setAttribute('aria-label', `光る札の場所：${PLACE[place]}`); reset(); });
  where.style.borderStyle = 'dashed'; where.setAttribute('aria-label', '光る札の場所：場');
  const side = add('自分', () => { gSide = gSide ? 0 : 1; side.textContent = gSide ? '相手' : '自分'; reset(); });
  side.style.borderStyle = 'dashed';
}

/* つながりの光（lab-link-glow.js）：付けた札とモンスターを、光の線と同じ色の縁どりで結ぶ。装備・ユニオン・対象をとる罠。押す＝線がもう一度走る／外す＝消える */
{ const enter = button('つながり ▶', () => { reset(); bar.dataset.page = 'link'; });
  enter.className = 'enter';
  const add = (label, onclick) => { const b = button(label, onclick); b.classList.add('lk'); return b; };
  add('◀ 戻る', () => { reset(); delete bar.dataset.page; });
  let linkC = null;
  const SPEC = {
    equip: { label: '装備魔法（バフ・自分のモンスターへ）', put: [['0:st:1', CARDS[0].code]], pairs: [['0:st:1', '0:mz:1', 1]] },
    weak: { label: '弱くする装備（デバフ・自分のモンスターへ）', put: [['0:st:1', CARDS[0].code]], pairs: [['0:st:1', '0:mz:1', 0]] },
    union: { label: 'ユニオン（バフ・自分のモンスターへ）', put: [], pairs: [['0:mz:3', '0:mz:1', 1]] },
    trap: { label: '対象をとる罠（デバフ・相手のモンスターへ・卓を横切る）', put: [['0:st:3', '4887']], pairs: [['0:st:3', '1:mz:3', 0]] },
    three: { label: '3組いっしょ', put: [['0:st:1', CARDS[0].code], ['0:st:3', '4887']], pairs: [['0:st:1', '0:mz:1', 1], ['0:mz:3', '1:mz:1', 0], ['0:st:3', '1:mz:3', 0]] },
  };
  const linkScene = async key => {
    const spec = SPEC[key]; lastKey = key; reset(); busy = true; closeHand(); say(spec.label);
    const my = run;
    try {
      for (const [zone, code] of spec.put) putCard(zone, code);
      await sleep(250);
      if (my !== run) return;
      const view = boardWindow(root(), window), c = { view, api: null, raf: 0, t0: null, canvases: [], bare: null };
      const win = { fx3dCard: faceOf, fx3dBack: () => backImg(), fx3dRoot: () => root(), fx3dView: () => view.view(), fx3dHide: () => {}, fx3dLook: () => {}, fx3dOverlay: canvas => root().appendChild(canvas) };
      const rectOf = zone => {   // 見本で置いた札（本物の対戦では札の四角が渡される）：置き場の四角を、札と置き場の大きさの比で小さくする
        const fe = root().querySelector(`#board [data-zone="${zone}"] canvas`), ze = fe?.parentElement, zv = view.view().zones[zone];
        if (!fe || !zv || !ze.offsetWidth) return undefined;
        const w0 = zv.width * fe.offsetWidth / ze.offsetWidth, h0 = zv.height * fe.offsetHeight / ze.offsetHeight, cx = zv.left + zv.width / 2, cy = zv.top + zv.height / 2;
        return { left: cx - w0 / 2, top: cy - h0 / 2, width: w0, height: h0, right: cx + w0 / 2, bottom: cy + h0 / 2 };
      };
      const pairs = spec.pairs.map(([a, b, bf]) => ({ buff: bf !== 0, from: { zone: a, seat: +a[0], uid: -1, rect: rectOf(a) }, to: { zone: b, seat: +b[0], uid: -1, rect: rectOf(b) } }));
      c.api = linkMod.build({ host: win, pairs });
      cast = c; linkC = c;
      const tick = now => {
        c.raf = requestAnimationFrame(tick);
        if (c.t0 === null) c.t0 = now;
        const t = now - c.t0;
        c.api.draw(t);
        if (t >= c.api.end + 60) { cancelAnimationFrame(c.raf); if (my !== run) return; stopCast(); unwind(); busy = false; act.hidden = false; act.disabled = false; act.textContent = 'もう一度'; act.onclick = () => linkScene(key); }
      };
      c.raf = requestAnimationFrame(tick);
    } catch (e) { fail(e); }
  };
  // 画面の大きさ・向きが変わったら、卓の位置が変わるので、つながりの光は測り直して始めからやり直す（対戦につなぐ時も同じ：サイズが変わったら作り直す）
  let lastKey = null, rzT = 0; const linkSize = () => innerWidth + 'x' + innerHeight;
  addEventListener('resize', () => { if (!linkC || bar.dataset.page !== 'link' || !lastKey) return; clearTimeout(rzT); rzT = setTimeout(() => linkScene(lastKey), 900); });
  for (const [key, label] of [['equip', '装備(バフ)'], ['weak', '弱装備(デバフ)'], ['union', 'ユニオン'], ['trap', '罠(デバフ)'], ['three', '3組まぜ']]) add(label, () => setTimeout(() => linkScene(key), 80));
  add('押す', () => { linkC?.api?.pulse?.(); });
  add('外す', () => { linkC?.api?.stop?.(); });
}

/* チェーンの演出（lab-chain45.js）：チェーンに乗った札の周りを金属の鎖が回り、札の角に立体のチェーン番号が浮かぶ。積む＝次の札に鎖と番号／処理＝大きい番号から鎖がほどけて番号が消える */
{ const enter = button('チェーン ▶', () => { reset(); bar.dataset.page = 'chain'; });
  enter.className = 'enter';
  const add = (label, onclick) => { const b = button(label, onclick); b.classList.add('cn'); return b; };
  add('◀ 戻る', () => { reset(); delete bar.dataset.page; });
  let chainC = null, lastKey = null, rzT = 0, stack = [];
  const SPEC = {
    one: { label: 'チェーン1つ（自分の罠）', put: [['0:st:3', '4887']], chain: [['0:st:3', 1]], auto: false },
    two: { label: 'チェーン2つ（自分の罠→相手のモンスター効果）', put: [['0:st:3', '4887']], chain: [['0:st:3', 1], ['1:mz:1', 2]], auto: false },
    three: { label: 'チェーン3つ（自分・相手まぜ）', put: [['0:st:1', CARDS[0].code], ['0:st:3', '4887']], chain: [['0:st:3', 1], ['1:mz:3', 2], ['0:st:1', 3]], auto: false },
    order: { label: '3つ積んで、大きい番号から順に処理', put: [['0:st:1', CARDS[0].code], ['0:st:3', '4887']], chain: [['0:st:3', 1], ['1:mz:3', 2], ['0:st:1', 3]], auto: true },
  };
  const chainScene = async key => {
    const spec = SPEC[key]; lastKey = key; reset(); busy = true; closeHand(); say(spec.label); stack = [];
    const my = run;
    try {
      for (const [zone, code] of spec.put) putCard(zone, code);
      await sleep(250);
      if (my !== run) return;
      const view = boardWindow(root(), window), c = { view, api: null, raf: 0, t0: null, canvases: [], bare: null };
      const win = { fx3dCard: faceOf, fx3dBack: () => backImg(), fx3dRoot: () => root(), fx3dView: () => view.view(), fx3dHide: () => {}, fx3dLook: () => {}, fx3dOverlay: canvas => root().appendChild(canvas) };
      const rectOf = zone => {
        const fe = root().querySelector(`#board [data-zone="${zone}"] canvas`), ze = fe?.parentElement, zv = view.view().zones[zone];
        if (!fe || !zv || !ze.offsetWidth) return undefined;
        const w0 = zv.width * fe.offsetWidth / ze.offsetWidth, h0 = zv.height * fe.offsetHeight / ze.offsetHeight, cx = zv.left + zv.width / 2, cy = zv.top + zv.height / 2;
        return { left: cx - w0 / 2, top: cy - h0 / 2, width: w0, height: h0, right: cx + w0 / 2, bottom: cy + h0 / 2 };
      };
      const mkLink = ([zone, n]) => ({ uid: n, zone, seat: +zone[0], n, rect: rectOf(zone) });
      c.api = chainMod.build({ host: win, links: [] });
      cast = c; chainC = c;
      const push = (n) => { const l = mkLink(spec.chain[n]); stack.push(l.uid); c.api.add(l); };
      spec.chain.forEach((_, n) => setTimeout(() => { if (my === run && chainC === c) push(n); }, 300 + n * 1100));
      if (spec.auto) { const t0 = 300 + spec.chain.length * 1100 + 1200; [0, 1, 2].forEach(k => setTimeout(() => { if (my === run && chainC === c) c.api.resolve(stack.pop()); }, t0 + k * 900)); setTimeout(() => { if (my === run && chainC === c) c.api.stop(); }, t0 + 3 * 900 + 600); }
      const tick = now => {
        c.raf = requestAnimationFrame(tick);
        if (c.t0 === null) c.t0 = now;
        const t = now - c.t0;
        c.api.draw(t);
        if (t >= c.api.end + 60) { cancelAnimationFrame(c.raf); if (my !== run) return; stopCast(); unwind(); busy = false; act.hidden = false; act.disabled = false; act.textContent = 'もう一度'; act.onclick = () => chainScene(key); }
      };
      c.raf = requestAnimationFrame(tick);
    } catch (e) { fail(e); }
  };
  // 画面の大きさ・向きが変わったら、卓の位置が変わるので、始めからやり直す（対戦につなぐ時も同じ：サイズが変わったら作り直す）
  addEventListener('resize', () => { if (!chainC || bar.dataset.page !== 'chain' || !lastKey) return; clearTimeout(rzT); rzT = setTimeout(() => chainScene(lastKey), 900); });
  for (const [key, label] of [['one', '1つ'], ['two', '2つ'], ['three', '3つ'], ['order', '順に処理']]) add(label, () => setTimeout(() => chainScene(key), 80));
  add('処理', () => { if (chainC?.api && stack.length) chainC.api.resolve(stack.pop()); });
  add('外す', () => { chainC?.api?.stop?.(); });
}

/* 電子パネルのプレイマット（lab-panelmat.js・12-17 先輩の注文のデモ。対戦にはまだつなぎません）：小さい四角いパネルを敷き詰め、その上に曲線の枠が少し浮く。
   矢印＝元の置き場から相手へ、枠とカードの下のパネルが順に光って形になる（効果の対象＝青い細い矢印／攻撃＝赤い太い矢印）。相手の側は青・自分の側はオレンジ。番の側が明るく、相手の番は暗い */
{ const enter = button('電子パネル ▶', () => { reset(); bar.dataset.page = 'panel'; panelM = panelMod.mountPanelMat({ root: root() }); panelM?.setTurn(turnMine); say('電子パネルのマット'); });
  enter.className = 'enter';
  const add = (label, onclick) => { const b = button(label, onclick); b.classList.add('pn'); return b; };
  add('◀ 戻る', () => { reset(); delete bar.dataset.page; });
  let turnMine = true;
  const turn = add('自分の番', () => { turnMine = !turnMine; turn.textContent = turnMine ? '自分の番' : '相手の番'; turn.setAttribute('aria-label', `番：${turn.textContent}`); panelM?.setTurn(turnMine); });
  turn.style.borderStyle = 'dashed'; turn.setAttribute('aria-label', '番：自分の番');
  add('枠が光る', () => { panelM?.clear(); for (const k of ['0:mz:2', '1:mz:2', '0:st:1']) panelM?.glow(k, true); });
  add('効果の対象', () => { panelM?.clear(); panelM?.arrow({ from: '0:st:3', to: '1:mz:1', kind: 'target' }); });
  add('攻撃', () => { panelM?.clear(); panelM?.arrow({ from: '0:mz:3', to: '1:mz:2', kind: 'attack' }); });
  add('消す', () => { panelM?.clear(); });
  const cmp = add('見比べ', () => { open('./lab-panelmat.html?v=20270173000000', '_blank'); });
  cmp.setAttribute('aria-label', '青と赤の矢印 × 明るい・暗いの4つの見比べ（別のページ）');
}

/* 先に発動の演出の描く部品を作っておく（発動の瞬間に固まらないように） */
window.__duel.load(board());
try { for (const trap of [false, true]) { const a = castMod.build({ host: null, chain: chainOpt(), trap }); a.draw(0); a.dispose(); } for (const [kind] of SUMMON.filter(g => !LV5[g[0]] && g[0] !== 'highgy')) { const a = summonMod.build({ host: null, kind }); a.draw(0); a.dispose(); } for (const [kind] of GRAVE) { const a = graveMod.build({ host: null, kind }); a.draw(0); a.dispose(); } for (const kind of Object.keys(LV5)) { const a = tribeMod.build({ host: null, kind }); a.draw(0); a.dispose(); } for (const r of Object.keys(raceMod.RACE)) { const a = raceMod.build({ host: null, race: r, attr: '闇' }); a.draw(0); a.dispose(); } } catch (e) { console.warn('描く準備に失敗', e); }
wait.hidden = true; wait.classList.remove('cover'); // この後の知らせ（表示できない時）は下の一行に出す
setTimeout(() => { if (!run) scene('trap', true); }, 300); // 開いた時は、自分の罠を1回流す（先にボタンを押していたら流さない）
