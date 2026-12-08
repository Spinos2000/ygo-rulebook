// テラ・フォーミングの効果音（lab-45.html?card=terra 用・試作版）。素材は、すでに取り込んである CC0 の録音（出どころは sfx/SOURCES.md）と、計算で作る音だけ。
// 途中で「札を選ぶ」ので分けて作る：
//   A（始まり〜選べるまで）：札を置く → 静かな宇宙の低い空気 → 荒れた岩の星（乾いた岩の鳴り）→ 中心から蘇る（鼓動・水が満ちる・うねり上がる）
//     → 緑と青が一気に広がる（解放の一撃）→ オーロラの揺らめき → 山札が青く唸る → 札が扇に開く
//   pad（選んでいる間）：宇宙の空気とオーロラ。つなぎ目の無い8秒の繰り返し
//   B（選んだ後）：短い手応え → 札が消える → 地球が完全に蘇る → オーブに縮む → 粒が散る → 吸い寄せられる → 札の形が結ぶ → 手札へ
//   高い金属の響きや鐘は使わない。低い所の厚みで鳴らす。
// 映像との合わせ方は frame() が1か所で行う（足りない音を今の時刻の位置から鳴らす。端末の音の出遅れぶんは前倒し）
const RATE = 44100, TAU = Math.PI * 2;
const FILES = { boom: '856174__brktkrgll__sub-rumble.mp3', rumble: '431390__epicdude959__short-increasing-rumble.mp3', wind: '735350__vrymaa__wind-storm.mp3', suck: '453850__kyles__wind-suck.mp3', whoosh: '446010__slavicmagic__backwards-whoosh.mp3', cards: '767310__hano-van-dalen__cards-dropping.mp3', stone: '465807__paceheart__big-stone-door-suddenly-slamming-shut.wav', rock: '390771__d00121058__fx_013_sword_contact_stone_1.wav', drop: '533146__mattfinarelli__drop-water.mp3', sparkle: '877981__qvantor__whoosh-magic-sparkle.wav' };
const PEAK = { a: .84, b: .88, pad: .15, ui: .15 };   // 重なっても 0.96 を超えない配分
const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

/** 録音の中の「札が当たる瞬間」を大きい順に拾う（秒） */
function onsets(buf, want = 10) {
  const d = buf.getChannelData(0), w = Math.round(buf.sampleRate * .01), list = [];
  for (let i = 0; i + w < d.length; i += w) { let p = 0; for (let j = i; j < i + w; j++) p = Math.max(p, Math.abs(d[j])); list.push({ t: i / buf.sampleRate, p }); }
  const picked = [];
  for (const x of [...list].sort((a, b) => b.p - a.p)) { if (picked.every(y => Math.abs(y.t - x.t) > .3)) picked.push(x); if (picked.length >= want) break; }
  return picked.map(x => Math.max(0, x.t - .012));
}

