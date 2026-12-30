// リビングデッドの呼び声の効果音（lab-45.html?card=living 用・試作版）。素材は、すでに許可を得て取り込んである CC0 の録音（出どころは sfx/SOURCES.md）と、計算で作る音だけ。
// 途中で「呼び戻す札を選ぶ」ので1本にはせず、3つに分けて作る（鳴らし方は死者蘇生と同じ）：
//   A（始まり〜扇が開く）：伏せ札がめくれる → 不気味な風と低い気配 → 墓地が紫に光る地の底の声 → 扇が開くカードの擦れ
//   pad（選んでいる間）：墓場の風と低いうなり。つなぎ目の無い8秒の繰り返し
//   B（選んだ後）：お墓が土を割ってせり上がる → 周りのお墓 → 煙が這う息 → 札が3回に分けて生える → お墓と煙がもぐる → 札が向き直って寝る決め音（一番大きい）
//   ほかに操作の小さな反応音（選ぶ・戻す・マスを決める）。割れる音は使わない（壊すカードが無い）
const RATE = 44100;
const FILES = { boom: '856174__brktkrgll__sub-rumble.mp3', rumble: '431390__epicdude959__short-increasing-rumble.mp3', wind: '735350__vrymaa__wind-storm.mp3', hollow: '453850__kyles__wind-suck.mp3', whoosh: '446010__slavicmagic__backwards-whoosh.mp3', cards: '767310__hano-van-dalen__cards-dropping.mp3', spark: '877981__qvantor__whoosh-magic-sparkle.wav' };
const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
/** 重い音の計算の合間に、画面へ道を譲る（残り表7・8・演出係 12-24「リビングデッドでいつもフリーズ」）。順番待ちの列に並べて、次の重い計算との間に必ず1コマ描かせる（今までは2つの計算が続けて走って200msを超えて止まっていた）。音は同じ */
let giveTail = Promise.resolve();
const frameYield = () => new Promise(ok => { let d = false; const go = () => { if (!d) { d = true; ok(); } }; requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 120); });
const giveWay = () => (giveTail = giveTail.then(frameYield));
const PEAK = { a: .46, b: .94, pad: .17, ui: .15 };   // 重なっても 0.96 を超えない配分（一番大きいのは B の召喚の決め音）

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

/** 残響の波形は、seed に関係なく毎回同じ数列。1回だけ計算して、あとは写す（kit・tools は1回の発動で5回作られ、計算のたびに100ms近く止まっていた）。
 *  計算も、片耳ずつ画面に道を譲りながら先に済ませておく（irWarm）。音は同じ */
const IR = {
  kit: { secs: 2.4, fill: (d, ch) => { let s = 911 + ch * 37, lp = 0; for (let i = 0; i < d.length; i++) { s = (s * 48271) % 2147483647; const n = s / 1073741824 - 1, k = .65 * Math.exp(-i / (RATE * .8)) + .08; lp += (n - lp) * k; d[i] = lp * Math.exp(-i / (RATE * .7)) * (i < 700 ? i / 700 : 1); } } },
  tools: { secs: 2.8, fill: (d, ch) => { let s = 1511 + ch * 41, lp = 0; for (let i = 0; i < d.length; i++) { s = (s * 48271) % 2147483647; lp += (s / 1073741824 - 1 - lp) * .22; d[i] = lp * Math.exp(-i / (RATE * .85)) * (i < 1200 ? i / 1200 : 1); } } },
};
const irCache = {};
const irBuild = (key, ch) => { const c = irCache[key] ||= []; if (!c[ch]) { const d = new Float32Array(Math.ceil(IR[key].secs * RATE)); IR[key].fill(d, ch); c[ch] = d; } return c[ch]; };
const impulse = (ctx, key) => { const b = ctx.createBuffer(2, Math.ceil(IR[key].secs * RATE), RATE); b.copyToChannel(irBuild(key, 0), 0); b.copyToChannel(irBuild(key, 1), 1); return b; };
const irWarm = async () => { for (const key of Object.keys(IR)) for (const ch of [0, 1]) { await giveWay(); irBuild(key, ch); } };

