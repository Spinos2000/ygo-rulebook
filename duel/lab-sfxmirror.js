// ミラーフォースの効果音（lab-45.html?card=mirror 用・試作版）。素材は、すでに先輩の許可を得て取り込んである CC0 の録音（出どころは sfx/SOURCES.md）と、計算で作る音だけ。新しい素材は使っていない。
// ①受け止める衝撃音（当たるたび）②彗星の風切り音③敵が壊れるたびの統一の「バリーン」を順番に④最後の大爆発（低音の余韻）⑤バリア展開の低い共鳴音
// 時刻は部品が出す cues（秒。演出の始まりから）と、前に付く発動モーションの長さ lead（秒）。1本の左右つき音へ混ぜて、一度に鳴らす
import { breakSound } from './lab-sfx-break.js?v=20261209520000';
const RATE = 44100;
const FILES = { boom: '856174__brktkrgll__sub-rumble.mp3', whoosh: '446010__slavicmagic__backwards-whoosh.mp3', wind: '735350__vrymaa__wind-storm.mp3', rumble: '431390__epicdude959__short-increasing-rumble.mp3' };
const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };

async function mix(cues, lead) {
  const SEC = lead + cues.end + .8;
  const ctx = new OfflineAudioContext(2, Math.ceil(SEC * RATE), RATE), src = {};
  await Promise.all(Object.entries(FILES).map(async ([k, f]) => {
    const res = await fetch(new URL('sfx/' + f, import.meta.url)); if (!res.ok) throw new Error('音が読めません ' + f);
    src[k] = await ctx.decodeAudioData(await res.arrayBuffer());
  }));
  const bus = ctx.createBiquadFilter(); bus.type = 'lowpass'; bus.frequency.value = 9000; bus.connect(ctx.destination); // 耳に痛い高音を削る
  const E = t => lead + t;
  /** 録音を1回鳴らす。env＝[秒, 大きさ]、pan＝[秒, -1〜1] */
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
  /** 計算で作る低い音：freq＝[[秒, Hz], …]（指数で変化）、gain＝[[秒, 大きさ], …] */
  const tone = (type, at, freq, gain) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), end = at + gain[gain.length - 1][0];
    o.type = type; o.frequency.setValueAtTime(freq[0][1], at); for (const [t, v] of freq.slice(1)) o.frequency.exponentialRampToValueAtTime(v, at + t);
    g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at); for (const [t, v] of gain) g.gain.linearRampToValueAtTime(v, at + t);
    o.connect(g).connect(bus); o.start(at); o.stop(end + .02);
  };
  /** ざらっとした雑音の一瞬（打撃のあたま）。lpHz でこもり具合 */
  const noise = (at, len, vol, lpHz, hpHz = 80) => {
    const buf = ctx.createBuffer(1, Math.ceil(len * RATE), RATE), d = buf.getChannelData(0); let seed = (at * 1000 | 0) + 3;
    for (let i = 0; i < d.length; i++) { seed = (seed * 48271) % 2147483647; d[i] = (seed / 1073741824 - 1) * Math.exp(-i / (RATE * len * .3)); }
    const s = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), hp = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = buf; lp.type = 'lowpass'; lp.frequency.value = lpHz; hp.type = 'highpass'; hp.frequency.value = hpHz; g.gain.value = vol;
    s.connect(lp).connect(hp).connect(g).connect(bus); s.start(at);
  };
  /** 衝撃音：低い「ドン」＋ざらっとした打撃＋低い録音の重み */
  const impact = (at, k, pan = 0, pitch = 1) => {
    tone('triangle', at, [[0, 190 * pitch * (.9 + k * .1)], [.4, 66 * pitch]], [[.008, .34 * k], [.7, 0]]);
    tone('sine', at, [[0, 96 * pitch], [.6, 38 * pitch]], [[.01, .42 * k], [1.05, 0]]);
    tone('sine', at, [[0, 62 * pitch], [.9, 32 * pitch]], [[.015, .3 * k], [1.3, 0]]); // 低い重み（長い余韻）
    noise(at, .09, .55 * k, 4200, 160);
    cue('boom', at, { to: .9, speed: 1.5, hp: 50, lp: 1500, env: [[.01, .3 * k], [.8, 0]], pan: [[0, pan]] });
  };

  // ⑤バリア展開の低い共鳴音：ドームが現れる少し前から、低い持続音が育ち、割れる直前まで鳴り、最後の爆発で途切れる
  { const a = E(cues.open), z = E(cues.final) + .05, len = z - a;
    for (const [type, hz, vol] of [['sine', 82, .13], ['sine', 123.5, .07], ['triangle', 164.8, .035]]) tone(type, a, [[0, hz * .94], [len * .3, hz], [len, hz * .97]], [[.5, vol * .6], [len * .25, vol], [len * .85, vol * .8], [len, 0]]);
    cue('rumble', a, { speed: .75, lp: 520, hp: 40, env: [[.7, .1], [len * .5, .16], [len, 0]], pan: [[0, -.2], [len * .5, .2], [len, 0]] }); }
  // 攻撃のため：撃つ前に空気が引き込まれる（逆向きの風切り）
  cue('whoosh', E(cues.fire - src.whoosh.duration / .85 + .35), { speed: .85, lp: 6000, hp: 100, env: [[.55, .7], [src.whoosh.duration / .85 - .05, .85], [src.whoosh.duration / .85, 0]], pan: [[0, .3], [1, 0]] });
  // ①受け止める衝撃音：当たった瞬間は強く、その後は当たるたび（鍔迫り合い）に弱く続く
  impact(E(cues.hit), 1.15, 0);
  // 鍔迫り合いの「どん、どん」：間隔も大きさも毎回ばらばら（機械的にならないように）
  for (let t = cues.hit + .22, i = 0; t < cues.quit - .1; i++, t += .2 + H(i + 31) * .5) impact(E(t + (H(i + 41) - .5) * .12), .16 + H(i + 51) ** 1.4 * 1.0, (H(i + 61) - .5) * .9, .82 + H(i + 71) * .45);
  // バリアの近くで細かく弾く「キンッ・パシッ」：弾いている間じゅう、不規則に多数
  const ping = (at, v, pan) => {
    const f = 2100 + H(at * 91) * 2800, p = ctx.createStereoPanner(); p.pan.value = pan; p.connect(bus);
    for (const [mul, vol, dec] of [[1, 1, .09], [2.76, .45, .05], [5.4, .2, .03]]) { if (f * mul > 15000) continue; const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f * mul, at); o.frequency.exponentialRampToValueAtTime(f * mul * .93, at + dec);
      g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v * vol * .09, at + .002); g.gain.exponentialRampToValueAtTime(.0001, at + dec + .02); o.connect(g).connect(p); o.start(at); o.stop(at + dec + .05); }
    noise(at, .028, v * .28, 9000, 2400);
  };
  for (let i = 0; i < 46; i++) ping(E(cues.hit + .02 + H(i + 81) * (cues.quit - cues.hit + .3)), .25 + H(i + 91) ** 1.5 * .9, (H(i + 101) - .5) * 1.7);
  impact(E(cues.ret), .7, 0); // 跳ね返す瞬間
  // 太いレーザー砲：撃ち出しの「ドンッ」＋低く太く伸びつづける持続音（当たっている間も鳴り、吸い込まれて細る）
  { const f = E(cues.fire), z = E(cues.quit) + .3, len = z - f;
    impact(f, .85, -.1, 1.15);
    tone('triangle', f, [[0, 150], [.25, 66], [len * .6, 60], [len, 52]], [[.05, .1], [.5, .16], [len * .8, .13], [len, 0]]);
    tone('sine', f, [[0, 92], [.3, 49], [len, 44]], [[.06, .2], [.6, .25], [len * .8, .2], [len, 0]]);
    tone('sawtooth', f, [[0, 98], [.3, 66], [len, 58]], [[.05, .018], [.6, .03], [len * .8, .022], [len, 0]]);
    cue('wind', f, { from: 8, to: 8 + len * 1.1, speed: 1.1, lp: 1500, hp: 90, env: [[.1, .12], [len * .5, .2], [len, 0]], pan: [[0, -.2], [len, .2]] }); }
  // 弾かれたレーザーの音：当たって弾く金属的な衝撃＋跳ね返って伸びていく音（6本の時刻に合わせる）
  (cues.lasers || []).forEach((t, i) => {
    const at = E(t), pan = (H(i + 401) - .5) * 1.5, p = ctx.createStereoPanner(); p.pan.value = pan; p.connect(bus);
    const f = 900 + H(i + 411) * 500;
    for (const [mul, vol, dec] of [[1, 1, .3], [2.4, .55, .2], [3.9, .3, .12], [5.1, .15, .08]]) { if (f * mul > 15000) continue; const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f * mul, at); o.frequency.exponentialRampToValueAtTime(f * mul * .96, at + dec); g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.075 * vol, at + .002); g.gain.exponentialRampToValueAtTime(.0001, at + dec + .03); o.connect(g).connect(p); o.start(at); o.stop(at + dec + .06); }
    noise(at, .07, .5, 9000, 1500);
    tone('sine', at + .02, [[0, 240], [.55, 1700 + H(i + 421) * 600]], [[.04, .07], [.3, .05], [.6, 0]]); // 跳ね返って伸びていく
    tone('sine', at, [[0, 120], [.3, 56]], [[.006, .2], [.35, 0]]);
    cue('whoosh', at + .03, { speed: 1.5 + H(i + 431) * .5, lp: 8000, hp: 700, env: [[.12, .22], [.45, 0]], pan: [[0, pan], [.45, -pan]] });
  });
  // ②彗星の風切り音：弾かれた彗星が飛び散る間、速さと左右を変えて次々に
  cues.comets.forEach((t, i) => cue('whoosh', E(t), { speed: 1.05 + H(i + 7) * .65, lp: 7500, hp: 380 + H(i + 8) * 300, env: [[.15, .32], [src.whoosh.duration / 1.4 - .03, .38], [src.whoosh.duration / 1.4, 0]], pan: [[0, (H(i + 9) - .5) * 1.6], [.5, (H(i + 10) - .5) * 1.6]] }));
  cue('wind', E(cues.hit + .1), { from: 18, to: 22.8, speed: 1.1, lp: 3200, hp: 260, env: [[.5, .12], [cues.quit - cues.hit - .3, .18], [cues.quit - cues.hit + .3, 0]], pan: [[0, -.5], [1.2, .5], [2.4, -.5], [3.6, .4]] });
  // ④最後の大爆発：低い「ドーン」＋長い低音の余韻。割れる瞬間に、バリアの共鳴は途切れる
  { const at = E(cues.final);
    tone('sine', at, [[0, 118], [.9, 34], [3, 26]], [[.012, .55], [.5, .45], [1.6, .26], [3.3, 0]]);
    tone('sine', at, [[0, 58], [1.2, 30], [3.2, 24]], [[.02, .4], [1.0, .3], [3.4, 0]]);
    tone('sine', at, [[0, 236], [.8, 60]], [[.01, .3], [.6, 0]]);
    tone('triangle', at, [[0, 70], [1.6, 30]], [[.02, .3], [.9, .18], [2.3, 0]]);
    noise(at, .35, .8, 6000, 70);
    cue('boom', at, { speed: .8, hp: 28, env: [[.01, .85], [1.2, .45], [2.8, 0]] });
    cue('boom', at, { speed: 2.2, hp: 110, lp: 1600, env: [[.01, .4], [.5, .15], [1.1, 0]] });
    cue('wind', at + .05, { from: 30, to: 33, speed: .8, lp: 1400, hp: 70, env: [[.2, .3], [1.2, .22], [2.8, 0]], pan: [[0, -.4], [1.4, .4], [2.8, 0]] }); }
  const base = await ctx.startRendering(), hit = await breakSound(RATE);
  // 最後に割れる音の長い余韻が切れないように、後ろに場所だけ足す（他の音はそのまま）
  const total = Math.max(SEC, E(Math.max(0, ...cues.breaks)) + hit.buffer.duration);
  const out = new AudioBuffer({ numberOfChannels: 2, length: Math.ceil(total * RATE), sampleRate: RATE });
  const ch = [0, 1].map(c => { const d = out.getChannelData(c); d.set(base.getChannelData(c)); return d; });
  // 大きさをそろえて、山はやわらかく抑える（バリーンは後から足して、どのカードでも同じ大きさにする）
  const fz = E(cues.final) * RATE | 0; for (const d of ch) for (let i = 0; i < d.length; i++) { const k = .5 + .55 * Math.min(1, Math.max(0, (i - fz + 1500) / 3000)), u = d[i] * k, a = Math.abs(u); d[i] = a < .6 ? u : Math.sign(u) * (.6 + .32 * Math.tanh((a - .6) / .32)); }
  // ③敵が壊れるたび、統一の「バリーン」を1体ずつ順番に（0.45秒間隔に合わせる）
  hit.addTo(ch, RATE, cues.breaks.map(E));
  for (const d of ch) for (let i = 0; i < d.length; i++) d[i] *= .78 + .22 * Math.min(1, Math.max(0, (i - fz + 1500) / 3000)); // バリーンなど爆発前の音は少し抑え、最後の爆発を一番大きく
  let peak = 0; for (const d of ch) for (const v of d) peak = Math.max(peak, Math.abs(v));
  if (peak > .94) { const g = .94 / peak; for (const d of ch) for (let i = 0; i < d.length; i++) d[i] *= g; peak = .94; } // 音割れを避ける
  const level = Array.from({ length: Math.ceil(total * 2) }, (_, n) => ch.map(d => { let s = 0, c = 0; for (let i = n * RATE / 2 | 0; i < (n + 1) * RATE / 2 && i < d.length; i++) { s += d[i] * d[i]; c++; } return Math.round(Math.sqrt(s / Math.max(1, c)) * 100); }));
  return { buffer: out, peak, level, sec: total };
}

