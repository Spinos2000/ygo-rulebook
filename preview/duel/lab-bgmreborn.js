// 死者蘇生の BGM（lab-45.html?card=reborn 用・試作版）。曲の作り方と鳴らし方の土台は lab-bgm.js。
// 静かな祈りと神秘（祈りの笛・ハープ・低い弦。古代の祈りらしく、笛にだけ半音上の2度＝ミ♭を混ぜる）→ 蘇りへ向けて高まる → 復活で澄んだニ長調が大きく開く
//   → 「アーメン」の終わり方（ト→ニ）で静まる。効果音の持続音と合唱がニ長調なので、主の音はニ。
// 鳴らし方：演出の始まりから祈りの繰り返し（選んでいる間も続く）→ 選んだら繰り返しを引きながら、選んだ瞬間から時刻どおりの「蘇り」の1本を重ねる。
import { cardBgm, offline } from './lab-bgm.js?v=20261209610000';

/** C＝選んだ瞬間からの秒 { crack, emerge, spin, slam, hit, cast } */
export const tune = C => ({
  len: 13.6, room: 3.4, wet: .52, drive: 1.65,       // 祈り：約70拍/分・4拍子×4小節（1拍 .85秒）
  outroLen: C.hit + 5.2, outroPeak: .33, outroDrive: 1.45,   // 大きさは、効果音と足して上限を超えない所まで自動で下がる
  play(b) {
    const q = .85, bar = 4 * q;
    // 低い弦の持続（ニとイ）と、小節ごとに色が変わる和音
    for (let i = 0; i < 4; i++) { b.strings(i * bar, 'D3', bar - .1, .05, { attack: .8, release: .9, pan: -.25 }); b.strings(i * bar, 'A3', bar - .1, .032, { attack: 1.0, release: .9, pan: .25 }); }
    [['F#4', 'A4'], ['G4', 'B4'], ['F#4', 'C#5'], ['G4', 'Bb4']].forEach((c, i) => c.forEach((n, k) => b.choir(i * bar, n, bar - .5, .02, { attack: 1.1, pan: k ? .6 : -.6, swell: 1.2 })));
    // ハープ：1拍に1音、祈りの歩み
    [['D4', 'A4', 'D5', 'E5'], ['D4', 'B4', 'D5', 'G5'], ['D4', 'A4', 'C#5', 'F#5'], ['D4', 'Bb4', 'D5', 'A4']]
      .forEach((c, i) => c.forEach((n, k) => b.harp(i * bar + k * q, n, k ? .07 : .095, { dur: 2.4, pan: -.45 + k * .3 })));
    // 祈りの笛（小節, 拍, 音, 長さ(拍)）
    [[0, 0, 'A4', 2], [0, 2, 'D5', 2], [1, 0, 'Eb5', 1], [1, 1, 'F#5', 1], [1, 2, 'Eb5', .7], [1, 2.7, 'D5', 1.3],
      [2, 0, 'F#5', 2], [2, 2, 'A5', 1.8], [3, 0, 'G5', 1], [3, 1, 'F#5', 1], [3, 2, 'Eb5', .8], [3, 2.8, 'D5', 1.1]]
      .forEach(([i, k, n, len]) => b.flute(i * bar + k * q, n, len * q - .1, .085, { pan: .12 }));
    b.toll(0, 'D4', .035, { pan: -.5, dur: 3.0 });
  },
  outro(b) {
    const { crack, emerge, spin, slam, hit, cast } = C, gap = hit - .16;   // gap＝一撃の直前の一瞬の静けさ
    // 選んだ：弦がそっと支え、ハープが上りはじめる
    b.strings(0, 'D3', gap - .2, .045, { attack: .5, release: .15, swell: 1.9 }); b.strings(0, 'A3', gap - .2, .032, { attack: .6, release: .15, swell: 2 });
    ['D4', 'F#4', 'A4', 'D5'].forEach((n, i) => b.harp(.02 + i * .13, n, .06, { dur: 1.6, pan: -.4 + i * .27 }));
    b.flute(.06, 'A4', emerge - .16, .06);
    // 地面が裂ける
    b.timp(crack, 'D2', .09, { dur: 1.1 });
    // 蘇りへ向けて高まる：和音が一段ずつ上る（ホ短調→ト→イの掛留→イ）
    const steps = [[emerge, ['G4', 'B4', 'E5'], 'E3', 'G5'], [emerge + (spin - emerge) * .5, ['G4', 'B4', 'D5'], 'G3', 'B5'], [spin, ['A4', 'D5', 'E5'], 'A2', 'D6'], [slam, ['A4', 'C#5', 'E5'], 'A2', 'E6']];
    steps.forEach(([at, chord, low, top], s) => {
      const len = (steps[s + 1]?.[0] ?? gap) - at, v = .026 + s * .01;
      chord.forEach((n, k) => { b.strings(at, n, len - .04, v, { attack: Math.min(.3, len * .5), release: .12, pan: (k - 1) * .6, swell: 1.35 }); b.choir(at, n, len - .04, v * .7, { attack: Math.min(.35, len * .55), release: .12, pan: (1 - k) * .5, swell: 1.4 }); });
      b.brass(at, low, len - .06, .022 + s * .012, { attack: .15, release: .1, bright: 1100 + s * 350 });
      b.flute(at, top.replace('E6', 'C#6'), len - .08, .045 + s * .012, { attack: .07, release: .1, pan: .15 });
    });
    // ハープの駆け上がりと、ティンパニの連打（だんだん速く強く）
    const scale = ['E4', 'F#4', 'G4', 'A4', 'B4', 'C#5', 'D5', 'E5', 'F#5', 'G5', 'A5', 'B5', 'C#6', 'D6', 'E6'];
    for (let i = 0; i < scale.length; i++) { const u = i / (scale.length - 1); b.harp(emerge + (gap - emerge - .08) * (1 - (1 - u) ** 1.5), scale[i], .045 + u * .035, { dur: .9, pan: -.6 + u * 1.2 }); }
    for (let t = spin, i = 0; t < gap - .03; i++, t += .12 - .05 * (t - spin) / (gap - spin)) { const k = (t - spin) / (gap - spin); b.timp(t, 'A2', .015 + .09 * k * k, { dur: .24, pan: i % 2 ? .2 : -.2 }); }
    // 復活：一撃の瞬間は効果音にゆずり、少し後（open）で曲がいちばん大きく開く
    const open = hit + .74, main = cast - hit + 1.15;   // main＝ニ長調を伸ばす秒
    b.timp(hit, 'D2', .1, { dur: 1.4 }); b.drum(hit, .1); b.toll(hit, 'D4', .06, { dur: 3.6 });
    ['D2', 'D3', 'A3', 'D4', 'F#4', 'A4'].forEach((n, i) => b.organ(hit + i * .008, n, main, i < 2 ? .05 : .03, { attack: .3, release: .5, vib: i < 2 ? null : [5.6, .0035, 0], pan: (i - 2.5) * .2, swell: 1.2 }));
    ['F#4', 'A4', 'D5'].forEach((n, i) => b.choir(hit, n, open - hit, .028, { attack: .35, release: .2, pan: (i - 1) * .6, swell: 1.8 }));
    b.timp(open, 'D3', .17, { dur: 1.6 }); b.drum(open, .13, { dur: 1.1 }); b.toll(open, 'D5', .06, { dur: 2.8, pan: .2 });
    ['D4', 'F#4', 'A4', 'D5'].forEach((n, i) => b.brass(open, n, hit + main - open - .1, .055, { attack: .08, release: .45, pan: (i - 1.5) * .35, swell: 1.15, bright: 3400 }));
    ['F#4', 'A4', 'D5', 'F#5', 'A5'].forEach((n, i) => b.choir(open, n, hit + main - open, .048, { attack: .14, release: .6, pan: (i - 2) * .45, swell: 1.15 }));
    ['F#5', 'A5', 'D6', 'F#6'].forEach((n, i) => b.strings(open, n, hit + main - open, .042, { attack: .14, release: .6, pan: (i - 1.5) * .55, swell: 1.15, lp: 3600 }));
    ['D4', 'F#4', 'A4', 'D5', 'F#5', 'A5', 'D6', 'F#6', 'A6'].forEach((n, i) => b.harp(open - .2 + i * .05, n, .085, { dur: 2.6, pan: -.8 + i * .2 }));
    // 祈りの旋律が長調になって、いちばん高い所へ上る
    [[0, 'F#5', .3], [.3, 'A5', .3], [.6, 'D6', .9]].forEach(([t, n, len]) => { b.brass(open + t, n, len - .04, .085, { attack: .05, release: .2, bright: 4200 }); b.flute(open + t, n, len - .04, .065, { attack: .05, release: .2 }); });
    // アーメン：ト → ニ で静まる
    const amen = hit + main, rest = amen + .95, left = C.hit + 5.2 - rest - 1.0;
    ['G3', 'D4', 'G4', 'B4'].forEach((n, i) => b.organ(amen, n, .85, .036, { attack: .25, release: .35, pan: (i - 1.5) * .3 }));
    ['G4', 'B4', 'D5'].forEach((n, i) => b.choir(amen, n, .85, .032, { attack: .3, release: .35, pan: (i - 1) * .6 }));
    b.flute(amen, 'B5', .85, .05);
    ['D3', 'D4', 'F#4', 'A4'].forEach((n, i) => b.organ(rest, n, left, .04, { attack: .3, release: .9, pan: (i - 1.5) * .3, swell: .6 }));
    ['F#4', 'A4', 'D5'].forEach((n, i) => b.choir(rest, n, left, .03, { attack: .35, release: .9, pan: (i - 1) * .6, swell: .55 }));
    b.flute(rest, 'A5', left, .045, { release: .8 });
    ['D5', 'A5', 'D6'].forEach((n, i) => b.harp(rest + .06 + i * .16, n, .06, { dur: 1.8, pan: (i - 1) * .4 }));
  },
});

