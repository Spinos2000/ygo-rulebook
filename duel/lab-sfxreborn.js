// 死者蘇生の効果音（lab-45.html?card=reborn 用・試作版）。素材は、すでに許可を得て取り込んである CC0 の録音（出どころは sfx/SOURCES.md）と、計算で作る音だけ。
// 途中で「蘇らせる札を選ぶ」ので1本にはせず、3つに分けて作る：
//   A（始まり〜扇が開く）：札を置く → 光の粒が昇る → アンクが現れる鐘と金属の鳴り → 四方へ光が広がる → 両方の墓地の低い響き → 扇が開くカードの擦れ
//   pad（浮いている間と、選んでいる間）：揺らぐ聖なる持続音。つなぎ目の無い8秒の繰り返し1本だけなので、何秒待っても切れず、重ならない
//   B（選んだ後）：地面が裂ける → 土と石を押し上げて生える → クルッと回る風切り → 叩きつけの一撃（全体で一番大きい）→ 余韻 → 札が墓地へ
//   ほかに操作の小さな反応音（選ぶ・戻す・守備表示・攻撃表示・マスを決める）
// 映像との合わせ方は frame() が1か所で行う（毎コマ呼ばれ、足りない音を今の時刻の位置から鳴らす。端末の音の出遅れぶんは前倒し）
const RATE = 44100;
const FILES = { boom: '856174__brktkrgll__sub-rumble.mp3', rumble: '431390__epicdude959__short-increasing-rumble.mp3', wind: '735350__vrymaa__wind-storm.mp3', whoosh: '446010__slavicmagic__backwards-whoosh.mp3', cards: '767310__hano-van-dalen__cards-dropping.mp3', spark: '877981__qvantor__whoosh-magic-sparkle.wav', flap: '389633__stubb__wing-flap-2.mp3' };
const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
/** 重い音の計算の合間に、画面へ道を譲る（残り表7・8・演出係 12-24「リビングデッドでいつもフリーズ」）。順番待ちの列に並べて、次の重い計算との間に必ず1コマ描かせる（今までは2つの計算が続けて走って200msを超えて止まっていた）。音は同じ */
let giveTail = Promise.resolve();
const frameYield = () => new Promise(ok => { let d = false; const go = () => { if (!d) { d = true; ok(); } }; requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 120); });
const giveWay = () => (giveTail = giveTail.then(frameYield));
const PEAK = { a: .66, b: .94, pad: .17, ui: .15 };   // 重なっても 0.96 を超えない配分（一番大きいのは B の叩きつけ）

/** 人の声（「あー」）らしい倍音の強さ。f0＝基の高さ */
const vowel = (f0, n = 18) => Array.from({ length: n }, (_, i) => {
  const f = f0 * (i + 1);
  if (f > 5200) return 0;
  const form = [[760, 120, 1], [1180, 140, .62], [2850, 240, .22], [3500, 300, .1]].reduce((s, [F, B, a]) => s + a / (1 + ((f - F) / B) ** 2), .05);
  return form / (i + 1) ** .55;
});

/** 録音の中の「札が当たる瞬間」を大きい順に拾う（秒） */
function onsets(buf, want = 10) {
  const d = buf.getChannelData(0), w = Math.round(buf.sampleRate * .01), list = [];
  for (let i = 0; i + w < d.length; i += w) { let p = 0; for (let j = i; j < i + w; j++) p = Math.max(p, Math.abs(d[j])); list.push({ t: i / buf.sampleRate, p }); }
  const picked = [];
  for (const x of [...list].sort((a, b) => b.p - a.p)) { if (picked.every(y => Math.abs(y.t - x.t) > .3)) picked.push(x); if (picked.length >= want) break; }
  return picked.map(x => Math.max(0, x.t - .012));
}

/** 残響の波形は毎回同じ数列。1回だけ計算して、あとは写す（kit は1回の発動で7回作られ、計算のたびに100ms近く止まっていた）。計算も片耳ずつ画面に道を譲りながら先に済ませておく（irWarm）。音は同じ */
const IR = { kit: { secs: 2.4, fill: (d, ch) => { let s = 911 + ch * 37, lp = 0; for (let i = 0; i < d.length; i++) { s = (s * 48271) % 2147483647; const n = s / 1073741824 - 1, k = .65 * Math.exp(-i / (RATE * .8)) + .08; lp += (n - lp) * k; d[i] = lp * Math.exp(-i / (RATE * .7)) * (i < 700 ? i / 700 : 1); } } } };
const waveCache = new WeakMap();
const irCache = {};
const irBuild = (key, ch) => { const c = irCache[key] ||= []; if (!c[ch]) { const d = new Float32Array(Math.ceil(IR[key].secs * RATE)); IR[key].fill(d, ch); c[ch] = d; } return c[ch]; };
const impulse = (ctx, key) => { const b = ctx.createBuffer(2, Math.ceil(IR[key].secs * RATE), RATE); b.copyToChannel(irBuild(key, 0), 0); b.copyToChannel(irBuild(key, 1), 1); return b; };
const irWarm = async () => { for (const key of Object.keys(IR)) for (const ch of [0, 1]) { await giveWay(); irBuild(key, ch); } };

