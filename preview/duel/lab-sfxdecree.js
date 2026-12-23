// 神の宣告の効果音（lab-45.html?card=decree 用・試作版）。素材は、すでに許可を得て取り込んである CC0 の録音（出どころは sfx/SOURCES.md）と、計算で作る音だけ。新しい素材は使っていない。
// ①細い光が1本ずつ落ちる低い裁きの鐘 ②宣告が浮かぶ神々しい持続音（低い和音のうねり＋キラキラ）③向く時の風・衣擦れ ④光の発光が強まる上昇する倍音
// ⑤ワンテンポの静けさ ⑥太い光の低い唸り・光の音・揺れに合わせた低音の脈動 ⑦明転の大爆発（全体で一番大きい・低音の余韻）⑧相手の札が光に溶ける高い上昇音 ⑨墓地への静かな着地音
// 時刻は部品が出す cues（秒。演出の始まりから）と、前に付く発動モーションの長さ lead（秒）。1本の左右つき音へ混ぜて、一度に鳴らす
const RATE = 44100;
const FILES = { boom: '856174__brktkrgll__sub-rumble.mp3', whoosh: '446010__slavicmagic__backwards-whoosh.mp3', wind: '735350__vrymaa__wind-storm.mp3', rumble: '431390__epicdude959__short-increasing-rumble.mp3' };
const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };

