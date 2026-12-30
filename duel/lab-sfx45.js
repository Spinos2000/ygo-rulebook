// 羽根帚の効果音（lab-45 用の見本）。録音素材（freesound の CC0、出どころは sfx/SOURCES.md）を切って並べ、開いた時に左右のある1本へ混ぜる。
// 流儀は sfx-mix.cjs と同じ：必要な所だけ切る／耳に痛い高音を削る／大きさは「いちばん大きい0.4秒の平均 0.17」にそろえ、山はやわらかく抑える。
// 時刻（ミリ秒）は lab-harpie.js の傾けた見せ方の値：着水3100・回転4250・割れる6600・風が去る8400・終わり9600
import { breakSound } from './lab-sfx-break.js?v=20261209520000';
const RATE = 44100, SEC = 9.9;
const FILES = {
  rumble: '431390__epicdude959__short-increasing-rumble.mp3', flap: '389633__stubb__wing-flap-2.mp3', wind: '735350__vrymaa__wind-storm.mp3', sparkle: '877981__qvantor__whoosh-magic-sparkle.wav',
};

let giveTail = Promise.resolve();
const frameYield = () => new Promise(ok => { let d = false; const go = () => { if (!d) { d = true; ok(); } }; requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 120); });
const giveWay = () => (giveTail = giveTail.then(frameYield));   // 重い音の計算の合間に1コマ譲る（161番・音は同じ）

