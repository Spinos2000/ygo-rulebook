// サイクロンの効果音（lab-45.html?card=cyclone 用・試作版）。素材は、すでに取り込んである CC0 の録音（出どころは sfx/SOURCES.md）と、計算で作る音だけ。
// 途中で「壊す札をタップ」するので1本にはせず、分けて作る：
//   A（始まり〜選べるようになる）：札を置く → 暗転の遠雷 → 吸い込み → 突風が爆ぜて立ち上がる → 回転が速くなる → 吹き付ける風切り
//   roar（回っている間と、選んでいる間）：竜巻の唸り。つなぎ目の無い8秒の繰り返し1本だけなので、何秒待っても切れず、重ならない
//   B（タップの後）：短い帯電 → 雷「パリィｨッ」（全体で一番大きい）→ 腹に響く雷鳴 → 札が砕ける → 風が吸い込まれて静かになる → 札が墓地へ
//   ほかにタップの反応音
// 映像との合わせ方は frame() が1か所で行う（毎コマ呼ばれ、足りない音を今の時刻の位置から鳴らす。端末の音の出遅れぶんは前倒し）
import { breakSound } from './lab-sfx-break.js?v=20261209520000';
const RATE = 44100, TAU = Math.PI * 2;
const FILES = { boom: '856174__brktkrgll__sub-rumble.mp3', rumble: '431390__epicdude959__short-increasing-rumble.mp3', wind: '735350__vrymaa__wind-storm.mp3', suck: '453850__kyles__wind-suck.mp3', whoosh: '446010__slavicmagic__backwards-whoosh.mp3', cards: '767310__hano-van-dalen__cards-dropping.mp3', glass: '221528__unfa__glass-break.mp3' };
const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
/** 重い音の計算の合間に、画面へ道を譲る（残り表7・8・演出係 12-24「リビングデッドでいつもフリーズ」）。順番待ちの列に並べて、次の重い計算との間に必ず1コマ描かせる（今までは2つの計算が続けて走って200msを超えて止まっていた）。音は同じ */
let giveTail = Promise.resolve();
const frameYield = () => new Promise(ok => { let d = false; const go = () => { if (!d) { d = true; ok(); } }; requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 120); });
const giveWay = () => (giveTail = giveTail.then(frameYield));
const PEAK = { a: .54, b: .88, roar: .3, ui: .14 };   // 重なっても 0.96 を超えない配分（一番大きいのは雷）

/** 録音の中の「札が当たる瞬間」を大きい順に拾う（秒） */
function onsets(buf, want = 10) {
  const d = buf.getChannelData(0), w = Math.round(buf.sampleRate * .01), list = [];
  for (let i = 0; i + w < d.length; i += w) { let p = 0; for (let j = i; j < i + w; j++) p = Math.max(p, Math.abs(d[j])); list.push({ t: i / buf.sampleRate, p }); }
  const picked = [];
  for (const x of [...list].sort((a, b) => b.p - a.p)) { if (picked.every(y => Math.abs(y.t - x.t) > .3)) picked.push(x); if (picked.length >= want) break; }
  return picked.map(x => Math.max(0, x.t - .012));
}

/** 残響の波形は毎回同じ数列。1回だけ計算して、あとは写す。計算も片耳ずつ画面に道を譲りながら先に済ませておく（irWarm・音は同じ） */
const IR = { kit: { secs: 2.2, fill: (d, ch) => { let s = 733 + ch * 41, lp = 0; for (let i = 0; i < d.length; i++) { s = (s * 48271) % 2147483647; const n = s / 1073741824 - 1, k = .55 * Math.exp(-i / (RATE * .5)) + .05; lp += (n - lp) * k; d[i] = lp * Math.exp(-i / (RATE * .65)) * (i < 900 ? i / 900 : 1); } } } };
const irCache = {};
const irBuild = (key, ch) => { const c = irCache[key] ||= []; if (!c[ch]) { const d = new Float32Array(Math.ceil(IR[key].secs * RATE)); IR[key].fill(d, ch); c[ch] = d; } return c[ch]; };
const impulse = (ctx, key) => { const b = ctx.createBuffer(2, Math.ceil(IR[key].secs * RATE), RATE); b.copyToChannel(irBuild(key, 0), 0); b.copyToChannel(irBuild(key, 1), 1); return b; };
const irWarm = async () => { for (const key of Object.keys(IR)) for (const ch of [0, 1]) { await giveWay(); irBuild(key, ch); } };

