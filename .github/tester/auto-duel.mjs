// 自動の対戦：CPU 同士で最後まで対戦し続け、おかしな所を「数」で出す（先輩 12-17：最新版を回し続けるテスト係の土台）
// 使い方：
//   node scripts/auto-duel.mjs [--games 100] [--seed 1] [--decks 全デッキ|コード,コード] [--max 3000] [--out docs/auto-duel/結果.json]
//   同じ対戦をやり直す：node scripts/auto-duel.mjs --replay デッキA,デッキB,乱数,先攻 [--until 手の番号]
// 数えるもの：止まった（決着なし・同じ局面を回り続ける）／例外／ルールの崩れ（LPが負のまま続く・場が6枚以上・
//   カードが2か所にいる・置き場と中身の食い違い・カードが消えた/増えた）。絵は出さない。問題は {デッキ, 乱数, 先攻, 手の番号, 種類} を残す
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve, dirname as dn } from 'node:path';
import { check } from './auto-duel-check.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const MAX = Number(arg('--max', 3000));
// 読み込み元：公開用 repo の tools/ に置いた時は ../preview/duel（作り終えた js）、手元では ../dist。--base で指定もできる
const here = dn(fileURLToPath(import.meta.url));
const BASE = resolve(arg('--base', existsSync(resolve(here, '../preview/duel/engine/game.js')) ? resolve(here, '../preview/duel') : resolve(here, '../dist')));
// 公開用の js は ?v=版 を付けて読み合っている。同じ版で読まないと、エンジンが2つに分かれて（カードプールが片方にしか入らない）動かない
const VER = (() => { try { return (readFileSync(resolve(BASE, 'ai/cpu.js'), 'utf8').match(/\.js\?v=([\w-]+)/) || [])[1] || ''; } catch { return ''; } })();
const imp = p => import(pathToFileURL(resolve(BASE, p)).href + (VER ? '?v=' + VER : ''));
const { createGame, applyAction } = await imp('engine/game.js');
const { CARD_POOL } = await imp('data/cardpool.js');
const { DECKS } = await imp('data/decks.js');
const { cpuDecide } = await imp('ai/cpu.js');

const sig = s => [s.turn, s.phase, s.players[0].lp, s.players[1].lp, s.players[0].hand.length, s.players[1].hand.length, s.players[0].deck.length, s.players[1].deck.length, s.players[0].gy.length, s.players[1].gy.length, s.chain.length, s.pending ? s.pending.request.kind : '', s.step].join('|');

/** 1戦：{ 問題の一覧, 手数, 勝者 } */
export function play(deckA, deckB, seed, first, until = Infinity, log = null) {
  const issues = [];
  let s, n = 0;
  try { s = createGame({ pool: CARD_POOL, decks: [DECKS[deckA], DECKS[deckB]], seed, firstPlayer: first }); }
  catch (e) { return { issues: [{ kind: '例外(開始)', msg: String(e && e.message || e), at: 0 }], moves: 0, winner: null }; }
  const visits = new Map();
  for (; n < MAX && n < until && s.winner === null; n++) {
    let act;
    try { act = cpuDecide(s, {}); } catch (e) { issues.push({ kind: '例外(CPUの手)', msg: String(e && e.message || e).slice(0, 160), at: n }); break; }
    if (log) log.push(act);
    try { s = applyAction(s, act); } catch (e) { issues.push({ kind: '例外(エンジン)', msg: String(e && e.message || e).slice(0, 160), at: n, act: JSON.stringify(act).slice(0, 160) }); break; }
    const bad = check(s);
    if (bad.length) { issues.push({ kind: 'ルールの崩れ', msg: bad.slice(0, 3).join(' / '), at: n }); break; }
    const k = sig(s), v = (visits.get(k) || 0) + 1; visits.set(k, v);
    if (v > 60) { issues.push({ kind: '止まった(同じ局面を回り続ける)', msg: k, at: n }); break; }
  }
  if (!issues.length && s.winner === null && n >= MAX) issues.push({ kind: '止まった(決着なし)', msg: `${MAX}手で決着せず T${s.turn}`, at: n });
  return { issues, moves: n, winner: s ? s.winner : null };
}

const replay = arg('--replay', null);
if (replay) {
  const [a, b, seed, first] = replay.split(',');
  const log = [], r = play(a, b, Number(seed), Number(first), Number(arg('--until', Infinity)), log);
  console.log(JSON.stringify({ replay: replay, ...r }, null, 1));
  process.exit(0);
}

const games = Number(arg('--games', 100)), seed0 = Number(arg('--seed', 1));
const all = Object.keys(DECKS), pick = arg('--decks', '全デッキ'), codes = pick === '全デッキ' ? all : pick.split(',');
const t0 = Date.now();
const out = { 日時: new Date().toISOString(), 対戦数: 0, 決着: 0, 止まった: 0, 例外: 0, ルールの崩れ: 0, 手数の合計: 0, デッキ数: codes.length, 問題: [], 乱数の始め: seed0 };
for (let g = 0; g < games; g++) {
  // デッキの組と先攻を順に変える（同じ組でも乱数が変わる）
  const a = codes[g % codes.length], b = codes[(Math.floor(g / codes.length) * 7 + g * 3 + 1) % codes.length], seed = seed0 + g, first = g % 2;
  const r = play(a, b, seed, first);
  out.対戦数++; out.手数の合計 += r.moves; if (r.winner !== null) out.決着++;
  for (const i of r.issues) {
    if (i.kind.startsWith('止まった')) out.止まった++; else if (i.kind.startsWith('例外')) out.例外++; else out.ルールの崩れ++;
    out.問題.push({ 場面: `${a}対${b}`, デッキ: [a, b], 乱数: seed, 先攻: first, 手の番号: i.at, 種類: i.kind, 内容: i.msg, やり直す: `node scripts/auto-duel.mjs --replay ${a},${b},${seed},${first}` });
  }
  if ((g + 1) % 10 === 0) process.stderr.write(`\r${g + 1}/${games}戦 問題${out.問題.length}  `);
}
out.秒 = Math.round((Date.now() - t0) / 1000);
const file = arg('--out', null);
if (file) { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(out, null, 1)); }
console.log('\n' + JSON.stringify({ ...out, 問題: out.問題.slice(0, 20) }, null, 1));
