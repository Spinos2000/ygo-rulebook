import { mountDuel } from './embed.js';
import { CARD_POOL } from './data/cardpool.js';
import { createGame, legalActions } from './engine/game.js';
import { answerCandidates } from './ai/cpu.js';
import { cardImg, backImg } from './fx.js';

if (window.__demo3dUrl) history.replaceState(history.state, '', window.__demo3dUrl); // 卓の部品を読み終えたので、ページの呼び名を戻す（demo3d.html）

/* 一覧。file は lab-<名前>.html（?board=1 で卓の上に重ねる）。
 * use があるものは、卓の手札をタップして本物の操作で使う → 2Dの代わりに3Dを重ねる。
 * use = { card: カード番号, on: 'sig'（効果の専用演出の時） | 'pick'（山札などから選んだ後の演出の時）, key: 演出の種類 } */
const STAMP = Date.now();
const pref = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
const setPref = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* 保存できない環境 */ } };
let FXMODE = pref('fx3d-mode', '3d'), QUALITY = pref('fx3d-quality', 'sp');
const USE = {
  'lab-bm': { card: '4041', on: 'appear', act: 'normalSummon', hand0: ['4041', '8993', '6161'], mons0: ['7094', '5649'] },
  'lab-skilled': { card: '5649', on: 'resolve', mons0: ['5649', '7094'], counters: { magic: 3 }, hand0: ['4041', '8993', '6161'] },
  'lab-cyclone': { card: '4909', on: 'sig', key: 'cyclone' },
  'lab-pit': { card: '5400', on: 'sig', key: 'pit', tp: 1, set0: ['5400'], hand1: ['5649'], opp: [a => a.type === 'normalSummon'] },
  'lab-call': { card: '4989', on: 'sig', key: 'call', set0: ['4989'], gy0: ['4041'], hint: '伏せた「リビングデッドの呼び声」を発動して、墓地のモンスターを選ぶ' },
  'lab-foolish': { card: '5236', on: 'pick', key: 'foolish', deck0: ['4041', '7094'] },
  'lab-witch': { card: '4580', on: 'resolve', key: 'witch', act: 'normalSummon', actCard: '5559', mons0: ['4580'], hand0: ['5559', '8993', '6161'], deck0: ['7094'], hint: '手札の上級モンスターを、ウィッチを生け贄にして召喚' },
  'lab-swords': { card: '4354', on: 'sig', key: 'swords' },
  'lab-fusion': { card: '4837', on: 'resolve', key: 'fusion', hand0: ['4837', '4041', '4983'], extra0: ['5628'] },
  'lab-torrent': { card: '5114', on: 'sig', key: 'torrent', tp: 1, set0: ['5114'], hand1: ['5649'], opp: [a => a.type === 'normalSummon'] },
  'lab-terra': { card: '5537', on: 'pick', key: 'terra', deck0: ['5533', '6759'] },
  'lab-dimmagic': { card: '5752', on: 'sig', key: 'dimmagic', hand0: ['5752', '4041', '8993'] },
  'lab-burial': { card: '4966', on: 'sig', key: 'burial', gy0: ['4041'] },
  /* 下の2枚は2Dの合図が無いので、発動がチェーンで解決した時に出す */
  'lab-chicken': { card: '11851', on: 'resolve', key: 'chicken' },
  'lab-dwdeal': { card: '7002', on: 'resolve', key: 'dwdeal' },
  'lab-judge': { card: '4861', on: 'sig', key: 'judgment', tp: 1, set0: ['4861'], gy1: ['4041'], opp: [(a, S) => a.type === 'activate' && S.cards[a.card].code === '4842'] },
  'lab-tomb': { card: '6759', on: 'sig', key: 'tomb' },
  'lab-hole': { card: '4342', on: 'sig', key: 'hole' },
  'lab-mirror': { card: '4887', on: 'sig', key: 'mirror', tp: 1, set0: ['4887'], opp: [a => a.type === 'nextPhase' && a.to === 'battle', a => /attack/i.test(a.type)] },
  'lab-three2': { card: '6161', on: 'pick', key: 'sarco' },
  'lab-reborn': { card: '4842', on: 'sig', key: 'revive', gy0: ['4041'] },
  'lab-prison': { card: '7400', on: 'sig', key: 'prison', tp: 1, set0: ['7400'], opp: [a => a.type === 'nextPhase' && a.to === 'battle', a => a.type === 'attack' && a.target != null] },
  'lab-pot': { card: '8993', on: 'sig', key: 'humble' },
  'lab-reinforce': { card: '5328', on: 'pick', key: 'reinforce', deck0: ['5503', '5503', '5719'] },
  'lab-controller': { card: '5505', on: 'sig', key: 'controller' },
  'lab-harpie': { card: '4678', on: 'sig', key: 'harpie' },
  /* 下の2枚は相手の番。opp は相手が自動で進める手順（opp: 1回ずつ、当てはまる手を探して打つ） */
  'lab-bribe': { card: '7349', on: 'sig', key: 'bribe', tp: 1, set0: ['7349'], gy1: ['4041'], opp: [(a, S) => a.type === 'activate' && S.cards[a.card].code === '4842'] },
  'lab-dust': { card: '12184', on: 'sig', key: 'dust', tp: 1, set0: ['12184'], opp: [a => a.type === 'nextPhase' && a.to === 'battle', a => /attack/i.test(a.type)] },
  'lab-erase': { card: '4821', on: 'sig', key: 'erase' },
  'lab-sever': { card: '7389', on: 'sig', key: 'sever' },
};
const FX = [
  ['封印の黄金櫃', 'lab-three2'], ['手札断殺', 'lab-sever'], ['手札抹殺', 'lab-erase'], ['次元幽閉', 'lab-prison'], ['死皇帝の陵墓', 'lab-tomb'], ['神の宣告', 'lab-judge'], ['サイクロン', 'lab-cyclone'], ['奈落の落とし穴', 'lab-pit'], ['リビングデッドの呼び声', 'lab-call'], ['おろかな埋葬', 'lab-foolish'], ['テラ・フォーミング', 'lab-terra'], ['ディメンション・マジック', 'lab-dimmagic'], ['早すぎた埋葬', 'lab-burial'], ['チキンレース', 'lab-chicken'], ['暗黒界の取引', 'lab-dwdeal'], ['黒き森のウィッチ', 'lab-witch'], ['ブラック・マジシャン', 'lab-bm'], ['熟練の黒魔術師', 'lab-skilled'], ['光の護封剣', 'lab-swords'], ['融合', 'lab-fusion'], ['激流葬', 'lab-torrent'], ['強欲で謙虚な壺', 'lab-pot'], ['魔宮の賄賂', 'lab-bribe'],
  ['増援', 'lab-reinforce'], ['砂塵のバリア', 'lab-dust'], ['ハーピィの羽根帚', 'lab-harpie'], ['聖なるバリア －ミラーフォース－', 'lab-mirror'], ['死者蘇生', 'lab-reborn'], ['ブラック・ホール', 'lab-hole'], ['エネミーコントローラー', 'lab-controller'],
];
const $ = id => document.getElementById(id), list = $('list');
const host = $('duel-host');
mountDuel(host, { demo: true });

