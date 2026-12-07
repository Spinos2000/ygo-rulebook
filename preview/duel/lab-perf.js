// 1コマの時間のメーター（lab-45.html に ?perf を付けた時だけ読み込む・試作版）。
// グラフは stats-gl 4.2.3（MIT） https://github.com/RenaudRohlinger/stats-gl 。読めない時は数字だけ出す。
// 33ms（1秒30コマ）を超えたコマがあると、枠と数字が赤くなる
const STATS = 'https://cdn.jsdelivr.net/npm/stats-gl@4.2.3/dist/main.js';
const LIMIT = 33.4;

export async function meter() {
  const box = document.createElement('div');
  box.id = 'perf'; box.setAttribute('aria-hidden', 'true');
  box.style.cssText = 'position:fixed;left:4px;top:4px;z-index:10000;pointer-events:none;font:800 12px/1.5 system-ui,sans-serif;font-variant-numeric:tabular-nums;color:#eafff6;background:rgba(0,10,12,.86);border:2px solid #3fd6a8;border-radius:8px;padding:4px 9px 5px;white-space:nowrap';
  const rows = [0, 1, 2].map(() => box.appendChild(document.createElement('div')));
  rows[0].textContent = '1コマの時間：再生すると出ます';
  document.body.appendChild(box);

  let stats = null;
  try {
    const { default: Stats } = await import(STATS);
    stats = new Stats({ trackGPU: false, horizontal: true });   // GPU の時間は取らない（描く面が別の枠の中にあり、iPhone の Safari では取れないため）
    stats.dom.style.cssText = 'position:fixed;left:4px;top:70px;z-index:10000;opacity:.92;pointer-events:none';
    document.body.appendChild(stats.dom);
  } catch (e) { console.warn('メーターの部品を読めません（数字だけ出します）', e); stats = null; }

  let last = 0, worst = 0, over = 0, count = 0, start = 0, shown = 0, recent = [], work = [];
  const mean = a => a.reduce((s, v) => s + v, 0) / Math.max(1, a.length);
  const write = () => {
    const now = mean(recent), peak = Math.max(0, ...recent), bad = peak > LIMIT;
    rows[0].textContent = `1コマ ${now.toFixed(1)}ms（直近の最悪 ${peak.toFixed(0)}ms）`;
    rows[1].textContent = `通しの最悪 ${worst.toFixed(0)}ms・33ms超 ${over}／${count}コマ`;
    rows[2].textContent = `描く命令 ${mean(work).toFixed(1)}ms`;
    rows[0].style.color = bad ? '#ff6b6b' : '';
    rows[1].style.color = worst > LIMIT ? '#ff6b6b' : '';
    box.style.borderColor = bad ? '#ff4d4d' : '#3fd6a8';
  };
  return {
    reset() { last = 0; worst = 0; over = 0; count = 0; recent = []; work = []; },
    begin() { start = performance.now(); try { stats?.begin(); } catch { stats = null; } },
    /** now＝そのコマの時刻（requestAnimationFrame の値） */
    end(now) {
      work.push(performance.now() - start); if (work.length > 30) work.shift();
      try { stats?.end(); stats?.update(); } catch { stats = null; }
      const gap = last ? now - last : 0; last = now;
      if (gap > 0 && gap < 1500) {   // 画面を離れていた時間は数えない
        recent.push(gap); if (recent.length > 30) recent.shift();
        worst = Math.max(worst, gap); count++; if (gap > LIMIT) over++;
      }
      if (now - shown > 250) { shown = now; write(); }
    },
    write,
  };
}