function kit(ctx, src, seed) {
  const R = n => H(n + seed);
  const bus = ctx.createBiquadFilter(); bus.type = 'lowpass'; bus.frequency.value = 11000; bus.connect(ctx.destination); // 耳に痛い高音を削る
  // 残響（計算で作ったインパルス：低い音が長く残り、高い音は早く消える）
  const verb = ctx.createConvolver(), vbuf = impulse(ctx, 'kit');
  verb.buffer = vbuf; const wet = ctx.createGain(); wet.gain.value = .55; verb.connect(wet).connect(bus);
  const toBus = (node, rv = 0) => { node.connect(bus); if (rv > 0) { const r = ctx.createGain(); r.gain.value = rv; node.connect(r).connect(verb); } };
  const panner = v => { const p = ctx.createStereoPanner(); p.pan.value = clamp(v, -1, 1); return p; };

  /** 録音を1回鳴らす。env＝[秒, 大きさ]、pan＝[秒, -1〜1] */
  const cue = (name, at, { from = 0, to, speed = 1, rate, lp = 12000, hp = 20, env, pan = [[0, 0]], rv = 0 }) => {
    const buf = src[name], sr = buf.sampleRate, a = from * sr | 0, top = rate ? Math.max(...rate.map(r => r[1])) : speed;
    const b = Math.min(buf.length, (to ?? buf.duration) * sr | 0);
    let peak = 1e-6; for (let ch = 0; ch < buf.numberOfChannels; ch++) { const d = buf.getChannelData(ch); for (let i = a; i < b; i++) peak = Math.max(peak, Math.abs(d[i])); }
    const s = ctx.createBufferSource(); s.buffer = buf;
    at = Math.max(0, at);
    if (rate) { s.playbackRate.setValueAtTime(rate[0][1], at); for (const [t, v] of rate.slice(1)) s.playbackRate.linearRampToValueAtTime(v, at + t); } else s.playbackRate.value = speed;
    const low = ctx.createBiquadFilter(); low.type = 'lowpass'; if (Array.isArray(lp)) { low.frequency.setValueAtTime(lp[0][1], at); for (const [t, v] of lp.slice(1)) low.frequency.linearRampToValueAtTime(v, at + t); } else low.frequency.value = lp;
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
  /** 風を切る「ヒュッ」：細い帯の雑音が高さを変えながら通り過ぎる */
  const swish = (at, len, vol, f0, f1, { pan0 = 0, pan1 = pan0, q = 2.2, rv = .2, peakAt = .55, n = 1 } = {}) => {
    const buf = ctx.createBuffer(1, Math.ceil(len * RATE) + 8, RATE), d = buf.getChannelData(0); let s0 = 4000 + n * 131 + (seed * 13 | 0);
    for (let i = 0; i < d.length; i++) { s0 = (s0 * 48271) % 2147483647; d[i] = s0 / 1073741824 - 1; }
    const s = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain(), p = panner(pan0);
    s.buffer = buf; bp.type = 'bandpass'; bp.Q.value = q; bp.frequency.setValueAtTime(f0, at); bp.frequency.exponentialRampToValueAtTime(f1, at + len);
    g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + len * peakAt); g.gain.linearRampToValueAtTime(0, at + len);
    p.pan.setValueAtTime(clamp(pan0, -1, 1), at); p.pan.linearRampToValueAtTime(clamp(pan1, -1, 1), at + len);
    s.connect(bp).connect(g).connect(p); toBus(p, rv); s.start(at);
  };
  /** 鐘・金属の鳴り：割り切れない倍音を2本ずつ少しずらして重ねる（うなりが出て、金属らしく揺れる） */
  const bell = (at, f, vol, { dur = 2, pan = 0, rv = .5, bright = 1 } = {}) => {
    [[1, 1, 1], [2.0, .46, .8], [2.76, .4 * bright, .55], [4.07, .22 * bright, .4], [5.43, .14 * bright, .26], [6.8, .07 * bright, .18]].forEach(([r, a, k], i) => {
      if (f * r > 10000) return;
      for (const det of [-1, 1]) {
        const o = ctx.createOscillator(), g = ctx.createGain(), p = panner(pan + det * .12);
        o.type = 'sine'; o.frequency.value = f * r + det * (.5 + R(i * 5 + f) * 1.4);
        g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol * a * .5, at + .004 + i * .001); g.gain.exponentialRampToValueAtTime(.0001, at + dur * k);
        o.connect(g).connect(p); toBus(p, rv); o.start(at); o.stop(at + dur * k + .02);
      }
    });
  };
  /** 聖歌のような声の和音：notes＝[Hz…]、env＝[[秒, 大きさ], …]。声ごとに揺れ方と位置が違う */
  const choir = (at, notes, env, { rv = .7, spread = .75, bend = 1 } = {}) => {
    const end = at + env[env.length - 1][0];
    notes.forEach((f, i) => {
      const wc = waveCache.get(ctx) || waveCache.set(ctx, new Map()).get(ctx); let wave = wc.get(f);   // 同じ音の波形は作り直さない（作るたびに数十ms止まる）
      if (!wave) { const amps = vowel(f), real = new Float32Array(amps.length + 1), imag = new Float32Array(amps.length + 1); amps.forEach((a, k) => { imag[k + 1] = a; }); wave = ctx.createPeriodicWave(real, imag); wc.set(f, wave); }
      for (const det of [-1, 1]) {
        const o = ctx.createOscillator(), v = ctx.createOscillator(), vg = ctx.createGain(), g = ctx.createGain(), p = panner((notes.length > 1 ? i / (notes.length - 1) * 2 - 1 : 0) * spread * .7 + det * .25);
        o.setPeriodicWave(wave); o.frequency.setValueAtTime(f * (1 + det * .0035), at); if (bend !== 1) o.frequency.exponentialRampToValueAtTime(f * bend * (1 + det * .0035), end);
        v.frequency.value = 4.4 + R(i * 9 + det + 2) * 1.6; vg.gain.value = f * .0055; v.connect(vg).connect(o.frequency);
        g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at); for (const [t, k] of env) g.gain.linearRampToValueAtTime(k / notes.length, at + t);
        o.connect(g).connect(p); toBus(p, rv); o.start(at); v.start(at); o.stop(end + .02); v.stop(end + .02);
      }
    });
  };
  /** 重い衝撃：低い「ドン」＋打撃＋低い録音の重み */
  const impact = (at, k, { pan = 0, pitch = 1, rv = .35 } = {}) => {
    tone('triangle', at, [[0, 190 * pitch], [.4, 62 * pitch]], [[.008, .34 * k], [.7, 0]], { pan, rv });
    tone('sine', at, [[0, 98 * pitch], [.7, 36 * pitch]], [[.01, .46 * k], [1.2, 0]], { pan, rv });
    tone('sine', at, [[0, 58 * pitch], [1.0, 30 * pitch]], [[.015, .32 * k], [1.6, 0]], { pan, rv });
    noise(at, .1, .5 * k, 3600, 140, { pan, rv: rv * .5 });
    cue('boom', at, { to: .95, speed: 1.4 * pitch, hp: 45, lp: 1500, env: [[.01, .3 * k], [.85, 0]], pan: [[0, pan]], rv });
  };
  /** 石のかけらが当たる「カッ」：高さも長さも毎回違う */
  const clack = (at, v, pan, f0 = 700, rv = .25) => {
    const f = f0 * (.65 + R(at * 97) * 1.2);
    tone('triangle', at, [[0, f], [.05, f * .6]], [[.002, .06 * v], [.05 + R(at * 53) * .05, 0]], { pan, rv });
    noise(at, .03 + R(at * 31) * .035, .3 * v, 3200 + R(at * 11) * 2600, 420, { pan, rv: rv * .5, decay: .35 });
  };
  const hits = onsets(src.cards), card = (n, at, vol, x, speed = 1) => { const from = hits[n % hits.length]; cue('cards', at, { from, to: from + .26, speed, lp: 7500, hp: 90, env: [[.004, vol], [.12, vol * .6], [.26 / speed, 0]], pan: [[0, x]] }); };
  return { cue, tone, noise, swish, bell, choir, impact, clack, card, R };
}