/** 音を並べる道具一式。ctx は OfflineAudioContext。seed を変えると細かい音の散り方が変わる */
function kit(ctx, src, seed) {
  const R = n => H(n + seed);
  const bus = ctx.createBiquadFilter(); bus.type = 'lowpass'; bus.frequency.value = 14000; bus.Q.value = .5; bus.connect(ctx.destination);
  // 残響（計算で作ったインパルス：低い音が長く残り、高い音は早く消える。広い空間の遠鳴り）
  const verb = ctx.createConvolver(), vbuf = ctx.createBuffer(2, Math.ceil(2.2 * RATE), RATE);
  for (let ch = 0; ch < 2; ch++) { const d = vbuf.getChannelData(ch); let s = 733 + ch * 41, lp = 0; for (let i = 0; i < d.length; i++) { s = (s * 48271) % 2147483647; const n = s / 1073741824 - 1, k = .55 * Math.exp(-i / (RATE * .5)) + .05; lp += (n - lp) * k; d[i] = lp * Math.exp(-i / (RATE * .65)) * (i < 900 ? i / 900 : 1); } }
  verb.buffer = vbuf; const wet = ctx.createGain(); wet.gain.value = .5; verb.connect(wet).connect(bus);
  const toBus = (node, rv = 0) => { node.connect(bus); if (rv > 0) { const r = ctx.createGain(); r.gain.value = rv; node.connect(r).connect(verb); } };
  const panner = v => { const p = ctx.createStereoPanner(); p.pan.value = clamp(v, -1, 1); return p; };

  /** 録音を1回鳴らす。env＝[秒, 大きさ]、pan＝[秒, -1〜1] */
  const cue = (name, at, { from = 0, to, speed = 1, rate, lp = 14000, hp = 20, env, pan = [[0, 0]], rv = 0 }) => {
    const buf = src[name], sr = buf.sampleRate, a = from * sr | 0, top = rate ? Math.max(...rate.map(r => r[1])) : speed;
    const b = Math.min(buf.length, (to ?? buf.duration) * sr | 0);
    let peak = 1e-6; for (let ch = 0; ch < buf.numberOfChannels; ch++) { const d = buf.getChannelData(ch); for (let i = a; i < b; i++) peak = Math.max(peak, Math.abs(d[i])); }
    const s = ctx.createBufferSource(); s.buffer = buf;
    at = Math.max(0, at);
    if (rate) { s.playbackRate.setValueAtTime(rate[0][1], at); for (const [t, v] of rate.slice(1)) s.playbackRate.linearRampToValueAtTime(v, at + t); } else s.playbackRate.value = speed;
    const low = ctx.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = lp;
    const high = ctx.createBiquadFilter(); high.type = 'highpass'; high.frequency.value = hp;
    const g = ctx.createGain(), p = panner(pan[0][1]), len = (b - a) / sr / (rate ? 1 : speed);
    g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at);
    for (const [t, v] of env) g.gain.linearRampToValueAtTime(v / peak, at + Math.min(t, len));
    for (const [t, v] of pan) p.pan.linearRampToValueAtTime(v, at + t);
    s.connect(low).connect(high).connect(g).connect(p); toBus(p, rv); s.start(at, from, Math.min((b - a) / sr, (env[env.length - 1][0] + .05) * top));
  };
  /** 計算で作る音：freq＝[[秒, Hz], …]、gain＝[[秒, 大きさ], …] */
  const tone = (type, at, freq, gain, { pan = 0, rv = 0 } = {}) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), p = panner(pan), end = at + gain[gain.length - 1][0];
    o.type = type; o.frequency.setValueAtTime(freq[0][1], at); for (const [t, v] of freq.slice(1)) o.frequency.exponentialRampToValueAtTime(v, at + t);
    g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at); for (const [t, v] of gain) g.gain.linearRampToValueAtTime(v, at + t);
    o.connect(g).connect(p); toBus(p, rv); o.start(at); o.stop(end + .02);
  };
  /** ざらっとした雑音の一瞬 */
  const noise = (at, len, vol, lpHz, hpHz = 80, { pan = 0, rv = 0, decay = .3, n = at * 1000 | 0 } = {}) => {
    const buf = ctx.createBuffer(1, Math.ceil(len * RATE), RATE), d = buf.getChannelData(0); let s0 = (Math.abs(n + seed * 7 | 0) % 2147480000) + 3;
    for (let i = 0; i < d.length; i++) { s0 = (s0 * 48271) % 2147483647; d[i] = (s0 / 1073741824 - 1) * Math.exp(-i / (RATE * len * decay)); }
    const s = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), hp = ctx.createBiquadFilter(), g = ctx.createGain(), p = panner(pan);
    s.buffer = buf; lp.type = 'lowpass'; lp.frequency.value = lpHz; hp.type = 'highpass'; hp.frequency.value = hpHz; g.gain.value = vol;
    s.connect(lp).connect(hp).connect(g).connect(p); toBus(p, rv); s.start(at);
  };
  /** 風を切る「ヒュッ」：帯の雑音が高さを変えながら通り過ぎる */
  const swish = (at, len, vol, f0, f1, { pan0 = 0, pan1 = pan0, q = 2.2, rv = .2, peakAt = .55, n = 1 } = {}) => {
    const buf = ctx.createBuffer(1, Math.ceil(len * RATE) + 8, RATE), d = buf.getChannelData(0); let s0 = 4000 + n * 131 + (seed * 13 | 0);
    for (let i = 0; i < d.length; i++) { s0 = (s0 * 48271) % 2147483647; d[i] = s0 / 1073741824 - 1; }
    const s = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain(), p = panner(pan0);
    s.buffer = buf; bp.type = 'bandpass'; bp.Q.value = q; bp.frequency.setValueAtTime(f0, at); bp.frequency.exponentialRampToValueAtTime(f1, at + len);
    g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + len * peakAt); g.gain.linearRampToValueAtTime(0, at + len);
    p.pan.setValueAtTime(clamp(pan0, -1, 1), at); p.pan.linearRampToValueAtTime(clamp(pan1, -1, 1), at + len);
    s.connect(bp).connect(g).connect(p); toBus(p, rv); s.start(at);
  };
  /** 重い衝撃：低い「ドン」＋打撃＋低い録音の重み */
  const impact = (at, k, { pan = 0, pitch = 1, rv = .35 } = {}) => {
    tone('triangle', at, [[0, 190 * pitch], [.4, 62 * pitch]], [[.006, .34 * k], [.7, 0]], { pan, rv });
    tone('sine', at, [[0, 98 * pitch], [.7, 36 * pitch]], [[.008, .46 * k], [1.2, 0]], { pan, rv });
    tone('sine', at, [[0, 58 * pitch], [1.0, 30 * pitch]], [[.012, .32 * k], [1.6, 0]], { pan, rv });
    noise(at, .1, .5 * k, 3600, 140, { pan, rv: rv * .5 });
    cue('boom', at, { to: .95, speed: 1.4 * pitch, hp: 45, lp: 1500, env: [[.008, .3 * k], [.85, 0]], pan: [[0, pan]], rv });
  };
  /** かけらが当たる「カッ」：高さも長さも毎回違う */
  const clack = (at, v, pan, f0 = 700, rv = .25) => {
    const f = f0 * (.65 + R(at * 97) * 1.2);
    tone('triangle', at, [[0, f], [.04, f * .6]], [[.002, .05 * v], [.035 + R(at * 53) * .04, 0]], { pan, rv });
    noise(at, .02 + R(at * 31) * .03, .3 * v, 5200 + R(at * 11) * 3600, 900, { pan, rv: rv * .5, decay: .35 });
  };
  const hits = onsets(src.cards), card = (n, at, vol, x, speed = 1) => { const from = hits[n % hits.length]; cue('cards', at, { from, to: from + .26, speed, lp: 8500, hp: 90, env: [[.004, vol], [.12, vol * .6], [.26 / speed, 0]], pan: [[0, x]] }); };
  return { cue, tone, noise, swish, impact, clack, card, R, toBus, panner, ctx };
}

