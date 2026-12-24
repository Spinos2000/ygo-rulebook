// 奈落の落とし穴の効果音（lab-45.html?card=pit 用・試作版）。素材は、すでに許可を得て取り込んである CC0 の録音（出どころは sfx/SOURCES.md）と、計算で作る音だけ。新しい素材は使っていない。
// ①地割れ：低く重い亀裂（亀裂が走る1本ごと）＋岩の砕けるカラカラ ②穴が開く低い轟音と、深い共鳴（残響つき） ③渦：回転に合わせて左右を回る風が、吸い込みで急加速して音程が上がる
// ④吸い込み開始で急ブレーキ→逆回転（風が一瞬沈んで、逆向きに回り出す） ⑤カードと破片が吸われる音 ⑥吸い切った後の静寂 ⑦穴が閉じる重い一撃（全体で一番大きい）
// 時刻は部品が出す cues（秒。演出の始まりから）と、前に付く発動モーションの長さ lead（秒）。1本の左右つき音へ混ぜて、一度に鳴らす。乱数は固定（毎回同じだが、鳴るたびに音が違う）
const RATE = 44100;
const FILES = { boom: '856174__brktkrgll__sub-rumble.mp3', whoosh: '446010__slavicmagic__backwards-whoosh.mp3', wind: '735350__vrymaa__wind-storm.mp3', rumble: '431390__epicdude959__short-increasing-rumble.mp3', suck: '453850__kyles__wind-suck.mp3', cards: '767310__hano-van-dalen__cards-dropping.mp3' };
const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

/** 録音の中の「札が当たる瞬間」を大きい順に拾う（秒） */
function onsets(buf, want = 8) {
  const d = buf.getChannelData(0), w = Math.round(buf.sampleRate * .01), list = [];
  for (let i = 0; i + w < d.length; i += w) { let p = 0; for (let j = i; j < i + w; j++) p = Math.max(p, Math.abs(d[j])); list.push({ t: i / buf.sampleRate, p }); }
  const picked = [];
  for (const x of [...list].sort((a, b) => b.p - a.p)) { if (picked.every(y => Math.abs(y.t - x.t) > .3)) picked.push(x); if (picked.length >= want) break; }
  return picked.map(x => Math.max(0, x.t - .012));
}

// 重い音の計算の合間に、画面へ道を譲る（ガイドの「次へ」で0.3秒超の止まり・161番。音は同じ）。1つずつ順に並ぶ
let giveTail = Promise.resolve();
const frameYield = () => new Promise(ok => { let d = false; const go = () => { if (!d) { d = true; ok(); } }; requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 120); });
const giveWay = () => (giveTail = giveTail.then(frameYield));