/** 山をやわらかく抑えてから、一番大きい所を target にそろえる */
function finish(buf, target, drive = 1.18) {
  const ch = Array.from({ length: buf.numberOfChannels }, (_, i) => buf.getChannelData(i));
  let peak = 1e-6; for (const d of ch) for (const v of d) peak = Math.max(peak, Math.abs(v));
  const pre = target / peak * drive; // 山の先を丸めて、全体の厚みを出す（角で切らないので割れない）
  let after = 1e-6;
  for (const d of ch) for (let i = 0; i < d.length; i++) { const u = d[i] * pre, a = Math.abs(u), knee = target * .72; if (a > knee) d[i] = Math.sign(u) * (knee + (target - knee) * Math.tanh((a - knee) / (target - knee))); else d[i] = u; after = Math.max(after, Math.abs(d[i])); }
  const g = target / after; for (const d of ch) for (let i = 0; i < d.length; i++) d[i] *= g;
  return buf;
}

const offline = sec => new OfflineAudioContext(2, Math.ceil(sec * RATE), RATE);

/* ---------- A：始まり〜扇が開くまで ---------- */
async function partA(src, T, lead, seed) { await giveWay();
  const E = ms => lead + ms / 1000, ctx = offline(E(T.HOLD) + 1.3), k = kit(ctx, src, seed), { R } = k;
  // 札を置く
  k.card(0, .82, .34, -.35, .95);
  // 暗くなる：低い息づかい
  for (const [hz, v] of [[36.7, .1], [73.4, .07], [110, .025]]) k.tone('sine', E(0), [[0, hz * .97], [1.2, hz]], [[.5, v * .6], [1.0, v], [2.0, 0]], { rv: .5 });
  // 札から光の粒が昇る（0.1〜1.2秒）：小さなきらめきが、左の札の位置から中央のアンクへ
  for (let n = 0; n < 26; n++) { const t = 120 + R(n + 3) * 900 + n * 6, u = t / 1200, f = 880 + u * 1500 + R(n + 4) * 500;
    k.tone('sine', E(t), [[0, f], [.28, f * (1.18 + R(n + 5) * .2)]], [[.012, .012 + R(n + 6) * .022], [.18 + R(n + 7) * .22, 0]], { pan: -.55 * (1 - u) + (R(n + 8) - .5) * .5, rv: .55 }); }
  k.swish(E(80), 1.1, .12, 500, 3400, { pan0: -.5, pan1: .05, q: 1.1, rv: .4, peakAt: .8, n: 2 });
  // ── アンクが現れる：神秘的な鐘と金属の鳴り
  const at = E(T.ANKH);
  k.bell(at, 293.66, .2, { dur: 3.4, rv: .7 });
  k.bell(at + .006, 587.33, .17, { dur: 2.8, pan: -.15, rv: .7 });
  k.bell(at + .06, 880, .085, { dur: 2.2, pan: .25, rv: .7 });
  k.noise(at, .06, .22, 9500, 3200, { rv: .5, decay: .35, n: 71 });
  k.swish(at, .55, .14, 6800, 3600, { q: 7, rv: .6, peakAt: .12, n: 3 });          // 金属が擦れて鳴る「シャリン」
  k.tone('sine', at, [[0, 146.8], [.8, 73.4]], [[.01, .16], [1.1, 0]], { rv: .5 });
  // 回りながら現れる間の、細かい金属の瞬き
  for (let n = 0; n < 7; n++) { const t = at + .12 + n * .1 + R(n + 11) * .05; k.bell(t, [1174.7, 1480, 1760, 2349][n % 4] * (1 + (R(n + 12) - .5) * .01), .028 + R(n + 13) * .02, { dur: .7 + R(n + 14) * .5, pan: Math.sin(n * 1.9) * .6, rv: .6 }); }
  // ── 四方へ光が広がる
  const b = E(T.BLOOM);
  k.cue('spark', b - .27, { speed: .95, hp: 220, env: [[.28, .34], [1.0, .16], [2.2, 0]], rv: .5 });
  k.choir(b - .35, [293.66, 369.99, 440, 587.33], [[.35, .12], [.6, .46], [1.1, .26], [2.1, 0]], { rv: .8, spread: 1 });
  k.impact(b, .34, { pitch: 1.35, rv: .6 });
  [[-1, 900, 4200], [1, 1000, 4600], [-.55, 1800, 700], [.55, 1600, 600]].forEach(([p, f0, f1], i) => k.swish(b - .06 + i * .035, .85 + R(i + 21) * .25, .2, f0, f1, { pan0: 0, pan1: p, q: 1.4, rv: .45, peakAt: .22, n: 10 + i }));
  k.bell(b, 1174.7, .07, { dur: 2.2, rv: .8 }); k.bell(b + .09, 1760, .045, { dur: 1.8, pan: .4, rv: .8 });
  // ── 墓地が光る：低い響き（自分の墓地は右、相手の墓地は左）
  [[T.GY, .65, 55, 1], [T.GY + 170, -.65, 49, .85]].forEach(([ms, p, hz, v], i) => {
    const g = E(ms); v *= .52;
    k.tone('sine', g, [[0, hz * .9], [.5, hz], [1.6, hz * .97]], [[.18, .3 * v], [.6, .2 * v], [1.7, 0]], { pan: p * .8, rv: .6 });
    k.tone('triangle', g, [[0, hz * 2.01], [1.4, hz * 1.98]], [[.25, .07 * v], [1.5, 0]], { pan: p, rv: .6 });
    k.cue('boom', g, { from: .4 + i, to: 2.2 + i, speed: .8, hp: 30, lp: 340, env: [[.35, .22 * v], [1.6, 0]], pan: [[0, p]], rv: .5 });
    k.swish(g, .9, .05 * v, 260, 900, { pan0: p, q: 3, rv: .6, peakAt: .35, n: 30 + i });
  });
  // ── 扇が開く：カードの擦れ
  const f = E(T.FAN);
  k.cue('flap', f, { speed: 1.35, hp: 180, lp: 6000, env: [[.03, .2], [.4, 0]], pan: [[0, -.5], [.4, .5]], rv: .2 });
  k.swish(f, .62, .13, 1500, 4800, { pan0: -.75, pan1: .75, q: .9, rv: .2, peakAt: .5, n: 41 });
  for (let n = 0, t = .04; n < 7; n++, t += .07 + R(n + 31) * .045) k.card(n + 1, f + t, .2 + R(n + 32) * .1, -.7 + n * .23, 1.15 + R(n + 33) * .35);
  // 出そろった合図の、澄んだ小さな鐘
  k.bell(E(T.HOLD - 420), 880, .045, { dur: 1.3, pan: -.2, rv: .7 }); k.bell(E(T.HOLD - 270), 1318.5, .035, { dur: 1.2, pan: .2, rv: .7 });
  { const r_ = await ctx.startRendering(); await giveWay(); return finish(r_, PEAK.a); }
}

