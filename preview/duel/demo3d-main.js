import { mountDuel } from './embed.js';
import { CARD_POOL } from './data/cardpool.js';
import { createGame, legalActions } from './engine/game.js';
import { answerCandidates } from './ai/cpu.js';
import { cardImg, backImg } from './fx.js';

/* 一覧。file は lab-<名前>.html（?board=1 で卓の上に重ねる）。
 * use があるものは、卓の手札をタップして本物の操作で使う → 2Dの代わりに3Dを重ねる。
 * use = { card: カード番号, on: 'sig'（効果の専用演出の時） | 'pick'（山札などから選んだ後の演出の時）, key: 演出の種類 } */
const USE = {
  'lab-cyclone': { card: '4909', on: 'sig', key: 'cyclone' },
  'lab-pit': { card: '5400', on: 'sig', key: 'pit', tp: 1, set0: ['5400'], hand1: ['5649'], opp: [a => a.type === 'normalSummon'] },
  'lab-call': { card: '4989', on: 'sig', key: 'call', set0: ['4989'], gy0: ['4041'], hint: '伏せた「リビングデッドの呼び声」を発動して、墓地のモンスターを選ぶ' },
  'lab-foolish': { card: '5236', on: 'pick', key: 'foolish', deck0: ['4041', '7094'] },
  'lab-witch': { card: '4580', on: 'sig', key: 'witch', mons0: ['4580'], hand0: ['5559', '8993', '6161'], deck0: ['7094'], hint: '手札の上級モンスターを、ウィッチを生け贄にして召喚' },
  'lab-swords': { card: '4354', on: 'sig', key: 'swords' },
  'lab-fusion': { card: '4837', on: 'sig', key: 'fusion', hand0: ['4837', '4041', '4983'], extra0: ['5628'] },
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
  ['封印の黄金櫃', 'lab-three2'], ['手札断殺', 'lab-sever'], ['手札抹殺', 'lab-erase'], ['次元幽閉', 'lab-prison'], ['死皇帝の陵墓', 'lab-tomb'], ['神の宣告', 'lab-judge'], ['サイクロン', 'lab-cyclone'], ['奈落の落とし穴', 'lab-pit'], ['リビングデッドの呼び声', 'lab-call'], ['おろかな埋葬', 'lab-foolish'], ['テラ・フォーミング', 'lab-terra'], ['ディメンション・マジック', 'lab-dimmagic'], ['早すぎた埋葬', 'lab-burial'], ['チキンレース', 'lab-chicken'], ['暗黒界の取引', 'lab-dwdeal'], ['黒き森のウィッチ', 'lab-witch'], ['光の護封剣', 'lab-swords'], ['融合', 'lab-fusion'], ['激流葬', 'lab-torrent'], ['強欲で謙虚な壺', 'lab-pot'], ['魔宮の賄賂', 'lab-bribe'],
  ['増援', 'lab-reinforce'], ['砂塵のバリア', 'lab-dust'], ['ハーピィの羽根帚', 'lab-harpie'], ['聖なるバリア －ミラーフォース－', 'lab-mirror'], ['死者蘇生', 'lab-reborn'], ['ブラック・ホール', 'lab-hole'], ['エネミーコントローラー', 'lab-controller'],
];
const $ = id => document.getElementById(id), list = $('list'), open = $('open'), close = $('close');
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
  else if (cfg.card && !cfg.mons0 && !sc.hand[0].includes(cfg.card)) sc.hand[0] = [cfg.card, ...sc.hand[0].slice(0, 4)];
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
  Object.assign(s, { turn: 3, turnPlayer: tp, phase: 'main1', window: { kind: 'open', respondDue: false }, chain: [], pending: null, battle: null });
  return s;
}
try { window.__duel.load(board()); } catch (e) { console.error(e); }