/** 山をやわらかく抑えてから、一番大きい所を target にそろえる（角で切らないので割れない） */
function finish(buf, target, drive = 1.18) {
  const ch = Array.from({ length: buf.numberOfChannels }, (_, i) => buf.getChannelData(i));
  let peak = 1e-6; for (const d of ch) for (const v of d) peak = Math.max(peak, Math.abs(v));
  const pre = target / peak * drive;
  let after = 1e-6;
  for (const d of ch) for (let i = 0; i < d.length; i++) { const u = d[i] * pre, a = Math.abs(u), knee = target * .72; if (a > knee) d[i] = Math.sign(u) * (knee + (target - knee) * Math.tanh((a - knee) / (target - knee))); else d[i] = u; after = Math.max(after, Math.abs(d[i])); }
  const g = target / after; for (const d of ch) for (let i = 0; i < d.length; i++) d[i] *= g;
  return buf;
}

const offline = sec => new OfflineAudioContext(2, Math.ceil(sec * RATE), RATE);


/** 厚い和音：少しずらしたのこぎり波を重ね、こもった所から開いて閉じる（弦と管のような広がり） */
function warm(k, at, notes, vol, { rise = .06, hold = .5, fall = 1.2, from = 300, open = 2200, close = 500, rv = .5 } = {}) {
  const { ctx } = k, f = ctx.createBiquadFilter(), g = ctx.createGain(), end = at + rise + hold + fall;
  f.type = 'lowpass'; f.Q.value = .6; f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(open, at + rise + .05); f.frequency.exponentialRampToValueAtTime(close, end);
  g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + rise); g.gain.linearRampToValueAtTime(vol * .75, at + rise + hold); g.gain.linearRampToValueAtTime(0, end);
  notes.forEach((hz, i) => [-1, 1].forEach(side => { const o = ctx.createOscillator(), p = k.panner(side * (.25 + .12 * i)); o.type = 'sawtooth'; o.frequency.value = hz; o.detune.value = side * 7; o.connect(p).connect(f); o.start(at); o.stop(end + .02); }));
  f.connect(g); k.toBus(g, rv);
}
/** 水の中の泡「ぽこっ」：高さが上がる短い音 */
const bubble = (k, at, f, v, pan) => k.tone('sine', at, [[0, f], [.055, f * 1.9]], [[.004, v], [.06, 0]], { pan, rv: .4 });