/** 音を並べる道具一式。ctx は OfflineAudioContext。seed を変えると細かい音の散り方が変わる */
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
      const amps = vowel(f), real = new Float32Array(amps.length + 1), imag = new Float32Array(amps.length + 1);
      amps.forEach((a, k) => { imag[k + 1] = a; });
      const wave = ctx.createPeriodicWave(real, imag);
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

/** 土や石がせり上がる・沈む「ゴゴ…ザリザリ」：粒の大きさがばらばらの雑音を、高さを変えながら通す。env＝[[秒, 大きさ], …]、cut＝[[秒, Hz], …] */
function grind(k, ctx, out, at, env, cut, { pan = 0, rv = .2, grain = .022, hp = 60, n = 1 } = {}) {
  const len = env[env.length - 1][0] + .05, buf = ctx.createBuffer(1, Math.ceil(len * RATE), RATE), d = buf.getChannelData(0);
  let s = 7000 + (n * 977 | 0), a = 0, target = 0, left = 0;
  for (let i = 0; i < d.length; i++) {
    s = (s * 48271) % 2147483647;
    if (left-- <= 0) { left = (grain * (.35 + 1.5 * H(i * .013 + n)) * RATE) | 0; const r = H(i * .071 + n * 3); target = .12 + r * r * r * 1.5; }
    a += (target - a) * .012; d[i] = (s / 1073741824 - 1) * a;
  }
  const src = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), high = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner();
  src.buffer = buf; lp.type = 'lowpass'; lp.Q.value = 1.1; lp.frequency.setValueAtTime(cut[0][1], at); for (const [t, v] of cut.slice(1)) lp.frequency.exponentialRampToValueAtTime(v, at + t);
  high.type = 'highpass'; high.frequency.value = hp; p.pan.value = clamp(pan, -1, 1);
  g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at); for (const [t, v] of env) g.gain.linearRampToValueAtTime(v, at + t);
  src.connect(lp).connect(high).connect(g).connect(p); out(p, rv); src.start(at);
}
/** kit に grind を足した道具一式 */
function tools(ctx, src, seed) {
  const k = kit(ctx, src, seed);
  const verb = ctx.createConvolver(), vbuf = impulse(ctx, 'tools');   // 墓地の広い残響
  verb.buffer = vbuf; const wet = ctx.createGain(); wet.gain.value = .5; verb.connect(wet).connect(ctx.destination);
  const out = (node, rv) => { node.connect(ctx.destination); if (rv > 0) { const r = ctx.createGain(); r.gain.value = rv; node.connect(r).connect(verb); } };
  return { ...k, grind: (at, env, cut, o) => grind(k, ctx, out, at, env, cut, o) };
}

