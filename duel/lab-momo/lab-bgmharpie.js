// ハーピィの羽根帚の BGM（lab-45.html?card=無し 用・試作版）。曲の作り方と鳴らし方の土台は lab-bgm.js。
// 気高い女王の風：ト短調、ゆったりした3拍子。羽ばたきの拍（弦がふわっと膨らむ）→ 着水で一度静まる → 回転で弦が舞い上がり木管が旋回して盛り上がる → 割れる音は引く → 羽ばたきが遠ざかって静かに消える。
// サイクロン（激しいホ短調の嵐）と違うように、低音の刻みは使わず、大きく羽ばたく拍と上へ舞う弧で作る。決めの旋律や締めの一打は無し。
import { scoreBgm } from './lab-bgm.js?v=20261209700000';

/** 演出の時刻(秒)：着水・回転・割れる・風が去る・終わり（lab-harpie.js の傾けた見せ方の値） */
const T = { land: 3.1, spin: 4.25, rip: 6.6, leave: 8.4, end: 9.6 };

export const tune = E => ({
  len: E.end + 1.4, room: 2.8, wet: .38, drive: 4.4,
  play(b) {
    const { land, spin, rip, leave, end } = E;
    // 羽ばたき：弦の和音がふわっと膨らんですぐ引く
    const flap = (at, chord, v) => chord.forEach((n, i) => b.strings(at, n, .2, v, { attack: .15, release: .45, det: .006, vib: null, lp: 1700, pan: (i - 1) * .5, swell: .55, rv: .45 }));
    const run = (from, to, notes, play) => notes.forEach((n, i) => play(from + (to - from) * i / notes.length, n, i / (notes.length - 1)));

    // ① 静かな空：効果音の羽ばたきに合わせた拍と、ゆっくり昇る笛。最後に木管が着水へ駆け上がる
    [['G2', 'D3', 'Bb3', .028], ['G2', 'Eb3', 'Bb3', .036], ['G2', 'D3', 'C4', .046]].forEach(([x, y, z, v], i) => { const at = .25 + i * .9; flap(at, [x, y, z], v); b.timp(at + .12, 'G2', v * .65, { dur: .55 }); });
    b.strings(.1, 'G3', land - .25, .016, { attack: 1.2, release: .25, lp: 1500, swell: 1.9, pan: -.2 });
    b.strings(.5, 'D4', land - .65, .01, { attack: 1.3, release: .25, swell: 2.2, pan: .25 });
    [[.7, 'D5', .75], [1.55, 'G5', .45], [2.02, 'A5', .35]].forEach(([at, n, len]) => b.flute(at, n, len, .017, { pan: .3 }));
    run(2.45, land - .03, ['D4', 'G4', 'A4', 'Bb4', 'D5', 'G5'], (t, n, k) => b.reed(t, n, .09, .012 + .018 * k, { pan: -.35 + .7 * k }));

    // ② 着水：低い一打と広がる和音。笛が波紋のように下りて、一度静まる
    b.timp(land, 'G2', .085, { dur: 1.0 });
    ['G2', 'D3', 'Bb3'].forEach((n, i) => b.strings(land, n, spin - land - .1, .04, { attack: .06, release: .3, vib: null, lp: 1400, pan: (i - 1) * .4, swell: .55 }));
    [['D5', .08], ['Bb4', .3], ['G4', .52]].forEach(([n, d], i) => b.flute(land + d, n, .2, .022 - i * .004, { pan: i % 2 ? -.4 : .4 }));
    run(spin - .45, spin - .02, ['G3', 'Bb3', 'D4', 'G4', 'Bb4'], (t, n, k) => b.short(t, n, .016 + .026 * k, { attack: .01, release: .1, lp: 2600, pan: -.5 + k }));

    // ③ 回転：2小節の3拍子。1拍目に大きく羽ばたき、3拍目で返す。和音は ト短 → 変ホ → ハ短 → ニ と昇る
    const half = (rip - spin) / 4;
    const chords = [
      { low: 'G2', brass: ['G3', 'D4', 'G4'], arp: ['G3', 'Bb3', 'D4', 'G4', 'Bb4', 'D5'], turn: ['D5', 'Eb5', 'D5', 'C5'] },
      { low: 'Eb3', brass: ['G3', 'Eb4', 'Bb4'], arp: ['Bb3', 'Eb4', 'G4', 'Bb4', 'Eb5', 'G5'], turn: ['G5', 'A5', 'G5', 'F5'] },
      { low: 'C3', brass: ['G3', 'Eb4', 'C5'], arp: ['C4', 'Eb4', 'G4', 'C5', 'Eb5', 'G5'], turn: ['G5', 'G#5', 'G5', 'F5'] },
      { low: 'D3', brass: ['A3', 'F#4', 'D5'], arp: ['D4', 'F#4', 'A4', 'D5', 'F#5', 'A5'], turn: ['A5', 'Bb5', 'A5', 'G5'] },
    ];
    chords.forEach((c, h) => {
      const at = spin + h * half, v = .75 + h * .17;
      c.brass.forEach((n, i) => b.brass(at, n, half - .06, .021 * v, { attack: .12, release: .16, bright: 2100, pan: (i - 1) * .35, swell: 1.35 }));
      b.strings(at, c.low, half - .05, .045 * v, { attack: .08, release: .15, vib: null, lp: 1100, swell: 1.15 });
      if (h % 2 === 0) { b.drum(at, .085 * v, { dur: .8 }); b.timp(at, 'G2', .06 * v, { dur: .7 }); flap(at, [c.low, c.brass[0], c.brass[1]], .045 * v); }
      else { flap(at + half * .33, [c.brass[0], c.brass[1], c.brass[2]], .03 * v); b.timp(at + half * .33, 'D3', .035 * v, { dur: .35 }); }
      // 舞い上がる弦：下から上へ、左から右へ弧を描く
      run(at, at + half, c.arp, (t, n, k) => b.short(t, n, (.018 + .02 * k) * v, { attack: .012, release: .12, lp: 3400, pan: (h % 2 ? 1 : -1) * (-.75 + 1.5 * k), rv: .4 }));
      // 旋回する木管：4音の小さな輪が左右を回る
      run(at, at + half, c.turn, (t, n, k) => (h % 2 ? b.flute : b.reed)(t, n, half / 4 - .03, (h % 2 ? .022 : .018) * v, { attack: .02, release: .08, pan: Math.sin((h + k) * 3.3) * .7 }));
    });
    run(rip - .32, rip - .01, ['D5', 'E5', 'F#5', 'G5', 'A5', 'Bb5'], (t, n, k) => { b.short(t, n, .03 + .02 * k, { attack: .008, release: .07, lp: 4200 }); b.reed(t, n, .04, .016, { pan: .3 }); });

    // ④ 割れる：ト短調の大きな和音を開いて、そのまま風にまかせて引いていく
    b.drum(rip, .17, { dur: 1.4 }); b.timp(rip, 'G2', .11, { dur: 1.3 });
    ['G3', 'D4', 'G4', 'Bb4'].forEach((n, i) => b.brass(rip, n, leave - rip - .35, .033, { attack: .06, release: .5, bright: 2400, pan: (i - 1.5) * .3, swell: .6 }));
    ['G2', 'D3'].forEach((n, i) => b.strings(rip, n, leave - rip - .2, .05, { attack: .08, release: .5, vib: null, lp: 1200, swell: .6, pan: i ? .3 : -.3 }));
    ['D5', 'G5'].forEach((n, i) => b.strings(rip + .1, n, leave - rip - .2, .022, { attack: .25, release: .6, lp: 3800, pan: i ? .45 : -.45, swell: .8 }));
    run(rip + .95, rip + 1.5, ['G4', 'Bb4', 'D5', 'G5', 'Bb5', 'D6'], (t, n, k) => b.short(t, n, .028 - .016 * k, { attack: .012, release: .16, lp: 3600, pan: -.6 + 1.2 * k, rv: .6 }));

    // ⑤ 風が去る：羽ばたきが遠ざかり、高い弦と笛の長い一音が静かに消える
    flap(leave - .12, ['G2', 'D3', 'Bb3'], .032); flap(leave + .55, ['G2', 'D3', 'Bb3'], .018);
    b.flute(leave - .2, 'D5', end - leave, .016, { attack: .3, release: .8, swell: .4, pan: -.2 });
    b.strings(leave - .3, 'G4', end - leave + .1, .014, { attack: .4, release: .9, swell: .35, pan: .3 });
    b.strings(leave - .3, 'G3', end - leave + .1, .018, { attack: .4, release: .9, lp: 1000, swell: .35, pan: -.3 });
  },
});

