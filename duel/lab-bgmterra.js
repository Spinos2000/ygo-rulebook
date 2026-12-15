// テラ・フォーミングの曲（lab-45.html?card=terra 用・試作版）。曲が主役。鳴らし口と「BGM オン／オフ」は lab-bgm.js、
// 残響と和音の道具は効果音（lab-sfxterra.js）と同じものを使う（同じ響きの中で鳴らす）。録音は使わず、全部計算で作る。
// ニ長調のリディア（D E F# G# A B C#）・ゆっくり。ガラスのような旋律、水の波紋のようなハープ、透き通る和音、息のような歌声。
// 3本に分けて作る：
//   intro（始まり〜選べるまで）：静かな和音 → 荒れた星で陰る → 蘇りで波紋が昇る → 緑と青が広がる所で曲がふくらんで満ちる（旋律が入る）
//   loop （選んでいる間）      ：4つの和音を14.4秒でひとめぐり。つなぎ目なし
//   after（選んだ後）          ：昇る → 完全復活で満ちる → 細く昇る → 散る → 集まる → 札が結ぶ所で戻り、決めの句は置かずに静かに消える
import { bgmChannel, bgmToggle } from './lab-bgm.js?v=20261212180000';
import { RATE, TAU, kit, finish, offline, choir, deep, clamp } from './lab-sfxterra.js?v=20261209770002';

const PEAK = { intro: .68, loop: .34, after: .68 };   // 効果音（.28）と足しても 0.96 を超えない
const SEMI = { C: 0, 'C#': 1, D: 2, E: 4, 'F#': 6, G: 7, 'G#': 8, A: 9, B: 11 };
const hz = name => { const m = /^([A-G]#?)(\d)$/.exec(name); return 440 * 2 ** ((SEMI[m[1]] + (Number(m[2]) + 1) * 12 - 69) / 12); };
const notes = s => s.split(' ').map(hz);

/** 曲を並べる道具。効果音と同じ kit（同じ残響）を使う */
function studio(sec) {
  const ctx = offline(sec), none = ctx.createBuffer(1, 64, RATE), k = kit(ctx, { cards: none }, 7);
  // ガラスの旋律：角の無い立ち上がり、あとから揺れがかかる
  const lead = (at, note, len, vol, pan = -.12) => {
    const f = hz(note), g = ctx.createGain(), end = at + len + .8, p = k.panner(pan);
    g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + .2); g.gain.linearRampToValueAtTime(vol * .72, at + len); g.gain.linearRampToValueAtTime(0, end);
    for (const [mul, amp, det] of [[1, .62, -3], [1, .46, 4], [2, .12, 2], [3, .035, 0]]) {
      const o = ctx.createOscillator(), a = ctx.createGain(), v = ctx.createOscillator(), vg = ctx.createGain(); o.frequency.value = f * mul; o.detune.value = det; a.gain.value = amp;
      v.frequency.value = 4.7 + det * .05; vg.gain.setValueAtTime(0, 0); vg.gain.setValueAtTime(0, at + .28); vg.gain.linearRampToValueAtTime(f * mul * .0045, at + .75); v.connect(vg).connect(o.frequency);
      o.connect(a).connect(g); o.start(at); v.start(at); o.stop(end + .02); v.stop(end + .02);
    }
    g.connect(p); k.toBus(p, .85);
  };
  // 水の波紋：ハープのような爪弾き（やわらかい）
  const ripple = (at, note, vol, pan = 0) => {
    const f = typeof note === 'number' ? note : hz(note);
    k.tone('sine', at, [[0, f]], [[.01, vol], [.16, vol * .44], [.55, vol * .17], [1.3, 0]], { pan, rv: .75 });
    k.tone('sine', at, [[0, f * 2.003]], [[.008, vol * .22], [.3, 0]], { pan: pan * .6, rv: .6 });
    k.tone('triangle', at, [[0, f * .5]], [[.014, vol * .12], [.4, 0]], { pan, rv: .5 });
  };
  const run = (at, step, names, vol, { sway = .55, lift = 0 } = {}) => names.split(' ').forEach((n, i) => ripple(at + i * step, n, vol * (1 + lift * i), Math.sin(i * 1.9) * sway));
  // 歌声「あー」：口の響きを持たせた合唱（曲がふくらむ所だけ）
  const ah = (at, names, vol, { attack = .5, hold = .6, release = 1.6 } = {}) => notes(names).forEach((f, i) => {
    const amps = Array.from({ length: 14 }, (_, n) => { const x = f * (n + 1); if (x > 4200) return 0; return [[660, 130, 1], [1080, 150, .5], [2700, 280, .1]].reduce((s, [F, B, a]) => s + a / (1 + ((x - F) / B) ** 2), .04) / (n + 1) ** .6; });
    const imag = new Float32Array(15); amps.forEach((a, n) => { imag[n + 1] = a; });
    const wave = ctx.createPeriodicWave(new Float32Array(15), imag), g = ctx.createGain(), p = k.panner((i % 2 ? 1 : -1) * (.3 + i * .18)), end = at + attack + hold + release;
    g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + attack); g.gain.linearRampToValueAtTime(vol * .8, at + attack + hold); g.gain.linearRampToValueAtTime(0, end);
    for (const d of [-1, 1]) { const o = ctx.createOscillator(), v = ctx.createOscillator(), vg = ctx.createGain(); o.setPeriodicWave(wave); o.frequency.value = f * (1 + d * .004); v.frequency.value = 4.4 + d * .3 + i * .17; vg.gain.value = f * .005; v.connect(vg).connect(o.frequency); o.connect(g); o.start(at); v.start(at); o.stop(end + .02); v.stop(end + .02); }
    g.connect(p); k.toBus(p, 1);
  });
  const pad = (at, names, vol, o = {}) => choir(k, at, notes(names), vol, { open: 2600, wave: .35, ...o });
  return { ctx, k, lead, ripple, run, ah, pad, bass: (at, note, vol, a, h, r) => deep(k, at, hz(note), vol, a, h, r) };
}