/* ---------- A：札がめくれる → 空が暗くなる → 墓地が紫に光る → 扇が開く ---------- */
async function partA(src, T, lead, seed) { await giveWay();
  const E = ms => lead + ms / 1000, ctx = offline(E(T.HOLD) + 1.3), k = tools(ctx, src, seed), { R } = k;
  // 伏せ札がめくれる
  k.swish(.08, .45, .16, 500, 2400, { pan0: -.4, q: 1.2, n: 701 }); k.card(1, .46, .36, -.35, .9); k.card(5, .86, .22, -.35, .8);
  // 空が暗くなる：洞のような不気味な風と、地の底の低い気配
  k.cue('hollow', E(-350), { from: .4, speed: .78, hp: 90, lp: 2600, env: [[.7, .2], [1.4, .27], [3.2, .17], [4.2, 0]], pan: [[0, -.5], [3.5, .35]], rv: .45 });
  k.cue('wind', E(0), { from: 2.2, speed: .62, hp: 70, lp: [[0, 250], [1.2, 900], [3.0, 600]], env: [[.9, .1], [2.0, .14], [3.9, 0]], pan: [[0, .4], [3.0, -.4]], rv: .3 });
  k.cue('boom', E(0), { from: .2, to: 3.6, speed: .72, hp: 28, lp: 220, env: [[.6, .3], [1.6, .2], [3.8, 0]], rv: .35 });
  for (const [hz, v] of [[41.2, .12], [43.65, .085], [82.4, .03]]) k.tone('sine', E(0), [[0, hz * .96], [1.6, hz]], [[.8, v], [2.2, v * .8], [3.6, 0]], { rv: .4 });
  k.cue('whoosh', E(60), { speed: .55, hp: 80, lp: 1300, env: [[.5, .12], [1.1, .22], [1.6, 0]], rv: .6 });   // 何かが近づく気配
  // 墓地が紫に光る（自分の墓地は右）：地の底からの声と、冷たい光の立ちのぼり
  const g = E(T.GY);
  k.impact(g, .3, { pan: .6, pitch: .8, rv: .7 });
  k.choir(g - .1, [98, 103.83, 146.83], [[.3, .1], [.8, .3], [1.6, .2], [2.7, 0]], { rv: .9, spread: .6, bend: .93 });
  k.cue('spark', g - .12, { speed: .55, hp: 300, lp: 5200, env: [[.35, .2], [1.1, .1], [2.2, 0]], pan: [[0, .65]], rv: .7 });
  k.swish(g, 1.5, .1, 260, 1700, { pan0: .75, pan1: .45, q: 3.5, rv: .6, peakAt: .45, n: 711 });
  k.tone('sine', g, [[0, 220], [1.8, 233.08]], [[.4, .025], [1.2, .035], [2.2, 0]], { pan: .6, rv: .8 });
  k.tone('sine', g + .05, [[0, 311.13], [1.8, 293.66]], [[.5, .014], [2.0, 0]], { pan: .4, rv: .8 });
  // 扇が開く：カードの擦れ
  const f = E(T.FAN);
  for (let n = 0; n < 4; n++) { k.card(n + 2, f + n * .11 + .04, .2 - n * .015, .5 - n * .33, 1.12 + R(n + 3) * .12); k.swish(f + n * .11, .22, .07, 900, 3000, { pan0: .7, pan1: .5 - n * .33, q: 1.3, n: 720 + n }); }
  { const r_ = await ctx.startRendering(); await giveWay(); return finish(r_, PEAK.a, 1.2); }
}

