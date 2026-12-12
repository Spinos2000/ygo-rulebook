// 神の宣告の BGM（lab-45.html?card=decree 用・試作版）。楽器と鳴らし方の土台は lab-bgm.js。
// 12-08 先輩「平和な感じではなくもっと厳かな厳格な感じにして」で、イ長調の賛歌（ハープ）から、裁きを下すニ短調の重い行進に書き直した。
// ハープ・明るい鐘の駆け上がりは使わない。効果音の合唱と持続音はイ長調なので、その間（2・3小節目）はニ短調の属和音（イの和音）に置く。
//   札を発動する間：低いオルガンの持続音、弔いの鐘、行進に入る低い太鼓
//   雲と光       ：大太鼓とティンパニの重い刻み、低い男声の唱え（1小節目）
//   合唱が入る   ：イの低音を押し続け、刻みは続けて一歩下がる（2小節目）
//   静けさ → 太い光：刻みが倍になり、太鼓の連打と低い金管が迫る（3小節目）
//   大爆発       ：曲は引いて、爆発の音だけ
//   余韻         ：ニ短調の重い一打と持続音。明るく解決させずに沈む
import { scoreBgm } from './lab-bgm.js?v=20261212180000';

/** at0＝1小節目の頭、q＝1拍の秒、close＝爆発の後の締めを鳴らし始める秒（どれも演出の最初からの秒） */
export const tune = ({ at0, q, close }) => ({
  len: close + 3.9, room: 3.4, wet: .42, drive: 2.6,
  play(b) {
    const bar = n => at0 + (n - 1) * 4 * q, beat = (n, k) => bar(n) + k * q;
    // 行進の一打（大太鼓＋ティンパニ）と、その直前の短い2打「タタ」
    const march = (at, note, v) => { b.drum(at, .2 * v, { dur: 1.0 }); b.timp(at, note, .12 * v, { dur: .8 }); };
    const pickup = (at, note, v) => [[q / 3, .55], [q / 6, .75]].forEach(([back, k]) => { b.timp(at - back, note, .085 * v * k, { dur: .22 }); b.short(at - back, note, .05 * v * k); });
    // 札を発動する間
    b.organ(.05, 'D2', bar(2) - .3, .07, { attack: .8, vib: null, rv: .35 });
    b.organ(.1, 'D3', bar(2) - .4, .05, { attack: .9, vib: null, rv: .4 });
    b.organ(.2, 'A3', bar(1) - .3, .022, { attack: .8, rv: .45 });
    b.toll(.12, 'D3', .11, { dur: 3.0, pan: -.2 });
    b.men(.35, 'D3', at0 - .55, .05, { attack: .7 });
    pickup(at0, 'A2', 1);
    // 低い持続音とオルガンの和音（小節, 拍, 長さ(拍), 低音, 和音）
    [[1, 0, 2, 'D2', ['D3', 'A3', 'D4', 'F4']], [1, 2, 2, 'G2', ['D3', 'G3', 'Bb3', 'D4']],
      [2, 0, 4, 'A2', ['E3', 'A3', 'C#4', 'E4']],
      [3, 0, 2, 'A2', ['E3', 'A3', 'C#4', 'E4']], [3, 2, 2, 'A2', ['G3', 'A3', 'C#4', 'E4']]].forEach(([n, k, len, low, chord]) => {
      const at = beat(n, k);
      b.organ(at, low, len * q - .08, .075, { attack: .05, vib: null, rv: .35 });
      chord.forEach((p, i) => b.organ(at, p, len * q - .1, n === 3 ? .04 : .03, { attack: .06, pan: (i - 1.5) * .3, swell: n === 3 ? 1.3 : 1 }));
    });
    // 行進の刻み：1・2小節目は1拍ごと（1・3拍目を強く）、3小節目は半拍ごと
    for (let k = 0; k < 4; k++) { march(beat(1, k), k < 2 ? 'D3' : 'G2', k % 2 ? .62 : 1); if (k % 2 === 0) pickup(beat(1, k) + 2 * q, k ? 'D3' : 'G2', .8); }
    for (let k = 0; k < 4; k++) march(beat(2, k), 'A2', k % 2 ? .55 : .85);
    for (let e = 0; e < 7; e++) { const at = beat(3, e / 2); march(at, 'A2', .6 + e * .07); b.short(at, 'A3', .045 + e * .006, { pan: -.3 }); b.short(at, 'E3', .045 + e * .006, { pan: .3 }); }
    // 低い男声の唱え（小節, 拍, 音, 長さ(拍)）：同じ音を踏みしめて、半音で締めつける
    [[1, 0, 'D3', 1], [1, 1, 'D3', 1], [1, 2, 'D3', .66], [1, 2.66, 'C#3', .34], [1, 3, 'D3', 1],
      [2, 0, 'E3', 1], [2, 1, 'E3', 1], [2, 2, 'A3', 1], [2, 3, 'E3', 1],
      [3, 0, 'A3', 1], [3, 1, 'C#4', 1], [3, 2, 'E4', 1], [3, 3, 'G4', .8]].forEach(([n, k, p, len]) => {
      const at = beat(n, k), v = n === 3 ? .075 : .065;
      b.men(at, p, len * q - .08, v, { attack: .07, release: .18, pan: -.12 });
      b.men(at, p.replace(/\d/, d => +d - 1), len * q - .08, v * .55, { attack: .07, release: .18, pan: .2 });
      b.brass(at, p, len * q - .12, n === 3 ? .05 : .028, { attack: .05, release: .18, bright: n === 3 ? 1900 : 1100, pan: .1 });
    });
    b.toll(bar(1), 'D3', .1, { dur: 3.2 }); b.toll(bar(2), 'A3', .065, { dur: 2.8, pan: .3 });
    // 太い光へ向かう太鼓の連打（だんだん強く）
    for (let t = bar(3), i = 0; t < bar(4) - .1; t += .095, i++) { const k = (t - bar(3)) / (bar(4) - bar(3)); b.timp(t, 'A2', .02 + .12 * k * k, { dur: .26, pan: i % 2 ? .2 : -.2 }); }
    // 締め：判決の一打。ニ短調のまま、低く沈んで終わる
    march(close, 'D3', 1.5); b.toll(close, 'D3', .13, { dur: 3.8 });
    ['D2', 'D3', 'A3', 'D4', 'F4'].forEach((p, i) => b.organ(close + i * .012, p, 2.6, i < 2 ? .075 : .036, { attack: .05, release: 1.1, vib: i < 2 ? null : [5.6, .0035, 0], pan: (i - 2) * .22, swell: .6 }));
    [['D3', -.3], ['A3', .3], ['F3', 0]].forEach(([p, pan]) => b.men(close, p, 2.4, .06, { attack: .12, release: 1.2, pan, swell: .55 }));
    ['D3', 'F3', 'A3'].forEach((p, i) => b.brass(close, p, 1.7, .045, { attack: .08, release: 1.0, bright: 1400, pan: (i - 1) * .4, swell: .5 }));
    pickup(close + 2 * q, 'D3', 1.2); march(close + 2 * q, 'D3', 1.3); b.toll(close + 2 * q, 'D3', .09, { dur: 2.4, pan: .2 });
  },
});

/** sfx＝効果音の道具、cues＝演出の時刻(秒。演出の始まりから)、lead＝前に付く発動モーションの長さ(秒) */
export function withBgm(sfx, cues, lead) {
  const at0 = lead, melt = lead + cues.melt, q = (melt - at0) / 12, rise = lead + cues.rise, calm = lead + cues.turn[1], beam = lead + cues.beam, close = melt + 1.15;
  return scoreBgm(sfx, {
    tune: tune({ at0, q, close }),
    dips: [[0, 1], [at0 + .1, 1], [at0 + .5, .75], [rise - .2, .75], [rise + .2, .65], [calm - .1, .55], [calm + .15, .3], [beam - .1, .3], [beam + .25, .75], [melt - .4, 1], [melt - .08, 0], [close - .05, 0], [close - .02, 1]],
  });
}