async function mix(breaks) {
  const ctx = new OfflineAudioContext(2, Math.ceil(SEC * RATE), RATE), src = {};
  await Promise.all(Object.entries(FILES).map(async ([k, f]) => {
    const res = await fetch(new URL('sfx/' + f, import.meta.url)); if (!res.ok) throw new Error('音が読めません ' + f);
    src[k] = await ctx.decodeAudioData(await res.arrayBuffer());
  }));
  await giveWay();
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
  // 風が主役。左右は巡らせる（激しい所ほど速く広く）。うなり・はばたきは控えめ
  const swirl = (from, len, phase, speed, w) => Array.from({ length: Math.ceil(len / .2) + 1 }, (_, i) => { const t = i * .2; return [t, Math.sin(phase + (from + t) * speed) * w]; });
  // 0〜3秒：凪いだ静かな風（遠くでこもった音）
  cue('wind', 0, { from: 60, to: 63.3, lp: 1100, hp: 80, env: [[.7, .11], [2.2, .13], [2.9, .08], [3.15, 0]], pan: swirl(0, 3.2, 0, 1.3, .45) });
  cue('rumble', 0, { speed: .86, lp: 700, env: [[.6, .06], [2.4, .1], [3.1, 0]], pan: [[0, -.2], [1.7, .2], [3, 0]] });
  [[.25, .07, 1600, -.65, .92], [1.15, .1, 2400, .6, .86], [2.05, .13, 3600, -.2, .8]].forEach(([at, v, lp, x, speed]) => cue('flap', at, { speed, lp, env: [[.12, v], [.8, v * .7], [1.0, 0]], pan: [[0, x], [1.0, x * .4]] }));
  // 3.1秒：着水。風はいったん静まる（水の音は鳴らさない）
  // 3.4〜4秒で強くなり、4〜6.6秒は激しい風（低い唸り・中・高い笛の3層）
  cue('wind', 3.4, { from: 44, to: 49.4, lp: 3600, hp: 60, env: [[.25, .1], [.6, .42], [1.4, .6], [2.4, .66], [3.15, .7], [3.55, .12], [3.9, 0]], pan: swirl(3.4, 3.9, 0, 4.2, .75) });
  cue('wind', 3.65, { from: 20, to: 23.8, speed: 1.12, lp: 6500, hp: 350, env: [[.35, .12], [1.1, .34], [2.3, .42], [2.95, .46], [3.3, 0]], pan: swirl(3.65, 3.3, Math.PI, 6.4, .9) });
  cue('wind', 4.0, { from: 48, to: 51, speed: .8, lp: 700, env: [[.5, .3], [2.0, .4], [2.6, .42], [3.0, 0]], pan: swirl(4, 3, 1.6, 2.2, .5) });
  // 6.6秒以降：穏やかな風に戻る
  cue('wind', 6.6, { from: 68, to: 71.4, lp: 1500, hp: 80, env: [[.5, .1], [1.0, .17], [2.2, .14], [3.1, 0]], pan: swirl(6.6, 3.2, 2, 1.2, .5) });
  // 小さな羽と光の粒のきらめき（風より控えめ）
  cue('sparkle', 6.9, { from: .2, to: 3.0, lp: 7000, env: [[.35, .1], [1.4, .13], [2.6, 0]], pan: [[0, -.55], [2.6, -.2]] });
  cue('sparkle', 7.9, { from: .35, to: 2.4, speed: .82, lp: 6000, env: [[.45, .08], [1.1, .07], [1.7, 0]], pan: [[0, .6], [1.7, .2]] });
  await giveWay();
  const out = await ctx.startRendering();

  await giveWay();
  // 大きさをそろえる
  const ch = [out.getChannelData(0), out.getChannelData(1)], w = .4 * RATE | 0; let loud = 0;
  for (let i = 0; i < out.length; i += w >> 2) { let s = 0; for (let j = i; j < i + w && j < out.length; j++) s += (ch[0][j] ** 2 + ch[1][j] ** 2) / 2; loud = Math.max(loud, Math.sqrt(s / w)); }
  await giveWay();
  const k = .17 / loud; let peak = 0;
  for (const d of ch) for (let i = 0; i < d.length; i++) { const u = d[i] * k, a = Math.abs(u), o = a < .6 ? u : Math.sign(u) * (.6 + .32 * Math.tanh((a - .6) / .32)); d[i] = o; peak = Math.max(peak, Math.abs(o)); }
  await giveWay();
  // 6.6秒から：札が割れる音を枚数分（全カード共通の部品。大きさをそろえた後に足す）
  const hit = await breakSound(RATE), total = Math.max(SEC, Math.max(0, ...[breaks].flat()) + hit.buffer.duration);
  // 長い余韻が切れないように、後ろに場所だけ足す（他の音はそのまま）
  let done = out;
  if (total > SEC) { done = new AudioBuffer({ numberOfChannels: 2, length: Math.ceil(total * RATE), sampleRate: RATE }); ch.forEach((d, c) => { done.getChannelData(c).set(d); ch[c] = done.getChannelData(c); }); }
  hit.addTo(ch, RATE, breaks);
  await giveWay();
  peak = 0; for (const d of ch) for (const v of d) peak = Math.max(peak, Math.abs(v));
  await giveWay();
  // 確認用：0.5秒ごとの左右の大きさ
  const level = Array.from({ length: Math.ceil(SEC * 2) }, (_, n) => ch.map(d => { let s = 0, c = 0; for (let i = n * RATE / 2 | 0; i < (n + 1) * RATE / 2 && i < d.length; i++) { s += d[i] * d[i]; c++; } return Math.round(Math.sqrt(s / Math.max(1, c)) * 100); }));
  return { buffer: done, peak, level };
}

/** breaks＝札が割れる時刻（秒）の並び。割れる順に1枚ずつ鳴らす */
// 音を出す口はページで1つ（一度画面を押せば、後から作った音も鳴らせる）
let audio = null;
export function unlockAudio() { audio ||= (globalThis.__fxAudioCtx ||= new (window.AudioContext || window.webkitAudioContext)()); if (audio.state === 'suspended') audio.resume(); }

export function cardSound(breaks = [6.6]) {
  const enabled = () => { try { return localStorage.getItem('gx-duel-sound') !== 'off'; } catch { return true; } }; // 卓の「効果音」の設定に従う
  let mixed = null, failed = null, playing = null, token = 0;
  const ready = mix(breaks).then(m => { mixed = m; return m; }).catch(e => { failed = e; console.warn('効果音：', e.message); return null; });
  const stop = () => { token++; if (playing) { try { playing.stop(); } catch { /* もう止まっている */ } playing.disconnect(); playing = null; } };
  /** 画面を押した時に呼ぶ（自動で鳴らせるようにする） */
  const unlock = unlockAudio;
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
  return { play, stop, unlock, ready, buffer: () => mixed?.buffer, state:() => ({ enabled: enabled(), playing: !!playing, audio: audio?.state ?? null, failed: failed?.message ?? null }) };
}
