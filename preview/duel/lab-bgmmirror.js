// ミラーフォースの BGM（lab-45.html?card=mirror 用・試作版）。曲の作り方と鳴らし方の土台は lab-bgm.js。
// 緊迫 → 光の壁が立つ瞬間に荘重で力強く → はね返して解き放つ → 大爆発は無音 → 重い余韻が静かに消える。
// 効果音の壁の共鳴が「ホ・ロ」なので、ホ短調。ゆっくりした重い和音（低い金管・低い男声・弦・大太鼓）で、行進の刻み・オルガン・決めの旋律は使わない。
import { scoreBgm } from './lab-bgm.js?v=20261209660000';

/** E＝演出の最初からの秒 { act, fire, open, hit, ret, final, end }（act＝発動モーションの終わり） */
export const tune = E => ({
  len: E.end + 1.5, room: 3.0, wet: .4, drive: 2.8,
  play(b) {
    const { act, fire, open, hit, ret, final, end } = E;
    // 緊迫：低い弦のうなりに半音上の音が忍び寄り、心臓の鼓動のような一打が詰まってくる
    b.strings(.05, 'E2', open - .15, .07, { attack: 1.0, release: .2, vib: null, lp: 800, swell: 1.4, pan: -.2 });
    b.strings(.2, 'E3', open - .3, .035, { attack: 1.2, release: .2, lp: 1200, swell: 1.7, pan: .2 });
    b.strings(act, 'F3', open - act - .1, .028, { attack: .9, release: .12, lp: 1600, swell: 2.2 });
    [.15, .95, 1.65, 2.25, 2.75, 3.15, 3.4].filter(t => t < open - .1).forEach((t, i) => { b.timp(t, 'E2', .05 + i * .012, { dur: .5 }); b.timp(t + .16, 'E2', .03 + i * .008, { dur: .3 }); });
    // 弦の震え（トレモロ）：撃たれる瞬間へ向けて強くなる
    for (let t = act, i = 0; t < open - .06; i++, t += .09) { const k = (t - act) / (open - act); b.short(t, i % 2 ? 'C4' : 'B3', .018 + .055 * k * k, { pan: i % 2 ? .45 : -.45 }); }
    b.brass(fire - .5, 'B2', open - fire + .45, .035, { attack: .4, release: .08, bright: 1500, swell: 2.4 });
    // 壁が立つ：重い和音の塊（ホ短調 → ハ → イ短調 → ロ）。低音が一歩ずつ動く
    const wall = (at, len, low, chord, v = 1, o = {}) => {
      b.strings(at, low, len, .06 * v, { attack: .1, release: .25, vib: null, lp: 900, ...o });
      chord.forEach((n, i) => { b.brass(at, n, len, .038 * v, { attack: .09, release: .25, bright: 2100, pan: (i - 1.5) * .3, swell: o.swell ?? 1.1 }); });
      [chord[0], chord[1]].forEach((n, i) => b.men(at, n, len, .05 * v, { attack: .14, release: .3, pan: i ? .45 : -.45, swell: o.swell ?? 1.1 }));
      b.strings(at, chord[chord.length - 1].replace(/\d/, d => +d + 1), len, .022 * v, { attack: .15, release: .25, lp: 3600, pan: .1, swell: o.swell ?? 1.1 });
    };
    const strike = (at, note, v) => { b.drum(at, .16 * v, { dur: 1.2 }); b.timp(at, note, .11 * v, { dur: 1.1 }); };
    const t1 = hit + (ret - hit) * .36, t2 = hit + (ret - hit) * .68;
    strike(open, 'E2', 1.4); wall(open, t1 - open - .05, 'E2', ['E3', 'B3', 'E4', 'G4'], 1.4);
    strike(t1, 'C3', .8); wall(t1, t2 - t1 - .05, 'C3', ['E3', 'G3', 'C4', 'E4'], 1);
    strike(t2, 'A2', .85); wall(t2, ret - t2 - .05, 'A2', ['E3', 'A3', 'C4', 'E4'], 1.05);
    // はね返す：低音が上がり（ハ → ニ）、和音がふくらみ続けて爆発へ
    const mid = ret + (final - ret) * .5;
    strike(ret, 'C3', 1.1); wall(ret, mid - ret - .04, 'C3', ['G3', 'C4', 'E4', 'G4'], 1.15, { swell: 1.3 });
    wall(mid, final - mid - .1, 'D3', ['A3', 'D4', 'F#4', 'A4'], 1.25, { swell: 1.7 });
    for (let t = mid, i = 0; t < final - .12; i++, t += .095) b.timp(t, 'D3', .012 + .08 * ((t - mid) / (final - mid)) ** 2, { dur: .22, pan: i % 2 ? .2 : -.2 });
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
    return { peak: +peak.toFixed(3), over, scenes: Object.fromEntries(Object.entries(spans).map(([k, [a, z]]) => [k, 'BGM ' + rms(bgm, a, z) + ' / SFX ' + rms(fx, a, z)])), times: { open: +open.toFixed(2), hit: +hit.toFixed(2), ret: +A(cues.ret).toFixed(2), final: +final.toFixed(2), end: +A(cues.end).toFixed(2), breaks: cues.breaks.map(t => +A(t).toFixed(2)) } };
  };
  return Object.assign(sound, { check });
}