/* ---------- A：始まり〜選べるようになるまで ---------- */
async function partA(src, T, lead, seed) {
  const E = ms => lead + ms / 1000, ctx = offline(E(T.HOLD) + 1.4), k = kit(ctx, src, seed), { R } = k;
  k.card(0, .82, .6, -.35, .92);                                                             // 札を置く
  // ── 静かな宇宙：低い持続音と、遠い空気
  k.tone('sine', E(-120), [[0, 55], [2.6, 55]], [[.5, .13], [1.5, .1], [2.6, 0]], { pan: -.15, rv: .5 });
  k.tone('sine', E(-80), [[0, 82.6], [2.4, 82.2]], [[.7, .07], [1.5, .05], [2.4, 0]], { pan: .2, rv: .5 });
  k.swish(E(-100), 2.2, .5, 190, 300, { pan0: -.5, pan1: .4, q: .8, rv: .5, peakAt: .4, n: 11 });
  // ── 荒れた岩の星：重い岩が鳴り、乾いた欠けらが転がる
  k.cue('stone', E(T.BORN), { speed: .62, hp: 32, lp: 900, env: [[.05, .3], [.7, .18], [1.4, 0]], rv: .45 });
  k.cue('rumble', E(T.BORN), { speed: .72, hp: 30, lp: 420, env: [[.45, .22], [1.0, .2], [1.6, 0]], rv: .3 });
  [[.2, .5, -.5, .6], [.55, .36, .55, .72], [.98, .42, -.15, .55]].forEach(([t, v, x, sp], i) => k.cue('rock', E(T.BORN) + t, { speed: sp, hp: 90, lp: 2600, env: [[.004, v * .55], [.14, v * .2], [.34, 0]], pan: [[0, x]], rv: .35 }));
  for (let t = .1, n = 0; t < 1.45; n++, t += .03 + R(n + 21) * .09) {                        // ゴリッ、パキッ
    k.noise(E(T.BORN) + t, .025 + R(n + 22) * .07, .35 + R(n + 23) * .45, 500 + R(n + 24) * 1500, 140, { pan: (R(n + 25) - .5) * 1.5, rv: .3, decay: .45, n: 300 + n });
    if (n % 3 === 0) k.clack(E(T.BORN) + t, .55 + R(n + 26) * .5, (R(n + 27) - .5) * 1.4, 260 + R(n + 28) * 240, .35);
  }
  // ── 中心から蘇る：鼓動 → 水が満ちる → うねり上がる
  const seedAt = E(T.SEED), burst = E(T.BURST) + .12;
  [[0, .75], [.46, .95], [.82, 1.1]].forEach(([t, v], i) => { k.tone('sine', seedAt + t, [[0, 96 + i * 8], [.22, 44]], [[.012, .33 * v], [.4, 0]], { rv: .4 }); k.noise(seedAt + t, .09, .2 * v, 420, 50, { rv: .3, n: 400 + i }); });
  k.cue('drop', seedAt + .06, { speed: .8, hp: 120, lp: 5200, env: [[.004, .3], [.35, .12], [.7, 0]], rv: .55 });
  k.cue('drop', seedAt + .58, { speed: 1.12, hp: 160, lp: 5200, env: [[.004, .2], [.3, .08], [.6, 0]], pan: [[0, .45]], rv: .55 });
  for (let t = .15, n = 0; t < burst - seedAt - .04; n++, t += Math.max(.022, .13 - t * .085) * (.5 + R(n + 31))) bubble(k, seedAt + t, 230 + t * 240 + R(n + 32) * 320, .032 + t * .03, (R(n + 33) - .5) * (.4 + t));
  [-1, 1].forEach((side, i) => k.swish(seedAt + .12 + i * .07, burst - seedAt - .12 - i * .07, .85, 260, 1500 + i * 300, { pan0: side * .85, pan1: side * .15, q: 1.1, rv: .35, peakAt: .95, n: 41 + i }));   // 水が両側から満ちる
  k.tone('sine', seedAt, [[0, 41], [burst - seedAt, 98]], [[.3, .08], [burst - seedAt - .08, .24], [burst - seedAt - .01, 0]], { rv: .3 });
  warm(k, seedAt + .2, [73.4, 110], .05, { rise: burst - seedAt - .3, hold: .04, fall: .08, from: 140, open: 1400, close: 700, rv: .3 });
  k.cue('rumble', burst - 1.15, { speed: 1.02, hp: 32, lp: 1100, env: [[.7, .26], [1.1, .4], [1.2, 0]], rv: .2 });
  const wl = src.whoosh.duration / 1.2;
  k.cue('whoosh', burst - wl * .9, { speed: 1.2, hp: 120, env: [[wl * .65, .3], [wl * .87, .42], [wl * .9, 0]], rv: .1 });
  // ── 緑と青が一気に広がる：解放の一撃
  k.impact(burst, 1.5, { pitch: .86, rv: .6 });
  k.cue('boom', burst, { speed: .85, hp: 28, env: [[.012, .6], [.6, .3], [1.7, 0]], rv: .5 });
  k.noise(burst, .5, .75, 3400, 90, { rv: .5, decay: .3, n: 501 });
  [-1, 1].forEach((side, i) => { k.swish(burst, .8 + i * .1, .75, 500, 2600, { pan0: side * .1, pan1: side * .95, q: .9, rv: .4, peakAt: .12, n: 51 + i }); k.swish(burst + .05, 1.2, .4, 1500, 320, { pan0: side * .3, pan1: side * .9, q: 1.3, rv: .4, peakAt: .2, n: 53 + i }); });
  k.cue('wind', burst, { from: 31, to: 34, speed: 1.08, hp: 110, lp: 5000, env: [[.04, .36], [.5, .24], [1.8, 0]], pan: [[0, -.3], [1.6, .35]], rv: .3 });
  warm(k, burst, [73.4, 146.8, 220, 293.7, 370], .075, { rise: .05, hold: .6, fall: 1.6, from: 400, open: 3200, close: 420 });
  // ── オーロラ：透き通った揺らめき（中くらいの高さで、ゆっくり左右に）
  [[T.SEED + 500, .5], [T.BURST + 350, 1]].forEach(([ms, v], j) => [[440, -.6], [587.3, .55], [740, -.2]].forEach(([hz, x], i) => {
    const at = E(ms) + i * .17, env = Array.from({ length: 12 }, (_, n) => [.12 + n * .16, (n % 2 ? .006 : .019) * v * Math.min(1, (12 - n) / 6) * Math.min(1, (n + 1) / 3)]);
    k.tone('sine', at, [[0, hz], [2, hz * (j ? 1.006 : .995)]], [...env, [2.1, 0]], { pan: x, rv: .8 });
  }));
  k.swish(E(T.SPREAD), 1.9, .2, 1500, 2500, { pan0: -.9, pan1: .8, q: 5, rv: .8, peakAt: .5, n: 57 });
  k.swish(E(T.SPREAD) + .3, 1.8, .15, 2300, 1300, { pan0: .85, pan1: -.6, q: 6, rv: .8, peakAt: .55, n: 58 });
  // ── 山札の側面が青く光る：低い唸りがせり上がる
  k.tone('triangle', E(T.DECK), [[0, 110], [.7, 147]], [[.25, .13], [.55, .11], [1.1, 0]], { pan: .55, rv: .4 });
  k.tone('sine', E(T.DECK), [[0, 220], [.7, 294]], [[.3, .06], [1.0, 0]], { pan: .55, rv: .5 });
  k.swish(E(T.DECK), .75, .3, 350, 1300, { pan0: .7, pan1: .45, q: 3.2, rv: .4, peakAt: .8, n: 61 });
  // ── 札が扇に開く
  for (let i = 0; i < 4; i++) { const at = E(T.FAN) + i * .11; k.swish(at - .08, .22, .65, 700, 2100, { pan0: .6, pan1: -.5 + i * .33, q: 1.4, rv: .2, n: 63 + i }); k.card(i + 1, at + .09, .55, -.5 + i * .33, 1.05); }
  k.tone('sine', E(T.HOLD - 380), [[0, 293.7], [.2, 293.2]], [[.02, .11], [.6, 0]], { pan: -.2, rv: .6 });   // 選べる合図（低めの「ふぉん」）
  k.tone('sine', E(T.HOLD - 270), [[0, 440], [.2, 439]], [[.02, .075], [.6, 0]], { pan: .2, rv: .6 });
  return finish(await ctx.startRendering(), PEAK.a, 1.6);
}