/** 演出のページが、卓の位置を知るための窓口（parent.fx3dBoard()） */
window.fx3dBoard = () => {
  const root = host.shadowRoot, rect = q => { const e = root.querySelector(q); return e ? e.getBoundingClientRect() : null; };
  const pile = k => rect(`[data-pile="${k}"]`);
  return { board: rect('#board'), hand0: rect('#hand0'), hand1: rect('#hand1'), deck0: pile('0:deck'), deck1: pile('1:deck'), gy0: pile('0:gy'), gy1: pile('1:gy') };
};
/** 演出のページが使う、本番と同じ札の絵（卓の演出と同じ描き方）。codes を省くと、見本の盤面の手札 */
window.fx3dCard = code => cardImg(CARD_POOL[code]);
window.fx3dBack = () => backImg();
window.fx3dHand = p => { const S = window.__duel.state; return S.players[p].hand.map(u => S.cards[u].code); };

let active = null, shown = 0, frame = null, timer = 0, using = null, seen = 0, oppStep = 0, last = null;
const show = on => { list.hidden = !on; open.hidden = on || !!frame; };
function stop() { clearTimeout(timer); frame?.remove(); frame = null; close.hidden = true; if (using) { $('hint').hidden = false; } else show(true); }
function overlay(file) {
  clearTimeout(timer); frame?.remove(); list.hidden = true; open.hidden = true; close.hidden = false; $('hint').hidden = true;
  frame = document.createElement('iframe'); frame.id = 'stage'; frame.setAttribute('allowtransparency', 'true');
  frame.src = `./${file}.html?board=1`;
  document.body.appendChild(frame);
}
/** 卓でカードを使う準備：盤面を作り直して、手札からそのカードを使えるようにする */
function ready(file, name) {
  host.shadowRoot.getElementById('fxMode').value = 'full';
  using = USE[file] ? { file, ...USE[file] } : null; seen = 0;
  frame?.remove(); frame = null; close.hidden = true;
  try { window.__duel.fxLogClear(); window.__duel.load(board(using || {})); } catch (e) { console.error(e); }
  oppStep = 0; last = null; chosen = null; fresh = [null, null];
  atStart = new Set(window.__duel.state.players.flatMap(P => P.mzone.filter(u => u != null)));
  if (!using) return;
  list.hidden = true; open.hidden = true; $('hint').hidden = false;
  $('hintText').textContent = using.hint ? using.hint : using.set0 ? `相手が動いたら、伏せた「${CARD_POOL[using.card].name}」を発動` : `手札の「${CARD_POOL[using.card].name}」をタップして発動`;
}
for (const [name, file] of FX) { const b = document.createElement('button'); b.type = 'button'; b.textContent = USE[file] ? `${name}（卓で使う）` : name; b.onclick = () => ready(file, name); list.querySelector('.row').appendChild(b); }
$('back').onclick = () => { $('hint').hidden = true; list.hidden = false; };
$('reset').onclick = () => using && ready(using.file);
/* 卓の演出の記録を見て、専用演出の時に3Dを重ねる */
setInterval(() => {
  const log = window.__duel.fxLog; if (!using) return;
  if (seen > log.length) seen = 0;
  for (; seen < log.length; seen++) {
    const x = log[seen], hit = Object.entries(USE).find(([, u]) => u.on === x.kind && u.key === x.key);
    if (hit) { picked = x.uid; active = { file: hit[0], ...hit[1] }; shown++; overlay(hit[0]); }
  }
}, 40);
/* 2Dの合図が無いカード：そのカードがチェーンから無くなった（解決した）時に出す */
let inChain = new Map();
setInterval(() => {
  const S = window.__duel.state; if (!using || !S) return;
  const now = new Map((S.chain || []).map(l => [l.uid, S.cards[l.uid]?.code]));
  for (const [uid, code] of inChain) if (!now.has(uid)) {
    const hit = Object.entries(USE).find(([, u]) => u.on === 'resolve' && u.card === code);
    if (hit) { picked = uid; active = { file: hit[0], ...hit[1] }; shown++; overlay(hit[0]); }
  }
  inChain = now;
}, 40);
/* 相手（上の席）の選択と応答は自動。下の席は自分で操作する */
let since = 0;
setInterval(() => {
  const S = window.__duel.state; if (!using || !S || S.winner !== null) return;
  // 相手が発動した札の番号と場所を覚えておく（神の宣告などの3Dが使う）
  for (const l of S.chain || []) if (S.cards[l.uid]?.controller === 1) { const e = host.shadowRoot.querySelector(`#board [data-uid="${l.uid}"]`), q = e?.getBoundingClientRect(); if (q?.width) targeted = { code: S.cards[l.uid].code, rect: { left: q.left, top: q.top, width: q.width, height: q.height } }; }
  // 自分の効果が対象にした札・新しく場に出たモンスターの場所を覚えておく
  for (const l of S.chain || []) if (S.cards[l.uid]?.controller === 0 && l.targets?.length) { const c = S.cards[l.targets[0]], r2 = rectOfUid(l.targets[0]); if (r2) chosen = { code: c.code, faceUp: c.faceUp, rect: r2 }; }
  for (const p of [0, 1]) for (const u of S.players[p].mzone) if (u != null && !atStart.has(u)) { const r2 = rectOfUid(u); if (r2) fresh[p] = { code: S.cards[u].code, rect: r2 }; }
  // 攻撃しているモンスターの番号と場所を覚えておく（次元幽閉などの3Dが使う）
  if (S.battle?.attacker != null) { const e = host.shadowRoot.querySelector(`#board [data-uid="${S.battle.attacker}"]`), q = e?.getBoundingClientRect(); if (q?.width) attacker = { code: S.cards[S.battle.attacker].code, rect: { left: q.left, top: q.top, width: q.width, height: q.height } }; }
  if (S !== last) { last = S; since = performance.now(); return; }
  if (performance.now() - since < 900 || host.shadowRoot.querySelector('.droot.fx-busy')) return;
  let a = null;
  const step = using.opp?.[oppStep];
  if (step && !S.pending && !S.chain.length) { a = legalActions(S).find(x => step(x, S)); if (a) oppStep++; else if (S.window?.respondDue) a = { type: 'offer' }; }
  else if (using.opp && !S.pending && !S.chain.length && S.window?.respondDue) a = { type: 'offer' };
  else if (S.pending) { if (S.pending.request.player === 1) { const c = answerCandidates(S, S.pending.request, 4); if (c.length) a = { type: 'answer', value: c[0] }; } }
  else if (S.chain.length) { const L = legalActions(S); if (!L.some(x => x.type === 'activate' && S.cards[x.card].controller === 0)) a = L.find(x => x.type === 'offer') || L.find(x => x.type === 'pass'); }
  if (a) { since = performance.now(); try { window.__duel.act(a); } catch (e) { console.warn(e); } }
}, 200);
/** 切られた札（墓地へ行った手札）と、選んだ札 */
let picked = null, attacker = null, targeted = null, chosen = null, fresh = [null, null], atStart = new Set();
const rectOfUid = u => { const q = host.shadowRoot.querySelector(`#board [data-uid="${u}"]`)?.getBoundingClientRect(); return q?.width ? { left: q.left, top: q.top, width: q.width, height: q.height } : null; };
window.fx3dChosen = () => chosen;
window.fx3dNewMonster = p => { const S = window.__duel.state; for (const u of S.players[p].mzone) if (u != null && !atStart.has(u)) { const r2 = rectOfUid(u); if (r2) return { code: S.cards[u].code, rect: r2 }; } return fresh[p]; };
window.fx3dTarget = () => targeted;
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
window.fx3dThrown = p => { const S = window.__duel.state; return active ? S.players[p].gy.map(u => S.cards[u].code).filter(c => c !== active.card) : []; };
window.fx3dPicked = () => { const S = window.__duel.state; return picked != null && S.cards[picked] ? S.cards[picked].code : null; };
addEventListener('message', e => { if (e.origin === location.origin && e.data?.fx3d === 'done') timer = setTimeout(stop, 600); });
close.onclick = () => { stop(); }; $('shut').onclick = () => show(false); open.onclick = () => show(true);
const q = new URLSearchParams(location.search).get('play'); if (q) ready(q);
