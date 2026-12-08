// 演出の調整画面（lab-45.html?card=reborn&edit を付けた時だけ読み込む・試作版専用）。
// Theatre.js 0.7.2（版固定の jsdelivr）：core は Apache-2.0、studio（画面）は AGPL-3.0。studio は改変せず、ここで読み込むだけ。本番には出さない。
// つまみを動かすと見本にすぐ反映し、「値を書き出す」で lab-reborn45.js の TUNE に貼る1行を出す。値はこの端末のブラウザにも残る
// 時間の線は自前の細い帯（Theatre の時間の線はキーを打たないと出ず、出ると下半分の卓が隠れるため）
// 注：studio の中の更新確認はこの配布物では process が無く止まる（コンソールに1件出る。外へは問い合わせない）。止まったままにする
const SRC = 'https://cdn.jsdelivr.net/npm/@theatre/browser-bundles@0.7.2/dist/core-and-studio.js';
const KNOBS = [   // [名前, 画面の見出し, 下限, 上限]
  ['rays', '光の筋', 0, 3], ['glow', '光の強さ', 0, 2], ['wave', 'ゆがみ', 0, 3], ['shake', '揺れ', 0, 3], ['ankh', 'アンク大きさ', .5, 1.6], ['words', '文字の大きさ', .6, 1.8],
];

const load = () => new Promise((ok, ng) => {
  const s = document.createElement('script'); s.src = SRC;
  s.onload = () => window.Theatre ? ok(window.Theatre) : ng(new Error('調整画面の部品が使えません'));
  s.onerror = () => ng(new Error('調整画面の部品を読めません'));
  document.head.appendChild(s);
});

/** tune＝部品が毎コマ読む値の入れ物、seconds＝演出の長さ、marks＝[場面の名前, ms]、seek(ms)＝その時刻の絵で止める、resume(ms)＝そこから再生、redraw()＝今の絵を描き直す */
export async function editor({ tune, seconds, marks, seek, resume, redraw }) {
  const { core, studio } = await load();
  studio.initialize();
  const start = { ...tune }, num = (v, min, max, label) => core.types.number(v, { range: [min, max], nudgeMultiplier: .01, label });
  const props = { speed: num(1, .25, 2, '速さ') };
  for (const [key, label, min, max] of KNOBS) props[key] = num(start[key], min, max, label);
  const sheet = core.getProject('死者蘇生の調整').sheet('見本'), obj = sheet.object('つまみ', props);
  studio.setSelection([obj]);
  let speed = 1, playing = false, virtual = null, real = null, at_ = 0;
  obj.onValuesChange(v => {
    speed = v.speed;
    for (const [key] of KNOBS) tune[key] = v[key];
    if (!playing) redraw();
  });

  // 「値を書き出す」
  const css = 'position:fixed;z-index:10001;font:800 14px/1.5 system-ui,sans-serif;';
  const button = document.createElement('button'); button.type = 'button'; button.textContent = '値を書き出す';
  button.style.cssText = 'flex:none;font:800 14px/1.5 system-ui,sans-serif;padding:6px 12px;border-radius:10px;border:2px solid #7fffd4;background:#062a23;color:#eafff6;cursor:pointer';
  const sheetBox = document.createElement('div');
  sheetBox.style.cssText = css + 'left:50%;top:76px;transform:translateX(-50%);width:min(92vw,560px);padding:10px;border-radius:10px;border:2px solid #7fffd4;background:#03201a;color:#eafff6;display:none';
  const note = document.createElement('div'), area = document.createElement('textarea');
  area.readOnly = true; area.rows = 3; area.style.cssText = 'width:100%;box-sizing:border-box;margin-top:6px;font:700 13px/1.5 ui-monospace,monospace';
  sheetBox.append(note, area);
  const round = v => Math.round(v * 100) / 100;
  const text = () => `const TUNE = { ${KNOBS.map(([key]) => `${key}: ${round(tune[key])}`).join(', ')} };   // 速さ ${round(speed)}`;
  button.onclick = () => {
    if (sheetBox.style.display !== 'none') { sheetBox.style.display = 'none'; return; }
    area.value = text(); sheetBox.style.display = 'block'; area.select();
    note.textContent = 'この1行を送ってください';
    navigator.clipboard?.writeText(area.value).then(() => { note.textContent = 'コピーしました。この1行を送ってください'; }).catch(() => {});
  };
  // 時間の線：つまむと、その時刻の絵で止まる。▶はそこから再生（選ぶ場面より先は、見本でカードを選んでから）
  const bar = document.createElement('div');
  bar.style.cssText = css + 'left:50%;top:8px;transform:translateX(-50%);width:min(94vw,640px);box-sizing:border-box;display:flex;gap:10px;align-items:center;padding:8px 10px;border-radius:12px;border:2px solid #7fffd4;background:#03201a;color:#eafff6';
  const go = button.cloneNode(); go.textContent = '▶'; go.setAttribute('aria-label', '再生・停止');
  const track = document.createElement('div'); track.style.cssText = 'flex:1;min-width:0';
  const range = document.createElement('input'); range.type = 'range'; range.min = 0; range.max = seconds; range.step = .01; range.value = 0;
  range.setAttribute('aria-label', '時刻'); range.style.cssText = 'display:block;width:100%;margin:0;accent-color:#7fffd4';
  const names = document.createElement('div'); names.style.cssText = 'position:relative;height:18px;font-size:11px';
  for (const [label, ms] of marks) {
    const m = document.createElement('button'); m.type = 'button'; m.textContent = label;
    m.style.cssText = `position:absolute;left:${ms / 10 / seconds}%;top:0;padding:0;border:0;background:none;color:#bfeee0;font:800 11px/18px system-ui,sans-serif;cursor:pointer;white-space:nowrap`;
    m.onclick = () => jump(ms);
    names.append(m);
  }
  const clockText = document.createElement('div'); clockText.style.cssText = 'flex:none;width:4.2em;text-align:right;font-variant-numeric:tabular-nums';
  const show = ms => { at_ = Math.max(0, Math.min(ms, seconds * 1000)); range.value = at_ / 1000; clockText.textContent = (at_ / 1000).toFixed(2) + '秒'; go.textContent = playing ? '■' : '▶'; };
  const jump = ms => { playing = false; seek(ms); sheet.sequence.position = ms / 1000; show(ms); };
  range.oninput = () => jump(range.value * 1000);
  go.onclick = () => { if (playing) jump(at_); else resume(at_ >= seconds * 1000 - 20 ? 0 : at_); };
  track.append(range, names);
  bar.append(go, track, clockText, button);
  document.body.append(bar, sheetBox);
  show(0);
  const own = [bar, sheetBox];

  return {
    get speed() { return speed; },
    text,
    /** 画面の時刻を「速さ」ぶんだけ進めた時刻にする */
    clock(now) { if (real === null) virtual = now; else virtual += (now - real) * speed; real = now; return virtual; },
    restart() { real = null; playing = true; },
    /** 再生中の時刻を伝える */
    at(ms) { playing = true; sheet.sequence.position = Math.max(0, ms / 1000); show(ms); },
    done() { playing = false; show(at_); },
    /** 調整画面の中の操作は、見本の「押した」に数えない */
    owns(e) { return e.composedPath().some(n => n.id === 'theatrejs-studio-root' || own.includes(n)); },
  };
}
