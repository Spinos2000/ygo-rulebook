// 対戦画面（第5段階：CPU対戦）。エンジンは ./engine/game.js、CPU は ./ai/cpu.js
// 画面の考え方：やることは画面下の「操作ドック」にまとめる。カードを押すと、PCは右の欄、スマホは下から出るシートに操作が出る。
import { BG_RUN, bgHidden, humanHidden, pauseTimeout as setTimeout, pauseClear as clearTimeout, pauseNow } from './pause-clock.js?v=20270101-2229-3cd37a29b9'; // 一番先に読む：画面が隠れている間は止める（12-24 先輩）。app.js の setTimeout はここの止まる版
import { aceInfo, aceCodes } from './ai/aces.js?v=20270101-2229-3cd37a29b9';
import { fullThink } from './ai/levels.js?v=20270101-2229-3cd37a29b9';
import { lineFor, effectLine, randomPersona, PERSONA_KEYS } from './lines.js?v=20270101-2229-3cd37a29b9';
import { play, unlock, soundEnabled, setSoundEnabled } from './sound.js?v=20270101-2229-3cd37a29b9';
import { rarityOf, cardImg, backImg } from './fx.js?v=20270101-2229-3cd37a29b9';
import { createFxPlugin } from './fx-plugin.js?v=20270101-2229-3cd37a29b9';
import { layTilt, tiltTo, tilting, flatTop, setHv } from './board-tilt.js?v=20270101-2229-3cd37a29b9';
import { sigKey } from './sig.js?v=20270101-2229-3cd37a29b9';
import { syncMarks, clearMarks, hostOf } from './pickmark.js?v=20270101-2229-3cd37a29b9';
import { playerName, whoText, whoNames, resultText, oppWord } from './names.js?v=20270101-2229-3cd37a29b9';
import { firstEntrance } from './aces.js?v=20270101-2229-3cd37a29b9';
import { RULINGS } from './data/rulings.js?v=20270101-2229-3cd37a29b9';
import { rulingsFor, nameIndex, linkNames, rulingsHtml } from './rulings.js?v=20270101-2229-3cd37a29b9';
import { GUIDE_KEY, guidePages, guideHtml } from './guide.js?v=20270101-2229-3cd37a29b9';
import { DuelLink, tabRoom, BUILD_FP } from './net/duel-link.js?v=20270101-2229-3cd37a29b9';
/* カードの動き（引く・召喚・墓地へ・除外・攻撃）は GSAP（無料・商用可）。版は固定。読みこめない時は今までの動き（先輩 12-07「全て採用」） */
if (!window.gsap && !document.querySelector('script[data-gsap]')) { const gs = document.createElement('script'); gs.src = new URL('./gsap.min.js?v=20270101-2229-3cd37a29b9', import.meta.url).href /* 12-29 先輩：外の配信元が読めない時も動くよう同梱 */; gs.async = true; gs.dataset.gsap = '1'; document.head.appendChild(gs); }
import { joinSiteRoom } from './net/site-room.js?v=20270101-2229-3cd37a29b9';
import {
  createGame, applyAction, legalActions, defOf, monstersOf, releasable, releaseBlocked, currentAtk, currentDef, PHASE_LABEL, tributesFor, setPool,
  actorOf, activatableList, whyIllegal, cardLocks, cardLockCauses,
} from './engine/game.js?v=20270101-2229-3cd37a29b9';
import { CARD_POOL } from './data/cardpool.js?v=20270101-2229-3cd37a29b9';
import { DECKS } from './data/decks.js?v=20270101-2229-3cd37a29b9';
import { SCRIPTS } from './cards/index.js?v=20270101-2229-3cd37a29b9';

/* ---------- 描き直しの寸法読みをまとめる（残り表5・7・8・14・23 12-23 作り直し） ----------
 * DOMを書いた後に寸法を読むと、そのたびに画面の計算（スタイル・配置）をやり直す。描き直し1回で約18回やり直して、押した後に0.1〜1秒止まっていた。
 * 描き直し（render）の間は、寸法を読む仕事を「読む」「書く」に分けて覚え、描き直しの終わりに「全部読む→全部書く」をまとめて1回する（段＝phase の小さい順）。
 * 描き直しの外で呼ばれた時は、今までどおりその場でする。途中で寸法が要る所は layNow() で先に済ませる */
let layDepth = 0;
const layQ = new Map();
function layJob(key, phase, read, write, first = false) {
  if (!layDepth) { layNow(); write(read()); return; }
  layQ.set(key, { phase, read, write, first });
}
/* LAY14 */ /* 卓を開いた最初の1回（残り表14 12-24）：開いた直後の寸法読みは、卓の全部の画面の計算をその場でさせて約0.36秒止まっていた。
 * 前回の同じ画面の大きさの置き方（下の高さ・卓の傾き）を覚えておき、最初の1回だけはそれで置いて、下の高さと卓の傾きを測る所（卓の傾きの計算で画面の計算を何度もやり直す）は次のコマの始めへ回す。
 * ほかの寸法の仕事（手札の扇・下のボタンの高さ）は今までどおりその場で（下のボタンの高さは、一番大きい値を使い続けるので、遅らせると手札の台が上にずれた）。
 * 覚えが無い時・大きさや版が違う時は今までどおり、その場で読む。読んだ後の置き方を、次に開く時のために覚え直す */
const LAY1_KEY = 'gx-duel-lay1', LAY1_ROOT = ['--dock-h', '--bottom-h', '--board-h', '--hr'], LAY1_BOARD = ['--fm', '--tx', '--tp', '--dg', '--ty'];
let lay1 = 0, lay1Job = null; // 0＝まだ開いていない・1＝覚えで置いて読むのを待っている（lay1Job＝待たせた仕事）・2＝済み
const lay1Key = () => [DUEL_BUILD, innerWidth, innerHeight, narrow() ? 1 : 0, trayOpen ? 1 : 0].join('x'); // 版が変わったら覚えは使わない（見た目の作りが変わっているかもしれない）
const lay1All = () => { try { const a = JSON.parse(localStorage.getItem(LAY1_KEY) || '{}'); return a && typeof a === 'object' && !Array.isArray(a) ? a : {}; } catch { return {}; } };
function lay1Load(k = lay1Key()) { const c = lay1All()[k]; return c && c.t ? c : null; }
function lay1Save(k0) {
  const r = $('.droot'), b = $('#board'); if (!r || !b || !b.style.transform) return;
  const c = { root: {}, board: {}, t: b.style.transform };
  for (const k of LAY1_ROOT) c.root[k] = r.style.getPropertyValue(k);
  for (const k of LAY1_BOARD) c.board[k] = b.style.getPropertyValue(k);
  const a = lay1All(), k = k0 || lay1Key(); delete a[k]; a[k] = c; const ks = Object.keys(a); for (const x of ks.slice(0, Math.max(0, ks.length - 6))) delete a[x]; // 画面の大きさ別に、新しい6つまで
  try { localStorage.setItem(LAY1_KEY, JSON.stringify(a)); } catch { /* 覚えは任意 */ }
}
function layNow() {
  if (lay1 === 0 && layQ.has('mb')) {
    const k1 = lay1Key(), c = lay1Load(k1), r = $('.droot'), b = $('#board'); // 鍵（画面の大きさ）は書く前に1回だけ読む（書いた後に innerWidth を読むと、卓の全部の画面の計算をやり直していた 12-24）
    if (c && r && b && !b.style.transform) {
      lay1 = 1;
      for (const k of LAY1_ROOT) if (c.root[k]) setVar(r, k, c.root[k]);
      for (const k of LAY1_BOARD) if (c.board[k]) setVar(b, k, c.board[k]);
      b.style.transform = c.t;
      lay1Job = layQ.get('mb'); layQ.delete('mb'); layNow0(); // 待たせるのは下の高さと卓の傾きだけ。ほかの寸法の仕事（手札の扇・下のボタンの高さ）は今までどおり、その場で
      rafJob('lay1', () => { if (lay1 === 1) layNow(); lay1Save(); });
      return;
    }
    lay1 = 2; layNow0(); lay1Save(k1); return;
  }
  if (lay1 === 1) { lay1 = 2; if (!layQ.has('mb')) layQ.set('mb', lay1Job); lay1Job = null; } // 次のコマ、または待つ間にほかの所が寸法を要った時：待たせた仕事もいっしょに読む
  layNow0();
}
function layNow0() {
  for (let g = 0; layQ.size && g < 6; g++) {
    let ph = Infinity; for (const j of layQ.values()) ph = Math.min(ph, j.phase);
    const js = []; for (const [k, j] of layQ) if (j.phase === ph) { js.push(j); layQ.delete(k); }
    const vs = js.map(j => { try { return { v: j.read() }; } catch (e) { console.error(e); return null; } });
    for (const pass of [true, false]) js.forEach((j, i) => { if (vs[i] && !!j.first === pass) try { j.write(vs[i].v); } catch (e) { console.error(e); } }); // first の仕事（下の高さと卓の傾き）を先に書く：ほかの仕事が書く前なら、傾きの読みで画面の計算をやり直さない
  }
}
/** 急がない寸法の仕事は、次のコマの始め（描く前）にまとめて */
const rafQ = new Map(); let rafT = 0;
function rafJob(key, fn) { rafQ.set(key, fn); if (!rafT) rafT = requestAnimationFrame(() => { rafT = 0; const fs = [...rafQ.values()]; rafQ.clear(); for (const f of fs) try { f(); } catch (e) { console.error(e); } }); }
/** 描き直しの外でも急がない寸法の仕事（残り表124 12-24）：次のコマの始め（描く前）にまとめて1回。描き直しの中なら、その終わりに。途中で寸法が要る所は layNow() で先に済む */
function layLater(key, phase, read, write) { layQ.set(key, { phase, read, write, first: false }); if (!layDepth) rafJob('layq', () => { if (layQ.size) layNow(); }); }
function layBatch(fn) { layDepth++; try { return fn(); } finally { if (--layDepth === 0) layNow(); } }
/** 値が同じ時は書かない（同じ値でも書くと、画面の計算のやり直しの印が付く） */
const setVar = (el, k, v) => { if (el.style.getPropertyValue(k) !== v) el.style.setProperty(k, v); };

// 画面の部品は、置き場所（Shadow DOM の中）から探す。boot() で決まる
let ROOT = document;
let OPTS = {};
const $ = s => ROOT.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

let S = null;          // 現在の状態
let history = [];      // 元に戻す用（自分が判断した場面と、CPUが指す直前の場面）
let redoBase = null; // BACKで相手の番へ戻して、相手が打ち直している間：戻した所より下の履歴の長さ。続けてBACKを押したら、打ち直しで積んだ分を捨てて、さらに前の1手へ。自分が操作したら null
const cpuTh = new WeakMap(); // CPUが指す直前の場面 → そのとき指した手（BACKで戻した時、同じ手を自動で打ち直す。12-22 先輩）
let selected = null;   // 選択中のカード uid
let pick = [];         // 選択中の答え（カード）
let sheet = null;      // スマホで開いているシート：'detail' | 'log' | null
let peek = false;      // 選択の途中でシートを閉じて盤面を見ている
let lastLp = [8000, 8000];
let trace = [];        // CPU の勝率の見積もりの記録（対戦後の振り返り用）：{ turn, rate, romance }
const CPU = 1;
/* ---------- 自分の席（画面を見ている人の席）：CPU戦・2人対戦は0。オンライン対戦の子は1になる ----------
 * 画面の下（手札の欄 #hand0・帯 #side0・盤面の下の段）はいつも「自分の席」、上は「相手の席」 */
let mySeat = 0;
let net = null; // オンライン対戦の時だけ：{ link, oppName }（スイッチ ONLINE が入っている時だけ作る）
const ME = () => mySeat;
const OPP = () => 1 - mySeat;
/** 長押しと見なすまでの時間（ミリ秒）。手札・置き場（墓地など）・カードを選ぶ扇、ぜんぶ同じ長さ（No.3 ボスの注文：そろえて少し早く） */
const LONG_PRESS_MS = 300;
const netMode = () => !!net;
/** 画面の上の段・相手の欄に出すプレイヤーか（CPU、またはオンラインの相手）：中身を見せない・操作させない */
const isRemote = p => (netMode() ? p !== mySeat : cpuMode() && p === CPU);
const handEl = p => $(p === mySeat ? '#hand0' : '#hand1');
const sideEl = p => $(p === mySeat ? '#side0' : '#side1');
const cpuMode = () => $('#mode').value === 'cpu';
const isCpu = p => cpuMode() && p === CPU;
const narrow = () => matchMedia('(max-width: 860px)').matches;
/** プレイヤーの呼び名：CPU対戦では「あなた」「CPU」 */
const NAME = p => (netMode() ? (p === ME() ? '自分' : '相手') : playerName(p, cpuMode()));
/** エンジンが作った文の「P1」「P2」を画面の呼び名に置きかえる（記録・勝ち負けの理由・結果・知らせ） */
/** 187番（12-29 画面係X）：エンジンの「攻撃はバトルフェイズに行います（「バトルフェイズへ」を押してください）」は、画面に無いボタンの名前。今のフェイズに合わせて言い直す（M1＝下の NEXT でバトルフェイズへ・M2/EP＝このターンのバトルフェイズは終わった・相手の番＝自分のターンのバトルフェイズに） */
function atkWhyUi(why) {
  if (!S || !/^攻撃はバトルフェイズに行います/.test(why)) return why;
  const mine = (netMode() || cpuMode()) ? S.turnPlayer === ME() : true; // 2人で1台（hot）は、いつも番の人が見ている
  if (!mine) return '攻撃は自分のターンのバトルフェイズに行います';
  if (S.phase === 'main2' || S.phase === 'end') return '攻撃はバトルフェイズに行います（このターンのバトルフェイズは終わりました）';
  return narrow() ? '攻撃はバトルフェイズに行います（閉じてから下の NEXT を押すと、バトルフェイズに進みます）' : '攻撃はバトルフェイズに行います（下の NEXT を押すと、バトルフェイズに進みます）'; // スマホは、この説明の窓が開いている間、下の楕円が BACK・OK になっている
}
const WHO = t => (netMode() ? whoNames(t, [NAME(0), NAME(1)], ME()) : whoText(t, cpuMode()));
let cpuTimer = null;

/* ---------- 効果音：ログに増えた行から、何が起きたかを読み取って鳴らす ---------- */
function kindOfName(name) {
  const d = Object.values(CARD_POOL).find(x => x.name === name);
  if (!d) return 'effect';
  if (d.kind === 'spell') return 'spell';
  if (d.kind === 'trap') return d.subtype === 'カウンター' ? 'counter' : 'trap';
  return 'effect';
}
function soundsFor(prev, next) {
  const lines = next.log.slice(prev.log.length).map(l => l.text);
  const out = [];
  const add = n => { if (!out.includes(n)) out.push(n); };
  for (const t of lines) {
    const nm = (t.match(/「([^」]+)」/) || [])[1];
    if (/の勝利/.test(t)) add(cpuMode() || netMode() ? (next.winner === ME() ? 'win' : 'lose') : 'win');
    else if (/を無効にした/.test(t)) add('negate');
    else if (/の効果を発動（チェーン/.test(t)) add(kindOfName(nm) === 'effect' ? 'effect' : kindOfName(nm));
    else if (/を発動（チェーン/.test(t)) add(kindOfName(nm));
    else if (/を儀式召喚/.test(t)) add('ritual');
    else if (/を融合召喚/.test(t)) add('fusion');
    else if (/を特殊召喚/.test(t)) add('special');
    else if (/を(通常|アドバンス|反転)召喚する/.test(t)) add('summon');
    else if (/をセット$/.test(t)) add('set');
    else if (/ダイレクトアタック$|に攻撃$/.test(t)) add('attack');
    else if (/の(戦闘|効果)ダメージ/.test(t)) add('damage');
    else if (/を破壊/.test(t)) add('destroy');
    else if (/：ドロー$/.test(t)) add('draw');
  }
  return out;
}
/** 状態を進めて、起きたことに合わせて効果音を鳴らし、攻撃があれば演出を再生する */
/* ---------- CPU対戦の結果：サイトの戦績・実績へ渡す ----------
 * opts.onResult(rec) を、1回の対戦につき1回呼ぶ。「ひとつ戻す」を使った対戦は undo:true（実績には数えない） */
let undoUsed = false, resultSent = false;
let fxEpoch = 0; // BACK を押すたびに増える。動いていた演出の続き（job の列）は、この数が変わったら止める（先輩 12-22）
/** 切り札の判定（MEMEの src/ai/aces.ts。CPUのロマン・セリフと同じ判定）。見る人は「あなた」（0）：CPUの手札・裏側のカードには何も返さない。
 *  返り値 { cls: 演出に使う1つ, kinds: 付いている分類ぜんぶ, fallback: 表の無いデッキの予備の判定 } か null */
const aceDecks = () => ({ codes: deckCodes(), names: deckNames() });
function aceOf(st, uid) {
  try { return st && st.cards[uid] ? aceInfo(st, uid, ME(), aceDecks()) : null; } catch { return null; }
}
let aceSeen = new Set(); // この対戦で大きい登場を見せたカード（uid）
/** 自分のデッキの切り札の名前 */
function acesNamesOf(st) {
  try { const codes = aceCodes(st, ME(), aceDecks()); const names = new Set(); for (const c of Object.values(st.cards)) if (c.owner === ME() && codes.has(c.code)) names.add(defOf(st, c.uid).name); return [...names].slice(0, 4); } catch { return []; }
}
function reportResult(prev, next) {
  if (!cpuMode() || placeholder || resultSent || !OPTS.onResult) return;
  resultSent = true;
  const d0 = DECKS[$('#deck0').value] || {}, d1 = DECKS[$('#deck1').value] || {};
  // 切り札でとどめ：最後に相手のLPを0にしたのが、自分のデッキの切り札の攻撃だったか
  let aceFinish = false;
  if (next.winner === 0) {
    const fresh = (next.anim || []).filter(x => x.seq > (prev.animSeq ?? 0) && x.kind === 'battle' && next.cards[x.attacker]?.controller === 0 && (x.damage || []).some(d => d.player === 1));
    const last = fresh[fresh.length - 1];
    if (last) { try { aceFinish = !!aceOf(next, last.attacker); } catch { /* 切り札が分からない */ } }
  }
  const rec = {
    at: Date.now(), result: next.winner === 0 ? 'win' : next.winner === 1 ? 'lose' : 'draw', level: cpuLevel,
    myDeck: d0.theme || d0.name || '', myCode: d0.code || '', cpuDeck: d1.theme || d1.name || '', cpuCode: d1.code || '', cpuOwner: d1.owner || '',
    first: next.log.some(l => /先攻はP1/.test(l.text)), turn: next.turn, myLp: next.players[0].lp, cpuLp: next.players[1].lp,
    undo: undoUsed, aceFinish, persona, surrender: /サレンダー/.test(next.winReason || ''), aces: acesNamesOf(next),
  };
  try { OPTS.onResult(rec); } catch (e) { console.warn('戦績に渡せませんでした', e); }
}
/* ---------- 結果の窓（No.32。先輩 11/23 09:15）：CPU戦で決着したら、勝ち負け・残りのLP・ターン数を大きく出す ----------
 * ボタンは［🏠 ホームへ］［🔁 もう一度（同じデッキで）］［📋 盤面を見る］。盤面を見る時は窓を閉じるだけ（下の欄から戻れる）。
 * オンライン対戦は今の終わり方のまま（出さない）。決着の演出（真ん中の帯）が終わってから出す */
let endShown = false, endDlgT = null;
const END_CSS = `.droot.end-open #result,.droot.end-open #closeDuel,.droot.end-wait #result{visibility:hidden}.end-dlg{position:absolute;inset:0;z-index:80;display:grid;place-items:center;padding:16px;background:rgba(8,14,28,.45);box-sizing:border-box}
.end-dlg[hidden]{display:none}
.end-card{width:min(420px,100%);max-height:100%;overflow-y:auto;box-sizing:border-box;background:var(--panel);color:var(--ink);border:2.5px solid var(--edge);border-radius:16px;box-shadow:5px 6px 0 var(--edge);padding:16px 16px 14px;text-align:center}
.end-k{margin:0;font-size:12px;color:var(--sub)}
.end-card h2{margin:2px 0 4px;font-family:var(--display),inherit;font-weight:700;font-size:30px;line-height:1.25}
.end-card.win h2{color:var(--me)}.end-card.lose h2{color:var(--opp)}
.end-why{margin:0 0 10px;font-size:13px;color:var(--sub)}
.end-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:0 0 14px}
.end-stats div{background:var(--panel-2);border:1px solid var(--line);border-radius:12px;padding:8px 4px}
.end-stats dt{font-size:11px;color:var(--sub)}.end-stats dd{margin:2px 0 0;font-family:var(--num),inherit;font-weight:600;font-size:24px;line-height:1.1}
.end-btns{display:grid;gap:8px}
#endDlg .end-btns button{min-height:52px;font-size:17px;font-weight:700;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;line-height:1.25;white-space:normal}
#endDlg .end-btns button{min-width:0}#endDlg .end-btns button small{display:block;font-size:11px;font-weight:500;opacity:.8;white-space:normal}
@media (orientation:landscape) and (max-height:500px){.end-card{width:min(640px,100%);padding:10px 14px}.end-card h2{font-size:24px}.end-stats{margin-bottom:8px}.end-stats dd{font-size:20px}.end-btns{grid-template-columns:repeat(3,minmax(0,1fr))}.end-btns button{min-height:48px;font-size:15px}}`;
function endDlgEl() {
  let el = $('#endDlg'); if (el) return el;
  const st = document.createElement('style'); st.textContent = END_CSS; ROOT.appendChild(st);
  el = document.createElement('div'); el.id = 'endDlg'; el.className = 'end-dlg'; el.hidden = true;
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'endTitle');
  ($('.droot') || ROOT).appendChild(el);
  el.addEventListener('click', e => { const b = e.target.closest('[data-end]'); if (b) endAct(b.dataset.end); });
  return el;
}
function endDlgHide() { clearTimeout(endDlgT); const el = $('#endDlg'); if (el) el.hidden = true; $('.droot')?.classList.remove('end-open', 'end-wait'); }
/** 決着した時に1回だけ、演出が終わるのを待ってから窓を出す（元に戻すで決着が消えたら、また出せるようにする） */
function maybeEndDlg() {
  if (!S || S.winner === null) { if (endShown) { endShown = false; endDlgHide(); } return; }
  if (endShown || !cpuMode() || netMode() || placeholder) return;
  endShown = true; clearTimeout(endDlgT);
  endDlgEl(); $('.droot')?.classList.add('end-wait'); // 決着の帯・最後のセリフの間は、下の結果の行を出さない（窓が同じことを言う。1つずつ）
  const t0 = performance.now(), calm = () => !$('.droot.fx-busy') && !bannerUp() && !(speechUp() && performance.now() - speechAt < needMs(speechTxt)) && !endSpeech && !speechQ.length && !speechWait; // 知らせの門：決着の帯 → CPUの最後のセリフ → 窓の順に1つずつ（重ねない。15秒で諦めて出す）
  const wait = () => { if (!S || S.winner === null) return; if ($('.droot.fx-busy')) { endDlgT = setTimeout(wait, 300); return; } if (!calm() && performance.now() - t0 < 15000) { endDlgT = setTimeout(wait, 200); return; } endDlgT = setTimeout(() => { if (calm() || performance.now() - t0 >= 15000) showEndDlg(); else wait(); }, 150); } /* 143番：落ち着いてから窓まで 0.4→0.15秒 */; // 残り表54番（12-23）：帯を出してから窓まで約8秒、ボタンの無い待ちが続いた。演出が終わって帯を1.8秒見せたら窓を出す（CPUのセリフの終わりは待たない） // 真ん中の「あなたの勝ち」の帯を見てから
  wait();
}
function showEndDlg() {
  if (!S || S.winner === null || !cpuMode() || netMode()) return;
  const me = ME(), res = S.winner === me ? 'win' : S.winner === 1 - me ? 'lose' : 'draw';
  const el = endDlgEl();
  el.innerHTML = `<div class="end-card ${res}"><p class="end-k">デュエル終了</p><h2 id="endTitle">${esc(resultText(S.winner, true, me))}</h2><p class="end-why">${esc(WHO(S.winReason || ''))}</p>
<dl class="end-stats"><div><dt>あなたのLP</dt><dd>${S.players[me].lp}</dd></div><div><dt>CPUのLP</dt><dd>${S.players[1 - me].lp}</dd></div><div><dt>ターン</dt><dd>${S.turn}</dd></div></dl>
<div class="end-btns"><button type="button" class="btn" data-end="home">🏠 ホームへ</button><button type="button" class="btn primary" data-end="again">🔁 もう一度<small>同じデッキで</small></button><button type="button" class="btn ghost" data-end="board">📋 盤面を見る<small>${HOME_ON && OPTS.menuFirst ? '下の欄の［🏠 ホーム］で戻れます' : '下の欄の［新しいデュエル］で続けられます'}</small></button></div></div>`;
  { const sp = $('#speech'); if (sp) sp.hidden = true; } $('.droot')?.classList.remove('end-wait');
  el.hidden = false; $('.droot')?.classList.add('end-open'); // 残り表54番：窓が出たら、後ろの帯と「ルールブックに戻る」を隠す（PCで窓の後ろに重なっていた）
  el.querySelector('[data-end="again"]').focus({ preventScroll: true });
}
function endAct(k) {
  endDlgHide();
  if (k === 'again') { newDuel(); return; } // 準備画面のデッキ（#deck0／#deck1）はそのまま＝同じデッキ
  if (k === 'home') {
    if (HOME_ON && OPTS.menuFirst) { suReturn = false; placeholder = true; openSetup('home'); }
    else if (OPTS.menuFirst) { placeholder = true; openSetup(); }
    else if (OPTS.onClose) { clearTimeout(cpuTimer); OPTS.onClose(); }
    else openSetup();
  }
  // board：窓を閉じて盤面を見る
}
/** 相手が発動した効果（魔法・罠・モンスター効果。どれも）で、まだ読んでいないもの（12-12 先輩：チェーンできない時も窓で効果を読めるようにする。12-15 先輩：どんな効果でも出して止める）。見た目だけで、対戦の中身は変えない */
let askNotes = [];
/** 発動した時にそのカードがあった場所（窓に「どこで」を書く）。札の番号 → ゾーンの名前 */
const actFrom = new Map();
/** 発動した魔法・罠の置き場所（魔法罠ゾーンの番号）と、解決のあと墓地へ行くまで置いておく写し */
const actAt = new Map(), actGhosts = new Map();
function actGhostOn(uid, up) { // 発動 → 場に表向きで置かれる → 効果処理 → 墓地（エンジンは一度に進むので、画面が置いた所を見せる）
  actGhostOff(uid);
  const m = actAt.get(uid), c = S && S.cards[uid]; if (!m || !c || !['gy', 'banished', 'hand', 'deck'].includes(c.zone)) return;
  const z = ROOT.querySelector(`#board [data-zone="${m.player}:st:${m.at}"]`); if (!z || z.querySelector('.card')) return;
  const r = z.getBoundingClientRect(); if (r.width < 4) return;
  const w = document.createElement('div');
  w.className = [...z.classList].filter(k => !/^(aim-|zone-pick)/.test(k)).join(' ') + ' fly-zone';
  { const was = c.faceUp; if (up) c.faceUp = true; try { w.innerHTML = cardHtml(uid, { field: true }); } finally { c.faceUp = was; } } // up＝3Dで見せた表の姿のまま残す
  const el = w.firstElementChild; if (!el) return;
  el.classList.remove('sel', 'can', 'picked'); el.style.visibility = ''; el.removeAttribute('data-uid'); el.removeAttribute('aria-label'); el.setAttribute('aria-hidden', 'true'); el.classList.remove('back');
  Object.assign(w.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', margin: 0, zIndex: 2, pointerEvents: 'none' });
  flyLayer().appendChild(w); actGhosts.set(uid, w);
  setTimeout(() => actGhostOff(uid), 9000);
}
/** 残り表88（12-24 画面係F）：同じ1手で蘇生されて、すぐ場を離れた札（チェーン2のリビングデッドの呼び声で蘇生 → チェーン1のサイクロンで壊れる）。
 *  エンジンの次の盤では墓地に戻っていて降りるマスが無いので、蘇生の3Dが降りたマスに写しを置き、次の3D（壊す）が始まるまで場に見せる */
const landGhosts = new Map();
function landGhostMake(uid, zoneKey, def) {
  landGhostOff(uid);
  const z = ROOT.querySelector(`#board [data-zone="${zoneKey}"]`), c = S && S.cards[uid]; if (!z || !c) return null;
  const r = z.getBoundingClientRect(); if (r.width < 4) return null;
  const w = document.createElement('div');
  w.className = [...z.classList].filter(k => !/^(aim-|zone-pick)/.test(k)).join(' ') + ' fly-zone';
  { const was = [c.faceUp, c.position, c.zone]; c.faceUp = true; c.position = def ? 'def' : 'atk'; c.zone = 'mzone'; try { w.innerHTML = cardHtml(uid, { field: true }); } finally { [c.faceUp, c.position, c.zone] = was; } }
  const el = w.firstElementChild; if (!el) return null;
  el.classList.remove('sel', 'can', 'picked', 'back'); el.style.visibility = ''; Object.assign(el.style, { width: '100%', height: '100%', boxSizing: 'border-box' }); el.removeAttribute('data-uid'); el.removeAttribute('aria-label'); el.setAttribute('aria-hidden', 'true'); // 卓の外の層では、マスの大きさの決まりが届かない。マスいっぱいに描く
  Object.assign(w.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', margin: 0, zIndex: 2, pointerEvents: 'none', visibility: 'hidden' }); // 蘇生の3Dが降り終わってから見せる
  flyLayer().appendChild(w); landGhosts.set(uid, w);
  const follow = () => { if (landGhosts.get(uid) !== w) return; const q = z.getBoundingClientRect(); if (q.width >= 4) Object.assign(w.style, { left: q.left + 'px', top: q.top + 'px', width: q.width + 'px', height: q.height + 'px' }); requestAnimationFrame(follow); };
  requestAnimationFrame(follow); // 卓の傾き（演出45度→ふだん26度）が変わっても、マスに付いていく
  return w;
}
/** 残り表88：発動した札（罠・魔法）の要素が、前の盤のまま裏の絵だった時、その要素を表の絵に描きかえる（要素はそのまま。あとの3Dが同じ要素を隠す・測るため） */
function faceUpInPlace(el, uid) {
  const c = S && S.cards[uid]; if (!el || !c || !el.classList.contains('back')) return;
  const was = [c.faceUp, c.zone]; c.faceUp = true; if (!['szone', 'fzone', 'mzone', 'emz'].includes(c.zone)) c.zone = 'szone';
  const t = document.createElement('div'); try { t.innerHTML = cardHtml(uid, { field: true }); } finally { [c.faceUp, c.zone] = was; }
  const n = t.firstElementChild; if (!n) return;
  const vis = el.style.visibility; el.className = n.className; el.innerHTML = n.innerHTML; el.style.cssText = n.style.cssText; el.style.visibility = vis;
}
function landGhostOff(uid) { const w = landGhosts.get(uid); if (w) { w.remove(); landGhosts.delete(uid); } }
function actGhostOff(uid) { const w = actGhosts.get(uid); if (w) { w.remove(); actGhosts.delete(uid); } }
const WHERE_PHRASE = { hand: '手札から', gy: '墓地から', banished: '除外ゾーンから', deck: 'デッキから', extra: 'EXデッキから', mzone: '場のモンスターゾーンで', emz: '場のEXモンスターゾーンで', szone: '場の魔法・罠ゾーンで', fzone: '場のフィールドゾーンで' };
/** 「「カード名」が手札から発動」の1行（相手の発動で、場所が分かる時だけ。発動したカード以外は書かない） */
function whereLine(uid, player) {
  const w = WHERE_PHRASE[actFrom.get(uid)];
  if (!w || !isRemote(player) || !S || !S.cards[uid]) return '';
  return `<div class="ask-where"><b>「${esc(defOf(S, uid).name)}」</b>が<b>${esc(w)}</b>発動</div>`;
}
/** 136番（先輩 12-24「ラヴァ・ゴーレムのダメージが相手のLPに入らない」）：ルールどおりダメージが0になった時（チキンレース・一時休戦など）、何で0になったかを知らせる。
 *  LPが動くはずの順番（seqStep 'lp'）に並べて出す（結果が先にならない・1つずつ） */
function noteZeroDamage(prev, next) {
  const lines = (next.log || []).slice((prev.log || []).length).filter(l => l && /ダメージは0になった$/.test(l.text || ''));
  if (!lines.length) return;
  let why = '';
  if ((next.lingering || []).some(l => l.type === 'noDamage' && l.turn >= next.turn)) why = '一時休戦';
  else for (const c of Object.values(next.cards)) { if (c.faceUp && ['szone', 'fzone', 'mzone'].includes(c.zone) && SCRIPTS[c.code] && SCRIPTS[c.code].damageZeroFor) { why = (CARD_POOL[c.code] || {}).name || ''; break; } }
  const msg = lines.map(l => WHO(l.text).replace(/になった$/, 'になりました')).join('・') + (why ? `（「${why}」の効果）` : '');
  if (fxMode() === 'none') { toast(msg); return; }
  seqStep('lp', 600).then(() => toast(msg));
}
function noteOppActivations(prev, next) {
  if (!cpuMode() && !netMode()) return; // 1台で2人の対戦は、相手の区別が無いので出さない
  for (const x of next.anim || []) {
    // 131番の残り（先輩 12-24「こちらが効果を確認し、処理ボタンを押してから演出に入って」）：自分の発動も、効果の処理を始める時に、相手の発動と同じ読む窓（［処理へ］）を出す。
    //   151番（先輩 12-24 14:46「全てのカードの効果発動時に効果の確認の窓を必ず出す。全ての演出はその窓を閉じた後」）：3Dの無い札（モンスター効果・リバース・誘発も）・演出なしの時も出す（裏の間は出さない）。
    //   窓が残る間は、自分の選ぶ物（扇・マス・3Dの中の選び）も描かない（askFront）。3Dは門 fx3dGate、3Dの無い札は演出の列の read が［処理へ］まで待つ
    if (x.seq > (prev.animSeq ?? 0) && x.kind === 'resolve' && !isRemote(x.player) && next.cards[x.uid] && !(typeof document !== 'undefined' && document.hidden) && !askNotes.some(n => n.uid === x.uid)) askNotes.push({ uid: x.uid, player: x.player, seq: x.seq, own: true });
    { const lk = x.seq > (prev.animSeq ?? 0) && x.kind === 'negate' && (prev.chain || []).find(c => c.uid === x.uid && !isRemote(c.player)); if (lk && next.cards[x.uid] && !(typeof document !== 'undefined' && document.hidden) && !askNotes.some(n => n.uid === x.uid)) askNotes.push({ uid: x.uid, player: lk.player, seq: x.seq, own: true, neg: true }); } // 151番の残り①：自分の発動が無効にされた時（神の宣告など・処理の記録 'resolve' が来ない）も、自分の窓を出す
    if (x.seq > (prev.animSeq ?? 0) && x.kind === 'lp' && x.cost && x.amount > 0) { const a = [...(next.anim || [])].reverse().find(y => y.kind === 'activate' && y.seq < x.seq); if (a) { const l = costPay.get(a.uid) || []; l.push({ p: x.player, amount: x.amount }); costPay.set(a.uid, l); } }
    if (x.seq <= (prev.animSeq ?? 0) || x.kind !== 'activate' || !isRemote(x.player)) continue;
    const pc = prev.cards[x.uid];
    if (pc) actFrom.set(x.uid, pc.zone); // 発動の前にいた場所（手札から発動した魔法は、いまは場にいる）
    if (x.at !== undefined) actAt.set(x.uid, { player: x.player, at: x.at });
    if (typeof bgHidden !== 'function' || !bgHidden()) askNotes.push({ uid: x.uid, player: x.player, seq: x.seq });
    else hiddenActs.push(defOf(next, x.uid).name); // 裏の間の発動は、表に戻った時に1回まとめて知らせる（残り表73番）
  }
}
/** 読む窓を出してよいか。相手が対象などを選んでいる途中は待つ（先に出すと、応答の窓で同じカードがもう1回出る） */
/** オンラインの相手の行動を、前の動きが見え終わってから SEQ_GAP あけて写す（12-24 ルール係：CPUの番と同じ見え方。相手の番の間は自分は操作できないので、写すのを待っても押せない時間は増えない） */
const netPaceQ = []; let netPaceT = null;
function netPace() {
  if (netPaceT || !netPaceQ.length || humanHidden()) return; // 自分の画面が隠れている間は写さない（戻ったら続きから。12-24 先輩）
  const w = bgHidden() || fxMode() === 'none' ? 0 : visEnd() + SEQ_GAP - performance.now();
  if (w > 30) { netPaceT = setTimeout(() => { netPaceT = null; netPace(); }, w); return; }
  const q = netPaceQ.shift(); if (net && net === q.n) { commit(q.st); render(); } // 別の対戦に移っていたら写さない
  if (netPaceQ.length) netPaceT = setTimeout(() => { netPaceT = null; netPace(); }, 30);
}
/** 157番（12-25 門B：子の画面を隠して戻した後、親 battle・子 main1 にずれて決着しなかった）：通信の部品の最新の盤面（net.link.state）をそのまま写す時は、
 *  待ち並びに残った相手の古い盤面を捨てる（最新の盤面にもう入っている。残すと後から写って、盤面が前に戻る） */
function netPaceDrop() { clearTimeout(netPaceT); netPaceT = null; netPaceQ.length = 0; }
/** 157番の守り（12-26 即時修正担当4代目・1秒ごと）：①表なのに自分の欄が「閉じています」のまま（書きこみが届かなかった等）なら書き直す
 *  ②待ち並びが空・写す待ちも無いのに、画面の盤面が通信の部品の最新とちがうまま2秒続いたら、最新をふつうの写し方（netPace）で写す（盤面が前に戻ったままにしない） */
let netLag = null, netLagN = 0;
function netGuard157() {
  const L = net && net.link; if (!L) return;
  if (L.setHidden && !humanHidden()) try { L.setHidden(false); } catch (e) { console.error(e); } // 同じなら何もしない（書かない）
  const st = L.state;
  if (!st || S === st || humanHidden() || netPaceT || netPaceQ.length || fxN > 0) { netLag = null; netLagN = 0; return; }
  if (netLag !== st) { netLag = st; netLagN = 0; }
  if (++netLagN < 2) return;
  console.warn('オンライン：画面の盤面が通信の部品の最新とちがうまま2秒。最新を写します（157番の守り）');
  netLag = null; netLagN = 0; netPaceQ.push({ st, n: net }); netPace();
}
function netPaceFlush() { clearTimeout(netPaceT); netPaceT = null; while (netPaceQ.length) { const q = netPaceQ.shift(); if (net && net === q.n) commit(q.st); } if (net) render(); }
function noticeReady() { return askNotes.length > 0 && !(S && S.pending && isRemote(S.pending.request.player)); }
/** 答えや確認を求める物は、画面にいつも1つだけ（12-24 先輩「ライコウと収縮の窓がダブってる」）。
 *  見せる順：相手の発動を読む窓（［処理へ］）→ 効果の処理 → 自分の選ぶ物（光る札・マス・扇・選ぶ窓）。
 *  読む窓が残っている間は、自分の選ぶ物を1つも描かない・押させない（組み合わせごとのつぎはぎをやめ、選ぶ物はみな、ここを通る） */
function askFront() { return (typeof readWait !== 'undefined' && !!readWait) || noticeReady(); }
function commit(next) {
  fxm.a++;
  const prev = S;
  S = next;
  // 場の見た目が変わる効果（裏返し・攻守の変化・コントロール・場へ出る/出ていく）は、画面を更新した所から見え始める。使った札が墓地へ行くのは、それが見え終わってから
  if (prev && fxMode() !== 'none') {
    const onB = z => ['mzone', 'emz', 'szone', 'fzone'].includes(z), used = new Set((next.anim || []).filter(e => e.kind === 'resolve').map(e => e.uid));
    let ch = false;
    for (const u of Object.keys(next.cards)) {
      const n = next.cards[u], o = prev.cards[u]; if (!o || used.has(Number(u)) || used.has(u)) continue;
      if ((onB(n.zone) || onB(o.zone)) && (n.zone !== o.zone || n.faceUp !== o.faceUp || n.position !== o.position || n.controller !== o.controller || (onB(n.zone) && (defOf(next, u).atk !== defOf(prev, u).atk || defOf(next, u).def !== defOf(prev, u).def)))) { ch = true; break; }
    }
    if (ch) { const t = performance.now(); fxmFx('board', null, t, t + 600); }
  }
  if (prev && prev.winner === null && next.winner !== null) reportResult(prev, next);
  if (prev) play(soundsFor(prev, next));
  if (prev) noteOppActivations(prev, next);
  if (prev) noteZeroDamage(prev, next); // 136番：ダメージが0になった時の知らせ
  if (prev) noteOppWait(prev, next);
  if (prev) queueBattleFx(prev, next);
  if (prev) queueMoves(prev, next);
  if (prev) { narrate(prev, next); phaseCue(prev, next); }
  if (prev && selected !== null && next.cards[selected] && next.cards[selected].zone === 'hand' && (prev.turn !== next.turn || (!isRemote(actorOf(prev)) && isRemote(actorOf(next))))) selected = null; // 残り表43番：ターンが変わった・相手の番になったら、持ち上げた手札を下ろす
  // No.10：ネクロバレーで効果が無効になった時は、帯で理由を出す（発動はできて、処理の時に墓地のカードへ及ぶ部分だけ無効。公式Q&A [10691]）。演出を切っていても出す
  if (prev) for (const x of (next.anim || []).filter(a => a.seq > (prev.animSeq ?? 0))) if (x.kind === 'negate' && x.by != null && next.cards[x.uid] && next.cards[x.by]) { const m = `「${defOf(next, x.uid).name}」の効果は、「${defOf(next, x.by).name}」の効果で無効になりました（墓地のカードには効果が及びません）`, u = x.uid, t0 = performance.now(); const go = () => { if (((readWait && readWait.n.uid === u) || askNotes.some(n => n.uid === u)) && performance.now() - t0 < 20000) { setTimeout(go, 150); return; } toast(m); }; go(); } // 89番の戻り（画面係X 7代目 12-30・門A10 664）：結果が先・窓と重なる → 窓の後
}

/* ---------- 攻撃の演出：演出の間は画面の更新とCPUの手番を止め、終わったら続ける ---------- */
let boardHeld = false; // No.35：演出の間、盤面の高さの変更を待たせている
let fxN = 0;   // 再生中の演出の数（0 になった時だけ画面を更新する。演出が重なっても途中で描き直さない）
/** 演出の間は、画面のどこを押しても何も起きないようにする（MASTER：途中で飛ばす操作もなし） */
function fxBlock() { const r = ROOT && ROOT.querySelector('.droot'); if (r && r.classList.contains('fx-busy') !== fxN > 0) { r.classList.toggle('fx-busy', fxN > 0); if (HN && typeof hnBarSync === 'function') try { hnBarSync(); } catch { /* 楕円がまだ無い */ } } { const ts = ROOT && ROOT.querySelector('#thinkSay'); if (ts) ts.style.visibility = fxN > 0 && !(typeof oppHolding !== 'undefined' && oppHolding) ? 'hidden' : ''; } /* 12-24 残り表89：自分のチェーンの処理が見えている間は「考え中…」を出さない（CPUは演出の間は考えていない） */ const zt = ROOT && ROOT.querySelector('.zone-tip'); if (zt) zt.style.visibility = fxN > 0 && !(S && S.pending) ? 'hidden' : ''; /* マス・札を選ぶ案内の吹き出しは、選ぶのを待っている間は出す。選び終わって演出が続く間だけ隠す（描き直すまで残っていた） */ try { if (typeof fxPlugin !== 'undefined') fxPlugin.linkHide?.(fxN > 0 || !!fxPlugin.casting?.()); fxPlugin.chainHide?.(fxN > 0 || !!fxPlugin.casting?.()); } catch { /* 隠すのは任意 */ } if (fxN === 0 && boardHeld) { boardHeld = false; measureBottom(); } } // No.35：演出の間に止めておいた盤面の高さを、演出が終わったら合わせる
/** 召喚・攻撃・カードの演出の間（引く・手札に加える演出は除く）：スマホを横にした時は、盤面にかぶる手札を下へしまう */
/**
 * 演出の記録（見張り用・COLOの道具が読む）：演出が始まるたびに { t, kind, uid, ... } を1件。最大2000件で古いのから消える。
 * kind：glow（元の場所で光る）／soul（墓地・除外で光る）／sig（専用演出。dest＝巻きこまれるカード）／fly（カードが飛ぶ。from・to＝置き場）／summon／battle／render（盤面を描き直した）。
 * 記録をつけるだけで、演出の中身や順番は変えない。window.__duel.fxLog で読み、__duel.fxLogClear() で空にする
 */
const fxLog = [];
/* 使った魔法・罠は、効果の動きが全部見え終わってから、少し間を置いて墓地へ（先輩 12-17「如何なる時も」）。
 * fxm＝点検が数える記録：fx＝効果の動き（始まり・終わり）／gr＝墓地へ行き始めた時／a＝何手目か */
const STAGE_GAP = 1500; // 12-22 先輩：効果の流れ（発動→名前→選ぶ→チェーン→処理→墓地）は、段と段のあいだを約1.5秒あける。全部の札に共通
const SPENT_GAP = STAGE_GAP;
/** 攻撃宣言のあと、読める間を置いてから割れる（先輩 12-17）。battleHold＝宣言を見せ始めた時刻と、その戦闘で壊れうる札 */
const BATTLE_GAP = 800;
let battleHold = null;
const fxmBreak = (uid, t0) => { fxm.br ||= []; fxm.br.push({ uid, gap: Math.round(performance.now() - t0) }); if (fxm.br.length > 100) fxm.br.shift(); };
async function battleWait(uid) {
  if (!battleHold || !battleHold.uids.has(uid) || fxMode() === 'none') return;
  const t0 = battleHold.t0; // 残り表106・107（12-24）：待つ間に battleHold が消える（クリッター・墓守の召喚師など、戦闘で墓地へ行った時の効果の描き直し）。先に覚えてから待つ
  const w = BATTLE_GAP - (performance.now() - t0);
  if (w > 0) await new Promise(res => setTimeout(res, w));
  await seqStep('break', 700);
  fxmBreak(uid, t0);
}
const fxm = (globalThis.__fxm = { fx: [], gr: [], a: 0 });
/* ===== 1つの順番の列（先輩 12-17）：動きは、前の動きが終わってから SEQ_GAP（約0.8秒）あけて始める。セリフは読み終わるまで列を止める。
 * seq.log＝点検が数える記録 { k, s, e }（始まり・終わり）。seqStep が待ってから始め、seqFin で終わりを記す */
const SEQ_GAP = 800;
/** 効果の流れの段（効果の動き・墓地へ・効果で壊れる・特殊召喚）は、前の段が終わってから STAGE_GAP あけて始める。ドロー・フェイズ・セリフなどは今までの SEQ_GAP */
// 145番（先輩 12-24「中央UIのLPのダメージ計算または表記が遅いです」）：LPの数字は、ダメージが入った動き（攻撃が当たる・効果の処理）の終わりから LP_GAP だけあけて、すぐ数え始める（前は0.8秒あけて0.6秒かけていた）
const LP_GAP = 0, LP_MS = 380, LP_HIT = 60; // 先輩 14:20「当たった瞬間（おすすめ）」：攻撃が当たった瞬間（ダメージの数字が出る＝'damage' の始まり）から LP_HIT で数え始める。効果は光が着いた所＝効果の動きの終わりから
const DRAW_GAP = 250; // 146番（先輩 15:00「引く動きを短くする」）：相手のターンの初めのドローは、前の動きから0.25秒で引き始める（前は帯の0.8秒＋0.25秒）
const gapOf = k => k === 'wban' ? -400 : (k === 'effect' || k === 'grave' || k === 'speech') ? STAGE_GAP : k === 'lp' ? LP_GAP : k === 'odraw' ? DRAW_GAP : SEQ_GAP;
const seq = (globalThis.__seq = { end: 0, log: [], q: Promise.resolve() });
async function seqStep(k, nominal, skip = null) {
  const last = seq.log[seq.log.length - 1];
  if (last && last.k === k && performance.now() - last.s < 250) return last; // 同時に動く1つのまとまり（相打ちの2枚など）は1つの動き
  // 順番待ち：前の動きが終わる（seqFin）まで待ち、そのあと SEQ_GAP あけて始める。2つの流れが同時に来ても1つずつ
  const prevQ = seq.q; let release; seq.q = new Promise(res => { release = res; });
  await prevQ;
  if (skip && skip()) { const t = performance.now(); release(); return { k, s: t, e: t, release }; } // 227番：番が来た時にもう見せない物（決着の後のセリフ）は、間も長さも取らずに次へ譲る
  const stg = k === 'effect' || k === 'grave' || k === 'speech'; // 効果の流れの段は、チェーンの確認を終えてからも STAGE_GAP あける（先輩 12-22：1.5秒より短い所をなくす）
  const hit = k === 'lp' ? [...seq.log].reverse().find(x => x.k === 'damage' && performance.now() - x.s < 1500) : null; // 145番：攻撃が当たった直後のLPは、当たりの動きの余韻を待たずに数え始める（当たる前には動かない）
  const w = (hit ? hit.s + LP_HIT : Math.max(seq.end + gapOf(k), stg ? readDoneAt + STAGE_GAP : 0)) - performance.now();
  if (w > 0 && fxMode() !== 'none') await new Promise(res => setTimeout(res, w));
  const en = { k, s: performance.now(), e: null, release };
  if (k === 'effect' || k === 'grave' || k === 'speech') fxRec('stage', null, { key: k === 'effect' ? 'resolve' : k === 'speech' ? 'name' : 'grave' }); // 点検用：各段の始まりの時刻（12-22）
  seq.log.push(en); if (seq.log.length > 300) seq.log.shift();
  if (nominal) { en.e = en.s + nominal; seq.end = Math.max(seq.end, en.e); release(); } else setTimeout(release, 30000); // 終わりを知らせ忘れても、30秒で次へ
  return en;
}
function seqFin(en) { if (!en || en.e !== null) return; en.e = performance.now(); seq.end = Math.max(seq.end, en.e); en.release?.(); }
function seqMark(k, ms) { const s = performance.now(); seq.log.push({ k, s, e: s + ms }); seq.end = Math.max(seq.end, s + ms); if (seq.log.length > 300) seq.log.shift(); } // 待たせず、記録だけ（宣言・セリフ）
const fxmFx = (k, uid, s, e) => { fxm.fx.push({ a: fxm.a, k, uid: uid ?? null, s, e: e ?? performance.now() }); if (fxm.fx.length > 400) fxm.fx.shift(); };
const fxmGrave = uid => { fxm.gr.push({ a: fxm.a, uid, t: performance.now() }); if (fxm.gr.length > 200) fxm.gr.shift(); };
/** 効果の動きが終わってから SPENT_GAP 経つまで待つ（もう経っていれば待たない） */
async function spentGap(uid) {
  if (fxMode() === 'none') return;
  const now = performance.now(), ends = fxm.fx.filter(x => (x.uid == null || x.uid === uid) && x.e > now - 10000 && x.s < now).map(x => x.e); // 何手目かでなく時間で見る（途中で返事の手が挟まっても効く）
  const w = ends.length ? SPENT_GAP - (now - Math.max(...ends)) : 0;
  if (w > 0) await new Promise(res => setTimeout(res, w));
  await seqStep('grave', 700);
}
function fxRec(kind, uid, extra) { fxLog.push({ t: performance.now(), kind, uid: uid ?? null, ...(extra || {}) }); if (fxLog.length > 2000) fxLog.splice(0, fxLog.length - 2000); }
/** No.26：専用演出の場所は、発動した時に測っておく。演出が始まるまでに盤面が動いた（手札が閉じた等）時は、カードの写しが元のマスからずれて見えるので、盤面が動いた分だけ全部の場所をずらす */
function followBoard(info) {
  const b = ROOT && ROOT.querySelector('#board'); if (!b || !info || !info.board) return;
  if (typeof tilting === 'function' && tilting()) return; // 盤面が傾いていく途中は、まだ測り直さない
  const r = b.getBoundingClientRect(), dx = r.left - info.board.left, dy = r.top - info.board.top;
  if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
  const seen = new Set();
  const card = c => { if (!c || !c.rect || seen.has(c)) return; seen.add(c); const q = c.rect; c.rect = { left: q.left + dx, top: q.top + dy, right: q.right + dx, bottom: q.bottom + dy, width: q.width, height: q.height, x: q.left + dx, y: q.top + dy }; };
  const pt = o => { if (o && typeof o.x === 'number' && typeof o.y === 'number' && !seen.has(o)) { seen.add(o); o.x += dx; o.y += dy; } };
  [info.self, info.att, info.target].forEach(card);
  [info.dest, info.opp, info.mons, info.traps].forEach(list => (list || []).forEach(card));
  [info.land, info.deck, info.gy, info.hand, ...(info.dest || []).map(c => c.ban)].forEach(pt);
  const B = info.board;
  info.board = { ...B, left: B.left + dx, right: B.right + dx, cx: B.cx + dx, top: B.top + dy, bottom: B.bottom + dy, cy: B.cy + dy, myMonY: B.myMonY + dy, oppMonY: B.oppMonY + dy, myStY: B.myStY + dy };
}
/** 斜めの盤面：演出の間は45度、終わったら26度（web/board-tilt.js） */
function boardPlay(on) { return tiltTo(ROOT && ROOT.querySelector('#board'), on); }
function fxStage(on) { const r = ROOT && ROOT.querySelector('.droot'); if (r) r.classList.toggle('fx-stage', on); }
const fxMode = () => bgHidden() ? 'none' : ($('#fxMode') && $('#fxMode').value) || 'full'; // 裏のタブの間は演出なし（残り表73番）
/** 演出の差しこみ口（12-11）：表（fx-table.js）にあるカードだけ、完成した演出を出す。出せない時は演出なしで進む。docs/fx-plugin.md */
const fxPlugin = createFxPlugin({ cardImg, backImg });
/* デモ版（demo3d）はカードの3Dを自分で重ねる。同じ描く場を使うので、卓の分も描くと途中で打ち切られて、終わりの知らせが来ないまま止まる。
 * デモ版では卓の分を描かず「出せた」ことにする（選んだ札の合図が要る分だけは「出せていない」） */
const pluginFx = fxPlugin.tryPluginFx;
fxPlugin.setOnLoaded?.(() => { if (typeof glowSync === 'function') { glowSync(); linkSync(); } }); // 光の部品を初めて読み終えた時に、いまの盤へ出し直す
fxPlugin.tryPluginFx = (root, info) => globalThis.__demoOwnFx ? Promise.resolve(!info.deckPick) : pluginFx(root, info);
fxPlugin.warm([]); // 一覧表だけ先に読む（待たせる演出を決める時に has() が答えられるように）
let pendingSummons = [];   // 画面を更新した後に再生する召喚の演出
let lastActZone = null; // 自分が発動した時に選んだマス（その場で処理まで進むと、次の盤面には残らないので覚えておく）
let castNowList = [];   // 発動と処理が同じ1回で届いた札の発動の演出（カードの移動の始まりの場所を合わせる）
/** 発動の演出に渡す中身。出せない時（表に無い・手札や伏せ札からの魔法、伏せた罠の発動でない・重い端末・演出なし）は null */
function castOf(prev, next, x) {
  if (fxMode() === 'none' || typeof fxPlugin === 'undefined' || !x.card || !prev.cards[x.uid] || !next.cards[x.uid]) return null;
  const pc = prev.cards[x.uid], nc = next.cards[x.uid], d = defOf(next, x.uid), fromSet = (pc.zone === 'szone' || pc.zone === 'fzone') && !pc.faceUp;
  // 表で場にある札の効果発動（永続魔法・フィールド魔法・場のモンスターの効果）：その場所で出す（動かさない）。手札・墓地のモンスター効果は、まだ置き場が無いので今まで通り
  const onField = pc.faceUp && (d.kind === 'monster' ? pc.zone === 'mzone' : pc.zone === 'szone' || pc.zone === 'fzone');
  if (!(d.kind === 'spell' ? pc.zone === 'hand' || fromSet || onField : d.kind === 'trap' ? fromSet || onField : onField) || !fxPlugin.castReady?.(d.name, d.kind, true)) return null;
  // 持ち主と発動した人が違う札（相手のチキンレースなど）は、札のあるマス（持ち主のマス）で出す
  const at = c => c.zone === 'fzone' ? `${c.controller}:fz:0` : c.zone === 'szone' && c.index !== null ? `${c.controller}:st:${c.index}` : c.zone === 'mzone' && c.index !== null ? `${c.controller}:mz:${c.index}` : null; // フィールド魔法は、フィールドゾーンのマスに置く
  let zone = onField ? at(pc) : at(nc) || (fromSet ? at(pc) : null);
  if (!zone) { // もう墓地へ行った：選んだマス。無ければ、空いているマスの真ん中寄り（専用演出が札を描く所と同じ順）
    const row = prev.players[pc.controller].szone, chosen = lastActZone && lastActZone.uid === x.uid && row[lastActZone.zone] === null ? lastActZone.zone : [2, 1, 3, 0, 4].find(k => row[k] === null);
    zone = `${pc.controller}:st:${chosen ?? 2}`;
  }
  return { uid: x.uid, player: x.player, me: x.player === ME(), code: nc.code, d, kind: d.kind === 'trap' ? 'trap' : 'spell', zone, from: null, fromSet, onField, speed: fxMode() === 'short' ? 2 : 1 };
}
/** 効果発動の光（先輩 12-16）：チェーンの窓が出ている間、チェーンに乗った札の縁が光り続ける。魔法＝緑・罠＝赤紫・モンスター効果＝橙。
 *  札の中身は渡さない（伏せ札も裏のまま）。発動の演出（cast）を出している札には重ねない。処理が始まる時（glowEnd）に消える */
const gyGlow = new Set(); // 墓地で光っている札の番号
const gyGlowOff = uid => { gyGlow.delete(uid); ROOT.querySelectorAll(`[data-uid="${uid}"].gy-glow`).forEach(e => e.classList.remove('gy-glow', 'k-mon', 'k-trap', 'k-spell')); };
function glowSync() {
  if (typeof fxPlugin === 'undefined' || !fxPlugin.glow || !S || fxMode() === 'none' || globalThis.__demoOwnFx || fxN > 0) return;
  const live = new Set();
  if (S.winner === null) {
    for (const l of S.chain || []) if (!l.negated && glowOn(l.uid)) live.add(l.uid);
    if (noticeReady() && askNotes[0] && glowOn(askNotes[0].uid)) live.add(askNotes[0].uid); // 「確認した」の窓（相手の発動）が出ている間
  }
  for (const u of fxPlugin.glowUids?.() || []) if (!live.has(u)) fxPlugin.glowStop(u);
  for (const u of [...gyGlow]) if (!live.has(u)) gyGlowOff(u);
}
/** その札の光を始める（場にいる札だけ。発動の演出が光と霧を出している札には重ねない）。光っている（これから光る）なら true */
function glowOn(uid) {
  try {
    const c = S && S.cards[uid]; if (!c || !['mzone', 'emz', 'szone', 'fzone', 'hand', 'gy'].includes(c.zone)) return false;
    const at = c.zone === 'hand' ? 'hand' : c.zone === 'gy' ? 'grave' : null; // 手札・墓地で発動するモンスター効果：その場所で光らせる
    const d = defOf(S, uid), cast = fxPlugin.casting?.();
    if ((cast && cast.uid === uid) || glowDone.has(uid)) return false; // 発動の演出（置く→発動時エフェクト）を出した札には、縁の光を重ねない（分担：手札・伏せ札から発動＝発動の演出／場に出ている札・モンスターの効果＝縁の光）
    if (at === 'grave') { // 墓地の札：立体の光ではなく、束の一番上の札そのものを光らせる（先輩 12-21：重ねた枠がずれた）
      const el = ROOT.querySelector(`#board [data-pile="${c.owner}:gy"] [data-uid="${uid}"]`); gyGlow.add(uid);
      if (el) { el.classList.add('gy-glow', d.kind === 'monster' ? 'k-mon' : d.kind === 'trap' ? 'k-trap' : 'k-spell'); } return true;
    }
    fxPlugin.glow(ROOT, { uid, kind: d.kind === 'monster' ? 'monster' : d.kind === 'trap' ? 'trap' : 'spell', owner: at === 'hand' ? c.owner : at === 'grave' ? c.owner : c.controller, ...(at ? { at } : {}) });
    return true;
  } catch { return false; }
}
/** その札の光を消す。光っていた時は true */
function glowEnd(uid) { try { if (gyGlow.has(uid)) { gyGlowOff(uid); return true; } if (typeof fxPlugin !== 'undefined' && fxPlugin.glowHas?.(uid)) { fxPlugin.glowStop(uid); return true; } } catch { /* 消すのは任意 */ } return false; }
/** つながりの光の組（先輩 12-16「つながりの光」）：場にある間ずっと、付けた札と付けられたモンスターを結ぶ。エンジンのデータから決める：
 *  buff は札の効果そのもので決める（先輩 12-16：未来融合がバフ扱いになっていた）。置き場所や持ち主では決めない：
 *  ・true（強くする）＝攻守を上げる札（aura：デーモンの斧・団結の力・ユニオンなど）と、モンスターが自分の効果で装備した札（equipBy：サクリファイス・サイバー・ダーク）
 *  ・false（弱める）＝効果を無効にする・攻撃や表示形式の変更を止める札（化石発掘・六芒星の呪縛）
 *  ・null（結びつくだけ）＝どちらでもない札（未来融合・リビングデッドの呼び声・正統なる血統・早すぎた埋葬・戦線復活の代償・D・D・R）。線と縁の光だけで、炎と矢印は出さない
 *  どちらかが場を離れた（serial が変わった）組は出さない。札の中身は渡さない */
function linkPairs(s) {
  const sign = c => { const x = SCRIPTS[c.code] || {}; return x.negatesMonster || x.forbidsAttack || x.forbidsPositionChange ? false : x.aura ? true : null; };
  const onF = c => c && ['mzone', 'emz'].includes(c.zone), st = c => c && ['szone', 'fzone'].includes(c.zone), out = [];
  for (const k of Object.keys(s.cards)) {
    const c = s.cards[k]; if (!st(c)) continue;
    if (c.equippedTo !== null && c.equippedTo !== undefined) {
      const t = s.cards[c.equippedTo];
      if (onF(t) && t.serial === c.equipSerial) out.push({ from: { uid: c.uid, owner: c.controller }, to: { uid: t.uid, owner: t.controller }, buff: c.equipBy ? true : sign(c) });
    } else if (c.link !== null && c.link !== undefined && c.faceUp) {
      const t = s.cards[c.link];
      if (onF(t) && t.serial === c.linkSerial) out.push({ from: { uid: c.uid, owner: c.controller }, to: { uid: t.uid, owner: t.controller }, buff: sign(c) });
    }
  }
  return out;
}
/** チェーンの演出（先輩 12-16）：チェーンが2つ以上になった時から、乗った札ごとに回る鎖と立体の番号（チェーン1だけで終わる時は出さない）。
 *  処理が1つ進むごとに鎖がほどけ、全部終わったら消える。場にいない札（手札から発動など）には付かない。札の中身は渡さない。3D演出の間は隠す */
function chainSync() {
  if (typeof fxPlugin === 'undefined' || !fxPlugin.chain || !S || fxMode() === 'none' || globalThis.__demoOwnFx || fxN > 0) return;
  try {
    fxPlugin.chainHide?.(!!fxPlugin.casting?.());
    const ch = S.winner === null ? S.chain || [] : [];
    fxPlugin.chain(ROOT, ch.length >= 2 || (ch.length && fxPlugin.chainOn?.()) ? ch.map((l, i) => ({ uid: l.uid, owner: S.cards[l.uid].controller, n: i + 1 })) : []);
  } catch { /* 演出は任意 */ }
}
/** つながりの光を今の卓に合わせる（render の最後）。3D演出の間は出さない・隠す（3D演出が優先） */
function linkSync() {
  if (typeof fxPlugin === 'undefined' || !fxPlugin.link || !S || fxMode() === 'none' || globalThis.__demoOwnFx || fxN > 0) return;
  try {
    fxPlugin.linkHide?.(!!fxPlugin.casting?.());
    fxPlugin.link(ROOT, S.winner === null ? linkPairs(S) : []);
  } catch { /* 光は任意 */ }
}
let castHold = null; // 処理まで一度に届いた札の発動の演出 { uid, s }：その盤面の間は、専用演出へ渡すまで消さない
/** こちらが選ぶ番（対象・マス・チェーンするか）か */
const castAsked = () => !isRemote(actorOf(S)) && (!!S.pending || (S.chain.length > 0 && (noticeReady() || !shouldAutoPass())));
/** 発動の演出（3D・置いた所で光と霧が流れ続ける）を今の卓に合わせる：チェーンから外れた・無効になった札は消す。相手の返事を待つ間だけ字を出す（12-13） */
function castSync() {
  const c = typeof fxPlugin !== 'undefined' && fxPlugin.casting?.(); if (!c) return;
  if (castPick && S.pending !== castPick.p) { castPick = null; try { fxPlugin.castChooseCancel?.(); } catch { /* 無くてもよい */ } } // 画面の押しで選び終わった時も、3Dの中の案内の帯を消す（CPUの「考え中」と重ならない）
  if (!(castHold && castHold.uid === c.uid && castHold.s === S)) {
    const card = S && S.cards[c.uid], link = S && (S.chain || []).find(l => l.uid === c.uid);
    const alive = !!card && S.winner === null && card.faceUp && ['szone', 'fzone', 'mzone'].includes(card.zone) && (link ? !link.negated : !!(S.pending || (dimWait && dimWait.uid === c.uid)));
    if (!alive) { fxPlugin.castEnd(); return; }
  }
  fxPlugin.castWait(!isRemote(c.player) && (isRemote(actorOf(S)) || oppWaiting()));
  if (!oppWaiting() && castAsked()) { fxPlugin.castAsk?.(); if (S.pending && !isRemote(S.pending.request.player)) { clearTimeout(thinkShowT); setThinking(false); } castPickStart(c); } // 選ぶ番の時は、ダブルタップの聞き手が指を受け止めないように
}
/** 発動の光と霧が動く間に、対象（盤の札）を1回だけ選ぶ（先輩 12-21：サイクロン・死者蘇生など）。3Dで選べない時は、画面上のダイヤ（renderZonePick）のまま */
let castPick = null; // { p: S.pending, opts }：いま3Dの中で選んでいる
/** 墓地の札を選ぶ（死者蘇生・リビング・早すぎた）：発動の光と霧の中に、墓地の札の絵を並べ、ダイヤで1枚選ぶ。使えなければ false（従来の扇） */
function castPickGy() {
  return false; // 残り表220（先輩 12-31 14:58「これだと小さすぎてどれがどのカードだかわからない」）：墓地の札を発動の光の中（盤の上）に小さく並べる形はやめ、大きい札を横に送って窓のボタンで選ぶ扇（hnFan）で選ぶ
  /* eslint-disable no-unreachable */
  try {
    if (castPick && castPick.p === S.pending) return true;
    const r = S.pending && S.pending.request, c = typeof fxPlugin !== 'undefined' && fxPlugin.casting && fxPlugin.casting();
    if (!r || !c || netMode() || fxSoon() || r.kind !== 'cards' || r.min !== 1 || r.max !== 1 || fanSrc(r) !== 'pile' || !fxPlugin.castChoose || !r.options.every(u => S.cards[u] && S.cards[u].zone === 'gy')) return false;
    const p = S.pending, opts = r.options.slice();
    const items = opts.map(u => { const d = defOf(S, u); return { face: cardImg(d, d.atk, d.def), side: S.cards[u].owner === ME() ? 'own' : 'foe' }; });
    const ok = fxPlugin.castChoose(items, i => { castPick = null; if (S.pending === p) run({ type: 'answer', value: [opts[i]] }); }, r.prompt, { sync() {}, clear() {} });
    if (ok) castPick = { p, opts: [] };
    return !!ok;
  } catch (e) { console.warn('[演出] 墓地の札を3Dの中で選べません', e); return false; }
}
function castPickMarks() { if (!castPick) return; const m = new Map(); for (const u of castPick.opts) { const e = ROOT.querySelector(`#board [data-uid="${u}"]`); if (e) m.set(hostOf(e), 'on'); } syncMarks(ROOT, m); }
function castPickStart(c) {
  if (castPick && castPick.p === (S && S.pending)) return;
  // 先輩 12-21：コスト（手札を捨てる）が墓地へ着いてから、約0.5秒あけて対象を選ぶ
  { const lastG = [...fxLog].reverse().find(x => x.kind === 'grave'), w = lastG ? STAGE_GAP - (performance.now() - lastG.t) : 0;
    if (w > 0 && w <= STAGE_GAP && fxMode() !== 'none') { clearTimeout(castPickStart._t); castPickStart._t = setTimeout(() => castPickStart(c), w + 20); return; } }
  try {
    const r = fieldPick(); if (!r || r.max !== 1 || r.min !== 1 || !fxPlugin.castChoose) return;
    const p = S.pending, opts = r.options.slice();
    fxRec('stage', null, { key: 'target' }); // 点検用：対象を選ぶ段の始まり（実際に始める時に1回）
    // 盤は描き直されて札の要素が入れ替わるので、その都度さがす（生きた参照）
    const live = u => ROOT.querySelector(`#board [data-uid="${u}"]`);
    const items = opts.map(u => { const el = { live: () => live(u), contains: t => { const e = live(u); return !!e && e.contains(t); }, closest: q => { const e = live(u); return e ? e.closest(q) : null; } }; return { el, side: S.cards[u].controller === ME() ? 'own' : 'foe' }; });
    const marks = { sync: () => castPickMarks(), clear: () => clearMarks(ROOT) };
    clearZoneTip(); // 画面上の印を消してから、3Dの中の印を付ける（先に付けると消える）
    const ok = fxPlugin.castChoose(items, i => { castPick = null; if (S.pending === p) run({ type: 'answer', value: [opts[i]] }); }, r.prompt, marks);
    if (ok) { castPick = { p, opts }; castPickMarks(); renderDetail(); clearTimeout(thinkShowT); setThinking(false); } else render(); // 自分が選ぶ間は、相手の「考え中…」を消す（案内と重ならない）
  } catch (e) { console.warn('[演出] 発動の演出の中で選べません', e); }
}
let heldAnims = [];
const earlySig = new Set(); // 選ぶ画面の前に専用演出を流したカード
/** コストの見た目（No.7の続き・CODEの決まり：発動の光 → コストのカードが動く → 効果の処理）。
 *  glowDone：発動の手続きを始めた時にもう光らせたカード（チェーンに乗った時・処理の時に二重に光らせない）。costShown：専用演出の前に飛ばしたコストのカード */
const glowDone = new Set(), costShown = new Set();
const earlySummon = new Set(); // 置いた時に召喚の演出を済ませたカード        // 効果の処理の途中で選んでいる間、待たせているカードの演出
/* 暗黒界の取引の専用演出（12-13 MOMO）：「引く」は捨てる札を選ぶ前、「捨てる」は決まった後に流す。選ぶことが無い時は通しで流す。
 * 引いた札・捨てた札は対戦の実際の結果。出せない時は今までの手札の移動 */
const DEAL = '暗黒界の取引';
let dealWait = null; // 引く方を流して、捨てる札が決まるのを待っている { uid, player, drawn: [席0, 席1], selfAt }
function dealJobs(prev, next, fresh, castNow) {
  if (typeof fxPlugin === 'undefined' || !fxPlugin.has?.(DEAL)) { dealWait = null; return []; }
  const me = ME(), card = u => (u === undefined ? null : { uid: u, d: defOf(next, u) });
  const drops = [0, 1].map(p => fresh.filter(x => x.kind === 'discard' && x.player === p && !x.cost));
  const gone = drops.map(a => a.map(x => x.uid)), inChain = (s, u) => (s.chain || []).some(l => l.uid === u);
  const at = fresh.findIndex(x => x.kind === 'resolve' && prev.cards[x.uid] && defOf(next, x.uid).name === DEAL);
  let phase = null, w = dealWait, seq = 0;
  if (at >= 0) {
    const x = fresh[at], drawn = [0, 1].map(p => [...next.players[p].hand, ...gone[p]].filter(u => u !== x.uid && !prev.players[p].hand.includes(u)));
    phase = next.pending ? 'draw' : 'full';
    const dealMine = phase === 'draw' && dealManualCan(next, x.uid); // 捨てる札を3Dの中で選べる：引く→卓に戻る→捨てる、を途切れず1回で流す
    if (dealMine) phase = 'full';
    if (drawn.some(a => a.length !== 1) || (phase === 'full' && !dealMine && gone.some(a => a.length !== 1))) return []; // 効果が変わった・無効などは今までどおり
    const c = next.cards[x.uid].zone === 'szone' ? next.cards[x.uid] : prev.cards[x.uid], cn = castNow.find(k => k.uid === x.uid);
    w = { uid: x.uid, player: x.player, drawn: drawn.map(a => a[0]), selfAt: cn ? cn.zone : c.zone === 'szone' ? `${c.controller}:st:${c.index}` : null };
    seq = x.seq;
    fresh.splice(at, 1);
  } else if (w && inChain(prev, w.uid) && gone.every(a => a.length === 1)) { phase = 'discard'; seq = drops[0][0].seq; }
  else { if (w && !inChain(next, w.uid)) dealWait = null; return []; }
  dealWait = phase === 'draw' ? w : null;
  const dealMine2 = w.manual = !!(at >= 0 && next.pending && dealManualCan(next, w.uid) && phase === 'full');
  const d = defOf(next, w.uid), el = ROOT.querySelector(`#board [data-uid="${w.uid}"]`), board = ROOT.querySelector('#board');
  // 演出の下に並べる自分の手札（発動した札は抜く。引く前なら、引いた札は入っていない）
  const mineNow = prev.players[me].hand.filter(u => u !== w.uid), handBefore = sortsHand(me) ? sortHand(prev, mineNow) : mineNow;
  const info = { key: 'dealing', name: DEAL, uid: w.uid, d, me: w.player === me, selfAt: w.selfAt,
    self: el ? { uid: w.uid, d, rect: el.getBoundingClientRect(), faceUp: true } : null, board: board ? board.getBoundingClientRect() : null,
    deal: { phase, hand: handBefore.map(card), draw: card(w.drawn[me]), discard: phase === 'draw' || dealMine2 ? null : card(gone[me][0]),
      oppDraw: phase !== 'discard', oppDiscard: phase === 'draw' || dealMine2 ? null : card(gone[1 - me][0]) } };
  if (dealMine2) info.dealChoose = dealManual(next, w.uid);
  if (phase !== 'discard') {
    w.drawn.forEach(u => sigSkip.add(u)); // 引く所は演出で見せる
    if (next.pending && next.pending.request.player === me) recentAdd = { p: me, uids: [w.drawn[me]] };
  }
  // 出せなかった時に戻す、今までの「手札を開いて墓地へ」
  const back = [0, 1].flatMap(p => {
    if (!gone[p].length) return [];
    const hand0 = [...new Set([...prev.players[p].hand, ...gone[p]])], hand = sortsHand(p) ? sortHand(next, hand0) : hand0;
    gone[p].forEach(u => sigSkip.add(u));
    return [{ handOpen: true, p, gone: gone[p], hand, faces: !isRemote(p), ds: Object.fromEntries(hand.map(u => [u, defOf(next, u)])) }];
  });
  return [{ sig: true, deal: true, seq, srcUid: w.uid, hide: [], skip: [], info, back }];
}
function queueBattleFx(prev, next) {
  { const pr = prev && prev.pending && prev.pending.request; if (pr && pr.kind === 'option' && typeof ZONE_Q !== 'undefined' && ZONE_Q.test(pr.prompt) && (!next.pending || next.pending.request !== pr) && ROOT && typeof clearZoneTip === 'function') clearZoneTip(); } // 12-25 画面係Y：選び終えたマスのダイヤを、後の演出の間に残さない
  // t63：選んでいる途中で演出を「なし」に替えた時、待たせていた演出が、あとで「あり」に戻した時に流れないように空にする
  if (fxMode() === 'none') { heldAnims = []; dimDrop(); earlySig.clear(); glowDone.clear(); return; }
  let fresh = (next.anim || []).filter(x => x.seq > (prev.animSeq ?? 0));
  // 効果の処理が始まった札の光は消す（先輩 12-16）。3D演出のある札は、3D演出の始まる所で消す
  for (const x of fresh) if (x.kind === 'resolve' && !(prev.cards[x.uid] && has3D(defOf(prev, x.uid))) && typeof glowEnd === 'function') glowEnd(x.uid);
  // 相手に返せる札が無い時は、発動と処理が同じ1回で届く：先に発動の演出を見せてから、そのまま効果へ（待ちは作らない・12-13）
  const castNow = [], resolvedHere = new Set(fresh.filter(x => x.kind === 'resolve').map(x => x.uid));
  for (const b of fresh) if (b.kind === 'battle') for (const u of b.destroyed || []) if (fresh.some(y => y.kind === 'resolve' && y.uid === u && y.seq < b.seq) && prev.cards[u] && prev.cards[u].zone === 'mzone' && typeof flipBrk !== 'undefined') flipBrk.add(u); // 150番：戦闘でリバースして効果を処理した札（メタモルポットなど）
  for (const x of fresh) {
    if (x.kind !== 'activate' || glowDone.has(x.uid) || !resolvedHere.has(x.uid)) continue;
    const c = typeof castOf === 'function' && castOf(prev, next, x); if (!c) continue;
    const el = ROOT.querySelector(`#board [data-uid="${x.uid}"], #hand0 [data-uid="${x.uid}"], #hand1 [data-uid="${x.uid}"]`);
    if (el && !c.fromSet && !c.onField) { const r = el.getBoundingClientRect(); c.from = { left: r.left, top: r.top, width: r.width, height: r.height }; }
    glowDone.add(x.uid); castNow.push({ ...c, seq: x.seq });
  }
  castNowList = castNow;
  // 効果の処理の途中で選ぶこと（死者蘇生の表示形式など）がある間は、カードの演出を待たせ、選び終わってから召喚の演出と続けて流す
  // 待たせるのは、いま処理中で選び待ちになっている最後の1つだけ。それより前に処理が終わったカード（ミラーフォースなど）の演出は、その場で先に流す
  // （No.7：ミラーフォースのあと黒き森のウィッチで選び待ちになり、ミラーフォースの演出が出る前にモンスターが墓地へ飛んでいた）
  // 待たせるのは、その選び待ちが「まだ処理中のカード」のものの時だけ（チェーンに残っている＝処理の途中）。
  // 処理が終わってチェーンから外れたカード（チェーンした神の宣告など）の演出は、あとの別の選び待ち（墓守の審神者の効果など）で待たせない（MIMIの見張り）
  // 2つ以上の処理が続くチェーンの一部かどうか（待たせる前に印をつけておく）
  const inChain = fresh.filter(x => x.kind === 'resolve').length >= 2 || (prev.chain || []).length >= 2;
  fresh = fresh.map(x => x.kind === 'resolve' && inChain ? { ...x, multi: true } : x);
  // 先輩 12-02：強欲で謙虚な壺の専用演出は、選んだカードに関係なく流れるので、待たせずに先に流す（選ぶ画面は演出の後に出る）
  // 先輩 12-03：増援・封印の黄金櫃も同じ。選び直しで処理をやり直すたびに「処理」が出し直されるので、一度流したカードの2回目以降は捨てる
  // 選んだ後の合図（記録だけ。デモ版が使う）。この後の「何も無ければ戻る」より前で記録する（選んだだけの1手は、処理の記録が無い）
  const PICK_3D = { terra: 'テラ・フォーミング', foolish: 'おろかな埋葬', dimbolt: 'ディメンション・マジック' }; // 3Dが選んだ札まで見せる分は、合図を重ねない
  for (const k of pickLandings(prev, next, fresh)) if (!(PICK_3D[k.pick] && has3D({ name: PICK_3D[k.pick] }))) fxRec('pick', k.uid, { key: k.pick });
  const deals = typeof dealJobs === 'function' ? dealJobs(prev, next, fresh, castNow) : [];
  fresh = fresh.filter(x => !(x.kind === 'resolve' && earlySig.has(x.uid)));
  for (const u of [...earlySig]) if (!(next.chain || []).some(l => l.uid === u) && !next.pending) earlySig.delete(u);
  if (next.pending) { const l0 = fresh.filter(x => x.kind === 'resolve').pop(); if (l0 && (next.chain || []).some(l => l.uid === l0.uid) && REV_KEYS.includes(sigKey(defOf(next, l0.uid).name)) && reviveCan(next, l0.uid)) earlySig.add(l0.uid); } // 死者蘇生・リビング・早すぎた：出すマスを3Dの中で選ぶ
  if (next.pending) { const last = fresh.filter(x => x.kind === 'resolve').pop(); if (last && (next.chain || []).some(l => l.uid === last.uid)) { if (earlySig.has(last.uid)) { /* 3Dの中で選ぶ（死者蘇生など）：待たせない */ } else if (['humble', 'reinforce', 'sarco', 'terra', 'foolish', 'dimmagic', 'fusion', 'tomb', 'dimreturn', 'witch', 'struggle', 'mirrordragon', 'advritual'].includes(sigKey(defOf(next, last.uid).name))) earlySig.add(last.uid); else { heldAnims.push(last); fresh = fresh.filter(x => x !== last); } } }
  else if (heldAnims.length) { fresh = [...heldAnims, ...fresh]; heldAnims = []; }
  // 召喚（通常・アドバンス・反転・決まった手順の特殊召喚）は、カードを場に置いた時にすぐ召喚の演出をする。
  // 召喚が成功した時（相手の応答の後）に、もう一度演出してカードが2回出てくるように見えないようにする
  const made = fresh.filter(x => x.kind === 'summon'), placed = []; // 3Dの召喚で使う：この1手の召喚の知らせと、今置いた札
  for (const pp of [0, 1]) for (const u of next.players[pp].mzone) {
    if (u === null || earlySummon.has(u)) continue;
    const c = next.cards[u], pc = prev.cards[u];
    if (!c || !c.summoning) continue;
    const onField = pc && pc.zone === 'mzone';
    if (onField && pc.faceUp === c.faceUp) continue; // もう置いてあって、向きも変わっていない
    const j = summonInfo(prev, next, { uid: u, how: onField ? 'flip' : 'normal', mats: next.animMats ?? [], from: pc ? pc.zone : null });
    if (j) { pendingSummons.push(j); earlySummon.add(u); placed.push(u); }
  }
  fresh = fresh.filter(x => !(x.kind === 'summon' && earlySummon.delete(x.uid)));
  for (const u of [...earlySummon]) { const c = next.cards[u]; if (!c || c.zone !== 'mzone' || !c.summoning) earlySummon.delete(u); }
  // 普通の召喚（通常・アドバンス・裏向きセット・反転）の3D演出。デモ版は自分で3Dを重ねるので出さない（12-14 演出）
  const summons = typeof fxPlugin !== 'undefined' && fxPlugin.summon && !globalThis.__demoOwnFx
    ? summonList(prev, next, [...new Set([...placed, ...fresh.filter(x => x.kind === 'summon').map(x => x.uid)])].filter(u => !dimLiveHas(u)), made) : [];
  // 墓地・除外へ行くカード（共通の3D演出 fxPlugin.grave で見せる。12-14 演出）
  const graves = typeof fxPlugin !== 'undefined' && fxPlugin.grave ? graveList(prev, next, fresh, castNow).filter(e => !dimLiveHas(e.uid)) : [];
  // 待たせたディメンション・マジックを流す番（「壊さない」を選ぶと新しい出来事が無いので、ここで打ち切らない）
  const dimReady = !!dimWait && !(next.pending && (next.chain || []).some(l => l.uid === dimWait.uid));
  if (!fresh.length && !dimReady && !deals.length && !graves.length && !summons.length) return;
  // 斜めの盤面：カードの専用演出の間は45度に傾ける（場所を測る前に形を変える）
  if (deals.length || fresh.some(x => x.kind === 'resolve' && prev.cards[x.uid] && sigKey(defOf(prev, x.uid).name) && has3D(defOf(prev, x.uid)))) typeof tiltTo === 'function' && boardPlay(true);
  // カードごとの専用演出（ブラック・ホールなど）：これも前の状態の盤面で再生する
  // 3D演出の無いカードは、演出を出さずにそのまま進む（カードの移動は queueMoves がする）
  const sigs = fresh.filter(x => x.kind === 'resolve').map(x => {
    const j = prev.cards[x.uid] && has3D(defOf(prev, x.uid)) && !sigFizzled(next, x) ? sigInfo(prev, next, x, fresh) : null;
    if (j) { j.skip.forEach(u => sigSkip.add(u)); j.srcUid = x.uid; }
    const cn = castNow.find(c => c.uid === x.uid); // 専用演出の札も、発動の演出が置いた所に描く
    if (cn && j && j.sig && !j.info.selfAt) j.info.selfAt = cn.zone;
    if (j && j.sig && next.pending && earlySig.has(x.uid)) j.behind = true; // 先輩 12-03：選ぶ画面は、専用演出の後ろで流しながら出す
    return j;
  }).filter(Boolean);
  // 先輩 12-16：3D演出が動かす札（壊す・呼び出す）には、墓地へ・召喚の演出を重ねない（3D演出が優先）
  const own3D = new Set();
  for (const j of sigs) {
    const x = fresh.find(f => f.kind === 'resolve' && f.seq === j.seq); if (!x) continue;
    j.owns = ownedBy3D(next, x, j);
    j.owns.forEach(u => own3D.add(u));
    for (const e of graves) if (j.owns.has(e.uid)) sigSkip.add(e.uid);
  }
  for (const j of sigs) {
    const x = fresh.find(f => f.kind === 'resolve' && f.seq === j.seq);
    if (!x || !prev.cards[x.uid]) continue;
    // この専用演出より前に払ったコスト（手札を捨てる・リリースなど）：専用演出の前に、元の場所から置き場へ飛ばす
    j.costs = fresh.filter(c => ((c.kind === 'discard' && c.cost) || (c.kind === 'cost' && !c.proc)) && c.seq < j.seq && !costShown.has(c.uid) && !fanDoneUids.has(c.uid) && prev.cards[c.uid]).map(c => {
      const ce = ROOT.querySelector(`#board [data-uid="${c.uid}"], #hand0 [data-uid="${c.uid}"], #hand1 [data-uid="${c.uid}"]`), pc = prev.cards[c.uid];
      return ce && !ce.closest('[data-pile]') ? { u: c.uid, d: defOf(prev, c.uid), face: true, el: ce, rect: ce.getBoundingClientRect(), to: `${pc.owner}:${c.kind === 'discard' ? 'gy' : c.to}` } : null;
    }).filter(Boolean);
    j.costs.forEach(c => { sigSkip.add(c.u); costShown.add(c.u); });
  }
  const with3D = new Set(sigs.map(j => j.seq));
  const dimAt = sigs.findIndex(j => j.sig && j.info.key === 'dimmagic' && j.behind && typeof fxPlugin !== 'undefined' && fxPlugin.has(j.info.name));
  if (dimAt >= 0) { // 3Dのディメンション・マジック：ここでは流さず取っておく
    const x = fresh.find(f => f.kind === 'resolve' && f.seq === sigs[dimAt].seq), kept = x && dimKeep(prev, sigs[dimAt], x.uid);
    if (kept) {
      if (dimManual(next, sigs[dimAt], x)) { earlySig.add(x.uid); sigs[dimAt].behind = false; } // 3Dの中で選ぶ（12-21）：すぐ3Dを始め、選びは3Dの中で1回だけ
      else { dimWait = kept; sigs.splice(dimAt, 1); }
    }
  }
  // 3Dの死者蘇生・リビングデッドの呼び声・早すぎた埋葬：出すマス（と向き）を3Dの中のダイヤで選ぶ（12-21）
  for (const j of sigs) if (j.sig && j.behind && REV_KEYS.includes(j.info.key)) { const x = fresh.find(f => f.kind === 'resolve' && f.seq === j.seq); if (x && reviveManual(next, j, x)) j.behind = false; }
  // テラ・フォーミング／おろかな埋葬：3Dの中でデッキの札をダイヤで選べる時は、取っておかずに流す（背景の演出を止めない）
  for (const j of sigs) if (j.sig && j.behind && (j.info.key === 'terra' || j.info.key === 'foolish')) { const x = fresh.find(f => f.kind === 'resolve' && f.seq === j.seq); if (x && deckManual(next, j, x)) j.behind = false; }
  // 3Dのテラ・フォーミング／おろかな埋葬も同じ：デッキから札を選び終わるまで取っておく（自分が使った時だけ）
  const deckAt = dimWait ? -1 : sigs.findIndex(j => j.sig && (j.info.key === 'terra' || j.info.key === 'foolish') && j.behind && typeof fxPlugin !== 'undefined' && fxPlugin.has(j.info.name));
  if (deckAt >= 0) {
    const x = fresh.find(f => f.kind === 'resolve' && f.seq === sigs[deckAt].seq), p = x && x.player;
    if (x) { dimWait = { job: sigs[deckAt], uid: x.uid, p, deck: [...prev.players[p].deck], kind: sigs[deckAt].info.key }; sigs.splice(deckAt, 1); }
  }
  // 候補が1枚だけの時は、選ぶ画面が出ずにそのまま流れる：選ばれた札をここで渡す
  for (const j of sigs) if (j.sig && !j.info.deckPick && (j.info.key === 'terra' || j.info.key === 'foolish')) { const x = fresh.find(f => f.kind === 'resolve' && f.seq === j.seq); if (x) deckStart({ job: j, p: x.player, deck: prev.players[x.player].deck, kind: j.info.key }, prev, next); }
  // 3Dで蘇生して降りる所まで見せる札は、あとでもう一度飛ばさない
  for (const j of sigs) if (j.info.landAt && j.info.graves) sigSkip.add(j.info.tgtUid);
  // 演出の無い攻撃と処理：相手の返事を待つ分（oppHold）だけは残す（待ちの有無で手の内が分からないように）。待ちが無ければ何も挟まない
  const waits = typeof oppWait !== 'undefined' && !!oppWait;
  { const bu = new Set(); for (const x of fresh) if (x.kind === 'battle') { if (x.attacker != null) bu.add(x.attacker); if (x.target != null) bu.add(x.target); } battleHold = bu.size ? { t0: performance.now(), uids: bu } : null; if (bu.size) seqMark('attack', 100); for (const x of fresh) if (x.kind === 'battle' && x.attacker != null) matSend('attack', [[x.attacker, x.target]], true); } // 戦闘で壊れる札は、宣言から少し置いてから割れる
  const hits = fresh.filter(x => x.kind === 'battle').map(x => ({ hold: true, seq: x.seq, hit: typeof hitOf === 'function' ? hitOf(prev, x) : null }));
  const quiet = waits ? fresh.filter(x => x.kind === 'resolve' && !with3D.has(x.seq)).map(x => ({ hold: true, seq: x.seq })) : [];
  const jobs = [...hits, ...quiet, ...sigs, ...deals].sort((p, q) => p.seq - q.seq);
  // 召喚：素材のカードの位置は今のうちに覚えておき、召喚されたカードの位置は画面を更新してから調べる
  pendingSummons.push(...fresh.filter(x => x.kind === 'summon' && !dimLiveHas(x.uid)).map(x => { const j = summonInfo(prev, next, x), pc = prev.cards[x.uid], nc = next.cards[x.uid]; if (j && pc && nc && ['mzone', 'emz'].includes(pc.zone) && pc.zone === nc.zone && pc.index === nc.index && pc.faceUp === nc.faceUp) j.shown = true; return j; }).filter(Boolean)); // 残り表90：前の1手でもう場に見えている札（おジャマトリオの1・2体目のトークン）は、描き直しで隠さない（消えて、3体目と一緒に出直していた）
  pendingSummons.push(...fresh.filter(x => x.kind === 'search' && isRemote(x.player)).map(x => ({ search: true, uid: x.uid, p: x.player, d: defOf(next, x.uid) })));
  if (dimReady) dimStart(prev, next, fresh, jobs);
  // 記録だけ残す（画面には何も出さない）：デモ版はこの記録を合図に、3Dを重ねる。3D演出を出す分は、出す時に記録する
  for (const x of fresh) {
    if (x.kind !== 'resolve' || !prev.cards[x.uid]) continue;
    const d = defOf(prev, x.uid), key = sigKey(d.name);
    if (key && !has3D(d) && (x.act || ['emperor', 'tomb', 'witch'].includes(key)) && !sigFizzled(next, x)) fxRec('sig', x.uid, { key });
  }
  // 3Dで選んだ札を見せた分は、相手のサーチの見せ直しをしない
  pendingSummons = pendingSummons.filter(s => !(s.search && jobs.some(j => j.sig && j.info.deckPick && j.info.deckPick.pick === s.uid)));
  const handBack = new Map(); // 捨てた札を3Dで出せなかった時に戻す、今までの手札の見せ方
  for (const p of [0, 1]) {
    const gone = fresh.filter(x => x.kind === 'discard' && x.player === p && !x.cost && !fanDoneUids.has(x.uid) && !sigSkip.has(x.uid)).map(x => x.uid); // コストで捨てた手札は、光った後にふつうの移動で飛ばす
    if (!gone.length) continue;
    // 同じ処理の中でドローしてすぐ捨てたカードも、手札の中に入れて見せる
    const hand0 = [...new Set([...prev.players[p].hand, ...gone])];
    const hand = sortsHand(p) ? sortHand(next, hand0) : hand0;
    const open = { handOpen: true, p, gone, hand, faces: !isRemote(p), ds: Object.fromEntries(hand.map(u => [u, defOf(next, u)])) };
    if (graves.length) gone.forEach(u => handBack.set(u, open)); else pendingSummons.push(open);
    gone.forEach(u => sigSkip.add(u));
  }
  for (const m of summons) {
    if (own3D.has(m.uid)) continue; // 3D演出のカードが呼んだ札には、召喚の演出を重ねない（先輩 12-16）
    if (m.kind === 'advance' || m.how === 'advance') for (const e of graves) if (e.kind === 'release' && e.seq >= m.seq) e.seq = m.seq - 0.5; // リリースを見せてから召喚
    if (m.token) { // トークン：効果の処理の直後（使った札が墓地へ行く前）に、同じ効果で出た分をまとめて1回で出す（残り表61番）
      const r = fresh.filter(x => x.kind === 'resolve' && x.seq < m.seq).pop(), at = r ? r.seq + 0.2 : m.seq, g = jobs.find(j => j.summon && j.summon.token && j.seq === at);
      if (g) g.more.push(m); else jobs.push({ summon: m, more: [], seq: at });
      continue;
    }
    jobs.push({ summon: m, seq: m.seq });
  }
  const byUid = new Map(graves.map(e => [e.uid, e]));
  for (const e of graves) {
    if (e.held) { sigSkip.add(e.uid); continue; } // 役目を終えた剣は、差しこみ口が自分で「使用後」を出す
    if (handBack.has(e.uid) || (!sigSkip.has(e.uid) && !fanDoneUids.has(e.uid) && !costShown.has(e.uid))) jobs.push({ grave: [e], seq: e.seq });
  }
  jobs.push(...castNow.map(c => ({ castStep: c, seq: c.seq })));
  // 3D演出の無い札の効果の処理：処理の前に、チェーンの確認から約1.5秒あける
  if (next.winner === null && fxMode() !== 'none') for (const x of fresh) if (x.kind === 'resolve' && !sigs.some(s => s.srcUid === x.uid) && prev.cards[x.uid] && !has3D(defOf(prev, x.uid))) jobs.push({ stageResolve: x.uid, seq: x.seq - 0.05 });
  // 231番（即時修正担当 1-1・門A 0121 664 魔法の筒 2678ms）：効果のダメージ・回復は、効果の処理の段が始まった時に台を動かす。前は合図（lpHit）が戦闘だけで、台の数字は墓地へ（約1.5秒の間＋0.7秒）や3D・傾きの戻りの後ろに並んで待った。
  // 処理が1つの時だけ（チェーンで2つ以上がLPを変える時は今までどおり）。戦闘のダメージは当たりの印が受け持つ。発動のコストで払ったLPは145番どおり［処理へ］で動く（その分は引く）
  { const rs = jobs.filter(j => j.stageResolve != null || sigs.includes(j));
    if (rs.length === 1 && !fresh.some(x => x.kind === 'battle' && x.damage && x.damage.length)) rs[0].lpEff = [0, 1].filter(p => next.players[p].lp - prev.players[p].lp + fresh.filter(x => x.kind === 'lp' && x.cost && x.player === p).reduce((m, x) => m + x.amount, 0) !== 0); }
  // 返せる札が無くて発動と処理が一度に届いた時：相手の魔法・罠は、処理の演出の前に「確認した」の窓で読む
  if (typeof askNotes !== 'undefined' && next.winner === null && !globalThis.__demoOwnFx) for (const n of askNotes) if (resolvedHere.has(n.uid)) jobs.push({ read: n, seq: n.own ? n.seq - 0.1 : n.seq + 0.1 }); else if (n.neg && fresh.some(y => y.kind === 'negate' && y.uid === n.uid)) { const by = fresh.filter(y => y.kind === 'resolve' && y.seq < n.seq).pop(); jobs.push({ read: n, seq: (by ? by.seq : n.seq) - 0.2 }); } /* 151番の残り①：無効にされた自分の発動は、無効にした札の処理（3D・壊す）より前に読む */ /* 151番：自分の発動（処理の記録の時刻）は、その処理の段（-0.05）より前に */ // 12-24：前の1手で届いた発動（相手が対象を選ぶ間に待っていた物）も、処理の前に読む
  // 手札・墓地で発動するモンスター効果：コストで札が動く前に、その場所（手札の札の上・墓地の束の上）で発動の光を出す（先輩 12-16：手札も隠さない）
  if (next.winner === null && typeof fxPlugin !== 'undefined' && fxPlugin.glow && !globalThis.__demoOwnFx) for (const x of fresh) {
    if (x.kind !== 'activate') continue;
    const pc = prev.cards[x.uid], nc = next.cards[x.uid]; if (!pc || !nc || defOf(next, x.uid).kind !== 'monster') continue;
    const at = pc.zone === 'hand' ? 'hand' : pc.zone === 'gy' ? 'grave' : null; if (!at) continue;
    jobs.push({ placeGlow: { uid: x.uid, owner: pc.owner, at }, seq: x.seq - 0.3 });
  }
  // チェーンが2つ以上で、返事の窓を挟まず一度に処理まで届いた時（相手のカウンター罠など）：処理を始める前に、鎖と番号を見せて読める間を置く（先輩 12-16）
  { const rs = fresh.filter(x => x.kind === 'resolve');
    if (rs.length >= 2 && (prev.chain || []).length < 2 && next.winner === null && typeof fxPlugin !== 'undefined' && fxPlugin.chain && fxMode() !== 'none' && !globalThis.__demoOwnFx) {
      const links = rs.map((x, i) => ({ uid: x.uid, owner: (prev.cards[x.uid] || next.cards[x.uid]).controller, n: rs.length - i })).filter(l => prev.cards[l.uid] && ['szone', 'fzone', 'mzone', 'emz'].includes(prev.cards[l.uid].zone)); // 場にいる札だけ（手札から発動した札には付けない・中身は渡さない）
      const lastCast = castNow.filter(c => links.some(l => l.uid === c.uid)).reduce((m, c) => Math.max(m, c.seq), -Infinity); // 最後にチェーンした札の発動（表になった所）の直後・「CPUが発動」の窓（read＝+0.1）の前に鎖を出す（12-22 COLO）
      if (links.length) jobs.push({ chainIntro: links, seq: Number.isFinite(lastCast) ? lastCast + 0.05 : Math.min(...rs.map(x => x.seq)) - 0.2 });
    } }
  jobs.sort((p, q) => p.seq - q.seq);
  for (let i = jobs.length - 1; i > 0; i--) if (jobs[i].grave && jobs[i - 1].grave) { jobs[i - 1].grave.push(...jobs[i].grave); jobs.splice(i, 1); } // 続けて起きた分は、まとめて一度に
  if (!jobs.length) { if (!fxN && typeof tiltTo === 'function') boardPlay(false); return; }
  // 先輩 12-03：選び終わったのに選ぶ画面が残っていると（相手の選択など）、演出が隠れる
  if (!next.pending && typeof fan !== 'undefined' && fan) closeFan();
  fxN++; fxBlock();
  if (typeof oppStart === 'function') oppStart(jobs.some(j => j.castStep && j.castStep.me));
  (async () => {
    const byPlugin = new Set(); // 3D演出が自分で墓地へ運んだ、発動した札
    const gone = new Set(), hidden = []; // この続きの中でもう壊れたカード。最後まで盤面に出さない（次の演出の時に、壊れたカードが戻って見えないように）
    // 専用演出・攻撃の演出で壊れて消えたカードは、その場で行き先（墓地・除外）の数を足す（先輩 11-26：チェーンの途中で墓地が0のまま見えた）。
    // 最後の描き直しで実際の数に戻るので、二重にはならない。1枚につき1回だけ足す
    const counted = new Set(), countGone = uids => (uids || []).forEach(u => {
      const n = next.cards[u]; if (!n || counted.has(u) || !['gy', 'banished'].includes(n.zone)) return;
      if (prev.cards[u] && prev.cards[u].zone === n.zone && prev.cards[u].owner === n.owner) { counted.add(u); return; } // 前の盤でもうその置き場に数えている札（蘇生されてすぐ壊れた札など）は足さない（残り表88：墓地が1→3→2と動いていた）
      if (preCounted.delete(u)) { counted.add(u); return; } // 3Dの途中で、着いた時にもう足した（残り表87）
      counted.add(u); bumpCnt(`${n.owner}:${n.zone}`, 1);
    });
    const ep = fxEpoch;
    for (const j of jobs) {
      if (ep !== fxEpoch) break; // BACK で戻した：古い盤面の続きは見せない
      if (j.placeGlow) { // 手札・墓地の札の上で光る（卓も手札も隠さない）→ そのあとコストの動き・効果の窓へ
        try {
          const g = { ...j.placeGlow, kind: 'monster' };
          for (let n = 0; n < 15 && !fxPlugin.glow(ROOT, g); n++) await wait(200); // 部品を初めて読む時は、読み終わるまで少し待つ
          await wait(1000); fxPlugin.glowStop(g.uid); await wait(340);
        } catch (e) { console.error(e); }
        continue;
      }
      if (!j.hold) fxStage(true);
      if (typeof fxPlugin !== 'undefined') fxPlugin.busy?.(!!(j.sig || j.res) && !(j.info && j.info.key === 'swords')); // 卓に残る剣（光の護封剣）は、ほかのカードの演出の間うすくする
      if (j.castStep) { // 卓の角度は変えずに発動の演出を見せて、置き終わってから専用演出の角度へ
        const tilt = jobs.some(x => x.sig) && typeof tiltTo === 'function';
        if (tilt) boardPlay(false);
        castHold = { uid: j.castStep.uid, s: S };
        fxRec("stage", j.castStep && j.castStep.uid, { key: "cast" }); const landed = fxPlugin.castStart(ROOT, j.castStep);
        castSync();
        await landed;
        if (j.castStep.me && typeof oppHold === 'function') { oppLanded(); await oppHold(); }
        // 3D演出の無い罠：立った所を少し見せてから消す（残すと、次の手まで立ったままになる）
        if (!jobs.some(x => x.sig && x.srcUid === j.castStep.uid && fxPlugin.has(x.info.name))) { await wait(900); fxPlugin.castEnd(); }
        if (tilt) await boardPlay(true);
        continue;
      }
      if (j.chainIntro) { // 鎖と番号を出し、読める間を置き、ほどいてから処理へ（3D演出の間は隠す）
        try { fxPlugin.chainHide?.(false); let on = false; for (let n = 0; n < 8 && !(on = fxPlugin.chain(ROOT, j.chainIntro)); n++) await wait(150); /* 鎖の部品を初めて読む時は、読み終わるまで少し待つ（読む前に呼ぶと出なかった） */ if (on) { await wait(1100); fxPlugin.chain(ROOT, []); await wait(700); } } catch (e) { console.error(e); }
        fxPlugin.chainHide?.(true); continue;
      }
      if (j.read) { if (fxMode() !== 'none') { const w = Math.max(seq.end, readDoneAt) + STAGE_GAP - performance.now(); if (w > 0 && w <= STAGE_GAP) await new Promise(res => setTimeout(res, w)); } await readNotice(j.read); continue; } /* 前の段（墓地へ・チェーンの確認）が終わってから STAGE_GAP あけて、次のチェーンの確認へ */
      if (j.stageResolve != null) { // 3D演出の無い札：チェーンの確認 → 効果の処理も約1.5秒あける（12-22 先輩）
        const viaWin = typeof readLastUid !== 'undefined' && readLastUid === j.stageResolve && performance.now() - readDoneAt < STAGE_GAP * 2; // 151番：この札の確認の窓を、いま［処理へ］で閉じた（窓がチェーンの確認の段。押してから STAGE_GAP で処理へ）
        try { if (fxMode() !== 'none' && !viaWin) { const g = Math.max(seq.end, readDoneAt) + STAGE_GAP - performance.now(); if (g > 0 && g <= STAGE_GAP) await new Promise(res => setTimeout(res, g)); } /* 前の段（墓地へ）が終わってから STAGE_GAP あけて、この札のチェーンの確認へ */
          if (!viaWin) fxRec('stage', j.stageResolve, { key: 'chain' }); if (fxMode() !== 'none') { const w = Math.max(0, readDoneAt + STAGE_GAP - performance.now()); await new Promise(res => setTimeout(res, viaWin ? w : Math.max(w, STAGE_GAP))); } const en = await seqStep('effect', 1); seqFin(en); if (j.lpEff) j.lpEff.forEach(p => lpHit(p)); /* 231番：効果のダメージは処理の段の始まりで台を動かす */ } catch (e) { console.error(e); }
        continue;
      }
      // 発動の演出（相手が考え中）が出ている時：同じ札の専用演出へは重ねて渡し、ほかの演出の前には消す
      const casting = typeof fxPlugin !== 'undefined' && fxPlugin.casting?.();
      // 発動したカードがまだ処理前（チェーンに乗っている・こちらが選ぶ途中）なら、コストの手札移動などで光と霧を消さない（先輩 12-21：サンダー・ブレイクで卓が紫のまま、1つずつ）
      const castLive = !!casting && ((S.chain || []).some(l => l.uid === casting.uid) || !!(S.pending && !isRemote(S.pending.request.player)));
      if (casting && !castLive && !(j.sig && j.srcUid === casting.uid)) fxPlugin.castEnd();
      if (j.deal) { // 暗黒界の取引：出せない時は、今までの手札の移動に戻す
        if (typeof oppHold === 'function') await oppHold();
        let ok = false;
        fxRec('sig', j.srcUid, { key: 'dealing', phase: j.info.deal.phase });
        const left = ['gy', 'banished'].includes(next.cards[j.srcUid]?.zone); // 引くだけの間は、札はまだ場にある
        if (fxMode() !== 'none') { // 演出が自分の手札を自分で描く間は、ふだんの手札（札と立体の面）を隠す＝手札が2重に見えない
          const mineEls = [$('#hand0'), ...ROOT.querySelectorAll('#tray + canvas.hand3d')].filter(Boolean), keep = mineEls.map(e => e.style.visibility);
          mineEls.forEach(e => { e.style.visibility = 'hidden'; });
          try { ok = await (typeof fx3dPlay === 'function' ? fx3dPlay : i => fxPlugin.tryPluginFx(ROOT, i))({ ...j.info, castUid: j.srcUid, stays: true }); } catch (e) { console.error(e); } finally { mineEls.forEach((e, i) => { e.style.visibility = keep[i]; }); }
        }
        if (!ok) { fxPlugin.castEnd?.(); pendingSummons.push(...j.back); }
        continue;
      }
      if (j.hold) {
        try { if (typeof oppHold === 'function') await oppHold(); if (j.hit) { await seqStep('damage', 900); showDamage(j.hit); lpHit(j.hit.p); } } catch (e) { console.error(e); }
        continue;
      }
      if (j.summon) {
        try {
          if (typeof oppHold === 'function') await oppHold();
          { const en = await seqStep('summon'); try { await playSummon(j.summon, j.more); } finally { seqFin(en); } }
        } catch (e) { console.error(e); }
        continue;
      }
      if (j.grave) {
        try {
          if (typeof oppHold === 'function' && !j.grave.every(e => e.kind === 'spent')) await oppHold(); // 使った札の墓地は、効果の続きとして間を置いて出す（相手が考え中の間を待たない）
          // 先輩 12-15：効果の処理（ドロー・手札に加える）が全部見え終わってから墓地へ。ドローの表示が続く時は、使った札は後で飛ばす
          if (typeof flipBrk !== 'undefined') for (const e of j.grave) if (e.kind === 'break' && flipBrk.has(e.uid) && !byPlugin.has(e.uid)) { flipBrk.delete(e.uid); flipLateAdd(e, prev); } // 150番：表側守備表示のまま残し、効果の処理（ドローなど）が見え終わってから割る
          const lateOk = e => !(e.kind === 'spent' && drawComing()) && !(typeof flipLate !== 'undefined' && flipLate.some(f => f.uid === e.uid));
          let now3d = j.grave.filter(e => !byPlugin.has(e.uid) && lateOk(e));
          // 先輩 12-21「後処理が早すぎる。1つずつ」：効果で壊れた札が墓地へ着いてから、約0.6秒あけて、使った札が墓地へ行く（同時に動かさない）
          if (fxMode() !== 'none' && !battleHold && now3d.some(e => e.kind === 'spent') && now3d.some(e => e.kind === 'break')) {
            const brk = now3d.filter(e => e.kind === 'break'); now3d = now3d.filter(e => e.kind !== 'break');
            if (typeof actGhostOff === 'function') for (const e of brk) actGhostOff(e.uid);
            const shownB = await playGraves(brk); countGone([...shownB]);
            await new Promise(res => setTimeout(res, STAGE_GAP));
          }
          for (const e of now3d) { if (e.kind === 'spent') { await spentGap(e.uid); fxmGrave(e.uid); } else if (e.kind === 'break') await battleWait(e.uid); } // 効果の動きが見え終わってから、間を置いて墓地へ
          if (typeof actGhostOff === 'function') for (const e of now3d) actGhostOff(e.uid); // 置いてあった札は、ここから墓地へ
          const shown = await playGraves(now3d);
          countGone([...shown]);
          for (const e of j.grave) { const back = handBack.get(e.uid); if (back && !shown.has(e.uid) && !pendingSummons.includes(back)) pendingSummons.push(back); }
        } catch (e) { console.error(e); }
        continue;
      }
      if (j.sig && typeof fx3dGate === 'function') await fx3dGate(j.srcUid); // 12-24 先輩「処理ボタンを押してから演出に入って」：その札の読む窓がまだなら、ここで出して押されるまで待つ
      if (j.sig && j.costs && j.costs.length) {
        try {
          const shown = await playGraves(j.costs.map(c => byUid.get(c.u)).filter(Boolean));
          countGone([...shown]);
          await flyCosts(j.costs.filter(c => !shown.has(c.u)));
        } catch (e) { console.error(e); }
      }
      if (typeof oppHold === 'function') await oppHold();
      if (j.srcUid != null && typeof glowEnd === 'function' && glowEnd(j.srcUid)) await wait(340); // 発動の光は、3D演出の前に消す（0.3秒）
      const selfEl = j.info.self && j.info.self.el; if (selfEl) selfEl.style.visibility = 'hidden'; // 使った札は前と同じく先に隠す（残り表88：後の間に、呼び声が裏の絵で見えていた）
      fxRec('sig', j.info.self ? j.info.self.uid : j.srcUid, { key: j.info.key, dest: (j.info.dest || []).map(c => c.uid) });
      for (const k of ['mons', 'opp', 'traps']) if (j.info[k]) j.info[k] = j.info[k].filter(c => !gone.has(c.uid)); // 先に壊れたカードは巻きこまない
      followBoard(j.info); // No.26：場所を測った後に盤面が動いていたら、その分だけ写しの場所をずらす
      const behindT = j.behind ? setTimeout(behindOpen, j.info.key === 'terra' ? 4000 : j.info.key === 'foolish' ? 1500 : 1300) : null;
      let plugged = false;
      const left = ['gy', 'banished'].includes(next.cards[j.srcUid]?.zone); // まだ場にある札（選ぶ途中・場に残る札）の「使用後」は、墓地へ行く時に出す
      { const w = readDoneAt + STAGE_GAP - performance.now(); if (w > 0 && w <= STAGE_GAP && fxMode() !== 'none') await new Promise(res => setTimeout(res, w)); } // チェーンの確認 → 効果の処理も、約1.5秒あける（12-22 先輩）
      const seqE = await seqStep('effect');
      const hide = j.hide.map(el => { el.style.visibility = 'hidden'; return el; }); // 残り表88：壊す札・呼ぶ札を隠すのは、前の3Dの後の間（約1.5秒）を待ってから（前はこの間、サイクロンの的の札が先に消えていた）
      const fxS = performance.now();
      if (j.lpEff) j.lpEff.forEach(p => lpHit(p)); // 231番：効果のダメージは、処理の段の始まりで台を動かす
      if (fxMode() !== 'none') { try { plugged = await (typeof fx3dPlay === 'function' ? fx3dPlay : i => fxPlugin.tryPluginFx(ROOT, i))({ ...j.info, castUid: j.srcUid, stays: true }); } catch (e) { console.error(e); } } // stays: true＝使った札は部品が墓地へ運ばず、あとで間を置いて対戦の側が出す（先輩 12-17）
      seqFin(seqE);
      if ((j.info.dim && j.info.dim.choose) || j.info.reviveChoose || j.info.deckChoose || j.info.dealChoose) { dimLive = null; dimPass(false); } // 3Dの中で選ぶ形：3Dが終わったら、重ねない札の印と押しを戻す
      if ((j.info.deckChoose || j.info.dealChoose) && deckCh) { deckCh = null; for (const ms of [60, 700]) setTimeout(() => { try { if (S && S.pending && !deckCh && !isRemote(S.pending.request.player) && !fan) renderDetail(); } catch { /* 任意 */ } }, ms); /* 217番：3Dが切り上がった後、横の板が「ダイヤの札を押して選びます」のまま・扇が作られず、選べなかった。印を外したら板を描き直して扇を開く */ } // 残り表183（12-29）：3Dが出なかった・選ぶ前に終わった時、3Dの中で選ぶ印（deckCh）が残り、選ぶ窓も押せる物も出ず抜けられなかった。ふつうの選ぶ窓へ戻す（描き直しは演出の後に）
      if (plugged) fxmFx('plugin', j.srcUid, fxS);
      if (!plugged) fxPlugin.castEnd?.(); // 出せなかった時は、発動の演出を消してそのまま進む
      if (!plugged && j.owns && fxMode() !== 'none') { // 残り表117（12-28 画面係Y）：3Dが出せなかった時も、壊れた札を1枚ずつ墓地へ見せる（前は描き直しで2〜3枚が1コマで消え、墓地が0→2と飛んだ）
        const lost = [...j.owns].map(u => byUid.get(u)).filter(e => e && e.field && !gone.has(e.uid) && (e.kind === 'break' || e.kind === 'banish'));
        if (lost.length) { try { const sh = await playGraves(lost); countGone([...sh]); sh.forEach(u => { gone.add(u); const el = ROOT.querySelector(`#board [data-uid="${u}"]`); if (el) { el.style.visibility = 'hidden'; hidden.push(el); } }); } catch (e) { console.error(e); } }
      }
      
      if (!plugged && j.info.deckPick) fxRec('pick', j.info.deckPick.pick, { key: j.info.key }); // 選んだ札を3Dで見せられなかった時は、合図を残す（デモ版はこれで自分の3Dを出す）
      // 3D演出が動かした札（蘇生・呼び出し）の召喚の知らせは、切り札の登場も含めて重ねない（先輩 12-16：3D演出が優先）
      if (plugged && j.owns) pendingSummons = pendingSummons.filter(s => !(s && s.uid != null && !s.search && !s.handOpen && !s.handAdd && j.owns.has(s.uid)));
      if (plugged && j.info.dim) pendingSummons = pendingSummons.filter(s => s.uid !== j.info.dim.pick);
      if (plugged && j.info.landAt && j.info.graves) pendingSummons = pendingSummons.filter(s => s.uid !== j.info.tgtUid);
      if (j.info.leftAt) { const g = landGhosts.get(j.info.tgtUid); if (g) { /* 3Dが出せなかった時（重い時・演出なし）も、写しで場に見せる（88：3Dが読めないと一度も場に見えなかった） */ g.style.visibility = ''; const o = next.cards[j.info.tgtUid] && next.cards[j.info.tgtUid].owner, pe = ROOT.querySelector(`#board [data-pile="${o}:gy"] [data-uid="${j.info.tgtUid}"]`); if (pe) pe.style.visibility = 'hidden'; bumpCnt(`${o}:gy`, -1); } else landGhostOff(j.info.tgtUid); } // 残り表88：壊す3Dまで、降りたマスに見せておく。見せている間は墓地の数から引き、墓地の上の絵も隠す（場と墓地の両方に同じ札が見えていた。最後の描き直しで実際に戻る）
      if (behindT) { clearTimeout(behindT); behindClose(); }
      // 先輩 12-21（奈落）：3Dが終わっても、使った罠・魔法は置いた所に残し、間を置いてそこから墓地へ飛ばす（消えて、あとで墓地に現れない）
      if (plugged && left && j.srcUid != null && typeof actGhostOn === 'function') actGhostOn(j.srcUid, true);
      if (plugged || (typeof landGhosts !== 'undefined' && (j.info.dest || []).some(c => landGhosts.has(c.uid)))) { (j.info.dest || []).forEach(c => { gone.add(c.uid); hidden.push(c.el); }); countGone((j.info.dest || []).map(c => c.uid)); } // 88：3Dが出せず写しを見せている札を壊す時も、写しと壊れた札（呼び声）を消して先に墓地の数へ（墓地が0→2と一度に飛んでいた）
      if (selfEl && !hidden.includes(selfEl)) faceUpInPlace(selfEl, j.info.self.uid); // 残り表88：場に残る発動した札（呼び声）は、表の絵で戻す（裏の絵で見えていた）
      hide.forEach(el => { if (!hidden.includes(el)) el.style.visibility = ''; });
    }
    if (ep !== fxEpoch) { if (fxN === 0) render(); return; } // BACK で戻した：片付けは undo（数は undo が0にした。引くと、戻した後に始まった演出の数を消してしまう）。195番：止まっていた次の演出（番の初めのドローなど）を、次の操作を待たずに始める が済ませた。描き直しも undo が呼ぶ
    const T = globalThis.__fxTimes ||= [], t0 = performance.now(); // 点検用：3Dの終わり→手札・ボタンが戻る→傾きが戻る、の秒数
    if (typeof fxPlugin !== 'undefined') fxPlugin.busy?.(false);
    // 先輩④ 12-21：傾きを戻す動きと、手札・ボタンを戻す動きを同時に始める（今までは傾きが終わってから手札が戻り、2〜4秒、手札の無い斜めの卓が止まって見えた）
    const tiltBack = fxN <= 1 && typeof tiltTo === 'function' ? boardPlay(false) : null;
    fxStage(false); T.push({ at: Math.round(t0), handBack: Math.round(performance.now() - t0) });
    if (tiltBack) { await tiltBack; T[T.length - 1].tiltDone = Math.round(performance.now() - t0); } // 盤面がふだんの傾きに戻ってから描き直す
    for (const j of jobs) if (j.sig && j.info.leftAt) landGhostOff(j.info.tgtUid); // 残り表88：蘇生してすぐ壊れた札の写し
    hidden.forEach(el => { el.style.visibility = ''; }); // 壊れた札は、描き直す直前まで隠したまま（傾きが戻る間に、壊れた札が場に戻って見えていた。12-24 画面係C・ブラック・ホール）
    fxN = Math.max(0, fxN - 1); fxBlock();
    castHold = null;
    render();
  })();
}
/** 3D演出のカード（x＝その処理）が動かした札：壊した札・呼び出した札（この処理の間の記録）と、演出の中で動かす札 */
function ownedBy3D(next, x, j) {
  const owns = new Set((j.info.dest || []).map(c => c.uid));
  if (j.info.landAt && j.info.graves && j.info.tgtUid != null) owns.add(j.info.tgtUid);
  if (j.info.dim && j.info.dim.pick != null) owns.add(j.info.dim.pick);
  for (const y of resolveSeg(next, x)) if (y.uid != null && y.uid !== x.uid && ((y.kind === 'destroy' && y.src === x.uid) || y.kind === 'summon')) owns.add(y.uid);
  return owns;
}
/** 増援（手札に加えたカード）・封印の黄金櫃（除外したカード）で、いま選ばれたカード。CPU・オンラインでも同じ（先輩 12-03） */
function pickLandings(prev, next, fresh) {
  const src = [...(prev.chain || []).map(l => l.uid), ...fresh.filter(x => x.kind === 'resolve').map(x => x.uid)];
  const keys = new Set(src.filter(u => next.cards[u]).map(u => sigKey(defOf(next, u).name)));
  const out = [], last = fresh.length ? fresh[fresh.length - 1].seq : (next.animSeq ?? 0);
  if (fresh.some(x => x.kind === 'search' && x.player !== undefined)) for (const u of src) if (next.cards[u] && sigKey(defOf(next, u).name) === 'witch') keys.add('witch');
  for (const k of ['reinforce', 'terra', 'witch']) if (keys.has(k)) for (const x of fresh) if (x.kind === 'search' && prev.cards[x.uid] && prev.cards[x.uid].zone === 'deck') out.push({ pick: k, uid: x.uid, p: x.player, d: defOf(next, x.uid), seq: x.seq });
  // 苦渋の決断：手札に加えたカードで、時計の演出（先輩 12-04）
  if (keys.has('struggle')) for (const x of fresh) if (x.kind === 'search' && prev.cards[x.uid] && prev.cards[x.uid].zone === 'deck') out.push({ pick: 'struggle', uid: x.uid, p: x.player, d: defOf(next, x.uid), seq: x.seq });
  if (keys.has('sarco')) for (const p of [0, 1]) for (const u of prev.players[p].deck) if (next.cards[u] && next.cards[u].zone === 'banished') out.push({ pick: 'sarco', uid: u, p, d: defOf(next, u), seq: last + .5 });
  if (keys.has('foolish')) for (const p of [0, 1]) for (const u of prev.players[p].deck) if (next.cards[u] && next.cards[u].zone === 'gy') out.push({ pick: 'foolish', uid: u, p, d: defOf(next, u), seq: last + .5 });
  // ディメンション・マジック：箱の演出は選び始めに流したので、後の破壊は魔力の弾で見せる
  for (const y of fresh) if (y.kind === 'destroy' && next.cards[y.src] && sigKey(defOf(next, y.src).name) === 'dimmagic') out.push({ pick: 'dimbolt', uid: y.uid, p: next.cards[y.uid].owner, d: defOf(next, y.uid), seq: y.seq });
  return out.slice(0, 1);
}
/** その効果の処理の間の記録（次の効果の処理が始まるまで） */
function resolveSeg(next, x) {
  const all = next.anim || [], nx = all.find(y => y.kind === 'resolve' && y.seq > x.seq);
  return all.filter(y => y.seq > x.seq && (!nx || y.seq < nx.seq));
}
/** 専用演出のあるカードの空振り：壊す・無効にする・呼び出す相手がもういなくて、何も起きなかった時（うその演出は出さない） */
const FX_NEEDS = { destroy: ['hole', 'vortex', 'torrent', 'mirror', 'storm', 'cyclone', 'harpie', 'night', 'judgment', 'warning', 'pit', 'bribe'], summon: ['revive', 'burial', 'call'] };
function sigFizzled(next, x) {
  const c = next.cards[x.uid]; if (!c || !x.act) return false;
  const key = sigKey(defOf(next, x.uid).name), seg = resolveSeg(next, x);
  if (FX_NEEDS.destroy.includes(key)) return !seg.some(y => (y.kind === 'destroy' && y.src === x.uid) || y.kind === 'negate');
  if (FX_NEEDS.summon.includes(key)) return !(next.pending && earlySig.has(x.uid)) && !seg.some(y => y.kind === 'summon'); // 3Dの中で出すマスを選ぶ間は、まだ召喚が無い
  // エネミーコントローラー：向きも持ち主も変わらなかった時は出さない
  if (key === 'controller') { const n = next.cards[(x.targets || [])[0]]; return !n || n.zone !== 'mzone'; }
  // 次元幽閉：除外できなかった時は出さない
  if (key === 'prison') { const n = next.cards[(x.targets || [])[0]]; return !n || n.zone !== 'banished'; }
  return false;
}
/* 3Dのディメンション・マジック（差しこみ口）：手札の札・壊す札を選び終わるまで演出を待たせ、選んだ札で最初から流す。
 * 待つ間、盤は発動した時の見た目のまま（リリースする札はその場に残し、呼び出した札は隠す）。自分が発動した時だけ。MOMO 12-12 */
let dimWait = null;
function dimDrop() { if (dimWait && dimWait.ghost) dimWait.ghost.remove(); dimWait = null; dimLive = null; dimPass(false); }
/* ---------- 3Dの中で選ぶディメンション・マジック（12-21）----------
 * 処理に入った時（リリースを選ぶ番）に3Dをすぐ始め、リリース→手札の魔法使い→出すマス→壊す相手を、3Dの中のダイヤで1回ずつ選ぶ。
 * 選び終わったら、その答えを順にエンジンへ流す（3Dは止まらず続く）。3Dが出ない時は、画面上のダイヤで同じ順に選ぶ */
let dimManualInfo = null, dimManualFn = null;
/** 3Dの中で選ぶ間だけ、卓の層（#duel-host）が押しを受けないようにする：3Dの案内のボタン（手札・出すマス）を押せるように */
function dimPass(on) { try { const r = ROOT && ROOT.getRootNode && ROOT.getRootNode(), h = (r && r.host) || document.querySelector('#duel-host'); if (h) h.style.pointerEvents = on ? 'none' : ''; ROOT.querySelectorAll('.fan-layer').forEach(e => { e.style.pointerEvents = on ? 'none' : ''; }); } catch { /* 任意 */ } }
let dimLive = null; // { uids:Set }：3Dが見せている札。墓地へ・召喚・壊れる動きを重ねない
const dimLiveHas = u => !!dimLive && dimLive.uids.has(u);
function dimManual(next, job, x) {
  try {
    const pr = next.pending && next.pending.request, p = next.cards[x.uid] && next.cards[x.uid].controller;
    if (netMode() || p === undefined || p !== ME() || !pr || isRemote(pr.player) || pr.kind !== 'cards' || !/リリース/.test(pr.prompt)) return false;
    if (typeof fxPlugin === 'undefined' || !fxPlugin.has(job.info.name)) return false;
    const card = (u, zone) => ({ uid: u, d: defOf(next, u), atk: currentAtk(next, u), def: currentDef(next, u), ...(zone ? { zone } : {}) });
    const zk = u => `${next.cards[u].controller}:mz:${next.cards[u].index}`;
    const rels = pr.options.filter(u => next.cards[u] && next.cards[u].zone === 'mzone').map(u => card(u, zk(u)));
    const hand = next.players[p].hand.filter(u => u !== x.uid && defOf(next, u).race === '魔法使い族').map(u => card(u));
    const foes = next.players[1 - p].mzone.filter(u => u !== null && u !== undefined).map(u => card(u, zk(u)));
    const free = new Set(rels.map(r => Number(r.zone.split(':')[2])));
    const zones = next.players[p].mzone.map((u, i) => (u === null || u === undefined || free.has(i) ? `${p}:mz:${i}` : null)).filter(Boolean);
    if (!rels.length || !hand.length || !zones.length) return false;
    job.info.dim = { rel: rels[0], hand, foes, pick: null, zone: zones[0], def: false, foe: null,
      choose: { rels, hand, zones, foes, def: false, onDone: a => dimDone(next, a, x.uid) } };
    clearMarks(ROOT); dimPass(true); // 画面上のダイヤは、3Dの中で選ぶ間は出さない
    dimManualFn = a => dimDone(next, a, x.uid);
    dimManualInfo = { rel: rels[0].uid, hand: hand[0].uid, zone: zones[zones.length - 1], foe: foes.length ? foes[0].uid : null }; // 点検用：先頭の候補で選び終える（window.__duel.scene.dimPick）
    return true;
  } catch (e) { console.warn('[演出] 3Dの中で選ぶ形にできません', e); return false; }
}
/* ---------- 3Dの中で選ぶ死者蘇生・リビング・早すぎた（12-21）---------- 蘇らせる札は発動の時に選び済み。処理の時に聞かれる「表示形式」「出すマス」を、3Dの中のダイヤで選ぶ */
const REV_KEYS = ['revive', 'call', 'burial'];
function reviveCan(next, uid) {
  try {
    const pr = next.pending && next.pending.request, c = next.cards[uid];
    if (netMode() || !c || c.controller !== ME() || !pr || isRemote(pr.player) || pr.kind !== 'option') return false;
    if (posBusy || procIntent) return false; // 12-29 先輩（案A）：表示形式は卓のマスに置いて選んだ（続けて答えるマスを3Dで聞き直さない）
    if (!ZONE_Q.test(pr.prompt)) return false; // 表示形式（死者蘇生）は、ほかの特殊召喚と同じ「置いて払う」で選ぶ（3Dの中で横に滑らせる形はやめた）。マスだけ（リビング・早すぎた）は3Dの中のダイヤを押す
    return typeof fxPlugin !== 'undefined' && fxPlugin.has(defOf(next, uid).name);
  } catch { return false; }
}
function reviveManual(next, job, x) {
  try {
    if (!reviveCan(next, x.uid) || job.info.tgtUid == null || !job.info.graves) return false;
    const tgt = job.info.tgtUid;
    job.info.reviveChoose = { onDone: a => reviveDone(a, x.uid, tgt) };
    dimLive = { uids: new Set([tgt, x.uid]) };
    clearMarks(ROOT); dimPass(true);
    dimManualFn = a => reviveDone(a, x.uid, tgt);
    const free = [0, 1, 2, 3, 4].map(i => `${ME()}:mz:${i}`).filter(k => { const i = Number(k.split(':')[2]); return next.players[ME()].mzone[i] === null || next.players[ME()].mzone[i] === undefined; });
    dimManualInfo = { zone: free[free.length - 1], def: false };
    return true;
  } catch (e) { console.warn('[演出] 3Dの中で選ぶ形にできません', e); return false; }
}
function dealManualCan(next, uid) {
  try {
    const pr = next.pending && next.pending.request, c = next.cards[uid];
    if (netMode() || !c || c.controller !== ME() || !pr || isRemote(pr.player) || pr.kind !== 'cards' || pr.min !== 1 || pr.max !== 1) return false;
    return pr.options.every(u => next.cards[u] && next.cards[u].zone === 'hand' && next.cards[u].owner === ME());
  } catch { return false; }
}
function dealManual(next, self) {
  const p = next.pending;
  deckCh = { p }; dimLive = { uids: new Set([self]) }; clearMarks(ROOT); dimPass(true);
  return { onDone: uid => { deckCh = null; dimLive = { uids: new Set([uid, self]) }; dimLive.uids.forEach(u => sigSkip.add(u)); dimPass(false); if (S.pending === p) run({ type: 'answer', value: [uid] }); } };
}
let deckCh = null; // { p: S.pending }：いま3Dの中でデッキの札を選んでいる
const DECK_3D = true; // lab-battle45mid.js の decking() が選んだ札の番号を返さない不具合（onDone に list[i].uid＝undefined）が直るまで、デッキの札を3Dで選ぶ形は止めておく（CODEに連絡済み）
function deckManual(next, job, x) {
  try {
    if (!DECK_3D) return false;
    const pr = next.pending && next.pending.request;
    if (netMode() || x.player !== ME() || !pr || isRemote(pr.player) || pr.kind !== 'cards' || pr.min !== 1 || pr.max !== 1 || !pr.options.length) return false;
    if (!pr.options.every(u => next.cards[u] && next.cards[u].zone === 'deck' && next.cards[u].owner === ME()) || typeof fxPlugin === 'undefined' || !fxPlugin.has(job.info.name)) return false;
    const p = next.pending, self = x.uid;
    job.info.deckChoose = { list: pr.options.map(u => ({ uid: u, d: defOf(next, u) })), onDone: uid => { deckCh = null; dimLive = { uids: new Set([uid, self]) }; dimLive.uids.forEach(u => sigSkip.add(u)); dimPass(false); if (S.pending === p) run({ type: 'answer', value: [uid] }); } };
    deckCh = { p }; dimLive = { uids: new Set([self]) }; clearMarks(ROOT); dimPass(true);
    return true;
  } catch (e) { console.warn('[演出] 3Dの中でデッキから選ぶ形にできません', e); return false; }
}
function reviveDone(a, selfUid, tgt) {
  dimLive = { uids: new Set([tgt, selfUid]) };
  const give = value => { dimLive.uids.forEach(u => sigSkip.add(u)); run({ type: 'answer', value }); };
  for (let n = 0; n < 4 && S && S.pending && !isRemote(S.pending.request.player); n++) {
    const r = S.pending.request, was = S.pending;
    let v;
    if (r.kind === 'option' && ZONE_Q.test(r.prompt)) { const zp = zonePick(); const i = zp && zp.map.get(a.zone); v = i === undefined ? 0 : i; }
    else if (r.kind === 'option' && /の表示形式$/.test(r.prompt)) v = a.def ? 1 : 0;
    else if (r.kind === 'option') v = 0;
    else break;
    give(v);
    if (S.pending === was) break;
  }
}
/** 3Dの中で選び終わった：答えを順にエンジンへ。選んだ札・壊れる札は、3Dが見せているので、あとの動きを重ねない */
function dimDone(next, a, selfUid) {
  dimLive = { uids: new Set([a.rel, a.hand, a.foe, selfUid].filter(v => v !== null && v !== undefined)) }; // 発動した札も、3Dが見せているので、墓地へ運ぶ動きを重ねない
  const give = value => { dimLive.uids.forEach(u => sigSkip.add(u)); run({ type: 'answer', value }); };
  for (let n = 0; n < 8 && S && S.pending && !isRemote(S.pending.request.player); n++) {
    const r = S.pending.request, was = S.pending;
    let v;
    if (r.kind === 'cards' && /リリース/.test(r.prompt)) v = [r.options.includes(a.rel) ? a.rel : r.options[0]];
    else if (r.kind === 'cards' && /特殊召喚/.test(r.prompt)) v = [r.options.includes(a.hand) ? a.hand : r.options[0]];
    else if (r.kind === 'cards' && /破壊/.test(r.prompt)) v = a.foe !== null && a.foe !== undefined && r.options.includes(a.foe) ? [a.foe] : [];
    else if (r.kind === 'option' && ZONE_Q.test(r.prompt)) { const zp = zonePick(); const i = zp && zp.map.get(a.zone); v = i === undefined ? 0 : i; }
    else if (r.kind === 'option') v = 0;
    else break;
    give(v);
    if (S.pending === was) break; // 答えが通らなかった：あとは画面で選ぶ
  }
}
/** 処理に入って最初の選びで取っておく。リリースする札は処理の時に選ぶので（12-21）、ここでは分からない：選んだ後の盤で見つけて、リリースした札の置き場に幽霊の絵を置く（dimGhost） */
function dimKeep(prev, j, uid) {
  const c = prev.cards[uid]; if (!c) return null;
  return { job: j, uid, rel: null, p: c.controller, relZone: null, hand: [...prev.players[c.controller].hand], start: prev, relCard: null };
}
/** 選んだ後の盤から、リリースされた札（処理の始まりは場に居て、いまは墓地にある自分のモンスター）を見つける */
function dimFindRel(w, cur) {
  if (w.rel !== null) return;
  for (const u of w.start.players[w.p].mzone) {
    if (u === null || u === undefined) continue;
    const a = w.start.cards[u], b = cur.cards[u]; if (!a || !b || a.zone !== 'mzone' || b.zone === 'mzone') continue;
    w.rel = u; w.relZone = `${w.p}:mz:${a.index}`; w.relCard = { uid: u, d: defOf(w.start, u), atk: currentAtk(w.start, u), def: currentDef(w.start, u) }; return;
  }
}
/** 待っている間、リリースした札を元のマスに置いたままにする（描き直しで消えたら置き直す） */
function dimGhost() {
  const w = dimWait; if (!w || (w.ghost && w.ghost.isConnected) || w.kind) return;
  dimFindRel(w, S);
  if (!w.relZone) return;
  const z = ROOT.querySelector(`#board [data-zone="${w.relZone}"]`); if (!z) return;
  const img = cardImg(w.relCard.d, w.relCard.atk, w.relCard.def), el = document.createElement('canvas');
  el.width = img.width; el.height = img.height; el.getContext('2d').drawImage(img, 0, 0);
  const cw = z.offsetWidth * .72;
  if (getComputedStyle(z).position === 'static') z.style.position = 'relative';
  el.style.cssText = `position:absolute;left:50%;top:50%;width:${cw}px;height:${cw * 86 / 59}px;transform:translate(-50%,-50%);border-radius:5px;z-index:2;pointer-events:none`;
  z.appendChild(el); w.ghost = el;
}
/** 選び終わった：選んだ札を演出に渡して、待たせていた分を先頭で流す。見本に無い形（壊さない・自分の札を壊す）は今の演出 */
function dimStart(prev, next, fresh, jobs) {
  const w = dimWait; dimDrop();
  if (w.kind) { deckStart(w, prev, next); dimRun(w, next, jobs); return; }
  dimFindRel(w, next);
  const hit = fresh.find(y => y.kind === 'destroy' && y.src === w.uid), h = hit && prev.cards[hit.uid];
  const called = pendingSummons.find(s => s && s.uid != null && w.hand.includes(s.uid) && next.cards[s.uid] && (next.cards[s.uid].zone === 'mzone' || (hit && s.uid === hit.uid))); // 呼び出した札だけが壊れた時は、壊れる前（prev）のマスで見せる
  const c = called && (next.cards[called.uid].zone === 'mzone' ? next.cards[called.uid] : prev.cards[called.uid]);
  const card = (st, u) => ({ uid: u, d: defOf(st, u), atk: currentAtk(st, u), def: currentDef(st, u) });
  const none = !hit || (called && hit.uid === called.uid); // 壊さなかった／呼び出した札だけが壊れた：壊す札の無い形で3Dを見せる（電子盤の卓の見本が対応）。呼び出した札が壊れる動きは、3Dの後の今の演出がそのまま流す
  if (c && w.relCard && c.index !== null && (none || (h && h.zone === 'mzone' && hit.uid !== w.relCard.uid))) {
    const side = none ? 1 - w.p : h.controller; // 壊した札のいる側（相手の札・自分の札）。壊さない時は、使っていない側の札を数えない
    w.job.info.dim = { rel: { ...w.relCard, zone: w.relZone }, // 相手が使った時は、呼び出した札だけ渡す（相手の手札の中身は演出にも見せない）
      hand: w.p === ME() ? w.hand.filter(u => u !== w.uid && defOf(next, u).race === '魔法使い族').map(u => card(next, u)) : [card(next, called.uid)],
      foes: none ? [] : prev.players[side].mzone.filter(u => u !== null && u !== w.relCard.uid).map(u => ({ ...card(prev, u), zone: `${side}:mz:${prev.cards[u].index}` })),
      pick: called.uid, zone: `${c.controller}:mz:${c.index}`, def: c.position === 'def', foe: none ? null : hit.uid };
    sigSkip.add(called.uid); if (!none) sigSkip.add(hit.uid); // 3Dで見せる札は、あとでもう一度飛ばさない
  }
  dimRun(w, next, jobs);
}
/** テラ・フォーミング／おろかな埋葬：選んだ札と、並べるデッキの候補（同じ名前は1枚・選んだ札を含めて5枚まで） */
function deckStart(w, prev, next) {
  const gone = w.kind === 'terra' ? next.players[w.p].hand : next.players[w.p].gy;
  const pick = gone.find(u => w.deck.includes(u));
  if (pick === undefined) return;
  if (w.p !== ME()) { // 相手が使った時：相手の山札の中身は渡さない。選んだ札（手札に加える時に見せる・墓地へ行く）と、伏せたままの候補だけ
    const list = Array.from({ length: Math.min(4, w.deck.length - 1) }, (_, i) => ({ uid: `back${i}`, d: null }));
    list.splice(pick % (list.length + 1), 0, { uid: pick, d: defOf(next, pick), atk: currentAtk(next, pick), def: currentDef(next, pick) });
    w.job.info.deckPick = { list, pick, count: w.deck.length };
    return;
  }
  const fits = u => w.kind === 'terra' ? defOf(next, u).kind === 'spell' && defOf(next, u).subtype === 'フィールド' : defOf(next, u).kind === 'monster';
  const names = new Set([defOf(next, pick).name]), list = [pick];
  for (const u of w.deck) { const d = defOf(next, u); if (list.length < 5 && fits(u) && !names.has(d.name)) { names.add(d.name); list.push(u); } }
  list.sort((a, b) => (defOf(next, a).name < defOf(next, b).name ? -1 : 1));
  w.job.info.deckPick = { list: list.map(u => ({ uid: u, d: defOf(next, u), atk: currentAtk(next, u), def: currentDef(next, u) })), pick, count: w.deck.length };
}
/** 待たせていた演出を、順番の先頭に戻して流す */
function dimRun(w, next, jobs) {
  // 発動した札は、今の盤の場所で光らせ・隠す（発動した時は手札にあったので、覚えておいた場所は古い）
  const el = ROOT.querySelector(`#board [data-uid="${w.uid}"]`), r = el && el.getBoundingClientRect();
  if (el) { w.job.info.self = { uid: w.uid, el, rect: r, d: defOf(next, w.uid), faceUp: true }; if (w.job.glow) w.job.glow = { ...w.job.glow, rect: r }; }
  w.job.seq = -1; w.job.behind = false; jobs.unshift(w.job);
  if (typeof tiltTo === 'function') boardPlay(true);
}
/** 卓に残る3D演出（光の護封剣）を、今の盤に合わせる。渡すのは自分の表側の魔法・罠だけ。MOMO 12-12 */
function holdSync() {
  try {
    if (typeof fxPlugin === 'undefined' || !fxPlugin.sustain) return;
    const on = S && S.winner === null && fxMode() !== 'none';
    const list = on ? [...S.players[ME()].szone, ...S.players[OPP()].szone].filter(u => u !== null && u !== undefined && S.cards[u].faceUp && !(S.chain || []).some(l => l.uid === u)).map(u => { // チェーンに乗っている間（効果が出る前）は、まだ出さない
      const c = S.cards[u], d = defOf(S, u);
      return { uid: u, name: d.name, d, zone: `${c.controller}:st:${c.index}`, turns: c.counters?.swordTurns ?? 0 };
    }) : [];
    fxPlugin.sustain(ROOT, list, u => { const e = [...(S?.anim || [])].reverse().find(x => x.kind === 'destroy' && x.uid === u); return e ? (e.src == null ? 'expire' : 'break') : 'gone'; });
  } catch (e) { console.warn('[演出] 残る演出を合わせられません', e); }
}
/* ---------- 墓地へ行く共通の3D演出（差しこみ口の grave。12-14 演出） ---------- */
/** この1手で墓地・除外へ行くカードを、場面に分ける。kind＝break破壊／release リリース（コストも）／banish除外／spent使用後／discard手札から捨てる／mill デッキから墓地へ */
function graveList(prev, next, fresh, castNow = []) {
  const out = [];
  for (const k of Object.keys(next.cards)) {
    const u = Number(k), pc = prev.cards[u], nc = next.cards[u];
    const tok = !!pc && (pc.zone === 'mzone' || pc.zone === 'emz') && nc.zone === 'none' && String(nc.code).startsWith('token:'); // 場のトークンが壊れた時も割れを見せる（行き先は墓地ではなく消える。演出は token:true で墓地の山の光を出さない・12-22 COLO）
    if (!pc || pc.zone === nc.zone || (nc.zone !== 'gy' && nc.zone !== 'banished' && !tok)) continue;
    const ev = kind => fresh.find(x => x.uid === u && x.kind === kind);
    const destroy = ev('destroy'), discard = ev('discard'), cost = ev('cost'), res = ev('resolve'), used = res || ev('activate');
    const battle = fresh.find(x => x.kind === 'battle' && (x.destroyed || []).includes(u));
    const mon = pc.zone === 'mzone' || pc.zone === 'emz', back = pc.zone === 'szone' || pc.zone === 'fzone';
    let kind = null, zone = null;
    if (nc.zone === 'banished') kind = mon || back ? 'banish' : null; // 手札・墓地・デッキからの除外は、今の移動のまま
    else if (pc.zone === 'deck') kind = 'mill';
    else if (pc.zone === 'hand') {
      if (discard) kind = 'discard';
      else if (used) { kind = destroy ? 'break' : 'spent'; zone = castNow.find(c => c.uid === u)?.zone || `${nc.owner}:st:2`; } // 手札から使って、そのまま終わった魔法
    } else if (tok) kind = destroy || battle ? 'break' : null; // リリース・除外のトークンは今までどおり（消えるだけ）
    else if (mon) kind = destroy || battle ? 'break' : 'release';
    else if (back) kind = destroy ? 'break' : cost ? 'release' : 'spent';
    if (!kind) continue;
    const at = destroy || discard || cost;
    out.push({ uid: u, kind, zone, owner: nc.owner, d: defOf(next, u), field: mon || back, ...(tok ? { token: true } : {}),
      seq: at ? at.seq : battle ? battle.seq + 0.2 : res ? res.seq + 0.5 : 1e9,
      held: back && defOf(next, u).name === '光の護封剣' && !!destroy && destroy.src == null && has3D(defOf(next, u)) });
  }
  return out;
}
/** このあとドロー・手札に加える表示が続くか（続く間は、使った魔法・罠を墓地へ送らない） */
function drawComing() { return pendingSummons.some(j => j && (j.handAdd || j.search)); }
/** 効果の処理が見え終わるまで場に残しておく、使った魔法・罠（墓地へ送るのは最後）。{ moves, P, ghosts } */
let lateGy = null;
/** 150番（先輩 12-24 14:46「攻撃で破壊される時にリバース効果が発動する時は、表側守備表示にフィールドでなり、その効果処理が終わってからガラスのように割れる。ひとつひとつ」）。
 *  戦闘でリバースして、効果を処理してから壊れた札。マスに表側守備表示の写しで残し、効果の動き（捨てる・引く・召喚…）が見え終わってから、最後に割る（playLateGy）。
 *  割れ方の差しこみ口：fxPlugin.grave の kind 'break'（cards[].flip＝true。演出係がガラスの割れに替える）。3Dが出せない時は、ふつうに墓地へ飛ばす */
const flipBrk = new Set(); let flipLate = [];
function flipLateAdd(e, prev) {
  const c = prev.cards[e.uid]; if (!c || c.zone !== 'mzone' || c.index == null) return;
  const zone = `${c.controller}:mz:${c.index}`, z = ROOT.querySelector(`#board [data-zone="${zone}"]`), r = z && z.getBoundingClientRect(), cur = S && S.cards[e.uid];
  let g = null;
  if (r && r.width >= 4 && cur) {
    g = document.createElement('div'); g.className = [...z.classList].filter(k => !/^(aim-|zone-pick)/.test(k)).join(' ') + ' fly-zone';
    const was = [cur.faceUp, cur.position, cur.zone, cur.controller, cur.index]; Object.assign(cur, { faceUp: true, position: 'def', zone: 'mzone', controller: c.controller, index: c.index });
    try { g.innerHTML = cardHtml(e.uid, { field: true }); } finally { [cur.faceUp, cur.position, cur.zone, cur.controller, cur.index] = was; }
    const el = g.firstElementChild;
    if (el) { el.classList.remove('sel', 'can', 'picked', 'back'); el.style.visibility = ''; Object.assign(el.style, { width: '100%', height: '100%', boxSizing: 'border-box' }); el.removeAttribute('data-uid'); el.removeAttribute('aria-label'); el.setAttribute('aria-hidden', 'true'); }
    Object.assign(g.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', margin: 0, zIndex: 2, pointerEvents: 'none' });
    lateLayer().appendChild(g);
    const follow = () => { if (!g.isConnected) return; const zz = ROOT.querySelector(`#board [data-zone="${zone}"]`), q = zz ? zz.getBoundingClientRect() : { width: 0 }; if (q.width >= 4) Object.assign(g.style, { left: q.left + 'px', top: q.top + 'px', width: q.width + 'px', height: q.height + 'px' }); requestAnimationFrame(follow); };
    requestAnimationFrame(follow); // 卓の傾き（演出45度→ふだん26度）が変わっても、マスに付いていく（描き直しでマスの要素が替わるので、毎回探す）
  }
  flipLate.push({ uid: e.uid, zone, owner: e.owner, d: e.d, g, to: cur ? cur.zone : 'gy' });
  dropFlight([e.uid]); // あとのふつうの移動では飛ばさない
}
async function playFlipLate() {
  const L = flipLate; flipLate = [];
  for (const f of L) {
    try {
      await spentGap(f.uid); // 効果の動きが見え終わってから、間を置いて
      fxmGrave(f.uid);
      const ok = fxMode() !== 'none' && typeof fxPlugin !== 'undefined' && await fxPlugin.grave(ROOT, { kind: 'break', onStart: () => { if (f.g) f.g.remove(); }, cards: [{ uid: f.uid, d: f.d, owner: f.owner, zone: f.zone, flip: true }] });
      if (f.g) f.g.remove();
      if (ok) fxRec('grave', f.uid, { key: 'break' });
      else if (f.g) { const r = f.g.getBoundingClientRect(); const P = { piles: snapRects().piles, from: new Map([[f.uid, r]]) }; await flyOne({ u: f.uid, from: 'mzone', to: f.to, fromP: f.owner, toP: f.owner, face: true, d: f.d }, P, 0); }
    } catch (e) { console.error(e); }
    if (f.g) f.g.remove();
  }
}
const wasResolved = u => (S.anim || []).some(x => x.kind === 'resolve' && x.uid === u);
function lateLayer() {
  let l = $('.late-layer');
  if (!l) { l = document.createElement('div'); l.className = 'late-layer'; $('.droot').appendChild(l); }
  return l;
}
/** 取っておいた使用後の札を、墓地へ飛ばす（ドローなどが見え終わった後に呼ぶ） */
async function playLateGy() {
  const L = lateGy; lateGy = null;
  if (!L) { await playFlipLate(); return; }
  try {
    for (const m of L.moves) await spentGap(m.u); // 効果の動き（裏返し・攻守・LP・破壊・特殊召喚…）が見え終わってから
    L.ghosts.forEach(g => g.remove());
    L.moves.forEach(m => { fxmGrave(m.u); if (['gy', 'banished'].includes(m.to)) m.cntKey = `${m.toP}:${m.to}`; }); // 残り表94：着いた時に墓地の数を足す
    await Promise.all(L.moves.map((m, i) => flyOne(m, L.P, i)));
  } catch (e) { console.error(e); }
  await playFlipLate(); // 150番：使った札が墓地へ行った後で、リバースした札を割る
  const l = $('.late-layer'); if (l) l.remove();
}
/** 墓地へ行く演出を出す。返り値は、出せたカードの番号（出せなかった分は、呼んだ側が今の移動で見せる） */
async function playGraves(list) {
  const shown = new Set();
  if (!list.length || fxMode() === 'none') return shown;
  await null; // この後の queueMoves が移動を書きとめてから（盤はまだ描き直されない）
  // 盤にある札は、今の場所が測れる時だけ
  const ok = list.filter(e => !e.field || !!ROOT.querySelector(`#board .zone:not(.pile) > [data-uid="${e.uid}"]`));
  const mill = ok.filter(e => e.kind === 'mill');
  if (mill.length && typeof pendingMoves !== 'undefined' && pendingMoves) { // デッキの上から送る札は、先に表にして並べて見せる
    const top = mill.filter(e => !fanPicked.has(e.uid)); // 自分で扇から選んだ札は、もう見ているので並べない
    if (top.length) {
      const P = { piles: snapRects().piles, from: new Map() };
      await revealMill(top.map(e => ({ u: e.uid, d: e.d, fromP: e.owner })), P);
      P.from.forEach((r, u) => pendingMoves.from.set(u, r));
    }
    mill.forEach(e => (pendingMoves.milled ||= new Set()).add(e.uid)); // 移動で見せ直す時は、並べない
  }
  for (const kind of [...new Set(ok.map(e => e.kind))]) { // 残り表117（12-28 画面係Y）：種類（破壊・使用後・除外…）ごとに、前の種類が終わってから（同時に動かさない）
    const cards = ok.filter(e => e.kind === kind), stag = graveStag(kind, cards.length);
    const tm = landCount(kind, cards, stag); // 残り表87：2枚以上が続けて墓地へ着く時は、着いた順に1枚ずつ数を足す
    const done = await fxPlugin.grave(ROOT, { kind, stag, onStart: tm.start, cards: cards.map(e => ({ uid: e.uid, d: e.d, owner: e.owner, ...(e.zone ? { zone: e.zone } : {}), ...(e.token ? { token: true } : {}) })) }); // トークンの印も渡す（演出が墓地の山の光を出さない）
    if (done && tm.flush) await tm.flush(); tm.stop(done);
    if (done) cards.forEach(e => { shown.add(e.uid); fxRec('grave', e.uid, { key: kind }); });
  }
  dropFlight([...shown]);
  return shown;
}
/** 残り表87：墓地の3D（lab-grave45.js）は札を150msずつずらして運ぶ。3Dが卓に出た時（onStart）から数えて、最後の1枚の前までは、その札の動きが終わる時に置き場の数を1つ足す（最後の1枚は、呼んだ側が終わりに足す）。
 *  時間は lab-grave45.js の DUR・STAG と同じ。3Dが出なかった時は足した分を戻す */
const GRAVE_DUR = { break: 2100, release: 1400, banish: 1800, spent: 1000, discard: 1300, mill: 1300 }, GRAVE_STAG = 150, GRAVE_ONE = { break: 380, release: 340, banish: 340, spent: 340, discard: 260, mill: 240 }, preCounted = new Set();
/** 残り表117（12-28 画面係Y・先輩12-24「同時に起きる物は1枚ずつ見せる」）：2枚以上の時は、1枚ずつ分かる間（0.24〜0.38秒）をあけて運ぶ。1枚の時は今まで通り */
const graveStag = (kind, n) => (n >= 2 && GRAVE_ONE[kind]) || GRAVE_STAG;
function landCount(kind, cards, stag = GRAVE_STAG) {
  const ts = [], did = [];
  let lastAt = 0; // 残り表87（12-25 画面係Y）：前に足した時刻。次は最低130msあける（重いコマの後にタイマーが2つ同じコマで鳴っていた）
  let doneAll = false; const go = t0 => { const rest = cards.slice(0, -1); const step = i => { if (i >= rest.length) { doneAll = true; return; } const due = Math.max(GRAVE_DUR[kind] + i * stag - 40 - (performance.now() - t0), lastAt ? lastAt + 130 - performance.now() : 0, 0); ts.push(setTimeout(() => {
    const e = rest[i], n = S && S.cards[e.uid]; if (n && ['gy', 'banished'].includes(n.zone) && !preCounted.has(e.uid)) { preCounted.add(e.uid); did.push(e.uid); bumpCnt(`${n.owner}:${n.zone}`, 1); lastAt = performance.now(); }
    step(i + 1);
  }, due)); }; step(0); }; // t0＝3Dの時計の始まり（3Dの最初のコマの時刻）。少し早めに足す（最後の1枚の、終わりに足す数と重ならない）
  const on = cards.length >= 2 && !!GRAVE_DUR[kind] && fxMode() !== 'none';
  return { start: t0 => { if (on && !ts.length) go(t0 || performance.now()); }, async flush() { if (!ts.length) return; for (let k = 0; k < 20 && !doneAll; k++) await new Promise(r => setTimeout(r, 30)); const w = lastAt + 130 - performance.now(); if (lastAt && w > 0) await new Promise(r => setTimeout(r, w)); }, /* 残り表87：最後の1枚（呼んだ側が足す）も、前の1枚から130msあける */ stop(ok) { ts.forEach(clearTimeout); if (!ok) for (const u of did) { preCounted.delete(u); const n = S.cards[u]; if (n) bumpCnt(`${n.owner}:${n.zone}`, -1); } } };
}
/** 3Dで見せた札は、あとの移動でもう一度飛ばさない */
function dropFlight(uids) {
  if (typeof pendingMoves !== 'undefined' && pendingMoves) pendingMoves.moves = pendingMoves.moves.filter(m => !uids.includes(m.u));
}
/** この1手で場に置いた札のうち、普通の召喚の3D演出を出す分。made＝この1手の召喚の知らせ（無い時は、召喚の応答を待っている窓を見る） */
function summonList(prev, next, uids, made) {
  const out = [];
  for (const u of uids) {
    const c = next.cards[u], pc = prev.cards[u];
    if (!c || c.zone !== 'mzone') continue;
    const a = made.find(x => x.uid === u), w = next.window;
    const how = a?.how ?? (w?.mode === 'summoning' && w.cont?.uid === u ? w.cont.how : null);
    // トークン（おジャマトークンなど）は前の盤に無いので、ふつうの召喚の出方で見せる（いつの間にか場に出ないように。残り表61番）
    const tokNew = String(c.code).startsWith('token:') && !!pc && pc.zone !== 'mzone' && pc.zone !== 'emz'; // 残り表90（12-25 画面係Y）：前の盤で場の外に居たトークン（おジャマトリオの3体目）
    if (!pc || tokNew) {
      if (String(c.code).startsWith('token:') && (how === 'special' || (tokNew && how == null))) out.push({ uid: u, kind: 'normal', how, token: true, ...(tokNew ? { tokNew: true } : {}), ...(c.position === 'def' ? { defense: true } : {}), seat: c.controller, zone: `${c.controller}:mz:${c.index}`, seq: a ? a.seq : 1e9 + 1,
        d: defOf(next, u), atk: currentAtk(next, u), def: currentDef(next, u) });
      continue;
    }
    // 先輩 12-16：レベル5以上のモンスターは、召喚の方法を問わず「くるくる回ってドン」（high）。墓地からの特殊召喚には、召喚の演出を出さない
    const hi = how != null && how !== 'set' && c.faceUp && (defOf(next, u).level ?? 0) >= 5 && pc.zone !== 'gy';
    const kind = hi ? (how === 'flip' ? (pc.zone === 'mzone' && !pc.faceUp ? 'high' : null) : pc.zone !== 'mzone' && pc.zone !== 'emz' ? 'high' : null)
      : how === 'set' ? (pc.zone === 'hand' && !c.faceUp ? 'set' : null)
        : how === 'flip' ? (pc.zone === 'mzone' && !pc.faceUp && c.faceUp ? 'flip' : null)
          : (how === 'normal' || how === 'advance') && pc.zone === 'hand' ? how : null; // 特殊召喚は今のまま
    if (!kind) continue;
    const secret = kind === 'set' && isRemote(c.controller); // 相手の伏せる札は、中身を渡さない
    out.push({ uid: u, kind, how, ...(kind === 'high' ? { from: pc.zone } : {}), seat: c.controller, zone: `${c.controller}:mz:${c.index}`, seq: a ? a.seq : 1e9 + 1,
      d: secret ? null : defOf(next, u), ...(kind === 'set' ? {} : { atk: currentAtk(next, u), def: currentDef(next, u) }) });
  }
  return out;
}
/** 召喚の3D演出を出す。出せた分は、手札からの移動でもう一度飛ばさない */
async function playSummon(m, more = []) {
  if (fxMode() === 'none') return;
  await null; // この後の queueMoves が移動を書きとめてから（盤はまだ描き直されない）
  if ([m, ...more].every(x => x.tokNew)) { // 残り表90：3Dで描けないトークンは、そのマスに札を置いて見せてから次へ（墓地へ行く前に場に見える）
    for (const x of [m, ...more]) { const z = ROOT.querySelector(`#board [data-zone="${x.zone}"]`); if (z && !z.querySelector('.card') && S.cards[x.uid]) { z.innerHTML = cardHtml(x.uid, { field: true }); fxRec('summon3d', x.uid, { key: 'token-put' }); } }
    await new Promise(res => setTimeout(res, 600)); return;
  }
  const ms = [m, ...more], cards = ms.map(m => ({ uid: m.uid, d: m.d, owner: m.seat, zone: m.zone, ...(m.from ? { from: m.from } : {}), ...(m.atk === undefined ? {} : { atk: m.atk, def: m.def }), ...(m.defense ? { defense: true } : {}), ...(m.token ? { rect: ROOT.querySelector(`#board [data-zone="${m.zone}"]`)?.getBoundingClientRect() } : {}) })); // トークンは同じ効果で出た分を1回で。手札から来たように見せず、出るマスの上から出す
  if (!await fxPlugin.summon(ROOT, { kind: m.kind, cards })) return;
  for (const m of ms) fxRec('summon3d', m.uid, { key: m.kind });
  dropFlight(ms.map(m => m.uid));
  for (const j of pendingSummons) if (ms.some(m => j.uid === m.uid)) j.shown = true; // 見せ終わった札は、描き直しで隠さない
}
function summonInfo(prev, next, x) {
  const c = next.cards[x.uid];
  if (!c || !['mzone', 'emz'].includes(c.zone)) return null;
  // 相手の裏側のカードは中身を見せない
  const faceDown = !c.faceUp || x.how === 'set';
  // 切り札：表側で出た時だけ（裏側のカードは中身が分かってしまうので、何も出さない）
  const a = !faceDown || x.how === 'flip' ? aceOf(next, x.uid) : null;
  // 先輩 12-16：墓地から特殊召喚された札には、召喚の演出（切り札の登場も）を出さない。3D演出（死者蘇生など）だけ
  const quiet = (x.from ?? prev?.cards?.[x.uid]?.zone) === 'gy';
  const ace = a && !quiet ? { cls: a.cls, fallback: a.fallback, big: firstEntrance(aceSeen, x.uid, a.fallback), side: NAME(c.controller) } : null;
  return { uid: x.uid, how: x.how, faceDown: faceDown && x.how !== 'flip', d: defOf(next, x.uid), ace, ...(quiet ? { quiet: true } : {}) };
}
/** 召喚の知らせ：切り札の音（絵の演出は出さない） */
function announceSummon(j) {
  const el = ROOT.querySelector(`#board [data-uid="${j.uid}"]`);
  if (!el || j.quiet) return;
  fxRec('summon', j.uid);
  const a = j.ace;
  if (!a) return;
  if (a.cls !== 'partner' && a.big && !a.fallback) play([a.cls === 'god' ? 'aceGod' : 'aceLand']); // 相棒は音も台詞も無し（先輩 12-14）
}
/** 画面を更新した後：召喚の知らせと、手札まわりのカードの移動を順に出す */
function playPendingSummons() {
  if (((typeof lateGy !== 'undefined' && lateGy && !pendingSummons.length && fxN === 0) || (typeof flipLate !== 'undefined' && flipLate.length && !pendingSummons.length && fxN === 0))) { fxN++; fxBlock(); playLateGy().then(() => { fxN = Math.max(0, fxN - 1); fxBlock(); render(); }); return true; } // 続きの表示が無かった時も、取っておいた札は必ず墓地へ
  if (!pendingSummons.length || (fxN > 0) || dimWait) return false;
  if (typeof fxPlugin !== 'undefined') fxPlugin.castEnd?.();
  const all = pendingSummons, jobs = all.filter(j => j.search || j.handOpen || j.handAdd);
  pendingSummons = [];
  const plain = all.filter(j => !jobs.includes(j));
  plain.forEach(announceSummon); // 召喚の知らせは待たせない
  if (plain.some(j => j && j.uid != null)) { const t = performance.now(); fxmFx('summon', null, t, t + 1000); } // 召喚の動きが見え終わってから、使った札は墓地へ
  // 描き直しで隠した札（特殊召喚など、見せる演出が無い分）は、ここで戻す。戻さないと次の操作まで場に写らない（先輩 12-15）
  for (const j of plain) if (j && j.uid != null && !j.search && !j.handOpen && !j.handAdd) { const el = ROOT.querySelector(`#board [data-uid="${j.uid}"]`); if (el && el.style.visibility === 'hidden') el.style.visibility = ''; }
  if (!jobs.length) {
    if (typeof lateGy !== 'undefined' && (lateGy || (typeof flipLate !== 'undefined' && flipLate.length)) && fxN === 0) { fxN++; fxBlock(); playLateGy().then(() => { fxN = Math.max(0, fxN - 1); fxBlock(); render(); }); return true; } // 召喚などの動きだけの時も、取っておいた札は必ず墓地へ（間を置いて）
    return false;
  }
  fxN++; fxBlock();
  (async () => {
    const ep = fxEpoch;
    for (const j of jobs) {
      if (ep !== fxEpoch) break;
      let en = null; try { const fr = j.handAdd && j.drew && j.p === ME() && !isRemote(j.p) && fxN === 1; if (fr) { fxN = 0; fxBlock(); } /* 残り表101：自分が引く札の、飛ぶ前の間は演出中に数えない */ try { en = await seqStep(j.search ? 'search' : j.ts ? 'odraw' : 'draw'); /* 168番：番の初めのドローは、番が替わってから0.25秒で引き始める（相手のドローの146番と同じ間。前は0.8秒＋フェイズの印0.3秒＋0.8秒で、手札の数が約2.7秒合わなかった） */ } finally { if (fr && ep === fxEpoch) { fxN++; fxBlock(); } } /* 195番：BACK で戻した後（undo が数を0にした）は足し直さない */ if (j.handAdd && j.drew && !j.deckOut) { j.deckOut = true; bumpCnt(`${j.p}:deck`, -j.added.length); } /* 残り表86：デッキが減るのは、引く動きが始まる所 */ await (j.search ? cpuSearchFx(j) : j.handOpen ? handOpenFx(j) : handAddFx(j)); } catch (e) { console.error(e); } finally { seqFin(en); if (j.ts) turnDraw = false; } // 引く・手札に加える・サーチも、前の動きから間を置いて
    }
    turnDraw = false;
    if (ep !== fxEpoch) { if (fxN === 0) render(); return; } // 195番（12-29 門A7代目 664：BACK の後、番の初めのドローが次に押すまで2.2秒始まらなかった）：数は undo が0にしたので引かない・待っていたドローをすぐ始める
    try { if (typeof playLateGy === 'function') await playLateGy(); } catch (e) { console.error(e); } // ドローが見え終わってから、使った札を墓地へ
    fxN = Math.max(0, fxN - 1); fxBlock();
    render();
  })();
  return true;
}
/* ---------- カードごとの専用演出：発動したカード・破壊されるカード・盤面の位置を集める ---------- */
const sigSkip = new Set();
/** そのカードに3D演出があるか（差しこみ口の表） */
const has3D = d => typeof fxPlugin !== 'undefined' && !!fxPlugin.has?.(d.name);
function sigInfo(prev, next, x, fresh) {
  if (!prev.cards[x.uid]) return null;
  const d = defOf(prev, x.uid), key = sigKey(d.name);
  // 混沌帝龍の起動効果と、死皇帝の陵墓の効果の使用は、カードの発動でなくても専用演出を出す
  if (!key || (!x.act && key !== 'emperor' && key !== 'tomb' && key !== 'witch')) return null;
  const q = sel => ROOT.querySelector(sel);
  const elOf = u => q(`#board [data-uid="${u}"]`);
  const cardOf = u => {
    const g = landGhosts.get(u), el = g || elOf(u), c = prev.cards[u];
    if (!el || !c) return null;
    if (g) { const dd = defOf(prev, u); return { uid: u, el: g, rect: g.getBoundingClientRect(), d: dd, atk: dd.atk, def: dd.def, faceUp: true, defPos: false }; } // 残り表88：蘇生してすぐ壊れる札は、降りたマスの写しから（墓地の山を壊さない）
    return { uid: u, el, rect: el.getBoundingClientRect(), d: defOf(prev, u), atk: currentAtk(prev, u), def: currentDef(prev, u),
      faceUp: !el.classList.contains('back'), defPos: c.position === 'def' && (c.zone === 'mzone' || c.zone === 'emz') };
  };
  const center = el => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  const p = x.player, me = p === ME(), boardEl = q('#board');
  if (!boardEl) return null;
  const br = boardEl.getBoundingClientRect(), mid = q('#board [data-pile="0:banished"]');
  const rowY = key => { const r = q(`#board [data-zone="${key}"]`); return r ? center(r).y : br.top + br.height / 2; };
  const board = { left: br.left, top: br.top, right: br.right, bottom: br.bottom, cx: br.left + br.width / 2, cy: mid ? center(mid).y : br.top + br.height / 2,
    myMonY: rowY(`${p}:mz:0`), oppMonY: rowY(`${1 - p}:mz:0`), myStY: rowY(`${p}:st:0`) };
  const fieldMons = [0, 1].flatMap(pp => prev.players[pp].mzone).concat(prev.emz).filter(u => u !== null && u !== undefined);
  const destU = fresh.filter(y => y.kind === 'destroy' && y.src === x.uid).map(y => y.uid);
  const dest = destU.map(cardOf).filter(Boolean);
  // 奈落の落とし穴：本当に除外された時だけ、除外の置き場（持ち主の側）を渡す（「除外」の終わり方を出す）
  if (key === 'pit') for (const c of dest) { const n = next.cards[c.uid]; if (n && n.zone === 'banished') c.ban = center(pileEl(n.owner, 'banished')); }
  const self = cardOf(x.uid);
  if (self) self.faceUp = true; // セットしていたカードも、発動したら表を見せる
  const att = key === 'mirror' && prev.battle ? cardOf(prev.battle.attacker) : null;
  const tgtU = (x.targets || [])[0];
  const target = tgtU !== undefined ? cardOf(tgtU) : null;
  const tgtOwner = tgtU !== undefined && prev.cards[tgtU] ? prev.cards[tgtU].owner : p;
  const mons = fieldMons.map(cardOf).filter(Boolean);
  const opp = mons.filter(c => prev.cards[c.uid].controller !== p);
  const traps = [0, 1].flatMap(pp => prev.players[pp].szone).filter(u => u !== null && u !== x.uid && (!prev.cards[u].faceUp || defOf(prev, u).kind === 'trap')).map(cardOf).filter(Boolean);
  // 強欲な壺：ドローしたカードは壺から飛ばすので、いつもの移動はしない
  const drawn = next.players[p].hand.filter(u => prev.cards[u] && prev.cards[u].zone === 'deck');
  // 魔宮の賄賂：賄賂を受けた相手のドローも、演出の中で山札から飛ばすので、いつもの移動はしない
  const oppDrawn = key === 'bribe' ? next.players[1 - p].hand.filter(u => prev.cards[u] && prev.cards[u].zone === 'deck') : [];
  // 手札抹殺・手札断殺：捨てる手札と引くカードは、演出の中で動かす
  const thrown = [], draws = [], handEls = [], handSkip = [];
  if (key === 'erase' || key === 'sever') for (const pp of [p, 1 - p]) {
    const mid0 = center(q(pp === ME() ? '#hand0' : '#hand1')) || { x: br.left + br.width / 2, y: pp === ME() ? br.bottom : br.top };
    for (const u of prev.players[pp].hand) {
      const n = next.cards[u]; if (u === x.uid || !n || n.zone !== 'gy') continue;
      const e = q(`#hand0 [data-uid="${u}"], #hand1 [data-uid="${u}"]`);
      thrown.push({ ...(center(e) || mid0), d: defOf(next, u), mine: pp === ME(), gy: center(pileEl(pp, 'gy')) }); handSkip.push(u); if (e) handEls.push(e);
    }
    for (const u of next.players[pp].hand) if (prev.cards[u] && prev.cards[u].zone === 'deck') { draws.push({ from: center(pileEl(pp, 'deck')) || mid0, to: mid0 }); handSkip.push(u); }
  }
  // 次元幽閉：除外されるモンスター
  let prisoner = null;
  if (key === 'prison' && target) { const n = next.cards[target.uid]; if (n && n.zone === 'banished') { prisoner = { ...target, ban: center(pileEl(n.owner, 'banished')) }; handSkip.push(target.uid); } }
  // ディメンション・マジック：リリースするモンスターと、呼び出す場所
  let seal = null;
  if (key === 'dimmagic') {
    const rel = mons.find(c => prev.cards[c.uid].controller === p && next.cards[c.uid] && next.cards[c.uid].zone === 'gy' && !destU.includes(c.uid));
    if (rel) { seal = { rect: rel.rect, d: rel.d, uid: rel.uid }; handSkip.push(rel.uid); handEls.push(rel.el); }
    dest.length = 0; // 破壊はここでは見せない（3D演出かカードの移動で分かる）
  }
  // 混沌帝龍：墓地へ送られる、お互いの手札と場の全部のカード
  let selfGy = null;
  if (key === 'emperor') for (const pp of [0, 1]) {
    const P = prev.players[pp], list = [...P.hand, ...P.mzone, ...P.szone, P.fzone, ...prev.emz.filter(u => u !== null && u !== undefined && prev.cards[u].controller === pp)];
    for (const u of list) {
      const n = u === null || u === undefined ? null : next.cards[u]; if (!n || n.zone !== 'gy') continue;
      if (u === x.uid) { selfGy = center(pileEl(n.owner, 'gy')); handSkip.push(u); continue; }
      const e = q(`#board [data-uid="${u}"], #hand0 [data-uid="${u}"], #hand1 [data-uid="${u}"]`);
      const c = e ? center(e) : center(q(pp === ME() ? '#hand0' : '#hand1')) || { x: br.left + br.width / 2, y: pp === ME() ? br.bottom : br.top };
      const def = prev.cards[u].position === 'def' && (prev.cards[u].zone === 'mzone' || prev.cards[u].zone === 'emz');
      thrown.push({ ...c, d: defOf(next, u), faceUp: e ? !e.classList.contains('back') : false, w: e ? (def ? e.offsetHeight : e.offsetWidth) : 44, rot: def ? Math.PI / 2 : 0, gy: center(pileEl(n.owner, 'gy')) });
      handSkip.push(u); if (e) handEls.push(e);
    }
  }
  // エネミーコントローラー：向きを変える／コントロールを得る
  let ctrl = null;
  if (key === 'controller' && target) {
    const n = next.cards[target.uid], o = prev.cards[target.uid];
    if (n && n.zone === 'mzone') {
      const stolen = n.controller !== o.controller, r = target.rect, oldDef = target.defPos;
      ctrl = { stolen, oldDef, newDef: n.position === 'def', to: stolen ? center(q(`#board [data-zone="${n.controller}:mz:${n.index}"]`)) : null,
        from: { x: r.left + r.width / 2, y: r.top + r.height / 2, w: oldDef ? r.height : r.width, rot: oldDef ? Math.PI / 2 : 0, img: target.faceUp ? cardImg(target.d, target.atk, target.def) : backImg() } };
      handSkip.push(target.uid); handEls.push(target.el);
    }
  }
  // 月の書・砂塵のバリア・闇の護封剣：表側から裏側守備になるモンスター
  const flips = [];
  if (key === 'moon' || key === 'dust' || key === 'darksword') for (const c of mons) {
    const n = next.cards[c.uid]; if (!n || n.faceUp || !c.faceUp || (n.zone !== 'mzone' && n.zone !== 'emz')) continue;
    const r = c.rect;
    flips.push({ uid: c.uid, from: { x: r.left + r.width / 2, y: r.top + r.height / 2, w: c.defPos ? r.height : r.width, rot: c.defPos ? Math.PI / 2 : 0, img: cardImg(c.d, c.atk, c.def) } });
    handSkip.push(c.uid); handEls.push(c.el);
  }
  const skip = [...dest.map(c => c.uid), ...(key === 'greed' ? drawn : []), ...oppDrawn, ...handSkip];
  // 蘇生などで呼び出したモンスターが降りる場所（今の盤面の、そのマス）
  let land = null;
  const nt = tgtU !== undefined ? next.cards[tgtU] : null;
  if (nt && nt.zone === 'mzone' && nt.index !== null) {
    land = center(q(`#board [data-zone="${nt.controller}:mz:${nt.index}"]`));
  }
  // 3D演出（差しこみ口）の蘇生で使う：両方の墓地の札（公開されている情報だけ）と、降りるマス・表示形式。MOMO 12-12
  const graves = key === 'revive' || key === 'call' || key === 'burial' ? [0, 1].map(pp => prev.players[pp].gy.map(u => { const c = defOf(prev, u); return { uid: u, d: c, atk: c.atk, def: c.def }; })) : null;
  let landAt = nt && nt.zone === 'mzone' && nt.index !== null ? { zone: `${nt.controller}:mz:${nt.index}`, def: nt.position === 'def' } : null, leftAt = false;
  if (!landAt && graves && tgtU !== undefined && nt && prev.cards[tgtU] && prev.cards[tgtU].zone === 'gy' && resolveSeg(next, x).some(y => y.kind === 'summon' && y.uid === tgtU)) { // 残り表88：蘇生した札が同じ1手で場を離れた。降りたマスは、蘇生した人の場の最初の空き（CPUは左詰め）
    const i = prev.players[p].mzone.findIndex(u => u === null || u === undefined);
    if (i >= 0) { landAt = { zone: `${p}:mz:${i}`, def: false }; leftAt = true; land = center(q(`#board [data-zone="${landAt.zone}"]`)); landGhostMake(tgtU, landAt.zone, false); }
  }
  const ns = next.cards[x.uid], selfAt = ns && ns.zone === 'szone' && ns.index !== null ? `${ns.controller}:st:${ns.index}` : null; // 場に残る札（装備など）が置かれるマス
  return {
    sig: true, seq: x.seq, skip,
    hide: [self, ...dest, att, prisoner].filter(Boolean).map(c => c.el).concat(handEls),
    info: { key, name: d.name, kind: d.kind, subtype: d.subtype, me, speed: fxMode() === 'short' ? 2 : 1, board,
      uid: x.uid, d, self, dest, att: prisoner || att, target, opp, mons, traps, drawn: drawn.length, land, graves, landAt, leftAt, selfAt, tgtUid: tgtU ?? null, seal, thrown, draws, selfGy, ctrl, flips, effectUse: !x.act,
      myGy: center(pileEl(p, 'gy')), oppGy: center(pileEl(1 - p, 'gy')),
      deck: center(pileEl(p, 'deck')), gy: center(pileEl(tgtOwner, 'gy')), hand: center(q(p === mySeat ? '#hand0' : '#hand1')),
      oppDeck: center(pileEl(1 - p, 'deck')), oppHand: center(q(p === mySeat ? '#hand1' : '#hand0')) },
  };
}
/** 攻撃のダメージの数字と、出す場所（描き直す前の盤面で測る） */
function hitOf(prev, x) {
  const elOf = uid => ROOT.querySelector(`#board [data-uid="${uid}"]`);
  const dmg = x.damage.reduce((m, d) => Math.max(m, d.amount), 0);
  const aEl = elOf(x.attacker);
  if (!dmg || !aEl || !prev.cards[x.attacker]) return null;
  const atkP = prev.cards[x.attacker].controller, defP = 1 - atkP, hurt = x.damage[0].player;
  let r;
  if (hurt === atkP) r = aEl.getBoundingClientRect();
  else if (x.target !== null) { const t = elOf(x.target); if (!t) return null; r = t.getBoundingClientRect(); }
  else {
    // スマホではLPの帯が上にまとまっているので、盤面のすぐ外（自分なら下、相手なら上）をねらう
    const b = $('#board').getBoundingClientRect();
    // 12-12 先輩：斜めの盤面の上の端だと、ダメージの数字の上半分が切れた。盤面の端ではなく、相手側・自分側の真ん中あたりをねらう
    const hh = b.height * .16, top = defP === ME() ? b.bottom - hh - b.height * .2 : b.top + b.height * .2;
    const sr = narrow() ? null : sideEl(defP)?.getBoundingClientRect(); // PCで名札が見えない時（決着など）は、盤の上をねらう（画面の左端に出ない。残り表54番）
    r = sr && sr.width > 0 && sr.height > 0 ? sr : { left: b.left + b.width * .3, width: b.width * .4, top, height: hh };
  }
  return { dmg, p: hurt, ...dmgSpot(r) }; // p＝ダメージを受けた人（185番：その人の台のLPを、数字と一緒に動かす）
}
/** ダメージの数字（動かさずに少しの間だけ出す。進行は待たせない） */
function showDamage(h) {
  const host = ROOT.querySelector('.droot'); if (!host) return;
  const n = document.createElement('div');
  n.className = 'dmg-num';
  n.textContent = `-${h.dmg}`;
  Object.assign(n.style, { left: h.x + 'px', top: h.y + 'px' });
  host.appendChild(n);
  setTimeout(() => n.remove(), 1200);
}

/** ダメージの数字を出す場所：数字がいつも全部見えるように、上は名札（ライフの帯）の下、下は手札・ボタンの欄の上に収める（12-12 先輩） */
function dmgSpot(r) {
  const vis = s => [...ROOT.querySelectorAll(s)].map(e => e.getBoundingClientRect()).filter(q => q.height > 0 && q.bottom > 0 && q.top < innerHeight);
  const topLimit = Math.max(0, ...vis('.droot > header.top, .pstrip').map(q => q.bottom)) + 96; // 数字の高さ（拡大の後で約60px）＋上へ浮く分（34px）
  const lows = vis('#tray, #dock, .hand').map(q => q.top).filter(t => t > innerHeight * .5);
  const botLimit = Math.min(innerHeight, ...lows) - 16;
  const y = r.top + Math.min(r.height / 2, 40);
  return { x: Math.min(innerWidth - 80, Math.max(80, r.left + r.width / 2 + 40)), y: botLimit > topLimit ? Math.min(botLimit, Math.max(topLimit, y)) : innerHeight / 2 };
}

/* ---------- 相手の返事を待つ「考え中」は、返せる札があっても無くても、最低1.5秒（先輩 12-13：待ちの有無で手の内が分からないように） ----------
 * 自分が発動した（自分の発動に重ねずに進んだ）時に始め、置き終わった所から数える。召喚・反転召喚・特殊召喚・攻撃は、その操作から数える。
 * 返せる札がある時は CPU の手番がこの締め切りまで待ち（考えるのが長い時はそのまま）、無い時は結果を見せる前にこちらで同じだけ待つ。
 * 2回タップの飛ばしは発動の動きだけを飛ばすので、待ちの長さは変わらない */
const OPP_WAIT_MIN = 2000; // 12-15 先輩：相手の行動に、気づける間を（1.5秒→2秒）
let oppWait = null;   // { until }（until は数え始めるまで null）
let oppWaited = null; // 相手がもう返事をしたチェーン（同じ所で2回待たない）
let oppPaid = false;  // この操作の分はもう待った（相手の2回目からの見送りは、間をあけない）
const OPP_ACTS = ['normalSummon', 'flipSummon', 'procSummon', 'attack'];
/** 自分の召喚・攻撃（セットは相手が返せないので待たない） */
function noteOppAct(a) {
  if (!OPP_ACTS.includes(a.type)) return; // ほかの操作（選ぶ・見送る）では、数えている待ちを消さない
  oppPaid = false;
  oppWait = cpuMode() || netMode() ? { until: performance.now() + OPP_WAIT_MIN, act: true } : null;
}
const chainKey = x => `${x.turn}:${x.chain.length}:${x.chain[x.chain.length - 1]?.uid}`;
function noteOppWait(prev, next) {
  if (!(cpuMode() || netMode()) || next.winner !== null) { oppWait = null; return; }
  const top = prev.chain && prev.chain[prev.chain.length - 1], mine = !!top && !isRemote(top.player);
  const acted = (next.anim || []).some(x => x.seq > (prev.animSeq ?? 0) && x.kind === 'activate' && !isRemote(x.player));
  if (acted) { oppWaited = null; oppPaid = false; oppWait = { until: null }; return; }
  if (!mine) return;
  if (isRemote(actorOf(prev))) { if (next.chain.length === prev.chain.length) oppWaited = chainKey(prev); return; }
  if (prev.window.kind === 'priority' && !prev.pending && next.chain.length <= prev.chain.length && oppWaited !== chainKey(prev)) oppWait = oppWait || { until: null };
}
/** 自分の発動に、自分が重ねるかを選ぶ番（まだ相手を待っていない） */
const ownChainTurn = () => !S.pending && S.chain.length > 0 && S.window.kind === 'priority' && !isRemote(actorOf(S));
/** 自分が選ぶ・発動するか決める番（この間は「考え中」にしない） */
const ownChoice = () => S.pending ? !isRemote(S.pending.request.player) : !!oppWait.act && S.window.kind === 'priority' && !isRemote(actorOf(S));
const oppWaiting = () => !!oppWait && !!S && S.winner === null && !ownChoice() && !(oppWait.until === null && ownChainTurn());
function oppDeadline() { if (oppWait.until === null) oppWait.until = performance.now() + OPP_WAIT_MIN; return Math.max(0, oppWait.until - performance.now()); }
/** 演出が始まる所で数え始める（発動の演出がある時は、置き終わった所から oppLanded で数え直す） */
function oppStart(ownCast) {
  if (!oppWait) return;
  if (!ownCast && oppWait.until === null && !ownChainTurn() && !ownChoice()) oppDeadline();
  if (oppWaiting()) { oppBand(); renderDock(); } // 発動の動きの間から、返せる札がある時と同じ帯と下の欄にする
}
function oppLanded() { if (oppWait) oppWait.until = performance.now() + OPP_WAIT_MIN; }
/** 相手の帯の「考え中…」（オンラインは相手の名前で） */
function oppBand() {
  if (!netMode()) { setThinking(true); return; }
  thinkSay(true, `${NAME(OPP())}が考え中…`);
}
let oppHolding = false; // oppHold が相手の返事を待っている間
/** 返せる札が無い相手でも、結果を見せる前にここで同じだけ待つ（相手の番の時は、相手の手番の方が待つ） */
async function oppHold() {
  if (!oppWait) return;
  if (!S || S.winner !== null) { oppWait = null; return; }
  if (isRemote(actorOf(S)) || ownChoice()) return;
  if (oppWait.until === null && ownChainTurn()) { oppWait = null; return; }
  const left = oppDeadline();
  oppBand(); renderDock(); castSync();
  oppHolding = true; fxBlock(); // 相手の返事を待つ間（最低1.5秒）だけは、演出の途中でも「考え中…」を出す
  if (left > 0) await new Promise(r => setTimeout(r, left));
  oppHolding = false; oppWait = null; castSync(); fxBlock();
  if (!netMode()) setThinking(false); // 下の欄は次の描き直しまでそのまま（相手が返事をした時と同じ見え方）
}
/** 画面の更新の後：演出が何も無かった時も、同じだけ待ってから先へ進む */
function playOppWait() {
  if (!oppWait || fxN > 0) return false;
  if (!S || S.winner !== null) { oppWait = null; return false; }
  if (isRemote(actorOf(S))) { oppDeadline(); return false; }
  if (ownChoice()) return false;
  if (oppWait.until === null && ownChainTurn()) { oppWait = null; return false; }
  fxN++; fxBlock();
  oppHold().then(() => { fxN = Math.max(0, fxN - 1); fxBlock(); render(); });
  return true;
}

/* ---------- CPU の手番（速さはメニューで選べる） ---------- */
const SPEED = { slow: 2500, normal: 1500, fast: 700 }; // 処理を見て分かるように、前より約1.5倍ゆっくり
let cpuHold = 0; // CPU が話している間などに、次の処理の前に足す待ち時間
/** CPUがチェーンの無い応答の窓でただパスする（見た目は何も変わらない）：間を置かずに渡す（12-25 ルール係 149番：フェイズが変わるたびの窓で1.5秒ずつ待ち、1戦が進まなかった） */
const quickPass = (state, th) => !!th && th.action.type === 'pass' && !state.pending && state.window.kind === 'priority' && state.chain.length === 0;
const QUICK_PASS = 150;
function cpuDelay() {
  if (bgHidden()) return 0; // 道具が裏で回す時だけ。裏のタブの間は見る人がいないので、間を置かない（時計が絞られて長く止まるため。残り表73番）
  const base = SPEED[$('#cpuSpeed').value] ?? SPEED.normal;
  if (S.pending) return base;                             // 対象やカードを選ぶ（12-22 先輩：効果の段のあいだは約1.5秒）
  if (S.window.kind === 'priority') return base;          // 応答するかどうか（チェーンの確認）
  return Math.round(base * 8 / 15);                       // 召喚・発動・攻撃・フェイズ移行（12-25 先輩の決定：ふつうで1.5秒→0.8秒。遅い・速いも同じ割合）
}
/* ---------- 理想のCPU：画面とは別の場所（Web Worker）で考える ---------- */
/* ?diag=1 の時だけ出す確認用の表示（12-22 CODE）：考え中の卓の件を、先輩のiPhoneで調べるため。ふだんの画面は変えない */
const DIAG = (() => { try { return new URLSearchParams(location.search).has('diag'); } catch { return false; } })();
if (DIAG) { try { globalThis.__glMade = 0; globalThis.__glLost = 0; const og = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (ty, o) { const r = og.call(this, ty, o); try { if (/webgl/.test(ty) && r && !this.__gc) { this.__gc = 1; globalThis.__glMade++; this.addEventListener('webglcontextlost', () => { globalThis.__glLost++; }); } } catch { /* 板用 */ } return r; }; } catch { /* 板用 */ } }
const dg = { bd: 0, bdLast: 0, bt: null, cls: 0, clsLast: '', cs: '', mode: '-', n: 0, last: 0, max: 0, gaps: 0, gapsThink: 0, hChg: 0, h: window.innerHeight, hs: [window.innerHeight], el: null };
function diagShow() { if (!DIAG) return; if (!dg.el) { const e = document.createElement('div'); e.style.cssText = 'position:fixed;left:4px;top:34px;z-index:2147483647;background:rgba(0,0,0,.78);color:#fff;font:700 11px/1.35 monospace;padding:3px 6px;border-radius:6px;pointer-events:none;white-space:pre-wrap;word-break:break-all;max-width:96vw'; document.body.appendChild(e); dg.el = e; } dg.el.textContent = `探索:${dg.mode}  考えた:${dg.last}ms(最大${dg.max}・${dg.n}回)\nコマ落ち(60ms超え):${dg.gaps}回・考え中に${dg.gapsThink}回\n卓の上端が動いた:${dg.bd}回(直近${dg.bdLast}px)  手札・演出の状態が変わった:${dg.cls}回\n高さ変化:${dg.hChg}回  今${window.innerHeight}px(${[...new Set(dg.hs)].slice(-4).join('/')})` + (() => { try { return '\n' + (fxPlugin.diag ? fxPlugin.diag() : []).join('\n'); } catch (e) { return '\n(演出の板:' + (e && e.message) + ')'; } })(); }
if (DIAG) {
  let p = performance.now(); const f = n => { if (n - p > 60) { dg.gaps++; if (thinking) dg.gapsThink++; }
    try { const r = typeof ROOT !== 'undefined' && ROOT && ROOT.querySelector('.droot'), b = r && r.querySelector('#board'); if (b) { const top = Math.round(b.getBoundingClientRect().top * 10) / 10; if (dg.bt !== null && Math.abs(top - dg.bt) > 1) { dg.bd++; dg.bdLast = Math.round((top - dg.bt) * 10) / 10; } dg.bt = top; const c = [...r.classList].filter(x => /^(tray-closed|hv-|fx-|ov-|turn-)/.test(x)).sort().join(' '); if (dg.cs !== c) { if (dg.cs) { dg.cls++; dg.clsLast = c; } dg.cs = c; } } } catch { /* 画面が無い間は何もしない */ }
    p = n; requestAnimationFrame(f); }; requestAnimationFrame(f);
  const onH = () => { if (window.innerHeight !== dg.h) { dg.h = window.innerHeight; dg.hChg++; dg.hs.push(dg.h); } };
  window.addEventListener('resize', onH); if (window.visualViewport) window.visualViewport.addEventListener('resize', onH);
  setInterval(diagShow, 500);
}
let worker = null, workerBroken = false, reqId = 0;
const waiting = new Map();
function getWorker() {
  if (worker || workerBroken) return worker;
  try {
    worker = new Worker(new URL('./ai/worker.js?v=20270101-2229-3cd37a29b9', import.meta.url), { type: 'module' }); if (DIAG) dg.mode = 'worker';
    worker.onmessage = e => {
      // 考えている途中の知らせ（0.3秒ごと）：表示だけ変えて、答えの待ちは続ける
      if (e.data && e.data.progress) { if (e.data.id === reqId) thinkProgress(e.data.frac, e.data.critical); return; }
      const w = waiting.get(e.data.id); if (w) { waiting.delete(e.data.id); w(e.data); }
    };
    worker.onerror = e => {
      console.warn('CPUの考える場所を作れませんでした。この画面の中で考えます', e);
      workerBroken = true; worker = null; if (DIAG) dg.mode = 'main（Workerが作れなかった）';
      for (const w of waiting.values()) w({ ok: false, retry: true });
      waiting.clear();
    };
  } catch (e) { console.warn(e); workerBroken = true; worker = null; if (DIAG) dg.mode = 'main（Workerが作れなかった）'; }
  return worker;
}
const deckCodes = () => [$('#deck0').value, $('#deck1').value];
const deckNames = () => deckCodes().map(c => DECKS[c]?.name ?? '');
/** 今の状態で CPU の考えを出す（Worker が使えなければこの画面の中で） */
function think(state) { if (!DIAG) return think0(state); const t0 = performance.now(); return think0(state).then(r => { dg.last = Math.round(performance.now() - t0); dg.max = Math.max(dg.max, dg.last); dg.n++; return r; }); }
function think0(state) {
  if (state.askZone) state = { ...state, askZone: undefined };
  if (OPTS.test) return Promise.resolve({ ok: true, thought: { action: OPTS.test.decide(state) } }); // 試し対戦：決まった手を指す
  const local = () => new Promise(res => setTimeout(() => {
    try { res({ ok: true, thought: fullThink(state, { deckCodes: deckCodes() }, deckNames()) }); /* CPUはいつも全力（考える場所が使えない時の予備も同じ） */ } catch (e) { res({ ok: false, error: e.message }); }
  }, 30));
  const w = getWorker();
  if (!w) return local();
  return new Promise(res => {
    const id = ++reqId;
    waiting.set(id, r => (r.retry ? local().then(res) : res(r)));
    try { w.postMessage({ id, state, deckNames: deckNames(), deckCodes: deckCodes(), level: cpuLevel, progress: true }); } catch { waiting.delete(id); local().then(res); }
  });
}
let thinking = null; // 考えている最中の状態（同じ状態で2回考えない）
/** 相手の帯の「考え中…」：出す時は進み具合の線を0から。消す時は、線を最後まで伸ばしてから */
function setThinking(on) { thinkSay(on, '考え中…'); }
/** 「考え中…」は、中央のLP・タイマーの帯には出さず、相手のキャラのセリフ欄（#thinkSay）に出す（先輩 12-18）。元の #cpuThink は、いつも隠したまま */
function thinkSay(on, text) {
  if (on && S && S.pending && !isRemote(S.pending.request.player)) on = false; // 自分が選ぶ番は、相手の「考え中…」を出さない（先輩 12-21）
  const old = $('#cpuThink'); if (old) old.hidden = true;
  const el = $('#thinkSay'); if (!el) return;
  if (on) { el.querySelector('.speech-who').textContent = NAME(OPP()); const t = el.querySelector('.speech-text'); if (t.textContent !== text) t.textContent = text; }
  el.hidden = !on; noteSync(); // トースト・帯が出ている間は隠したまま（知らせの門）
}
/** CPUが考えている途中の知らせ：進み具合（0〜1）を線で、勝負所の時は「じっくり考え中…」。どのカードを使うかの手がかりは出さない */
function thinkProgress(frac, critical) { const el = $('#thinkSay'); if (!el || el.hidden) return; thinkSay(true, critical ? 'じっくり考え中…' : '考え中…'); }
const logPaused = () => narrow() && sheet === 'log'; // No.25：スマホでログを開いている間は、デュエルを止める（閉じたら続きから）
// 人の画面が隠れている間も指さない（humanHidden。12-24 先輩「スマホが閉じてる間は止まる」）
const pausedUi = () => humanHidden() || setupOpen() || ($('#menu') && !$('#menu').hidden) || ($('#guideDlg') && !$('#guideDlg').hidden) || noticeReady() || logPaused();
/** 考え終わった答えを、演出・知らせが明けたら指す（明けた時に誰も呼ばないと、5〜10秒止まった。12-25 ルール係 149番） */
function cpuKickLater(state) { const again = () => { if (S !== state || !ready || ready.state !== state || thinking) return; if (pausedUi() || fxN > 0) { cpuTimer = setTimeout(again, 250); return; } scheduleCpu(); }; clearTimeout(cpuTimer); cpuTimer = setTimeout(again, 250); }
function scheduleCpu() {
  clearTimeout(cpuTimer);
  if (pausedUi()) return;
  if (!S || S.winner !== null || !isCpu(actorOf(S))) return;
  if (thinking === S) return;
  // 考え終わった答えがあれば、考え直さずに指す（演出の後などで呼ばれ直した時）
  if (S.window.kind === 'open' && !S.pending) oppPaid = false;
  const held = oppWait ? Math.max(oppDeadline(), cpuHold) : oppPaid ? cpuHold : null;
  if (ready && ready.state === S) { const th = ready.th; cpuTimer = setTimeout(() => playCpu(S, th), quickPass(S, th) && held === null ? QUICK_PASS : cpuSeq(held ?? cpuDelay() * 0.5)); return; }
  const state = S, t0 = performance.now(), delay = held ?? cpuDelay() + cpuHold; cpuHold = 0;
  if (oppWait) oppBand();
  thinking = state;
  // 「考え中…」は、考えている間だけでなく、指すまでの待ち時間も出し続ける（0.45秒より長くかかる時。下の欄の「CPUが考え中」とそろえる）
  clearTimeout(thinkShowT); if (!oppWait) thinkShowT = setTimeout(() => { if (S === state && isCpu(actorOf(S)) && !(S.pending && !isRemote(S.pending.request.player))) setThinking(true); }, 450);
  think(state).then(r => {
    if (thinking === state) thinking = null;
    thinkProgress(1, false); // 考え終わった：線は最後まで（表示は、指す時に消す）
    if (S !== state || !S || S.winner !== null) return; // 考えている間に状態が変わった（元に戻す・新しいデュエルなど）
    if (!r.ok) { console.error(r.error); toast(`CPUのエラー：${WHO(r.error)}`, true); return; }
    const th = r.thought;
    ready = { state, th };
    if (pausedUi() || fxN > 0) cpuKickLater(state); // 明けた時に指し直しが呼ばれないことがあるので、0.25秒ごとに見る（12-25 ルール係 149番）
    if (pausedUi() || fxN > 0) return; // 準備画面・メニュー・演出の間は指さない（終わったら、この答えで指す）
    cpuTimer = setTimeout(() => playCpu(state, th), quickPass(state, th) && held === null ? Math.max(0, QUICK_PASS - (performance.now() - t0)) : cpuSeq(Math.max(0, delay - (performance.now() - t0))));
  });
}
/** CPUが次の手を指すのは、順番の列の前の動き（ダメージ・LP・セリフなど）が終わって SEQ_GAP あけてから */
/** 目に見える動き（順番の列・場の変化・召喚・LP・差しこみの演出）が終わる時刻（12-24 ルール係：召喚→攻撃などが続けて速すぎないように） */
const visEnd = () => { let e = seq.end; for (let i = fxm.fx.length - 1, k = 0; i >= 0 && k < 30; i--, k++) e = Math.max(e, fxm.fx[i].e); return e; };
const cpuSeq = ms => fxMode() === 'none' ? ms : Math.max(ms, (S && S.turnPlayer === CPU ? visEnd() : seq.end) + SEQ_GAP - performance.now());
let ready = null; // 考え終わった答え { state, th }
let endArmT = null, autoEnd = false;
function endTap() {
  const b = $('#endBtn'); if (!b) return;
  if (!b.classList.contains('armed')) {
    b.classList.add('armed'); b.textContent = 'もう1回押すとエンド';
    clearTimeout(endArmT); endArmT = setTimeout(() => { b.classList.remove('armed'); b.textContent = 'エンド'; }, 3000);
    return;
  }
  clearTimeout(endArmT); b.classList.remove('armed'); b.textContent = 'エンド';
  const legal = legalActions(S);
  const fin = legal.find(x => x.type === 'endTurn'), toEnd = legal.find(x => x.type === 'nextPhase' && x.to === 'end');
  if (fin) { run(fin); return; }
  if (toEnd) { autoEnd = true; run(toEnd); }
}
/** エンドを押した後：エンドフェイズで自由に行動できるようになったら、そのままターンを終える（途中で選ぶことがあれば、それが済んでから） */
function continueEnd() {
  if (!autoEnd || !S) return;
  if (S.winner !== null || isRemote(S.turnPlayer) || S.turnPlayer !== actorOf(S) && !S.pending && S.window.kind === 'open') { autoEnd = false; return; }
  if (!humanActing() || S.pending || S.window.kind !== 'open' || S.phase !== 'end') return;
  const fin = legalActions(S).find(x => x.type === 'endTurn');
  if (fin) { autoEnd = false; setTimeout(() => { if (S && legalActions(S).some(x => x.type === 'endTurn')) run(fin); }, 120); }
}
let thinkShowT = null; // 「考え中…」を出すまでの待ち
/** 先輩 12-18：CPUはカードをひとつひとつ間を置いて置く。召喚・セット・発動の手は、前の1手から最低 CPU_PLACE_GAP あける */
const CPU_PLACE = ['normalSummon', 'setMonster', 'setSpellTrap', 'activate', 'procSummon', 'flipSummon', 'specialSummon'], CPU_PLACE_GAP = 700;
let cpuPlacedAt = 0;
let spGuard = { t0: 0, act: Infinity }; const speechFly = new Set(); // speechFly＝列を出て、話す順番を待っている一言
function playCpu(state, th) {
  clearTimeout(thinkShowT); setThinking(false);
  if (S !== state) return;
  if (fxN > 0 || pausedUi()) return; // 演出・準備画面・メニューの間は指さない（終わった時に、考えた答えで指し直す）
  if (state.turnPlayer === CPU && !bgHidden() && fxMode() !== 'none' && !quickPass(state, th)) { const w = visEnd() + SEQ_GAP - performance.now(); if (w > 30) { clearTimeout(cpuTimer); cpuTimer = setTimeout(() => playCpu(state, th), w); return; } } // 前の行動の結果が見えてから、次の行動（12-24 ルール係）
  if (th.action.type !== 'pass' && !bgHidden()) { const now = performance.now(); if (!spGuard.t0) spGuard.t0 = now; if (now - spGuard.t0 < 3000) { const left = speechUp() ? speechAt + needMs(speechTxt) - now : 0; const rd = h => { try { return !h.ready || !!h.ready(); } catch { return true; } }; const queued = [...speechFly].some(h => h.at > spGuard.act) || speechQ.some(h => h.at > spGuard.act && rd(h)); if (left > 30 || queued) { clearTimeout(cpuTimer); cpuTimer = setTimeout(() => playCpu(state, th), left > 30 ? Math.min(left, 3000 - (now - spGuard.t0)) : 150); return; } } spGuard.t0 = 0; if (spGuard.act === Infinity) spGuard.act = performance.now(); } // 203番（門A9・A12）：CPUの前の手の一言が、出ている（読める間に達していない）か、順番待ちの時は、CPUは次の手をしない（次の発動の窓で一言が隠れていた）。CPUの最初の手より後に並んだ一言だけ数える（始まりのあいさつ等で待たない・138/132番）。1手につき3秒まで
  const place = CPU_PLACE.includes(th.action.type);
  if (place) { const wait = cpuPlacedAt + CPU_PLACE_GAP - performance.now(); if (wait > 0) { clearTimeout(cpuTimer); cpuTimer = setTimeout(() => playCpu(state, th), wait); return; } }
  ready = null;
  oppPaid = th.action.type === 'pass' && (oppPaid || !!oppWait); oppWait = null;
  let next;
  try { next = applyAction(S, th.action); } catch (e) { console.error(e); toast(`CPUのエラー：${WHO(e.message)}`, true); return; }
  if (place) cpuPlacedAt = performance.now();
  if (!state.pending && state.window.kind === 'open' && state.turnPlayer === CPU) trace.push({ turn: state.turn, rate: th.winRate, romance: th.romance });
  if (th.romance) speakRomance(state, next, th);
  if (cpuMode() && th.action.type !== 'pass' && th.action.type !== 'answer') { history.push(state); cpuTh.set(state, th); } // BACKで相手の番へも戻れるように（pass・答えは細かすぎるので積まない）
  commit(next);
  pick = [];
  render();
}


/* ---------- CPU の性格と、場面ごとの台詞 ----------
 * 性格は対戦ごとにランダム（デッキとは関係ない）。CPU がカードを発動した時は、カード名と効果を性格の口調で話す。
 * 攻撃・ダイレクトアタック・大きなダメージ・優勢／劣勢（ターンの始め）・勝ち負けでも一言。CPU のモンスターの召喚では話さない */
let persona = (() => { try { return localStorage.getItem('duel-persona'); } catch { return null; } })();
if (!PERSONA_KEYS.includes(persona)) persona = randomPersona();
function newPersona() { persona = randomPersona(); try { localStorage.setItem('duel-persona', persona); } catch { /* 保存できない環境 */ } }
let moodTurn = -1;
const KIND_JA = { spell: '魔法カード', trap: '罠カード', monster: 'モンスター効果' };
function effLabel(s, l) { const e = (SCRIPTS[s.cards[l.uid].code]?.effects || []).find(x => x.id === l.effect); return e ? e.label : ''; }
function narrate(prev, next) {
  if (!cpuMode()) return;
  const say = (kind, vars, ready = null) => { const t = lineFor(persona, kind, vars); if (t) { speak(t, 'opp', ready); cpuHold = Math.max(cpuHold, readMs(t)); } return !!t; }; // 読み終わるまで、CPUは次へ進まない。ready＝見える結果がそろうまで待つ（12-24）
  // カードの発動（チェーンに新しく積まれた CPU のカード）
  const added = next.chain.length > prev.chain.length ? next.chain.slice(prev.chain.length).filter(l => l.player === CPU) : [];
  if (added.length) {
    const l = added[added.length - 1];
    say('act', { card: defOf(next, l.uid).name, kind: KIND_JA[l.cardKind] || '効果', what: effectLine(persona, effLabel(next, l)) }, actSeen(prev, next, l.uid, effLabel(next, l))); // 札が場に見えて、発動の窓を読み終わり、払ったLPが見えてから（残り表85・104）
    cpuHold = Math.max(cpuHold, 1200); // 話している間は、次の処理まで待つ（長さは say が文字数から決める）
    return;
  }
  // 発動と処理が同じ1回で届いた CPU の効果（戦闘でリバースしたメタモルポットなど。チェーンが増えない）：発動の一言を、処理の前に出す（先輩 12-21）
  { const ac = (next.anim || []).filter(x => x.seq > (prev.animSeq ?? 0) && x.kind === 'activate' && x.player === CPU && !x.card && next.cards[x.uid]);
    if (ac.length) { const x = ac[ac.length - 1], d = defOf(next, x.uid), ef = SCRIPTS[d.code]?.effects || [], e = ef.find(y => y.id === x.effect) || ef[0]; // 発動した効果の文を読む（12-24：寄生虫パラサイドがドローで出た時に、リバースの文を読んでいた）
      { const el = ROOT.querySelector(`#board [data-uid="${x.uid}"]`), c = next.cards[x.uid]; // 裏守備が表になった所を、その札そのものを表に描き直して見せる（重ねない）
        if (el && c && c.faceUp && el.classList.contains('back')) { const w = document.createElement('div'); w.innerHTML = cardHtml(x.uid, { field: true }); const n = w.firstElementChild; if (n) { n.classList.add('flip-reveal'); el.replaceWith(n); } } }
      say('act', { card: d.name, kind: KIND_JA[d.kind] || '効果', what: effectLine(persona, e ? e.label : '') }, actSeen(prev, next, x.uid, e ? e.label : ''));
      cpuHold = Math.max(cpuHold, 1200); return; } }
  // 決着の台詞は、真ん中の「あなたの負け…」などの帯が消えてから（No.6：同じ場所に重なって読めなかった）
  if (next.winner !== null && prev.winner === null) { endSpeech = next.winner === CPU ? 'win' : 'lose'; endSpeechAt = performance.now(); clearTimeout(endSpeechT); endSpeechT = setTimeout(flushEndSpeech, 4000); return; }
  // あなたの罠で切り返された（攻撃が止まった・モンスターが破壊された・ダメージを受けた）
  const done = prev.chain.filter(l => l.player === 0 && l.cardKind === 'trap' && !next.chain.some(n => n.uid === l.uid && n.serial === l.serial));
  if (done.length) {
    const lostMon = monstersOf(prev, CPU).some(u => !monstersOf(next, CPU).includes(u));
    const hit = next.players[CPU].lp < prev.players[CPU].lp;
    const stopped = prev.battle && next.cards[prev.battle.attacker]?.controller === CPU && (!next.battle || next.battle.attacker !== prev.battle.attacker);
    if (lostMon || hit || stopped) { say('foiled', { card: defOf(next, done[done.length - 1].uid).name }, lpSeen); return; }
  }
  const lost = prev.players[CPU].lp - next.players[CPU].lp;
  if (lost >= 1500 && next.winner === null) { say('hurt', { dmg: lost }, lpSeen); return; } // 見えるLPが減ってから（残り表84）
  const b = next.battle;
  if (b && b.step === 'declared' && (!prev.battle || prev.battle.attacker !== b.attacker || prev.battle.step !== 'declared') && next.cards[b.attacker]?.controller === CPU) {
    if (b.target === null) say('direct'); else if (Math.random() < .5) say('attack');
    return;
  }
  // ターンの始め：優勢・劣勢
  if (next.turn !== prev.turn && next.turnPlayer === CPU && moodTurn !== next.turn && next.winner === null) {
    const me = next.players[CPU].lp, you = next.players[0].lp;
    const kind = (me <= 2000 && you > me) || you - me >= 3000 ? 'behind' : me - you >= 3000 ? 'ahead' : null;
    if (kind && Math.random() < .7) { moodTurn = next.turn; say(kind); }
  }
}

/* ---------- 相手のフェイズの告知 ---------- */
/* 告知は順番待ちにして、1つ出し切ってから次を出す（ターンの帯 → ドロー → スタンバイ → メイン1 …）。出している間は、画面の更新とCPUの手番も待つ */
const PHASE_ORDER = ['draw', 'standby', 'main1', 'battle', 'main2', 'end'];
let cueQ = [];
function phaseCue(prev, next) {
  if (!cpuMode() || next.winner !== null || next.turnPlayer !== CPU) return;
  if (prev.phase === next.phase && prev.turn === next.turn) return;
  // 1回の処理でドロー・スタンバイを通り過ぎた時も、通ったフェイズを1つずつ告知する
  const to = PHASE_ORDER.indexOf(next.phase), from = prev.turn !== next.turn ? 0 : PHASE_ORDER.indexOf(prev.phase) + 1;
  for (let i = Math.max(0, from); i < to; i++) if (i <= 1) cueQ.push(PHASE_ORDER[i]);
  cueQ.push(next.phase);
}
function playPendingCues() {
  if (!cueQ.length || fxN > 0) return false;
  const q = cueQ; cueQ = [];
  fxN++; fxBlock();
  (async () => {
    for (const ph of q) {
      const el = document.createElement('div');
      el.className = 'phase-cue';
      // 何も起きないフェイズ（ドロー・スタンバイ・エンド）は短め、メイン・バトルは長め
      const ms = ['draw', 'standby', 'end'].includes(ph) ? 1000 : 1500;
      el.style.animationDuration = ms + 'ms';
      el.innerHTML = `<small>相手のターン</small><b>${esc(PHASE_LABEL[ph] || ph)}</b>`;
      await seqStep('phase', ms); // 前の動きが終わって、間を置いてから次のフェイズへ（先輩 12-17）
      shownPhase = ph; axisCur = PHASES.indexOf(ph); renderTop();
      if (!HN) $('.droot').appendChild(el);   // 試作版：フェイズの大きな表示は出さない（中央の板が見せる。待ち時間と板の進みはそのまま）
      await new Promise(r => setTimeout(r, ms + 80));
      el.remove();
    }
    shownPhase = null;
    fxN = Math.max(0, fxN - 1); fxBlock();
    render();
  })();
  return true;
}

/* ---------- 対象の矢印：チェーン中のカードが対象にしたカードへ、点線の矢印を出す ---------- */
let tgFollowT = null;
function renderTargets() {
  clearTimeout(tgFollowT);
  let layer = $('.tg-layer');
  // 矢印は、札が場に置かれて演出が止まってから出す（先輩 12-17：札が出る前から矢印が出ていた）
  const links = fxN > 0 || pendingMoves ? [] : S.chain.filter(l => l.targets.length);
  if (!links.length) { tgMark(new Map()); if (layer) layer.remove(); if (S.chain.some(l => l.targets.length)) tgFollowT = setTimeout(() => { if (S && ROOT && ROOT.querySelector('.droot')) renderTargets(); }, 250); return; }
  (globalThis.__seq.ar ||= []).push({ t: performance.now(), early: fxN > 0 }); if (globalThis.__seq.ar.length > 100) globalThis.__seq.ar.shift();
  // No.26：盤面が動いても（手札の開け閉め・画面のスクロールなど）、対象の枠と矢印がカードからずれないように、出ている間は測り直し続ける
  tgFollowT = setTimeout(() => { if (S && ROOT && ROOT.querySelector('.droot')) renderTargets(); }, 250);
  if (!layer) { layer = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); layer.setAttribute('class', 'tg-layer'); layer.setAttribute('aria-hidden', 'true'); $('.droot').appendChild(layer); }
  layNow(); // 札の場所を測る前に、まとめていた寸法の仕事を済ませる
  const mid = r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
  // 先輩 12-21：対象の札が場から無くなった時点で、矢印（と枠）を消す。墓地・除外の山の一番上に見えている札は『場の札』ではない
  const onField = u => { const c = S.cards[u]; if (!c || !['mzone', 'emz', 'szone', 'fzone'].includes(c.zone)) return null; const e = ROOT.querySelector(`#board [data-uid="${u}"]`); return e && !e.closest('[data-pile]') ? e : null; };
  let paths = ''; const tgEls = new Map();
  for (const l of links) {
    const src = onField(l.uid);
    const from = src ? mid(src.getBoundingClientRect()) : null;
    const col = l.player === CPU && cpuMode() ? 'opp' : 'me';
    for (const t of l.targets) {
      const el = onField(t);
      if (!el) continue;
      const r = el.getBoundingClientRect(), to = mid(r);
      tgEls.set(el, col); // 153番：対象の枠は、札の絵そのものに付ける（tgMark）。重ねた層の四角はやめた
      if (from) {
        const mx = (from.x + to.x) / 2 + (to.y - from.y) * .15, my = (from.y + to.y) / 2 - Math.abs(to.x - from.x) * .2 - 20;
        paths += `<path class="tg-line ${col}" marker-end="url(#tgHead${col})" d="M${from.x.toFixed(0)},${from.y.toFixed(0)} Q${mx.toFixed(0)},${my.toFixed(0)} ${to.x.toFixed(0)},${to.y.toFixed(0)}"/>`;
      }
    }
  }
  tgMark(tgEls);
  if (layer.dataset.paths === paths) return; // 場所が同じなら書きかえない（点線の動きが止まらないように）
  layer.dataset.paths = paths;
  layer.innerHTML = `<defs>${['opp', 'me'].map(c => `<marker id="tgHead${c}" viewBox="0 0 18 10" refX="15" refY="5" markerWidth="11" markerHeight="6" orient="auto"><path class="tg-head ${c}" d="M0,1 L18,5 L0,9 L4,5 z"/></marker>`).join('')}</defs>${paths}`;
}

/** 153番：対象の札（#board の札の要素）に印を付ける。光と枠は CSS（CH153_CSS）が札そのものに描く */
function tgMark(m) { if (!ROOT) return; ROOT.querySelectorAll('#board .tg-on').forEach(e => { if (!m.has(e)) e.classList.remove('tg-on', 'tg-opp', 'tg-me'); }); m.forEach((c, e) => { if (!e.classList.contains('tg-on')) e.classList.add('tg-on'); e.classList.toggle('tg-opp', c === 'opp'); e.classList.toggle('tg-me', c === 'me'); }); }
/* ---------- CPU の台詞 ---------- */
let speechT;
const endLines = new Set(); // 決着のセリフ（決着の後もこれだけは出す）
let endSpeech = null, endSpeechT = null, endSpeechAt = 0; // 決着の台詞：帯が消えるまで待つ（帯が出ない時も4秒で出す）
/** 143番：決着のセリフを、列を待たずに今出す（帯と同時。CODEの決め） */
function endSpeakNow() { clearTimeout(endSpeechT); endSpeechT = null; const k = endSpeech; endSpeech = null; if (!k || !S || S.winner === null || !cpuMode()) return; speechQ.length = 0; /* 決着の後は、待っていた前のセリフを出さない（最後のセリフだけ） */ const t = lineFor(persona, k); if (!t) return; speechLast = { t, at: performance.now() }; speakNow(t, 'opp'); }
function flushEndSpeech() {
  clearTimeout(endSpeechT); endSpeechT = null;
  if (endSpeech && fxN > 0 && performance.now() - endSpeechAt < 15000) { endSpeechT = setTimeout(flushEndSpeech, 300); return; } // 170番（画面係X 12代目 12-27）：決着の後に演出（CPUの攻撃のセリフ・魔法の3D・攻撃）が4秒より長く続くと、最後のセリフが、LPが0に見える前・帯より3秒先に出ていた。演出の間は待ち、帯と同時に出す（endSpeakNow）。演出が無い時（演出なしの設定など）は今までどおり4秒で出す
  const k = endSpeech; endSpeech = null;
  if (k && S && S.winner !== null && cpuMode()) { const t = lineFor(persona, k); if (t) endLines.add(t); speak(t); }
}
/** 文を読み終わるまでの時間（1文字0.12秒・最短1.5秒。先輩 12-15）。セリフ・お知らせ・CPUの待ちがこれに合わせる */
function readMs(t) { return Math.max(1500, Math.round(String(t || '').length * 120)); }
/** 知らせの門（12-24 残り表104・告知の重なり）：トースト・セリフ・帯・考え中は、同時に1つだけ見せる。
 *  needMs＝どの知らせも、少なくともこの間は出し続ける（文字数×0.1秒・1.5秒以上。記号は数えない）。後から来た物は、前の物が needMs を過ぎて消えてから出す。
 *  考え中は一番下：トースト・帯が出ている間は隠し、消えたら戻す（セリフ・窓の間は CSS が隠す）。押しは止めない（待つのは見せ方だけ） */
function needMs(t) { return Math.max(2500, String(t || '').replace(/[\s　…・、。「」（）()！？!?：:]/g, '').length * 100 + 1000); } // 残り表203（画面係X 7代目 12-30）：前は1文字0.1秒・最短1.5秒で、CPUのセリフ・知らせが2.4〜2.8秒で替わり読み切れなかった。1文字0.1秒＋1秒・最短2.5秒
const toastUp = () => { const t = ROOT && ROOT.querySelector('#toast'); return !!t && !t.hidden; };
const bannerUp = () => !!(ROOT && ROOT.querySelector('.fx-banner'));
const speechUp = () => { const e = ROOT && ROOT.querySelector('#speech'); return !!e && !e.hidden; };
function noteSync() { const e = ROOT && ROOT.querySelector('#thinkSay'); if (e) e.style.display = (toastUp() || bannerUp()) ? 'none' : ''; }
/** セリフは順番の列に並ぶ：前の動きが終わって間を置いてから出し、読み終わるまで次の動きを始めない（先輩 12-17） */
/** セリフも「1つずつ」の列に並ぶ（12-24 残り表83・84・85・89）：ready（見える結果がそろったか）が真になってから、順に1つずつ出す。
 *  前は、盤面の更新の時にすぐ列に並び、札が場に見える前・LPが見えて減る前に話していた。同じセリフを続けて2回は出さない */
const speechQ = []; let speechTick = null, speechLast = { t: '', at: -1e9 }, speechWait = 0, speechAt = 0, speechTxt = ''; // speechWait＝列を出て、話す順番を待っている数（決着の窓は、これが0になってから）
function speak(text, side = 'opp', ready = null) {
  if (!text) return;
  if (speechQ.some(x => x.text === text) || (speechLast.t === text && performance.now() - speechLast.at < 15000)) return; // 同じセリフの2回目（窓の前後・チェーンの板の前後）は出さない
  speechQ.push({ text, side, ready, at: performance.now() });
  speechPump();
}
let speechKicked = false;
/** 発動を読む窓の［処理へ］の時：窓が閉じる前に、その発動の一言を順番の列に入れる（効果の処理より先に話し、扇・墓地へ送る列と重ねない。知らせの門） */
/** 138番（画面係X 3代目 12-28）：CPUの発動にチェーンしない（押したパス・SKIP・自動のパス）時は、その発動の一言を処理より先の順番に入れる（前は問いが閉じた後に話し始め、蘇った札が場に見えた1.5秒後に「特殊召喚する」と言った） */
let speechPassKick = false; // 払ったLPがまだ減る順番待ち（lpBusy）の時は、その減りが順番の列で先に並んでいるので、一言はその後に並べてよい（PCで速く SKIP を押した時）
function sayBeforePass() { if (S && S.chain.length && S.chain[S.chain.length - 1].player === CPU) { speechPassKick = true; try { speechKick(); } finally { speechPassKick = false; } } }
function speechKick() { if (!speechQ.length) return; clearTimeout(speechTick); speechTick = null; speechKicked = true; try { speechPump(true); } finally { speechKicked = false; } }
function speechPump(sync) {
  if (speechTick && !sync) return;
  const step = () => {
    speechTick = null;
    while (speechQ.length) {
      const h = speechQ[0]; let ok = true;
      try { ok = (!h.ready || !!h.ready()) && (speechKicked || (!overlayUp() && ![...ROOT.querySelectorAll('.fan-layer, .mill-layer')].some(e => !e.hidden && e.getClientRects().length))) && !toastUp() && !bannerUp(); } catch { ok = true; } // 窓（発動の窓・メニューなど）・トースト・帯が出ている間は、話し始めない（知らせの門）
      if (!ok && performance.now() - h.at < 25000) break; // まだ見える結果がそろっていない：待つ（25秒で諦めて捨てる＝遅すぎるセリフは出さない）
      speechQ.shift(); if (!ok) continue;
      speechLast = { t: h.text, at: performance.now() }; speechWait++; speechFly.add(h);
      const gone = () => !!(S && S.winner !== null && cpuMode() && !endLines.has(h.text)); // 227番（即時修正担当 12-31・門A 2005 664 決着→窓 7.2秒）：決着の後に番が来たセリフは出さないのに、列で1.5秒の間と読む長さを取り、帯・結果の窓が約3.4秒遅れた
      h.kick = speechKicked; speechHold.push(h); seqStep('speech', readMs(h.text), gone).then(() => speakWhenClear(h, gone)); // 235番：話す直前にもう一度、知らせの門を見る（speakWhenClear） // 170番の戻り（画面係X 7代目 12-30・門A10 664）：LPが0になった後に、順番待ちの攻撃のセリフが出て、帯・結果の窓が約2秒遅れた（6.5秒）。決着の後は最後のセリフだけ
    }
    if (speechQ.length) speechTick = setTimeout(step, 120);
  };
  if (sync) step(); else speechTick = setTimeout(step, 0);
}
/** 残り表235（1-1 画面係X・門A 0835 664/PC）：列で番が来てから話すまでの間（約1.5秒）に「置けません」・選ぶ扇・狙い・窓が出ると、セリフがそれに重なって出た。
 *  話す直前にもう一度、知らせの門を見る：ほかの知らせ・扇・狙い・窓・PICK（選ぶ窓を閉じて卓を見ている番）・前の一言が読める間の途中は待ち、空いてから出す。
 *  「置けません／できません」は読める間（needMs）を過ぎたら消して譲る。並んだ順に1つずつ。10秒待っても空かない一言は出さない（遅すぎる一言） */
const speechHold = [];
function speechBlocked(kick) {
  if (toastUp() || bannerUp()) return true;
  if (speechUp() && performance.now() - speechAt < needMs(speechTxt)) return true;
  if (kick) return false; // 払う前の一言（sayBeforePass）は、今までどおり窓の間でも話す
  if (overlayUp()) return true;
  if ([...ROOT.querySelectorAll('.fan-layer, .mill-layer, .aim-layer')].some(e => !e.hidden && e.getClientRects().length)) return true;
  const c = ROOT.querySelector('.ov-c[data-ovc]'); return !!(c && c.firstChild && c.firstChild.textContent === 'PICK');
}
function speakWhenClear(h, gone) {
  const t0 = performance.now();
  const done = () => { speechWait = Math.max(0, speechWait - 1); speechFly.delete(h); const i = speechHold.indexOf(h); if (i >= 0) speechHold.splice(i, 1); };
  const step = () => {
    if (gone()) { done(); return; }
    const late = performance.now() - t0 >= 10000;
    if (!late && speechHold[0] !== h && speechHold.includes(h)) { setTimeout(step, 120); return; } // 前に並んだ一言が先
    const t = ROOT && ROOT.querySelector('#toast');
    if (t && !t.hidden && t.dataset.bad === '1' && /^(置けません|できません)/.test(t.textContent) && performance.now() - toastAt >= needMs(t.textContent)) toastDropNo();
    let bl = true; try { bl = speechBlocked(h.kick); } catch { bl = false; }
    if (bl && !late) { setTimeout(step, 120); return; }
    done(); if (!bl) speakNow(h.text, h.side);
  };
  step();
}
/** 窓（.overlay）が開いているか。開いている間、セリフは CSS で隠れる */
const overlayUp = () => !!(ROOT && ROOT.querySelector('.overlay:not([hidden])'));
/** その札が、盤面に見えているか（置く演出・召喚の演出が終わって、表で見えている。発動を読む窓の間の写しも数える） */
function cardShown(uid) {
  return () => {
    if (!S || !S.cards[uid]) return true;
    if (typeof actGhosts !== 'undefined' && actGhosts.has(uid)) return true;
    if (pendingSummons.some(j => j && j.uid === uid && !j.shown)) return false;
    const el = ROOT.querySelector(`#board [data-uid="${uid}"]`);
    if (el && el.style.visibility !== 'hidden' && !el.classList.contains('back')) return true;
    return fxN === 0 && !fxSoon() && !['mzone', 'emz', 'szone', 'fzone'].includes(S.cards[uid].zone); // 場を離れた札（もう処理が終わった）：演出が全部終わってから
  };
}
/** 見えているLPが、本当のLPまで動き終わったか（コストやダメージの一言は、見えるLPが減ってから） */
const lpSeen = () => !!S && fxN === 0 && [0, 1].every(p => !lpBusy[p] && lpShown[p] === S.players[p].lp);
/** CPUの発動の一言を出してよいか（12-24 結果が先・残り表104）：札が場に見えている ＋ その発動を読む窓（［処理へ］）が閉じた ＋ コストでLPを払った時は、見えるLPが減ってから。
 *  前は札が見えた所で話し始め、すぐ開く発動の窓に切られて1.3秒で消えた（未来融合）・払うLPが見える8〜9秒前に「LPを払い」と言った（ラー・死皇帝の陵墓） */
function actSeen(prev, next, uid, what = '') {
  const shown = cardShown(uid), lp0 = prev ? prev.players[CPU].lp : 0, pay = (!!prev && !!next && next.players[CPU].lp < lp0) || /LP.{0,6}払/.test(what); // 「LPを払い」と言う一言（チキンレース：払うのが処理の時）も
  return () => shown() && !askNotes.some(n => n.uid === uid) && (!pay || (lpSeen() && (lpShown[CPU] < lp0 || !S.chain.some(c => c.uid === uid))) || (speechPassKick && lpBusy[CPU]));
}
function speakNow(text, side = 'opp') {
  const el = $('#speech');
  if (!el || !text) return;
  el.querySelector('.speech-who').textContent = side === 'opp' ? NAME(CPU) : NAME(0);
  el.querySelector('.speech-text').textContent = text;
  el.dataset.side = side; speechAt = performance.now(); speechTxt = text;
  el.classList.toggle('long', text.length > 22);
  const total = Math.round(Math.max(readMs(text) / .7, needMs(text) / .85)); // 出入りの分（全体の3割）を足して、読める間は出し続ける（203番：はっきり見える間が needMs 以上）
  el.style.animationDuration = total + 'ms';
  { const b = [$('#side1'), $('#side0')].filter(Boolean).map(e => e.getBoundingClientRect().bottom); if (b.length) el.style.setProperty('--sp-top', Math.round(Math.max(...b) + 6) + 'px'); } // 演出中は、名札の行（両方）の下に出す
  el.hidden = true; void el.offsetWidth; el.hidden = false;
  clearTimeout(speechT);
  // 話している途中に窓が開いたら、そこで終える（窓が閉じた後に同じセリフがもう一度見えない・残り表85・89）。
  // 残り表222（12-31 即時修正担当・門A PC 1513）：自分で開いた窓（公式Q&A・墓地の一覧・メニュー・ガイド・振り返り）の間は終えずに止め、閉じたら残りの時間を出す。
  // 前は記録の札の名前を押して公式Q&Aを開くと、出たばかりの「ダイレクトアタックよ！」が165msで消えて読めなかった（窓の間は CSS で隠れる）
  let left = total, last = performance.now(), held = 0;
  const tick = () => {
    if (el.hidden || speechTxt !== text) return;
    const now = performance.now(), dt = now - last; last = now;
    if (overlayUp()) {
      const sys = ROOT.querySelector('.overlay:not([hidden]):not(#rulingDlg):not(#pileDlg):not(#menu):not(#guideDlg):not(#reviewDlg)');
      held += dt; if (sys || held > 10000) { el.hidden = true; return; } // 発動の窓などが開いた・10秒より長く見ていた：終える
    } else { left -= dt; if (left <= 0) { el.hidden = true; return; } }
    speechT = setTimeout(tick, Math.max(16, Math.min(100, left)));
  };
  speechT = setTimeout(tick, Math.max(16, Math.min(100, total)));
}
const cardNameOf = (s, u) => (u !== undefined && u !== null && s.cards[u] ? defOf(s, u).name : '');
/** p の表側の切り札（台詞の「迎え撃つ」用） */
function faceUpAce(s, p) {
  return monstersOf(s, p).find(u => s.cards[u].faceUp && aceOf(s, u));
}
function speakRomance(prev, next, th) {
  const oppAce = faceUpAce(prev, 0);
  if (th.romance === 'ace') return; // CPU のモンスターの召喚では話さない
  const kind = 'burst';
  const t = lineFor(persona, kind, { ace: cardNameOf(next, th.aceUid) || cardNameOf(prev, th.aceUid), opp: cardNameOf(prev, oppAce) });
  speak(t); cpuHold = Math.max(cpuHold, readMs(t));
}
/** あなたが切り札を出した時、CPU が一言反応する */
function reactToAce(prev, next) {
  if (!cpuMode() || next.winner !== null) return;
  const was = new Set(monstersOf(prev, 0).filter(u => prev.cards[u].faceUp).map(u => `${u}:${prev.cards[u].serial}`));
  const u = monstersOf(next, 0).find(x => next.cards[x].faceUp && aceOf(next, x) && !was.has(`${x}:${next.cards[x].serial}`));
  if (u !== undefined) { const t = lineFor(persona, 'react', { opp: cardNameOf(next, u) }); speak(t, 'opp', cardShown(u)); cpuHold = Math.max(cpuHold, readMs(t)); } // 切り札が場に見えてから（残り表83）
}

/* ---------- 対戦後の振り返り：CPU から見た勝率の変化 ---------- */
function showReview() {
  const pts = trace.filter(x => Number.isFinite(x.rate));
  const box = $('#reviewBox');
  const head = '<div class="box-head"><h3 id="reviewTitle">勝率の振り返り（CPUから見た勝率）</h3><button class="btn small ghost" id="reviewClose">閉じる</button></div>';
  if (pts.length < 2) { box.innerHTML = head + '<p class="menu-note">記録が少ないため、グラフを描けません。</p>'; $('#reviewDlg').hidden = false; return; }
  const W = 600, H = 220, L = 38, R = 10, T = 12, B = 26;
  const x = i => L + (W - L - R) * (i / (pts.length - 1)), y = r => T + (H - T - B) * (1 - r);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.rate).toFixed(1)}`).join('');
  const area = `${line}L${x(pts.length - 1).toFixed(1)},${y(0)}L${x(0)},${y(0)}Z`;
  const turns = [...new Set(pts.map(p => p.turn))];
  const step = Math.ceil(turns.length / 8);
  const ticks = turns.filter((_, i) => i % step === 0).map(tn => { const i = pts.findIndex(p => p.turn === tn); return `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">T${tn}</text>`; }).join('');
  const roms = pts.map((p, i) => (p.romance ? `<circle class="rom" cx="${x(i)}" cy="${y(p.rate)}" r="5"><title>T${p.turn}：ロマンの手（勝率${Math.round(p.rate * 100)}%）</title></circle>` : '')).join('');
  const grid = [0, 0.25, 0.75, 1].map(r => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(r)}" y2="${y(r)}"/><text x="${L - 6}" y="${y(r) + 4}" text-anchor="end">${r * 100}%</text>`).join('');
  const svg = `<svg class="wr-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="CPUから見た勝率の変化">${grid}`
    + `<line class="half" x1="${L}" x2="${W - R}" y1="${y(0.5)}" y2="${y(0.5)}"/><text x="${L - 6}" y="${y(0.5) + 4}" text-anchor="end">50%</text>`
    + `<path class="area" d="${area}"/><path class="ln" d="${line}"/>${roms}${ticks}</svg>`;
  // 勝率が大きく動いた場面（勝負所）を3つ
  const swings = pts.slice(1).map((p, i) => ({ turn: p.turn, d: p.rate - pts[i].rate, from: pts[i].rate, to: p.rate }))
    .sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, 3).sort((a, b) => a.turn - b.turn);
  const pct = r => Math.round(r * 100) + '%';
  const list = swings.map(w => `<li>T${w.turn}：CPUの勝率 ${pct(w.from)} → <b>${pct(w.to)}</b>（${w.d > 0 ? 'CPUに有利' : 'あなたに有利'}になった場面）</li>`).join('');
  const nRom = pts.filter(p => p.romance).length;
  box.innerHTML = head + svg
    + '<p class="wr-note">● はCPUがロマンの手（切り札・大ダメージ）を選んだ場面。CPUは見えないカードを確率で推測して勝率を見積もっています。</p>'
    + `<h4>勝率が大きく動いた場面</h4><ol class="wr-list">${list}</ol><p class="wr-note">CPUがロマンを選んだ回数：${nRom}回</p>`;
  $('#reviewDlg').hidden = false;
}

/* ---------- デュエルの準備（CPU対戦）：電卓と同じように、1ページに1つずつ選んで「▶ デュエル開始」へ ----------
 * あなたのデッキ（持ち主 → テーマ）→ CPUのデッキ（持ち主 → テーマ。🎲おまかせも可）→ 先攻・後攻 → 確認してスタート */
/* 準備画面のページ。CPUの強さを選ぶページ（'level'）は、MASTERの決定で「CPUはいつも全力」になったので外した（作りは残してある） */
const SU_PAGES = ['p0own', 'p0deck', 'p1own', 'p1deck', 'first', 'go'];
const LEVEL_LABEL = { easy: 'やさしい', normal: 'ふつう', hard: '全力' };
/** 準備画面に「本気」を出すか（MASTERの決定：本気が合格するまでは隠す。作りは残す） */
const SHOW_HARD = false;
/** CPUはいつも全力（MASTERの決定：麻雀と同じで、みんな全力だから面白い）。やさしい・ふつうの作りは残すが、選べない */
const CPU_LEVEL = 'hard';
let cpuLevel = CPU_LEVEL; // いまの対戦のCPUの強さ（いつも全力）
let SU = null;
let placeholder = false; // 準備画面の後ろにある、まだ始めていない仮の対戦（保存しない）
let suReturn = false; // 準備画面から設定（メニュー）を開いた：閉じたら準備画面に戻る
const ownerOf = d => d.owner || 'その他';
const owners = () => [...new Set(Object.values(DECKS).map(ownerOf))];
const decksOf = o => Object.values(DECKS).filter(d => ownerOf(d) === o);
const themeOf = d => d.theme || d.name;
const fmtTag = d => (d.format ? (d.format.kind === 'ryu' ? '🌏 留学生' : '🏫 在校生') : '');
const setupOpen = () => { const el = $('#setup'); return !!el && !el.hidden; };
let suKeep = null; // ⚙️（メニュー）を開いている間、準備画面で選んだ内容を覚えておく
/** ホーム画面のスイッチ（No.15。お試し版（URLに /preview/）ではふだんから出す。本番は URL に ?home を付けた時だけ。MASTER 11-22 10:04） */
const HOME_ON = (() => { try { return new URLSearchParams(location.search).has('home') || location.pathname.indexOf('/preview/') >= 0; } catch { return false; } })();
function openSetup(page = HOME_ON ? 'home' : 'p0own') {
  if (netMode()) return; // t26：オンライン対戦の最中・再戦の間は、準備画面（ホーム画面）を開かない。抜ける時は netQuit が net を空にしてから開く
  let last = null; try { last = JSON.parse(localStorage.getItem('gx-duel-setup') || 'null'); } catch { /* 保存できない環境 */ }
  const d0 = DECKS[last?.p0] || DECKS[$('#deck0').value] || Object.values(DECKS)[0], d1 = DECKS[last?.p1] || DECKS[$('#deck1').value] || d0;
  SU = suKeep ? { ...suKeep, page } : { page, hist: [], p0own: ownerOf(d0), p0: d0.code, p1own: ownerOf(d1), p1: d1.code, rand: !!last?.rand, first: last?.first ?? $('#first').value, level: (SHOW_HARD ? ['easy', 'normal', 'hard'] : ['easy', 'normal']).includes(last?.level) ? last.level : 'normal' };
  suKeep = null;
  if (skipOwner() && SU.page === 'p0own') { SU.p0own = owners()[0]; SU.page = 'p0deck'; }
  if (page === 'home') SU.hist = [];
  if (page === 'go') SU.hist = SU_PAGES.slice(0, -1).filter(x => !(skipOwner() && x.endsWith('own')));
  closeMenu();
  clearTimeout(cpuTimer); thinking = null; // 準備の間はCPUを止める
  $('#setup').hidden = false;
  renderSetup();
}
/** デッキの切り札の名前（準備画面で見せる。自動で決めたもの） */
const aceCache2 = new Map();
function deckAces(d) {
  if (!d || !d.code) return [];
  if (aceCache2.has(d.code)) return aceCache2.get(d.code);
  let names = [];
  // 表（MASTERのチェック表）のあるデッキ：分類の強い順（神→ロマン→エース→相棒→トップ）に全部。多い時は5枚まで出して「ほか○枚」
  if (d.aces) {
    const ORDER = ['god', 'roman', 'ace', 'partner', 'top'], rank = ks => Math.min(...ks.map(k => { const i = ORDER.indexOf(k); return i < 0 ? 9 : i; }));
    const all = Object.entries(d.aces).filter(([, ks]) => ks.length).sort((x, y) => rank(x[1]) - rank(y[1])).map(([code]) => CARD_POOL[code]?.name).filter(Boolean);
    names = all.length > 5 ? [...all.slice(0, 5), `ほか${all.length - 5}枚`] : all;
  } else try { const st = createGame({ pool: CARD_POOL, decks: [d, d], firstPlayer: 0 }); names = acesNamesOf(st); } catch { /* 分からない */ }
  aceCache2.set(d.code, names); return names;
}
function closeSetup() { $('#setup').hidden = true; SU = null; render(); }
const skipOwner = () => owners().length <= 1;
function suGo(page) {
  SU.hist.push(SU.page);
  if (skipOwner() && page === 'p1own') { SU.p1own = owners()[0]; page = 'p1deck'; }
  SU.page = page; renderSetup();
}
function renderSetup() {
  if (!SU) return;
  const el = $('#setup .su-body'), p = SU.page;
  $('#suBack').hidden = !SU.hist.length;
  $('#suDots').innerHTML = SU_PAGES.map(x => `<i class="${x === p ? 'on' : SU_PAGES.indexOf(x) < SU_PAGES.indexOf(p) ? 'done' : ''}"></i>`).join('');
  const opt = (act, icon, title, sub, on) => `<button type="button" class="su-opt${on ? ' on' : ''}" data-su="${esc(act)}"><span>${icon}</span><b>${esc(title)}</b><small>${esc(sub)}</small></button>`;
  const deckBtn = (act, d, on) => `<button type="button" class="su-deck${on ? ' on' : ''}" data-su="${esc(act)}"><b>${esc(themeOf(d))}</b><small>${esc(fmtTag(d))}${d.theme && d.theme !== d.name ? `・${esc(d.name)}` : ''}</small></button>`;
  $('#suTitle').textContent = p === 'home' ? 'デュエル卓' : 'デュエルの準備';
  $('#suDots').hidden = p === 'home';
  if (p === 'home') {
    el.innerHTML = '<p class="su-q">どちらで遊びますか？</p><div class="su-home">'
      + '<button type="button" class="su-big cpu" data-su="cpu"><span>🤖</span><b>CPU対戦</b><small>全力のCPUと1人で練習</small></button>'
      + (ONLINE ? '<button type="button" class="su-big net" data-su="net"><span>👥</span><b>オンライン対戦</b><small>キー番号・招待でほかの人と</small></button>' : '')
      + '</div><div class="su-mini">'
      + (OPTS.onRecords ? '<button type="button" class="btn small ghost" data-su="records">📊 戦績</button>' : '')
      + '<button type="button" class="btn small ghost" data-su="guide">📖 遊び方</button></div>';
    return;
  }
  if (p === 'p0own' || p === 'p1own') {
    const me = p === 'p0own';
    el.innerHTML = `<p class="su-q">${me ? 'あなたが使うのは、だれのデッキ？' : 'CPUが使うのは、だれのデッキ？'}</p><div class="su-opts">`
      + (me ? '' : opt('rand', '🎲', 'おまかせ', 'あなたと違うデッキからランダムに選ぶ', SU.rand))
      + owners().map(o => opt(`own:${o}`, '👤', o, `デッキ ${decksOf(o).length}個`, !(!me && SU.rand) && (me ? SU.p0own : SU.p1own) === o)).join('') + '</div>';
  } else if (p === 'p0deck' || p === 'p1deck') {
    const me = p === 'p0deck', o = me ? SU.p0own : SU.p1own;
    el.innerHTML = `<p class="su-q">${me ? 'あなたが使うデッキは？' : 'CPUが使うデッキは？'}<small>${esc(o)}のデッキテーマ</small></p>`
      + (!me && skipOwner() ? `<div class="su-opts su-rand">${opt('rand', '🎲', 'おまかせ', 'あなたと違うデッキからランダムに選ぶ', SU.rand)}</div>` : '')
      + `<div class="su-grid">` + decksOf(o).map(d => deckBtn(`deck:${d.code}`, d, (me ? SU.p0 : SU.p1) === d.code && (me || !SU.rand))).join('') + '</div>'
      + ryuHelp();
  } else if (p === 'first') {
    el.innerHTML = `<p class="su-q">先攻・後攻は？</p><div class="su-opts">`
      + opt('first:0', '🙋', 'あなたが先攻', '最初のターンはドローなし', SU.first === '0')
      + opt('first:1', '🤖', 'CPUが先攻', 'あなたは後攻からスタート', SU.first === '1')
      + opt('first:r', '🎲', 'ランダム', 'デュエル開始の時に決める', SU.first === 'r') + '</div>';
  } else if (p === 'level') {
    el.innerHTML = `<p class="su-q">CPUの強さは？</p><div class="su-opts">`
      + opt('level:easy', '🐣', 'やさしい', 'ときどき最善でない手を選ぶ。操作に慣れたい時に', SU.level === 'easy')
      + opt('level:normal', '🤖', 'ふつう', '見えないカードを推測して、勝ちやすい手を選ぶ', SU.level === 'normal')
      + (SHOW_HARD ? opt('level:hard', '🔥', '本気', 'ロマンより勝ちを優先して、じっくり考える。1手に数秒かかることがある', SU.level === 'hard') : '') + '</div>';
  } else {
    const d0 = DECKS[SU.p0], d1 = DECKS[SU.p1];
    const firstTxt = { 0: 'あなたが先攻', 1: 'CPUが先攻', r: 'ランダム（開始の時に決める）' }[SU.first];
    el.innerHTML = `<p class="su-q">この内容でデュエルを始めます</p><div class="su-sum">`
      + `<div><span>あなた</span><b>${esc(themeOf(d0))}</b><small>${esc(ownerOf(d0))}・${esc(fmtTag(d0))}</small>${(() => { const a = deckAces(d0); return a.length ? `<small>👑 切り札：${esc(a.map(n => (/^ほかd+枚$/.test(n) ? n : `「${n}」`)).join('／'))}</small>` : ''; })()}</div>`
      + `<div><span>CPU</span><b>${SU.rand ? '🎲 おまかせ' : esc(themeOf(d1))}</b><small>${SU.rand ? 'あなたと違うデッキからランダム（開始の時に発表）' : `${esc(ownerOf(d1))}・${esc(fmtTag(d1))}`}</small></div>`
      + `<div><span>先攻</span><b>${esc(firstTxt)}</b></div>`
      + `</div><p class="su-note">🤖 CPUは、いつも全力で戦います</p>`
      + `<button type="button" class="su-start" data-su="start">▶ デュエル開始</button>`
      + `<button type="button" class="su-more" data-su="more">⚙️ 発動の聞き方・演出・CPUの速さ</button>`;
  }
}
/** 準備画面の「🏫 在校生・🌏 留学生とは？」：2行の説明と、ルールブックの「🌏 留学生デッキ」への案内（サイトの中の時だけ） */
function ryuHelp() {
  return `<details class="su-help"><summary>🏫 在校生・🌏 留学生とは？</summary>`
    + '<p>🏫 <b>在校生デッキ</b>：この環境のルール（GXまでのテーマ・カード規制）に沿ったデッキ。</p>'
    + '<p>🌏 <b>留学生デッキ</b>：ルールや規制には沿っていないけれど、環境のトップにならないように調整して、遊びに来たデッキ。</p>'
    + (OPTS.onClose ? '<button type="button" class="btn small ghost" data-su="ryu">📖 ルールブックで読む</button>' : '') + '</details>';
}
/** 準備画面を横に払った時の行き先（No.5 ボスの注文）。左に払う＝次へ（いま選んでいる内容のまま）、右に払う＝ひとつ戻る。行けない時は null */
function suSwipeTarget(su, dir, skip = false) {
  if (dir > 0) return su.hist.length ? su.hist[su.hist.length - 1] : null;
  const p = su.page;
  if (p === 'home') return null;
  if (p === 'p0own') return su.p0own ? 'p0deck' : null;
  if (p === 'p0deck') return su.p0 ? (skip ? 'p1deck' : 'p1own') : null;
  if (p === 'p1own') return su.rand ? 'first' : su.p1own ? 'p1deck' : null;
  if (p === 'p1deck') return su.rand || su.p1 ? 'first' : null;
  if (p === 'first' || p === 'level') return su.first != null ? 'go' : null;
  return null;
}
let suSwipe = null, suSwiped = false;
function suSwipeEnd(x, y) {
  const sw = suSwipe; suSwipe = null;
  if (!sw || !SU || !setupOpen()) return;
  const dx = x - sw.x, dy = y - sw.y;
  if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return; // 横にはっきり払った時だけ
  const to = suSwipeTarget(SU, dx > 0 ? 1 : -1, skipOwner());
  if (!to) return;
  suSwiped = true; setTimeout(() => { suSwiped = false; }, 400); // 払った指を離した時の「押した」で、選び直さないように
  if (dx > 0) { SU.page = SU.hist.pop(); renderSetup(); } else { SU.hist.push(SU.page); SU.page = to; renderSetup(); }
}
function setupClick(t) {
  const b = t.closest('[data-su]'); if (!b || !SU) return false;
  if (suSwiped) return true;
  const [k, v] = b.dataset.su.split(/:(.*)/);
  const me = SU.page === 'p0own' || SU.page === 'p0deck';
  if (k === 'net') { closeSetup(); openNet(); return true; }
  if (k === 'cpu') { suGo(skipOwner() ? 'p0deck' : 'p0own'); if (skipOwner()) SU.p0own = owners()[0]; return true; }
  if (k === 'guide') { closeSetup(); openGuide(0); return true; }
  if (k === 'records') { try { OPTS.onRecords(); } catch (e) { console.error(e); } return true; }
  if (k === 'rand') { SU.rand = true; suGo('first'); return true; }
  if (k === 'own') { if (me) SU.p0own = v; else { SU.p1own = v; SU.rand = false; } suGo(me ? 'p0deck' : 'p1deck'); return true; }
  if (k === 'deck') { warmDeckFaces(v); if (me) warmDeckFx(v); /* 残り表96：選んだデッキの札の絵を、準備の窓の間に先に作る */ if (me) SU.p0 = v; else { SU.p1 = v; SU.rand = false; } suGo(me ? 'p1own' : 'first'); return true; }
  if (k === 'first') { SU.first = v; suGo('go'); return true; }
  if (k === 'level') { SU.level = v; suGo('go'); return true; }
  if (k === 'ryu') { $('#setup').hidden = true; try { OPTS.onClose(); } catch { /* 閉じられない時はそのまま */ } setTimeout(() => { location.hash = '#ryu'; }, 0); return true; }
  if (k === 'more') { suKeep = SU; $('#setup').hidden = true; suReturn = true; openMenu(); $('#menu').classList.add('from-setup'); return true; }
  if (k === 'start') {
    const all = Object.keys(DECKS);
    $('#mode').value = 'cpu'; $('#hideOppRow').hidden = true;
    $('#deck0').value = SU.p0;
    const pool = all.filter(c => c !== SU.p0), pick = SU.rand ? (pool.length ? pool : all)[Math.floor(Math.random() * (pool.length || all.length))] : SU.p1;
    $('#deck1').value = pick;
    warmDeckFaces(SU.p0, pick); // 残り表96：おまかせの発表（1.5秒）の間にも、両方のデッキの札の絵を先に作る
    $('#first').value = SU.first;
    cpuLevel = CPU_LEVEL;
    netForget(); // CPU戦を始めた：オンライン対戦の続きの覚えは消す
    try { localStorage.setItem('gx-duel-setup', JSON.stringify({ p0: SU.p0, p1: SU.p1, rand: SU.rand, first: SU.first, level: cpuLevel })); } catch { /* 保存できない環境 */ }
    placeholder = false;
    showDeckFmt();
    const go = () => { $('#setup').hidden = true; SU = null; newDuel(); maybeGuide(); };
    if (!SU.rand) { go(); return true; }
    // 🎲 おまかせ：CPUのデッキを発表してから始める
    const d = DECKS[pick];
    $('#setup .su-body').innerHTML = `<div class="su-reveal"><small>🎲 CPUのデッキは…</small><b>${esc(themeOf(d))}</b><span>${esc(ownerOf(d))}・${esc(fmtTag(d))}</span></div>`;
    setTimeout(go, 1500);
    return true;
  }
  return false;
}

/** 対戦の始めの「読み込み」（12-31 先輩）：両方の手札の札の3D（と共通の発動・召喚・リリース・墓地）の準備が済むまで、進み具合を出して待つ。済んでいれば（2戦目など）何も出さない */
async function loadGate(g) {
  if (typeof fxPlugin === 'undefined' || !fxPlugin.warmNow || fxMode() === 'none' || OPTS.test || globalThis.__demoOwnFx) return;
  let box = null, cur = [0, 1];
  const paint = () => { if (!box) return; box.querySelector('.fl-n').textContent = `3D準備 ${cur[0]}/${cur[1]}`; box.querySelector('.fl-bar i').style.width = `${cur[1] ? Math.round(cur[0] / cur[1] * 100) : 0}%`; };
  const names = Object.values(g.cards).filter(c => c.zone === 'hand').map(c => CARD_POOL[c.code] && CARD_POOL[c.code].name).filter(Boolean);
  const p = fxPlugin.warmNow(names, (d, t) => { cur = [d, t]; paint(); });
  if ((await Promise.race([p.then(() => 'done'), new Promise(r => setTimeout(() => r('slow'), 400))])) === 'done') return;
  box = document.createElement('div'); box.className = 'fx-loading';
  box.innerHTML = '<b>読み込み中</b><span class="fl-n"></span><div class="fl-bar"><i></i></div>';
  flyLayer().appendChild(box); paint();
  try { await p; } finally { box.remove(); }
}
/** デュエル開始の演出：先攻のターンの帯 → 先攻・後攻が分かる開始のセリフ。終わるまで画面の更新とCPUの手番を待つ */
function startCue() {
  const g = S;
  clearTimeout(cpuTimer); // 開始の演出の前に予約されていたCPUの手番は取り消す（演出の後に考え直す）
  fxN++; fxBlock();
  (async () => {
    try {
      await loadGate(g);
      await wait(250);
      if (!HN) await banner(S.turnPlayer === 0 ? 'あなたの先攻' : 'CPUの先攻', S.turnPlayer === 0 ? 'me' : 'opp', 1100);
      if (S === g) { const t = lineFor(persona, S.turnPlayer === CPU ? 'first' : 'second'); speak(t); await new Promise(r => setTimeout(r, readMs(t) + 600)); }
    } catch (e) { console.error(e); }
    fxN = Math.max(0, fxN - 1); fxBlock();
    render();
  })();
}
/* ---------- 新しいデュエル ---------- */
function deckOptions() { return Object.values(DECKS).map(d => `<option value="${esc(d.code)}">${d.format ? (d.format.kind === 'ryu' ? '🌏 ' : '🏫 ') : ''}${esc(d.name)}</option>`).join(''); }
/** デッキ選びの下に、在校生／留学生・留学生の理由・数えるカードを出す */
function showDeckFmt() {
  for (const i of [0, 1]) {
    const box = $(`#deckFmt${i}`), d = DECKS[$(`#deck${i}`).value], f = d && d.format;
    if (!box) continue;
    if (!f) { box.innerHTML = ''; continue; }
    const ctr = f.ctr.map(k => k === 'mag' ? '魔力カウンター' : k);
    box.innerHTML = (f.kind === 'ryu' ? `<b class="ryu">🌏 留学生デッキ</b><small>理由：${esc(f.why.join('、'))}</small>` : '<b class="std">🏫 在校生デッキ</b>')
      + `<small>🔢 数えるカード：${ctr.length ? esc(ctr.join('、')) : 'なし'}</small>`;
  }
}
function newDuel(quiet = false) {
  // 選ばれているデッキが無い場合（読み込み直後など）は最初のデッキを使う
  const first = Object.values(DECKS)[0];
  const d0 = DECKS[$('#deck0').value] ?? first, d1 = DECKS[$('#deck1').value] ?? first;
  const f = $('#first').value;
  clk = { start: pauseNow(), turn: null, turnStart: pauseNow(), end: null };
  S = OPTS.test ? OPTS.test.state() : createGame({ pool: CARD_POOL, decks: [d0, d1], firstPlayer: f === 'r' ? undefined : Number(f) }); // 試し対戦（test.html）は決まった盤面から
  try { const all = OPTS.test ? Object.values(S.cards).map(c => c.code) : [...d0.main, ...d1.main, ...d0.extra, ...d1.extra], hand0 = Object.values(S.cards).filter(c => c.zone === 'hand').map(c => c.code), easy = all.filter(c => CARD_POOL[c] && CARD_POOL[c].kind === 'monster' && (CARD_POOL[c].level || 0) <= 4); /* 12-24 演出係：準備の並びを、最初の手札 → 場に出やすい札（レベル4以下のモンスター）→ 残り（今の順）に。後ろの札は開いて30〜60秒たっても準備が終わらず、先に押すと「処理へ」の後に0.4〜0.6秒止まっていた */ fxPlugin.warm([...new Set([...hand0, ...easy, ...all].map(c => CARD_POOL[c] && CARD_POOL[c].name).filter(Boolean))]); } catch { /* 先の準備は任意 */ } // 差しこみ口の演出を、デッキのカードの分だけ先に準備
  S.askZone = netMode() ? [0, 1] : cpuMode() ? [0] : [0, 1]; // オンライン：2台とも同じ [0, 1]（席ごとにちがうと、マスの答えの数がずれて「ずれ」になる。MIMIの確かめ）
  spGuard.act = Infinity; spGuard.t0 = 0; history = []; selected = null; pick = []; sheet = null; peek = false; lastLp = [S.players[0].lp, S.players[1].lp]; glowDone.clear(); costShown.clear(); askNotes = []; heldAnims = []; dimDrop(); earlySig.clear(); trace = []; thinking = null; oppWait = null; aceSeen = new Set();
  closeMenu();
  render();
  warmFaces(); // 札の絵を空いた時間に先に作る（コマ落ち 12-23）
  newPersona(); moodTurn = -1; undoUsed = false; resultSent = false; endShown = false; endDlgHide();
  if (cpuMode() && !quiet && !setupOpen() && $('#menu').hidden) startCue();
}

/* ---------- 行動の実行 ---------- */
function run(action) {
  if (S.winner === null && isRemote(actorOf(S))) { toast(netMode() ? `${NAME(OPP())}の番です` : 'CPUが考え中です'); return; }
  try {
    if (action.type === 'pass') sayBeforePass();
    const next = applyAction(S, action);
    if (netMode()) { noteOppAct(action); if (!net.link || !net.link.send(action)) { toast(`${NAME(OPP())}の番です`); return; } netPaceDrop(), commit(net.link.state); pick = []; peek = false; render(); return; }
    reactToAce(S, next);
    noteOppAct(action);
    if (action.type === 'activate') lastActZone = action.zone !== undefined ? { uid: action.card, zone: action.zone } : null;
    history.push(S); redoBase = null; commit(next); pick = []; peek = false;
    // スマホでは、操作したらシートを閉じて盤面に戻る
    if (narrow() && sheet === 'detail') { sheet = null; selected = null; }
    if (selected !== null && !(S.cards[selected] && ['hand', 'mzone', 'emz', 'szone', 'fzone'].includes(S.cards[selected].zone))) selected = null;
    render();
  } catch (e) {
    toast(e && e.name === 'RuleError' ? `できません：${WHO(e.message)}` : `エラー：${WHO(e.message)}`, true);
    if (!(e && e.name === 'RuleError')) console.error(e);
    if (S && S.pending && !fan) try { render(); } catch { /* 任意 */ } // 答えが通らなかった時は、閉じた選ぶ扇・窓を開き直す（止まらないように。残り表70番）
  }
}
/* ---------- タブが裏の間も対戦を進める（残り表73番 12-24 作り直し） ----------
 * 裏のタブでは requestAnimationFrame が止まり、時計も1秒〜1分に1回に絞られるので、演出の完了待ちを1段ずつ進めると止まったままになる。
 * 裏になったら、動いている演出・相手の発動の確認を BACK と同じ形で打ち切り、裏の間は演出なし（fxMode='none'）で結果だけ描いて進める。表に戻ったら、すぐ今の盤面を描く */
let hiddenActs = []; // 裏の間に相手が発動した札の名前
function onHiddenChange() {
  if (net && net.link && net.link.setHidden) try { net.link.setHidden(humanHidden()); } catch (e) { console.error(e); } // 相手の画面に「相手の画面が閉じています」
  if (!S) return;
  if (!BG_RUN) { // 人が遊ぶ時（12-24 先輩「スマホが閉じてる間は止まる」）：隠れている間は時計・演出・CPU・待ちが止まる（pause-clock.js）。戻ったら続きから
    if (document.hidden) { clearTimeout(cpuTimer); return; }
    if (typeof netPace === 'function') netPace();
    if (fxN > 0) return; // 演出の途中で隠れた：その演出の終わりで、続きが動く
    if (!pausedUi()) scheduleCpu();
    return;
  }
  if (document.hidden) {
    if (fxN > 0 || readWait || askNotes.length) { for (const n of askNotes) if (S.cards[n.uid]) hiddenActs.push(defOf(S, n.uid).name); if (!castPick) undoStopFx(); askNotes = []; }
  } else {
    if (hiddenActs.length) { const ns = [...new Set(hiddenActs)]; hiddenActs = []; toast(`見ていない間に、相手が${ns.map(n => `「${n}」`).join('')}を発動しました（記録に残っています）`); }
    if (fxN > 0) return; // 戻った時にもう演出が始まっていれば、その終わりで描く
  }
  try { render(); } catch (e) { console.error(e); }
  if (!pausedUi()) scheduleCpu();
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onHiddenChange);
/** BACK：動いている演出・待ち・選ぶ窓・チェーンの確認を全部止める（先輩 12-22「いつでも一つ戻る」） */
function undoStopFx() {
  fxEpoch++;
  try { fxPlugin.abortAll?.(); } catch (e) { console.error(e); }
  try { if (readWait) readDone(); } catch (e) { console.error(e); }
  if (castPick) { castPick = null; try { fxPlugin.castChooseCancel?.(); } catch { /* 任意 */ } }
  seq.q = Promise.resolve(); seq.end = 0;
  battleHold = null; lateGy = null; flipLate = []; flipBrk.clear(); curSearch = null; pendingSummons = []; pendingMoves = null; drawHold = null; turnDraw = false; preCounted.clear(); readDoneAt = 0;
  document.querySelectorAll('.fly-layer, .late-layer').forEach(l => l.remove());
  clearTimeout(thinkShowT); try { setThinking(false); } catch { /* 任意 */ }
  const wasBusy = fxN > 0; fxN = 0; fxBlock(); try { fxStage(false); fxPlugin.busy?.(false); } catch { /* 任意 */ }
  if (wasBusy && typeof tiltTo === 'function') { try { boardPlay(false); } catch { /* 任意 */ } }
}
// BACK：自分の手の前、またはCPUが指す直前の場面まで戻る。CPUの場面に戻した時は、CPUが同じ手をすぐ自動で打ち直す（続けて BACK を押せば、さらに前の1手へ。先輩 12-22）
// skip＝チェーンの確認の真ん中の BACK（先輩 12-24「ひとつ前に戻る」）：CPUの場面・自動で流れる場面を飛ばして、自分が選んだ1つ前の画面まで戻る（CPUの場面で止めると、同じ手を打ち直して同じ確認に戻ってしまうため）
function undo(skip) { if (netMode() || !history.length) return; undoStopFx(); oppWait = null; undoUsed = true; clearTimeout(cpuTimer); clearTimeout(offerT); cueQ = []; closeFan(); heldAnims = []; dimDrop(); earlySig.clear(); tombIntent = null; askNotes = []; if (redoBase !== null && history.length > redoBase) history.length = redoBase; if (!history.length) return; S = history.pop(); if (skip) while (history.length && (cpuTh.get(S) || shouldAutoPass())) S = history.pop(); { const th = cpuTh.get(S); redoBase = th ? history.length : null; ready = th ? { state: S, th } : null; thinking = null; } pick = []; render(); }

let toastT, toastAt = 0, toastNext = null, toastNextT = null;
/** 残り表126（12-25 画面係Y）：選ぶ扇が開いた時、前に出た「置けません」と待っていた物を消す（664 4.3秒・PC 2.0秒、扇と重なって残った） */
function toastDropNo() {
  // 残り表234（1-1 即時修正担当・門A 0426 664）：「できません：…」も同じ（PC 0426：「罠カードは手札から発動できません」が捨てる扇と2.6秒重なった）
  const NO = /^(置けません|できません)/;
  if (toastNext && toastNext.bad && NO.test(toastNext.msg)) { toastNext = null; clearTimeout(toastNextT); }
  const t = $('#toast'); if (t && !t.hidden && t.dataset.bad === '1' && NO.test(t.textContent)) { clearTimeout(toastT); t.hidden = true; noteSync(); }
}
function toast(msg, bad) {
  const t = $('#toast'); if (!t) return;
  if (bad && msg.startsWith('置けません') && (fan || castPick || deckCh || aim || overlayUp())) return; /* 89番の戻り（門A10 PC）：発動の窓が開いた直後の「置けません」が窓と重なった */ /* 137番：狙い（矢印）の間も出さない */ // 残り表126（12-25 画面係Y）：待っていた「置けません」は、選ぶ扇・3Dの選びが開いた後は出さない（場面と合わない）
  const same = !t.hidden && t.textContent === msg;
  const left = !t.hidden && !same ? toastAt + needMs(t.textContent) - performance.now() : 0; // 前のトーストが、まだ読める間に達していない
  if (left > 0 || speechUp() || bannerUp()) { // 知らせの門：前の物が消えてから出す（待つのは最後の1つだけ）
    toastNext = { msg, bad, at: toastNext ? toastNext.at : performance.now() }; clearTimeout(toastNextT);
    toastNextT = setTimeout(() => { const n = toastNext; toastNext = null; if (n && performance.now() - n.at < 12000) toast(n.msg, n.bad); }, Math.max(150, left));
    return;
  }
  t.textContent = msg; t.dataset.bad = bad ? '1' : ''; if (!same) toastAt = performance.now(); t.hidden = false; noteSync();
  clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; noteSync(); }, Math.max(3200, readMs(msg) + 800)); // 長い文は、読み終わるまで出す
}

/* ---------- カード表示 ---------- */
/* ---------- 左手のイラスト（手首から先。手のひらをこちらに向けた左手なので、親指は右側） ----------
 * 座標は 1単位 ≒ 1.21mm（カードの幅 59mm ＝ 49単位、手のひらの幅 約85mm ＝ 70単位）。viewBox は 0 0 130 200 */
const HAND_UNIT_CARD_W = 49;
const SKIN = { base: '#eab894', shade: '#d49a73', line: '#6e452f', light: '#f6d2b5' };
/** 指1本（付け根の中心 bx,by から長さ len、太さ w、傾き deg） */
function fingerPath(bx, by, len, w, deg) {
  return `<g transform="rotate(${deg} ${bx} ${by})"><rect x="${bx - w / 2}" y="${by - len}" width="${w}" height="${len + 6}" rx="${w / 2}" fill="${SKIN.base}" stroke="${SKIN.line}" stroke-width="1.6"/>`
    + `<path d="M${bx - w / 2 + 2},${by - len * .42} q${w / 2 - 2},3 ${w - 4},0 M${bx - w / 2 + 2.5},${by - len * .7} q${w / 2 - 2.5},2.5 ${w - 5},0" fill="none" stroke="${SKIN.shade}" stroke-width="1.1" stroke-linecap="round"/></g>`;
}
/** 手のひら・手首・4本の指（カードの後ろになる部分） */
function handBack(holding = false) {
  // 持っている時は、指をカードの裏に曲げているので短く見える
  const k = holding ? .55 : 1;
  const fingers = [
    fingerPath(40, 98, 44 * k, 13, -12),  // 小指
    fingerPath(54, 90, 58 * k, 14.5, -5), // 薬指
    fingerPath(69, 88, 64 * k, 15, 1),    // 中指
    fingerPath(84, 92, 56 * k, 14.5, 7),  // 人差し指
  ].join('');
  return fingers
    + `<path d="M44,200 L46,166 C34,160 30,148 31,130 C32,112 34,98 44,92 C56,85 84,84 96,92 C104,98 106,112 104,128 C102,148 98,160 88,166 L90,200 Z" fill="${SKIN.base}" stroke="${SKIN.line}" stroke-width="1.8" stroke-linejoin="round"/>`
    + `<path d="M40,124 C52,118 66,120 78,128 M46,140 C58,132 74,134 90,140 M70,104 C66,118 64,132 66,150" fill="none" stroke="${SKIN.shade}" stroke-width="1.4" stroke-linecap="round"/>`
    + `<path d="M50,160 C60,166 78,166 88,160" fill="none" stroke="${SKIN.shade}" stroke-width="1.2"/>`;
}
/** 親指（カードを押さえる。カードの手前） */
function handThumb(holding) {
  // 持っている時：手のひらの右下から、カードの上を左上へ斜めに押さえる。空の時：右へ開く
  return holding
    ? `<path d="M100,138 C106,124 102,112 92,106 C84,101 72,100 66,104 C61,107 62,114 68,115 C76,116 84,118 88,126 C91,132 92,138 92,142 Z" fill="${SKIN.base}" stroke="${SKIN.line}" stroke-width="1.8" stroke-linejoin="round"/>`
      + `<path d="M69,105 C72,103 76,103 78,106 C77,109 72,110 69,109 Z" fill="${SKIN.light}" stroke="${SKIN.shade}" stroke-width="1"/>`
    : `<path d="M96,140 C104,132 112,120 118,106 C121,99 128,100 128,108 C127,122 118,140 106,152 Z" fill="${SKIN.base}" stroke="${SKIN.line}" stroke-width="1.8" stroke-linejoin="round"/>`
      + `<path d="M108,128 q5,-3 9,-1" fill="none" stroke="${SKIN.shade}" stroke-width="1.2" stroke-linecap="round"/>`;
}
const MINI_FRAME = { normal: '#c9a24a', effect: '#c76a2a', ritual: '#3f7fd6', fusion: '#8a46c8', spell: '#109f80', trap: '#b8247a' };
/** 扇形に持ったカード（裏ではなく表の色。自分の手札） */
function heldFan(cards) {
  const n = Math.min(cards.length, 10), W = HAND_UNIT_CARD_W, H = W * 86 / 59;
  if (!n) return '';
  const spread = Math.min(56, 10 + n * 6), px = 70, py = 150; // 扇の要（手のひらの下の方）
  return cards.slice(0, n).map((f, i) => {
    const t = n === 1 ? 0 : i / (n - 1) - .5, a = t * spread;
    return `<g transform="rotate(${a.toFixed(1)} ${px} ${py})"><rect x="${px - W / 2}" y="${py - H - 34}" width="${W}" height="${H}" rx="2.5" fill="${MINI_FRAME[f] || '#888'}" stroke="#1b1508" stroke-width="1.4"/>`
      + `<rect x="${px - W / 2 + 4}" y="${py - H - 34 + 11}" width="${W - 8}" height="${W - 10}" fill="#2a3040" opacity=".85"/>`
      + `<rect x="${px - W / 2 + 4}" y="${py - H - 34 + 3.5}" width="${W - 8}" height="5" fill="rgba(0,0,0,.35)"/></g>`;
  }).join('');
}
/** 手札を持った左手（手札を閉じた時） */
function holdingHandSvg(frames) {
  // 手のイラストはいったんやめて、扇形の手札だけを見せる
  return `<svg viewBox="-12 2 164 128" aria-hidden="true">${heldFan(frames)}</svg>`;
}
/** 空っぽの左手（手札を持ち上げた時） */
function emptyHandSvg() {
  return `<svg viewBox="0 0 130 200" aria-hidden="true">${handBack()}${handThumb(false)}</svg>`;
}

function frameOf(d) { return d.kind === 'spell' ? 'spell' : d.kind === 'trap' ? 'trap' : d.frame; }
let canAct = new Set();
/** 先輩 12-18：使えない手札は枠を赤く光らせ、その原因のカード（魔法族の里など）には赤い波紋。理由の文は、札を押した時のカードの説明に出す */
let lockBad = new Set(), lockSrc = new Set();
function calcLocks() {
  lockBad = new Set(); lockSrc = new Set();
  if (!S || S.winner !== null) return;
  for (const u of S.players[ME()].hand) { if (!cardLocks(S, u).length) continue; lockBad.add(u); for (const c of cardLockCauses(S, u)) lockSrc.add(c); }
}
/** No.18：相手のフィールドの裏側のモンスターで、前に表側でいたことがある（エンジンの lastUp。サーチして手札から伏せたカードには付かない。2台で同じ・読み直しても残る）。攻守はカードに書いてある元々の攻守。手札に戻ったカードには出さない */
const prevUp = uid => { const c = S.cards[uid]; return !!c && !!c.lastUp && !c.faceUp && (c.zone === 'mzone' || c.zone === 'emz') && isRemote(c.controller); };
/** No.18：攻守はカードに書いてある元の数字（MASTERの答え 11-22 朝。裏にする直前の数字は使わない） */
const prevUpText = (name, d) => `前に表だった時：「${name}」（攻${d.atk}／守${d.def}）`;
function cardHtml(uid, { hidden = false, field = false, style = '' } = {}) {
  const c = S.cards[uid];
  const st = style ? ` style="${style}"` : '';
  const d = defOf(S, uid);
  const cls = [uid === selected ? 'sel' : '', field && c.position === 'def' ? 'def' : '', canAct.has(uid) ? 'can' : '', lockBad.has(uid) ? 'lockbad' : '', lockSrc.has(uid) ? 'locksrc' : '', pick.includes(uid) ? 'picked' : ''].join(' ');
  const badge = [field ? counterHtml(uid) : '', c.equippedTo !== null ? '<span class="badge eq">装備</span>' : ''].join('');
  if (hidden || (!c.faceUp && !(c.zone === 'hand' || c.zone === 'extra' || c.zone === 'deck' || field))) return `<button class="card back ${cls}" data-uid="${uid}"${st} aria-label="裏側のカード">${badge}</button>`;
  if (!c.faceUp && field && isRemote(c.controller)) return prevUp(uid)
    ? `<button class="card back ${cls}" data-uid="${uid}"${st} aria-label="裏側のカード（前に表だった時：${esc(d.name)}）"><span class="bn pu">前：${esc(d.name)}</span>${badge}</button>`
    : `<button class="card back ${cls}" data-uid="${uid}"${st} aria-label="裏側のカード">${badge}</button>`;
  if (!c.faceUp && field) return `<button class="card back ${cls}" data-uid="${uid}"${st} aria-label="裏側：${esc(d.name)}"><span class="bn">${esc(d.name)}</span>${badge}</button>`;
  return `<button class="${faceCls(d)} ${cls}" data-uid="${uid}"${st} aria-label="${esc(d.name)}">${field ? faceHtml(uid, d, field) : faceImg(uid, d, c.zone === 'hand')}${badge}${lockBad.has(uid) ? '<span class="lock-tint" aria-hidden="true"></span>' : ''}${lockSrc.has(uid) ? '<span class="lock-ring" aria-hidden="true"></span><span class="lock-ring r2" aria-hidden="true"></span>' : ''}</button>`;
}
/* ---------- カウンター・ターン数：カードの上に、今いくつ／あと何ターンかを見て分かるように出す ---------- */
const MAGIC_MAX = { '熟練の黒魔術師': 3, 'サイレント・マジシャン LV４': 5, '漆黒のパワーストーン': 3 };
/** あるターンのターンプレイヤー */
const tpAt = t => (t % 2 === 1 ? S.firstPlayer : 1 - S.firstPlayer);
/** 今のターンから数えて、プレイヤー p の n 回目のスタンバイフェイズまでの自分のターン数（今がそのスタンバイ前なら今のターンも数える） */
function ownTurnsUntil(p, target) { let n = 0; for (let t = S.turn + 1; t <= target; t++) if (tpAt(t) === p) n++; return n; }
function counterHtml(uid) {
  const c = S.cards[uid], d = defOf(S, uid), k = c.counters || {}, out = [];
  if (!c.faceUp && ['mzone', 'szone', 'fzone', 'emz'].includes(c.zone)) return ''; // 裏側の間は出さない（自分の伏せカードも、相手と同じ見た目に）
  // 魔力カウンター：最大数ぶんの玉を並べ、溜まった数だけ光らせる
  if (k.magic !== undefined || MAGIC_MAX[d.name]) {
    const n = k.magic ?? 0, max = Math.max(n, MAGIC_MAX[d.name] ?? n);
    if (max > 0) {
      const orbs = Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
      let note = '';
      // サイレント・マジシャン LV４：5つ溜まったら、次の自分のターンにLV８へ
      if (d.name === 'サイレント・マジシャン LV４' && n >= 5) note = '<small>→LV8</small>';
      out.push(`<span class="ctr magic${note ? ' ready' : ''}" title="魔力カウンター ${n}/${max}${note ? '（次の自分のターンでLV８に）' : ''}"><span class="orbs">${orbs}</span><b>${n}</b>${note}</span>`);
    }
  }
  // 光の護封剣：相手ターンで数えて3ターン目のエンドフェイズに破壊
  if (d.name === '光の護封剣' && c.faceUp) {
    const left = 3 - (k.swordTurns ?? 0);
    out.push(`<span class="ctr turns" title="相手のエンドフェイズであと${left}回で破壊">⚔<b>${left}</b><small>相手T</small></span>`);
  }
  // 未来融合：発動から2ターン後のスタンバイで素材を墓地へ、4ターン後のスタンバイで融合召喚
  if (d.name === '未来融合－フューチャー・フュージョン' && c.faceUp && k.ffTurn !== undefined) {
    const p = c.controller, t1 = k.ffTurn + 2, t2 = k.ffTurn + 4;
    if (S.turn < t1) { const n = ownTurnsUntil(p, t1); out.push(`<span class="ctr turns" title="あと${n}回目の自分のスタンバイで素材を墓地へ">⏳<b>${n}</b><small>素材</small></span>`); }
    else if (S.turn < t2) { const n = ownTurnsUntil(p, t2); out.push(`<span class="ctr turns ready" title="あと${n}回目の自分のスタンバイで融合召喚">⏳<b>${n}</b><small>融合</small></span>`); }
  }
  // 幽獄の時計塔：時計カウンター（4つ以上で戦闘ダメージを受けない）
  if (d.name === '幽獄の時計塔' && c.faceUp) {
    const n = k.clock ?? 0;
    out.push(`<span class="ctr turns${n >= 4 ? ' ready' : ''}" title="時計カウンター ${n}（4つ以上で戦闘ダメージを受けない）">🕰<b>${n}</b><small>時計</small></span>`);
  }
  return out.join('');
}
/** 封印の黄金櫃で除外したカード：除外の置き場に「あと何回目のスタンバイで手札に戻るか」 */
function sarcoHtml(p) {
  const ls = (S.lingering || []).filter(l => l.type === 'returnAtStandby' && l.player === p && S.cards[l.uid] && S.cards[l.uid].zone === 'banished');
  if (!ls.length) return '';
  const n = Math.min(...ls.map(l => l.turnsLeft ?? 1));
  return `<span class="ctr turns sarco" title="封印の黄金櫃：あと${n}回目の自分のスタンバイで手札へ">🔒<b>${n}</b><small>櫃</small></span>`;
}

/* ---------- カードの表面：カード名と属性／レベル（魔法・罠は種類）／種族の一文字／種族と種類／攻撃力・守備力 ---------- */
const ATTR_COLOR = { 闇: '#534ab7', 光: '#b8902a', 地: '#8a6a3a', 水: '#2f6fb0', 炎: '#c4473a', 風: '#2e8b57', 神: '#a9841f' };
const RACE_CHAR = { ドラゴン族: '竜', 魔法使い族: '魔', 機械族: '機', 戦士族: '戦', 悪魔族: '悪', 天使族: '天', アンデット族: '屍', 獣族: '獣', 獣戦士族: '獣', 鳥獣族: '鳥', 爬虫類族: '爬', 恐竜族: '恐', 水族: '水', 海竜族: '海', 魚族: '魚', 炎族: '炎', 雷族: '雷', 岩石族: '岩', 植物族: '植', 昆虫族: '虫', 幻神獣族: '神' };
const SPELL_MARK = { 通常: '✦', 速攻: '➶', 永続: '∞', 装備: '⚔', フィールド: '◈', 儀式: '✧' };
const TRAP_MARK = { 通常: '◆', 永続: '∞', カウンター: '↺' };
const FRAME_NAME = { normal: '通常', effect: '効果', ritual: '儀式', fusion: '融合' };
/** 名前の長さ（全角の字を1とした幅のめやす）。場の札の名前を、枠に収まる大きさにするのに使う */
const nameEmMemo = new Map();
function nameEm(t) { let v = nameEmMemo.get(t); if (v === undefined) { v = 0; for (const ch of String(t || '')) v += ch === ' ' ? .3 : ch.charCodeAt(0) < 0x2000 ? .55 : 1; v = Math.max(1, Math.round(v * 10) / 10); nameEmMemo.set(t, v); } return v; }
function faceHtml(uid, d, field) {
  // 初期のカードの配置：上にカード名と属性、レベルの星（魔法・罠は種類）、正方形のイラスト枠、下に種族の行と攻撃力・守備力
  const name = `<span class="n" style="--nl:${nameEm(d.name)}">${esc(d.name)}</span>`; // --nl：名前の長さ（全角1・半角0.55）。場の札は長い名前ほど文字を小さくして、枠で切らない（残り表・名前切れ）
  if (d.kind !== 'monster') {
    const spell = d.kind === 'spell';
    const at = `<b class="at" style="background:${spell ? '#0f6e56' : '#993556'}">${spell ? '魔' : '罠'}</b>`;
    const mark = (spell ? SPELL_MARK : TRAP_MARK)[d.subtype] || (spell ? '✦' : '◆');
    const text = String(d.text || '').replace(/^[①-⑳]：/, '').replace(/\s+/g, '');
    return `<span class="top">${name}${at}</span><span class="sp">【${spell ? '魔法' : '罠'}カード】${esc(mark)}</span><span class="art" style="--atc:${spell ? '#14d6a8' : '#ff4fae'}">${mark}</span>`
      + `<span class="tb"><b>${esc(text.slice(0, 24))}</b><span class="kd">${esc(d.subtype)}${spell ? '魔法' : '罠'}</span></span>`;
  }
  const at = `<b class="at" style="background:${ATTR_COLOR[d.attribute] || '#6a6e7e'}">${esc(d.attribute || '？')}</b>`;
  const lvl = Math.min(12, d.level ?? 0);
  const race = d.race || '';
  const ch = RACE_CHAR[race] || race.charAt(0) || '？';
  const kind = FRAME_NAME[d.frame] || '効果';
  const atk = field ? currentAtk(S, uid) : d.atk, def = field ? currentDef(S, uid) : d.def;
  // フィールドで数値が上がっていれば緑、下がっていれば赤
  const cls = (now, base) => (!field || now === base ? '' : now > base ? ' class="up"' : ' class="dn"');
  return `<span class="top">${name}${at}</span><span class="lv">${'<i></i>'.repeat(lvl)}</span><span class="art" style="--atc:${ATTR_COLOR[d.attribute] || '#6a6e7e'}">${esc(ch)}</span>`
    + `<span class="tb"><b>【${esc(race)}／${kind}】</b><span class="ad"><span${cls(atk, d.atk)}><i>ATK/</i>${atk}</span><span${cls(def, d.def)}><i>DEF/</i>${def}</span></span></span>`;
}
/** 立体の手札と同じ絵（cardImg）の札：引く動き・効果の窓・選ぶ画面・墓地の一覧など、手札・卓以外の所の札を、手札の立体と同じ見た目にそろえる（先輩 12-16）。絵は札ごとに1回だけ描いて使い回す */
const faceUrls = new Map();
let lazyFaces = false; // 仮の対戦を描く間だけ true
function faceImg(uid, d, later = false) {
  const key = [d.name, d.atk, d.def].join('/');
  let url = faceUrls.get(key);
  if (!url && !lazyFaces && later && !faceUrls.has(key)) return faceLater(key, d) || faceImg(uid, d); // 残り表96（12-24）：始める時の手札5枚の絵を toDataURL で作ると、CPU4倍の遅さで0.77秒止まっていた
  // 準備の窓の後ろの仮の対戦（ぼけて見える）は、軽い札で描く。絵は warmFaces が後で作る（コマ落ち 12-23）
  if (!url && !lazyFaces) { try { url = cardImg(d, d.atk, d.def, true).toDataURL('image/png'); } catch { url = ''; } faceUrls.set(key, url); }
  return url ? `<img class="sf" alt="" draggable="false" src="${url}">` : faceHtml(uid, d, false);
}
/** 手札の絵を裏で作る（残り表96 12-24）：絵を描くのはその場、png にするのは toBlob（裏のスレッド）。できるまでの間は src の無い img（手札の札の大きさのまま・1〜3コマ）。できたら同じ絵の img に入れる */
const facePend = new Set();
function faceLater(key, d) {
  if (!facePend.has(key)) {
    let cv; try { cv = cardImg(d, d.atk, d.def, true); } catch { return ''; }
    if (!cv.toBlob) return '';
    facePend.add(key);
    cv.toBlob(bl => { facePend.delete(key); if (bl && !faceUrls.has(key)) faceUrls.set(key, URL.createObjectURL(bl)); const u = faceUrls.get(key); if (u) for (const im of ROOT.querySelectorAll('img.sf[data-fk]')) if (im.dataset.fk === key) { im.src = u; im.removeAttribute('data-fk'); } }, 'image/png');
  }
  return `<img class="sf" alt="" draggable="false" data-fk="${esc(key)}">`;
}
/** 札の絵を先に作っておく（コマ落ち 12-23）：配る時に絵をその場で作ると0.1秒止まった。卓が開いた後の空いた時間に、両方のデッキの札の絵を1枚ずつ作ってためる（絵は faceImg と同じ） */
let warmT = 0, warmOn = false;
const warmQ = [], warmKeys = new Set();
const warmIdle = globalThis.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 120 }) : f => setTimeout(() => f({ timeRemaining: () => 10 }), 60);
/** 作る札の絵の順番待ちに足す（first＝前に割りこむ）。順番待ちは1本だけ回す */
function warmDefs(defs, first = false) {
  const add = [];
  for (const d of defs) { if (!d) continue; const key = [d.name, d.atk, d.def].join('/'); if (faceUrls.has(key) || warmKeys.has(key)) continue; warmKeys.add(key); add.push([key, d]); }
  if (first) warmQ.unshift(...add); else warmQ.push(...add);
  if (!warmOn && warmQ.length) { warmOn = true; clearTimeout(warmT); warmT = setTimeout(() => warmIdle(warmStep), lazyFaces ? 1500 : 300); } // 卓を開いた時（準備の窓の後ろの仮の卓）は1.5秒待つ：開いた直後の重いコマ（最初の画面の計算・絵の送り）に札の絵作りが重なって0.6〜0.9秒止まっていた（残り表14 12-24）
}
// 1回に1枚だけ描き、画像にする所（重い）は toBlob で裏に回す（toDataURL だと1枚0.18秒止まった）
function warmStep(dl) {
  let x = warmQ.shift(); while (x && faceUrls.has(x[0])) { warmKeys.delete(x[0]); x = warmQ.shift(); }
  if (!x) { warmOn = false; return; }
  if (!dl.didTimeout && dl.timeRemaining() < 15) { warmQ.unshift(x); warmIdle(warmStep); return; } // 3Dの面が毎コマ動いていて空き時間が来ない時も、待ちの上限（timeout）が来たら1枚は作る（来るたびに先送りすると、2秒に1枚も進まなかった）
  let cv; try { cv = cardImg(x[1], x[1].atk, x[1].def, true); } catch { warmKeys.delete(x[0]); warmIdle(warmStep); return; }
  cv.toBlob(bl => { warmKeys.delete(x[0]); if (bl && !faceUrls.has(x[0])) faceUrls.set(x[0], URL.createObjectURL(bl)); warmIdle(warmStep); }, 'image/png');
}
function warmFaces() {
  if (!S) return;
  const me = S.players[0] ? [...S.players[0].hand, ...(S.players[0].deck || [])] : []; // 自分の手札・デッキの順に先に
  const ds = []; for (const u of [...me, ...Object.keys(S.cards).map(Number)]) { try { ds.push(defOf(S, Number(u))); } catch { /* 札が無い */ } }
  warmDefs(ds, true);
}
/** デッキの札の絵を、始まる前の空いた時間に先に作る（残り表23 12-24）：オンラインでつないだ時（自分のデッキ）と、相手のデッキが分かった時。
 * 始める時の描き直しで絵をその場で作ると、始める時の止まりの約3分の1になっていた */
function warmDeckFaces(...codes) {
  const ds = [];
  for (const c of codes) { const dk = DECKS[c]; if (!dk) continue; for (const x of [...(dk.main || []), ...(dk.extra || [])]) ds.push(CARD_POOL[x]); }
  warmDefs(ds);
}
/** 12-29 演出：自分のデッキを選んだ時から、3D演出の準備を裏で始める（遅い端末で、対戦の1戦目に3Dが間に合わず今の演出になる型を減らす）。準備の並び：場に出やすい札（レベル4以下のモンスター）→残り。見た目は変えない */
function warmDeckFx(code) {
  try {
    const dk = DECKS[code]; if (!dk) return;
    const all = [...(dk.main || []), ...(dk.extra || [])], easy = all.filter(c => CARD_POOL[c] && CARD_POOL[c].kind === 'monster' && (CARD_POOL[c].level || 0) <= 4);
    fxPlugin.warm([...new Set([...easy, ...all].map(c => CARD_POOL[c] && CARD_POOL[c].name).filter(Boolean))]);
  } catch { /* 先の準備は任意 */ }
}
/** カードの表側の class（種類の色とレア度） */
function faceCls(d) { return `card f-${frameOf(d)} r-${rarityOf(d)}`; }
function zone(uid, label, cls = '', key = '', at = '') {
  return `<div class="zone ${cls}"${key ? ` data-zone="${key}"` : ''}${at ? ` style="${at}"` : ''}>${uid !== null && uid !== undefined ? cardHtml(uid, { field: true }) : `<span class="zl">${label}</span>`}</div>`;
}
/** 盤面の格子の位置（列 1〜7、段は半分の高さ 1〜10） */
const gridAt = (col, row) => `grid-column:${col};grid-row:${row} / span 2`;
function pile(p, kind, place = '') {
  const list = typeof flipLate !== 'undefined' && flipLate.length && (kind === 'gy' || kind === 'banished') ? S.players[p][kind].filter(u => !flipLate.some(f => f.uid === u)) : S.players[p][kind]; // 150番：割れるまで、墓地の数にも一番上の絵にも入れない
  const label = { deck: 'デッキ', gy: '墓地', extra: 'EX', banished: '除外' }[kind];
  const top = list.length ? list[list.length - 1] : null;
  // 積み重なった厚み（6枚ごとに1段、最大7段）。下と右にカードの縁がのぞく
  const n = Math.min(7, Math.ceil(list.length / 6)), open = kind === 'gy' || kind === 'banished';
  const edges = Array.from({ length: n }, (_, k) => `${((k + 1) * .6).toFixed(1)}px ${((k + 1) * .9).toFixed(1)}px 0 ${open ? (k % 2 ? '#bdb5a3' : '#e6dfcf') : (k % 2 ? '#2a170a' : '#7a5634')}`);
  const stack = `box-shadow: ${[...edges, `${(n * .6 + 1).toFixed(1)}px ${(n * .9 + 2).toFixed(1)}px 4px rgba(0,0,0,.45)`].join(', ')}; translate: ${(-n * .3).toFixed(1)}px ${(-n * .45).toFixed(1)}px`;
  // 置き場のボタンの中にボタンは入れられない（ブラウザが外側のボタンを閉じてしまう）ので、一番上のカードは span にする
  const face = open && top !== null ? cardHtml(top, { style: stack }).replace(/^<button/, '<span').replace(/<\/button>$/, '</span>') : list.length ? `<span class="card back mini" style="${stack}"></span>` : '';
  return `<button class="zone pile${p !== ME() ? ' opp' : ''}" data-pile="${p}:${kind}"${place ? ` style="${place}"` : ''} aria-label="${NAME(p)}の${kind === 'extra' ? 'EXデッキ' : label}（${list.length}枚）" title="長押しで一覧">${face}<span class="pl">${label}</span><span class="cnt">${list.length}</span>${kind === 'banished' ? sarcoHtml(p) : ''}</button>`;
}
function renderBoard() {
  const me = ME(), op = OPP(), p1 = S.players[me], p2 = S.players[op];
  // 真ん中：上から 相手の魔法・罠／相手のモンスター／自分のモンスター／自分の魔法・罠（相手側は左右が逆）
  const cells = [
    ...p2.szone.map((u, i) => zone(u, '魔・罠', 'st opp', `${op}:st:${i}`, gridAt(6 - i, 2))),
    ...p2.mzone.map((u, i) => zone(u, 'モンスター', 'mz opp', `${op}:mz:${i}`, gridAt(6 - i, 4))),
    ...p1.mzone.map((u, i) => zone(u, 'モンスター', 'mz', `${me}:mz:${i}`, gridAt(i + 2, 6))),
    ...p1.szone.map((u, i) => zone(u, '魔・罠', 'st', `${me}:st:${i}`, gridAt(i + 2, 8))),
    // 左の列：相手の山札・相手の墓地・相手の除外・フィールド・EX
    pile(op, 'deck', gridAt(1, 1)), pile(op, 'gy', gridAt(1, 3)), pile(op, 'banished', gridAt(1, 5)),
    zone(p1.fzone, 'フィールド', 'fz', `${me}:fz:0`, gridAt(1, 7)), pile(me, 'extra', gridAt(1, 9)),
    // 右の列：相手のEX・相手のフィールド・自分の除外・墓地・山札
    pile(op, 'extra', gridAt(7, 1)), zone(p2.fzone, 'フィールド', 'fz opp', `${op}:fz:0`, gridAt(7, 3)), pile(me, 'banished', gridAt(7, 5)),
    pile(me, 'gy', gridAt(7, 7)), pile(me, 'deck', gridAt(7, 9)),
  ];
  const keep = $('#board .mat-skin'), keepAx = $('#board .phase-axis');
  snapBoardLook(); // No.37：描き直す前の盤面のカードを覚えておく（演出の写しを盤面と同じ見た目にするため）
  $('#board').innerHTML = cells.join('');
  if (keep) $('#board').prepend(keep);
  if (HN) hnOppFan();
  $('#board').append(keepAx || phaseAxis()); // フェイズの軸は、描き直しても同じ要素を使う（点滅・ずれていく動きが途切れない）
}
/** 盤の真ん中の空き段に置く、フェイズの軸（表示だけ。進めるのは下の枠のボタン）。DP SP M1 BP M2 EP の目盛りと、今のフェイズを囲んで点滅しながら右へずれていく印 */
function phaseAxis() {
  const el = document.createElement('div');
  el.className = 'phase-axis'; el.setAttribute('role', 'img'); el.setAttribute('aria-label', 'フェイズの進み');
  el.innerHTML = '<i class="pa-line"></i>' + PHASES.map((ph, i) => `<span class="pa-tick" data-ph="${ph}" style="--i:${i}">${PH_SHORT[ph]}</span>`).join('') + '<b class="pa-mark"></b>';
  return el;
}
/* ---------- 手札の並べ替え（自分の手札だけ。CPUの手札は並べ替えると種類が分かってしまうので、来た順のまま） ----------
 * モンスター（レベルの低い順）→ 儀式・特殊召喚系のモンスター → 魔法（通常・永続・装備・フィールド・儀式・速攻）→ 罠（通常・永続・カウンター）。
 * 同じ並びの中は、攻撃力の低い順 → 名前順 */
const SPELL_ORDER = { 通常: 0, 永続: 1, 装備: 2, フィールド: 3, 儀式: 4, 速攻: 5 };
const TRAP_ORDER = { 通常: 0, 永続: 1, カウンター: 2 };
function handKey(s, u) {
  const d = defOf(s, u), sc = SCRIPTS[s.cards[u].code] || {};
  if (d.kind === 'monster') {
    const special = d.frame === 'ritual' || d.frame === 'fusion' || !!sc.cannotNormalSummon;
    return [special ? 1 : 0, d.level ?? 0, d.atk ?? 0];
  }
  if (d.kind === 'spell') return [2, SPELL_ORDER[d.subtype] ?? 3, 0];
  return [3, TRAP_ORDER[d.subtype] ?? 1, 0];
}
function sortHand(s, uids) {
  // 並べる時は逆順：左から 罠 → 魔法 → 特殊召喚系 → 高レベル → 低レベル（低レベルのモンスターが一番右の手前）
  return [...uids].sort((b, a) => {
    const x = handKey(s, a), y = handKey(s, b);
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i];
    return defOf(s, a).name.localeCompare(defOf(s, b).name, 'ja') || a - b;
  });
}
const sortsHand = p => !isRemote(p);
/* 手札の立体（web/solid.js）：その札の絵。裏に見えている札（相手の手札）・分からない札は、必ず裏の絵 */
const backFace = { key: 'back', image: () => backImg() }, solidFaces = new Map();
backFace.back = backFace;
export function handFace(el) {
  if (el.classList.contains('back') || !S) return backFace;
  let uid = el.dataset.uid;
  if (!uid) { const hold = el.closest('.hand-hold'); uid = hold?.dataset.key?.split(',')[[...hold.querySelectorAll('.hh-card')].indexOf(el)]; } // しまった手札の扇は、並び順から
  if (!S.cards[uid]) return backFace;
  const d = defOf(S, Number(uid));
  const nums = [...el.querySelectorAll('.ad i')].map(i => parseInt(i.textContent.replace(/\D+/g, ''), 10)); // 攻守は札に出ている今の値
  const [atk, def] = nums.length === 2 && nums.every(Number.isFinite) ? nums : [undefined, undefined];
  const key = [S.cards[uid].code, atk, def].join('/');
  let f = solidFaces.get(key);
  if (!f) solidFaces.set(key, f = { key, image: () => cardImg(d, atk, def, true), back: backFace });
  return f;
}
/** これから手札に加わる演出をするカード（演出が終わるまで手札に出さない） */
const comingToHand = p => new Set([...pendingSummons.filter(j => j && j.handAdd && j.p === p).flatMap(j => j.added), ...(drawHold && drawHold.p === p ? drawHold.uids : []), ...searchHeld(p)]);
/** 残り表94：相手のサーチで手札に加わる札は、サーチの扇が手札へ飛ばし終わるまで、手札に数えない（デッキに数える） */
const searchHeld = p => [...pendingSummons, curSearch].filter(j => j && j.search && !j.landed && j.p === p).map(j => j.uid);
/** 残り表86：相手（CPU・オンライン）がターンの始めに引いた札。ターンが変わる前の動き（手札の上限で捨てた札など）を見せ終わるまで、手札に入れず、デッキに数える */
let drawHold = null;
let turnDraw = false; // 168番：自分の番の初めのドローを待っている・見せている間。フェイズの印はドローのまま（先にメインへ動かして列を取らない）
function renderHand(p) {
  const hide = cpuMode() || netMode() ? isRemote(p) : $('#hideOpp').checked && p !== actorOf(S);
  const coming = comingToHand(p);
  const h = (sortsHand(p) ? sortHand(S, S.players[p].hand) : S.players[p].hand).filter(u => !coming.has(u));
  return h.length ? h.map(u => cardHtml(u, { hidden: hide })).join('') : '<span class="empty">手札なし</span>';
}
function renderSide() {
  [0, 1].forEach(p => {
    const el = sideEl(p);
    const P = S.players[p];
    el.classList.toggle('acting', actorOf(S) === p && S.winner === null);
    el.querySelector('.who').textContent = NAME(p);
    const lp = el.querySelector('.lp');
    tweenLp(lp, p, P.lp);
    if (P.lp < lastLp[p]) { lp.classList.remove('hit'); requestAnimationFrame(() => lp.classList.add('hit')); } // 揺れを始め直すのは次のコマで（その場で寸法を読むと画面の計算をやり直す）
    else if (P.lp > lastLp[p]) lp.classList.remove('hit');
    lastLp[p] = P.lp;
  });
  { const r = $('.droot'); if (r) { const live = S.winner === null; r.classList.toggle('hn-on', HN); r.classList.toggle('turn-me', live && S.turnPlayer === ME()); r.classList.toggle('turn-opp', live && S.turnPlayer !== ME()); } } // どちらの番か：LPの欄とその人のマスの枠の色（先輩 12-16）
  tickClock();
  morphKids($('#hand0'), renderHand(ME()));
  morphKids($('#hand1'), renderHand(OPP()));
  fanOut($('#hand0')); if (!HN) fanOut($('#hand1')); // 新しい手札の形（hn-on）では相手の欄の札は出さない（卓の奥の扇 hnOppFan）ので、並べる計算は要らない（画面の計算が1回へる・コマ落ち 12-23）
  hnBarSync();
}
/** 手札の札を作り直さずに中身だけ合わせる（残り表5 12-23）：札の並び（data-uid）が同じなら、札の要素はそのままで属性と中身だけ書きかえる。
 * 作り直すと、押した札（フォーカス中）を消すたびに画面の計算をその場でやり直し、立体の手札も札ごとの部品を作り直していた。並びが変わった時は今までどおり作り直す */
function morphKids(el, html) {
  if (!el) return;
  const t = document.createElement('template'); t.innerHTML = html;
  const nk = [...t.content.children], ok = [...el.children];
  if (!ok.length || t.content.childNodes.length !== nk.length || el.childNodes.length !== ok.length || nk.some(n => n.getAttribute('data-uid') == null) || ok.some(o => o.getAttribute('data-uid') == null)) { el.innerHTML = html; return; }
  // 先輩 12-23「フェーズごとに自分の手札が沈む」：札の要素を作り直すと、立体の手札（lab-hand3d）がその札を新しく作り、傾きが0から元へ戻る間（約0.2秒）沈んで見えた。
  // 札の番号（data-uid）が同じ要素は、並びや枚数が変わっても使い続け、本当に新しい札だけを作る
  const by = new Map(ok.map(o => [o.getAttribute('data-uid'), o]));
  const out = nk.map(n => {
    const o = by.get(n.getAttribute('data-uid')); if (!o || o.tagName !== n.tagName) return n;
    by.delete(n.getAttribute('data-uid'));
    for (const a of [...o.attributes]) if (!n.hasAttribute(a.name) && a.name !== 'style') o.removeAttribute(a.name); // style は扇の位置（--tx など）。扇の計算が書き直す
    for (const a of n.attributes) if (o.getAttribute(a.name) !== a.value) o.setAttribute(a.name, a.value);
    if (o.innerHTML !== n.innerHTML) o.innerHTML = n.innerHTML;
    return o;
  });
  for (const o of by.values()) o.remove();
  out.forEach((x, i) => { if (el.children[i] !== x) el.insertBefore(x, el.children[i] || null); });
}
/** 手札を扇形に並べる：少しずつ重ね、両端ほど傾けて下げる。枚数が増えたら重なりを深くして横幅に収める */
function fanOut(el) {
  const cs = [...el.querySelectorAll('.card')], n = cs.length;
  if (!n) return;
  // 作ったばかりの札は、位置の変数（--tx など）を入れる前に、下の clientWidth などで一度レイアウトされる。その時は変数が無く『重なった位置』なので、
  // そこから扇へ .18秒かけて開く＝行動のたびに手札が一瞬閉じて見えていた（先輩 12-17）。新しい札は動き（transition）を止めて置き、2コマあとに戻す
  const fresh = cs.filter(c => !c.style.getPropertyValue('--tx'));
  for (const c of fresh) c.style.transition = 'none';
  if (fresh.length) requestAnimationFrame(() => requestAnimationFrame(() => { for (const c of fresh) c.style.transition = ''; }));
  layJob('fan:' + (el.id || 'x'), 1, () => [parseFloat(getComputedStyle(el).getPropertyValue('--cw')) || 84, el.clientWidth], ([W, ew]) => fanPut(el, cs, W, ew)); // 寸法は描き直しの終わりにまとめて読む（残り表5・7）
}
function fanPut(el, cs, W, ew) {
  const n = cs.length;
  const opp = el.classList.contains('opp');
  const spread = Math.min(30, n * 4.5);
  // 傾けた分だけ端のカードが外へはみ出すので、その分を差し引いて横幅に収める
  const spill = W * 86 / 59 * (opp ? 0.6 : 1.6) * Math.sin(spread / 2 * Math.PI / 180);
  const step = n > 1 ? Math.max(8, Math.min(W * (opp ? 0.5 : 0.66), (ew - W - spill * 2 - 8) / (n - 1))) : 0;
  cs.forEach((c, i) => {
    const t = n === 1 ? 0 : i / (n - 1) - 0.5;
    c.style.setProperty('--tx', (t * step * (n - 1)).toFixed(1) + 'px');
    c.style.setProperty('--ty', (t * t * 40 * W / 84).toFixed(1) + 'px');
    c.style.setProperty('--rot', (t * spread).toFixed(1) + 'deg');
    c.style.setProperty('--z', String(opp && HN && HN_OPPFAN === 'left' ? n - i : i + 1)); // 相手の扇：右端が一番手前（&oppfan=left で左端が手前）
  });
}

/* ---------- 経過時間（先輩 12-16：お互いのLPの間に、このターンと全体の経過時間） ---------- */
let clk = { start: pauseNow(), turn: null, turnStart: pauseNow(), end: null };
const mmss = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function tickClock() {
  const el = $('#clock'); if (!el || !S) return;
  if (clk.turn !== S.turn) { clk.turn = S.turn; clk.turnStart = pauseNow(); } // 隠れていた間は数えない（pause-clock.js）
  if (S.winner !== null) { if (!clk.end) clk.end = pauseNow(); } else clk.end = null; // 決着したら止める
  const now = clk.end || pauseNow();
  el.querySelector('.ck-t').innerHTML = `${mmss(now - clk.turnStart)}`;
  el.querySelector('.ck-a').innerHTML = `${mmss(now - clk.start)}`;
}

/* ---------- フェイズ（盤の真ん中の軸） ---------- */
const PHASES = ['draw', 'standby', 'main1', 'battle', 'main2', 'end'];
const PH_SHORT = { draw: 'DP', standby: 'SP', main1: 'M1', battle: 'BP', main2: 'M2', end: 'EP' };
/** 今のフェイズだけは、はじめての人にも読めるように日本語で出す（ほかは略字のまま） */
const PH_JP = { draw: 'ドロー', standby: 'スタンバイ', main1: 'メイン1', battle: 'バトル', main2: 'メイン2', end: 'エンド' };
/** ダメージステップの細かいタイミングの、はじめての人向けの一言 */
const STEP_HINT = { dsStart: '攻撃の勝ち負けを決める前', beforeCalc: '攻撃力を比べる直前', afterCalc: '攻撃力を比べた直後', dsEnd: '戦闘の後かたづけの前', end: '戦闘の後かたづけの前' };
const STEP_LABEL = { declared: '攻撃宣言時', dsStart: 'ダメージステップ開始時', beforeCalc: 'ダメージ計算前', afterCalc: 'ダメージ計算後', dsEnd: 'ダメージステップ終了時', end: 'ダメージステップ終了時' };
const humanActing = () => S.winner === null && !isRemote(actorOf(S));

let axisCur = null, axisT = null, axisHold = false, axisPend = false, axisGo = false; // フェイズの印をいま出している位置／待ちの印
let shownPhase = null; // 告知を順番に出している間、上のフェイズ表示もその告知に合わせる
function renderTop() {
  const cur = PHASES.indexOf(shownPhase ?? (turnDraw || pendingMoves && pendingMoves.turn !== null ? 'draw' : cueQ.length ? cueQ[0] : S.phase));
  // フェイズの印は、順番の列に並んで、前の動きが終わってから間を置いて動かす（告知の最中は告知が間を取る）
  axisHold = false;
  if (cur !== axisCur && fxMode() !== 'none' && shownPhase === null && !cueQ.length && !(pendingMoves && pendingMoves.turn !== null) && !turnDraw) {
    if (axisGo) axisGo = false;
    else {
      axisHold = true;
      if (!axisPend) { axisPend = true; seqStep('phase', 300).then(() => { axisPend = false; axisGo = true; if (S && ROOT && ROOT.querySelector('.droot')) renderTop(); axisGo = false; /* 168番：使わなかった「動いてよい」の印を残さない（残ると、次の動き（ドローの後のメインへ）が列を待たずに跳んだ） */ }); }
    }
  }
  if (axisHold) { /* 待っている間は、いまの印のまま */ } else if (cur !== axisCur || cur < 0) { axisCur = cur; }
  { const ax = $('#board .phase-axis'); if (ax && !axisHold) { ax.style.setProperty('--cur', String(Math.max(0, cur))); ax.querySelectorAll('.pa-tick').forEach((t, k) => { t.classList.toggle('cur', k === cur); t.classList.toggle('past', k < cur); t.title = `${PHASE_LABEL[PHASES[k]]}${k === cur ? '（いま）' : ''}`; }); ax.setAttribute('aria-label', `フェイズの進み：いまは${PHASE_LABEL[PHASES[cur]] || ''}`); } } // フェイズは盤の真ん中に表示だけ（先輩 12-16）
  $('#turnInfo').innerHTML = S.winner !== null ? '決着' : `<span class="tl">ターン</span><span class="ts">T</span>${S.turn}<span class="tl">・${esc(NAME(S.turnPlayer))}</span>`;
}

/* ---------- 操作ドック ---------- */
/** 応答の聞き方：「「死者蘇生」にチェーンしますか？」のように、何に対して発動するかを書く */
const cardName = uid => (S.cards[uid].faceUp || S.cards[uid].zone === 'gy' || !isRemote(S.cards[uid].controller) ? `「${defOf(S, uid).name}」` : '裏側のカード');
function respondPrompt() {
  const w = S.window;
  const whose = p => (p === actorOf(S) ? '自分の' : `${NAME(p)}の`);
  if (S.chain.length) {
    const top = S.chain[S.chain.length - 1];
    return top.player === actorOf(S) ? `自分の「${defOf(S, top.uid).name}」に続けて、さらにカードを発動しますか？` : `${NAME(top.player)}が「${defOf(S, top.uid).name}」を発動しました。対抗して、カードを発動しますか？`;
  }
  if (w.mode === 'summoning' && w.cont.type === 'summon') {
    const how = w.cont.how === 'flip' ? '反転召喚' : w.cont.how === 'advance' ? 'アドバンス召喚' : '召喚';
    return `${whose(w.cont.player)}${cardName(w.cont.uid)}の${how}に対して、カードを発動しますか？`;
  }
  if (S.battle && (w.cont.type === 'battle' || w.mode === 'damage')) {
    const b = S.battle;
    if (b.step === 'declared') return `${cardName(b.attacker)}の${b.target === null ? 'ダイレクトアタック' : `${cardName(b.target)}への攻撃`}に対して発動しますか？`;
    return `${STEP_LABEL[b.step] || 'バトル中'}${STEP_HINT[b.step] ? `（${STEP_HINT[b.step]}）` : ''}に、カードを発動しますか？`;
  }
  if (w.cont.type === 'phase' || w.cont.type === 'endTurn') return `${PHASE_LABEL[S.phase]}を終える前に発動しますか？`;
  // 召喚・特殊召喚に成功した直後など
  const ev = [...S.lastEvents].reverse().find(e => e.type === 'summoned');
  if (ev) {
    const how = { normal: '召喚', advance: 'アドバンス召喚', flip: '反転召喚', special: '特殊召喚', ritual: '儀式召喚', fusion: '融合召喚' }[ev.how];
    return `${cardName(ev.uid)}の${how}が成功しました。今、カードを発動しますか？`;
  }
  return '直前の行動に対して発動しますか？';
}
/** 右下の「進む」ボタン：今の場面を先に進める行動（応答なら「発動しない」、フェイズなら次のフェイズ） */
function goAction(legal) {
  const has = x => legal.some(y => JSON.stringify(y) === JSON.stringify(x));
  if (S.window.kind === 'priority') return { label: '発動しない', sub: 'このまま進む', a: { type: 'pass' } };
  const me = S.turnPlayer;
  const attackers = monstersOf(S, me).some(u => S.cards[u].faceUp && S.cards[u].position === 'atk' && !S.cards[u].noAttack);
  const pick = (...list) => list.find(x => has(x.a)) || null;
  if (S.phase === 'main1') return pick(...(attackers ? [{ label: 'バトルへ', sub: 'バトルフェイズに進む', a: { type: 'nextPhase', to: 'battle' } }] : []), { label: 'エンドへ', sub: 'エンドフェイズに進む', a: { type: 'nextPhase', to: 'end' } });
  if (S.phase === 'battle') return pick({ label: 'メイン2へ', sub: 'メインフェイズ2に進む', a: { type: 'nextPhase', to: 'main2' } });
  if (S.phase === 'main2') return pick({ label: 'エンドへ', sub: 'エンドフェイズに進む', a: { type: 'nextPhase', to: 'end' } });
  return pick({ label: 'ターン終了', sub: '相手のターンへ', a: { type: 'endTurn' } });
}
function renderDock() {
  const dock = $('#dock');
  // CPUの番でない時（あなたの番・決着）は、相手の帯の「考え中…」を消す
  // オンライン対戦：相手の番は、帯に「○○さんが考え中…／選んでいます…」（CPUの進み具合の線は出さない）
  if (!netMode() && oppWaiting()) setThinking(true);
  else if (netMode() && S && S.winner === null && (isRemote(actorOf(S)) || oppWaiting())) thinkSay(true, `${NAME(OPP())}が${S.pending ? '選んでいます…' : '考え中…'}`);
  else if (!S || S.winner !== null || !isCpu(actorOf(S)) || (S.pending && !isRemote(S.pending.request.player))) { clearTimeout(thinkShowT); setThinking(false); } // 自分が選ぶ番（コストの手札・対象）では「考え中」を出さない（先輩 12-21）
  const actor = $('#actor'), hint = $('#actorHint'), btns = $('#phaseBtns'), go = $('#goBtn');
  { const sd = $('#surrenderDock'); if (sd) { const mine = S.firstPlayer === ME() ? Math.ceil(S.turn / 2) : Math.floor(S.turn / 2); sd.hidden = S.winner !== null; } } // 降参：自分の5ターンが過ぎた6回目の番から（先輩 12-16）
  const legal = humanActing() && !S.pending ? legalActions(S) : [];
  const has = a => legal.some(x => JSON.stringify(x) === JSON.stringify(a));
  const b = (label, a, cls = '') => `<button class="btn${cls ? ' ' + cls : ''}" data-act='${esc(JSON.stringify(a))}'>${label}</button>`;
  const setGo = (label, sub, act, opts = {}) => {
    go.innerHTML = `${esc(label)}${sub ? `<small>${esc(sub)}</small>` : ''}`;
    go.disabled = !!opts.disabled;
    if (act) go.dataset.act = JSON.stringify(act); else delete go.dataset.act;
    go.dataset.again = opts.again ? '1' : '';
    { const EN = { 'バトルへ': ['次のフェイズへ', 'バトル'], 'メイン2へ': ['次のフェイズへ', 'メイン2'], 'エンドへ': ['次のフェイズへ', 'エンド'], 'ターン終了': ['ターン終了', ''], '発動しない': ['発動しない', 'このまま進む'] }[label] || [label, '']; go.dataset.en = EN[0]; go.dataset.sub = EN[1]; } // 下に払った並びの英語表記
    go.dataset.reopen = opts.reopen ? '1' : '';
    if (opts.net) go.dataset.net = opts.net; else delete go.dataset.net; // オンライン対戦の終わり：知らせの帯と同じ動き（data-net）
  };
  actor.classList.remove('thinking');
  dock.classList.toggle('mine', humanActing());
  dock.classList.remove('free', 'pc-pend');
  const eb = $('#endBtn'); if (eb) { eb.hidden = true; eb.classList.remove('armed'); eb.textContent = 'エンド'; }
  const oi = $('#oppInfo'); if (oi) { const O = S.players[OPP()]; oi.textContent = `${NAME(OPP())}：手札${O.hand.length}・墓地${O.gy.length}・除外${O.banished.length}`; }
  hint.textContent = '';
  btns.innerHTML = '';
  $('#stopBtn').hidden = chainMode() === 'always' || S.winner !== null;
  $('#stopBtn').setAttribute('aria-pressed', String(stopNext));
  $('#stopBtn').textContent = stopNext ? '次はパスしません' : '自動パスを止める';
  { const ap = $('#autoPassBtn'); if (ap) { const on = chainMode() !== 'always'; ap.setAttribute('aria-pressed', String(on)); ap.dataset.st = on ? '入' : '切'; ap.hidden = S.winner !== null; } const xb = $('#exitBtn'); if (xb) xb.hidden = false; }

  const rb = $('#reviewBtn'); if (rb) rb.hidden = !(S.winner !== null && cpuMode() && trace.length > 1);
  const hb = $('#homeBtn'); if (hb) hb.hidden = !(HOME_ON && S.winner !== null && OPTS.menuFirst && !netMode()); // t26：オンラインは窓の中の「🏠 ホームへ」（対戦を抜けてから開く）を使う。決着のあと：ホームへ戻れる（決着のあとに固まった時の逃げ道にも）
  if (S.winner !== null) {
    actor.textContent = resultText(S.winner, cpuMode() || netMode(), ME());
    hint.textContent = WHO(S.winReason);
    // オンライン対戦：「新しいデュエル」ではなく、同じ相手との「もう一度」（申し込み中なら押せない）
    if (netMode()) { const asked = !!(net.link && net.link.rematchRequested); setGo(asked ? '申し込みました' : net.oppAsked ? '受ける（もう一度）' : 'もう一度（同じ相手と）', asked ? '相手が受けると始まります' : net.oppAsked ? `${net.oppName}さんの申し込みを受ける` : 'もう一度を申し込む', null, { net: 'ask', disabled: asked || net.stopped }); return; }
    setGo('新しいデュエル', '準備画面を開く', null, { again: true });
    return;
  }
  if (isRemote(actorOf(S)) || oppWaiting()) {
    actor.textContent = netMode() ? `${NAME(OPP())}が${S.pending ? '選んでいます' : '考え中'}` : 'CPUが考え中';
    actor.classList.add('thinking');
    hint.textContent = !isRemote(actorOf(S)) ? (oppWait.act ? (HN ? '' : `${PHASE_LABEL[S.phase]}`) : 'チェーン1に応答するか考え中') : S.window.kind === 'priority' && S.chain.length ? `チェーン${S.chain.length}に応答するか考え中` : S.pending ? '何を選ぶか考え中' : (HN ? "" : `${PHASE_LABEL[S.phase]}`);
    setGo(netMode() ? `${NAME(OPP())}の番` : 'CPUの番', '考え中…', null, { disabled: true });
    return;
  }
  if (S.pending) {
    actor.textContent = cpuMode() ? 'あなたの選択' : `${NAME(S.pending.request.player)}の選択`;
    hint.textContent = S.pending.request.prompt;
    dock.classList.toggle('pc-pend', !narrow()); // 残り表100：PCは右の欄に同じ案内が出ている。卓の下（手札に隠れる所）には出さない
    if (narrow() && peek) setGo('選択に戻る', '選ぶ画面を開く', null, { reopen: true });
    else setGo('選択中', '出ている欄から選ぶ', null, { disabled: true });
    return;
  }
  const g = goAction(legal);
  if (S.window.kind === 'priority') {
    actor.textContent = respondPrompt();
    // 発動できるカードは左に並べる（効果が複数あるカードは効果名も出す）
    const acts = activatableList(S, actorOf(S));
    const multi = uid => acts.filter(x => x.uid === uid).length > 1;
    hint.textContent = acts.length ? (HN && BO ? '真ん中の CHAIN? でチェーンする、右の SKIP でしない、左の BACK でひとつ前に戻る（CHAIN? で発動。発動できる札が2枚以上なら、名前を選ぶ）' : '発動するなら、発動するカードのボタンを押す。しないなら「発動しない」を押す') : '';
    const back = askPeek && askInfo() ? '<button class="btn" data-askback="1">確認に戻る</button>' : '';
    btns.innerHTML = back + (HN && BO ? [] : acts.slice(0, 3)).map(x => { // 試作版の丸ボタン（CHAIN）では、画面下の大きな「〜を発動」ボタンを出さない（先輩 12-21）：発動は CHAIN の正円→YES→光る札を押す
      const eff = (SCRIPTS[S.cards[x.uid].code]?.effects || []).find(e => e.id === x.effect);
      const label = HN && S.chain.length ? `チェーンする（「${defOf(S, x.uid).name}」${multi(x.uid) && eff ? `の${eff.label}` : ''}）` : `「${defOf(S, x.uid).name}」${multi(x.uid) && eff ? `の${eff.label}` : ''}を発動`;
      // 発動するボタンは、カードの種類の色で目立たせる（罠：赤紫、魔法：緑、モンスター効果：橙）
      const k = defOf(S, x.uid).kind;
      return b(esc(label), { type: 'activate', card: x.uid, effect: x.effect }, `act-card ${k === 'trap' ? 'k-trap' : k === 'spell' ? 'k-spell' : 'k-mon'}`);
    }).join('');
    setGo(g.label, g.sub, g.a);
    return;
  }
  // 自分のターンで自由に行動できる：右下は「先に進む」、左はそれ以外の移り先
  const me = S.turnPlayer;
  dock.classList.add('free');
  if (eb) eb.hidden = !legal.some(x => x.type === 'endTurn' || (x.type === 'nextPhase' && x.to === 'end'));
  actor.innerHTML = HN ? '' : `<span class="who">${esc(cpuMode() ? 'あなた' : NAME(me))}の</span>${esc(PHASE_LABEL[S.phase])}`;   // 試作版：フェイズ名は中央の板が見せる（ここには出さない）
  // // 狭い画面（360以下）では「あなたの」を出さない（欠けて読めないので）
  hint.textContent = S.turn === 1 && S.phase === 'main1' ? '先攻1ターン目はバトルフェイズに入れません' : S.phase === 'battle' ? '攻撃するモンスターを押す' : 'カードを押すと、できる操作が出ます';
  const others = [];
  if (S.phase === 'main1') { others.push({ l: 'バトルへ', a: { type: 'nextPhase', to: 'battle' } }, { l: 'エンドへ', a: { type: 'nextPhase', to: 'end' } }); }
  if (S.phase === 'battle') others.push({ l: 'エンドへ', a: { type: 'nextPhase', to: 'end' } });
  btns.innerHTML = others.filter(x => has(x.a) && (!g || JSON.stringify(x.a) !== JSON.stringify(g.a))).map(x => b(x.l, x.a)).join('');
  if (g) setGo(g.label, g.sub, g.a); else setGo('—', '', null, { disabled: true });
  hnBarSync();
}

/* ---------- チェーンの確認：聞く場面を減らす ---------- */
const chainMode = () => ($('#chainMode') && $('#chainMode').value) || 'auto';
let stopNext = false;   // 「✋ 次で止める」
/** 今の応答の機会を、聞かずにパスしてよいか */
/** 相手の番の優先権の窓（召喚・発動・攻撃宣言ではなく、フェイズの切りかわり）で、いま発動できる札があれば聞く（先輩 12-22：咆哮が攻撃宣言の時にしか出ない）。CPU対戦だけ（オンラインは、聞く・聞かないで伏せ札の有無が相手に分かるので、今のまま） */
function phaseAsk() {
  if (!S || S.winner !== null || !cpuMode() || !humanActing() || S.pending || S.window.kind !== 'priority' || S.chain.length) return false;
  const me = actorOf(S); if (S.turnPlayer === me) return false;
  return activatableList(S, me).length > 0;
}
const chainWait = () => ($('#chainWait') && $('#chainWait').value) || 'timed';
const phaseOnly = () => chainMode() === 'auto' && !stopNext && autoPassBase() && phaseAsk();
let phaseS = null, phaseSeq = 0, phaseT = null, phaseHoldS = null; // phaseHoldS：YES を押した時の局面。同じ局面の間は流さない（COLO 12-22：YES のあとも線が流れた）
const phaseTimed = () => phaseOnly() && chainWait() === 'timed' && !ovYes && phaseHoldS !== S && sheet !== 'detail';
/** フェイズの確認：2.5秒だけ待って、何も押されなければ流す（「無限に待つ」を選んだ時は流さない） */
function phaseArm() {
  if (!phaseOnly()) { phaseS = null; clearTimeout(phaseT); return false; }
  if (phaseS !== S) { phaseS = S; phaseSeq++; clearTimeout(phaseT); const st = S; phaseT = setTimeout(() => { if (S !== st || !phaseOnly() || chainWait() !== 'timed') return; if (ovYes || phaseHoldS === st || sheet === 'detail' || fan) { phaseT = setTimeout(() => { if (S === st) phaseArm2(st); }, 400); return; } phaseArm2(st); }, 2500); }
  return true;
}
let phaseFx = false;
function phaseArm2(st) {
  if (S !== st || !phaseOnly()) return;
  if (fxN > 0) { phaseFx = true; phaseT = setTimeout(() => phaseArm2(st), 200); return; } // 演出の最中は数えない（COLO 12-22：バトルの始めの演出の間に2.5秒が過ぎて流れた）
  if (phaseFx) { phaseFx = false; phaseSeq++; hnBarSync(); phaseT = setTimeout(() => phaseArm2(st), 2500); return; } // 演出が終わったら、線を引き直して2.5秒数え直す
  if (ovYes || phaseHoldS === st || sheet === 'detail' || fan) { phaseT = setTimeout(() => phaseArm2(st), 400); return; }
  if (!cpuMode() || netMode()) return; // CPU対戦だけ
  sayBeforePass(); try { commit(applyAction(S, { type: 'pass' })); } catch (e) { console.error(e); return; }
  render();
}
function shouldAutoPass() { return autoPassBase() && !phaseOnly(); }
function autoPassBase() {
  if (!S || S.winner !== null || !humanActing() || S.pending || S.window.kind !== 'priority') return false;
  const mode = chainMode();
  if (mode === 'always' || stopNext) return false;
  if (mode === 'never') return true;
  // おまかせ：相手が動いた時だけ聞く（相手の発動・召喚・特殊召喚・攻撃宣言）
  const me = actorOf(S), w = S.window;
  const top = S.chain[S.chain.length - 1];
  if (top) return top.player === me;
  // 自分がダメージを受けた・自分のカードが破壊された直後で、発動できるカードがある時も聞く（ダメージ・ゲート、復活の墓穴など）
  const hit = S.lastEvents.some(e => (e.type === 'damage' && e.player === me) || (e.type === 'destroyed' && S.cards[e.uid] && S.cards[e.uid].owner === me));
  if (hit && activatableList(S, me).length) return false;
  if (w.mode === 'summoning' && w.cont.type === 'summon') return w.cont.player === me;
  if (S.battle && S.battle.step === 'declared' && w.cont.type === 'battle' && w.cont.step === 'declared') return S.cards[S.battle.attacker].controller === me;
  const ev = S.lastEvents.find(e => e.type === 'summoned' || e.type === 'attackDeclared');
  if (ev) return ev.player === me;
  return true;
}
let offerT;
function scheduleOffer() {
  clearTimeout(offerT);
  const due = () => S && S.winner === null && cpuMode() && !S.pending && S.turnPlayer === 0 && S.window.kind === 'open' && S.window.respondDue
    && S.lastEvents.some(e => e.type === 'summoned' && e.player === 0) && fxN === 0 && !fxSoon();
  if (!due()) return;
  offerT = setTimeout(() => {
    if (!due()) return;
    try { commit(applyAction(S, { type: 'offer' })); } catch (e) { console.warn(e); return; }
    render();
  }, 500);
}
let autoT;
function scheduleAutoPass() {
  clearTimeout(autoT);
  if (!S || S.winner !== null) return;
  if (noticeReady()) return; // 相手の発動を読み終わるまで待つ（［確認した］の後で呼び直される）
  if (phaseArm()) { if (humanActing() && !S.pending && S.window.kind === 'priority') return; }
  if (!shouldAutoPass()) {
    // 「次で止める」で止まったら、ボタンは元に戻す
    if (stopNext && humanActing() && !S.pending && S.window.kind === 'priority') { stopNext = false; $('#stopBtn').setAttribute('aria-pressed', 'false'); $('#stopBtn').textContent = '自動パスを止める'; }
    return;
  }
  autoT = setTimeout(() => {
    if (!shouldAutoPass()) return;
    // オンライン：自動のパスも、通信の部品を通して相手に届ける（画面の盤面だけに入れると、相手はこちらのパスを待ったまま止まる。MEMEの見つけた穴）
    if (netMode()) { if (net.link && net.link.send({ type: 'pass' })) { netPaceDrop(), commit(net.link.state); render(); } return; }
    sayBeforePass(); try { commit(applyAction(S, { type: 'pass' })); } catch (e) { console.error(e); return; }
    render();
  }, 60);
}

/* ---------- チェーン ---------- */
function renderChain() {
  const el = $('#chain');
  // 自分の札1枚だけを相手が見ている間は出さない（返せる札が無い時は出ない窓なので、出し分けると手の内が分かる）
  const waitOnMine = S.chain.length === 1 && (cpuMode() || netMode()) && !isRemote(S.chain[0].player) && (oppWaiting() || isRemote(actorOf(S)));
  if (!S.chain.length || waitOnMine) { el.hidden = true; return; }
  el.hidden = false;
  if (HN && BO) { // 下のホログラムのボタンの上に、同じホログラムの帯で（先輩 12-19：上の枠・卓へのかぶせをやめ、番号・発動者・カード名・対象・効果の文を1つに）
    const top = S.chain[S.chain.length - 1], d = defOf(S, top.uid), key = S.chain.length + '|' + top.uid;
    if (el.dataset.k !== key) { el.dataset.k = key; el.classList.remove('open'); }
    { const mineTg = S.chain.some(l => l.targets.some(t => { const c = S.cards[t]; return c && c.controller === ME() && ['mzone', 'emz', 'szone', 'fzone'].includes(c.zone); })); el.classList.toggle('ch-top', mineTg); } // 153番：対象が自分の場の札なら、帯を画面の上へ（自分の列に重ねない）
    const rows = S.chain.map((l, i) => `<div class="ch-row${l.player === 1 && cpuMode() ? ' opp' : ''}"><span class="ch-n">チェーン${i + 1}</span><b>${esc(NAME(l.player))}：「${esc(defOf(S, l.uid).name)}」${l.negated ? '（無効）' : ''}</b>${l.targets.length ? `<span class="ch-tg">対象：${l.targets.map(t => esc(S.cards[t].faceUp || S.cards[t].zone === 'gy' ? defOf(S, t).name : '裏側のカード')).join('、')}</span>` : ''}</div>`).reverse().join('');
    el.classList.add('ch-holo');
    { const dr = $('.droot'); if (dr && el.parentNode !== dr) dr.appendChild(el); } // 3Dの卓の外へ（卓の上にあると、卓が先に押されて、帯のボタンが押せない）
    el.innerHTML = `<div class="ch-in" data-chelt>${rows}<div class="ch-tx">${esc(d.text || '')}</div></div>`; // 153番：効果の文は最初から全部（［全文］はやめた）
    return;
  }
  el.innerHTML = `<h3>発動したカード（チェーン。上から順に効果が出る）</h3><ol>${S.chain.map((l, i) => `<li class="${l.player === 1 && cpuMode() ? 'opp' : ''}"><b>${i + 1}</b>${NAME(l.player)}：${esc(defOf(S, l.uid).name)}${l.negated ? '（無効）' : ''}${l.targets.length ? `<span class="tg">対象：${l.targets.map(t => esc(S.cards[t].faceUp || S.cards[t].zone === 'gy' ? defOf(S, t).name : '裏側のカード')).join('、')}</span>` : ''}</li>`).reverse().join('')}</ol>`;
}

/* ---------- カード詳細と操作 ---------- */
/* ---------- オンライン対戦（人どうし）：MOMOの下書き（docs/momo-notebook.md）どおり。電卓のリンク対戦と同じ並び・言葉 ----------
 * スイッチ ONLINE：仕上がるまでは切ったまま（URL に ?online-test を付けた時だけ「👥 人と対戦」が出る）
 * 部屋：サイトから OPTS.room（電卓と同じ room()）・OPTS.uid・OPTS.userName をもらえばサイトの部屋、無ければ同じPCのタブどうし（試す用） */
const ONLINE = true; // 12-04 先輩：オンライン対戦の入口を本番でも開く（?online-test なしでも出す）
const NET_AWAY_SHOW = 45000; // 相手の知らせがこれだけ来なかったら「つながりが切れたかも」を出す（3分で終わりは通信の部品が決める）
let netUi = null; // 相手を探している間：{ step, key, myKey, deck, mode, host, room, link, status, peerName }
/** 版の印：「duel-ui.js の版の文字」-「指紋」（scripts/build.mjs が書きこむ。同じ印を net/duel-link.js の BUILD_FP にも書きこむ） */
const DUEL_BUILD = '20270101-2229-3cd37a29b9';
/** 対戦の版（12-11）：ルールと通信のファイルだけの印（scripts/build.mjs が書きこむ）。演出・音・見た目だけの更新では変わらない。net/duel-link.js の BUILD_FP も同じ印 */
const NET_BUILD = 'net-70cd04755f';
const BUILT = !DUEL_BUILD.startsWith('__');
/** オンライン対戦の版：版の印（作っていない時は画面の版の文字）。印がちがう相手とは「版ちがい」で始めない */
const netVer = () => (BUILT ? NET_BUILD : (($('.ver') && $('.ver').textContent) || '').replace(/^版：/, '').trim() || 'dev');
/** 自分のページの中の食いちがい：app.js・通信の部品・画面の版の文字のどれかが古いまま（ブラウザが古いファイルを覚えている） */
const selfStale = () => {
  if (!BUILT) return false;
  const v = (($('.ver') && $('.ver').textContent) || '').replace(/^版：/, '').trim();
  return BUILD_FP !== NET_BUILD || (!!v && !DUEL_BUILD.startsWith(v + '-'));
};
const STALE_MSG = 'このページの中に、古いファイルが残っています。ページを読み直してください（新しい版が出た直後は、古い画面を覚えていることがあります）。';
function netUid() {
  if (OPTS.uid) return OPTS.uid;
  try { let u = sessionStorage.getItem('gx-net-uid'); if (!u) { u = 't' + Math.random().toString(36).slice(2, 10); sessionStorage.setItem('gx-net-uid', u); } return u; } catch { return 't' + Math.random().toString(36).slice(2, 10); }
}
const netMyName = () => OPTS.userName || 'ゲスト'; // サイトではログインの名前。試す時（同じPCのタブ）は「ゲスト」
const netJoin = key => (OPTS.room ? joinSiteRoom(OPTS.room, key) : Promise.resolve(tabRoom('ygo-duel-' + key, netUid())));
/* 待合室：待っている親が「名前・キー番号・公式／練習」を書く所（電卓の「📡 いま待っている人」と同じ考え方）。3分より古い書きこみは出さない */
const NET_LOBBY = 'ygo-duel-lobby';
let lobby = null; // { room, off, peers: [{ uid, name, key, mode }], beat }
async function lobbyOpen() {
  if (lobby) return;
  lobby = { room: null, off: null, peers: [], beat: null };
  const me = lobby;
  try { me.room = OPTS.room ? await OPTS.room.join(NET_LOBBY) : tabRoom(NET_LOBBY, netUid()); } catch (e) { console.warn('待合室に入れませんでした', e); return; }
  if (lobby !== me) { try { me.room.leave(); } catch { /* */ } return; }
  me.off = me.room.onPeers(({ peers }) => {
    // 生きているか：書きかわったのを受け取った時刻（自分の時計）で見る。相手の時計は2台でずれていることがあるので、
    // 初めて見た時だけ「相手の時刻が今から3分以内（前後とも）」なら今いるとみなし、そうでなければ次に書きかわる（1分ごと）のを待つ
    const now = Date.now(); me.seen = me.seen || {};
    for (const p of peers) {
      const s = me.seen[p.uid];
      if (!s) me.seen[p.uid] = { at: p.updatedAt, t: Math.abs(now - (p.updatedAt || 0)) < 180000 ? now : 0 };
      else if (s.at !== p.updatedAt) { s.at = p.updatedAt; s.t = now; }
    }
    me.peers = peers.filter(p => !p.isMe && p.presence && p.presence.wait && p.presence.v === netVer() && now - me.seen[p.uid].t < 150000).map(p => ({ uid: p.uid, name: p.presence.name || 'ゲスト', key: p.presence.key, mode: p.presence.mode }));
    if (netUi && netUi.step === 'key') renderNet();
  });
}
/** 親として待っている間は、待合室に「待っています」を書く（1分ごとに書き直す）。on=false で消す */
function lobbyWait(on) {
  if (!lobby || !lobby.room) return;
  clearInterval(lobby.beat); lobby.beat = null;
  const write = () => lobby && lobby.room && lobby.room.presence(on && netUi ? { wait: true, name: netMyName(), key: netUi.myKey, mode: netUi.mode, v: netVer() } : { wait: false });
  write(); if (on) lobby.beat = setInterval(write, 60000);
}
function lobbyClose() { if (!lobby) return; const l = lobby; lobby = null; clearInterval(l.beat); try { l.off && l.off(); } catch { /* */ } try { l.room && l.room.presence({ wait: false }); l.room && l.room.leave(); } catch { /* */ } }
/* 読み直し・閉じて開き直した時に、対戦の続きに戻る（💜MIMIの見つけた穴：親が読み直すとキーが新しくなり、同じ部屋に親として戻れなかった。
   閉じて開き直すと、タブの番号 gx-net-uid も新しくなり、別の人として入っていた）。CODEの決定 02:06：
   - 対戦が始まったら「キー・親か子か・デッキ・遊び方・自分の番号（uid）」を、タブ（sessionStorage）とブラウザ（localStorage）に覚える（15秒ごとに時刻を新しく）
   - 読み直した時（同じタブ）：タブの覚えから、自動で同じキー・同じ側で入り直す
   - 閉じて開き直した時（新しいタブ）：ブラウザの覚えがあれば「📡 さっきの対戦に戻る」を出す。本人が押した時だけ、同じキー・同じ側・同じ番号で入り直す
   - 同じPCの2つのタブで試す時に親と子の覚えがぶつからないよう、親の分と子の分を分けて覚える。今も開いているタブの分は出さない（タブどうしで聞く）
   - 決着した時・止まった時・自分でやめた時・CPU戦を始めた時は、両方の覚えを消す。3分（相手が「いなくなった」と決める時間）より古い覚えは使わない */
const NET_RESUME = 'gx-net-resume', NET_RESUME_MS = 180000;
const netResumeKey = host => NET_RESUME + (host ? ':host' : ':guest');
function netRemember(u) {
  if (!u) return;
  const r = JSON.stringify({ myKey: u.myKey, key: u.key, host: !!u.host, deck: u.deck, mode: u.mode, uid: netUid(), at: Date.now(), giveUp: u.giveUp || null });
  try { sessionStorage.setItem(NET_RESUME, r); } catch { /* 覚えられない環境 */ }
  try { localStorage.setItem(netResumeKey(!!u.host), r); } catch { /* 覚えられない環境 */ }
}
function netForget() {
  try { sessionStorage.removeItem(NET_RESUME); } catch { /* */ }
  for (const h of [true, false]) try { localStorage.removeItem(netResumeKey(h)); } catch { /* */ }
}
const netResumeOk = r => !!r && /^\d{4}$/.test(String(r.host ? r.myKey : r.key)) && typeof r.uid === 'string' && Date.now() - (r.at || 0) < NET_RESUME_MS && (!OPTS.uid || r.uid === OPTS.uid);
/** 同じタブの読み直し：タブの覚え（自動で戻る）／無ければ null */
function netSavedTab() {
  let r = null;
  try { r = JSON.parse(sessionStorage.getItem(NET_RESUME) || 'null'); if (netResumeOk(r) && r.uid === netUid()) return r; } catch { /* */ }
  if (r && r.giveUp && r.uid === netUid()) { netRecordGiveUp(r); netForget(); return null; } // 降参を送ったまま3分すぎた：負けを書く（ブラウザの覚えも同じものなので消す）
  try { sessionStorage.removeItem(NET_RESUME); } catch { /* */ }
  return null;
}
/** 閉じて開き直した時の候補：ブラウザの覚え（親の分・子の分）。古いものは消す。新しい順 */
function netSavedBrowser() {
  const out = [];
  for (const h of [true, false]) {
    try { const r = JSON.parse(localStorage.getItem(netResumeKey(h)) || 'null'); if (netResumeOk(r)) out.push(r); else { if (r && r.giveUp && (!OPTS.uid || r.uid === OPTS.uid)) netRecordGiveUp(r); localStorage.removeItem(netResumeKey(h)); } } catch { /* */ }
  }
  return out.sort((x, y) => y.at - x.at);
}
/* 今も対戦しているタブ：ほかのタブから「対戦中の番号は？」と聞かれたら、自分の番号を返す（そのタブの分は「戻る」に出さない） */
let netAliveCh = null;
try { netAliveCh = new BroadcastChannel('gx-net-alive'); netAliveCh.onmessage = e => { if (e.data && e.data.ask && net && !net.stopped && S && S.winner === null) netAliveCh.postMessage({ uid: netUid() }); }; } catch { netAliveCh = null; }
function netAliveUids(ms = 400) {
  return new Promise(res => {
    if (!netAliveCh) { res(new Set()); return; }
    const got = new Set(), ch = new BroadcastChannel('gx-net-alive');
    ch.onmessage = e => { if (e.data && e.data.uid) got.add(e.data.uid); };
    ch.postMessage({ ask: true });
    setTimeout(() => { ch.close(); res(got); }, ms);
  });
}
/** 覚えた部屋に、同じキー・同じ側で入り直す。入り直している間は「対戦に戻っています…」と［やめてCPU戦へ］ */
function netResume(r) {
  if (setupOpen()) closeSetup();
  if ($('#menu') && !$('#menu').hidden) closeMenu();
  openNet();
  const u = netUi; u.myKey = String(r.myKey); u.key = String(r.key || ''); u.deck = DECKS[r.deck] ? r.deck : u.deck; u.mode = r.mode === 'practice' ? 'practice' : 'official'; u.resuming = true; u.resumeFrom = r; u.giveUp = r.giveUp || null;
  netConnect(!!r.host);
  // しばらく戻れなかった時：閉じこめないように、言葉を変える（ボタンはずっと出ている）
  setTimeout(() => { if (netUi === u && !netMode() && u.resuming) { u.resumeSlow = true; renderNet(); } }, 12000);
}
/** ページを開いた時：同じタブの読み直しなら自動で戻る（true）。閉じて開き直した時は、今も開いているタブの分を除いて「📡 さっきの対戦に戻る」を出す */
function netResumeOnOpen() {
  if (!ONLINE) return false;
  const r = netSavedTab();
  if (r) { netResume(r); return true; }
  const list = netSavedBrowser(); if (!list.length) return false;
  netAliveUids().then(alive => {
    const r2 = list.find(x => !alive.has(x.uid));
    if (!r2 || net || netUi) return; // 今も開いているタブの分だけ／もう別の対戦の準備をしている
    if (setupOpen()) closeSetup();
    if ($('#menu') && !$('#menu').hidden) closeMenu();
    openNet(); netUi.step = 'resumeAsk'; netUi.saved = r2; renderNet();
  });
  return false; // 招待リンクで開いた時は、そちらを先に（「戻る」は相手を待っていない時だけ出る）
}
function openNet() {
  const myKey = String(1000 + Math.floor(Math.random() * 9000));
  netUi = { step: 'key', myKey, key: '', deck: $('#deck0').value || Object.keys(DECKS)[0], mode: 'official', host: false, room: null, link: null, status: '', peerName: '' };
  renderNet(); $('#netDlg').hidden = false; lobbyOpen();
}
function closeNet() { if (netUi && netUi.inv) { try { netUi.inv.cancel(); } catch { /* */ } } if (netUi) clearTimeout(netUi.invT); if (netUi && netUi.link && !netMode()) { try { netUi.link.close(); } catch { /* もう閉じている */ } } lobbyClose(); netUi = null; $('#netDlg').hidden = true; }
function renderNet() {
  const u = netUi; if (!u) return;
  { const ki = $('[data-net-key]'); if (ki && u.step === 'key') u.key = ki.value.trim(); } // No.21：作り直しても、入れかけのキー番号を消さない
  const deckOpts = Object.values(DECKS).map(d => `<option value="${esc(d.code)}"${d.code === u.deck ? ' selected' : ''}>${esc(themeOf(d))}（${esc(ownerOf(d))}）</option>`).join('');
  let body = '';
  if (u.step === 'key') {
    body = `<label class="net-row">あなたのデッキ<select data-net="deck">${deckOpts}</select></label>`
      + `<div class="net-key"><small>あなたのキー</small><b>${u.myKey}</b><small>相手にこの番号を入れてもらうと、あなたが<strong>親</strong>（キーを作って待つ人。試合を設定します）になります</small></div>`
      + `<p class="net-q">どんな試合？</p><div class="net-modes"><button type="button" class="btn net-mode${u.mode === 'official' ? ' on' : ''}" aria-pressed="${u.mode === 'official'}" data-net="mode:official">🏆 公式試合<small>戦績・実績に残る</small></button><button type="button" class="btn net-mode${u.mode === 'practice' ? ' on' : ''}" aria-pressed="${u.mode === 'practice'}" data-net="mode:practice">📝 練習<small>記録しない</small></button></div>`
      + `<button type="button" class="btn primary net-wide" data-net="host">⏳ このキーで相手を待つ（親）</button><small class="net-hint">親＝キーを作って待つ人</small>`
      + `<p class="net-q">📡 いま待っている人（タップでつなぐ）</p>` + (lobby && lobby.peers.length ? `<div class="net-lobby">${lobby.peers.map(p => `<button type="button" class="net-lb" data-net="lb:${esc(p.key)}"><b>${esc(p.name)}</b><span>が待っています・${p.mode === 'practice' ? '📝練習' : '🏆公式'}</span><i>対戦する ▶</i></button>`).join('')}</div>` : '<p class="net-none">いま待っている人はいません</p>')
      + `<div class="net-joinbox"><p class="net-q">相手のキーを入れる（入れた人は<strong>子</strong>＝キーを入れて入る人）</p><div class="net-join"><input type="text" inputmode="numeric" maxlength="4" placeholder="0000" aria-label="相手のキー番号" data-net-key value="${esc(u.key)}"><button type="button" class="btn primary" data-net="join">つなぐ</button></div></div>`;
  } else if (u.step === 'choose' && u.choose) {
    // 先攻・後攻を決める人：2人の名前を交互に光らせ、止まった人が選ぶ（No.16）
    const c = u.choose, opp = esc(u.peerName || '相手');
    body = `<p class="net-q">${c.round > 1 ? 'もう一度：' : ''}先攻・後攻を決める人は…</p>`
      + `<div class="net-roul${c.done ? ' done' : ''}"><span class="nr${c.lit === 'me' ? ' on' : ''}">あなた</span><span class="nr${c.lit === 'opp' ? ' on' : ''}">${opp}</span></div>`
      + (!c.done ? '' : c.me
        ? (c.sent ? `<p class="net-st">⏳ ${c.sent === 'first' ? '先攻' : '後攻'}を選びました。始まります…</p>`
          : `<p class="net-q">あなたが選びます。どちらにしますか？</p><div class="net-modes"><button type="button" class="btn primary" data-net="pick:first">⚔️ 先攻<small>先に動く</small></button><button type="button" class="btn primary" data-net="pick:second">🛡️ 後攻<small>先にドローする</small></button></div>`)
        : `<p class="net-st">⏳ ${opp}さんが先攻・後攻を選んでいます…</p>`);
  } else if (u.step === 'inv') {
    // 👥 招待する：だれを招待しますか？（電卓と同じ言葉。招待した人が親）
    const ms = (OPTS.inviteApi && OPTS.inviteApi.members()) || [];
    body = `<p class="net-q">だれを招待しますか？</p><p class="net-none">招待した人が<strong>親</strong>（キーを作って待つ人）になります。相手がこのサイトを開いていると、画面に通知が出ます。</p>`
      + (ms.length ? `<div class="net-lobby">${ms.map(m => `<button type="button" class="net-lb" data-net="inv:${esc(m.uid)}"><b>${esc(m.name)}</b><span></span><i>招待する ▶</i></button>`).join('')}</div>` : '<p class="net-none">まだほかのメンバーがいません。</p>')
      + `<button type="button" class="btn ghost net-wide" data-net="invback">← 戻る</button>`;
  } else if (u.step === 'resumeAsk' && u.saved) {
    // 閉じて開き直した時（サイト）：対戦の続きがある
    body = `<p class="net-q">📡 さっきの対戦の続きがあります（キー ${esc(String(u.saved.host ? u.saved.myKey : u.saved.key))}・あなたは${u.saved.host ? '親（キーを作って待つ人）' : '子（キーを入れて入る人）'}）。戻りますか？</p>`
      + `<button type="button" class="btn primary net-wide" data-net="resumeGo">📡 さっきの対戦に戻る</button>`
      + `<button type="button" class="btn ghost net-wide" data-net="resumeQuit">やめてCPU戦へ</button>`;
  } else if (u.step === 'wait' && u.resuming && !u.stopped) {
    body = `<p class="net-st">⏳ ${u.resumeSlow ? '対戦に戻れていません。相手がもう抜けたかもしれません（3分たつと対戦は終わりになります）' : '対戦に戻っています…'}</p>`
      + `<button type="button" class="btn ghost net-wide" data-net="resumeQuit">やめてCPU戦へ</button>`;
  } else if (u.step === 'wait' && u.stopped) {
    // 始まる前に止まった（版ちがいなど）：もう押せないボタンは出さず、何をすればよいかだけ
    body = `<p class="net-err">${esc(u.err)}</p>` + (u.stopped === 'reload' ? '<button type="button" class="btn primary net-wide" data-net="reload">ページを読み直す</button>' : '');
  } else if (u.step === 'wait') {
    body = `<p class="net-st">⏳ ${u.host ? `相手を待っています（キー ${u.myKey}）` : esc(u.status || 'つないでいます…')}</p>`
      + (u.host && OPTS.inviteApi ? `<button type="button" class="btn net-wide" data-net="invopen">👥 招待する</button>` : '')
      + (u.host ? `<button type="button" class="btn net-wide" data-net="invlink">🔗 招待リンクを送る</button>${u.invSt ? `<p class="net-q">${esc(u.invSt)}</p>` : ''}` : '')
      // No.22：相手の名前が届く前は「相手」と呼ぶ（前は「親さん」と出ていた）
      + (!u.host && u.link && !u.ready ? `<p class="net-q">${esc(u.peerName || '相手')}さんの部屋につながりました。準備ができたら押してください。</p><button type="button" class="btn primary net-wide" data-net="ready">準備OK</button>` : '')
      + (!u.host && u.ready ? `<p class="net-q">⏳ ${esc(u.peerName || '相手')}さんが始めるのを待っています…</p>` : '');
  }
  if (u.err && !(u.step === 'wait' && u.stopped)) body += `<p class="net-err">${esc(u.err)}</p>`;
  // 対戦に戻っている間・「戻りますか？」の窓：見出しを変え、上の「やめる」は出さない（やめる道は［やめてCPU戦へ］の1つ。CODE 02:19・02:31）
  const back = u.step === 'wait' && u.resuming && !u.stopped ? '📡 対戦に戻っています' : u.step === 'resumeAsk' && u.saved ? '📡 さっきの対戦の続き' : '';
  const html = `<div class="box-head"><h3>${back || '👥 人と対戦の準備'}</h3>${back ? '' : '<button type="button" class="btn small ghost" data-net="close">やめる</button>'}</div>${body}`;
  // No.21：待合室の知らせ（1分ごと）などで中身が同じまま作り直すと、押している途中のボタンが入れかわって押しが消える。
  // 書きこむ中身の全部が前と同じ時は書きかえない（一部だけ比べると、戻っている間などの小さな文言の変化が残らないので、全部で比べる。MEME 16:43）
  const box = $('#netBox');
  if (box.innerHTML !== '' && box.dataset.netHtml === html) return;
  box.dataset.netHtml = html; box.innerHTML = html;
}
async function netConnect(host) {
  const u = netUi; if (!u) return;
  const key = host ? u.myKey : u.key;
  if (!/^\d{4}$/.test(key)) { u.err = 'キー番号は4桁の数字です'; renderNet(); return; }
  if (selfStale()) { u.err = STALE_MSG; u.stopped = 'reload'; u.step = 'wait'; renderNet(); return; } // 片方だけ古い時は、つながずに読み直してもらう
  u.err = ''; u.stopped = ''; u.host = host; u.step = 'wait'; u.status = 'つないでいます…'; renderNet();
  lobbyWait(host && !u.resuming); // 親は待合室に「待っています」を書く（子は何も書かない。続きに戻る時も書かない）
  try { u.room = await netJoin(key); } catch (e) { u.err = '部屋に入れませんでした：' + (e && e.message || e); u.step = 'key'; renderNet(); return; }
  if (netUi !== u) { try { u.room.leave(); } catch { /* もう閉じている */ } return; }
  u.lastSeen = Date.now();
  u.peerOff = u.room.onPeers(({ peers }) => { const o = peers.find(p => !p.isMe); if (o) { /* 相手の欄が書きかわったのを受け取った時刻（自分の時計）で数える。相手の機械の時計（updatedAt）は2台でずれていることがあるので、比べない */ if (o.updatedAt !== u.peerAt) { u.peerAt = o.updatedAt; u.lastSeen = Date.now(); } if (o.presence && o.presence.name) { u.peerName = o.presence.name; if (net) net.oppName = o.presence.name; } if (o.presence && o.presence.deck && u.peerDeck !== o.presence.deck) { u.peerDeck = o.presence.deck; warmDeckFaces(u.peerDeck); } } if (netUi === u && !netMode()) renderNet(); });
  u.link = new DuelLink({ room: u.room, uid: netUid(), host, version: netVer(), name: netMyName(), deck: u.deck, mode: u.mode, ready: host, chooseFirst: true, on: e => netEvent(u, e) });
  u.status = host ? '' : 'つながりました'; renderNet();
  warmDeckFaces(u.deck, u.peerDeck); // 始める時に札の絵をその場で作らないよう、待つ間に先に作る（残り表23）
}
/** 招待リンク：開いた人が子になって、すぐつながる（電卓の招待リンクと同じ送り方。電卓の ?duel= とぶつからないよう ?vs=キー） */
/** 👥 招待する：電卓の招待と同じ通知を送る（3分で返事がなければ知らせる）。送るのはサイトの inviteApi */
async function netInvite(uid) {
  const u = netUi; if (!u || !OPTS.inviteApi) return;
  const m = (OPTS.inviteApi.members() || []).find(x => x.uid === uid), name = m ? m.name : 'メンバー';
  if (u.inv) { try { u.inv.cancel(); } catch { /* */ } u.inv = null; }
  u.step = 'wait'; u.invSt = '📨 送っています…'; renderNet();
  try {
    u.inv = await OPTS.inviteApi.send(uid, u.myKey, () => { if (netUi === u && !netMode()) { u.invSt = `😢 ${name}さんは、いまは対戦できないようです。`; renderNet(); } });
    u.invSt = `📨 ${name}さんを招待しました。相手の画面に通知が出ます（サイトを開いていないと届きません。そのときは「🔗 招待リンクを送る」が便利です）。`; renderNet();
    clearTimeout(u.invT); u.invT = setTimeout(() => { if (netUi === u && !netMode()) { u.invSt = '⌛ 返事がありませんでした。もう一度招待するか、招待リンクを送ってください。'; renderNet(); } }, 180000);
  } catch (e) { u.invSt = '招待を送れませんでした。'; renderNet(); }
}
async function netInviteLink() {
  const u = netUi; if (!u) return;
  const base = OPTS.inviteUrl ? OPTS.inviteUrl(u.myKey) : location.origin + location.pathname + '?vs=' + u.myKey + (ONLINE ? '&online-test' : '');
  const txt = `あのころ遊戯王のデュエル卓で対戦しよう！このリンクを開くと、すぐにつながります（キー ${u.myKey}）`;
  try { if (navigator.share) { await navigator.share({ title: 'デュエル卓の招待', text: txt, url: base }); u.invSt = '📨 招待リンクを送りました。相手が開くと自動でつながります。'; renderNet(); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(txt + '\n' + base); u.invSt = '📋 招待リンクをコピーしました。LINEなどに貼り付けて送ってください。'; } catch { u.invSt = 'このリンクを送ってください：' + base; }
  renderNet();
}
/** 先攻・後攻を決める人のルーレット（約2秒）。止まったら、決める人には［先攻］［後攻］ */
function netChooser(u, e) {
  clearTimeout(u.chooseT);
  const me = e.me != null ? !!e.me : e.chooser === mySeatOf(u);
  u.choose = { me, lit: 'me', done: false, sent: null, round: e.round || 1 };
  u.step = 'choose'; $('#netDlg').hidden = false; netNote('');
  if (setupOpen()) { $('#setup').hidden = true; SU = null; } // t26：再戦の先攻・後攻を選ぶ時に、準備画面（ホーム画面）が開いていたら閉じる
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gaps = reduce ? [] : [90, 90, 100, 110, 120, 140, 160, 190, 230, 280, 340];
  let k = 0; const c = u.choose;
  const step = () => {
    if (netUi !== u || u.choose !== c) return;
    if (k < gaps.length) { c.lit = c.lit === 'me' ? 'opp' : 'me'; renderNet(); u.chooseT = setTimeout(step, gaps[k++]); return; }
    c.lit = me ? 'me' : 'opp'; c.done = true; renderNet();
    play([me ? 'aceLand' : 'summon']);
  };
  step();
}
/** 自分の席（始まる前は、親が席0・子が席1） */
const mySeatOf = u => (u.host ? 0 : 1);
function netEvent(u, e) {
  if (e.type === 'chooser') { netChooser(u, e); return; }
  if (e.type === 'start') {
    clearTimeout(u.chooseT); u.resuming = false; u.resumeSlow = false;
    lobbyClose(); // 始まったら、待合室からは消える
    if (setupOpen()) { $('#setup').hidden = true; SU = null; } // t26：始まった時（再戦も）に、準備画面（ホーム画面）が開いていたら閉じる
    netRemember(u); // 読み直した時に、同じ部屋・同じ側で戻れるように覚える
    if (u.inv) { try { u.inv.cancel(); } catch { /* */ } u.inv = null; } clearTimeout(u.invT);
    mySeat = e.seat; net = { link: u.link, oppName: u.peerName || '相手', mode: e.mode, ui: u };
    $('#mode').value = 'hot'; $('.droot').classList.add('net-on');
    netPaceDrop(); S = e.state; // 157番：前の対戦・読み直す前の待ち並びを捨てる。通信の部品が作った盤面には書きこまない（マスを聞く相手 askZone は、部品が2台とも [0, 1] で作る。2台で必ず同じに）
    if (JSON.stringify(S.askZone) !== JSON.stringify([0, 1])) console.warn('オンラインの盤面の askZone が [0, 1] ではありません', S.askZone);
    history = []; selected = null; pick = []; sheet = null; peek = false; lastLp = [S.players[0].lp, S.players[1].lp]; glowDone.clear(); costShown.clear(); askNotes = []; heldAnims = []; dimDrop(); earlySig.clear(); trace = []; thinking = null; oppWait = null; aceSeen = new Set(); undoUsed = false; resultSent = false;
    netNote('');
    // 始める時の止まり（残り表23 12-24）：卓を全部描き直す仕事と、3Dの面（卓・手札・ボタン）が新しい盤面を初めて描く仕事が同じコマに重なって0.3〜0.5秒止まっていた。
    // 卓の描き直しは、次のコマの3Dの面の後（rAF の中）でする。部屋の窓（不透明の幕）はその間も出したままにして（中身もそのまま）、3Dの面が新しい盤面を描き終えた数コマ後に閉じる。窓が閉じた時には、卓・手札・ボタンがそろっている
    { const st0 = S, ch = u.choose, dlg = $('#netDlg'); let k = 0;
      const shut = () => { if (u.choose === ch) u.choose = null; dlg.hidden = true; after(); };
      const wait = () => { if (!net || net.ui !== u) return; if (++k >= 8) shut(); else requestAnimationFrame(wait); }; // 待つ間にやめた時は、窓に触らない
      requestAnimationFrame(() => { if (S === st0) render(); requestAnimationFrame(wait); }); }
    function after() {
    // 読み直して同じ部屋に入り直した時（resumed）：開始の帯は出さず、「つなぎ直しました」を少し出す（MEMEの知らせの形）
    if (e.resumed && u.link && u.link.giveUpPending) netNote('<b>🏳 降参しています…</b><span>相手の画面に届くと決着します</span><button type="button" class="btn small ghost" data-net="quit">やめてCPU戦へ</button>'); // 降参を送ったあとに読み直した
    else if (e.resumed) { netNote('<b>📡 つなぎ直しました。続きから再開します</b>'); const nt = net; setTimeout(() => { if (net === nt && $('#netNote') && /つなぎ直しました/.test($('#netNote').textContent)) netNote(''); }, 3000); }
    else if (!HN) banner(S.turnPlayer === ME() ? 'あなたの先攻' : `${NAME(OPP())}の先攻`, S.turnPlayer === ME() ? 'me' : 'opp', 1100);
    }
  } else if (e.type === 'remote') { if (net) { u.lastSeen = Date.now(); netPaceQ.push({ st: e.state, n: net }); netPace(); } }
  else if (e.type === 'end') { netForget(); if (net) netEndNote(e.winner); }
  else if (e.type === 'rematchAsked') { if (net) net.oppAsked = true; if (net && S && S.winner !== null) renderDock(); if (net && S && S.winner !== null) netNote(`<b>${esc(net.oppName)}さんが、もう一度を申し込んでいます</b><button type="button" class="btn small primary" data-net="ask">受ける</button><button type="button" class="btn small ghost" data-net="quit">やめる</button>`); }
  // 先攻・後攻を3分選ばなかった時（MEMEの reason: 'nochoose'）：決める人だった側と相手の側で言葉を分ける
  else if (e.type === 'away' && e.reason === 'nochoose') netStop(u.choose && u.choose.me ? '先攻・後攻を3分以内に選ばなかったので、この対戦は始まりませんでした。' : `${u.peerName || '相手'}さんが先攻・後攻を選ばなかったので、この対戦は始まりませんでした。`);
  else if (e.type === 'away') netStop('相手がいなくなったので、この対戦は終わりです。戦績には残りません。');
  else if (e.type === 'version') netStop('相手と版がちがいます。2人ともページを読み直してください（新しい版が出た直後は、古い画面を覚えていることがあります）。', true);
  else if (e.type === 'desync') { console.warn('オンライン対戦のずれ', e.detail); netStop('2人の画面がずれてしまいました。この対戦は終わりです（戦績には残りません）。'); }
}
/** 上の知らせの帯（つながりが切れたかも／終わりの知らせ） */
function netNote(html) { const el = $('#netNote'); if (!el) return; el.innerHTML = html; el.hidden = !html; }
/** サイトの戦績（人どうし📊）に渡す中身：勝ち負け・自分と相手の名前とデッキ・LP・ターン・先攻か（公式試合で、サイトの時だけ。ほかは null） */
function netResultOf(winner) {
  if (!net || net.mode === 'practice' || !OPTS.onNetResult || !S) return null;
  const md = DECKS[net.ui && net.ui.deck], od = DECKS[net.ui && net.ui.peerDeck];
  return { winner, me: ME(), result: winner === 'draw' ? 'draw' : winner === ME() ? 'win' : 'lose', oppName: net.oppName, mode: net.mode, myTheme: md ? themeOf(md) : null, oppTheme: od ? themeOf(od) : null, myLp: S.players[ME()].lp, oppLp: S.players[OPP()].lp, turn: S.turn, first: S.firstPlayer === ME() };
}
function netRecord(res) { if (res && OPTS.onNetResult) try { OPTS.onNetResult(res); } catch (err) { console.error(err); } }
/** 降参を送ったまま、決着を受け取らずに抜けた時（読み直して［やめてCPU戦へ］・3分たった・降参の待ちで［やめてCPU戦へ］）：覚えておいた負けを戦績に書く（💜MIMIの見つけた穴：わざと負けを残さずに抜けられた） */
function netRecordGiveUp(r) { if (r && r.giveUp) netRecord(r.giveUp); }
function netEndNote(winner) {
  netPaceFlush(); // 決着の知らせは、まだ写していない相手の行動を写してから（12-24 ルール係）
  // t21：サイトのお試し版（OPTS.netTrial）は戦績に書かない作り（サイトの addNet）。書かない時に「記録しました」と出さない
  const rec = net && net.mode === 'practice' ? '📝 練習なので記録しません' : OPTS.netTrial ? '📝 試作版なので戦績には記録しません' : OPTS.onNetResult ?'🏆 公式試合として戦績に記録しました' : '（この画面では戦績に記録しません）';
  netRecord(netResultOf(winner));
  if (net && net.ui) net.ui.giveUp = null;
  netNote(`<b>${winner === 'draw' ? '引き分け' : winner === ME() ? 'あなたの勝ち！' : 'あなたの負け…'}</b><span>${rec}</span>`
    + '<button type="button" class="btn small primary" data-net="ask">もう一度（同じ相手と）を申し込む</button>'
    + '<button type="button" class="btn small ghost" data-net="quit">やめる</button>'
    + (HOME_ON && OPTS.menuFirst ? '<button type="button" class="btn small ghost" data-net="home">🏠 ホームへ</button>' : ''));
}
function netStop(msg, reload) {
  netForget(); // 止まった対戦には戻らない
  netNote(`<b>${esc(msg)}</b>${reload ? '<button type="button" class="btn small primary" data-net="reload">読み直す</button>' : ''}<button type="button" class="btn small ghost" data-net="quit">準備に戻る</button>`);
  if (net) net.stopped = true; // 止まった印：1秒ごとの見回りが「つながりが切れました」で上書きしないように（MIMIの気づき）
  if (net && net.link) { try { net.link.close(); } catch { /* もう閉じている */ } }
  if (netUi && !net) {
    netUi.err = msg; netUi.stopped = reload ? 'reload' : 'stop';
    if (netUi.link) { try { netUi.link.close(); } catch { /* もう閉じている */ } }
    renderNet();
  }
}
function netQuit() {
  if (net && net.link && net.link.giveUpPending && net.ui) netRecordGiveUp(net.ui); // 降参を送ったまま、決着を待たずにやめた：負けを書く
  netForget(); // 自分でやめた
  const u = net ? net.ui : netUi;
  if (u) { try { u.peerOff && u.peerOff(); } catch { /* */ } try { u.link && u.link.close(); } catch { /* */ } }
  lobbyClose(); net = null; netUi = null; mySeat = 0; $('.droot').classList.remove('net-on'); netNote(''); $('#netDlg').hidden = true;
  $('#mode').value = 'cpu'; newDuel(true); if (OPTS.menuFirst) { placeholder = true; openSetup(); }
}
/** 相手の知らせが来ない時：上の帯に「つながりが切れたかも（あと m:ss で終わり）」 */
setInterval(() => {
  if (!net || net.stopped || !net.ui || !S || S.winner !== null) return;
  // 通信の部品と同じ数え方（相手の欄が変わったのを、この端末が受け取った時刻）。無ければ画面の側で覚えた時刻
  const seen = Math.max((net.link && net.link.lastSeenAt) || 0, net.ui.lastSeen || 0);
  const gone = Date.now() - (seen || Date.now());
  if (!net.savedAt || Date.now() - net.savedAt > 15000) { net.savedAt = Date.now(); netRemember(net.ui); } // 続きの覚えの時刻を新しくする（3分より古い覚えは使わないので）
  netGuard157();
  if (net.link && net.link.themHidden) netNote('<b>📵 相手の画面が閉じています。もどるのを待っています</b>'); // 相手がスマホを閉じた（12-24 先輩「閉じてる間は止まる」：相手を待たせる形）
  else if ($('#netNote') && /画面が閉じて/.test($('#netNote').textContent) && gone <= NET_AWAY_SHOW) netNote('');
  if (net.link && net.link.themHidden) { /* 上で出した */ } else if (gone > NET_AWAY_SHOW) { const left = Math.max(0, 180000 - gone), m = Math.floor(left / 60000), sec = String(Math.floor(left / 1000) % 60).padStart(2, '0'); netNote(`<b>📡 つながりが切れました。もどるのを待っています（あと ${m}:${sec}）</b>`); }
  else if ($('#netNote') && /つながりが切れ/.test($('#netNote').textContent)) netNote('');
  { const t = $('#thinkSay:not([hidden]) .speech-text'), w = '相手の応答を待っています…'; // 相手から15秒届かない時は、上の帯の「考え中…」を待ちの文に（45秒の知らせの前。残り表66番）
    if (t && gone > 15000 && /考え中/.test(t.textContent)) t.textContent = w; else if (t && gone <= 15000 && t.textContent === w) t.textContent = `${NAME(OPP())}が考え中…`; }
}, 1000);
function netClick(t) {
  const b = t.closest('[data-net]'); if (!b) return false;
  const [k, v] = b.dataset.net.split(':');
  if (k === 'close') { if (netUi && (netUi.resuming || netUi.step === 'resumeAsk')) { netRecordGiveUp(netUi.saved || netUi.resumeFrom); netForget(); } closeNet(); if (OPTS.menuFirst && !netMode()) openSetup(); return true; }
  if (k === 'resumeGo') { const r = netUi && netUi.saved; if (r) { if (!OPTS.uid) try { sessionStorage.setItem('gx-net-uid', r.uid); } catch { /* */ } closeNet(); netResume(r); } return true; }
  if (k === 'resumeQuit') { netRecordGiveUp(netUi && (netUi.saved || netUi.resumeFrom)); netForget(); closeNet(); if (OPTS.menuFirst && !netMode()) openSetup(); return true; }
  if (k === 'mode') { netUi.mode = v; renderNet(); return true; }
  if (k === 'host') { netConnect(true); return true; }
  if (k === 'invlink') { netInviteLink(); return true; }
  if (k === 'home' && HOME_ON) { netQuit(); setTimeout(() => { placeholder = true; openSetup('home'); }, 0); return true; }
  if (k === 'pick' && netUi && netUi.choose && netUi.choose.me && !netUi.choose.sent && netUi.link && netUi.link.chooseFirst) { netUi.choose.sent = v; netUi.link.chooseFirst(v === 'first'); renderNet(); return true; }
  if (k === 'invopen') { netUi.step = 'inv'; renderNet(); return true; }
  if (k === 'invback') { netUi.step = 'wait'; renderNet(); return true; }
  if (k === 'inv') { netInvite(v); return true; }
  if (k === 'lb') { netUi.key = v; netConnect(false); return true; }
  if (k === 'join') { const i = $('[data-net-key]'); netUi.key = i ? i.value.trim() : ''; netConnect(false); return true; }
  if (k === 'ready') { netUi.ready = true; netUi.link && netUi.link.setReady(); renderNet(); return true; }
  // もう一度：親も子も、勝ち負けに関係なく申し込める。2人とも申し込むと始まる（相手の申し込みを［受ける］も同じ）
  if (k === 'ask') {
    const accept = !!(net && net.oppAsked); // 相手の申し込みを受けた側か（言葉を分ける：MIMIの通し）
    if (net && net.link && net.link.requestRematch() && S && S.winner !== null && (renderDock(), true)) netNote(accept ? '<b>⏳ 受けました</b><span>先攻・後攻を決める人を選んでいます…</span>' : '<b>⏳ もう一度を申し込みました</b><span>相手が受けると始まります</span><button type="button" class="btn small ghost" data-net="quit">やめる</button>');
    return true;
  }
  if (k === 'quit') { netQuit(); return true; }
  if (k === 'reload') { location.reload(); return true; }
  return false;
}

/* ---------- 辞書：カードの公式Q&A（記録のカード名・盤面のカード・説明の欄から開く小さい窓） ---------- */
const RUL_NAMES = nameIndex(RULINGS, CARD_POOL);
/** 説明の欄の「📖 公式Q&A（○件）」ボタン（Q&Aがあるカードだけ） */
function rulBtn(code) { const n = rulingsFor(RULINGS, code).length; return n ? `<button type="button" class="btn small ghost rul-btn" data-rul="${esc(code)}">📖 公式Q&amp;A（${n}件）</button>` : ''; }
function showRulings(code) {
  const list = rulingsFor(RULINGS, code); if (!list.length) return;
  $('#rulingBox').innerHTML = rulingsHtml(CARD_POOL[code]?.name || '', list);
  if (list.length === 1) { const d = $('#rulingBox details'); if (d) d.open = true; } // 1件だけなら、はじめから開いておく
  $('#rulingDlg').hidden = false;
}
/* ---------- 操作ガイド：はじめて開いた時に1回だけ。☰メニューからいつでも ---------- */
let guideAt = 0;
const guideEnv = () => ({ touch: matchMedia('(hover: none)').matches, land: landscape() });
function openGuide(i = 0) { guideAt = Math.max(0, Math.min(guidePages().length - 1, i)); $('#guideBox').innerHTML = guideHtml(guideAt, guideEnv()); $('#guideDlg').hidden = false; }
function closeGuide() { $('#guideDlg').hidden = true; if (!OPTS.demo && !OPTS.quick) try { localStorage.setItem(GUIDE_KEY, '1'); } catch { /* 覚えられない環境 */ } setTimeout(() => { if (S && !pausedUi()) scheduleCpu(); }, 0); }
/** この端末でまだ見ていなければ、ガイドを出す（DEMO・2人対戦の準備中などでは出さない） */
function maybeGuide() { if (OPTS.demo || OPTS.quick) return; let seen = false; try { seen = !!localStorage.getItem(GUIDE_KEY); } catch { seen = true; } if (!seen) openGuide(0); }
/** ほかのカードの効果で使えない時は、原因をカードの説明のすぐ上に出す（相手のカードには出さない） */
function lockHtml(uid) {
  if (isRemote(S.cards[uid].controller)) return '';
  return cardLocks(S, uid).map(t => `<p class="lock-why" role="note" style="margin:10px 0 0;padding:8px 10px;border:2px solid var(--accent);border-radius:8px;background:var(--panel-2);font-size:13px;font-weight:700;line-height:1.6">${esc(WHO(t))}</p>`).join('');
}
/** スマホの手札は押しても説明が開かないので、選んだ時・引っぱった時にも原因を出す */
const lockLine = u => { const t = S.cards[u] && !isRemote(S.cards[u].controller) ? cardLocks(S, u)[0] : ''; return t ? WHO(t) : ''; };
function describe(uid) {
  const c = S.cards[uid], d = defOf(S, uid);
  if (isRemote(c.controller) && (c.zone === 'hand' || ((c.zone === 'mzone' || c.zone === 'szone') && !c.faceUp))) {
    const pu = prevUp(uid) ? `<p class="pu-note">${prevUpText(esc(d.name), d)}<small>（今は裏側。この情報は公開されていない）</small></p>` : '';
    return { head: `<h3>裏側のカード</h3><p class="tl">${NAME(c.controller)}の${c.zone === 'hand' ? '手札' : 'フィールド'}のカードです。中身は見えません。</p>${pu}`, text: '' };
  }
  const typeLine = d.kind === 'monster'
    ? [`${d.attribute}属性`, d.race, `★${d.level}`, (d.monsterTypes || []).join('／'), `攻${d.atk}／守${d.def}`].filter(Boolean).join('・') // 種類の欄が空のトークンで「・・」と重ならない（12-26 ルール係）
    : `${d.subtype}${d.kind === 'spell' ? '魔法' : '罠'}`;
  const where = { hand: '手札', mzone: 'モンスターゾーン', emz: 'モンスターゾーン', szone: '魔法＆罠ゾーン', fzone: 'フィールドゾーン', gy: '墓地', deck: 'デッキ', extra: 'EXデッキ', banished: '除外' }[c.zone];
  const state = c.zone === 'mzone' || c.zone === 'emz' ? `・${c.faceUp ? '表側' : '裏側'}${c.position === 'atk' ? '攻撃' : '守備'}表示・今の攻${currentAtk(S, uid)}／守${currentDef(S, uid)}` : (c.zone === 'szone' || c.zone === 'fzone') ? `・${c.faceUp ? '表側' : '裏側'}` : '';
  const extra = [];
  if (c.counters && c.counters.magic) extra.push(`魔力カウンター ${c.counters.magic}`);
  if (c.equippedTo !== null) extra.push(`${defOf(S, c.equippedTo).name}に装備`);
  if (c.noAttack) extra.push('攻撃できない');
  // 墓地・除外の儀式・融合モンスターが蘇生できるか（正規の召喚をしていないものは特殊召喚できない）
  if ((c.zone === 'gy' || c.zone === 'banished') && d.kind === 'monster' && (d.frame === 'ritual' || d.frame === 'fusion')) {
    const how = d.frame === 'ritual' ? '儀式召喚' : '融合召喚';
    if (SCRIPTS[c.code] && SCRIPTS[c.code].fusionOnly) extra.push('融合召喚でしか出せないカードなので、墓地から出し直せません');
    else extra.push(c.proper ? `${how}で正しく出したカードなので、墓地から出し直せます` : `${how}で正しく出していないカードなので、墓地から出し直せません`);
  }
  return {
    head: `<h3>${esc(d.name)}</h3>${rulBtn(c.code)}<p class="tl">${esc(typeLine)}</p><p class="tl">${NAME(c.controller)}の${where}${state}</p>${extra.length ? `<p class="tl">${esc(extra.join('・'))}</p>` : ''}${lockHtml(uid)}`,
    text: `<p class="tx">${esc(d.text)}</p>`,
  };
}

function candidates(uid) {
  const c = S.cards[uid], d = defOf(S, uid);
  if (!humanActing() || S.pending) return [];
  const legal = legalActions(S);
  const actor = actorOf(S);
  const out = [];
  const add = (label, a, ok, primary) => out.push({ label, a, ok, primary });
  const nm = u => `「${defOf(S, u).name}」`;
  // 効果の発動
  const effs = (SCRIPTS[c.code] && SCRIPTS[c.code].effects || []).filter(e => e.type !== 'trigger');
  for (const e of effs) {
    const a = { type: 'activate', card: uid, effect: e.id };
    const ok = legal.some(x => x.type === 'activate' && x.card === uid && x.effect === e.id);
    if (ok || c.controller === actor) add(e.type === 'card' ? `発動：${e.label}` : `効果：${e.label}`, a, ok, ok);
  }
  // 薄いボタンの理由は、押さなくても見えるようにする（ほかのカードが原因の時は lockHtml が出す）
  if (c.controller === actor && !cardLocks(S, uid).length) {
    const whys = new Set(out.filter(x => !x.ok && x.a).map(x => whyIllegal(S, x.a)).filter(w => w && w !== '今は発動条件を満たしていません'));
    for (const w of whys) out.push({ info: `発動できません：${WHO(w)}` });
  }
  if (c.controller !== S.turnPlayer || S.window.kind !== 'open') return out;
  // 召喚方法が決まった特殊召喚（混沌帝龍・暗黒界の龍神 グラファ①）
  const proc = SCRIPTS[c.code]?.procSummon;
  if (proc && proc.zones.includes(c.zone)) add(`特殊召喚する（${proc.label}）`, { type: 'procSummon', card: uid }, legal.some(a => a.type === 'procSummon' && a.card === uid), true);
  if (c.zone === 'hand') {
    if (d.kind === 'monster') {
      for (const type of SCRIPTS[c.code]?.cannotNormalSummon || d.frame === 'ritual' ? [] : ['normalSummon', 'setMonster']) {
        const label = type === 'normalSummon' ? '召喚する' : 'セットする';
        const vs = legal.filter(a => a.type === type && a.card === uid);
        if (vs.length) vs.forEach(a => add(a.tributes.length ? `${label}（リリース：${a.tributes.map(nm).join('・')}）` : tributesFor(S, uid) > 0 ? `${label}（リリースなし${type === 'normalSummon' && noTribAtk(uid) != null ? `・攻${noTribAtk(uid)}` : ''}）` : label, a, true, type === 'normalSummon'));
        else add(label, { type, card: uid, tributes: [] }, false);
      }
      if (d.frame === 'ritual') out.push({ info: '儀式モンスターは儀式魔法で儀式召喚します。' });
      else if (SCRIPTS[c.code]?.cannotNormalSummon) out.push({ info: 'このカードは通常召喚できません。' });
      else if (SCRIPTS[c.code]?.tributeOptions?.includes(0)) out.push({ info: `リリース（自分の場のモンスターを墓地へ送る）なし・${SCRIPTS[c.code].tributeOptions.filter(n => n > 0).join('体・')}体のどれでも召喚できます。` }); // 残り表182：神獣王バルバロス（リリースなしでも召喚できる）
      else if (tributesFor(S, uid) > 0) out.push({ info: `リリース（自分の場のモンスターを墓地へ送る）が${tributesFor(S, uid)}体必要です。` });
      else if (S.players[S.turnPlayer].normalSummonUsed) out.push({ info: '通常召喚（セットを含む）は、このターンもう行いました。' });
    } else add('セットする', { type: 'setSpellTrap', card: uid }, legal.some(a => a.type === 'setSpellTrap' && a.card === uid));
  } else if (c.zone === 'mzone' || c.zone === 'emz') {
    const atks = legal.filter(a => a.type === 'attack' && a.attacker === uid);
    if (atks.length) atks.forEach(a => add(a.target === null ? 'ダイレクトアタック' : `${S.cards[a.target].faceUp ? nm(a.target) : '裏側守備表示モンスター'}に攻撃`, a, true, true));
    else {
      // 攻撃できない理由を、押さなくても見えるように出す
      const o = monstersOf(S, 1 - S.turnPlayer);
      const why = whyIllegal(S, { type: 'attack', attacker: uid, target: o.length ? o[0] : null });
      if (why && S.turn > 0) out.push({ info: `攻撃できません：${atkWhyUi(why)}` });
    }
    const t = c.faceUp ? 'changePosition' : 'flipSummon';
    const okPos = legal.some(a => a.type === t && a.card === uid);
    if (okPos || S.phase !== 'battle') add(c.faceUp ? (c.position === 'atk' ? '守備表示にする' : '攻撃表示にする') : '反転召喚する', { type: t, card: uid }, okPos);
  }
  return out;
}

function renderChoice() {
  const r = S.pending.request;
  const who = cpuMode() ? 'あなたの選択' : `${NAME(r.player)}の選択`;
  const head = `<h3>${who}</h3><p class="prompt">${esc(r.prompt)}</p>`;
  if (r.kind === 'yesno') return head + `<div class="acts row2"><button class="btn act go" data-ans="true">はい</button><button class="btn act" data-ans="false">いいえ</button></div>`;
  if (r.kind === 'option') return head + `<div class="acts">${r.options.map((o, i) => `<button class="btn act${i === 0 ? ' go' : ''}" data-ans="${i}">${esc(o)}</button>`).join('')}</div>`;
  const where = u => ({ hand: '手札', deck: 'デッキ', gy: '墓地', mzone: 'フィールド', emz: 'フィールド', szone: 'フィールド', extra: 'EXデッキ', banished: '除外' }[S.cards[u].zone]);
  // 相手の裏側のカード（伏せた魔法・罠、裏守備のモンスター）と相手の手札は、中身を見せない。どれか分かるように、画面の左から何番目かを書く
  const hidden = u => { const c = S.cards[u]; return c.controller !== r.player && ((!c.faceUp && ['mzone', 'emz', 'szone', 'fzone'].includes(c.zone)) || c.zone === 'hand' || c.zone === 'deck'); };
  const pos = u => { const c = S.cards[u]; if (c.zone !== 'mzone' && c.zone !== 'szone') return ''; const i = c.controller !== ME() ? 5 - c.index : c.index + 1; return `（左から${i}番目）`; };
  const label = u => { const c = S.cards[u]; if (!hidden(u)) return defOf(S, u).name; const op = oppWord(cpuMode()); return c.zone === 'hand' ? `${op}の手札` : c.zone === 'mzone' || c.zone === 'emz' ? `${op}の裏側のモンスター${pos(u)}` : `${op}の伏せカード${pos(u)}`; };
  const range = r.min === r.max ? `${r.min}枚` : `${r.min}〜${r.max}枚`;
  const ok = pick.length >= r.min && pick.length <= r.max;
  // 先輩 12-21「この画面ダイヤいらない」：選択の窓に並ぶ札には、ダイヤの印を付けない（ダイヤは卓の上の札・マスを選ぶ時だけ。選んだ札は枠と ✓ で分かる）
  return head + `<p class="tl">${range}選んでください（${pick.length}枚選択中）。盤面のカードを押しても選べます。</p><div class="optlist cards" role="listbox" aria-multiselectable="${r.max > 1}">${r.options.map(u => { const c = S.cards[u], show = !hidden(u); const d = defOf(S, u); return `<button class="opt cardopt${pick.includes(u) ? ' on' : ''}" data-opt="${u}" role="option" aria-selected="${pick.includes(u)}" aria-label="${esc(label(u))}"><span class="${show ? faceCls(d) : 'card back'}">${show ? faceImg(u, d) : ''}</span><span class="on-mark" aria-hidden="true">✓</span><small>${esc(label(u))}</small><small class="wh">${NAME(c.controller)}・${where(u)}</small></button>`; }).join('')}</div>
    <button class="btn primary confirm" id="confirmPick" ${ok ? '' : 'disabled'}>決定</button>`;
}

/** これから再生する演出があるか（ある時は、選ぶ画面やシートを演出の後に開く）。
 * 3Dの演出を取っておいている間（dimWait）の召喚の演出は、選び終わるまで流れないので数えない。
 * 数えると、ディメンション・マジックの「破壊しますか？」の窓がスマホで開かず、先へ進めない（12-13） */
const fxSoon = () => !!pendingMoves || (pendingSummons.length > 0 && !dimWait);
/** 先輩 12-03：壺・増援・封印の黄金櫃は、専用演出の後ろで流し続けたまま、選ぶ画面を出す（まわりを透かして背景を見せる） */
function behindOpen() {
  if (askFront() || !S.pending || isRemote(S.pending.request.player) || !isDeckPick(S.pending.request) || (deckCh && deckCh.p === S.pending)) return;
  const r = ROOT.querySelector('.droot'); if (r) r.classList.add('fx-behind');
  openFan(); if (fan) fan.layer.classList.add('behind');
}
function behindClose() {
  const r = ROOT.querySelector('.droot'); if (r) r.classList.remove('fx-behind');
  if (fan) fan.layer.classList.remove('behind');
}
function renderDetail() { // 残り表191（画面係X 7代目 12-30）：選ぶ札を押すと欄を描き直し、札の列の送りが一番上へ戻っていた（PC 378→0）。同じ問いの間は、送った位置をそのまま残す
  const el = $('#detail'), ls = el && el.querySelector('.optlist'), key = S && S.pending || null;
  const keep = ls && key && detailScrollKey === key ? { t: el.scrollTop, lt: ls.scrollTop, ll: ls.scrollLeft } : null;
  renderDetail0(); detailScrollKey = key;
  if (keep) { if (el.scrollTop !== keep.t) el.scrollTop = keep.t; const n = el.querySelector('.optlist'); if (n) { if (keep.lt) n.scrollTop = keep.lt; if (keep.ll) n.scrollLeft = keep.ll; } }
}
let detailScrollKey = null;
function renderDetail0() {
  const el = $('#detail');
  if (S.pending && !isRemote(S.pending.request.player) && askFront()) { el.innerHTML = `<h3>あなたの選択</h3><p class="prompt">${esc(S.pending.request.prompt)}</p><p class="tl">先に、発動を［処理へ］で確かめてください。そのあとで選べます。</p>`; return; } // 答える物は1つだけ（askFront）
  if (S.pending && isRemote(S.pending.request.player)) { el.innerHTML = `<h3>${netMode() ? `${esc(NAME(OPP()))}が選んでいます…` : 'CPUが考え中…'}</h3><p class="prompt">${esc(S.pending.request.prompt)}</p>`; return; }
  if (S.pending && castPick && castPick.p === S.pending) { el.innerHTML = `<h3>あなたの選択</h3><p class="prompt">${esc(S.pending.request.prompt)}</p><p class="tl">発動の光の中の、ダイヤの札を押して選びます。</p>`; return; }
  if (S.pending && deckCh && deckCh.p === S.pending) { el.innerHTML = `<h3>あなたの選択</h3><p class="prompt">${esc(S.pending.request.prompt)}</p><p class="tl">発動の光の中の、ダイヤの札を押して選びます。</p>`; return; }
  if (S.pending && isDeckPick(S.pending.request) && castPickGy()) { el.innerHTML = `<h3>あなたの選択</h3><p class="prompt">${esc(S.pending.request.prompt)}</p><p class="tl">発動の光の中の、ダイヤの札を押して選びます。</p>`; return; }
  if (S.pending && isDeckPick(S.pending.request)) {
    el.innerHTML = `<h3>あなたの選択</h3><p class="prompt">${esc(S.pending.request.prompt)}</p><p class="tl">広げた${{ hand: '手札', deck: '山札', pile: 'カード' }[fanSrc(S.pending.request)]}から選んでください。</p>`;
    if (!fxSoon() && !(fxN > 0 && typeof dealWait !== 'undefined' && dealWait)) openFan(); // これから演出がある時は、演出が終わってから広げる（暗黒界の取引は引く演出の後）
    return;
  }
  if (S.pending && castPick && castPick.p === S.pending) { el.innerHTML = `<h3>あなたの選択</h3><p class="prompt">${esc(S.pending.request.prompt)}</p><p class="tl">発動の光の中の、ダイヤの札を押して選びます。</p>`; return; } // 3Dの中で選ぶ間は、選ぶ窓を重ねない
  if (S.pending && posOn()) { el.innerHTML = `<h3>あなたの選択</h3><p class="prompt">${esc(S.pending.request.prompt)}</p><p class="tl">卓のマスに置いた札を、横にドラッグすると表側攻撃表示⇔表側守備表示が切りかわります。クリックで決定します。</p>`; return; } // 12-29 先輩「PCも置いて払う形に」：OK＝攻撃・SKIP＝守備のボタンは出さない
  if (S.pending) { el.innerHTML = renderChoice(); return; }
  if (selected === null) {
    el.innerHTML = `<h3>カードを押してください</h3><p class="tl">押したカードの効果と、今できる操作がここに出ます。光っているカードは今発動できます。次のフェイズへは、下のボタンで進めます。</p>`;
    return;
  }
  // 操作ボタンはカード名のすぐ下に置き、効果テキストはその後（スマホでスクロールせずに押せるように）
  const dOnly = detailOnly && detailOnly.u === selected && detailOnly.S === S ? detailOnly : null; // 12-29（案A）④：置いて決めた方（召喚かセット）だけ
  const pcHand = !narrow() && !dOnly && S.cards[selected] && S.cards[selected].zone === 'hand' && defOf(S, selected).kind === 'monster'; // 12-29 先輩「PCも置いて払う形に」：PCの手札のモンスターは、召喚・セット・特殊召喚のボタンを出さない（押すと卓のマスに置いて選ぶ）
  let list = candidates(selected).filter(x => !dOnly || !x.a || dOnly.types.has(x.a.type));
  if (pcHand && list.some(x => x.ok && x.a && ['normalSummon', 'setMonster', 'procSummon'].includes(x.a.type))) list = [...list.filter(x => !(x.ok && x.a && ['normalSummon', 'setMonster', 'procSummon'].includes(x.a.type))), { info: '召喚・セット・特殊召喚は、手札の札を押す（または卓のマスへドラッグする）と、マスに置いて選べます。' }];
  const dsc = describe(selected);
  el.innerHTML = dsc.head + (list.length ? `<div class="acts">${list.map(x => x.info ? `<p class="info">${esc(x.info)}</p>` : `<button class="btn act${x.ok ? (x.primary ? ' go' : '') : ' off'}" data-act='${esc(JSON.stringify(x.a))}'>${esc(x.label)}</button>`).join('')}</div>` : '') + dsc.text;
}

function renderLog() {
  const el = $('#log');
  // 記録が変わった時だけ作り直す（毎回200行を作り直すと、遅い端末で1押しあたり約0.03秒かかった・コマ落ち 12-23）
  { const L = S.log, k = L.length + '|' + (L.length ? L[L.length - 1].text : '') + '|' + ME(); if (el.__k === k && el.__s === S && el.childElementCount) return; el.__k = k; el.__s = S; }
  el.innerHTML = S.log.slice(-200).map(l => `<li class="${l.text.startsWith('―') ? 'turn' : ''}">${linkNames(esc(WHO(l.text)), RUL_NAMES)}</li>`).join('');
  rafJob('log', () => { el.scrollTop = el.scrollHeight; }); // 一番下へ送るのは次のコマの始めに（scrollTop を書くと、その場で画面の計算をやり直すため）
}


/* ---------- デッキから選ぶ時：山札を扇形に広げて、カードを直接選ぶ ---------- */
let fan = null;           // { key, layer, sel, req }
let recentAdd = null;     // 引いた直後に手札から選ぶ時の、引いたカード { p, uids }
const fanDur = ms => (fxMode() === 'short' ? ms / 2 : ms);
/** 扇を広げて選ぶ選択なら、広げる場所（'deck'：山札から選ぶ、'hand'：手札から捨てる・墓地へ送る）。演出が「なし」の時は、今までどおり文字の一覧 */
function fanSrc(r) {
  if (fxMode() === 'none' || !r || r.kind !== 'cards' || !r.options.length) return null;
  const every = z => r.options.every(u => S.cards[u].zone === z && S.cards[u].owner === r.player);
  if (every('deck')) return 'deck';
  if (every('hand')) return 'hand'; // 手札から選ぶ時は、どの効果でも扇のまま選ぶ（先輩 12-23「色も形もそろえる」。白い窓に並べない）
  // 墓地・除外・EXデッキから（手札や場とまざっていても）選ぶ時も、扇形に開く（先輩 12-04）
  const zones = r.options.map(u => S.cards[u].zone);
  if (zones.some(z => z === 'gy' || z === 'banished' || z === 'extra') && zones.every(z => ['deck', 'gy', 'banished', 'extra', 'hand', 'mzone', 'emz'].includes(z))) return 'pile';
  return null;
}
function isDeckPick(r) { return !!fanSrc(r); }
const rectOf = el => el.getBoundingClientRect();
const centerOf = r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
function pileEl(p, kind) { return ROOT.querySelector(`[data-pile="${p}:${kind}"]`); }
/** 山札の並びが分からないように、種類と名前の順に並べる */
function sortForFan(list) {
  const rank = u => ({ monster: 0, spell: 1, trap: 2 }[defOf(S, u).kind] ?? 3);
  return [...list].sort((a, b) => rank(a) - rank(b) || defOf(S, a).name.localeCompare(defOf(S, b).name, 'ja') || a - b);
}
function fanCardHtml(uid, back) {
  const d = defOf(S, uid);
  if (back) return `<span class="card back" data-fanb="${uid}"></span>`;
  return `<span class="${faceCls(d)}" data-fan="${uid}">${faceImg(uid, d)}</span>`;
}
/** カードを扇形（何段か）に並べる位置を決める */
function layoutFan(area, els, big = false, sorted = false) {
  const W = area.clientWidth, cw = big ? (narrow() ? 84 : 104) : narrow() ? 64 : 80, ch = cw * 86 / 59, n = els.length;
  const perRow = Math.max(5, Math.floor((W - cw) / (cw * .62)) + 1), rows = Math.ceil(n / perRow);
  els.forEach((el, i) => {
    const row = Math.floor(i / perRow), first = row * perRow, m = Math.min(perRow, n - first), idx = i - first;
    const t = m > 1 ? idx / (m - 1) - .5 : 0, step = m > 1 ? Math.min(cw * .7, (W - cw - 8) / (m - 1)) : 0;
    const x = W / 2 + t * step * (m - 1), y = row * ch * .66 + ch / 2 + 16 + t * t * 34, rot = t * 16;
    el.style.width = cw + 'px'; if (big) el.style.fontSize = (cw / 8).toFixed(1) + 'px'; el.style.left = (x - cw / 2) + 'px'; el.style.top = (y - ch / 2) + 'px';
    el.style.setProperty('--rot', rot.toFixed(1) + 'deg'); el.style.zIndex = String(i + 1);
    el.dataset.rot = rot.toFixed(1);
  });
  area.style.height = (rows * ch * .66 + ch * .45 + 40) + 'px';
}
/** 山札の場所から、扇の位置へ飛び出す */
function flyIn(els, from) {
  return Promise.all(els.map((el, i) => {
    const r = rectOf(el), c = centerOf(r), dx = from.x - c.x, dy = from.y - c.y;
    return el.animate([{ transform: `translate(${dx}px,${dy}px) scale(.6) rotate(0deg)`, opacity: .3 }, { transform: `rotate(${el.dataset.rot}deg)`, opacity: 1 }],
      { duration: fanDur(420), delay: fanDur(Math.min(i * 28, 700)), easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }).finished;
  }));
}
/** 指定の場所へ飛んでいく（残りのカードは山札へ戻る） */
function flyTo(el, to, opts = {}) {
  const c = centerOf(rectOf(el)), dx = to.x - c.x, dy = to.y - c.y;
  const a = el.animate([{ transform: el.classList.contains('picked') ? 'translateY(-20px) scale(1.12)' : `rotate(${el.dataset.rot || 0}deg)`, opacity: 1 },
    { transform: `translate(${dx}px,${dy}px) scale(${opts.scale ?? .5}) rotate(${opts.rot ?? 0}deg)`, opacity: opts.fade ? .2 : 1 }],
  { duration: fanDur(opts.dur ?? 420), delay: fanDur(opts.delay ?? 0), easing: opts.ease ?? 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' });
  return a.finished;
}
function shakePile(p) {
  const el = pileEl(p, 'deck');
  if (el) el.animate([{ transform: 'none' }, { transform: 'translateX(-5px) rotate(-6deg)' }, { transform: 'translateX(5px) rotate(6deg)' }, { transform: 'translateX(-3px) rotate(-3deg)' }, { transform: 'none' }], { duration: fanDur(480) });
}
function glowPile(p) {
  const el = pileEl(p, 'deck');
  if (el) el.animate([{ boxShadow: '0 0 0 0 rgba(255,224,138,0)' }, { boxShadow: '0 0 0 3px #ffe08a, 0 0 26px 8px rgba(255,224,138,.8)' }, { boxShadow: '0 0 0 0 rgba(255,224,138,0)' }], { duration: fanDur(650) });
}
/** ?hand=new：新しい手札の動き（旗が無い時は何も変わらない） */
// 12-22 先輩：本番も新しい手札。何も付けなくても新しい手札。古い形は ?hand=old（12-18 先輩「試作版に適応して」から、本番も同じに）
const HN = (() => { try { const v = new URLSearchParams(location.search).get('hand'); return v === 'new' || (v !== 'old'); } catch { return false; } })();
const HN_OPPFAN = (() => { try { return new URLSearchParams(location.search).get('oppfan') === 'left' ? 'left' : 'right'; } catch { return 'right'; } })();
/** ?hand=new：下のボタン（先輩 12-18）。窓枠をやめて、マットと同じ世界に浮くホログラムのボタンにする。
 *  手札が出ている時：［NEXT（次のフェイズへ）］［END（一気にエンド）］と、チェーンできる時だけ［CHAIN］のスライドスイッチ（左へ＝チェーンする・右へ＝しない）
 *  下に払った時（スマホ）：手札が消えて、ボタンだけ。［⏸］［↶］［AUTO］［LOG］［MENU］［SURRENDER］と、NEXT・END・CHAIN。PCは、いつも全部を出す。
 *  押すと、元のボタン（#goBtn・#endBtn・#stopBtn …）を押したことにする（動きは元のまま） */
/** 下のボタン（先輩 12-18／12-22 本番も）：何も付けなくてもホログラムの3Dボタン（btn3d.js）。?btn=flat＝3Dなしの楕円、?btn=hnbar＝前の帯 */
const BTN = (() => { try { return new URLSearchParams(location.search).get('btn') || ''; } catch { return ''; } })();
const BO = HN && (BTN === 'oval' || BTN === 'flat' || (BTN !== 'hnbar'));
const B3D = BO && BTN !== 'flat';
let b3dState = 0; // 0＝まだ　1＝読み込み中　2＝出ている　-1＝出せない（楕円のまま）
function mount3d(ov, root) {
  if (b3dState) return; b3dState = 1;
  // 3Dボタンの準備（描く板を作る所で約0.25秒止まる）は、卓が開いて手札を配る動きが終わってから（コマ落ち 12-23）
  new Promise(r => setTimeout(() => (globalThis.requestIdleCallback ? requestIdleCallback(r, { timeout: 1500 }) : r()), 1600)).then(() => import('./btn3d.js?v=20270101-2229-3cd37a29b9')).then(m => m.mountBtn3d(ov)).then(() => { b3dState = 2; root.classList.add('b3d'); }).catch(e => { b3dState = -1; console.warn('btn3d', e); });
}
let hnNext = null;
/** ?btn=oval（デモ版）：細い楕円の真ん中に正円。手札あり＝左NEXT・右END・正円CHAIN／手札を下げた形・相手の番＝楕円を四分割（左上↶・左下⏸・右上LOG・右下SURRENDER）＋正円MENU（先輩 12-18） */
let ovYes = false, ovAsked = false, ovAuto = false, ovBlinkT = null, ovBlinkS = null;
const ovArrow = up => '<svg viewBox="0 0 34 26" aria-hidden="true">' + (up ? '<path d="M17 24 V3 M4 14 L17 3 L30 14"/>' : '<path d="M17 2 V23 M4 12 L17 23 L30 12"/>') + '</svg>';
/** 先輩 12-26「チェーン時のOKの真ん中の丸のボタンの縁を一周回るゲージ…回り切ったら勝手にスキップ」：チェーンの問いの間、真ん中の丸の縁を1周するゲージ。
 *  回り切ったら SKIP を押したのと同じ（自分の画面だけ。オンラインでも相手には関係ない）。BACK・OK・SKIP を押したらすぐ消す。
 *  全文を開いている・カードを覗いている・演出の間は止める。時計は performance.now（pause-clock で、画面を隠している間は止まる）。
 *  絵は真ん中の丸そのものに付ける：3Dのボタン（btn3d.js）は data-g を読んで縁の輪を描き、3Dでない時は丸の ::before が同じ輪になる */
const CHAIN_AUTO_MS = 5000; // ゲージが1周する時間（ここ1か所で変える）
let ovG = null, ovGStopS = null, ovPickNo = null;
const ovGaugeHold = () => sheet === 'detail' || !!fan || fxN > 0 || !!($('#askDlg') && $('#askDlg').classList.contains('open')) || !!($('#chain') && $('#chain').classList.contains('open'));
function ovGaugeClear() { const c = $('#ovBar .ov-c[data-ovc]'); if (c) { delete c.dataset.g; c.style.removeProperty('--ovg'); } }
function ovGaugeStop() { ovG = null; ovGStopS = S; ovGaugeClear(); }
function ovGaugeSync(c, asked) {
  const on = !!asked && !ovYes && !!c && !c.disabled && ovGStopS !== S;
  if (!on) { if (ovG) { ovG = null; ovGaugeClear(); } if (!asked) ovGStopS = null; return; }
  if (ovG && ovG.s === S) return;
  const timed = phaseTimed(); // CPU戦の「フェイズの確認」は前からの2.5秒の流し（phaseArm）が進める。ゲージはその見た目だけ
  ovG = { s: S, used: 0, last: performance.now(), dur: timed ? 2500 : CHAIN_AUTO_MS, auto: !timed };
  ovGaugeTick(ovG);
}
function ovGaugeTick(g) {
  if (ovG !== g) return;
  const now = performance.now(); if (!ovGaugeHold()) g.used += Math.min(100, now - g.last); g.last = now; // 1コマで100msより進めない（隠した後・重いコマで跳ばない）
  const p = Math.min(1, g.used / g.dur), c = $('#ovBar .ov-c[data-ovc]');
  if (c) { c.dataset.g = p.toFixed(3); c.style.setProperty('--ovg', (p * 360).toFixed(1) + 'deg'); }
  if (p >= 1) { if (g.auto && ovPickNo && c && c.classList.contains('ov-chainq')) { ovGaugeStop(); ovPickNo(); } return; }
  requestAnimationFrame(() => ovGaugeTick(g));
}
function ovSync(root, bar, nar, look, can, asked, eb) {
  root.classList.add('btn-oval');
  const win = asked ? null : ovWinC, wm = !!win; root.classList.toggle('ov-win', wm); // 152番：窓・演出が出ている間（ovWinCtx）
  let ov = $('#ovBar');
  if (!ov) {
    ov = document.createElement('div'); ov.id = 'ovBar';
    ov.innerHTML = '<div class="ov ov-n"><button type="button" class="ov-grip" data-ovgrip="1" aria-label="手札をしまう（下へ）"><b data-k="d">' + ovArrow(false) + '</b></button><div class="ov-pill"><button type="button" class="ov-l" data-hn="undo" aria-label="BACK：ひとつ前に戻す"><b>BACK</b></button><button type="button" class="ov-r" data-hn="end"><b>END</b></button><span class="ov-yes" hidden aria-label="BACK：ひとつ前に戻る"><b>BACK</b></span><span class="ov-no" hidden aria-label="SKIP：チェーンしない"><b>SKIP</b></span></div>'
      + '<button type="button" class="ov-c" data-ovc="1" data-hn="go" aria-label="NEXT：次のフェイズへ"><b>NEXT</b></button></div>'
      + '<div class="ov ov-q"><button type="button" class="ov-grip" data-ovgrip="1" aria-label="手札を出す（上へ）"><b data-k="u">' + ovArrow(true) + '</b></button><div class="ov-pill ov-quad"><button type="button" class="ov-ul" data-hn="undo" aria-label="一手戻す"><b>↶</b></button><button type="button" class="ov-ur" data-hn="log" aria-label="記録（LOG）"><b>LOG</b></button>'
      + '<button type="button" class="ov-ll" data-hn="stop" aria-label="一時停止"><b>⏸</b></button><button type="button" class="ov-lr" data-hn="surrender" aria-label="降参（SURRENDER）"><b>SURRENDER</b></button></div>'
      + '<button type="button" class="ov-c ov-menu" data-hn="menu" aria-label="MENU"><b>MENU</b></button></div>'
      + '<style>' + OVWIN_CSS + CH153_CSS + '#ovBar .ov-c.ov-blink{animation:ovBlink .42s ease-in-out infinite alternate!important}@keyframes ovBlink{from{opacity:1;transform:scale(1)}to{opacity:.3;transform:scale(1.1)}}#ovBar .ov-yes.ov-off{opacity:.38}#ovBar .ov-yes b,#ovBar .ov-no b{font-weight:800}#ovBar .ov-c[data-g]:not(.press)::before{content:"";position:absolute;inset:-10px;border-radius:50%;pointer-events:none;background:conic-gradient(#ffe2a8 var(--ovg,0deg),rgba(255,226,168,.16) 0);-webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 6px),#000 calc(100% - 5px));mask:radial-gradient(farthest-side,transparent calc(100% - 6px),#000 calc(100% - 5px));filter:drop-shadow(0 0 6px rgba(255,190,110,.95))}</style>'; // 真ん中 CHAIN の点滅・押せない BACK を薄く（先輩 12-24）
    ovWire(ov); ovWinWatch();
    if (B3D) mount3d(ov, root);
    const grid = $('#menu .menu-grid');
    if (grid && !$('#ovMenuX')) { const x = document.createElement('div'); x.id = 'ovMenuX'; x.style.cssText = 'grid-column:1/-1;display:flex;gap:8px';
      x.innerHTML = '<button type="button" class="btn" data-hn="auto" aria-pressed="true"><b>AUTO</b> <span class="ov-auto-st">ON</span></button><button type="button" class="btn" data-hn="exit" hidden><b>EXIT</b></button>'; grid.prepend(x); }
  }
  const host = nar || (wm && root.classList.contains('fx-stage')) ? root : ($('#dock') || root); // 152番：PCで3D演出の間（下の欄は隠れる）も、早送りの OK を出す
  if (ov.parentNode !== host) host.appendChild(ov);
  ov.dataset.nx = ''; if (can) { const ga = (hnNext && hnNext.isConnected ? hnNext : $('#goBtn')); try { const j = JSON.parse((ga && ga.dataset.act) || '{}'); ov.dataset.nx = j.type === 'nextPhase' ? ({ battle: 'BP', main2: 'M2', end: 'EP', standby: 'SP', main1: 'M1', draw: 'DP' }[j.to] || '') : j.type === 'endTurn' ? (netMode() ? 'OPP' : 'CPU') : ''; } catch { /* 略称は任意 */ } } // NEXT の下に、次のフェイズの略称（3Dボタンが読む）
  const quad = look && !asked && !wm; // チェーンの確認が出ている間は、手札が下がっていても NEXT｜CHAIN｜END の形（長押しで YES・NO）
  { const gb = ov.querySelector('.ov-n .ov-grip'); if (gb) { { const bb = gb.firstElementChild, k = look ? 'u' : 'd'; if (bb.dataset.k !== k) { bb.dataset.k = k; bb.innerHTML = ovArrow(look); } } gb.setAttribute('aria-label', look ? '手札を出す（上へ）' : '手札をしまう（下へ）'); } }
  // （先輩 12-21：チェーンのたびに手札が閉じると忙しいので、確認が出ても手札は下げない。ボタンだけがチェーン用に変わる）
  const askStart = asked && !ovAsked, askEnd = !asked && ovAsked; ovAsked = asked; // （先に覚える：切り替えで、この関数がもう一度呼ばれる）
  if (askStart && false) { ovAuto = true; setView('look'); } // 先輩 12-19：確認が始まったら、手札を下げて卓を真上から（選び終えるまで）
  else if (askEnd && ovAuto) { ovAuto = false; if (hvm === 'look') setView('normal'); } // 先輩 12-19：チェーンが全部終わったら手札が自動で出る // 終わったらふだんの26度へ
  // 手札を上げている間＝NEXT・CHAIN・END、下げている間＝四分割＋MENU（先輩 12-18）
  ov.dataset.mode = quad ? 'q' : 'n';
  const e = ov.querySelector('[data-hn="end"]'), c = ov.querySelector('.ov-c[data-ovc]'), bk = ov.querySelector('.ov-l');
  // 選ぶ番で、選ぶ窓を閉じて卓を見ている時（#goBtn が「選択に戻る」）：真ん中を「PICK」にして、押すと窓に戻る（残り表21番 12-23：灰色のNEXTのままで進めなかった）
  // 窓を自分で閉じた時（#goBtn が「選択に戻る」）だけでなく、演出の後に窓が開き直らなかった時も、自分の選ぶ番で窓が閉じていれば PICK にする
  const hcR = !!S && !!S.pending && S.winner === null && !isRemote(S.pending.request.player) && !zonePick() && !posOn() && !fieldPick() && !(castPick && castPick.p === S.pending) && !(deckCh && deckCh.p === S.pending) && !fan && fxN === 0;
  const reo = !asked && !can && nar && hcR && !($('#detailSheet') && $('#detailSheet').classList.contains('open'));
  const fb = fxN > 0 && !asked; // 残り表35：演出の間は楕円が押しを受けない（.fx-busy）。押せる見た目のまま効かなかったので、その間は NEXT・END を押せない形にする
  const bkOK = !!asked && !netMode() && history.some(h => !cpuTh.get(h)); // チェーンの確認の左＝BACK（先輩 12-24）：自分が選んだ場面が記録にある時だけ押せる。オンライン・CPUの手だけの時は薄くして押せない
  c.disabled = asked ? !!ovYes : wm ? !win.ok : ((!can && !reo) || fb); c.classList.toggle('ov-reopen', reo && !wm); c.classList.toggle('ov-chainq', !!asked && !ovYes); c.classList.toggle('ov-win', wm); c.setAttribute('aria-label', wm ? 'OK：決める' : reo ? 'PICK：選ぶ窓に戻る' : asked ? 'OK：チェーンする' : 'NEXT：次のフェイズへ'); e.disabled = fb || !(can && eb && !eb.hidden); e.classList.toggle('armed', !!(eb && eb.classList.contains('armed')));
  { const bk = asked && !ovYes ? S : wm && win.ok && win.id !== 'fx' ? win.id : null; if (!bk) { clearTimeout(ovBlinkT); ovBlinkS = null; c.classList.remove('ov-blink'); } else if (ovBlinkS !== bk) { ovBlinkS = bk; clearTimeout(ovBlinkT); c.classList.remove('ov-blink'); ovBlinkT = setTimeout(() => { const cc = $('#ovBar .ov-c[data-ovc]'); if (cc && ovBlinkS === bk && !cc.disabled) cc.classList.add('ov-blink'); }, 2000); } } // 152番：窓の間も、2秒押されなければ真ん中の OK を強く点滅（3D演出の早送りは除く） // 2秒押されなければ真ん中の CHAIN を強く点滅（押したら止める・先輩 12-24）
  e.firstChild.textContent = eb && eb.classList.contains('armed') ? 'AGAIN?' : 'END';
  c.classList.toggle('ov-ready', !!asked); root.classList.toggle('ov-asking', !!asked);
  { bk.disabled = netMode() || !history.length; } /* #undoMini の disabled は描き直しの時だけ変わる。演出の間は古いままなので見ない */ // BACK：自分の操作の記録がある時だけ。相手の番・前のターンでも、「自分の最後の操作の前」へ戻る（先輩 12-22 案A）
  if (!asked) { ovYes = false; ov.querySelector('.ov-pill').classList.remove('ov-yn'); }
  yesPickSync(root, asked);
  { const up = !!asked || wm, inDock = ov.parentNode !== root, z = up ? '95' : ''; if (ov.style.zIndex !== z || ov.style.position !== (up && inDock ? 'relative' : '')) { ov.style.zIndex = z; ov.style.position = up && inDock ? 'relative' : ''; } const dk = $('#dock'); if (dk) { const zd = up && inDock ? '95' : ''; if (dk.style.zIndex !== zd) dk.style.zIndex = zd; } } // 確認の間は、演出の間の「押せない幕」（.fx-busy::after, z-index 90）より上に出す（COLO 12-22：バトルの始めなど、演出の最中に出た確認のYESが押せず、2.5秒で流れた）
  { const p2 = ov.querySelector('.ov-n .ov-pill'); if (p2) { phaseArm(); const on = asked && phaseTimed(), k = on ? String(phaseSeq) : ''; if (p2.dataset.tk !== k) { p2.dataset.tk = k; p2.querySelector('.ov-tm')?.remove(); } } ovGaugeSync(c, asked); } // 2.5秒で流れる印は、真ん中の丸の縁のゲージにまとめた（先輩 12-26） // 2.5秒で流れる印（細い線が縮む）
  { const pl = ov.querySelector('.ov-n .ov-pill'), yy = ov.querySelector('.ov-yes'), nn = ov.querySelector('.ov-no'), on = !!(asked && !ovYes) || wm; // 152番：窓の間も同じ形。チェーンの確認の間は、左右が長押しなしでそのまま YES・NO（先輩 12-19）
    pl.classList.toggle('ov-yn', on); pl.classList.toggle('ov-direct', on); const bOK = wm ? !!win.back : bkOK; if (yy) { yy.hidden = !on; yy.classList.toggle('ov-off', !bOK); yy.setAttribute('aria-disabled', bOK ? 'false' : 'true'); yy.setAttribute('aria-label', wm ? 'BACK：ひとつ戻す・やめる' : 'BACK：ひとつ前に戻る'); } if (nn) { nn.hidden = !on; const sOK = !wm || !!win.skip; nn.classList.toggle('ov-off', !sOK); nn.setAttribute('aria-disabled', sOK ? 'false' : 'true'); nn.setAttribute('aria-label', wm ? 'SKIP：別の道（しない・いいえ など）' : 'SKIP：チェーンしない'); } pl.dataset.bk = bOK ? '1' : ''; }
  root.classList.toggle('ov-picking', ovYes && asked);
  { const ch = $('#chain'); // YES のあと：帯は「光っている札を押して発動」の1行だけ（ボタンは出さない。光る札を直接押す）
    if (ch && ch.classList.contains('ch-holo')) { let bx = ch.querySelector('.ch-acts'); if (!(ovYes && asked)) { if (bx) bx.remove(); } else if (!bx) { bx = document.createElement('div'); bx.className = 'ch-acts'; bx.textContent = '発動する札を選ぶ'; ch.appendChild(bx); } } }
  c.firstChild.textContent = asked ? (ovYes ? 'TAP' : 'CHAIN?') : wm ? 'OK' : reo ? 'PICK' : 'NEXT'; // 152番：チェーンするも真ん中（先輩 12-24）。先輩 12-29「チェーンの時はokがchain?という感じに」：チェーンの問いの間は CHAIN?（窓の間は OK のまま）
  const ub = ov.querySelector('.ov-ul'); if (ub) ub.disabled = netMode() || !history.length;
  const sb = $('#stopBtn'), tb = ov.querySelector('[data-hn="stop"]'); if (sb && tb) { tb.disabled = sb.hidden; tb.firstChild.textContent = sb.getAttribute('aria-pressed') === 'true' ? '▶' : '⏸'; tb.classList.toggle('on', sb.getAttribute('aria-pressed') === 'true'); }
  const sd = $('#surrenderDock'), sg = ov.querySelector('[data-hn="surrender"]'); if (sd && sg) { sg.disabled = sd.hidden; const armed = sd.classList.contains('armed'); sg.classList.toggle('armed', armed); sg.firstChild.textContent = armed ? 'AGAIN?' : 'SURRENDER'; }
  const ap = $('#autoPassBtn'), ab = $('#ovMenuX [data-hn="auto"]'); if (ap && ab) { ab.setAttribute('aria-pressed', ap.getAttribute('aria-pressed') || 'true'); ab.querySelector('.ov-auto-st').textContent = ap.dataset.st === '切' ? 'OFF' : 'ON'; }
  const xb = $('#exitBtn'), xe = $('#ovMenuX [data-hn="exit"]'); if (xb && xe) xe.hidden = xb.hidden;
  // 楕円の高さ・見た目の上の端・手札の欄の高さを測って、下をよける高さ（--hn-b）と手札の高さ（--hn-t）を決める。描き直しの間は、終わりにまとめて1回だけ測る（layJob）
  layLater('hnb', 1, () => { const vo = ov.querySelector(ov.dataset.mode === 'q' ? '.ov-q' : '.ov-n'); const oh = (vo && vo.offsetHeight) || 71; // 下をよける高さ＝楕円の高さ＋余白。ただし、正円と輪のはみ出しも含めた「見た目の上の端」より上まで（先輩 12-21：長い板の最後の行が、下のボタンの後ろに隠れた）
    let vis = 0; try { const ih = (root.getRootNode().host || document.documentElement).clientHeight || innerHeight; for (const e of [vo, ...ov.querySelectorAll('.ov-c, [class*="ring"]')]) { if (!e) continue; const q = e.getBoundingClientRect(); if (q.height > 0 && q.width > 0) vis = Math.max(vis, ih - q.top + 10); } } catch { /* 測れない時は今までの値 */ }
    const tr = $('#tray'), th = nar && tr && !root.classList.contains('hv-look') ? (tr.offsetHeight || 0) : 0; // 手札を上げている間は、チェーンの窓を手札の扇の上に出す（先輩 12-21）
    return { oh, vis, th, k: (ov.dataset.mode || 'n') + (nar ? 'N' : 'W') };
  }, ({ oh, vis, th, k }) => {
    { const m = root.__hnbMax && root.__hnbMax.k === k ? root.__hnbMax : (root.__hnbMax = { k, oh: 0, vis: 0 }); m.oh = Math.max(m.oh, oh); m.vis = Math.max(m.vis, vis); oh = m.oh; vis = m.vis; } // 楕円の中身が変わって高さが少し変わっても、手札・板が上下に動かない（先輩 12-21）：形ごとに一番大きい値を使い続ける
    setVar(root, '--hn-t', th + 'px');
    setVar(root, '--hn-b', nar ? (vis > oh + 26 ? 'max(calc(' + (oh + 26) + 'px + env(safe-area-inset-bottom, 0px)), ' + Math.round(vis) + 'px)' : 'calc(' + (oh + 26) + 'px + env(safe-area-inset-bottom, 0px))') : '0px'); }); // ボタンは下の端へ、手札はそのすぐ上
}
/** 152番（先輩 12-24）：窓・演出が出ている間は、下の丸い3つ（左 BACK＝ひとつ戻す・やめる／中 OK＝決める・閉じる・早送り／右 SKIP＝しない・いいえ・別の道）で操作する。
 *  窓の中の専用ボタンは隠し（印 ovm・OVWIN_CSS）、その場所には「どのボタンで何をするか」の行（.ov-lg）を出す。押した時は、隠したボタンの働きをそのまま呼ぶ（中身は今までと同じ）
 *  返す物：{ id, back, ok, skip }（それぞれボタンの要素か関数か null）。窓が無い時は null（ふだんの BACK・NEXT・END） */
let ovWinC = null, ovWinK = '';
const CH153_CSS = '.ch-holo .ch-tx{display:block!important;-webkit-line-clamp:unset!important;overflow:visible!important;max-height:none!important}.ch-holo .ch-in{min-height:0;overflow-y:auto;overscroll-behavior:contain}@media (max-width:860px){.droot.btn-oval #chain.ch-holo:not([hidden]){max-height:calc(100dvh - 50px - var(--hn-b,96px) - var(--hn-t,0px))!important;display:flex;flex-direction:column;box-sizing:border-box}}.ch-holo .ch-row{padding-right:0}'
  + '@media (max-width:860px){.droot.btn-oval #chain.ch-holo.ch-top:not([hidden]){top:calc(env(safe-area-inset-top,0px) + 34px);bottom:auto}}'
  + '#board .card.tg-on{outline:3px solid #fff!important;outline-offset:1px;box-shadow:0 0 0 5px var(--tgc,#ff5a4a),0 0 18px 7px var(--tgc,#ff5a4a)!important;animation:tgPulse .9s ease-in-out infinite alternate!important;z-index:3}#board .card.tg-on.tg-me{--tgc:#ff9a3c}#board .card.tg-on.tg-opp{--tgc:#ff4d4d}@keyframes tgPulse{from{filter:brightness(1)}to{filter:brightness(1.35)}}.droot.btn-oval.ov-asking .tg-layer .tg-line{display:inline!important}';
const OVWIN_CSS = '.droot.btn-oval.hn-holo :is(.ovm,[data-askok],.cpu-eff-ok,.fan-layer [data-hnpick],.fan-layer [data-fanundo],.fan-layer [data-fanskip],.fan-layer [data-fanok],#endDlg .end-btns>button,.zone-tip [data-fp]){display:none!important}'
  + '.ov-lg{display:flex;flex-wrap:wrap;justify-content:center;gap:6px 10px;margin:8px auto 2px;font:700 13px/1.35 "Zen Kaku Gothic New",sans-serif;color:#eaf6ff;pointer-events:none}.ov-lg span{display:inline-flex;align-items:center;gap:6px;padding:4px 14px;min-height:44px;box-sizing:border-box;pointer-events:auto;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation;border-radius:999px;background:rgba(8,20,40,.78);box-shadow:0 0 0 1px rgba(140,220,255,.5)}.ov-lg i{font-style:normal;font-weight:800;font-size:12px;letter-spacing:.04em;color:#8fe0ff}.ov-lg i.k-ok{color:#ffb070}'
  + '.droot.btn-oval.ov-win #ovBar .ov-n,.droot.btn-oval.ov-win #ovBar .ov-n *{pointer-events:auto!important}.droot.btn-oval.ov-win #ovBar .ov-n .ov-l,.droot.btn-oval.ov-win #ovBar .ov-n .ov-r{pointer-events:none!important}#ovBar .ov-no.ov-off{opacity:.38}';
function ovWinCtx() {
  const R = $('.droot'); if (!R || !S) return null;
  const on = el => !!el && el.isConnected && !el.disabled && !el.hidden && !el.closest('[hidden]');
  const lab = el => { const c = el.cloneNode(true); c.querySelectorAll('small').forEach(x => x.remove()); const b = c.querySelector('b'); return ((b ? b.textContent : c.textContent) || '').replace(/^[↶\s]+/, '').replace(/\s+/g, ' ').trim(); };
  const mk = (id, box, back, ok, skip) => {
    const w = { id, back: back || null, ok: ok || null, skip: skip || null };
    for (const [k, h] of [['BACK', w.back], ['OK', w.ok], ['SKIP', w.skip]]) if (h && h.nodeType === 1) { if (!h.classList.contains('ovm')) h.classList.add('ovm'); if (h.dataset.ovk !== k) h.dataset.ovk = k; if (h.dataset.ovw !== id) h.dataset.ovw = id; } /* 158番：同じ値は書かない（0.15秒ごとに卓の見た目を数え直していた） */ // 道具（遊ぶ台本・場面の撮影台）が、隠したボタンの代わりに楕円のどこを押すかを読む
    if (R.dataset.ovw !== id) R.dataset.ovw = id;
    if (box) { const t = [['BACK', w.back], ['OK', w.ok], ['SKIP', w.skip]].filter(([, h]) => h && h.nodeType === 1 && lab(h)).map(([k, h]) => '<span role="button" tabindex="0" data-ovlg="' + k + '"><i' + (k === 'OK' ? ' class="k-ok"' : '') + '>' + k + '</i>' + esc(lab(h)) + '</span>').join(''); // 228番（先輩 12-31「リンクの発動できない」）：窓の中の［OK 処理へ］の丸は、押すと下の楕円の同じ文字と同じ動き（ovLgPress）
      let lg = [...box.children].find(e => e.classList.contains('ov-lg'));
      if (t) { if (!lg) { lg = document.createElement('div'); lg.className = 'ov-lg'; box.appendChild(lg); } if (lg.dataset.t !== t) { lg.dataset.t = t; lg.innerHTML = t; } } else if (lg) lg.remove(); }
    return w; };
  const mine = !!S.pending && !isRemote(S.pending.request.player);
  const und = () => (mine && !netMode() && history.length ? () => { closeFan(); undo(); } : null); // 選ぶ番の BACK＝ひとつ戻す（扇の［ひとつ戻す］と同じ）
  // 決着の結果の窓：OK＝閉じて盤面を見る・BACK＝ホームへ・SKIP＝もう一度（同じデッキで）
  const ed = $('#endDlg'); if (ed && !ed.hidden) { const q = k => ed.querySelector('[data-end="' + k + '"]'); return mk('end', ed.querySelector('.end-btns'), q('home'), q('board'), q('again')); }
  // 効果の確認の窓（処理へ）
  const ad = $('#askDlg'); if (ad && !ad.hidden && !ad.classList.contains('hnb')) { const ok = ad.querySelector('[data-askok]'); if (on(ok)) return mk('ask' + ad.dataset.key, ok.parentNode, null, ok, null); }
  // 知らせ：相手が手札に加えた札の窓（確認した）
  { const ce = $('.fan-layer.cpu .cpu-eff-ok'); if (on(ce)) return mk('ce', ce.parentNode, null, ce, null); }
  // 選ぶ扇（手札・墓地・デッキ・除外。捨てる手札を選ぶ時も）：OK＝これを選ぶ（何枚も選ぶ時は、選び終えたら決定）・BACK＝ひとつ戻す・SKIP＝選ばない
  if (fan && fan.layer && fan.layer.isConnected && !fan.layer.classList.contains('done')) {
    const L = fan.layer, q = k => { const e = L.querySelector(k); return on(e) ? e : null; }, pk = q('[data-hnpick]'), fo = q('[data-fanok]'), fs = q('[data-fanskip]'), fu = q('[data-fanundo]');
    const ok = fo && (!pk || fan.sel.length >= fan.req.max) ? fo : pk;
    return mk('fan' + fan.key, L.querySelector('.fan-btns'), fu, ok, fs || (fo && ok !== fo ? fo : null));
  }
  // 場のマス・札を選ぶ（置くマス・リリースする札は BACK＝やめる。効果で選ぶ時は BACK＝ひとつ戻す・OK＝決定・SKIP＝選ばない）
  if (posOn()) return null; // 12-29 案A：特殊召喚の札をマスに置いて選ぶ間は、通常召喚で置いた時と同じ下のボタン（BACK＝ひとつ戻す）
  const tip = $('.zone-tip');
  if (tip && (triPick || actPick)) return mk('tp', null, () => { triPick = null; actPick = null; clearZoneTip(); render(); }, null, null);
  if (tip && mine) { const q = k => { const e = tip.querySelector('[data-fp="' + k + '"]'); return on(e) ? e : null; }; return mk('zp' + S.pending.request.prompt, tip.querySelector('.fp-btns'), und(), q('ok'), q('skip')); }
  // はい／いいえ・2つから選ぶ・札を選んで決定（スマホは詳細の窓が開いている時、PCは右の欄）
  // 札の詳細の窓（スマホ）：召喚する／セットする など。OK＝いちばん上の操作（召喚する）・SKIP＝次の操作（セットする）・BACK＝閉じる（3つ目からは窓の中に残す）
  const dt = $('#detail'), ds = $('#detailSheet'), dOpen = narrow() && !!ds && ds.classList.contains('open');
  if (dt && (dOpen || (mine && !narrow()))) {
    // 先輩 12-30「このような画面の時は無理にボタンを使う必要ないです。窓の中のボタンから選ぶようにして」（残り表215）：
    // 選ぶ物（攻撃先・ダイレクトアタック・召喚・発動・はい／いいえ など）は下の OK・SKIP に割り当てず、窓の中のボタンのまま押す。
    // 下の BACK は「窓を閉じる」だけ（閉じるボタンは窓の中にも残すので、関数で呼ぶ＝隠さない）。OK・SKIP は効かない見た目
    const cl = dOpen ? ds.querySelector('[data-close="detail"]') : null, back = on(cl) ? () => cl.click() : und();
    if (mine) { const A = [...dt.querySelectorAll('[data-ans]')].filter(on), cp = dt.querySelector('#confirmPick');
      if (A.length) return mk('dt' + S.pending.request.prompt, null, back, null, null);
      if (cp) { cp.classList.add('ovm'); return mk('dt' + S.pending.request.prompt, null, back, on(cp) ? cp : null, null); }
      if (dOpen) return mk('dt' + S.pending.request.prompt, null, back, null, null);
    } else if (dOpen) return mk('dc' + selected, null, back, null, null);
  }
  // 3D演出：OK＝早送り（ダブルタップと同じ。lab-skip.js）
  if (R.classList.contains('fx-stage') && globalThis.__fxSkipLive && globalThis.__fxSkipLive()) return { id: 'fx', back: null, ok: () => globalThis.__fxSkipNow && globalThis.__fxSkipNow(), skip: null };
  return null;
}
const ovWinKey = w => (w ? w.id + '|' + (w.back ? 1 : 0) + (w.ok ? 1 : 0) + (w.skip ? 1 : 0) : '');
function ovRun(h) { if (!h) return;
  if (h.nodeType === 1 && !h.isConnected) { const k = !ovWinC ? null : ovWinC.ok === h ? 'ok' : ovWinC.back === h ? 'back' : ovWinC.skip === h ? 'skip' : null; let w = null; try { w = ovWinCtx(); } catch { /* 窓が無い */ } if (w) { ovWinC = w; ovWinK = ovWinKey(w); } h = w && k ? w[k] : null; if (!h) return; } // 167番：窓が同じ形のまま描き直されると、覚えたボタンが外れた古い物になり、楕円のOKを押しても進まなかった（CPUの番が止まる）。押した時に今のボタンを読み直す（12-26 ルール係）
  try { if (typeof h === 'function') h(); else h.click(); } catch (e) { console.error(e); } setTimeout(() => { try { hnBarSync(); } catch { /* 楕円がまだ無い */ } }, 0); }
/** 窓の開け閉めは描き直しの外でも起きる（扇・知らせ・演出）。0.15秒ごとに窓の形だけを見て、変わった時だけ楕円を描き直す */
/** 228番：窓の中の丸（.ov-lg の OK・BACK・SKIP）を押した時。下の楕円の同じボタンと同じ働き（ovRun）を呼ぶ */
function ovLgPress(e) { const t0 = (e.composedPath && e.composedPath()[0]) || e.target, sp = t0 && t0.closest && t0.closest('.ov-lg [data-ovlg]'); /* 卓は影の木（shadowRoot）の中：document から見た e.target は外の箱になるので、押した本物の物を読む */ if (!sp) return; if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
  e.stopPropagation(); e.preventDefault(); let w = null; try { w = ovWinCtx(); } catch { /* 窓が無い */ } if (!w) w = ovWinC; if (!w) return; ovWinC = w; ovWinK = ovWinKey(w);
  const h = w[sp.dataset.ovlg.toLowerCase()]; if (!h) return; fxRec('ovlg', null, { key: sp.dataset.ovlg }); ovRun(h); }
function ovWinWatch() { if (ovWinWatch.on) return; ovWinWatch.on = true; document.addEventListener('click', ovLgPress, true); document.addEventListener('keydown', ovLgPress, true); setInterval(() => { if (document.hidden || !S || ovAsked) return; let k = ''; try { k = ovWinKey(ovWinCtx()); } catch { return; } if (k !== ovWinK) { ovWinK = k; try { hnBarSync(); } catch { /* 任意 */ } } }, 150); }
/** YES のあと（COLO 12-22）：発動できる札が1枚ならそのまま発動。2枚以上なら、確認の上に札の名前のボタンを並べて選ぶ（押した札で発動） */
let yesPickS = null;
function yesActs() {
  if (!S || S.winner !== null || S.pending || !humanActing()) return [];
  const me = actorOf(S), L = activatableList(S, me);
  return L.map(x => { const n = L.filter(y => y.uid === x.uid).length, eff = (SCRIPTS[S.cards[x.uid].code]?.effects || []).find(e => e.id === x.effect); return { ...x, name: defOf(S, x.uid).name + (n > 1 && eff ? '：' + eff.label : '') }; });
}
function yesGo() {
  const L = yesActs();
  if (L.length === 1) { ovYes = false; yesPickS = null; run({ type: 'activate', card: L[0].uid, effect: L[0].effect }); return; }
  if (L.length > 1) { yesPickS = S; render(); }
}
function yesPickSync(root, asked) {
  let el = $('#yesPick');
  const on = !!(asked && ovYes && yesPickS && yesPickS === S);
  if (!on) { if (el) el.remove(); if (yesPickS && yesPickS !== S) yesPickS = null; return; }
  const L = yesActs(); if (L.length < 2) { if (el) el.remove(); return; }
  let key = L.map(x => x.uid + ':' + x.effect).join(',');
  const wide = !narrow(); key += wide ? 'W' : 'N';
  if (el && el.dataset.k === key && el.parentNode === root) return;
  if (!el) { el = document.createElement('div'); el.id = 'yesPick'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', '発動する札を選ぶ');
    el.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.yespick === 'x') { ovYes = false; yesPickS = null; phaseHoldS = null; phaseS = null; render(); return; } // やめる：YES・NO の確認に戻る（線もまた動く）
      const [u, ef] = b.dataset.yespick.split('|'); ovYes = false; yesPickS = null; run({ type: 'activate', card: Number(u), effect: ef }); }); }
  el.dataset.k = key;
  el.style.cssText = (wide ? (() => { const b = $('#board'), q = b && b.getBoundingClientRect(); return 'position:fixed;left:' + (q && q.width ? Math.round(q.left + q.width / 2) + 'px' : '50%') + ';top:42%;transform:translate(-50%,-50%);z-index:97;'; })() : 'position:absolute;left:50%;transform:translateX(-50%);bottom:calc(var(--hn-b, 96px) + 10px);z-index:96;') + 'display:grid;gap:8px;width:min(340px,calc(100% - 24px));padding:12px;border-radius:14px;background:rgba(8,14,30,.94);box-shadow:0 0 0 1px rgba(110,215,255,.55),0 8px 28px rgba(0,0,0,.6)';
  const bs = 'font:800 16px &quot;Zen Kaku Gothic New&quot;,sans-serif;color:#fff;min-height:48px;padding:8px 12px;border-radius:10px;border:1px solid rgba(110,215,255,.7);background:rgba(30,60,110,.9);cursor:pointer';
  el.innerHTML = '<div style="font:800 15px &quot;Zen Kaku Gothic New&quot;,sans-serif;color:#cfefff;text-align:center">発動する札を選ぶ</div>'
    + L.map(x => '<button type="button" data-yespick="' + x.uid + '|' + esc(x.effect) + '" style="' + bs + '">' + esc(x.name) + '</button>').join('')
    + '<button type="button" data-yespick="x" style="' + bs + ';background:rgba(40,40,50,.9);border-color:rgba(255,255,255,.35)">やめる</button>';
  if (el.parentNode !== root) root.appendChild(el);
}
/** チェーンの確認（先輩 12-19）：長押しはなし。左（YES）・右（NO）を押す、または左右へフリックして、チェーンする／しないだけを選ぶ。YES＝光る札（手札・場）をタップして発動、NO＝発動しない */
function ovWire(ov) {
  ov.addEventListener('pointerdown', e => { const b = e.target.closest('.ov-pill button, .ov-c'); if (!b || b.disabled) return; const r = b.getBoundingClientRect(), w = document.createElement('span'); w.className = 'ov-rip';
    if (!b.classList.contains('ov-c')) { w.style.left = (e.clientX - r.left) + 'px'; w.style.top = (e.clientY - r.top) + 'px'; } b.appendChild(w); setTimeout(() => w.remove(), 600); });
  ov.addEventListener('contextmenu', e => e.preventDefault()); ov.addEventListener('selectstart', e => e.preventDefault());
  ov.addEventListener('click', e => { if (e.target.closest('[data-ovgrip]')) { e.stopPropagation(); setView(hvm === 'look' ? 'normal' : 'look', true); } }, true);
  const pill = ov.querySelector('.ov-n .ov-pill'), c = ov.querySelector('.ov-c[data-ovc]');
  let x0 = null, dx = 0, lim = 60;
  const put = v => { dx = Math.max(-lim, Math.min(lim, v)); c.style.setProperty('--kx', dx + 'px'); c.classList.toggle('to-l', dx < -lim * .4); c.classList.toggle('to-r', dx > lim * .4); };
  let ovEat = 0; // YES・NO を押した指の「押した」（click）が、YES・NO が消えた後ろの BACK・END に落ちて「一手戻す」にならないように、すぐ後の1回は食べる（COLO 12-22：YESの後に発動が戻っていた）
  ov.addEventListener('click', e => { if (performance.now() < ovEat && e.target.closest('.ov-n .ov-pill')) { ovEat = 0; e.stopPropagation(); e.preventDefault(); } }, true);
  const stopBlink = () => { clearTimeout(ovBlinkT); c.classList.remove('ov-blink'); };
  const pickBack = () => { ovGaugeStop(); ovEat = performance.now() + 700; put(0); stopBlink(); if (ovWinC && !ovAsked) { ovRun(ovWinC.back); return; } if (pill.dataset.bk === '1') undo(true); }; // BACK（先輩 12-24）：自分が選んだ1つ前の画面へ
  const pickYes = () => { ovGaugeStop(); ovEat = performance.now() + 700; put(0); stopBlink(); ovYes = true; phaseHoldS = S; clearTimeout(phaseT); yesGo(); hnBarSync(); }; // YES（COLO 12-22・作り直し）：線を止めて、発動できる札が1枚ならその場で発動、2枚以上なら名前を選ぶ窓。伏せ札を探して押す手順・手札を下げる動きは無くした // // YES＝2.5秒の線は止める。使える札が手札に無い（場の伏せ札）時は、手札を下げて卓を見る形に（背の低い画面で、手札が伏せ札を隠すため） // 使える札が手札にある時だけ手札を上げる（場の伏せ札なら、真上のまま光る札を押す）
  const pickNo = () => { ovGaugeStop(); ovEat = performance.now() + 700; put(0); stopBlink(); if (ovWinC && !ovAsked) { ovRun(ovWinC.skip); return; } ovYes = false; $('#goBtn')?.click(); setTimeout(hnBarSync, 0); };
  ovPickNo = pickNo; // ゲージが回り切った時は SKIP と同じ（先輩 12-26）
  pill.addEventListener('pointerdown', e => { if (!pill.classList.contains('ov-direct')) return; x0 = e.clientX; lim = Math.max(40, pill.clientWidth / 2 - 56); pill.setPointerCapture(e.pointerId); c.classList.add('drag'); e.preventDefault(); });
  pill.addEventListener('pointermove', e => { if (x0 !== null) put(e.clientX - x0); });
  pill.addEventListener('pointerup', e => { if (x0 === null) return; const mv = e.clientX - x0, r = pill.getBoundingClientRect(); x0 = null; c.classList.remove('drag');
    put(0); if (Math.abs(mv) >= 24) return; // 先輩 12-24：左＝BACK・右＝SKIP のタップだけ（払いはやめた。払いで戻ってしまわないように）
    if (e.clientX < r.left + r.width / 2) pickBack(); else pickNo(); });
  pill.addEventListener('pointercancel', () => { x0 = null; c.classList.remove('drag'); put(0); });
  c.addEventListener('click', e => { if (!c.classList.contains('ov-win')) return; e.stopPropagation(); e.preventDefault(); if (c.disabled || !ovWinC) return; stopBlink(); ovRun(ovWinC.ok); }, true); // 152番：窓の間の真ん中＝OK
  c.addEventListener('click', e => { if (!c.classList.contains('ov-chainq') || c.disabled) return; e.stopPropagation(); e.preventDefault(); pickYes(); }, true); // 真ん中＝CHAIN（チェーンする・先輩 12-24）
  c.addEventListener('keydown', e => { if (!pill.classList.contains('ov-direct')) return; if (e.key === 'ArrowLeft') pickBack(); else if (e.key === 'ArrowRight') pickNo(); });
}
function hnBarSync() {
  if (!HN) return;
  const root = $('.droot'); if (!root) return;
  const nar = narrow(), look = nar && root.classList.contains('hv-look');
  root.classList.add('hn-holo'); root.classList.toggle('hn-nar', nar); if (!BO) root.classList.remove('btn-oval');
  let bar = $('#hnBar');
  if (!bar) {
    bar = document.createElement('div'); bar.id = 'hnBar';
    bar.innerHTML = '<div class="hb-chain" hidden><div class="hb-sw" role="group" aria-label="チェーンのスライドスイッチ：左へスライドでチェーンする、右へスライドでチェーンしない">'
      + '<button type="button" class="hb-sl" data-hn="chain" aria-label="チェーンする"><span aria-hidden="true">◀</span> CHAIN</button>'
      + '<button type="button" class="hb-knob" aria-label="つまみ：左へスライドでチェーンする、右へスライドでチェーンしない"><span aria-hidden="true">◀ ▶</span></button>'
      + '<button type="button" class="hb-sr" data-hn="pass" aria-label="チェーンしない">PASS <span aria-hidden="true">▶</span></button></div></div>'
      + '<div class="hb-sys">'
      + '<button type="button" class="hb" data-hn="stop" aria-label="一時停止"><b>⏸</b></button>'
      + '<button type="button" class="hb" data-hn="undo" aria-label="一手戻す"><b>↶</b></button>'
      + '<button type="button" class="hb" data-hn="auto" aria-label="自動パスの入り切り"><b>AUTO</b><i>ON</i></button>'
      + '<button type="button" class="hb" data-hn="log" aria-label="記録（ログ）"><b>LOG</b></button>'
      + '<button type="button" class="hb" data-hn="menu" aria-label="メニュー"><b>MENU</b></button>'
      + '<button type="button" class="hb" data-hn="exit" aria-label="対戦を終わる" hidden><b>EXIT</b></button>'
      + '<button type="button" class="hb hb-bad" data-hn="surrender" aria-label="降参" hidden><b>SURRENDER</b></button></div>'
      + '<div class="hb-main" hidden><button type="button" class="hb hb-go" data-hn="go"><b>NEXT</b><small></small></button><button type="button" class="hb hb-end" data-hn="end" hidden><b>END</b><small></small></button></div>';
    hnSwitchWire(bar);
  }
  const host = nar ? root : ($('#dock') || root);
  if (bar.parentNode !== host) host.appendChild(bar);
  bar.dataset.view = look ? 'look' : 'normal';
  const dlg = $('#askDlg'), asked = !!(dlg && !dlg.hidden && dlg.classList.contains('hnb'));
  const ch = bar.querySelector('.hb-chain'); ch.hidden = !asked;
  const gb = $('#goBtn'), eb = $('#endBtn'), dk = $('#dock'), gw = bar.querySelector('.hb-main');
  const can = !asked && !!gb && !gb.disabled && !gb.hidden && !!dk && dk.classList.contains('free') && !(S && (S.pending || S.winner !== null));
  gw.hidden = !can;
  if (can) {
    const g = bar.querySelector('[data-hn="go"]'), e = bar.querySelector('[data-hn="end"]');
    g.querySelector('small').textContent = (gb.firstChild ? gb.firstChild.textContent : gb.textContent).trim();
    const showEnd = !!eb && !eb.hidden; e.hidden = !showEnd;
    if (showEnd) { const armed = eb.classList.contains('armed'); e.classList.toggle('armed', armed); e.querySelector('small').textContent = armed ? 'もう1回押す' : 'ターンを終える'; }
  }
  const sys = bar.querySelector('.hb-sys'); sys.hidden = !(look || (!can && !asked)); // 手札の形で NEXT・END が出ている間は、それだけ（先輩 12-18）。卓の形・相手の番は記号と英語のボタン
  // NEXT＝次のフェイズへ：M1 なら「バトルへ」（元の画面ではフェイズのボタンの段にある）。無ければ元の進むボタン
  hnNext = null;
  if (can) { const nb = [...ROOT.querySelectorAll('#phaseBtns .btn')].find(x => { try { const j = JSON.parse(x.dataset.act || '{}'); return j.type === 'nextPhase' && j.to === 'battle'; } catch { return false; } });
    if (nb) { hnNext = nb; bar.querySelector('[data-hn="go"] small').textContent = nb.textContent.trim(); } }
  { const xb = $('#exitBtn'), xe = bar.querySelector('[data-hn="exit"]'); if (xb && xe) xe.hidden = xb.hidden; }
  const q = k => bar.querySelector('[data-hn="' + k + '"]');
  const sb = $('#stopBtn'), tb = q('stop'); if (sb) { tb.hidden = sb.hidden; tb.setAttribute('aria-pressed', sb.getAttribute('aria-pressed') || 'false'); tb.firstChild.textContent = sb.getAttribute('aria-pressed') === 'true' ? '▶' : '⏸'; tb.setAttribute('aria-label', sb.getAttribute('aria-pressed') === 'true' ? '再開（一時停止中）' : '一時停止'); }
  const ub = q('undo'); if (ub) ub.disabled = netMode() || !history.length;
  const ap = $('#autoPassBtn'), ab = q('auto'); if (ap) { ab.hidden = ap.hidden; ab.querySelector('i').textContent = ap.dataset.st === '切' ? 'OFF' : 'ON'; ab.setAttribute('aria-pressed', ap.getAttribute('aria-pressed') || 'true'); }
  const sd = $('#surrenderDock'), sg = q('surrender'); if (sd) { sg.hidden = sd.hidden; const armed = sd.classList.contains('armed'); sg.classList.toggle('armed', armed); sg.firstChild.textContent = armed ? 'AGAIN?' : 'SURRENDER'; }
  if (BO) { let w = null; try { w = asked ? null : ovWinCtx(); } catch (e) { console.warn('[152]', e); } ovWinC = w; ovWinK = ovWinKey(w); if (!w) delete root.dataset.ovw; }
  if (BO) ovSync(root, bar, nar, root.classList.contains('hv-look'), can, asked, eb); else root.style.setProperty('--hn-b', (nar ? (bar.offsetHeight || 46) : 0) + 'px');
}
/** CHAIN のスライドスイッチ：つまみを左へ引くとチェーンする、右へ引くとチェーンしない。印（CHAIN・PASS）を押すだけでも選べる（PCも同じ） */
function hnSwitchWire(bar) {
  const sw = bar.querySelector('.hb-sw'), knob = bar.querySelector('.hb-knob'); if (!sw || !knob) return;
  let x0 = null, dx = 0, lim = 1;
  const put = v => { dx = Math.max(-lim, Math.min(lim, v)); knob.style.setProperty('--kx', dx + 'px'); knob.classList.toggle('to-l', dx < -lim * .35); knob.classList.toggle('to-r', dx > lim * .35); };
  knob.addEventListener('pointerdown', e => { x0 = e.clientX; lim = Math.max(20, (sw.clientWidth - knob.offsetWidth) / 2 - 4); knob.setPointerCapture(e.pointerId); knob.classList.add('drag'); e.preventDefault(); });
  knob.addEventListener('pointermove', e => { if (x0 !== null) put(e.clientX - x0); });
  const end = () => {
    if (x0 === null) return; x0 = null; knob.classList.remove('drag');
    const pick = dx < -lim * .6 ? 'chain' : dx > lim * .6 ? 'pass' : null;
    put(0);
    if (pick) setTimeout(() => bar.querySelector('[data-hn="' + pick + '"]')?.click(), 120);
  };
  knob.addEventListener('pointerup', end); knob.addEventListener('pointercancel', end);
  knob.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') { e.preventDefault(); bar.querySelector('[data-hn="chain"]')?.click(); } else if (e.key === 'ArrowRight') { e.preventDefault(); bar.querySelector('[data-hn="pass"]')?.click(); } });
}
/** ?hand=new：相手の手札を、卓（#board の3D）の奥の端に立てた扇にする。右端が一番手前（&oppfan=left で左端が手前）。中身は見えない（裏） */
function hnOppFan() {
  const bd = $('#board'); if (!bd || !S) return;
  bd.querySelectorAll('.hn-ofan').forEach(e => e.remove());
  const n = S.players[OPP()].hand.length - (drawHold && drawHold.p === OPP() ? drawHold.uids.length : 0) - new Set(searchHeld(OPP())).size; if (n <= 0) return;
  layJob('ofan', 1, () => bd.clientWidth, bw => { if (bd.isConnected) hnOppFanPut(bd, n, bw); }); // 卓の幅は描き直しの終わりにまとめて読む（残り表5・7）
}
function hnOppFanPut(bd, n, bw) {
  bd.querySelectorAll('.hn-ofan').forEach(e => e.remove());
  const ow = bw * (narrow() ? .128 : .065), oh = ow * 86 / 59;
  const wrap = document.createElement('div'); wrap.className = 'hn-ofan'; wrap.style.top = oppRise ? '30%' : oppBaseTop();
  // 先輩の3つの条件（12-18）：①手札は扇型 ②相手にとって左が奥・右が手前（先輩から見て左の札ほど手前）③プレイマットに対して垂直に立つ（卓と同じ3D座標の中）
  // 確認用：&oppord=top で逆（先輩から見て右の札ほど手前）。&oppfan=left も同じ（逆）
  const flip = HN_OPPFAN === 'left' || new URLSearchParams(location.search).get('oppord') === 'top';
  const dir = flip ? 1 : -1;                                   // dir=-1：先輩から見て左ほど手前
  for (let k = 0; k < n; k++) {
    const t = n > 1 ? k / (n - 1) - .5 : 0, c = document.createElement('span'); c.className = 'hn-oc'; wrap.appendChild(c);
    const rot = t * (n - 1) * 16;                              // ①要（札の下）を中心に、少しずつ回って開く
    const depth = dir * t * (n - 1) * 2;                       // ②手前（先輩側＝盤の下方向）へのずれ。垂直な面を前後に重ねる
    Object.assign(c.style, { width: ow + 'px', height: oh + 'px', left: -ow / 2 + 'px', top: -oh + 'px', transformOrigin: '50% 100%',
      transform: 'translate3d(' + (t * (n - 1) * ow * .22).toFixed(1) + 'px, ' + depth.toFixed(1) + 'px, ' + (oh * (narrow() ? .6 : .3)).toFixed(1) + 'px) rotateX(-75deg) rotateZ(' + rot.toFixed(1) + 'deg)' }); // ③rotateX(-90deg)＝マットに垂直
  }
  bd.appendChild(wrap);
}
let oppRise = false;
/** 相手の扇の置き場（盤の高さに対する割合）。マットを奥へ伸ばした分（12-18）、マットの縁より上に浮かせる */
function oppBaseTop() { return narrow() ? '2%' : '-4%'; }
function closeFan() { if (fan) { if (fan.restore) fan.restore(); fan.layer.remove(); fan = null; } }
function openFan() {
  layNow(); // 手札・山の場所を測る前に、まとめていた寸法の仕事を済ませる
  const r = S.pending.request, key = JSON.stringify([S.step, r.prompt, r.options, S.pending.answers.length]);
  if (fan && fan.key === key) return;
  closeFan(); toastDropNo();
  if (isTopReveal(r)) { openTopReveal(r, key); return; }
  const p = r.player, src = fanSrc(r), all = src === 'hand' ? (sortsHand(p) ? sortHand(S, S.players[p].hand) : [...S.players[p].hand]) : sortForFan(r.options);
  const both = src === 'pile' && new Set(all.map(u => S.cards[u].owner)).size > 1; // 残り表220：自分と相手の両方の札から選ぶ時（死者蘇生など）は、自分の札を左・相手の札を右にまとめ、札ごとに「自分の墓地」「相手の墓地」の印を付ける
  if (both) all.sort((a, b) => (S.cards[a].owner === p ? 0 : 1) - (S.cards[b].owner === p ? 0 : 1));
  const layer = document.createElement('div');
  layer.className = 'fan-layer';
  const range = r.min === r.max ? `${r.min}枚選ぶ` : `${r.min}〜${r.max}枚選ぶ`;
  const pickFx = src === 'deck' && r.max === 1 && (S.chain || []).some(l => ['terra', 'foolish'].includes(sigKey(defOf(S, l.uid).name)) && has3D(defOf(S, l.uid)));
  layer.innerHTML = `<div class="fan-head"><b>${esc(r.prompt)}</b><span>${src === 'hand' ? `手札 ${all.length}枚から${range}（明るいカードが選べます）` : `${all.length}枚から${range}（1回目で効果、もう1回で決定）`}</span></div><div class="fan-area"></div>`
    + `<div class="fan-btns">${history.length ? '<button class="btn ghost" data-fanundo aria-label="ひとつ戻す">↶ ひとつ戻す</button>' : ''}${r.min === 0 ? '<button class="btn" data-fanskip>選ばない</button>' : ''}${r.max > 1 ? '<button class="btn primary" data-fanok disabled>決定</button>' : ''}</div>`;
  $('.droot').appendChild(layer);
  const area = layer.querySelector('.fan-area');
  area.innerHTML = all.map(u => fanCardHtml(u, false)).join('');
  const els = [...area.children];
  if (both) els.forEach(el => { const c = S.cards[Number(el.dataset.fan)], mine = c.owner === p; el.insertAdjacentHTML('beforeend', `<i class="own-tag ${mine ? 'own' : 'foe'}">${mine ? '自分' : '相手'}</i>`); });
  els.forEach(el => { if (!r.options.includes(Number(el.dataset.fan))) el.classList.add('dim'); }); // 並べて選ぶ画面（扇）には、ダイヤの印は出さない（先輩 12-21：ダイヤは卓の上の札・マスを選ぶ時だけ）
  // 引いた直後に手札から選ぶ時（暗黒界の取引など）：引いたカードを右、残りの手札を左の扇に置く
  const fresh = src === 'hand' && recentAdd && recentAdd.p === p ? recentAdd.uids.filter(u => all.includes(u)) : [];
  recentAdd = null;
  if (fresh.length) {
    const elOf = u => els.find(el => Number(el.dataset.fan) === u);
    const kept = all.filter(u => !fresh.includes(u)).map(elOf), added = fresh.map(elOf);
    added.forEach(el => el.classList.add('new'));
    area.append(...kept, ...added);
    layoutHandAdd(area, kept, added);
  } else layoutFan(area, els, src === 'hand' || els.length <= 12);
  fan = { key, layer, sel: [], req: r, p, src, pickFx };
  if (HN) { hnFan(layer, area, els); return; }
  if (pickFx) { const tip = layer.querySelector('.fan-head span'); if (tip) tip.textContent = narrow() ? `${els.length}枚から選ぶ（1回目で効果、もう1回で決定）` : `${els.length}枚から選ぶ`; }
  // 山札（または手札）の場所から、カードが扇の形に開く
  const from = src === 'hand' ? handEl(p) : pileEl(p, 'deck');
  if (src !== 'hand') glowPile(p);
  const opened = from ? flyIn(els, centerOf(rectOf(from))) : Promise.resolve();
  // デッキ・墓地などから選ぶ時は、扇のまま選ぶ（先輩 12-04：横に送る形にしない）
  if (src !== 'hand') return;
  // 開き終わったら、選べるカードを下の段にまとめる（押しやすいように）
  if (src !== 'hand' && els.some(el => el.classList.contains('dim'))) opened.then(() => {
    if (!fan || fan.layer !== layer) return;
    const picks = sortForFan(els.filter(el => !el.classList.contains('dim')).map(el => Number(el.dataset.fan))).map(uid => els.find(el => Number(el.dataset.fan) === uid));
    const rest = els.filter(el => el.classList.contains('dim'));
    // 下の列へ：今の位置を覚えてから移し、そこから飛んでくるように動かす（FLIP）
    const row = document.createElement('div'); row.className = 'fan-pick';
    layer.insertBefore(row, layer.querySelector('.fan-btns'));
    const before = picks.map(el => el.getBoundingClientRect());
    picks.forEach(el => { el.style.left = ''; el.style.top = ''; el.style.width = ''; el.style.zIndex = ''; row.appendChild(el); });
    picks.forEach((el, i) => { const r = el.getBoundingClientRect(), b = before[i]; el.animate([{ transform: `translate(${b.left - r.left}px,${b.top - r.top}px) scale(${b.width / r.width}) rotate(${el.dataset.rot || 0}deg)` }, { transform: 'none' }], { duration: fanDur(520), delay: fanDur(i * 50), easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }); });
    area.classList.add('sorting');
    layoutFan(area, rest);
    setTimeout(() => area.classList.remove('sorting'), 600);
    const tip = layer.querySelector('.fan-head span'); if (tip && narrow()) tip.textContent = '下に並んだカードから選べます（1回目で効果、もう1回で決定）';
  });
}
/* ---------- デッキの上から何枚かをめくって1枚選ぶ（強欲で謙虚な壺など） ----------
 * 背景は発動の時から続く渦（左＝濃い緑と黒・右＝薄緑と白）で、デッキから裏側のカードがパラパラと画面の中央へ出てくる。
 * 右のカードから順に表になり、1枚をタップして選ぶ。長押しでカードの効果を見られる */
function isTopReveal(r) {
  if (!r || r.kind !== 'cards' || r.max !== 1 || r.options.length > 3 || r.options.length < 2) return false;
  const deck = S.players[r.player].deck, top = deck.slice(-r.options.length);
  return r.options.every(u => top.includes(u));
}
function openTopReveal(r, key) {
  const p = r.player;
  const layer = document.createElement('div');
  layer.className = 'fan-layer topreveal';
  layer.innerHTML = `<div class="fan-head"><b>${esc(r.prompt)}</b><span>デッキの上の${r.options.length}枚から1枚選ぶ（タップで選ぶ・長押しで効果）</span></div>`
    + `<div class="hb-row"></div><div class="fan-btns">${history.length ? '<button class="btn ghost" data-fanundo aria-label="ひとつ戻す">↶ ひとつ戻す</button>' : ''}</div>`;
  $('.droot').appendChild(layer);
  const row = layer.querySelector('.hb-row');
  const order = [...r.options]; // デッキの一番上から順に左へ
  const els = order.map(u => {
    const d = defOf(S, u), w = document.createElement('span');
    w.className = 'hb-card'; w.dataset.fan = String(u);
    w.innerHTML = `<span class="hb-flip"><span class="${faceCls(d)} hb-face">${faceImg(u, d)}</span><span class="card back hb-back"></span></span>`;
    row.appendChild(w); return w;
  });
  fan = { key, layer, sel: [], req: r, p, src: 'deck', top: true, ready: false };
  const deck = pileEl(p, 'deck'), from = deck ? centerOf(rectOf(deck)) : { x: innerWidth / 2, y: innerHeight };
  glowPile(p);
  // デッキからパラパラと中央へ
  els.forEach((el, i) => {
    const c = centerOf(rectOf(el));
    el.animate([{ transform: `translate(${from.x - c.x}px,${from.y - c.y}px) scale(.45) rotate(${-12 + i * 6}deg)`, opacity: .3 }, { transform: 'none', opacity: 1 }],
      { duration: fanDur(480), delay: fanDur(i * 170), easing: 'cubic-bezier(.2,.8,.25,1)', fill: 'backwards' });
  });
  // 右のカードから順に表になる
  const start = fanDur(480 + (els.length - 1) * 170 + 250);
  [...els].reverse().forEach((el, i) => setTimeout(() => { el.querySelector('.hb-flip').classList.add('up'); if (i === els.length - 1 && fan && fan.layer === layer) fan.ready = true; }, start + fanDur(i * 260)));
  // 長押しで効果
  let lp = null;
  layer.addEventListener('pointerdown', e => {
    const el = e.target.closest('.hb-card'); if (!el) return;
    clearTimeout(lp?.t);
    lp = { el, x: e.clientX, y: e.clientY, t: setTimeout(() => { lp.fired = true; fanPeek(el, Number(el.dataset.fan)); const h = layer.querySelector('.fan-hint'); if (h) h.textContent = 'タップで手札に加えます'; }, LONG_PRESS_MS) };
  });
  layer.addEventListener('pointermove', e => { if (lp && Math.hypot(e.clientX - lp.x, e.clientY - lp.y) > 10) clearTimeout(lp.t); });
  layer.addEventListener('pointerup', () => { if (lp) clearTimeout(lp.t); });
  layer.addEventListener('click', e => {
    const el = e.target.closest('.hb-card'); if (!el) return;
    e.stopPropagation();
    if (lp && lp.fired) { lp = null; return; }
    if (!fan || !fan.ready) return;
    fanFinish([Number(el.dataset.fan)]);
  });
}
/** ?hand=new：扇のまま、ずいっと前に出て、横に送れる。真ん中の札が大きく映り、効果が読める */
const FAN_STEP = .84; // 選ぶ扇の札の間（札の幅に対して）。135番：全部の札の間を等しく
function hnFan(layer, area, els) {
  layer.classList.add('hn');
  const ids = els.map(el => Number(el.dataset.fan)), n = els.length, opts = fan.req.options, mine = fan.req;
  let cf = Math.max(0, ids.findIndex(u => opts.includes(u))), moved = false, drag = null;
  const info = document.createElement('div'); info.className = 'hn-info'; info.setAttribute('aria-live', 'polite');
  layer.insertBefore(info, layer.querySelector('.fan-btns'));
  const btns = layer.querySelector('.fan-btns');
  btns.insertAdjacentHTML('afterbegin', '<button class="btn go" data-hnpick>選択</button>');
  const cw = () => (narrow() ? 78 : 96);
  const cur = () => Math.max(0, Math.min(n - 1, Math.round(cf)));
  // 先輩 12-24「墓地のカード選択の時本当にスクロールしづらい」：払いの間は transform だけを毎コマ変える（幅・位置・字の大きさは、大きさが変わる時だけ）
  let laidW = -1;
  function place() {
    const w = area.clientWidth, c = cw(), ch = c * 86 / 59, step = c * FAN_STEP; // 135番（先輩 15:00）：札の間を等しく（どれだけ長く引いても、札が指と1:1で付いてくる）
    if (laidW !== w + c) {
      laidW = w + c;
      els.forEach(el => { el.style.width = c + 'px'; el.style.left = (w / 2 - c / 2) + 'px'; el.style.top = (ch * .55) + 'px'; el.style.fontSize = (c / 8).toFixed(1) + 'px'; });
      area.style.height = (ch * 1.95 + 40) + 'px';
    }
    els.forEach((el, i) => {
      const d = i - cf, ad = Math.abs(d), s = 1 + .6 * Math.max(0, 1 - ad), x = d * step; // 真ん中の大きさは少し平らに（1.95→1.6倍）
      // 先輩 15:35「真ん中の札が両隣の下になっている」：真ん中をいちばん手前、外へ行くほど奥。z-index に加えて奥行き（translateZ）でも並べる（iPhone は立体の中で奥行きの順に描く・残り表130と同じ形）。毎コマ place で並べ直すので、払って真ん中が変わればすぐ変わる
      el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + (ad * ad * 2.5).toFixed(1) + 'px) translateZ(' + Math.max(0, 40 - ad * 2).toFixed(2) + 'px) rotate(' + Math.max(-45, Math.min(45, d * 6)).toFixed(1) + 'deg) scale(' + s.toFixed(3) + ')';
      el.style.setProperty('z-index', String(1000 - Math.round(ad * 10)), 'important'); // 指を離した後も残る :hover・.peek の z-index:80 !important（duel-ui.js）で、真ん中の札が両隣の下になっていた。札ごとの順を !important で決める
    });
  }
  function show() {
    const i = cur(), u = ids[i], d = defOf(S, u), ok = opts.includes(u);
    const where = fan.src === 'pile' ? (S.cards[u].owner === fan.p ? (els.some(e => e.querySelector('.own-tag')) ? '自分の' : '') : '相手の') + ({ gy: '墓地', banished: '除外', extra: 'EXデッキ', hand: '手札', deck: '山札', mzone: '場', emz: '場' }[S.cards[u].zone] || '') + '・' : '';
    info.innerHTML = '<b>' + esc(d.name) + '</b><small>' + where + esc(cardTypeText(d)) + '　（' + (i + 1) + ' / ' + n + '）</small><p>' + esc(d.text || '') + '</p>';
    scrollMore(info.querySelector('p')); // 残り表39：説明が欄の中でスクロールする時は、下の端をぼかす
    const pb = btns.querySelector('[data-hnpick]');
    if (pb) { pb.disabled = !ok; pb.textContent = !ok ? '選べません' : fan.sel.includes(u) ? '選ぶのをやめる' : mine.max > 1 ? '選択' : 'これを選ぶ'; }
    fan.peek = u;
  }
  // 3Dの演出の霧（キャンバス）と、ふだんの手札の扇は、選ぶ間は消す（扇が2つ重ならない・暗くならない）。閉じたら戻す
  const hid = [];
  const hide = el => { if (el) { hid.push([el, el.style.visibility]); el.style.visibility = 'hidden'; } };
  ROOT.querySelectorAll('canvas').forEach(c => { if (!c.classList.contains('panelmat') && !c.classList.contains('table3d')) hide(c); });
  const hnd = fan.src === 'hand' ? handEl(fan.p) : null; let dy0 = 90;
  if (hnd) { const hr = rectOf(hnd), ar = rectOf(area); dy0 = Math.max(40, hr.top + hr.height / 2 - (ar.top + ar.height / 2)); hide(hnd); }
  fan.restore = () => { hid.forEach(([el, v]) => { el.style.visibility = v; }); };
  layer.style.background = 'rgba(6,20,14,.5)';
  place(); show();
  area.animate([{ transform: 'translateY(' + dy0 + 'px) scale(.8)', opacity: .4 }, { transform: 'none', opacity: 1 }], { duration: fanDur(380), easing: 'cubic-bezier(.2,.9,.25,1)' });
  const go = i => glide(Math.max(0, Math.min(n - 1, i)));
  // 先輩 12-21「この画面全然スクロールできない」：iPhoneでは、指が少し動いた所でブラウザが『ページを動かす操作』として取り上げ、札が動く前に操作が打ち切られていた。横の払いはこの面が受けると先に伝え（縦の動きだけブラウザに残す）、動き始めたら指をこの面でつかまえて離すまで追う
  area.style.touchAction = 'pan-y';
  // 先輩 12-24「墓地のカード選択の時本当にスクロールしづらい」：前は1回の払いで2枚まで・払う速さに関係なく同じ・遊び14pxの後に札が跳んだ。
  // 今は：指に付いてくる（真ん中の札が指と同じだけ動く）→ 離した時の速さで何枚も進み（すべり）→ 札1枚ずつにぴたっと止まる。端では少しだけ引けて戻る。動かすのは transform だけ
  const PX = () => cw() * FAN_STEP; // 札1枚ぶんの長さ（place の x と同じ。間が等しいので、指が動いた分だけ札も動く）
  let anim = 0, aim = 0;
  const stopAnim = () => { if (anim) { cancelAnimationFrame(anim); anim = 0; area.classList.remove('drag'); } };
  const glide = to => { // cf を to まで、ゆっくり止まる形で動かす（毎コマ place）
    stopAnim(); aim = to; const from = cf, dist = to - from; if (Math.abs(dist) < .001) { cf = to; place(); show(); return; }
    const dur = fanDur(Math.min(620, 220 + 70 * Math.abs(dist))), t0 = performance.now();
    area.classList.add('drag');
    const tick = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3); cf = from + dist * e; place(); if (fan.peek !== ids[cur()]) show(); if (k < 1) anim = requestAnimationFrame(tick); else { anim = 0; cf = to; area.classList.remove('drag'); place(); show(); } };
    anim = requestAnimationFrame(tick);
  };
  const band = v => (v < 0 ? v * .3 : v > n - 1 ? n - 1 + (v - n + 1) * .3 : v); // 端を越えた分は3割だけ動く
  area.addEventListener('pointerdown', e => { const was = !!anim; stopAnim(); drag = { x: e.clientX, c0: cf, id: e.pointerId, pts: [{ t: e.timeStamp, x: e.clientX }], was }; moved = false; });
  area.addEventListener('pointermove', e => {
    if (!drag) return; const dx = e.clientX - drag.x;
    if (!moved && Math.abs(dx) > 8) { moved = true; drag.x = e.clientX; area.classList.add('drag'); try { area.setPointerCapture(drag.id); } catch { /* つかめなくても、今までどおり追う */ } }
    drag.pts.push({ t: e.timeStamp, x: e.clientX }); if (drag.pts.length > 8) drag.pts.shift();
    if (moved) { cf = band(drag.c0 - (e.clientX - drag.x) / PX()); place(); if (fan.peek !== ids[cur()]) show(); }
  });
  const end = e => {
    if (!drag) return; const d = drag; drag = null;
    if (!moved) { area.classList.remove('drag'); if (d.was) { moved = true; setTimeout(() => { moved = false; }, 60); glide(Math.max(0, Math.min(n - 1, Math.round(cf)))); } return; } // すべっている途中に指を置いた時は、止めるだけ（札は選ばない）
    // 離す前の約0.1秒の指の速さ（px/ms）。速いほど遠くへすべる
    const t = (e && e.timeStamp) || performance.now(), pts = d.pts.filter(p => t - p.t < 110), a = pts[0], b = pts[pts.length - 1];
    const v = a && b && b.t > a.t ? (b.x - a.x) / (b.t - a.t) : 0;
    let to = Math.round(cf - (Math.abs(v) < .25 ? 0 : v * 450) / PX()); // iPhone のすべりと同じくらい（速さ×約0.45秒ぶん進む）。ゆっくり引いた時はすべらない
    if (Math.abs(v) > .3 && to === Math.round(d.c0)) to -= Math.sign(v); // 短くても速く払ったら、少なくとも1枚は進む
    else if (to === Math.round(d.c0) && Math.abs(cf - d.c0) > .3) to += Math.sign(cf - d.c0); // 即時修正担当：ゆっくりでも札の3割より多く引いたら、その向きに1枚（引いたのに戻る、をなくす）
    to = Math.max(0, Math.min(n - 1, to));
    glide(to); setTimeout(() => { moved = false; }, 60);
  };
  area.addEventListener('pointerup', end); area.addEventListener('pointercancel', end); area.addEventListener('pointerleave', e => { if (drag && !moved) end(e); });
  // PC：ホイール（縦・横）で1枚ずつ送る。トラックパッドの細かい量はためて、60ごとに1枚
  let wacc = 0, wT = 0;
  area.addEventListener('wheel', e => {
    const dv = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (!dv) return;
    e.preventDefault(); wacc += e.deltaMode === 1 ? dv * 40 : dv; clearTimeout(wT); wT = setTimeout(() => { wacc = 0; }, 250);
    let k = 0; while (Math.abs(wacc) >= 60) { k += Math.sign(wacc); wacc -= Math.sign(wacc) * 60; }
    if (k) { const base = anim ? aim : cur(); glide(Math.max(0, Math.min(n - 1, base + k))); }
  }, { passive: false });
  fan.hn = {
    tap(u) { if (moved) return; const i = ids.indexOf(u); if (i !== cur()) { go(i); return; } if (opts.includes(u)) { fanPick(u); show(); } },
    pick() { const u = ids[cur()]; if (opts.includes(u)) { fanPick(u); show(); } },
  };
}
/** 選ぶ画面の「もう一度押すと〜」の言葉：選ぶ目的（案内文）に合わせる */
function pickVerb(prompt) {
  return /特殊召喚/.test(prompt) ? '特殊召喚します' : /捨て/.test(prompt) ? '捨てます' : /除外/.test(prompt) ? '除外します' : /墓地へ送|墓地に送/.test(prompt) ? '墓地へ送ります' : /デッキ.*(戻|置)/.test(prompt) ? 'デッキに戻します' : /手札に加/.test(prompt) ? '手札に加えます' : '選びます';
}
/** 山札を広げている時に、押したカードの効果を見せる（もう一度押すと選ぶ） */
function fanPeek(el, u) {
  if (!fan) return;
  fan.peek = u;
  fan.layer.querySelectorAll('[data-fan]').forEach(x => x.classList.toggle('peek', x === el));
  let box = fan.layer.querySelector('.fan-info');
  if (!box) { box = document.createElement('div'); box.className = 'fan-info'; box.setAttribute('aria-live', 'polite'); fan.layer.insertBefore(box, fan.layer.querySelector('.fan-pick') || fan.layer.querySelector('.fan-btns')); }
  const d = defOf(S, u), ok = fan.req.options.includes(u);
  const where = fan.src === 'pile' ? `${S.cards[u].owner === fan.p ? '' : '相手の'}${{ gy: '墓地', banished: '除外', extra: 'EXデッキ', hand: '手札', deck: '山札', mzone: '場', emz: '場' }[S.cards[u].zone] || ''}・` : '';
  box.innerHTML = `<b>${esc(d.name)}</b><small>${where}${esc(cardTypeText(d))}</small><p>${esc(d.text || '')}</p><span class="fan-hint">${ok ? `${fan.car ? 'このカードを押すと' : 'もう一度押すと'}${fan.req.max > 1 ? (fan.sel.includes(u) ? '選ぶのをやめます' : '選びます') : pickVerb(fan.req.prompt)}` : 'このカードは選べません'}</span>`;
  scrollMore(box.querySelector('p')); // 残り表39：説明が欄の中でスクロールする時は、下に続きがあると分かるよう下の端をぼかす
}
function fanPick(u) {
  if (!fan || !fan.req.options.includes(u)) return;
  const r = fan.req;
  if (r.max === 1) { fanFinish([u]); return; }
  fan.sel = fan.sel.includes(u) ? fan.sel.filter(x => x !== u) : fan.sel.length < r.max ? [...fan.sel, u] : fan.sel;
  fan.layer.querySelectorAll('[data-fan]').forEach(el => el.classList.toggle('picked', fan.sel.includes(Number(el.dataset.fan))));
  const ok = fan.layer.querySelector('[data-fanok]');
  if (ok) ok.disabled = !(fan.sel.length >= r.min && fan.sel.length <= r.max);
}
/** 選んだカードを行き先（手札・墓地・場）へ飛ばし、残りを山札に戻してから答える */
async function fanFinish(sel) {
  if (!fan || fan.busy) return;
  fan.busy = true;
  const r = fan.req, p = fan.p, layer = fan.layer;
  layer.classList.add('done');
  if (fan.pickFx) { // テラ・フォーミング／おろかな埋葬：行き先へは飛ばさない（このあと3Dの演出で見せる）
    layer.querySelectorAll('[data-fan]').forEach(el => { if (sel.includes(Number(el.dataset.fan))) el.classList.add('picked'); });
    await layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: fanDur(260), delay: fanDur(160), fill: 'forwards' }).finished;
    closeFan();
    fanDoneUids = new Set(sel);
    run({ type: 'answer', value: sel });
    return;
  }
  if (fan.src === 'pile') { // 墓地・除外などから：選んだ扇を閉じて、あとはいつもの移動・召喚の演出にまかせる
    layer.querySelectorAll('[data-fan]').forEach(el => { if (sel.includes(Number(el.dataset.fan))) el.classList.add('picked'); });
    await layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: fanDur(260), delay: fanDur(160), fill: 'forwards' }).finished;
    closeFan();
    run({ type: 'answer', value: sel });
    return;
  }
  // 手札断殺・暗黒界の取引：選んだ手札は専用演出で見せるので、ここでは飛ばさない
  // 墓地へ送る札も同じ：選んだ後は、墓地へ行く共通の3D演出（出せない時は、いつもの移動）で見せる
  const toGy3D = !!fxPlugin.grave && !/除外/.test(r.prompt) && /墓地へ|捨て/.test(r.prompt);
  if ((fan.src === 'hand' || fan.src === 'deck') && fxMode() !== 'none' && (toGy3D || (S.chain || []).some(l => defOf(S, l.uid).name === DEAL && fxPlugin.has?.(DEAL)))) {
    layer.querySelectorAll('[data-fan]').forEach(el => { if (sel.includes(Number(el.dataset.fan))) el.classList.add('picked'); });
    await layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: fanDur(260), delay: fanDur(160), fill: 'forwards' }).finished;
    closeFan();
    fanPicked = new Set(toGy3D ? sel : []);
    run({ type: 'answer', value: sel });
    return;
  }
  const dest = /除外/.test(r.prompt) ? pileEl(p, 'banished') : /墓地|捨て/.test(r.prompt) ? pileEl(p, 'gy') : /特殊召喚|フィールド/.test(r.prompt) ? $('#board') : handEl(p);
  const to = dest ? centerOf(rectOf(dest)) : { x: innerWidth / 2, y: innerHeight };
  const pile = fan.src === 'hand' ? handEl(p) : pileEl(p, 'deck'), back = pile ? centerOf(rectOf(pile)) : to;
  const els = [...layer.querySelectorAll('[data-fan]')];
  const picked = els.filter(el => sel.includes(Number(el.dataset.fan)));
  picked.forEach(el => { el.classList.add('picked'); el.style.zIndex = '100'; });
  await new Promise(res => setTimeout(res, fanDur(200)));
  const rest = els.filter(el => !sel.includes(Number(el.dataset.fan)));
  rest.forEach((el, i) => flyTo(el, back, { dur: 360, delay: Math.min(i * 12, 300), fade: true, scale: .5, ease: 'ease-in' }));
  await Promise.all(picked.map(el => flyTo(el, to, { dur: 460, scale: .55, rot: -8 })));
  if (fan.src !== 'hand') shakePile(p);
  closeFan();
  fanDoneUids = new Set(sel);
  run({ type: 'answer', value: sel });
}

/* ---------- 手札から墓地へ：手札が扇の形に開き、送るカードが表になって墓地へ飛ぶ ---------- */
async function handOpenFx(j) {
  const hand = handEl(j.p), gy = pileEl(j.p, 'gy');
  if (!hand || !gy) return;
  const pause = ms => new Promise(res => setTimeout(res, fanDur(ms)));
  const layer = document.createElement('div');
  layer.className = 'fan-layer cpu';
  layer.innerHTML = `<div class="fan-head"><b>${esc(NAME(j.p))}の手札</b></div><div class="fan-area"></div>`;
  $('.droot').appendChild(layer);
  const area = layer.querySelector('.fan-area');
  const face = u => `<span class="${faceCls(j.ds[u])}" data-fan="${u}">${faceImg(u, j.ds[u])}</span>`;
  area.innerHTML = j.hand.map(u => (j.faces ? face(u) : `<span class="card back" data-fanb="${u}"></span>`)).join('');
  const els = [...area.children];
  layoutFan(area, els, true);
  await flyIn(els, centerOf(rectOf(hand)));
  await pause(250);
  const uidOf = el => Number(el.dataset.fan ?? el.dataset.fanb);
  const picked = els.filter(el => j.gone.includes(uidOf(el)));
  // 裏向きの手札（CPU）は、送るカードだけくるりと表に返す
  if (!j.faces) await Promise.all(picked.map(async el => {
    const u = uidOf(el), rot = `rotate(${el.dataset.rot || 0}deg)`;
    await el.animate([{ transform: rot }, { transform: `${rot} scaleX(0)` }], { duration: fanDur(170), fill: 'forwards' }).finished;
    el.className = faceCls(j.ds[u]); el.innerHTML = faceImg(u, j.ds[u]);
    await el.animate([{ transform: `${rot} scaleX(0)` }, { transform: rot }], { duration: fanDur(170), fill: 'forwards' }).finished;
  }));
  picked.forEach(el => { el.getAnimations().forEach(x => x.cancel()); el.classList.add('picked'); el.style.zIndex = '100'; });
  const names = j.gone.map(u => `「${j.ds[u].name}」`).join('');
  layer.querySelector('.fan-head b').textContent = `${NAME(j.p)}が${names}を墓地へ送ります`;
  await pause(800);
  const rest = els.filter(el => !picked.includes(el));
  rest.forEach((el, i) => flyTo(el, centerOf(rectOf(hand)), { dur: 360, delay: Math.min(i * 12, 300), fade: true, scale: .5, ease: 'ease-in' }));
  await Promise.all(picked.map(el => flyTo(el, centerOf(rectOf(gy)), { dur: 460, scale: .55, rot: -8 })));
  layer.remove();
}

/* ---------- 手札に加わった時：残りの手札を左に扇で、加わったカードを右に置いて大きく見せ、並べ替えてから手札へ ---------- */
async function handAddFx(j) {
  const hand = handEl(j.p);
  if (!hand) return;
  if (HN) { // ?hand=new：手札が扇のままグッと上がる → 引いた札が持ち上がる → 一度閉じる → 並べ替えて開く → 下がる。相手の扇は盤のほうへせり上がる
    const mine = j.p === ME(), wt = ms => new Promise(res => setTimeout(res, fanDur(ms)));
    $('.droot').classList.remove('hand-lifted'); // 手札を隠す印は外す（隠したままだと、ドローの後に手札が消えて見えない）
    if (!mine) {
      oppRise = true; { const w = $('#board .hn-ofan'); if (w) w.style.top = '41%'; }
      await wt(1200);
      oppRise = false; { const w = $('#board .hn-ofan'); if (w) w.style.top = oppBaseTop(); }
      await wt(350); return;
    }
    if (narrow() && !trayOpen && trayMayOpen()) setTray(true); // しまっていた手札は、ドローで開く
    const news = () => j.added.map(u => hand.querySelector('[data-uid="' + u + '"]')).filter(Boolean); // 描き直しで札が作り直されても、探し直す
    hand.classList.add('hn-rise'); await wt(520);                       // ① 扇のまま、グッと上がる
    { const keep = hand.className; morphKids(hand, renderHand(ME())); /* 先輩 12-23「フェーズごとに手札が沈む」：作り直すと立体の手札が傾き0から作り直されて沈んで見えた。引いた札だけを作る */ const cs = [...hand.querySelectorAll('.card')]; cs.forEach(c => c.style.setProperty('transition', 'none', 'important')); fanOut(hand); hand.className = keep; void hand.offsetWidth; requestAnimationFrame(() => requestAnimationFrame(() => cs.forEach(c => c.style.removeProperty('transition')))); } // 引いた札を手札に入れる（演出の間は描き直されないので、ここで入れる）。作り直した札は、重なった位置から扇へ開く動きを止めて、すぐ扇の位置に置く（hn-rise の transition !important に勝つよう、札に直接 important。12-23 自動点検：引いた時に扇が104pxまで閉じた）
    news().forEach(el => el.classList.add('hn-new')); await wt(650);   // ② 引いた札が持ち上がって、手札の中に入ったのが分かる
    news().forEach(el => el.classList.remove('hn-new')); await wt(520); // ③ 扇は開いたまま、引いた札が並べ替えた場所へ入る（中央に閉じる動きは外した：先輩の目の本「手札の閉じは二度と出さない」・12-23 自動点検）
    hand.classList.remove('hn-rise'); await wt(450);                     // ⑤ 手札の場所へ下がる
    return;
  }
  // ドローの演出：①引いたカードを中央に見せる → ②下から手札が出てきて、一番右に引いたカードが入る
  // → ③中央で重なるように閉じながら裏返る → ④表に返りながら、並べ替えた順で開く → ⑤手札の場所へ
  // 動きは全部 transform（位置・回転・裏返し）だけで、始まりと終わりの形をこちらで決めてつなぐ（途中で引っかからないように）
  const T = ms => fanDur(ms);
  const wait = ms => new Promise(res => setTimeout(res, T(ms)));
  const layer = document.createElement('div');
  layer.className = 'fan-layer cpu hand-add draw-fx';
  const names = j.added.map(u => `「${j.ds[u].name}」`).join('');
  const verb = j.drew ? 'ドロー' : '手札に加えた';
  layer.innerHTML = `<div class="fan-head"><b>${esc(verb)}：${esc(names)}</b><span>手札 ${j.kept.length + j.added.length}枚</span></div><div class="dfx-stage"></div>`;
  $('.droot').appendChild(layer);
  if (j.p === ME() && narrow()) $('.droot').classList.add('hand-lifted');
  const stage = layer.querySelector('.dfx-stage');
  const W = stage.clientWidth || innerWidth, H = stage.clientHeight || innerHeight;
  // 自分の手札（スマホ）：最後は、開いた手札と同じ大きさ・同じ並びのまま降ろして、そのまま手札になる（縮めない）。
  // そのために、先に手札の場所を開いておく（演出の間は手札のカードは隠れている）
  let handGeo = null;
  if (j.p === 0 && narrow() && hand) {
    const tr = $('#tray');
    // No.24：しまっている手札を開くのは、自分のターンで返事待ちが無い時だけ（相手のターンなどで開くと、すぐ返事待ちで自動で閉じて、開く→閉じるをくり返していた）
    if (!trayOpen && tr && trayMayOpen()) {
      const els0 = [tr, hand];
      els0.forEach(e => { e.style.transition = 'none'; });
      setTray(true); void tr.offsetWidth;
      requestAnimationFrame(() => requestAnimationFrame(() => els0.forEach(e => { e.style.transition = ''; })));
    }
    if (trayOpen) handGeo = { hr: rectOf(hand), hw: parseFloat(getComputedStyle(hand).getPropertyValue('--cw')) || 104 };
  }
  const cw = handGeo ? handGeo.hw : narrow() ? 78 : 100, ch = cw * 86 / 59;
  const cx = W / 2, cy = H * .5;
  // カード（表と裏を持ち、裏返しは rotateY）
  const order0 = [...j.kept, ...j.added];
  const els = new Map();
  for (const u of order0) {
    const el = document.createElement('span');
    el.className = 'dfx-card' + (j.added.includes(u) ? ' new' : '');
    el.style.width = cw + 'px'; el.style.height = ch + 'px';
    el.innerHTML = `<span class="${faceCls(j.ds[u])} dfx-face" style="font-size:${(cw / 8).toFixed(1)}px">${faceImg(u, j.ds[u])}</span><span class="card back dfx-back"></span>`;
    stage.appendChild(el); els.set(u, el);
  }
  // 扇の形：n 枚のうち i 番目の位置（中央が cx）
  const fanPos = (i, n) => {
    const t = n === 1 ? 0 : i / (n - 1) - .5;
    const step = n > 1 ? Math.min(cw * .64, (W - cw - 16) / (n - 1)) : 0;
    return { x: cx + t * step * (n - 1), y: cy + t * t * 40, r: t * Math.min(26, 4 * n) };
  };
  const tf = (p, flip = 0, s = 1) => `translate(${(p.x - cw / 2).toFixed(1)}px, ${(p.y - ch / 2).toFixed(1)}px) rotate(${(p.r || 0).toFixed(1)}deg) rotateY(${flip}deg) scale(${s})`;
  const anim = (el, from, to, ms, delay = 0, ease = 'cubic-bezier(.22,.8,.25,1)') =>
    el.animate([{ transform: from }, { transform: to }], { duration: T(ms), delay: T(delay), easing: ease, fill: 'both' }).finished;
  const n = order0.length;
  const slot = new Map(order0.map((u, i) => [u, fanPos(i, n)]));
  const center = { x: cx, y: cy - 10, r: 0 };
  const deck = pileEl(j.p, 'deck'), dr = deck ? rectOf(deck) : null, sr = rectOf(stage);
  const fromDeck = dr ? { x: dr.left + dr.width / 2 - sr.left, y: dr.top + dr.height / 2 - sr.top, r: 0 } : { x: cx, y: H + ch, r: 0 };
  const below = i => ({ x: cx + (i - n / 2) * 18, y: H + ch * .7, r: (i - n / 2) * 4 });
  // 最初は全部見えない場所に置いておく
  j.kept.forEach((u, i) => { els.get(u).style.transform = tf(below(i)); });
  j.added.forEach(u => { els.get(u).style.transform = tf(j.drew ? fromDeck : below(n), 0, .5); });
  // ① 引いたカードを中央に大きく
  await Promise.all(j.added.map((u, k) => anim(els.get(u), tf(j.drew ? fromDeck : below(n), 0, .5), tf({ x: cx + (k - (j.added.length - 1) / 2) * cw * .7, y: cy - 30, r: 0 }, 0, 1.25), 420, k * 60)));
  await wait(380);
  // ② 下から手札が出てきて扇に。引いたカードは一番右へ
  await Promise.all([
    ...j.kept.map((u, i) => anim(els.get(u), tf(below(i)), tf(slot.get(u)), 460, i * 25)),
    ...j.added.map((u, k) => anim(els.get(u), tf({ x: cx + (k - (j.added.length - 1) / 2) * cw * .7, y: cy - 30, r: 0 }, 0, 1.25), tf(slot.get(u)), 460, 80)),
  ]);
  await wait(420);
  // ③ 中央で重なるように閉じながら裏返る
  const stack = i => ({ x: center.x + (i - (n - 1) / 2) * 1.2, y: center.y - i * .6, r: 0 });
  await Promise.all(order0.map((u, i) => anim(els.get(u), tf(slot.get(u)), tf(stack(i), 180), 260, 0, 'cubic-bezier(.45,0,.25,1)')));
  await wait(60);
  // ④ 表に返りながら、並べ替えた順で開く
  const sorted = sortHand(S, order0).filter(u => order0.includes(u));
  sorted.forEach((u, i) => { els.get(u).style.zIndex = String(i + 1); });
  await Promise.all(sorted.map((u, i) => anim(els.get(u), tf(stack(order0.indexOf(u)), 180), tf(fanPos(i, n), 360), 300, 0, 'cubic-bezier(.22,.8,.25,1)')));
  await wait(320);
  // ⑤ 手札の場所へ
  if (handGeo) {
    // 開いた手札と同じ形（重なり・傾き・高さ）の扇のまま、まっすぐ下へ降ろす。降りた所がそのまま手札の位置
    const hr = handGeo.hr, spread = Math.min(30, n * 4.5), spill = ch * 1.6 * Math.sin(spread / 2 * Math.PI / 180);
    const st = n > 1 ? Math.max(8, Math.min(cw * .66, (hr.width - cw - spill * 2 - 8) / (n - 1))) : 0;
    const handPos = i => { const t = n === 1 ? 0 : i / (n - 1) - .5; return { x: hr.left - sr.left + hr.width / 2 + t * st * (n - 1), y: hr.bottom - sr.top - ch / 2 + t * t * 40 * cw / 84, r: t * spread }; };
    // まず中央で手札と同じ形に整え、それから降ろす
    await Promise.all(sorted.map((u, i) => { const h = handPos(i); return anim(els.get(u), tf(fanPos(i, n), 360), tf({ ...h, y: cy }, 360), 260, 0, 'cubic-bezier(.3,.7,.3,1)'); }));
    await Promise.all(sorted.map((u, i) => { const h = handPos(i); return anim(els.get(u), tf({ ...h, y: cy }, 360), tf(h, 360), 380, 0, 'cubic-bezier(.4,0,.2,1)'); }));
    // 画面の更新で本物の手札が同じ場所に出てから、演出のカードを消す
    setTimeout(() => { layer.remove(); $('.droot').classList.remove('hand-lifted'); }, 80);
    return;
  }
  // No.24：手札をしまったままの時は、左下のしまった手札（扇）へ降ろす
  const hold = j.p === 0 && narrow() && !trayOpen ? $('#handHold') : null;
  const hr = rectOf(hold || hand), to = { x: hr.left + hr.width / 2 - sr.left, y: hr.top + hr.height / 2 - sr.top, r: 0 };
  await Promise.all(sorted.map((u, i) => anim(els.get(u), tf(fanPos(i, n), 360), tf({ x: to.x + (i - n / 2) * 10, y: to.y, r: 0 }, 360, .6), 360, Math.min(i * 16, 160), 'cubic-bezier(.5,0,.75,.4)')));
  layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: T(160), fill: 'forwards' });
  await wait(160);
  layer.remove();
  $('.droot').classList.remove('hand-lifted');
}
/** 残りの手札（左の扇）と加わったカード（右）を並べる */
function layoutHandAdd(area, kept, added) {
  const W = area.clientWidth, cw = narrow() ? 76 : 100, ch = cw * 86 / 59;
  const nk = kept.length, na = added.length;
  const right = Math.min(W - 8, W / 2 + (na * cw * .8 + nk * cw * .38) / 2 + cw * .3);
  // 加わったカード：右端から並べる
  added.forEach((el, i) => {
    const x = right - cw / 2 - (na - 1 - i) * cw * .82;
    place(el, x, ch / 2 + 22, 0, 50 + i);
  });
  // 残りの手札：加わったカードの左に扇形
  const leftEdge = Math.max(cw / 2 + 4, right - na * cw * .82 - cw * .35 - nk * cw * .42);
  const end = right - na * cw * .82 - cw * .45;
  nk && kept.forEach((el, i) => {
    const t = nk > 1 ? i / (nk - 1) : 1, x = leftEdge + (end - leftEdge) * t, rot = (t - .5) * 18;
    place(el, x, ch / 2 + 30 + (t - .5) ** 2 * 30, rot, i + 1);
  });
  area.style.height = (ch + 60) + 'px';
  function place(el, x, y, rot, z) {
    el.style.width = cw + 'px'; el.style.fontSize = (cw / 8).toFixed(1) + 'px';
    el.style.left = (x - cw / 2) + 'px'; el.style.top = (y - ch / 2) + 'px';
    el.style.setProperty('--rot', rot.toFixed(1) + 'deg'); el.dataset.rot = rot.toFixed(1); el.style.zIndex = String(z);
  }
}

/* ---------- CPUのサーチ：裏面の扇から1枚を見せて、手札へ ---------- */
let curSearch = null; // 残り表94：いま扇で見せているサーチ（扇が手札へ飛ばし終わるまで、その札は手札に数えない）
async function cpuSearchFx(j) {
  const pile = pileEl(j.p, 'deck'), hand = handEl(j.p);
  curSearch = j; bumpCnt(`${j.p}:deck`, -1); // デッキが減るのは、扇が出る所
  if (!pile || !hand) { searchLand(j); return; }
  const layer = document.createElement('div');
  layer.className = 'fan-layer cpu';
  layer.innerHTML = `<div class="fan-head"><b>${esc(NAME(j.p))}がデッキからカードを探しています</b></div><div class="fan-area"></div>`;
  $('.droot').appendChild(layer);
  const area = layer.querySelector('.fan-area');
  area.innerHTML = Array.from({ length: 9 }, () => '<span class="card back"></span>').join('');
  const els = [...area.children];
  layoutFan(area, els);
  glowPile(j.p);
  await flyIn(els, centerOf(rectOf(pile)));
  await new Promise(res => setTimeout(res, fanDur(350)));
  const pick = els[4];
  pick.style.zIndex = '100';
  const rest = els.filter(el => el !== pick);
  rest.forEach((el, i) => flyTo(el, centerOf(rectOf(pile)), { dur: 340, delay: i * 15, fade: true, ease: 'ease-in' }));
  // くるりと表に返して、相手に見せる
  await pick.animate([{ transform: 'rotate(0deg) scale(1.3)' }, { transform: 'rotate(0deg) scale(1.3) scaleX(0)' }], { duration: fanDur(180), fill: 'forwards' }).finished;
  const d = j.d;
  pick.className = faceCls(d);
  pick.innerHTML = faceImg(j.uid, d);
  layer.querySelector('.fan-head b').textContent = `${NAME(j.p)}が「${d.name}」を手札に加えます`;
  await pick.animate([{ transform: 'rotate(0deg) scale(1.3) scaleX(0)' }, { transform: 'rotate(0deg) scale(1.3)' }], { duration: fanDur(180), fill: 'forwards' }).finished;
  // 相手が手札に加えた札（サーチで見せた札）は、効果の窓も出す（先輩 12-17）
  { const eff = document.createElement('div'); eff.className = 'cpu-eff'; eff.innerHTML = `<b>${esc(d.name)}</b><small>${esc(cardTypeText(d))}</small><p>${esc(d.text || '')}</p>`; eff.insertAdjacentHTML('beforeend', '<button type="button" class="cpu-eff-ok">確認した</button>'); layer.appendChild(eff); }
  // 窓は、こちらが「確認した」を押すまで出したまま（先輩 12-17）。演出なしの時・画面を離れた時は待たない
  await new Promise(res => { const b = layer.querySelector('.cpu-eff-ok'); if (!b || fxMode() === 'none') return setTimeout(res, 300); b.addEventListener('click', res, { once: true }); const iv = setInterval(() => { if (!layer.isConnected || !S || S.winner !== null) { clearInterval(iv); res(); } }, 500); b.addEventListener('click', () => clearInterval(iv), { once: true }); });
  pick.dataset.rot = '0';
  await flyTo(pick, centerOf(rectOf(hand)), { dur: 420, scale: .4, fade: true });
  searchLand(j);
  shakePile(j.p);
  layer.remove();
}
/** サーチの札が手札に着いた：手札に足して見せる */
function searchLand(j) { j.landed = true; if (curSearch === j) curSearch = null; const h = handEl(j.p); if (h) morphKids(h, renderHand(j.p)); if (HN) hnOppFan(); }


/* ---------- カードの移動・発動・無効・ターン・勝敗の演出 ----------
   画面を更新する前のカードの位置を覚えておき、更新した後の位置まで、カードの写しを飛ばす */
let pendingMoves = null;
let fanPicked = new Set();   // 扇から選んで墓地へ送った札（墓地の3D演出で見せる）
let fanDoneUids = new Set();   // 扇から選んだカード（扇の演出で飛ばし済み）
const dur = ms => (fxMode() === 'short' ? ms / 2 : ms);
const wait = ms => new Promise(res => setTimeout(res, dur(ms)));
const PUBLIC = ['mzone', 'emz', 'szone', 'fzone', 'gy', 'banished'];
/** そのカードの表を、画面を見ている人が見てよいか */
function visibleTo(st, u) {
  const c = st.cards[u];
  if (!c) return false;
  if (PUBLIC.includes(c.zone)) return c.faceUp || (c.zone !== 'banished' && c.controller === ME() && cpuMode());
  if (c.zone === 'hand') return !(cpuMode() || netMode()) || c.owner === ME();
  return false;
}
function snapRects(prev) {
  const m = new Map(), piles = {};
  ROOT.querySelectorAll('#board [data-uid], #hand0 [data-uid], #hand1 [data-uid]').forEach(el => m.set(Number(el.dataset.uid), el.getBoundingClientRect()));
  // 先輩 12-18（?hand=new）：相手の手札は卓の奥の扇で、元の札の四角は隠れている（大きさ0）。出る札は、その扇の札の場所から飛ばす（左上の角から飛ばない）
  if (HN && prev) { const fan = ROOT.querySelector('#board .hn-ofan'), hand = prev.players[OPP()].hand; if (fan) for (const u of hand) { const q = m.get(u); if (q && q.width >= 2) continue; const f = fan.children[hand.indexOf(u)]; if (f) m.set(u, f.getBoundingClientRect()); } }
  ROOT.querySelectorAll('#board [data-pile]').forEach(el => { piles[el.dataset.pile] = el.getBoundingClientRect(); });
  return { m, piles };
}
function queueMoves(prev, next) {
  if (fxMode() === 'none' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const fresh = (next.anim || []).filter(x => x.seq > (prev.animSeq ?? 0));
  const skip = new Set([...fanDoneUids, ...sigSkip]); sigSkip.clear();
  // 扇で選んだカードは、実際に動くまで覚えておく（相手の選択を待ってから墓地へ送る効果がある）
  fanDoneUids = new Set([...fanDoneUids].filter(u => prev.cards[u] && next.cards[u] && prev.cards[u].zone === next.cards[u].zone));
  for (const x of fresh) if (x.kind === 'search' && isRemote(x.player)) skip.add(x.uid); // 相手（CPU・オンライン）のサーチは cpuSearchFx で動かす。自分のサーチは、選ぶ画面で選んだ札（fanDoneUids）以外も、下の「手札に加えた：〜」で見せる（魔力掌握など、選ばずに加わる札）
  // 自分の手札に加わったカード（ドロー・サーチなど）：引いたカードを右、残りの手札を左に扇で広げて大きく見せてから並べ替える
  for (const p of [0, 1]) {
    if (!sortsHand(p)) continue;
    const added = next.players[p].hand.filter(u => !prev.players[p].hand.includes(u) && prev.cards[u] && !fanDoneUids.has(u) && !skip.has(u));
    if (!added.length) continue;
    // 引いた直後に手札から選ぶ（暗黒界の取引など）時は、選ぶ画面に手札が全部出るので、この演出はしない
    if (next.pending && next.pending.request.player === p && fanSrc(next.pending.request) === 'hand') { added.forEach(u => skip.add(u)); recentAdd = { p, uids: added }; continue; }
    const from = Object.fromEntries(added.map(u => [u, prev.cards[u].zone]));
    const kept = sortHand(prev, prev.players[p].hand.filter(u => next.players[p].hand.includes(u)));
    const drew = added.every(u => from[u] === 'deck') && (next.anim || []).every(x => !(x.kind === 'search' && added.includes(x.uid))), ts = HN && drew && prev.turn !== next.turn && next.turnPlayer === p; if (ts) turnDraw = true; // 168番：番の初めのドロー
    pendingSummons.push({ handAdd: true, p, kept, added, from, drew, ts,
      ds: Object.fromEntries([...kept, ...added].map(u => [u, defOf(next, u)])) });
    added.forEach(u => skip.add(u));
  }
  const moves = [];
  for (const k of Object.keys(next.cards)) {
    const u = Number(k), pc = prev.cards[u], nc = next.cards[u];
    if (!pc || skip.has(u)) continue;
    const same = pc.zone === nc.zone && pc.controller === nc.controller && (!['mzone', 'szone', 'emz'].includes(nc.zone) || pc.index === nc.index);
    if (same) continue;
    if (pc.zone === 'deck' && nc.zone === 'deck') continue;
    moves.push({ u, from: pc.zone, to: nc.zone, fromP: pc.controller, toP: nc.controller, face: visibleTo(prev, u) || visibleTo(next, u), d: defOf(next, u) });
  }
  const turn = next.turn !== prev.turn && next.winner === null ? next.turnPlayer : null;
  const win = prev.winner === null && next.winner !== null ? next.winner : null;
  // この1手の中で発動から処理まで進んだ（相手が応答しなかった）時は、動かす前に同じだけ待つ
  const resolvedNow = new Set(fresh.filter(x => x.kind === 'resolve').map(x => x.uid));
  const quick = fresh.some(x => x.kind === 'activate' && resolvedNow.has(x.uid));
  // 発動の演出を差しこみ口で出す魔法（表の cast:true）：元の場所で光らせる・手札から飛ばす代わりに、3Dの発動の動き
  const casts = [], shownNow = typeof castNowList === 'undefined' ? [] : castNowList; castNowList = [];
  for (const x of fresh) {
    if (x.kind !== 'activate' || glowDone.has(x.uid) || resolvedNow.has(x.uid)) continue;
    const c = typeof castOf === 'function' && castOf(prev, next, x), nc = next.cards[x.uid];
    if (!c || !['szone', 'fzone', 'mzone'].includes(nc.zone) || !nc.faceUp) continue;
    glowDone.add(x.uid);
    casts.push(c);
    const k = moves.findIndex(m => m.u === x.uid); if (k >= 0) moves.splice(k, 1);
  }
  for (const c of shownNow) { const k = moves.findIndex(m => m.u === c.uid && (m.to === 'szone' || m.to === 'fzone')); if (k >= 0) moves.splice(k, 1); } // 発動の演出で置いた札は、もう一度飛ばさない
  for (const u of resolvedNow) if (!heldAnims.some(x => x.uid === u)) glowDone.delete(u); // 処理まで終わったカードは、次の発動でまた発動の演出を出す
  if (!next.pending) for (const u of [...glowDone]) if (!(next.chain || []).some(l => l.uid === u)) glowDone.delete(u); // 無効にされた時なども、残り続けないように
  // コストで動いたカード：結果より先に飛ばす（専用演出の前に飛ばしたものは除く）
  const cost = new Set(fresh.filter(x => ((x.kind === 'discard' && x.cost) || (x.kind === 'cost' && !x.proc)) && !costShown.has(x.uid)).map(x => x.uid));
  fresh.forEach(x => costShown.delete(x.uid));
  if (!moves.length && !casts.length && !quick && turn === null && win === null) return;
  const snap = snapRects(prev);
  for (const c of casts) if (!c.fromSet && !c.onField) { const r = (pendingMoves && pendingMoves.from.get(c.uid)) || snap.m.get(c.uid); c.from = r ? { left: r.left, top: r.top, width: r.width, height: r.height } : null; } // 手札の札があった場所
  if (!pendingMoves) pendingMoves = { from: snap.m, piles: snap.piles, moves: [], casts: [], cost: new Set(), quick: false, turn: null, win: null, t0: performance.now() };
  else snap.m.forEach((r, u) => { if (!pendingMoves.from.has(u)) pendingMoves.from.set(u, r); });
  // 同じカードが続けて動いた時は、最初の場所から最後の場所へ
  for (const m of moves) {
    const old = pendingMoves.moves.find(x => x.u === m.u);
    if (old) { old.to = m.to; old.toP = m.toP; old.face = old.face || m.face; }
    else pendingMoves.moves.push(m);
  }
  pendingMoves.casts.push(...casts);
  for (const c of shownNow) { // 処理の後の墓地への移動は、手札からではなく置いた所から
    const z = ROOT.querySelector(`#board [data-zone="${c.zone}"]`), r = z && z.getBoundingClientRect();
    if (r) pendingMoves.from.set(c.uid, new DOMRect(r.left + r.width * .14, r.top, r.width * .72, r.width * .72 * 86 / 59));
  }
  pendingMoves.quick ||= quick;
  cost.forEach(u => pendingMoves.cost.add(u));
  if (turn !== null) pendingMoves.turn = turn;
  if (turn !== null && !sortsHand(turn)) { const du = moves.filter(m => m.from === 'deck' && m.to === 'hand' && m.toP === turn).map(m => m.u); if (du.length) drawHold = { p: turn, uids: [...(drawHold && drawHold.p === turn ? drawHold.uids : []), ...du] }; } // 残り表86：ターンの終わり → 次の番のドロー、の順に見せる
  if (win !== null) pendingMoves.win = win;
}
function flyLayer() {
  let l = $('.fly-layer:not(.fly-under)');
  if (!l) { l = document.createElement('div'); l.className = 'fly-layer'; $('.droot').appendChild(l); }
  return l;
}
/** 手札から場へ置く札が着く所：立体の手札（z8・トレイ z9）より下の層（卓の絵 z2 の上）。着いた札が手札の上に重ならない（12-22 先輩「伏せる時に手札に上から被る」） */
function flyUnderLayer() {
  let l = $('.fly-layer.fly-under');
  if (!l) { l = document.createElement('div'); l.className = 'fly-layer fly-under'; $('.droot').appendChild(l); }
  return l;
}
/** No.37（ボスの注文 11-26「発動時と処理時のカードのデザインを統一して」）：演出の写しは盤面の外（fly-layer）にあるので、
 *  盤面の見た目の決まり（#board .zone > .card）が効かず、手札と同じ見た目（灰色の絵・◆・白い枠の文）になっていた。
 *  盤面にあったカードの写しは、そのマスと同じ大きさの枠ごと作り、盤面と同じ見た目・同じ大きさにする。 */
const boardLook = new Map();
function snapBoardLook() {
  const b = $('#board'); if (!b) return;
  b.querySelectorAll('.zone:not(.pile) > .card[data-uid]').forEach(e => {
    const z = e.parentElement, r = z.getBoundingClientRect();
    if (r.width < 4) return;
    const zcls = [...z.classList].filter(k => !/^(aim-|zone-pick)/.test(k)).join(' ');
    boardLook.set(String(e.dataset.uid), { code: (S.cards[e.dataset.uid] || {}).code, html: e.outerHTML, face: !e.classList.contains('back'), def: e.classList.contains('def'), zcls, w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 });
  });
}
/** 写しの場所が、そのカードが盤面にいたマスなら、盤面と同じ見た目の写し（マスの大きさの枠ごと）を返す。ちがえば null */
function fieldGhost(m, rect) {
  const b = boardLook.get(String(m.u)); if (!b || !m.d || b.code !== m.d.code) return null; // 読み直し・新しい対戦で、同じ番号の別のカードと取りちがえない
  const cx = rect.left + rect.width / 2, cy = rect.top + rect.width * 86 / 59 / 2;
  if (Math.abs(cx - b.cx) > b.w / 2 || Math.abs(cy - b.cy) > b.h / 2) return null;
  const wrap = document.createElement('div');
  wrap.className = `${b.zcls} fly-zone`;
  // 裏側から表になって光る時は、今の表示形式の向きにする（ボスの答え 11-26：反転召喚は縦向き。守備のまま表になったリバースは横向き）
  const cs = S.cards[m.u], defNow = cs && (cs.zone === 'mzone' || cs.zone === 'emz') ? cs.position === 'def' : b.def;
  wrap.innerHTML = m.face ? (b.face ? b.html : `<span class="${faceCls(m.d)}${defNow ? ' def' : ''}">${faceImg(m.u, m.d)}</span>`) : (b.face ? `<span class="card back${b.def ? ' def' : ''}"></span>` : b.html);
  const c = wrap.firstElementChild;
  if (!c) return null;
  c.classList.remove('sel', 'can', 'picked'); c.style.visibility = ''; c.removeAttribute('data-uid'); c.removeAttribute('aria-label'); c.setAttribute('aria-hidden', 'true');
  Object.assign(wrap.style, { position: 'fixed', left: (cx - b.w / 2) + 'px', top: (cy - b.h / 2) + 'px', width: b.w + 'px', height: b.h + 'px', margin: 0, zIndex: 2 });
  flyLayer().appendChild(wrap);
  return wrap;
}
function ghost(m, rect) {
  const fg = fieldGhost(m, rect);
  if (fg) return fg;
  const el = document.createElement('span');
  el.className = m.face ? faceCls(m.d) : 'card back';
  if (m.face) el.innerHTML = faceImg(m.u, m.d);
  Object.assign(el.style, { position: 'fixed', left: rect.left + 'px', top: rect.top + 'px', width: rect.width + 'px', margin: 0, fontSize: Math.max(6, rect.width / 8.4) + 'px', zIndex: 2 });
  flyLayer().appendChild(el);
  if (m.face) fitGhostName(el);
  return el;
}
/** 残り表226：小さく飛ぶ札（CPUの手札の扇から出る札など）は、名前が枠で「手…」と切れていた。名前を枠に収まる大きさにする。収まらないほど小さい札は、切れた字を出さない（行き先の札に名前が出る） */
function fitGhostName(el) {
  const n = el.querySelector('.top .n'); if (!n || n.scrollWidth <= n.clientWidth + 1) return;
  const k = n.clientWidth / n.scrollWidth;
  if (n.clientWidth >= 8 && k > .4) { n.style.fontSize = (parseFloat(getComputedStyle(n).fontSize) * k * .95).toFixed(2) + 'px'; n.style.textOverflow = 'clip'; }
  if (n.scrollWidth > n.clientWidth + 1) n.style.visibility = 'hidden';
}
/** 行き先が盤面のマスの時の、置いた後と同じ見た目の写し（大きさは行き先、位置は出発点の真ん中） */
function placedGhost(destEl, toR, start) {
  const z = destEl && destEl.closest && destEl.closest('#board .zone'); if (!z) return null;
  const wrap = document.createElement('div'); wrap.className = `${z.className} fly-zone`;
  const c = destEl.cloneNode(true);
  c.classList.remove('sel', 'can', 'picked'); c.style.visibility = ''; c.removeAttribute('data-uid'); c.removeAttribute('aria-label'); c.setAttribute('aria-hidden', 'true');
  wrap.appendChild(c);
  Object.assign(wrap.style, { position: 'fixed', left: (start.left + start.width / 2 - toR.width / 2) + 'px', top: (start.top + start.width * 86 / 59 / 2 - toR.height / 2) + 'px', width: toR.width + 'px', height: toR.height + 'px', margin: 0, zIndex: 2 });
  flyLayer().appendChild(wrap);
  return wrap;
}
/** カード1枚を、前の場所から今の場所へ飛ばす */
async function flyOne(m, P, i) {
  const pileRect = (p, z) => P.piles[`${p}:${z}`];
  const fromR = P.from.get(m.u) || pileRect(m.fromP, m.from);
  const destEl = ROOT.querySelector(`#board [data-uid="${m.u}"], #hand0 [data-uid="${m.u}"], #hand1 [data-uid="${m.u}"]`);
  const toR = destEl ? destEl.getBoundingClientRect() : (ROOT.querySelector(`#board [data-pile="${m.toP}:${m.to}"]`) || {}).getBoundingClientRect?.();
  if (!fromR || !toR) return;
  // 魔法・罠を発動して場に置く動き：画面を更新した所から、その札は魔法罠ゾーンに表向きで見えている。待ちが長引いて（相手の発動の演出・考え中の間）今さら手札から飛ばすと、置いてあった札が消えて戻る・墓地へ行くように見えるので、飛ばさずそのまま見せる（先輩 12-19：チェーンを積んでいる間ずっと場に）
  if ((m.to === 'szone' || m.to === 'fzone') && m.from === 'hand' && P.t0 && performance.now() - P.t0 > 600) return;
  if (m.to === 'gy' || m.to === 'banished') await battleWait(m.u); // 戦闘で壊れる札は、宣言から少し置いてから
  fxRec('fly', m.u, { from: `${m.fromP}:${m.from}`, to: `${m.toP}:${m.to}` });
  // 盤面のカードと同じ大きさの写しを作る（山札などのマスから出る時は、カードの大きさにそろえる）
  const w = destEl ? toR.width : Math.min(fromR.width, toR.width) * .72;
  const start = { left: fromR.left + (fromR.width - w) / 2, top: fromR.top + (fromR.height - w * 86 / 59) / 2, width: w };
  // 先輩 12-03：場へ動くカードは、置いた後のカードと同じ絵にする（行き先のカードの写しを動かす）
  const g = placedGhost(destEl, toR, start) || ghost(m, start);
  if (destEl) destEl.style.visibility = 'hidden';
  await wait(m.one != null ? m.one * 300 : i * 45); // 残り表117（12-28 画面係Y）：場から2枚以上が同時に去る時は、0.3秒ずつずらして1枚ずつ（写しは元の場所で待つ）
  const tx = toR.left + (toR.width - w) / 2 - start.left, ty = toR.top + (toR.height - w * 86 / 59) / 2 - start.top;
  const banish = m.to === 'banished', toPile = !destEl;
  const end = `translate(${tx}px,${ty}px) rotate(${toPile ? (m.to === 'gy' ? -8 : 0) : 0}deg) scale(${toPile ? .9 : 1})`;
  if (window.gsap) await arcFly(g, { tx, ty, rot: toPile ? (m.to === 'gy' ? -8 : 0) : 0, scale: toPile ? .9 : 1, ms: dur(toPile ? 460 : 400), fade: banish, under: !toPile && m.from === 'hand' && ['mzone', 'szone', 'fzone', 'emz'].includes(m.to) });
  else await g.animate([{ transform: 'none', opacity: 1 },
    { transform: `translate(${tx * .5}px,${ty * .5 - 26}px) scale(1.08)`, opacity: 1, offset: .5 },
    { transform: end, opacity: banish ? 0 : 1 }],
  { duration: dur(toPile ? 460 : 400), easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' }).finished;
  g.remove();
  if (destEl) destEl.style.visibility = '';
  if (m.cntKey) bumpCnt(m.cntKey, 1);
}
/** GSAP のタイムラインで1枚を飛ばす：出だしと着地はゆっくり・間はすばやく、弧をえがいて、着地で小さくはずむ（除外は消えながら） */
function arcFly(g, o) {
  const G = window.gsap, sec = ms => ms / 1000, lift = Math.min(64, 22 + Math.hypot(o.tx, o.ty) * .09), st = { p: 0 };
  return new Promise(done => {
    const put = () => { const p = st.p, a = Math.sin(Math.PI * p);
      G.set(g, { x: o.tx * p, y: o.ty * p - lift * a, rotation: o.rot * p, scale: 1 + (o.scale - 1) * p + .08 * a }); };
    if (o.under && g.isConnected) { g.classList.add('fly-went-under'); flyUnderLayer().appendChild(g); } /* 手札から場へ置く札は、飛び出す所から手札の後ろの層（手札の上に重ならない。先輩 12-22・2回目の差し戻しで、途中から切り替える作りをやめた） */
    const tl = G.timeline({ onComplete: done });
    tl.to(st, { p: 1, duration: sec(o.ms), ease: 'power3.inOut', onUpdate: put });
    if (o.fade) tl.to(g, { opacity: 0, duration: sec(o.ms * .45), ease: 'power1.in' }, sec(o.ms * .55));
    else tl.to(g, { scaleX: o.scale * 1.05, scaleY: o.scale * .92, y: o.ty + 2, duration: sec(dur(70)), ease: 'power1.out', filter: 'none' })
      .to(g, { scaleX: o.scale, scaleY: o.scale, y: o.ty, duration: sec(dur(220)), ease: 'back.out(3)' });
  });
}
/** 専用演出の前に、コストのカード（捨てる手札・リリースなど）を元の場所から置き場へ飛ばす（画面はまだ前の盤面） */
async function flyCosts(list) {
  await Promise.all(list.map(async (c, i) => {
    const pileE = ROOT.querySelector(`#board [data-pile="${c.to}"]`); if (!pileE) return;
    fxRec('fly', c.u, { from: 'cost', to: c.to });
    const to = pileE.getBoundingClientRect(), w = c.rect.width, g = ghost(c, { left: c.rect.left, top: c.rect.top + (c.rect.height - w * 86 / 59) / 2, width: w });
    c.el.style.visibility = 'hidden';
    await wait(i * 60);
    const tx = to.left + (to.width - w * .9) / 2 - c.rect.left, ty = to.top + (to.height - w * .9 * 86 / 59) / 2 - c.rect.top;
    if (window.gsap) await arcFly(g, { tx, ty, rot: -8, scale: .9, ms: dur(460) });
    else await g.animate([{ transform: 'none' }, { transform: `translate(${tx * .5}px,${ty * .5 - 26}px) scale(1.05)`, offset: .5 }, { transform: `translate(${tx}px,${ty}px) rotate(-8deg) scale(.9)` }], { duration: dur(460), easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' }).finished;
    g.remove(); bumpCnt(c.to, 1);
  }));
}
/** 置き場の枚数の数字を足し引きする（演出の間だけ。終わると描き直しで正しい数にもどる） */
function bumpCnt(key, d) { const e = ROOT.querySelector(`#board [data-pile="${key}"] .cnt`); if (e && /^\d+$/.test(e.textContent.trim())) e.textContent = String(Math.max(0, Number(e.textContent) + d)); }
async function banner(text, cls, ms, parent = null) {
  const b = document.createElement('div');
  b.className = `fx-banner ${cls}`;
  b.innerHTML = `<b>${esc(text)}</b>`;
  (parent || flyLayer()).appendChild(b); noteSync(); // 帯の間は「考え中」を隠す（知らせの門）
  await b.animate([{ transform: 'translate(-50%,-50%) scaleX(0)', opacity: 0 }, { transform: 'translate(-50%,-50%) scaleX(1)', opacity: 1, offset: .2 }, { transform: 'translate(-50%,-50%) scaleX(1)', opacity: 1, offset: .8 }, { transform: 'translate(-50%,-50%) scaleX(1.05)', opacity: 0 }], { duration: dur(ms), easing: 'ease-out' }).finished;
  b.remove(); noteSync();
}
/** 対象を決めた時の音（照準の演出は出さず、待たせない） */
async function lockOn(uids) { if (uids.length && fxMode() !== 'none') play(['target']); }
/** デッキから墓地へ送るカードを、表にして画面の中央に並べて見せる。見せた位置から墓地へ飛ぶように、出発の位置を書き換える */
async function revealMill(mill, P) {
  const n = mill.length, cw = Math.min(110, (innerWidth - 40) / n - 10), ch = cw * 86 / 59;
  const layer = document.createElement('div');
  layer.className = 'mill-layer';
  const who = NAME(mill[0].fromP);
  layer.innerHTML = `<div class="mill-head"><b>デッキの上から墓地へ送る${n}枚</b><span>${esc(who)}のデッキ</span></div><div class="mill-row"></div>`;
  $('.droot').appendChild(layer);
  const row = layer.querySelector('.mill-row');
  const els = mill.map(m => { const e = document.createElement('span'); e.className = faceCls(m.d) + ' mill-card'; e.style.width = cw + 'px'; e.style.fontSize = (cw / 8).toFixed(1) + 'px'; e.innerHTML = faceImg(m.u, m.d); row.appendChild(e); return e; });
  const deck = P.piles[`${mill[0].fromP}:deck`];
  els.forEach((e, i) => {
    const r = e.getBoundingClientRect();
    if (deck) e.animate([{ transform: `translate(${deck.left + deck.width / 2 - r.left - r.width / 2}px,${deck.top + deck.height / 2 - r.top - r.height / 2}px) scale(.4)`, opacity: .3 }, { transform: 'none', opacity: 1 }],
      { duration: dur(420), delay: dur(i * 140), easing: 'cubic-bezier(.2,.8,.25,1)', fill: 'backwards' });
  });
  await wait(420 + (n - 1) * 140 + 1100);
  els.forEach((e, i) => P.from.set(mill[i].u, e.getBoundingClientRect()));
  layer.remove();
  void ch;
}
/** 残り表229（画面Y 01-01）：動く札も発動も帯も引く札も無い「空の札の動き」は、描き直しの初めに捨てる。前は空の続きが同じコマで描き直しをもう1回して（蘇生の［特殊召喚する］の後、CPU4倍遅くで約300ms）、0.3秒止まっていた。
 *  描き直しの初めに捨てるのは、残っていると選ぶ窓・扇が「演出がこの後ある」と待たされるため（fxSoon）。相手の考え中の待ちは、描き直しの終わりの playOppWait が同じだけする */
function dropIdleMoves() {
  const P = pendingMoves; if (!P || fxN > 0 || P.moves.length || (P.casts || []).length || P.win !== null || P.turn !== null || drawHold) return;
  pendingMoves = null; document.querySelectorAll('.fly-layer').forEach(l => { l.innerHTML = ''; }); seq.end = Math.max(seq.end, performance.now());
}
function playPendingMoves() {
  if (!pendingMoves || (fxN > 0)) return false;
  const P = pendingMoves; pendingMoves = null;
  // 効果の処理でドロー・手札に加える表示が続く時は、使った魔法・罠は先に飛ばさず、その表示が終わってから墓地へ（先輩 12-15）
  // 使った魔法・罠は、ドローの表示が続く時だけでなく、いつも取っておく（効果の動きと画面の更新が見え終わってから、間を置いて墓地へ。先輩 12-17）
  const late = P.moves.filter(m => m.to === 'gy' && m.d && m.d.kind !== 'monster' && !(P.cost && P.cost.has(m.u)) && wasResolved(m.u));
  fxN++; fxBlock();
  if (typeof oppStart === 'function') oppStart((P.casts || []).some(c => c.me));
  (async () => {
    let freed = false; // 残り表101（12-24 CODE）：自分の番のターンの帯の待ちと、その前後の間は「演出中」に数えない（その間も手札を引っ張れる）。引いた札が飛ぶ間だけは今までどおり待つ
    try {
      // 発動の演出（3D）：置き終わるまで待つ。この後の「相手が考え中」の間も、光と霧は流れ続ける（castSync）
      for (const c of P.casts || []) {
        const landed = fxPlugin.castStart(ROOT, c); castSync();
        await landed; // こちらが聞かれる時も、置き終わってから窓を出す（先輩 12-14：召喚→発動→チェーンするか→処理を1つずつ）
        if (c.me && typeof oppLanded === 'function') oppLanded();
      }
      // 置き場（墓地・除外・デッキ・EX）の枚数の数字は、カードが着いた時に増やす（画面はもう次の盤面なので、いったん来る分を引いておく）
      const incoming = {};
      for (const m of P.moves) {
        if (late.includes(m)) { if (['gy', 'banished'].includes(m.to)) bumpCnt(`${m.toP}:${m.to}`, -1); continue; } // 後で飛ばす札の数字は、着いた時に数える（残り表94：画面は次の盤面なので、いったん引いておく）
        if (!['gy', 'banished', 'deck', 'extra'].includes(m.to)) continue;
        const onBoard = ROOT.querySelector(`#board [data-uid="${m.u}"], #hand0 [data-uid="${m.u}"], #hand1 [data-uid="${m.u}"]`);
        if (onBoard && !onBoard.closest('[data-pile]')) continue; // 置き場の一番上に見えているカードは、置き場へ飛ぶカード
        m.cntKey = `${m.toP}:${m.to}`; incoming[m.cntKey] = (incoming[m.cntKey] || 0) + 1;
      }
      for (const [k, n] of Object.entries(incoming)) bumpCnt(k, -n);
      // 順番：コストのカード → 残りの移動。コストが飛ぶ間は、あとで動くカードを元の場所に写しで残す
      const drawM = drawHold ? P.moves.filter(m => drawHold.uids.includes(m.u)) : []; // 残り表86：相手のターンの始めのドローは、ターンが変わる前の動きの後で
      const costM = P.cost ? P.moves.filter(m => P.cost.has(m.u)) : [], restM = P.moves.filter(m => !costM.includes(m) && !late.includes(m) && !drawM.includes(m));
      const hold = new Map();
      if (costM.length) for (const m of restM) { const r = P.from.get(m.u); if (r) hold.set(m.u, ghost(m, { left: r.left, top: r.top + (r.height - r.width * 86 / 59) / 2, width: r.width })); }
      if (P.quick && typeof oppHold === 'function') await oppHold();
      if (costM.length) await Promise.all(costM.map((m, i) => flyOne(m, P, i)));
      hold.forEach(g => g.remove());
      // デッキの上から墓地へ送るカード（光の援軍など）：まず表にして中央に並べて見せてから、墓地へ送る
      const mill = restM.filter(m => m.from === 'deck' && m.to === 'gy' && !P.milled?.has(m.u));
      if (mill.length) await revealMill(mill, P);
      { const lv = restM.filter(m => ['mzone', 'szone', 'fzone', 'emz'].includes(m.from) && !['mzone', 'szone', 'fzone', 'emz'].includes(m.to)); if (lv.length >= 2) lv.forEach((m, k) => { m.one = k; }); } // 残り表117：場から去る札は1枚ずつ
      { const s0 = performance.now(); if (restM.some(m => m.to !== 'gy' && m.to !== 'banished')) await seqStep('move', 1); await Promise.all(restM.map((m, i) => flyOne(m, P, i))); seq.end = Math.max(seq.end, performance.now()); if (restM.length) fxmFx('move', null, s0); } // 札が場に置かれる・手札に戻る動きも、前の動きから間を置いて始める
      if (P.win !== null) { await seqStep('wban', 2100); /* 143番：決着の帯は、LPが0になって0.1秒で出す（前は0.8秒＋待ち） */ const bp = banner(P.win === 'draw' ? '引き分け' : `${resultText(P.win, cpuMode() || netMode(), ME())}${P.win === ME() || !(cpuMode() || netMode()) ? '！' : '…'}`, P.win === ME() || !(cpuMode() || netMode()) ? 'win' : 'lose', 2100); endSpeakNow(); await bp; /* 143番：CPUの最後のセリフは帯と同時に（CODEの決め：帯とセリフは重ねて流す）。帯が消えたら結果の窓 */ /* 残り表97：決着の帯は、見えている間（出入りの間を除く）が1.5秒以上になる長さ。1800では約1.4秒で消えていた */ }
      else if (P.turn !== null) {
        if (P.turn === ME() && !isRemote(P.turn) && fxN === 1) { freed = true; fxN = 0; fxBlock(); }
        const text = cpuMode() ? (P.turn === 0 ? 'あなたのターン' : 'CPUのターン') : `${NAME(P.turn)}のターン`;
        const drawing = pendingSummons.some(j => j && j.handAdd && j.p === P.turn && sortsHand(P.turn));
        const odraw = HN && !drawing && !!drawHold && drawHold.p === P.turn; // 146番：試作版の手札（HN）はターンの帯を出さない（中央の板が見せる）。帯の待ちをやめ、すぐ引く
        await seqStep(odraw ? 'odraw' : 'banner', drawing || odraw ? 1 : 1000); // ドローと続けて出す帯は、ドローの列に合わせる
        if (drawing) { if (!HN) banner(text, (P.turn === 0 ? 'me' : 'opp') + ' with-draw', 1600, $('.droot')); } // 待たずに、すぐドローの演出へ
        else if (!HN) await banner(text, P.turn === 0 ? 'me' : 'opp', 1000);   // 試作版：ターンの表示は中央の板が見せる
      }
      if (drawHold && freed) { freed = false; fxN++; fxBlock(); } // 引いた札が飛ぶ間は待つ
      if (drawHold) { const h = drawHold; drawHold = null; await wait(HN ? 0 : 250); bumpCnt(`${h.p}:deck`, -h.uids.length); morphKids(handEl(h.p), renderHand(h.p)); if (HN) hnOppFan(); await Promise.all(drawM.map((m, i) => flyOne(m, P, i))); } // 残り表86：ターンが変わってから、デッキから1枚ずつ引く
    } catch (e) { console.error(e); }
    drawHold = null;
    document.querySelectorAll('.fly-layer').forEach(l => { l.innerHTML = ''; });
    if (late.length) { // 取っておく札は、元の場所に写しで残す
      const ghosts = late.map(m => { const r = P.from.get(m.u); if (!r) return null; const g = ghost(m, { left: r.left, top: r.top + (r.height - r.width * 86 / 59) / 2, width: r.width }); lateLayer().appendChild(g); return g; }).filter(Boolean);
      lateGy = lateGy ? { moves: [...lateGy.moves, ...late], P: lateGy.P, ghosts: [...lateGy.ghosts, ...ghosts] } : { moves: late, P, ghosts }; // 続けて来た分は足す（前の札を失わない）
    }
    if (!freed) { fxN = Math.max(0, fxN - 1); fxBlock(); }
    render();
  })();
  return true;
}
/* LP：数字をなめらかに増減させる */
const lpShown = [null, null], lpAnim = [0, 0], lpBusy = [false, false];
/* 185番（画面係X 6代目 12-29）：戦闘で札が壊れる時、台のLPの減りが順番の列で壊れる3D演出の後ろに並び、ダメージの数字から約4秒動かなかった（自分の攻撃・CPUの攻撃とも）。
 * 戦闘のダメージは、数字が出た瞬間（lpHit）から LP_HIT で数え始める。列には今までどおり並べるが、先に始めた時は列の番が来ても2回は数えない */
const lpHitAt = [-1e9, -1e9], lpHitWake = [null, null];
function lpHit(p) {
  if (p !== 0 && p !== 1) return; lpHitAt[p] = performance.now(); const f = lpHitWake[p]; lpHitWake[p] = null; if (f) { f(); return; }
  // 壊れる3D演出の間は描き直し（render）を止めているので、台の数字はここで動かす（揺れも同じ時に）
  const el = S && sideEl(p)?.querySelector('.lp'), to = S && S.players[p].lp; if (!el || to == null || lpShown[p] === to) return;
  tweenLp(el, p, to); if (to < lastLp[p]) { el.classList.remove('hit'); requestAnimationFrame(() => el.classList.add('hit')); } lastLp[p] = to;
}
function tweenLp(el, p, to) {
  if (lpBusy[p] && lpShown[p] === to) return; // 待ち・動いている最中は、数字に触らない
  const from = lpShown[p] ?? to;
  lpShown[p] = to;
  if (from === to || fxMode() === 'none') { lpBusy[p] = false; lpAnim[p]++; el.textContent = to; return; }
  lpBusy[p] = true;
  const id = ++lpAnim[p], d = dur(LP_MS); // ライフの数字は、前の動きが終わってから少しだけ間を置いて、短く数える（145番）
  el.textContent = from;
  let t0 = 0, go = false;
  const start = () => { if (go || id !== lpAnim[p]) return; go = true; if (lpHitWake[p] === wake) lpHitWake[p] = null; t0 = performance.now(); fxmFx('lp', null, t0, t0 + d); requestAnimationFrame(step); };
  const wake = () => setTimeout(start, LP_HIT);
  { const ago = performance.now() - lpHitAt[p]; if (ago < 1500) setTimeout(start, Math.max(0, LP_HIT - ago)); /* 数字がもう出ている */ else if (battleHold && performance.now() - battleHold.t0 < 4000 && to < from) lpHitWake[p] = wake; /* 戦闘の数字がこれから出る */ }
  const step = now => {
    if (id !== lpAnim[p]) return;
    const k = Math.min(1, (now - t0) / d), v = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)));
    el.textContent = v;
    if (k < 1) requestAnimationFrame(step); else lpBusy[p] = false;
  };
  seqStep('lp', d).then(start); // 順番の列に並ぶ（戦闘の数字で先に始めていれば何もしない）
}

/* ---------- シート（スマホ） ---------- */
const ZONE_Q = /を出す(相手の)?モンスターゾーン$/; // 相手の：おジャマトリオ・溶岩魔神ラヴァ・ゴーレムなどで、相手の列のマスを選ぶ（12-23 先輩「効果を使った人が選ぶ」）
/** 効果で特殊召喚するマスを選んでいる時：選べるマス（uid → 答えの番号） */
function zonePick() {
  if (!S || !S.pending || isRemote(S.pending.request.player) || askFront()) return null; // 読む窓の後で（askFront）
  const r = S.pending.request;
  if (r.kind !== 'option' || !ZONE_Q.test(r.prompt)) return null;
  const p = /相手のモンスターゾーン$/.test(r.prompt) ? 1 - r.player : r.player, map = new Map(); // 相手の列に出す時は、相手のマスを光らせる
  const flip = p !== r.player; // 相手の列：番号は選ぶ人から見た左から（エンジンの番号 = 5 - 番号）
  r.options.forEach((o, i) => { const n = Number((o.match(/(\d+)$/) || [])[1]); const z = flip ? 5 - n : n - 1; if (z >= 0 && z <= 4) map.set(`${p}:mz:${z}`, i); });
  return { r, map };
}
/** 説明欄のボタンで置く時の、置けるマス（mz / st のキー）。選ぶ必要が無ければ null */
let actPick = null, actPickView = null;
/** 置くマスを選ぶ形にする。スマホで、置けるマスが全部手札の後ろに隠れている時は、選ぶ間だけ手札を下げる（先輩 12-22「スケープゴートが伏せれない」：390×714 では魔法・罠のマスが5つとも手札に隠れ、押せなかった） */
function actPickStart(a, zs) {
  actPick = { a, zones: new Set(zs) };
  if (narrow() && hvm !== 'look') {
    const hit = k => { const el = ROOT.querySelector(`#board [data-zone="${k}"]`); if (!el) return false; const q = el.getBoundingClientRect(); if (!q.width) return false; const t = ROOT.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return !!(t && t.closest && t.closest('[data-zone]') === el); };
    if (![...zs].some(hit)) { actPickView = hvm; setView('look'); }
  }
  render();
}
function actPickEnd() { const v = actPickView; actPickView = null; if (v && hvm === 'look') setView(v); }
/** アドバンス召喚・セットの生け贄：説明欄の「リリース：A・B」のどれかを押すと、場の札にダイヤが浮き、札を押して選ぶ（先輩 12-21）。
 *  { card, type, need, opts:Set(uid), chosen:[], acts:[その札の、生け贄つきの召喚・セット] }。説明欄の名前（組み合わせ）は情報として残す */
let triPick = null;
function triStart(a) {
  const acts = legalActions(S).filter(x => x.card === a.card && x.type === a.type && x.tributes && x.tributes.length);
  if (!acts.length) return false;
  triPick = { card: a.card, type: a.type, need: acts[0].tributes.length, opts: new Set(acts.flatMap(x => x.tributes)), chosen: [], acts };
  return true;
}
/** 選んだ数がそろったら、その組み合わせの召喚の手を返す（そろわなければ null） */
function triDone() {
  const t = triPick; if (!t || t.chosen.length < t.need) return null;
  return t.acts.find(x => x.tributes.length === t.chosen.length && x.tributes.every(u => t.chosen.includes(u))) || null;
}
function actZones(a) {
  if (!S.cards[a.card] || S.cards[a.card].zone !== 'hand' || a.zone !== undefined) return null;
  const P = S.players[ME()], d = defOf(S, a.card); // 自分の盤面（オンライン対戦の席1でも、下の盤面）
  if (a.type === 'normalSummon' || a.type === 'setMonster') {
    const free = P.mzone.map((v, i) => (v === null || (a.tributes || []).includes(v) ? i : -1)).filter(i => i >= 0);
    return free.map(i => `${ME()}:mz:${i}`);
  }
  if ((a.type === 'setSpellTrap' || a.type === 'activate') && d.kind !== 'monster' && d.subtype !== 'フィールド') return P.szone.map((v, i) => (v === null ? `${ME()}:st:${i}` : null)).filter(Boolean);
  return null;
}
/** マス選びの案内と光るマスを、すぐ消す（マスを押した時。演出の間も残らないように） */
/** 場のカードを選ぶ選択なら、その選択（盤面の上で直接選ぶ。No.19）。候補に手札・墓地などがまざる時は、今までどおり窓の一覧 */
function fieldPick() {
  if (!S || !S.pending || isRemote(S.pending.request.player) || askFront()) return null; // 読む窓の後で（askFront）
  const r = S.pending.request;
  if (r.kind !== 'cards' || !r.options.length || isDeckPick(r)) return null;
  return r.options.every(u => S.cards[u] && ['mzone', 'emz', 'szone', 'fzone'].includes(S.cards[u].zone) && ROOT.querySelector(`#board [data-uid="${u}"]`)) ? r : null;
}
function clearZoneTip() { clearMarks(ROOT); ROOT.querySelectorAll('#board .zone-pick, #board .fp-on, #board .fp-sel').forEach(el => el.classList.remove('zone-pick', 'fp-on', 'fp-sel')); const t = $('.zone-tip'); if (t) t.remove(); }
/** マス選びの案内を、盤面のすぐ上（LPの箱にかぶらない所）に出す */
function placeTip(tip) {
  const b = $('#board'); if (!b) return;
  // PC：ページ上の帯（タイトルの右の空き）に、1行で出す。盤の札・下のボタン・右の欄のどれにも重ならない（先輩 12-21：下のボタンの帯と重なって読めなかった）
  if (!narrow()) { tip.classList.add('top-line'); tip.style.top = '8px'; return; }
  tip.classList.remove('top-line');
  layJob('tip', 1, () => b.getBoundingClientRect().top, top => { if (tip.isConnected) tip.style.top = Math.max(8, top + 6) + 'px'; }); // 残り表124（12-24）：描き直しの途中で読むと、卓の全部の画面の計算をその場でさせていた。終わりのまとめ読みで
}
function renderZonePick() {
  if (castPick && castPick.p === (S && S.pending)) { castPickMarks(); return; } // 3Dの中で選ぶ間は、画面上の吹き出しを出さない。ダイヤだけは、描き直しのたびに付け直す
  ROOT.querySelectorAll('#board .zone-pick').forEach(el => el.classList.remove('zone-pick'));
  let tip = $('.zone-tip');
  const marks = new Map(); // 選べる所に浮くダイヤ（pickmark.js）。このあと各場合で入れて、最後に合わせる
  const done = () => syncMarks(ROOT, marks);
  if (triPick && !fxSoon() && fxN === 0 && S.cards[triPick.card] && S.cards[triPick.card].zone === 'hand') {
    ROOT.querySelectorAll('#board .fp-on, #board .fp-sel').forEach(el => el.classList.remove('fp-on', 'fp-sel'));
    for (const u of triPick.opts) { const el = ROOT.querySelector(`#board [data-uid="${u}"]`); if (!el) continue; const on = triPick.chosen.includes(u); el.classList.add(on ? 'fp-sel' : 'fp-on'); marks.set(hostOf(el), on ? 'sel' : 'on'); }
    if (!tip) { tip = document.createElement('div'); tip.className = 'zone-tip'; $('.droot').appendChild(tip); }
    tip.innerHTML = `<b>リリースする札を押してください</b><small>「${esc(defOf(S, triPick.card).name)}」　${triPick.need}体（選んだ数 ${triPick.chosen.length}）　ほかを押すとやめる</small>`; placeTip(tip);
    done(); return;
  }
  if (triPick) triPick = null; // 札が手札から動いた・演出が始まった：やめる
  if (actPick && !fxSoon() && fxN === 0) {
    for (const k of actPick.zones) { const el = ROOT.querySelector(`#board [data-zone="${k}"]`); if (el) { el.classList.add('zone-pick'); marks.set(hostOf(el), 'on'); } }
    if (!tip) { tip = document.createElement('div'); tip.className = 'zone-tip'; $('.droot').appendChild(tip); }
    tip.innerHTML = `<b>置くマスを押してください</b><small>「${esc(defOf(S, actPick.a.card).name)}」　ほかを押すとやめる</small>`; placeTip(tip);
    done(); return;
  }
  ROOT.querySelectorAll('#board .fp-on, #board .fp-sel').forEach(el => el.classList.remove('fp-on', 'fp-sel'));
  const fp = fxSoon() || fxN > 0 || (castPick && castPick.p === S.pending) ? null : fieldPick();
  if (fp) {
    for (const x of fp.options) { const el = ROOT.querySelector(`#board [data-uid="${x}"]`); if (el) { el.classList.add(pick.includes(x) ? 'fp-sel' : 'fp-on'); marks.set(hostOf(el), pick.includes(x) ? 'sel' : 'on'); } }
    if (!narrow()) { if (tip) tip.remove(); done(); return; } // 残り表100：PCは右の欄（あなたの選択）に同じ案内・札・決定が出ている。上の帯には出さない（3か所に同じ案内が出て、帯が「手札／卓」の切りかえにも重なっていた）
    if (!tip) { tip = document.createElement('div'); tip.className = 'zone-tip'; $('.droot').appendChild(tip); }
    const n = fp.min === fp.max ? `${fp.min}枚` : `${fp.min}〜${fp.max}枚`, ok = pick.length >= fp.min && pick.length <= fp.max;
    tip.innerHTML = `<b>${esc(WHO(fp.prompt))}</b><small>光っているカードを押して選ぶ（${n}）${fp.max > 1 ? `・選んだ数 ${pick.length}` : ''}</small>`
      + (fp.max > 1 || fp.min === 0 ? `<span class="fp-btns">${fp.min === 0 ? '<button type="button" class="btn small" data-fp="skip">選ばない</button>' : ''}${fp.max > 1 ? `<button type="button" class="btn small primary" data-fp="ok"${ok ? '' : ' disabled'}>決定</button>` : ''}</span>` : '');
    if (!narrow()) placeTip(tip); // PC：ページ上の帯に出す
    else { const b = $('#board'); if (b) { tip.classList.remove('top-line'); layJob('tip', 1, () => [b.getBoundingClientRect().bottom, tip.getBoundingClientRect().height, innerHeight], ([bb, h, ih]) => { if (tip.isConnected) tip.style.top = Math.max(8, Math.min(bb + 6, ih - h - 8)) + 'px'; }); } } // スマホ：盤面のカードを隠さないように、盤面のすぐ下に出す
    done(); return;
  }
  const zp = fxSoon() || fxN > 0 ? null : zonePick();
  if (!zp) { if (tip) tip.remove(); done(); return; }
  for (const k of zp.map.keys()) { const el = ROOT.querySelector(`#board [data-zone="${k}"]`); if (el) { el.classList.add('zone-pick'); marks.set(hostOf(el), 'on'); } }
  if (!tip) { tip = document.createElement('div'); tip.className = 'zone-tip'; $('.droot').appendChild(tip); }
  tip.innerHTML = `<b>${/相手のモンスターゾーン$/.test(zp.r.prompt) ? '相手の列の、出すマスを押してください' : '出すマスを押してください'}</b><small>「${esc(zp.r.prompt.replace(ZONE_Q, '').replace(/^「|」$/g, ''))}」</small>`; placeTip(tip);
  if (narrow() && /相手のモンスターゾーン$/.test(zp.r.prompt)) { const b = $('#board'); if (b) { tip.classList.remove('top-line'); layJob('tip', 1, () => [b.getBoundingClientRect().bottom, tip.getBoundingClientRect().height, innerHeight], ([bb, h, ih]) => { if (tip.isConnected) tip.style.top = Math.max(8, Math.min(bb + 6, ih - h - 8)) + 'px'; }); } } // スマホ：相手の列を隠さないように、盤面のすぐ下に（選ぶ札と同じ置き方）
  done();
}
/* ---------- チェーンの確認の窓：相手が発動したカードを大きく出して、効果を読んでから「発動する・しない・盤面を確認」を選ぶ（12-12 先輩） ---------- */
let askPeek = false, askFor = null;
let readDoneAt = 0; // チェーンの確認を終えた時刻（そのあと STAGE_GAP あけて、効果の処理＝3D演出を始める）
let readWait = null; let readLastUid = null; // readLastUid：最後に［処理へ］を押した窓の札（151番：その札の「チェーンの確認」の段は窓で済んだので、もう1回待たない） // 演出の途中で、相手の発動を読んでもらっている { n, done }
/** 演出の順番の中で「確認した」を待つ */
function readNotice(n) {
  if (!askNotes.includes(n) || !S || !S.cards[n.uid] || !$('#askDlg')) return Promise.resolve();
  fxRec('stage', n.uid, { key: 'chain' }); // 点検用：チェーンの確認の段の始まり
  try { noteFaceUp(n.uid); } catch { /* 見せ方だけ */ } // 150・151番：表になった札（リバース・太陽の書で表に）は、窓を出す前に場で表にして見せる（盤の描き直しは演出の後なので、裏のまま窓が出ていた）
  return new Promise(done => { readWait = { n, done }; if (typeof glowOn === 'function') glowOn(n.uid); if (typeof actGhostOn === 'function') actGhostOn(n.uid); askOnly(); renderAsk(); });
}
/** 150・151番：読む窓の札が場で裏の絵のまま（盤の描き直しより前）なら、その要素を表の絵に描きかえる。戦闘で壊れた札（もう墓地）は、表側守備表示で */
function noteFaceUp(uid) {
  const el = ROOT.querySelector(`#board .zone:not(.pile) > [data-uid="${uid}"]`), c = S && S.cards[uid];
  if (!el || !c || !c.faceUp || !el.classList.contains('back')) return;
  const was = [c.zone, c.position], onF = ['mzone', 'emz', 'szone', 'fzone'].includes(c.zone); if (!onF) { c.zone = 'mzone'; c.position = 'def'; }
  const t = document.createElement('div'); try { t.innerHTML = cardHtml(uid, { field: true }); } finally { [c.zone, c.position] = was; }
  const nn = t.firstElementChild; if (!nn) return;
  const vis = el.style.visibility; el.className = nn.className; el.innerHTML = nn.innerHTML; el.style.cssText = nn.style.cssText; el.style.visibility = vis;
}
/** 3D演出の門（12-24 先輩「死者蘇生で、確認の窓より先に3Dが始まった。全てのカードで、効果を確認して処理ボタンを押してから演出に入って」）。
 *  効果の3D（差しこみ口の tryPluginFx）は、みなここを通って始める（カードごとのつぎはぎにしない）。
 *  ① 読む窓が開いている間（readWait）は、［処理へ］が押されるまで待つ。② その札の発動を、まだ窓で読んでいない（askNotes に残る）なら、ここで窓を出して待つ。
 *  演出の準備（warm）には触らない。窓が無い時は待たない（止まりを足さない） */
async function fx3dGate(uid) {
  if (globalThis.__demoOwnFx) return;
  for (let n = 0; n < 4; n++) {
    if (readWait) { const w = readWait; await new Promise(res => { const d = w.done; w.done = () => { d(); res(); }; }); continue; }
    const note = uid != null && askNotes.find(x => x.uid === uid);
    if (note && S && S.winner === null && S.cards[uid]) { await readNotice(note); askNotes = askNotes.filter(x => x !== note); continue; }
    return;
  }
}
async function fx3dPlay(info) { await fx3dGate(info.castUid); fxRec('stage', info.castUid, { key: 'fx3d' }); return fxPlugin.tryPluginFx(ROOT, info); }
/** 読む窓だけを残す：先に描いてあった自分の選ぶ物を、画面からしまう（答える物は1つだけ・askFront） */
function askOnly() { try { clearZoneTip(); closeFan(); const ds = $('#detailSheet'); if (ds && ds.classList.contains('open') && S && S.pending && !isRemote(S.pending.request.player)) { ds.classList.remove('open'); const sc = $('#scrim'); if (sc) sc.hidden = true; } } catch { /* しまうのは任意 */ } }
/** 145番の戻り（画面係X 7代目 12-30・門A10 PC@928秒 2339ms）：発動のコストで払ったLPは、［処理へ］で台を動かす。前は効果の処理の3D演出（チキンレースの自壊など）の間は描き直しが止まり、演出が終わるまで台の数字が動かなかった */
const costPay = new Map(); // uid → [{ p, amount }]
function costLpShow(uid) {
  const list = costPay.get(uid); costPay.clear(); if (!list || !S || fxMode() === 'none') return;
  for (const { p, amount } of list) { const el = sideEl(p)?.querySelector('.lp'); const from = lpShown[p]; if (!el || from == null) continue; const to = Math.max(S.players[p].lp, from - amount); if (to < from) { tweenLp(el, p, to); lastLp[p] = to; } }
}
function readDone() {
  const w = readWait; if (!w) return false;
  readWait = null; readDoneAt = performance.now(); readLastUid = w.n.uid; askNotes = askNotes.filter(n => n !== w.n);
  fxRec('stage', w.n.uid, { key: 'press' }); // 点検用：読む窓の［処理へ］を押した時刻
  if (typeof glowEnd === 'function') glowEnd(w.n.uid); // 「処理へ」：光を消す
  costLpShow(w.n.uid);
  const dlg = $('#askDlg'); if (dlg) { dlg.hidden = true; dlg.dataset.key = ''; }
  w.done();
  return true;
}
function noticeInfo() {
  if (!S || S.winner !== null) askNotes = [];
  const n = askNotes[0];
  if (!n || !S.cards[n.uid]) { if (n) askNotes.shift(); return null; }
  return { uid: n.uid, note: n };
}
function askInfo() {
  if (!S || S.winner !== null || S.pending || !humanActing() || S.window.kind !== 'priority' || shouldAutoPass()) return null;
  const top = S.chain[S.chain.length - 1], w = S.window;
  let uid = top ? top.uid : null;
  if (uid === null) {
    if (w.mode === 'summoning' && w.cont.type === 'summon') uid = w.cont.uid;
    else if (S.battle && S.battle.step === 'declared') uid = S.battle.attacker;
    else { const ev = [...S.lastEvents].reverse().find(e => e.type === 'summoned'); if (ev) uid = ev.uid; }
  }
  if (uid !== null && !(S.cards[uid].faceUp || S.cards[uid].zone === 'gy' || !isRemote(S.cards[uid].controller))) uid = null;
  return { uid, top, acts: activatableList(S, actorOf(S)) };
}
/** 相手が使った札を、相手のセリフ欄に（名前と効果の全文）。卓の上の帯はやめた（先輩 12-21） */
function askSay(info) {
  const el = $('#askSay'); if (!el) return;
  const d = info && info.uid !== null && info.uid !== undefined ? defOf(S, info.uid) : null;
  const opp = !!info && !!d && (info.top ? isRemote(info.top.player) : isRemote(S.cards[info.uid].controller));
  if (!opp) { el.hidden = true; return; }
  const k = info.uid + '|' + (info.top ? S.chain.length : 0);
  if (el.dataset.k !== k) {
    el.dataset.k = k;
    el.querySelector('.speech-who').textContent = NAME(info.top ? info.top.player : S.cards[info.uid].controller);
    el.querySelector('.as-name').textContent = `「${d.name}」${info.top ? 'を発動' : ''}`;
    const t = el.querySelector('.as-text'); t.textContent = d.text || ''; t.scrollTop = 0;
  }
  el.hidden = false;
}
/** 残り表39：中でスクロールする文の欄に、下に続きがある間だけ .more を付ける（CSS で下の端をぼかす） */
function scrollMore(el) {
  if (!el) return; const chk = () => el.classList.toggle('more', el.scrollHeight - el.clientHeight - el.scrollTop > 4);
  if (!el.__more) { el.__more = true; el.addEventListener('scroll', chk, { passive: true }); }
  requestAnimationFrame(chk);
}
/** 残り表32：確認の窓の効果の文（.ask-card）が窓の中でスクロールする時、下に続きがあると分かるよう、下の端をぼかす（一番下まで読んだら消す） */
function askMoreInit() {
  const box = $('#askBox'); if (!box || box.__more) return; box.__more = true;
  const chk = () => { const c = box.querySelector('.ask-card'); if (c) c.classList.toggle('more', c.scrollHeight - c.clientHeight - c.scrollTop > 4); };
  box.addEventListener('scroll', chk, true);
  new MutationObserver(() => requestAnimationFrame(chk)).observe(box, { childList: true });
  if (typeof ResizeObserver === 'function') new ResizeObserver(() => chk()).observe(box);
}
function renderAsk(duringFx = false) {
  askMoreInit();
  const dlg = $('#askDlg'); if (!dlg) return;
  dlg.style.zIndex = readWait ? '91' : '34'; // 34＝対象の矢印（33）の上。演出の途中で読む時は、指を止める幕（90）の上
  const busy = duringFx || fxN > 0 || fxSoon() || fan || actPick || zonePick();
  let info = busy ? null : askInfo();
  if (info && askFor !== S) { askFor = S; askPeek = false; }
  // 応答を聞く窓で見えるカードは、読んだことにする
  if (info && !askPeek && info.top) askNotes = askNotes.filter(n => n.uid !== info.top.uid);
  if (!busy && noticeReady()) info = noticeInfo() || info; // 聞かれなかった発動は、先に「確認した」の窓で読む
  if (readWait) info = { uid: readWait.n.uid, note: readWait.n };
  const show = !!info && (!!info.note || !askPeek);
  askSay(show && HN && !info.note ? info : null);
  if (!show) { dlg.hidden = true; dlg.dataset.key = ''; dlg.classList.remove('hnb'); hnBarSync(); return; }
  if (dlg.hidden) toastDropNo(); // 残り表234（1-1 即時修正担当・門A 0426 664）：問いの窓が開く時、前に出ていた「置けません」は消す（知らせと窓が1.8秒重なった・知らせは1つずつ）
  if (HN && !info.note) { // ?hand=new：大きな「発動の確認」窓をやめ、細い帯だけ。押すのは下の［チェーンする］［発動しない］、光る札を押しても発動できる
    const bk = 'hnb|' + String(S.turn) + '|' + S.chain.length + '|' + info.uid + '|' + S.log.length;
    if (dlg.hidden || dlg.dataset.key !== bk || !dlg.classList.contains('hnb')) {
      const d = info.uid !== null ? defOf(S, info.uid) : null;
      const who = info.top ? (info.top.player === actorOf(S) ? 'あなたが' : NAME(info.top.player) + 'が') : '';
      const head = info.top ? `<span class="hnb-ch">チェーン${S.chain.length}</span><b>${esc(who)}「${esc(d ? d.name : '')}」を発動</b>` : `<span class="hnb-ch">確認</span><b>${d ? '「' + esc(d.name) + '」' : ''}発動できる札があります</b>`;
      dlg.querySelector('#askBox').innerHTML = `<div class="hnb-in" data-hnbelt><div class="hnb-h">${head}<span class="hnb-more">▼ 全文</span></div>${d ? `<div class="hnb-tx">${esc(d.text || '')}</div>` : ''}</div>`;
      dlg.dataset.key = bk; dlg.classList.remove('open');
    }
    dlg.classList.add('hnb'); dlg.hidden = false; hnBarSync(); return;
  }
  dlg.classList.remove('hnb');
  const key = info.note ? 'note|' + info.note.seq : String(S.turn) + '|' + S.chain.length + '|' + info.uid + '|' + info.acts.map(x => x.uid + ':' + x.effect).join(',') + '|' + S.log.length;
  if (dlg.hidden || dlg.dataset.key !== key) {
    const kc = d => (d.kind === 'trap' ? 'k-trap' : d.kind === 'spell' ? 'k-spell' : 'k-mon');
    let card = '', tag = '';
    if (info.uid !== null) {
      const d = defOf(S, info.uid);
      const typeLine = d.kind === 'monster' ? `${d.attribute}属性・${d.race}・★${d.level}・攻${d.atk}／守${d.def}` : `${d.subtype}${d.kind === 'spell' ? '魔法' : '罠'}`;
      tag = `<span class="ask-tag ${kc(d)}">${d.kind === 'trap' ? '罠' : d.kind === 'spell' ? '魔法' : 'モンスター'}</span>`;
      card = `<div class="ask-card"><span class="${faceCls(d)} ask-face">${faceImg(info.uid, d)}</span><div class="ask-text"><b>${esc(d.name)}</b><small>${esc(typeLine)}・${esc(NAME(info.note ? info.note.player : S.cards[info.uid].controller))}</small><p>${esc(d.text)}</p></div></div>`;
    }
    if (info.note) {
      dlg.querySelector('#askBox').innerHTML = `<div class="ask-head"><b id="askTitle">${esc(NAME(info.note.player))}が発動</b>${tag}</div>${whereLine(info.uid, info.note.player)}${card}<div class="ask-btns"><button class="su-deck ask-sub" data-askok="1"><b>処理へ</b><small>押すと、効果の処理を始めます</small></button></div>`;
      dlg.dataset.key = key; dlg.hidden = false; return;
    }
    const title = info.top ? (info.top.player === actorOf(S) ? `チェーン${S.chain.length}（自分）` : `チェーン${S.chain.length}　${esc(NAME(info.top.player))}が発動`) : '発動の確認';
    const multi = uid => info.acts.filter(x => x.uid === uid).length > 1;
    const acts = info.acts.map(x => {
      const d = defOf(S, x.uid), eff = (SCRIPTS[S.cards[x.uid].code]?.effects || []).find(e => e.id === x.effect);
      return `<button class="su-deck ${kc(d)}" data-act='${esc(JSON.stringify({ type: 'activate', card: x.uid, effect: x.effect }))}'><b>${info.top ? 'チェーンする' : `「${esc(d.name)}」${multi(x.uid) && eff ? `の${esc(eff.label)}` : ''}を発動`}</b><small>${info.top ? `「${esc(d.name)}」${multi(x.uid) && eff ? `の${esc(eff.label)}` : ''}を発動` : '発動する'}</small></button>`;
    }).join('');
    dlg.querySelector('#askBox').innerHTML = `<div class="ask-head"><b id="askTitle">${title}</b>${tag}</div>${info.top ? whereLine(info.top.uid, info.top.player) : ''}${card}<p class="ask-q">${esc(respondPrompt())}</p><div class="ask-btns">${acts}<button class="su-deck ask-sub" data-act='{"type":"pass"}'><b>${info.top ? '処理へ' : '発動しない'}</b><small>${info.top ? 'チェーンしないで、効果の処理を始める' : 'このまま進む'}</small></button><button class="su-deck ask-sub" data-askpeek="1"><b>盤面を確認する</b><small>窓をしまう（下の「確認に戻る」で戻れる）</small></button></div>`;
    dlg.dataset.key = key;
  }
  dlg.hidden = false;
}
function renderSheets(duringFx = false) {
  renderAsk(duringFx);
  const humanChoice = S.pending && !isRemote(S.pending.request.player) && !askFront() && !zonePick() && !posOn() && !fieldPick() && !(castPick && castPick.p === S.pending) && !(deckCh && deckCh.p === S.pending);
  const detailOpen = !duringFx && narrow() && ((humanChoice && !peek && !fan && !isDeckPick(S.pending.request)) || /* 152番：扇で選ぶ間（扇がまだ開く前も）は、詳細の窓を後ろに重ねない */ (sheet === 'detail' && selected !== null));
  const logOpen = !duringFx && narrow() && sheet === 'log' && !detailOpen;
  const was = $('#detailSheet').classList.contains('open');
  $('#detailSheet').classList.toggle('open', detailOpen);
  if (was !== detailOpen && HN && typeof hnBarSync === 'function') hnBarSync(); // 楕円の真ん中（PICK）を窓の開け閉めに合わせる（残り表21番）
  $('#logSheet').classList.toggle('open', logOpen);
  $('#scrim').hidden = !(detailOpen || logOpen);
}
function closeSheets() {
  if (S.pending && !isRemote(S.pending.request.player)) peek = true;
  sheet = null; selected = null; detailOnly = null;
  render();
}

/* ---------- スマホの手札トレイ：上下のスワイプで開け閉め。閉じるとドック（エンドなど）が出る ---------- */
let trayOpen = true, trayAuto = false;
/* ---------- 手札の3つの見え方（先輩 12-16）：ふだん（normal）／左に払う＝操作の形（ops）／下に払う＝卓を見る形（look） ----------
 * 配置と見た目は web/hand-views.js、卓の傾けは web/board-tilt.js の setHv。ここは切り替えの動きだけ。
 * 手札を開いている＝ふだん。手札をしまっている（trayOpen=false）＝操作の形か卓を見る形 */
let hvm = 'normal';      // いまの見え方
let hvPinned = false;    // 先輩が自分で選んだ操作の形・卓を見る形（自分のターンの始まりに、勝手に手札を開き直さない）
let lefty = false;       // 左手で持つ（束とボタンの左右を入れかえる）
function hvApply(mode) {
  const r = $('.droot'); if (!r) return;
  r.classList.toggle('hv-look', mode === 'look'); hnBarSync();
  ROOT.querySelectorAll('#hvSwitch [data-hv]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.hv === mode)));
  if (mode === hvm) return;
  hvm = mode;
  measureBottom(true); // ボタンの欄の置き場が変わった後の高さを先に測る（盤面の収まる枠はそこから決まる）。すぐ後の傾けが使うので、その場で測る
  const p = setHv($('#board'), mode);
  // 傾けが終わったら、発動の光・つながりの光・チェーンの鎖が札に合うように作り直す（画面の形が変わった時と同じ）
  Promise.resolve(p).then(() => { try { window.dispatchEvent(new Event('resize')); } catch { /* 光は任意 */ } });
}
/** 見え方を先輩が選んだ時（払う・端のボタン・ホイール）。演出の間は変えない */
function setView(mode, byHand = false) {
  dbgTray(`setView(${mode})`);
  if (!S || mode === hvm) return false; // 演出の間でも切り替えられる（卓の傾きは、演出の45度が終わってから反映される）
  hvPinned = mode !== 'normal';
  // 指で手札をしまう時（byHand）は、手札の選んだ札と、その札の窓もやめる（選んだまま下へ払って閉じると、窓と選びが残って上へ払っても開かなかった。先輩 12-24 iPhone）
  const unsel = byHand && mode !== 'normal' && selected !== null && S.cards[selected] && S.cards[selected].zone === 'hand' && S.cards[selected].controller === ME();
  if (unsel) { selected = null; if (sheet === 'detail' || sheet === 'act') sheet = null; }
  setTray(mode === 'normal', false, mode === 'normal' ? null : mode);
  if (unsel) render();
  return true;
}
/* ?debug=tray：手札が下がった瞬間の記録（呼び元・tray の top・立体か平らか・.droot の class）を、画面の左上に最後の5件だけ小さく出す（先輩 12-21 iPhone で相手が置くたび手札が消える件の証拠取り） */
const DBG_TRAY = (() => { try { return new URLSearchParams(location.search).get('debug') === 'tray'; } catch { return false; } })();
const dbgLog = [];
function dbgTray(why) {
  if (!DBG_TRAY) return;
  try {
    const t = $('#tray'), r = t && t.getBoundingClientRect(), dr = $('.droot');
    dbgLog.push(`${Math.round(performance.now() / 100) / 10}s ${why} top=${r ? Math.round(r.top) : '-'} h=${r ? Math.round(r.height) : '-'} ${ROOT.querySelector('canvas.hand3d') ? '立体' : '平ら'} ${dr ? [...dr.classList].filter(c => /^(hn-|hv-|tray|fx|ov-|land)/.test(c)).join('.') : ''}`);
    while (dbgLog.length > 5) dbgLog.shift();
    let el = ROOT.querySelector('#dbgTray'); if (!el) { el = document.createElement('pre'); el.id = 'dbgTray'; el.style.cssText = 'position:fixed;left:0;top:0;z-index:9999;margin:0;padding:2px 4px;max-width:100vw;font:700 9px/1.3 monospace;color:#0f0;background:rgba(0,0,0,.75);pointer-events:none;white-space:pre-wrap;overflow-wrap:anywhere'; (ROOT.querySelector('.droot') || ROOT).appendChild(el); }
    el.textContent = dbgLog.join('\n');
  } catch { /* 記録は任意 */ }
}
if (DBG_TRAY) { // 手札の欄の top が動いたら、その時の呼び元の覚え書きと一緒に記録する
  let last = null; const tick = () => { const t = $('#tray'), y = t ? Math.round(t.getBoundingClientRect().top) : null; if (y !== null && last !== null && Math.abs(y - last) > 3) dbgTray(`動いた ${last}→${y}`); if (y !== null) last = y; requestAnimationFrame(tick); }; requestAnimationFrame(tick);
}
function setTray(open, auto = false, to = null) {
  dbgTray(`setTray(${open},${auto ? 'auto' : ''})`);
  trayOpen = open; trayAuto = auto && !open;
  const r = $('.droot'); if (!r) return;
  r.classList.toggle('tray-closed', !open);
  if (open) hvPinned = false;
  hvApply(open ? 'normal' : (to || 'look'));
  const h = $('#trayHandle'); if (h) h.setAttribute('aria-expanded', String(open));
  const n = S ? S.players[ME()].hand.length : 0;
  const l = $('#trayLbl'); if (l) l.textContent = open ? '下に払う＝ボタンだけ' : `上にスワイプで手札（${n}枚）`;
  measureBottom();
}
/** No.11（ボスの注文：プレイマットは全く動かない・伸び縮みしない）：下のボタンの欄は、チェーンの時などにボタンが増えて高くなる。
 * 盤面の高さをその時々の高さで決めると、盤面が伸び縮みする。盤面の高さは、画面の大きさごとに最初に測ったボタンの欄の高さで決めて、あとは変えない。
 * ボタンの欄がそれより高くなった時は、盤面の下の方に重なる（盤面は動かない） */
let dockBase = null;
/** 盤面の高さを決める時のボタンの欄の高さ。画面の大きさごとに、ふだんの時（チェーン・選ぶこと・決着が無い時）に最初に測った高さを使い、あとは変えない */
function dockBaseFor(real, calm = true, vw = innerWidth, vh = innerHeight) {
  const key = vw + 'x' + vh;
  if (!dockBase || dockBase.key !== key) dockBase = { key, h: 0 };
  if (!dockBase.h && calm && real > 0) dockBase.h = real;
  return dockBase.h || real;
}
function measureBottom(now = false) {
  const r = $('.droot'), t = $('#tray'), d = $('#dock'); if (!r || !t || !d) return;
  // 寸法を読むのは、描き直しの終わりにまとめて1回（残り表5・7・8）。手札の見え方を変える時（now）は、その場で測る（すぐ後の傾けがこの値を使う）
  if (now) layNow();
  const read = () => {
    const dh = Math.ceil(d.getBoundingClientRect().height), nar = narrow(), b = $('#board');
    return { vw: innerWidth, vh: innerHeight, dh, nar, b, th: nar && trayOpen ? Math.ceil(t.getBoundingClientRect().height) : 0, top: b && nar ? (typeof flatTop === 'function' ? flatTop(b, r) : b.getBoundingClientRect().top - r.getBoundingClientRect().top) : 0, bw: b && !nar ? b.clientWidth : 0 };
  };
  const write = ({ vw, vh, dh, nar, b, th, top, bw }) => { // 画面の大きさ（vw・vh）も読む時に（書いた後に innerHeight を読むと、その場で画面の計算をやり直していた 12-24）
    setVar(r, '--dock-h', dh + 'px');
    const bh = nar ? (trayOpen ? th : dh + 62) : dh;
    setVar(r, '--bottom-h', bh + 'px');
    if (b && nar) {
      const nbh = Math.max(260, Math.floor(vh - top - dockBaseFor(dh, (typeof hvm === 'undefined' || hvm === 'normal') && (!S || (!S.chain.length && !S.pending && S.winner === null)), vw, vh) - 8)) + 'px';
      // No.35（ボスの報告：ほとんどの演出でカードがずれる）：スマホのブラウザのバーが出入りすると画面の高さが変わり、盤面が伸び縮みしてマスが動く。
      // 演出の写しは始めに測った場所に描くので、演出の間は盤面の高さを変えず、終わった時に合わせる（fxBlock）
      if (fxN > 0 && r.style.getPropertyValue('--board-h') && r.style.getPropertyValue('--board-h') !== nbh) boardHeld = true;
      else setVar(r, '--board-h', nbh); // No.11：盤面はボタンの欄の高さが変わっても伸び縮みしない
    } else if (b) {
      // マスの幅 × 86/59 がカードの高さ。段はその半分
      const w = bw - 16, zw = (w - 6 * 5) / 6.48;
      setVar(r, '--hr', Math.max(16, Math.round(zw * 86 / 59 / 2 - 2)) + 'px');
    }
    if (typeof layTilt === 'function') layTilt(b);
  };
  if (now) write(read()); else layJob('mb', 1, read, write, true); // 欄の高さが後で変わった時は、ResizeObserver（#dock・#tray）がもう一度測る
}
/** 手札をしまった時の裏向きの束（操作の形）。枚数だけ見せる（中身は見せない）。手札が増減した時だけ作り直す */
function renderHandHold() {
  const el = $('#handHold'); if (!el) return;
  const coming = comingToHand(ME());
  const n = S.players[ME()].hand.filter(u => !coming.has(u)).length;
  if (el.dataset.key !== String(n)) {
    const k = Math.min(n, 7);
    el.innerHTML = `<span class="hv-deck">${Array.from({ length: k }, (_, i) => `<span class="card back hv-deck-card" style="--i:${i};--r:${((i % 2 ? 1 : -1) * (1 + i * .7)).toFixed(1)}deg"></span>`).join('')}<span class="hv-count">手札 ${n}枚</span></span>`;
    el.dataset.key = String(n);
  }
  el.setAttribute('aria-label', `手札（${n}枚）を裏向きにたたんだ束。押すと手札が開きます`);
  const r = $('.droot'); if (r) { r.classList.toggle('cpu-on', cpuMode() && !netMode()); r.classList.toggle('hv-lefty', lefty); }
  const um = $('#undoMini'); if (um) um.disabled = history.length === 0;
}
/* 自分のターンが始まったら（ドローの後のメインフェイズ1で）手札を開き、相手のターンになったら閉じる（CPU対戦） */
let trayTurn = null, trayWantOpen = false;
/** スマホを横にした時：手札は盤面にかぶるので、ふだんはしまっておく（軽くスワイプ・タップですぐ開く） */
const landscape = () => matchMedia('(max-width: 860px) and (orientation: landscape)').matches;
function turnTray() {
  if (!S || S.winner !== null) return;
  if (S.turn !== trayTurn) {
    trayTurn = S.turn;
    if (isRemote(S.turnPlayer)) trayWantOpen = false; // 相手の番でも、自分の手札は開いたまま（先輩 12-16）。閉じるのは先輩が払った時だけ
    else trayWantOpen = true; // 自分のターンでドローしたら、必ず手札を開いた形にする（先輩 12-17）
  }
  if (trayWantOpen && !isRemote(S.turnPlayer) && S.phase === 'main1' && humanActing() && !S.pending && S.window.kind === 'open') { trayWantOpen = false; if (!trayOpen || hvm !== 'normal') setTray(true); }
}
/** 返事が要る時（決着・選ぶ・チェーンの確認）。この時は手札をしまってボタンを見せる */
const trayNeedsReply = () => S.winner !== null || (humanActing() && (S.pending || (S.window.kind === 'priority' && activatableList(S, actorOf(S)).length)));
/** No.24：演出（手札に入る・シャカパチ）が、しまっている手札を自動で開いてよい時：自分のターンで、返事待ちが無く、
 * 返事のために自動でしまった手札でもない時だけ（No.11の決定②と同じ。サーチ→選ぶ→手札に入る→また選ぶ、で開く→閉じるをくり返さない） */
const trayMayOpen = () => !!S && S.turnPlayer === ME() && !isRemote(S.turnPlayer) && !trayNeedsReply() && !trayAuto && !hvPinned;
function autoTray() {
  turnTray();
  if (!narrow() || !S) return;
  // 返事が要る時・相手の番でも、手札は自動でしまわない（先輩 12-16：行動のたびに両者の手札が閉じる動きをやめる）。閉じるのは先輩が払った時だけ
  setTray(trayOpen, trayAuto);
}
/** 指の位置にある手札のカード（重なっている時は上のカード） */
function cardAt(x, y) {
  const cs = [...ROOT.querySelectorAll('#hand0 .card')];
  let best = null;
  for (const c of cs) { const r = c.getBoundingClientRect(); if (x >= r.left && x <= r.right && y >= r.top - 30 && y <= r.bottom + 30 && (!best || Number(c.style.getPropertyValue('--z')) > Number(best.style.getPropertyValue('--z')))) best = c; }
  if (best) return best;
  // カードの少し上下でも、横の位置がいちばん近いカード
  let d = 1e9;
  for (const c of cs) { const r = c.getBoundingClientRect(), k = Math.abs(x - (r.left + r.width / 2)); if (k < d && k < r.width) { d = k; best = c; } }
  return best;
}
/** カード1枚がパチッと震える */
function pachiCard(c) {
  play(['pachi1']);
  c.animate([{ translate: '0 0', rotate: '0deg' }, { translate: '0 -10px', rotate: '-3deg' }, { translate: '0 2px', rotate: '2deg' }, { translate: '0 -4px', rotate: '-1deg' }, { translate: '0 0', rotate: '0deg' }], { duration: 180, easing: 'ease-out' });
  if (navigator.vibrate) try { navigator.vibrate(6); } catch { /* 振動できない端末 */ }
}
/** 手札を左右にスワイプ：スワイプした向きに、カードが1枚ずつ震えてパチパチ鳴る */
let pachiBusy = false;
async function shakaPachi(toRight) {
  if (pachiBusy) return; pachiBusy = true;
  const cs = [...ROOT.querySelectorAll('#hand0 .card')]; if (!toRight) cs.reverse();
  for (const c of cs) {
    play(['pachi1']);
    c.animate([{ translate: '0 0', rotate: '0deg' }, { translate: '0 -9px', rotate: '-3deg' }, { translate: '0 2px', rotate: '2deg' }, { translate: '0 -4px', rotate: '-1deg' }, { translate: '0 0', rotate: '0deg' }], { duration: 170, easing: 'ease-out' });
    await wait(70);
  }
  pachiBusy = false;
}
/* 罠カードが手札に来たら、シャカパチ（手札が跳ねてパチパチ音） */
let handSeen = null;
function checkPachi() {
  const me = ME(), h = S.players[me].hand; // 下の手札（#hand0）は自分の席（オンライン対戦の席1でも）
  const prev = handSeen; handSeen = { p: me, set: new Set(h) };
  if (!prev || prev.p !== me) return;
  const fresh = h.filter(u => !prev.set.has(u) && defOf(S, u).kind === 'trap');
  if (!fresh.length) return;
  const el = $('#hand0'); if (!el) return;
  setTimeout(() => {
    fresh.forEach(u => { const c = el.querySelector(`.card[data-uid="${u}"]`); if (c) { c.classList.add('newtrap'); setTimeout(() => c.classList.remove('newtrap'), 1400); } });
    el.classList.remove('pachi'); void el.offsetWidth; el.classList.add('pachi');
    setTimeout(() => el.classList.remove('pachi'), 900);
    if (narrow() && !trayOpen && trayMayOpen()) setTray(true); // No.24：開くのは自分のターンで返事待ちが無い時だけ（開かない時は、しまった手札の扇が跳ねる）
    play(['pachi']);
  }, 450);
}
/* ---------- 電子パネルのマット（web/panelmat-table.js）へ：攻撃・効果の対象の矢印を知らせる。マットが無い時は、聞く人がいないだけで何も起きない ---------- */
let matKey = '';
function matSend(kind, pairs, once) { try { const d = ROOT && ROOT.querySelector('.droot'); if (d) d.dispatchEvent(new CustomEvent('panelmat', { detail: { kind, pairs, once: !!once } })); } catch { /* 矢印が出なくても対戦は進む */ } }
function matSync() {
  if (!S) return;
  let kind = null, pairs = [];
  if (fxN === 0 && !pendingMoves && S.winner === null) {
    if (S.battle) { kind = 'attack'; pairs = [[S.battle.attacker, S.battle.target]]; }
    else { const ls = S.chain.filter(l => l.targets.length); if (ls.length) { const onF = u => { const c = S.cards[u]; return !!c && ['mzone', 'emz', 'szone', 'fzone'].includes(c.zone); }; pairs = ls.flatMap(l => l.targets.map(t => [l.uid, t])).filter(p => onF(p[1])); if (pairs.length) kind = 'target'; } } // 先輩 12-21：対象の札が場から無くなった時点で、矢印を消す
  }
  const key = kind ? kind + JSON.stringify(pairs) : ''; if (key === matKey) return; matKey = key; matSend(kind, pairs);
}

function render() {
  if (netMode() && net.link && net.link.state && S !== net.link.state && !render.warned) { render.warned = true; console.warn('オンライン：画面の盤面と通信の部品の盤面がちがいます'); } // 開発者向けの見張り（MEMEの頼み）
  if (aim && !aim.held && (fxN > 0 || !!thinking || !humanActing() || S.pending)) endAim(); // 画面係E・664：指を離した後に残した「効果を発動」の狙いの層（画面いっぱい）が、相手の番・考え中・帯・演出の間ずっと残っていた
  if ((fxN > 0)) { renderSheets(true); return; } dropIdleMoves(); // 演出が終わってから画面を更新する（演出の間はシートを閉じておき、選ぶ画面も演出の後に開く）
  fxRec('render', null);
  if (fan && !(S.pending && !isRemote(S.pending.request.player) && isDeckPick(S.pending.request) && !(deckCh && deckCh.p === S.pending))) closeFan();
  canAct = new Set(S.pending || oppWaiting() ? [] : activatableList(S, actorOf(S)).map(a => a.uid)); calcLocks();
  let sheetHeld = false;
  layBatch(() => { renderBoard(); renderSide(); renderTop(); renderChain(); renderTargets(); tombAuto(); procAuto(); renderZonePick(); renderPosPick(); renderDetail(); renderLog(); renderDock(); sheetHeld = fxSoon(); renderSheets(sheetHeld); autoTray(); renderHandHold(); }); // 寸法を読む仕事は、ここの終わりにまとめて1回（残り表5・7・8） // シャカパチは手札をゆっくりなぞった時だけ（罠が来た時などの自動の演出はしない）
  castSync();
  glowSync();
  linkSync();
  chainSync();
  matSync();
  // これから召喚の演出をするカードは、演出が始まるまで盤面に出さない（先に置かれてから巻き戻って見えないように）
  if (!HN && narrow() && pendingSummons.some(j => j && j.handAdd && j.p === 0)) $('.droot').classList.add('hand-lifted');
  for (const j of pendingSummons) if (j && j.uid != null && !j.shown && !j.search && !j.handOpen && !j.handAdd) { const el = ROOT.querySelector(`#board [data-uid="${j.uid}"]`); if (el) el.style.visibility = 'hidden'; }
  for (const j of pendingSummons) if (j && j.handAdd && j.drew && !j.deckOut) bumpCnt(`${j.p}:deck`, j.added.length);
  for (const j of pendingSummons) if (j && j.search && !j.landed) bumpCnt(`${j.p}:deck`, 1); // 残り表94：サーチの札は、扇が出るまでデッキに数える
  if (lateGy) for (const m of lateGy.moves) if (m.to === 'gy' || m.to === 'banished') bumpCnt(`${m.toP}:${m.to}`, -1); // 残り表94：取っておいた使用後の札は、飛んで着くまで墓地に数えない
  if (drawHold) bumpCnt(`${drawHold.p}:deck`, drawHold.uids.length); // 残り表86：引く札は、ドローの演出が始まるまでデッキに数える（手札の上限で捨てた札・ターンの帯と、同じコマでデッキが減らない）
  dimGhost();
  holdSync();
  $('#result').hidden = S.winner === null;
  if (S.winner !== null) $('#result').textContent = `${resultText(S.winner, cpuMode() || netMode(), ME())}：${WHO(S.winReason)}`;
  maybeEndDlg(); // No.32：CPU戦の決着で結果の窓
  // カードの移動・召喚の演出があれば、それが終わるまでCPUの手番と自動パスを待つ
  if (playPendingMoves()) { saveSoon(); return; }
  if (!oppWait?.act && playOppWait()) { saveSoon(); return; }
  if (playPendingSummons()) { saveSoon(); return; }
  if (playPendingCues()) { saveSoon(); return; }
  if (playOppWait()) { saveSoon(); return; }
  // 召喚の知らせだけで終わると描き直しが来ず、［確認した］の窓が隠れたままCPUが待ち続ける：ここで出し直す
  if (sheetHeld && !fxSoon()) { renderSheets(); renderZonePick(); } // 召喚の待ちの間に描いたマス選び（ひし形・案内の帯）・札選びも、待ちが終わったここで描き直す（オンラインのおジャマトリオの後、親の画面に出なかった）。残り表28：召喚の知らせを待つ間は選ぶ窓を閉じて描いた。知らせを出し終えたら、ここで開き直す（描き直しが来ず、窓が開かないまま止まった）
  else if (noticeReady()) renderAsk();
  scheduleCpu();
  scheduleOffer();
  scheduleAutoPass();
  continueEnd();
  saveSoon();
}

/* ---------- 途中のデュエルを、この端末に覚えておく（ページを閉じても続きから） ---------- */
const SAVE_V = 1;
let saveT;
function saveSoon() {
  if (!OPTS.storageKey) return;
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    try {
      if (placeholder || netMode()) return; // オンライン対戦は保存しない（途中のCPU対戦の保存を上書きしない・消さない）
      if (!S || S.winner !== null) localStorage.removeItem(OPTS.storageKey);
      else localStorage.setItem(OPTS.storageKey, JSON.stringify({ v: SAVE_V, S, trace, mode: $('#mode').value, d0: $('#deck0').value, d1: $('#deck1').value, lv: cpuLevel, undo: undoUsed }));
    } catch { /* 保存できない環境では覚えない */ }
  }, 400);
}
function loadSaved() {
  if (!OPTS.storageKey) return null;
  try { const j = JSON.parse(localStorage.getItem(OPTS.storageKey) || 'null'); return j && j.v === SAVE_V && j.S ? j : null; } catch { return null; }
}

/* ---------- 墓地・除外・EXデッキの中身 ---------- */
/** カードの種類の短い説明（★・属性・種族・攻守、または「通常魔法」など） */
const cardTypeText = d => (d.kind === 'monster' ? `★${d.level ?? '-'}・${d.attribute || ''}・${d.race || ''}　ATK ${d.atk ?? '?'} / DEF ${d.def ?? '?'}` : `${d.subtype || ''}${d.kind === 'spell' ? '魔法' : '罠'}`);
/**
 * 扇の形の左右スクロール（墓地・除外・EXの一覧と、デッキから選ぶ時で同じ動き）。
 * car の中の .pile-it を横に並べ、真ん中のカードを大きく・まっすぐに、離れるほど小さく傾ける。真ん中が変わったら onCenter(it)
 */
function carousel(car, onCenter) {
  const items = [...car.querySelectorAll('.pile-it')];
  let cur = null;
  const update = () => {
    const r = car.getBoundingClientRect(), mid = r.left + r.width / 2;
    let best = null, bd = Infinity;
    for (const it of items) {
      const ir = it.getBoundingClientRect(), d = (ir.left + ir.width / 2 - mid) / ir.width; // 真ん中からカード何枚分ずれているか
      const a = Math.max(-1.6, Math.min(1.6, d));
      it.style.setProperty('--k', String(1 - Math.min(.42, Math.abs(a) * .3)));
      it.style.setProperty('--r', (a * 10).toFixed(1) + 'deg');
      it.style.setProperty('--y', (a * a * 14).toFixed(1) + 'px');
      it.style.zIndex = String(100 - Math.round(Math.abs(d) * 10));
      if (Math.abs(d) < bd) { bd = Math.abs(d); best = it; }
    }
    if (best && best !== cur) { cur = best; items.forEach(x => x.classList.toggle('on', x === best)); onCenter(best); }
  };
  car.addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
  car.scrollLeft = 0;
  requestAnimationFrame(update);
  return {
    // そのカードを真ん中へ（横だけ動かす。窓全体は動かさない）
    center: it => { const left = it.offsetLeft - (car.clientWidth - it.offsetWidth) / 2; car.scrollTo({ left, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); setTimeout(update, 400); },
    current: () => cur,
  };
}
function showPile(p, kind) {
  const list = S.players[p][kind];
  const label = { deck: 'デッキ', gy: '墓地', extra: 'EXデッキ', banished: '除外' }[kind];
  const hiddenExtra = kind === 'extra' && isRemote(p);
  // 自分のデッキ：次に引くカードが分からないように、手札と同じ順に並べ替え、同じカードはまとめて「×枚数」で見せる
  if (kind === 'deck' && !isRemote(p) && list.length) {
    const groups = [];
    for (const u of sortHand(S, list)) { const g = groups.find(x => S.cards[x.u].code === S.cards[u].code); if (g) g.n++; else groups.push({ u, n: 1 }); }
    const body = `<p class="menu-note">並び順は山札の順番ではありません（種類・レベル順）。カードを押すと効果を見られます。</p><div class="pilelist">${groups.map(g => `<span class="deck-g">${cardHtml(g.u)}${g.n > 1 ? `<b class="deck-n">×${g.n}</b>` : ''}</span>`).join('')}</div>`;
    $('#pileBox').classList.remove('pile-fan');
    $('#pileBox').innerHTML = `<div class="box-head"><h3>${NAME(p)}のデッキ（${list.length}枚）</h3><button class="btn small ghost" id="pileClose">閉じる</button></div>${body}`;
    $('#pileDlg').hidden = false;
    return;
  }
  // 墓地・除外・EX：カードを扇の形に並べ、横にスクロールして見る。真ん中のカードを大きく見せ、下にその効果を出す。最初は一番新しいカード
  if (!(kind === 'deck' || hiddenExtra) && list.length) {
    const order = [...list].reverse();
    $('#pileBox').innerHTML = `<div class="box-head"><h3>${NAME(p)}の${label}（${list.length}枚）</h3><button class="btn small ghost" id="pileClose">閉じる</button></div>`
      + `<p class="menu-note pile-tip">${kind === 'extra' ? '' : '左が一番新しいカード。'}横にスクロールして見られます</p>`
      + `<div class="pile-car" tabindex="0" aria-label="${label}のカード">${order.map(u => { const d = defOf(S, u); return `<span class="pile-it" data-u="${u}"><span class="${faceCls(d)} pile-face">${faceImg(u, d)}</span></span>`; }).join('')}</div>`
      + `<div class="pile-info" aria-live="polite"></div>`;
    $('#pileDlg').hidden = false;
    $('#pileBox').classList.add('pile-fan');
    const car = $('#pileBox .pile-car'), info = $('#pileBox .pile-info');
    carousel(car, it => {
      const u = Number(it.dataset.u), d = defOf(S, u);
      // 残り表219（即時修正担当 12-31 先輩「墓地のディアボリックガイの効果発動できるか」）：一覧の札には操作が無く、PC（置き場を押すと一覧）では墓地・除外で発動する効果を使えなかった。今発動できる効果だけ、名前の下に発動のボタンを出す
      const acts = kind === 'gy' || kind === 'banished' ? candidates(u).filter(x => x.ok && x.a && x.a.type === 'activate') : [];
      info.innerHTML = `<b>${esc(d.name)}</b><small>${esc(cardTypeText(d))}</small>${acts.length ? `<div class="acts">${acts.map(x => `<button class="btn act go" data-act='${esc(JSON.stringify(x.a))}'>${esc(x.label)}</button>`).join('')}</div>` : ''}<p>${esc(d.text || '')}</p>`;
      info.scrollTop = 0;
    });
    return;
  }
  $('#pileBox').classList.remove('pile-fan');
  const body = kind === 'deck' || hiddenExtra ? `<p class="menu-note">中身は見られません（${list.length}枚）。</p>` : '<p class="menu-note">カードはありません。</p>';
  $('#pileBox').innerHTML = `<div class="box-head"><h3>${NAME(p)}の${label}（${list.length}枚）</h3><button class="btn small ghost" id="pileClose">閉じる</button></div>${body}`;
  $('#pileDlg').hidden = false;
}

/* ---------- メニュー ---------- */
function menuNames() {
  const cpu = cpuMode(), L = (id, t) => { const el = ROOT.querySelector(`label[for="${id}"]`); if (el && el.firstChild && el.firstChild.nodeType === 3) el.firstChild.textContent = t; };
  L('deck0', cpu ? 'あなたのデッキ' : 'プレイヤー1のデッキ'); L('deck1', cpu ? 'CPUのデッキ' : 'プレイヤー2のデッキ');
  const f = $('#first'); if (f) { f.options[0].textContent = cpu ? 'あなた' : 'プレイヤー1'; f.options[1].textContent = cpu ? 'CPU' : 'プレイヤー2'; }
}
function openMenu() { menuNames(); { const el = $('#menuLevel'); if (el) el.hidden = true; } /* 強さの行は出さない（CPUはいつも全力） */ $('#menu').hidden = false; $('#menuBtn').setAttribute('aria-expanded', 'true'); disarm(); clearTimeout(cpuTimer); }
function closeMenu() { $('#menu').hidden = true; $('#menu').classList.remove('from-setup'); $('#menuBtn').setAttribute('aria-expanded', 'false'); disarm(); setTimeout(() => { if (S && !pausedUi()) scheduleCpu(); }, 0); }
let armT;
/** Exit：押し間違いを防ぐため2回押して、ホーム（なければ元の画面）へ戻る */
function exitDuel(b) {
  if (!b.classList.contains('armed')) { b.classList.add('armed'); clearTimeout(exitT); exitT = setTimeout(() => b.classList.remove('armed'), 4000); return; }
  clearTimeout(exitT); b.classList.remove('armed'); clearTimeout(cpuTimer);
  if (OPTS.onClose) { OPTS.onClose(); return; }
  netQuit(); suReturn = false; if (HOME_ON) { placeholder = true; openSetup('home'); } else openSetup();
}
let exitT;
function disarm() { for (const b of [$('#surrender'), $('#surrenderDock')]) if (b) { b.classList.remove('armed'); b.textContent = '降参する'; } clearTimeout(armT); }
function surrender(btn) {
  const b = btn || $('#surrender');
  if (S.winner !== null) { closeMenu(); return; }
  // 押し間違いを防ぐため、2回押して確定する
  if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = 'もう一度押すと降参'; armT = setTimeout(disarm, 5000); return; }
  disarm(); closeMenu();
  // オンライン：子の降参は、親が入れて2台で同じ順番に並んでから決着する（同時に降参しても2台で同じ答え）。待つ間は「降参しています…」
  if (netMode()) { if (net.link && net.link.send({ type: 'surrender', player: ME() })) { netPaceDrop(), commit(net.link.state); render(); if (net.link.giveUpPending) { net.ui.giveUp = netResultOf(OPP()); netRemember(net.ui); } if (net.link.giveUpPending) netNote('<b>🏳 降参しています…</b><span>相手の画面に届くと決着します</span><button type="button" class="btn small ghost" data-net="quit">やめてCPU戦へ</button>'); } return; }
  if (cpuMode()) { clearTimeout(cpuTimer); history.push(S); commit(applyAction(S, { type: 'surrender', player: 0 })); render(); return; }
  run({ type: 'surrender', player: actorOf(S) });
}

/* ---------- イベント（boot から呼ぶ） ---------- */
function wireSheets(root) {
  root.querySelectorAll('.sheet').forEach(sh => {
    let y0 = null, dy = 0, drag = false;
    sh.addEventListener('touchstart', e => { if (!narrow() || !sh.classList.contains('open') || e.touches.length !== 1) return;
      // ログなど、中身だけがスクロールする所から始めた操作はスクロールに使う（シートは閉じない）
      const inner = e.target.closest && e.target.closest('#log'); if (inner && inner.scrollHeight > inner.clientHeight + 2) { y0 = null; return; }
      y0 = e.touches[0].clientY; dy = 0; drag = false; }, { passive: true });
    sh.addEventListener('touchmove', e => {
      if (y0 === null) return;
      dy = e.touches[0].clientY - y0;
      // 中身が一番上までスクロールしている時だけ、下へのドラッグでシートを動かす
      if (!drag && (dy < 8 || sh.scrollTop > 0)) { if (dy < 0 || sh.scrollTop > 0) y0 = null; return; }
      drag = true;
      if (e.cancelable) e.preventDefault();
      sh.style.transition = 'none';
      sh.style.transform = `translateY(${Math.max(0, dy)}px)`;
    }, { passive: false });
    const end = () => {
      if (y0 === null) return;
      y0 = null;
      if (!drag) return;
      sh.style.transition = ''; sh.style.transform = '';
      if (dy > 70) closeSheets();
    };
    sh.addEventListener('touchend', end); sh.addEventListener('touchcancel', end);
  });
}
function wireTray(root) {
  const t = root.querySelector('#tray'); if (!t) return;
  let y0 = null, x0 = 0, swiped = false;
  t.addEventListener('pointerdown', e => { if (!narrow()) return; y0 = e.clientY; x0 = e.clientX; swiped = false; });
  t.addEventListener('pointerup', e => {
    if (y0 === null) return;
    const dy = e.clientY - y0, dx = e.clientX - x0; y0 = null;
    swipeEnd(dx, dy);
  });
  t.addEventListener('pointercancel', () => { y0 = null; });
  // スマホのブラウザによっては指の動きが pointer で届かないので、touch でも受ける（同じ向きに何度開け閉めしても結果は同じ）
  let ty0 = null, tx0 = 0;
  // 横になぞっている間：指の下に来たカードを1枚ずつ震わせて鳴らす（同じカードは指が離れて戻るまで1回）
  let lastCard = null, strummed = false, sx = null, sy = 0;
  let px = 0, pt = 0;
  const strumStart = (x, y) => { lastCard = null; strummed = false; sx = x; sy = y; px = x; pt = performance.now(); };
  const strumMove = (x, y) => {
    return; /* シャカパチは消した（先輩 12-17：横なぞりは左払いに使う） */
    if (sx === null || !trayOpen || !narrow() || aim || place) return;
    // 速さ（指が1ミリ秒に動く距離）。速く払った時はシャカパチしない（ゆっくりなぞった時だけ）
    const now = performance.now(), v = Math.abs(x - px) / Math.max(1, now - pt); px = x; pt = now;
    if (!strummed && (Math.abs(x - sx) < 8 || Math.abs(x - sx) < Math.abs(y - sy))) return;
    strummed = true;
    if (v > 0.7) { lastCard = cardAt(x, y); return; }
    const c = cardAt(x, y);
    if (c && c !== lastCard) { lastCard = c; pachiCard(c); }
  };
  t.addEventListener('pointerdown', e => strumStart(e.clientX, e.clientY));
  t.addEventListener('pointermove', e => strumMove(e.clientX, e.clientY));
  t.addEventListener('touchmove', e => { const p = e.touches[0]; if (p) strumMove(p.clientX, p.clientY); }, { passive: true });
  t.addEventListener('touchstart', e => { const p = e.touches[0]; if (p) strumStart(p.clientX, p.clientY); }, { passive: true });
  ['pointerup', 'pointercancel', 'touchend'].forEach(ev => t.addEventListener(ev, () => { sx = null; }));
  const swipeEnd = (dx, dy) => {
    if (aim || place || (handPress && handPress.fired)) return; // 手札の長押し・矢印の操作は、そちらで「押した」を止める
    if (Math.abs(dy) > 28 && Math.abs(dy) > Math.abs(dx) * 1.2) { swiped = true; setView(dy < 0 ? 'normal' : 'look', true); return; } // 下に払う＝卓を見る形、上に払う＝ふだんの形
    if (strummed) swiped = true;
  };
  t.addEventListener('touchstart', e => { if (!narrow() || e.touches.length !== 1) return; ty0 = e.touches[0].clientY; tx0 = e.touches[0].clientX; }, { passive: true });
  t.addEventListener('touchend', e => { if (ty0 === null) return; const p = e.changedTouches[0], dy = p.clientY - ty0, dx = p.clientX - tx0; ty0 = null; swipeEnd(dx, dy); }, { passive: true });
  // スワイプした後の「押した」は、カードを選ばないようにする
  t.addEventListener('click', e => {
    if (swiped) { swiped = false; e.stopPropagation(); e.preventDefault(); return; }
    if (narrow() && !trayOpen && !e.target.closest('#trayHandle')) { e.stopPropagation(); e.preventDefault(); setTray(true); }
  }, true);
  root.querySelector('#trayHandle').addEventListener('click', e => { e.stopPropagation(); setTray(!trayOpen); });
}
/* ---------- スマホの手札の操作 ----------
 * 長押し（動かさずに LONG_PRESS_MS）：カードの効果を見る（No.2 ボスの注文。選んでいないカードでも、選んだカードでも同じ）
 * 1回押す：カードが手札から少し飛び出して光る（選んだ状態）。もう一度押すと戻る
 * 選んだカードを押したまま指を動かす：置ける場所に矢印が伸び、残りの手札は下に沈む。そのまま指を滑らせた先のマスに置く
 *   （長押し＝効果、引っ張る＝置く、で分ける。すばやく2回押しても効果が見られる）
 *   （指を速く払って置き場所が決まらない時は、空いている一番左のマスに置く。指を離しても矢印は残り、マスを押しても置ける）
 * 置いた後：上下左右に払うと「表・裏（攻撃表示で召喚・裏側でセット／発動・セット）」が切り替わり、押すと決定 */
let aim = null;    // { u, acts, targets, layer, ghost, sx, sy, moved, hover, held }
let place = null;  // { u, acts, t, modes, m, layer, pos? }（pos：効果などの特殊召喚の表示形式を選んでいる時 { p: S.pending, zones, key }）
let detailOnly = null; // { u, S, types }：置いて決めた方だけを詳しい窓に並べる（12-29 案A④）
let handPress = null; // { u, x, y, timer, fired }
let tapT = null, tapU = null;
/** 手札のカードを押した：1回目で選ぶ（飛び出して光る）。選んだカードを素早く2回押すと効果、1回だけなら少し待ってから選ぶのをやめる */
function handTap(u) {
  if (tapT && tapU === u) { clearTimeout(tapT); tapT = null; selected = u; sheet = 'detail'; render(); return; }
  clearTimeout(tapT); tapU = u;
  if (selected !== u) { selected = u; sheet = lockLine(u) ? 'detail' : null; render(); tapT = setTimeout(() => { tapT = null; }, 300); return; }
  tapT = setTimeout(() => { tapT = null; if (selected === u && sheet !== 'detail') { selected = null; render(); } }, 300);
}
const HAND_TYPES = ['normalSummon', 'setMonster', 'setSpellTrap', 'activate', 'procSummon'];
const TOMB = '6759';
const isTombAct = a => a.type === 'activate' && a.effect === 'e2' && S.cards[a.card] && S.cards[a.card].code === TOMB;
function handActs(u) {
  if (!humanActing() || S.pending) return [];
  const legal = legalActions(S), own = legal.filter(a => a.card === u && HAND_TYPES.includes(a.type));
  // リリースが必要なモンスター：表になっている死皇帝の陵墓の効果で、リリースなしで召喚できる
  const d = defOf(S, u), n = d.kind === 'monster' ? tributesFor(S, u) : 0;
  const tomb = n > 0 && !SCRIPTS[S.cards[u].code]?.cannotNormalSummon && d.frame !== 'ritual' && S.players[ME()].lp > n * 1000 ? legal.filter(isTombAct).slice(0, 1) : [];
  return [...own, ...tomb];
}
/** 手札の札を引っ張っても置けない時の理由（12-23 遊ぶ係：盤面も窓も変わらず、何も知らせなかった） */
/** 残り表126（12-24）：選ぶ扇・窓が出ている間（置く操作ができない時）は、払っても何も知らせない（101番と同じ「そもそも引っ張れない」）。捨てる札を選ぶ扇の間に「召喚・セットはメインフェイズに…」と、場面に合わない知らせが出ていた */
function pullNo(u) { if (fxN > 0 || fan || castPick || deckCh || (S && S.pending)) return; toast(`置けません：${handNoWhy(u)}`, true); }
/** 156番：手札・墓地の「召喚方法が決まった特殊召喚」の札（溶岩魔神ラヴァ・ゴーレムなど）が今できない理由。できる時・その札でない時は '' */
function procNoWhy(u) {
  const c = S.cards[u], sc = SCRIPTS[c.code], ps = sc && sc.procSummon; if (!ps || !ps.zones.includes(c.zone)) return '';
  const p = ME(), nm = `「${defOf(S, u).name}」`;
  try { if (ps.can(S, u, p) && legalActions(S).some(a => a.type === 'procSummon' && a.card === u)) return ''; } catch { return ''; }
  if (!['main1', 'main2'].includes(S.phase)) return `${nm}の特殊召喚は、自分のメインフェイズにしか行えません`;
  if (S.chain && S.chain.length) return 'チェーンの処理の途中は、特殊召喚できません';
  if (releaseBlocked(S)) { const m = Object.keys(S.cards).map(Number).find(x => S.cards[x].faceUp && ['szone', 'mzone', 'fzone'].includes(S.cards[x].zone) && SCRIPTS[S.cards[x].code]?.blocksRelease); return `${m != null ? '「' + defOf(S, m).name + '」' : 'カードの'}効果で、お互いにカードをリリースできないため、${nm}は特殊召喚できません`; }
  if (ps.toOpp) {
    if (S.players[p].normalSummonUsed) return `このターンは通常召喚（セットも含む）をしたので、${nm}は特殊召喚できません`;
    const rel = monstersOf(S, 1 - p).filter(x => releasable(S, x)).length;
    if (rel < 2) return `相手の場に、リリースできるモンスターが2体いないため、${nm}は特殊召喚できません（今 ${rel}体）`;
  }
  return whyIllegal(S, { type: 'procSummon', card: u }) || (ps.label ? `${nm}は「${ps.label}」する札です。今はその条件がそろっていません` : '今は特殊召喚の条件を満たしていません'); // 残り表224：混沌帝龍で「条件を満たしていません」だけでは、何が足りないか分からなかった
}
function handNoWhy(u) {
  if (S.pending) return isRemote(S.pending.request.player) ? '相手が選んでいます。少し待ってから置いてください' : '今は処理の途中です。先に窓の選択を終えてください'; // 相手（CPU）が選んでいる間に「窓の選択を終えて」と出ていた（36番・12-24）
  if (!humanActing()) return S.turnPlayer === 0 && S.winner === null ? '相手が考えています。少し待ってから置いてください' : '今は相手の番です'; // 自分の番でも、相手が答える間は「相手の番」でない（残り表36番・PC）
  const lk = lockLine(u); if (lk) return lk;
  const d = defOf(S, u); let w = '';
  { const pw = procNoWhy(u); if (pw) return WHO(pw); } // 156番（先輩 12-25「ラヴァ・ゴーレムを召喚できない時がある」）：「通常召喚できません」だけでなく、特殊召喚できない本当の理由を出す
  try {
    if (d.kind === 'monster') w = whyIllegal(S, { type: 'normalSummon', card: u, tributes: [] });
    else {
      const e = (SCRIPTS[S.cards[u].code]?.effects || []).find(x => x.type !== 'trigger');
      if (d.kind === 'spell' && e) w = whyIllegal(S, { type: 'activate', card: u, effect: e.id });
      if (!w || w === '今は発動条件を満たしていません') w = whyIllegal(S, { type: 'setSpellTrap', card: u }) || w;
    }
  } catch { /* 理由が分からない */ }
  return w ? WHO(w) : '今は手札から出せません';
}
const zoneEl = key => ROOT.querySelector(`#board [data-zone="${key}"]`);
/** 選んだカードを置けるマス */
function aimTargets(u, acts) {
  const d = defOf(S, u), P = S.players[ME()], out = [];
  const mon = acts.some(a => ['normalSummon', 'setMonster', 'procSummon'].includes(a.type) || isTombAct(a));
  if (mon) {
    let idx = P.mzone.map((v, i) => (v === null ? i : -1)).filter(i => i >= 0);
    if (!idx.length) idx = [0, 1, 2, 3, 4]; // アドバンス召喚でリリースして空くマス
    idx.forEach(i => out.push({ kind: 'mz', idx: i, key: `${ME()}:mz:${i}` }));
  }
  const stActs = acts.some(a => a.type === 'setSpellTrap' || (a.type === 'activate' && d.kind === 'spell'));
  if (stActs && d.kind !== 'monster') {
    if (d.subtype === 'フィールド') out.push({ kind: 'fz', idx: 0, key: `${ME()}:fz:0` });
    else P.szone.forEach((v, i) => { if (v === null) out.push({ kind: 'st', idx: i, key: `${ME()}:st:${i}` }); });
  }
  return out.map(t => ({ ...t, el: zoneEl(t.key) })).filter(t => t.el);
}
/** 置き場所のない「手札から発動する効果」（モンスターの効果など） */
const zonelessActs = (u, acts) => acts.filter(a => a.type === 'activate' && a.card === u && defOf(S, u).kind === 'monster');

function startAim(u, x, y, ts) {
  const acts = handActs(u);
  const targets = aimTargets(u, acts), loose = zonelessActs(u, acts);
  if (!targets.length && !loose.length) { if (lockLine(u)) { selected = u; sheet = 'detail'; render(); } else toast('今は手札から出せません'); return; }
  // 魔法カード（発動できる時）：払えば発動。置く場所は空いている魔法＆罠ゾーンからランダム（フィールド魔法はフィールドゾーン）
  const spellAct = defOf(S, u).kind === 'spell' && acts.some(a => a.type === 'activate');
  const layer = document.createElement('div');
  layer.className = 'aim-layer';
  layer.innerHTML = `<svg aria-hidden="true"><defs><marker id="aimHead" viewBox="0 0 18 10" refX="15" refY="5" markerWidth="11" markerHeight="6" orient="auto-start-reverse"><path d="M0,1 L18,5 L0,9 L4,5 z"/></marker></defs><path class="aim-line" marker-end="url(#aimHead)"/></svg>`
    + `<div class="aim-tip">${spellAct ? (narrow() ? '上に払うと矢印のマスに置きます／横に払うと発動⇔セット、押して決定' : '矢印の先のマスで離すと置きます／横にドラッグすると発動⇔セット、クリックで決定') : targets.length ? (narrow() ? '矢印の先のマスへ、上に投げるように払ってください' : '矢印の先のマスで離すと、そこに置きます') : ''}</div>`
    + (loose.length ? `<button class="btn primary aim-act" type="button">${esc(defOf(S, u).name)}の効果を発動</button>` : '');
  $('.droot').appendChild(layer); toastDropNo(); // 137番：狙いを始めたら、前の「置けません」（出ている物・待っている物）は消す（知らせは1つずつ）
  const ghost = document.createElement('span');
  ghost.className = faceCls(defOf(S, u)) + ' aim-ghost';
  ghost.innerHTML = faceImg(u, defOf(S, u));
  layer.appendChild(ghost);
  $('#hand0').classList.add('aiming');
  aim = { u, acts, targets, loose, spellAct, layer, ghost, sx: x, sy: y, moved: 0, hover: null, held: true, trail: [{ x, y, t: ts ?? performance.now() }] };
  aimMove(x, y, ts);
  if (navigator.vibrate) try { navigator.vibrate(12); } catch { /* 振動できない端末 */ }
}
const zoneCenter = t => { const r = t.el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
/** 指に一番近い置けるマス（矢印はそこに吸い付く） */
function aimNearest(x, y) {
  let best = null, bd = Infinity;
  for (const t of aim.targets) { const c = zoneCenter(t), d = Math.hypot(c.x - x, (c.y - y) * 1.2); if (d < bd) { bd = d; best = t; } }
  return best;
}
/* 払う速さは、指が動いた本当の時刻（イベントの timeStamp）で数える。画面の描き直しで処理が遅れると、速く払っても「ゆっくり」と数えて伏せられなかった（12-23） */
function aimMove(x, y, ts) {
  if (!aim) return;
  aim.moved = Math.max(aim.moved, Math.hypot(x - aim.sx, y - aim.sy));
  const now = ts ?? performance.now();
  aim.trail.push({ x, y, t: now });
  while (aim.trail.length > 2 && now - aim.trail[0].t > 140) aim.trail.shift();
  // カードは指についてくる（指で隠れないよう少し上）
  aim.ghost.style.left = x + 'px'; aim.ghost.style.top = y + 'px';
  if (!aim.targets.length) return;
  const h = aimNearest(x, y - 40);
  if (h !== aim.hover) { if (aim.hover) aim.hover.el.classList.remove('aim-hover'); aim.hover = h; if (h) h.el.classList.add('aim-hover'); }
  // 矢印は1本：カードの上の端から、吸い付いたマスへ
  const line = aim.layer.querySelector('.aim-line'), c = zoneCenter(h);
  const fx = x, fy = y - 64, mx = (fx + c.x) / 2 + (c.x - fx) * .15, my = Math.min(fy, c.y) - 30;
  line.setAttribute('d', `M${fx.toFixed(0)},${fy.toFixed(0)} Q${mx.toFixed(0)},${my.toFixed(0)} ${c.x.toFixed(0)},${c.y.toFixed(0)}`);
}
function endAim() {
  if (!aim) return;
  aim.targets.forEach(t => t.el.classList.remove('aim-hover'));
  aim.layer.remove();
  const h = $('#hand0'); if (h) h.classList.remove('aiming');
  aim = null;
}
/** 指を離した時：上に投げるように払ったら、矢印の先のマスへカードが飛んでいく。マスの上で離しても置ける。それ以外は取りやめ（発動ボタンがある時は残す） */
function aimRelease(x, y, ts) {
  if (!aim) return;
  // 速さは「最後に指が動いた時」までの140msで数える（離す直前に指が一瞬止まる・離した知らせが遅れて届く時も、払いと分かるように）。止まってから0.4秒以上たって離した時は、払いではなく「置いた」
  const now = ts ?? performance.now(), tr = aim.trail, last = tr[tr.length - 1];
  const recent = tr.filter(p => last.t - p.t <= 140), from = recent.length >= 2 ? recent[0] : tr[Math.max(0, tr.length - 2)];
  const vy = (last.y - from.y) / Math.max(1, last.t - from.t), still = now - last.t > 400;
  const flick = aim.targets.length && !still && (vy < -0.35 || (y - aim.sy < -70 && vy < -0.15));
  const onZone = aim.targets.find(t => { const r = t.el.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; });
  // 魔法・罠：モンスターと同じ流れ（先輩 12-23「モンスターとおんなじにしたい」）。上に払うと矢印の先のマスに置き（発動の形）、
  // 横に払うと発動⇔セットが切りかわり、押して決める。セットできない時だけ、今までどおり払ってすぐ発動
  if (aim.spellAct && flick && aim.hover && !aim.acts.some(a => a.type === 'setSpellTrap')) { castSpell(x, y); return; }
  const t = flick ? aim.hover : onZone || (aim.moved > 12 ? aim.hover : null);
  if (t) { throwTo(t, x, y); return; }
  if (aim.loose.length) { aim.held = false; aim.ghost.style.display = 'none'; aim.layer.querySelector('.aim-line')?.setAttribute('d', ''); return; }
  endAim();
}
/** 魔法を払って発動：矢印の先のマス（なければ空いているマスからランダム）へ飛ばして発動する */
function castSpell(x, y) {
  const { u, acts } = aim;
  const list = acts.filter(a => a.type === 'activate');
  if (list.length !== 1) { endAim(); selected = u; sheet = 'detail'; render(); return; }
  const field = defOf(S, u).subtype === 'フィールド';
  const free = S.players[ME()].szone.map((v, i) => (v === null ? i : -1)).filter(i => i >= 0);
  const idx = field ? 0 : aim.hover && aim.hover.kind === 'st' ? aim.hover.idx : free.length ? free[Math.floor(Math.random() * free.length)] : 0;
  const el = zoneEl(field ? `${ME()}:fz:0` : `${ME()}:st:${idx}`);
  const go = () => { endAim(); selected = null; run(field ? list[0] : { ...list[0], zone: idx }); };
  if (!el) { go(); return; }
  const r = el.getBoundingClientRect(), g = aim.ghost;
  aim.layer.querySelector('.aim-tip')?.remove();
  g.animate([{ left: x + 'px', top: y + 'px', transform: 'translate(-50%, -70%) rotate(-5deg)' },
    { left: (r.left + r.width / 2) + 'px', top: (r.top + r.height / 2) + 'px', transform: 'translate(-50%, -50%) rotate(0deg) scale(.7)' }],
  { duration: 240, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' }); setTimeout(go, 260); // アニメーションの終わりを待たずに時間で進める（画面が裏にある時などに止まらないように）
}
/** カードを投げる：指の位置から矢印の先のマスへ飛ばしてから、置く */
function throwTo(t, x, y) {
  const { u, acts, ghost } = aim;
  aim.layer.querySelector('.aim-line')?.setAttribute('d', '');
  const c = zoneCenter(t), r = t.el.getBoundingClientRect();
  const sc = Math.min(r.width, r.height * 59 / 86) * .92 / Math.max(1, ghost.getBoundingClientRect().width);
  const a = ghost.animate([{ left: x + 'px', top: y + 'px', transform: 'translate(-50%, -70%) rotate(-5deg)' },
    { left: c.x + 'px', top: (c.y - 26) + 'px', transform: `translate(-50%, -50%) rotate(0deg) scale(${(sc * 1.15).toFixed(2)})` }],
  { duration: 230, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' });
  setTimeout(() => { if (aim && aim.u === u) { endAim(); startPlace(u, acts, t); } }, 250); void a;
}
function aimTap(x, y, target) {
  if (!aim) return;
  if (target.closest('.aim-act')) {
    const { u, loose } = aim; endAim();
    if (loose.length === 1) { selected = null; run(loose[0]); } else { selected = u; sheet = 'detail'; render(); }
    return;
  }
  endAim();
}

/* ----- 置いた後：表・裏を切り替えて決定 ----- */
/** リリースが必要なモンスターの召喚・セットは「アドバンス召喚・アドバンスセット」 */
/** リリースなしで通常召喚した時の元々の攻撃力（神獣王バルバロス＝1900）。変わらない札は null */
function noTribAtk(u) { try { const c = S.cards[u], st = SCRIPTS[c.code]?.statSet?.({ ...S, cards: { ...S.cards, [u]: { ...c, counters: { ...c.counters, tributes: 0 }, summonedHow: 'normal' } } }, u); return st ? st.atk : null; } catch { return null; } }
const modeLabel = (mode, u, acts) => { let n = u != null && defOf(S, u).kind === 'monster' ? tributesFor(S, u) : 0;
  // 残り表182（12-29）：リリースの数を選べる札（神獣王バルバロス）は、置いた所で選ばれる方法の数を書く。リリースなしだけなら「リリースなし」と元々の攻撃力（押すと攻1900で召喚される）
  if (acts && n > 0 && (mode === 'summon' || mode === 'mset')) {
    const ks = [...new Set(acts.filter(a => mode === 'summon' ? a.type === 'normalSummon' : a.type === 'setMonster').map(a => (a.tributes || []).length))];
    if (ks.length > 1) return mode === 'summon' ? '召喚する（リリースの数を選ぶ）' : 'セットする（リリースの数を選ぶ）';
    if (ks.length === 1 && ks[0] === 0) {
      if (mode === 'mset') return 'セットする（リリースなし）';
      const atk = noTribAtk(u);
      return `召喚する（リリースなし${atk != null ? `・攻${atk}` : ''}）`;
    }
    if (ks.length === 1) n = ks[0];
  }
  if (n > 0 && mode === 'summon') return `召喚する（${n}体リリース）`; if (n > 0 && mode === 'mset') return `セットする（${n}体リリース）`; if (mode === 'tomb') return `死皇帝の陵墓で召喚（${n * 1000}LP払う）`; if (mode === 'tombset') return `陵墓の効果でセット（${n * 1000}LP）`; return MODE_LABEL[mode]; };
const MODE_LABEL = { summon: '召喚する（攻撃表示）', mset: 'セットする（裏側守備表示）', proc: '特殊召喚する（表側攻撃表示）', procdef: '特殊召喚する（表側守備表示）', activate: '発動する', sset: 'セットする', tomb: '死皇帝の陵墓で召喚', tombset: '死皇帝の陵墓でセット' };
function placeModes(acts, t, u) {
  const d = defOf(S, u);
  if (t.kind === 'mz') return [acts.some(a => a.type === 'normalSummon') && 'summon', acts.some(a => a.type === 'setMonster') && 'mset', acts.some(a => a.type === 'procSummon') && 'proc', acts.some(a => a.type === 'procSummon') && 'procdef', acts.some(isTombAct) && 'tomb', acts.some(isTombAct) && !SCRIPTS[S.cards[u].code]?.cannotSet && 'tombset'].filter(Boolean);
  return [acts.some(a => a.type === 'activate' && d.kind === 'spell') && 'activate', acts.some(a => a.type === 'setSpellTrap') && 'sset'].filter(Boolean);
}
function startPlace(u, acts, t, zones = null) { // zones：PCで押して置いた時の、置き直せる光るマス（12-29 先輩「PCも置いて払う形に」）
  const modes = placeModes(acts, t, u);
  if (!modes.length) return;
  if (modes.length === 1 && !zones) { placeConfirm(u, acts, t, modes[0]); return; } // PCは押しただけで出さない（置いて見せてからクリックで決定）
  const layer = document.createElement('div');
  layer.className = 'place-layer';
  $('.droot').appendChild(layer);
  place = { u, acts, t, modes, m: 0, layer, zones: zones && zones.length > 1 ? zones : null };
  t.el.classList.add('aim-hover');
  if (place.zones) for (const k of place.zones) zoneEl(k)?.classList.add('zone-pick');
  drawPlace();
}
/** PC：手札のモンスターを押した時、出せる時は空いているマス（真ん中から）に置いて見せる。置けない・手札から発動する効果もある札は false（右の欄で選ぶ） */
function pcPlace(u) {
  if (narrow() || !S || S.pending || fxN > 0 || aim || place) return false;
  const acts = handActs(u);
  if (defOf(S, u).kind !== 'monster' || !acts.length || zonelessActs(u, acts).length) return false;
  const ts = aimTargets(u, acts).filter(t => t.kind === 'mz'); if (!ts.length) return false;
  const t = [2, 1, 3, 0, 4].map(i => ts.find(x => x.idx === i)).find(Boolean) || ts[0];
  if (!placeModes(acts, t, u).length) return false;
  startPlace(u, acts, t, ts.map(x => x.key));
  return !!place;
}
function drawPlace() {
  const { u, t, modes, m, layer } = place, mode = modes[m], d = defOf(S, u);
  const r = t.el.getBoundingClientRect();
  const back = mode === 'mset' || mode === 'sset', def = mode === 'mset' || mode === 'procdef'; // 12-29 先輩（案A）：特殊召喚も、置いて横に払うと表側攻撃⇔表側守備
  const w = Math.min(r.width, r.height * 59 / 86) * (def ? .7 : .92);
  const cls = back ? 'card back' : faceCls(d);
  layer.innerHTML = `<span class="${cls} place-ghost${def ? ' def' : ''}" style="left:${(r.left + r.width / 2).toFixed(0)}px;top:${(r.top + r.height / 2).toFixed(0)}px;width:${w.toFixed(0)}px;font-size:${(w / 8).toFixed(1)}px">${back ? '' : faceImg(u, d)}</span>`
    + `<div class="place-chip" style="left:${(r.left + r.width / 2).toFixed(0)}px;top:${(r.bottom + 8).toFixed(0)}px"><b>${modeLabel(mode, u, place.acts)}${modes.length > 2 ? `<span class="place-n">${m + 1}/${modes.length}</span>` : ''}</b>${modes.length > 2 ? `<span class="place-dots">${modes.map((x, i) => `<i class="${i === m ? 'on' : ''}">${esc(modeLabel(x, u, place.acts))}</i>`).join('')}</span>` : ''}<small>${narrow() ? 'タップで決定' : 'クリックで決定'}${modes.length > 1 ? `／${narrow() ? '横に払う' : '横にドラッグする'}と「${modeLabel(modes[(m + 1) % modes.length], u, place.acts)}」` : ''}${(place.pos ? place.pos.zones : place.zones || []).length > 1 ? '／ほかの光るマスを押すとそこへ' : ''}${place.pos ? '' : narrow() ? '／下に払うとやめる' : '／✕でやめる'}</small>${place.pos ? '' : '<button class="place-x" type="button" aria-label="やめる">✕</button>'}</div>`;
  clampChip(layer);
}
/** 置いた後の説明が画面の外にはみ出さないよう、左右の位置を内側に寄せる */
function clampChip(layer) {
  const c = layer.querySelector('.place-chip'); if (!c) return;
  const w = c.offsetWidth, x = parseFloat(c.style.left) || innerWidth / 2;
  c.style.left = Math.min(innerWidth - w / 2 - 8, Math.max(w / 2 + 8, x)) + 'px';
  const r = c.getBoundingClientRect(); if (r.bottom > innerHeight - 8) c.style.top = Math.max(8, innerHeight - 8 - r.height) + 'px';
}
function endPlace() {
  if (!place) return;
  if (place.zones) ROOT.querySelectorAll('#board .zone-pick').forEach(e => e.classList.remove('zone-pick'));
  place.t.el.classList.remove('aim-hover');
  place.layer.remove();
  place = null;
}
function placeGesture(dx, dy, target, x, y) {
  if (!place) return;
  const cancel = () => { if (place.pos) return; endPlace(); selected = null; sheet = null; render(); }; // 効果などの特殊召喚（posPick）は、やめられない（戻すのは BACK）
  if (target && target.closest('.place-x')) { cancel(); return; }
  if (place.pos && target && target.closest && target.closest('#ovBar')) return; // 下のボタン（BACK）を押した：決めない
  if (dy > 40 && dy > Math.abs(dx)) { cancel(); return; }                       // 下に払う：やめて手札に戻す
  if (Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(dy)) { place.m = (place.m + 1) % place.modes.length; drawPlace(); return; } // 横に払う：切り替え
  if (Math.hypot(dx, dy) > 30) return;                                          // 上に払う：何もしない
  if (!narrow() && typeof x === 'number' && !(target && target.closest && target.closest('.place-chip'))) { // PC（12-29）：卓の外を押した時は決めない。手札の札を押した＝やめる（ほかの札ならその札を置き直す）
    const hits = ROOT.elementsFromPoint(x, y), hc = !place.pos && hits.map(e => e.closest && e.closest('#hand0 [data-uid]')).find(Boolean);
    { const ob = place.pos && hits.find(e => e.closest && e.closest('#ovBar')); if (ob) { ob.click(); return; } } // PC：下の楕円は置く層の下にある（スマホは上）。効果の特殊召喚の間の BACK は、その下のボタンへ押しを渡す（12-29 9代目：PCで BACK が効かなかった）
    if (hc) { const u2 = Number(hc.dataset.uid), same = u2 === place.u; endPlace(); selected = same ? null : u2; sheet = same ? null : 'detail'; render(); if (!same) pcPlace(u2); return; }
    if (!hits.some(e => e.closest && e.closest('#board'))) { cancel(); return; }
  }
  const zs = place.pos ? place.pos.zones : place.zones; // 置き直せる光るマス（効果の特殊召喚・PCで押して置いた時）
  if (zs && zs.length > 1 && typeof x === 'number') { // ほかの光るマスを押した：そこへ置き直す
    const zEl = ROOT.elementsFromPoint(x, y).map(e => e.closest && e.closest('#board [data-zone]')).find(Boolean), k = zEl && zEl.dataset.zone, cur = place.pos ? place.pos.key : `${ME()}:mz:${place.t.idx}`;
    if (k && k !== cur && zs.includes(k)) { place.t.el.classList.remove('aim-hover'); if (place.pos) place.pos.key = k; place.t = { el: zEl, kind: 'mz', idx: Number(k.split(':')[2]) }; zEl.classList.add('aim-hover'); drawPlace(); return; }
  }
  if (place.zones) ROOT.querySelectorAll('#board .zone-pick').forEach(e => e.classList.remove('zone-pick'));
  const { u, acts, t, modes, m, layer } = place, pos = place.pos;
  // 置いたカードはすーっと消えて、そのまま召喚の演出（カードが着地する）につながる
  const g = layer.querySelector('.place-ghost'), chip = layer.querySelector('.place-chip');
  if (chip) chip.remove();
  place = null; t.el.classList.remove('aim-hover');
  if (g) g.animate([{ opacity: 1, filter: 'brightness(1)' }, { opacity: 0, filter: 'brightness(1.8)' }], { duration: 220, easing: 'ease-out', fill: 'forwards' });
  setTimeout(() => layer.remove(), 240);
  if (pos) { posPickEnd(); posAnswer(pos.p, modes[m] === 'procdef', pos.key); return; }
  placeConfirm(u, acts, t, modes[m]);
}
/** 決定：選んだマスに召喚・セット・発動。リリースの組み合わせなど、まだ選ぶことがある時はカードの説明の欄から選ぶ */
function placeConfirm(u, acts, t, mode) {
  const pickOf = {
    summon: acts.filter(a => a.type === 'normalSummon'), // 手札からの特殊召喚は proc・procdef（12-29）
    mset: acts.filter(a => a.type === 'setMonster'),
    activate: acts.filter(a => a.type === 'activate'),
    sset: acts.filter(a => a.type === 'setSpellTrap'),
    tomb: acts.filter(isTombAct), tombset: acts.filter(isTombAct),
  }[mode] || [];
  if (mode === 'tomb' || mode === 'tombset') {
    // 陵墓の効果を発動し、この後に聞かれること（払うLP・召喚するモンスター・召喚かセットか）には自動で答える
    tombIntent = { u, set: mode === 'tombset', n: tributesFor(S, u), key: null };
    selected = null;
    run({ ...pickOf[0], zone: t.idx });
    return;
  }
  if (mode === 'proc' || mode === 'procdef') { // 12-29 先輩（案A）⑤：手札からの特殊召喚。置いた所で決めた表示形式とマスは、この後に聞かれた時に自動で答える（procAuto）
    const a = acts.find(x => x.type === 'procSummon'); if (!a) return;
    procIntent = { u, def: mode === 'procdef', key: `${ME()}:mz:${t.idx}`, k: null, S0: S };
    selected = null; run(a); return;
  }
  if (pickOf.length !== 1) {
    // 12-29 先輩（案A）④：置く画面で召喚かセットかを決めたので、ほかの方は出さない。リリースの組だけを場の札で選ぶ（置いたマスはそのまま使う）
    const nT = [...new Set(pickOf.map(x => (x.tributes || []).length))];
    if (nT.length === 1 && nT[0] > 0 && (mode === 'summon' || mode === 'mset') && triStart(pickOf[0])) { triPick.zone = t.idx; selected = null; sheet = null; render(); return; }
    detailOnly = { u, S, types: new Set(pickOf.map(x => x.type)) }; // リリースの数を選ぶ札（バルバロス）：窓には、決めた方（召喚かセット）だけを並べる
    selected = u; sheet = 'detail'; render(); return;
  }
  const a = pickOf[0];
  const withZone = (a.type === 'normalSummon' || a.type === 'setMonster') && S.players[ME()].mzone[t.idx] === null ? { ...a, zone: t.idx }
    : (a.type === 'setSpellTrap' || a.type === 'activate') && t.kind === 'st' ? { ...a, zone: t.idx } : a;
  selected = null;
  run(withZone);
  // セットした時：カードが上からふわっと着地する（召喚・発動は、それぞれの演出がある）
  if (mode === 'mset' || mode === 'sset') landOnBoard(u);
}
/* ---------- 12-29 先輩（案A「置いて払う形に」）：効果・融合・儀式・死者蘇生などの特殊召喚の表示形式も、通常召喚と同じ「マスに置いて見せる→横に払って切り替え→タップで決定」 ----------
 * エンジンが「〜の表示形式」（表側攻撃表示・表側守備表示）を聞いた時、スマホでは窓（OK＝攻撃・SKIP＝守備）を出さず、出すマスに札を置いて見せる（place に pos を付けた形）。
 * そのあと「出すマス」も聞かれる時は、置いたマスで続けて答える（ほかの光るマスを押すと置き直せる）。12-29 先輩「PCも置いて払う形に」：PCも同じ（マウスで横にドラッグ＝切り替え・クリック＝決定。手札は押すと置く・上へドラッグで矢印） */
let procIntent = null; // 手札から置いて特殊召喚した時に決めた { u, def, key }：聞かれたら自動で答える（procAuto）
let posBusy = false;   // 表示形式とマスを続けて答えている間（死者蘇生の3Dの中のマス選びを出さない）
let posView = null;    // 置くマスが手札に隠れていた時に、卓を見る形にする前の形
const POS_Q = /の表示形式$/;
const posOn = () => !!(place && place.pos);
function posReq() {
  if (!S || !S.pending || S.winner !== null) return null;
  const r = S.pending.request;
  if (r.kind !== 'option' || !POS_Q.test(r.prompt) || r.options.length !== 2 || r.options[0] !== '表側攻撃表示' || isRemote(r.player) || askFront()) return null;
  return r;
}
/** 聞かれている札（名前で探す。まだ場に出ていない札）と、出す列・置けるマス。エンジンが聞かずに決めるマス（空きが1つ・EXデッキから）は、そのマスだけ */
function posTarget(r) {
  const name = r.prompt.replace(POS_Q, '').replace(/^「|」$/g, '');
  const ids = Object.keys(S.cards).map(Number).filter(u => S.cards[u] && !['mzone', 'emz', 'szone', 'fzone'].includes(S.cards[u].zone) && defOf(S, u).name === name);
  const u = ids.find(x => S.cards[x].owner === r.player) ?? ids[0];
  if (u === undefined) return null; // トークンなど：今までどおり窓で
  const c = S.cards[u], row = c.zone === 'hand' && SCRIPTS[c.code]?.procSummon?.toOpp ? 1 - r.player : r.player;
  const free = S.players[row].mzone.map((v, i) => (v === null || v === undefined ? i : -1)).filter(i => i >= 0);
  if (!free.length) return null;
  const ask = free.length > 1 && c.zone !== 'extra' && !!(S.askZone && S.askZone.includes(r.player));
  const z = (row === r.player && !ask ? free : [2, 1, 3, 0, 4]).find(i => free.includes(i));
  return { u, zones: (ask ? free : [z]).map(i => `${row}:mz:${i}`), key: `${row}:mz:${z}` };
}
function renderPosPick() {
  const r = !fxSoon() && fxN === 0 && !fan && !(castPick && castPick.p === S.pending) && !(deckCh && deckCh.p === S.pending) ? posReq() : null;
  if (posOn() && (!r || place.pos.p !== S.pending)) posPickEnd();
  if (!r || procIntent || posBusy || aim || (place && !place.pos)) return;
  if (posOn()) { // 描き直しで盤の札・マスが作り直された時は、光と置いた札を付け直す
    const el = zoneEl(place.pos.key); if (!el) return;
    for (const k of place.pos.zones) zoneEl(k)?.classList.add('zone-pick');
    const q = el.getBoundingClientRect(), rk = [q.left, q.top, q.width].map(Math.round).join(',');
    if (el !== place.t.el || rk !== place.pos.rk) { place.t.el.classList.remove('aim-hover'); place.t.el = el; el.classList.add('aim-hover'); place.pos.rk = rk; drawPlace(); }
    return;
  }
  const tg = posTarget(r); if (!tg) return;
  const el = zoneEl(tg.key); if (!el) return;
  const layer = document.createElement('div'); layer.className = 'place-layer pos-layer'; $('.droot').appendChild(layer);
  const q = el.getBoundingClientRect();
  place = { u: tg.u, acts: [], t: { el, kind: 'mz', idx: Number(tg.key.split(':')[2]) }, modes: ['proc', 'procdef'], m: 0, layer, pos: { p: S.pending, zones: tg.zones, key: tg.key, rk: [q.left, q.top, q.width].map(Math.round).join(',') } };
  el.classList.add('aim-hover');
  for (const k of tg.zones) zoneEl(k)?.classList.add('zone-pick');
  drawPlace();
  // 置くマスが手札に隠れている時（390×664 など）は、選ぶ間だけ手札を下げる（置くマスを選ぶ時と同じ）
  if (narrow() && hvm !== 'look') { const t = ROOT.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); if (!(t && t.closest && (t.closest('[data-zone]') === el || t.closest('.place-layer')))) { posView = hvm; setTimeout(() => { if (posOn()) setView('look'); }, 0); } }
}
function posPickEnd() {
  ROOT.querySelectorAll('#board .zone-pick').forEach(e => e.classList.remove('zone-pick'));
  if (place && place.pos) { place.t.el.classList.remove('aim-hover'); place.layer.remove(); place = null; }
  if (posView) { const v = posView; posView = null; setTimeout(() => { if (hvm === 'look' && !posOn()) setView(v); }, 0); }
}
/** 表示形式と、続けて聞かれる出すマスを答える（置いた札の形とマス） */
function posAnswer(p, def, key) {
  if (!S || S.pending !== p) return;
  posBusy = true;
  try {
    run({ type: 'answer', value: def ? 1 : 0 });
    const zp = zonePick();
    if (zp && zp.map.has(key)) { clearZoneTip(); run({ type: 'answer', value: zp.map.get(key) }); }
  } finally { posBusy = false; }
}
function procAuto() {
  const pi = procIntent; if (!pi) return;
  if (!S.pending) { if (S !== pi.S0) procIntent = null; return; }
  const r = posReq(); if (!r || r.prompt !== `「${defOf(S, pi.u).name}」の表示形式`) return; // 払うコスト（除外する札など）は、今までどおり選ぶ
  if (pi.k === S.pending) return; pi.k = S.pending;
  const p = S.pending; setTimeout(() => { procIntent = null; posAnswer(p, pi.def, pi.key); render(); }, 0);
}
let tombIntent = null;
function tombAuto() {
  const ti = tombIntent;
  if (!ti) return;
  if (!S.pending) { if (!S.chain.length) tombIntent = null; return; }
  const r = S.pending.request; if (r.player !== ME()) return;
  const key = JSON.stringify([S.step, r.prompt, S.pending.answers.length]); if (ti.key === key) return;
  let ans;
  if (r.kind === 'option' && /どちらの効果/.test(r.prompt)) { const i = r.options.findIndex(o => o.startsWith(`${ti.n * 1000}LP`)); ans = i >= 0 ? i : 0; }
  else if (r.kind === 'cards' && /リリースなしで通常召喚/.test(r.prompt) && r.options.includes(ti.u)) ans = [ti.u];
  else if (r.kind === 'option' && /をどうしますか/.test(r.prompt)) { ans = ti.set ? 1 : 0; tombIntent = null; if (ti.set) landOnBoard(ti.u); }
  else return;
  ti.key = key;
  setTimeout(() => run({ type: 'answer', value: ans }), 0);
}
function landOnBoard(u, tries = 0) {
  const el = ROOT.querySelector(`#board [data-uid="${u}"]`);
  if (!el || el.style.visibility === 'hidden') { if (tries < 30) setTimeout(() => landOnBoard(u, tries + 1), 60); return; }
  el.animate([{ translate: '0 -46px', scale: '1.28', opacity: 0, filter: 'drop-shadow(0 26px 14px rgba(0,0,0,.45))' },
    { translate: '0 3px', scale: '.98', opacity: 1, offset: .72 }, { translate: '0 0', scale: '1', opacity: 1, filter: 'none' }],
  { duration: 420, easing: 'cubic-bezier(.2,.75,.3,1)' });
}

function wire(root) {
/* 墓地・除外・デッキ・EX：長押し（パソコンは右クリックでも）で中身の一覧。スマホでは普通に押すと一番上のカードの説明 */
let pressT = null, pressEl = null, pressXY = null, pressFired = false;
function pressEnd() { clearTimeout(pressT); pressT = null; if (pressEl) pressEl.classList.remove('pressing'); pressEl = null; }
root.addEventListener('pointerdown', e => {
  pressFired = false; // 前の長押しの後に「押した」が来なかった時のため、押し始めで戻す
  const el = e.target.closest && e.target.closest('#board [data-pile]');
  if (!el || e.button > 0) return;
  pressEnd(); pressEl = el; pressXY = [e.clientX, e.clientY];
  el.classList.add('pressing');
  pressT = setTimeout(() => { const [p, k] = el.dataset.pile.split(':'); pressFired = true; pressEnd(); if (navigator.vibrate) try { navigator.vibrate(15); } catch { /* 振動できない端末 */ } showPile(Number(p), k); }, LONG_PRESS_MS);
});
root.addEventListener('pointermove', e => { if (pressT && pressXY && Math.hypot(e.clientX - pressXY[0], e.clientY - pressXY[1]) > 10) pressEnd(); });
/* スマホの手札：長押し・選んだカードの長押し（矢印）・置いた後の切り替え */
let handPressFired = false, aimDown = null, placeDown = null;
root.addEventListener('pointerdown', e => {
  if (place) { placeDown = { x: e.clientX, y: e.clientY }; return; }
  if (aim && !aim.held) { aimDown = { x: e.clientX, y: e.clientY }; return; }
  handPressFired = false;
  const el = narrow() && trayOpen && e.target.closest && e.target.closest('#hand0 [data-uid]');
  if (!el || e.button > 0) return;
  const u = Number(el.dataset.uid);
  if (S.pending && S.pending.request.kind === 'cards' && S.pending.request.options.includes(u)) return;
  clearTimeout(handPress?.timer);
  handPress = { u, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, fired: false, t: e.timeStamp };
  // 長押し（動かさない）：効果を見る。選んだカードを引っ張る（指を動かす）と置く（下の pointermove）
  handPress.timer = setTimeout(() => {
    const hp = handPress; if (!hp || hp.u !== u) return;
    hp.fired = true; clearTimeout(tapT); tapT = null;
    if (navigator.vibrate) try { navigator.vibrate(15); } catch { /* 振動できない端末 */ }
    selected = u; sheet = 'detail'; render();
  }, LONG_PRESS_MS);
});
root.addEventListener('pointermove', e => {
  if (aim && aim.held) { aimMove(e.clientX, e.clientY, e.timeStamp); return; }
  if (handPress) {
    handPress.lx = e.clientX; handPress.ly = e.clientY;
    const dx = e.clientX - handPress.x, dy = e.clientY - handPress.y;
    // 選んで光っているカードは、長押しを待たずに指を動かしただけでついてくる（下に払う＝手札をしまう、は除く）
    if (!handPress.fired && selected === handPress.u && Math.hypot(dx, dy) > 8 && !(dy > 0 && dy > Math.abs(dx)) && handActs(handPress.u).length) {
      clearTimeout(handPress.timer); handPress.fired = true; startAim(handPress.u, handPress.x, handPress.y, handPress.t); aimMove(e.clientX, e.clientY, e.timeStamp); return;
    }
    // 長押しで詳しい窓が開いた後でも、持ち上げた札を上・横へ払えば払いになる（12-23：重い時は指の動きより先に長押しが効き、払っても窓が開いた）
    if (handPress.fired && selected === handPress.u && sheet === 'detail' && Math.hypot(dx, dy) > 14 && !(dy > 0 && dy > Math.abs(dx)) && handActs(handPress.u).length) {
      sheet = null; render(); startAim(handPress.u, handPress.x, handPress.y, handPress.t); aimMove(e.clientX, e.clientY, e.timeStamp); return;
    }
    // 選んだ札を上・横へ引っ張ったのに置けない時は、理由を知らせる（何も起きないと、効いていないのか分からない）
    if (!handPress.fired && selected === handPress.u && Math.hypot(dx, dy) > 14 && !(dy > 0 && dy > Math.abs(dx))) { clearTimeout(handPress.timer); const u = handPress.u; handPress = null; pullNo(u); return; }
    // 残り表36番：選んでいない札を上へ払った時（少し横にずれてもよい）：置ける札は、選んでから引いた時と同じ置き方に入る（12-23 CODE：選ばずに払っても置ける）。置けない札は理由を1行。横の払いは今のまま（手札を見る）
    if (!handPress.fired && Math.hypot(dx, dy) > 10) { clearTimeout(handPress.timer); const u = handPress.u; if (-dy > Math.abs(dx) * .6) { if (handActs(u).length) { selected = u; handPress.fired = true; startAim(u, handPress.x, handPress.y, handPress.t); aimMove(e.clientX, e.clientY, e.timeStamp); return; } handPress = null; pullNo(u); return; } handPress = null; }
  }
});
let pcPull = null; // PC：手札の札をマウスで上へ引っ張った（残り表36番）
root.addEventListener('pointerdown', e => { pcPull = null; if (narrow() || e.button > 0 || !S) return; const el = (e.target.closest && e.target.closest('#hand0 [data-uid]')) || (ROOT.elementsFromPoint ? ROOT.elementsFromPoint(e.clientX, e.clientY).map(x => x.closest && x.closest('#hand0 [data-uid]')).find(Boolean) : null); if (el) pcPull = { u: Number(el.dataset.uid), x: e.clientX, y: e.clientY }; }); // 相手が考え中は、手札の層が下の欄の下に下がる（53番）ので、押した所の下の札も見る（36番・12-24）
root.addEventListener('pointermove', e => { if (!pcPull) return; const dx = e.clientX - pcPull.x, dy = e.clientY - pcPull.y; if (Math.hypot(dx, dy) < 24) return; const u = pcPull.u, p0 = pcPull; pcPull = null; if (fxN > 0) return; /* 演出の間は引っ張れない（何も知らせない・残り表101） */ if (!(dy > 0 && dy > Math.abs(dx)) && !handActs(u).length) { pullNo(u); return; }
  // 12-29 先輩「PCも置いて払う形に」：手札のモンスターを上へドラッグすると、スマホと同じ矢印でマスへ（離したマスに置いて見せる）
  // 残り表222（12-31 即時修正担当・門A PC 1513）：魔法・罠も同じ矢印で置く（前はモンスターだけで、PCで死者蘇生などの魔法を上へ引っ張っても何も起きず、知らせも出なかった）。押した時は今までどおり右の欄のボタン
  if (-dy > Math.abs(dx) * .6 && !aim && !place && handActs(u).length) { selected = u; startAim(u, p0.x, p0.y, e.timeStamp); aimMove(e.clientX, e.clientY, e.timeStamp); } });
// 残り表101（12-24 先輩）：演出の間は手札をそもそも引っ張れない（.fx-busy の幕）。前は引くと「置けません：演出中です」を出していたが、出さない。手札は暗くして動かせないと見せる（duel-ui.js）
root.addEventListener('pointerup', e => {
  pcPull = null;
  if (place && placeDown) { const dx = e.clientX - placeDown.x, dy = e.clientY - placeDown.y; placeDown = null; if (place.pos && e.target.closest && e.target.closest('#ovBar')) return; /* 特殊召喚の札を置いて選ぶ間の BACK：押しを通す */ placeGesture(dx, dy, e.target, e.clientX, e.clientY); handPressFired = true; return; }
  if (aim && aim.held) { aimRelease(e.clientX, e.clientY, e.timeStamp); handPressFired = true; handPress = null; return; }
  if (aim && aimDown) { aimDown = null; aimTap(e.clientX, e.clientY, e.target); handPressFired = true; return; }
  if (handPress) { clearTimeout(handPress.timer); handPressFired = handPress.fired; handPress = null; }
});
/* ---------- 攻撃：自分のモンスターを相手に向けて引っ張る ----------
 * 攻撃できるモンスターを押して動かすと、矢印が一番近い「攻撃できる相手」（相手のモンスターか、ダイレクトアタックなら相手のLP）に吸い付く。
 * 吸い付いた先との力の差を出し、指を離すとその相手に攻撃する。押しただけなら、今まで通りカードを選ぶ */
let batk = null; // { u, x, y, on, layer, targets, hover }
function atkActs(u) {
  if (!humanActing() || S.pending || S.phase !== 'battle') return [];
  return legalActions(S).filter(a => a.type === 'attack' && a.attacker === u);
}
function atkTargets(acts) {
  return acts.map(a => {
    const el = a.target === null ? ($('#side1 .lp') || $('#side1')) /* 相手の帯（上）はいつも #side1 */ : ROOT.querySelector(`#board [data-uid="${a.target}"]`);
    return el ? { a, el } : null;
  }).filter(Boolean);
}
/** 力の差の説明（裏側で中身の分からないモンスターは ???） */
function atkVerdict(u, a) {
  const atk = currentAtk(S, u);
  if (a.target === null) return { main: `ダイレクトアタック`, sub: `${oppWord(cpuMode())}に ${atk} ダメージ`, cls: 'win' };
  const c = S.cards[a.target], known = c.faceUp || c.pub;
  const name = known ? defOf(S, a.target).name : '裏側守備表示モンスター';
  if (!known) return { main: `${atk} vs ???`, sub: `${name}（守備力は分からない）`, cls: 'unk' };
  if (c.position === 'atk') {
    const t = currentAtk(S, a.target), d = atk - t;
    return { main: `${atk} vs 攻${t}`, sub: d > 0 ? `勝ち：${name}を破壊、${oppWord(cpuMode())}に ${d} ダメージ` : d === 0 ? `相打ち：お互いのモンスターを破壊` : `負け：こちらが破壊され、あなたに ${-d} ダメージ`, cls: d > 0 ? 'win' : d === 0 ? 'even' : 'lose' };
  }
  const t = currentDef(S, a.target), d = atk - t;
  return { main: `${atk} vs 守${t}${c.faceUp ? '' : '（裏）'}`, sub: d > 0 ? `勝ち：${name}を破壊` : d === 0 ? `どちらも破壊されない` : `負け：あなたに ${-d} ダメージ`, cls: d > 0 ? 'win' : d === 0 ? 'even' : 'lose' };
}
function atkStart() {
  const layer = document.createElement('div');
  layer.className = 'aim-layer atk-aim';
  layer.innerHTML = `<svg aria-hidden="true"><defs><marker id="atkHead" viewBox="0 0 18 10" refX="15" refY="5" markerWidth="11" markerHeight="6" orient="auto-start-reverse"><path d="M0,1 L18,5 L0,9 L4,5 z"/></marker></defs><path class="aim-line" marker-end="url(#atkHead)"/></svg><div class="atk-chip" hidden></div>`;
  $('.droot').appendChild(layer); toastDropNo(); // 残り表235（門A 0835 844・664）：攻撃の狙いを始めたら、前の「置けません」は消す（置く狙いの137番と同じ。知らせは1つずつ）
  batk.layer = layer; batk.on = true;
  batk.src = ROOT.querySelector(`#board [data-uid="${batk.u}"]`);
  if (batk.src) batk.src.classList.add('atk-src');
  if (navigator.vibrate) try { navigator.vibrate(12); } catch { /* 振動できない端末 */ }
}
function atkMove(x, y) {
  const b = batk; if (!b || !b.on) return;
  let best = null, bd = Infinity;
  for (const t of b.targets) { const r = t.el.getBoundingClientRect(), d = Math.hypot(r.left + r.width / 2 - x, (r.top + r.height / 2 - y) * 1.2); if (d < bd) { bd = d; best = t; } }
  if (best !== b.hover) { if (b.hover) b.hover.el.classList.remove('atk-hover'); b.hover = best; if (best) best.el.classList.add('atk-hover'); }
  const s = b.src ? b.src.getBoundingClientRect() : { left: b.x, top: b.y, width: 0, height: 0 };
  const fx = s.left + s.width / 2, fy = s.top + s.height / 2;
  const line = b.layer.querySelector('.aim-line'), chip = b.layer.querySelector('.atk-chip');
  if (!best) { line.setAttribute('d', ''); chip.hidden = true; return; }
  const r = best.el.getBoundingClientRect(), tx = r.left + r.width / 2, ty = r.top + r.height / 2;
  const mx = (fx + tx) / 2 + (tx - fx) * .2, my = Math.min(fy, ty) - 24;
  line.setAttribute('d', `M${fx.toFixed(0)},${fy.toFixed(0)} Q${mx.toFixed(0)},${my.toFixed(0)} ${tx.toFixed(0)},${ty.toFixed(0)}`);
  const v = atkVerdict(b.u, best.a);
  chip.hidden = false; chip.className = `atk-chip ${v.cls}`;
  chip.innerHTML = `<b>${esc(v.main)}</b><small>${esc(v.sub)}</small><small class="atk-how">離すと攻撃</small>`;
  const cw = chip.offsetWidth || 220; // 画面からはみ出さないように
  chip.style.left = Math.min(innerWidth - cw / 2 - 8, Math.max(cw / 2 + 8, tx)) + 'px';
  chip.style.top = (r.bottom + 6 > innerHeight - 80 ? r.top - 70 : r.bottom + 6) + 'px';
}
function atkEnd() {
  const b = batk; batk = null; if (!b) return null;
  if (b.layer) b.layer.remove();
  if (b.hover) b.hover.el.classList.remove('atk-hover');
  if (b.src) b.src.classList.remove('atk-src');
  return b;
}
root.addEventListener('pointerdown', e => {
  if (batk || aim || place || e.button > 0) return;
  const el = e.target.closest && e.target.closest('#board [data-uid]');
  if (!el) return;
  const u = Number(el.dataset.uid);
  const me = netMode() ? ME() : 0; // 引っ張って攻撃できるのは下の盤面のモンスター（オンライン対戦では自分の席）
  if (!S || !S.cards[u] || S.cards[u].controller !== me || (!cpuMode() && actorOf(S) !== me)) return;
  const acts = atkActs(u);
  if (!acts.length) return;
  batk = { u, x: e.clientX, y: e.clientY, on: false, layer: null, targets: atkTargets(acts), hover: null };
});
root.addEventListener('pointermove', e => {
  if (!batk) return;
  if (!batk.on && Math.hypot(e.clientX - batk.x, e.clientY - batk.y) > 10) atkStart();
  if (batk.on) atkMove(e.clientX, e.clientY);
});
root.addEventListener('pointerup', () => {
  if (!batk) return;
  const b = atkEnd();
  if (!b.on) return; // 押しただけ：カードを選ぶ（今まで通り）
  handPressFired = true;
  if (b.hover) { selected = null; sheet = null; run(b.hover.a); }
});
root.addEventListener('pointercancel', () => { atkEnd(); });
/* 手札の3つの見え方の切り替え（先輩 12-16）：何も選んでいない普通の状態なら、画面のどこを払っても切り替わる
 *   左に払う＝操作の形（手札をたたんでボタンを下に大きく）／下に払う＝卓を見る形（手札は下へ）／右・上に払う＝ふだんの形
 *   （左手モードでも払う向きは同じ。束とボタンの左右だけが入れかわる）
 * パソコン：ホイール（下＝卓を見る・上＝ふだん・横＝操作の形とふだん）と、画面の端の［手札・操作・卓］ボタンでも同じ
 * （スマホでは上下に払うとページのスクロールとして先に取られ、pointer の「離した」が届かないことがあるので、touch でも受ける） */
let trayGesture = null;
const calmView = () => S && S.winner === null && !(S.pending && !isRemote(S.pending.request.player)) && !fan && !sheet && selected === null && !aim && !place && !handPress && !batk
  && $('#menu').hidden && $('#pileDlg').hidden && $('#reviewDlg').hidden;
const calmState = () => narrow() && calmView();
/** 残り表99：閉じた手札を開くだけなら、答え待ちや札を選んでいる間でもよい（窓・扇・メニュー・矢印の操作の間はしない） */
const openOk = () => narrow() && !!S && S.winner === null && !fan && !sheet && !aim && !place && !handPress && !batk && $('#menu').hidden && $('#pileDlg').hidden && $('#reviewDlg').hidden;
function trayGestureStart(x, y, target) {
  // ボタン・選ぶ画面の中から始めた操作は対象外。ただし、下の楕円のボタン（#ovBar）と卓の山のマス（デッキ・墓地など。button で出来ている）の上から払い始めた時は受ける
  // （先輩 12-21：手札を下げた画面で、たまに払っても手札が出ない＝親指が楕円のボタンや山の上から払い始めていた。払った後の「押した」は handPressFired で止まる）
  const cl = s => target && target.closest && target.closest(s);
  const where = !cl('.fan-layer, .sheet, .overlay') && !(cl('button, .btn') && !cl('#ovBar, #board'));
  // 残り表99：閉じた手札を上へ払って開くのは、答え待ち（相手の攻撃・選ぶ案内など）や札を選んでいる間でも受ける。
  // 664では閉じた手札が下の楕円の裏に隠れ、手札の欄の払い（いつでも開く）に指が届かず、ここ（落ち着いた時だけ）でしか受けていなかった。844は欄に届くので開いていた
  // 手札の上（なぞってシャカパチ）と、盤面のカード（引っ張って攻撃）から始めた横払いは、そちらの操作を優先する
  trayGesture = !(where && openOk()) ? null : { x, y, t: performance.now(), noSide: !!(target && target.closest && target.closest('#board [data-uid]')) };
}
/** 払いの向きから、移る先の見え方（なければ null） */
function viewAfterSwipe(dx, dy, noSide) {
  const ax = Math.abs(dx), ay = Math.abs(dy);
  if (ay >= 40 && ay >= ax * 1.2) return dy < 0 ? (hvm !== 'normal' ? 'normal' : null) : (hvm !== 'look' ? 'look' : null);
  // 先輩 12-18：横に払って手札を閉じる動き（操作の形）は削除した。横払いは何も起こさない
  return null;
}
function trayGestureEnd(x, y) {
  const g = trayGesture; trayGesture = null;
  if (!g) return;
  const to = viewAfterSwipe(x - g.x, y - g.y, g.noSide);
  if (!calmState() && !(to === 'normal' && !trayOpen && openOk())) return; // 落ち着いていない時は、閉じた手札を開く払いだけ（残り表99）
  if (to && setView(to)) handPressFired = true;
}
// パソコンのホイール：下＝卓を見る形、上＝ふだんの形、横（トラックパッドの左右）＝操作の形／ふだんの形
let wheelAt = 0;
root.addEventListener('wheel', e => {
  const t = e.target;
  if (!calmView() || (t.closest && t.closest('.sheet, .overlay, .fan-layer, #log, select, textarea, input'))) return;
  const ax = Math.abs(e.deltaX), ay = Math.abs(e.deltaY), now = performance.now();
  if (Math.max(ax, ay) < 24 || now - wheelAt < 650) return;
  const to = viewAfterSwipe(e.deltaX * 3, e.deltaY * 3, false); // 下へスクロール＝下に払う、左へスクロール＝左に払う（先輩の言い方に合わせる）
  if (!to) return;
  wheelAt = now; e.preventDefault(); setView(to);
}, { passive: false });
root.addEventListener('pointerdown', e => trayGestureStart(e.clientX, e.clientY, e.target));
root.addEventListener('pointerup', e => trayGestureEnd(e.clientX, e.clientY));
// 準備画面：横に払ってページを移る（No.5）
root.addEventListener('pointerdown', e => { suSwipe = setupOpen() && e.target.closest && e.target.closest('#setup') ? { x: e.clientX, y: e.clientY } : null; });
root.addEventListener('pointerup', e => suSwipeEnd(e.clientX, e.clientY));
root.addEventListener('pointercancel', () => { suSwipe = null; });
root.addEventListener('touchstart', e => { const p = e.touches[0]; if (p && e.touches.length === 1) trayGestureStart(p.clientX, p.clientY, e.target); }, { passive: true });
root.addEventListener('touchend', e => { const p = e.changedTouches[0]; if (p) trayGestureEnd(p.clientX, p.clientY); }, { passive: true });
root.addEventListener('pointercancel', () => { if (handPress) { clearTimeout(handPress.timer); handPress = null; } if (aim && aim.held) endAim(); });
['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => root.addEventListener(ev, () => { if (pressT) pressEnd(); }));
root.addEventListener('contextmenu', e => {
  if (e.target.closest && e.target.closest('#hand0')) { e.preventDefault(); return; } // 手札の長押しで、ブラウザのメニューを出さない
  const el = e.target.closest && e.target.closest('#board [data-pile]');
  if (!el) return;
  e.preventDefault();
  if (!pressFired) { const [p, k] = el.dataset.pile.split(':'); showPile(Number(p), k); }
});
root.addEventListener('click', e => {
  // 長押しで一覧を開いた直後の「押した」は無視する
  if (pressFired) { pressFired = false; e.preventDefault(); return; }
  if (handPressFired) { handPressFired = false; e.preventDefault(); return; }
  if (aim || (place && !(place.pos && e.target.closest && e.target.closest('#ovBar')))) return; // 特殊召喚の表示形式を選ぶ間も、下の BACK（ひとつ戻す）は押せる
  let t = e.target;
  // 傾いた卓（3D）では、マス・札と卓が同じ面にあり、押した先が卓そのものになることがある（12-22：手札を下げた形で、置くマスを押しても置けなかった）。その時は、その点にあるマス・札に読みかえる
  if (t && t.id === 'board' && typeof e.clientX === 'number') { const alt = ROOT.elementsFromPoint(e.clientX, e.clientY).find(el => el !== t && el.closest && el.closest('#board') === t && (el.closest('[data-uid]') || el.closest('[data-zone]'))); if (alt) t = alt; }
  try { const ce = t.closest && t.closest('#board [data-uid]'); if (ce && typeof fxPlugin !== 'undefined') fxPlugin.linkPulse?.(Number(ce.dataset.uid)); } catch { /* 光は任意 */ } // 結ばれた札を押した時、線をもう一度走らせる
  { const zp = zonePick(), zEl = t.closest && t.closest('#board [data-zone]');
    if (zp && zEl && zp.map.has(zEl.dataset.zone)) { clearZoneTip(); run({ type: 'answer', value: zp.map.get(zEl.dataset.zone) }); return; } }
  if (t.closest('[data-fanok]')) { if (fan) fanFinish(fan.sel); return; }
  { const hn = t.closest('[data-hn]'); if (hn) { const k = hn.dataset.hn;
    if (k === 'go' && hn.classList.contains('ov-reopen')) { peek = false; render(); return; } // PICK：選ぶ窓に戻る（残り表21番）
    if (k === 'stop') $('#stopBtn')?.click(); else if (k === 'undo') undo(); /* #undoMini は演出の間は disabled のままなので、直接戻す */ else if (k === 'auto') $('#autoPassBtn')?.click(); else if (k === 'menu') $('#menuBtn')?.click(); else if (k === 'log') $('#logBtn')?.click(); else if (k === 'auto') $('#autoPassBtn')?.click(); else if (k === 'exit') $('#exitBtn')?.click(); else if (k === 'surrender') { $('#surrenderDock')?.click(); setTimeout(hnBarSync, 0); }
    else if (k === 'go' && hnNext && hnNext.isConnected) hnNext.click(); else if (k === 'pass' || k === 'go') $('#goBtn')?.click(); else if (k === 'end') { $('#endBtn')?.click(); setTimeout(hnBarSync, 0); setTimeout(hnBarSync, 3200); } else if (k === 'chain') $('#phaseBtns .act-card')?.click();
    return; } }
  { const ce = t.closest('[data-chelt]'); if (ce && !ce.closest('.ch-holo')) { const c = $('#chain'); const o = c.classList.toggle('open'); const m = ce.querySelector('.ch-more'); if (m) m.textContent = o ? '▲ 閉じる' : '▼ 全文'; return; } }
  { const hb = t.closest('[data-hnbelt]'); if (hb) { const dl = $('#askDlg'); const o = dl.classList.toggle('open'); const m = hb.querySelector('.hnb-more'); if (m) m.textContent = o ? '▲ 閉じる' : '▼ 全文'; return; } }
  if (t.closest('[data-hnpick]')) { if (fan && fan.hn) fan.hn.pick(); return; }
  if (t.closest('[data-fanskip]')) { fanFinish([]); return; }
  if (t.closest('[data-fanundo]')) { closeFan(); undo(); return; }
  const fanEl = t.closest('[data-fan]');
  if (fanEl) {
    const fu = Number(fanEl.dataset.fan);
    if (fan && fan.hn) { fan.hn.tap(fu); return; }
    const it = fan && fan.car && fanEl.closest('.fan-car .pile-it');
    if (it) { if (fan.car.current() !== it) { fan.car.center(it); return; } fanPick(fu); return; }
    if (narrow() && fan && (!fan.peek || fan.peek !== fu || !fan.req.options.includes(fu))) { fanPeek(fanEl, fu); return; }
    fanPick(fu); return;
  }
  if (t.closest('#setup')) {
    if (t.closest('#suBack')) { if (SU && SU.hist.length) { SU.page = SU.hist.pop(); renderSetup(); } return; }
    if (t.closest('#suClose')) { if (placeholder) { if (OPTS.onClose) OPTS.onClose(); } else closeSetup(); return; }
    if (t.id === 'setup') return; // 外側を押しても閉じない（押し間違いで、選んでいないデッキの対戦が始まらないように）
    setupClick(t); return;
  }
  if (t.closest('#again') || t.closest('[data-again="1"]')) { if (cpuMode()) { const sp = $('#speech'); if (sp && !sp.hidden) setTimeout(() => openSetup('go'), 1500); else openSetup('go'); } else newDuel(); return; }
  if (t.closest('[data-reopen="1"]')) { peek = false; render(); return; }
  if (t.closest('[data-askok]')) { if (!readDone()) { askNotes.shift(); speechKick(); render(); } return; }
  if (t.closest('[data-askpeek]')) { askPeek = true; renderAsk(); renderDock(); return; }
  if (t.closest('[data-askback]')) { askPeek = false; renderAsk(); renderDock(); return; }
  if (t.closest('#autoPassBtn')) { const m = $('#chainMode'); m.value = chainMode() === 'always' ? 'auto' : 'always'; try { localStorage.setItem('gx-duel-chain-mode', m.value); } catch { /* 保存できない環境 */ } render(); return; }
  if (t.closest('#exitBtn')) { exitDuel($('#exitBtn')); return; }
  if (t.closest('#stopBtn')) { stopNext = !stopNext; renderDock(); return; }
  { const hb = t.closest('[data-hv]'); if (hb) { setView(hb.dataset.hv); return; } }
  if (t.closest('#handHold')) { setTray(true); return; }
  if (t.closest('#endBtn')) { endTap(); return; }
  if (t.closest('#undoMini')) { undo(); return; }
  if (t.closest('#reviewBtn')) { showReview(); return; }
  if (t.closest('#reviewClose') || t.id === 'reviewDlg') { $('#reviewDlg').hidden = true; return; }
  if (t.closest('#closeDuel')) { clearTimeout(cpuTimer); OPTS.onClose?.(); return; }
  if (t.closest('#reopen')) { peek = false; render(); return; }
  if (t.closest('[data-close]') || t.id === 'scrim') { closeSheets(); return; }
  if (t.closest('#menuLog')) { sheet = 'log'; closeMenu(); renderSheets(); clearTimeout(cpuTimer); return; } // No.31：スマホの対戦中は☰メニューから記録を開く（開いている間はCPUを止める＝No.25）
  if (t.closest('#logBtn')) { sheet = sheet === 'log' ? null : 'log'; renderSheets(); if (logPaused()) clearTimeout(cpuTimer); else if (S && !pausedUi()) scheduleCpu(); return; }
  if (t.closest('#menuBtn')) { openMenu(); return; }
  if (t.closest('#menuClose') || t.id === 'menu') { closeMenu(); if (suReturn) { suReturn = false; openSetup('go'); } return; }
  if (t.closest('#surrenderDock')) { surrender($('#surrenderDock')); return; } // 自分の6回目の番から出る降参（先輩 12-16。メニューの降参も残す）
  if (t.closest('#surrender')) { surrender(); return; }
  if (triPick) { // 生け贄を札で選ぶ：選べる札を押すと選ぶ・もう一度で外す。そろったら召喚（マスを選ぶなら、そのまま選ばせる）
    const tp = triPick, el = t.closest && t.closest('#board [data-uid]'), u = el ? Number(el.dataset.uid) : null;
    if (u !== null && tp.opts.has(u)) {
      tp.chosen = tp.chosen.includes(u) ? tp.chosen.filter(x => x !== u) : [...tp.chosen, u];
      const a = triDone();
      if (a) { triPick = null; clearZoneTip(); const zs = actZones(a), zk = tp.zone != null ? `${ME()}:mz:${tp.zone}` : null; if (zk && zs && zs.includes(zk)) run({ ...a, zone: tp.zone }); else if (zs && zs.length > 1) actPickStart(a, zs); else run(a); return; } // 置いたマス（tp.zone）があれば、そのマスに
      renderZonePick(); return;
    }
    triPick = null; clearZoneTip(); render(); if (el) return; // 選べない所を押したら、やめる
  }
  { const ap = actPick; const zEl = ap && t.closest && t.closest('#board [data-zone]');
    if (ap) { actPick = null; clearZoneTip(); actPickEnd(); if (zEl && ap.zones.has(zEl.dataset.zone)) { run({ ...ap.a, zone: Number(zEl.dataset.zone.split(':')[2]) }); return; } render(); if (zEl) return; } }
  const actEl = t.closest('[data-act]');
  // 今はできない操作（薄いボタン）：マスを選ばせてから断るのではなく、押した時にすぐ理由を出す
  if (actEl && actEl.classList.contains('off')) { let why = ''; try { why = whyIllegal(S, JSON.parse(actEl.dataset.act)) || ''; } catch { /* 理由が分からない */ } toast(why ? `できません：${WHO(atkWhyUi(why))}` : '今はできません', true); return; }
  if (actEl && actEl.closest('#detailSheet, #detail')) { // 生け贄が要る召喚・セット：説明欄のどの組み合わせを押しても、場の札で選ぶ形にする
    const ta = JSON.parse(actEl.dataset.act);
    if (ta.tributes && ta.tributes.length && (ta.type === 'normalSummon' || ta.type === 'setMonster') && triStart(ta)) { sheet = null; selected = null; render(); return; }
  }
  if (actEl && cpuMode() && actEl.closest('#detailSheet, #detail')) {
    const a = JSON.parse(actEl.dataset.act);
    const zs = actZones(a);
    if (zs && zs.length > 1) { sheet = null; selected = null; render(); actPickStart(a, zs); return; }
  }
  if (actEl) {
    // カードの説明から操作した時は、説明を閉じて盤面の演出が見えるようにする
    if (actEl.closest('#detailSheet')) { sheet = null; selected = null; }
    if (actEl.closest('#pileDlg')) $('#pileDlg').hidden = true; // 残り表219：墓地・除外の一覧から発動した時は、一覧を閉じて処理を見せる
    run(JSON.parse(actEl.dataset.act)); return;
  }
  const ansEl = t.closest('[data-ans]');
  if (ansEl) { sheet = null; selected = null; run({ type: 'answer', value: JSON.parse(ansEl.dataset.ans) }); return; }
  { const fb = t.closest('[data-fp]'); const fp = fb && fieldPick();
    if (fp) { const chosen = fb.dataset.fp === 'ok' ? pick.slice() : []; pick = []; clearZoneTip(); (chosen.length ? lockOn(chosen) : Promise.resolve()).then(() => run({ type: 'answer', value: chosen })); return; } }
  const optEl = t.closest('[data-opt]');
  if (optEl) { togglePick(Number(optEl.dataset.opt)); return; }
  if (t.closest('#confirmPick')) {
    // 選ぶ画面を先に閉じて、盤面の選んだカードにロックオンしてから答える
    const chosen = pick.slice(), prompt = S.pending.request.prompt;
    sheet = null; selected = null; $('#detailSheet').classList.remove('open'); $('#scrim').hidden = true;
    lockOn(chosen).then(() => run({ type: 'answer', value: chosen }));
    return;
  }
  if (t.closest('#pileClose') || t.id === 'pileDlg') { $('#pileDlg').hidden = true; return; }
  if (t.closest('#rulClose') || t.id === 'rulingDlg') { $('#rulingDlg').hidden = true; return; }
  if (netClick(t)) return;
  { const g = t.closest('[data-gd]'); if (g) { const k = g.dataset.gd; if (k === 'next') openGuide(guideAt + 1); else if (k === 'prev') openGuide(guideAt - 1); else closeGuide(); return; } }
  if (t.closest('#guideOpen')) { closeMenu(); openGuide(0); return; }
  { const rb = t.closest('[data-rul]'); if (rb) { showRulings(rb.dataset.rul); return; } }
  // パソコン（広い画面）では、置き場を押すと一覧。スマホでは一番上のカードの説明（一覧は長押し）
  const pileHit = t.closest('#board [data-pile]');
  if (pileHit && !narrow() && !(S.pending && S.pending.request.kind === 'cards')) { const [p, k] = pileHit.dataset.pile.split(':'); showPile(Number(p), k); return; }
  const cardEl = t.closest('[data-uid]');
  if (cardEl) {
    const u = Number(cardEl.dataset.uid);
    // YES のあと（先輩 12-19 致命的）：光っている札（手札でも場の伏せ札でも）を押したら、その札で発動する（チェーン2へ）
    if (typeof ovYes !== 'undefined' && ovYes) { const ab = [...ROOT.querySelectorAll('#phaseBtns .act-card[data-act]')].find(x => { try { return JSON.parse(x.dataset.act).card === u; } catch { return false; } }); if (ab) { ovYes = false; ab.click(); return; } if (!narrow()) { const mine = activatableList(S, actorOf(S)).filter(x => x.uid === u); if (mine.length === 1) { ovYes = false; run({ type: 'activate', card: u, effect: mine[0].effect }); return; } } } // PC（広い画面）：丸ボタンの形では「発動」のボタンが出ないので、光っている札を押したら、効果が1つならそのまま発動（12-22。PCで相手の番に罠を使えなかった）
    // 選択中なら、盤面のカードを押しても選べる
    if (S.pending && S.pending.request.kind === 'cards' && S.pending.request.options.includes(u) && !isRemote(S.pending.request.player)) {
      const fp = fieldPick();
      if (fp && fp.max === 1) { pick = []; clearZoneTip(); lockOn([u]).then(() => run({ type: 'answer', value: [u] })); return; }
      togglePick(u); if (fp) renderZonePick(); return;
    }
    // スマホの自分の手札：1回押すと飛び出して光る（選ぶ）、もう一度押すと戻る。効果は長押しで見る
    if (narrow() && cardEl.closest('#hand0')) { handTap(u); return; }
    selected = u; sheet = 'detail';
    if (cardEl.closest('#pileDlg')) $('#pileDlg').hidden = true;
    render();
    if (cardEl.closest('#hand0')) pcPlace(u); // 12-29 先輩「PCも置いて払う形に」：PCで手札のモンスターを押すと、空いているマスに置いて見せる（右の欄は説明のまま）
    return;
  }
  const pileEl = t.closest('[data-pile]');
  if (pileEl) { const [p, k] = pileEl.dataset.pile.split(':'); showPile(Number(p), k); }
});
root.addEventListener('change', e => {
  if (netUi && e.target.dataset && e.target.dataset.net === 'deck' && DECKS[e.target.value]) netUi.deck = e.target.value; // 92番の確かめで見つけた：オンラインの窓の「あなたのデッキ」を替えても、前は使うデッキが替わらなかった（準備画面のデッキのまま）
  if (e.target.id === 'hideOpp') renderSide();
  if (e.target.id === 'mode') { $('#hideOppRow').hidden = cpuMode(); render(); }
});
document.addEventListener('keydown', e => {
  if (OPTS.isOpen && !OPTS.isOpen()) return; // ルールページで対戦画面を閉じている間は反応しない
  // スペースキー：右下の「進む」ボタン（文字を入力している時は除く）
  if (e.key === ' ' && !/^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test((e.composedPath()[0] || {}).tagName || '')) { const g = $('#goBtn'); if (g && !g.disabled) { e.preventDefault(); g.click(); } return; }
  if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); undo(); }
  if (e.key === 'Escape') {
    if (!$('#guideDlg').hidden) closeGuide();
    else if (!$('#rulingDlg').hidden) $('#rulingDlg').hidden = true;
    else if (!$('#pileDlg').hidden) $('#pileDlg').hidden = true;
    else if (!$('#menu').hidden) closeMenu();
    else if (place && !place.pos) { endPlace(); selected = null; sheet = null; render(); } // PC：置いて見せている札をやめる（12-29）
    else closeSheets();
  }
});
$('#homeBtn').onclick = () => { suReturn = false; placeholder = true; openSetup('home'); };
$('#newDuel').onclick = () => { if (cpuMode() && !OPTS.test) { suReturn = false; openSetup(); } else newDuel(); };
// 効果音：ブラウザは操作の後でないと音を出せないので、最初に触った時に準備する
root.addEventListener('pointerdown', unlock, { passive: true });
if ($('#soundBtn')) $('#soundBtn').onclick = () => { setSoundEnabled(!soundEnabled()); renderSoundBtn(); if (soundEnabled()) play(['spell']); };
renderSoundBtn();
// CPUの速さは、この端末に覚えておく
try { const v = localStorage.getItem('gx-duel-cpu-speed'); if (v) $('#cpuSpeed').value = v; } catch { /* 保存できない環境 */ }
// 演出（あり・短く・なし）も、この端末に覚えておく。12-31 先輩：「演出」1つにまとめた（3Dのオン・オフもこれで決まる）。
// 前の版で「なし」が残っていた人（iPhoneで演出が全部出なかった本当の原因）は、一度だけ「あり」に戻す（移した印 gx-duel-fx-v2 を残し、2回目からは選んだ物を守る）
const fxSync = () => { try { if ($('#fxMode').value === 'none') localStorage.setItem('ygo-fx-plugin', 'off'); else localStorage.removeItem('ygo-fx-plugin'); } catch { /* 保存できない環境 */ } };
try { let v = localStorage.getItem('gx-duel-fx'); if (!localStorage.getItem('gx-duel-fx-v2')) { localStorage.setItem('gx-duel-fx-v2', '1'); if (v === 'none') { v = 'full'; localStorage.setItem('gx-duel-fx', 'full'); } } if (v) $('#fxMode').value = v; } catch { /* 保存できない環境 */ }
fxSync();
$('#fxMode').onchange = () => { try { localStorage.setItem('gx-duel-fx', $('#fxMode').value); } catch { /* 保存できない環境 */ } fxSync(); };
// チェーンの確認も、この端末に覚えておく
try { const v = localStorage.getItem('gx-duel-chain-mode'); if (v) $('#chainMode').value = v; } catch { /* 保存できない環境 */ }
// 左手で持つ：手札の束とボタンの左右を入れかえる（この端末に覚えておく）
try { lefty = localStorage.getItem('gx-duel-lefty') === '1'; } catch { /* 保存できない環境 */ }
$('#leftHand').checked = lefty; $('.droot').classList.toggle('hv-lefty', lefty);
$('#leftHand').onchange = () => { lefty = $('#leftHand').checked; $('.droot').classList.toggle('hv-lefty', lefty); try { localStorage.setItem('gx-duel-lefty', lefty ? '1' : '0'); } catch { /* 保存できない環境 */ } measureBottom(); window.dispatchEvent(new Event('resize')); };
try { const v = localStorage.getItem('gx-duel-chain-wait'); if (v) $('#chainWait').value = v; } catch { /* 保存できない環境 */ }
$('#chainWait').onchange = () => { try { localStorage.setItem('gx-duel-chain-wait', $('#chainWait').value); } catch { /* 保存できない環境 */ } if (S) render(); };
$('#chainMode').onchange = () => { try { localStorage.setItem('gx-duel-chain-mode', $('#chainMode').value); } catch { /* 保存できない環境 */ } if (S) render(); };
$('#cpuSpeed').onchange = () => { try { localStorage.setItem('gx-duel-cpu-speed', $('#cpuSpeed').value); } catch { /* 保存できない環境 */ } };
matchMedia('(max-width: 860px)').addEventListener('change', () => S && render());
// スマホを横に向けた時は、手札をしまう（縦に戻した時はそのまま。上に払えば開く）
matchMedia('(max-width: 860px) and (orientation: landscape)').addEventListener('change', e => { if (e.matches && trayOpen) setTray(false); });
// 画面の幅が変わったら、手札の扇を並べ直す
if (window.ResizeObserver) { const ro = new ResizeObserver(() => { fanOut($('#hand0')); fanOut($('#hand1')); }); ro.observe($('#hand0')); ro.observe($('#hand1')); }
}
function togglePick(u) {
  const r = S.pending.request;
  if (pick.includes(u)) pick = pick.filter(x => x !== u);
  else if (r.max === 1) pick = [u];
  else if (pick.length < r.max) pick = [...pick, u];
  renderDetail(); renderBoard(); renderSide();
}
function renderSoundBtn() { if (!$('#soundBtn')) return; const on = soundEnabled(); $('#soundBtn').innerHTML = on ? '<span aria-hidden="true">🔊</span><span class="bl"> 音 オン</span>' : '<span aria-hidden="true">🔇</span><span class="bl"> 音 オフ</span>'; $('#soundBtn').setAttribute('aria-label', on ? '効果音 オン' : '効果音 オフ'); $('#soundBtn').setAttribute('aria-pressed', String(on)); }

/* ---------- 起動 ---------- */
/**
 * 対戦画面を root（Shadow DOM など）の中で動かす。
 * opts.onClose：「ルールブックに戻る」ボタンを出し、押されたら呼ぶ
 * opts.isOpen：画面が見えているか（見えていない間はキー操作に反応しない）
 * opts.storageKey：途中のデュエルをこの端末に覚えておくキー
 * opts.standalone：単独のページ（Claude の hot 保存を使う）
 */
/** 先輩 12-21「卓の札が毎回沈む」：描き直しで卓の札のDOMが作り直されると、立体の卓（lab-table3d）が付ける「持ち上げ」（style.translate）が無い作りたての札が、次のコマまで6〜8px下がって見える。
 *  作り直しと同じ処理の中（描く前）で、前にその札（番号が同じ）が持っていた持ち上げを付け直す。新しい札は、同じ行の札の持ち上げを借りる */
function keepLift(b) {
  if (!b || typeof MutationObserver === 'undefined') return;
  let lastT = ''; const mem = new Map(), isCard = e => e.nodeType === 1 && e.classList.contains('card') && e.dataset.uid && !e.closest('[data-pile]');
  const cards = n => n.nodeType !== 1 ? [] : (isCard(n) ? [n] : [...n.querySelectorAll('.card[data-uid]')].filter(isCard));
  new MutationObserver(muts => {
    for (const m of muts) for (const n of m.removedNodes) for (const e of cards(n)) { const t = e.style.getPropertyValue('translate'); if (t) { mem.set(e.dataset.uid, t); lastT = t; } }
    for (const m of muts) for (const n of m.addedNodes) for (const e of cards(n)) {
      if (e.style.getPropertyValue('translate')) continue;
      let t = mem.get(e.dataset.uid);
      if (!t) { const z = e.closest('[data-zone]')?.dataset.zone || '', pre = z.slice(0, z.lastIndexOf(':') + 1), o = pre && [...b.querySelectorAll('.card[data-uid]')].find(x => x !== e && isCard(x) && (x.closest('[data-zone]')?.dataset.zone || '').startsWith(pre) && x.style.getPropertyValue('translate')); t = o && o.style.getPropertyValue('translate'); } // 同じ行（同じ持ち主の同じ段）の札の持ち上げ
      if (!t) { const zy = x => { const z = x.closest('[data-zone]'); return z ? z.getBoundingClientRect().top : 0; }, y0 = zy(e); let best = null, bd = 1e9; for (const x of b.querySelectorAll('.card[data-uid]')) if (x !== e && isCard(x) && x.style.getPropertyValue('translate')) { const d = Math.abs(zy(x) - y0); if (d < bd) { bd = d; best = x; } } t = (best && best.style.getPropertyValue('translate')) || lastT; } // いちばん近い段の札の持ち上げ（段で違う：下の段ほど小さい） // 行に札が無い（最初の1枚）：どれかの札の持ち上げ（差は1px前後。無いまま出して6px下げるよりまし）
      if (t) e.style.setProperty('translate', t, 'important');
    }
  }).observe(b, { childList: true, subtree: true });
}
export function boot(root, opts = {}) {
  ROOT = root; OPTS = opts;
  setPool(CARD_POOL);
  $('#deck0').innerHTML = deckOptions();
  $('#deck1').innerHTML = deckOptions();
  for (const i of [0, 1]) $(`#deck${i}`).addEventListener('change', showDeckFmt);
  $('#closeDuel').hidden = !opts.onClose;
  wire(root);
  keepLift(root.querySelector('#board'));
  // スマホでは、下に固定したドック・手札トレイの高さだけ盤面の下を空ける
  if (typeof ResizeObserver !== 'undefined') { const ro = new ResizeObserver(() => measureBottom()); ['#dock', '#tray'].forEach(q => { const e = root.querySelector(q); if (e) ro.observe(e); }); }
  wireTray(root);
  // 操作ガイド：左右に払ってめくる
  { const gb = root.querySelector('#guideBox'); let gx = null; if (gb) { gb.addEventListener('pointerdown', e => { gx = e.clientX; }); gb.addEventListener('pointerup', e => { if (gx === null) return; const dx = e.clientX - gx; gx = null; if (Math.abs(dx) > 40) openGuide(guideAt + (dx < 0 ? 1 : -1)); }); } }
  wireSheets(root);
  window.addEventListener('resize', () => measureBottom());
  // 測るのは、卓を描いた後の1回だけ（描く前にも測ると、卓を開く時に同じ重い計算が2回走って0.07秒よけいに止まった・コマ落ち 12-23）。描かなかった時だけ、ここで測る
  queueMicrotask(() => { if (!S) measureBottom(); });
  if (landscape()) setTray(false); // 横向きで開いた時は、手札をしまった形から
  if (!tickClock.t) tickClock.t = setInterval(() => { try { tickClock(); } catch { /* 時計は任意 */ } }, 1000);
  const start = data => {
    // 演出のDEMO（demo.html）：2人対戦の形で静かに始める（CPUは動かない・開始の帯もセリフも出さない・保存もしない）
    // 招待（サイトの招待・招待リンクから）：opts.netJoin＝相手のキー番号。窓を開いて、すぐ子として［つなぐ］（スイッチ ONLINE が入っている時だけ。DEMOのページでも同じ）
    const joinVs = () => {
      if (netResumeOnOpen()) return; // 読み直した・閉じて開き直した時：対戦の続きがあれば、そちらに戻る（招待リンクより先）
      const vs = opts.netJoin || (ONLINE ? (() => { try { return new URLSearchParams(location.search).get('vs'); } catch { return null; } })() : null); // 卓だけのページは、URLの ?vs=キー も見る
      if (ONLINE && vs && /^\d{4}$/.test(String(vs))) { if (setupOpen()) closeSetup(); openNet(); netUi.key = String(vs); netConnect(false); return; }
      if (opts.entry === 'net') openNetEntry(); // サイトの［オンライン対戦］から来た時は、そのままオンラインの準備（キー・招待）へ
    };
    // 試し対戦（test.html）：opts.test = { state(), decide(state) }。保存・戦績・ガイドなし。演出は必ず「あり」（端末の設定は書きかえない）
    if (opts.test) { $('#mode').value = 'cpu'; $('#hideOppRow').hidden = true; $('#chainMode').value = 'auto'; $('#chainWait').value = opts.test.chainWait || 'timed'; $('#fxMode').value = 'full'; cpuLevel = CPU_LEVEL; newDuel(true); return; }
    if (opts.demo) { $('#mode').value = 'hot'; $('#hideOppRow').hidden = false; newDuel(true); joinVs(); return; }
    // 全力のCPUとすぐ対戦する DEMO（cpu-demo.html）：opts.quick = [あなたのデッキ, CPUのデッキ]。先攻・後攻はランダム
    if (opts.quick) { $('#mode').value = 'cpu'; $('#hideOppRow').hidden = true; for (const i of [0, 1]) if (DECKS[opts.quick[i]]) $(`#deck${i}`).value = opts.quick[i]; $('#first').value = 'r'; cpuLevel = CPU_LEVEL; showDeckFmt(); newDuel(); joinVs(); return; }
    if (data && data.mode) $('#mode').value = data.mode;
    if (data && data.d0 && DECKS[data.d0]) $('#deck0').value = data.d0;
    if (data && data.d1 && DECKS[data.d1]) $('#deck1').value = data.d1;
    cpuLevel = CPU_LEVEL; // 前に保存した対戦の続きも、全力で
    if (data && data.undo) undoUsed = true;
    $('#hideOppRow').hidden = cpuMode();
    showDeckFmt();
    if (data && data.S && (data.v === 4 || data.v === SAVE_V)) {
      try { S = data.S; if (!S.askZone) S.askZone = netMode() ? [0, 1] : cpuMode() ? [0] : [0, 1]; history = data.history || []; trace = Array.isArray(data.trace) ? data.trace : []; lastLp = [S.players[0].lp, S.players[1].lp]; render(); joinVs(); return; } // 途中のCPU対戦があっても、招待は受ける（CPU対戦は保存されたまま）
      catch (e) { console.warn('保存していたデュエルを開けませんでした', e); }
    }
    // ルールページでは、最初に準備画面（デッキ選び → 先攻・後攻 → デュエル開始）を開く。後ろの仮の対戦では、開始の帯もセリフも出さない
    const first = opts.menuFirst && cpuMode();
    lazyFaces = !!first; try { newDuel(first); } finally { lazyFaces = false; }
    if (opts.menuFirst) { if (cpuMode()) { placeholder = true; openSetup(opts.entry === 'cpu' ? 'p0own' : undefined); } else openMenu(); } // 入口を分ける（12-02 先輩）：サイトの［CPU対戦］から来た時は、ホームを飛ばして CPU の準備画面から
    else maybeGuide(); // 準備画面を出さない時（対戦卓だけのページ）は、すぐにガイド
    // 招待（サイトの招待・招待リンクから）：opts.netJoin＝相手のキー番号。窓を開いて、すぐ子として［つなぐ］（スイッチ ONLINE が入っている時だけ）
    joinVs();
  };
  // 動作確認用：開発者ツールから状態を読み書きできるようにする
  // 自分が選ぶ番になったら、相手の「考え中…」の吹き出しを消す（演出の間は画面の更新が止まるので、ここで見張る。案内と重ならない。先輩 12-21）
  setInterval(() => { try { if (castPick && S && S.pending !== castPick.p) { castPick = null; fxPlugin.castChooseCancel?.(); } if (S && S.pending && !isRemote(S.pending.request.player)) { const t = ROOT.querySelector('#thinkSay'); if (t && !t.hidden) { clearTimeout(thinkShowT); setThinking(false); } } } catch { /* 画面が無い間は何もしない */ } }, 250);
  window.__duel = { get casting() { return typeof fxPlugin !== 'undefined' ? (fxPlugin.casting?.() || null) : null; }, /* 見張り用：演出の記録（fxRec を見る） */ get fxLog() { return fxLog; }, fxLogClear() { fxLog.length = 0; }, /* 場面の撮影台（scene-check.html）用の口：ふだんの対戦では呼ばれない */ scene: { act(action) { run(action); return !!S; }, select(u) { selected = u; sheet = 'detail'; render(); return true; }, askSay() { const u = S.players[OPP()].mzone.find(x => x !== null && x !== undefined); if (u === undefined) return false; askSay({ uid: u, top: null }); return true; }, cpuSay(t) { speak(String(t || 'CPUの一言（点検用）'), 'opp'); return true; }, /* 235番：CPUの一言を、本物の列（speak）に並べる（点検用） */ /* 点検用：相手の場の札を、相手のセリフ欄に出す */ dimPick() { if (!dimManualFn || !dimManualInfo) return false; dimManualFn(dimManualInfo); return true; }, pile(p, k) { showPile(p, k); return true; }, state() { return S; }, busy() { return fxN > 0 || !!thinking || noticeReady() || (!!S && S.winner === null && isRemote(actorOf(S))); }, notice() { return noticeReady(); }, why() { return { fxN, thinking: !!thinking, castHold: !!castHold, cast: !!(fxPlugin.casting && fxPlugin.casting()), jobs: heldAnims.length }; }, actor() { return S ? actorOf(S) : null; }, /* 157番の守りの確かめ（gate-scenes・12-26 即時修正担当4代目）：①表なのに閉じた印を書き直すか ②画面の盤面が通信の部品の最新とちがうまま2秒で写すか（1秒では写さない）③部屋が送り返した古い自分の欄で上書きしないか。通信はしない（タブの部屋は場面の中だけ） */ async net157() { const nap = ms => new Promise(r => setTimeout(r, ms)); for (let k = 0; k < 100 && (fxN > 0 || netPaceT); k++) await nap(100); const keep = { net, mySeat }, X = { ...S }, hid = []; net = { link: { state: X, setHidden(h) { hid.push(h); }, send() { return false; } }, oppName: '確かめ', ui: null }; netGuard157(); const early = S === X; netGuard157(); for (let k = 0; k < 30 && S !== X; k++) await nap(100); const fixed = S === X; net = keep.net; mySeat = keep.mySeat; netLag = null; netLagN = 0; render(); const nm = 't157-' + Math.random().toString(36).slice(2), A = tabRoom(nm, 'A'), B = tabRoom(nm, 'B'); let mine = null; const off = A.onPeers(ch => { const m = ch.peers.find(p => p.isMe); mine = m ? m.presence : null; }); await A.presence({ hid: true }); await nap(150); await A.presence({ ok: 1 }); await nap(150); const C = new BroadcastChannel('ygo-duel-room:' + nm); C.postMessage({ uid: 'A', p: { hid: true }, at: 1 }); await nap(1500); const echo = !!(mine && mine.hid); off(); C.close(); await A.leave(); await B.leave(); return { hidFix: hid.includes(false), early, fixed, echo }; } }, /* DEMO用：操作ガイドを開く（DEMOでは見たことを覚えない） */ openGuide(i) { openGuide(i || 0); }, /* 確かめ用：オンライン対戦の準備の窓を開く（スイッチ ONLINE が入っている時だけ） */ openNet() { if (ONLINE) openNet(); }, /* 確かめ用：オンライン対戦の席（0／1）と相手の名前で見た画面にする（通信はしない）。null で元にもどす */ previewSeat(seat, name) { if (seat == null) { mySeat = 0; net = null; } else { mySeat = seat; net = { link: null, oppName: name || '相手' }; $('#mode').value = 'hot'; } render(); }, get state() { return S; }, speak(t) { speak(t); }, act(a) { run(a); }, review(tr) { if (tr) trace = tr; showReview(); }, get cpu() { return { thinking: thinking === S, ready: !!ready, waiting: waiting.size, worker: !!worker, workerBroken, timer: cpuTimer, trace: trace.length }; }, load(s) { clearTimeout(cpuTimer); oppWait = null; glowDone.clear(); costShown.clear(); askNotes = []; heldAnims = []; dimDrop(); earlySig.clear(); S = s; history = []; selected = null; pick = []; lastLp = [s.players[0].lp, s.players[1].lp]; render(); } };
  if (opts.standalone) {
    window.claude?.hot?.snapshot?.(() => ({ v: 4, S, history: history.slice(-30), mode: $('#mode').value }));
    window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
  } else start(loadSaved());
}
/** 画面を開き直した時：止めていたCPUの手番を再開する */
/** 招待を受けて［受ける］を押した時（t？ 12-02）：卓がもう開いたことのあるページでは、mountDuel が boot をやり直さず resume だけ呼ぶ。
 *  招待のキーが捨てられて、子としてつながらずCPU戦のままだった。ここで受けたキーでつなぐ（対戦中は何もしない） */
function openNetEntry(key) {
  if (!ONLINE || netMode()) return false;
  // 後ろの仮の対戦（オンラインの窓の後ろ）は、軽い札で描き直す。札の絵は warmFaces が後で作る（オンラインの卓を開く時に0.13秒ほど止まっていた・残り表23）
  if (setupOpen()) { lazyFaces = placeholder; try { closeSetup(); } finally { lazyFaces = false; } }
  if ($('#menu') && !$('#menu').hidden) closeMenu();
  if (netUi) closeNet();
  openNet(); if (key) { netUi.key = String(key); netConnect(false); }
  return true;
}
function joinInvite(vs) {
  if (!ONLINE || !/^\d{4}$/.test(String(vs)) || netMode()) return false;
  return openNetEntry(vs);
}
export function resume(opts = {}) { if (S) render(); if (opts && opts.netJoin) joinInvite(opts.netJoin); else if (opts && opts.entry === 'net') openNetEntry(); }
