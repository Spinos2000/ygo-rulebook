// ブラック・ホールの BGM（lab-45.html?card=hole 用・試作版）。曲の作り方と鳴らし方の土台は lab-bgm.js。
// 宇宙規模の脅威：うねる超低音と、深く揺れてゆがむ不協和な合唱。左右を回りながら速くなり、上へ巻き上がる渦の音型 → 中心に潰れ込む瞬間に高まりきって無音 → 低い余韻が消える。
// 奈落（半音で沈む低音とうめき）とは逆に、「回って巻き上がる」で作る。効果音は低い轟音が主なので、合唱と渦は高めの音域に置く。
import { scoreBgm } from './lab-bgm.js?v=20261209690000';

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
/** 音名を半音 n 個ぶん上下する */
const up = (name, n) => { const m = /^([A-G][#b]?)(\d)$/.exec(name), v = Number(m[2]) * 12 + NAMES.indexOf(m[1]) + n; return NAMES[v % 12] + Math.floor(v / 12); };

/** E＝演出の最初からの秒 { act, born, pull, fall, end }（act＝発動モーションの終わり、born＝黒い球が現れる、fall＝球が潰れて札が落ちる） */
export const tune = E => ({
  len: E.end + 1.5, room: 3.2, wet: .42, drive: 4.4,
  play(b) {
    const { act, born, pull, fall, end } = E;
    const cut = fall - .06;   // ここで全部を断ち切る
    // うねる超低音：わずかにずれた2音が膨らんでは引き、間隔がだんだん詰まる
    const heave = (from, to, step, v0, v1) => {
      for (let t = from, i = 0; t < to - .2; t += step, i++) {
        const v = v0 + (v1 - v0) * ((t - from) / (to - from));
        const swell = (at, note, vol) => { const len = Math.min(step * .9, to - at - .1); if (len > .1) b.strings(at, note, len, vol, { attack: len * .6, release: .12, det: .016, vib: [1.4, .02, 0], lp: 650, swell: .6 }); };
        swell(t, i % 2 ? 'F2' : 'E2', v);
        swell(t + step * .5, i % 2 ? 'B2' : 'Bb2', v * .6);
      }
    };
    heave(.05, born, .8, .035, .062);
    heave(born, cut, .5, .06, .072);
    // ゆがむ合唱：ぶつかり合う高めの声が、それぞれ違う速さで大きく揺れる
    const warped = (at, len, chord, v, o = {}) => chord.forEach((n, i) => b.choir(at, n, len, v, { attack: .55, release: .2, vib: [1.7 + i * .55, .02 + i * .004, 0], pan: (i - (chord.length - 1) / 2) * .4, ...o }));
    warped(.5, born - .55, ['E4', 'F4', 'B4'], .013, { attack: 1.4, swell: 2 });
    warped(born, pull - born + .1, ['C4', 'F#4', 'G4', 'C#5'], .028, { attack: .1, swell: 1.1 });
    warped(pull, cut - pull - .7, ['D4', 'G#4', 'A4', 'D#5'], .028, { attack: .3, swell: 1.45 });
    warped(cut - 1.2, 1.2, ['E4', 'Bb4', 'B4', 'F5'], .038, { attack: .2, release: .05, swell: 2.1 });
    ['C3', 'F#3'].forEach((n, i) => b.men(born, n, cut - born, .034, { attack: .2, release: .05, vib: [1.5 + i * .7, .022, 0], pan: i ? .35 : -.35, swell: 1.7 }));
    // 渦：6つの音がぐるぐる回る。始めはゆっくり、どんどん速く、半音ずつ上へ巻き上がる
    const ring = ['E4', 'Bb4', 'F5', 'B4', 'C5', 'F#4'];
    for (let t = act - .35, i = 0, phase = 0; t < cut - .04; i++) {
      const k = Math.max(0, Math.min(1, (t - act) / (cut - act))), n = up(ring[i % 6], Math.floor(k * k * 9)), v = .012 + .036 * k ** 1.3, pan = Math.sin(phase) * .85;
      b.short(t, n, v, { attack: .006, release: .09, lp: 2600 + 3200 * k, pan, rv: .4 });
      b.short(t, up(n, -12), v * .7, { attack: .006, release: .07, lp: 2000, pan, rv: .3 });
      t += .21 - .165 * k ** .75; phase += .55 + .55 * k;
    }
    // 黒い球が現れる：重い一打と、濁った金管の塊
    b.drum(born, .22, { dur: 1.6 }); b.timp(born, 'E2', .13, { dur: 1.4 });
    ['E3', 'Bb3', 'B3'].forEach((n, i) => b.brass(born, n, .85, .032, { attack: .06, release: .4, bright: 1900, pan: (i - 1) * .4, swell: .8 }));
    b.drum(pull, .12, { dur: 1.2 });
    ['B2', 'F3', 'C4'].forEach((n, i) => b.brass(pull + .7, n, cut - pull - .72, .018, { attack: .6, release: .04, bright: 2300, pan: (i - 1) * .35, swell: 3.2 }));
    // 潰れ込む：全部が中心へ絞られて、一気にせり上がる
    [['E3', 'E5'], ['F3', 'F5'], ['Bb2', 'Bb4']].forEach(([from, to], i) => b.sink(cut - 1.15, from, to, 1.13, .026, { attack: .3, release: .03, det: .006, lp: 5200, pan: (i - 1) * .3, rv: .45, swell: 2.8 }));
    for (let t = cut - .7, i = 0; t < cut - .05; i++, t += .062) b.timp(t, 'E2', .015 + .08 * ((t - cut + .7) / .7) ** 2, { dur: .22, pan: i % 2 ? .25 : -.25 });
    // 札が落ちた後：解決しない低い余韻だけが、揺れながら消える（旋律も締めの一打も無し）
    const rest = fall + 1.2, len = end - rest + .35;
    b.strings(rest, 'E2', len, .055, { attack: .5, release: 1.0, det: .012, vib: [1.1, .014, 0], lp: 600, swell: .7 });
    b.men(rest, 'E3', len, .045, { attack: .6, release: 1.0, vib: [1.3, .018, 0], pan: -.35, swell: .7 });
    b.men(rest, 'Bb3', len, .028, { attack: .8, release: 1.0, vib: [1.8, .022, 0], pan: .35, swell: .6 });
  },
});

/** sfx＝効果音の道具、cues＝演出の時刻(秒。演出の始まりから)、lead＝前に付く発動モーションの長さ(秒) */
export function withBgm(sfx, cues, lead) {
  const A = t => lead + t, born = A(2.0), pull = A(2.9), fall = A(cues.fall);   // 球が現れる・吸い込みが始まる時刻は効果音と同じ
  const dips = [[0, 1], [born - .05, 1], [born + .02, .6], [born + .45, 1],     // 球が現れる重い一発は引く
    [fall - .07, 1], [fall - .02, 0], [fall + 1.15, 0], [fall + 1.65, 1]];      // 潰れた瞬間から札が落ちきるまで無音
  const E = { act: lead, born, pull, fall, end: A(cues.end) };
  const sound = scoreBgm(sfx, { tune: tune(E), dips });
  /** 確かめ用：場面ごとの大きさと、重ねた一番大きい所 */
  const check = async () => {
    await sound.ready;
    const bgm = sound.piece(), fx = sound.effects(), sr = fx.sampleRate;
    const rms = (buf, a, z) => { let s = 0, n = 0; for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = a * sr | 0; i < Math.min(d.length, z * sr); i++) { s += d[i] * d[i]; n++; } } return +(Math.sqrt(s / (n || 1)) * 100).toFixed(1); };
    let peak = 0, over = 0; for (let c = 0; c < 2; c++) { const a = bgm.getChannelData(c), b = fx.getChannelData(c); for (let i = 0; i < Math.max(a.length, b.length); i++) { const v = Math.abs((a[i] || 0) + (b[i] || 0)); if (v > peak) peak = v; if (v > .96) over++; } }
    const spans = { 発動: [0, lead], 揺れと暗転: [lead, born], 球が現れる: [born, pull], 吸い込み: [pull, fall - 1], 潰れ込む: [fall - 1, fall - .07], 無音: [fall, fall + 1.1], 余韻: [fall + 1.65, E.end], 終わり: [E.end, E.end + 1.4] };
    const flow = []; for (let t = 0; t < E.end + 1.4; t += .25) flow.push(rms(bgm, t, t + .25));
    return { peak: +peak.toFixed(3), over, flow: flow.join(' '), scenes: Object.fromEntries(Object.entries(spans).map(([k, [a, z]]) => [k, 'BGM ' + rms(bgm, a, z) + ' / SFX ' + rms(fx, a, z)])), times: Object.fromEntries(Object.entries(E).map(([k, v]) => [k, +v.toFixed(2)])) };
  };
  return Object.assign(sound, { check });
}