/* ---------- pad：選んでいる間（つなぎ目の無い8秒の繰り返し。どの音も8秒で整数回） ---------- */
function makePad(ac, seed) {
  const L = 8, N = L * RATE, buf = ac.createBuffer(2, N, RATE);
  const tones = [[55, 1, 2, 0], [82.5, .55, 3, .3], [110, .25, 5, .6], [440, .075, 7, .1], [587.375, .06, 9, .45], [740, .035, 11, .75]];
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c), air = new Float32Array(N); let s = 911 + c * 389 + seed, a = 0, b = 0;
    for (let n = 0; n < N; n++) { s = (s * 48271) % 2147483647; air[n] = s / 1073741824 - 1; }
    for (let pass = 0; pass < 2; pass++) for (let n = 0; n < N; n++) { a += (air[n] - a) * .035; b += (a - b) * .035; if (pass) d[n] = b * 3.2 * (1 + .35 * Math.sin(TAU * (2 * n / N + c * .5))); }
    for (const [hz, v, cyc, ph] of tones) for (let n = 0; n < N; n++) d[n] += Math.sin(TAU * hz * n / RATE) * v * (.62 + .38 * Math.sin(TAU * (cyc * n / N + ph + c * .37)));
  }
  return finish(buf, PEAK.pad, 1.1);
}