/* ---------- intro：始まり〜選べるようになるまで（秒は演出の最初から） ---------- */
async function makeIntro(T, lead) {
  const E = ms => lead + ms / 1000, s = studio(E(T.HOLD) + 2.8), burst = E(T.BURST) + .12, seed = E(T.SEED);
  // 静かな宇宙
  s.pad(.25, 'D3 A3 E4', .09, { attack: 1.1, hold: .3, release: 1.0, from: 300, open: 1400 }); s.bass(.25, 'D2', .06, 1.0, .5, 1.0);
  s.ripple(.95, 'A4', .05, -.4); s.ripple(1.85, 'E5', .035, .45);
  // 荒れた星：陰る
  s.pad(E(T.BORN), 'B2 F#3 C#4 D4', .11, { attack: .65, hold: .35, release: .8, from: 300, open: 1200 }); s.bass(E(T.BORN), 'B2', .05, .6, .4, .8);
  s.lead(E(T.BORN) + .35, 'F#4', .8, .045, -.25);
  // 蘇り：波紋が昇りながら速くなる
  s.pad(seed - .1, 'G3 B3 F#4 C#5', .12, { attack: .65, hold: .2, release: .5, from: 400, open: 2400 }); s.bass(seed - .1, 'G2', .07, .5, .3, .4);
  ['G3', 'B3', 'D4', 'F#4', 'G4', 'B4', 'D5', 'F#5', 'A5', 'C#6'].reduce((at, n, i) => { s.ripple(at, n, .05 + i * .006, Math.sin(i * 1.7) * .55); return at + .19 - i * .012; }, seed);
  s.pad(seed + .6, 'A3 C#4 E4 B4', .13, { attack: .7, hold: 0, release: .35, from: 500, open: 3200 });
  // 緑と青が広がる：曲がふくらんで満ちる
  s.bass(burst - .2, 'D2', .17, .35, 1.1, 1.8);
  s.pad(burst - .22, 'D3 A3 D4 F#4 A4 C#5 E5', .27, { attack: .36, hold: 1.0, release: 2.2, from: 700, open: 4200, close: 1200, spread: .95 });
  s.ah(burst - .15, 'F#4 A4 D5', .036, { attack: .42, hold: .8, release: 1.7 });
  s.run(burst + .05, .15, 'D4 A4 C#5 E5 F#5 A5 F#5 E5 C#5 A4 E5 F#5 A5 C#6', .06);
  [[0, 'F#5', .85], [.9, 'A5', .8], [1.8, 'G#5', .7], [2.55, 'E5', .75]].forEach(([t, n, len]) => s.lead(burst + .02 + t, n, len, .13));
  s.pad(burst + 1.7, 'D3 B3 E4 G#4', .12, { attack: .6, hold: .4, release: 1.4 });
  return finish(await s.ctx.startRendering(), PEAK.intro, 1.8);
}