/* ---------- B：選んだ後〜召喚〜札が墓地へ（時刻は扇で止まっていた HOLD を 0 とする） ---------- */
async function partB(src, T, seed) { await giveWay();
  const S = ms => (ms - T.HOLD) / 1000, ctx = offline(S(T.END) + 1.5), k = kit(ctx, src, seed), { R } = k;
  // アンクがマスの上へ移る
  k.swish(.02, .8, .1, 600, 2400, { pan0: -.3, pan1: .15, q: 1.3, rv: .5, peakAt: .6, n: 50 });
  k.choir(.05, [146.83, 220, 293.66], [[.4, .08], [.9, .13], [1.5, .05], [2.0, 0]], { rv: .8 });
  // ── 地面が裂ける
  const c = S(T.CRACK);
  k.impact(c, .74, { pitch: .8, rv: .45 });
  k.noise(c, .3, .9, 2600, 130, { rv: .35, decay: .4, n: 61 });
  for (let t = .01, n = 0; t < .75; n++) { const u = t / .75; k.clack(c + t, (.65 + R(n + 62) * 1.2) * (1 - u * .45), (u - .5) * .8 + (R(n + 63) - .5) * .5, 520 + R(n + 64) * 900, .25); t += (.018 + R(n + 65) * .055) * (.8 + u); }
  // ── 土と石を押し上げて生える（EMERGE〜SPIN）
  const m = S(T.EMERGE), s = S(T.SPIN), len = s - m;
  k.cue('rumble', m - .2, { speed: .86, lp: 1100, hp: 34, env: [[.25, .34], [len * .75, .66], [len + .1, .46], [len + .45, 0]], pan: [[0, -.2], [len, .2]], rv: .3 });
  k.cue('boom', m - .1, { speed: .85, hp: 28, lp: 520, env: [[.3, .36], [len * .8, .54], [len + .3, 0]], rv: .35 });
  // 石が擦れて持ち上がる「ゴリッ…ゴリッ」
  for (let t = 0, n = 0; t < len - .08; n++, t += .09 + R(n + 71) * .13) { const v = .5 + R(n + 72) * .7; k.noise(m + t, .1 + R(n + 73) * .12, .75 * v, 650 + R(n + 74) * 900, 90, { pan: (R(n + 75) - .5) * .8, rv: .3, decay: .75, n: n * 53 + 9 }); k.tone('sine', m + t, [[0, 84 + R(n + 76) * 40], [.16, 48]], [[.025, .2 * v], [.2, 0]], { pan: (R(n + 77) - .5) * .5, rv: .3 }); if (n % 3 === 1) k.impact(m + t, .13 + R(n + 78) * .12, { pan: (R(n + 79) - .5) * .5, pitch: 1.1 + R(n + 80) * .4, rv: .3 }); }
  // こぼれ落ちる土と小石
  for (let t = .06, n = 0; t < len + .35; n++, t += .035 + R(n + 81) * .08) k.clack(m + t, .3 + R(n + 82) * .75, (R(n + 83) - .5) * 1.5, 1100 + R(n + 84) * 900, .35);
  k.swish(m, len, .09, 300, 1400, { q: 1, rv: .35, peakAt: .8, n: 85 });
  // ── クルッと回る（SPIN〜SLAM）：札は1回半まわる。速さに合わせて風が強くなり、左右を回る
  const sl = S(T.SLAM), turn = sl - s;
  const ease = x => x * x * x * (x * (x * 6 - 15) + 10), angle = x => Math.PI * (1 + 3 * ease(x)), speed = x => 30 * x * x * (1 - x) * (1 - x) / 1.875;
  const pts = Array.from({ length: 19 }, (_, i) => i / 18);
  k.cue('wind', s, { from: 12, to: 16, rate: pts.map(x => [x * turn, .85 + speed(x) * .75]), lp: pts.map(x => [x * turn, 900 + speed(x) * 5200]), hp: 180, env: pts.map(x => [x * turn, .1 + .7 * speed(x)]), pan: pts.map(x => [x * turn, Math.sin(angle(x)) * .85]), rv: .25 });
  // 半回転ごとの「ヒュッ」（真ん中が一番速くて鋭い）
  [1 / 6, .5, 5 / 6].forEach((share, i) => {
    let x = 0; while (ease(x) < share && x < 1) x += .002;
    const dir = i % 2 ? -1 : 1, d = .17 + (i === 1 ? 0 : .07);
    k.swish(s + x * turn - d * .55, d, i === 1 ? 1.15 : .85, 900 + i * 250, 4300 + i * 500, { pan0: -.85 * dir, pan1: .85 * dir, q: 2.6, rv: .2, n: 90 + i });
    k.swish(s + x * turn - d * .45, d * .9, .2, 350, 1100, { pan0: -.5 * dir, pan1: .5 * dir, q: 1.5, rv: .15, n: 95 + i });
  });
  k.tone('sine', s, [[0, 330], [turn, 990]], [[turn * .8, .05], [turn, 0]], { rv: .5 });
  k.choir(s - .1, [293.66, 440, 554.37, 659.25], [[.3, .05], [turn * .9, .2], [turn + .12, .02], [turn + .2, 0]], { rv: .7, bend: 1.06 });
  // ── 叩きつけ（SLAM〜HIT）：吸い込まれる風 → 一瞬の静けさ → 一撃
  const hit = S(T.HIT);
  const wl = src.whoosh.duration / 1.2;
  k.cue('whoosh', hit - wl * .86, { speed: 1.2, hp: 130, env: [[wl * .62, .3], [wl * .8, .42], [wl * .86, 0]], rv: .15 });
  k.swish(sl, hit - sl - .05, .22, 5200, 700, { q: 1.4, rv: .15, peakAt: .5, n: 99 });
  // ── 召喚の一撃（全体で一番大きい）
  k.impact(hit, 1.4, { pitch: .85, rv: .6 });
  k.tone('sine', hit, [[0, 140], [.5, 44], [2.2, 32]], [[.008, .6], [.35, .42], [1.2, .2], [2.4, 0]], { rv: .6 });
  k.tone('triangle', hit, [[0, 260], [.35, 73.4]], [[.004, .3], [.5, 0]], { rv: .5 });
  k.noise(hit, .32, .95, 6500, 70, { rv: .6, decay: .3, n: 501 });
  k.noise(hit + .012, .7, .34, 1500, 50, { rv: .6, decay: .35, n: 502 });
  k.cue('boom', hit, { speed: .85, hp: 28, env: [[.01, .85], [.9, .4], [2.2, 0]], rv: .5 });
  k.cue('boom', hit, { speed: 2.1, hp: 120, lp: 1800, env: [[.008, .4], [.4, .14], [.9, 0]], rv: .35 });
  k.cue('spark', hit - .26, { speed: 1.05, hp: 300, env: [[.27, .55], [.8, .3], [2.4, 0]], rv: .5 });
  k.bell(hit, 146.83, .3, { dur: 3, rv: .7 }); k.bell(hit + .004, 587.33, .2, { dur: 2.6, pan: -.35, rv: .8 }); k.bell(hit + .012, 880, .13, { dur: 2.2, pan: .35, rv: .8 }); k.bell(hit + .03, 1480, .06, { dur: 1.6, rv: .8 });
  // 砕けた石が飛んで、落ち着いていく
  for (let t = .05, n = 0; t < 1.5; n++, t += .025 + R(n + 511) * .06 + t * .03) k.clack(hit + t, (.8 - t * .42) * (.4 + R(n + 512) * .8), (R(n + 513) - .5) * 1.8, 600 + R(n + 514) * 900, .4);
  k.impact(hit + .66, .24, { pitch: 1.1, rv: .6 });
  // ── 余韻：聖歌が明るい和音で残る
  k.choir(hit + .02, [146.83, 220, 369.99, 440, 587.33], [[.06, .3], [.6, .4], [1.5, .22], [2.9, 0]], { rv: .85, spread: 1 });
  for (let n = 0; n < 8; n++) { const t = hit + .35 + n * .19 + R(n + 521) * .12; k.bell(t, [1174.7, 1480, 1760, 2217, 2349][n % 5], .03 * (1 - n * .08), { dur: 1.1, pan: (R(n + 522) - .5) * 1.5, rv: .8 }); }
  // ── 死者蘇生の札が墓地へ
  const go = S(T.CAST);
  k.swish(go + .05, .75, .09, 800, 2800, { pan0: -.3, pan1: .6, q: 1.1, rv: .35, peakAt: .5, n: 531 });
  k.card(3, S(T.CAST + 900), .26, .55, .95); k.card(5, S(T.CAST + 1030), .09, .55, 1.25);
  k.bell(S(T.CAST + 930), 440, .04, { dur: 1.2, pan: .5, rv: .8 });
  { const r_ = await ctx.startRendering(); await giveWay(); return finish(r_, PEAK.b, 1.55); }
}