/** sfx＝効果音の道具、T＝演出の時刻表(ms)、lead＝前に付く発動モーションの長さ(ms) */
export function withBgm(sfx, T, lead) {
  const S = ms => (ms - T.HOLD) / 1000, hold = lead + T.HOLD, stop = 1.3;
  const sound = cardBgm(sfx, {
    tune: tune({ crack: S(T.CRACK), emerge: S(T.EMERGE), spin: S(T.SPIN), slam: S(T.SLAM), hit: S(T.HIT), cast: S(T.CAST) }),
    hold, stop, outroAt: 0,
    dips: [[0, 1], [.35, .7], [.9, .3], [stop, 0]],
    others: () => [sfx.buffers()?.b, sfx.buffers()?.ui?.place],
  });

  /** 確かめ用：実際の鳴らし方どおりに効果音と BGM を重ねて1本にして、大きさを調べる。wait＝扇で待つ秒数 */
  const check = async (wait = 3) => {
    await sound.ready; await sfx.buffers().rest;
    const x = sfx.buffers(), m = sound.piece(), H0 = hold / 1000, c = H0 + wait, p = sound.plan(c % m.loop.duration), sec = c + Math.max(x.b.duration, m.outro.duration) + .2;
    const render = async which => {
      const ctx = offline(sec);
      const put = (buffer, when, { level, loop = false, until, curve, from } = {}) => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buffer; s.loop = loop; if (level) { g.gain.setValueAtTime(level[0][1], 0); for (const [t, v] of level) g.gain.linearRampToValueAtTime(v, t); } if (curve) g.gain.setValueCurveAtTime(curve, from, (curve.length - 1) * p.step); s.connect(g).connect(ctx.destination); s.start(when); if (until) s.stop(until); };
      if (which !== 'bgm') {
        put(x.a, 0, { level: [[0, 1], [c, 1], [c + .35, 0]] });
        put(x.pad, H0 - 3.45, { loop: true, level: [[0, 0], [H0 - 3.45, 0], [H0 - 1.95, 1], [c, 1], [c + .7, 0]], until: c + .75 });
        put(x.ui.pick, H0 + wait * .75); put(x.ui.place, c); put(x.b, c);
      }
      if (which !== 'sfx') {
        put(m.loop, 0, { loop: true, level: [[0, 0], [.5, 1], [c, 1]], curve: p.curve, from: c + .005, until: c + stop + .1 });
        put(m.outro, c, { curve: p.tail, from: c + .002 });
      }
      return ctx.startRendering();
    };
    const [all, bgm, fx] = await Promise.all([render(), render('bgm'), render('sfx')]);
    let peak = 0, over = 0; for (let k = 0; k < 2; k++) for (const v of all.getChannelData(k)) { const a = Math.abs(v); if (a > peak) peak = a; if (a > .96) over++; }
    const rms = (buf, from, to) => { let s = 0, n = 0; for (let k = 0; k < 2; k++) { const d = buf.getChannelData(k); for (let i = from * buf.sampleRate | 0; i < Math.min(d.length, to * buf.sampleRate); i++) { s += d[i] * d[i]; n++; } } return +(Math.sqrt(s / (n || 1)) * 100).toFixed(1); };
    const L0 = lead / 1000, B = ms => c + S(ms);
    const spans = { 置く: [0, L0], アンクと光: [L0 + T.ANKH / 1000, L0 + T.GY / 1000], 墓地と扇: [L0 + T.GY / 1000, H0], 選んでいる: [H0, c], 選んだ直後: [c, B(T.EMERGE)], 生える: [B(T.EMERGE), B(T.SPIN)], 回る: [B(T.SPIN), B(T.HIT) - .16], 一撃: [B(T.HIT), B(T.HIT) + .5], 復活の開き: [B(T.HIT) + .74, B(T.HIT) + 2.1], 墓地へ: [B(T.HIT) + 2.1, B(T.END)], 終わり: [B(T.END), B(T.END) + 1.4] };
    return { peak: +peak.toFixed(3), over, scenes: Object.fromEntries(Object.entries(spans).map(([k, [a, z]]) => [k, 'BGM ' + rms(bgm, a, z) + ' / SFX ' + rms(fx, a, z)])) };
  };
  return Object.assign(sound, { check });
}