/* 見本の盤面：お互いのモンスター・伏せカード・手札がある、ふつうの中盤 */
function board(cfg = {}) {
  const sc = { mons: { 0: ['4041', '7094'], 1: ['4041', '5649'] }, set: { 0: ['4887'], 1: ['5114', '4342'] }, hand: { 0: ['7389', '6161', '8993', '7349', '5328', '4821'], 1: ['4842', '5544', '4861'] } };
  if (cfg.hand0) sc.hand[0] = cfg.hand0;
  if (cfg.hand1) sc.hand[1] = cfg.hand1;
  if (cfg.mons0) sc.mons[0] = cfg.mons0;
  // 使うカードが手札に無ければ入れる。伏せて使う札（set0）は手札に入れない
  if (cfg.set0) { sc.set[0] = cfg.set0; sc.hand[0] = ['8993', '6161', '5328']; }
  else if (cfg.card && !cfg.mons0 && !cfg.hand0 && !sc.hand[0].includes(cfg.card)) sc.hand[0] = [cfg.card, ...sc.hand[0].slice(0, 4)];
  const gy1 = cfg.gy1 || [], gy0 = cfg.gy0 || [], deck0 = cfg.deck0 || [], tp = cfg.tp || 0;
  const need = p => [...sc.mons[p], ...sc.set[p], ...sc.hand[p], ...(p ? gy1 : [...deck0, ...gy0])];
  const s = createGame({ pool: CARD_POOL, decks: [0, 1].map(p => ({ main: [...Array(20).fill('7094'), ...need(p)], extra: p ? [] : (cfg.extra0 || []) })), seed: 7, firstPlayer: tp, shuffle: false });
  for (const p of [0, 1]) {
    const P = s.players[p];
    for (const u of P.hand) Object.assign(s.cards[u], { zone: 'deck', faceUp: false }); P.deck.push(...P.hand); P.hand = [];
    const take = code => { const u = P.deck.find(x => s.cards[x].code === code); P.deck = P.deck.filter(x => x !== u); return u; };
    sc.mons[p].forEach((code, i) => { const u = take(code); P.mzone[i + 1] = u; Object.assign(s.cards[u], { zone: 'mzone', index: i + 1, faceUp: true, position: 'atk', controller: p, enteredTurn: 1, summonedTurn: 1 }); });
    sc.set[p].forEach((code, i) => { const u = take(code); P.szone[i + 1] = u; Object.assign(s.cards[u], { zone: 'szone', index: i + 1, faceUp: false, position: null, controller: p, enteredTurn: 1 }); });
    sc.hand[p].forEach(code => { const u = take(code); P.hand.push(u); Object.assign(s.cards[u], { zone: 'hand', index: P.hand.length - 1, faceUp: false }); });
    (p ? gy1 : gy0).forEach(code => { const u = take(code); P.gy.push(u); Object.assign(s.cards[u], { zone: 'gy', index: P.gy.length - 1, faceUp: true }); });
    if (p === 0) deck0.forEach(code => { const u = take(code); P.deck.push(u); }); // 山札の上へ
    P.deck.forEach((u, i) => { s.cards[u].index = i; });
  }
  if (cfg.counters) s.cards[s.players[0].mzone[1]].counters = { ...cfg.counters };
  Object.assign(s, { turn: 3, turnPlayer: tp, phase: 'main1', window: { kind: 'open', respondDue: false }, chain: [], pending: null, battle: null });
  return s;
}
try { window.__duel.load(board()); } catch (e) { console.error(e); }