/* ---------- pad：つなぎ目の無い持続音（8秒の繰り返し） ----------
   どの波も「8秒でちょうど整数回」の高さと揺れにして、端がそのままつながるようにする */
function makePad(ac, seed) {
  const RATE = 22050;   // 持続音は高い成分が少ないので半分の細かさで足りる（作る時間を短くする）
  const L = 8, N = L * RATE, buf = ac.createBuffer(2, N, RATE), out = [buf.getChannelData(0), buf.getChannelData(1)];
  const whole = f => Math.round(f * L) / L, TAU = Math.PI * 2, SIZE = 4096;
  const sine = new Float32Array(SIZE); for (let i = 0; i < SIZE; i++) sine[i] = Math.sin(TAU * i / SIZE);
  const turn = x => sine[(x - Math.floor(x)) * SIZE | 0];   // x＝何周ぶんか
  const table = amps => { const t = new Float32Array(SIZE); for (let i = 0; i < SIZE; i++) { let v = 0; amps.forEach((a, k) => { v += a * Math.sin(TAU * (k + 1) * i / SIZE + k * k); }); t[i] = v; } return t; };
  // 声の和音（レ・ラ・レ・ファ#・ラ）。2声ずつ少しずらし、ゆっくり強くなったり弱くなったりする
  [[146.83, .5, -.5], [220, .42, .35], [293.66, .5, -.15], [369.99, .34, .55], [440, .26, -.6]].forEach(([f, vol, pan], i) => {
    const tb = table(vowel(f));
    for (const det of [-1, 1]) {
      const hz = whole(f) + det * .25, vib = whole(4.5 + H(i * 3 + det + seed) * 1.4), swell = (1 + (i + (det > 0 ? 1 : 0)) % 3) / L, ph = H(i * 7 + det * 5 + seed) * TAU;
      const p = clamp(pan + det * .3, -1, 1), gl = Math.cos((p + 1) * Math.PI / 4), gr = Math.sin((p + 1) * Math.PI / 4), depth = hz * .0013 / vib;   // 揺れ幅は約±0.8%
      const off = ph / TAU;
      for (let n = 0; n < N; n++) {
        const t = n / RATE, phase = hz * t + depth * turn(vib * t + off), x = (phase - Math.floor(phase)) * SIZE | 0;
        const v = tb[x] * vol * (.72 + .28 * turn(swell * t + off));
        out[0][n] += v * gl; out[1][n] += v * gr;
      }
    }
  });
  // 低い支え
  for (const [f, vol] of [[73.42, .55], [110, .25]]) { const hz = whole(f); for (let n = 0; n < N; n++) { const t = n / RATE, v = turn(hz * t) * vol * (.8 + .2 * turn(t * 2 / L)); out[0][n] += v; out[1][n] += v; } }
  // 息のような空気の音（1周ぶんならしてから2周目を使うので、端がつながる）
  for (let c = 0; c < 2; c++) {
    const raw = new Float32Array(N); let s = 5000 + c * 77 + (seed * 11 | 0); for (let n = 0; n < N; n++) { s = (s * 48271) % 2147483647; raw[n] = s / 1073741824 - 1; }
    let a = 0, b = 0; for (let pass = 0; pass < 2; pass++) for (let n = 0; n < N; n++) { a += (raw[n] - a) * .4; b += (a - b) * .04; if (pass) out[c][n] += (a - b) * .32 * (.6 + .4 * turn((n / RATE) * (2 + c) / L)); }
  }
  // ときどき遠くで光る小さな鐘（端をまたいでも続きが頭に回る）
  [[.7, 1174.7, -.6], [2.3, 1760, .5], [3.9, 1480, -.2], [5.2, 2349, .7], [6.9, 1318.5, .1]].forEach(([when, f, pan], i) => {
    const start = (when + H(i + seed) * .3) * RATE | 0, len = 1.6 * RATE | 0, hz = f;
    for (let n = 0; n < len; n++) { const t = n / RATE, env = Math.min(1, t / .01) * Math.exp(-t * 3.4) * (1 - n / len), v = (Math.sin(TAU * hz * t) + .35 * Math.sin(TAU * hz * 2.76 * t)) * env * .34; const j = (start + n) % N; out[0][j] += v * (1 - pan) * .5; out[1][j] += v * (1 + pan) * .5; }
  });
  let peak = 1e-6; for (const d of out) for (const v of d) peak = Math.max(peak, Math.abs(v));
  const g = PEAK.pad / peak; for (const d of out) for (let n = 0; n < N; n++) d[n] *= g;
  return buf;
}

