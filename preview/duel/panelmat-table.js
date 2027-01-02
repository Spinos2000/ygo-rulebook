// 電子パネルのマットを、対戦の卓に敷く（先輩 12-17「光り方を合わせた後、試作版の対戦につなぐ」。デモ：lab/panelmat-duel.html）。
// マットの絵は lab-panelmat.js（演出の部品）。ここは対戦につなぐだけ：
//   ・卓の真ん中を広げて2段にする（上＝相手のLP・タイマー・自分のLP／下＝フェイズ）。いまのLP・タイマー・フェイズの欄から数字を読んで、光る板（ホログラム）で見せる
//   ・番の側が明るい（.droot の turn-me／turn-opp を見る）・攻撃と効果の対象の矢印（app.js が 'panelmat' の知らせを出す）
//   ・演出の間は、真ん中の2段・相手の手札を消す（fx-plugin.js の lpCurtain）
// 使えない・重い端末・動きを減らす設定・読み込みの失敗・遅い時は、今の卓のまま（戻る）。URL に ?mat=off でも今の卓。
import { deviceCanPlugin } from './fx-plugin.js?v=20270102-1038-bc15240044';
import { watchSlow, nextQuiet } from './solid.js?v=20270102-1038-bc15240044';
import { layTilt } from './board-tilt.js?v=20270102-1038-bc15240044';

const MAT_FILE = 'lab-fxmat-mat.js', MAT_V = '20270324190500';   // マットの部品を直した時は、日付を変える

