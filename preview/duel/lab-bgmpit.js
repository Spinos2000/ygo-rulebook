// 奈落の落とし穴の BGM（lab-45.html?card=pit 用・試作版）。曲の作り方と鳴らし方の土台は lab-bgm.js。
// 底の見えない闇：ずり下がり続ける低音と低い男声のうめき、間を空けた深い一打 → 吸い込みで何重にも落ちていく高まり → 穴が閉じて低い余韻が沈みながら消える。
// 刻み・心音・行進・旋律は使わない（ミラーフォースや他の曲と違うように、「下へ沈む」だけで作る）。
import { scoreBgm } from './lab-bgm.js?v=20261212180000';

/** E＝演出の最初からの秒 { act, crack, open, shake, pull, vanish, close, end }（act＝発動モーションの終わり） */
export const tune = E => ({
  len: E.end + 1.6, room: 3.4, wet: .45, drive: 4.2,
  play(b) {
    const { act, crack, open, shake, pull, vanish, close, end } = E;
    // 深い一打：間を空けて、長く尾を引く（半音上を少し混ぜて濁らせる）
    const deep = (at, v) => { b.drum(at, .15 * v, { dur: 1.7 }); b.timp(at, 'E2', .09 * v, { dur: 1.6 }); b.timp(at + .012, 'F2', .045 * v, { dur: 1.2 }); };
    deep(.12, .85); deep(act, .95); deep(crack + .5, 1); deep(open, 1.4); deep(shake, 1.05);
    // 底のうなり：半音でぶつかった低音が、揺れながら沈み続ける
    b.sink(.05, 'B2', 'F2', open - .1, .042, { attack: 1.0, det: .012, lp: 700, swell: 1.4 });
    b.sink(.3, 'C3', 'F#2', open - .35, .03, { attack: 1.2, det: .01, lp: 900, swell: 1.7, pan: .3 });
    // 不穏な低い合唱：2つの声がうめきながら、半音ずつ下へずり落ちる
    const moan = (at, len, hi, hiTo, lo, loTo, v) => {
      b.sink(at, hi, hiTo, len, .068 * v, { voice: 'men', attack: .3, release: .4, det: .007, pan: .4 });
      b.sink(at, lo, loTo, len, .076 * v, { voice: 'men', attack: .3, release: .4, det: .007, pan: -.4 });
    };
    moan(.5, crack - .5, 'Bb3', 'A3', 'G3', 'F#3', .65);
    moan(crack, .75, 'A3', 'G#3', 'F#3', 'F3', .9);
    moan(crack + .72, open - crack - .72, 'G#3', 'G3', 'F3', 'E3', 1);
    // 穴が開く：暗い塊が口を開けて、そのまま下へ
    moan(open, shake - open, 'G3', 'F3', 'E3', 'D3', 1.3);
    moan(shake - .03, pull - shake + .15, 'F3', 'E3', 'D3', 'C#3', 1.2);
    b.sink(open, 'F2', 'E2', pull - open, .045, { attack: .08, det: .01, lp: 800 });
    ['E3', 'F3', 'Bb3'].forEach((n, i) => b.brass(open, n, pull - open - .1, .022, { attack: .12, release: .35, bright: 1100, pan: (i - 1) * .35, swell: .8 }));
    // 引き込む高まり：高い所から次々に落ちる音が重なり、落ちる間隔がどんどん詰まる
    const names = ['E4', 'D4', 'C4', 'Bb3'], downs = ['E3', 'D3', 'C3', 'Bb2'];
    for (let t = pull - .15, gap = .36, i = 0; t < vanish - .22; i++, t += gap, gap = Math.max(.14, gap * .84)) {
      const k = Math.max(0, (t - pull) / (vanish - pull)), len = Math.min(.85, vanish - .05 - t);
      b.sink(t, names[i % 4], downs[i % 4], len, .03 + .055 * k, { attack: .12, release: .05, det: .006, lp: 1300 + 1200 * k, pan: i % 2 ? .6 : -.6 });
    }
    const fall = vanish - pull - .04;
    b.sink(pull, 'C#3', 'E2', fall, .05, { attack: .2, release: .04, det: .012, lp: 900, swell: 2.4 });
    b.sink(pull, 'G3', 'C#3', fall, .035, { voice: 'men', attack: .2, release: .04, pan: .4, swell: 2.4 });
    b.sink(pull, 'E3', 'Bb2', fall, .04, { voice: 'men', attack: .2, release: .04, pan: -.4, swell: 2.4 });
    ['B2', 'F3'].forEach((n, i) => b.brass(pull + .2, n, vanish - pull - .24, .02, { attack: .5, release: .04, bright: 1700, pan: i ? .3 : -.3, swell: 3 }));
    deep(pull + .05, .9); deep(pull + .75, 1);
    for (let t = vanish - .62, i = 0; t < vanish - .06; i++, t += .07) b.timp(t, 'E2', .014 + .075 * ((t - vanish + .62) / .62) ** 2, { dur: .25, pan: i % 2 ? .2 : -.2 });
    // 穴が閉じた後：低い余韻が半音沈みながら消える（旋律も締めの一打も無し）
    const rest = close + 1.0, len = end - rest + .4;   // 効果音が静まる終わりぎわまで残す
    b.sink(rest, 'E3', 'D#3', len, .048, { voice: 'men', attack: .6, release: 1.1, pan: -.3, swell: 1.2 });
    b.sink(rest, 'B2', 'Bb2', len, .045, { voice: 'men', attack: .6, release: 1.1, pan: .3, swell: 1.2 });
    b.sink(rest, 'F2', 'E2', len, .055, { attack: .5, release: 1.1, det: .01, lp: 600, swell: 1 });
  },
});

