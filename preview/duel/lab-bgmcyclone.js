// サイクロンの BGM（lab-45.html?card=cyclone 用・試作版）。曲の作り方と鳴らし方の土台は lab-bgm.js。
// 速くて激しい嵐の曲（ホ短調、約137拍）。渦を巻くように上り下りする弦の十六分、低い金管の突き上げ、太鼓。
//   選んでいる間：風が溜まる緊張の4小節の繰り返し（2小節目の頭＝竜巻が立ち上がる時に一段上がる）
//   タップした後：一気に駆け上がる → 雷と札が割れる音の間は引く → 嵐が戻り、渦がほどけて、短い一打で締める
import { cardBgm, offline } from './lab-bgm.js?v=20261209640000';

const Q = .4375, S16 = Q / 4;   // 1拍と十六分の秒（2小節目の頭が、竜巻の立ち上がり 1.75秒に合う）
const up = (n, k = 1) => n.replace(/\d/, d => +d + k);

/** 弦の渦：十六分で上って下りる。2オクターブ重ねて、風の音の上でも聞こえるようにする */
function swirl(b, at, notes, count, v, { step = S16, rise = 0 } = {}) {
  for (let i = 0; i < count; i++) {
    const k = i % (notes.length * 2 - 2), n = notes[k < notes.length ? k : notes.length * 2 - 2 - k], t = at + i * step, g = v * (i % 4 === 0 ? 1.3 : 1) * (1 + rise * i / count), pan = Math.sin(i * Math.PI / 6) * .7;
    b.short(t, n, g, { pan, rv: .25, attack: .008 }); b.short(t, up(n), g * .6, { pan: -pan, rv: .25, attack: .008, lp: 3400 });
  }
}
const boom = (b, at, v, note = 'E2') => { b.drum(at, .13 * v, { dur: .55 }); b.timp(at, note, .1 * v, { dur: .45 }); };
const stab = (b, at, notes, len, v, o = {}) => notes.forEach((n, i) => b.brass(at, n, len, v, { attack: .035, release: .08, bright: 2400, pan: (i - 1) * .3, swell: 1.5, ...o }));

/** C＝タップした瞬間からの秒 { strike, hit, calm, cast } */
export const tune = C => {
  const back = C.hit + .62, close = C.cast - .1;   // back＝嵐が戻る所、close＝締めの一打
  return {
    len: 16 * Q, room: 1.9, wet: .3, drive: 2.6,
    outroLen: close + 1.4, outroPeak: .34, outroDrive: 2.5,   // 大きさは、効果音と足して上限を超えない所まで自動で下がる
    play(b) {
      const bar = 4 * Q;
      // 小節ごと：[渦の音, 低音, 金管の突き上げ]（ホ短調→ホ短調→ヘ→ロ）
      [[['E3', 'G3', 'B3', 'E4', 'G4'], 'E2', ['E3', 'B3']], [['E3', 'G3', 'B3', 'E4', 'G4'], 'E2', ['E3', 'B3', 'E4']],
        [['F3', 'A3', 'C4', 'F4', 'A4'], 'F2', ['F3', 'C4', 'F4']], [['F#3', 'A3', 'B3', 'D#4', 'F#4'], 'B2', ['F#3', 'B3', 'D#4']]].forEach(([run, low, br], i) => {
        const at = i * bar, v = i ? 1 : .75;
        swirl(b, at, run, 16, .05 * v);
        b.strings(at, low, bar - .1, .045 * v, { attack: .12, release: .2, lp: 900 });
        // 太鼓：1拍目・2拍目の裏・3拍目・4拍目（追い立てる刻み）
        [[0, 1], [1.5, .6], [2, .8], [3, .55], [3.5, .45]].forEach(([k, g]) => boom(b, at + k * Q, g * v, low));
        // 低い金管の突き上げ：1拍目と、3拍目の裏から小節の終わりへ
        stab(b, at, br, Q * .8, .05 * v); stab(b, at + 2.5 * Q, br, Q * 1.3, .045 * v, { swell: 2 });
        // 高い弦の緊張
        b.strings(at, up(br[br.length - 1]), bar - .1, .022 * v, { attack: .3, release: .15, vib: [7.5, .008, 0], swell: 1.7, lp: 4200, pan: i % 2 ? .5 : -.5 });
      });
      for (let k = 0; k < 4; k++) b.timp(4 * bar - Q + k * S16, 'B2', .03 + k * .022, { dur: .2 });   // 次の周へ押し込む連打
    },
    outro(b) {
      const { strike, hit } = C;
      // タップ：一気に駆け上がる
      ['E4', 'F#4', 'G4', 'A4', 'B4', 'C5', 'D#5', 'E5'].forEach((n, i, a) => { const t = i * strike / a.length; b.short(t, n, .07 + i * .008, { pan: -.6 + i * .17, attack: .006 }); b.short(t, up(n), .04 + i * .005, { lp: 3800, attack: .006 }); b.timp(t, 'B2', .02 + i * .01, { dur: .12 }); });
      stab(b, 0, ['B2', 'F#3', 'B3'], strike - .02, .05, { attack: .02, release: .03, swell: 2.4 });
      // 雷と、札が割れる間：何も足さない（大きさも下げる）
      // 嵐が戻る
      boom(b, back, 1.3); stab(b, back, ['E3', 'G3', 'B3', 'E4'], Q * .9, .06, { bright: 3000 });
      swirl(b, back, ['E4', 'G4', 'B4', 'E5', 'G5'], Math.round((close - back - Q) / S16), .06);
      [1, 2].forEach(k => boom(b, back + k * Q, k % 2 ? .7 : .95));
      stab(b, back + 1.5 * Q, ['C3', 'G3', 'C4'], Q * 1.2, .055, { swell: 2 });
      b.strings(back, 'B4', close - back - .1, .03, { attack: .15, release: .1, vib: [7.5, .008, 0], lp: 4200 });
      // 渦がほどけて下り、短い一打で締める
      ['B4', 'G4', 'E4', 'D#4'].forEach((n, i) => { const t = close - Q + i * S16; b.short(t, n, .085, { attack: .006 }); b.short(t, up(n), .05, { lp: 3800, attack: .006 }); b.timp(t, 'B2', .04 + i * .02, { dur: .15 }); });
      boom(b, close, 1.8); b.timp(close, 'E2', .12, { dur: .9 });
      stab(b, close, ['E2', 'E3', 'B3', 'E4', 'G4'], .34, .065, { attack: .015, release: .35, bright: 3200, swell: .85 });
      b.short(close, 'E5', .12, { attack: .004 }); b.short(close, 'B5', .07, { lp: 4200, attack: .004 });
    },
  };
};