/* お互いのエリアの間を広げ、真ん中に2段を置く。自分側の置き場だけを下へずらす（相手側は元のまま）。上のLP・タイマーの欄は、真ん中の板に入れ替える */
const WIDE = `
#side1, #clock, #side0 { display: none !important }
.droot:has(#result:not([hidden])) #hand1 { grid-row: 1 !important } .droot:has(#result:not([hidden])) #board, #result:not([hidden]) { grid-row: 2 !important }   /* 上の欄を消したので1段目が無い。決着の帯の段の番号も1つ上げる（2・3のままだと空いた1段目と間8pxができ、卓が8px動いた。残り表208番） */
#board { grid-template-rows: repeat(12, var(--hr, 34px)) !important }
#board { grid-template-columns: repeat(7, calc((100% - 24px) / 6.48)) !important; justify-content: center !important }   /* 端の列（デッキ・墓地・除外・フィールド・EX）も、真ん中の列と同じ幅にする */
#board .mz:not(.opp) { grid-row: 8 / span 2 !important }
#board .st:not(.opp) { grid-row: 10 / span 2 !important }
#board .fz:not(.opp), #board .pile:not(.opp)[data-pile$=":gy"] { grid-row: 9 / span 2 !important }
#board .pile[data-pile$=":banished"] { grid-row: 6 / span 2 !important }   /* 除外ゾーンは、真ん中の段（LP・タイマー・フェイズ）と同じ高さの線に並べる */
#board .pile:not(.opp)[data-pile$=":extra"], #board .pile:not(.opp)[data-pile$=":deck"] { grid-row: 11 / span 2 !important }
#board .phase-axis { grid-row: 6 / span 2 !important; grid-column: 2 / 7 !important; justify-self: center !important; width: 97% !important; margin: 0 0 2px !important; align-self: end !important; min-height: 0 !important; height: 24px !important; display: grid !important; grid-template-columns: repeat(6, minmax(0, 1fr)) !important; gap: 4px !important; column-gap: 4px !important; --gp: 4px !important; opacity: 1; filter: drop-shadow(0 5px 5px rgba(0, 0, 0, .55)) }
#pmBand { grid-column: 2 / 7; grid-row: 6 / span 2; justify-self: center; width: 97%; margin: 2px 0 0; align-self: start; display: flex; gap: 5px; align-items: stretch; z-index: 4; pointer-events: none; font-family: "Zen Kaku Gothic New", "Hiragino Sans", sans-serif; filter: drop-shadow(0 7px 5px rgba(0, 0, 0, .6)) }
#pmBand > div, #board .phase-axis .pa-tick { position: relative; overflow: hidden; border: 1.5px solid rgba(170, 230, 255, .9); box-shadow: 0 0 9px rgba(90, 200, 255, .65), inset 0 0 9px rgba(120, 210, 255, .35); color: #fff; font-weight: 700; text-shadow: 0 0 3px rgba(0, 10, 30, .95), 0 0 7px rgba(110, 215, 255, .95) }
#pmBand > div::after { content: ""; position: absolute; inset: 0; background: repeating-linear-gradient(0deg, rgba(255, 255, 255, .09) 0 1px, transparent 1px 3px); pointer-events: none }
#pmBand > div { display: flex; align-items: baseline; justify-content: center; gap: 4px; padding: 3px 7px; border-radius: 9px; background: linear-gradient(rgba(34, 74, 130, .62), rgba(16, 40, 80, .5)); white-space: nowrap }
#pmBand .lp { flex: 1 1 0; justify-content: space-between }
#pmBand .lp.me { border-color: rgba(255, 200, 150, .95); box-shadow: 0 0 9px rgba(255, 150, 60, .7), inset 0 0 9px rgba(255, 170, 90, .35); background: linear-gradient(rgba(120, 56, 16, .66), rgba(78, 34, 8, .54)); text-shadow: 0 0 3px rgba(30, 8, 0, .95), 0 0 7px rgba(255, 170, 90, .95) }
#pmBand small { font-size: 11px; font-weight: 700; max-width: 5.5em; overflow: hidden; text-overflow: ellipsis; flex: 0 0 auto }
#pmBand .lp:has(small.th) { gap: 2px; padding-left: 5px; padding-right: 5px } #pmBand small.th { max-width: none; overflow: visible; letter-spacing: -.04em; font-size: 10.5px }   /* 「考え中…」は切らずに全部出す */
#pmBand b { font: 700 18px/1 "Oswald", "Zen Kaku Gothic New", sans-serif; letter-spacing: .02em }
#pmBand .lp b.hit { color: #ff8a80 }
#pmBand .clock { flex: 0 0 66px; width: 66px; box-sizing: border-box; justify-content: center; overflow: hidden; font-variant-numeric: tabular-nums; flex-direction: column; align-items: center; gap: 0; padding: 2px 4px } #pmBand .clock b { font-variant-numeric: tabular-nums; font-size: 19px; line-height: 1.05 } #pmBand .clock .a { font: 700 11px/1.1 "Oswald", "Zen Kaku Gothic New", sans-serif }
#board .phase-axis .pa-tick { position: static !important; left: auto !important; top: auto !important; transform: none !important; translate: none !important; width: 100% !important; min-width: 0 !important; box-sizing: border-box !important; margin: 0 !important }
#board .phase-axis .pa-mark, #board .phase-axis .pa-line { display: none !important }
#board .phase-axis .pa-tick { background: linear-gradient(rgba(34, 74, 130, .62), rgba(16, 40, 80, .5)) !important; color: #fff !important; border-color: rgba(170, 230, 255, .9) !important; font-weight: 700 !important }
#board .phase-axis .pa-tick.cur { background: linear-gradient(rgba(255, 130, 40, .78), rgba(190, 70, 10, .66)) !important; border-color: rgba(255, 210, 160, .95) !important; box-shadow: 0 0 11px rgba(255, 150, 60, .85), inset 0 0 8px rgba(255, 190, 120, .5) }
/* 中央の帯（LP・時間・フェイズ）は、マットの3D（lab-panelmat.js の光の板）が描く（先輩 12-19）。ここの DOM は数字を読む元と、演出の透明度の合図としてだけ残し、見えなくする */
#pmBand, #board .phase-axis { visibility: hidden !important }
#trayLbl { display: inline-block; padding: 2px 12px; border-radius: 9px; background: #0b1226e6; color: #fff !important; font-weight: 700 !important; text-shadow: 0 1px 2px #000; opacity: 1 !important }
#board .zone.mz .zl, #board .zone.st .zl { display: none !important }
#board .zl, #board .pl { opacity: 1 !important; color: #eaf9ff !important; font-weight: 700 !important; letter-spacing: .02em; text-shadow: 0 0 3px rgba(0, 10, 30, .95), 0 0 6px rgba(0, 10, 30, .9), 0 0 9px rgba(110, 215, 255, .95); filter: drop-shadow(0 4px 3px rgba(0, 0, 0, .6)) }
/* 枠と枠のすき間をそろえる：魔法罠の段（と同じ段のデッキ・EXの山）を、外へ --dg だけずらす */
#board[data-tilt] > .st.opp { translate: calc(var(--c, 0) * var(--tx, 0px)) calc(var(--ry, 0px) - var(--dg, 0px)) !important }
#board[data-tilt] > .st:not(.opp) { translate: calc(var(--c, 0) * var(--tx, 0px)) calc(var(--ry, 0px) + var(--dg, 0px)) !important }
#board[data-tilt] > .pile.opp[data-pile$=":deck"] { translate: calc(-1 * var(--tp, 0px)) calc(0px - var(--dg, 0px)) !important }
#board[data-tilt] > .pile:not(.opp)[data-pile$=":deck"] { translate: var(--tp, 0px) var(--dg, 0px) !important }
#board[data-tilt] > .pile.opp[data-pile$=":extra"] { translate: var(--tp, 0px) calc(0px - var(--dg, 0px)) !important }
#board[data-tilt] > .pile:not(.opp)[data-pile$=":extra"] { translate: calc(-1 * var(--tp, 0px)) var(--dg, 0px) !important }
#board .pile > .card { transition: none !important }   /* 山の札を上へ寄せる位置（毎コマ計算）に、動きの遅れをつけない */
#board .pile > .card.mini { margin-bottom: 0 !important; transform-origin: 46% 46% !important; scale: .9 !important }   /* デッキ・EXなどの札の山は、枠の真ん中に（札の厚みの分だけ右下へ少し寄る） */
#board .zl, #board .pl { display: none !important }   /* 枠の中の文字（墓地・除外・デッキ・EX・フィールドなど）は出さない（先輩 12-18）。読み上げ用の名前は元のまま */
.tg-layer .tg-line { display: none }   /* 矢印はマットの光で出すので、点線の矢印は消す（対象の枠はそのまま） */`;