/* ---------- B：選んだ後 ---------- */
async function partB(src, T, seed) { await giveWay();
  const S = ms => (ms - T.HOLD) / 1000, ctx = offline(S(T.END) + 1.7), k = tools(ctx, src, seed), { R } = k;
  // 選んだ札が地面へ沈む
  k.cue('whoosh', S(T.HOLD) + .02, { speed: 1.05, hp: 120, lp: 3200, env: [[.2, .16], [.55, .2], [.75, 0]], rv: .45 });
  k.tone('sine', .05, [[0, 360], [.65, 62]], [[.05, .09], [.7, 0]], { rv: .5 });
  // ── 背を向けたお墓が立つ：地鳴り → 土を割る → 石がせり上がる → 止まる「ゴトン」
  const a = S(T.GRAVE);
  k.cue('rumble', a - .25, { from: .6, to: 2.8, speed: .85, hp: 30, lp: 800, env: [[.3, .46], [.9, .5], [1.7, 0]], rv: .25 });
  k.impact(a, .85, { pitch: .85, rv: .3 });
  k.grind(a, [[.05, 1.5], [.5, 1.1], [.95, .6], [1.15, 0]], [[0, 700], [.45, 1500], [1.15, 500]], { grain: .028, rv: .25, n: 11 });
  k.grind(a + .02, [[.08, 1.0], [.7, .7], [1.1, 0]], [[0, 220], [1.1, 160]], { grain: .06, hp: 40, rv: .2, n: 12 });
  for (let n = 0; n < 24; n++) { const t = R(n + 31) ** 1.4 * 1.0; k.clack(a + t, (1.5 - t * .8) * (.4 + R(n + 32) * .7), (R(n + 33) - .5) * .9, 380 + R(n + 34) * 700); }
  k.impact(a + .86, .75, { pitch: 1.15, rv: .45 }); k.clack(a + .87, 2.2, 0, 330, .45);
  // まわりのお墓：左右から次々に
  [[0, -.65], [.13, .65], [.27, -.4], [.39, .45], [.52, -.85], [.64, .85]].forEach(([d, pan], i) => {
    const t = S(T.SUBS) + d;
    k.grind(t, [[.04, .6], [.4, .36], [.68, 0]], [[0, 900 + i * 90], [.68, 520]], { pan, grain: .02, n: 20 + i });
    for (let n = 0; n < 5; n++) k.clack(t + R(i * 9 + n + 41) * .55, .6 + R(i * 9 + n + 42) * .75, pan, 520 + R(n + i + 43) * 900);
    k.tone('sine', t + .5, [[0, 120 - i * 6], [.18, 52]], [[.006, .26], [.3, 0]], { pan, rv: .45 });
    k.clack(t + .5, 1.4, pan, 430, .4);
  });
  // ── 紫の煙が地面を這う：低く渦を巻く息と、遠いうめき
  const m = S(T.SMOKE), mlen = S(T.SINK) - m + 1.2;
  k.cue('hollow', m, { from: .1, speed: .62, hp: 110, lp: [[0, 700], [1.4, 2400], [mlen, 900]], env: [[.6, .22], [S(T.SPROUT) - m, .06], [S(T.UP) - m, .07], [S(T.UP) - m + .4, .28], [mlen, 0]], pan: [[0, -.7], [mlen * .35, .7], [mlen * .7, -.5], [mlen, .3]], rv: .5 });
  for (let n = 0; n < 6; n++) k.swish(m + n * .52 + R(n + 51) * .15, 1.15, (.085 + R(n + 52) * .04) * (m + n * .52 + .6 > S(T.SPROUT) && m + n * .52 < S(T.UP) ? .25 : 1), n % 2 ? 1500 : 420, n % 2 ? 380 : 1400, { pan0: n % 2 ? .8 : -.8, pan1: n % 2 ? -.4 : .4, q: 1.7, rv: .5, peakAt: .5, n: 730 + n });
  k.choir(m + .2, [87.31, 92.5], [[.8, .07], [1.2, .04], [3.0, .05], [3.9, 0]], { rv: .95, spread: .9, bend: 1.04 });
  // ── 札が3回に分けて生える：ズッ…ズッ…ズンッ（段ごとに高く、強く）
  const up = T.UP - T.SPROUT;
  [[0, .3, .5, .82], [.36, .62, .68, .98], [.68, 1, .92, 1.18]].forEach(([from, to, power, pitch], i) => {
    const t = S(T.SPROUT + up * from), len = up * (to - from) / 1000;
    k.clack(t + .02, 1.8 * power, 0, 300 * pitch, .15);
    k.grind(t + .03, [[len * .28, 1.8 * power], [len * .55, 1.1 * power], [len * .78, 0]], [[0, 420 * pitch], [len * .5, 1900 * pitch], [len, 480]], { grain: .016, rv: .06, n: 60 + i });
    k.impact(t + len * .3, .85 * power, { pitch, rv: .12 });
    k.tone('sawtooth', t + .03, [[0, 55 * pitch], [len * .85, 88 * pitch]], [[len * .35, .05 * power], [len * .9, 0]], { rv: .35 });
    for (let n = 0; n < 9; n++) k.clack(t + len * (.12 + R(i * 11 + n + 61) * .66), (.6 + R(i * 11 + n + 62) * 1.0) * power, (R(i * 11 + n + 63) - .5) * .8, 620 + R(n + 64) * 900 + i * 160);
  });
  const u = S(T.UP);
  k.choir(u - .25, [146.83, 155.56, 220], [[.25, .24], [.55, .2], [1.1, 0]], { rv: .9, spread: .9, bend: 1.02 });   // 立ち上がりきった瞬間の、ぞくっとする声
  k.cue('spark', u - .2, { speed: .72, hp: 400, env: [[.22, .12], [1.1, 0]], rv: .7 });
  // ── お墓と煙がもぐる：高さが下がっていく擦れと、吸い込まれる息
  const d = S(T.SINK);
  k.grind(d, [[.1, .55], [.6, .45], [1.1, .24], [1.45, 0]], [[0, 1500], [1.4, 150]], { grain: .035, rv: .25, n: 80 });
  k.cue('rumble', d, { from: 1.2, to: 3.2, speed: .7, hp: 28, lp: 420, env: [[.2, .28], [.9, .2], [1.55, 0]], rv: .25 });
  k.tone('sine', d + .05, [[0, 130], [1.4, 34]], [[.1, .17], [1.0, .12], [1.5, 0]], { rv: .35 });
  k.cue('hollow', d + .15, { from: 1.0, speed: .9, hp: 120, lp: [[0, 3000], [1.4, 300]], env: [[.25, .26], [.9, .16], [1.5, 0]], pan: [[0, .4], [1.4, 0]], rv: .45 });
  for (let n = 0; n < 12; n++) { const t = .1 + R(n + 91) * 1.05; k.clack(d + t, (.55 - t * .3) * (.5 + R(n + 92)), (R(n + 93) - .5) * 1.4, 340 + R(n + 94) * 500, .4); }
  k.impact(d + 1.2, .24, { pitch: .8, rv: .55 });
  // ── 札がこちらへ向き直って寝る → 召喚の決め音（全体で一番大きい）
  const tn = S(T.TURN);
  k.swish(tn, .55, .24, 420, 2900, { pan0: -.35, pan1: .35, q: 1.5, rv: .3, peakAt: .65, n: 801 });
  k.swish(tn + .4, .42, .3, 2600, 380, { pan0: .2, pan1: 0, q: 1.3, rv: .25, peakAt: .8, n: 802 });
  const hit = S(T.FIT) - .05;
  k.cue('whoosh', hit - .62, { speed: .8, hp: 100, env: [[.45, .26], [.6, .34], [.64, 0]], rv: .35 });   // 吸い込んでから
  k.impact(hit, 1.15, { pitch: .9, rv: .5 });
  k.impact(hit + .012, .7, { pitch: 1.5, rv: .35 });
  k.noise(hit, .14, .62, 4200, 180, { rv: .45, decay: .3, n: 811 });
  k.card(0, hit, .6, 0, .72);
  k.grind(hit, [[.01, .7], [.2, .28], [.75, 0]], [[0, 2400], [.75, 260]], { grain: .012, rv: .4, n: 812 });
  for (let n = 0; n < 16; n++) { const t = .03 + R(n + 821) ** 1.5 * .8; k.clack(hit + t, (.8 - t * .6) * (.4 + R(n + 822) * .8), (R(n + 823) - .5) * 1.7, 450 + R(n + 824) * 1000, .45); }
  k.choir(hit + .01, [73.42, 110, 146.83, 174.61, 220], [[.05, .46], [.55, .4], [1.3, .2], [2.2, 0]], { rv: .9, spread: 1 });   // 暗い和音が残る
  for (const [hz, v] of [[36.71, .26], [55, .16]]) k.tone('sine', hit, [[0, hz * 1.08], [.6, hz]], [[.015, v], [.9, v * .5], [2.0, 0]], { rv: .4 });
  k.cue('hollow', hit + .2, { from: 2.0, speed: .7, hp: 100, lp: 1800, env: [[.4, .13], [1.4, .07], [2.0, 0]], rv: .6 });
  { const r_ = await ctx.startRendering(); await giveWay(); return finish(r_, PEAK.b, 1.9); }
}