/* ---------- loop：選んでいる間 ---------- */
const BAR = 3.6, LEN = BAR * 4;
async function makeLoop() {
  const s = studio(LEN + 4.4);
  [['D3 A3 F#4 C#5', 'D2', 'D4 A4 C#5 E5 F#5 E5 C#5 A4'], ['D3 B3 E4 G#4', 'D2', 'D4 G#4 B4 E5 G#5 E5 B4 G#4'],
    ['B2 F#3 D4 A4 C#5', 'B2', 'B3 F#4 A4 C#5 D5 C#5 A4 F#4'], ['G2 D3 B3 F#4 C#5', 'G2', 'G3 D4 F#4 B4 C#5 B4 F#4 D4']].forEach(([chord, low, arp], i) => {
    const at = i * BAR;
    s.pad(at, chord, .14, { attack: .9, hold: BAR - 1.0, release: 1.2, from: 600, open: 2400, close: 1000 });
    s.bass(at, low, .07, .8, BAR - 1.2, 1.1);
    s.run(at + .02, BAR / 8, arp, .04);
  });
  [[0, 'F#5', 1.6], [1.8, 'A5', 1.6], [3.6, 'G#5', 2.4], [6.3, 'E5', .8], [7.2, 'D5', 1.6], [9.0, 'F#5', 1.6], [10.8, 'C#5', 2.4], [13.5, 'E5', .8]].forEach(([at, n, len]) => s.lead(at + .05, n, len, .075));
  const full = await s.ctx.startRendering(), N = Math.round(LEN * RATE), loop = s.ctx.createBuffer(2, N, RATE);
  for (let c = 0; c < 2; c++) { const from = full.getChannelData(c), to = loop.getChannelData(c); for (let i = 0; i < from.length; i++) to[i % N] += from[i]; }   // はみ出した余韻は頭に重ねる
  return finish(loop, PEAK.loop, 1.5);
}

/* ---------- after：選んだ後（秒は選んだ所から） ---------- */
async function makeAfter(T) {
  const S = ms => (ms - T.HOLD) / 1000, sec = S(T.END) + 2.4, s = studio(sec);
  const full = S(T.FULL), orb = S(T.ORB), brk = S(T.BREAK), gather = S(T.GATHER), shape = S(T.SHAPE);
  s.pad(0, 'D3 A3 E4 A4', .1, { attack: .16, hold: .15, release: .7 });
  // 昇る
  s.pad(.3, 'G3 B3 D4 F#4', .14, { attack: .45, hold: 0, release: .4, from: 500, open: 2600 });
  s.pad(.72, 'A3 C#4 E4 B4', .16, { attack: full - .78, hold: 0, release: .25, from: 600, open: 3400 });
  s.run(.34, .095, 'G3 B3 D4 F#4 A4 C#5 E5 G#5', .045, { lift: .1 });
  // 完全復活：満ちる
  s.bass(full - .2, 'D2', .18, .3, .35, 1.0);
  s.pad(full - .12, 'D3 A3 D4 F#4 A4 C#5 E5', .28, { attack: .22, hold: .35, release: 1.1, from: 900, open: 4400, close: 1200, spread: .95 });
  s.ah(full - .08, 'D4 F#4 A4 D5', .034, { attack: .25, hold: .35, release: 1.0 });
  s.lead(full - .02, 'A5', .42, .15);
  // 珠にすぼまる：細く昇る
  s.pad(orb, 'E4 G#4 B4 D5', .13, { attack: .4, hold: .1, release: .35, from: 900, open: 3600 });
  s.lead(orb + .08, 'B5', brk - orb - .18, .085, .1);
  // 散る：波紋が降りる
  s.pad(brk - .05, 'B3 D4 F#4 C#5', .12, { attack: .12, hold: .2, release: .7 });
  s.run(brk, .062, 'C#6 B5 A5 F#5 D5 C#5 B4 A4', .055, { sway: .85 });
  // 集まる：昇り直す
  s.pad(gather, 'G3 D4 B4', .15, { attack: shape - gather - .1, hold: 0, release: .3, from: 400, open: 3000 });
  s.run(gather + .04, .085, 'D4 F#4 B4 C#5 D5 F#5 A5 C#6', .04, { lift: .12 });
  // 札が結ぶ：静かに戻って、そのまま消える
  s.bass(shape - .05, 'D2', .12, .15, .4, 1.6);
  s.pad(shape - .06, 'D3 A3 F#4 C#5 E5', .2, { attack: .18, hold: .55, release: 2.4, from: 900, open: 3200, close: 600 });
  s.lead(shape + .05, 'F#5', 1.3, .1);
  s.ripple(shape + .55, 'A4', .035, .3); s.ripple(S(T.ARRIVE), 'E5', .03, -.3);
  const out = finish(await s.ctx.startRendering(), PEAK.after, 1.9), fade = Math.round(2.2 * RATE);
  for (let c = 0; c < 2; c++) { const d = out.getChannelData(c); for (let i = 0; i < fade; i++) { const u = i / fade; d[d.length - 1 - i] *= u * u; } }
  return out;
}