const txt = (el, q) => (el && el.querySelector(q) && el.querySelector(q).textContent || '').trim();

/**
 * root＝卓の shadowRoot。返り値は { stop }。出さない・出せない時は null（今の卓のまま）
 */
export async function mountPanelTable(root) {
  try {
    if (globalThis.__demoOwnFx || !deviceCanPlugin()) return null;
    if (/[?&]mat=off(&|$)/.test(location.search) || /[?&]tilt=0(&|$)/.test(location.search) || /\/(demo3d|lab-)[^/]*$/.test(location.pathname)) return null;   // 傾けない画面・見本の画面には敷かない（盤の傾きの上に敷くため）
    globalThis.__fx3d ||= { q: 'sp' };
    const mod = await import(new URL(MAT_FILE, import.meta.url).href + '?v=' + MAT_V);
    await nextQuiet(); // 卓を開いた直後の詰まりが終わってから描く面を作る（残り表14・57）
    if (globalThis.__demoOwnFx) return null;
    const droot0 = root.querySelector('.droot'); if (!droot0) return null;
    const api = mod.mountPanelMat({ root, detail: 3, shape: 'round' }); if (!api) return null;
    globalThis.__fxmatApi = api;   // 演出（lab-battle45fm.js）が、卓の点々を点の光で描くために使う（12-20）
    const style = root.ownerDocument.createElement('style'); style.textContent = WIDE; root.appendChild(style);
    const mark = on => { const b = root.getElementById('board'); if (!b) return; if (on) b.dataset.mat = '1'; else delete b.dataset.mat; try { layTilt(b); } catch { /* 次の描き直しで合う */ } };
    const timers = []; let mine = null, lastKey = '', onceT = 0;
    const every = (f, ms) => timers.push(setInterval(() => { try { f(); } catch (e) { console.warn('[電子パネル]', e && e.message || e); } }, ms));
    mark(true); every(() => { const b = root.getElementById('board'); if (b && !b.dataset.mat) mark(true); globalThis.__fxPlugin?.lockWatch?.(root); }, 500);   // 使えない手札の原因の札の赤い波紋（fx-plugin の lockWatch。付け済みなら何もしない）   // 卓が作り直されても印を付け直す

    /* 真ん中の上段：相手のLP・タイマー・自分のLP（いまの欄の値を読む。卓が作り直されても入れ直す） */
    const upsT = { t: null, u: 1.3 }; // 卓の傾きの形と、それで決めた起こす割合（同じ形なら測り直さない・残り表5・7 12-23）
    const band = () => {
      const board = root.getElementById('board'); if (!board) return;
      let el = board.querySelector('#pmBand');
      if (!el) { el = root.ownerDocument.createElement('div'); el.id = 'pmBand'; el.innerHTML = '<div class="lp opp"><small></small><b></b></div><div class="clock"><b class="t"></b><span class="a"></span></div><div class="lp me"><small>YOU</small><b></b></div>'; board.appendChild(el); }
      const s0 = root.getElementById('side0'), s1 = root.getElementById('side1'), ck = root.getElementById('clock');
      const set = (q, v) => { const n = el.querySelector(q); if (n && n.textContent !== String(v)) n.textContent = v; };
      const think = s1 && s1.querySelector('.think') && !s1.querySelector('.think').hidden;
      { const sm = el.querySelector('.lp.opp small'); if (sm) sm.classList.toggle('th', !!think); }
      set('.lp.opp small', think ? '考え中…' : (txt(s1, '.who') || 'CPU'));
      set('.lp.opp b', txt(s1, '.lp')); set('.lp.me b', txt(s0, '.lp'));
      set('.clock .t', txt(ck, '.ck-t')); set('.clock .a', txt(ck, '.ck-a'));
      { const bt = board.style.transform; if (bt !== upsT.t || !bt) { const m = (getComputedStyle(board).transform.match(/matrix3d\(([^)]+)\)/) || [])[1]; const c = m && Number(m.split(',')[5]); upsT.t = bt; upsT.u = c > .3 ? Math.min(1.6, 1 / c) : 1.3; } const u = upsT.u; if (el.dataset.ups !== u.toFixed(2)) { el.dataset.ups = u.toFixed(2); el.style.setProperty('--ups', u.toFixed(3)); } } // 卓の傾きで縮んだ縦の分だけ起こす
    };

    /* 中央の光の板の絵（canvas）：数字・名前・時間・フェイズの字を、DOMの欄から読んで描く。変わった時だけ描き直す（時間は毎秒1回） */
    const PL = mod.PLATE, PW = 1280, PH = Math.round(PW / PL.ratio), cv = root.ownerDocument.createElement('canvas'); cv.width = PW; cv.height = PH;
    const g2 = cv.getContext('2d'); let psig = '';
    const rr = (x, y, w, h, r) => { g2.beginPath(); g2.moveTo(x + r, y); g2.arcTo(x + w, y, x + w, y + h, r); g2.arcTo(x + w, y + h, x, y + h, r); g2.arcTo(x, y + h, x, y, r); g2.arcTo(x, y, x + w, y, r); g2.closePath(); };
    const FJ = '700 {S}px "Zen Kaku Gothic New", "Hiragino Sans", sans-serif', FO = '700 {S}px Oswald, "Zen Kaku Gothic New", sans-serif';
    const paint = () => {
      const board = root.getElementById('board'); if (!board) return;
      const el = board.querySelector('#pmBand'), ax = board.querySelector('.phase-axis'); if (!el) return;
      const q = s => (el.querySelector(s) && el.querySelector(s).textContent || '').trim();
      const ticks = ax ? [...ax.querySelectorAll('.pa-tick')] : [], cur = Math.max(0, ticks.findIndex(t => t.classList.contains('cur'))), hit = !!el.querySelector('.lp.opp b.hit'), hitMe = !!el.querySelector('.lp.me b.hit');
      const d = root.querySelector('.droot'), myTurn = d && d.classList.contains('turn-me');
      const sig = [q('.lp.opp small'), q('.lp.opp b'), q('.lp.me small'), q('.lp.me b'), q('.clock .t'), q('.clock .a'), cur, hit, hitMe, myTurn, ticks.map(t => t.textContent).join()].join('|');
      api.plateCur(cur); if (sig === psig) return; psig = sig;
      g2.clearRect(0, 0, PW, PH);
      // 外を囲む大きい板は無い：1枚ずつ別の板を描く（浮き・厚み・影は3D側）
      const X = f => f * PW, Y = f => f * PH, ty0 = Y(PL.topY0), th = Y(PL.topY1) - ty0;
      const cell = (x0, x1, col, fillA, fillB, glow) => { rr(X(x0), ty0, X(x1) - X(x0), th, 24); const gr = g2.createLinearGradient(0, ty0, 0, ty0 + th); gr.addColorStop(0, fillA); gr.addColorStop(1, fillB); g2.fillStyle = gr; g2.fill(); g2.lineWidth = 4; g2.strokeStyle = col; g2.shadowColor = glow; g2.shadowBlur = 14; g2.stroke(); g2.shadowBlur = 0; };
      const text = (t, x, y, font, sz, col, align, glow) => { g2.font = font.replace('{S}', sz); g2.textAlign = align; g2.textBaseline = 'middle'; g2.shadowColor = glow || 'rgba(0,10,30,.95)'; g2.shadowBlur = glow ? 14 : 5; g2.fillStyle = col; g2.fillText(t, x, y); g2.shadowBlur = 0; g2.fillText(t, x, y); };
      // 相手のLP（左）・時間（中）・自分のLP（右）
      cell(PL.top[0][0], PL.top[0][1], 'rgba(170,230,255,.95)', 'rgba(34,74,130,.66)', 'rgba(16,40,80,.55)', 'rgba(90,200,255,.7)');
      cell(PL.top[1][0], PL.top[1][1], 'rgba(170,230,255,.9)', 'rgba(34,74,130,.66)', 'rgba(16,40,80,.55)', 'rgba(90,200,255,.6)');
      cell(PL.top[2][0], PL.top[2][1], 'rgba(255,200,150,.95)', 'rgba(120,56,16,.7)', 'rgba(78,34,8,.58)', 'rgba(255,150,60,.75)');
      const cy = ty0 + th / 2;
      text(q('.lp.opp small') || 'CPU', X(.07), cy, FJ, 46, '#eaf9ff', 'left', 'rgba(110,215,255,.9)');
      text(q('.lp.opp b'), X(.365), cy + 4, FO, 112, hit ? '#ff8a80' : '#fff', 'right', 'rgba(110,215,255,.9)');
      text(q('.clock .t'), X(.5), cy - 20, FO, 64, '#fff', 'center', 'rgba(110,215,255,.9)');
      text(q('.clock .a'), X(.5), cy + 36, FO, 40, '#dff4ff', 'center', 'rgba(110,215,255,.8)');
      text(q('.lp.me small') || 'YOU', X(.635), cy, FJ, 46, '#fff3e4', 'left', 'rgba(255,170,90,.9)');
      text(q('.lp.me b'), X(.93), cy + 4, FO, 112, hitMe ? '#ff8a80' : '#fff', 'right', 'rgba(255,170,90,.9)');
      // フェイズの列（今のフェイズの光る印は、3D側の板が滑って光らせる）
      const cw = (PL.x1 - PL.x0 - PL.gap * (PL.cols - 1)) / PL.cols, py0 = Y(PL.phY0), ph = Y(PL.phY1) - py0, names = ticks.length ? ticks.map(t => t.textContent.trim()) : ['DP', 'SP', 'M1', 'BP', 'M2', 'EP'];
      for (let k = 0; k < PL.cols; k++) {
        const x0 = PL.x0 + k * (cw + PL.gap); rr(X(x0), py0, X(cw), ph, 22); g2.fillStyle = 'rgba(10,30,70,.62)'; g2.fill(); g2.lineWidth = 3.5; g2.strokeStyle = 'rgba(170,230,255,.8)'; g2.stroke();   // 今のフェイズの光は3D側の光の筋が見せる
        text(names[k] || '', X(x0 + cw / 2), py0 + ph / 2 + 2, FO, 62, k === cur ? '#fff' : k < cur ? '#b9d7ee' : '#e6f8ff', 'center', k === cur ? (myTurn ? 'rgba(255,160,70,.95)' : 'rgba(110,190,255,.95)') : 'rgba(110,215,255,.8)');
      }
      api.plateTouch();
    };
    api.setPlate(cv);
    try { root.ownerDocument.fonts.load(FO.replace('{S}', 40)); root.ownerDocument.fonts.load(FJ.replace('{S}', 40)); root.ownerDocument.fonts.ready.then(() => { psig = ''; }); root.ownerDocument.fonts.addEventListener('loadingdone', () => { psig = ''; }); } catch { /* 字体が無くても描く */ }

    /* 盤が描き直されて板が消えたら、その場で入れ直す（待たずに戻す。待つと、描き直しの多い場面で板が消えたままに見える） */
    let mo = null, moOn = null; const watchBoard = () => { const b = root.getElementById('board'); if (!b || b === moOn) return; if (mo) mo.disconnect(); moOn = b; mo = new MutationObserver(() => { if (!b.querySelector(':scope > #pmBand')) { try { band(); } catch { /* 次の周期で入る */ } } }); mo.observe(b, { childList: true }); };

    /* 番の側を明るく */
    const turn = () => { const d = root.querySelector('.droot'); if (!d) return; const m = d.classList.contains('turn-me') ? true : d.classList.contains('turn-opp') ? false : null; if (m !== null && m !== mine) { mine = m; api.setTurn(m); } };

    /* 矢印：app.js の知らせ（{ kind:'attack'|'target', pairs:[[札の番号, 相手の札の番号|null]] }）→ 札のいる置き場へ */
    const zoneOf = uid => { const e = uid == null ? null : root.querySelector(`#board [data-uid="${uid}"]`), z = e && e.closest('[data-zone]'); return z ? z.dataset.zone : null; };
    const onMat = ev => {
      const { kind, pairs, once } = ev.detail || {}, key = kind + JSON.stringify(pairs || []);
      if (key === lastKey && !once) return; lastKey = key; clearTimeout(onceT);
      api.clear();
      const p = pairs && pairs[0]; if (!p) return;
      const from = zoneOf(p[0]); let to = zoneOf(p[1]);
      if (!to && p[1] == null && kind === 'attack') { const fz = from && root.querySelector('#board [data-zone="' + from + '"]'), foe = !!(fz && fz.classList.contains('opp')), z = root.querySelector(foe ? '#board .st:not(.opp)[data-zone$=":2"]' : '#board .st.opp[data-zone$=":2"]'); to = z && z.dataset.zone; }   // ダイレクトアタック＝守る側の陣地の奥へ（CPUの攻撃なら手前＝自分の側。先輩 12-22「ダイレクトアタックの方向をこちらにむけて」）
      if (from && to) { api.arrow({ from, to, kind }); if (once) onceT = setTimeout(() => api.clear(), 1500); }   // 攻撃の知らせは1回分だけ（飛び終わったら消える）
    };
    droot0.addEventListener('panelmat', onMat);

    every(() => { if (!api.alive) stop(); }, 1000); every(band, 300); every(paint, 250); every(turn, 250); every(watchBoard, 300); band(); turn(); watchBoard();
    const stop = () => { unwatch(); timers.forEach(clearInterval); if (mo) mo.disconnect(); droot0.removeEventListener('panelmat', onMat); api.stop(); style.remove(); root.getElementById('pmBand')?.remove(); mark(false); };
    const unwatch = watchSlow(root, () => { console.warn('[電子パネル] この端末では遅いので、今の卓に戻す'); stop(); });
    return { stop, api };
  } catch (e) { console.warn('[電子パネル] 出せないので、今の卓のまま', e && e.message || e); return null; }
}