/** sfx＝効果音の道具、breaks＝札が割れる時刻（秒。演出の始まりから）の並び */
export function withBgm(sfx, breaks) {
  const first = Math.min(T.rip, ...breaks), last = Math.max(T.rip, ...breaks);
  const dips = [[0, 1], [first - .06, 1], [first + .01, .3], [last + .3, .35], [last + .85, 1]];   // 割れる音の間は引く
  const sound = scoreBgm(sfx, { tune: tune(T), dips });
  /** 確かめ用：場面ごとの大きさと、重ねた一番大きい所 */
  const check = async () => {
    await sound.ready;
    const bgm = sound.piece(), fx = sound.effects(), sr = fx.sampleRate;
    const rms = (buf, a, z) => { let s = 0, n = 0; for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = a * sr | 0; i < Math.min(d.length, z * sr); i++) { s += d[i] * d[i]; n++; } } return +(Math.sqrt(s / (n || 1)) * 100).toFixed(1); };
    let peak = 0, over = 0; for (let c = 0; c < 2; c++) { const a = bgm.getChannelData(c), b = fx.getChannelData(c); for (let i = 0; i < Math.max(a.length, b.length); i++) { const v = Math.abs((a[i] || 0) + (b[i] || 0)); if (v > peak) peak = v; if (v > .96) over++; } }
    const spans = { 静かな空: [0, T.land], 着水: [T.land, T.spin], 回転: [T.spin, T.rip], 割れる: [T.rip, last + .3], 割れた後: [last + .85, T.leave], 風が去る: [T.leave, T.end], 終わり: [T.end, T.end + 1.3] };
    const flow = []; for (let t = 0; t < T.end + 1.3; t += .25) flow.push(rms(bgm, t, t + .25));
    return { peak: +peak.toFixed(3), over, flow: flow.join(' '), scenes: Object.fromEntries(Object.entries(spans).map(([k, [a, z]]) => [k, 'BGM ' + rms(bgm, a, z) + ' / SFX ' + rms(fx, a, z)])), breaks: breaks.map(t => +t.toFixed(2)) };
  };
  return Object.assign(sound, { check });
}
