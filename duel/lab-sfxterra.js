// テラ・フォーミングの効果音（lab-45.html?card=terra 用・試作版）。素材は、すでに取り込んである CC0 の録音（出どころは sfx/SOURCES.md）と、計算で作る音だけ。
// 主役は曲（lab-bgmterra.js）。効果音は要る所だけ：札を置く／蘇りの広がり／オーロラ／山札が光る／扇／選ぶ手応え／札がほどける／粒が散る・集まる／札が結んで手札へ。
// 和音は鳴らさない（曲とぶつからないように）。水晶の高さは曲と同じニ調（D・F#・A・C#・E・G#）、残響も曲と同じもの（kit）。
// 映像との合わせ方は frame() が1か所で行う（足りない音を今の時刻の位置から鳴らす。端末の音の出遅れぶんは前倒し）
const RATE = 32000, TAU = Math.PI * 2;   // 響き中心で高い成分が少ないので、作る時間を短くするため 32kHz
const FILES = { boom: '856174__brktkrgll__sub-rumble.mp3', rumble: '431390__epicdude959__short-increasing-rumble.mp3', wind: '735350__vrymaa__wind-storm.mp3', suck: '453850__kyles__wind-suck.mp3', whoosh: '446010__slavicmagic__backwards-whoosh.mp3', cards: '767310__hano-van-dalen__cards-dropping.mp3', drop: '533146__mattfinarelli__drop-water.mp3', sparkle: '877981__qvantor__whoosh-magic-sparkle.wav' };
const PEAK = { a: .28, b: .28, pad: .03, ui: .12 };   // 重なっても 0.96 を超えない配分
export { RATE, TAU, kit, finish, offline, choir, deep, clamp };
const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
/** 重い音の計算の合間に、画面へ道を譲る（残り表7・8・演出係 12-24「リビングデッドでいつもフリーズ」）。順番待ちの列に並べて、次の重い計算との間に必ず1コマ描かせる（今までは2つの計算が続けて走って200msを超えて止まっていた）。音は同じ */
let giveTail = Promise.resolve();
const frameYield = () => new Promise(ok => { let d = false; const go = () => { if (!d) { d = true; ok(); } }; requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 120); });
const giveWay = () => (giveTail = giveTail.then(frameYield));

/** 録音の中の「札が当たる瞬間」を大きい順に拾う（秒） */
function onsets(buf, want = 10) {
  const d = buf.getChannelData(0), w = Math.round(buf.sampleRate * .01), list = [];
  for (let i = 0; i + w < d.length; i += w) { let p = 0; for (let j = i; j < i + w; j++) p = Math.max(p, Math.abs(d[j])); list.push({ t: i / buf.sampleRate, p }); }
  const picked = [];
  for (const x of [...list].sort((a, b) => b.p - a.p)) { if (picked.every(y => Math.abs(y.t - x.t) > .3)) picked.push(x); if (picked.length >= want) break; }
  return picked.map(x => Math.max(0, x.t - .012));
}

/** 残響の波形は毎回同じ数列。1回だけ計算して、あとは写す。計算も片耳ずつ画面に道を譲りながら先に済ませておく（irWarm・音は同じ） */
const IR = { kit: { secs: 3.8, fill: (d, ch) => { let s = 733 + ch * 41, lp = 0; for (let i = 0; i < d.length; i++) { s = (s * 48271) % 2147483647; const n = s / 1073741824 - 1, k = .6 * Math.exp(-i / (RATE * 1.1)) + .12; lp += (n - lp) * k; d[i] = lp * Math.exp(-i / (RATE * 1.35)) * (i < 1500 ? i / 1500 : 1) * .62; } } } };
const irCache = {};
const irBuild = (key, ch) => { const c = irCache[key] ||= []; if (!c[ch]) { const d = new Float32Array(Math.ceil(IR[key].secs * RATE)); IR[key].fill(d, ch); c[ch] = d; } return c[ch]; };
const impulse = (ctx, key) => { const b = ctx.createBuffer(2, Math.ceil(IR[key].secs * RATE), RATE); b.copyToChannel(irBuild(key, 0), 0); b.copyToChannel(irBuild(key, 1), 1); return b; };
const irWarm = async () => { for (const key of Object.keys(IR)) for (const ch of [0, 1]) { await giveWay(); irBuild(key, ch); } };