/* ---------- pad：選んでいる間の、墓場の風と低い気配（つなぎ目の無い8秒の繰り返し） ---------- */
async function makePad(ac, seed) {
  const RATE = 22050, L = 8, N = L * RATE, buf = ac.createBuffer(2, N, RATE), out = [buf.getChannelData(0), buf.getChannelData(1)], TAU = Math.PI * 2;
  const whole = f => Math.round(f * L) / L;
  // 低いうなり（半音ずれた2本のうなり）
  for (const [f, vol, sw] of [[41.2, .42, 1], [43.65, .3, 2], [82.4, .09, 3], [123.47, .035, 2]]) { const hz = whole(f); for (let n = 0; n < N; n++) { const t = n / RATE, v = Math.sin(TAU * hz * t) * vol * (.72 + .28 * Math.sin(TAU * sw * t / L + f)); out[0][n] += v; out[1][n] += v; } }
  // 風：高さがゆっくり上下する帯の雑音（1周ならしてから2周目を使うので、端がつながる）
  for (let c = 0; c < 2; c++) {
    await giveWay();   // 1本ずつ画面に道を譲る（1回で約100ms止まっていた）
    const raw = new Float32Array(N); let s = 6100 + c * 91 + (seed * 11 | 0); for (let n = 0; n < N; n++) { s = (s * 48271) % 2147483647; raw[n] = s / 1073741824 - 1; }
    for (const [base, sweep, cyc, vol, q] of [[420, 160, 1 + c, .5, .09], [950, 380, 3 - c, .2, .06]]) {
      let low = 0, band = 0;
      await giveWay();
      for (let pass = 0; pass < 2; pass++) for (let n = 0; n < N; n++) {
        const w = TAU * cyc * n / N, f = 2 * Math.sin(Math.PI * (base + sweep * Math.sin(w + c * 2)) / RATE);
        low += f * band; const high = raw[n] - low - q * 2 * band; band += f * high;
        if (pass) out[c][n] += band * q * vol * (.5 + .5 * Math.sin(w * 2 + c + 1) ** 2);
      }
    }
  }
  let peak = 1e-6; for (const d of out) for (const v of d) peak = Math.max(peak, Math.abs(v));
  const g = PEAK.pad / peak; for (const d of out) for (let n = 0; n < N; n++) d[n] *= g;
  return buf;
}