/* ---------- B：選んだ後（時刻は止まっていた HOLD を 0 とする） ---------- */
async function partB(src, T, seed) {
  const S = ms => (ms - T.HOLD) / 1000, ctx = offline(S(T.END) + 1.4), k = kit(ctx, src, seed), { R } = k;
  const full = S(T.FULL), orb = S(T.ORB), brk = S(T.BREAK), gather = S(T.GATHER), shape = S(T.SHAPE), leave = S(T.LEAVE), arrive = S(T.ARRIVE);
  // ── 手応え → 札がその場で消える
  k.tone('sine', 0, [[0, 130], [.16, 62]], [[.006, .24], [.24, 0]], { rv: .3 });
  k.swish(.06, .32, .32, 2400, 500, { q: 1.4, rv: .5, peakAt: .3, n: 71 });
  // ── 地球が完全に蘇る：せり上がって、あたたかく満ちる
  k.tone('sine', .3, [[0, 49], [full - .3, 98]], [[.2, .08], [full - .38, .22], [full - .3 + .02, 0]], { rv: .35 });
  k.swish(.32, full - .3, .42, 240, 1700, { q: 1.1, rv: .35, peakAt: .94, n: 72 });
  for (let t = .4, n = 0; t < full - .05; n++, t += .03 + R(n + 73) * .05) bubble(k, t, 300 + t * 380 + R(n + 74) * 250, .03, (R(n + 75) - .5) * 1.2);
  k.impact(full, 1.05, { pitch: .95, rv: .6 });
  warm(k, full, [98, 146.8, 196, 246.9, 293.7], .07, { rise: .08, hold: .25, fall: .75, from: 500, open: 2800, close: 450 });
  k.cue('sparkle', full - .04, { from: .2, to: 1.5, speed: .8, hp: 200, lp: 5000, env: [[.06, .22], [.5, .12], [1.2, 0]], rv: .45 });
  // ── 光の珠に縮む：外から内へ吸い込む
  k.cue('suck', orb - .06, { to: .75, speed: 1.1, hp: 130, env: [[.4, .36], [.55, .4], [.62, 0]], rv: .2 });
  [-1, 1].forEach((side, i) => k.swish(orb, brk - orb - .03, .4, 1900 - i * 400, 420, { pan0: side * .9, pan1: 0, q: 2, rv: .25, peakAt: .85, n: 76 + i }));
  k.tone('triangle', orb, [[0, 147], [brk - orb - .05, 392]], [[.2, .05], [brk - orb - .07, .14], [brk - orb - .03, 0]], { rv: .35 });
  // ── 粒が散る：やわらかい爆ぜと、細かい光の風切り
  k.tone('sine', brk, [[0, 150], [.3, 42]], [[.008, .22], [.5, 0]], { rv: .5 });
  k.noise(brk, .18, .42, 2600, 120, { rv: .5, decay: .35, n: 81 });
  k.cue('boom', brk, { to: .8, speed: 1.5, hp: 50, lp: 1100, env: [[.008, .18], [.5, 0]], rv: .4 });
  [-1, 1].forEach((side, i) => k.swish(brk, .55 + i * .07, .5, 900, 3800, { pan0: side * .1, pan1: side, q: 1.1, rv: .45, peakAt: .15, n: 82 + i }));
  for (let t = .02, n = 0; t < .48; n++, t += .008 + R(n + 84) * .016) k.noise(brk + t, .012 + R(n + 85) * .02, .5 * (1 - t / .6), 5200 + R(n + 86) * 2500, 2000, { pan: (R(n + 87) - .5) * (.6 + t * 2.4), rv: .55, decay: .45, n: 900 + n });
  // ── 吸い寄せられる：だんだん密に、中央へ
  const g = shape - gather, wl = src.whoosh.duration / 1.35;
  k.cue('whoosh', shape - wl * .9, { speed: 1.35, hp: 130, env: [[wl * .62, .26], [wl * .86, .4], [wl * .9, 0]], rv: .15 });
  for (let t = 0, n = 0; t < g - .03; n++, t += Math.max(.011, .05 - t * .05) * (.6 + R(n + 88) * .8)) k.noise(gather + t, .014, .18 + t * .35, 4200 + t * 2600, 1400, { pan: (n % 2 ? 1 : -1) * (1 - t / g) * (.5 + R(n + 89) * .5), rv: .3, decay: .5, n: 1100 + n });
  [-1, 1].forEach((side, i) => k.swish(gather, g - .02, .42, 350, 2400 + i * 500, { pan0: side * .95, pan1: 0, q: 2.2, rv: .2, peakAt: .94, n: 91 + i }));
  k.tone('sine', gather, [[0, 55], [g, 146.8]], [[.2, .07], [g - .06, .22], [g, 0]], { rv: .3 });
  // ── 札の形が結ぶ → 絵が出る
  k.impact(shape, .8, { pitch: 1.12, rv: .5 });
  k.card(2, shape, .34, 0, .85);
  warm(k, S(T.FACE), [146.8, 220, 293.7], .05, { rise: .07, hold: .12, fall: .6, from: 500, open: 2000, close: 500 });
  // ── 手札へ
  k.swish(leave, arrive - leave + .04, .42, 520, 1800, { pan0: 0, pan1: -.12, q: 1.2, rv: .2, peakAt: .6, n: 95 });
  k.card(4, arrive, .4, -.08, 1.0);
  k.tone('sine', arrive, [[0, 140], [.14, 64]], [[.005, .2], [.22, 0]], { rv: .35 });
  // ── テラ・フォーミングの札が墓地へ（控えめに）
  k.swish(S(T.CAST) + .06, .7, .12, 700, 2200, { pan0: -.2, pan1: .6, q: 1.1, rv: .3, peakAt: .5, n: 97 });
  k.card(3, S(T.CAST + 900), .34, .55, .95);
  return finish(await ctx.startRendering(), PEAK.b, 1.5);
}