function kit(ctx, src, seed) {
  const R = n => H(n + seed);
  const bus = ctx.createBiquadFilter(); bus.type = 'lowpass'; bus.frequency.value = 14000; bus.Q.value = .5; bus.connect(ctx.destination);
  // 残響（計算で作ったインパルス：低い音が長く残り、高い音は早く消える。広い空間の遠鳴り）
  const verb = ctx.createConvolver(), vbuf = impulse(ctx, 'kit');
  verb.buffer = vbuf; const wet = ctx.createGain(); wet.gain.value = .55; verb.connect(wet).connect(bus);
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


/* ---------- 神秘的な音の部品 ---------- */
/** ゆらめく和音：少しずらした2本ずつを重ね、音ごとに違う速さで膨らんだり沈んだりする（打撃は無く、ふくらんで満ちる） */
function choir(k, at, notes, vol, { attack = .4, hold = .6, release = 1.8, from = 500, open = 2800, close = 900, rv = .85, wave = .45, spread = .8 } = {}) {
  const { ctx, R } = k, end = at + attack + hold + release, f = ctx.createBiquadFilter(), g = ctx.createGain();
  at = Math.max(0, at);
  f.type = 'lowpass'; f.Q.value = .4; f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(open, at + attack + hold * .5); f.frequency.exponentialRampToValueAtTime(close, end);
  g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol * .45, at + attack * .6); g.gain.linearRampToValueAtTime(vol, at + attack); g.gain.linearRampToValueAtTime(vol * .8, at + attack + hold); g.gain.linearRampToValueAtTime(vol * .28, at + attack + hold + release * .5); g.gain.linearRampToValueAtTime(0, end);
  notes.forEach((hz, i) => {
    const amp = ctx.createGain(), p = k.panner((i % 2 ? 1 : -1) * spread * (.25 + .75 * i / Math.max(1, notes.length - 1))), lfo = ctx.createOscillator(), depth = ctx.createGain();
    const v = hz < 120 ? 1 : Math.min(1, 330 / hz) ** .45;   // 高い音ほど控えめ（耳に刺さらないように）
    amp.gain.value = v * (1 - wave / 2); lfo.frequency.value = .55 + R(i * 7 + at * 3) * 1.3; depth.gain.value = v * wave / 2; lfo.connect(depth).connect(amp.gain); lfo.start(at); lfo.stop(end);
    [-1, 1].forEach(side => { const o = ctx.createOscillator(); o.type = hz < 250 && side > 0 ? 'triangle' : 'sine'; o.frequency.value = hz; o.detune.value = side * (4 + R(i + 5) * 5); o.connect(amp); o.start(at); o.stop(end + .02); });
    amp.connect(p).connect(f);
  });
  f.connect(g); k.toBus(g, rv);
}
/** 水晶の光：角の無い立ち上がりと、ゆっくりした余韻（鐘のような「キーン」にしない） */
function crystal(k, at, f, v, { pan = 0, len = 1.5, attack = .05, rv = 1 } = {}) {
  k.tone('sine', at, [[0, f]], [[attack, v], [attack + len * .3, v * .42], [len, 0]], { pan, rv });
  k.tone('sine', at, [[0, f * 1.004]], [[attack * 1.6, v * .55], [len * .8, 0]], { pan: pan * .5, rv });
  k.tone('sine', at, [[0, f * 2.005]], [[attack, v * .13], [len * .4, 0]], { pan: -pan * .6, rv });
}
const SCALE = [587.3, 740, 880, 987.8, 1108.7, 1318.5, 1480, 1661];
/** 光の粒が流れる：やわらかい小さな音をたくさん、左右に散らす。width/lift/gap は 0〜1 の進み具合を受ける */
function stardust(k, at, len, vol, { n = 1, gap = () => .035, width = () => .8, lift = () => .5, side = 0 } = {}) {
  const { R, ctx } = k, buf = ctx.createBuffer(2, Math.ceil((len + .6) * RATE), RATE), L = buf.getChannelData(0), Rr = buf.getChannelData(1);
  // 粒が多いので、部品を1つずつ作らず、波を直接書き込む（作る時間を短く）
  for (let t = 0, i = 0; t < len; i++, t += gap(t / len) * (.5 + R(i + n * 17) * 1.1)) {
    const u = t / len, idx = Math.min(SCALE.length - 1, Math.floor(lift(u) * 5 + R(i + n * 31) * 3)), f = SCALE[idx], v = vol * (.4 + R(i + n * 43) * .8) * Math.sin(Math.PI * Math.min(.97, u * .85 + .08)) * Math.min(1, 900 / f);
    const dur = .2 + R(i + n * 61) * .15, pan = clamp(side + (R(i + n * 71) - .5) * 2 * width(u), -1, 1), l = Math.cos((pan + 1) * Math.PI / 4) * v, r = Math.sin((pan + 1) * Math.PI / 4) * v, from = Math.round(t * RATE);
    for (let m = 0; m < dur * RATE; m++) { const x = m / RATE, env = x < .014 ? x / .014 : x < .07 ? 1 - .65 * (x - .014) / .056 : .35 * (dur - x) / (dur - .07), w = Math.sin(TAU * f * x) * env; L[from + m] += w * l; Rr[from + m] += w * r; }
  }
  const s = ctx.createBufferSource(); s.buffer = buf; k.toBus(s, .9); s.start(Math.max(0, at));
}
/** 息のような空気 */
const breath = (k, at, len, vol, f0, f1, { pan0 = 0, pan1 = pan0, peakAt = .55, n = 1, q = .8 } = {}) => k.swish(at, len, vol, f0, f1, { pan0, pan1, q, rv: .7, peakAt, n });
/** 低い持続のうねり（重さはここで少しだけ） */
const deep = (k, at, f, vol, attack, hold, release) => [[f, 1, -.2], [f * 1.012, .7, .2], [f * 2, .22, 0]].forEach(([hz, v, pan]) => k.tone('sine', at, [[0, hz]], [[attack, vol * v], [attack + hold, vol * v * .8], [attack + hold + release, 0]], { pan, rv: .5 }));
/** 水のきらめき：しずく型の短い音 */
const bubble = (k, at, f, v, pan) => k.tone('sine', at, [[0, f], [.07, f * 1.55]], [[.008, v], [.11, 0]], { pan, rv: .85 });
/** 取り込み済みの「きらめき」の録音を、こもらせて遠くに流す */
const glint = (k, at, vol, { speed = 1, pan = [[0, 0]], len = 2.2 } = {}) => k.cue('sparkle', at, { speed, hp: 350, lp: 6500, env: [[.25, vol], [len * .55, vol * .6], [len, 0]], pan, rv: .7 });
/** 逆回しの吸い込みを at で終わるように */
const swellTo = (k, src, at, vol, speed = 1) => { const wl = src.whoosh.duration / speed; k.cue('whoosh', at - wl * .9, { speed, hp: 220, lp: 5000, env: [[wl * .6, vol * .7], [wl * .85, vol], [wl * .93, 0]], rv: .8 }); };

