// リビングデッドの呼び声の BGM（lab-45.html?card=living 用・試作版）。曲の作り方と鳴らし方の土台は lab-bgm.js。
// 曲は「オルガンとオルゴール」（12-08 先輩決定）：ニ短調・3拍子。オルガンの和音と合唱の土台の上にオルゴールの旋律、オルガンの長い旋律、遠い鐘。
// 鳴らし方：演出の始まりから繰り返し（選んでいる間も続く）→ 選んだ後は効果音の下に下がる → 決め音の瞬間は引く → 短い結びで消える。
import { cardBgm, offline } from './lab-bgm.js?v=20261209580000';

export const TUNE = {
  len: 17.28, room: 3.0, wet: .48, drive: 1.75,     // 約83拍/分・3拍子×8小節（1拍 .72秒）。和音は2小節ずつ ニ短調→変ロ→ト短調→イ
  play(b) {
    const q = .72, bar = 3 * q, off = n => Math.sin(n * 7.31) * 8;
    // 土台：オルガンの和音と低い持続音（A の流れ）、うしろに合唱
    [['D3', 'A3', 'D4', 'F4'], ['Bb2', 'F3', 'D4', 'F4'], ['G3', 'Bb3', 'D4', 'G4'], ['A2', 'E3', 'C#4', 'E4']].forEach((c, i) => c.forEach((n, k) => b.organ(i * 2 * bar + k * .015, n, 2 * bar - .3, k ? .034 : .048, { attack: .4, pan: (k - 1.5) * .25, swell: 1.15 })));
    ['D3', 'Bb2', 'G2', 'A2'].forEach((n, i) => b.organ(i * 2 * bar, n, 2 * bar - .25, .05, { attack: .3, vib: null, rv: .35 }));
    [['D4', 'F4', 'A4'], ['D4', 'F4', 'Bb4'], ['D4', 'G4', 'Bb4'], ['C#4', 'E4', 'A4']].forEach((c, i) => c.forEach((n, k) => b.choir(i * 2 * bar, n, 2 * bar - .5, .026, { pan: (k - 1) * .7, swell: 1.25 })));
    // オルガンの長い旋律（1小節に1音）
    ['A4', 'D5', 'F5', 'D5', 'Bb4', 'D5', 'C#5', 'E5'].forEach((n, i) => b.organ(i * bar + .02, n, bar - .2, .042, { attack: .16, release: .3, vib: [5.8, .0055, .25], pan: -.18 }));
    // オルゴールの旋律（小節, 拍, 音）
    [[0, 0, 'D5'], [0, 1, 'A5'], [0, 2, 'F5'], [1, 0, 'E5'], [1, 1, 'F5'], [1, 2, 'D5'], [2, 0, 'D6'], [2, 1, 'Bb5'], [2, 2, 'F5'], [3, 0, 'E5'], [3, 1, 'D5'], [3, 2, 'Bb4'],
      [4, 0, 'G5'], [4, 1, 'Bb5'], [4, 2, 'D6'], [5, 0, 'C6'], [5, 1, 'Bb5'], [5, 2, 'G5'], [6, 0, 'Bb5'], [6, 1, 'A5'], [6, 2, 'E5'], [7, 0, 'C#6'], [7, 2, 'A5']]
      .forEach(([i, beat, n], k) => b.box(i * bar + beat * q + (beat === 2 ? .018 : 0), n, .15, { pan: .18, off: off(k) }));
    // オルゴールの左手：2拍目と3拍目を小さく（3拍子の揺れ）
    [['F4', 'A4'], ['F4', 'A4'], ['F4', 'Bb4'], ['F4', 'Bb4'], ['G4', 'Bb4'], ['G4', 'Bb4'], ['E4', 'A4'], ['E4', 'G4']]
      .forEach((c, i) => [1, 2].forEach(beat => c.forEach((n, k) => b.box(i * bar + beat * q + k * .012, n, .03, { pan: -.35, off: off(i + beat + k) }))));
    b.toll(0, 'D4', .065, { pan: -.5 }); b.toll(4 * bar, 'A3', .05, { pan: .5 });   // 遠い鐘
  },
  outro(b) {
    ['D3', 'A3', 'D4', 'F4'].forEach((n, i) => b.organ(i * .02, n, 1.4, i ? .04 : .055, { attack: .5, release: 1.2, pan: (i - 1.5) * .25, swell: .6 }));
    ['D4', 'F4', 'A4'].forEach((n, k) => b.choir(0, n, 1.5, .028, { attack: .5, release: 1.2, pan: (k - 1) * .7, swell: .5 }));
    ['D5', 'F5', 'A5', 'D6'].forEach((n, i) => b.box(.05 + i * .22 + (i === 3 ? .12 : 0), n, .14, { pan: (i - 1.5) * .3, off: Math.sin(i * 3) * 7 }));
    b.toll(.1, 'D4', .05, { dur: 2.4 });
  },
};

/** sfx＝効果音の道具、T＝演出の時刻表(ms)、lead＝前に付く発動モーションの長さ(ms) */
export function withBgm(sfx, T, lead) {
  const S = ms => (ms - T.HOLD) / 1000, stop = S(T.FIT) - .08, hold = lead + T.HOLD;
  const sound = cardBgm(sfx, {
    tune: TUNE, hold, stop, outroAt: S(T.FIT) + .6,
    dips: [[0, 1], [.5, .85], [S(T.SPROUT) - .25, .85], [S(T.SPROUT), .65], [S(T.UP), .65], [S(T.UP) + .4, .85], [S(T.TURN), .8], [S(T.FIT) - .45, .4], [stop, 0]],
    others: () => [sfx.buffers()?.b, sfx.buffers()?.ui?.place],
  });

  /** 確かめ用：実際の鳴らし方どおりに効果音と BGM を重ねて1本にして、大きさを調べる。wait＝扇で待つ秒数 */
  const check = async (wait = 3) => {
    await sound.ready;
    const x = sfx.buffers(), m = sound.piece(), H0 = hold / 1000, c = H0 + wait, p = sound.plan(c % m.loop.duration), at = S(T.FIT) + .6, sec = c + Math.max(x.b.duration, at + m.outro.duration) + .2;
    const ctx = offline(sec);
    const put = (buffer, when, { level, loop = false, until, curve, from } = {}) => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buffer; s.loop = loop; if (level) { g.gain.setValueAtTime(level[0][1], 0); for (const [t, v] of level) g.gain.linearRampToValueAtTime(v, t); } if (curve) g.gain.setValueCurveAtTime(curve, from, (curve.length - 1) * p.step); s.connect(g).connect(ctx.destination); s.start(when); if (until) s.stop(until); };
    put(x.a, 0, { level: [[0, 1], [c, 1], [c + .35, 0]] });
    put(x.pad, H0 - 3, { loop: true, level: [[0, 0], [H0 - 3, 0], [H0 - 1.5, 1], [c, 1], [c + .7, 0]], until: c + .75 });
    put(x.ui.pick, H0 + wait * .75); put(x.ui.place, c); put(x.b, c);
    put(m.loop, 0, { loop: true, level: [[0, 0], [.5, 1], [c, 1]], curve: p.curve, from: c + .005, until: c + stop + .1 });
    put(m.outro, c + at, { curve: p.tail, from: c + at + .002 });
    const mix = await ctx.startRendering();
    let peak = 0, over = 0; for (let k = 0; k < 2; k++) for (const v of mix.getChannelData(k)) { const a = Math.abs(v); if (a > peak) peak = a; if (a > .96) over++; }
    return { peak: +peak.toFixed(3), over };
  };
  return Object.assign(sound, { check });
}