/* ---------- 選んだ瞬間の反応音 ---------- */
async function makeUi(src, seed) {
  const ctx = offline(.7), k = kit(ctx, src, seed);
  k.card(2, 0, .3, 0, 1.15);
  k.tone('sine', .002, [[0, 220], [.08, 440]], [[.005, .24], [.2, 0]], { rv: .35 });
  k.tone('triangle', .03, [[0, 587], [.1, 587]], [[.006, .08], [.3, 0]], { rv: .45 });
  return { pick: finish(await ctx.startRendering(), PEAK.ui) };
}

async function build(T, lead, seed) {
  const ctx = offline(1), src = {};
  await Promise.all(Object.entries(FILES).map(async ([key, f]) => {
    const res = await fetch('sfx/' + f); if (!res.ok) throw new Error('音が読めません ' + f);
    src[key] = await ctx.decodeAudioData(await res.arrayBuffer());
  }));
  const pad = makePad(ctx, seed);
  const [a, ui] = await Promise.all([partA(src, T, lead, seed), makeUi(src, seed)]);
  const mixed = { a, ui, pad, b: null };
  mixed.rest = partB(src, T, seed).then(b => (mixed.b = b)).catch(e => console.warn('効果音（後半）：', e.message));
  return mixed;
}

let audio = null;
const unlockAudio = () => { try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch { /* 音が使えない端末 */ } };

/** T＝部品の時刻表(ms)、lead＝前に付く発動モーションの長さ(ms)。
    play()＝最初から、frame(演出の最初からのms, 札を選んだか) を毎コマ、ui(種類) は操作のたび */
