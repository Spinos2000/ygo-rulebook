// 死者蘇生の BGM（lab-45.html?card=reborn 用・試作版）。曲の作り方と鳴らし方の土台は lab-bgm.js。
// 12-08 先輩「違うなぁ、もっと厳かな感じがいいなぁ」で、速い行進から、大聖堂の儀式のようなゆっくりした聖歌に書き直した。
// 長く伸びるパイプオルガンと低〜中音の合唱、間を空けた深い鐘とティンパニの一打。小太鼓・弦の刻み・笛・ハープは使わない。
// 神の宣告（ニ短調の行進で沈む）と別の曲に聞こえるように、こちらは長調で、旋律が一段ずつ昇る。効果音の持続音と合唱がニ長調なので、主の音はニ。
//   選んでいる間：4小節の聖歌（旋律はレ→ミ→ファ#→ソ→ラ→シと昇って、属和音で次の周へ）
//   選んだ後    ：和音を一段ずつ昇らせて厚みを足し、一撃の少し後でいちばん厚く荘厳に開き、長い主和音の余韻で締める
import { cardBgm, offline } from './lab-bgm.js?v=20261209631000';

const Q = 1.1;   // 1拍の秒（約55拍/分）
const up = n => n.replace(/\d/, d => +d + 1), down = n => n.replace(/\d/, d => +d - 1);

/** 聖歌の1和音：足鍵盤の低音、手鍵盤の和音、低い男声と中音の合唱、一番上の旋律 */
function hymn(b, at, len, { bass, chord, men, choir = [], top }, v = 1, { attack = .22, release = .55, swell = 1.08 } = {}) {
  b.organ(at, bass, len, .062 * v, { attack: attack * .6, release, vib: null, rv: .45, swell });
  chord.forEach((n, i) => b.organ(at + i * .01, n, len, .03 * v, { attack, release, pan: (i - (chord.length - 1) / 2) * .3, swell }));
  men.forEach((n, i) => b.men(at, n, len, .05 * v, { attack: attack * 1.8, release: release * 1.2, pan: i ? .35 : -.35, swell }));
  choir.forEach((n, i) => b.choir(at, n, len, .028 * v, { attack: attack * 2.2, release: release * 1.3, pan: (i - (choir.length - 1) / 2) * .7, swell }));
  if (top) { b.choir(at, top, len, .052 * v, { attack: attack * 1.2, release, pan: .05, swell }); b.organ(at, top, len, .034 * v, { attack, release, pan: -.1, swell }); }
}