/* ---------- 操作の反応音 ---------- */
async function makeUi(src, seed) { await giveWay();
  const one = async (sec, play, peak = PEAK.ui) => { const ctx = offline(sec), k = tools(ctx, src, seed); play(k); { const r_ = await ctx.startRendering(); await giveWay(); return finish(r_, peak); } };
  const [pick, back, place] = await Promise.all([
    one(.8, k => { k.card(2, 0, .4, 0, 1.15); k.swish(0, .35, .22, 500, 2000, { q: 2.5, n: 901 }); k.tone('sine', .02, [[0, 196], [.25, 207.65]], [[.02, .16], [.5, 0]], { rv: .4 }); }),
    one(.5, k => { k.card(4, 0, .3, 0, .85); k.tone('sine', 0, [[0, 360], [.18, 200]], [[.006, .18], [.22, 0]], { rv: .25 }); }, PEAK.ui * .75),
    one(1.0, k => { k.clack(0, 1.6, 0, 360, .4); k.tone('sine', 0, [[0, 130], [.3, 52]], [[.006, .34], [.45, 0]], { rv: .35 }); k.grind(.01, [[.03, .3], [.35, 0]], [[0, 900], [.35, 300]], { n: 902 }); }),
  ]);
  return { pick, back, place };
}

async function build(T, lead, seed) {
  const ctx = offline(1), src = {};
  await irWarm();   // 残響の波形を先に、片耳ずつ作っておく
  await Promise.all(Object.entries(FILES).map(async ([key, f]) => {
    const res = await fetch(new URL('sfx/' + f, import.meta.url)); if (!res.ok) throw new Error('音が読めません ' + f);
    src[key] = await ctx.decodeAudioData(await res.arrayBuffer());
  }));
  const [a, ui] = await Promise.all([partA(src, T, lead, seed), makeUi(src, seed)]);
  const mixed = { a, ui, b: null, pad: await makePad(ctx, seed) };
  mixed.rest = partB(src, T, seed).then(b => (mixed.b = b)).catch(e => console.warn('召喚の効果音：', e.message));   // 選ぶ所までに出来ていればよい
  return mixed;
}

let audio = null;
const unlockAudio = () => { try { audio ||= (globalThis.__fxAudioCtx ||= new (window.AudioContext || window.webkitAudioContext)()); if (audio.state === 'suspended') audio.resume(); } catch { /* 音が使えない端末 */ } };

/** T＝部品の時刻表(ms)、lead＝前に付く発動モーションの長さ(ms)。
    play()＝最初から（または もう一度）、frame(演出の最初からのms, 札と出すマスを決めたか) を毎コマ、ui(種類) は操作のたび */
