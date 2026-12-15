// ミラーフォースの BGM（lab-45.html?card=mirror 用・試作版）。曲の作り方と鳴らし方の土台は lab-bgm.js。
// 息が詰まる緊迫（速くなる心音・半音で迫る低弦の刻み・上がっていく不協和な震え・金管の警告）→ 壁が立つ重い一打 → 緩めずにはね返す → 大爆発で断ち切る → 低い余韻が消える。
// 効果音の壁の共鳴が「ホ・ロ」なので、ホ短調。決めの旋律は使わない。
import { scoreBgm } from './lab-bgm.js?v=20261212180000';

/** E＝演出の最初からの秒 { act, fire, open, hit, ret, final, end }（act＝発動モーションの終わり） */
export const tune = E => ({
  len: E.end + 1.5, room: 2.4, wet: .32, drive: 3.0,
  play(b) {
    const { act, fire, open, hit, ret, final, end } = E;
    const cut = open - .11;   // 壁が立つ直前に一瞬だけ息を呑む
    // 心臓の鼓動：始めはゆっくり、どんどん速く大きく。太鼓の胴鳴りを重ねる
    const heart = (at, gap, v) => { b.beat(at, v, 1); b.beat(at + Math.min(.17, gap * .4), v * .7, .9); b.timp(at, 'E2', v * .45, { dur: Math.min(.5, gap * .9) }); };
    for (let t = .08, gap = .62; t < cut - .05; t += gap, gap = Math.max(.22, gap * .83)) heart(t, gap, .1 + .13 * (t / cut) ** 1.4);
    // 低い弦の速い刻み：同じ音を繰り返しながら半音ずつ迫る
    const grind = (from, to, step, notes, v0, v1) => {
      for (let t = from, i = 0; t < to; i++, t += step) {
        const k = (t - from) / (to - from), n = notes[i % notes.length], v = (v0 + (v1 - v0) * k) * (i % 4 ? 1 : 1.45);
        b.short(t, n, v, { attack: .008, release: .05, lp: 1500, pan: -.15, rv: .18 });
        b.short(t, n.replace(/\d/, d => +d + 1), v * .55, { attack: .008, release: .05, lp: 2200, pan: .15, rv: .18 });
      }
    };
    grind(.1, act, .125, ['E2', 'E2', 'E2', 'E2', 'E2', 'E2', 'F2', 'E2'], .035, .055);
    grind(act, act + 1.05, .115, ['E2', 'E2', 'F2', 'E2', 'E2', 'E2', 'F2', 'E2'], .055, .07);
    grind(act + 1.05, cut, .095, ['E2', 'F2', 'E2', 'F2', 'E2', 'F#2', 'F2', 'F#2'], .065, .1);
    // 高い弦の震え：半音でぶつかった2音が、少しずつ上へ
    const shiver = (from, to, pairs, v0, v1) => {
      for (let t = from, i = 0; t < to; i++, t += .062) {
        const k = (t - from) / (to - from), pair = pairs[Math.min(pairs.length - 1, k * pairs.length | 0)];
        b.short(t, pair[i % 2], v0 + (v1 - v0) * k * k, { attack: .01, release: .07, lp: 5200, pan: i % 2 ? .5 : -.5, rv: .35 });
      }
    };
    shiver(.35, open - .02, [['B4', 'C5'], ['C5', 'C#5'], ['C#5', 'D5'], ['D5', 'D#5'], ['D#5', 'E5'], ['E5', 'F5']], .008, .042);
    // 低いうなり
    b.strings(.05, 'E2', cut - .05, .05, { attack: .35, release: .06, vib: null, lp: 700, swell: 1.7 });
    b.strings(act, 'F3', cut - act, .024, { attack: .5, release: .06, lp: 1700, swell: 2.4, pan: .25 });
    // 金管の短い警告：ぶつかる2音を「ダ、ダッ」と。壁が近づくほど間が詰まる
    const alarm = (at, v, pair = ['E4', 'F4'], long = .17) => pair.forEach((n, i) => {
      b.brass(at, n, .07, v, { attack: .018, release: .07, bright: 3200, pan: i ? .3 : -.3, rv: .4 });
      b.brass(at + .14, n, long, v * 1.15, { attack: .018, release: .1, bright: 3400, pan: i ? .3 : -.3, rv: .4 });
    });
    alarm(.55, .03); alarm(act + .1, .042); alarm(act + .85, .05, ['F4', 'F#4']); alarm(act + 1.35, .056, ['F#4', 'G4']);
    b.brass(fire - .55, 'B2', cut - fire + .55, .04, { attack: .4, release: .05, bright: 1900, swell: 2.6 });
    // 壁が立つ：重い和音の塊。低音はぶつかったまま、緩めない（ホ短調 → ホの上にヘ → ロの上に半音の濁り）
    const wall = (at, len, low, chord, v = 1, o = {}) => {
      b.strings(at, low, len, .06 * v, { attack: .06, release: .15, vib: null, lp: 900, ...o });
      chord.forEach((n, i) => { b.brass(at, n, len, .036 * v, { attack: .05, release: .15, bright: 2300, pan: (i - 1.5) * .3, swell: o.swell ?? 1.1 }); });
      [chord[0], chord[1]].forEach((n, i) => b.men(at, n, len, .048 * v, { attack: .1, release: .2, pan: i ? .45 : -.45, swell: o.swell ?? 1.1 }));
    };
    const strike = (at, note, v) => { b.drum(at, .16 * v, { dur: 1.1 }); b.timp(at, note, .11 * v, { dur: .9 }); };
    const t1 = hit + (ret - hit) * .36, t2 = hit + (ret - hit) * .68;
    strike(open, 'E2', 1.45); wall(open, t1 - open - .04, 'E2', ['E3', 'B3', 'E4', 'G4'], 1.35);
    strike(t1, 'E2', .95); wall(t1, t2 - t1 - .04, 'E2', ['F3', 'A3', 'C4', 'F4'], 1, { swell: 1.25 });
    strike(t2, 'B2', 1); wall(t2, ret - t2 - .04, 'B2', ['D#3', 'A3', 'C4', 'F#4'], 1.1, { swell: 1.35 });
    // 壁の後ろでも、鼓動と刻みと震えは止めない
    for (let t = open + .34; t < ret - .15; t += .3) heart(t, .3, .1);
    grind(open + .12, ret - .02, .115, ['E2', 'E2', 'F2', 'E2'], .05, .08);
    shiver(open + .3, ret, [['B4', 'C5'], ['C5', 'C#5'], ['C#5', 'D5']], .012, .03);
    // はね返す：濁った和音のまま上へ押し上げて、爆発で断ち切る
    const mid = ret + (final - ret) * .5;
    strike(ret, 'C3', 1.15); wall(ret, mid - ret - .03, 'C3', ['F#3', 'C4', 'D#4', 'A4'], 1.15, { swell: 1.35 });
    wall(mid, final - mid - .1, 'D3', ['G#3', 'D4', 'F4', 'B4'], 1.25, { swell: 1.9 });
    alarm(ret + .08, .045, ['B4', 'C5'], .14);
    grind(ret + .02, final - .1, .085, ['F#2', 'F#2', 'G2', 'F#2', 'G#2', 'G2', 'A2', 'G#2'], .065, .11);
    shiver(ret, final - .1, [['D5', 'D#5'], ['D#5', 'E5'], ['E5', 'F5'], ['F5', 'F#5']], .018, .048);
    for (let t = ret + .25, gap = .26; t < final - .18; t += gap, gap = Math.max(.17, gap * .87)) heart(t, gap, .1 + .1 * (t - ret) / (final - ret));
    for (let t = mid + .1, i = 0; t < final - .11; i++, t += .08) b.timp(t, 'D3', .015 + .085 * ((t - mid) / (final - mid)) ** 2, { dur: .2, pan: i % 2 ? .2 : -.2 });
    // 大爆発の後：旋律も一打も入れず、低い和音の余韻だけが静かに消える
    const rest = final + 1.0, len = end - rest;
    b.men(rest, 'E3', len, .045, { attack: .8, release: 1.3, pan: -.3, swell: .45 });
    b.men(rest, 'B3', len, .03, { attack: 1.0, release: 1.3, pan: .3, swell: .4 });
    b.strings(rest, 'E2', len, .055, { attack: .7, release: 1.3, vib: null, lp: 700, swell: .45 });
    b.strings(rest, 'G3', len, .022, { attack: 1.1, release: 1.3, lp: 1200, swell: .35 });
  },
});

