// 手札の3つの見え方（先輩 12-16）の「配置と見た目」を、ここ1か所にまとめる。
// 先輩「後でLPのUIなど全ての配置とデザインを変更する」→ 置き場所・大きさ・色を変える時は、この中の変数と規則だけを直せばよい（動き方は app.js の setView / board-tilt.js の setHv）。
//   ふだん（normal）  ：今まで通り。手札が下に開いている。卓は26度
//   操作の形（ops）    ：手札は裏向きの束になって画面の左（左手モードは右）に置かれる。卓は40度に傾いて上へずれ、下に大きな空き。
//                        空きの右側（左手モードは左側）に、右手の親指で押しやすい大きなボタンを並べる
//   卓を見る形（look） ：手札は画面の下へ出て見えなくなる。卓はほぼ真上（7度）から。ボタンは細い1段だけ下に残す
// クラス：.droot.hv-ops / .droot.hv-look、左手モードは .droot.hv-lefty
export const HV_CSS = `
/* ===== 手札の3つの見え方：配置の変数（ここを変えると配置が変わる） ===== */
.droot {
  --hv-ops-h: clamp(200px, 30vh, 270px);      /* 操作の形：下の空き（ボタンの欄）の高さ */
  --hv-deck-w: clamp(124px, 36vw, 220px);     /* 操作の形：裏向きの束の置き場の幅 */
  --hv-deck-card: clamp(92px, 26vw, 150px);   /* 束の1枚の幅 */
  --hv-btn-h: 64px;                           /* 親指で押すボタンの高さ */
  --hv-gap: 8px;
  --hv-ease: cubic-bezier(.22, .9, .25, 1);
  --hv-ms: .38s;
}
/* 横向きのスマホ（縦が短い）：欄を低くして、ボタンも少し小さく */
@media (max-height: 520px) { .droot { --hv-ops-h: 48vh; --hv-btn-h: 42px; --hv-deck-card: 54px } }
@media (min-width: 861px) { .droot { --hv-ops-h: clamp(220px, 34vh, 300px); --hv-deck-w: 220px; --hv-deck-card: 104px } }

/* ----- 手札そのもの：操作の形・卓を見る形では、画面の下へ出て見えなくなる ----- */
#hand0 { transition: opacity var(--hv-ms) var(--hv-ease), transform var(--hv-ms) var(--hv-ease) }
.droot.hv-ops #hand0, .droot.hv-look #hand0 { opacity: 0; transform: translateY(46px); pointer-events: none }
.droot.hv-ops #hand0 .card, .droot.hv-look #hand0 .card { pointer-events: none }

/* 手札の上の案内：傾けず・太く・はっきり読める大きさで（卓の外、手札の上） */
.droot .tray-handle { transform: none !important; height: 26px !important; padding-left: 12px !important; font-size: 12px !important; font-weight: 800 !important; color: var(--ink) !important; text-shadow: none !important; justify-content: flex-start !important }
.droot .tray-handle .tray-lbl { font-weight: 800; letter-spacing: 0 }

/* ----- 裏向きの束（手札を持つ側の端） ----- */
.droot .hand-hold .hv-deck { position: relative; display: block; width: 100%; height: 100% }
.droot .hand-hold .hv-deck-card { position: absolute; left: 50%; bottom: calc(var(--hv-ops-h) * .22 + var(--i) * 4px); width: var(--hv-deck-card); font-size: calc(var(--hv-deck-card) / 10.4);
  transform: translateX(-50%) rotate(var(--r)); box-shadow: 0 5px 12px rgba(0, 0, 0, .42); pointer-events: none }
.droot .hand-hold .hv-count { position: absolute; left: 50%; bottom: calc(var(--hv-ops-h) * .2 - 34px); transform: translateX(-50%); white-space: nowrap; padding: 3px 12px; border-radius: 999px;
  background: var(--panel); color: var(--ink); border: 1px solid var(--line); font-size: 13px; font-weight: 800 }
.droot.hv-ops .hand-hold { display: block; position: fixed; left: 2px; right: auto; top: auto; bottom: 0; width: var(--hv-deck-w); height: var(--hv-ops-h); margin: 0; padding: 0; border: 0; background: none;
  z-index: 9; cursor: pointer; filter: none; overflow: visible; opacity: 1; transform: none; pointer-events: auto; animation: hvIn var(--hv-ms) var(--hv-ease) both }
.droot.hv-ops.hv-lefty .hand-hold { left: auto; right: 2px }
.droot.hv-ops.hand-lifted .hand-hold { opacity: 0 }
/* 卓を見る形：束は出さない（引く・サーチの演出が手札へ降ろす先として、画面の下の外に置いておく） */
.droot.hv-look .hand-hold { display: block; position: fixed; left: 50%; bottom: -90px; top: auto; right: auto; width: 60px; height: 60px; visibility: hidden; pointer-events: none; transform: none; opacity: 1 }
@keyframes hvIn { from { opacity: 0; transform: translateY(26px) } to { opacity: 1; transform: none } }

/* ----- ボタンの欄（ドック）：画面の下に固定。ボタンは order と grid-column だけで並べる ----- */
.droot.hv-ops .dock, .droot.hv-look .dock {
  position: fixed; top: auto; bottom: 0; margin: 0; z-index: 8; transform: none; opacity: 1; pointer-events: auto; overflow: hidden auto;
  display: grid; grid-template-areas: none; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: var(--hv-gap); align-content: end; align-items: stretch;
  padding: 10px 12px calc(12px + env(safe-area-inset-bottom, 0px)); border: none; border-radius: 18px 18px 0 0; background: var(--panel); box-shadow: 0 -6px 20px rgba(0, 0, 0, .28);
  animation: hvIn var(--hv-ms) var(--hv-ease) both }
.droot.hv-ops .dock { left: var(--hv-deck-w); right: 0; height: auto; max-height: var(--hv-ops-h) } /* 中身の高さだけ（何も入っていない白い板を作らない）。余った高さは卓に使う */
.droot.hv-ops.hv-lefty .dock { left: 0; right: var(--hv-deck-w) }
.droot.hv-look .dock { left: 0; right: 0; height: auto; max-height: 40vh; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.6fr) }
.droot.hv-ops .dock-extra, .droot.hv-ops .dock-acts, .droot.hv-look .dock-extra, .droot.hv-look .dock-acts { display: contents }
.droot.hv-ops .dock-status, .droot.hv-look .dock-status { grid-area: auto; grid-column: 1 / -1; order: 1; display: grid; gap: 1px; min-height: 0; max-height: none; overflow: hidden }
.droot.hv-ops #actor, .droot.hv-look #actor { white-space: normal; overflow: visible; text-overflow: clip; font-size: 15px; font-weight: 800; line-height: 1.3 }
.droot.hv-ops #phaseBtns, .droot.hv-look #phaseBtns { grid-area: auto; grid-column: 1 / -1; order: 2; display: flex; flex-wrap: wrap; gap: 6px; height: auto; min-height: 0; max-height: none; overflow: visible; visibility: visible }
.droot.hv-ops #phaseBtns:empty, .droot.hv-look #phaseBtns:empty, .droot.hv-ops .dock.free #phaseBtns, .droot.hv-look .dock.free #phaseBtns { display: none }
.droot.hv-ops #phaseBtns .btn, .droot.hv-look #phaseBtns .btn { flex: 1 1 auto; min-height: 44px; padding: 4px 12px; font-size: 14px; white-space: normal }
/* 小さなボタン（自動パスを止める・記録・勝率の振り返り・ホームへ）は、並べて1段に */
.droot.hv-ops :is(#stopBtn, #logBtn, #reviewBtn, #homeBtn, #menuBtn, #closeDuel, #surrenderDock):not([hidden]), .droot.hv-look :is(#stopBtn, #logBtn, #reviewBtn, #homeBtn, #menuBtn, #closeDuel, #surrenderDock):not([hidden]) { grid-column: 1 / -1; order: 3; display: inline-flex; align-items: center; justify-content: center; min-height: 40px; font-size: 13px; font-weight: 800; padding: 2px 10px; white-space: normal; line-height: 1.2; text-align: center }
.droot.hv-ops #stopBtn::before, .droot.hv-look #stopBtn::before { content: none }
.droot.hv-look :is(#stopBtn, #logBtn, #reviewBtn, #homeBtn, #menuBtn, #closeDuel, #surrenderDock):not([hidden]) { grid-column: auto }
.droot.hv-ops #stopBtn, .droot.hv-look #stopBtn { font-size: 13px }
.droot.hv-ops #homeBtn, .droot.hv-look #homeBtn { font-size: 13px } .droot.hv-ops #homeBtn::before, .droot.hv-look #homeBtn::before { content: none }
/* 親指のボタン：巻き戻し・エンド（2度押し）・進む。いちばん下・いちばん外側が押しやすい */
.droot.hv-ops #endBtn, .droot.hv-look #endBtn { white-space: normal !important; line-height: 1.2; text-align: center }
.droot.hv-ops #endBtn.armed, .droot.hv-look #endBtn.armed { font-size: 14px; font-weight: 800; background: #b3261e !important; color: #fff !important; border-color: #7f1912 !important; text-shadow: none }
.droot.hv-ops :is(#undoMini, #endBtn):not([hidden]), .droot.hv-look :is(#undoMini, #endBtn):not([hidden]) { display: inline-flex; align-items: center; justify-content: center; min-height: var(--hv-btn-h); width: auto; flex: none; font-size: 16px; font-weight: 800; padding: 2px 10px; white-space: nowrap }
.droot.hv-ops #undoMini::before, .droot.hv-look #undoMini::before { content: none }
.droot.hv-ops #undoMini, .droot.hv-look #undoMini { order: 5 } .droot.hv-ops #endBtn, .droot.hv-look #endBtn { order: 6 }
.droot.hv-ops #goBtn, .droot.hv-look #goBtn { grid-area: auto; grid-column: 1 / -1; order: 7; width: 100%; max-width: none; min-width: 0; min-height: var(--hv-btn-h); font-size: 17px; font-weight: 800; padding: 4px 12px }
.droot.hv-ops #goBtn small, .droot.hv-look #goBtn small { display: none }
.droot.hv-ops #undoMini[hidden], .droot.hv-look #undoMini[hidden] { display: none }
.droot.hv-ops #actorHint, .droot.hv-ops #oppInfo { display: none }
.droot.hv-look #actorHint, .droot.hv-look #oppInfo { display: none }
/* 卓を見る形：ボタンは細い1段（巻き戻し・エンド・進む）。説明・小さなボタンは文字を詰める */
.droot.hv-look #goBtn { grid-area: auto; grid-column: auto; order: 7 } .droot.hv-look #endBtn { order: 6 } .droot.hv-look #undoMini { order: 5 }
.droot.hv-look :is(#undoMini, #endBtn):not([hidden]), .droot.hv-look #goBtn { min-height: 48px }
.droot.hv-look .dock-status { padding: 0 2px } .droot.hv-look #actor { font-size: 14px }
/* 左手モード：ボタンの並びも左右逆（いちばん外側＝画面の左端が進む） */
.droot.hv-lefty.hv-ops #undoMini { order: 6 } .droot.hv-lefty.hv-ops #endBtn { order: 5 }
.droot.hv-lefty.hv-look #undoMini { order: 7 } .droot.hv-lefty.hv-look #goBtn { order: 5 } .droot.hv-lefty.hv-look #endBtn { order: 6 }
.droot.hv-lefty.hv-look .dock { grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr) minmax(0, 1fr) }
/* 巻き戻しは、上のボタンを無くした分、下の枠に常に出す（オンラインだけは duel-ui.js の .net-on で隠れる） */

/* ----- パソコン：自分のLPの欄は、ボタンの欄の上に置く（スマホは上の帯のまま） ----- */
@media (min-width: 861px) {
  /* 先輩 12-16：LPの欄は、どの形でも上に2つ並べる（PCも同じ形） */
}

/* ----- 画面の端の小さな切り替えボタン（パソコン）：手札／操作／卓 ----- */
.hv-switch { display: none }
@media (min-width: 861px) {
  .droot .hv-switch { display: flex; flex-direction: row; gap: 4px; position: static; justify-self: end; z-index: 12; padding: 4px; border-radius: 12px; background: var(--panel); border: 1px solid var(--line); box-shadow: var(--shadow) }
  /* 右の列（記録・案内の文）に重ならないよう、右の列の一番上に、文字と並べて置く（先輩 12-16：文字が隠れていた） */
  .hv-switch button { min-width: 58px; min-height: 40px; padding: 2px 6px; border-radius: 9px; border: 1px solid transparent; background: none; color: var(--ink); font: inherit; font-size: 13px; font-weight: 800; cursor: pointer }
  .hv-switch button[aria-pressed="true"] { background: var(--accent); color: #fff }
  .hv-switch button:hover:not([aria-pressed="true"]) { border-color: var(--sig, var(--accent)) }
  .droot.fx-stage .hv-switch { opacity: 0; pointer-events: none }
}
@media (prefers-reduced-motion: reduce) { .droot .hand-hold, .droot .dock, #hand0 { animation: none !important; transition: none !important } }
/* ===== 先輩 12-17：左に払う＝Menu・Surrender・Exit・Log・Undo／下に払う＝Next Phase・End・Auto Pass（英語の太字ボタン） ===== */
.droot:not(.hv-ops):not(.hv-look) :is(#surrenderDock, #exitBtn, #autoPassBtn) { display: none !important }
.droot.hv-ops.hv-ops .dock :is(#menuBtn, #surrenderDock, #exitBtn, #logBtn, #undoMini, #endBtn, #autoPassBtn, #goBtn),
.droot.hv-look.hv-look .dock :is(#menuBtn, #surrenderDock, #exitBtn, #logBtn, #undoMini, #endBtn, #autoPassBtn, #goBtn) {
  font-size: 0 !important; line-height: 1; display: inline-flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; width: auto; min-width: 0; padding: 4px 8px;
  border: 2px solid var(--edge, #3a4660); border-radius: 14px; background: color-mix(in srgb, var(--panel, #1b2333) 70%, #fff 8%); color: var(--ink, #eaf0fb); box-shadow: 0 2px 0 rgba(0, 0, 0, .35); white-space: nowrap }
.droot.hv-ops.hv-ops .dock :is(#menuBtn, #surrenderDock, #exitBtn, #logBtn, #undoMini, #endBtn, #autoPassBtn, #goBtn)::before,
.droot.hv-look.hv-look .dock :is(#menuBtn, #surrenderDock, #exitBtn, #logBtn, #undoMini, #endBtn, #autoPassBtn, #goBtn)::before {
  content: attr(data-en); display: block; font-size: 15px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: inherit }
.droot.hv-ops.hv-ops .dock :is(#menuBtn, #surrenderDock, #exitBtn, #logBtn, #undoMini, #endBtn, #autoPassBtn, #goBtn)::after,
.droot.hv-look.hv-look .dock :is(#menuBtn, #surrenderDock, #exitBtn, #logBtn, #undoMini, #endBtn, #autoPassBtn, #goBtn)::after { content: none; font-size: 11px; font-weight: 700; letter-spacing: .06em; opacity: .9 }
.droot.hv-look.hv-look .dock #goBtn::after { content: attr(data-sub); text-transform: uppercase }
.droot.hv-look.hv-look .dock #goBtn { background: var(--accent, #3b82f6); border-color: var(--accent, #3b82f6); color: #fff }
.droot.hv-look.hv-look .dock #goBtn::before { font-size: 17px }
.droot.hv-look.hv-look .dock #autoPassBtn::after { content: attr(data-st); padding: 0 8px; border-radius: 999px; background: rgba(255, 255, 255, .16) }
.droot.hv-look.hv-look .dock #autoPassBtn[aria-pressed=true] { border-color: #3fb27f } .droot.hv-look.hv-look .dock #autoPassBtn[aria-pressed=true]::after { background: #3fb27f; color: #04210f }
.droot.hv-look.hv-look .dock #autoPassBtn[aria-pressed=false]::after { background: #6b7487; color: #fff }
.droot.hv-ops.hv-ops .dock :is(#surrenderDock, #exitBtn) { border-color: #b3261e; color: #b3261e }
.droot.hv-ops.hv-ops .dock :is(#surrenderDock, #exitBtn).armed, .droot.hv-look.hv-look .dock #endBtn.armed { background: #b3261e !important; border-color: #7f1912; color: #fff }
.droot.hv-ops.hv-ops .dock :is(#surrenderDock, #exitBtn, #endBtn).armed::before, .droot.hv-look.hv-look .dock #endBtn.armed::before { content: attr(data-armed) }
.droot.hv-look.hv-look .dock #endBtn[hidden] { display: inline-flex; opacity: .4; pointer-events: none }
/* 左に払った形：1段目 Menu／Log／Undo、2段目 Surrender／Exit */
.droot.hv-ops.hv-ops .dock { grid-template-columns: repeat(6, minmax(0, 1fr)) }
.droot.hv-ops.hv-ops .dock :is(#stopBtn, #endBtn, #goBtn, #autoPassBtn, #closeDuel, #homeBtn) { display: none !important }
.droot.hv-ops.hv-ops .dock :is(#menuBtn, #logBtn, #undoMini):not([hidden]) { grid-column: span 2 !important; min-height: 48px; order: 5 !important }
.droot.hv-ops.hv-ops .dock :is(#surrenderDock, #exitBtn):not([hidden]) { grid-column: span 3 !important; min-height: 48px; order: 6 !important }
.droot.hv-ops.hv-ops .dock #undoMini:disabled { opacity: .45 }
/* 下に払った形：Next Phase（親指側・広い）／End／Auto Pass */
.droot.hv-look.hv-look .dock :is(#menuBtn, #surrenderDock, #exitBtn, #logBtn, #undoMini, #stopBtn, #closeDuel, #homeBtn) { display: none !important }
.droot.hv-look.hv-look .dock :is(#endBtn, #autoPassBtn, #goBtn) { min-height: 56px !important; grid-column: auto !important; width: 100% }
.droot.hv-look.hv-look .dock #autoPassBtn { order: 5 !important } .droot.hv-look.hv-look .dock #endBtn { order: 6 !important } .droot.hv-look.hv-look .dock #goBtn { order: 7 !important }
.droot.hv-lefty.hv-look.hv-look .dock #goBtn { order: 5 !important } .droot.hv-lefty.hv-look.hv-look .dock #autoPassBtn { order: 7 !important }

.droot.hv-ops.hv-ops .dock :is(#menuBtn, #surrenderDock, #exitBtn, #logBtn, #undoMini):not([hidden]) { display: inline-flex !important }
.droot.hv-ops.hv-ops .dock #menuBtn:not([hidden]) { order: 5 !important } .droot.hv-ops.hv-ops .dock #logBtn:not([hidden]) { order: 6 !important } .droot.hv-ops.hv-ops .dock #undoMini:not([hidden]) { order: 7 !important }
.droot.hv-ops.hv-ops .dock #surrenderDock:not([hidden]) { order: 8 !important } .droot.hv-ops.hv-ops .dock #exitBtn:not([hidden]) { order: 9 !important }

`;

export const HV_MARKUP = `<div class="hv-switch" id="hvSwitch" role="group" aria-label="手札と卓の見え方"><button type="button" data-hv="normal" aria-pressed="true" title="手札を開く（ふだんの形）">手札</button><button type="button" data-hv="ops" aria-pressed="false" title="手札をたたんで、ボタンを下に大きく出す">操作</button><button type="button" data-hv="look" aria-pressed="false" title="手札をしまって、卓を真上から見る">卓</button></div>`;