/** 演出のページが、卓の位置を知るための窓口（parent.fx3dBoard()） */
window.fx3dBoard = () => {
  const root = host.shadowRoot, rect = q => { const e = root.querySelector(q); return e ? e.getBoundingClientRect() : null; };
  const pile = k => rect(`[data-pile="${k}"]`);
  return { board: rect('#board'), hand0: rect('#hand0'), hand1: rect('#hand1'), deck0: pile('0:deck'), deck1: pile('1:deck'), gy0: pile('0:gy'), gy1: pile('1:gy'), extra0: pile('0:extra'), extra1: pile('1:extra'), banished0: pile('0:banished'), banished1: pile('1:banished') };
};
/** 演出のページが使う、本番と同じ札の絵（卓の演出と同じ描き方）。codes を省くと、見本の盤面の手札 */
window.fx3dCard = code => cardImg(CARD_POOL[code]);
window.fx3dBack = () => backImg();
window.fx3dHand = p => { const S = window.__duel.state; return S.players[p].hand.map(u => S.cards[u].code); };

let active = null, shown = 0, frame = null, timer = 0, guard = 0, using = null, current = 0, seen = 0, oppStep = 0, acted = false, appeared = false, last = null, since = 0;
function stop() {
  clearTimeout(timer); clearTimeout(guard);
  $('shield').hidden = true;
  const f = frame; frame = null; if (!f) return;
  if (f.close) { f.close(); return; } // 卓のページの中で描いている部品
  f.removeAttribute('id'); f.style.cssText = stageCss + ';opacity:0;transition:opacity .25s ease'; setTimeout(() => f.remove(), 270); // 急に消さない
}
const stageCss = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:50;background:transparent;color-scheme:normal';
function overlay(file) {
  stop();
  if (FXMODE === 'none') return; // 演出なし：卓の動きだけ
  if (FXMODE === '2d') { // 2D：作り直した札だけ。無い札は卓の動きだけ
    const two = ready2d.get(file); if (!two) return;
    frame = two.play({ host: window, root: host.shadowRoot, onDone: () => { timer = setTimeout(stop, 60); } });
    $('shield').hidden = false; guard = setTimeout(stop, 15000);
    return;
  }
  if (TABLE[file] && ready45.has(file)) {
    frame = table45.play(ready45.get(file), window, () => { timer = setTimeout(stop, 60); });
    $('shield').hidden = false; guard = setTimeout(stop, 20000);
    return;
  }
  if (PARTS.has(file) && ready3d.has(file)) {
    const { stage, mod } = ready3d.get(file);
    frame = stage.play(file, mod, window, () => { timer = setTimeout(stop, 60); });
    $('shield').hidden = false; guard = setTimeout(stop, 15000);
    return;
  }
  frame = document.createElement('iframe'); frame.id = 'stage'; frame.setAttribute('allowtransparency', 'true');
  frame.style.cssText = 'opacity:0;transition:opacity .18s ease';
  const f = frame; f.onload = () => setTimeout(() => { if (frame === f) f.style.opacity = '1'; }, 60); // 読み込み中の一瞬は見せない
  frame.src = `./${file}.html?board=1&q=${QUALITY}&v=${STAMP}`;
  $('shield').hidden = false;
  document.body.appendChild(frame);
  guard = setTimeout(stop, 15000); // 終わりの知らせが来ないページでも閉じる
}
/** カードを替える時は読み直す（前の札の動きが残ったまま次の盤面に入ると、卓がエラーになる） */
function go(file) { location.replace(`${location.pathname}?play=${file}`); }
/** カードを1枚、最初から自動で見せる */
function ready(file) {
  stop(); window.__duel.fxLogClear();
  current = Math.max(0, FX.findIndex(f => f[1] === file));
  host.shadowRoot.getElementById('fxMode').value = 'full';
  using = USE[file] ? { file, ...USE[file] } : null; seen = 0; active = null; picked = null;
  try { window.__duel.load(board(using || {})); } catch (e) { console.error(e); }
  // 3Dの部品を先に読んでおく（発動の瞬間に待たせない）
  if (using) for (const href of [...(PARTS.has(file) ? [] : [`./${file}.js`]), './lab-3d.js', './lab-common.js', 'https://cdnjs.cloudflare.com/ajax/libs/three.js/0.170.0/three.module.min.js']) { const l = document.createElement('link'); l.rel = 'modulepreload'; l.href = href; document.head.appendChild(l); }
  oppStep = 0; acted = false; appeared = false; last = null; since = performance.now(); chosen = null; targeted = null; attacker = null; fresh = [null, null];
  atStart = new Set(window.__duel.state.players.flatMap(P => P.mzone.filter(u => u != null)));
  hand0 = window.__duel.state.players.map(P => new Set(P.hand));
  { const S = window.__duel.state; field0 = []; setTimeout(() => { field0 = S.players.flatMap((P, p) => [...P.szone, ...P.mzone].filter(u => u != null).map(u => ({ uid: u, p, zone: S.cards[u].zone, code: S.cards[u].code, faceUp: S.cards[u].faceUp, rect: rectOfUid(u) }))).filter(f => f.rect); }, 600); }
  list.hidden = true; $('bar').hidden = false;
  if (using && FXMODE !== 'none') warm(using.file);
  setTimeout(() => { if (!acted) tray(false); }, 150); // 閉じた手札から始める
  closed = false;
  $('name').textContent = `${current + 1}/${FX.length} ${FX[current][0]}`;
}
for (const [name, file] of FX) { const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.onclick = () => go(file); list.querySelector('.row').appendChild(b); }
$('again').onclick = () => go(FX[current][1]);
$('next').onclick = () => go(FX[(current + 1) % FX.length][1]);
$('back').onclick = () => { stop(); using = null; $('bar').hidden = true; list.hidden = false; };
/* 演出中に画面を2回タップ（ダブルクリック）したら飛ばす */
let tap = 0, closed = false;
/* 終わって落ち着いたら、手札を閉じる */
let quiet = 0;
setInterval(() => {
  const S = window.__duel.state; if (!using || !S || closed || !acted) return;
  if (frame || S.pending || S.chain.length || host.shadowRoot.querySelector('.droot.fx-busy')) { quiet = 0; return; }
  if (++quiet > 8) { closed = true; tray(false); }
}, 200);
$('shield').addEventListener('pointerup', () => { const now = performance.now(); if (now - tap < 420) { tap = 0; stop(); } else tap = now; });
for (const [id, value, key] of [['mode', FXMODE, 'fx3d-mode'], ['quality', QUALITY, 'fx3d-quality']]) {
  const el = $(id); el.value = value;
  el.onchange = () => { setPref(key, el.value); if (id === 'mode') FXMODE = el.value; else QUALITY = el.value; if (using) go(using.file); };
}
/* 手札の開け閉め（スマホの手札トレイ。取っ手を押すのと同じ動き） */
function tray(open) {
  const root = host.shadowRoot.querySelector('.droot'), h = host.shadowRoot.getElementById('trayHandle');
  if (root && h && root.classList.contains('tray-closed') === open) h.click();
}
/* なめらかさの自動記録：3Dが出ている間のコマの間隔（ミリ秒）。画面には出さない。window.__perf で読む（?perf を付けると、終わるたびに console にも出す）
 * start＝出始めの0.6秒の中のいちばん長い間隔（読み込みの引っかかり）、avg・p95・worst＝その後。見えていないタブは間引かれるので数えない */
