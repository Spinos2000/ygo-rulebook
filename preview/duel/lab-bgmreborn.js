// 死者蘇生の BGM（lab-45.html?card=reborn 用・試作版）。曲の作り方と鳴らし方の土台は lab-bgm.js。
// 12-08 先輩「神秘的な感じではなく厳格な感じにして」で、笛とハープの祈りから、儀式を執り行う厳しい行進に書き直した（力で立ち上がる厳格さ）。
// 神の宣告（ニ短調・約83拍・男声と大太鼓で沈む）と別の曲に聞こえるように：約100拍、5度の響きから長調へ、主役は低い金管の旋律・弦の刻み・小太鼓とティンパニ。
//   選んでいる間：弦の八分の刻みと太鼓の上に、金管のまっすぐな旋律（4小節の繰り返し）
//   選んだ後    ：刻みを一段ずつ上げ、一撃の少し後で長調がいちばん大きく開き、属和音→主和音の一打できっぱり締める
// 効果音の持続音と合唱がニ長調なので、主の音はニ。
import { cardBgm, offline } from './lab-bgm.js?v=20261209620000';

const Q = .6;   // 1拍の秒（約100拍/分）

/** C＝選んだ瞬間からの秒 { crack, emerge, spin, slam, hit, cast } */
export const tune = C => {
  const open = C.hit + .74, last = open + 1.95;   // open＝いちばん大きく開く所、last＝締めの一打
  return {
    len: 16 * Q, room: 2.2, wet: .34, drive: 2.9,
    outroLen: last + 1.9, outroPeak: .34, outroDrive: 2.4,   // 大きさは、効果音と足して上限を超えない所まで自動で下がる
    play(b) {
      const bar = 4 * Q;
      // 小節ごと：[低音, 弦の刻みの下, 上]（ニ→ニ→ハ→イ）
      [['D2', 'D3', 'A3'], ['D2', 'D3', 'A3'], ['C3', 'C3', 'G3'], ['A2', 'A2', 'E3']].forEach(([low, a, e], i) => {
        const at = i * bar;
        b.organ(at, low, bar - .08, .045, { attack: .04, release: .08, vib: null, rv: .25 });
        // 弦の八分の刻み：1拍目と「4拍目の裏」を強く
        [a, a, e, a, a, a, e, a].forEach((n, k) => { const v = k === 0 ? .1 : k === 4 || k === 7 ? .08 : .058; b.short(at + k * Q / 2, n, v, { pan: -.25 }); b.short(at + k * Q / 2, n.replace(/\d/, d => +d + 1), v * .4, { pan: .25 }); });
        // 太鼓：ティンパニは1・3拍目、小太鼓は2・4拍目
        b.timp(at, low.replace('D2', 'D3'), .13, { dur: .7 }); b.timp(at + 2 * Q, low.replace('D2', 'D3'), .085, { dur: .55 });
        b.snare(at + Q, .075); b.snare(at + 3 * Q, .075); b.snare(at + 3.5 * Q, .045);
        if (i % 2) [3.75].forEach(k => b.snare(at + k * Q, .04));
      });
      [0, 1, 2, 3].forEach(k => b.snare(3 * bar + 3 * Q + k * Q / 4, .02 + k * .014));   // 次の周へ入る短い連打
      // 金管の旋律（小節, 拍, 音, 長さ(拍)）：低い金管が2オクターブでまっすぐ吹く
      [[0, 0, 'D4', 1.5], [0, 1.5, 'D4', .5], [0, 2, 'A4', 2], [1, 0, 'G4', 1.5], [1, 1.5, 'F#4', .5], [1, 2, 'E4', 1], [1, 3, 'D4', 1],
        [2, 0, 'E4', 1.5], [2, 1.5, 'E4', .5], [2, 2, 'G4', 2], [3, 0, 'A4', 1.5], [3, 1.5, 'E4', .5], [3, 2, 'A4', 1.8]]
        .forEach(([i, k, n, len]) => { const at = i * bar + k * Q; b.brass(at, n, len * Q - .07, .06, { attack: .035, release: .08, bright: 2100, pan: .08 }); b.brass(at, n.replace(/\d/, d => +d - 1), len * Q - .07, .042, { attack: .035, release: .08, bright: 1300, pan: -.15 }); });
    },
    outro(b) {
      const { crack, emerge, spin, hit } = C, gap = hit - .14;
      const strike = (at, low, v) => { b.timp(at, low, .13 * v, { dur: .6 }); b.snare(at, .085 * v); };
      // 選んだ：号令の一打と、低い金管の伸ばし。小太鼓が小さく刻みはじめる
      strike(0, 'D3', 1.2); b.drum(0, .09, { dur: .8 });
      ['D3', 'A3'].forEach((n, i) => b.brass(0, n, emerge - .1, .05, { attack: .04, release: .08, bright: 1500, pan: i ? .3 : -.3, swell: 1.3 }));
      b.organ(0, 'D2', emerge - .1, .05, { attack: .04, release: .1, vib: null, rv: .25 });
      for (let t = .15; t < emerge - .05; t += .15) b.snare(t, .02 + .025 * t / emerge);
      strike(crack, 'D3', 1.1); b.drum(crack, .1);
      // 蘇りへ向けて一段ずつ上る：等間隔の打ち込み。回り始めからは倍の速さ
      const beats = [...Array.from({ length: 4 }, (_, i) => emerge + i * (spin - emerge) / 4), ...Array.from({ length: 6 }, (_, i) => spin + i * (gap - spin) / 6)];
      const rise = ['D4', 'D4', 'E4', 'E4', 'F#4', 'F#4', 'G4', 'G4', 'A4', 'A4'];
      beats.forEach((at, i) => {
        const v = .8 + i * .06, len = (beats[i + 1] ?? gap) - at;
        strike(at, i < 4 ? 'D3' : 'A2', v); if (i < 4) b.snare(at + len / 2, .05 * v);
        b.short(at, rise[i], .09 * v, { pan: -.3 }); b.short(at, rise[i].replace('4', '5'), .06 * v, { pan: .3 });
        b.brass(at, rise[i], len - .05, .035 + i * .005, { attack: .025, release: .05, bright: 2000 + i * 180 });
      });
      ['D2', 'E2'].forEach((n, i) => b.organ(i ? spin : emerge, i ? 'A2' : 'D2', (i ? gap - spin : spin - emerge) - .05, .045, { attack: .06, release: .08, vib: null, rv: .25, swell: 1.4 }));
      ['A4', 'C#5', 'E5'].forEach((n, i) => b.strings(spin, n, gap - spin - .04, .038, { attack: .2, release: .06, pan: (i - 1) * .6, swell: 1.7, lp: 3200 }));
      for (let t = spin, i = 0; t < gap - .02; i++, t += .075) b.timp(t, 'A2', .01 + .05 * ((t - spin) / (gap - spin)) ** 2, { dur: .18, pan: i % 2 ? .2 : -.2 });
      // 一撃の瞬間は効果音にゆずる
      b.drum(hit, .1, { dur: 1.1 }); b.timp(hit, 'D2', .1, { dur: 1.2 });
      ['D2', 'D3', 'A3', 'D4'].forEach((n, i) => b.organ(hit, n, last - Q * .75 - hit - .08, i < 2 ? .05 : .03, { attack: .2, release: .08, vib: i < 2 ? null : [5.6, .0035, 0], pan: (i - 1.5) * .25, swell: 1.25 }));
      ['D3', 'A3'].forEach((n, i) => b.brass(hit + .1, n, open - hit - .16, .04, { attack: .2, release: .05, bright: 1500, pan: i ? .3 : -.3, swell: 1.8 }));
      // 立ち上がる：長調の金管の号令（レ・レレ・ラ・高いレ）と、太鼓の刻み
      b.drum(open, .15, { dur: 1.0 });
      [[0, 'D5', .36], [.4, 'D5', .13], [.55, 'D5', .13], [.7, 'A5', .42], [1.15, 'D6', .3]].forEach(([t, n, len]) => {
        b.brass(open + t, n, len, .085, { attack: .025, release: .08, bright: 4200 });
        b.brass(open + t, n.replace(/\d/, d => +d - 1), len, .065, { attack: .025, release: .08, bright: 2800, pan: -.25 });
        strike(open + t, 'D3', 1.25);
      });
      ['F#4', 'A4', 'D5'].forEach((n, i) => { b.brass(open, n, 1.4, .042, { attack: .04, release: .1, bright: 2800, pan: (i - 1) * .55 }); b.choir(open, n, 1.4, .036, { attack: .08, release: .15, pan: (i - 1) * .7 }); });
      ['A5', 'D6', 'F#6'].forEach((n, i) => b.strings(open, n, 1.4, .036, { attack: .08, release: .12, pan: (i - 1) * .8, lp: 4200 }));
      for (let k = 1; k < 9; k++) { b.short(open + k * Q / 4, k % 2 ? 'A3' : 'D3', .07, { pan: -.2 }); b.snare(open + k * Q / 4 + .01, .03); }
      // きっぱり締める：属和音の一打 → 主和音の一打
      const dom = last - Q * .75;
      strike(dom, 'A2', 1.4); b.drum(dom, .11, { dur: .6 });
      ['A3', 'E4', 'A4', 'C#5', 'E5'].forEach((n, i) => b.brass(dom, n, Q * .75 - .16, .06, { attack: .02, release: .05, bright: 3200, pan: (i - 2) * .3 }));
      [.24, .16, .08].forEach((back, i) => b.snare(last - back, .035 + i * .015));
      strike(last, 'D3', 1.7); b.drum(last, .18, { dur: 1.1 }); b.timp(last, 'D2', .13, { dur: 1.2 });
      ['D3', 'A3', 'D4', 'F#4', 'A4', 'D5'].forEach((n, i) => b.brass(last, n, .62, .062, { attack: .02, release: .22, bright: 3400, pan: (i - 2.5) * .26, swell: .9 }));
      ['D2', 'D3', 'A3', 'D4'].forEach((n, i) => b.organ(last, n, .62, i < 2 ? .065 : .04, { attack: .02, release: .25, vib: null, pan: (i - 1.5) * .25 }));
    },
  };
};