/* ---------- 操作の反応音 ---------- */
async function makeUi(src, seed) { await giveWay();
  const one = async (sec, play, peak = PEAK.ui) => { const ctx = offline(sec), k = kit(ctx, src, seed); play(k); { const r_ = await ctx.startRendering(); await giveWay(); return finish(r_, peak); } };
  const [pick, back, def, atk, place] = await Promise.all([
    one(.8, k => { k.card(2, 0, .35, 0, 1.2); k.bell(.01, 1174.7, .2, { dur: .6, rv: .35 }); k.bell(.05, 1760, .1, { dur: .5, rv: .35 }); }),
    one(.5, k => { k.card(4, 0, .3, 0, .9); k.tone('sine', 0, [[0, 720], [.16, 430]], [[.006, .18], [.2, 0]], { rv: .25 }); }, PEAK.ui * .75),
    one(.7, k => { k.swish(0, .16, .45, 2600, 900, { q: 1.8, n: 601 }); k.bell(.09, 493.88, .26, { dur: .5, rv: .25, bright: 1.5 }); k.tone('sine', .09, [[0, 190], [.12, 95]], [[.004, .3], [.18, 0]]); }),
    one(.7, k => { k.swish(0, .16, .45, 900, 3200, { q: 1.8, n: 602 }); k.bell(.09, 987.77, .26, { dur: .45, rv: .25, bright: 1.5 }); k.noise(.09, .03, .3, 8000, 2500, { n: 603 }); }),
    one(1.1, k => { k.bell(0, 880, .2, { dur: .8, rv: .5 }); k.bell(.075, 1318.5, .18, { dur: .8, rv: .5 }); k.tone('sine', 0, [[0, 160], [.18, 80]], [[.005, .3], [.25, 0]], { rv: .3 }); }),
  ]);
  return { pick, back, def, atk, place };
}