async function mix(cues, lead) {
  const SEC = lead + cues.end + 1.2;
  const ctx = new OfflineAudioContext(2, Math.ceil(SEC * RATE), RATE), src = {};
  await Promise.all(Object.entries(FILES).map(async ([k, f]) => {
    const res = await fetch(new URL('sfx/' + f, import.meta.url)); if (!res.ok) throw new Error('音が読めません ' + f);
    src[k] = await ctx.decodeAudioData(await res.arrayBuffer());
  }));
  const bus = ctx.createBiquadFilter(); bus.type = 'lowpass'; bus.frequency.value = 9500; bus.connect(ctx.destination); // 耳に痛い高音を削る
  const E = t => lead + t;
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
  const tone = (type, at, freq, gain, pan = 0) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner(), end = at + gain[gain.length - 1][0];
    o.type = type; o.frequency.setValueAtTime(freq[0][1], at); for (const [t, v] of freq.slice(1)) o.frequency.exponentialRampToValueAtTime(v, at + t);
    g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at); for (const [t, v] of gain) g.gain.linearRampToValueAtTime(v, at + t);
    p.pan.value = pan; o.connect(g).connect(p).connect(bus); o.start(at); o.stop(end + .02);
  };
  const noise = (at, len, vol, lpHz, hpHz = 80, pan = 0) => {
    const buf = ctx.createBuffer(1, Math.ceil(len * RATE), RATE), d = buf.getChannelData(0); let seed = (at * 1000 | 0) + 3;
    for (let i = 0; i < d.length; i++) { seed = (seed * 48271) % 2147483647; d[i] = (seed / 1073741824 - 1) * Math.exp(-i / (RATE * len * .3)); }
    const s = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), hp = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner();
    s.buffer = buf; lp.type = 'lowpass'; lp.frequency.value = lpHz; hp.type = 'highpass'; hp.frequency.value = hpHz; g.gain.value = vol; p.pan.value = pan;
    s.connect(lp).connect(hp).connect(g).connect(p).connect(bus); s.start(at);
  };
  /** 高く澄んだ鈴のような音（倍音つき）。dec＝余韻の長さ */
  const chime = (at, f, vol, pan, dec = .9) => { for (const [mul, v, d] of [[1, 1, dec], [2.01, .38, dec * .65], [3.02, .16, dec * .4]]) { if (f * mul > 14000) continue; tone('sine', at, [[0, f * mul], [d, f * mul * .985]], [[.004, vol * v * .1], [d, 0]], pan); } };

  const L = cues; // 秒
  // ①細い光が1本ずつ落ちる：低い裁きの鐘を9回（短調の鐘の響き、硬い打ち始めと胴の一打。だんだん重くなる）
  //   （12-08 先輩「前半の強い音を重厚感高くして弱めて」で高い鈴から低い鐘へ。同日「平和な感じではなくもっと厳かな厳格な感じに」で、きらめきを無くして打ち込む形にした）
  { const imp = ctx.createBuffer(2, Math.ceil(2.2 * RATE), RATE);   // 厚い残響（高い成分は丸める）
    for (let c = 0; c < 2; c++) { const d = imp.getChannelData(c); let sd = 4321 + c * 311, lp = 0; for (let i = 0; i < d.length; i++) { sd = (sd * 48271) % 2147483647; lp += (sd / 1073741824 - 1 - lp) * .18; d[i] = lp * Math.exp(-i / (RATE * .55)) * (1 - Math.exp(-i / (RATE * .025))); } }
    const hall = ctx.createConvolver(); hall.buffer = imp; const wet = ctx.createGain(); wet.gain.value = .5; hall.connect(wet).connect(bus);
    const deep = (at, f, vol, pan) => {
      const p = ctx.createStereoPanner(), send = ctx.createGain(); p.pan.value = pan; send.gain.value = .8; p.connect(bus); p.connect(send).connect(hall);
      for (const [mul, v, d, det] of [[.5, .55, 1.3, 0], [1, 1, 1.6, -.7], [1, .55, 1.4, .9], [1.19, .42, 1.2, 0], [2, .45, 1.0, .6], [2.74, .26, .6, 0], [4.07, .1, .35, 0]]) {   // 1.19＝教会の鐘の短3度
        const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * mul + det;
        g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol * v, at + .007); g.gain.exponentialRampToValueAtTime(.0001, at + d);
        o.connect(g).connect(p); o.start(at); o.stop(at + d + .02);
      }
    };
    [146.8, 146.8, 146.8, 146.8, 146.8, 146.8, 146.8, 220, 146.8].forEach((f, i) => {
      const t = L.thin[i], at = E(t + .1), pan = (H(i + 201) - .5) * .8, v = .62 + i * .045;
      deep(at, f, .061 * v, pan);
      tone('sine', at, [[0, 190], [.14, 82]], [[.004, .05 * v], [.17, 0]], pan * .5);   // 胴の一打
      noise(at, .09, .05 * v, 900, 160, pan);   // 打ち当たる硬さ
      cue('whoosh', E(t), { speed: .9 + H(i + 241) * .3, lp: 1800, hp: 200, env: [[.25, .015 * v], [.8, 0]], pan: [[0, pan], [.8, -pan * .5]] });
    });
  }
  // ②宣告が浮かぶ：低い和音（わずかにずらした2本で「うねり」）が育ち、爆発の直前まで鳴る。上にキラキラ
  { const a = E(L.rise - .3), z = E(L.melt) + .1, len = z - a, peakAt = L.strike - L.rise + .3;
    for (const [hz, vol] of [[55, .12], [110, .11], [164.8, .08], [220, .06], [277.2, .045], [329.6, .035]])
      for (const det of [1, 1.0045]) tone(det === 1 ? 'sine' : 'triangle', a, [[0, hz * det * .97], [len * .3, hz * det], [len, hz * det * 1.01]], [[.8, vol * .35], [peakAt, vol * (det === 1 ? 1 : .6)], [len - .15, vol * .9], [len, 0]], det === 1 ? -.15 : .15);
    for (let t = L.rise, i = 0; t < L.strike + .3; i++, t += .13 + H(i + 301) * .27) { const k = Math.min(1, (t - L.rise) / (L.strike - L.rise)); chime(E(t), 2400 + H(i + 311) * 3600, .18 + k * .6, (H(i + 321) - .5) * 1.8, .5 + H(i + 331) * .5); } }
  // ③向く：風と衣擦れ（ゆっくり・左右へ）
  { const a = E(L.turn[0]), len = L.turn[1] - L.turn[0];
    cue('whoosh', a, { speed: .6, lp: 4200, hp: 240, env: [[.6, .2], [len * .6, .3], [src.whoosh.duration / .6, 0]], pan: [[0, -.5], [len, .5]] });
    cue('wind', a, { from: 40, to: 40 + len * 1.2, speed: .95, lp: 2400, hp: 320, env: [[.3, .06], [len * .55, .16], [len, 0]], pan: [[0, .4], [len, -.4]] });
    for (let i = 0; i < 6; i++) noise(a + .2 + H(i + 341) * (len - .4), .3, .1 + H(i + 351) * .08, 3600, 900, (H(i + 361) - .5) * 1.2); }
  // ④光の発光が強まる：上昇する倍音（光が内側から強くなる）
  { const a = E(L.rise), len = L.strike - L.rise + .2;
    tone('sine', a, [[0, 330], [len, 1320]], [[.6, .02], [len * .9, .05], [len, 0]], -.2);
    tone('sine', a, [[0, 495], [len, 1980]], [[.6, .012], [len * .9, .032], [len, 0]], .2);
    tone('sine', a, [[0, 990], [len, 3960]], [[.8, .006], [len * .9, .02], [len, 0]], 0); }
  // ⑤ワンテンポの静けさは、最後に音を一瞬引く（下の仕上げ）
  // ⑥太い光が落ちている間：徐々に大きくなる低い唸りと光の音、揺れ（約3.5回/秒）に合わせた低音の脈動
  { const b = E(L.beam), z = E(L.melt), len = z - b;
    tone('triangle', b, [[0, 46], [len, 62]], [[.4, .03], [len * .9, .15], [len, .17]], -.1);
    tone('sine', b, [[0, 34], [len, 46]], [[.4, .04], [len * .9, .2], [len, .22]], .1);
    tone('sawtooth', b, [[0, 55], [len, 74]], [[.4, .004], [len * .9, .04], [len, .045]]);
    cue('rumble', b, { speed: .7, lp: 700, hp: 30, env: [[.8, .05], [len * .9, .26], [len, .3]], pan: [[0, -.2], [len, .2]] });
    cue('wind', b, { from: 5, to: 5 + len * 1.1, speed: 1, lp: 2000, hp: 120, env: [[.4, .04], [len * .85, .26], [len, .3]], pan: [[0, -.3], [len * .5, .3], [len, 0]] });
    tone('sine', b, [[0, 1568], [len, 1760]], [[.6, .004], [len * .9, .022], [len, .026]], -.25); // 光の音
    tone('sine', b, [[0, 2349], [len, 2637]], [[.6, .003], [len * .9, .016], [len, .02]], .25);
    for (let t = 0, i = 0; t < len; t += .283, i++) { const k = Math.min(1, t / len); tone('sine', b + t, [[0, 62], [.22, 40]], [[.012, .05 + .16 * k], [.22, 0]]); } }
  // ⑦明転：全体で一番大きい大爆発（低い「ドーン」＋長い低音の余韻）。宣告の和音と光の唸りは、ここで途切れる
  { const at = E(L.melt) - .06;
    tone('sine', at, [[0, 118], [.9, 34], [3.2, 24]], [[.012, .6], [.5, .5], [1.6, .3], [3.6, 0]]);
    tone('sine', at, [[0, 58], [1.2, 30], [3.4, 22]], [[.02, .45], [1.0, .34], [3.8, 0]]);
    tone('sine', at, [[0, 236], [.8, 60]], [[.01, .32], [.6, 0]]);
    tone('triangle', at, [[0, 70], [1.6, 30]], [[.02, .32], [.9, .2], [2.5, 0]]);
    noise(at, .4, .85, 6500, 70);
    cue('boom', at, { speed: .8, hp: 28, env: [[.01, .9], [1.2, .5], [3, 0]] });
    cue('boom', at, { speed: 2.2, hp: 110, lp: 1600, env: [[.01, .45], [.5, .17], [1.1, 0]] });
    cue('wind', at + .05, { from: 30, to: 33.5, speed: .8, lp: 1500, hp: 70, env: [[.2, .32], [1.2, .24], [3, 0]], pan: [[0, -.4], [1.5, .4], [3, 0]] });
    for (let i = 0; i < 6; i++) chime(at + .15 + i * .09, 1500 + H(i + 371) * 1500, .5, (H(i + 381) - .5) * 1.6, 1.4); } // 光の余韻
  // ⑧相手の札が光に溶ける：統一の「バリーン」ではなく、高い上昇音と細かいきらめき
  { const a = E(L.melt) + .15;
    tone('sine', a, [[0, 900], [1.5, 4200]], [[.15, .05], [1, .06], [1.5, 0]], -.1);
    tone('sine', a, [[0, 1350], [1.5, 6300]], [[.15, .025], [1, .035], [1.5, 0]], .1);
    for (let i = 0; i < 14; i++) chime(a + i * .1 + H(i + 391) * .06, 2500 + i * 180 + H(i + 401) * 700, .3 + H(i + 411) * .3, (H(i + 421) - .5) * 1.8, .45); }
  // ⑨宣告が墓地へ入る：静かな着地音（低い短い「ふっ」と小さな鈴）
  { const at = E(L.end) - .2;
    tone('sine', at, [[0, 96], [.5, 54]], [[.01, .13], [.55, 0]]); noise(at, .07, .1, 1600, 200); chime(at + .04, 1318, .22, 0, .8); }

  // 天使の合唱「あーーー」：母音「あ」のフォルマント（口の共鳴の山）を重ねた声の和音。ゆっくりしたビブラート、声ごとに少しずつ音程をずらして重ね、長めの余韻（リバーブ）
  { const imp = ctx.createBuffer(2, Math.ceil(3.4 * RATE), RATE); for (let c = 0; c < 2; c++) { const d = imp.getChannelData(c); let sd = 12345 + c * 777; for (let i = 0; i < d.length; i++) { sd = (sd * 48271) % 2147483647; d[i] = (sd / 1073741824 - 1) * Math.exp(-i / (RATE * .85)) * (1 - Math.exp(-i / (RATE * .03))); } }
    const conv = ctx.createConvolver(); conv.buffer = imp; const wet = ctx.createGain(); wet.gain.value = .75; conv.connect(wet).connect(bus);
    const a0 = E(L.rise) - .1, melt = E(L.melt), strike = E(L.strike);
    // 声（高さ Hz、鳴り始め＝浮かび上がりからの遅れ秒、大きさ、左右）：発光が強まるにつれ、和音が増え、高い声が加わる
    [[110, 0, 1, -.1], [165, .2, .9, .1], [220, .4, 1, -.2], [277.2, 1.2, .8, .25], [329.6, 1.8, .85, -.3], [440, 2.4, .8, .3], [554.4, 3, .6, -.15], [659.3, 3.6, .55, .15], [880, 4.2, .4, 0]].forEach(([hz, dl, v, pn], vi) => {
      const at = a0 + dl, vol = .26 * v, g = ctx.createGain(), p = ctx.createStereoPanner(); p.pan.value = pn;
      g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol * .5, at + 1.6); g.gain.linearRampToValueAtTime(vol, strike); g.gain.linearRampToValueAtTime(vol * 1.12, melt - .1); g.gain.linearRampToValueAtTime(0, melt + .9);
      g.connect(p); p.connect(bus); const send = ctx.createGain(); send.gain.value = .9; p.connect(send).connect(conv);
      for (const det of [-7, 7]) {
        const o = ctx.createOscillator(), l = ctx.createOscillator(), lg = ctx.createGain();
        o.type = 'sawtooth'; o.frequency.value = hz; o.detune.value = det + (H(vi + 501) - .5) * 6;
        l.frequency.value = 4.6 + H(vi + 511) * 1.4; lg.gain.value = 9 + H(vi + 521) * 5; l.connect(lg).connect(o.detune); // ゆっくりしたビブラート
        for (const [f, q, am] of [[800, 7, 1], [1150, 9, .55], [2900, 12, .18]]) { const bp = ctx.createBiquadFilter(), fg = ctx.createGain(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; fg.gain.value = am * 5; o.connect(bp).connect(fg).connect(g); } // 「あ」の共鳴
        o.start(at); l.start(at); o.stop(melt + 1); l.stop(melt + 1); } }); }
  const out = await ctx.startRendering(), ch = [out.getChannelData(0), out.getChannelData(1)];
  const fz = E(L.melt) * RATE | 0;
  // ⑤ワンテンポ：向き終わってから太い光が降り始めるまで、音を一瞬引く（なめらかに下げて戻す）
  const d0 = E(L.turn[1]) * RATE | 0, d1 = E(L.beam + .05) * RATE | 0;
  for (const d of ch) for (let i = 0; i < d.length; i++) {
    if (i > d0 - 4000 && i < d1 + 6000) { const u = i < d0 ? (i - d0 + 4000) / 4000 : i > d1 ? 1 - (i - d1) / 6000 : 1; d[i] *= 1 - .6 * Math.min(1, Math.max(0, u)); }
    const k = .95 + .15 * Math.min(1, Math.max(0, (i - fz + 1500) / 3000)), u = d[i] * k, a = Math.abs(u); d[i] = a < .6 ? u : Math.sign(u) * (.6 + .32 * Math.tanh((a - .6) / .32)); // 山をやわらかく抑える
  }
  let peak = 0; for (const d of ch) for (const v of d) peak = Math.max(peak, Math.abs(v));
  if (peak > .94) { const g = .94 / peak; for (const d of ch) for (let i = 0; i < d.length; i++) d[i] *= g; peak = .94; } // 音割れを避ける
  const level = Array.from({ length: Math.ceil(SEC * 2) }, (_, n) => ch.map(d => { let s = 0, c = 0; for (let i = n * RATE / 2 | 0; i < (n + 1) * RATE / 2 && i < d.length; i++) { s += d[i] * d[i]; c++; } return Math.round(Math.sqrt(s / Math.max(1, c)) * 100); }));
  return { buffer: out, peak, level, sec: SEC };
}

let audio = null;
export function unlockDecree() { try { audio ||= (globalThis.__fxAudioCtx ||= new (window.AudioContext || window.webkitAudioContext)()); if (audio.state === 'suspended') audio.resume(); } catch { /* 音が使えない端末 */ } }
/** mirrorSound と同じ使い方。play には「演出の最初（発動モーションの始まり）からの経過ミリ秒」を返す関数を渡す。「効果音」設定オフに従う */
export function decreeSound(cues, lead) {
  const enabled = () => { try { return localStorage.getItem('gx-duel-sound') !== 'off'; } catch { return true; } };
  let mixed = null, failed = null, playing = null, token = 0;
  const ready = mix(cues, lead).then(m => { mixed = m; return m; }).catch(e => { failed = e; console.warn('効果音：', e.message); return null; });
  const stop = () => { token++; if (playing) { try { playing.stop(); } catch { /* もう止まっている */ } playing.disconnect(); playing = null; } };
  const unlock = unlockDecree;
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