let audio = null;
export function unlockMirror() { try { audio ||= (globalThis.__fxAudioCtx ||= new (window.AudioContext || window.webkitAudioContext)()); if (audio.state === 'suspended') audio.resume(); } catch { /* 音が使えない端末 */ } }
/** holeSound と同じ使い方。play には「演出の最初（発動モーションの始まり）からの経過ミリ秒」を返す関数を渡す */
export function mirrorSound(cues, lead) {
  const enabled = () => { try { return localStorage.getItem('gx-duel-sound') !== 'off'; } catch { return true; } };
  let mixed = null, failed = null, playing = null, token = 0;
  const ready = mix(cues, lead).then(m => { mixed = m; return m; }).catch(e => { failed = e; console.warn('効果音：', e.message); return null; });
  const stop = () => { token++; if (playing) { try { playing.stop(); } catch { /* もう止まっている */ } playing.disconnect(); playing = null; } };
  const unlock = unlockMirror;
  const play = elapsed => {
    stop(); if (!enabled()) return;
    unlock(); const mine = token, asked = performance.now();
    ready.then(() => {
      if (mine !== token || !mixed || audio.state !== 'running') return;
      const at = (elapsed() ?? (performance.now() - asked)) / 1000; if (at >= mixed.sec) return;
      playing = audio.createBufferSource(); playing.buffer = mixed.buffer; playing.connect(audio.destination); playing.start(0, Math.max(0, at));
    });
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  return { play, stop, unlock, ready, buffer: () => mixed?.buffer, state: () => ({ enabled: enabled(), playing: !!playing, audio: audio?.state ?? null, failed: failed?.message ?? null }) };
}