/* ---------- A：始まり〜選べるようになるまで（和音と低いうねりは曲 lab-bgmterra.js に任せ、ここは要る所だけ） ---------- */
async function partA(src, T, lead, seed) { await giveWay();
  const E = ms => lead + ms / 1000, ctx = offline(E(T.HOLD) + 1.6), k = kit(ctx, src, seed);
  k.card(0, .82, .4, -.35, .92);                                                                    // 札を置く
  // ── 蘇りの広がり：しずくが落ちて、光の粒と息が外へ広がる
  const seedAt = E(T.SEED), burst = E(T.BURST) + .12;
  k.cue('drop', seedAt, { speed: .85, hp: 200, lp: 5200, env: [[.004, .3], [.35, .12], [.7, 0]], rv: 1 });
  swellTo(k, src, burst + .1, .18, 1);
  stardust(k, burst, 1.6, .05, { n: 3, gap: u => .022 + u * .07, lift: u => .8 - u * .5 });
  glint(k, burst - .1, .3, { speed: .85, pan: [[0, -.6], [2, -.2]], len: 2.2 });
  [-1, 1].forEach((side, i) => breath(k, burst - .12, 1.5 + i * .2, .45, 900, 2600, { pan0: side * .15, pan1: side * .95, peakAt: .22, n: 51 + i }));
  // ── オーロラ：細い空気が左右にゆれる
  breath(k, E(T.SPREAD), 2.2, .3, 1700, 2700, { pan0: -.9, pan1: .8, q: 5, n: 57 });
  breath(k, E(T.SPREAD) + .4, 2.0, .22, 2400, 1400, { pan0: .85, pan1: -.6, q: 6, n: 58 });
  // ── 山札の側面が青く光る：右で水晶がともる
  [740, 1108.7].forEach((f, i) => crystal(k, E(T.DECK) + i * .13, f, .1 - i * .035, { pan: .65, len: 1.6, attack: .14 }));
  // ── 札が扇に開く
  for (let i = 0; i < 4; i++) { const at = E(T.FAN) + i * .13; breath(k, at - .1, .3, .18, 900, 2000, { pan0: .55, pan1: -.5 + i * .33, n: 63 + i }); k.card(i + 1, at + .09, .3, -.5 + i * .33, 1.05); }
  { const r_ = await ctx.startRendering(); await giveWay(); return finish(r_, PEAK.a, 1.8); }
}