window.__perf = [];
{
  let prev = 0, cur = null;
  const tick = now => {
    const f = frame;
    if (f && document.visibilityState === 'visible') {
      if (!cur || cur.el !== f) cur = { el: f, file: using?.file, at: now, start: 0, peak: 0, peakAt: 0, list: [] };
      else if (prev) { const d = now - prev; if (d > cur.peak) { cur.peak = d; cur.peakAt = Math.round(now - cur.at); }
        if (now - cur.at < 600) cur.start = Math.max(cur.start, d); else cur.list.push(d); }
    } else if (cur) {
      const l = [...cur.list].sort((a, b) => a - b), round = v => Math.round(v * 10) / 10;
      if (l.length) { const r = { file: cur.file, frames: l.length, avg: round(l.reduce((a, b) => a + b, 0) / l.length), p95: round(l[Math.floor(l.length * .95)]), worst: round(l[l.length - 1]), start: round(cur.start), over33: l.filter(d => d > 33.4).length, peakAt: cur.peakAt }; window.__perf.push(r); if (new URLSearchParams(location.search).has('perf')) console.log('perf', JSON.stringify(r)); }
      cur = null;
    }
    prev = now; requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
/* 発動の前に、同じ3Dを見えない所で一度読んで描く準備をさせる（描く部品の準備が済んで、本番で固まらない） */
let warming = null;
/* 部品の形に作り直したもの（lab-stage.js の約束）。卓のページの描く場1つで描く。ほかは今までどおり別ページを重ねる */
// MOMOの名簿は版の印を付けて読む（古いまま残らないように）
const MOMO_PARTS = (await import(`./lab-ported-momo.js?v=${STAMP}`).catch(() => ({ default: [] }))).default;
const PARTS = new Set(['lab-sever', 'lab-erase', 'lab-prison', 'lab-tomb', 'lab-judge', 'lab-three2', 'lab-cyclone', 'lab-pit', 'lab-call', 'lab-foolish', ...MOMO_PARTS]);
const ready3d = new Map();
// 傾く卓に乗せる札（MOMOの名簿）。名簿に無い札は今までどおり
const TABLE = (await import(`./lab-table45-list.js?v=${STAMP}`).catch(() => ({ default: {} }))).default;
const ready45 = new Map(), ready2d = new Map();
let table45 = null;
addEventListener('resize', () => table45?.measure());
async function warm(file) {
  if (FXMODE === '2d') {
    const two = TABLE[file]?.two; if (!two) return;
    warming = true;
    try { const mod = await import(`${two}?v=${STAMP}`); await mod.load?.(); ready2d.set(file, mod); } catch (e) { console.error(e); }
    warming = null; since = performance.now();
    return;
  }
  if (TABLE[file]) {
    warming = true;
    try {
      window.__fx3d = { q: QUALITY };
      const [base, mod] = await Promise.all([import(`./lab-table45.js?v=${STAMP}`), import(`${TABLE[file].part}?v=${STAMP}`)]);
      table45 ||= await base.setupTable(host.shadowRoot);
      await mod.load?.();
      await table45.prepare(mod, window);
      ready45.set(file, mod);
      warming = null; since = performance.now();
      return;
    } catch (e) { console.error(e); warming = null; } // 準備できない時は、今までの出し方へ
  }
  if (PARTS.has(file)) {
    warming = true;
    try {
      window.__fx3d = { q: QUALITY };
      const [stage, mod] = await Promise.all([import('./lab-stage.js'), import(`./${file}.js?v=${STAMP}`)]);
      await mod.load?.(); // 絵など、先に読みこむ物がある部品
      await stage.prepare(file, mod, window);
      ready3d.set(file, { stage, mod });
    } catch (e) { console.error(e); PARTS.delete(file); } // 準備できない時は、別ページを重ねる方へ
    warming = null; since = performance.now();
    return;
  }
  warming?.remove?.();
  const w = warming = document.createElement('iframe');
  w.style.cssText = stageCss + ';opacity:0.001;pointer-events:none;z-index:1'; w.setAttribute('aria-hidden', 'true'); w.tabIndex = -1;
  w.src = `./${file}.html?board=1&q=${QUALITY}&v=${STAMP}`; document.body.appendChild(w);
  setTimeout(() => { w.remove(); if (warming === w) warming = null; }, 2600);
}
function show3d(file, uid) { picked = uid; active = { file, ...USE[file] }; shown++; overlay(file); }
/* 卓の演出の記録を見て、専用演出の時に3Dを重ねる */
setInterval(() => {
  const log = window.__duel.fxLog; if (!using) return;
  if (seen > log.length) seen = 0;
  for (; seen < log.length; seen++) {
    const x = log[seen], hit = Object.entries(USE).find(([, u]) => u.on === x.kind && u.key === x.key);
    if (hit) show3d(hit[0], x.uid);
  }
}, 40);
/* 2Dの合図が無いカード：チェーンで解決した時（resolve）・場に出た時（appear） */
let inChain = new Map();
setInterval(() => {
  const S = window.__duel.state; if (!using || !S) return;
  const now = new Map((S.chain || []).map(l => [l.uid, S.cards[l.uid]?.code]));
  for (const [uid, code] of inChain) if (!now.has(uid) && using.on === 'resolve' && using.card === code) show3d(using.file, uid);
  inChain = now;
  if (using.on === 'appear' && !appeared) { const u = S.players[0].mzone.find(u => u != null && !atStart.has(u) && S.cards[u].code === using.card); if (u != null) { appeared = true; show3d(using.file, u); } }
}, 40);
/* 両方の席を自動で進める：発動 → 対象や札の選択 → 相手の応答 */
setInterval(() => {
  const S = window.__duel.state; if (!using || !S || S.winner !== null) return;
  // 相手が発動した札の番号と場所を覚えておく（神の宣告などの3Dが使う）
  for (const l of S.chain || []) if (S.cards[l.uid]?.controller === 1) { const r2 = rectOfUid(l.uid); if (r2) targeted = { code: S.cards[l.uid].code, rect: r2 }; }
  // 自分の効果が対象にした札・新しく場に出たモンスターの場所を覚えておく
  for (const l of S.chain || []) if (S.cards[l.uid]?.controller === 0 && l.targets?.length) { const c = S.cards[l.targets[0]], r2 = rectOfUid(l.targets[0]); if (r2) chosen = { code: c.code, faceUp: c.faceUp, rect: r2 }; }
  for (const p of [0, 1]) for (const u of S.players[p].mzone) if (u != null && !atStart.has(u)) { const r2 = rectOfUid(u); if (r2) fresh[p] = { code: S.cards[u].code, rect: r2 }; }
  // 攻撃しているモンスターの番号と場所（次元幽閉などの3Dが使う）
  if (S.battle?.attacker != null) { const r2 = rectOfUid(S.battle.attacker); if (r2) attacker = { code: S.cards[S.battle.attacker].code, rect: r2 }; }
  if (S !== last) { last = S; since = performance.now(); return; }
  if (frame || warming || host.shadowRoot.querySelector('.droot.fx-busy')) return;
  // 何をしているか分かるように、少し間をおいて打つ（選ぶ画面は長めに見せる）
  const wait = S.pending?.request.player === 0 ? 1500 : !acted ? 1100 : 800;
  // 手札から使う時は、打つ少し前に手札を開く（見せてから出す）
  if (!acted && S.players[0].hand.some(u => S.cards[u].code === (using.actCard || using.card)) && performance.now() - since > 450) tray(true);
  if (performance.now() - since < wait) return;
  const L = S.pending ? [] : legalActions(S), want = using.actCard || using.card, type = using.act || 'activate';
  let a = null;
  if (S.pending) {
    const rq = S.pending.request, c = answerCandidates(S, rq, 8);
    // 対象を選ぶ時は、相手の札を先に選ぶ（自分の札を壊す見本にならないように）
    const theirs = rq.player === 0 && c.find(v => [].concat(v).every(u => S.cards[u] && S.cards[u].controller === 1 && S.cards[u].zone !== 'hand'));
    if (c.length) a = { type: 'answer', value: theirs || c[0] };
  }
  else if (!acted && (a = L.find(x => x.type === type && x.card != null && S.cards[x.card].code === want && S.cards[x.card].controller === 0))) acted = true;
  else if (using.opp?.[oppStep] && !S.chain.length) { a = L.find(x => using.opp[oppStep](x, S)); if (a) oppStep++; else if (S.window?.respondDue) a = { type: 'offer' }; }
  else if (S.window?.respondDue && !S.chain.length) a = { type: 'offer' };
  else if (S.chain.length) a = L.find(x => x.type === 'offer') || L.find(x => x.type === 'pass');
  if (a) { since = performance.now(); try { window.__duel.act(a); } catch (e) { console.warn(e); } }
}, 200);
/** 切られた札（墓地へ行った手札）と、選んだ札 */
let picked = null, attacker = null, targeted = null, chosen = null, fresh = [null, null], atStart = new Set();
/** 場の札の場所は、札が動いている途中の位置ではなく、マスから出す（3Dの札がずれない） */
const rectOfUid = u => {
  // 場のマスは状態から決める（画面の描き直し前でも、行き先のマスが分かる）
  const c = window.__duel.state.cards[u], key = c && c.index != null && ({ mzone: 'mz', szone: 'sz' })[c.zone];
  const ze = key ? host.shadowRoot.querySelector(`#board [data-zone="${c.controller}:${key}:${c.index}"]`) : null;
  const e = host.shadowRoot.querySelector(`#board [data-uid="${u}"]`);
  const z = (ze || e?.closest('.zone'))?.getBoundingClientRect(), q = e?.getBoundingClientRect();
  if (!z?.width) return q?.width ? { left: q.left, top: q.top, width: q.width, height: q.height } : null;
  const w = Math.min(z.width * .92, z.height * .94 * 59 / 86), h = w * 86 / 59;
  return { left: z.left + (z.width - w) / 2, top: z.top + (z.height - h) / 2, width: w, height: h };
};
/* 対象にした札：解決が速くて対象が見えなかった時は、始めに場にあって今は無くなった札（相手の札を先に） */
let field0 = [];
window.fx3dChosen = () => {
  if (chosen) return chosen;
  const S = window.__duel.state, gone = field0.filter(f => S.cards[f.uid].zone !== f.zone && f.code !== active?.card);
  return gone.sort((a, b) => b.p - a.p)[0] || null;
};
window.fx3dNewMonster = p => { const S = window.__duel.state; for (const u of S.players[p].mzone) if (u != null && !atStart.has(u)) { const r2 = rectOfUid(u); if (r2) return { code: S.cards[u].code, rect: r2 }; } return fresh[p]; };
window.fx3dTarget = () => targeted;
/* 発動の前に場にあった札（本当の結果を見せる部品が使う。場所は index と zone から測る） */
window.fx3dBefore = () => field0.map(({ uid, p, zone, code, faceUp }) => ({ uid, p, zone, code, faceUp }));
/* 卓の側（sig-none.js）が、3Dが終わるまで待つための窓口 */
window.fx3dWait = onStart => new Promise(done => {
  const n = shown, t0 = performance.now(); let started = false;
  const iv = setInterval(() => {
    if (!started && shown > n - 1 && frame) { started = true; setTimeout(onStart, 350); }
    const late = performance.now() - t0 > (started ? 12000 : 600);
    if ((started && !frame) || late) { clearInterval(iv); done(); }
  }, 60);
});
window.fx3dAttacker = () => attacker;
/* 手札に新しく加わった札（サーチした札など）の番号 */
let hand0 = [new Set(), new Set()];
window.fx3dNewHand = p => { const S = window.__duel.state; return S.players[p].hand.filter(u => !hand0[p].has(u)).map(u => S.cards[u].code); };
/* 手札の1枚ずつの場所：札が減る直前の並びを覚えておく（3Dの札が実際の場所から出る） */
let hands = [[], []];
window.fx3dHandCards = p => hands[p];
setInterval(() => {
  const S = window.__duel.state; if (!S || frame) return;
  for (const p of [0, 1]) {
    const list = [...host.shadowRoot.querySelectorAll(`#hand${p} [data-uid]`)].map(e => { const q = e.getBoundingClientRect(), u = Number(e.dataset.uid); return q.width && S.cards[u] ? { code: S.cards[u].code, rect: { left: q.left, top: q.top, width: q.width, height: q.height } } : null; }).filter(Boolean);
    if (list.length >= S.players[p].hand.length && list.length) hands[p] = list;
  }
}, 100);
window.fx3dThrown = p => { const S = window.__duel.state; return active ? S.players[p].gy.map(u => S.cards[u].code).filter(c => c !== active.card) : []; };
window.fx3dPicked = () => { const S = window.__duel.state; return picked != null && S.cards[picked] ? S.cards[picked].code : null; };
addEventListener('message', e => { if (e.origin === location.origin && e.source === frame?.contentWindow && e.data?.fx3d === 'done') timer = setTimeout(stop, 60); });
$('shut').onclick = () => { list.hidden = true; $('bar').hidden = false; };
const q = new URLSearchParams(location.search).get('play'); if (q) ready(q);