/** sfx＝効果音の道具、T＝演出の時刻表(ms)、lead＝前に付く発動モーションの長さ(ms) */
export function withBgm(sfx, T, lead) {
  const S = ms => (ms - T.HOLD) / 1000, hold = lead + T.HOLD, stop = .4;
  const sound = cardBgm(sfx, {
    tune: tune({ crack: S(T.CRACK), emerge: S(T.EMERGE), spin: S(T.SPIN), slam: S(T.SLAM), hit: S(T.HIT), cast: S(T.CAST) }),
    hold, stop, outroAt: 0,
    dips: [[0, 1], [.18, .4], [stop, 0]],   // 刻みが二重にならないように、繰り返しはすぐ引く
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
    const mid = async buf => { const o = new OfflineAudioContext(2, buf.length, buf.sampleRate), n = o.createBufferSource(), f = o.createBiquadFilter(); n.buffer = buf; f.type = 'highpass'; f.frequency.value = 700; n.connect(f).connect(o.destination); n.start(); return o.startRendering(); };
    const [bm, fm] = await Promise.all([mid(bgm), mid(fx)]), span = spans.生える;
    return { peak: +peak.toFixed(3), over, growMid: 'BGM ' + rms(bm, ...span) + ' / SFX ' + rms(fm, ...span), scenes: Object.fromEntries(Object.entries(spans).map(([k, [a, z]]) => [k, 'BGM ' + rms(bgm, a, z) + ' / SFX ' + rms(fx, a, z)])) };
  };
  return Object.assign(sound, { check });
}