async function build(T, lead, seed) {
  const ctx = offline(1), src = {};
  await irWarm();   // 残響の波形を先に、片耳ずつ作っておく
  await Promise.all(Object.entries(FILES).map(async ([key, f]) => {
    const res = await fetch(new URL('sfx/' + f, import.meta.url)); if (!res.ok) throw new Error('音が読めません ' + f);
    src[key] = await ctx.decodeAudioData(await res.arrayBuffer());
  }));
  const [a, ui] = await Promise.all([partA(src, T, lead, seed), makeUi(src, seed)]);
  const mixed = { a, ui, b: null, pad: makePad(ctx, seed) };
  mixed.rest = partB(src, T, seed).then(b => (mixed.b = b)).catch(e => console.warn('召喚の効果音：', e.message));   // 選ぶ所までに出来ていればよい
  return mixed;
}

let audio = null;
const unlockAudio = () => { try { audio ||= (globalThis.__fxAudioCtx ||= new (window.AudioContext || window.webkitAudioContext)()); if (audio.state === 'suspended') audio.resume(); } catch { /* 音が使えない端末 */ } };

/** T＝部品の時刻表(ms)、lead＝前に付く発動モーションの長さ(ms)。
    play()＝最初から（または もう一度）、frame(演出の最初からのms, 札と出すマスを決めたか) を毎コマ、ui(種類) は操作のたび */