/** C＝選んだ瞬間からの秒 { crack, emerge, spin, slam, hit, cast } */
export const tune = C => {
  const open = C.hit + .74, dom = open + 1.15, last = open + 2.1;   // open＝いちばん厚く開く所、dom＝属和音、last＝締めの主和音
  return {
    len: 16 * Q, room: 4.4, wet: .55, drive: 1.7,
    outroLen: last + 4.2, outroPeak: .34, outroDrive: 1.8,   // 大きさは、効果音と足して上限を超えない所まで自動で下がる
    play(b) {
      const bar = 4 * Q, half = 2 * Q - .06;
      // 小節の前半と後半で、旋律が1段ずつ昇る
      [{ bass: 'D2', chord: ['D3', 'A3', 'D4'], men: ['D3', 'A3'], top: 'D4' }, { bass: 'D2', chord: ['E3', 'A3', 'C#4'], men: ['E3', 'A3'], top: 'E4' },
        { bass: 'D2', chord: ['D3', 'A3', 'D4'], men: ['D3', 'A3'], top: 'F#4' }, { bass: 'G2', chord: ['D3', 'B3', 'D4'], men: ['D3', 'G3'], choir: ['B3'], top: 'G4' },
        { bass: 'B2', chord: ['F#3', 'B3', 'D4'], men: ['D3', 'F#3'], choir: ['D4'], top: 'A4' }, { bass: 'G2', chord: ['G3', 'B3', 'D4'], men: ['D3', 'G3'], choir: ['D4'], top: 'B4' },
        { bass: 'A2', chord: ['E3', 'A3', 'D4'], men: ['E3', 'A3'], choir: ['E4'], top: 'A4' }, { bass: 'A2', chord: ['E3', 'A3', 'C#4'], men: ['E3', 'A3'], choir: ['E4'], top: 'A4' }]
        .forEach((c, i) => hymn(b, i * 2 * Q, half, c, 1));
      // 深い鐘とティンパニは、間を空けて一打ずつ
      b.toll(0, 'D3', .085, { dur: 5.5 }); b.timp(0, 'D2', .09, { dur: 2.2 });
      b.toll(2 * bar, 'B2', .06, { dur: 5, pan: .3 }); b.timp(2 * bar, 'B2', .065, { dur: 2 });
    },
    outro(b) {
      const { emerge, spin, slam, hit } = C, gap = hit - .12;
      // 選んだ：鐘と一打、低い和音から昇りはじめる
      b.toll(0, 'D3', .09, { dur: 4.5 }); b.timp(0, 'D2', .11, { dur: 2 });
      const steps = [
        [0, { bass: 'D2', chord: ['D3', 'A3'], men: ['D3', 'A3'], top: 'F#4' }, .8],
        [emerge, { bass: 'G2', chord: ['D3', 'G3', 'B3'], men: ['D3', 'G3'], choir: ['B3', 'D4'], top: 'G4' }, .95],
        [(emerge + spin) / 2, { bass: 'B2', chord: ['F#3', 'B3', 'D4'], men: ['D3', 'F#3'], choir: ['D4', 'F#4'], top: 'A4' }, 1.05],
        [spin, { bass: 'E2', chord: ['G3', 'B3', 'E4'], men: ['E3', 'B3'], choir: ['E4', 'G4'], top: 'B4' }, 1.15],
        [slam, { bass: 'A2', chord: ['A3', 'C#4', 'E4', 'A4'], men: ['E3', 'A3'], choir: ['E4', 'A4'], top: 'C#5' }, 1.3],
      ];
      steps.forEach(([at, c, v], i) => hymn(b, at, (steps[i + 1]?.[0] ?? gap) - at - .04, c, v, { attack: i ? .1 : .2, release: .18, swell: 1.25 }));
      b.timp(emerge, 'G2', .09, { dur: 1.4 }); b.timp(spin, 'E2', .1, { dur: 1.4 });
      for (let t = spin, i = 0; t < gap - .03; i++, t += .1) b.timp(t, 'A2', .008 + .045 * ((t - spin) / (gap - spin)) ** 2, { dur: .4, pan: i % 2 ? .15 : -.15 });   // 大きくなる連打
      // 一撃の瞬間は効果音にゆずり、和音が下から立ちのぼる
      b.timp(hit, 'D2', .1, { dur: 2 }); b.drum(hit, .08, { dur: 1.3 });
      hymn(b, hit, open - hit - .03, { bass: 'D2', chord: ['D3', 'A3', 'D4'], men: ['D3', 'A3'] }, 1.1, { attack: .3, release: .15, swell: 1.4 });
      // 荘厳に開く：オルガンの全部の管、男声と合唱の全部、金管のコラール
      const full = (at, len, c, o) => {
        hymn(b, at, len, c, 1.55, o);
        b.organ(at, down(c.bass), len, .05, { attack: .1, release: o.release, vib: null, rv: .4 });
        c.chord.forEach((n, i) => { b.organ(at, up(n), len, .024, { attack: .12, release: o.release, pan: (1 - i) * .45 }); b.brass(at, n, len, .028, { attack: .26, release: o.release, pan: (i - 1.5) * .35, swell: o.swell, bright: 2300 }); });
        c.choir.forEach((n, i) => b.strings(at, up(n), len, .028, { attack: .3, release: o.release, pan: (i - 1) * .8, swell: o.swell, lp: 3800 }));
      };
      b.toll(open, 'D4', .08, { dur: 4.5 }); b.timp(open, 'D3', .15, { dur: 2.2 }); b.drum(open, .12, { dur: 1.4 });
      full(open, dom - open - .05, { bass: 'D2', chord: ['A3', 'D4', 'F#4', 'A4'], men: ['D3', 'A3'], choir: ['D4', 'F#4', 'A4'], top: 'D5' }, { attack: .12, release: .25, swell: 1.12 });
      full(dom, last - dom - .05, { bass: 'A2', chord: ['A3', 'C#4', 'E4', 'A4'], men: ['E3', 'A3'], choir: ['E4', 'A4', 'C#5'], top: 'E5' }, { attack: .1, release: .25, swell: 1.2 });
      // 締め：主和音を長く伸ばし、鐘の余韻の中へ消える
      b.toll(last, 'D3', .13, { dur: 4.2 }); b.timp(last, 'D2', .17, { dur: 2.6 }); b.drum(last, .14, { dur: 1.5 });
      full(last, 2.2, { bass: 'D2', chord: ['A3', 'D4', 'F#4', 'A4'], men: ['D3', 'A3'], choir: ['D4', 'F#4', 'A4'], top: 'F#5' }, { attack: .1, release: 1.8, swell: .62 });
    },
  };
};