/** sfx＝効果音の道具（terraSound）、T＝演出の時刻表(ms)、lead＝前に付く発動モーションの長さ(ms)。返すのは sfx と同じ使い方の道具 */
export function withBgm(sfx, T, lead) {
  const ch = bgmChannel(), hold = lead + T.HOLD, loopIn = hold - 700;   // loopIn＝繰り返しに渡し始める時刻
  sfx.setBoost(() => (ch.on ? 1 : 2.6));                                    // 曲がオフの時は、効果音を大きめに
  let music = null, armed = false, intro = false, after = false, last = null;
  const build = Promise.all([makeIntro(T, lead / 1000), makeLoop(), makeAfter(T)]).then(([a, loop, b]) => (music = { intro: a, loop, after: b })).catch(e => console.warn('曲：', e.message));
  const ready = Promise.all([sfx.ready, build]);
  const hush = fade => { ch.stop(fade); intro = after = false; };
  const frame = (el, chosen) => {
    const wall = performance.now(), skipped = last && el - last.el > 500 + (wall - last.wall); last = { el, wall };
    if (skipped) hush(.2);                                                // ダブルタップで先へ進んだ
    if (!armed || !music || !ch.open || el < 0) return;
    if (!chosen) {
      if (after) hush(.2);
      if (el < loopIn) { if (!intro) { intro = true; ch.once(music.intro, el / 1000); } }
      else ch.start(music.loop, { offset: (el - loopIn) / 1000, fade: intro ? 1.3 : .8 });
      return;
    }
    if (after) return;
    after = true; ch.stop(.6);
    const t = Math.max(0, (el - hold) / 1000);
    if (t < music.after.duration - .3) ch.ending(music.after, { skip: t });
  };
  ch.onSwitch(() => { intro = after = false; });                          // 入れ直したら、次のコマで今の位置から
  document.addEventListener('visibilitychange', () => { if (document.hidden) intro = after = false; });
  bgmToggle(ch, { onPress: () => sfx.unlock() });

  /** 確かめ用：実際の鳴らし方どおりに曲と効果音を重ねて1本にして、大きさを調べる。wait＝選ぶまで待つ秒数、on＝曲オン */
  const check = async (wait = 3, on = true) => {
    await ready; const x = sfx.buffers(); await x.rest;
    const H0 = hold / 1000, c = H0 + wait, sec = c + Math.max(x.b.duration, music.after.duration) + .2, L0 = lead / 1000, boost = on ? 1 : 2.6;
    const mixOf = async (bgm, fx) => {
      const ctx = offline(sec);
      const put = (buffer, when, level, { loop = false, until } = {}) => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buffer; s.loop = loop; g.gain.setValueAtTime(level[0][1], 0); for (const [t, v] of level) g.gain.linearRampToValueAtTime(v, t); s.connect(g).connect(ctx.destination); s.start(when); if (until) s.stop(until); };
      if (fx) {
        put(x.a, 0, [[0, boost], [c, boost], [c + .15, 0]]);
        put(x.pad, (lead + T.FAN) / 1000, [[0, 0], [(lead + T.FAN) / 1000, 0], [(lead + T.FAN) / 1000 + 1, boost], [c, boost], [c + .35, 0]], { loop: true, until: c + .4 });
        put(x.ui.pick, c, [[0, boost]]); put(x.b, c, [[0, boost]]);
      }
      if (bgm) {
        const li = loopIn / 1000;
        put(music.intro, 0, [[0, 1], [c, 1], [c + .6, 0]]);
        put(music.loop, li, [[0, 0], [li, 0], [li + 1.3, 1], [c, 1], [c + .6, 0]], { loop: true, until: c + .65 });
        put(music.after, c, [[0, 1]]);
      }
      return ctx.startRendering();
    };
    const mix = await mixOf(on, true), only = { bgm: await mixOf(true, false), sfx: await mixOf(false, true) };
    const rms = (buf, from, len = .5) => { let s = 0, q = 0; for (let k = 0; k < 2; k++) { const d = buf.getChannelData(k); for (let i = Math.round(from * RATE); i < (from + len) * RATE && i < d.length; i++) { s += d[i] * d[i]; q++; } } return Math.round(Math.sqrt(s / Math.max(1, q)) * 1000) / 10; };
    let peak = 0, over = 0; for (let k = 0; k < 2; k++) for (const v of mix.getChannelData(k)) { const a = Math.abs(v); if (a > peak) peak = a; if (a > .96) over++; }
    const A = ms => L0 + ms / 1000, B = ms => c + (ms - T.HOLD) / 1000;
    const at = { 置く: .8, 宇宙: A(0), 荒れた星: A(T.BORN + 300), 蘇り: A(T.SEED + 300), 広がる: A(T.BURST + 200), オーロラ: A(T.SPREAD + 400), 山札: A(T.DECK), 扇: A(T.FAN), 待ち: c - 1, 選ぶ: c, 完全復活: B(T.FULL), 珠: B(T.ORB), 散る: B(T.BREAK), 集まる: B(T.GATHER + 200), 結ぶ: B(T.SHAPE), 手札: B(T.ARRIVE - 200), 消えぎわ: B(T.END + 600) };
    const scenes = Object.fromEntries(Object.entries(at).map(([name, t]) => [name, [rms(only.bgm, t), rms(only.sfx, t), rms(mix, t)]]));
    const top = b => { let m = 0; for (let k = 0; k < 2; k++) for (const v of b.getChannelData(k)) m = Math.max(m, Math.abs(v)); return +m.toFixed(3); };
    const d = music.loop.getChannelData(0); let step = 0; for (let i = 1; i < d.length; i++) step = Math.max(step, Math.abs(d[i] - d[i - 1]));
    return { peak: +peak.toFixed(3), over, parts: { intro: top(music.intro), loop: top(music.loop), after: top(music.after) }, seam: +Math.abs(d[0] - d[d.length - 1]).toFixed(4), step: +step.toFixed(4), scenes };
  };

  return {
    ready, channel: ch, piece: () => music, check, measure: sfx.measure, buffers: sfx.buffers,
    play: () => { sfx.play(); hush(.08); last = null; armed = true; },
    stop: () => { sfx.stop(); armed = false; hush(.25); },
    unlock: () => { ch.unlock(); sfx.unlock(); },
    frame: (el, chosen) => { sfx.frame(el, chosen); frame(el, chosen); },
    ui: kind => { ch.unlock(); sfx.ui(kind); },
    state: () => { const s = ch.state(); return { ...sfx.state(), bgm: s.on, bgmReady: !!music, bgmArmed: armed, bgmLoop: s.loop, bgmOnce: s.ending, bgmAudio: s.audio }; },
  };
}
