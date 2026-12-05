// 羽根帚の効果音（lab-45 用の見本）。録音素材（freesound の CC0、出どころは sfx/SOURCES.md）を切って並べ、開いた時に左右のある1本へ混ぜる。
// 流儀は sfx-mix.cjs と同じ：必要な所だけ切る／耳に痛い高音を削る／大きさは「いちばん大きい0.4秒の平均 0.17」にそろえ、山はやわらかく抑える。
// 時刻（ミリ秒）は lab-harpie.js の傾けた見せ方の値：着水3100・回転4250・割れる6600・風が去る8400・終わり9600
const RATE = 44100, SEC = 9.9;
const FILES = {
  rumble: '431390__epicdude959__short-increasing-rumble.mp3', flap: '389633__stubb__wing-flap-2.mp3', drop: '533146__mattfinarelli__drop-water.mp3',
  wind: '735350__vrymaa__wind-storm.mp3', glass: '221528__unfa__glass-break.mp3', sparkle: '877981__qvantor__whoosh-magic-sparkle.wav',
};

async function mix() {
  const ctx = new OfflineAudioContext(2, Math.ceil(SEC * RATE), RATE), src = {};
  await Promise.all(Object.entries(FILES).map(async ([k, f]) => {
    const res = await fetch('sfx/' + f); if (!res.ok) throw new Error('音が読めません ' + f);
    src[k] = await ctx.decodeAudioData(await res.arrayBuffer());
  }));
  const bus = ctx.createBiquadFilter(); bus.type = 'lowpass'; bus.frequency.value = 8500; bus.connect(ctx.destination); // 耳に痛い高音を削る
  /** name の from〜to 秒を、at 秒から鳴らす。env＝[秒, 大きさ] の並び（peak 1 ＝素材の山をそろえた大きさ）、pan＝[秒, -1〜1] の並び */
  const cue = (name, at, { from = 0, to, speed = 1, lp = 12000, hp = 20, env, pan = [[0, 0]] }) => {
    const buf = src[name], rate = buf.sampleRate, a = from * rate | 0, b = Math.min(buf.length, (to ?? buf.duration) * rate | 0);
    let peak = 1e-6; for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = a; i < b; i++) peak = Math.max(peak, Math.abs(d[i])); }
    const s = ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = speed;
    const low = ctx.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = lp;
    const high = ctx.createBiquadFilter(); high.type = 'highpass'; high.frequency.value = hp;
    const g = ctx.createGain(), p = ctx.createStereoPanner(), len = (b - a) / rate / speed;
    g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at);
    for (const [t, v] of env) g.gain.linearRampToValueAtTime(v / peak, at + Math.min(t, len));
    p.pan.setValueAtTime(pan[0][1], 0); for (const [t, v] of pan) p.pan.linearRampToValueAtTime(v, at + t);
    s.connect(low).connect(high).connect(g).connect(p).connect(bus); s.start(at, from, (b - a) / rate);
  };
  // 0〜3.1秒：暗い渦の低いうなり（左右にゆっくり）と、舞い降りる羽のはばたき（遠くから近くへ）
  cue('rumble', 0, { speed: .86, lp: 900, env: [[.5, .2], [2.4, .34], [3.2, .26], [3.4, 0]], pan: [[0, -.2], [1.7, .2], [3.2, 0]] });
  [[.25, .16, 1600, -.65, .92], [1.15, .24, 2600, .6, .86], [2.1, .34, 4200, -.2, .8]].forEach(([at, v, lp, x, speed]) => cue('flap', at, { speed, lp, env: [[.12, v], [.8, v * .7], [1.4, 0]], pan: [[0, x], [1.2, x * .4]] }));
  // 3.1秒：着水（真ん中・近く）
  cue('drop', 3.07, { env: [[.01, .8], [.5, .55], [.62, 0]] });
  cue('drop', 3.36, { speed: .7, lp: 1800, env: [[.02, .16], [.6, .08], [.85, 0]], pan: [[0, .45]] });
  // 3.1〜6.6秒：嵐と高速回転。風を2本、左右で巡らせながら徐々に強く。割れた後は 8.4秒までに引く
  const swirl = (phase, w) => Array.from({ length: 22 }, (_, i) => { const t = i * .25, grow = Math.min(1, t / 2); return [t, Math.sin(phase + t * (2 + t * .9)) * w * grow]; });
  cue('wind', 3.1, { from: 44, to: 49.4, lp: 3200, hp: 60, env: [[.4, .08], [1.2, .18], [2.4, .36], [3.4, .55], [3.8, .3], [4.4, .14], [5.3, 0]], pan: swirl(0, .8) });
  cue('wind', 4.25, { from: 20, to: 24.2, speed: 1.12, lp: 5200, hp: 300, env: [[.8, .08], [2.2, .3], [2.6, .14], [3.7, 0]], pan: swirl(Math.PI, .9).slice(0, 16) });
  // 6.6秒：伏せ札が割れる。大きいのは1回だけ、少し遅れて右の奥で小さくもう1回
  cue('glass', 6.6, { from: .27, to: 1.5, env: [[.005, .9], [.4, .6], [1.2, 0]], pan: [[0, -.12]] });
  cue('glass', 6.76, { from: .27, to: 1.0, speed: 1.14, lp: 4500, env: [[.01, .2], [.3, .12], [.62, 0]], pan: [[0, .55]] });
  // 6.6〜9.6秒：小さな羽と光の粒のきらめき（左右に分けて少しずらす）
  cue('sparkle', 6.75, { from: .2, to: 3.1, lp: 7500, env: [[.35, .24], [1.4, .3], [2.3, .16], [2.9, 0]], pan: [[0, -.55], [2.9, -.2]] });
  cue('sparkle', 7.05, { from: .35, to: 2.9, speed: 1.06, lp: 6500, env: [[.4, .14], [1.3, .2], [2.4, 0]], pan: [[0, .6], [2.4, .25]] });
  cue('sparkle', 7.9, { from: .35, to: 2.4, speed: .82, lp: 6000, env: [[.45, .16], [1.1, .13], [1.7, 0]], pan: [[0, .1], [1.7, -.35]] });
  const out = await ctx.startRendering();

  // 大きさをそろえる
  const ch = [out.getChannelData(0), out.getChannelData(1)], w = .4 * RATE | 0; let loud = 0;
  for (let i = 0; i < out.length; i += w >> 2) { let s = 0; for (let j = i; j < i + w && j < out.length; j++) s += (ch[0][j] ** 2 + ch[1][j] ** 2) / 2; loud = Math.max(loud, Math.sqrt(s / w)); }
  const k = .17 / loud; let peak = 0;
  for (const d of ch) for (let i = 0; i < d.length; i++) { const u = d[i] * k, a = Math.abs(u), o = a < .6 ? u : Math.sign(u) * (.6 + .32 * Math.tanh((a - .6) / .32)); d[i] = o; peak = Math.max(peak, Math.abs(o)); }
  // 確認用：0.5秒ごとの左右の大きさ
  const level = Array.from({ length: Math.ceil(SEC * 2) }, (_, n) => ch.map(d => { let s = 0, c = 0; for (let i = n * RATE / 2 | 0; i < (n + 1) * RATE / 2 && i < d.length; i++) { s += d[i] * d[i]; c++; } return Math.round(Math.sqrt(s / Math.max(1, c)) * 100); }));
  return { buffer: out, peak, level };
}

