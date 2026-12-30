// CPU対戦の3D演出を、ダブルタップで最後まで飛ばすための聞き手（見本 lab-45 と同じ：320ms以内に2回押す）。12-13 MOMO（必須事項7）
// 演出が出ている間だけ聞く。盤・手札・LP の枠・何も無い所の指はここで受け止め、下の札の操作に化けないようにする。
// ボタン・窓・選ぶ欄（下の帯・メニュー・チェーン・扇の一覧・確認の窓など）の指は、そのまま通す
const OPEN = 'header, #dock, #chain, #trayHandle, .fan-layer, .overlay, [role="dialog"], [aria-modal="true"], .sheet, .sidecol, #scrim, .end-dlg, input, select, textarea, a';
const FIELD = '#board, #hand0, #hand1, #handHold, #tray, .pstrip';
const BARE = '.droot, .app, main';
const TYPES = ['pointerdown', 'pointerup', 'pointercancel', 'mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu', 'touchstart', 'touchend'];
const TWICE = 320, TAIL = 450;

/** この指は、演出が受け止めるものか */
function onField(e) {
  const els = e.composedPath().filter(n => n && n.nodeType === 1);
  if (els.some(n => n.matches(OPEN) || n.classList.contains('fx-behind'))) return false; // fx-behind＝演出を後ろで流しながら選んでいる時は、何も受け止めない
  if (els.some(n => n.matches(FIELD))) return true;
  const top = els[0];
  return !top || top === document.body || top === document.documentElement || !!top.shadowRoot || top.matches(BARE);
}

/** onSkip を、ダブルタップで1回だけ呼ぶ。返り値を呼ぶと聞くのをやめる（押しかけの指の残りは、少しの間だけ受け止めてからやめる） */
/** 152番（先輩 12-24）：下の真ん中の OK でも早送りできるように、いま聞いている聞き手を外から呼べるようにする（ダブルタップと同じ働き） */
const LIVE = new Set();
globalThis.__fxSkipLive = () => LIVE.size > 0;
globalThis.__fxSkipNow = () => { const f = [...LIVE].pop(); if (f) f(); return !!f; };
export function watchSkip(onSkip) {
  let last = 0, taken = 0, done = false, off = false;
  const fire = () => { LIVE.delete(fire); if (done) return; done = true; taken = performance.now(); try { onSkip(); } catch (err) { console.warn('[演出] 飛ばせない', err && err.message || err); } };
  LIVE.add(fire);
  const listen = e => {
    if (!e.isTrusted || !onField(e)) return; // 演出が自分で押すボタン（作りものの指）は通す
    const now = performance.now();
    if (e.type !== 'pointerdown' && !taken) return; // 演出の前から押していた指を離すのは、そのまま通す
    if (done && now - taken > TAIL) return;
    if (e.type === 'pointerdown') {
      taken = now;
      if (!done) {
        const twice = now - last < TWICE;
        last = twice ? 0 : now;
        if (twice) { done = true; LIVE.delete(fire); try { onSkip(); } catch (err) { console.warn('[演出] 飛ばせない', err && err.message || err); } }
      }
    }
    e.stopImmediatePropagation();
    if (e.type === 'touchend' || e.type === 'contextmenu') e.preventDefault(); // 2回タップの拡大・長押しの窓を出さない
  };
  for (const t of TYPES) addEventListener(t, listen, { capture: true, passive: false });
  const remove = () => { for (const t of TYPES) removeEventListener(t, listen, { capture: true }); };
  return () => {
    LIVE.delete(fire);
    if (off) return; off = true;
    const wait = TAIL - (performance.now() - taken);
    if (wait > 0) { done = true; taken = performance.now(); setTimeout(remove, TAIL); } else remove();
  };
}