export function rebornSound(T, lead) {
  const enabled = () => { try { return localStorage.getItem('gx-duel-sound') !== 'off'; } catch { return true; } };
  const seed = Math.floor(Math.random() * 900) + 1; // 開くたびに細かい散り方が変わる
  let mixed = null, failed = null;
  const ready = build(T, lead / 1000, seed).then(m => (mixed = m)).catch(e => { failed = e; console.warn('効果音：', e.message); return null; });
  const hold = lead + T.HOLD, bloom = lead + T.BLOOM;
  let a = null, pad = null, b = null, armed = false, last = null;   // last＝前のコマの時刻（早送りに気づくため）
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
      if (el < hold - 60) {                                    // 選ぶ所の前
        const want = el / 1000 + lat;
        if (a && Math.abs(now - a.started - want) > .3) { drop(a); a = null; }   // 飛ばした時は合わせ直す
        if (!a && want < mixed.a.duration) a = source(mixed.a, { offset: Math.max(0, want), rise: .02 });
      }
      if (!pad && el >= bloom - 300) pad = source(mixed.pad, { loop: true, level: 1, rise: el < bloom + 600 ? 1.5 : .7 });
    } else if (!b && mixed.b) {
      drop(a, .35); a = null; drop(pad, .7); pad = null;
      const want = Math.max(0, (el - hold) / 1000 + lat);
      b = want < mixed.b.duration ? source(mixed.b, { offset: want, rise: .015 }) : { s: { stop() {} }, g: null, started: now };
    }
  };
  const ui = kind => {
    unlockAudio();
    if (!mixed || !audio || !enabled() || !mixed.ui[kind]) return;
    const go = () => source(mixed.ui[kind], { rate: .97 + Math.random() * .06 });
    if (audio.state === 'running') go(); else audio.resume().then(go).catch(() => {});
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) silence(); });   // 戻ったら frame が今の位置から鳴らし直す
  /** 確かめ用：実際の鳴らし方どおりに全部を並べて1本にして、一番大きい所と 0.5 秒ごとの大きさを返す。wait＝扇で待つ秒数 */
  const measure = async (wait = 3) => {
    await ready; if (!mixed) return { failed: failed?.message };
    await mixed.rest;
    const H0 = hold / 1000, chosenAt = H0 + wait, sec = chosenAt + mixed.b.duration + .2, ctx = offline(sec);
    const put = (buffer, when, { level = [[0, 1]], loop = false, until } = {}) => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buffer; s.loop = loop; g.gain.setValueAtTime(level[0][1], 0); for (const [t, v] of level) g.gain.linearRampToValueAtTime(v, t); s.connect(g).connect(ctx.destination); s.start(when); if (until) s.stop(until); };
    const p0 = (bloom - 300) / 1000;
    put(mixed.a, 0, { level: [[0, 1], [chosenAt, 1], [chosenAt + .35, 0]] });
    put(mixed.pad, p0, { loop: true, level: [[0, 0], [p0, 0], [p0 + 1.5, 1], [chosenAt, 1], [chosenAt + .7, 0]], until: chosenAt + .75 });
    put(mixed.ui.pick, H0 + wait * .3); put(mixed.ui.def, H0 + wait * .55); put(mixed.ui.atk, H0 + wait * .75); put(mixed.ui.place, chosenAt);
    put(mixed.b, chosenAt);
    const r = await ctx.startRendering(), ch = [r.getChannelData(0), r.getChannelData(1)];
    let peak = 0, peakAt = 0, over = 0; for (const d of ch) for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > peak) { peak = v; peakAt = i / RATE; } if (v > .96) over++; }
    const level = Array.from({ length: Math.ceil(sec * 2) }, (_, n) => { let s = 0, q = 0; for (const d of ch) for (let i = n * RATE / 2 | 0; i < (n + 1) * RATE / 2 && i < d.length; i++) { s += d[i] * d[i]; q++; } return Math.round(Math.sqrt(s / Math.max(1, q)) * 100); });
    const top = b0 => { let m = 0; for (const d of [b0.getChannelData(0), b0.getChannelData(1)]) for (const v of d) m = Math.max(m, Math.abs(v)); return +m.toFixed(3); };
    // 繰り返しのつなぎ目：端どうしの段差と、ふだんの1サンプルの変化の最大を比べる
    const pd = mixed.pad.getChannelData(0); let step = 0; for (let i = 1; i < pd.length; i++) step = Math.max(step, Math.abs(pd[i] - pd[i - 1]));
    const rms = (from, len = .5) => { let s = 0, q = 0; for (const d of ch) for (let i = from * RATE | 0; i < (from + len) * RATE && i < d.length; i++) { s += d[i] * d[i]; q++; } return Math.round(Math.sqrt(s / Math.max(1, q)) * 100); };
    const L0 = lead / 1000, B0 = ms => chosenAt + (ms - T.HOLD) / 1000;
    const scenes = { 置く: rms(.8), アンク: rms(L0 + T.ANKH / 1000), 光が広がる: rms(L0 + T.BLOOM / 1000), 墓地: rms(L0 + T.GY / 1000), 扇: rms(L0 + T.FAN / 1000), 待ち: rms(H0 + wait * .85 - .4), 裂ける: rms(B0(T.CRACK)), 生える: rms(B0(T.EMERGE + 400)), 回る: rms(B0(T.SPIN + 200)), 一撃: rms(B0(T.HIT)), 余韻: rms(B0(T.HIT + 1000)), 墓地へ: rms(B0(T.CAST + 800)) };
    return { scenes, peak: +peak.toFixed(3), peakAt: +peakAt.toFixed(2), hitAt: +(chosenAt + (T.HIT - T.HOLD) / 1000).toFixed(2), chosenAt: +chosenAt.toFixed(2), over, level, parts: { a: top(mixed.a), b: top(mixed.b), pad: top(mixed.pad) }, seam: +Math.abs(pd[0] - pd[pd.length - 1]).toFixed(4), step: +step.toFixed(4) };
  };
  return { play, stop, unlock: unlockAudio, frame, ui, ready, measure, buffers: () => mixed, state: () => ({ enabled: enabled(), armed, a: !!a, pad: !!pad, b: !!b, audio: audio?.state ?? null, failed: failed?.message ?? null }) };
}