/* ---------- pad：選んでいる間（曲がオフでも無音にならない、ごく小さな空気だけ。つなぎ目の無い8秒） ---------- */
function makePad(ac, seed) {
  const L = 8, N = L * RATE, buf = ac.createBuffer(2, N, RATE);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c), air = new Float32Array(N); let s = 911 + c * 389 + seed, a = 0, b = 0;
    for (let n = 0; n < N; n++) { s = (s * 48271) % 2147483647; air[n] = s / 1073741824 - 1; }
    for (let pass = 0; pass < 2; pass++) for (let n = 0; n < N; n++) { a += (air[n] - a) * .22; b += (a - b) * .06; if (pass) d[n] = (a - b) * (.55 + .45 * Math.sin(TAU * (2 * n / N + c * .5))); }
  }
  return finish(buf, PEAK.pad, 1.0);
}

/* ---------- B：選んだ後（時刻は止まっていた HOLD を 0 とする） ---------- */
async function partB(src, T, seed) { await giveWay();
  const S = ms => (ms - T.HOLD) / 1000, ctx = offline(S(T.END) + 1.8), k = kit(ctx, src, seed);
  const full = S(T.FULL), brk = S(T.BREAK), gather = S(T.GATHER), shape = S(T.SHAPE), leave = S(T.LEAVE), arrive = S(T.ARRIVE);
  // ── 札がその場で光にほどける
  breath(k, .05, .55, .3, 2300, 900, { peakAt: .3, n: 71 });
  stardust(k, .08, .35, .04, { n: 4, gap: () => .025, lift: u => .3 + u * .6, width: u => u * .6 });
  glint(k, full - .08, .18, { speed: .95, len: 1.4 });                                              // 地球が満ちる（ふくらみは曲）
  // ── 粒が散る
  stardust(k, brk, .95, .07, { n: 7, gap: u => .011 + u * .05, lift: u => .75 - u * .45, width: u => .3 + u * .7 });
  glint(k, brk - .08, .24, { speed: 1.2, pan: [[0, -.2], [1.2, -.8]], len: 1.2 });
  [-1, 1].forEach((side, i) => breath(k, brk - .03, .85 + i * .1, .45, 1200, 3000, { pan0: side * .1, pan1: side, peakAt: .2, n: 82 + i }));
  // ── 集まる
  const g = shape - gather;
  stardust(k, gather, g, .06, { n: 8, gap: u => .045 - u * .033, lift: u => u * .9, width: u => 1 - u * .95 });
  swellTo(k, src, shape + .04, .22, 1.3);
  // ── 札が結ぶ → 手札へ
  crystal(k, shape, 587.3, .16, { len: 1.5, attack: .02 }); crystal(k, shape + .05, 880, .08, { pan: .25, len: 1.3 }); k.card(2, shape, .28, 0, .85);
  breath(k, leave - .03, arrive - leave + .15, .3, 700, 1900, { pan0: 0, pan1: -.15, n: 95 });
  stardust(k, leave, arrive - leave, .035, { n: 9, gap: () => .045, lift: u => .7 - u * .5, width: () => .25 });
  k.card(4, arrive, .45, -.08, 1.0);
  // ── テラ・フォーミングの札が墓地へ（控えめに）
  k.card(3, S(T.CAST + 900), .26, .55, .95);
  { const r_ = await ctx.startRendering(); await giveWay(); return finish(r_, PEAK.b, 1.8); }
}