async function mix(c, lead) {
  const SEC = lead + c.end + 1.6;
  const ctx = new OfflineAudioContext(2, Math.ceil(SEC * RATE), RATE), src = {};
  await Promise.all(Object.entries(FILES).map(async ([k, f]) => {
    const res = await fetch(new URL('sfx/' + f, import.meta.url)); if (!res.ok) throw new Error('音が読めません ' + f);
    src[k] = await ctx.decodeAudioData(await res.arrayBuffer());
  }));
  await giveWay();
  const bus = ctx.createBiquadFilter(); bus.type = 'lowpass'; bus.frequency.value = 9000; bus.connect(ctx.destination); // 耳に痛い高音を削る
  // 深い共鳴のための残響（計算で作ったインパルス：低い音が長く残り、高い音は早く消える）。rv＝送る量
  const verb = ctx.createConvolver(), vbuf = ctx.createBuffer(2, Math.ceil(2.6 * RATE), RATE);
  for (let ch = 0; ch < 2; ch++) { const d = vbuf.getChannelData(ch); let seed = 777 + ch * 31, lp = 0; for (let i = 0; i < d.length; i++) { seed = (seed * 48271) % 2147483647; const n = seed / 1073741824 - 1, k = .6 * Math.exp(-i / (RATE * .9)) + .06; lp += (n - lp) * k; d[i] = lp * Math.exp(-i / (RATE * .75)) * (i < 800 ? i / 800 : 1); } }
  verb.buffer = vbuf; const wet = ctx.createGain(); wet.gain.value = .55; verb.connect(wet).connect(bus);
  await giveWay();
  const E = t => lead + t;
  const toBus = (node, rv = 0) => { node.connect(bus); if (rv > 0) { const r = ctx.createGain(); r.gain.value = rv; node.connect(r).connect(verb); } };
  const ramp = (param, pts, at, scale = 1) => { param.setValueAtTime(pts[0][1] * scale, at + pts[0][0]); for (const [t, v] of pts.slice(1)) param.linearRampToValueAtTime(v * scale, at + t); };

  /** 録音を1回鳴らす。env＝[秒, 大きさ]、pan＝[秒, -1〜1]、lp＝こもり具合（[秒, Hz] の並びも可）、rate＝再生速度の変化（[秒, 倍率] の並び＝風が吸われて音程が上がる）、rv＝残響 */
  const cue = (name, at, { from = 0, to, speed = 1, rate, lp = 12000, hp = 20, env, pan = [[0, 0]], rv = 0 }) => {
    const buf = src[name], sr = buf.sampleRate, a = from * sr | 0, top = rate ? Math.max(...rate.map(r => r[1])) : speed;
    const b = Math.min(buf.length, (to ?? buf.duration) * sr | 0);
    let peak = 1e-6; for (let ch = 0; ch < buf.numberOfChannels; ch++) { const d = buf.getChannelData(ch); for (let i = a; i < b; i++) peak = Math.max(peak, Math.abs(d[i])); }
    const s = ctx.createBufferSource(); s.buffer = buf;
    if (rate) { s.playbackRate.setValueAtTime(rate[0][1], at); for (const [t, v] of rate.slice(1)) s.playbackRate.linearRampToValueAtTime(v, at + t); } else s.playbackRate.value = speed;
    const low = ctx.createBiquadFilter(); low.type = 'lowpass'; if (Array.isArray(lp)) ramp(low.frequency, lp, at); else low.frequency.value = lp;
    const high = ctx.createBiquadFilter(); high.type = 'highpass'; high.frequency.value = hp;
    const g = ctx.createGain(), p = ctx.createStereoPanner(), len = (b - a) / sr / (rate ? 1 : speed);
    g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at);
    for (const [t, v] of env) g.gain.linearRampToValueAtTime(v / peak, at + Math.min(t, len));
    p.pan.setValueAtTime(pan[0][1], 0); for (const [t, v] of pan) p.pan.linearRampToValueAtTime(v, at + t);
    s.connect(low).connect(high).connect(g).connect(p); toBus(p, rv); s.start(at, from, Math.min((b - a) / sr, (env[env.length - 1][0] + .05) * top));
  };
  /** 計算で作る低い音：freq＝[[秒, Hz], …]（指数で変化）、gain＝[[秒, 大きさ], …] */
  const tone = (type, at, freq, gain, { pan = 0, rv = 0 } = {}) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner(), end = at + gain[gain.length - 1][0];
    o.type = type; o.frequency.setValueAtTime(freq[0][1], at); for (const [t, v] of freq.slice(1)) o.frequency.exponentialRampToValueAtTime(v, at + t);
    g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at); for (const [t, v] of gain) g.gain.linearRampToValueAtTime(v, at + t);
    p.pan.value = pan; o.connect(g).connect(p); toBus(p, rv); o.start(at); o.stop(end + .02);
  };
  /** ざらっとした雑音の一瞬（岩の割れ・打撃のあたま）。decay＝消え方、lpHz・hpHz＝帯域 */
  const noise = (at, len, vol, lpHz, hpHz = 80, { pan = 0, rv = 0, decay = .3, seed } = {}) => {
    const buf = ctx.createBuffer(1, Math.ceil(len * RATE), RATE), d = buf.getChannelData(0); let sd = (seed ?? (at * 1000 | 0)) + 3;
    for (let i = 0; i < d.length; i++) { sd = (sd * 48271) % 2147483647; d[i] = (sd / 1073741824 - 1) * Math.exp(-i / (RATE * len * decay)); }
    const s = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), hp = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner();
    s.buffer = buf; lp.type = 'lowpass'; lp.frequency.value = lpHz; hp.type = 'highpass'; hp.frequency.value = hpHz; g.gain.value = vol; p.pan.value = pan;
    s.connect(lp).connect(hp).connect(g).connect(p); toBus(p, rv); s.start(at);
  };
  /** 重い衝撃：低い「ドン」＋打撃＋低い録音の重み。k＝強さ、pitch＝音の高さ */
  const impact = (at, k, { pan = 0, pitch = 1, rv = .35 } = {}) => {
    tone('triangle', at, [[0, 190 * pitch], [.4, 62 * pitch]], [[.008, .34 * k], [.7, 0]], { pan, rv });
    tone('sine', at, [[0, 98 * pitch], [.7, 36 * pitch]], [[.01, .46 * k], [1.2, 0]], { pan, rv });
    tone('sine', at, [[0, 58 * pitch], [1.0, 30 * pitch]], [[.015, .32 * k], [1.6, 0]], { pan, rv });
    noise(at, .1, .5 * k, 3600, 140, { pan, rv: rv * .5 });
    cue('boom', at, { to: .95, speed: 1.4 * pitch, hp: 45, lp: 1500, env: [[.01, .3 * k], [.85, 0]], pan: [[0, pan]], rv });
  };
  // 岩のかけらが当たる「カッ」：高さも長さも毎回違う
  const clack = (at, v, pan, f0 = 700, rv = .25) => { const f = f0 * (.7 + H(at * 97) * 1.2);
    tone('triangle', at, [[0, f], [.05, f * .62]], [[.002, .06 * v], [.05 + H(at * 53) * .05, 0]], { pan, rv });
    noise(at, .03 + H(at * 31) * .03, .3 * v, 3800 + H(at * 11) * 2500, 500, { pan, rv: rv * .5, decay: .35 }); };

  // 乾いた「パキッ」：氷や岩が細かく割れる短い高め音（高さ・長さ・音量・左右は毎回違う）。たまに2連
  const pak = (at, v, pan, k) => { const f = 2100 + H(k * 3.1 + 1) * 3600, len = .008 + H(k * 1.7 + 2) * .02;
    noise(at, len, .5 * v, 9500, 1900 + H(k + 5) * 900, { pan, rv: .12, decay: .3, seed: k * 131 + 17 });
    tone('triangle', at, [[0, f], [len * 1.6, f * (.45 + H(k + 7) * .2)]], [[.001, .06 * v], [len * 1.8 + .004, 0]], { pan, rv: .1 });
    if (H(k * 2.3 + 9) < .3) { const d = .014 + H(k + 11) * .03; noise(at + d, len * .8, .3 * v, 8500, 2400, { pan: pan * .9, rv: .1, decay: .3, seed: k * 131 + 99 }); } };
  const hits = onsets(src.cards), hit = (n, at, vol, x, speed = 1) => { const from = hits[n % hits.length]; cue('cards', at, { from, to: from + .26, speed, lp: 7000, hp: 90, env: [[.004, vol], [.12, vol * .6], [.26 / speed, 0]], pan: [[0, x]] }); };

  // ── 札を置く（発動モーションの小さな置き音）
  hit(0, .84, .38, -.2, .95);

  // ── 闇が降りる（0.15〜0.7秒）：低い持続音が静かに育つ
  { const a = E(.1), len = c.open - .1 + .6;
    for (const [type, hz, vol] of [['sine', 41.2, .1], ['sine', 61.7, .06], ['triangle', 82.4, .03]]) tone(type, a, [[0, hz * .92], [len * .6, hz], [len, hz * 1.02]], [[.6, vol * .5], [len * .5, vol], [len * .9, vol * 1.5], [len, 0]], { rv: .5 });
    cue('rumble', a, { speed: .7, lp: 480, hp: 36, env: [[.8, .1], [c.crack - .1, .16], [c.crack + .4, .1]], pan: [[0, -.2], [.9, .2]], rv: .3 }); }

  // ── ①地割れ：亀裂が走る1本ごとに、低い裂ける音と岩の砕ける音（乱数で毎回違う）
  c.arms.forEach((a, i) => {
    const at = E(a.t), main = a.main, v = main ? 1 : .55, f = main ? 1 : 1.35;
    tone('sine', at, [[0, (96 + H(i + 1) * 40) * f], [.5, 38 * f]], [[.012, .34 * v], [.55, 0]], { pan: a.x * .8, rv: .4 });
    noise(at, .22 + H(i + 2) * .12, .5 * v, 1900 + H(i + 3) * 1200, 110, { pan: a.x * .8, rv: .3, decay: .45, seed: i * 977 });
    cue('boom', at, { from: .5 + H(i + 4) * 2.2, to: 1.7 + H(i + 4) * 2.2, speed: 1.5 + H(i + 5) * .5, hp: 45, lp: 900 + H(i + 6) * 500, env: [[.012, .26 * v], [.5, 0]], pan: [[0, a.x * .8]], rv: .3 });
    // 走る間、岩の裂ける細かい音（間隔も大きさもばらばら）
    for (let t = .04, n = 0; t < a.dur; n++, t += .03 + H(i * 17 + n) * .07) clack(at + t, (.25 + H(i * 31 + n) * .75) * v, a.x * .8 + (H(i * 7 + n) - .5) * .6, 520 + H(i * 5 + n) * 500, .3);
  });
  // パキパキ：亀裂の先端が伸びる間（走り始めは速く、終わりへ向けて間引く）、1本ごとに細かい破裂音を連続で。先端が進むにつれて左右の位置も動く
  c.arms.forEach((a, i) => { const main = a.main, dir = H(i + 120) < .5 ? -1 : 1;
    for (let t = .01, n = 0; t < a.dur; n++) { const u = t / a.dur, k = i * 100 + n, lift = Math.sin(Math.PI * Math.min(1, u * .92 + .04)) ** .6;
      pak(E(a.t + t), (main ? 1 : .65) * (.25 + .75 * H(k + 130)) * (.45 + .55 * lift), clamp(a.x * .8 + dir * (u - .5) * .5 + (H(k + 131) - .5) * .5, -1, 1), k);
      t += (.022 + H(k + 132) * .05) * (.7 + .9 * u) * (H(k + 133) < .12 ? 2.8 : 1); } });
  // 亀裂が全部走り終わるまで、低く長い「ゴゴゴ…」
  cue('rumble', E(c.crack), { speed: .62, lp: 700, hp: 38, env: [[.5, .2], [c.open - c.crack - .3, .5], [c.open - c.crack + .3, .42]], pan: [[0, -.3], [.7, .3], [1.4, -.2], [1.9, .1]], rv: .45 });

  await giveWay();
  // ── 岩の砕け：地面の板が割れて傾き、沈む「ズズッ」と、石片が穴の中へ落ちる「カラカラ…」（落ちるほどこもる）
  c.slabs.forEach((s, i) => { const at = E(s.t), v = .55 + H(i + 41) * .5;
    noise(at, .3, .38 * v, 900 + H(i + 42) * 500, 70, { pan: s.x * .8, rv: .4, decay: .5, seed: i * 311 });
    tone('sine', at, [[0, 72 + H(i + 43) * 30], [.35, 40]], [[.03, .1 * v], [.4, 0]], { pan: s.x * .8, rv: .4 }); });
  c.debris.forEach((d, i) => { const at = E(d.t - .45);
    clack(at, .5 + d.v * .5, d.x * .8, 900);
    for (let k = 1; k < 4; k++) { const tk = at + k * (.12 + H(i * 9 + k) * .1) * (1 + k * .3); noise(tk, .05, (.16 - k * .03) * (.5 + d.v), 2600 / k, 300 / k, { pan: d.x * .6, rv: .5, decay: .35, seed: i * 53 + k }); } });

  await giveWay();
  // ── ②穴が開く（0.7秒〜）：低い轟音が開き始め、2.0秒で最大。深い共鳴が穴の間じゅう残る
  cue('boom', E(c.open0), { speed: .75, hp: 28, lp: 700, env: [[.9, .18], [c.open - c.open0, .5], [c.open - c.open0 + .4, 0]], rv: .5 });
  { const at = E(c.open);
    impact(at, 1.1, { pitch: .85, rv: .6 });
    tone('sine', at, [[0, 118], [.9, 33], [3, 26]], [[.012, .5], [.5, .4], [1.6, .22], [3.2, 0]], { rv: .7 });
    tone('sine', at, [[0, 236], [.8, 58]], [[.01, .22], [.6, 0]], { rv: .5 });
    noise(at, .5, .6, 2400, 60, { rv: .5, decay: .35, seed: 4242 });
    cue('boom', at, { speed: .78, hp: 26, env: [[.01, .8], [1.2, .42], [2.8, 0]], rv: .6 });
    cue('boom', at, { speed: 2.1, hp: 110, lp: 1500, env: [[.01, .36], [.5, .14], [1.1, 0]], rv: .4 }); }
  // 穴が開いている間の深い共鳴：低い3音がゆっくりうねり（わずかにずれて唸る）、吸い込みに向かって育つ。吸い切ったところで途切れる
  { const a = E(c.open + .15), z = E(c.eat1), len = z - a;
    for (const [type, hz, vol, det] of [['sine', 41.2, .14, 1], ['sine', 41.9, .11, -1], ['sine', 61.7, .08, 1], ['sine', 82.4, .05, -1], ['triangle', 123.5, .025, 1]]) {
      const sw = []; for (let t = .6, n = 0; t < len - .5; n++, t += .55) sw.push([t, vol * (.7 + .5 * H(n * 13 + hz | 0)) * (.75 + .6 * clamp((t - 1) / (c.pull - c.open - .6)))]);
      tone(type, a, [[0, hz * .95], [len * .6, hz * (1 + .02 * det)], [len, hz * .9]], [[.5, vol * .6], ...sw, [len - .25, vol * 1.5], [len, 0]], { rv: .7 }); } }

  // ── 穴の縁で震えるカード（2.9〜3.3秒）：低くきしむ音と、札の震える細かい音
  { const a = E(c.shake), len = c.pull - c.shake + .2;
    tone('sawtooth', a, [[0, 52], [len, 66]], [[.2, .012], [len * .8, .035], [len, 0]], { rv: .3 });
    for (let t = 0, n = 0; t < len; n++, t += .05 + H(n + 71) * .07) hit(n + 3, a + t, .035 + .1 * (t / len) * H(n + 72), (H(n + 73) - .5) * .3, 1.5 + H(n + 74) * .4); }

  await giveWay();
  // ── ③④渦の風：回転に合わせて左右を回り、吸い込みで急加速して音程が上がる。吸い込み開始(3.1秒)で急ブレーキ→逆回転
  const panAt = (t0, t1, k = .85) => { const out = []; for (let t = t0; t <= t1 + 1e-6; t += .05) out.push([t - t0, Math.sin(c.rot(t) * 1.1) * k]); return out; };
  const spd = t => Math.abs(c.rot(t + .05) - c.rot(t - .05)) / .1; // 回転の速さ（演出と同じ式）
  { const a0 = c.open0 - .1, a1 = c.eat1 + .2, len = a1 - a0, pts = Array.from({ length: Math.ceil(len / .1) + 1 }, (_, n) => a0 + n * .1);
    // 風の主役：速さに合わせて強さ・音程・こもりが変わる。ブレーキの瞬間は一度沈む
    const lerpPts = f => pts.map(t => [t - a0, f(t)]);
    const brake = t => 1 - .75 * Math.exp(-(((t - c.ts - .2) / .2) ** 2));
    const eat = t => 1 - clamp((t - c.eat0) / (c.eat1 - c.eat0));
    cue('wind', E(a0), { from: 30, to: 38, rate: lerpPts(t => .7 + Math.min(1.1, spd(t) * .1) * (t < c.ts ? 1 : 1.25)), lp: lerpPts(t => 650 + Math.min(4200, spd(t) * 350)), hp: 55,
      env: lerpPts(t => (.1 + .75 * clamp((spd(t) - 1) / 8) ** .8 + .2 * clamp((t - a0) / 2)) * brake(t) * (t < c.eat0 ? 1 : eat(t) ** 1.6)), pan: panAt(a0, a1), rv: .35 });
    // 吸われる風の層（高い方）：吸い込み開始から一気に立ち上がり、音程がぐんぐん上がる
    const b0 = c.ts + .25, b1 = c.vanish + .1;
    cue('suck', E(b0), { rate: [[0, .85], [(b1 - b0) * .5, 1.5], [b1 - b0, 1.9]], lp: [[0, 2200], [b1 - b0, 7000]], hp: 150,
      env: [[.4, .4], [(b1 - b0) * .5, 1], [(b1 - b0) * .82, 2.8], [b1 - b0, 0]], pan: panAt(b0, b1, .95).map(([t, p]) => [t, -p]), rv: .25 });
    cue('wind', E(b0), { from: 20, to: 26, rate: [[0, 1], [b1 - b0, 1.7]], lp: [[0, 3000], [b1 - b0, 6500]], hp: 360, env: [[.5, .22], [(b1 - b0) * .8, .75], [b1 - b0, 0]], pan: panAt(b0, b1, .9), rv: .2 }); }
  // 急ブレーキ：回転が止まりかける所の、低く沈む音と逆向きの風切り（ここから逆回転）
  { const at = E(c.ts);
    cue('whoosh', at - src.whoosh.duration / .9 + .32, { speed: .9, lp: 5000, hp: 110, env: [[.55, .6], [src.whoosh.duration / .9 - .04, .8], [src.whoosh.duration / .9, 0]], pan: [[0, .5], [.9, -.1]], rv: .3 });
    tone('sine', at + .05, [[0, 150], [.5, 42]], [[.02, .3], [.55, 0]], { rv: .5 });
    cue('whoosh', at + c.tr * .5, { speed: 1.25, lp: 7500, hp: 260, env: [[.15, .5], [.5, 0]], pan: [[0, -.7], [.5, .7]], rv: .3 }); } // 逆向きに回り出す

  await giveWay();
  // ── ⑤吸い込み（3.3〜4.7秒）：低い唸りが急に強まり、カードが縁から傾いて穴へ沈み、石や火の粉が吸われる
  { const a = E(c.pull - .15), len = c.vanish - c.pull + .25;
    for (const [type, hz, vol] of [['sawtooth', 55, .06], ['sawtooth', 110.6, .045], ['triangle', 221, .03]]) tone(type, a, [[0, hz], [len, hz * 1.35]], [[.35, vol * .6], [len * .75, vol * 1.5], [len - .1, vol * 1.1], [len, 0]], { rv: .3 });
    cue('rumble', a, { speed: .9, lp: 900, hp: 45, env: [[.4, .2], [len * .7, .5], [len, 0]], pan: [[0, -.2], [len, .2]], rv: .3 });
    cue('boom', a, { speed: 1.2, hp: 50, lp: 800, env: [[.3, .25], [len * .8, .55], [len, 0]], rv: .35 }); }
  // 揺れの重い脈動（吸い込みの終盤ほど強く）
  for (let t = c.pull + .1, n = 0; t < c.vanish - .1; n++, t += .38 - .2 * clamp((t - c.pull) / (c.vanish - c.pull))) impact(E(t), .1 + .4 * clamp((t - c.pull) / (c.vanish - c.pull)) ** 1.5, { pan: (H(n + 31) - .5) * .5, pitch: .8 + H(n + 32) * .3, rv: .4 });
  // 札が消える瞬間に向かって吸い込まれる音（1回）
  { const len = src.whoosh.duration / .85; cue('whoosh', E(c.vanish - len + .05), { speed: .85, lp: 6500, hp: 100, env: [[len * .75, .75], [len - .03, .85], [len, 0]], pan: [[0, c.hole * .5], [len, c.hole * .2]], rv: .3 }); }
  // 吸われて除外へ向かう光の粒：低い小さなきらめき（高さがばらばら）
  c.glints.forEach((g, i) => { const at = E(g.t), f = 520 + H(i + 61) * 900, p = g.ban ? c.ban * .7 : g.x * .6;
    tone('sine', at, [[0, f], [.5, f * (g.ban ? 1.5 : .6)]], [[.01, .035 + H(i + 62) * .03], [.5 + H(i + 63) * .3, 0]], { pan: p, rv: .5 }); });

  // ── 札が消える：深く「ずしん」と沈む（画面が重く揺れる瞬間）。ここで風は吸い切られて細くなっていく
  impact(E(c.vanish), .95, { pitch: .8, rv: .6 });
  // 吸い切ったあとの静寂：渦の風も共鳴も切れ、残響だけが低く漂う
  await giveWay();
  // ── ⑦穴が閉じる重い一撃（5.0秒）：全体で一番大きい。13本の亀裂がずれて閉じる細かな音も
  { const at = E(c.close);
    impact(at, 1.35, { pitch: .72, rv: .75 });
    tone('sine', at, [[0, 130], [1.0, 30], [3.2, 24]], [[.01, .62], [.5, .5], [1.8, .26], [3.4, 0]], { rv: .8 });
    tone('sine', at, [[0, 66], [1.3, 28], [3.2, 22]], [[.02, .45], [1.0, .32], [3.5, 0]], { rv: .8 });
    tone('triangle', at, [[0, 74], [1.6, 28]], [[.02, .3], [.9, .18], [2.3, 0]], { rv: .6 });
    noise(at, .4, .85, 4200, 60, { rv: .6, decay: .3, seed: 9090 });
    cue('boom', at, { speed: .78, hp: 26, env: [[.01, .9], [1.3, .45], [3, 0]], rv: .7 });
    cue('boom', at, { speed: 2.2, hp: 110, lp: 1600, env: [[.01, .42], [.5, .16], [1.2, 0]], rv: .45 });
    cue('wind', at + .05, { from: 56, to: 59, speed: .8, lp: 1300, hp: 70, env: [[.2, .28], [1.2, .2], [2.8, 0]], pan: [[0, -.4], [1.4, .4], [2.8, 0]], rv: .4 });
    for (let i = 0; i < 13; i++) { const t = at + .02 + i * .028 + H(i + 91) * .03; clack(t, .6 + H(i + 92) * .5, (H(i + 93) - .5) * 1.6, 380, .4); noise(t, .12, .22, 1500, 90, { pan: (H(i + 94) - .5) * 1.2, rv: .4, decay: .4, seed: i * 71 + 5 }); } }
  // 閉じたあとの余波（6.0秒）：小さな地鳴りと、石が落ち着く音
  impact(E(c.close + 1.0), .32, { pitch: 1, rv: .6 });
  for (let i = 0; i < 7; i++) clack(E(c.close + .6 + i * (.1 + H(i + 95) * .18)), .22 + H(i + 96) * .3, (H(i + 97) - .5) * 1.4, 650, .5);
  cue('rumble', E(c.close + .2), { speed: .55, lp: 380, hp: 32, env: [[.5, .16], [1.5, .1], [2.6, 0]], pan: [[0, -.2], [2.6, .2]], rv: .5 });
  // ── 罠が墓地へ入る（5.9〜7.5秒）：札の小さな置き音
  hit(2, E(c.end - .18), .34, c.gy * .8, .95);
  hit(4, E(c.end - .05), .12, c.gy * .8, 1.25);

  await giveWay();
  const out = await ctx.startRendering(), ch = [out.getChannelData(0), out.getChannelData(1)];
  // 吸い切ったあとの静寂（eat1〜close）：渦の風・共鳴の尾を強めに抑える（重い一撃の直前を静かにして、一撃を際立たせる）
  { const a = E(c.vanish + .1) * RATE | 0, b = E(c.close) * RATE | 0, f = E(c.eat1 - .02) * RATE | 0; for (const d of ch) for (let i = a; i < b && i < d.length; i++) d[i] *= i < f ? 1 - (i - a) / (f - a) * .94 : .06; }
  await giveWay();
  // 大きさをそろえて、山はやわらかく抑える（一番大きいのは穴が閉じる一撃）
  const cz = E(c.close) * RATE | 0;
  for (const d of ch) for (let i = 0; i < d.length; i++) { const k = .6 + .5 * clamp((i - cz + 1800) / 3000) , u = d[i] * k, a = Math.abs(u); d[i] = a < .6 ? u : Math.sign(u) * (.6 + .32 * Math.tanh((a - .6) / .32)); }
  await giveWay();
  let peak = 0; for (const d of ch) for (const v of d) peak = Math.max(peak, Math.abs(v));
  if (peak > .94) { const g = .94 / peak; for (const d of ch) for (let i = 0; i < d.length; i++) d[i] *= g; peak = .94; } // 音割れを避ける
  await giveWay();
  const level = Array.from({ length: Math.ceil(SEC * 2) }, (_, n) => ch.map(d => { let s = 0, q = 0; for (let i = n * RATE / 2 | 0; i < (n + 1) * RATE / 2 && i < d.length; i++) { s += d[i] * d[i]; q++; } return Math.round(Math.sqrt(s / Math.max(1, q)) * 100); }));
  return { buffer: out, peak, level, sec: SEC };
}

let audio = null;
export function unlockPit() { try { audio ||= (globalThis.__fxAudioCtx ||= new (window.AudioContext || window.webkitAudioContext)()); if (audio.state === 'suspended') audio.resume(); } catch { /* 音が使えない端末 */ } }
/** mirrorSound と同じ使い方。play には「演出の最初（発動モーションの始まり）からの経過ミリ秒」を返す関数を渡す */
export function pitSound(cues, lead) {
  const enabled = () => { try { return localStorage.getItem('gx-duel-sound') !== 'off'; } catch { return true; } };
  let mixed = null, failed = null, playing = null, token = 0;
  const ready = mix(cues, lead).then(m => { mixed = m; return m; }).catch(e => { failed = e; console.warn('効果音：', e.message); return null; });
  const stop = () => { token++; if (playing) { try { playing.stop(); } catch { /* もう止まっている */ } playing.disconnect(); playing = null; } };
  const unlock = unlockPit;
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
  return { play, stop, unlock, ready, buffer: () => mixed?.buffer, state:() => ({ enabled: enabled(), playing: !!playing, audio: audio?.state ?? null, failed: failed?.message ?? null }) };
}