export function cardSound() {
  const enabled = () => { try { return localStorage.getItem('gx-duel-sound') !== 'off'; } catch { return true; } }; // 卓の「効果音」の設定に従う
  let mixed = null, failed = null, audio = null, playing = null, token = 0;
  const ready = mix().then(m => { mixed = m; return m; }).catch(e => { failed = e; console.warn('効果音：', e.message); return null; });
  const stop = () => { token++; if (playing) { try { playing.stop(); } catch { /* もう止まっている */ } playing.disconnect(); playing = null; } };
  /** 画面を押した時に呼ぶ（自動で鳴らせるようにする） */
  const unlock = () => { audio ||= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); };
  /** 演出の経過ミリ秒を渡して鳴らし始める。前の音は必ず止める */
  const play = elapsed => {
    stop(); if (!enabled()) return;
    unlock(); const mine = token, asked = performance.now();
    ready.then(() => {
      if (mine !== token || !mixed || audio.state !== 'running') return;
      const at = (elapsed() ?? (performance.now() - asked)) / 1000; if (at >= SEC) return;
      playing = audio.createBufferSource(); playing.buffer = mixed.buffer; playing.connect(audio.destination); playing.start(0, Math.max(0, at));
    });
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  return { play, stop, unlock, ready, state: () => ({ enabled: enabled(), playing: !!playing, audio: audio?.state ?? null, failed: failed?.message ?? null }) };
}
