// 3Dのデモ版（demo3d）に録音の効果音を付ける（手札断殺・増援・次元幽閉）。卓の仕組みには触らず、3Dの枠が現れるのを見て鳴らす。
// 音は freesound の CC0 の録音を切って並べたもの（lab/sfx-mix.cjs で作る）。
const NAMES = ['sever', 'reinforce', 'prison'];
const play = new URLSearchParams(location.search).get('play') || '';
const current = NAMES.find(n => play === 'lab-' + n);
if (current || !play) {
  const bytes = Object.fromEntries(NAMES.filter(n => !current || n === current).map(n => [n, fetch(`sfx-${n}.wav?v=1`).then(r => r.arrayBuffer())]));
  let ctx = null, gain = null, node = null, shown = null; // shown = { name, at: 映像が始まった時刻 }
  const buffers = {};
  const button = document.createElement('button'); button.type = 'button'; button.textContent = '🔊 タップで音を出す';
  button.style.cssText = 'position:fixed;left:50%;bottom:calc(12px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:200;padding:12px 20px;font:700 14px system-ui;border-radius:999px;border:1px solid #ffd75a;background:#2a1e08;color:#ffe08a;white-space:nowrap';
  button.hidden = !current; document.body.appendChild(button);
  const stop = () => { if (!node) return; const n = node, g = gain; node = null; g.gain.setTargetAtTime(0, ctx.currentTime, .05); setTimeout(() => n.stop(), 250); };
  async function sound() {
    if (!ctx || ctx.state !== 'running' || !shown || node) return;
    const { name } = shown;
    buffers[name] = buffers[name] || ctx.decodeAudioData((await bytes[name]).slice(0));
    const buf = await buffers[name];
    if (!shown || shown.name !== name || node) return;
    const late = Math.max(0, (performance.now() - shown.at) / 1000); // 後から押した時は、途中から合わせる
    if (late >= buf.duration) return;
    gain = ctx.createGain(); gain.gain.value = .9; gain.connect(ctx.destination);
    node = ctx.createBufferSource(); node.buffer = buf; node.connect(gain); node.start(0, late);
  }
  // iPhone：画面を押した時に音の出口を起こす（読み直すたびに1回必要）
  const unlock = () => {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    ctx.resume().then(() => { button.hidden = true; sound(); });
  };
  addEventListener('pointerdown', unlock, true); addEventListener('touchend', unlock, true);
  let frame = null;
  setInterval(() => {
    const f = document.querySelector('iframe#stage');
    if (f === frame) return;
    frame = f; shown = null; stop(); // 閉じた・2回タップで飛ばした時は音も止める
    const name = f && NAMES.find(n => f.src.includes(`lab-${n}.html`));
    if (!name) return;
    const wait = () => { // 映像が動き始める瞬間（描く面ができた次のコマ）に合わせる
      if (frame !== f) return;
      if (f.contentDocument?.querySelector('canvas')) requestAnimationFrame(() => { if (frame === f) { shown = { name, at: performance.now() }; sound(); } });
      else requestAnimationFrame(wait);
    };
    wait();
  }, 30);
  window.sfxDemo = () => ({ state: ctx && ctx.state, shown: shown && shown.name, playing: !!node });
}