/** sfx＝効果音の道具、cues＝演出の時刻(秒。演出の始まりから)、lead＝前に付く発動モーションの長さ(秒) */
export function withBgm(sfx, cues, lead) {
  const A = t => lead + t, open = A(cues.open), vanish = A(cues.vanish), close = A(cues.close);
  const dips = [[0, 1], [open - .05, 1], [open + .02, .55], [open + .5, 1],     // 穴が開く一撃は引く
    [vanish - .07, 1], [vanish - .005, 0], [close + .95, 0], [close + 1.45, 1]];  // 札が消える瞬間から、閉じる一撃の後まで無音
  const E = { act: lead, crack: A(cues.crack), open, shake: A(cues.shake), pull: A(cues.pull), vanish, close, end: A(cues.end) };
  const sound = scoreBgm(sfx, { tune: tune(E), dips });
  /** 確かめ用：場面ごとの大きさと、重ねた一番大きい所 */
  const check = async () => {
    await sound.ready;
    const bgm = sound.piece(), fx = sound.effects(), sr = fx.sampleRate;
    const rms = (buf, a, z) => { let s = 0, n = 0; for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = a * sr | 0; i < Math.min(d.length, z * sr); i++) { s += d[i] * d[i]; n++; } } return +(Math.sqrt(s / (n || 1)) * 100).toFixed(1); };
    let peak = 0, over = 0; for (let c = 0; c < 2; c++) { const a = bgm.getChannelData(c), b = fx.getChannelData(c); for (let i = 0; i < Math.max(a.length, b.length); i++) { const v = Math.abs((a[i] || 0) + (b[i] || 0)); if (v > peak) peak = v; if (v > .96) over++; } }
    const spans = { 発動: [0, lead], 地割れ: [E.crack, open], 穴が開く: [open, E.pull], 吸い込み: [E.pull, vanish - .07], 消える_閉じる: [vanish, close + .95], 余韻: [close + 1.45, E.end], 終わり: [E.end, E.end + 1.5] };
    const flow = []; for (let t = 0; t < E.end + 1.5; t += .25) flow.push(rms(bgm, t, t + .25));
    return { peak: +peak.toFixed(3), over, flow: flow.join(' '), scenes: Object.fromEntries(Object.entries(spans).map(([k, [a, z]]) => [k, 'BGM ' + rms(bgm, a, z) + ' / SFX ' + rms(fx, a, z)])), times: Object.fromEntries(Object.entries(E).map(([k, v]) => [k, +v.toFixed(2)])) };
  };
  return Object.assign(sound, { check });
}
