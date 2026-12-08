// 神の宣告の BGM（lab-45.html?card=decree 用・試作版）。楽器と鳴らし方の土台は lab-bgm.js。
// 効果音の合唱と持続音がイ長調なので、曲もイ長調。賛歌のような荘厳な曲を、演出の時刻に合わせて始まりから1本で書いた。
//   札を発動する間：オルガンの持続音とハープの上り
//   雲と光       ：金管とオルガンの旋律、ハープの分散和音（1小節目）
//   合唱が入る   ：旋律は続けるが一歩下がり、合唱を前に出す（2小節目）
//   静けさ → 太い光：ティンパニの連打が大きくなり、旋律が上りつめる（3小節目）
//   大爆発       ：曲は引いて、爆発の音だけ
//   余韻         ：イ長調の大きな和音と鐘、ハープの駆け上がりで締める
import { scoreBgm } from './lab-bgm.js?v=20261209580000';

/** at0＝1小節目の頭、q＝1拍の秒、close＝爆発の後の締めを鳴らし始める秒（どれも演出の最初からの秒） */
export const tune = ({ at0, q, close }) => ({
  len: close + 3.9, room: 3.2, wet: .46, drive: 2.7,
  play(b) {
    const bar = n => at0 + (n - 1) * 4 * q, beat = (n, k) => bar(n) + k * q;
    // 札を発動する間
    b.organ(.1, 'A2', bar(2) - .5, .05, { attack: .9, vib: null, rv: .4 });
    b.organ(.25, 'E3', bar(2) - .6, .03, { attack: 1.0, rv: .45 });
    ['A3', 'C#4', 'E4', 'A4', 'C#5', 'E5'].forEach((n, i) => b.harp(at0 - .9 + i * .14, n, .085 + i * .006, { pan: -.4 + i * .16 }));
    // 和音（小節, 拍, 長さ(拍), オルガン, ハープの分散）
    const chords = [
      [1, 0, 2, ['A3', 'C#4', 'E4'], ['A4', 'C#5', 'E5', 'A5']], [1, 2, 2, ['A3', 'D4', 'F#4'], ['A4', 'D5', 'F#5', 'A5']],
      [2, 0, 2, ['A3', 'C#4', 'E4'], ['A4', 'C#5', 'E5', 'C#6']], [2, 2, 2, ['B3', 'D4', 'F#4'], ['B4', 'D5', 'F#5', 'D6']],
      [3, 0, 2, ['A3', 'D4', 'F#4'], ['D5', 'F#5', 'A5', 'D6']], [3, 2, 2, ['G#3', 'B3', 'E4'], ['E5', 'G#5', 'B5', 'E6']],
    ];
    for (const [n, k, len, organ, arp] of chords) {
      const at = beat(n, k);
      organ.forEach((p, i) => b.organ(at + i * .012, p, len * q - .12, n === 3 ? .045 : .034, { attack: .22, pan: (i - 1) * .35, swell: 1.2 }));
      for (let e = 0; e < len * 2; e++) b.harp(at + e * q / 2, arp[e % 4], n === 2 ? .05 : .065, { dur: 1.2, pan: e % 2 ? .45 : -.45 });
    }
    // 低い歩み
    [[1, 0, 'A2'], [1, 2, 'D3'], [2, 0, 'A2'], [2, 2, 'B2'], [3, 0, 'D3'], [3, 2, 'E3']].forEach(([n, k, p]) => { b.brass(beat(n, k), p, 2 * q - .15, .05, { attack: .2, bright: 1300 }); b.timp(beat(n, k), p, .13); });
    // 旋律（小節, 拍, 音, 長さ(拍)）：金管と、1オクターブ上の鐘
    [[1, 0, 'C#5', 2], [1, 2, 'E5', 1], [1, 3, 'A5', 1], [2, 0, 'G#5', 2], [2, 2, 'F#5', 1], [2, 3, 'E5', 1], [3, 0, 'F#5', 1], [3, 1, 'A5', 1], [3, 2, 'B5', 1.6]].forEach(([n, k, p, len]) => {
      const at = beat(n, k), v = n === 3 ? .085 : .07;
      b.brass(at, p, len * q - .08, v, { pan: .1 });
      b.organ(at, p, len * q - .1, .03, { attack: .1, pan: -.15 });
      b.harp(at, p.replace(/\d/, d => +d + 1), .035, { dur: 1.8 });
    });
    b.toll(bar(1), 'A4', .05, { pan: -.4 });
    // 弦：合唱の上で薄く、太い光でふくらむ
    ['E5', 'A5'].forEach((p, i) => b.strings(bar(2), p, 4 * q - .2, .028, { attack: 1.2, pan: i ? .6 : -.6, swell: 1.3 }));
    ['D5', 'F#5', 'A5'].forEach((p, i) => b.strings(bar(3), p, 2 * q - .1, .036, { attack: .5, pan: (i - 1) * .6, swell: 1.5 }));
    ['E5', 'G#5', 'B5'].forEach((p, i) => b.strings(beat(3, 2), p, 2 * q - .2, .052, { attack: .3, pan: (i - 1) * .6, swell: 1.5 }));
    // 太い光へ向かうティンパニの連打（だんだん強く）
    for (let t = bar(3), i = 0; t < bar(4) - .12; t += .11, i++) { const k = (t - bar(3)) / (bar(4) - bar(3)); b.timp(t, 'E2', .03 + .15 * k * k, { dur: .3, pan: i % 2 ? .2 : -.2 }); }
    // 締め：爆発の後のイ長調の大きな和音
    b.timp(close, 'A2', .2, { dur: 1.6 });
    ['A2', 'E3', 'A3', 'C#4', 'E4', 'A4'].forEach((p, i) => b.organ(close + i * .015, p, 2.3, i < 2 ? .055 : .038, { attack: .35, release: 1.2, pan: (i - 2.5) * .22, swell: .75 }));
    ['A4', 'C#5', 'E5'].forEach((p, i) => b.brass(close + .02, p, 2.0, .052, { attack: .35, release: 1.1, pan: (i - 1) * .45, swell: .7 }));
    ['E5', 'A5', 'C#6'].forEach((p, i) => b.strings(close, p, 2.2, .032, { attack: .6, release: 1.2, pan: (i - 1) * .7, swell: .7 }));
    b.brass(close + .02, 'C#6', q - .05, .05); b.brass(close + q, 'A5', 1.6, .06, { release: 1.2, swell: .6 });   // 旋律の結び
    ['A4', 'C#5', 'E5', 'A5', 'C#6', 'E6', 'A6'].forEach((p, i) => b.harp(close + .05 + i * .075, p, .07, { dur: 2.2, pan: -.6 + i * .2 }));
    b.toll(close, 'A3', .09, { dur: 3.4 }); b.toll(close + 2 * q, 'E4', .045, { dur: 2.4, pan: .4 });
  },
});

/** sfx＝効果音の道具、cues＝演出の時刻(秒。演出の始まりから)、lead＝前に付く発動モーションの長さ(秒) */
export function withBgm(sfx, cues, lead) {
  const at0 = lead, melt = lead + cues.melt, q = (melt - at0) / 12, rise = lead + cues.rise, calm = lead + cues.turn[1], beam = lead + cues.beam, close = melt + 1.15;
  return scoreBgm(sfx, {
    tune: tune({ at0, q, close }),
    dips: [[0, 1], [at0 + .1, 1], [at0 + .5, .7], [rise - .2, .7], [rise + .2, .62], [calm - .1, .55], [calm + .15, .3], [beam - .1, .3], [beam + .25, .75], [melt - .4, 1], [melt - .08, 0], [close - .05, 0], [close + .5, 1]],
  });
}
