// 対戦画面の見た目（CSS）と骨組み（HTML）。Shadow DOM の中に入れるので、置き場所のページのスタイルとぶつからない。
// 色は置き場所のページが --d-* で渡す（単独のページ index.html、ルールページのどちらでも）。渡されない色は下の既定値になる。
import { HV_CSS, HV_MARKUP } from './hand-views.js?v=20270101-2229-d1f5a05e62';
/** 裏面の絵：面全体の渦（22本の腕が中心へ絞られていく）と、金の縁取りの黒い楕円 */
function backSvg() {
  const cx = 29.5, cy = 43, N = 22, cols = ['#b5743a', '#6e3f1c', '#d0914c', '#55300f', '#a2652f', '#84502a', '#c4823f', '#4a2a10'];
  const pt = (r, a) => [cx + r * Math.cos(a) * 0.8, cy + r * Math.sin(a)];
  let arms = '', thin = '';
  for (let k = 0; k < N; k++) {
    const ph = k * 2 * Math.PI / N, L = [], R = [], P = [];
    for (let t = 0; t <= 6.4 * Math.PI; t += 0.16) {
      const r = 0.35 * Math.exp(0.24 * t); if (r > 95) break;
      const a = t + ph, w = r * 0.36, [x, y] = pt(r, a), nx = Math.cos(a), ny = Math.sin(a);
      L.push((x - nx * w / 2).toFixed(1) + ' ' + (y - ny * w / 2).toFixed(1));
      R.unshift((x + nx * w / 2).toFixed(1) + ' ' + (y + ny * w / 2).toFixed(1));
      const [x2, y2] = pt(r, a + 0.07); P.push(x2.toFixed(1) + ' ' + y2.toFixed(1));
    }
    arms += '<path d="M' + L.join(' L') + ' L' + R.join(' L') + 'Z" fill="' + cols[k % cols.length] + '" opacity="' + (0.7 + 0.3 * ((k * 37) % 10) / 10).toFixed(2) + '"/>';
    if (k % 2 === 0) thin += '<path d="M' + P.join(' L') + '" fill="none" stroke="#eab067" stroke-width=".3" opacity=".6"/>';
  }
  const s = 1.6, e = (rx, ry) => 'cx="29.5" cy="43" rx="' + (rx * s).toFixed(2) + '" ry="' + (ry * s).toFixed(2) + '"';
  const mid = '<ellipse ' + e(13.5, 18) + ' fill="#2a170a" opacity=".45"/><ellipse ' + e(11.6, 15.6) + ' fill="#0f0905" stroke="#d9a35a" stroke-width=".9"/><ellipse ' + e(10.1, 13.9) + ' fill="none" stroke="#5a3418" stroke-width=".45"/>';
  // 茶色い枠：渦のまわりを囲む縁（外側のこげ茶の線・明るい面取り・内側の影）
  const frame = '<path fill-rule="evenodd" d="M0 0H59V86H0Z M3.4 3.4V82.6H55.6V3.4Z" fill="#8a5a2b"/>'
    + '<rect x="1.2" y="1.2" width="56.6" height="83.6" rx="1.6" fill="none" stroke="#c08a4e" stroke-width=".5" opacity=".8"/>'
    + '<rect x="3.4" y="3.4" width="52.2" height="79.2" fill="none" stroke="#2a170a" stroke-width=".8"/>';
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 59 86" preserveAspectRatio="none"><rect width="59" height="86" fill="#5e3517"/>' + arms + thin + mid + frame + '</svg>';
  return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")';
}
export const CSS = `
.droot { --back-img: ${backSvg()} }
/* レイアウト：デュエルマットを中心に、相手（上）→マット→自分（下）→操作ドック（画面下に固定）。
   PCでは右にカード詳細・ログの列。スマホではカード詳細とログは下から出るシートになる */
:host { display: block }
/* 色の名前は .droot の中だけで使う（:host に置くと、置き場所のページの同じ名前の色と循環してしまう） */
.droot {
  --bg: var(--d-bg, #f5f2eb);
  --panel: var(--d-panel, #fffdf8);
  --panel-2: var(--d-panel-2, #f3eee4);
  --ink: var(--d-ink, #262b3a);
  --sub: var(--d-sub, #6a6e7e);
  --line: var(--d-line, #e2dbcd);
  --edge: var(--d-edge, #2c3244);      /* 外側の箱の濃い線と、ずらした影 */
  --me: var(--d-me, #3e6fd0);          /* 自分：オベリスクの青（主のボタンも） */
  --mat: var(--d-mat, #1d4737);
  --mat-2: var(--d-mat-2, #163a2c);
  --mat-line: var(--d-mat-line, #5c8c78);
  --mat-ink: var(--d-mat-ink, #d6ece1);
  --accent: var(--d-accent, #f1c95b);  /* 強調：ラーの黄色 */
  --accent-ink: var(--d-accent-ink, #262b3a);
  --accent-soft: color-mix(in srgb, var(--accent) 16%, var(--panel));
  --opp: var(--d-opp, #d75a5f);        /* 相手：オシリスの赤 */
  --bad: var(--d-bad, #b23a3a);
  --f-normal: var(--d-f-normal, #f1d98a); --f-effect: var(--d-f-effect, #e9a36f); --f-ritual: var(--d-f-ritual, #9cb8ec);
  --f-fusion: var(--d-f-fusion, #b9a3e0); --f-spell: var(--d-f-spell, #5dbfa1); --f-trap: var(--d-f-trap, #d98bb2);
  --num: var(--d-num, "Fredoka", var(--display));
  --card-ink: #1b1508;
  --back: #6b4a2a; --back2: #553a20;
  --shadow: var(--d-shadow, 0 10px 30px rgba(10, 30, 20, .18));
  --display: var(--d-display, "Zen Maru Gothic", "M PLUS Rounded 1c", "Hiragino Maru Gothic ProN", "Hiragino Sans", sans-serif);
  --body: var(--d-body, "M PLUS Rounded 1c", "Zen Kaku Gothic New", "Hiragino Sans", "Yu Gothic", sans-serif);
  --dock-h: 76px;
}
* { box-sizing: border-box }
[hidden] { display: none !important }
.droot { background: var(--bg); color: var(--ink); font-family: var(--body); font-size: 14px; line-height: 1.55; min-height: 100%;
  padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); padding-block: 0 24px; }
.droot::before { content: ""; position: fixed; inset: 0 0 auto; height: env(safe-area-inset-top, 0px); z-index: 10; background: var(--bg) }
button, input, select { font: inherit; color: inherit }
button { cursor: pointer; -webkit-tap-highlight-color: transparent }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px }

/* ---------- ボタンの形 ---------- */
.btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 40px; padding: 0 14px; border-radius: 10px;
  border: 1px solid var(--line); background: var(--panel); font-weight: 700; white-space: nowrap; transition: transform .08s, background .15s, border-color .15s }
.btn:hover:not(:disabled) { border-color: var(--accent) }
.btn:active:not(:disabled) { transform: scale(.97) }
.btn:disabled { opacity: .45; cursor: default }
.btn.primary { background: var(--accent); border-color: var(--accent); color: var(--accent-ink); min-height: 48px; padding: 0 22px; font-size: 15px; box-shadow: 0 2px 0 color-mix(in srgb, var(--accent) 60%, #000) }
.btn.ghost { background: transparent }
.btn.small { min-height: 34px; padding: 0 10px; font-size: 13px }
.btn.danger { color: var(--bad); border-color: color-mix(in srgb, var(--bad) 40%, var(--line)) }
.btn.danger.armed { background: var(--bad); border-color: var(--bad); color: #fff }

/* ---------- 上の帯：ターンとフェイズ ---------- */
.top { position: sticky; top: env(safe-area-inset-top, 0px); z-index: 8; background: var(--bg); display: flex; align-items: center; gap: 8px 14px; flex-wrap: wrap; padding-block: 10px 8px; border-bottom: 1px solid var(--line); margin-bottom: 12px }
.top h1 { font-family: var(--display); font-weight: 700; font-size: 18px; margin: 0; letter-spacing: .02em; white-space: nowrap }
.turn { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; min-width: 0 }
#turnInfo { font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap }
#phases { display: flex; gap: 3px; list-style: none; margin: 0; padding: 0 }
#phases li button, #phases li span { display: block; min-width: 34px; text-align: center; font-size: 12px; letter-spacing: .06em; padding: 4px 6px; border-radius: 6px; border: 1px solid var(--line); background: var(--panel); color: var(--sub); font-weight: 700; font-variant-numeric: tabular-nums }
#phases li.past span { opacity: .45 }
#phases li.cur span { background: var(--accent); border-color: var(--accent); color: var(--accent-ink) }
/* 今のフェイズは日本語（メイン1・スタンバイ など）。折り返さず、長い名前は字間をつめる */
#phases li.cur span { white-space: nowrap }
#phases li.cur.long span { letter-spacing: -.02em; padding-inline: 4px }
/* スマホ（440px以下）：上の帯に全部は入らず、右のボタン（音・ひとつ戻す・メニュー、サイトの中では「ルールブックに戻る」も）と重なるので、今のフェイズと、すぐ次のフェイズ・エンドフェイズ（押して移れる時だけ）を出す */
@media (max-width: 440px) { #phases li:not(.cur) { display: none } #phases li.cur + li:has(button), #phases li:last-child:has(button) { display: list-item } }
/* さらに狭い時（360px以下）は、今のフェイズと次のフェイズだけ */
@media (max-width: 360px) { #phases li:last-child:not(li.cur + li) { display: none } }
#phases li button { color: var(--ink); border-color: var(--accent); border-style: dashed }
@media (max-width: 440px) { #phases li button { min-width: 44px; min-height: 36px; font-size: 13px } } /* 先輩 12-16：スマホでも指で押せる大きさ（点検12：EPが21x24） */
#phases li button:hover { background: var(--accent-soft) }
.topbtns { margin-left: auto; display: flex; gap: 6px }

/* ---------- 全体の配置 ---------- */
.app { display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: 18px; align-items: start; max-width: 1240px; margin: 0 auto }
.table { min-width: 0; display: flex; flex-direction: column; gap: 8px }
.sidecol { display: grid; gap: 12px; position: sticky; top: calc(env(safe-area-inset-top, 0px) + 64px) }
.panel { background: var(--panel); border: 1px solid var(--line); border-radius: 14px; padding: 14px 16px; min-width: 0 }

/* ---------- プレイヤーの帯 ---------- */
.pstrip { display: flex; align-items: center; gap: 10px 14px; padding: 6px 12px; border-radius: 12px; background: var(--panel); border: 1px solid var(--line) }
.pstrip .who { font-weight: 700; display: flex; align-items: center; gap: 6px; white-space: nowrap }
.pstrip .who::before { content: ""; width: 10px; height: 10px; border-radius: 50%; background: var(--accent) }
.pstrip.opp .who::before { background: var(--opp) }
.pstrip .lp { font-family: var(--display); font-size: 26px; line-height: 1; font-variant-numeric: tabular-nums; min-width: 4.4ch; transition: color .3s }
.pstrip .lp::before { content: "LP"; font-family: var(--body); font-size: 11px; font-weight: 700; color: var(--sub); letter-spacing: .1em; margin-right: 4px; vertical-align: 4px }
.pstrip .lp.hit { color: var(--bad); animation: hit .5s }
@keyframes hit { 0%, 100% { transform: none } 25% { transform: translateX(-3px) } 75% { transform: translateX(3px) } }
.pstrip .meta { font-size: 12px; color: var(--sub); font-variant-numeric: tabular-nums; margin-left: auto; text-align: right }
.pstrip .tag { white-space: nowrap; font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 999px; background: var(--accent-soft); color: var(--ink); border: 1px solid var(--accent) }
.pstrip.acting { border-color: var(--accent); box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent) 35%, transparent) }

/* ---------- 手札 ---------- */
/* 手札はトランプアプリのように扇形に重ねる。位置（--tx・--ty・--rot）は app.js の fanOut() が決める */
.hand { position: relative; isolation: isolate; clip-path: inset(-100vh 0 -100vh 0); /* 横だけ切る。iPhone の Safari は overflow-x: clip で縦も切ってしまい、持ち上げた札の上と扇の下が横一直線に切れた（先輩 12-21） */ --cw: 84px; --ch: calc(var(--cw) * 86 / 59); height: calc(var(--ch) * .84 + 28px); margin-bottom: calc(var(--ch) * -.16) }
.hand .card { position: absolute; left: 50%; bottom: 0; width: var(--cw); margin-left: calc(var(--cw) / -2); font-size: 10px; z-index: var(--z, 1);
  transform-origin: 50% 160%; transform: translate(var(--tx, 0px), var(--ty, 0px)) rotate(var(--rot, 0deg)); transition: transform .18s ease-out, box-shadow .12s }
.hand.me .card:not(.sel):not(.picked):hover { transform: translate(var(--tx, 0px), calc(var(--ty, 0px) - 10px)) rotate(var(--rot, 0deg)) }
/* 押したカードはまっすぐ立って持ち上がる */
.hand.me .card.sel, .hand.me .card.picked { transform: translate(var(--tx, 0px), -24px) rotate(0deg) scale(1.1); z-index: 40 }
.hand .empty { position: absolute; left: 0; right: 0; top: 35%; text-align: center }
/* 相手の手札：画面の上に、裏面を逆向きの扇形で小さく */
.hand.opp { --cw: 40px; height: calc(var(--ch) * .62); margin-bottom: 0 }
.hand.opp .card { bottom: auto; top: calc(var(--ch) * -.38); font-size: 0; transform-origin: 50% 160%; transform: translate(var(--tx, 0px), var(--ty, 0px)) rotate(var(--rot, 0deg)) }
.pstrip.me, .pstrip.opp { position: relative; z-index: 5 }
.empty { font-size: 12px; color: var(--sub); align-self: center; padding: 4px }

/* ---------- デュエルマット ---------- */
/* 盤面の高さが画面に収まるよう、横幅を画面の高さから決める（5段×7列） */
#board { width: 100%; max-width: max(320px, calc((100vh - 400px) * 1.4)); margin-inline: auto; background: radial-gradient(120% 90% at 50% 50%, var(--mat), var(--mat-2)); border-radius: 16px; padding: 8px; display: grid; gap: 5px; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--mat-line) 40%, transparent) }
#board .row { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 5px }
#board .r2 { margin-block: 3px }
.zone { position: relative; aspect-ratio: 1; border: 1px dashed var(--mat-line); border-radius: 7px; display: flex; align-items: center; justify-content: center; background: color-mix(in srgb, var(--mat-2) 70%, #000 30%); min-width: 0 }
.zone.void { border: none; background: none }
.zone.emz { border-style: solid }
.zone .zl, .pile .pl { font-size: 10px; color: var(--mat-ink); opacity: .55; text-align: center; line-height: 1.2 }
.pile { border-style: solid; padding: 0; cursor: pointer }
/* 長押し：スマホの長押しメニューや文字選択を出さず、押している間はリングが満ちていく */
.pile { -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; touch-action: manipulation }
.pile.pressing::after { content: ""; position: absolute; inset: -3px; border-radius: 9px; border: 3px solid var(--accent); clip-path: inset(0 100% 0 0); animation: pressFill .3s linear forwards; pointer-events: none }
@keyframes pressFill { to { clip-path: inset(0 0 0 0) } }
.pile .pl { position: absolute; bottom: 2px; left: 0; right: 0 }
.pile .cnt { position: absolute; top: -6px; right: -4px; background: var(--panel); color: var(--ink); border: 1px solid var(--line); border-radius: 999px; font-size: 12px; padding: 0 5px; font-variant-numeric: tabular-nums }
.r0 .zone:not(.void), .r1 .zone:not(.void) { border-color: color-mix(in srgb, var(--mat-line) 60%, var(--opp) 40%) }

/* ---------- カード ---------- */
.card { position: relative; width: 72%; aspect-ratio: 59 / 86; border-radius: 5px; border: 1.5px solid #24150b; /* 枠は裏面と同じこげ茶 */ padding: .3em; display: flex; flex-direction: column; gap: 2px; text-align: left;
  color: #262b3a; font-family: var(--body); font-size: clamp(7px, 1.05vw, 10px); line-height: 1.15; overflow: hidden; box-shadow: 0 1px 2px rgba(0,0,0,.35); transition: transform .12s, box-shadow .12s }
/* 初期のカードの配置：上にカード名と属性、その下にレベルの星（魔法・罠は種類）、中央に正方形のイラスト枠、下に種族の行と攻撃力・守備力。
   位置はカードの大きさに対する割合、文字はカードの文字の大きさ（em）で決める */
.card:not(.back) { display: block; padding: 0; color: #1b1b1b }
.card:not(.back)::before { content: ""; position: absolute; inset: 0; pointer-events: none; background: linear-gradient(135deg, rgba(255,255,255,.16), rgba(0,0,0,.14)), repeating-linear-gradient(45deg, rgba(0,0,0,.035) 0 2px, transparent 2px 5px) }
.card .top { position: absolute; left: 5.5%; right: 5.5%; top: 3.6%; height: 8.6%; display: flex; align-items: center; gap: 2px; border: 1px solid rgba(0,0,0,.35); border-radius: 2px; padding: 0 .2em; background: linear-gradient(180deg, rgba(255,255,255,.18), rgba(0,0,0,.08)) }
.card .top .n { flex: 1; min-width: 0; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; letter-spacing: -.02em; font-size: .9em }
.card .at { flex: none; width: 1.45em; height: 1.45em; border-radius: 50%; font-size: .8em; line-height: 1.45em; text-align: center; color: #fff; font-style: normal; font-weight: 700; border: 1px solid rgba(0,0,0,.4); box-shadow: inset 0 1px 1px rgba(255,255,255,.4) }
.card .lv { position: absolute; right: 6%; top: 13.4%; height: 5.6%; display: flex; gap: 1px; align-items: center }
.card .lv i { width: .78em; height: .78em; border-radius: 50%; background: radial-gradient(circle at 35% 35%, #ffb35a, #d0451c); border: 1px solid #6a2208 }
.card .sp { position: absolute; right: 6%; top: 12.8%; font-size: .72em; font-weight: 700; letter-spacing: .03em; white-space: nowrap }
.card .art { position: absolute; left: 11%; right: 11%; top: 20.5%; aspect-ratio: 1; border: 1.5px solid rgba(0,0,0,.5); box-shadow: inset 0 0 0 1.5px rgba(255,255,255,.35); background: linear-gradient(160deg, #3a3f52, #1c2030);
  display: flex; align-items: center; justify-content: center; font-family: var(--display); font-size: 3.6em; line-height: 1; color: rgba(255,255,255,.22); overflow: hidden }
.card .tb { position: absolute; left: 5.5%; right: 5.5%; top: 77.6%; bottom: 3.6%; border: 1px solid rgba(0,0,0,.35); border-radius: 2px; padding: .1em .3em; font-size: .7em; line-height: 1.25; color: #262626; overflow: hidden }
.card .tb b { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis }
.card .tb .ad { position: absolute; left: .3em; right: .3em; bottom: .05em; border-top: 1px solid rgba(0,0,0,.6); display: flex; justify-content: flex-end; gap: .5em; font-family: var(--num); font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap }
.card .tb .ad i { font-style: normal; font-weight: 600 }
.card .tb .ad .up { color: #0f6e56 } .card .tb .ad .dn { color: #a32d2d }
.card .tb .kd { display: none }
/* 種類ごとの元の色（枠）と、下の欄の色 */
.f-normal { background: linear-gradient(160deg, #e3be72, #c99d4c) } .f-normal .tb { background: #f3e6c4 }
.f-effect { background: linear-gradient(160deg, #d98a4e, #b4652e) } .f-effect .tb { background: #f1dfc8 }
.f-ritual { background: linear-gradient(160deg, #86b4e6, #4f86c6) } .f-ritual .tb { background: #e4ecf6 }
.f-fusion { background: linear-gradient(160deg, #a988d4, #7a5aac) } .f-fusion .tb { background: #ebe4f3 }
.f-spell { background: linear-gradient(160deg, #2fae93, #127a64) } .f-spell .tb { background: #e2f0ea } .f-spell .sp, .f-spell .tb { color: #04342c }
.f-trap { background: linear-gradient(160deg, #c46594, #963f6c) } .f-trap .tb { background: #f3e2ea } .f-trap .sp, .f-trap .tb { color: #4b1528 }
/* フィールドでは小さいので：名前・イラスト・攻守（魔法・罠は種類）だけにして、イラストを大きく */
.zone .card .lv, .zone .card .sp, .zone .card .tb b, .zone .card .tb .ad i { display: none }
.zone .card .top { height: 19%; top: 3%; left: 4%; right: 4%; align-items: flex-start; padding-top: .12em }
.zone .card .top .n { font-size: .74em; line-height: 1.08; white-space: normal; text-overflow: clip; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; word-break: break-all }
.zone .card .at { width: 1.3em; height: 1.3em; line-height: 1.3em; font-size: .7em }
.zone .card .art { top: 24%; left: 12%; right: 12%; font-size: 2.8em }
.zone .card .tb { top: 80%; bottom: 3%; left: 4%; right: 4% }
.zone .card .tb .ad { justify-content: space-between; border-top: none; bottom: 50%; transform: translateY(50%); font-size: 1.15em }
.zone .card .tb .kd { display: block; text-align: center; font-weight: 700; font-size: 1.05em; white-space: nowrap; overflow: hidden }
/* ---------- レア度：字レアは銀、ウルトラは金の名前と鈍く光るホロ、シークレットは虹がかった銀の名前と斜めの細かいホロ ---------- */
.card.r-rare .top, .card.r-ur .top, .card.r-sec .top { background: linear-gradient(180deg, rgba(40,28,12,.74), rgba(18,12,5,.8)) } /* 金・銀の文字が読めるように、名前の枠は暗く */
.card.r-rare .top .n, .card.r-ur .top .n, .card.r-sec .top .n { -webkit-background-clip: text; background-clip: text; color: transparent; filter: drop-shadow(0 0 .4px rgba(0,0,0,.9)) drop-shadow(0 1px 0 rgba(0,0,0,.7)); background-size: 260% 100%; animation: foil 5s ease-in-out infinite alternate }
.card.r-rare .top .n { background-image: linear-gradient(100deg, #5a5f68 0%, #a9b0bb 20%, #eef2f7 34%, #ffffff 40%, #b9c0ca 52%, #6c727c 66%, #d4d9e0 82%, #61666f 100%) }
.card.r-ur .top .n { background-image: linear-gradient(100deg, #6b4c12 0%, #b98d33 18%, #f2d98a 32%, #fff6d0 40%, #d7ad52 50%, #8c6520 64%, #e2c06a 80%, #7a5717 100%) }
.card.r-sec .top .n { background-image: linear-gradient(100deg, #7d8696 0%, #c6cbd6 14%, #ffd6f0 24%, #d6f0ff 32%, #ffffff 40%, #f8f0c8 48%, #b9c0ca 58%, #d0e8ff 70%, #ffd8ec 82%, #7d8696 100%); background-size: 300% 100% }
.card.r-ur .art::before, .card.r-sec .art::before { content: ""; position: absolute; inset: -40%; mix-blend-mode: overlay; pointer-events: none; animation: holo 6s ease-in-out infinite alternate }
.card.r-ur .art::before { background: repeating-linear-gradient(115deg, hsla(0,70%,70%,0) 0 6px, hsla(40,80%,70%,.35) 9px, hsla(120,60%,65%,.3) 14px, hsla(200,70%,70%,.35) 19px, hsla(280,60%,70%,.3) 24px, hsla(0,70%,70%,0) 30px); opacity: .9 }
.card.r-sec .art::before { background: repeating-linear-gradient(45deg, rgba(255,255,255,0) 0 2px, rgba(255,255,255,.45) 2.5px, rgba(255,255,255,0) 3.5px 5px), linear-gradient(115deg, hsla(330,80%,75%,.45), hsla(200,80%,75%,.45), hsla(60,80%,75%,.45), hsla(280,70%,75%,.45)); background-size: auto, 300% 100%; opacity: .95 }
.card.r-ur .art::after, .card.r-sec .art::after { content: ""; position: absolute; inset: 0; pointer-events: none; mix-blend-mode: soft-light; background: radial-gradient(circle at 30% 25%, rgba(255,255,240,.5), rgba(255,255,240,0) 45%), repeating-linear-gradient(0deg, rgba(255,255,255,.07) 0 1px, transparent 1px 3px); background-size: 200% 200%, auto; animation: holoLight 7s ease-in-out infinite alternate }
.card.r-ur::after, .card.r-sec::after { content: ""; position: absolute; inset: 0; pointer-events: none; mix-blend-mode: soft-light; background: linear-gradient(115deg, transparent 30%, rgba(255,250,225,.22) 45%, rgba(255,250,225,.05) 55%, transparent 70%); background-size: 250% 100%; animation: foil 5s ease-in-out infinite alternate }
@keyframes foil { from { background-position: 0% 0 } to { background-position: 100% 0 } }
@keyframes holo { from { transform: translateX(-12%) } to { transform: translateX(12%) } }
@keyframes holoLight { from { background-position: 0% 0%, 0 0 } to { background-position: 100% 100%, 0 0 } }
@media (prefers-reduced-motion: reduce) { .card.r-rare .top .n, .card.r-ur .top .n, .card.r-sec .top .n, .card.r-ur .art::before, .card.r-sec .art::before, .card.r-ur .art::after, .card.r-sec .art::after, .card.r-ur::after, .card.r-sec::after { animation: none } }
.card.def { transform: rotate(90deg) }
.card.sel { outline: 3px solid var(--accent); outline-offset: 2px }
/* 使えない手札＝枠を赤く光らせる／その原因のカード＝赤い波紋が外へ広がる（先輩 12-18。文字の注意書きの代わり。理由の文は札を押した時の説明に出す） */
.droot #hand0 .card.lockbad, .card.lockbad { box-shadow: 0 0 0 2px #ff2a2a, 0 0 14px 5px rgba(255,42,42,.9) !important }
/* 立体の手札の絵（canvas.hand3d・自分の手札は z-index 9）は札の上に描かれるので、色かぶせを持つ札は canvas より上（12）に */
/* （12-19 先輩）赤い札も、ほかの札と同じ並びの順番（z-index: var(--z)）のまま。手札の絵は札の下（z8）なので持ち上げなくてよい */
.droot #tray + canvas.hand3d { z-index: 8 !important }   /* 立体の手札の絵を、手札の札（DOM・トレイ z9）の下に。色かぶせが絵の上に出る */
.card .lock-tint { position: absolute; inset: 0; border-radius: 6px; background: linear-gradient(rgba(255,24,24,.66), rgba(215,0,20,.58)); box-shadow: inset 0 0 18px 4px rgba(255,60,50,.95); pointer-events: none; z-index: 30; animation: lockTint 1.1s ease-in-out infinite }
@keyframes lockTint { 0%, 100% { filter: brightness(.9) } 50% { filter: brightness(1.25) } }
.card.lockbad::after { content: ""; position: absolute; inset: -2px; border-radius: 7px; border: 3px solid #ff2a2a; pointer-events: none; z-index: 5; animation: lockGlow 1.1s ease-in-out infinite }
.droot .card.locksrc { overflow: visible !important }
.card > .lock-ring { position: absolute !important; left: 50%; top: 50%; width: 120%; aspect-ratio: 1; border-radius: 50%; border: 3px solid rgba(255,50,40,.95); box-shadow: 0 0 10px 2px rgba(255,50,40,.7); translate: -50% -50%; scale: .5; opacity: 0; pointer-events: none; z-index: 40; visibility: visible !important; animation: lockRing 1.6s ease-out infinite; box-sizing: border-box }
.card > .lock-ring.r2 { animation-delay: .8s }
@keyframes lockGlow { 0%, 100% { border-color: #ff2a2a; box-shadow: 0 0 10px 3px rgba(255,42,42,.7), inset 0 0 8px 2px rgba(255,42,42,.5) } 50% { border-color: #ff8a7a; box-shadow: 0 0 30px 12px rgba(255,42,42,1), inset 0 0 18px 6px rgba(255,60,50,.85) } }
@keyframes lockRing { 0% { scale: .5; opacity: .95 } 100% { scale: 2.4; opacity: 0 } }
@keyframes lockRippleOld { 0% { box-shadow: 0 0 0 3px #ff3b3b, 0 0 0 3px rgba(255,59,59,.95), 0 0 14px 4px rgba(255,59,59,.9) } 100% { box-shadow: 0 0 0 3px rgba(255,59,59,.25), 0 0 0 34px rgba(255,59,59,0), 0 0 14px 4px rgba(255,59,59,.1) } }
/* 立体の手札（lab-hand3d）は札の枠の影を !important で消すので、同じ重さで上書きする */
.droot #hand0 .card.card.lockbad { box-shadow: 0 0 0 2px #ff2a2a, 0 0 14px 5px rgba(255,42,42,.9) !important }
@media (prefers-reduced-motion: reduce) { .card .lock-tint, .card > .lock-ring { animation: none } }
.card.can { box-shadow: 0 0 0 2px var(--accent), 0 0 12px color-mix(in srgb, var(--accent) 70%, transparent) }
.card.picked { outline: 3px solid var(--accent); outline-offset: 1px }
/* 裏面：面全体の渦と、中央の黒い楕円 */
.card.back { background: var(--back-img) center / 100% 100% no-repeat, #5e3517; color: #f0dcc4; border-color: #24150b }
.card.back .bn { margin-top: auto; background: rgba(15,9,5,.75); border-radius: 3px; padding: 1px 2px; font-size: 1em; font-weight: 800; line-height: 1.15; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; word-break: break-all }
.card.back .bn.pu { opacity: .85; font-size: .75em; -webkit-line-clamp: 2; border: 1px dashed rgba(255,255,255,.5) }
.pu-note { margin: 6px 0 0; padding: 6px 8px; border: 1px dashed var(--line, #999); border-radius: 10px; font-size: 13px }
.pu-note small { display: block; color: var(--muted, #666); font-size: 11px }
.card.mini { width: 60%; pointer-events: none }
.badge { position: absolute; top: 1px; right: 1px; background: var(--accent); color: var(--accent-ink); border-radius: 4px; font-size: 9px; padding: 0 3px; font-weight: 700; z-index: 1 }
.badge.eq { top: auto; bottom: 1px; background: #2f5f8f; color: #fff }

/* ---------- チェーン ---------- */
#chain { border-color: var(--accent); background: var(--accent-soft) }
#chain h3 { margin: 0 0 6px; font-size: 13px; letter-spacing: .06em }
#chain ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px }
#chain li { font-size: 13px; border-left: 3px solid var(--accent); padding-left: 8px }
#chain li.opp { border-left-color: var(--opp) }
#chain li b { font-variant-numeric: tabular-nums; margin-right: 4px }
#chain .tg { display: block; color: var(--sub); font-size: 12px }

/* ---------- 操作ドック（画面下に固定） ---------- */
.dock { position: sticky; bottom: 0; z-index: 7; margin-top: 4px; padding: 10px 12px calc(10px + env(safe-area-inset-bottom, 0px)); background: var(--panel); border: 1px solid var(--line); border-radius: 16px 16px 0 0; box-shadow: var(--shadow);
  display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 8px 12px }
.dock.mine { border-color: var(--accent) }
.dock-status { min-width: 0 }
#actor { font-weight: 700; display: block }
#actorHint { display: block; font-size: 12px; color: var(--sub) }
/* 下の段：左に発動などのボタン、右下に場面を先に進める「進む」ボタン（いつも同じ場所） */
.dock-acts { grid-column: 1 / -1; display: flex; gap: 8px; align-items: stretch }
#phaseBtns { flex: 1; min-width: 0; display: flex; gap: 8px; flex-wrap: wrap; justify-content: flex-end }
#goBtn { flex: none; width: clamp(150px, 34%, 240px); min-height: 52px; font-size: 16px; white-space: normal; line-height: 1.25; flex-direction: column; gap: 0 }
#goBtn small { display: block; font-size: 11px; font-weight: 500; opacity: .8 }
#stopBtn[aria-pressed="true"] { background: var(--accent); border-color: var(--accent); color: var(--accent-ink) }
#phaseBtns .btn { white-space: normal; text-align: center; line-height: 1.3 }
#soundBtn[aria-pressed="false"] { color: var(--sub); text-decoration: line-through }
.dock .thinking::after { content: "…"; display: inline-block; animation: dots 1.2s steps(4) infinite; width: 1.2em; overflow: hidden; vertical-align: bottom }
@keyframes dots { from { width: 0 } to { width: 1.2em } }
.dock-extra { display: flex; gap: 6px; justify-content: flex-end }
#logBtn { display: none }
#result { padding: 10px 14px; border-radius: 12px; background: var(--accent); color: var(--accent-ink); font-weight: 700; text-align: center }

/* ---------- カード詳細・選択 ---------- */
.sheet-head { display: none }
#detail h3 { margin: 0 0 4px; font-size: 17px; text-wrap: balance }
#detail .tl { margin: 0 0 4px; font-size: 12px; color: var(--sub) }
#detail .tx { margin: 8px 0 0; font-size: 13px; white-space: pre-wrap; max-height: 200px; overflow: auto; border-top: 1px solid var(--line); padding-top: 8px }
#detail .prompt { margin: 4px 0 8px; font-weight: 700; font-size: 15px }
.acts { display: flex; flex-direction: column; gap: 8px; margin-top: 12px }
.acts .act { justify-content: flex-start; text-align: left; min-height: 44px; white-space: normal; width: 100%; max-width: none; flex: none }
.acts.row2 .act { width: auto; flex: 1 }
.acts .act.go { background: var(--accent); border-color: var(--accent); color: var(--accent-ink) }
.acts .act.off { opacity: .45; border-style: dashed }
.acts .info { margin: 0; font-size: 12px; color: var(--sub); background: var(--panel-2); border-radius: 8px; padding: 6px 10px }
.acts.row2 { flex-direction: row }
.acts.row2 .act { flex: 1; justify-content: center }
.optlist { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 6px; max-height: 320px; overflow: auto; margin: 8px 0 }
.opt { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; text-align: left; background: var(--panel); border: 1px solid var(--line); border-radius: 10px; padding: 8px 10px; min-height: 48px }
.opt span { font-weight: 700 }
.opt small { color: var(--sub); font-size: 11px }
.opt.on { border-color: var(--accent); background: var(--accent-soft); box-shadow: inset 0 0 0 1px var(--accent) }
.confirm { width: 100% }
.loghead { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 4px }
.loghead h3 { margin: 0; font-size: 13px; letter-spacing: .06em }
#log { list-style: none; margin: 0; padding: 0; max-height: 340px; overflow: auto; overscroll-behavior: contain; touch-action: pan-y; font-size: 12px }
#log li { padding: 3px 0; border-bottom: 1px solid var(--line) }
/* 残り表34（12-23）：PCで右の欄の記録が画面の下にはみ出した（最後の行が切れる）。右の欄を画面の高さに収め、記録はその残りの高さでスクロールする */
@media (min-width: 861px) { .droot .sidecol { display: flex; flex-direction: column; max-height: calc(100dvh - env(safe-area-inset-top, 0px) - 76px) } .droot .sidecol > * { flex: none } .droot .sidecol > #logSheet:not([hidden]) { flex: 0 1 auto; min-height: 0; display: flex; flex-direction: column } .droot #logSheet > #log { flex: 0 1 auto; min-height: 0 } }
#log li.turn { color: var(--accent); font-weight: 700; padding-top: 8px }

/* ---------- メニュー・墓地などの重ねて出す画面 ---------- */
.overlay { position: fixed; inset: 0; background: rgba(0,0,0,.45); display: flex; align-items: center; justify-content: center; padding: max(16px, env(safe-area-inset-top, 0px)) max(16px, env(safe-area-inset-right, 0px)) max(16px, env(safe-area-inset-bottom, 0px)) max(16px, env(safe-area-inset-left, 0px)); z-index: 30 }
.overlay[hidden] { display: none }
.overlay .box { background: var(--panel); border-radius: 16px; padding: 16px; width: min(640px, 100%); max-height: 85vh; overflow: auto; box-shadow: var(--shadow) }
.box-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; gap: 8px }
.box-head h3 { margin: 0; font-size: 16px }
.menu-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 12px }
.menu-grid label { display: grid; gap: 4px; font-size: 12px; color: var(--sub); font-weight: 700 }
.deck-fmt { display: grid; gap: 2px; font-weight: 500; line-height: 1.5 }
.deck-fmt:empty { display: none }
.deck-fmt b { font-size: 12px }
.deck-fmt b.ryu { color: #a3456b }
.deck-fmt b.std { color: #2f7a55 }
.deck-fmt small { font-size: 11px; color: var(--sub) }
.menu-grid select { min-height: 40px; border-radius: 10px; border: 1px solid var(--line); background: var(--panel); padding: 0 10px; color: var(--ink); font-weight: 500 }
.menu-row { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 14px }
.menu-row .btn { flex: 1 }
.menu-note { font-size: 12px; color: var(--sub); margin: 12px 0 0 }
.check { display: flex; align-items: center; gap: 8px; font-size: 13px; margin-top: 12px }
.pilelist { display: flex; flex-wrap: wrap; gap: 6px }
.pilelist .card { width: 84px; font-size: 10px }
/* デッキから選ぶ時の扇（山札を広げた画面） */
.fan-layer { position: fixed; inset: 0; z-index: 28; background: rgba(6,20,14,.74); display: flex; flex-direction: column; align-items: center; overflow-y: auto;
  padding: calc(env(safe-area-inset-top, 0px) + 14px) 12px calc(env(safe-area-inset-bottom, 0px) + 16px) }
.fan-layer.cpu { background: rgba(6,20,14,.38); pointer-events: none; justify-content: center }
.fan-layer.done { pointer-events: none }
/* 先輩 12-03：専用演出の後ろで流し続けたまま選ぶ時は、まわりを透かして背景を見せる（カードと文字は読みやすいまま） */
.droot.fx-behind::after { display: none }
.fan-layer.behind { background: rgba(6,20,14,.16); transition: background .5s }
.fan-layer.behind .fan-head { background: rgba(0,0,0,.55); border-radius: 10px; padding: 6px 12px; text-shadow: 0 1px 3px #000 }
.fan-layer.hand-add { background: rgba(6,20,14,.55) }
.fx-wait { animation: fxWait .9s ease-in-out infinite } /* 演出の読み込みを待つ間、動く札そのものが光る */
@keyframes fxWait { 0%,100% { box-shadow: 0 0 0 2px rgba(255,220,120,.85), 0 0 10px 2px rgba(255,200,90,.6) } 50% { box-shadow: 0 0 0 3px rgba(255,235,150,1), 0 0 22px 7px rgba(255,200,90,.95) } }
.card.gy-glow { animation: gyGlow 1.1s ease-in-out infinite; z-index: 3 } .pile:has(> .card.gy-glow) > .cnt { z-index: 4 } /* 残り表232（画面Y 01-01）：光って持ち上がった墓地の札（z-index 3）が、2桁の数字の札の右半分にかぶって隠していた（664・ウィッチの墓地の効果の間 6.1秒）。数字は光る札より上に */ /* 墓地で発動する札：札そのものが光る（魔法＝緑・罠＝赤紫・モンスター＝橙） */
.card.gy-glow.k-spell { --gg: 70,255,170 } .card.gy-glow.k-trap { --gg: 230,80,200 } .card.gy-glow.k-mon { --gg: 255,150,50 }
@keyframes gyGlow { 0%,100% { box-shadow: 0 0 0 2px rgba(var(--gg),.9), 0 0 10px 2px rgba(var(--gg),.7) } 50% { box-shadow: 0 0 0 3px rgba(var(--gg),1), 0 0 22px 7px rgba(var(--gg),.95) } }
.fan-area .card.new { box-shadow: 0 0 0 2px #ffe08a, 0 0 22px 6px rgba(255,224,138,.65) }
.fan-head { color: #fff; text-align: center; display: flex; flex-direction: column; gap: 2px; margin: 6px 0 4px; max-width: 640px }
.fan-head b { font-family: var(--display); font-weight: 700; font-size: 16px; line-height: 1.4 }
.fan-head span { font-size: 12px; opacity: .8 }
.fan-area { position: relative; width: min(980px, 100%); flex: none }
.fan-area .card { position: absolute; font-size: 10px; cursor: pointer; transform: rotate(var(--rot, 0deg)); transition: transform .18s ease-out, filter .2s, box-shadow .18s }
.fan-area .card.dim { filter: grayscale(.85) brightness(.5); cursor: default }
.fan-area .card:not(.dim):not(.back):hover { transform: translateY(-10px) rotate(0deg) scale(1.06); z-index: 80 !important }
.fan-area .card.picked { transform: translateY(-20px) scale(1.12); z-index: 90 !important; box-shadow: 0 0 0 3px var(--accent), 0 0 22px 6px color-mix(in srgb, var(--accent) 70%, transparent) }
.fan-btns { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; margin: 8px 0 }
.fan-btns .btn.ghost { color: #fff; background: rgba(255,255,255,.08); border-color: rgba(255,255,255,.55) }
.fan-btns:empty { display: none }
@media (max-width: 860px) { .fan-area .card { font-size: 8.5px } }
/* カードの移動・発動・ターン・勝敗の演出（押した操作は下の画面に通す） */
.fly-layer, .late-layer { position: fixed; inset: 0; pointer-events: none; z-index: 27 }
.fly-layer.fly-under { z-index: 7 } /* 手札から場へ置く札の着く所：立体の手札（z8）の後ろ */
.fly-layer .card, .late-layer .card { box-shadow: 0 8px 18px rgba(0,0,0,.45) }
.fx-cross { position: fixed; pointer-events: none }
.fx-cross::before, .fx-cross::after { content: ""; position: absolute; left: -10%; top: 46%; width: 120%; height: 9%; border-radius: 4px; background: #ff4a3d; box-shadow: 0 0 12px #ff4a3d }
.fx-cross::before { transform: rotate(45deg) } .fx-cross::after { transform: rotate(-45deg) }
.fx-ring { position: fixed; width: 90px; height: 90px; border-radius: 50%; border: 4px solid; box-shadow: 0 0 18px currentColor; pointer-events: none }
.fx-banner { position: fixed; left: 50%; top: 42%; transform: translate(-50%,-50%); padding: 14px 60px; color: #fff; text-align: center; white-space: nowrap;
  background: linear-gradient(90deg, transparent, rgba(10,14,20,.85) 18%, rgba(10,14,20,.85) 82%, transparent); border-block: 2px solid var(--accent) }
/* 対戦の始めの読み込み（3D演出の準備・12-31）：今の卓の帯と同じ色・太さ。進み具合の帯は、止まって見えないよう光が流れ続ける */
.fx-loading { position: fixed; inset: 0; z-index: 2147483001; display: grid; place-content: center; justify-items: center; gap: 14px; background: rgba(10,14,20,.9); color: #fff; text-align: center; pointer-events: auto; font-family: var(--display) }
.fx-loading b { font-weight: 700; font-size: clamp(20px, 5vw, 30px); letter-spacing: .08em }
.fx-loading .fl-n { font-weight: 700; font-size: clamp(16px, 4vw, 22px); letter-spacing: .06em }
.fx-loading .fl-bar { position: relative; width: min(70vw, 320px); height: 12px; border: 2px solid var(--accent); border-radius: 7px; overflow: hidden }
.fx-loading .fl-bar i { display: block; height: 100%; width: 0; background: var(--accent); transition: width .3s }
.fx-loading .fl-bar::after { content: ''; position: absolute; top: 0; bottom: 0; width: 30%; background: linear-gradient(90deg, transparent, rgba(255,255,255,.5), transparent); animation: flslide 1.2s linear infinite }
@keyframes flslide { from { left: -30% } to { left: 100% } }
.fx-banner b { font-family: var(--display); font-weight: 700; font-size: clamp(22px, 5vw, 34px); letter-spacing: .08em }
.fx-banner.opp { border-color: var(--opp) }
.fx-banner.win b { color: #ffe08a; font-size: clamp(30px, 8vw, 52px) }
.fx-banner.lose b { color: #b9c3d6; font-size: clamp(30px, 8vw, 52px) }
/* 攻撃の演出を描く全画面のキャンバス（押した操作は下の画面に通す） */
.fx-layer { position: fixed; inset: 0; width: 100vw; height: 100vh; pointer-events: none; z-index: 26; display: none }
#toast { position: fixed; left: 50%; transform: translateX(-50%); bottom: calc(var(--dock-h) + 24px + env(safe-area-inset-bottom, 0px)); background: var(--ink); color: var(--bg); border-radius: 10px; padding: 9px 16px; max-width: min(520px, calc(100vw - 32px)); box-shadow: var(--shadow); z-index: 40; font-weight: 500; pointer-events: none }
#toast[data-bad="1"] { background: var(--bad); color: #fff }
/* CPU が考えている間の小さな表示 */
.pstrip .think { font-size: .78rem; color: var(--sub); font-weight: 600; letter-spacing: .04em; animation: thinkPulse 1.2s ease-in-out infinite }
/* 考え中の進み具合：文字の下の細い線（--p＝0〜1）。勝負所でじっくり考えている時は、文字を少し濃く */
.pstrip .think { position: relative; padding-bottom: 3px }
.pstrip .think::after { content: ""; position: absolute; left: 0; bottom: 0; height: 2px; width: calc(var(--p, 0) * 100%); background: var(--accent); border-radius: 2px; transition: width .3s linear }
.pstrip .think.deep { color: var(--ink) }
@keyframes thinkPulse { 50% { opacity: .35 } }
/* ロマンの台詞：画面の中央に大きく */
/* 「考え中…」は相手のキャラのセリフ欄（上の端）に出す。中央のLP・タイマーの帯には出さない（先輩 12-18）。セリフが出ている間は、セリフを優先 */
#thinkSay { position: fixed; left: 50%; top: max(4px, env(safe-area-inset-top)); transform: translateX(-50%); z-index: 44; pointer-events: none; text-align: center; width: min(96vw, 640px); max-height: 46px; overflow: hidden }
/* 相手が使った札（先輩 12-21：卓の上の帯をやめて、相手のセリフ欄へ。名前と効果の全文） */
#askSay { position: fixed; left: 50%; top: max(4px, env(safe-area-inset-top)); transform: translateX(-50%); z-index: 44; width: min(96vw, 640px); box-sizing: border-box; padding: 6px 12px 8px; border-radius: 12px; background: rgba(20,12,8,.92); color: #fff; text-align: left; pointer-events: none }
#askSay .speech-who { display: inline-block; font-size: 11px; font-weight: 700; letter-spacing: .08em; color: var(--accent-ink); background: var(--accent); border: 2px solid var(--edge); border-radius: 999px; padding: 0 6px; margin: 0 6px 0 0; vertical-align: middle }
#askSay .as-name { display: inline; font-family: var(--display); font-size: clamp(.9rem, 3.8vw, 1.1rem); font-weight: 800; line-height: 1.3 }
#askSay .as-text { margin-top: 3px; font-size: clamp(.8rem, 3.4vw, .95rem); font-weight: 600; line-height: 1.45; max-height: 28vh; overflow: auto; pointer-events: auto; overscroll-behavior: contain }
#askSay[hidden], .droot:has(.overlay:not([hidden])) #askSay { display: none }
.droot #askDlg.hnb { display: none !important }
#thinkSay .speech-who { display: inline-block; font-size: 11px; font-weight: 700; letter-spacing: .08em; color: var(--accent-ink); background: var(--accent); border: 2px solid var(--edge); border-radius: 999px; padding: 0 6px; margin: 0 6px 0 0; vertical-align: middle }
#thinkSay .speech-text { display: inline; padding: 3px 10px; border-radius: 10px; background: rgba(20,12,8,.9); color: #fff; font-family: var(--display); font-size: clamp(.82rem, 3.6vw, 1.05rem); font-weight: 800; line-height: 1.3 }
#thinkSay .speech-text::after { content: ""; display: inline-block; width: 0; overflow: hidden; vertical-align: bottom; animation: dots 1.2s steps(4) infinite }
#speech:not([hidden]) ~ #thinkSay, .droot:has(.overlay:not([hidden])) #thinkSay { display: none }
#side1 .think, #cpuThink { display: none !important }
#speech { position: fixed; left: 50%; top: 42%; transform: translate(-50%, -50%); z-index: 45; pointer-events: none; text-align: center; width: min(92vw, 620px);
  animation: speechIn 2.8s ease forwards }
/* 演出の間のセリフは、上の端に小さく出す（召喚・発動の場面に重ねない） */
.droot.fx-busy #speech { top: var(--sp-top, calc(max(8px, env(safe-area-inset-top)) + 130px)); transform: translate(-50%, 0); animation: none }
.droot.fx-busy #speech .speech-text { font-size: clamp(.95rem, 4vw, 1.3rem) }
.droot.fx-busy #speech .speech-text { display: inline-block; padding: 6px 12px; border-radius: 12px; background: rgba(20,12,8,.84) } /* 明るい背景でも読めるように */
/* 文章は言葉の途中で折り返さない（web/phrase.js が区切りを入れる） */
ja-ph { word-break: keep-all; overflow-wrap: break-word }
.droot { text-wrap: pretty }
/* 準備画面・メニュー・一覧・振り返りの窓が開いている間は、セリフを窓の上に重ねない */
.droot:has(.overlay:not([hidden])) #speech { display: none }
/* PCだけの説明（キーボードの操作など）は、指で操作する端末では出さない */
@media (hover: none) { .pc-only { display: none } }
/* 演出の間は、透明な幕で画面全体をおおって、どこを押しても何も起きないようにする */
/* スマホを横にした時：召喚・攻撃・カードの演出の間だけ、盤面にかぶる手札を下へしまう（盤面は動かさない） */

/* スマホを横にした時（指で触る画面で、横向き・高さ500以下）：盤面と下の欄が収まらず重なるので、卓の上に「縦にしてください」を全面に出す（先輩の決定C 11-26）。
   見た目だけ。対戦・タイマー・オンラインの接続はそのまま動き続け、縦に戻せば続きから遊べる。PC・タブレット・縦は変えない */
@media (orientation: landscape) and (max-height: 500px) and (pointer: coarse) {
  .droot::after { content: "\\A スマホを縦にしてください\\A\\A 縦に戻すと、そのまま続きから遊べます"; white-space: pre-wrap; position: fixed; inset: 0; z-index: 2147483000;
    display: flex; align-items: center; justify-content: center; text-align: center; padding: 16px max(16px, env(safe-area-inset-right, 0px)) 16px max(16px, env(safe-area-inset-left, 0px));
    background: var(--bg); color: var(--ink); font-family: var(--body); font-size: 17px; font-weight: 700; line-height: 1.6; pointer-events: auto; touch-action: none }
}
/* 辞書（公式Q&A）の窓：スマホでも長い答えを折り返して読める。外側を押す・閉じる・Escで閉じる */
.rul-box { max-width: 560px }
/* 長い答えを読み進めても「閉じる」が見えるように、見出しは窓の上に固定する */
.rul-box .box-head { position: sticky; top: -16px; z-index: 1; background: var(--panel); margin: -16px -16px 0; padding: 12px 16px 8px; border-bottom: 1px solid var(--line) }
.rul-box h3 small { font-size: 12px; color: var(--sub); font-weight: 500; margin-left: 4px }
.rul-list { display: grid; gap: 8px; margin-top: 6px }
.rul-it { border: 1px solid var(--line); border-radius: 10px; background: var(--panel-2); padding: 0 }
.rul-it summary { cursor: pointer; list-style: none; padding: 10px 12px; display: grid; gap: 2px; font-weight: 700; font-size: 14px; line-height: 1.5 }
.rul-it summary::-webkit-details-marker { display: none }
.rul-it summary::before { content: "▶ "; font-size: 10px; color: var(--sub) }
.rul-it[open] summary::before { content: "▼ " }
.rul-id { font-weight: 500; font-size: 11px; color: var(--sub) }
.rul-q, .rul-a { margin: 0 12px 10px; font-size: 13px; line-height: 1.7; white-space: pre-wrap; overflow-wrap: anywhere }
.rul-a { background: var(--panel); border-radius: 8px; padding: 8px 10px; margin-top: 0 }
.rul-btn { margin: 2px 0 6px }
/* 記録の中のカード名（公式Q&Aがあるもの）：押せることが分かる下線 */
.rul-name { font: inherit; color: inherit; background: none; border: none; padding: 0; cursor: pointer; text-decoration: underline dotted; text-underline-offset: 3px }
/* 操作ガイド：真ん中の小さいカード。左右に払ってめくる */
.gd-box { max-width: 380px; text-align: center; touch-action: pan-y }
.gd-icon { font-size: 44px; line-height: 1; margin: 6px 0 4px }
.gd-title { font-family: var(--display); font-size: 20px; margin: 4px 0 8px }
.gd-line { margin: 0 0 6px; font-size: 14px; line-height: 1.65; text-align: left }
.gd-dots { display: flex; justify-content: center; gap: 6px; margin: 10px 0 }
.gd-dots i { width: 7px; height: 7px; border-radius: 50%; background: var(--line) }
.gd-dots i.on { background: var(--accent); outline: 1px solid var(--edge) }
.gd-btns { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap }
.gd-btns .btn { min-height: 44px }
/* オンライン対戦（人どうし）の準備の窓・上の知らせの帯。オンラインの間は、ひとつ戻す・CPUの設定・対戦相手の切りかえを出さない */
.net-box { max-width: 420px }
.net-row { display: grid; gap: 4px; font-size: 13px; margin: 6px 0 }
.net-row select { font: inherit; padding: 8px; border-radius: 8px; border: 1px solid var(--line); background: var(--panel); color: var(--ink) }
.net-key { display: grid; gap: 2px; text-align: center; background: var(--panel-2); border: 1px solid var(--line); border-radius: 12px; padding: 10px; margin: 8px 0 }
.net-key b { font-family: var(--num); font-size: 34px; letter-spacing: .2em }
.net-key small { font-size: 12px; color: var(--sub) }
.net-q { font-size: 13px; margin: 10px 0 6px; font-weight: 700 }
.net-modes { display: grid; grid-template-columns: 1fr 1fr; gap: 8px }
.net-modes .btn { display: grid; gap: 2px; min-height: 52px } .net-modes small { font-size: 11px; font-weight: 500 }
.net-wide { width: 100%; min-height: 48px; margin-top: 8px }
.net-join { display: grid; grid-template-columns: 1fr auto; gap: 8px }
#netDlg .net-box .net-joinbox { position: sticky; bottom: -16px; z-index: 1; margin: 0 -16px -16px; padding: 1px 16px 16px; background: var(--panel) } /* 低い画面（664）で待っている人が並ぶと、「つなぐ」が窓の下で切れた。キーの欄とつなぐは窓の下にいつも見せる（残り表65番） */
.net-join input { font-family: var(--num); font-size: 22px; letter-spacing: .2em; text-align: center; padding: 8px; border-radius: 10px; border: 1px solid var(--line); background: var(--panel); color: var(--ink); min-width: 0 }
.net-st { font-weight: 700; text-align: center; margin: 12px 0 }
.net-err { color: var(--bad); font-size: 13px; font-weight: 700 }
.net-lobby { display: grid; gap: 6px }
.net-lb { display: flex; align-items: center; gap: 8px; font: inherit; text-align: left; border: 2px solid var(--edge); border-radius: 8px; background: var(--panel-2); color: var(--ink); padding: 8px 10px; cursor: pointer; min-height: 48px }
.net-lb b { font-size: 15px } .net-lb span { font-size: 12px; color: var(--sub); flex: 1 }
.net-lb i { font-style: normal; font-weight: 900; color: #fff; background: var(--opp); border: 2px solid var(--edge); border-radius: 4px; padding: 3px 8px; font-size: 12px; white-space: nowrap }
.net-none { font-size: 12px; color: var(--sub); margin: 0 }
.net-hint { display: block; font-size: 12px; font-weight: 700; color: var(--sub); margin: 4px 0 0; text-align: center }
.net-note { position: fixed; left: 50%; top: calc(env(safe-area-inset-top, 0px) + 56px); transform: translateX(-50%); z-index: 40; width: min(92vw, 520px); display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: center; justify-content: center; background: var(--panel); color: var(--ink); border: 2px solid var(--edge); border-radius: 12px; padding: 10px 12px; box-shadow: var(--shadow); font-size: 13px; text-align: center }
.net-note[hidden] { display: none }
/* 先攻・後攻を決める人のルーレット（No.16） */
.net-roul { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 6px 0 10px }
.net-roul .nr { display: grid; place-items: center; min-height: 56px; border-radius: 14px; border: 2px solid var(--line); background: var(--panel-2); font-family: var(--display); font-weight: 700; font-size: 18px; color: var(--sub); transition: background .08s, color .08s, transform .08s }
.net-roul .nr.on { border-color: var(--edge); background: var(--accent); color: var(--accent-ink, var(--ink)); transform: scale(1.04) }
.net-roul.done .nr.on { box-shadow: 0 0 0 3px var(--accent), 3px 3px 0 var(--edge) }
.net-note .btn { min-height: 40px } /* 終わりの帯・つながりの帯のボタン：スマホで押しやすく */
.droot.net-on #undo, .droot.net-on #undoMini, .droot.net-on label[for="cpuSpeed"], .droot.net-on label[for="mode"], .droot.net-on label[for="deck0"], .droot.net-on label[for="deck1"], .droot.net-on label[for="first"], .droot.net-on #newDuel { display: none !important }
.su-net { margin-bottom: 10px; border-style: dashed }
.droot.fx-busy::after { content: ""; position: fixed; inset: 0; z-index: 90; touch-action: none; cursor: default }
/* 残り表101（12-24 先輩「そもそも引っ張れないように」）：演出の間は手札を引っ張れない（上の幕が押しを受ける）。今は動かせないと分かるように、手札を少しだけ暗くする。演出が終われば幕と一緒にすぐ戻る（待ちは足さない）。答えを求めている間（ov-asking）は暗くしない */
.droot #hand0 > [data-uid], .droot #tray + canvas.hand3d { transition: filter .12s ease-out }
.droot.fx-busy:not(.ov-asking) :is(#hand0 > [data-uid], #tray + canvas.hand3d) { filter: brightness(.72) saturate(.85) }
/* 先輩 12-24 12:07「チェーン選択の際に手札のカードは触れないようにして」：チェーンの問い（ov-asking）の間は、手札の札を持ち上げる・引っ張るの両方をできなくし、101と同じく少し暗くする（手札の開け閉めは今までどおり） */
.droot.ov-asking #hand0 > [data-uid] { pointer-events: none }
.droot.ov-asking :is(#hand0 > [data-uid], #tray + canvas.hand3d) { filter: brightness(.72) saturate(.85) }
/* 準備画面の間は、後ろの盤面と手札（前の対戦のカード）をぼかして、読めないようにする */
.droot:has(#setup:not([hidden])) :is(#board, #hand0, #hand1, .tray) { filter: blur(6px); transition: filter .2s }
/* 先輩 12-16（点検4）：オンライン対戦の準備を開いている間は、後ろに別の対戦（保存中のCPU対戦）の盤面を見せない */
.droot:has(#netDlg:not([hidden])) :is(header.top, .table, .tray, .dock, canvas) { visibility: hidden }
#speech .speech-who { display: inline-block; font-size: .8rem; font-weight: 700; letter-spacing: .08em; color: var(--accent-ink); background: var(--accent); border: 2px solid var(--edge); border-radius: 999px; padding: 2px 12px; margin-bottom: 8px }
#speech .speech-text { font-family: var(--display); font-weight: 900; font-size: clamp(1.5rem, 6.5vw, 2.6rem); line-height: 1.25; color: #fff; text-wrap: balance;
  text-shadow: 0 0 2px var(--edge), 0 3px 0 var(--edge), 0 0 18px color-mix(in srgb, var(--opp) 70%, transparent), 0 0 36px color-mix(in srgb, var(--accent) 50%, transparent) }
#speech[data-side="me"] .speech-text { text-shadow: 0 0 2px var(--edge), 0 3px 0 var(--edge), 0 0 18px color-mix(in srgb, var(--me) 70%, transparent), 0 0 36px color-mix(in srgb, var(--accent) 50%, transparent) }
@keyframes speechIn { 0% { opacity: 0; transform: translate(-50%, -40%) scale(.85) } 10% { opacity: 1; transform: translate(-50%, -50%) scale(1.04) } 16% { transform: translate(-50%, -50%) scale(1) } 82% { opacity: 1 } 100% { opacity: 0; transform: translate(-50%, -56%) } }
@media (prefers-reduced-motion: reduce) { #speech { animation: none } .pstrip .think { animation: none } }
/* 勝率の振り返り */
#reviewBox { max-width: 640px }
.wr-chart { width: 100%; height: auto; display: block; margin: 8px 0 4px }
.wr-chart .grid { stroke: var(--line); stroke-width: 1 }
.wr-chart .half { stroke: var(--sub); stroke-dasharray: 4 4; stroke-width: 1 }
.wr-chart .ln { fill: none; stroke: var(--opp); stroke-width: 2.5; stroke-linejoin: round; stroke-linecap: round }
.wr-chart .area { fill: color-mix(in srgb, var(--opp) 14%, transparent) }
.wr-chart .rom { fill: var(--accent); stroke: var(--edge); stroke-width: 1.5 }
.wr-chart text { fill: var(--sub); font-size: 11px; font-family: var(--body) }
.wr-list { margin: 6px 0 0; padding-left: 1.2em; color: var(--ink); font-size: .9rem; line-height: 1.6 }
.wr-list b { color: var(--opp) }
.wr-note { color: var(--sub); font-size: .82rem; margin: 4px 0 0 }


/* ---------- スマホ・タブレット（縦） ---------- */
@media (max-width: 860px) {
  .app { grid-template-columns: minmax(0, 1fr) }
  .sidecol { position: static; display: contents }
  .top { padding-block: 8px 6px; gap: 6px 10px }
  .top h1 { font-size: 15px }
  .turn { order: 3; width: 100%; justify-content: space-between }
  #phases li button, #phases li span { min-width: 0; padding: 4px 7px }
  .pstrip { padding: 5px 10px }
  .pstrip .lp { font-size: 22px }
  .hand { --cw: 70px }
  .hand .card { font-size: 8.5px }
  .hand.opp { --cw: 34px }
  #board { padding: 5px; gap: 4px; border-radius: 12px; max-width: none }
  #board .row { gap: 4px }
  .zone .zl { font-size: 8px }
  .card { font-size: clamp(6px, 2vw, 9px) }
  .droot { padding-bottom: 0 }
  /* ドックは画面の一番下に固定し、その分だけ下に余白をとる */
  .table { padding-bottom: calc(var(--dock-h) + 12px) }
  /* 自分のLPは盤面のすぐ下に出す（手札の下だとドックに隠れやすい） */
  #side1 { order: 1 } #hand1 { order: 2 } #board { order: 3 } #result { order: 4 } #chain { order: 5 } #side0 { order: 6 } #hand0 { order: 7 } .dock { order: 8 }
  #hand0 { position: relative; z-index: 6; margin-top: 2px }
  .hand.me { margin-bottom: 0 }
  /* 見出しは1行に：タイトルは隠し、ボタンを小さく */
  .top h1 { display: none }
  .topbtns { margin-left: auto; gap: 4px }
  .topbtns .btn { padding: 2px 8px; min-height: 32px; font-size: 13px }
  .turn { order: 0; width: auto; flex: 1 1 auto; gap: 6px; justify-content: flex-start }
  #turnInfo { font-size: 12px; white-space: nowrap }
  #phases li button, #phases li span { padding: 3px 5px; font-size: 11px }
  /* ドックを低く：説明は2行まで、進むボタンの小さい文字は1行 */
  .dock { padding-top: 8px; padding-bottom: calc(8px + env(safe-area-inset-bottom, 0px)); row-gap: 6px }
  #actor { font-size: 15px; line-height: 1.35 }
  #actorHint { font-size: 11px; line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden }
  #goBtn { min-height: 46px; font-size: 15px }
  #goBtn small { font-size: 10px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100% }
  .dock { position: fixed; left: 0; right: 0; bottom: 0; margin: 0;
    padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); grid-template-columns: minmax(0, 1fr) auto; border-inline: none; border-bottom: none }
  #phaseBtns { justify-content: stretch }
  #phaseBtns .btn { flex: 1 }
  #goBtn { width: 42% }
  #logBtn { display: inline-flex }
  .dock-extra { grid-column: 2; grid-row: 1 }
  .pstrip { flex-wrap: wrap; row-gap: 2px }
  .pstrip .meta { font-size: 11px }
  /* 狭いので、空いているモンスター・魔法＆罠ゾーンの文字は出さない（並びで分かる） */
  .zone.mz .zl, .zone.st .zl, .zone.fz .zl { display: none }
  /* カード詳細・選択とログは下から出るシート */
  .sheet { position: fixed; left: 0; right: 0; bottom: 0; z-index: 26; max-height: 78vh; overflow: auto; border-radius: 18px 18px 0 0; border-bottom: none; box-shadow: var(--shadow);
    padding: 10px max(16px, env(safe-area-inset-right, 0px)) calc(16px + env(safe-area-inset-bottom, 0px)) max(16px, env(safe-area-inset-left, 0px));
    transform: translateY(105%); transition: transform .22s ease-out; visibility: hidden }
  .sheet.open { transform: none; visibility: visible }
  .sheet-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px }
  .sheet-head::before { content: ""; width: 40px; height: 4px; border-radius: 4px; background: var(--line); position: absolute; left: 50%; top: 6px; transform: translateX(-50%) }
  #scrim { position: fixed; inset: 0; background: rgba(0,0,0,.35); z-index: 19 }
  #log { max-height: 60vh }
  .optlist { grid-template-columns: repeat(2, minmax(0, 1fr)) }
  .menu-grid { grid-template-columns: minmax(0, 1fr) }
  /* ルールページの中では、閉じるボタンの文字を短くする */
  #closeDuel .long { display: none }
}
@media (min-width: 861px) { #scrim { display: none } }
/* 手札のトレイ：パソコンでは何もしない（手札はいつもの場所） */
.tray { display: contents }
.tray-handle { display: none }
/* シャカパチ：罠カードが手札に来たら、手札のカードが小刻みに跳ねる */
@keyframes pachi { 0%, 100% { translate: 0 0 } 20% { translate: 0 -7px } 40% { translate: 0 1px } 60% { translate: 0 -5px } 80% { translate: 0 0 } }
.hand.me.pachi .card { animation: pachi .16s ease-in-out 4 }
.hand.me.pachi .card:nth-child(2n) { animation-delay: .05s }
.hand.me.pachi .card:nth-child(3n) { animation-delay: .09s }
.hand.me .card.newtrap { box-shadow: 0 0 0 2px var(--trap, #c2558f), 0 0 14px var(--trap, #c2558f) }
@media (prefers-reduced-motion: reduce) { .hand.me.pachi .card { animation: none } }
@media (max-width: 860px) {
  /* LPは上に2つ並べる（左が相手、右が自分） */
  .table { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); column-gap: 6px; row-gap: 6px; align-content: start; padding-bottom: calc(var(--bottom-h, 210px) + 10px) }
  .table > * { grid-column: 1 / -1 }
  #side1 { grid-column: 1; order: 1 } #side0 { grid-column: 2; order: 1 }
  .pstrip { padding: 4px 8px; gap: 0 6px; border-left-width: 6px; align-content: center; min-width: 0 }
  .pstrip .who { font-size: 12px; gap: 4px }
  .pstrip .who::before { width: 9px; height: 9px }
  .pstrip .lp { font-size: 20px; min-width: 0 }
  .pstrip .lp::before { font-size: 9px; margin-right: 2px }
  .pstrip .tag { font-size: 11px; padding: 0 5px }
  .pstrip .meta { width: 100%; margin-left: 0; text-align: left; font-size: 12px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis }
  /* No.11（ボスの注文）：上の2つの欄は、中身が変わっても高さを変えない（「ターン中」「考え中…」が出たり消えたりして欄が伸び縮みし、盤面と手札が押されて動いていた）。
     3段（名前とLP／ターン中と考え中／手札・デッキ）の決まった形にして、出ていない時も場所を空けておく */
  .pstrip { display: grid; grid-template-columns: auto minmax(0, 1fr); grid-template-rows: auto 17px auto; grid-template-areas: 'who lp' 'tag think' 'meta meta'; align-items: center; align-content: center; row-gap: 1px }
  .pstrip .who { grid-area: who } .pstrip .lp { grid-area: lp; justify-self: start } .pstrip .meta { grid-area: meta }
  .pstrip .tag { grid-area: tag; justify-self: start; line-height: 15px } .pstrip .tag[hidden] { display: inline-block; visibility: hidden }
  .pstrip .think { grid-area: think; justify-self: end; min-width: 0; max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; line-height: 14px; padding-bottom: 3px; font-size: .66rem; letter-spacing: 0 }
  /* 手札のトレイ：画面の下に固定。上下のスワイプ（または取っ手）で開け閉め */
  .tray { display: block; position: fixed; left: 0; right: 0; bottom: 0; z-index: 9; background: var(--panel); border: 2px solid var(--edge); border-bottom: none; border-radius: 18px 18px 0 0;
    box-shadow: 0 -4px 14px rgba(0, 0, 0, .18); padding: 0 max(6px, env(safe-area-inset-right, 0px)) calc(4px + env(safe-area-inset-bottom, 0px)) max(6px, env(safe-area-inset-left, 0px));
    transition: transform .28s cubic-bezier(.2, .8, .2, 1); touch-action: pan-x }
  .tray-handle { display: flex; width: 100%; align-items: center; justify-content: center; gap: 8px; height: 28px; padding: 0; background: none; border: 0; color: var(--sub); font: inherit; font-size: 11px; font-weight: 700; cursor: pointer }
  .tray-handle .grip { width: 38px; height: 5px; border-radius: 5px; background: var(--line) }
  .tray-handle:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; border-radius: 12px }
  #hand0 { --cw: 104px; position: relative; z-index: auto; margin: 0; height: calc(var(--ch) * .9 + 22px) }
  #hand0 .card { font-size: 10px }
  /* 閉じた時：取っ手と手札の上の端だけ見せ、その下にドック（エンドなどのボタン） */
  .droot.tray-closed .tray { transform: translateY(calc(100% - 46px - var(--dock-h))); z-index: 6 }
  .dock { z-index: 8; transition: transform .28s cubic-bezier(.2, .8, .2, 1) }
  .droot:not(.tray-closed) .dock { transform: translateY(110%); pointer-events: none }
  #toast { bottom: calc(var(--bottom-h, 210px) + 12px) }
}
@media (max-width: 380px) { #hand0 { --cw: 94px } }
/* サーチ：選べるカードを並べる下の列（手札のあたり） */
.fan-pick { display: flex; gap: 8px; justify-content: flex-start; overflow-x: auto; max-width: 100%; padding: 14px 12px 6px; flex: none; scroll-snap-type: x proximity }
.fan-pick > .card:first-child { margin-left: auto }
.fan-pick > .card:last-child { margin-right: auto }
.fan-pick .card { position: relative; flex: 0 0 auto; width: 84px; font-size: 10.5px; cursor: pointer; scroll-snap-align: center; box-shadow: 0 0 0 2px #fff, 0 8px 18px rgba(0, 0, 0, .5); transition: transform .18s ease-out, box-shadow .18s }
.fan-pick .card.peek, .fan-area .card.peek { transform: translateY(-12px) scale(1.08); box-shadow: 0 0 0 3px var(--accent), 0 0 18px 4px color-mix(in srgb, var(--accent) 70%, transparent); z-index: 80 !important }
.fan-pick .card.picked { transform: translateY(-16px) scale(1.12); box-shadow: 0 0 0 3px var(--accent), 0 0 22px 6px color-mix(in srgb, var(--accent) 70%, transparent) }
/* ?hand=new：PCで、自分の手札の下半分が下のボタンの欄に隠れない・「発動したカード」の欄が盤の後ろに隠れない */
@media (min-width: 861px) { .droot.hn-on #board { max-width: max(300px, calc((100vh - 395px) / 1.14)) } }
@media (min-width: 861px) { .droot.hn-on .dock { padding-top: 6px; padding-bottom: 6px; row-gap: 4px } .droot.hn-on #goBtn { min-height: 44px } .droot.hn-on .dock-extra .btn { min-height: 34px } }
@media (min-width: 861px) { .droot.hn-on #hand0 { grid-column: 1 / -1; margin: -74px 0 0 } }   /* PC：手札が左の1列だけに入り、BACKに重なって左が切れていた（12-23 遊ぶ係）。卓の幅の真ん中に、下のボタンの上へ */
/* 残り表42番（12-23 ルール・CPU）PC：卓が左に寄り、右の欄との間が大きく空いていた。卓（と手札・下のボタン）を画面の真ん中に寄せる。右の欄はそのまま右。卓の点の面（3D）は卓の約1.95倍の幅に広がるので、それが右の欄にかからない所まで寄せる */
@media (min-width: 1200px) { .droot.hn-on .app { max-width: 1880px } .droot.hn-on .table { margin-left: clamp(0px, calc(100% + 8px - 1.95 * max(300px, calc((100vh - 395px) / 1.14))), 378px) } }
/* 残り表42番 PC：縦が1100px以下の画面で、手札が自分の魔法・罠の段を覆っていた（卓と下のボタンの間に、手札の高さが入りきらない）。縦900px以下は手札を少し小さくし（札の幅84→70px、780px以下は66px）、卓の下・ボタンの上に並べる。広い画面・スマホは変えない */
@media (min-width: 861px) and (max-height: 900px) { .droot.hn-on .tray #hand0 { --cw: 70px; margin-top: -14px } }
@media (min-width: 861px) and (max-height: 780px) { .droot.hn-on .tray #hand0 { --cw: 66px; margin-top: -8px } }
@media (min-width: 861px) and (min-height: 901px) and (max-height: 1100px) { .droot.hn-on .tray #hand0 { margin-top: calc(138px - 20vh) } }
/* 残り表42番 PC：サイトの中の卓では、下のボタン（BACK・NEXT・END）が下の欄の左の列だけに入り、卓より左にずれていた（右の列は「ルールブックに戻る」）。下の欄の幅いっぱいにして、卓の真ん中にそろえる */
@media (min-width: 861px) { .droot.hn-on.btn-oval .dock #ovBar { grid-column: 1 / -1 } }
/* 残り表34番（12-23 ルール・CPU）PC：場の魔法・罠の「通常魔法」などの種類の字が、欄の幅で切れていた。字の間を詰め、切らずに見せる（スマホは変えない） */
@media (min-width: 861px) { .droot .zone .card .tb .kd { overflow: visible; letter-spacing: -.08em } }
.droot.hn-on #chain { position: relative; z-index: 9 }
/* ?hand=new：チェーンの確認は、細い帯だけ（窓で盤を隠さない）。押すのは下のボタン */
.droot #askDlg.hnb:not([hidden]) { display: block; inset: auto; left: 8px; right: 8px; top: 112px; padding: 0; background: none; pointer-events: none; z-index: 31 }
.droot #askDlg.hnb .ask-box { width: auto; max-height: none; padding: 8px 12px; gap: 2px; pointer-events: auto; cursor: pointer; border: 2px solid var(--accent); box-shadow: 3px 3px 0 var(--edge) }
.hnb-h { display: flex; align-items: center; gap: 8px } .hnb-h b { flex: 1; min-width: 0; font-size: 14px; font-weight: 800 }
.hnb-ch { background: var(--accent); color: #fff; font-weight: 800; font-size: 12px; border-radius: 999px; padding: 1px 8px; flex: none }
.hnb-more { flex: none; font-size: 12px; font-weight: 800; color: var(--accent); white-space: nowrap }
.hnb-tx { font-size: 13px; font-weight: 600; line-height: 1.45; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; margin-top: 2px }
.droot #askDlg.hnb.open .hnb-tx { -webkit-line-clamp: unset; max-height: 40vh; overflow: auto }
@media (min-width: 861px) { .droot.hn-on #chain:not([hidden]) { position: fixed; right: 20px; top: 215px; width: 360px; margin: 0; z-index: 8 } .droot.hn-on:has(#chain:not([hidden])) #logSheet { margin-top: 125px } .droot.hn-on:has(#chain:not([hidden])):not(:has(#askDlg.hnb:not([hidden]))) #chain { top: 272px } .droot.hn-on:has(#chain:not([hidden])):not(:has(#askDlg.hnb:not([hidden]))) #logSheet { margin-top: 165px } .droot #askDlg.hnb:not([hidden]) { left: auto; right: 20px; top: 127px; width: 360px } .droot.hn-on:has(#askDlg.hnb:not([hidden])) #detailSheet { visibility: hidden } }
/* ?hand=new：ドローで手札の段が1段上がる／相手のドローは相手の扇が盤のほうへせり上がる */
.droot.hn-on #hand0, .droot.hn-on #hand1 { transition: translate .38s cubic-bezier(.2,.9,.25,1) }
.droot.hn-on #hand0.hn-rise { translate: 0 -96px; position: relative; z-index: 12 }
.droot.hn-on #hand1.hn-orise { translate: 0 74px; position: relative; z-index: 12 }
.droot.hn-on #hand0.hn-rise .card { transition: transform .42s cubic-bezier(.2,.9,.25,1) !important }
.droot.hn-on #hand0 .card.hn-new { transform: translate(var(--tx, 0px), calc(var(--ty, 0px) - 64px)) rotate(0deg) scale(1.22) !important; z-index: 40 }
.droot.hn-on #hand0.hn-close .card, .droot.hn-on #hand0.hn-close .card.hn-new { transform: translate(0px, 0px) rotate(0deg) scale(.94) !important }
.droot.hn-on .hn-new { box-shadow: 0 0 0 3px #ffe08a, 0 0 22px 8px rgba(255,224,138,.9) !important }
/* ?hand=new：相手の手札は卓の奥の端に立てた扇（平らな扇は隠す） */
.droot.hn-on #board { transform-style: preserve-3d; overflow: visible }
.droot.hn-on #hand1 .card { display: none !important } .droot.hn-on #hand1 + canvas.hand3d { display: none !important } /* 立体の面（table3d・hand3d）が、隠した相手の手札を札の四角から描いて、茶色い切れはしが出るのを防ぐ */
.hn-ofan { position: absolute; left: 50%; top: -1%; width: 0; height: 0; transform-style: preserve-3d; pointer-events: none; z-index: 30; transition: top .45s cubic-bezier(.2,.9,.25,1) }
.droot.hv-look .hn-ofan { top: calc(-16% + 52px) !important }   /* 卓を見る形（ほぼ真上）：卓が枠いっぱいに広がり、上に空きがないので、扇はマットの奥の空いた帯に置く */
@media (max-width: 860px) { .droot.hv-look .hn-ofan { top: -11% !important; scale: .55 } }   /* 狭い画面：卓が拡大されるので、扇だけ縮めて、ヘッダーの線で切れないようにする */
.hn-oc { background: var(--back-img) center / 100% 100% no-repeat, #5e3517; border: 1.5px solid #24150b; border-radius: 5px; display: block; box-sizing: border-box } /* 「.card」にしない：立体の卓（table3d）が盤の中の .card を全部、自分の厚みと影つきで描き直してしまい、扇の下に茶色い切れはしが出るため */
.hn-oc { position: absolute !important; transform-origin: 50% 100%; box-shadow: 0 0 0 1px rgba(255,235,200,.35); margin: 0 !important; bottom: auto !important }
/* ?hand=new：下のボタンは、窓枠なしで、マットと同じ世界に浮くホログラム（先輩 12-18。LP・タイマーの帯と同じ系統）。手札あり＝NEXT・END（チェーンできる時だけ CHAIN のスライドスイッチ）／下に払う＝記号と英語のボタンだけ */
#hnBar { display: none }
.droot.hn-holo #hnBar { display: block; background: none; border: 0; box-shadow: none; padding: 0; font-family: "Zen Kaku Gothic New", "Hiragino Sans", sans-serif }
.droot.hn-holo #hnBar [hidden] { display: none !important }
.droot.hn-holo #hnBar .hb-main, .droot.hn-holo #hnBar .hb-sys { display: flex; gap: 8px; margin-top: 8px } .droot.hn-holo #hnBar .hb-sys { flex-wrap: wrap }
.hb { position: relative; flex: 1 1 0; min-width: 0; min-height: 48px; padding: 4px 10px; border-radius: 12px; border: 1.5px solid rgba(170,230,255,.92); color: #fff; cursor: pointer; overflow: hidden;
  background: linear-gradient(rgba(26,62,116,.86), rgba(10,30,70,.8)); box-shadow: 0 0 9px rgba(90,200,255,.65), inset 0 0 9px rgba(120,210,255,.35);
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; line-height: 1.1; text-shadow: 0 0 3px rgba(0,10,30,.95), 0 0 7px rgba(110,215,255,.95) }
.hb::after, .hb-sw::before { content: ""; position: absolute; inset: 0; background: linear-gradient(100deg, transparent 38%, rgba(190,240,255,.38) 50%, transparent 62%) -140% 0 / 220% 100% no-repeat, repeating-linear-gradient(0deg, rgba(255,255,255,.10) 0 1px, transparent 1px 3px); pointer-events: none; animation: holoSweep 3.6s linear infinite }
@keyframes holoSweep { 0% { background-position: -140% 0, 0 0 } 55%, 100% { background-position: 140% 0, 0 3px } }
.hb, .hb-sw { animation: holoFlick 5s ease-in-out infinite } @keyframes holoFlick { 0%, 100% { filter: none } 46% { filter: none } 48% { filter: brightness(1.18) } 50% { filter: brightness(.94) } 52% { filter: none } }
@media (prefers-reduced-motion: reduce) { .hb, .hb-sw, .hb::after, .hb-sw::before { animation: none } }
.hb b { font-family: Oswald, "Zen Kaku Gothic New", sans-serif; font-weight: 700; font-size: 17px; letter-spacing: .1em }
.hb small, .hb i { font-style: normal; font-weight: 700; font-size: 11px; letter-spacing: .04em; opacity: .95 }
.hb:disabled { opacity: .45; cursor: default }
.hb:not(:disabled):active { transform: translateY(1px); box-shadow: 0 0 14px rgba(120,220,255,.95), inset 0 0 12px rgba(150,225,255,.55) }
.hb[aria-pressed="true"][data-hn="stop"] { border-color: rgba(255,214,120,.95); box-shadow: 0 0 10px rgba(255,190,70,.8), inset 0 0 9px rgba(255,200,110,.4) }
#hnBar .hb-sys .hb { flex: 1 1 0; min-height: 46px }
#hnBar .hb[data-hn="stop"], #hnBar .hb[data-hn="undo"] { flex: 0 0 56px } #hnBar .hb[data-hn="stop"] b, #hnBar .hb[data-hn="undo"] b { font-size: 24px; letter-spacing: 0 }
.hb-go { border-color: rgba(255,205,150,.96); background: linear-gradient(rgba(150,66,14,.9), rgba(96,38,8,.84)); box-shadow: 0 0 10px rgba(255,150,60,.8), inset 0 0 9px rgba(255,170,90,.4); text-shadow: 0 0 3px rgba(30,8,0,.95), 0 0 7px rgba(255,170,90,.95) }
.hb-end { border-color: rgba(170,230,255,.95) }
.hb-end.armed, .hb.hb-bad.armed { border-color: #ffb4a8; background: linear-gradient(rgba(170,32,24,.92), rgba(110,18,12,.88)); box-shadow: 0 0 12px rgba(255,80,60,.9), inset 0 0 9px rgba(255,120,100,.5) }
.hb-bad { border-color: rgba(255,170,160,.95); box-shadow: 0 0 9px rgba(255,90,70,.6), inset 0 0 9px rgba(255,120,100,.3) } .hb-bad b { font-size: 14px }
/* CHAIN のスライドスイッチ：つまみを左へ＝チェーンする、右へ＝しない。左右の印を押すだけでも選べる */
.hb-sw { position: relative; display: flex; align-items: stretch; justify-content: space-between; height: 56px; border-radius: 999px; border: 1.5px solid rgba(170,230,255,.92); overflow: hidden; touch-action: none;
  background: linear-gradient(rgba(26,62,116,.86), rgba(10,30,70,.8)); box-shadow: 0 0 9px rgba(90,200,255,.65), inset 0 0 9px rgba(120,210,255,.35) }
.hb-sw::after { content: ""; position: absolute; inset: 0; background: repeating-linear-gradient(0deg, rgba(255,255,255,.09) 0 1px, transparent 1px 3px); pointer-events: none }
.hb-sl, .hb-sr { flex: 1 1 0; min-width: 0; border: 0; background: none; color: #fff; font: 700 15px Oswald, "Zen Kaku Gothic New", sans-serif; letter-spacing: .1em; cursor: pointer; padding: 0 14px; text-shadow: 0 0 7px rgba(110,215,255,.95) }
.hb-sl { text-align: left; color: #ffd9b0; text-shadow: 0 0 7px rgba(255,170,90,.95) } .hb-sr { text-align: right }
.hb-knob { position: absolute; left: 50%; top: 4px; width: 78px; height: 44px; margin-left: -39px; border-radius: 999px; border: 1.5px solid rgba(255,205,150,.96); cursor: grab; z-index: 2; color: #fff;
  background: linear-gradient(rgba(176,80,20,.95), rgba(110,46,10,.9)); box-shadow: 0 0 12px rgba(255,150,60,.9), inset 0 0 9px rgba(255,170,90,.5);
  transform: translateX(var(--kx, 0px)); transition: transform .18s cubic-bezier(.2,.9,.25,1); font: 700 13px Oswald, sans-serif; letter-spacing: .05em; touch-action: none }
.hb-knob.drag { transition: none; cursor: grabbing } .hb-knob.to-l { box-shadow: 0 0 16px rgba(255,150,60,1), inset 0 0 12px rgba(255,190,110,.7) } .hb-knob.to-r { border-color: rgba(170,230,255,.95); background: linear-gradient(rgba(36,96,170,.95), rgba(14,44,100,.9)); box-shadow: 0 0 16px rgba(110,215,255,1) }
@media (max-width: 860px) {
  .droot.hn-holo #hnBar .hb-sys { display: grid; grid-template-columns: 56px 56px 1fr 1fr; gap: 8px } .droot.hn-holo #hnBar .hb-sys .hb { min-width: 0; padding: 4px 2px }
  .droot.hn-holo #hnBar .hb-sys .hb[data-hn="menu"], .droot.hn-holo #hnBar .hb-sys .hb[data-hn="surrender"] { grid-column: span 2 }
  .droot.hn-nar.hv-look .dock { visibility: hidden; pointer-events: none }
  .droot.hn-holo #hnBar { position: fixed; left: 0; right: 0; bottom: 0; z-index: 40; padding: 4px 10px calc(8px + env(safe-area-inset-bottom, 0px)); pointer-events: auto }
  .droot.hn-holo #hnBar .hb-main .hb { min-height: 54px }
  .droot.hn-nar .dock { bottom: var(--hn-b, 46px) }
  .droot.hn-nar .tray { bottom: var(--hn-b, 46px) }
  .droot.hn-nar .tray-handle { display: none }
  .droot.hn-nar .fan-layer:not(.cpu) { padding-bottom: calc(var(--hn-b, 46px) + 8px) }
  @media (max-height: 700px) { .droot.hn-nar .fan-layer:not(.cpu) { padding-bottom: calc(var(--hn-b, 46px) + 40px) } }   /* 残り表40番（12-23）：背の低いスマホで、選ぶ窓の「決定」と下の BACK・NEXT・END が近くて押し間違えそう。間を指1本分あける */
  .droot.hn-nar .hn-info p { max-height: 4.6em }
}
/* PC：窓枠の箱をやめ、元のボタンは隠して（動きは新しいボタンから元のボタンを押す）、ホログラムのボタンだけ出す */
@media (min-width: 861px) {
  .droot.hn-holo .dock { background: none !important; border: 0 !important; box-shadow: none !important }
  .droot.hn-holo .dock :is(#goBtn, #endBtn, #stopBtn, #logBtn, #undoMini, #menuBtn, #surrenderDock, #autoPassBtn) { display: none !important }
  .droot.hn-holo #hnBar .hb-main .hb { min-height: 54px }
  .droot.hn-holo #hnBar .hb-sys .hb { flex: 1 1 0 } .droot.hn-holo #hnBar .hb-sys { flex-wrap: nowrap }
  .droot.hn-holo #hnBar .hb-sw { max-width: 520px; margin: 0 auto }
}
.droot.hn-holo #hnBar .hb-chain { margin-bottom: 2px }
.droot.hn-holo .dock :is(#exitBtn, #phaseBtns .btn:not(.act-card)) { display: none !important }
@media (min-width: 861px) { .droot.hn-holo .dock-status { margin-left: 270px } .droot.hn-holo #hnBar { margin-top: 16px } }
/* 状態の文：マットの上でも読める、太い（700）ホログラムの文字（暗い下地と縁取り） */
.droot.hn-holo .dock-status #actor, .droot.hn-holo .dock-status #actorHint, .droot.hn-holo .dock-status #oppInfo { color: #fff !important; font-weight: 700 !important; text-shadow: 0 0 3px #04122c, 0 0 3px #04122c, 0 0 8px rgba(110,215,255,.95), 0 1px 2px #04122c !important }
.droot.hn-holo .dock-status { background: rgba(6,20,52,.72); border-radius: 10px; padding: 4px 10px; width: fit-content; max-width: calc(100% - 280px); box-shadow: 0 0 8px rgba(90,200,255,.45) }
.droot.hn-holo .dock-status:not(:has(:not(:empty))) { display: none }
@media (min-width: 861px) { .droot.hn-holo .dock-status { box-sizing: border-box; min-height: 30px } }
@media (max-width: 860px) { .droot.hn-holo .dock-status { box-sizing: border-box; min-height: 39px } .droot.hn-holo .dock-status:not(:has(:not(:empty))) { display: block; visibility: hidden } } /* 先輩 12-21：状態の文が1行になる（自分の番）と欄が19px低くなり、卓が3.5pxずれる。空でも同じ高さを取る（見えないだけ） */
/* ?btn=oval（デモ版）：細い楕円＋中央の正円。手札あり＝NEXT｜CHAIN｜END、下げた形＝四分割＋MENU。英語だけ（700）、手札にかぶらない細さ */
#ovBar { display: none }
.droot.btn-oval #hnBar { display: none !important }
.droot.btn-oval #ovBar { display: block; position: fixed; left: 0; right: 0; bottom: 0; z-index: 41; padding: 0 10px calc(8px + env(safe-area-inset-bottom, 0px)); pointer-events: none }
@media (min-width: 861px) { .droot.btn-oval .dock #ovBar { position: static; padding: 0; margin: 14px 0 26px } }
.ov { position: relative; width: min(92vw, 470px); margin: 0 auto; display: none; pointer-events: auto }
#ovBar[data-mode="n"] > .ov-n, #ovBar[data-mode="q"] > .ov-q { display: block }
#ovBar { --ovc: 62px }
.ov-pill { position: relative; height: 44px; border-radius: 999px; overflow: hidden; display: flex; align-items: stretch; border: 1.5px solid rgba(170,230,255,.95);
  background: linear-gradient(rgba(26,62,116,.62), rgba(10,30,70,.55)); box-shadow: 0 0 10px rgba(90,200,255,.7), inset 0 0 10px rgba(120,210,255,.35); backdrop-filter: blur(1px) }
.ov-pill .ov-tm { display: block; position: absolute; left: 0; bottom: 0; height: 5px; width: 100%; background: linear-gradient(90deg, #7ee7ff, #b8f3ff); border-radius: 0 3px 3px 0; box-shadow: 0 0 8px #7ee7ff; z-index: 4; pointer-events: none; animation: ovtimer 2.5s linear forwards; }
@media (prefers-reduced-motion: reduce) { .ov-pill .ov-tm { animation-duration: 2.5s } }
@keyframes ovtimer { from { width: 100%; } to { width: 0; } }
.ov-pill::after { content: ""; position: absolute; inset: 0; background: linear-gradient(100deg, transparent 38%, rgba(190,240,255,.34) 50%, transparent 62%) -140% 0 / 220% 100% no-repeat, repeating-linear-gradient(0deg, rgba(255,255,255,.09) 0 1px, transparent 1px 3px); pointer-events: none; animation: holoSweep 3.6s linear infinite }
.ov-pill button { flex: 1 1 0; border: 0; background: none; color: #fff; cursor: pointer; font-family: Oswald, "Zen Kaku Gothic New", sans-serif; text-shadow: 0 0 3px #04122c, 0 0 8px rgba(110,215,255,.95) }
.ov-pill b { font-weight: 700; font-size: 17px; letter-spacing: .12em }
.ov-pill .ov-l { padding-right: calc(var(--ovc) / 2 + 6px); color: #ffd9b0; text-shadow: 0 0 3px #2a0c00, 0 0 8px rgba(255,170,90,.95) } .ov-pill .ov-r { padding-left: calc(var(--ovc) / 2 + 6px) }
.ov-pill button:disabled { opacity: .4; cursor: default } .ov-pill .ov-r.armed { background: rgba(190,34,26,.7) }
.ov-yes, .ov-no { position: absolute; top: 0; bottom: 0; display: flex; align-items: center; z-index: 3; font-family: Oswald, sans-serif; background: rgba(6,20,52,.9) } .ov-yes { left: 0; right: 50%; padding-left: 22px; color: #ffd9b0 } .ov-no { left: 50%; right: 0; justify-content: flex-end; padding-right: 22px; color: #bfeaff }
.ov-yes b, .ov-no b { font-weight: 700; font-size: 18px; letter-spacing: .14em; text-shadow: 0 0 8px currentColor }
.ov-yes[hidden], .ov-no[hidden] { display: none } .ov-yn .ov-l, .ov-yn .ov-r { visibility: hidden }
.ov-c { position: absolute; left: 50%; top: 50%; width: var(--ovc); height: var(--ovc); margin: calc(var(--ovc) / -2) 0 0 calc(var(--ovc) / -2); border-radius: 50%; z-index: 4; cursor: pointer; color: #fff; display: grid; place-items: center; touch-action: none;
  border: 2px solid rgba(255,205,150,.98); background: radial-gradient(circle at 50% 35%, rgba(255,160,80,.9), rgba(120,48,10,.95)); box-shadow: 0 0 14px rgba(255,150,60,.95), inset 0 0 10px rgba(255,190,110,.6);
  transform: translateX(var(--kx, 0px)); transition: transform .18s cubic-bezier(.2,.9,.25,1); font-family: Oswald, sans-serif; text-shadow: 0 0 6px #2a0c00 }
.ov-c b { font-weight: 700; font-size: 12.5px; letter-spacing: .06em } .ov-c.drag { transition: none; cursor: grabbing }
.ov-c:disabled { opacity: .5; filter: saturate(.55); box-shadow: 0 0 6px rgba(255,150,60,.35) } .ov-c.ov-ready { animation: ovReady 1.1s ease-in-out infinite }
@keyframes ovReady { 0%, 100% { box-shadow: 0 0 12px rgba(255,150,60,.9), inset 0 0 10px rgba(255,190,110,.6) } 50% { box-shadow: 0 0 28px 8px rgba(255,170,80,1), inset 0 0 14px rgba(255,210,140,.85) } }
.ov-c.to-r { border-color: rgba(170,230,255,.98); background: radial-gradient(circle at 50% 35%, rgba(110,200,255,.9), rgba(14,50,110,.95)); box-shadow: 0 0 16px rgba(110,215,255,1) }
.ov-c.ov-menu { border-color: rgba(170,230,255,.98); background: radial-gradient(circle at 50% 35%, rgba(90,170,240,.92), rgba(14,44,100,.96)); box-shadow: 0 0 14px rgba(110,215,255,.95), inset 0 0 10px rgba(150,225,255,.55) } .ov-c.ov-menu b { font-size: 11.5px }
.ov-quad { height: 104px; border-radius: 30px; display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: 1fr 1fr }
.ov-quad button { flex: none; min-width: 0; min-height: 44px; border-bottom: 1px solid rgba(170,230,255,.4); border-right: 1px solid rgba(170,230,255,.4) }
.ov-quad .ov-ur, .ov-quad .ov-lr { border-right: 0; padding-left: calc(var(--ovc) / 2 + 4px) } .ov-quad .ov-ul, .ov-quad .ov-ll { padding-right: calc(var(--ovc) / 2 + 4px) } .ov-quad .ov-ll, .ov-quad .ov-lr { border-bottom: 0 }
.ov-quad b { font-size: 15px } .ov-quad .ov-ul b, .ov-quad .ov-ll b { font-size: 24px; letter-spacing: 0 } .ov-quad .ov-lr b { font-size: 13px; color: #ffc4bb } .ov-quad .ov-ll.on { background: rgba(255,190,70,.35) } .ov-quad .ov-lr.armed { background: rgba(190,34,26,.75) }
/* YES を選んだ後：発動できる札（手札・場）を強く光らせる。タップで発動 */
.droot.ov-picking #hand0 .card.can, .droot.ov-picking #board .card.can { animation: ovTap .8s ease-in-out infinite !important }
@keyframes ovTap { 0%, 100% { box-shadow: 0 0 0 3px #ffe08a, 0 0 14px 4px rgba(255,224,138,.8) } 50% { box-shadow: 0 0 0 5px #fff2b8, 0 0 34px 14px rgba(255,224,138,1) } }

@media (max-width: 860px) { .droot.hn-nar .sheet { bottom: var(--hn-b, 0px); max-height: calc(78vh - var(--hn-b, 0px)) } }   /* 詳細の板は、下のボタンの上に載せる（ボタンと重ならない） */
/* 先輩 12-23「色も形もそろえる」：カードの詳しい窓・選ぶ窓も、チェーンの窓・下のボタンと同じ青い光る板（卓と同じ世界。白い窓にしない） */
.droot.hn-holo #detailSheet { --panel: #10264f; --panel-2: #163262; --ink: #eef7ff; --sub: #b9d5f2; --line: rgba(140,220,255,.42); --edge: rgba(140,220,255,.55); --accent-soft: rgba(255,140,60,.22);
  background: linear-gradient(180deg, rgba(16,42,92,.97), rgba(6,18,46,.98)); color: var(--ink); border: 1px solid rgba(120,215,255,.62); box-shadow: 0 -6px 28px rgba(60,180,255,.36), inset 0 1px 0 rgba(170,235,255,.45) }
@media (max-width: 860px) { .droot.hn-holo #detailSheet { border-bottom: none } }
.droot.hn-holo #detailSheet .sheet-head::before { background: rgba(140,220,255,.65) }
.droot.hn-holo #detailSheet .btn:not(.go):not(.primary) { background: rgba(140,220,255,.10); box-shadow: 0 0 8px rgba(90,200,255,.25) }
.droot.hn-holo #detailSheet .opt { background: rgba(140,220,255,.08) }
.droot.hn-holo #detailSheet .opt.on { background: rgba(255,140,60,.22) }
/* 手札の扇で選ぶ時の、下の説明の箱とボタンも同じ青い光る板 */
.droot.hn-holo .fan-layer.hn .hn-info { background: linear-gradient(180deg, rgba(16,42,92,.95), rgba(6,18,46,.96)); color: #eef7ff; border: 1px solid rgba(120,215,255,.62); box-shadow: 0 0 18px rgba(60,180,255,.36), inset 0 1px 0 rgba(170,235,255,.45) }
.droot.hn-holo .fan-layer.hn .hn-info small { color: #b9d5f2 }
/* 先輩 12-23「色も形もそろえる」（残り表38番）：ガイド・CPUが発動の窓・デュエルの準備の窓も、選ぶ窓の説明の箱と同じ青い光る板に。文・ボタン・機能はそのまま。色の変数だけ、この3つの箱の中で青の板用に入れかえる */
.droot.hn-holo :is(#guideBox, #askBox, #setup .su-box) { --panel: #0d2656; --panel-2: rgba(30,74,140,.55); --ink: #eef7ff; --sub: #b9d5f2; --line: rgba(120,215,255,.38); --edge: rgba(120,215,255,.62); --accent-soft: rgba(255,140,60,.2);
  background: linear-gradient(180deg, rgba(16,42,92,.96), rgba(6,18,46,.97)) !important; color: #eef7ff !important; border: 1px solid rgba(120,215,255,.62) !important; border-radius: 14px !important; box-shadow: 0 0 18px rgba(60,180,255,.36), inset 0 1px 0 rgba(170,235,255,.45) !important }
.droot.hn-holo .fan-layer.hn .fan-btns .btn:not(.ghost) { background: linear-gradient(180deg, #ff8a3d, #e05a12); color: #fff; border: 1px solid rgba(255,200,150,.8); box-shadow: 0 0 14px rgba(255,130,50,.55) }
/* 上の「発動したカード（チェーン…）」の帯が出ている間は、セリフの吹き出しをその下に出す（文が重ならない） */
@media (max-width: 860px) { .droot:not(.btn-oval):has(#chain:not([hidden])) #speech { top: 118px !important; transform: translate(-50%, 0) !important } }
/* 詳細の板が開いている間は、対象の矢印・枠を板の下に（札名に重ならない） */
.droot:has(.sheet.open) .tg-layer { z-index: 19 }
/* ?btn=oval：案A（細い横長の本当の楕円 縦:横≒1:3.8。正円が上下にはみ出す）。手札あり＝NEXT｜CHAIN｜END、手札を下げた時＝同じ楕円を正円のまわりで4つ（左上↶・左下⏸・右上LOG・右下SURRENDER）＋中央MENU */
#ovBar { --ovc: 104px; -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; -webkit-tap-highlight-color: transparent }
#ovBar * { -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; -webkit-tap-highlight-color: transparent }
.droot.btn-oval #ovBar { padding-bottom: calc(14px + env(safe-area-inset-bottom, 0px)) }
.ov { width: min(344px, 94vw); height: 90px }
.ov-pill { height: 90px; border-radius: 50%; border-width: 2px; background: radial-gradient(ellipse at 50% 30%, rgba(40,90,170,.88), rgba(8,24,60,.92)) }
.ov-pill button { display: flex; align-items: center; justify-content: center }
.ov-pill .ov-l { padding: 0 calc(var(--ovc) / 2) 0 0 } .ov-pill .ov-r { padding: 0 0 0 calc(var(--ovc) / 2) }
.ov-pill b { font-size: 18px }
.ov-c b { font-size: 15px } .ov-c.ov-menu b { font-size: 15px }
.ov-quad { height: 90px; border-radius: 50%; grid-template-rows: 1fr 1fr }
.ov-quad button { min-height: 44px }
.ov-quad .ov-ul, .ov-quad .ov-ll { padding: 0 calc(var(--ovc) / 2) 0 0 } .ov-quad .ov-ur { padding: 0 0 0 calc(var(--ovc) / 2) } .ov-quad .ov-lr { padding: 0 14px 0 calc(var(--ovc) / 2) }
.ov-quad .ov-lr b { font-size: 12px; letter-spacing: .06em } .ov-quad .ov-ur b { font-size: 15px }
.ov-quad .ov-ul b, .ov-quad .ov-ll b { font-size: 24px }
.ov-yes { padding-left: 30px } .ov-no { padding-right: 30px }
/* 手札の上げ下げのつまみ（▼で下げる・▲で上げる。指で払っても同じ） */
.ov-grip { position: absolute; left: 50%; top: -38px; transform: translateX(-50%); width: 64px; height: 26px; border-radius: 13px; cursor: pointer; display: grid; place-items: center; color: #fff;
  border: 1.5px solid rgba(170,230,255,.9); background: rgba(10,30,70,.7); box-shadow: 0 0 10px rgba(90,200,255,.7); font-family: Oswald, sans-serif; text-shadow: 0 0 6px rgba(110,215,255,.95) }
.ov-grip::after { content: ""; position: absolute; inset: -10px -8px }
.ov-grip b { font-size: 13px; font-weight: 700 }
/* つまみ：点線の矢印（先輩 12-19）。箱をやめ、光る点線の矢印だけ */
.ov-grip { width: 56px; height: 30px; border: 0 !important; background: none !important; box-shadow: none !important; border-radius: 0 }
.droot.btn-oval .ov-grip { display: none !important }   /* 矢印は無し。手札は上下に払って上げ下げ（先輩 12-19） */
.ov-grip svg { display: block; width: 34px; height: 26px; overflow: visible; filter: drop-shadow(0 0 1.5px #06214f) drop-shadow(0 0 2px #06214f) drop-shadow(0 0 7px rgba(70,170,255,.95)) }
.ov-grip svg path { fill: none; stroke: #5fd0ff; stroke-width: 4; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 6.5 6 }
/* 長押しの反応：押した瞬間に光り、輪が0.25秒で閉じる */
.ov-c.press { filter: brightness(1.35) } .ov-c.press::before { content: ""; position: absolute; inset: -9px; border-radius: 50%; border: 3px solid rgba(255,230,180,.98); box-shadow: 0 0 16px rgba(255,200,120,1); animation: ovGauge .25s linear forwards; pointer-events: none }
@keyframes ovGauge { from { transform: scale(.62); opacity: .25 } to { transform: scale(1.08); opacity: 1 } }
.ov-c { -webkit-touch-callout: none; touch-action: none }
/* ?btn=oval 質の仕上げ（先輩 12-18「クオリティはもっと」）：二重の光の縁＋マットへの映りこみ／透けたガラス・走査線・流れる光の筋／立体の球の正円（反射・影・回る光の輪）／押すと沈んで光の波紋／4分割は細い光の線・押した区画だけ明るく／英語700の光のにじみ */
.ov::before { content: ""; position: absolute; left: 6%; right: 6%; bottom: -12px; height: 30px; border-radius: 50%; background: radial-gradient(ellipse at 50% 40%, rgba(110,210,255,.42), rgba(60,150,255,.14) 55%, transparent 72%); filter: blur(7px); pointer-events: none }
.ov-pill { border: 1.5px solid rgba(215,246,255,.98);
  background: linear-gradient(rgba(255,255,255,.16), rgba(255,255,255,0) 46%), radial-gradient(ellipse at 50% 20%, rgba(54,108,190,.82), rgba(8,24,62,.9) 75%);
  box-shadow: 0 0 0 3px rgba(90,200,255,.16), 0 0 16px 3px rgba(90,200,255,.62), 0 0 42px 8px rgba(50,150,255,.26), inset 0 0 0 1px rgba(120,210,255,.5), inset 0 0 18px rgba(120,210,255,.38) }
.ov-pill::before { content: ""; position: absolute; inset: 0; border-radius: 50%; pointer-events: none; z-index: 1;
  background: linear-gradient(112deg, transparent 44%, rgba(210,245,255,.20) 50%, transparent 56%) -120% 0 / 260% 100% no-repeat; animation: ovStreak 6.5s ease-in-out infinite }
@keyframes ovStreak { 0% { background-position: -120% 0 } 60%, 100% { background-position: 120% 0 } }
.ov-pill b { font-size: 18px; text-shadow: 0 0 2px rgba(255,255,255,.55), 0 0 8px rgba(110,215,255,1), 0 0 18px rgba(60,170,255,.85) }
.ov-pill .ov-l b { text-shadow: 0 0 2px rgba(255,240,220,.6), 0 0 8px rgba(255,170,90,1), 0 0 18px rgba(255,120,40,.8) }
.ov-quad .ov-lr b { text-shadow: 0 0 2px rgba(255,230,225,.6), 0 0 8px rgba(255,100,80,1), 0 0 16px rgba(255,60,40,.8) }
.ov-pill button { position: relative; overflow: hidden; transition: background .12s, transform .12s }
.ov-pill button:not(:disabled):active { background: radial-gradient(circle at 50% 50%, rgba(190,240,255,.38), rgba(190,240,255,.06) 70%); transform: scale(.97) translateY(1px) }
.ov-quad button { border-color: rgba(190,240,255,.5); box-shadow: inset 0 0 0 .5px rgba(190,240,255,.35) }
.ov-quad button:not(:disabled):active { background: radial-gradient(circle at 50% 50%, rgba(210,246,255,.5), rgba(150,225,255,.16) 75%) }
/* 正円：立体の球（上に反射・下に影・まわりに回る細い光の輪） */
.ov-c { border: 2px solid rgba(255,214,168,.98);
  background: radial-gradient(ellipse 46% 26% at 38% 20%, rgba(255,255,255,.88), rgba(255,255,255,0) 72%), radial-gradient(circle at 50% 34%, rgba(255,176,96,.98), rgba(190,86,20,.98) 58%, rgba(96,36,6,.99));
  box-shadow: 0 0 18px 3px rgba(255,150,60,.85), 0 0 36px 6px rgba(255,120,40,.35), inset 0 -12px 16px rgba(70,20,0,.6), inset 0 7px 10px rgba(255,236,205,.5); transition: transform .18s cubic-bezier(.2,.9,.25,1), scale .1s }
.ov-c:not(:disabled):active { scale: .93 }
.ov-c::after { content: ""; position: absolute; inset: -9px; border-radius: 50%; pointer-events: none;
  background: conic-gradient(from 0deg, rgba(220,248,255,0) 0deg, rgba(220,248,255,.95) 70deg, rgba(220,248,255,0) 140deg, rgba(220,248,255,0) 200deg, rgba(220,248,255,.6) 250deg, rgba(220,248,255,0) 320deg);
  -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 2.5px), #000 calc(100% - 2px)); mask: radial-gradient(farthest-side, transparent calc(100% - 2.5px), #000 calc(100% - 2px)); animation: ovOrbit 4.2s linear infinite }
@keyframes ovOrbit { to { transform: rotate(360deg) } }
.ov-c:disabled::after { opacity: .35 }
.ov-c.ov-menu { border-color: rgba(205,240,255,.98);
  background: radial-gradient(ellipse 46% 26% at 38% 20%, rgba(255,255,255,.9), rgba(255,255,255,0) 72%), radial-gradient(circle at 50% 34%, rgba(120,196,255,.98), rgba(24,76,160,.98) 58%, rgba(6,22,70,.99));
  box-shadow: 0 0 18px 3px rgba(110,215,255,.85), 0 0 36px 6px rgba(70,170,255,.35), inset 0 -12px 16px rgba(0,16,60,.65), inset 0 7px 10px rgba(220,245,255,.5) }
.ov-c b { font-size: 15px; text-shadow: 0 0 2px rgba(255,255,255,.5), 0 0 8px rgba(30,10,0,.9), 0 0 14px rgba(255,200,130,.7) }
.ov-c.ov-menu b { text-shadow: 0 0 2px rgba(255,255,255,.5), 0 0 8px rgba(0,20,60,.9), 0 0 14px rgba(120,210,255,.8) }
.ov-c.press::before { inset: -11px; border-width: 4px }
/* 押した時の光の波紋 */
.ov-rip { position: absolute; width: 20px; height: 20px; margin: -10px 0 0 -10px; border-radius: 50%; border: 2px solid rgba(220,248,255,.95); box-shadow: 0 0 10px rgba(120,215,255,.9); pointer-events: none; animation: ovRip .55s ease-out forwards; z-index: 5 }
@keyframes ovRip { from { transform: scale(.4); opacity: 1 } to { transform: scale(7); opacity: 0 } }
.ov-c .ov-rip { left: 50%; top: 50%; border-color: rgba(255,226,180,.98); box-shadow: 0 0 12px rgba(255,180,100,1); animation-name: ovRipC }
@keyframes ovRipC { from { transform: scale(2.6); opacity: 1 } to { transform: scale(7.5); opacity: 0 } }
@media (prefers-reduced-motion: reduce) { .ov-pill::before, .ov-c::after, .ov-rip { animation: none } }
@media (min-width: 861px) { .droot.btn-oval .dock #ovBar { margin: 48px 0 26px } .droot.btn-oval.hn-holo .dock-status { margin-left: 310px } }   /* 状態の文と、手札のつまみ（▼▲）が重ならない */
@media (min-width: 861px) { .droot.btn-oval .dock { pointer-events: none } .droot.btn-oval .dock #ovBar, .droot.btn-oval .dock #ovBar * { pointer-events: auto } }   /* 楕円の外の箱が、左の手札を押す邪魔をしない */
.droot.hn-on #hand0 { z-index: 9 }   /* PC：トレイが static で、手札の札が立体の手札の絵(z8)の下に回っていた。色かぶせを絵の上に出す */
/* ホログラムの3Dボタン（btn3d.js）：DOM のボタンは透明のまま上に残して押す・長押し・YES/NO を受け持ち、見た目は3Dの絵が描く。大きさは --ovs（画面に合わせた倍率）で3Dと揃える */
#ovBar { --ovs: 1 }
.droot.b3d.btn-oval #ovBar { padding-bottom: calc(12px + env(safe-area-inset-bottom, 0px)) }   /* 目盛りの輪が下の端で切れない */
#ovBar #ovCv3d { position: fixed; left: 0; top: 0; z-index: 1; pointer-events: none !important; -webkit-touch-callout: none; user-select: none }
.droot.b3d #ovBar { --ovc: calc(104px * var(--ovs)) }
.droot.b3d #ovBar .ov { width: calc(344px * var(--ovs)); height: calc(90px * var(--ovs)); z-index: 2 }
.droot.b3d #ovBar :is(.ov-pill, .ov-quad) { height: calc(90px * var(--ovs)); background: none !important; border-color: transparent !important; box-shadow: none !important; backdrop-filter: none !important; overflow: visible }
.droot.b3d #ovBar .ov::before, .droot.b3d #ovBar .ov-pill::before, .droot.b3d #ovBar .ov-pill::after, .droot.b3d #ovBar .ov-c::before, .droot.b3d #ovBar .ov-c::after { display: none !important }
.droot.b3d #ovBar :is(.ov-pill button, .ov-quad button, .ov-yes, .ov-no, .ov-c) { background: none !important; border-color: transparent !important; box-shadow: none !important; animation: none !important; filter: none !important; transform: none !important; scale: none !important }
.droot.b3d #ovBar .ov-c { transform: translateX(var(--kx, 0px)) !important }
.droot.b3d #ovBar :is(.ov-pill b, .ov-c b, .ov-yes b, .ov-no b) { opacity: 0 }
.droot.b3d #ovBar .ov-rip { display: none }
/* 先輩 12-22「メニューを開くときボタンを消してください。被ってしまう」：窓（メニュー・準備・墓地の一覧・ガイドなど）が開いている間は、下のボタンを出さない。選ぶ窓（askDlg）はボタンを使うので別 */
.droot:has(.overlay:not(.ask):not([hidden])):not(:has(#askDlg:not([hidden]):not(.hnb), .fan-layer.cpu .cpu-eff-ok)) #ovBar { display: none !important }
/* 163番（画面係X 11代目 12-26）：墓地の一覧・公式Q&Aなどを開いている間に、CPUの発動の確認の窓（askDlg・その窓より上）が出ると、下の楕円まで消えて［OK 処理へ］を押す所が無くなり、対戦が止まった。確認の窓が出ている間は、ほかの窓が後ろに開いていても楕円を出す。隣：相手が手札に加えた札の知らせ（［OK 確認した］・幕の上 z91）も同じ */
/* チェーンの確認（先輩 12-19）：下のピンクの「チェーンする」ボタンと、上の「発動したカード」枠・卓の上の説明をやめ、3Dボタンのすぐ上に、同じホログラムの帯を1つ出す */
.droot.btn-oval:has(#chain.ch-holo:not([hidden])) .dock .act-card { display: none !important }
/* PC：卓を真上にした時（hv-look）の下の欄が、ボタン（3Dの絵）を切り取らないように（先輩 12-19） */
@media (min-width: 861px) { .droot.btn-oval.hv-look .dock { animation: none !important; overflow: visible !important; background: none !important; box-shadow: none !important; border: 0 !important; padding: 0 12px 12px; left: 16px; right: auto; width: 864px; max-height: none; display: flex !important; justify-content: center } .droot.btn-oval.hv-look .dock #ovBar { margin: 48px 0 26px 248px !important } .droot.btn-oval.hv-look .dock .dock-status, .droot.btn-oval.hv-look .dock .dock-extra { display: none !important } }

/* YES のあと：チェーンに使える札を、帯の中にホログラムのボタンで並べる（場の伏せ札も手札も同じ。光る札を直接押してもよい） */
.ch-acts { display: grid; gap: 8px; position: relative; z-index: 2 }
.ch-acts { font: 800 15px "Zen Kaku Gothic New", sans-serif; text-align: center; color: #fff; padding-right: 0; text-shadow: 0 0 2px rgba(255,255,255,.5), 0 0 8px rgba(110,215,255,.95), 0 0 16px rgba(60,170,255,.6) }

.droot.btn-oval:has(#chain.ch-holo:not([hidden])) #askDlg.hnb { display: none !important }
.droot.btn-oval #chain.ch-holo:not([hidden]) { position: fixed; left: 12px; right: 12px; top: auto; bottom: calc(var(--hn-b, 96px) + 8px); width: auto; margin: 0; z-index: 40; padding: 10px 14px 10px; border: 1.5px solid rgba(215,246,255,.95); border-radius: 14px; color: #fff; overflow: hidden;
  background: linear-gradient(rgba(255,255,255,.12), rgba(255,255,255,0) 42%), radial-gradient(ellipse at 50% 0, rgba(54,108,190,.88), rgba(8,24,62,.93) 80%);
  box-shadow: 0 0 0 3px rgba(90,200,255,.14), 0 0 16px 3px rgba(90,200,255,.55), 0 0 40px 8px rgba(50,150,255,.22), inset 0 0 18px rgba(120,210,255,.32) }
@media (min-width: 861px) { .droot.btn-oval #chain.ch-holo:not([hidden]) { left: auto; right: 20px; top: 215px; bottom: auto; width: 360px } }
.ch-holo::before { content: ""; position: absolute; inset: 0; pointer-events: none; background: repeating-linear-gradient(0deg, rgba(255,255,255,.06) 0 1px, transparent 1px 3px), linear-gradient(112deg, transparent 44%, rgba(210,245,255,.18) 50%, transparent 56%) -120% 0 / 260% 100% no-repeat; animation: ovStreak 6.5s ease-in-out infinite }
.ch-holo::after { content: ""; position: absolute; inset: 5px; pointer-events: none;
  background: linear-gradient(#bfeaff, #bfeaff) 0 0 / 12px 1.5px no-repeat, linear-gradient(#bfeaff, #bfeaff) 0 0 / 1.5px 12px no-repeat, linear-gradient(#bfeaff, #bfeaff) 100% 0 / 12px 1.5px no-repeat, linear-gradient(#bfeaff, #bfeaff) 100% 0 / 1.5px 12px no-repeat,
    linear-gradient(#bfeaff, #bfeaff) 0 100% / 12px 1.5px no-repeat, linear-gradient(#bfeaff, #bfeaff) 0 100% / 1.5px 12px no-repeat, linear-gradient(#bfeaff, #bfeaff) 100% 100% / 12px 1.5px no-repeat, linear-gradient(#bfeaff, #bfeaff) 100% 100% / 1.5px 12px no-repeat; opacity: .85 }
.droot.btn-oval #chain.ch-holo:not([hidden]) { pointer-events: auto !important }
.ch-in { position: relative; display: grid; gap: 4px; cursor: pointer; z-index: 1 }
.ch-row { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; padding-right: 64px }
.ch-n { flex: none; font: 700 12px Oswald, "Zen Kaku Gothic New", sans-serif; letter-spacing: .08em; color: #ffe2c0; border: 1.5px solid rgba(255,170,100,.95); border-radius: 999px; padding: 0 9px; text-shadow: 0 0 8px rgba(255,150,60,1); box-shadow: 0 0 8px rgba(255,150,60,.55), inset 0 0 6px rgba(255,150,60,.35) }
.ch-row b { font-weight: 800; font-size: 14px; color: #fff; text-shadow: 0 0 2px rgba(255,255,255,.5), 0 0 8px rgba(110,215,255,.95), 0 0 16px rgba(60,170,255,.6) }
.ch-row.opp .ch-n { color: #ffc9c0; border-color: rgba(255,110,90,.95); text-shadow: 0 0 8px rgba(255,90,70,1) }
.ch-tg { flex: none; font-size: 12px; font-weight: 700; color: #a8e8ff; text-shadow: 0 0 8px rgba(90,200,255,.9) }
.ch-tx { font-size: 13px; font-weight: 700; line-height: 1.45; color: #e6f6ff; text-shadow: 0 0 6px rgba(90,190,255,.55); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; margin-top: 2px }
#chain.ch-holo.open .ch-tx { -webkit-line-clamp: unset; max-height: 60vh; overflow: auto }
/* 開いた時は、効果を読むために、下のボタンのすぐ上から画面の上の方まで広げる（先輩 12-21。卓・手札は隠れてよい） */
@media (max-width: 860px) {
  .droot.btn-oval #chain.ch-holo:not([hidden]) { bottom: calc(var(--hn-b, 96px) + var(--hn-t, 0px) + 8px) }
  .droot.btn-oval #chain.ch-holo.open:not([hidden]) { top: 96px; max-height: none; height: calc(100dvh - 96px - var(--hn-b, 96px) - var(--hn-t, 0px) - 8px); box-sizing: border-box; display: flex; flex-direction: column }
  .droot.btn-oval #chain.ch-holo.open .ch-in { flex: 1; min-height: 0; display: flex; flex-direction: column }
  .droot.btn-oval #chain.ch-holo.open .ch-tx { flex: 1; min-height: 0; max-height: none; font-size: 15px; padding-bottom: 6px }
}
.ch-more { position: absolute; top: 0; right: 0; font: 800 12px "Zen Kaku Gothic New", sans-serif; color: #ffd9b0; text-shadow: 0 0 8px rgba(255,150,60,.95); white-space: nowrap }
/* YES のあと（先輩 12-19 致命的）：手札の入れ物が場の伏せ札をおおって押せなかった → 入れ物は素通りさせ、手札の札だけ押せる */
.droot.ov-picking #hand0:not(.card) { pointer-events: none }
.droot.ov-picking #hand0 .card.can { pointer-events: auto } .droot.ov-picking #hand0 .card:not(.can) { pointer-events: none }
.ov-c.ov-ready:disabled { opacity: 1; filter: none; pointer-events: none } .ov-pill { touch-action: none }   /* チェーンの確認：真ん中の丸は飾り（押せない）。左右のタップ・フリックで選ぶ（先輩 12-19） */
/* 中央の帯（LP・時間・フェイズ）：卓に角度がある時（26度・45度）は、卓から浮かぶホログラムに。真上（hv-look）は今のまま（先輩 12-19） */
.droot.btn-oval:not(.hv-look) :is(.pstrip, .clock) { background: repeating-linear-gradient(0deg, rgba(255,255,255,.07) 0 1px, transparent 1px 3px), linear-gradient(rgba(26,62,116,.78), rgba(10,30,70,.7)) !important; border: 1.5px solid rgba(170,230,255,.95) !important; color: #fff !important;
  box-shadow: 0 0 10px rgba(90,200,255,.7), inset 0 0 10px rgba(120,210,255,.35), 0 1px 0 #7fd3f2, 0 2px 0 #3f9fcf, 0 3px 0 #1f6a9a, 0 4px 0 #134a72, 0 5px 0 #0c3556, 0 22px 14px -10px rgba(20,60,130,.55) !important; backdrop-filter: blur(1px); position: relative;
  transform: perspective(900px) rotateX(-3deg); transform-origin: 50% 100%; text-shadow: 0 0 3px #04122c, 0 0 8px rgba(110,215,255,.85) }
.droot.btn-oval:not(.hv-look) .pstrip.me { border-left: 8px solid #ff9a3c !important } .droot.btn-oval:not(.hv-look) .pstrip.opp { border-left: 8px solid #58d4ff !important }
.droot.btn-oval:not(.hv-look) :is(.pstrip .who, .pstrip .lp, .pstrip .meta, .pstrip .tag, .clock, .clock span) { color: #fff !important; font-weight: 700 !important }
.droot.btn-oval:not(.hv-look) .pstrip .lp::before { color: #bfeaff !important; font-weight: 700 !important }
.droot.btn-oval:not(.hv-look) .pstrip .who::before { border-color: #bfeaff !important }
.droot.btn-oval:not(.hv-look) .phase-axis .pa-tick:not(.cur) { background: rgba(10,30,70,.62) !important; color: #e6f8ff !important; border-color: rgba(170,230,255,.9) !important; font-weight: 700 !important; text-shadow: 0 0 6px rgba(110,215,255,.9); box-shadow: 0 0 8px rgba(90,200,255,.6), inset 0 0 6px rgba(120,210,255,.3) }
.droot.btn-oval:not(.hv-look) .phase-axis .pa-tick.cur { font-weight: 700 !important; box-shadow: 0 0 12px rgba(255,150,60,.95) }
/* 効果の説明の窓は、確認が出ていて、卓を真上から見ている時だけ（手札を開くと閉じる）（先輩 12-19） */
.droot.btn-oval:not(.ov-asking) #chain.ch-holo { display: none !important }
/* 演出の間の「押せない幕」（.fx-busy::after, z90）の上に BACK だけ出す。BACK は演出を止めて戻す作り（undoStopFx）なので、CPUの番の演出中でも押せる（遊ぶ係 12-23：種500・714で BACK が幕に覆われて押せない）。ほかのボタンは今までどおり幕の下 */
.droot.btn-oval.fx-busy:not(.ov-asking) #ovBar { z-index: 91 }
/* 177番（画面係X 4代目 12-28）：3D演出（lab-battle45mid.js など）が一度動くと、卓に「演出の間（.fx-busy）は手札と下の楕円を 46vh 下げて消す」style（#fxmat-lower）が残る。そのあと、演出の途中で窓（CPUの発動の［処理へ］・チェーンの確かめ）が出ると、楕円が画面の外（844で y=1149）に下がったまま、押す所が無くなって対戦が止まった（死皇帝の陵墓の発動の演出は［処理へ］を待つ）。窓の間は、楕円だけ下げない（その style より強い形） */
.droot.btn-oval.fx-busy:is(.ov-win, .ov-asking) #ovBar { transform: none !important; opacity: 1 !important }
@media (min-width: 861px) { .droot.btn-oval.fx-busy:is(.ov-win, .ov-asking) #dock { transform: none !important; opacity: 1 !important } }   /* PC：楕円は下の欄（#dock）の中にあるので、欄も下げない */
@media (min-width: 861px) { .droot.btn-oval #closeDuel:not([hidden]) { position: absolute; right: 8px; bottom: 6px; z-index: 2 } }   /* 残り表52番（12-23）：PCで「ルールブックに戻る」が卓の右下の角に重なっていた。下の欄の右下（卓がかからない所）に置く。文・機能はそのまま */
/* 残り表53番（12-23）：チェーン待ちの吹き出し。①上の帯に「CPU 考え中…」が出ている間は、吹き出しの「CPUが考え中」の行は出さない（2つ出ていた。「チェーン1に応答するか考え中」の行は残す）。②PCでは、持ち上がった手札の札に隠れないよう、手札より手前に出す */
.droot:has(:is(#cpuThink, #thinkSay):not([hidden])) .dock-status #actor { display: none }
@media (min-width: 861px) { .droot .dock-status { position: relative; z-index: 60 } }
@media (min-width: 861px) { .droot:has(#actor.thinking) #tray { z-index: 6 } .droot:has(#actor.thinking) #tray + canvas.hand3d { z-index: 5 !important } }   /* 残り表53番（12-24）：相手が考え中の間は、手札の層を下の欄（z7）より下げて、吹き出し（下の欄の中）が手札に隠れないように。相手が動いている間は手札を押せないので、押す動きは変わらない */
@media (min-width: 861px) { .droot.btn-oval.fx-busy:not(.ov-asking) .dock { z-index: 91 } }   /* 残り表50番（12-23）：PCでは下の欄(.dock, sticky z7)が1つの層になり、中の z91 が幕(z90)の下に潜って、押せる見た目の BACK が幕に覆われていた。演出の間だけ欄ごと幕の上に出す（欄は押さない、BACK だけ押せる） */
.droot.btn-oval.fx-busy:not(.ov-asking) #ovBar * { pointer-events: none !important }
.droot.btn-oval.fx-busy:not(.ov-asking) #ovBar :is(.ov-l, .ov-ul):not(:disabled), .droot.btn-oval.fx-busy:not(.ov-asking) #ovBar :is(.ov-l, .ov-ul):not(:disabled) * { pointer-events: auto !important }
/* 窓（CPUの発動の確かめ・チェーンの確かめ）が、下の帯（#ovBar, z41）の下に隠れないよう、帯の分を空けて窓をその上に収める。文が長い時は、カードの文が窓の中でスクロールし、「処理へ」などのボタンはいつも帯の上に見える（残り表4番 12-23：種162・390×714で処理へが押せず止まった） */
.droot.btn-oval .overlay.ask:not([hidden]):not(.hnb) { padding-bottom: calc(92px + env(safe-area-inset-bottom, 0px)) }
.droot.btn-oval .overlay.ask:not([hidden]):not(.hnb) .ask-box { max-height: 100% }
@media (min-width: 861px) { .droot.btn-oval .overlay.ask:not([hidden]):not(.hnb) { padding-bottom: 142px } }
.droot.ov-picking #chain.ch-holo .ch-row, .droot.ov-picking #chain.ch-holo .ch-tx, .droot.ov-picking #chain.ch-holo .ch-more { display: none }   /* YES のあと、光る札（手札・場）を押す間は帯をしまう（手札にかぶせない。丸は TAP と出る） */
@media (prefers-reduced-motion: reduce) { .ch-holo::before { animation: none } }
/* ?hand=new：扇のまま横に送る選ぶ窓 */
.fan-layer.hn { padding-top: calc(env(safe-area-inset-top, 0px) + 56px) } @media (max-width: 860px) { .fan-layer.hn { padding-top: calc(env(safe-area-inset-top, 0px) + 42px) } } /* 残り表223（12-31）：扇の見出しが上の欄（スマホ＝T3 の台・高さ35px／PC＝題とターンの欄・高さ49px）にかかっていた。見出しを欄の下から始める */
.fan-layer.hn .fan-area { overflow: visible; touch-action: pan-y; user-select: none; width: 100%; max-width: none }
.fan-layer.hn .fan-area .card { transition: transform .28s cubic-bezier(.2,.8,.2,1); cursor: pointer; box-shadow: 0 6px 16px rgba(0,0,0,.5) }
.fan-layer.hn .fan-area.drag .card { transition: none }
.fan-layer.hn .fan-area .card.picked { box-shadow: 0 0 0 4px var(--accent), 0 0 24px 8px color-mix(in srgb, var(--accent) 70%, transparent) }
.fan-layer.hn .fan-area .card.dim { filter: grayscale(.8) brightness(.55) }
.fan-area .card .own-tag { position: absolute; left: 50%; top: calc(100% + .35em); transform: translateX(-50%); white-space: nowrap; font-style: normal; font-weight: 800; font-size: 1.15em; line-height: 1; padding: .3em .6em; border-radius: 999px; color: #fff; border: 1px solid rgba(255,255,255,.7); pointer-events: none } /* 残り表220：自分と相手の両方の墓地から選ぶ時、札の下に持ち主を出す（札の絵の一部・重ねない） */
.fan-area .card .own-tag.own { background: #c8323c }
.fan-area .card .own-tag.foe { background: #2a5bd0 }
.hn-info { width: min(620px, calc(100% - 24px)); background: var(--panel); color: var(--ink); border: 2px solid var(--edge); border-radius: 14px; box-shadow: 3px 3px 0 var(--edge); padding: 8px 12px; display: grid; gap: 2px; flex: none; margin-top: 4px }
.hn-info b { font-family: var(--display); font-weight: 700; font-size: 16px }
.hn-info small { color: var(--sub); font-size: 12px; font-weight: 700 }
.hn-info p { margin: 2px 0 0; font-size: 13px; font-weight: 600; line-height: 1.5; max-height: 6.2em; overflow: auto }
.hn-info p.more { -webkit-mask-image: linear-gradient(to bottom, #000 calc(100% - 1.6em), transparent); mask-image: linear-gradient(to bottom, #000 calc(100% - 1.6em), transparent) } /* 残り表39：下に続きがある間だけ、下の端をぼかす */
.fan-layer.hn .fan-btns .btn { min-height: 44px; min-width: 120px; font-weight: 800 }
/* 押したカードの効果 */
.fan-info { width: min(560px, calc(100% - 24px)); background: var(--panel); color: var(--ink); border: 2px solid var(--edge); border-radius: 14px; box-shadow: 3px 3px 0 var(--edge); padding: 8px 12px; display: grid; gap: 2px; flex: none; margin-top: 6px }
.fan-info b { font-family: var(--display); font-size: 15px }
.fan-info small { color: var(--sub); font-size: 11px }
.fan-info p { margin: 2px 0 0; font-size: 12px; line-height: 1.55; max-height: 7.8em; overflow: auto }
.fan-info p.more { -webkit-mask-image: linear-gradient(to bottom, #000 calc(100% - 1.6em), transparent); mask-image: linear-gradient(to bottom, #000 calc(100% - 1.6em), transparent) } /* 残り表39：下に続きがある間だけ、下の端をぼかす */
.fan-info .fan-hint { font-size: 11px; font-weight: 700; color: var(--me) }
/* サーチ（デッキから選ぶ）：墓地と同じ扇の左右スクロール（No.4）。真ん中のカードを押すと選ぶ。選べないカードは後ろの扇に薄く */
.fan-layer > .fan-car { flex: none; width: 100%; margin: 0; padding-top: 18px; padding-bottom: 22px; --pw: clamp(120px, 38vw, 190px) }
.fan-car .pile-it { cursor: pointer }
.fan-car .pile-face.picked { box-shadow: 0 0 0 4px var(--accent), 0 0 22px 6px color-mix(in srgb, var(--accent) 70%, transparent) }
.fan-car .pile-it:not(.on) .pile-face { filter: brightness(.82) }
.fan-area.empty { display: none }
.fan-layer > .fan-area:has(+ .fan-car) .card { opacity: .5 }
/* 選べないカードの扇は後ろの飾りなので、高さを抑えて上に詰める（スマホで説明の最後の行まで、スクロールせずに読めるように） */
.fan-layer > .fan-area:has(+ .fan-car) { height: min(26vh, 240px) !important; overflow: visible; z-index: 0 }
.fan-layer > .fan-car { position: relative; z-index: 1 }
@media (max-height: 760px) { .fan-layer > .fan-car { --pw: clamp(104px, 30vw, 170px); padding-top: 10px; padding-bottom: 14px } }
@media (max-width: 860px) {
  .fan-layer > .fan-head { margin-top: 0 }
  .fan-layer > .fan-area { margin-bottom: auto }
}
/* サーチの山札：並べ替えはなめらかに動かす */
.fan-area.sorting .card { transition: left .5s cubic-bezier(.2, .8, .2, 1), top .5s cubic-bezier(.2, .8, .2, 1), transform .18s ease-out, filter .2s }
@media (max-width: 860px) {
  /* サーチの山札：全体を画面の下に寄せて、指で押しやすく */
  .fan-layer { padding-bottom: calc(18px + env(safe-area-inset-bottom, 0px)) }
  .fan-layer > .fan-head { margin-top: auto }
  .fan-area .card:not(.dim) { box-shadow: 0 0 0 2px #fff, 0 6px 14px rgba(0, 0, 0, .45) }
}
/* 選ぶ画面：カードを横に並べてスクロール */
.optlist.cards { display: flex; gap: 10px; overflow-x: auto; overflow-y: visible; max-height: none; scroll-snap-type: x mandatory; padding: 10px 2px 8px; -webkit-overflow-scrolling: touch; overscroll-behavior-x: contain }
.opt.cardopt { flex: 0 0 auto; width: 104px; scroll-snap-align: center; align-items: center; text-align: center; padding: 6px; gap: 3px; position: relative; min-height: 0; border-radius: 12px }
.opt.cardopt > .card { position: relative; width: 100%; font-size: 8.5px; pointer-events: none }
.opt.cardopt small { font-size: 11px; line-height: 1.3; color: var(--ink); font-weight: 700; display: -webkit-box; -webkit-line-clamp: 3; /* 12-24：長い名前（ライトロード・ハンター ライコウ）が2行で切れていた */ -webkit-box-orient: vertical; overflow: hidden; width: 100% }
.opt.cardopt small.wh { font-weight: 500; color: var(--sub); font-size: 10px }
.opt.cardopt .on-mark { position: absolute; top: 2px; right: 2px; z-index: 3; width: 24px; height: 24px; border-radius: 50%; background: var(--accent); color: var(--accent-ink); border: 2px solid var(--edge); font-weight: 900; line-height: 20px; display: none }
.opt.cardopt.on .on-mark { display: block }
.opt.cardopt.on > .card { box-shadow: 0 0 0 3px var(--accent) }
@media (min-width: 861px) { .optlist.cards { flex-wrap: wrap; gap: 8px; overflow-x: hidden; overflow-y: auto; max-height: max(220px, calc(100dvh - 390px)); scroll-snap-type: none; padding: 10px 4px 8px; overscroll-behavior: contain } .opt.cardopt { width: calc((100% - 16px) / 3); box-sizing: border-box; padding: 6px 4px } }   /* 12-29 PC：右の欄で札が横にはみ出し、3枚目が切れ4枚目が画面の外だった（マウスでは横に送れない）。3枚ずつ折り返し、多い時は欄の中を縦に送る（決定が画面の外へ出ない） */
/* ロックオンの照準 */
.fx-lock { position: fixed; z-index: 30; pointer-events: none; border-radius: 50%; border: 3px solid var(--lc); box-shadow: 0 0 12px var(--lc), inset 0 0 12px var(--lc);
  background: radial-gradient(circle, transparent 46%, transparent 47%), linear-gradient(var(--lc), var(--lc)) center / 3px 100% no-repeat, linear-gradient(var(--lc), var(--lc)) center / 100% 3px no-repeat;
  -webkit-mask: radial-gradient(circle, transparent 18%, #000 19%); mask: radial-gradient(circle, transparent 18%, #000 19%) }
@media (max-width: 860px) {
  /* 盤面のカードの見た目は、下の「盤面のカード（A4）」で決める */
  /* 手札：枠なし（取っ手の線だけ） */
  .tray { background: transparent; border: none; box-shadow: none; touch-action: none; pointer-events: none }
  .tray > * { pointer-events: auto }
  .tray-handle { height: 22px; font-size: 10px; color: var(--sub); text-shadow: 0 0 3px var(--bg), 0 0 6px var(--bg) }
  #hand0 .card { box-shadow: 0 6px 14px rgba(0, 0, 0, .28) }
  /* しまう時：カードが真ん中に集まって小さく重なり、真ん中の下（ボタンの上）に収まる */
  .tray { transition: bottom .28s cubic-bezier(.2, .8, .2, 1) }
  .droot.tray-closed .tray { transform: none; bottom: var(--dock-h); z-index: 6 }
  #hand0 { transition: height .28s cubic-bezier(.2, .8, .2, 1) }
  .droot.tray-closed #hand0 { height: 40px; cursor: pointer }
  .droot.tray-closed .tray-handle { height: 0; overflow: hidden; opacity: 0 }
  #hand0 .card { transition: transform .3s cubic-bezier(.2, .8, .2, 1), box-shadow .12s }
  .droot.tray-closed #hand0 .card { transform: translate(calc((var(--z, 1) - 3) * 3px), 0) rotate(calc((var(--z, 1) - 3) * 2deg)) scale(.46); transform-origin: 50% 100% }
  .droot.tray-closed #hand0 .card.sel { transform: translate(0, 0) scale(.46) }
}
@media (max-width: 860px) and (max-height: 700px) { #hand0 { --cw: 94px } }
/* 縦が短いスマホ：手札を少し小さくして、1画面に収まりやすくする */
@media (max-width: 860px) and (max-height: 720px) { .hand { --cw: 62px } .hand.opp { --cw: 30px } }
#turnInfo .ts { display: none }
@media (max-width: 520px) { .top { flex-wrap: nowrap } .turn { flex: 0 1 auto; flex-wrap: nowrap; gap: 4px } #phases li button, #phases li span { padding: 3px 4px } #actor { font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis } .dock-extra .btn { padding: 2px 8px; min-height: 34px; font-size: 13px } #turnInfo .tl { display: none } #turnInfo .ts { display: inline } #turnInfo { font-family: var(--num); font-weight: 600 } .topbtns .bl { display: none } .topbtns .btn { min-width: 36px; font-size: 16px } }
@media (prefers-reduced-motion: reduce) { .card, .hand .card, .btn, .sheet, .pstrip .lp { transition: none; animation: none } }
/* ================= デザイン v5（ルールブックのサイトに合わせる） =================
   外側の箱：濃い線＋右下にずらした影／中の箱：細い線・影なし／角丸 16・12・10／ボタンは主・副・控えめの3段階 */
.btn { border: 2px solid var(--edge); border-radius: 12px; background: var(--panel); box-shadow: 2px 2px 0 var(--edge); transition: transform .08s, box-shadow .08s, background .15s }
.btn:hover:not(:disabled) { border-color: var(--edge); background: var(--panel-2) }
.btn:active:not(:disabled) { transform: translate(2px, 2px); box-shadow: 0 0 0 var(--edge) }
.btn.primary { background: var(--me); border-color: var(--edge); color: #fff; font-family: var(--display); box-shadow: 3px 3px 0 var(--edge) }
.btn.primary:hover:not(:disabled) { background: color-mix(in srgb, var(--me) 88%, #fff) }
.btn.primary:active:not(:disabled) { transform: translate(3px, 3px) }
.btn.ghost { background: transparent; border: 1.5px solid var(--line); box-shadow: none; color: var(--sub) }
.btn.ghost:active:not(:disabled) { transform: scale(.97) }
.btn.danger { border-color: var(--edge); color: var(--bad) }
.btn.danger.armed { background: var(--bad); color: #fff }
#stopBtn[aria-pressed="true"] { background: var(--accent); border-color: var(--edge); color: var(--accent-ink) }
/* 見出し：サイトと同じ赤い斜めの帯 */
.top { border-bottom: 2px solid var(--line) }
/* 残り表46（12-23）：演出の間・窓を開いている間は、上の帯だけが白く残って見えた（「T7」が白い帯で切れて見える）。その間は帯の背景を暗い色にして、字を明るくする（透明にすると明るい卓の上で字が消えた） */
.droot:is(.fx-busy, .fx-stage, :has(.overlay:not([hidden]):not(.hnb))) .top { background: rgba(8, 16, 36, .82); border-bottom-color: transparent; color: #e8f0ff; transition: background-color .2s ease }
.top h1 { font-weight: 700; font-size: 16px; color: #fff; background: var(--opp); border: 2px solid var(--edge); padding: 1px 12px; box-shadow: 3px 3px 0 var(--edge); transform: skewX(-8deg); margin-left: 4px }
#phases li button, #phases li span { border-radius: 8px; border: 1.5px solid var(--line); font-family: var(--num); letter-spacing: .04em }
#phases li.cur span { background: var(--accent); border: 2px solid var(--edge); color: var(--accent-ink); box-shadow: 2px 2px 0 var(--edge) }
#phases li button { border: 1.5px dashed var(--edge) }
@media (max-width: 440px) { .droot #phases li button { min-width: 44px; min-height: 36px; padding: 3px 6px; font-size: 13px } } /* 上の古い指定（min-width:0）に負けないよう、あとに置く */
/* プレイヤーの帯：左端に寮の色 */
.pstrip { border: 2px solid var(--edge); border-left-width: 8px; border-left-color: var(--me); box-shadow: none; border-radius: 12px }
.pstrip.opp { border-left-color: var(--opp) }
.pstrip .who::before { width: 12px; height: 12px; background: var(--me); border: 2px solid var(--edge) }
.pstrip.opp .who::before { background: var(--opp) }
.pstrip .lp { font-family: var(--num); font-weight: 600; letter-spacing: .02em }
.pstrip .tag { background: var(--accent); border: 1.5px solid var(--edge); color: var(--accent-ink) }
.pstrip.acting { border-color: var(--accent); border-left-color: var(--me); box-shadow: none }
.pstrip.opp.acting { border-left-color: var(--opp) }
/* デュエルマット（緑のまま）を外枠で囲む */
#board { border: 2px solid var(--edge); box-shadow: 4px 4px 0 var(--edge), inset 0 0 0 1px color-mix(in srgb, var(--mat-line) 40%, transparent) }
.pile .cnt { border: 1.5px solid var(--edge); font-family: var(--num); font-weight: 600 }
#board.tilt-play .pile .cnt { visibility: hidden } /* 残り表121（先輩 12-27）：45度の演出の間は山の数字を隠す（画面の外へはみ出していた）。ふだんの角度に戻り終わったら出す */
.badge { border: 1px solid var(--edge) }
/* 操作ドック・パネル・メニュー */
.dock { border: 2px solid var(--edge); border-bottom: none; box-shadow: 0 -2px 0 color-mix(in srgb, var(--edge) 25%, transparent) }
.dock.mine { border-color: var(--edge) }
.panel { border: 2px solid var(--edge); border-radius: 16px; box-shadow: 3px 3px 0 var(--edge) }
#chain { border-color: var(--edge); background: color-mix(in srgb, var(--accent) 18%, var(--panel)) }
#chain li { border-left-color: var(--me) }
#chain li.opp { border-left-color: var(--opp) }
#result { border: 2px solid var(--edge); box-shadow: 3px 3px 0 var(--edge) }
.overlay .box { border: 2px solid var(--edge); box-shadow: 5px 5px 0 var(--edge) }
.box-head h3 { font-family: var(--display); font-weight: 700 }
.menu-grid select { border: 1.5px solid var(--line) }
.opt { border: 1.5px solid var(--line) }
.opt.on { border: 2px solid var(--edge); background: color-mix(in srgb, var(--accent) 30%, var(--panel)); box-shadow: 2px 2px 0 var(--edge) }
.acts .act.go { background: var(--me); border-color: var(--edge); color: #fff }
.acts .info { border: 1.5px solid var(--line) }
#detail h3, .loghead h3, #chain h3 { font-family: var(--display); font-weight: 700 }
#log li.turn { color: var(--me) }

/* ---------- カウンター・ターン数の表示（カードの下寄りに重ねる） ---------- */
.ctr { position: absolute; left: 50%; bottom: 14%; transform: translateX(-50%); z-index: 2; display: inline-flex; align-items: center; gap: 3px; white-space: nowrap;
  background: rgba(22, 18, 40, .88); color: #fff; border: 1.5px solid var(--edge); border-radius: 9px; padding: 1px 5px; font-size: 9px; line-height: 1.3; box-shadow: 1px 1px 0 var(--edge); pointer-events: none; animation: ctrIn .35s ease-out }
.ctr b { font-family: var(--num); font-weight: 600; font-size: 11px }
.ctr small { font-size: 8px; opacity: .85 }
.ctr em { position: absolute; top: calc(100% + 2px); left: 50%; transform: translateX(-50%); font-style: normal; font-size: 8px; background: var(--accent); color: var(--accent-ink); border: 1px solid var(--edge); border-radius: 6px; padding: 0 4px }
.ctr .orbs { display: inline-flex; gap: 2px }
.ctr .orbs i { width: 6px; height: 6px; border-radius: 50%; background: rgba(255, 255, 255, .18); border: 1px solid rgba(201, 167, 255, .55) }
.ctr .orbs i.on { background: radial-gradient(circle at 35% 35%, #fff, #c9a7ff 55%, #7f57d8); border-color: #e9dcff; box-shadow: 0 0 5px #c9a7ff }
/* 残り表33（12-23）：傾けた卓では、フィールドゾーンの列は画面の端から半分外へ出る。数（時計など）を札の真ん中から内側へ伸ばして、画面の中に残す（相手の列は右の端・自分の列は左の端） */
#board[data-tilt] .fz.opp .ctr { left: auto; right: 50%; transform: none } #board[data-tilt] .fz:not(.opp) .ctr { left: 50%; transform: none }
.ctr.turns { background: color-mix(in srgb, var(--accent) 92%, #000); color: var(--accent-ink) }
/* 先輩 12-22「元々のカウンターのUIは手札を閉じた時に反映、通常時はおはじき」：魔力カウンターの数字の帯は、手札を閉じた時（卓を見る形）だけ出す。ふだんは卓の立体のおはじき（lab-table3d.js）が数を見せる */
.droot[data-marbles]:not(.hv-look) .ctr.magic { display: none }
.ctr.magic.ready { animation: ctrIn .35s ease-out, ctrPulse2 1.2s ease-in-out infinite }
@keyframes ctrPulse2 { 50% { box-shadow: 1px 1px 0 var(--edge), 0 0 10px #c9a7ff } }
.ctr.turns.ready { background: #ff8ad8; color: #2a0b22; animation: ctrIn .35s ease-out, ctrPulse 1.4s ease-in-out infinite }
.ctr.sarco { bottom: auto; top: 6px; background: #d9b44a; color: #2a1d04 }
.card.def .ctr { transform: translateX(-50%) rotate(-90deg) }
@keyframes ctrIn { from { transform: translateX(-50%) scale(.4); opacity: 0 } to { transform: translateX(-50%) scale(1); opacity: 1 } }
@keyframes ctrPulse { 50% { box-shadow: 1px 1px 0 var(--edge), 0 0 10px #ff8ad8 } }
.hand .ctr, .fan-area .ctr, .pilelist .ctr { display: none }
/* カウンターの帯がカードの幅より長い時（5つの玉など）は、はみ出して見せる */
.zone .card:has(> .ctr) { overflow: visible }

/* ===== 盤面のカード（案A4）：実物風・色を濃く・攻守の数字を大きく。1em ＝ カードの幅の1/8（マスの幅から計算） ===== */
#board .zone { container-type: inline-size }
/* No.37：演出の写し（盤面にあったカード）は、マスと同じ大きさの枠ごと作る（盤面のマスと同じ container-type: size）。枠そのものは見せない */
.late-layer > .zone.fly-zone, .fly-layer > .zone.fly-zone { border-color: transparent; background: none; outline: none; box-shadow: none; aspect-ratio: auto; container-type: size; pointer-events: none }
:is(#board, .fly-layer) .zone > .card:not(.back) { font-size: 9cqi; padding: 0; border-radius: .09em; border: .035em solid #0d0b09; overflow: hidden;
  box-shadow: 0 .08em .22em rgba(0,0,0,.7), inset 0 0 0 .05em rgba(255,255,255,.22), inset 0 0 .3em rgba(0,0,0,.6) }
:is(#board, .fly-layer) .zone > .card:not(.back)::before { background: repeating-linear-gradient(115deg, rgba(255,255,255,.06) 0 .03em, transparent .03em .09em), repeating-linear-gradient(25deg, rgba(0,0,0,.1) 0 .025em, transparent .025em .11em), linear-gradient(160deg, rgba(255,255,255,.18), transparent 40%, rgba(0,0,0,.3)) }
:is(#board, .fly-layer) .zone > .card.f-normal { background: linear-gradient(160deg, #d29a2e, #a8700f 60%, #7d5206) }
:is(#board, .fly-layer) .zone > .card.f-effect { background: linear-gradient(160deg, #d0601c, #a2420b 60%, #782e05) }
:is(#board, .fly-layer) .zone > .card.f-ritual { background: linear-gradient(160deg, #3f7fd6, #1f55a8 60%, #143c7d) }
:is(#board, .fly-layer) .zone > .card.f-fusion { background: linear-gradient(160deg, #8a46c8, #62269c 60%, #461974) }
:is(#board, .fly-layer) .zone > .card.f-spell { background: linear-gradient(160deg, #109f80, #056b55 60%, #03503f) }
:is(#board, .fly-layer) .zone > .card.f-trap { background: linear-gradient(160deg, #b8247a, #8a0f57 60%, #650a40) }
/* 名前の板 */
:is(#board, .fly-layer) .zone > .card:not(.back) .top { display: flex; left: 5%; right: 5%; top: 3.6%; height: 9.2%; padding: 0 .08em 0 .1em; gap: .05em; align-items: center; border-radius: .03em; border: .02em solid rgba(0,0,0,.7);
  background: linear-gradient(180deg, rgba(255,236,190,.55), rgba(255,220,150,.15) 45%, rgba(0,0,0,.12) 55%, rgba(255,220,150,.2)); box-shadow: inset 0 0 .06em rgba(0,0,0,.4) }
:is(#board, .fly-layer) .zone > .card:not(.back) .top .n { font-family: 'Shippori Mincho B1', var(--body), serif; font-weight: 800; font-size: calc(.5em * min(1, 11.5 / var(--nl, 1))); line-height: 1; color: #151210; letter-spacing: -.02em; white-space: nowrap; overflow: hidden; text-overflow: clip; display: block }
:is(#board, .fly-layer) .zone > .card.f-spell .top .n, :is(#board, .fly-layer) .zone > .card.f-trap .top .n { color: #fff; text-shadow: 0 .03em 0 rgba(0,0,0,.7) }
/* 属性：金の輪に色の玉と一文字 */
:is(#board, .fly-layer) .zone > .card:not(.back) .at { width: 2.5em; height: 2.5em; line-height: 2.5em; font-size: .29em; padding: 0; border: none; border-radius: 50%; flex: none; text-align: center; color: #fff; font-weight: 800; text-shadow: 0 0 .25em #000;
  box-shadow: 0 0 0 .16em #e8bd55, 0 0 0 .26em #3a2706, inset .1em .14em .2em rgba(255,255,255,.55), inset -.1em -.14em .28em rgba(0,0,0,.5) }
/* レベルの星 */
:is(#board, .fly-layer) .zone > .card:not(.back) .lv { display: flex; right: 6%; top: 14%; height: 5.4%; gap: .035em; align-items: center }
:is(#board, .fly-layer) .zone > .card:not(.back) .lv i { width: .38em; height: .38em; border: none; border-radius: 0; background: radial-gradient(circle at 40% 35%, #ffd36a, #e0500c 55%, #7a1d04); clip-path: polygon(50% 0,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%) }
/* 魔法・罠の種類の行 */
:is(#board, .fly-layer) .zone > .card:not(.back) .sp { display: block; right: 6%; top: 13.6%; font-size: .36em; font-weight: 800; color: #fff; text-shadow: 0 .04em 0 rgba(0,0,0,.6); white-space: nowrap; letter-spacing: 0 }
/* イラスト：額縁＋属性の色の光＋種族の紋 */
:is(#board, .fly-layer) .zone > .card:not(.back) .art { left: 11.5%; right: 11.5%; top: 20.4%; border: .01em solid #2a1f14; font-size: 3.1em; overflow: hidden; font-family: 'Shippori Mincho B1', var(--display), serif; font-weight: 800;
  color: color-mix(in srgb, var(--atc, #fff) 30%, #fff); text-shadow: 0 .02em .03em rgba(0,0,0,.85), 0 0 .06em var(--atc, #fff);
  box-shadow: 0 0 0 .016em rgba(255,255,255,.55), 0 0 0 .025em rgba(0,0,0,.45), inset 0 0 .11em rgba(0,0,0,.75);
  background: radial-gradient(70% 60% at 50% 38%, var(--atc, #6a6e7e), color-mix(in srgb, var(--atc, #6a6e7e) 85%, #000) 45%, #06070c 100%) }
:is(#board, .fly-layer) .zone > .card:not(.back) .art::before { content: ""; position: absolute; inset: 0; background: linear-gradient(125deg, transparent 35%, rgba(255,255,255,.22) 47%, transparent 58%) }
/* 説明の欄（魔法・罠）：羊皮紙 */
:is(#board, .fly-layer) .zone > .card:not(.back) .tb { left: 5%; right: 5%; top: 77.2%; bottom: 3.8%; border: .025em solid #5d4a2f; border-radius: .02em; background: linear-gradient(180deg, #e8d6ad, #cdb27c); box-shadow: inset 0 0 .08em rgba(0,0,0,.35); padding: .05em .1em; font-size: .28em; color: #1a1408 }
:is(#board, .fly-layer) .zone > .card:not(.back) .tb b { display: block; font-family: 'Shippori Mincho B1', var(--body), serif; font-weight: 800; white-space: nowrap; overflow: hidden }
/* モンスター：説明の欄をまるごと、金の縁の黒い数字の欄にする（攻撃力を大きく、守備力を小さく） */
:is(#board, .fly-layer) .zone > .card:not(.back):not(.f-spell):not(.f-trap) .tb { display: flex; align-items: center; justify-content: center; padding: 0; font-size: 1em; border: .025em solid #e8bd55;
  background: linear-gradient(180deg, #2a1d0c, #100a04); box-shadow: inset 0 .04em 0 rgba(255,236,190,.3), inset 0 0 .12em rgba(0,0,0,.7) }
:is(#board, .fly-layer) .zone > .card:not(.back):not(.f-spell):not(.f-trap) .tb > b { display: none }
:is(#board, .fly-layer) .zone > .card:not(.back) .tb .ad { position: static; border: none; display: flex; align-items: center; justify-content: center; gap: .08em; font-family: var(--num); font-weight: 700; line-height: 1; letter-spacing: -.03em; text-shadow: none; white-space: nowrap; font-size: 1em }
:is(#board, .fly-layer) .zone > .card:not(.back) .tb .ad i { display: none }
:is(#board, .fly-layer) .zone > .card:not(.back) .tb .ad > span:first-child { font-size: 1.5em; color: #fff3d4; text-shadow: 0 0 .1em rgba(255,200,90,.5) }
@media (min-width: 861px) { :is(#board, .fly-layer) .zone > .card:not(.back) .tb .ad { font-size: 1.5em } }   /* 残り表42番（12-23）：PCで、場の札の攻守の数字が小さすぎる（約4.7px）。PCだけ1.5倍にする（スマホは変えない） */
@media (max-width: 860px) { :is(#board, .fly-layer) .zone > .card:not(.back) .tb .ad { font-size: 1.25em } }   /* 残り表61番（12-23）：スマホ(390)で場の札の攻守の数字が約5pxで読めなかった（ラーの上がった数字など）。PCの約1.5倍と同じ考えで、スマホは約1.25倍（札の幅に収まる範囲） */
.droot :is(#board, #tray, #hand0, canvas.hand3d, #ovBar, .dock, .overlay) { -webkit-user-select: none; user-select: none } .droot .overlay > .box { -webkit-user-select: text; user-select: text }   /* 12-24 CODE：PCで手札・卓からドラッグすると、窓の文が選ばれて青くなった。ドラッグを始めた所が卓・手札・下のボタン・窓の後ろの暗い所なら選びを始めない（窓の中から始めれば文は選べる） */
:is(#board, .fly-layer) .zone > .card:not(.back) .tb .ad > span:last-child { font-size: 1em; color: #cdb27c }
:is(#board, .fly-layer) .zone > .card:not(.back) .tb .ad > span:last-child::before { content: "/"; color: #8a7650; margin-right: .06em; font-size: .85em }
:is(#board, .fly-layer) .zone > .card:not(.back) .tb .ad .up { color: #8dffb0 !important } :is(#board, .fly-layer) .zone > .card:not(.back) .tb .ad .dn { color: #ff9a9a !important }
/* 守備表示：守備力だけを青白く大きく */
:is(#board, .fly-layer) .zone > .card.def:not(.back) .tb .ad > span:first-child { display: none }
:is(#board, .fly-layer) .zone > .card.def:not(.back) .tb .ad > span:last-child { font-size: 1.6em; color: #bfe0ff; text-shadow: 0 0 .1em rgba(120,180,255,.55) }
:is(#board, .fly-layer) .zone > .card.def:not(.back) .tb .ad > span:last-child::before { content: "DEF"; font-size: .34em; color: #e8bd55; margin-right: .12em; letter-spacing: .02em }
/* 守備表示（横向き）：カードの長い辺がマスの幅に収まる大きさにする（隣のマスにはみ出さない） */
:is(#board, .fly-layer) .zone > .card.def { width: 64% }
:is(#board, .fly-layer) .zone > .card.def:not(.back) { font-size: 8cqi }

/* ---------- 演出に合わせたプレイマットの柄（盤面の地だけが変わり、カードを置く枠は残る） ---------- */
#board { position: relative }
#board .row { position: relative; z-index: 1 }
.field-sky { position: absolute; inset: 0; width: 100%; height: 100%; border-radius: 14px; pointer-events: none; z-index: 0 }
#board.field-on .zone:not(.void) { background: rgba(0, 0, 0, .1) }
.mat-skin { position: absolute; inset: 0; width: 100%; height: 100%; border-radius: 14px; pointer-events: none; z-index: 0 }
#board .zone { transition: background .35s }
#board.skin-on .zone:not(.void) { background: rgba(0, 0, 0, .16); border-color: rgba(255, 255, 255, .45) }


/* ===== 盤面（EXモンスターゾーンなし）：7列 × 半分の高さの段 10段。端の列は真ん中の列と半分ずつずれる ===== */
#board { grid-template-columns: .74fr repeat(5, minmax(0, 1fr)) .74fr; grid-template-rows: repeat(10, var(--hr, 34px)); gap: 3px 4px; align-content: center }
#board > .zone { aspect-ratio: auto; height: auto; min-height: 0; container-type: size; position: relative; z-index: 1 }
:is(#board, .fly-layer) > .zone > .card { width: min(92cqw, 94cqh * 59 / 86); font-size: calc(min(92cqw, 94cqh * 59 / 86) / 8) }
:is(#board, .fly-layer) > .zone > .card.def { width: min(64cqw, 92cqh); font-size: calc(min(64cqw, 92cqh) / 8) }
:is(#board, .fly-layer) > .zone > .card:not(.back) { font-size: calc(min(92cqw, 94cqh * 59 / 86) / 8 * .9) }
:is(#board, .fly-layer) > .zone > .card.def:not(.back) { font-size: calc(min(64cqw, 92cqh) / 8 * .9) }
/* 斜めの盤面（web/board-tilt.js）：マスの並びと枠を3Dデモと同じに */
.droot:has(#board[data-tilt]) { overflow-x: clip }
#board[data-tilt] > .zone { --c: 0; background: transparent; border-style: solid; border-color: rgba(92, 140, 120, .9) !important; border-radius: 0; box-shadow: inset 0 0 0 1px rgba(92, 140, 120, .9); translate: calc(var(--c) * var(--tx, 0px)) var(--ry, 0px) }
#board[data-tilt] > :is(.mz, .st):not(.opp) { --ry: var(--ty, 0px) }
#board[data-tilt] > :is(.mz, .st).opp { --ry: calc(-1 * var(--ty, 0px)) }
#board[data-tilt] > :is(.mz, .st):is(:not(.opp)[data-zone$=":0"], .opp[data-zone$=":4"]) { --c: -2 }
#board[data-tilt] > :is(.mz, .st):is(:not(.opp)[data-zone$=":1"], .opp[data-zone$=":3"]) { --c: -1 }
#board[data-tilt] > :is(.mz, .st):is(:not(.opp)[data-zone$=":3"], .opp[data-zone$=":1"]) { --c: 1 }
#board[data-tilt] > :is(.mz, .st):is(:not(.opp)[data-zone$=":4"], .opp[data-zone$=":0"]) { --c: 2 }
#board[data-tilt] > :is(.pile.opp:not([data-pile$=":extra"]), .pile:not(.opp)[data-pile$=":extra"], .fz:not(.opp)) { translate: calc(-1 * var(--tp, 0px)) 0 }
#board[data-tilt] > :is(.pile:not(.opp):not([data-pile$=":extra"]), .pile.opp[data-pile$=":extra"], .fz.opp) { translate: var(--tp, 0px) 0 }
#board[data-tilt] > .zone.pile::before { content: ""; position: absolute; inset: -5px calc(-5px - var(--hr, 0px)) -5px calc(-5px - var(--hl, 0px)) } /* 残り表221（12-31）：山の押せる所を外へ5px広げ、画面からはみ出した山・細い山は、画面の内側へ --hl・--hr だけ広げる（web/board-tilt.js keepTags。見た目は変えない） */
/* フィールド魔法の枠：何も置いていない時も、ほかの枠と同じに見せる（先輩 12-16） */
#board > .zone.opp:not(.pile) { border-color: color-mix(in srgb, var(--mat-line) 60%, var(--opp) 40%) }
@media (max-width: 860px) {
  /* スマホ：盤面は手札の開け閉めに関係なく、画面の端から端まで、上のLPから下のボタンまで（手札は盤面の下の方に重ねて出す） */
  .table { padding-bottom: calc(var(--dock-h, 76px) + 8px) }
  #board { width: 100vw; max-width: none; margin-left: calc(50% - 50vw); border-radius: 0; border-left: none; border-right: none; box-shadow: none;
    height: var(--board-h, auto); padding: 4px 3px; gap: 3px; grid-template-rows: repeat(10, minmax(0, 1fr)) }
  /* 「下にスワイプでしまう」：手札の扇の左上に、扇の傾きに合わせて */
  .tray-handle { justify-content: flex-start; padding-left: 18px; height: 20px; transform: rotate(-7deg) translateY(10px); transform-origin: left center; position: relative; z-index: 2 }
  .tray-handle .grip { width: 24px }
}
/* 自分のデッキの一覧：同じカードの枚数 */
.deck-g { position: relative; display: inline-block }
.deck-n { position: absolute; right: -4px; bottom: -4px; z-index: 3; background: var(--accent); color: var(--accent-ink); border: 1.5px solid var(--edge); border-radius: 999px; font-family: var(--num); font-size: 12px; padding: 0 6px; line-height: 1.5 }
/* ===== スマホの手札の操作：矢印で置く ===== */
@media (max-width: 860px) {
  #hand0 .card.sel { transform: translate(var(--tx, 0px), calc(var(--ty, 0px) - 30px)) rotate(0deg) scale(1.08); z-index: 40;
    box-shadow: 0 0 0 3px var(--accent), 0 0 22px 6px color-mix(in srgb, var(--accent) 70%, transparent); outline: none }
  /* 選んだカードを長押し中：手札はそのまま、選んだカードは指についてくる（元の場所は薄く） */
  #hand0.aiming .card:not(.sel) { opacity: .7 }
  #hand0.aiming .card.sel { opacity: .15 }
}
.aim-layer { position: fixed; inset: 0; z-index: 35; touch-action: none }
.aim-layer svg { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; overflow: visible }
/* 先輩 12-21：矢印は細く長く、分かりやすく（置く・攻撃・対象の3つとも）。細い線＋長い点線＋白いふち＋細長い矢じり */
.aim-layer svg path { fill: none; stroke: var(--accent); stroke-width: 2; stroke-linecap: round; stroke-dasharray: 14 7; filter: drop-shadow(0 0 1.5px rgba(255,255,255,.95)) drop-shadow(0 0 5px rgba(0,0,0,.75)); animation: aimDashL .7s linear infinite }
@keyframes aimDashL { to { stroke-dashoffset: -21 } }
.aim-layer svg marker path { fill: var(--accent); stroke: none; animation: none }
@keyframes aimDash { to { stroke-dashoffset: -13 } }
.aim-tip { position: absolute; left: 50%; top: 8px; transform: translateX(-50%); background: rgba(10,14,20,.82); color: #fff; font-size: 12px; font-weight: 700; padding: 4px 12px; border-radius: 999px; white-space: nowrap; pointer-events: none }
.aim-tip:empty { display: none }
.aim-ghost { position: fixed; width: 72px; font-size: 9px; transform: translate(-50%, -70%) rotate(-5deg); pointer-events: none; z-index: 2;
  box-shadow: 0 0 0 3px var(--accent), 0 0 24px 8px color-mix(in srgb, var(--accent) 65%, transparent), 0 10px 20px rgba(0,0,0,.5) }
.aim-act { position: absolute; left: 50%; bottom: calc(var(--dock-h, 76px) + 150px); transform: translateX(-50%); white-space: nowrap; max-width: calc(100vw - 32px); overflow: hidden; text-overflow: ellipsis }
#board .zone.aim-ok { outline: 2px dashed var(--accent); outline-offset: -2px; background: color-mix(in srgb, var(--accent) 16%, transparent) }
#board .zone.aim-hover { outline-style: solid; outline-width: 3px; box-shadow: 0 0 16px 4px color-mix(in srgb, var(--accent) 70%, transparent) }
.place-layer { position: fixed; inset: 0; z-index: 35; background: rgba(4,10,8,.3); touch-action: none }
.place-ghost { position: fixed; transform: translate(-50%, -50%); pointer-events: none; box-shadow: 0 0 0 3px var(--accent), 0 0 20px 6px color-mix(in srgb, var(--accent) 65%, transparent); transition: transform .2s }
.place-ghost.def { transform: translate(-50%, -50%) rotate(90deg) }
.atk-chip { position: fixed; transform: translateX(-50%); background: var(--panel); color: var(--ink); border: 2px solid var(--edge); border-radius: 12px; padding: 5px 12px; display: grid; gap: 1px; text-align: center; white-space: nowrap; max-width: calc(100vw - 24px); pointer-events: none; box-shadow: 0 6px 16px rgba(0,0,0,.4) }
.atk-chip b { font-family: var(--display); font-size: 15px }
.atk-chip small { font-size: 11px; color: var(--sub) }
.atk-chip.win { border-color: #3fae6a } .atk-chip.win b { color: #3fae6a }
.atk-chip.lose { border-color: #d65a5a } .atk-chip.lose b { color: #d65a5a }
.atk-chip.unk b { color: var(--accent) }
.atk-chip .atk-how { color: var(--ink); font-weight: 700 }
#board .atk-src { filter: drop-shadow(0 0 10px var(--accent)) }
.atk-hover { outline: 3px solid #d65a5a; outline-offset: 2px; box-shadow: 0 0 18px 4px rgba(214,90,90,.6) }
#speech.long .speech-text { font-size: clamp(1.05rem, 4.6vw, 1.7rem) }
#speech.long { animation-duration: 3.7s }
.phase-cue { position: fixed; left: 50%; top: 30%; transform: translate(-50%, -50%); z-index: 44; pointer-events: none; display: grid; justify-items: center; gap: 2px; padding: 8px 26px; border-radius: 14px; background: rgba(10,14,20,.78); border: 2px solid #e0787c; color: #fff; animation: phaseCue 1.5s ease forwards }
.phase-cue small { font-size: 11px; letter-spacing: .1em; color: #e0787c; font-weight: 700 }
.phase-cue b { font-family: var(--display); font-size: clamp(1.2rem, 5.5vw, 1.8rem); white-space: nowrap }
@keyframes phaseCue { 0% { opacity: 0; transform: translate(-50%, -50%) scale(.9) } 15% { opacity: 1; transform: translate(-50%, -50%) scale(1) } 80% { opacity: 1 } 100% { opacity: 0; transform: translate(-50%, -60%) } }
.tg-layer { position: fixed; inset: 0; width: 100vw; height: 100vh; z-index: 33; pointer-events: none; overflow: visible }
.tg-line { fill: none; stroke-width: 2; stroke-dasharray: 14 7; stroke-linecap: round; animation: aimDashL .7s linear infinite; filter: drop-shadow(0 0 1.5px rgba(255,255,255,.95)) drop-shadow(0 0 5px rgba(0,0,0,.75)) }
.tg-line.opp, .tg-ring.opp { stroke: #ff6b6b } .tg-head.opp { fill: #ff6b6b }
.tg-line.me, .tg-ring.me { stroke: var(--accent) } .tg-head.me { fill: var(--accent) }
.tg-ring { fill: none; stroke-width: 3; stroke-dasharray: 6 4; animation: aimDash .6s linear infinite }
/* ダメージの数字（動かさずに少しの間だけ出す） */
.dmg-num { position: fixed; transform: translate(-50%, -50%); z-index: 34; pointer-events: none; color: #ff6b6b; font: 700 34px/1 Oswald, var(--display, sans-serif); -webkit-text-stroke: 4px #1a0a0a; paint-order: stroke fill }
.droot:has(.fx-banner.win, .fx-banner.lose) .dmg-num { opacity: 0; transition: opacity .25s ease-out } /* 170番（画面係X 12代目 12-27）：決着の帯「あなたの負け…」が出たら、最後のダメージの数字は帯の真ん中に重ねず、すっと消す（数字は帯の前に0.4〜0.5秒だけ出ている） */
.droot.end-wait .dock-status { visibility: hidden } /* 170番：決着の帯・最後のセリフの間は、PCの手札の上の札「あなたの負け／あなたのLPが0になった」を出さない（帯と同じことを同時に言う。結果の窓が同じことを言う。#result と同じ扱い） */
.fan-layer.topreveal { justify-content: center; overflow: hidden }
.topreveal .fan-head { background: rgba(0,0,0,.6); border-radius: 10px; padding: 6px 12px }
.fan-layer.topreveal > .fan-head { margin-top: auto }
.fan-layer.topreveal > .fan-btns { margin-bottom: auto }
.topreveal .fan-head, .topreveal .hb-row, .topreveal .fan-btns, .topreveal .fan-info { position: relative; z-index: 1 }
.hb-row { display: flex; gap: clamp(10px, 3vw, 22px); justify-content: center; align-items: center; margin: 22px 0 }
.hb-card { position: relative; width: clamp(92px, 27vw, 150px); aspect-ratio: 59 / 86; perspective: 900px; cursor: pointer; display: block }
.hb-flip { position: absolute; inset: 0; transform-style: preserve-3d; transform: rotateY(180deg); transition: transform .45s cubic-bezier(.3,.7,.3,1) }
.hb-flip.up { transform: rotateY(0deg) }
.hb-flip > .hb-face, .hb-flip > .hb-back { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; backface-visibility: hidden; -webkit-backface-visibility: hidden; box-shadow: 0 10px 24px rgba(0,0,0,.55) }
.hb-flip > .hb-face { font-size: clamp(11px, 3.3vw, 18px) }
.hb-flip > .hb-back { transform: rotateY(180deg) }
.hb-card:hover .hb-flip.up, .hb-card.peek .hb-flip.up { transform: translateY(-8px) }
.hb-card.peek .hb-face { box-shadow: 0 0 0 3px #ffe08a, 0 0 24px 6px rgba(255,224,138,.6) }
.btn.act-card { color: #fff; font-weight: 800; border: 2px solid var(--edge); box-shadow: 0 0 0 2px rgba(255,255,255,.12), 0 4px 12px rgba(0,0,0,.35); animation: actGlow 1.6s ease-in-out infinite }
.btn.act-card.k-trap { background: linear-gradient(160deg, #c2307f, #7d0d52) }
.btn.act-card.k-spell { background: linear-gradient(160deg, #18a585, #06654f) }
.btn.act-card.k-mon { background: linear-gradient(160deg, #d8692a, #8f3d0c) }
@keyframes actGlow { 0%, 100% { filter: brightness(1) } 50% { filter: brightness(1.18) } }
#board .zone.zone-pick { outline: 3px dashed var(--accent); outline-offset: -3px; box-shadow: 0 0 16px 4px color-mix(in srgb, var(--accent) 60%, transparent); animation: zonePick 1s ease-in-out infinite; cursor: pointer }
@keyframes zonePick { 0%, 100% { filter: brightness(1) } 50% { filter: brightness(1.35) } }
.zone-tip { position: fixed; left: 50%; top: calc(env(safe-area-inset-top, 0px) + 96px); transform: translateX(-50%); z-index: 36; background: rgba(10,14,20,.88); color: #fff; font-weight: 800; font-size: 14px; padding: 8px 16px; border-radius: 999px; border: 2px solid var(--accent); white-space: normal; max-width: calc(100vw - 24px); width: max-content; text-align: center; display: grid; gap: 1px; pointer-events: none }
/* No.19：盤面の上で直接選ぶカード（光る・選んだら色が変わる） */
#board .fp-on { outline: 3px dashed var(--accent); outline-offset: 2px; box-shadow: 0 0 14px 4px color-mix(in srgb, var(--accent) 60%, transparent); animation: zonePick 1s ease-in-out infinite; cursor: pointer }
#board .fp-sel { outline: 3px solid var(--me); outline-offset: 2px; box-shadow: 0 0 16px 5px color-mix(in srgb, var(--me) 70%, transparent) }
/* 先輩 12-21：選べる所に浮くダイヤの印（web/pickmark.js）。マス・札・窓の札そのものの子なので、盤と一緒に傾く・動く */
/* 立体の結晶：pickmark.js が連番の絵を作ると --pm-on/--pm-sel・--pm-w 等が入り、回る結晶になる。入る前（または作れない端末）は、下の平らなダイヤのまま */
.fan-area .card.picked > .pm { filter: drop-shadow(0 0 6px var(--pm-sel-glow, var(--me))) drop-shadow(0 2px 2px rgba(0,0,0,.55)); animation: none }
.fan-area .card.picked > .pm > i { background-image: var(--pm-sel, linear-gradient(135deg, #fff 0%, #bfe4ff 30%, var(--me) 100%)) }
.fan-area .card > .pm { top: calc(var(--pm-top, -30px) + 14px) }
.pm { position: absolute; left: 50%; top: var(--pm-top, -30px); width: var(--pm-w, 24px); height: var(--pm-h, 31px); margin-left: calc(var(--pm-w, 24px) / -2); z-index: 7; pointer-events: none; filter: drop-shadow(0 0 6px var(--pm-on-glow, var(--accent))) drop-shadow(0 2px 2px rgba(0,0,0,.55)); animation: pmBob 1.1s ease-in-out infinite }
.pm > i { display: block; width: 100%; height: 100%; clip-path: var(--pm-clip, polygon(50% 0, 100% 50%, 50% 100%, 0 50%)); background-color: transparent; background-image: var(--pm-on, linear-gradient(135deg, #fff 0%, #ffe08a 28%, var(--accent) 62%, #6a3bd6 100%)); background-repeat: no-repeat; background-size: var(--pm-bs, auto); animation: var(--pm-spin, none) }
.pm.sel { filter: drop-shadow(0 0 6px var(--pm-sel-glow, var(--me))) drop-shadow(0 2px 2px rgba(0,0,0,.55)); animation: none }
.pm.sel > i { background-image: var(--pm-sel, linear-gradient(135deg, #fff 0%, #bfe4ff 30%, var(--me) 100%)) }
@keyframes pmBob { 0%, 100% { transform: translateY(0) } 50% { transform: translateY(-6px) } }
/* 残り表130（先輩 12-25 iPhone「ダイヤがまだ透けてる」「小さく立体的にして」・画面係Y・130b）：盤のマスのダイヤは、マスの上へはみ出させず、マスの中に置く。
   盤は preserve-3d なので、iPhone はマスどうしの重なりを奥行きで決める。はみ出した所が上の段の札と重なると、その札の裏に潜っていた。マスの中なら、ほかのマスと重ならず、奥行きの順に頼らない（マスの中の重なりは z-index のまま）。
   大きさは札の幅の約3分の1（マスの cqw）。上の端から3px、揺れは下へ3pxまで（マスの外へ出ない）。光と影は結晶の絵そのもの（pickmark.js）に描いてあるので、filter は使わない */
#board > .zone > .pm { top: 3px; width: 38cqw; height: calc(38cqw * 4 / 3); margin-left: -19cqw; animation: pmBobIn 1.4s ease-in-out infinite }
@keyframes pmBobIn { 0%, 100% { transform: translateY(0) } 50% { transform: translateY(3px) } }
.pm, .pm.sel, .fan-area .card.picked > .pm { filter: none }
@keyframes pmSpin { from { background-position: 0 0 } to { background-position: var(--pm-end, -720px) 0 } }
@media (prefers-reduced-motion: reduce) { .pm, .pm > i { animation: none } }
/* 先輩 12-24「ダイヤが枠より下になっているのを修正。」・「青い枠が被っている」（iPhone）：盤が立体（preserve-3d）の時、iPhone は z-index ではなく奥行きで重なりを決めるので、
   上の段のマスの枠・札が、下の段のマスから上へ浮くダイヤ・光る枠の上に描かれていた。印や光る枠の付いたマスだけ、ほんの少しだけ手前（translateZ）へ出す。画面で下の段ほど手前（--zr）。
   平らな盤の時は z-index で同じ順にする。どちらも盤（#board）の中だけの順（盤のマス ＜ 印・枠 ＜ 手札・扇 ＜ 窓）。即時修正担当 */
#board > .st.opp { --zr: 1 } #board > .mz.opp { --zr: 2 } #board > .mz:not(.opp) { --zr: 3 } #board > .st:not(.opp) { --zr: 4 }
#board > :is(.opp[data-pile$=":deck"], .opp[data-pile$=":extra"]) { --zr: 0 } #board > :is(.opp[data-pile$=":gy"], .fz.opp) { --zr: 1 } #board > [data-pile$=":banished"] { --zr: 2 }
#board > :is(.fz:not(.opp), :not(.opp)[data-pile$=":gy"]) { --zr: 3 } #board > :is(:not(.opp)[data-pile$=":extra"], :not(.opp)[data-pile$=":deck"]) { --zr: 4 }
#board > .zone:is(.pm-host, .zone-pick, .aim-ok, .aim-hover, :has(> .card:is(.fp-on, .fp-sel, .can, .sel, .atk-src))) { z-index: calc(2 + var(--zr, 0)); transform: translateZ(calc(.25px + var(--zr, 0) * .25px)) }
/* 残り表174（即時修正担当 12-28・WebKit）：置き場（デッキ・EX・墓地・除外）の数字と名前は、画面の外へはみ出さないよう隣のマスの上へ寄せてある（board-tilt.js keepTags）。
   隣のマスが選べる・光る時に手前へ出ると、寄せた数字がそのマスの札の裏になっていた。置き場は、光るマス（いちばん手前で 1.25px・z-index 6）より少しだけ手前に置く（見た目は変わらない。置き場の札がほかのマスへ重なる所は無い） */
#board > .zone.pile { z-index: 7; transform: translateZ(1.5px) }
/* 同じ形で、盤のいちばん下の段（手前に傾いた所）が手札の上に描かれないよう、手札の台と手札の厚みの面を奥行きでも盤より前に置く（見た目は変わらない） */
.droot.hn-on :is(#tray, canvas.hand3d) { translate: 0 0 400px }
/* CODE 13:00 の決め：相手の手札の扇（.hn-ofan）が、相手の列の選べるダイヤ・札を隠す。相手の列から選ぶ間だけ、扇を薄くして、選べる物を先に見せる（扇の場所・形は変えない） */
.droot:has(#board > .opp:is(.pm-host, .zone-pick, .aim-ok), #board > .opp > .card:is(.fp-on, .fp-sel, .atk-src)) .hn-ofan { opacity: .28; transition: top .45s cubic-bezier(.2,.9,.25,1), opacity .2s }
.zone-tip.top-line { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 2px 12px; left: 332px; transform: none; max-width: max(380px, calc(100vw - 332px - 160px)); padding: 5px 18px; z-index: 60 }
.zone-tip.top-line small { overflow-wrap: anywhere }
.dock.pc-pend .dock-status { visibility: hidden } /* 残り表100：PCで自分が選ぶ間、卓の下の案内は出さない（右の欄に同じ案内） */
.zone-tip .fp-btns { display: flex; gap: 8px; justify-content: center; margin-top: 6px }
.zone-tip .fp-btns .btn { min-height: 36px; pointer-events: auto }
.zone-tip .fp-btns .btn:not(.primary) { color: #fff; background: rgba(255,255,255,.08); border-color: rgba(255,255,255,.55); font-weight: 800; min-width: 120px } /* 残り表95：［選ばない］が白い地に白い文字で読めなかった。手札の扇の［ひとつ戻す］と同じ、暗い帯の上の白い文字・白い枠 */
.zone-tip b { font-size: 14px } .zone-tip small { font-size: 11px; font-weight: 600; opacity: .85; overflow-wrap: anywhere }
.mill-layer { position: fixed; inset: 0; z-index: 30; background: rgba(6,14,10,.55); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; pointer-events: none }
.mill-head { display: grid; justify-items: center; gap: 2px; color: #fff; text-align: center }
.mill-head b { font-family: var(--display); font-size: clamp(1rem, 4.6vw, 1.4rem) }
.mill-head span { font-size: 12px; opacity: .8 }
.mill-row { display: flex; gap: 10px; justify-content: center }
.mill-row .mill-card { position: relative; flex: none; box-shadow: 0 10px 22px rgba(0,0,0,.5) }
#pileBox.pile-fan { width: min(96vw, 640px); max-width: none; overflow: hidden }
.pile-car { --pw: clamp(130px, 44vw, 210px); display: flex; overflow-x: auto; overflow-y: hidden; scroll-snap-type: x mandatory; padding: 26px calc(50% - var(--pw) / 2) 30px; margin: 0 -14px; touch-action: pan-x; overscroll-behavior: contain; scrollbar-width: none; -webkit-overflow-scrolling: touch }
.pile-car::-webkit-scrollbar { display: none }
.pile-it { flex: none; width: var(--pw); margin: 0 calc(var(--pw) * -.18); scroll-snap-align: center; position: relative; transform: translateY(var(--y, 0px)) rotate(var(--r, 0deg)) scale(var(--k, 1)); transform-origin: 50% 120%; transition: transform .08s linear }
.pile-it .pile-face { position: relative; display: block; width: 100%; font-size: calc(var(--pw) / 8); box-shadow: 0 10px 24px rgba(0,0,0,.5) }
.pile-it.on .pile-face { box-shadow: 0 0 0 3px #ffe08a, 0 12px 28px rgba(0,0,0,.55) }
.pile-info { display: block; padding: 8px 4px 0; height: clamp(140px, 26vh, 220px); overflow-y: auto; overscroll-behavior: contain } /* どのカードでも同じ高さ（長い効果はこの中でスクロール） */
.pile-info b, .pile-info small { display: block }
.pile-info b { font-family: var(--display); font-size: 16px } .pile-info small { color: var(--sub); font-size: 12px } .pile-info p { margin: 4px 0 0; font-size: 13px; line-height: 1.6 }
.pile-tip { margin: 0 }
.fx-banner.with-draw { position: fixed; top: 20%; z-index: 40; pointer-events: none }
#setup .su-box { width: min(94vw, 520px); max-height: 88vh; overflow-y: auto; touch-action: pan-y } /* 横に払うとページを移る（No.5）：横の動きはブラウザに取られないように */
.su-head { display: flex; align-items: center; gap: 8px; margin-bottom: 4px }
.su-head b { font-family: var(--display); font-size: 15px; flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis }
.su-x { width: 36px; height: 36px; border-radius: 10px; border: 1.5px solid var(--line); background: transparent; color: var(--ink); font-size: 18px; cursor: pointer; flex: none }
.su-dots { display: flex; gap: 3px; flex: none }
.su-dots i { width: 6px; height: 6px; border-radius: 50%; background: var(--line) }
.su-dots i.done { background: color-mix(in srgb, var(--accent) 50%, var(--line)) }
.su-dots i.on { background: var(--accent); width: 12px; border-radius: 3px }
.su-q { font-family: var(--display); font-size: 19px; margin: 14px 0 12px; display: grid; gap: 2px }
.su-q small { font-family: var(--body); font-size: 12px; color: var(--sub) }
.su-note { margin: 10px 0 0; font-size: 13px; color: var(--sub); text-align: center }
.su-help { margin-top: 12px; font-size: 12px; color: var(--sub); border-top: 1px dashed var(--line); padding-top: 8px }
.su-help summary { cursor: pointer; font-weight: 700; color: var(--ink) }
.su-help p { margin: 6px 0 }
.su-help .btn { margin-top: 4px }
.su-opts { display: grid; gap: 10px }
/* No.15 ホーム画面：大きいボタン2つ（CPU対戦・オンライン対戦）、下に小さく戦績・遊び方 */
.su-home { display: grid; gap: 12px; margin: 6px 0 12px }
.su-big { display: grid; grid-template-columns: auto 1fr; gap: 2px 14px; align-items: center; text-align: left; padding: 18px 16px; border-radius: 18px; border: 2px solid var(--edge); box-shadow: 3px 3px 0 var(--edge); cursor: pointer; font: inherit; color: #fff }
.su-big span { grid-row: span 2; font-size: 34px; line-height: 1 }
.su-big b { font-family: var(--display); font-size: 20px; letter-spacing: .04em }
.su-big small { font-size: 12.5px; opacity: .92 }
.su-big.cpu { background: var(--me) } .su-big.net { background: var(--opp) }
.su-big:active { transform: translate(2px, 2px); box-shadow: 1px 1px 0 var(--edge) }
.su-mini { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap }
.su-mini .btn { min-height: 40px }
.su-opt { display: grid; grid-template-columns: auto 1fr; gap: 2px 12px; align-items: center; text-align: left; padding: 12px 14px; border-radius: 14px; border: 2px solid var(--line); background: var(--panel); color: var(--ink); font: inherit; cursor: pointer }
.su-opt span { grid-row: span 2; font-size: 26px }
.su-opt b { font-family: var(--display); font-size: 16px }
.su-opt small { color: var(--sub); font-size: 12px }
.su-opt.on, .su-deck.on { border-color: var(--accent); box-shadow: 0 0 0 2px var(--accent) inset }
.su-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px }
.su-deck { display: grid; gap: 4px; align-content: start; text-align: left; padding: 12px; min-height: 76px; border-radius: 14px; border: 2px solid var(--line); background: var(--panel); color: var(--ink); font: inherit; cursor: pointer; min-width: 0 }
.su-deck b { font-family: var(--display); font-size: 15px; line-height: 1.3; overflow-wrap: anywhere }
.su-deck small { color: var(--sub); font-size: 11px; overflow-wrap: anywhere }
.su-sum { display: grid; gap: 8px; margin-bottom: 16px }
.su-sum div { display: grid; grid-template-columns: 4.5em 1fr; gap: 0 10px; align-items: baseline; padding: 10px 12px; border-radius: 12px; border: 1.5px solid var(--line) }
.su-sum span { grid-row: span 2; font-size: 12px; color: var(--sub); font-weight: 700 }
.su-sum b { font-family: var(--display); font-size: 16px; overflow-wrap: anywhere }
.su-sum small { grid-column: 2; font-size: 11px; color: var(--sub) }
.su-start { width: 100%; padding: 16px; border-radius: 16px; border: 2px solid var(--edge); background: var(--me); color: #fff; font: inherit; font-family: var(--display); font-size: 20px; letter-spacing: .06em; cursor: pointer; box-shadow: 0 4px 0 var(--edge) }
.su-rand { margin-bottom: 10px }
.su-reveal { display: grid; justify-items: center; gap: 6px; padding: 34px 10px; text-align: center; animation: suReveal .5s cubic-bezier(.2,.8,.3,1) both }
.su-reveal small { font-size: 14px; color: var(--sub) }
.su-reveal b { font-family: var(--display); font-size: 26px }
.su-reveal span { font-size: 12px; color: var(--sub) }
@keyframes suReveal { from { transform: scale(.7); opacity: 0 } to { transform: none; opacity: 1 } }
.su-more { width: 100%; margin-top: 10px; padding: 10px; border-radius: 12px; border: 1.5px solid var(--line); background: transparent; color: var(--sub); font: inherit; font-size: 13px; cursor: pointer }
/* 準備画面の⚙️から開いた時は、対戦の設定（チェーンの確認・演出・CPUの速さ）だけ */
#menu.from-setup label[for="deck0"], #menu.from-setup label[for="deck1"], #menu.from-setup label[for="mode"], #menu.from-setup label[for="first"], #menu.from-setup #hideOppRow, #menu.from-setup .menu-row, #menu.from-setup .menu-note:not(.ver) { display: none }
@media (max-width: 860px) {
  .droot #chain:not([hidden]) { position: fixed; left: max(8px, env(safe-area-inset-left, 0px)); right: max(8px, env(safe-area-inset-right, 0px)); top: calc(env(safe-area-inset-top, 0px) + 6px); z-index: 31; max-height: var(--chain-max, 150px); overflow-y: auto; box-shadow: 0 8px 20px rgba(0,0,0,.45); padding: 8px 10px; pointer-events: none }
  .droot #chain h3 { font-size: 12px } .droot #chain li { font-size: 12px }
  /* No.20（ボスの報告：チェーンの欄が盤面にかぶって、サイクロンの対象が隠れた）：チェーンの欄は盤面の上（LPの欄のあたり）に出して、盤面にはかぶせない。高さは盤面の上の端まで（--chain-max は画面が決める） */
  .droot #chain h3 { margin-bottom: 3px } .droot #chain ol { gap: 2px } .droot #chain .tg { font-size: 11px }
}
.place-chip { position: fixed; transform: translateX(-50%); background: var(--panel); color: var(--ink); border: 2px solid var(--edge); border-radius: 12px; padding: 6px 34px 6px 12px; display: grid; gap: 1px; text-align: center; white-space: normal; width: max-content; max-width: min(calc(100vw - 24px), 360px) }
.place-chip small { line-height: 1.45 }
.place-chip b { font-family: var(--display); font-size: 15px }
.place-chip .place-n { margin-left: 6px; font-size: 11px; color: var(--sub); font-family: var(--body) }
.place-dots { display: flex; gap: 4px; justify-content: center; flex-wrap: wrap; margin: 2px 0 }
.place-dots i { font-style: normal; font-size: 10px; padding: 1px 6px; border-radius: 999px; border: 1px solid var(--line); color: var(--sub); white-space: nowrap }
.place-dots i.on { background: var(--accent); border-color: var(--accent); color: var(--accent-ink); font-weight: 700 }
.place-chip small { font-size: 10.5px; color: var(--sub) }
.place-x { position: absolute; right: 4px; top: 50%; transform: translateY(-50%); width: 26px; height: 26px; border-radius: 50%; border: 1.5px solid var(--line); background: var(--bg); color: var(--ink); font-size: 13px; line-height: 1; cursor: pointer }
@media (prefers-reduced-motion: reduce) { .aim-layer svg path { animation: none } }
/* 手札の開け閉め：盤面はそのまま、手札とボタンだけがゆっくりなめらかに出入りする */
@media (max-width: 860px) {
  .tray { transition: bottom .42s cubic-bezier(.22, .9, .25, 1), transform .42s cubic-bezier(.22, .9, .25, 1) }
  .dock { transition: transform .42s cubic-bezier(.22, .9, .25, 1), opacity .3s }
  .droot:not(.tray-closed) .dock { opacity: 0 }
  #hand0 { transition: height .42s cubic-bezier(.22, .9, .25, 1) }
  #hand0 .card { transition: transform .42s cubic-bezier(.22, .9, .25, 1), box-shadow .12s, opacity .25s }
  .tray-handle { transition: opacity .3s }
}
/* パソコン：盤面は縦の方が長い（カードの縦横比）ので、画面の高さに収まる幅にする */
@media (min-width: 861px) { #board { max-width: max(300px, calc((100vh - 330px) / 1.14)) } }
/* 矢印は1本（吸い付いたマスへ）。置いた時：上からふわっと着地 */
.aim-line { transition: d .12s }
.place-ghost { animation: landIn .42s cubic-bezier(.2,.75,.3,1) both }
@keyframes landIn { 0% { translate: 0 -46px; scale: 1.28; opacity: 0 } 72% { translate: 0 3px; scale: .98; opacity: 1 } 100% { translate: 0 0; scale: 1; opacity: 1 } }
@media (prefers-reduced-motion: reduce) { .place-ghost { animation: none } }
/* 手札の長押し：スマホの文字選択やメニューが出て操作が止まらないように */
#hand0, #hand0 .card, .tray { -webkit-touch-callout: none; -webkit-user-select: none; user-select: none }
#hand0 .card { touch-action: none }
.menu-note.ver { font-size: 11px; opacity: .7; margin-top: 4px }
/* カードを選んでいる間は「下にスワイプでしまう」を隠す（選んだカードの名前に重なるため） */
@media (max-width: 860px) { .tray:has(#hand0 .card.sel) .tray-handle, .tray:has(#hand0.aiming) .tray-handle { opacity: 0 } }
/* ===== 左手：手札を閉じた時は左下に手札を持った左手、ドローの演出中は空っぽの左手 ===== */
.hand-hold { display: none }
#oppInfo { display: none }
@media (max-width: 860px) {
  .hand-hold { display: block; position: fixed; left: max(2px, env(safe-area-inset-left, 0px)); bottom: -14px; width: 104px; z-index: 9; padding: 0; border: 0; background: none; cursor: pointer;
    transition: transform .42s cubic-bezier(.22, .9, .25, 1), opacity .3s; filter: drop-shadow(0 4px 8px rgba(0,0,0,.45)) }
  .hand-hold svg { display: block; width: 100%; height: auto }
  .droot:not(.tray-closed) .hand-hold, .droot.hand-lifted .hand-hold { transform: translateY(70%); opacity: 0; pointer-events: none }
  /* 閉じた時の小さく重なった手札は出さない（左手が持つ） */
  .droot.tray-closed #hand0 .card { opacity: 0; pointer-events: none }
  .droot.tray-closed #hand0 { height: 0 }
  /* ドローの演出中は下の手札を隠す */
  .droot.hand-lifted #hand0 .card { opacity: 0 }
  .fx-hand { position: fixed; left: 50%; bottom: -60px; z-index: 29; pointer-events: none; filter: drop-shadow(0 6px 12px rgba(0,0,0,.4)) }
  .fx-hand svg { display: block; width: 100%; height: auto }
  /* 手札を閉じた時のドック：左下は左手、右側に説明・ボタンをまとめる */
  .droot .dock { padding-left: 112px; grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: "st go" "ex go" "ph ph"; row-gap: 5px }
  .droot .dock-status { grid-area: st; display: grid; gap: 1px }
  .droot .dock-extra { grid-area: ex; justify-content: flex-start; flex-wrap: wrap }
  .droot .dock-acts { display: contents }
  .droot #phaseBtns { grid-area: ph; justify-content: flex-start }
  .droot #phaseBtns .btn { flex: 0 1 auto; min-height: 34px; padding: 2px 10px; font-size: 12px }
  .droot #phaseBtns:empty { display: none }
  .droot #goBtn { grid-area: go; width: auto; min-width: 118px; max-width: 46vw; align-self: stretch }
  .droot #oppInfo { display: block; font-size: 10.5px; color: var(--sub); white-space: nowrap; overflow: hidden; text-overflow: ellipsis }
}
/* 手札を閉じた時：左半分に扇形の手札（手は描かない）、右半分に説明とボタン。下の枠はなし */
@media (max-width: 860px) {
  .hand-hold { width: 48vw; left: 1vw; bottom: calc(6px + env(safe-area-inset-bottom, 0px)); filter: drop-shadow(0 6px 10px rgba(0,0,0,.45)) }
  .droot .dock { border: none; border-radius: 0; box-shadow: none; background: var(--bg); padding-left: 50vw;
    grid-template-columns: minmax(0, 1fr); grid-template-areas: "st" "ex" "ph" "go"; row-gap: 6px }
  .droot #goBtn { width: 100%; max-width: none; min-height: 52px; min-width: 0 }
  .droot .dock-extra .btn, .droot #phaseBtns .btn { min-height: 32px; padding: 2px 10px; font-size: 12px }
  .droot #actorHint { -webkit-line-clamp: 1 }
}
/* 手札を閉じた時：開いた時と同じ大きさのカードが左下の角から扇形に飛び出す（下の方は画面の外） */
@media (max-width: 860px) {
  .hand-hold { left: 0; bottom: 0; width: 50vw; height: calc(var(--hh-cw, 104px) * 86 / 59 * .62); overflow: visible; filter: none }
  .hand-hold .hh-card { position: absolute; left: calc(26vw - var(--hh-cw, 104px) / 2); bottom: calc(var(--hh-cw, 104px) * 86 / 59 * var(--lift, .5) * -1); width: var(--hh-cw, 104px); font-size: calc(var(--hh-cw, 104px) / 10.4);
    transform-origin: 50% 170%; transform: rotate(var(--a)); pointer-events: none; box-shadow: 0 6px 14px rgba(0,0,0,.4); transition: transform .35s cubic-bezier(.2,.8,.3,1), bottom .35s }
}
@media (max-width: 380px) { .hand-hold { --hh-cw: 94px } }
/* 点検⑥：とても狭い画面では、下の見出しを「メインフェイズ1」だけにする（「あなたのメインフェ…」と欠けないように） */
@media (max-width: 360px) { .droot #actor .who { display: none } }
/* 点検⑦：準備の最後の［デュエル開始］は、内容が長くて下に隠れないように、窓の下に貼りつける */
#setup .su-box .su-start { position: sticky; bottom: 4px; z-index: 2; box-shadow: 0 -8px 16px var(--panel), 3px 3px 0 var(--edge) }
/* 手札を閉じた時のボタン：フェイズの説明・ログ・ひとつ戻す・✋・エンド（2回押し）・次のフェイズへ（小さめ） */
.mini-only { display: none }
@media (max-width: 860px) {
  .droot .mini-only:not([hidden]) { display: inline-flex }
  .droot #actorHint, .droot #oppInfo { display: none }
  .droot .dock.free #phaseBtns { display: none }
  .droot .dock { grid-template-areas: "st" "ex" "ph" "go"; row-gap: 6px; padding-top: 8px }
  .droot .dock-extra { gap: 5px }
  .droot .dock-extra .btn { min-height: 36px; padding: 1px 10px; font-size: 12.5px; box-shadow: 1px 1px 0 var(--edge) } /* 押しやすい高さ（点検④。前は30px） */
  .droot #stopBtn { font-size: 0; padding: 1px 8px }
  .droot #stopBtn::before { content: ""; width: 17px; height: 17px; background: currentColor; -webkit-mask: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%23000%22%20stroke-width%3D%222%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpath%20d%3D%22M8%2013V5.5a1.5%201.5%200%200%201%203%200V11%22%2F%3E%3Cpath%20d%3D%22M11%2010.5v-6a1.5%201.5%200%200%201%203%200V11%22%2F%3E%3Cpath%20d%3D%22M14%2010.5V6a1.5%201.5%200%200%201%203%200v7.5%22%2F%3E%3Cpath%20d%3D%22M8%2012.5a1.5%201.5%200%200%200-3%200V15a6%206%200%200%200%206%206h1a6%206%200%200%200%206-6v-2%22%2F%3E%3C%2Fsvg%3E") center/contain no-repeat; mask: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%23000%22%20stroke-width%3D%222%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpath%20d%3D%22M8%2013V5.5a1.5%201.5%200%200%201%203%200V11%22%2F%3E%3Cpath%20d%3D%22M11%2010.5v-6a1.5%201.5%200%200%201%203%200V11%22%2F%3E%3Cpath%20d%3D%22M14%2010.5V6a1.5%201.5%200%200%201%203%200v7.5%22%2F%3E%3Cpath%20d%3D%22M8%2012.5a1.5%201.5%200%200%200-3%200V15a6%206%200%200%200%206%206h1a6%206%200%200%200%206-6v-2%22%2F%3E%3C%2Fsvg%3E") center/contain no-repeat }
  /* No.30（決着のあと［記録］［🏠 ホームへ］［↶ ひとつ戻す］が右にはみ出して3つ目が切れた）：下の欄は2段にしない（No.13）ので、ボタンを詰める。↶ は ✋ と同じく記号だけ（上の帯にも ↶ がある）、ホームは「🏠ホーム」 */
  .droot .dock-extra { gap: 4px }
  .droot .dock-extra .btn { padding: 1px 7px }
  .droot #undoMini { font-size: 0; padding: 1px 9px }
  .droot #undoMini::before { content: "↶"; font-size: 16px }
  .droot #homeBtn { font-size: 0 }
  .droot #homeBtn::before { content: "ホーム"; font-size: 12.5px }
  .droot #goBtn { min-height: 40px; font-size: 14px; padding: 2px 8px }
  .droot #goBtn small { display: none }
  .end-btn { background: color-mix(in srgb, var(--opp) 20%, var(--panel)); width: 5.6em; justify-content: center; flex: none } /* 2回押しの間に幅が変わってボタンの並びがずれないように固定 */
  .end-btn.armed { background: var(--opp); color: #fff }
}
/* No.31（対戦中の下の欄で［エンド］がはみ出した。CODEの決定 09:16）：スマホの対戦中は［記録］を下の欄に出さず、☰メニューの［📜 記録］から開く。決着のあと（#result が出ている時）は今までどおり下の欄に出す */
@media (max-width: 860px) { .droot:has(#result[hidden]) #logBtn { display: none } }
/* No.30：375より細い画面では、文字も少し小さくして3つとも入れる */
@media (max-width: 380px) { .droot .dock-extra .btn, .droot #homeBtn::before { font-size: 12px } .droot #undoMini { font-size: 0 } }
/* No.13（ボスの報告：サイクロンの対象が下のボタンに隠れた）：下のボタンの欄は、どの場面でも同じ高さにする。
   盤面の高さはこの欄のふだんの高さで決めて動かさない（No.11）ので、欄が伸びると盤面の下の段（自分の魔法・罠）が隠れてしまう。
   ボタンの段はそれぞれ1行にまとめて、入りきらない時は横に流す。発動の選択（phaseBtns）の段は、出ていない時も場所を空けておく */
@media (max-width: 860px) {
  .droot .dock-extra, .droot #phaseBtns { flex-wrap: nowrap; overflow-x: auto; overflow-y: hidden; scrollbar-width: none; min-width: 0; max-width: 100% }
  .droot .dock-extra::-webkit-scrollbar, .droot #phaseBtns::-webkit-scrollbar { display: none }
  .droot .dock-extra .btn, .droot #phaseBtns .btn { flex: none; white-space: nowrap }
  .droot #phaseBtns, .droot #phaseBtns:empty, .droot .dock.free #phaseBtns { display: flex; min-height: 34px; height: 34px }
  .droot #phaseBtns:empty, .droot .dock.free #phaseBtns { visibility: hidden }
  .droot .dock-status { min-height: 1.4em; max-height: 2.8em; overflow: hidden }
}
/* スマホ：対戦画面の上下に払う操作を、ページのスクロールにしない（手札の開け閉めに使う） */
@media (max-width: 860px) { .table, #board, .dock, .hand-hold { touch-action: none; overscroll-behavior: contain } }
/* ドローの演出：カードは表と裏を持ち、位置・回転・裏返しを transform だけで動かす */
.draw-fx { justify-content: flex-start }
.dfx-stage { position: fixed; inset: 0; perspective: 900px; pointer-events: none }
.dfx-card { position: absolute; left: 0; top: 0; transform-style: preserve-3d; will-change: transform; transform-origin: 50% 160% } /* 手札（.hand .card）と同じ回転の中心 */
.dfx-card > .dfx-face, .dfx-card > .dfx-back { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; backface-visibility: hidden; -webkit-backface-visibility: hidden; box-shadow: 0 8px 18px rgba(0,0,0,.45) }
.dfx-card > .dfx-back { transform: rotateY(180deg) }
.dfx-card.new > .dfx-face { box-shadow: 0 0 0 2px #ffe08a, 0 0 22px 6px rgba(255,224,138,.6) }
.draw-fx .fan-head { position: fixed; left: 50%; top: 23%; transform: translateX(-50%); z-index: 3; margin: 0; width: max-content; max-width: calc(100vw - 24px); text-shadow: 0 2px 6px rgba(0,0,0,.6) }
/* ===== デザイン v6（MASTER RULE CLASSIC。決まりは docs/DESIGN.md）：どのページで開いても同じ見た目にする（先輩 12-08）。
   色は置き場所のページの --d-* より優先。カードの絵と3Dの演出は3D室が自由に作るので、ここでは触らない ===== */
.droot {
  --bg: #F4F5F7; --panel: #FFFFFF; --panel-2: #EEF0F3; --ink: #0F1B33; --sub: #5D667A; --line: #DDE0E6; --edge: #DDE0E6;
  --me: #D2440E; --opp: #2F6BD8; --accent: #D2440E; --accent-ink: #FFFFFF; --bad: #D8423B;
  --mat: #13223F; --mat-2: #0F1B33; --mat-line: #4A5A7C; --mat-ink: #D5DCEA;
  --sig: #FF5A1F; --band: #0F1B33;
  --shadow: 0 20px 50px -20px rgba(15, 27, 51, .5);
  --display: "Zen Kaku Gothic New", "Hiragino Sans", "Yu Gothic", sans-serif;
  --body: "Zen Kaku Gothic New", "Hiragino Sans", "Yu Gothic", sans-serif;
  --num: "Oswald", "Zen Kaku Gothic New", sans-serif;
  font-weight: 500;
}
@media (prefers-color-scheme: dark) { :host(:not([data-theme="light"])) .droot {
  --bg: #0C1426; --panel: #132038; --panel-2: #1A2A48; --ink: #F2F4F8; --sub: #93A0BC; --line: #25375A; --edge: #25375A;
  --me: #FF7A40; --opp: #4C8DFF; --accent: #D2440E; --bad: #FF5A52; --mat: #0F1B33; --mat-2: #0A1426; --mat-line: #3A4C70; --band: #1A2A48;
  --shadow: 0 20px 50px -20px rgba(0, 0, 0, .7); color-scheme: dark } }
:host([data-theme="dark"]) .droot {
  --bg: #0C1426; --panel: #132038; --panel-2: #1A2A48; --ink: #F2F4F8; --sub: #93A0BC; --line: #25375A; --edge: #25375A;
  --me: #FF7A40; --opp: #4C8DFF; --accent: #D2440E; --bad: #FF5A52; --mat: #0F1B33; --mat-2: #0A1426; --mat-line: #3A4C70; --band: #1A2A48;
  --shadow: 0 20px 50px -20px rgba(0, 0, 0, .7); color-scheme: dark }
/* 細い文字は使わない：本文500以上、小さい文字と数字は700 */
.droot small, .droot .cnt { font-weight: 700 }
.droot .lp { font-family: var(--num) !important; font-weight: 700 !important; letter-spacing: .01em }
/* ボタン：角丸12px・濃いめの影、押すと沈む。主はオレンジ地に白文字 */
.droot .btn, .droot .su-deck, .droot .box, .droot .pstrip { border-width: 1px !important; font-family: var(--body) }
.droot .btn { border-radius: 12px !important; border-color: var(--line); box-shadow: 0 2px 0 rgba(15,27,51,.18), 0 6px 14px -3px rgba(15,27,51,.45) !important }
.droot .btn:active:not(:disabled) { transform: translateY(2px); box-shadow: 0 1px 3px rgba(15,27,51,.35) !important }
.droot .btn:hover:not(:disabled) { border-color: var(--sig) }
.droot .btn.primary { background: var(--accent) !important; color: #fff !important; border-color: var(--accent) !important }
.droot .btn.ghost { box-shadow: none !important }
.droot .su-deck { border: 1px solid var(--line) !important; border-radius: 6px !important; background: var(--panel) !important; box-shadow: none !important }
.droot .su-deck.on { border: 2px solid var(--accent) !important; background: color-mix(in srgb, var(--accent) 8%, var(--panel)) !important }
/* 残り表44（12-23）：オンラインの部屋で「公式試合・練習」の選んだ方が、決める橙のボタンと同じ色で見分けられなかった。選んだ方は、準備のデッキを選んだ時と同じ印（橙の枠と薄い色）にする */
.droot .net-modes .btn.net-mode.on { border: 2px solid var(--accent) !important; background: color-mix(in srgb, var(--accent) 8%, var(--panel)) !important; color: var(--ink) !important }
.droot .box { border: 1px solid var(--line) !important; border-radius: 8px !important; box-shadow: var(--shadow) !important }
.droot .pstrip { border: 1px solid var(--line) !important; border-radius: 6px !important; box-shadow: none !important }
.droot .pstrip.me { border-left: 4px solid var(--accent) !important } .droot .pstrip.opp { border-left: 4px solid var(--opp) !important }
.droot :focus-visible { outline-color: var(--sig) }
/* 線の記号（絵文字の代わり） */
.droot svg.ci { width: 1.1em; height: 1.1em; stroke: currentColor; fill: none; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; display: inline-block; vertical-align: -.16em; flex: none }
/* 名札と帯：紺の帯に白文字・左にオレンジの棒。細い文字はやめる */
.droot .top h1 { background: var(--band) !important; color: #fff !important; border: 0 !important; border-left: 4px solid var(--sig) !important; border-radius: 4px; box-shadow: none !important; transform: none !important; font-weight: 900 !important; padding: 2px 12px }
.droot .fx-banner b, .fx-banner b { font-weight: 900 !important }

/* 公開前の仕上げ（12-11）：残っていた細い文字と小さい文字・前のデザインの青いボタンと影 */
.droot :is(.meta, .pl, .tl, .log li, li, .tag, .turn span, .net-row, .net-none, .su-note, .end-k, .end-why, dt, #setup p, #setup summary) { font-weight: 700 }
.droot .net-row select { font-weight: 500 }
.droot .end-btn:not(.armed) { background: var(--panel); color: var(--ink) }
#endDlg .end-card { border: 1px solid var(--line) !important; box-shadow: var(--shadow) !important } #endDlg :is(.end-k, .end-why, dt, dd, .end-btns button small) { font-weight: 700 !important }
.droot .su-big svg.ci, .droot .su-opts svg.ci { width: 1em; height: 1em }

/* 演出中はUIを薄く消す：手札・ボタン・記録・フェイズの帯・チェーンの欄。名前とライフ（.pstrip）は残す（先輩 12-11・版をそろえて出し直し） */
.droot .top, .droot .hand, .droot .tray, .droot .dock, .droot #chain, .droot .sidecol { transition: opacity .3s ease .12s, visibility 0s linear 0s }
/* 先輩 12-16：行動のたびに両者の手札が一瞬閉じる→演出の間も手札（.hand・.tray）は隠さない */
.droot.fx-stage .top, .droot.fx-stage .dock, .droot.fx-stage #chain, .droot.fx-stage .sidecol { opacity: 0 !important; visibility: hidden; pointer-events: none; transition: opacity .25s ease, visibility 0s linear .25s }
@media (prefers-reduced-motion: reduce) { .droot .top, .droot .hand, .droot .tray, .droot .dock, .droot #chain, .droot .sidecol { transition: none !important } }

/* 選ぶボタンは、全部横長の長方形を縦に1列（12-11 先輩） */
.droot .su-grid, .droot .net-modes { grid-template-columns: minmax(0, 1fr) }
/* 残り表31（12-23）：縦の短い画面（664・714）で、オンラインの部屋の［つなぐ］が窓の下にはみ出した。窓を画面の高さいっぱいまで使い、すき間を少し詰める（文・ボタン・並びはそのまま） */
@media (max-height: 760px) { .droot #netDlg .net-box { max-height: 100% } .droot #netDlg .net-key { padding: 6px 10px; margin: 6px 0 } .droot #netDlg .net-key b { font-size: 28px; line-height: 1.15 } .droot #netDlg .net-q { margin: 8px 0 4px } .droot #netDlg .net-row { margin: 4px 0 } .droot #netDlg .net-modes .btn { min-height: 44px } .droot #netDlg .net-wide { min-height: 44px; margin-top: 6px } }
.droot .su-deck { grid-template-columns: minmax(0, 1fr) auto; gap: 2px 12px; align-content: center; align-items: center; min-height: 58px; padding: 8px 16px }
.droot .su-deck b { grid-column: 1; font-size: 16.5px }
.droot .su-deck small { grid-column: 1; font-size: 12px; font-weight: 700 }
.droot .su-deck::after { content: "›"; grid-column: 2; grid-row: 1 / span 2; font-size: 22px; line-height: 1; font-weight: 900; color: var(--accent) }
.droot .menu-row .btn { flex: 1 1 100% }

/* チェーンの確認：発動したカードを大きく出して効果を読める窓。「発動する・しない・盤面を確認」を横長のボタンで縦1列（12-12 先輩） */
.droot .overlay.ask { z-index: 29 }
.droot .ask-box { width: min(720px, 100%); max-height: 92vh; max-height: 92dvh; display: flex; flex-direction: column; gap: 12px; overflow: hidden }
.droot .ask-box > * { flex: none }
.droot .ask-head { display: flex; align-items: center; gap: 8px }
.droot .ask-head b { font-family: var(--display); font-size: 15px; font-weight: 900; flex: 1; min-width: 0 }
.droot .ask-head .ask-tag { font-size: 12px; font-weight: 700; padding: 2px 10px; border-radius: 999px; color: #fff; background: var(--accent) }
.droot .ask-head .ask-tag.k-trap { background: #993556 } .droot .ask-head .ask-tag.k-spell { background: #0f6e56 } .droot .ask-head .ask-tag.k-mon { background: #b4561a }
.droot .ask-card { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 14px; align-items: start; flex: 0 1 auto; min-height: 0; overflow: auto; overscroll-behavior: contain }
.droot .ask-card.more { -webkit-mask-image: linear-gradient(to bottom, #000 calc(100% - 44px), transparent); mask-image: linear-gradient(to bottom, #000 calc(100% - 44px), transparent) } /* 残り表32：下に続きがある間だけ、下の端をぼかす */
.droot .ask-face { --cw: clamp(118px, 34vw, 210px); width: var(--cw); font-size: calc(var(--cw) / 8); pointer-events: none; box-shadow: 0 10px 26px rgba(0,0,0,.45); animation: askIn .32s cubic-bezier(.2,.8,.2,1) both }
@keyframes askIn { from { transform: scale(.7) translateY(14px); opacity: 0 } to { transform: none; opacity: 1 } }
@media (prefers-reduced-motion: reduce) { .droot .ask-face { animation: none } }
.droot .ask-text { display: grid; gap: 4px; min-width: 0 }
.droot .ask-text > b { font-family: var(--display); font-size: 19px; font-weight: 900; line-height: 1.3 }
.droot .ask-text > small { font-size: 12px; font-weight: 700; color: var(--sub) }
.droot .ask-text > p { margin: 4px 0 0; font-size: 15px; font-weight: 500; line-height: 1.7; white-space: pre-wrap }
.droot .ask-where { padding: 7px 10px; border-radius: 9px; background: color-mix(in srgb, var(--accent) 13%, transparent); font-size: 14px; font-weight: 500; line-height: 1.5; overflow-wrap: anywhere }
.droot .ask-where b { font-weight: 700 }
.droot .ask-q { margin: 0; font-family: var(--display); font-size: 16.5px; font-weight: 900; line-height: 1.5 }
.droot .ask-btns { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px }
.droot .ask-btns .su-deck.k-trap { border-color: #c2307f !important; border-left: 8px solid #c2307f !important }
.droot .ask-btns .su-deck.k-spell { border-color: #18a585 !important; border-left: 8px solid #18a585 !important }
.droot .ask-btns .su-deck.k-mon { border-color: #d9741f !important; border-left: 8px solid #d9741f !important }
.droot .ask-btns .su-deck.ask-sub { min-height: 50px }
@media (max-width: 520px) { .droot .ask-box { padding: 14px } .droot .ask-card { gap: 10px } .droot .ask-face { --cw: 112px } .droot .ask-text > b { font-size: 17px } .droot .ask-text > p { font-size: 14.5px; line-height: 1.65 } .droot .ask-q { font-size: 15.5px } .droot .ask-btns .su-deck { min-height: 52px } .droot .ask-btns .su-deck.ask-sub { min-height: 46px } }

/* 対戦画面の字をそろえる（12-12 先輩「対戦画面の字全部」）：日本語は Zen Kaku Gothic New、数字は Oswald。細い字は使わない（本文500以上、小さい字と数字は700） */
.fx-layer { z-index: 31 }
.droot :is(small, #actorHint, #oppInfo, .menu-note, .pc-only, .zl, .pstrip .think, .rul-id, .deck-fmt, .zone-tip small, .opt.cardopt small.wh, #goBtn small, .net-modes small, .rul-box h3 small, .pile .lbl, .pile-lbl) { font-weight: 700 !important }
.droot :is(.pstrip .lp, .pile .cnt, .ctr b, .deck-n, #chain li > b, .ts) { font-family: var(--num) !important; font-weight: 700 !important }
.droot #speech .speech-text, .droot #speech .speech-who { font-family: var(--display) !important }
#endDlg .end-stats dd { font-family: "Oswald", "Zen Kaku Gothic New", sans-serif !important; font-weight: 700 !important }
#endDlg .end-btns button small, #endDlg .end-stats dt { font-weight: 700 !important }

/* ===== 先輩 12-16 の対戦画面の直し（4・6・10）：LPの欄は名前とLPだけ・LPの間に経過時間・フェイズは盤の真ん中の空き段・番の色 ===== */
.table { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); column-gap: 6px; row-gap: 8px; align-content: start }
.table > * { grid-column: 1 / -1 }
#side1 { grid-column: 1; order: 1 } #clock { grid-column: 2; order: 1 } #side0 { grid-column: 3; order: 1 }
#hand1 { order: 2 } #board { order: 3 } #result { order: 4 } #chain { order: 5 } #hand0 { order: 6 } .tray { order: 7 } .dock { order: 8 }
#hand1 { margin-top: 12px } #side1, #side0, .clock { min-height: 54px } .clock { position: relative; z-index: 7 } /* 相手の手札の扇が、LPの間の時計に重ならない高さ */
.pstrip .tag, .pstrip .meta { display: none !important } /* 「手札○・デッキ○・召喚未」「ターン中」は出さない（番は色で分かる） */
.clock { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; padding: 0 2px; font-family: var(--num); font-weight: 700; font-size: 12px; line-height: 1.25; color: var(--ink); white-space: nowrap; font-variant-numeric: tabular-nums }
.clock i { font-style: normal; font-family: var(--body); font-size: 10px; font-weight: 700; color: var(--sub); margin-right: 3px }
.droot.turn-me #side0 { background: color-mix(in srgb, var(--me) 22%, var(--panel)); border-color: var(--me); box-shadow: 0 0 0 2px color-mix(in srgb, var(--me) 50%, transparent) }
.droot.turn-opp #side1 { background: color-mix(in srgb, var(--opp) 22%, var(--panel)); border-color: var(--opp); box-shadow: 0 0 0 2px color-mix(in srgb, var(--opp) 50%, transparent) }
.droot.turn-me #board .zone:not(.opp) { border: 1.5px solid var(--me); box-shadow: inset 0 0 8px color-mix(in srgb, var(--me) 40%, transparent) }
.droot.turn-opp #board .zone.opp { border: 1.5px solid var(--opp); box-shadow: inset 0 0 8px color-mix(in srgb, var(--opp) 40%, transparent) }
.phase-axis { grid-column: 2 / 7; grid-row: 5 / span 2; position: relative; align-self: stretch; min-height: 22px; pointer-events: none; z-index: 4 }
.phase-axis .pa-line { position: absolute; left: 2%; right: 2%; top: 50%; height: 2px; transform: translateY(-50%); background: color-mix(in srgb, var(--mat-ink) 60%, transparent); border-radius: 2px }
.phase-axis .pa-tick { position: absolute; top: 50%; left: calc((var(--i) + .5) / 6 * 100%); transform: translate(-50%, -50%); padding: 1px 5px; border-radius: 5px; background: color-mix(in srgb, var(--mat-2) 85%, #000); color: #e8eef8; font-family: var(--num); font-weight: 700; font-size: 11px; line-height: 1.3; letter-spacing: .04em; text-shadow: 0 1px 2px rgba(0,0,0,.7) }
.phase-axis .pa-tick.past { color: #c3cde0 }
.phase-axis .pa-tick.cur { text-shadow: none; background: var(--accent); color: var(--accent-ink, #fff) }
.phase-axis .pa-mark { position: absolute; top: 50%; left: calc((var(--cur, 0) + .5) / 6 * 100%); width: 34px; height: 22px; margin: -11px 0 0 -17px; border-radius: 7px; border: 2px solid var(--accent); box-shadow: 0 0 10px var(--accent); transition: left .55s cubic-bezier(.3, .8, .3, 1); animation: paBlink 1s ease-in-out infinite }
@keyframes paBlink { 50% { opacity: .2 } }
@media (prefers-reduced-motion: reduce) { .phase-axis .pa-mark { animation: none; transition: none } }
@media (max-width: 860px) { #side1, #side0, .clock { min-height: 60px } .phase-axis .pa-tick { font-size: 10px; padding: 0 3px } .phase-axis .pa-mark { width: 28px; height: 18px; margin: -9px 0 0 -14px } .clock { font-size: 11px } }

/* ===== 先輩 12-17：時計は数字だけ（番を大きく・全体を小さく）／LPの枠と時計の枠は同じ大きさ／フェイズは線をやめて角丸の枠を隣り合わせ ===== */
.table { grid-template-columns: repeat(3, minmax(0, 1fr)) }
#side1, #side0, .clock, #hand1 ~ #side0 { min-height: 50px !important }
.droot .table .pstrip { display: flex !important; flex-direction: column; align-items: center; justify-content: center; gap: 2px; padding: 3px 6px; text-align: center; min-width: 0 }
.droot .table .pstrip .who { font-size: 12px; gap: 5px; justify-content: center }
.droot .table .pstrip .lp { font-size: 24px; min-width: 0; justify-self: center }
.droot .table .pstrip .lp::before { font-size: 10px }
.droot .table .pstrip .think { position: absolute; right: 4px; top: 1px; font-size: 10px; max-width: 70% }
.droot .clock { background: var(--panel); border: 1px solid var(--line) !important; border-radius: 6px !important; gap: 0; padding: 3px 6px }
.clock .ck-t { font-size: 26px; font-weight: 700; line-height: 1 }
.clock .ck-a { font-size: 12px; font-weight: 700; line-height: 1.2; color: var(--sub) }
.phase-axis { display: grid; --pw: 92%; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 3px; align-items: center; align-self: center; justify-self: center; width: min(92%, 360px); height: 28px; min-height: 0; grid-column: 2 / 7 }
.phase-axis .pa-line { display: none }
.phase-axis .pa-tick { position: static; transform: none; text-align: center; padding: 3px 0; border-radius: 9px; border: 2px solid color-mix(in srgb, var(--mat-ink, #9fb0cf) 70%, transparent); line-height: 1.2; font-size: 12px }
.phase-axis .pa-tick.cur { border-color: var(--accent) }
.phase-axis .pa-mark { top: 0; height: 100%; margin: 0; width: calc((100% - var(--gp, 15px)) / 6); left: calc(var(--cur, 0) * ((100% - var(--gp, 15px)) / 6 + var(--g, 3px))); border-radius: 9px }
@media (max-width: 860px) { .phase-axis { width: 90%; gap: 2px; --g: 2px; --gp: 10px; height: 24px } .phase-axis .pa-tick { font-size: 11px; padding: 2px 0 } .droot .table .pstrip .lp { font-size: 22px } .clock .ck-t { font-size: 22px } #side1, #side0, .clock { min-height: 46px !important } }

.cpu-eff { position: relative; z-index: 2; max-width: min(92vw, 440px); margin: 10px 0 0; padding: 10px 14px; border-radius: 12px; background: var(--panel); color: var(--ink); border: 2px solid var(--edge); text-align: left; max-height: 30vh; overflow-y: auto }
.fan-layer.cpu .cpu-eff { pointer-events: auto }
.fan-layer.cpu:has(.cpu-eff) { z-index: 91 } /* 演出の間は、指を止める幕（90）が画面全体にかかる。幕の上に出さないと［確認した］が押せず、対戦が止まる（先輩 12-17） */
.cpu-eff .cpu-eff-ok { position: sticky; bottom: 0 } /* 文が長くて窓の中で送る時も、ボタンはいつも見える */
.cpu-eff-ok { display: block; margin: 8px 0 0 auto; min-height: 40px; padding: 6px 20px; border-radius: 999px; border: 2px solid var(--edge); background: var(--accent); color: var(--accent-ink); font-size: 14px; font-weight: 800; cursor: pointer }
.cpu-eff b { display: block; font-size: 15px; font-weight: 800 } .cpu-eff small { display: block; font-size: 12px; font-weight: 700; color: var(--sub); margin: 1px 0 4px } .cpu-eff p { margin: 0; font-size: 13px; font-weight: 600; line-height: 1.5 }
/* 決着の帯：卓の下の段に置くと、大きくした卓と手札の下に埋もれる（先輩 12-17「表示が埋もれていた」）。卓と同じ段の真ん中＝フェイズの枠の所に重ねて、いつも手前に出す */
.droot:has(#result:not([hidden])) #hand1 { grid-row: 2 } .droot:has(#result:not([hidden])) #board { grid-row: 3 } /* 自分の手札は卓の下のまま（決着の後に、空いた1段目＝卓の上へ動いて見えた。残り表54番）。チェーン・手札・下のボタンは段の番号を決めず、卓の後に順に並べる（番号を決めると、隠れたチェーンの段が空いて間が8px増え、手札が下へずれた。残り表208番） */
.droot:has(#result:not([hidden])) .phase-axis { visibility: hidden } /* 決着のあとは、フェイズの枠の代わりに帯を出す */
#result:not([hidden]) { grid-row: 3; grid-column: 1 / -1; align-self: center; justify-self: center; position: relative; z-index: 6; width: max-content; max-width: 88%; padding: 6px 16px; font-size: 15px; line-height: 1.35; text-wrap: balance }
/* ===== 先輩 12-17：相手のセリフは画面の一番上（LP・時計・相手の手札・3Dの札に重ねない）。LP・時計は縦を縮める ===== */
.droot #speech[data-side="opp"], .droot.fx-busy #speech { top: max(4px, env(safe-area-inset-top)); transform: translate(-50%, 0); animation: none; width: min(96vw, 640px); max-height: 46px; overflow: hidden }
.droot #speech[data-side="opp"] .speech-text, .droot.fx-busy #speech .speech-text { display: inline; padding: 3px 10px; border-radius: 10px; background: rgba(20,12,8,.9); font-size: clamp(.82rem, 3.6vw, 1.05rem); font-weight: 800; line-height: 1.3; text-shadow: none; text-wrap: wrap; -webkit-box-decoration-break: clone; box-decoration-break: clone }
.droot #speech[data-side="opp"] .speech-who, .droot.fx-busy #speech .speech-who { font-size: 11px; padding: 0 6px; margin: 0 6px 0 0; vertical-align: middle }
#side1, #side0, .clock, #hand1 ~ #side0 { min-height: 38px !important }
.droot .table .pstrip { display: grid !important; grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: 'who lp' 'think lp'; align-items: center; align-content: center; column-gap: 6px; row-gap: 0; padding: 2px 8px; text-align: left; position: relative }
.droot .table .pstrip .who { grid-area: who; font-size: 12px; justify-content: flex-start; min-width: 0 }
.droot .table .pstrip .lp { grid-area: lp; font-size: 22px; justify-self: end }
.droot .table .pstrip .lp::before { font-size: 10px }
.droot .table .pstrip .think { grid-area: think; position: static; font-size: 11px; font-weight: 700; color: var(--ink); max-width: none; line-height: 1.1; padding-bottom: 0; white-space: nowrap; overflow: visible; text-overflow: clip; letter-spacing: -.02em; justify-self: start; opacity: 1; animation: none }
.droot .table .pstrip .think::after { display: none }
.droot .table .pstrip .think[hidden] { display: none }
.clock { padding: 1px 6px; justify-content: center }
.clock .ck-t { font-size: 22px; line-height: 1.05 } .clock .ck-a { font-size: 11px; line-height: 1.1 }
@media (max-width: 860px) { #side1, #side0, .clock { min-height: 34px !important } .droot .table .pstrip .lp { font-size: 20px } .clock .ck-t { font-size: 19px } .droot .table .pstrip { padding: 1px 6px } }

/* デッキ：厚みの縁も入れて、枠の右下と「デッキ」の文字にはみ出さない大きさ・止め位置（先輩 12-17） */
#board .pile > .card.mini { scale: .86; transform-origin: 35% 20%; margin-bottom: 20px }

/* 手札の立体と同じ絵の札（faceImg）：平らな文字組みの札をやめ、絵1枚＋厚みの縁（先輩 12-16「全てのカードデザインを3Dのものに統一」） */
:where(.card:has(> .sf)) { box-shadow: 1px 1px 0 #3b2412, 2px 2px 0 #24150b, 3px 4px 6px rgba(0,0,0,.45) }
.card:has(> .sf) { background: none; border: 0; padding: 0; border-radius: 6px }
.card:has(> .sf)::before, .card:has(> .sf)::after { display: none !important }
.card > .sf { position: absolute; inset: 0; width: 100%; height: 100%; display: block; border-radius: 6px; user-select: none; -webkit-user-drag: none; pointer-events: none }
.card:has(> .sf):not(.picked):not(.sel) { overflow: visible }
${HV_CSS}`;