/** sfx＝効果音の道具、cues＝演出の時刻(秒。演出の始まりから)、lead＝前に付く発動モーションの長さ(秒) */
export function withBgm(sfx, cues, lead) {
  const A = t => lead + t, final = A(cues.final), hit = A(cues.hit), open = A(cues.open);
  const dips = [[0, 1], [hit - .05, 1], [hit + .02, .6], [hit + .4, 1]];
  for (const t of cues.breaks.map(A).filter(t => t > hit + .5 && t < final - .3)) dips.push([t - .04, 1], [t + .02, .3], [t + .24, 1]);   // 敵が割れる音の瞬間は引く
  dips.push([final - .1, 1], [final - .02, 0], [final + .95, 0], [final + 1.5, 1]);   // 大爆発は無音
  const sound = scoreBgm(sfx, { tune: tune({ act: lead, fire: A(cues.fire), open, hit, ret: A(cues.ret), final, end: A(cues.end) }), dips });
  /** 確かめ用：場面ごとの大きさと、重ねた一番大きい所 */
  const check = async () => {
    await sound.ready;
    const bgm = sound.piece(), fx = sound.effects(), sr = fx.sampleRate;
    const rms = (buf, a, z) => { let s = 0, n = 0; for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = a * sr | 0; i < Math.min(d.length, z * sr); i++) { s += d[i] * d[i]; n++; } } return +(Math.sqrt(s / (n || 1)) * 100).toFixed(1); };
    let peak = 0, over = 0; for (let c = 0; c < 2; c++) { const a = bgm.getChannelData(c), b = fx.getChannelData(c); for (let i = 0; i < Math.max(a.length, b.length); i++) { const v = Math.abs((a[i] || 0) + (b[i] || 0)); if (v > peak) peak = v; if (v > .96) over++; } }
    const spans = { 発動: [0, lead], 緊迫: [lead, open], 壁が立つ: [open, hit + .05], 受け止める: [hit + .4, A(cues.ret)], はね返し: [A(cues.ret), final - .1], 大爆発: [final, final + .95], 余韻: [final + 1.5, A(cues.end)], 終わり: [A(cues.end), A(cues.end) + 1.4] };
    const flow = []; for (let t = 0; t < final; t += .25) flow.push(rms(bgm, t, t + .25));
    return { peak: +peak.toFixed(3), over, flow: flow.join(' '), scenes: Object.fromEntries(Object.entries(spans).map(([k, [a, z]]) => [k, 'BGM ' + rms(bgm, a, z) + ' / SFX ' + rms(fx, a, z)])), times: { open: +open.toFixed(2), hit: +hit.toFixed(2), ret: +A(cues.ret).toFixed(2), final: +final.toFixed(2), end: +A(cues.end).toFixed(2), breaks: cues.breaks.map(t => +A(t).toFixed(2)) } };
  };
  return Object.assign(sound, { check });
}