/** sfx＝効果音の道具、T＝演出の時刻表(ms)、lead＝前に付く発動モーションの長さ(ms) */
export function withBgm(sfx, T, lead) {
  const S = ms => (ms - T.HOLD) / 1000, hold = lead + T.HOLD, stop = .14;
  const strike = S(T.STRIKE), hit = S(T.IMPACT), music = tune({ strike, hit, calm: S(T.CALM), cast: S(T.CAST) });
  const sound = cardBgm(sfx, {
    tune: music, hold, stop, outroAt: 0, resume: music.outroLen - .4,
    dips: [[0, 1], [stop, 0]],   // 刻みが二重にならないように、繰り返しはすぐ引く
    tail: [[0, 1], [strike - .02, 1], [strike + .04, .05], [hit + .45, .08], [hit + .62, 1]],   // 雷と「バリーン」の間は引く
    others: () => [sfx.buffers()?.b, sfx.buffers()?.ui?.pick],
  });

  /** 確かめ用：実際の鳴らし方どおりに効果音と BGM を重ねて1本にして、大きさを調べる。wait＝選ぶまで待つ秒数 */
  const check = async (wait = 3) => {
    await sound.ready; await sfx.buffers().rest;
    const x = sfx.buffers(), m = sound.piece(), H0 = hold / 1000, c = H0 + wait, p = sound.plan(c % m.loop.duration), sec = c + Math.max(x.b.duration, m.outro.duration) + .2, spin = (lead + T.RISE) / 1000;
    const render = async which => {
      const ctx = offline(sec);
      const put = (buffer, when, { level, loop = false, until, curve, from, offset = 0 } = {}) => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buffer; s.loop = loop; if (level) { g.gain.setValueAtTime(level[0][1], 0); for (const [t, v] of level) g.gain.linearRampToValueAtTime(v, t); } if (curve) g.gain.setValueCurveAtTime(curve, from, (curve.length - 1) * p.step); s.connect(g).connect(ctx.destination); s.start(when, offset); if (until) s.stop(until); };
      if (which !== 'bgm') {
        put(x.a, 0, { level: [[0, 1], [c, 1], [c + .15, 0]] });
        put(x.roar, spin, { loop: true, offset: T.RISE / 1000, level: [[0, 0], [spin, 0], [spin + .7, 1], [c, 1], [c + .08, 0]], until: c + .1 });
        put(x.ui.pick, c); put(x.b, c);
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
    const high = async buf => { const o = new OfflineAudioContext(2, buf.length, buf.sampleRate), n = o.createBufferSource(), f = o.createBiquadFilter(); n.buffer = buf; f.type = 'highpass'; f.frequency.value = 300; n.connect(f).connect(o.destination); n.start(); return o.startRendering(); };
    const [bh, fh] = await Promise.all([high(bgm), high(fx)]);
    const spans = { 置く: [0, spin], 竜巻が立つ: [spin, H0], 選んでいる: [H0, c], 駆け上がり: [c, c + strike], 雷と割れる: [c + strike + .05, c + hit + .6], 嵐が戻る: [c + hit + .65, c + S(T.CAST) - .15], 締め: [c + S(T.CAST) - .1, c + S(T.CAST) + .5] };
    return { peak: +peak.toFixed(3), over, scenes: Object.fromEntries(Object.entries(spans).map(([k, [a, z]]) => [k, 'BGM ' + rms(bgm, a, z) + '(中高 ' + rms(bh, a, z) + ') / SFX ' + rms(fx, a, z) + '(中高 ' + rms(fh, a, z) + ')'])) };
  };
  return Object.assign(sound, { check });
}