export const MARKUP = `
<div class="droot">
<header class="top">
  <h1>GX環境 デュエル卓</h1>
  <div class="turn"><span id="turnInfo"></span></div>
</header>

<div class="app">
  <main class="table" aria-label="デュエル">
    <div class="pstrip opp" id="side1"><span class="who"></span><span class="lp" title="LP（ライフポイント）：0になると負け"></span><span class="tag" hidden></span><span class="think" id="cpuThink" hidden aria-live="polite">考え中…</span><span class="meta"></span></div>
    <div class="clock" id="clock" aria-label="経過時間"><span class="ck-t"></span><span class="ck-a"></span></div>
    <div class="hand opp" id="hand1"></div>
    <div id="board"></div>
    <div id="result" hidden></div>
    <section class="panel" id="chain" hidden aria-live="polite"></section>
    <div class="tray" id="tray"><button class="tray-handle" id="trayHandle" type="button" aria-expanded="true" aria-controls="hand0"><span class="grip" aria-hidden="true"></span><span class="tray-lbl" id="trayLbl">手札をしまう</span></button><div class="hand me" id="hand0"></div></div>
    <div class="pstrip me" id="side0"><span class="who"></span><span class="lp" title="LP（ライフポイント）：0になると負け"></span><span class="tag" hidden></span><span class="meta"></span></div>
    <div class="dock" id="dock">
      <div class="dock-status"><span id="actor"></span><span id="actorHint"></span><span id="oppInfo"></span></div>
      <div class="dock-extra"><button class="btn small" id="stopBtn" aria-pressed="false" hidden title="次に発動できる時、自動で進めずに必ず聞きます">自動パスを止める</button><button class="btn small" id="reviewBtn" hidden><svg class="ci" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V4"/><path d="M4 20h16"/><path d="M8 15l4-4 3 3 5-6"/></svg> 勝率の振り返り</button><button class="btn small" id="logBtn" data-en="記録">記録</button><button class="btn small" id="homeBtn" type="button" hidden><svg class="ci" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/></svg> ホームへ</button><button class="btn small" data-en="ひとつ戻す" id="undoMini" type="button">↶ ひとつ戻す</button><button class="btn small" id="menuBtn" data-en="メニュー" aria-haspopup="dialog" aria-label="メニュー"><span aria-hidden="true">☰</span><span class="bl"> メニュー</span></button><button class="btn small" id="closeDuel" hidden aria-label="ルールブックに戻る">✕<span class="long"> ルールブックに戻る</span></button><button class="btn small danger" id="surrenderDock" type="button" data-en="降参" data-armed="もう一度押す" hidden>降参する</button><button class="btn small" id="exitBtn" type="button" data-en="終了" data-armed="もう一度押す" hidden>終了</button><button class="btn small" id="autoPassBtn" type="button" data-en="自動パス" aria-pressed="true" hidden>自動パス</button><button class="btn small mini-only end-btn" id="endBtn" type="button" data-en="エンド" data-armed="もう一度押す" hidden>エンド</button></div>
      <div class="dock-acts"><div id="phaseBtns"></div><button class="btn primary go" id="goBtn"></button></div>
    </div>
  </main>
  <aside class="sidecol">
${HV_MARKUP}
    <section class="panel sheet" id="detailSheet" aria-live="polite">
      <div class="sheet-head"><span></span><button class="btn small ghost" data-close="detail">閉じる</button></div>
      <div id="detail"></div>
    </section>
    <section class="panel sheet" id="logSheet">
      <div class="sheet-head"><span></span><button class="btn small ghost" data-close="log">閉じる</button></div>
      <div class="loghead"><h3>記録</h3></div><ol id="log"></ol>
    </section>
  </aside>
</div>
<button type="button" id="handHold" class="hand-hold"></button>
<div id="scrim" hidden></div>

<div class="overlay" id="menu" hidden role="dialog" aria-modal="true" aria-labelledby="menuTitle">
  <div class="box">
    <div class="box-head"><h3 id="menuTitle">メニュー</h3><button class="btn small ghost" id="menuClose">閉じる</button></div>
    <div class="menu-grid">
      <label for="deck0">あなたのデッキ<select id="deck0"></select><span class="deck-fmt" id="deckFmt0"></span></label>
      <label for="deck1">相手のデッキ<select id="deck1"></select><span class="deck-fmt" id="deckFmt1"></span></label>
      <label for="mode">対戦相手<select id="mode"><option value="cpu">CPU</option><option value="hot">2人で交互に操作</option></select></label>
      <label class="check" id="leftHandRow"><input type="checkbox" id="leftHand"> 左手で持つ（手札の束とボタンの左右を入れかえる）</label>
      <label class="check" id="hideOppRow"><input type="checkbox" id="hideOpp"> 2人対戦で、自分の番でない人の手札を隠す</label>
      <label for="first">先攻<select id="first"><option value="0">あなた</option><option value="1">相手</option><option value="r">ランダム</option></select></label>
      <label for="chainMode">発動するか聞くタイミング<select id="chainMode"><option value="auto">相手が動いた時だけ（おすすめ）</option><option value="always">自分が発動できる時はいつも</option><option value="never">聞かない（✋を押した時だけ）</option></select></label>
      <label for="chainWait">発動するかの確認の待ち方（相手の番のフェイズで、発動できる伏せ札がある時）<select id="chainWait"><option value="timed">2.5秒で流れる（おすすめ）</option><option value="wait">無限に待つ（押すまで流れない）</option></select></label>
      <label for="fxMode">演出<select id="fxMode"><option value="full">あり</option><option value="short">短く（2倍速）</option><option value="none">なし</option></select></label>
      <label for="cpuSpeed">CPUの速さ<select id="cpuSpeed"><option value="slow">ゆっくり</option><option value="normal" selected>ふつう</option><option value="fast">はやい</option></select></label>
    </div>
    <p class="menu-note" id="menuLevel" hidden></p>
    <div class="menu-row">
      <button class="btn primary" id="newDuel">新しいデュエル</button>
      <button class="btn ghost" id="guideOpen"><svg class="ci" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/></svg> 操作ガイド</button>
      <button class="btn ghost mini-only" id="menuLog" type="button"><svg class="ci" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12"/><path d="M4 6h.01M4 12h.01M4 18h.01"/></svg> 記録</button>
    </div>
    <div class="menu-row">
      <button class="btn danger" id="surrender">降参する</button>
    </div>
    <p class="menu-note">LP（ライフポイント）を先に0にした方が負けです。1ターンは「ドロー → スタンバイ → メイン1 → バトル → メイン2 → エンド」の順に進み、上の帯に今のフェイズが出ます。カードを押すと、そのカードでできる操作が出ます。光っているカードは今発動できます。墓地・除外・EXデッキの枠を押すと中身を見られます。<span class="pc-only">Ctrl+Z でひとつ戻せます。</span></p>
    <p class="menu-note ver">版：20270101-2229</p>
  </div>
</div>
<div class="overlay su" id="setup" hidden role="dialog" aria-modal="true" aria-labelledby="suTitle">
  <div class="box su-box">
    <div class="su-head"><button type="button" class="su-x" id="suBack" aria-label="戻る" hidden>‹</button><b id="suTitle">デュエルの準備</b><span class="su-dots" id="suDots" aria-hidden="true"></span><button type="button" class="su-x" id="suClose" aria-label="閉じる">✕</button></div>
    <div class="su-body"></div>
  </div>
</div>
<div class="overlay" id="pileDlg" hidden role="dialog" aria-modal="true"><div class="box" id="pileBox"></div></div>
<div class="overlay" id="netDlg" hidden role="dialog" aria-modal="true" aria-label="人と対戦の準備"><div class="box net-box" id="netBox"></div></div>
<div class="net-note" id="netNote" hidden aria-live="polite"></div>
<div class="overlay" id="guideDlg" hidden role="dialog" aria-modal="true" aria-label="操作ガイド"><div class="box gd-box" id="guideBox"></div></div>
<div class="overlay" id="rulingDlg" hidden role="dialog" aria-modal="true" aria-label="公式Q&amp;A"><div class="box rul-box" id="rulingBox"></div></div>
<div id="toast" role="status" hidden></div>
<div id="speech" hidden aria-live="polite"><div class="speech-who"></div><div class="speech-text"></div></div>
<div id="thinkSay" hidden aria-live="polite"><div class="speech-who"></div><div class="speech-text">考え中…</div></div>
<div id="askSay" hidden aria-live="polite"><div class="speech-who"></div><div class="as-name"></div><div class="as-text" tabindex="0"></div></div>
<div class="overlay ask" id="askDlg" hidden role="dialog" aria-modal="true" aria-labelledby="askTitle"><div class="box ask-box" id="askBox"></div></div>
<div class="overlay" id="reviewDlg" hidden role="dialog" aria-modal="true" aria-labelledby="reviewTitle"><div class="box" id="reviewBox"></div></div>
</div>
`;