export function terraSound(T, lead) {
  const enabled = () => { try { return localStorage.getItem('gx-duel-sound') !== 'off'; } catch { return true; } };
  const seed = Math.floor(Math.random() * 900) + 1;
  let mixed = null, failed = null;
  const ready = build(T, lead / 1000, seed).then(m => (mixed = m)).catch(e => { failed = e; console.warn('効果音：', e.message); return null; });
  const hold = lead + T.HOLD, wait = lead + T.FAN;
  let a = null, pad = null, b = null, armed = false, last = null;
  const source = (buffer, { when = 0, offset = 0, level = 1, rise = 0, loop = false, rate = 1 } = {}) => {
    const s = audio.createBufferSource(), g = audio.createGain(), now = audio.currentTime;
    s.buffer = buffer; s.loop = loop; s.playbackRate.value = rate;
    if (rise > 0) { g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(level, now + when + rise); } else g.gain.value = level;
    s.connect(g).connect(audio.destination); s.start(now + when, offset);
    const h = { s, g, started: now + when - offset };
    s.onended = () => { s.disconnect(); g.disconnect(); };
    return h;
  };
  const drop = (h, fade = .04) => { if (!h) return; try { const now = audio.currentTime; h.g.gain.cancelScheduledValues(now); h.g.gain.setValueAtTime(h.g.gain.value, now); h.g.gain.linearRampToValueAtTime(0, now + fade); h.s.stop(now + fade + .02); } catch { /* もう止まっている */ } };
  const silence = () => { if (audio) { drop(a); drop(pad); drop(b); } a = pad = b = null; };
  const stop = () => { armed = false; silence(); };
  const play = () => { silence(); armed = true; last = null; };
  const frame = (el, chosen) => {
    const wall = performance.now(), skipped = last && el - last.el > 500 + (wall - last.wall); last = { el, wall };
    if (skipped) { if (a && audio) drop(a, .12); a = null; }          // ダブルタップで選ぶ所まで進んだ：それまでの場面の音は切る
    if (!armed || !mixed || !audio || audio.state !== 'running' || !enabled()) return;
    const lat = Math.min(.2, audio.outputLatency || audio.baseLatency || 0), now = audio.currentTime;   // 音の出遅れぶんは前倒し
    if (!chosen) {
      if (b) { drop(b, .2); b = null; }
      if (el < hold - 60) {
        const want = el / 1000 + lat;
        if (a && Math.abs(now - a.started - want) > .3) { drop(a); a = null; }
        if (!a && want < mixed.a.duration) a = source(mixed.a, { offset: Math.max(0, want), rise: .02 });
      }
      if (!pad && el >= wait) pad = source(mixed.pad, { loop: true, offset: Math.max(0, (el - wait) / 1000) % mixed.pad.duration, rise: 1 });
    } else if (!b && mixed.b) {
      drop(a, .15); a = null; drop(pad, .35); pad = null;
      const want = Math.max(0, (el - hold) / 1000 + lat);
      b = want < mixed.b.duration ? source(mixed.b, { offset: want, rise: .008 }) : { s: { stop() {} }, g: null, started: now };
    }
  };
  const ui = kind => {
    unlockAudio();
    if (!mixed || !audio || !enabled() || !mixed.ui[kind]) return;
    const go = () => source(mixed.ui[kind], { rate: .97 + Math.random() * .06 });
    if (audio.state === 'running') go(); else audio.resume().then(go).catch(() => {});
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) silence(); });   // 戻ったら frame が今の位置から鳴らし直す
  /** 確かめ用：実際の鳴らし方どおりに全部を1本に並べて、一番大きい所と場面ごとの大きさを返す。sec＝選ぶまで待つ秒数 */
  const measure = async (sec = 3) => {
    await ready; if (!mixed) return { failed: failed?.message };
    await mixed.rest;
    const at = hold / 1000 + sec, total = at + mixed.b.duration + .2, ctx = offline(total), L0 = lead / 1000;
    const put = (buffer, when, { level = [[0, 1]], loop = false, until } = {}) => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buffer; s.loop = loop; g.gain.setValueAtTime(level[0][1], 0); for (const [t, v] of level) g.gain.linearRampToValueAtTime(v, t); s.connect(g).connect(ctx.destination); s.start(when); if (until) s.stop(until); };
    put(mixed.a, 0, { level: [[0, 1], [at, 1], [at + .15, 0]] });
    put(mixed.pad, wait / 1000, { loop: true, level: [[0, 0], [wait / 1000, 0], [wait / 1000 + 1, 1], [at, 1], [at + .35, 0]], until: at + .4 });
    put(mixed.ui.pick, at); put(mixed.b, at);
    const r = await ctx.startRendering(), ch = [r.getChannelData(0), r.getChannelData(1)];
    let peak = 0, peakAt = 0, over = 0; for (const d of ch) for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > peak) { peak = v; peakAt = i / RATE; } if (v > .96) over++; }
    const rms = (from, len = .5) => { let s = 0, q = 0; for (const d of ch) for (let i = from * RATE | 0; i < (from + len) * RATE && i < d.length; i++) { s += d[i] * d[i]; q++; } return Math.round(Math.sqrt(s / Math.max(1, q)) * 1000) / 10; };
    const A = ms => L0 + ms / 1000, B = ms => at + (ms - T.HOLD) / 1000;
    const scenes = { 置く: rms(.8), 宇宙: rms(A(-100), .2), 岩の星: rms(A(T.BORN + 200)), 蘇り: rms(A(T.SEED + 200)), 直前: rms(A(T.BURST - 400), .4), 一撃: rms(A(T.BURST + 100)), オーロラ: rms(A(T.SPREAD + 300)), 山札: rms(A(T.DECK + 150)), 扇: rms(A(T.FAN)), 待ち: rms(hold / 1000 + sec - .8), 選んで消える: rms(at, .35), 完全復活: rms(B(T.FULL)), 珠: rms(B(T.ORB)), 散る: rms(B(T.BREAK)), 集まる: rms(B(T.GATHER + 200)), 結ぶ: rms(B(T.SHAPE)), 手札: rms(B(T.ARRIVE - 250)), 墓地: rms(B(T.CAST + 800)) };
    let loud = 0, loudAt = 0; for (let t = 0; t + .4 < total; t += .1) { const v = rms(t, .4); if (v > loud) { loud = v; loudAt = t; } }
    const top = x => { let m = 0; for (let c = 0; c < x.numberOfChannels; c++) for (const v of x.getChannelData(c)) m = Math.max(m, Math.abs(v)); return +m.toFixed(3); };
    // 高い音の割合（4kHz より上が全体の何割か）
    let lp = 0, hi = 0, all = 0; const k = 1 - Math.exp(-TAU * 4000 / RATE); for (const v of ch[0]) { lp += (v - lp) * k; hi += (v - lp) ** 2; all += v * v; }
    return { peak: +peak.toFixed(3), peakAt: +peakAt.toFixed(2), over, loud, loudAt: +loudAt.toFixed(2), highShare: +(hi / all).toFixed(3), scenes, parts: { a: top(mixed.a), pad: top(mixed.pad), b: top(mixed.b), ui: top(mixed.ui.pick) }, total: +total.toFixed(2) };
  };
  return { play, stop, unlock: unlockAudio, frame, ui, ready, measure, buffers: () => mixed, state: () => ({ enabled: enabled(), armed, a: !!a, pad: !!pad, b: !!b, audio: audio?.state ?? null, failed: failed?.message ?? null }) };
}