/* ---------- 選んだ瞬間の反応音 ---------- */
async function makeUi(src, seed) { await giveWay();
  const ctx = offline(1.2), k = kit(ctx, src, seed);
  k.card(2, 0, .16, 0, 1.15);
  crystal(k, .002, 587.3, .2, { len: 1.0, attack: .012 }); crystal(k, .05, 880, .11, { len: .9, attack: .02 });
  return { pick: finish(await ctx.startRendering(), PEAK.ui) };
}

async function build(T, lead, seed) {
  await irWarm();   // 残響の波形を先に、片耳ずつ作っておく
  const ctx = offline(1), src = {};
  await Promise.all(Object.entries(FILES).map(async ([key, f]) => {
    const res = await fetch(new URL('sfx/' + f, import.meta.url)); if (!res.ok) throw new Error('音が読めません ' + f);
    src[key] = await ctx.decodeAudioData(await res.arrayBuffer());
  }));
  await giveWay(); const pad = makePad(ctx, seed);
  const [a, ui] = await Promise.all([partA(src, T, lead, seed), makeUi(src, seed)]);
  const mixed = { a, ui, pad, b: null };
  mixed.rest = partB(src, T, seed).then(b => (mixed.b = b)).catch(e => console.warn('効果音（後半）：', e.message));
  return mixed;
}

let audio = null;
const unlockAudio = () => { try { audio ||= (globalThis.__fxAudioCtx ||= new (window.AudioContext || window.webkitAudioContext)()); if (audio.state === 'suspended') audio.resume(); } catch { /* 音が使えない端末 */ } };

/** T＝部品の時刻表(ms)、lead＝前に付く発動モーションの長さ(ms)。
    play()＝最初から、frame(演出の最初からのms, 札を選んだか) を毎コマ、ui(種類) は操作のたび */
export function terraSound(T, lead) {
  const enabled = () => { try { return localStorage.getItem('gx-duel-sound') !== 'off'; } catch { return true; } };
  const seed = Math.floor(Math.random() * 900) + 1;
  let mixed = null, failed = null;
  const ready = build(T, lead / 1000, seed).then(m => (mixed = m)).catch(e => { failed = e; console.warn('効果音：', e.message); return null; });
  const hold = lead + T.HOLD, wait = lead + T.FAN;
  let a = null, pad = null, b = null, armed = false, last = null;
  let boost = () => 1;
  const source = (buffer, { when = 0, offset = 0, level = boost(), rise = 0, loop = false, rate = 1 } = {}) => {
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
  return { play, stop, unlock: unlockAudio, frame, ui, ready, measure, setBoost: f => { boost = f; }, lead, buffers: () => mixed, state: () => ({ enabled: enabled(), armed, a: !!a, pad: !!pad, b: !!b, audio: audio?.state ?? null, failed: failed?.message ?? null }) };
}