function kit(ctx, src, seed) {
  const R = n => H(n + seed);
  const bus = ctx.createBiquadFilter(); bus.type = 'lowpass'; bus.frequency.value = 14000; bus.Q.value = .5; bus.connect(ctx.destination);
  // 残響（計算で作ったインパルス：低い音が長く残り、高い音は早く消える。野外の遠鳴り）
  const verb = ctx.createConvolver(), vbuf = impulse(ctx, 'kit');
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
  return { cue, tone, noise, swish, impact, clack, card, R };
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

/* ---------- roar：竜巻の唸り（つなぎ目の無い8秒の繰り返し） ----------
   どの揺れも「8秒でちょうど整数回」。左右の動きは映像の揺れ（約2.7秒で1往復＝8秒で3回）に合わせる */
function makeRoar(ac, src, seed) {
  const L = 8, N = L * RATE, buf = ac.createBuffer(2, N, RATE), out = [buf.getChannelData(0), buf.getChannelData(1)];
  const SIZE = 8192, sine = new Float32Array(SIZE); for (let i = 0; i < SIZE; i++) sine[i] = Math.sin(TAU * i / SIZE);
  const turn = x => sine[(x - Math.floor(x)) * SIZE & (SIZE - 1)];
  const lfo = (cycles, t, ph = 0) => turn(cycles * t / L + ph);
  const white = k => { const d = new Float32Array(N); let s = 3000 + k * 977 + (seed * 11 | 0); for (let n = 0; n < N; n++) { s = (s * 48271) % 2147483647; d[n] = s / 1073741824 - 1; } return d; };
  // 帯と低い所を取り出すフィルター（2周まわして2周目を使うので、端がつながる）
  const filt = (input, fc, Q, band) => {
    const y = new Float32Array(N), k = 1 / Q; let i1 = 0, i2 = 0, a1 = 0, a2 = 0, a3 = 0;
    for (let pass = 0; pass < 2; pass++) for (let n = 0; n < N; n++) {
      if (!(n & 63)) { const g = Math.tan(Math.PI * fc(n / RATE) / RATE); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; }
      const v3 = input[n] - i2, v1 = a1 * i1 + a2 * v3, v2 = i2 + a2 * i1 + a3 * v3; i1 = 2 * v1 - i1; i2 = 2 * v2 - i2;
      if (pass) y[n] = band ? v1 * k : v2;
    }
    return y;
  };
  const mix = (sig, amp, pan) => {
    let l = 0, r = 0, a = 0;
    for (let n = 0; n < N; n++) {
      if (!(n & 31)) { const t = n / RATE, p = clamp(pan(t), -1, 1); a = amp(t); l = Math.cos((p + 1) * Math.PI / 4) * a; r = Math.sin((p + 1) * Math.PI / 4) * a; }
      out[0][n] += sig[n] * l; out[1][n] += sig[n] * r;
    }
  };
  const chop = (t, ph = 0) => 1 + .32 * lfo(25, t, ph) + .14 * lfo(41, t, ph * 2);   // 羽のように回る「ぶうん、ぶうん」（約3回／秒）
  const swell = t => 1 + .24 * lfo(3, t, .1) + .2 * lfo(5, t, .6) + .12 * lfo(11, t, .3);   // 強弱の緩急
  // 腹に響く地鳴り
  mix(filt(white(1), t => 130 + 55 * lfo(3, t) + 25 * lfo(13, t), .9, false), t => 2.4 * chop(t) * swell(t), t => .25 * lfo(3, t));
  // ごうごうという唸り（2本が左右に分かれて回る）
  mix(filt(white(2), t => 390 * 2 ** (.55 * lfo(3, t) + .35 * lfo(7, t, .2)), 3.4, true), t => 1.35 * chop(t, .15) * swell(t), t => .75 * lfo(3, t));
  mix(filt(white(3), t => 760 * 2 ** (.5 * lfo(5, t, .35) + .22 * lfo(11, t, .6)), 4.6, true), t => .8 * chop(t, .55) * (1 + .4 * lfo(5, t, .8)), t => -.8 * lfo(3, t, .08));
  // 細く鳴る風の笛（速く回り込む）
  mix(filt(white(4), t => 1750 * 2 ** (.42 * lfo(7, t, .4) + .16 * lfo(17, t)), 11, true), t => .75 * Math.max(0, .35 + .65 * lfo(5, t, .25)), t => .9 * lfo(12, t));
  // 吹き付ける突風（不規則な間をあけて、左右から）
  const gusts = [[.55, .3, -.7, 1], [1.75, .22, .8, .75], [2.45, .4, .2, .9], [3.9, .26, -.5, .65], [5.1, .45, .65, 1], [6.65, .3, -.85, .8]];
  const hiss = filt(white(5), () => 2900, .8, true);
  for (const [at, w, p, v] of gusts) mix(hiss, t => { let d = t - at - H(at * 7 + seed) * .25; d -= Math.round(d / L) * L; return v * 1.5 * Math.exp(-((d / w) ** 2) * 2.2); }, t => p * (1 - (((t - at + L + L / 2) % L) - L / 2) * .8));
  // 嵐の録音（本物の風の厚み）。末尾を頭に重ねて、つなぎ目を無くす
  const rec = src.wind, X = RATE, from = Math.min(rec.length - N - X - 1, 12 * RATE);
  let top = 1e-6; for (let c = 0; c < rec.numberOfChannels; c++) { const d = rec.getChannelData(c); for (let n = from; n < from + N + X; n++) top = Math.max(top, Math.abs(d[n])); }
  for (let c = 0; c < 2; c++) {
    const d = rec.getChannelData(Math.min(c, rec.numberOfChannels - 1));
    for (let n = 0; n < N; n++) { const u = n < X ? n / X : 1, v = n < X ? d[from + n] * Math.sqrt(u) + d[from + N + n] * Math.sqrt(1 - u) : d[from + n]; out[c][n] += v / top * .85 * (.8 + .2 * lfo(3, n / RATE, c * .5)); }
  }
  return finish(buf, PEAK.roar, 2.3);   // 山を丸めて、唸りを厚くする
}

/* ---------- A：始まり〜選べるようになるまで ---------- */
async function partA(src, T, lead, seed) { await giveWay();
  const E = ms => lead + ms / 1000, ctx = offline(E(T.HOLD) + 1), k = kit(ctx, src, seed), { R } = k;
  k.card(0, .82, .32, -.35, .95);   // 札を置く
  // 暗転：遠雷と、空気が沈む低音
  k.cue('boom', E(-60), { from: .3, to: 1.6, speed: .75, hp: 28, lp: 300, env: [[.2, .22], [.9, 0]], rv: .6 });
  k.tone('sine', E(0), [[0, 62], [.4, 41]], [[.12, .16], [.45, 0]], { rv: .4 });
  // 立ち上がる直前：空気が一気に吸い込まれる
  const r = E(T.RISE + 60);
  const wl = src.whoosh.duration / 1.35;
  k.cue('whoosh', r - wl * .9, { speed: 1.35, hp: 140, env: [[wl * .65, .3], [wl * .86, .4], [wl * .9, 0]], rv: .1 });
  k.swish(r - .34, .32, .3, 300, 2600, { q: 1.2, rv: .1, peakAt: .94, n: 11 });
  // ── 突風の爆ぜ
  k.impact(r, .95, { pitch: 1.05, rv: .45 });
  k.noise(r, .22, .95, 6800, 130, { rv: .35, decay: .35, n: 12 });
  k.noise(r + .008, .9, .5, 1100, 60, { rv: .4, decay: .35, n: 13 });
  [-1, 1].forEach((side, i) => {
    k.swish(r, .5 + i * .08, .75, 650, 3600, { pan0: side * .15, pan1: side * .95, q: 1.1, rv: .3, peakAt: .12, n: 14 + i });
    k.swish(r + .03, .75, .45, 1400, 350, { pan0: side * .3, pan1: side * .9, q: 1.6, rv: .3, peakAt: .18, n: 17 + i });
  });
  k.cue('wind', r, { from: 31, to: 34, speed: 1.25, hp: 120, env: [[.03, .55], [.35, .4], [1.5, 0]], pan: [[0, -.3], [1.2, .4]], rv: .2 });
  // 飛び散る小石とちり
  for (let t = .04, n = 0; t < .7; n++, t += .02 + R(n + 21) * .055) k.clack(r + t, (.7 - t * .7) * (.5 + R(n + 22)), (R(n + 23) - .5) * 1.8, 900 + R(n + 24) * 900, .3);
  // ── 回転が速くなる：半回転ごとの風切りが、だんだん速く
  for (let t = .12, n = 0, gap = .3; t < 1.25; n++, t += gap, gap = Math.max(.12, gap * .82)) {
    const d = gap * 1.15, side = n % 2 ? 1 : -1;
    k.swish(r + t, d, .42 + n * .035, 420 + n * 90, 1500 + n * 230, { pan0: -.85 * side, pan1: .85 * side, q: 2.4, rv: .2, n: 30 + n });
  }
  k.cue('rumble', r, { speed: 1.05, lp: 900, hp: 34, env: [[.3, .34], [.9, .42], [1.7, 0]], rv: .25 });
  k.swish(r + .05, 1.15, .22, 180, 880, { q: 3.5, rv: .3, peakAt: .8, n: 45 });
  // ── 吹き付ける突風「ビュオッ」
  [[T.RISE + 760, -.9, .8, .6], [T.RISE + 1290, .9, -.7, .48], [T.RISE + 1800, -.6, .9, .7]].forEach(([ms, p0, p1, v], i) => {
    k.swish(E(ms), .46 + R(i + 51) * .16, v, 700 + R(i + 52) * 300, 2900 + R(i + 53) * 900, { pan0: p0, pan1: p1, q: 1.7, rv: .25, peakAt: .45, n: 55 + i });
    k.swish(E(ms) + .03, .55, v * .55, 1100, 300, { pan0: p0 * .7, pan1: p1 * .7, q: 2.8, rv: .25, peakAt: .35, n: 58 + i });
  });
  // 選べるようになった合図
  k.tone('sine', E(T.HOLD - 420), [[0, 1320], [.2, 1318]], [[.006, .07], [.45, 0]], { pan: -.2, rv: .5 });
  k.tone('sine', E(T.HOLD - 300), [[0, 1976], [.2, 1974]], [[.006, .055], [.45, 0]], { pan: .2, rv: .5 });
  { const r_ = await ctx.startRendering(); await giveWay(); return finish(r_, PEAK.a, 1.35); }
}

/* ---------- B：タップの後（時刻は止まっていた HOLD を 0 とする） ---------- */
async function partB(src, T, roar, seed) { await giveWay();
  const S = ms => (ms - T.HOLD) / 1000, sec = S(T.END) + 1.2, ctx = offline(sec), k = kit(ctx, src, seed), { R } = k;
  const strike = S(T.STRIKE), hit = S(T.IMPACT), calm = S(T.CALM), gy = S(T.GYGO), cast = S(T.CAST);
  // ── 帯電（ごく短い）「ジジッ」
  for (let n = 0; n < 16; n++) { const t = .008 + R(n + 61) * (strike - .045); k.noise(t, .004 + R(n + 62) * .008, .1 + t * 1.3, 13000, 2600, { pan: (R(n + 63) - .5) * 1.2, decay: .5, n: 700 + n }); }
  k.swish(.01, strike - .035, .16, 1800, 7800, { q: 3, rv: .1, peakAt: .9, n: 64 });
  // ── 雷「パリィｨッ」：立ち上がりは一瞬。高い所が裂ける
  k.noise(strike, .11, 2.6, 14000, 1900, { decay: .3, n: 801, rv: .25 });
  k.noise(strike, .04, 2.2, 14000, 600, { decay: .45, n: 802 });
  k.noise(strike + .002, .13, 1.5, 7500, 1100, { decay: .42, n: 803, rv: .3 });
  for (let n = 0, t = .007; n < 14; n++, t += .005 + R(n + 71) * .006) k.noise(strike + t, .012 + R(n + 72) * .016, 2.1 * (1 - n / 19), 13500, 1500 + R(n + 73) * 3000, { pan: (R(n + 74) - .5) * .9, decay: .45, n: 810 + n });
  k.tone('sawtooth', strike, [[0, 7400], [.035, 3300], [.12, 1250]], [[.0012, .62], [.045, .42], [.14, 0]], { rv: .35 });
  k.tone('square', strike + .004, [[0, 3900], [.14, 880]], [[.0012, .3], [.16, 0]], { pan: .15, rv: .35 });
  k.cue('glass', strike, { speed: 1.7, hp: 1700, env: [[.002, 1.0], [.13, .5], [.3, 0]], rv: .3 });
  k.noise(hit, .1, 1.2, 9500, 800, { decay: .28, n: 830, rv: .35 });                         // 札に届いた瞬間のもう一裂き
  // ── 腹に響く雷鳴
  const roll = hit + .045;
  k.impact(roll, 1.35, { pitch: .8, rv: .6 });
  k.tone('sine', roll, [[0, 118], [.45, 46], [1.9, 29]], [[.01, .52], [.3, .4], [1.0, .18], [2.0, 0]], { rv: .55 });
  k.noise(roll, .55, .85, 1300, 40, { decay: .3, n: 831, rv: .6 });
  for (let n = 0, t = .09; n < 11; n++, t += .07 + R(n + 81) * .11) k.noise(hit + t, .16 + R(n + 82) * .2, (.7 - n * .05) * (.55 + R(n + 83) * .8), 260 + R(n + 84) * 520, 34, { pan: (R(n + 85) - .5) * 1.4, decay: .55, n: 840 + n, rv: .55 });   // ゴロゴロと転がる
  k.cue('boom', roll, { speed: .82, hp: 28, env: [[.012, .75], [.7, .38], [2.1, 0]], rv: .5 });
  k.cue('boom', roll, { speed: 2.0, hp: 110, lp: 1900, env: [[.008, .4], [.35, .15], [.85, 0]], rv: .35 });
  // ── 砕けた破片が散って当たる（砕ける瞬間の「バリーン」は、大きさをそろえた後に下で足す）
  for (let t = .07, n = 0; t < 1.05; n++, t += .018 + R(n + 94) * .05 + t * .035) k.clack(hit + t, (.95 - t * .7) * (.45 + R(n + 95) * .9), (R(n + 96) - .5) * 1.7, 1300 + R(n + 97) * 1400, .3);
  [.33, .5, .64].forEach((t, i) => k.card(i + 7, hit + t + R(i + 98) * .05, .2 - i * .045, (R(i + 99) - .5), 1.1 + R(i + 100) * .3));   // 破片が盤に落ちる
  // ── 破片が墓地へ
  for (let n = 0; n < 5; n++) k.swish(gy + n * .05, .5 + R(n + 101) * .15, .11, 1400 + n * 250, 4200 + R(n + 102) * 1500, { pan0: (R(n + 103) - .5) * .5, pan1: (R(n + 104) - .5) * 1.4, q: 3.2, rv: .35, n: 105 + n });
  [.7, .78, .86].forEach((t, i) => { k.card(i + 2, gy + t, .16 - i * .03, 0, 1.25 + i * .12); k.tone('sine', gy + t, [[0, 520 + i * 130], [.14, 470 + i * 130]], [[.004, .05], [.22, 0]], { rv: .5 }); });
  // ── 竜巻がほどけて消える：風が高く細くなって吸い込まれる
  k.swish(calm, 1.3, .42, 2700, 240, { pan0: -.7, pan1: .1, q: 1.3, rv: .3, peakAt: .35, n: 111 });
  k.swish(calm + .12, 1.15, .24, 420, 3400, { pan0: .8, pan1: 0, q: 4, rv: .35, peakAt: .8, n: 112 });
  k.cue('suck', calm + .1, { to: 1.3, speed: 1.15, hp: 150, env: [[.5, .24], [1.0, .12], [1.2, 0]], rv: .25 });
  const wl = src.whoosh.duration / 1.1, end = calm + 1.35;
  k.cue('whoosh', end - wl * .9, { speed: 1.1, hp: 200, env: [[wl * .6, .2], [wl * .82, .26], [wl * .9, 0]], rv: .35 });
  k.tone('sine', end, [[0, 150], [.18, 58]], [[.008, .13], [.26, 0]], { rv: .5 });          // 最後の「フッ」
  // ── サイクロンの札が墓地へ
  k.swish(cast + .05, .75, .09, 800, 2600, { pan0: -.35, pan1: .55, q: 1.1, rv: .3, peakAt: .5, n: 121 });
  k.card(3, S(T.CAST + 900), .24, .55, .95); k.card(5, S(T.CAST + 1030), .09, .55, 1.25);
  const done = finish(await ctx.startRendering(), PEAK.b, 2.5);
  // ── 竜巻の唸りを下に重ねる（待っていた時と同じ大きさから。雷の直前に一瞬引いて、消える時は高くほどける）
  const env = [[0, 1], [strike - .09, .62], [strike - .012, .12], [hit + .1, .16], [hit + .6, .55], [calm, .85], [calm + .7, .5], [calm + 1.35, 0]];
  const at = t => { let i = 0; while (i < env.length - 1 && t > env[i + 1][0]) i++; if (i >= env.length - 1) return env[env.length - 1][1]; const [a, x] = env[i], [b, y] = env[i + 1]; return x + (y - x) * clamp((t - a) / (b - a)); };
  for (let c = 0; c < 2; c++) {
    const d = done.getChannelData(c), w = roar.getChannelData(c); let pos = RATE * 2.2, low = 0;
    for (let n = 0; n < d.length; n++) {
      const t = n / RATE; if (t > calm + 1.35) break;
      const u = clamp((t - calm) / 1.35), i = Math.floor(pos), f = pos - i, v = w[i % w.length] * (1 - f) + w[(i + 1) % w.length] * f;
      pos += 1 + .55 * u * u;                                  // 消える時は回転が速くなって高く
      low += (v - low) * .5 * u * u * u + (v - low) * .002;    // 低い所から先に抜ける
      d[n] += (v - low * u) * at(t);
    }
  }
  await addBreak(done, hit + .012);
  return done;
}

/* ---------- 札が砕ける「バリーン」 ----------
   全カード共通の部品の音を足す。音量は BREAK 倍（1 が他のカードと同じ）。0.8 は、耳の感じ方で雷の裂けがはっきり一番大きいままで、重ねた所が潰れすぎない大きさ。共通の addTo は割れる前後の下の音を下げるので、
   雷と風を変えないために使わない。重なって大きくなりすぎる所だけ、山をやわらかく抑える（0.96 を超えない） */
const BREAK = .8;
async function addBreak(dest, at) {
  const brk = (await breakSound(RATE)).buffer, start = Math.round(at * RATE);
  const soft = u => { const a = Math.abs(u); return a < .7 ? u : Math.sign(u) * (.7 + .255 * Math.tanh((a - .7) / .255)); };
  for (let c = 0; c < 2; c++) {
    const d = dest.getChannelData(c), b = brk.getChannelData(c);
    for (let i = 0; i < b.length && start + i < d.length; i++) if (b[i]) d[start + i] = soft(d[start + i] + b[i] * BREAK);
  }
}

/* ---------- タップの反応音 ---------- */
async function makeUi(src, seed) { await giveWay();
  const ctx = offline(.7), k = kit(ctx, src, seed);
  k.card(2, 0, .3, 0, 1.25);
  k.noise(0, .02, .5, 12000, 3000, { n: 901, decay: .4 });
  k.tone('sine', .004, [[0, 880], [.09, 1760]], [[.004, .22], [.16, 0]], { rv: .35 });
  k.tone('triangle', .05, [[0, 2637], [.12, 2620]], [[.004, .07], [.3, 0]], { rv: .45 });
  return { pick: finish(await ctx.startRendering(), PEAK.ui) };
}

async function build(T, lead, seed) {
  await irWarm();   // 残響の波形を先に、片耳ずつ作っておく
  const ctx = offline(1), src = {};
  await Promise.all(Object.entries(FILES).map(async ([key, f]) => {
    const res = await fetch(new URL('sfx/' + f, import.meta.url)); if (!res.ok) throw new Error('音が読めません ' + f);
    src[key] = await ctx.decodeAudioData(await res.arrayBuffer());
  }));
  await giveWay(); const roar = makeRoar(ctx, src, seed);
  const [a, ui] = await Promise.all([partA(src, T, lead, seed), makeUi(src, seed)]);
  const mixed = { a, ui, roar, b: null };
  mixed.rest = partB(src, T, roar, seed).then(b => (mixed.b = b)).catch(e => console.warn('雷の効果音：', e.message));   // 選ぶ所までに出来ていればよい
  return mixed;
}

let audio = null;
const unlockAudio = () => { try { audio ||= (globalThis.__fxAudioCtx ||= new (window.AudioContext || window.webkitAudioContext)()); if (audio.state === 'suspended') audio.resume(); } catch { /* 音が使えない端末 */ } };

/** T＝部品の時刻表(ms)、lead＝前に付く発動モーションの長さ(ms)。
    play()＝最初から（または もう一度）、frame(演出の最初からのms, 壊す札を決めたか) を毎コマ、ui(種類) は操作のたび */
export function cycloneSound(T, lead) {
  const enabled = () => { try { return localStorage.getItem('gx-duel-sound') !== 'off'; } catch { return true; } };
  const seed = Math.floor(Math.random() * 900) + 1; // 開くたびに細かい散り方が変わる
  let mixed = null, failed = null;
  const ready = build(T, lead / 1000, seed).then(m => (mixed = m)).catch(e => { failed = e; console.warn('効果音：', e.message); return null; });
  const hold = lead + T.HOLD, spin = lead + T.RISE;
  let a = null, roar = null, b = null, armed = false, last = null;   // last＝前のコマの時刻（早送りに気づくため）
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
  const silence = () => { if (audio) { drop(a); drop(roar); drop(b); } a = roar = b = null; };
  const stop = () => { armed = false; silence(); };
  const play = () => { silence(); armed = true; last = null; };
  const frame = (el, chosen) => {
    const wall = performance.now(), skipped = last && el - last.el > 500 + (wall - last.wall); last = { el, wall };
    if (skipped) { if (a && audio) drop(a, .12); a = null; }          // ダブルタップで選ぶ所まで進んだ：それまでの場面の音は切る
    if (!armed || !mixed || !audio || audio.state !== 'running' || !enabled()) return;
    const lat = Math.min(.2, audio.outputLatency || audio.baseLatency || 0), now = audio.currentTime;   // 音の出遅れぶんは前倒し
    if (!chosen) {
      if (b) { drop(b, .2); b = null; }
      if (el < hold - 60) {                                    // 選ぶ所の前
        const want = el / 1000 + lat;
        if (a && Math.abs(now - a.started - want) > .3) { drop(a); a = null; }   // 飛ばした時は合わせ直す
        if (!a && want < mixed.a.duration) a = source(mixed.a, { offset: Math.max(0, want), rise: .02 });
      }
      // 唸りは映像の時刻と同じ位置から鳴らす（左右の振れが映像の揺れと合う）
      if (!roar && el >= spin) roar = source(mixed.roar, { loop: true, offset: Math.max(0, (el - lead) / 1000 + lat) % mixed.roar.duration, rise: el < spin + 400 ? .7 : .35 });
    } else if (!b && mixed.b) {
      drop(a, .15); a = null; drop(roar, .08); roar = null;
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
  /** 確かめ用：実際の鳴らし方どおりに全部を並べて1本にして、一番大きい所と場面ごとの大きさを返す。wait＝選ぶまで待つ秒数 */
  const measure = async (wait = 3) => {
    await ready; if (!mixed) return { failed: failed?.message };
    await mixed.rest;
    const H0 = hold / 1000, L0 = lead / 1000, chosenAt = H0 + wait, sec = chosenAt + mixed.b.duration + .2, ctx = offline(sec);
    const put = (buffer, when, { level = [[0, 1]], loop = false, until, offset = 0 } = {}) => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buffer; s.loop = loop; g.gain.setValueAtTime(level[0][1], 0); for (const [t, v] of level) g.gain.linearRampToValueAtTime(v, t); s.connect(g).connect(ctx.destination); s.start(when, offset); if (until) s.stop(until); };
    const p0 = spin / 1000;
    put(mixed.a, 0, { level: [[0, 1], [chosenAt, 1], [chosenAt + .15, 0]] });
    put(mixed.roar, p0, { loop: true, offset: T.RISE / 1000, level: [[0, 0], [p0, 0], [p0 + .7, 1], [chosenAt, 1], [chosenAt + .08, 0]], until: chosenAt + .1 });
    put(mixed.ui.pick, chosenAt); put(mixed.b, chosenAt);
    const r = await ctx.startRendering(), ch = [r.getChannelData(0), r.getChannelData(1)];
    let peak = 0, peakAt = 0, over = 0; for (const d of ch) for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > peak) { peak = v; peakAt = i / RATE; } if (v > .96) over++; }
    const rms = (from, len = .5) => { let s = 0, q = 0; for (const d of ch) for (let i = from * RATE | 0; i < (from + len) * RATE && i < d.length; i++) { s += d[i] * d[i]; q++; } return Math.round(Math.sqrt(s / Math.max(1, q)) * 1000) / 10; };
    const B0 = ms => chosenAt + (ms - T.HOLD) / 1000;
    const scenes = { 置く: rms(.8), 吸い込み: rms(L0, .2), 突風の爆ぜ: rms(L0 + (T.RISE + 60) / 1000), 回転: rms(L0 + 1.1), 待ち前半: rms(H0 + .2), 待ち後半: rms(H0 + wait - .6), 帯電: rms(chosenAt, .18), 裂け: rms(B0(T.STRIKE), .05), 雷: rms(B0(T.STRIKE)), 雷鳴の余り: rms(B0(T.IMPACT + 600)), 収束: rms(B0(T.CALM + 300)), 墓地へ: rms(B0(T.GYGO + 600)), 消えた後: rms(B0(T.CALM + 1550), .25), 札が墓地へ: rms(B0(T.CAST + 800)) };
    // 短い区切り（0.1秒）で一番大きい所
    let loud = 0, loudAt = 0; for (let t = 0; t + .1 < sec; t += .05) { const v = rms(t, .1); if (v > loud) { loud = v; loudAt = t; } }
    // 雷の立ち上がり：映像の時刻から、一番大きい所の半分に届くまで
    const from = B0(T.STRIKE) - .005; let attack = null; for (let i = from * RATE | 0; i < ch[0].length; i++) if (Math.abs(ch[0][i]) > peak * .5 || Math.abs(ch[1][i]) > peak * .5) { attack = +((i / RATE - B0(T.STRIKE)) * 1000).toFixed(1); break; }
    const top = x => { let m = 0; for (let c = 0; c < x.numberOfChannels; c++) for (const v of x.getChannelData(c)) m = Math.max(m, Math.abs(v)); return +m.toFixed(3); };
    // 繰り返しのつなぎ目：端どうしの段差と、ふだんの1サンプルの変化の最大を比べる
    const pd = mixed.roar.getChannelData(0); let step = 0; for (let i = 1; i < pd.length; i++) step = Math.max(step, Math.abs(pd[i] - pd[i - 1]));
    return { peak: +peak.toFixed(3), peakAt: +peakAt.toFixed(2), strikeAt: +B0(T.STRIKE).toFixed(2), loud, loudAt: +loudAt.toFixed(2), attackMs: attack, over, scenes, parts: { a: top(mixed.a), roar: top(mixed.roar), b: top(mixed.b), ui: top(mixed.ui.pick) }, seam: +Math.abs(pd[0] - pd[pd.length - 1]).toFixed(4), step: +step.toFixed(4) };
  };
  return { play, stop, unlock: unlockAudio, frame, ui, ready, measure, buffers: () => mixed, state: () => ({ enabled: enabled(), armed, a: !!a, roar: !!roar, b: !!b, audio: audio?.state ?? null, failed: failed?.message ?? null }) };
}