/** sfx＝効果音の道具、T＝演出の時刻表(ms)、lead＝前に付く発動モーションの長さ(ms) */
export function withBgm(sfx, T, lead) {
  const S = ms => (ms - T.HOLD) / 1000, hold = lead + T.HOLD, stop = 1.3;
  const music = tune({ crack: S(T.CRACK), emerge: S(T.EMERGE), spin: S(T.SPIN), slam: S(T.SLAM), hit: S(T.HIT), cast: S(T.CAST) });
  const sound = cardBgm(sfx, {
    tune: music, hold, stop, outroAt: 0, resume: music.outroLen - .5,   // 途中で入れ直しても、蘇りの曲を今の位置から鳴らす
    dips: [[0, 1], [.3, .65], [.8, .3], [stop, 0]],   // 長い和音どうしなので、なめらかに入れ替える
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
    const spans = { 置く: [0, L0], アンクと光: [L0 + T.ANKH / 1000, L0 + T.GY / 1000], 墓地と扇: [L0 + T.GY / 1000, H0], 選んでいる: [H0, c], 選んだ直後: [c, B(T.EMERGE)], 生える: [B(T.EMERGE), B(T.SPIN)], 回る: [B(T.SPIN), B(T.HIT) - .16], 一撃: [B(T.HIT), B(T.HIT) + .5], 復活の開き: [B(T.HIT) + .74, B(T.HIT) + 2.1], 墓地へ: [B(T.HIT) + 2.1, B(T.END)], 終わり: [B(T.END), B(T.END) + 2.5] };
    const mid = async buf => { const o = new OfflineAudioContext(2, buf.length, buf.sampleRate), n = o.createBufferSource(), f = o.createBiquadFilter(); n.buffer = buf; f.type = 'highpass'; f.frequency.value = 700; n.connect(f).connect(o.destination); n.start(); return o.startRendering(); };
    const [bm, fm] = await Promise.all([mid(bgm), mid(fx)]), span = spans.生える;
    return { peak: +peak.toFixed(3), over, growMid: 'BGM ' + rms(bm, ...span) + ' / SFX ' + rms(fm, ...span), scenes: Object.fromEntries(Object.entries(spans).map(([k, [a, z]]) => [k, 'BGM ' + rms(bgm, a, z) + ' / SFX ' + rms(fx, a, z)])) };
  };
  return Object.assign(sound, { check });
}