export function livingSound(T, lead) {
  const enabled = () => { try { return localStorage.getItem('gx-duel-sound') !== 'off'; } catch { return true; } };
  const seed = Math.floor(Math.random() * 900) + 1; // 開くたびに細かい散り方が変わる
  let mixed = null, failed = null;
  const ready = build(T, lead / 1000, seed).then(m => (mixed = m)).catch(e => { failed = e; console.warn('効果音：', e.message); return null; });
  const hold = lead + T.HOLD, bloom = lead + T.GY + 300;   // bloom＝持続音を重ね始める目安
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
    put(mixed.ui.pick, H0 + wait * .3); put(mixed.ui.back, H0 + wait * .55); put(mixed.ui.pick, H0 + wait * .75); put(mixed.ui.place, chosenAt);
    put(mixed.b, chosenAt);
    const r = await ctx.startRendering(), ch = [r.getChannelData(0), r.getChannelData(1)];
    let peak = 0, peakAt = 0, over = 0; for (const d of ch) for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > peak) { peak = v; peakAt = i / RATE; } if (v > .96) over++; }
    const level = Array.from({ length: Math.ceil(sec * 2) }, (_, n) => { let s = 0, q = 0; for (const d of ch) for (let i = n * RATE / 2 | 0; i < (n + 1) * RATE / 2 && i < d.length; i++) { s += d[i] * d[i]; q++; } return Math.round(Math.sqrt(s / Math.max(1, q)) * 100); });
    const top = b0 => { let m = 0; for (const d of [b0.getChannelData(0), b0.getChannelData(1)]) for (const v of d) m = Math.max(m, Math.abs(v)); return +m.toFixed(3); };
    // 繰り返しのつなぎ目：端どうしの段差と、ふだんの1サンプルの変化の最大を比べる
    const pd = mixed.pad.getChannelData(0); let step = 0; for (let i = 1; i < pd.length; i++) step = Math.max(step, Math.abs(pd[i] - pd[i - 1]));
    const rms = (from, len = .5) => { let s = 0, q = 0; for (const d of ch) for (let i = from * RATE | 0; i < (from + len) * RATE && i < d.length; i++) { s += d[i] * d[i]; q++; } return Math.round(Math.sqrt(s / Math.max(1, q)) * 100); };
    const L0 = lead / 1000, B0 = ms => chosenAt + (ms - T.HOLD) / 1000;
    const scenes = { 札: rms(.45), 暗くなる: rms(L0 + .3), 墓地: rms(L0 + T.GY / 1000 + .3), 扇: rms(L0 + T.FAN / 1000), 待ち: rms(H0 + wait * .85 - .4), お墓: rms(B0(T.GRAVE)), 周り: rms(B0(T.SUBS + 300)), 生え1: rms(B0(T.SPROUT), .5), 生え2: rms(B0(T.SPROUT + 620), .45), 生え3: rms(B0(T.SPROUT + 1180), .5), もぐる: rms(B0(T.SINK + 300)), 向き直る: rms(B0(T.TURN)), 決め: rms(B0(T.FIT - 50)), 余韻: rms(B0(T.FIT + 800)) };
    // 生える3段の間に、切れ目が聞こえるか（50msごとの大きさ）
    const steps = Array.from({ length: 36 }, (_, n) => rms(B0(T.SPROUT) + n * .05, .05));
    return { scenes, steps, peak: +peak.toFixed(3), peakAt: +peakAt.toFixed(2), hitAt: +(chosenAt + (T.FIT - T.HOLD) / 1000).toFixed(2), chosenAt: +chosenAt.toFixed(2), over, level, parts: { a: top(mixed.a), b: top(mixed.b), pad: top(mixed.pad) }, seam: +Math.abs(pd[0] - pd[pd.length - 1]).toFixed(4), step: +step.toFixed(4) };
  };
  return { play, stop, unlock: unlockAudio, frame, ui, ready, measure, buffers: () => mixed, state: () => ({ enabled: enabled(), armed, a: !!a, pad: !!pad, b: !!b, audio: audio?.state ?? null, failed: failed?.message ?? null }) };
}
