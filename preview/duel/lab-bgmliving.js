// リビングデッドの呼び声の BGM の見本3種（lab-45.html?card=living 用・試作版）。
// 全部このファイルで計算して作る（録音も外の素材も使わない）。3曲ともこの見本のために作ったもので、ニ短調にそろえた（最後の決め音の和音がニ短調なので、ぶつからない）。
//   A 墓場のオルガン    ：4拍子ゆっくり。オルガンの旋律と和音、遠くの鐘
//   B 鼓動と低い弦      ：心臓の鼓動と、刻む低い弦、その上のチェロの旋律
//   C オルゴールと合唱  ：3拍子。高いオルゴールの旋律、うしろに合唱
//   A+C（初めはこれ）   ：AとCを1曲にしたもの。3拍子・A の和音の流れで、オルガンと合唱の土台の上にオルゴールの旋律
// 鳴らし方：演出の始まりから繰り返し（選んでいる間も続く）→ 選んだ後は効果音の下に下がる → 決め音の瞬間は引く → ニ短調の短い結びで消える。
// 効果音と重ねても 0.96 を超えないように、効果音（B）の波の大きさを見て、その場の BGM の大きさを先に決めておく。
const RATE = 44100;
const NAMES = { ac: 'オルガンとオルゴール', a: '墓場のオルガン', b: '鼓動と低い弦', c: 'オルゴールと合唱' };
const LABEL = { ac: 'A+C', a: 'A', b: 'B', c: 'C', none: 'なし' };
const PEAK = .17;        // BGM の一番大きい所（効果音の A .46 + 待ち .17 + 反応音 .15 と重なっても 0.95）
const LIMIT = .945;      // 効果音と足した時の上限
const KEEP = 'gx-lab-bgm2';   // A+C を足したので、前の選び方は引き継がない（初めは A+C）

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const offline = sec => new OfflineAudioContext(2, Math.ceil(sec * RATE), RATE);
const SEMI = { C: 0, 'C#': 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, Bb: 10, B: 11 };
/** 'A4' → 440 */
const hz = name => { const m = /^([A-G][#b]?)(\d)$/.exec(name); return 440 * 2 ** ((SEMI[m[1]] + (Number(m[2]) + 1) * 12 - 69) / 12); };

/** 楽器一式 */
function band(ctx, { room = 2.6, wetLevel = .42 } = {}) {
  const bus = ctx.createBiquadFilter(); bus.type = 'highpass'; bus.frequency.value = 75; // 小さいスピーカーで鳴らない低音は削る
  const top = ctx.createBiquadFilter(); top.type = 'lowpass'; top.frequency.value = 9000; bus.connect(top).connect(ctx.destination);
  const verb = ctx.createConvolver(), vbuf = ctx.createBuffer(2, Math.ceil(room * RATE), RATE);
  for (let ch = 0; ch < 2; ch++) { const d = vbuf.getChannelData(ch); let s = 2221 + ch * 53, lp = 0; for (let i = 0; i < d.length; i++) { s = (s * 48271) % 2147483647; lp += (s / 1073741824 - 1 - lp) * .3; d[i] = lp * Math.exp(-i / (RATE * room * .3)) * (i < 900 ? i / 900 : 1); } }
  verb.buffer = vbuf; const wet = ctx.createGain(); wet.gain.value = wetLevel; verb.connect(wet).connect(bus);
  const out = (node, rv, pan = 0) => { const p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); node.connect(p); p.connect(bus); if (rv > 0) { const r = ctx.createGain(); r.gain.value = rv; p.connect(r).connect(verb); } };
  const waveOf = amps => { const real = new Float32Array(amps.length + 1), imag = new Float32Array(amps.length + 1); amps.forEach((a, i) => { imag[i + 1] = a; }); return ctx.createPeriodicWave(real, imag); };
  const pipe = waveOf([1, .62, .3, .34, .04, .16, 0, .12, 0, .03, 0, .04]);   // オルガンの管の重なり
  const bowed = waveOf(Array.from({ length: 24 }, (_, i) => 1 / (i + 1) ** 1.05));
  const aah = f => waveOf(Array.from({ length: 16 }, (_, i) => { const x = f * (i + 1); if (x > 4800) return 0; return [[700, 130, 1], [1100, 150, .55], [2700, 260, .16]].reduce((s, [F, B, a]) => s + a / (1 + ((x - F) / B) ** 2), .04) / (i + 1) ** .5; }));

  /** 持続する楽器の1音：立ち上がり → 伸ばす → 離す。vib＝[速さHz, 深さ(高さの割合), かかり始め秒] */
  const held = (wave, at, f, len, vol, { attack = .08, release = .3, det = .003, vib, lp, pan = 0, rv = .5, swell = 1 } = {}) => {
    const g = ctx.createGain(), end = at + len + release;
    g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + attack); g.gain.linearRampToValueAtTime(vol * swell, at + len); g.gain.linearRampToValueAtTime(0, end);
    let tail = g;
    if (lp) { const f2 = ctx.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = lp; f2.Q.value = .6; g.connect(f2); tail = f2; }
    out(tail, rv, pan);
    for (const d of [-1, 1]) {
      const o = ctx.createOscillator(); o.setPeriodicWave(wave); o.frequency.value = f * (1 + d * det);
      if (vib) { const v = ctx.createOscillator(), vg = ctx.createGain(); v.frequency.value = vib[0] + d * .23; vg.gain.setValueAtTime(0, 0); vg.gain.setValueAtTime(0, at + (vib[2] || 0)); vg.gain.linearRampToValueAtTime(f * vib[1], at + (vib[2] || 0) + .4); v.connect(vg).connect(o.frequency); v.start(at); v.stop(end + .02); }
      const half = ctx.createGain(); half.gain.value = .5; o.connect(half).connect(g); o.start(at); o.stop(end + .02);
    }
  };
  /** すぐ消える正弦の1音 */
  const ping = (at, f, vol, dur, { pan = 0, rv = .5, attack = .004 } = {}) => {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f;
    g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + attack); g.gain.exponentialRampToValueAtTime(.0001, at + dur);
    o.connect(g); out(g, rv, pan); o.start(at); o.stop(at + dur + .02);
  };
  return {
    organ: (at, note, len, vol, o = {}) => held(pipe, at, hz(note), len, vol, { attack: .09, release: .35, det: .0022, vib: [5.6, .0035, 0], ...o }),
    strings: (at, note, len, vol, o = {}) => held(bowed, at, hz(note), len, vol, { attack: .5, release: .6, det: .006, vib: [4.8, .004, .25], lp: 2100, ...o }),
    short: (at, note, vol, o = {}) => held(bowed, at, hz(note), .09, vol, { attack: .018, release: .13, det: .005, lp: 1700, rv: .3, ...o }),
    choir: (at, note, len, vol, o = {}) => held(aah(hz(note)), at, hz(note), len, vol, { attack: .9, release: 1.1, det: .0045, vib: [4.6, .006, .3], rv: .85, ...o }),
    /** 遠くの鐘 */
    toll: (at, note, vol, { dur = 3.2, pan = 0 } = {}) => { const f = hz(note); [[1, 1, 1], [2.0, .5, .7], [2.76, .34, .5], [4.1, .16, .3], [5.4, .08, .2]].forEach(([r, a, k]) => { ping(at, f * r - .6, vol * a * .5, dur * k, { pan, rv: .8 }); ping(at, f * r + .9, vol * a * .5, dur * k, { pan, rv: .8 }); }); },
    /** オルゴールの爪弾き：少しだけ音程がずれていて、古びて聞こえる */
    box: (at, note, vol, { pan = 0, off = 0 } = {}) => { const f = hz(note) * 2 ** (off / 1200); ping(at, f, vol, 1.5, { pan, rv: .55 }); ping(at, f * 2.003, vol * .22, .6, { pan, rv: .5 }); ping(at, f * 5.4, vol * .12, .13, { pan, rv: .35, attack: .001 }); ping(at, f * 1.0045, vol * .4, 1.1, { pan: -pan, rv: .6 }); },
    /** 心臓の鼓動の片方：小さいスピーカーでも聞こえるように、中くらいの高さの成分も入れる */
    beat: (at, vol, pitch = 1) => {
      for (const [type, f0, f1, v, d] of [['sine', 115, 55, 1, .22], ['triangle', 230, 105, .55, .13], ['sine', 400, 190, .2, .07]]) {
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0 * pitch, at); o.frequency.exponentialRampToValueAtTime(f1 * pitch, at + d);
        g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol * v, at + .006); g.gain.exponentialRampToValueAtTime(.0001, at + d);
        o.connect(g); out(g, .12); o.start(at); o.stop(at + d + .02);
      }
    },
  };
}

/* ---------- 3曲。len＝1周の秒、play(楽器) で1周ぶんを並べる。outro は結び（ニ短調） ---------- */
const TUNES = {
  ac: {
    len: 17.28, room: 3.0, wet: .48,     // 約83拍/分・3拍子×8小節（1拍 .72秒）。和音は2小節ずつ ニ短調→変ロ→ト短調→イ
    play(b) {
      const q = .72, bar = 3 * q, off = n => Math.sin(n * 7.31) * 8;
      // 土台：オルガンの和音と低い持続音（A の流れ）、うしろに合唱
      [['D3', 'A3', 'D4', 'F4'], ['Bb2', 'F3', 'D4', 'F4'], ['G3', 'Bb3', 'D4', 'G4'], ['A2', 'E3', 'C#4', 'E4']].forEach((c, i) => c.forEach((n, k) => b.organ(i * 2 * bar + k * .015, n, 2 * bar - .3, k ? .034 : .048, { attack: .4, pan: (k - 1.5) * .25, swell: 1.15 })));
      ['D3', 'Bb2', 'G2', 'A2'].forEach((n, i) => b.organ(i * 2 * bar, n, 2 * bar - .25, .05, { attack: .3, vib: null, rv: .35 }));
      [['D4', 'F4', 'A4'], ['D4', 'F4', 'Bb4'], ['D4', 'G4', 'Bb4'], ['C#4', 'E4', 'A4']].forEach((c, i) => c.forEach((n, k) => b.choir(i * 2 * bar, n, 2 * bar - .5, .026, { pan: (k - 1) * .7, swell: 1.25 })));
      // オルガンの長い旋律（1小節に1音）
      ['A4', 'D5', 'F5', 'D5', 'Bb4', 'D5', 'C#5', 'E5'].forEach((n, i) => b.organ(i * bar + .02, n, bar - .2, .042, { attack: .16, release: .3, vib: [5.8, .0055, .25], pan: -.18 }));
      // オルゴールの旋律（小節, 拍, 音）
      [[0, 0, 'D5'], [0, 1, 'A5'], [0, 2, 'F5'], [1, 0, 'E5'], [1, 1, 'F5'], [1, 2, 'D5'], [2, 0, 'D6'], [2, 1, 'Bb5'], [2, 2, 'F5'], [3, 0, 'E5'], [3, 1, 'D5'], [3, 2, 'Bb4'],
        [4, 0, 'G5'], [4, 1, 'Bb5'], [4, 2, 'D6'], [5, 0, 'C6'], [5, 1, 'Bb5'], [5, 2, 'G5'], [6, 0, 'Bb5'], [6, 1, 'A5'], [6, 2, 'E5'], [7, 0, 'C#6'], [7, 2, 'A5']]
        .forEach(([i, beat, n], k) => b.box(i * bar + beat * q + (beat === 2 ? .018 : 0), n, .15, { pan: .18, off: off(k) }));
      // オルゴールの左手：2拍目と3拍目を小さく（3拍子の揺れ）
      [['F4', 'A4'], ['F4', 'A4'], ['F4', 'Bb4'], ['F4', 'Bb4'], ['G4', 'Bb4'], ['G4', 'Bb4'], ['E4', 'A4'], ['E4', 'G4']]
        .forEach((c, i) => [1, 2].forEach(beat => c.forEach((n, k) => b.box(i * bar + beat * q + k * .012, n, .03, { pan: -.35, off: off(i + beat + k) }))));
      b.toll(0, 'D4', .065, { pan: -.5 }); b.toll(4 * bar, 'A3', .05, { pan: .5 });   // 遠い鐘
    },
    outro(b) {
      ['D3', 'A3', 'D4', 'F4'].forEach((n, i) => b.organ(i * .02, n, 1.4, i ? .04 : .055, { attack: .5, release: 1.2, pan: (i - 1.5) * .25, swell: .6 }));
      ['D4', 'F4', 'A4'].forEach((n, k) => b.choir(0, n, 1.5, .028, { attack: .5, release: 1.2, pan: (k - 1) * .7, swell: .5 }));
      ['D5', 'F5', 'A5', 'D6'].forEach((n, i) => b.box(.05 + i * .22 + (i === 3 ? .12 : 0), n, .14, { pan: (i - 1.5) * .3, off: Math.sin(i * 3) * 7 }));
      b.toll(.1, 'D4', .05, { dur: 2.4 });
    },
  },
  a: {
    len: 16, room: 3.2, wet: .5,          // 60拍/分・4拍子×4小節
    play(b) {
      const chords = [['D3', 'A3', 'D4', 'F4'], ['Bb2', 'F3', 'D4', 'F4'], ['G3', 'Bb3', 'D4', 'G4'], ['A2', 'E3', 'C#4', 'E4']];
      chords.forEach((c, bar) => c.forEach((n, i) => b.organ(bar * 4 + i * .015, n, 3.7, i ? .052 : .075, { attack: .35, pan: (i - 1.5) * .25, swell: 1.15 })));
      ['D3', 'Bb2', 'G2', 'A2'].forEach((n, bar) => b.organ(bar * 4, n, 3.75, .07, { attack: .25, vib: null, rv: .35 }));
      // 旋律（拍の位置, 音, 長さ）
      [[0, 'A4', 2], [2, 'D5', 1], [3, 'F5', 1], [4, 'E5', 1], [5, 'D5', 1], [6, 'Bb4', 2], [8, 'G4', 1.5], [9.5, 'Bb4', .5], [10, 'D5', 1], [11, 'C5', 1], [12, 'Bb4', 1], [13, 'A4', 1], [14, 'C#5', 2]]
        .forEach(([t, n, d]) => b.organ(t, n, d * .94, .11, { attack: .07, release: .22, vib: [5.8, .0055, .2], pan: .12 }));
      b.toll(0, 'D4', .09, { pan: -.5 }); b.toll(8, 'A3', .07, { pan: .5 });
    },
    outro(b) { ['D3', 'A3', 'D4', 'F4'].forEach((n, i) => b.organ(i * .02, n, 1.4, i ? .06 : .08, { attack: .5, release: 1.2, pan: (i - 1.5) * .25, swell: .6 })); b.organ(.1, 'A4', 1.3, .06, { attack: .5, release: 1.2 }); b.toll(.15, 'D4', .08, { dur: 2.4 }); },
  },
  b: {
    len: 12, room: 2.2, wet: .32,         // 80拍/分・4拍子×4小節（1拍 .75秒）
    play(b) {
      const q = .75;
      for (let n = 0; n < 8; n++) { b.beat(n * 2 * q, .34); b.beat(n * 2 * q + .27, .22, .86); }   // ドッ・クン
      // 刻む低い弦（8分音符）
      [['D3', 'A3', 'D3', 'Bb3', 'D3', 'A3', 'D3', 'F3'], ['D3', 'Bb3', 'D3', 'G3', 'D3', 'Bb3', 'D3', 'Eb3'], ['D3', 'A3', 'D3', 'Bb3', 'D3', 'A3', 'D3', 'F3'], ['C#3', 'A3', 'C#3', 'G3', 'C#3', 'A3', 'E3', 'C#3']]
        .forEach((bar, i) => bar.forEach((n, k) => b.short((i * 4 + k * .5) * q, n, (k % 2 ? .055 : .085) * (1 + i * .1), { pan: -.3 })));
      // 和音の敷き
      [['D4', 'F4', 'A4'], ['Eb4', 'G4', 'Bb4'], ['D4', 'F4', 'A4'], ['C#4', 'E4', 'G4']].forEach((c, bar) => c.forEach((n, i) => b.strings(bar * 4 * q, n, 4 * q - .15, .027, { attack: 1.0, release: .5, pan: (i - 1) * .55, swell: 1.9 })));
      // チェロの旋律（拍の位置, 音, 長さ）
      [[0, 'D4', 2], [2, 'F4', 2], [4, 'Eb4', 3], [7, 'D4', 1], [8, 'F4', 1.5], [9.5, 'G4', .5], [10, 'A4', 2], [12, 'Bb4', 1], [13, 'A4', 1], [14, 'E4', 1], [15, 'C#4', 1]]
        .forEach(([t, n, d]) => b.strings(t * q, n, d * q * .93, .12, { attack: .14, release: .22, det: .0025, vib: [5.3, .008, .12], lp: 2800, pan: .2 }));
    },
    outro(b) { ['D3', 'A3', 'D4', 'F4'].forEach((n, i) => b.strings(i * .02, n, 1.3, i ? .055 : .08, { attack: .4, release: 1.3, pan: (i - 1.5) * .35, swell: .55 })); b.beat(.55, .26); b.beat(.84, .15, .86); },
  },
  c: {
    len: 14.4, room: 2.8, wet: .45,       // 100拍/分・3拍子×8小節（1拍 .6秒）
    play(b) {
      const q = .6, off = n => Math.sin(n * 7.31) * 9;   // 音ごとに最大 ±9 セントずれる
      // オルゴールの旋律（小節, 拍, 音）
      [[0, 0, 'D5'], [0, 1, 'A5'], [0, 2, 'F5'], [1, 0, 'E5'], [1, 1, 'F5'], [1, 2, 'D5'], [2, 0, 'G5'], [2, 1, 'Bb5'], [2, 2, 'D6'], [3, 0, 'C#6'], [3, 2, 'A5'],
        [4, 0, 'D6'], [4, 1, 'Bb5'], [4, 2, 'F5'], [5, 0, 'G5'], [5, 2, 'Bb5'], [6, 0, 'A5'], [6, 1, 'G5'], [6, 2, 'E5'], [7, 0, 'F5'], [7, 1, 'E5'], [7, 2, 'C#5']]
        .forEach(([bar, beat, n], i) => b.box((bar * 3 + beat) * q + (beat === 2 ? .018 : 0), n, .15, { pan: .15, off: off(i) }));
      // 左手：ズン・チャ・チャ
      [['D4', 'F4', 'A4'], ['D4', 'F4', 'A4'], ['G4', 'Bb4', 'D5'], ['A3', 'E4', 'G4'], ['Bb3', 'D4', 'F4'], ['G3', 'Bb3', 'D4'], ['A3', 'C#4', 'E4'], ['D4', 'F4', 'A4']]
        .forEach(([root, x, y], bar) => { b.box(bar * 3 * q, root, .085, { pan: -.3, off: off(bar + 40) }); for (const beat of [1, 2]) for (const n of [x, y]) b.box((bar * 3 + beat) * q + (n === y ? .012 : 0), n, .036, { pan: -.35, off: off(bar + beat) }); });
      // うしろの合唱（2小節ごと）
      [['D4', 'F4', 'A4'], ['D4', 'G4', 'Bb4'], ['D4', 'F4', 'Bb4'], ['C#4', 'E4', 'A4']].forEach((c, i) => c.forEach((n, k) => b.choir(i * 6 * q, n, 6 * q - .5, .036, { pan: (k - 1) * .7, swell: 1.25 })));
      b.toll(0, 'D4', .05, { pan: -.4 }); b.toll(12 * q, 'D4', .035, { pan: .4 });
    },
    outro(b) { ['D5', 'F5', 'A5', 'D6'].forEach((n, i) => b.box(.05 + i * .2 + (i === 3 ? .1 : 0), n, .14, { pan: (i - 1.5) * .3, off: Math.sin(i * 3) * 8 })); ['D4', 'F4', 'A4'].forEach((n, k) => b.choir(0, n, 1.5, .04, { attack: .5, release: 1.2, pan: (k - 1) * .7, swell: .5 })); },
  },
};

/** 山をやわらかく抑えて、一番大きい所を target にそろえる */
function level(channels, target, drive) {
  let peak = 1e-6; for (const d of channels) for (const v of d) peak = Math.max(peak, Math.abs(v));
  const pre = target / peak * drive, knee = target * .7; let after = 1e-6;
  for (const d of channels) for (let i = 0; i < d.length; i++) { let u = d[i] * pre; const a = Math.abs(u); if (a > knee) u = Math.sign(u) * (knee + (target - knee) * Math.tanh((a - knee) / (target - knee))); d[i] = u; after = Math.max(after, Math.abs(u)); }
  const g = target / after; for (const d of channels) for (let i = 0; i < d.length; i++) d[i] *= g;
}
const DRIVE = { ac: 1.75, a: 1.45, b: 2.4, c: 2.1 };   // 山の尖り方が曲ごとに違うので、聞こえる大きさがそろうように

/** 1曲ぶん作る：loop（つなぎ目の無い繰り返し）と outro（結び） */
async function compose(key) {
  const tune = TUNES[key], tail = tune.room + 2.5;
  const ctx = offline(tune.len + tail); tune.play(band(ctx, { room: tune.room, wetLevel: tune.wet }));
  const full = await ctx.startRendering();
  const N = Math.round(tune.len * RATE), loop = ctx.createBuffer(2, N, RATE), ch = [0, 1].map(c => loop.getChannelData(c));
  for (let c = 0; c < 2; c++) { const src = full.getChannelData(c); for (let i = 0; i < src.length; i++) ch[c][i % N] += src[i]; }   // はみ出した余韻は頭に重ねる（つなぎ目が消える）
  level(ch, PEAK, DRIVE[key]);
  const end = offline(3.4); tune.outro(band(end, { room: tune.room, wetLevel: tune.wet }));
  const outro = await end.startRendering(), oc = [0, 1].map(c => outro.getChannelData(c));
  level(oc, PEAK * .9, DRIVE[key]);
  const fade = Math.round(.5 * RATE); for (const d of oc) for (let i = 0; i < fade; i++) d[d.length - 1 - i] *= i / fade;
  return { loop, outro };
}

/** 10msごとの一番大きい所（作った音ごとに1回だけ調べる） */
const BIN = .01, seen = new WeakMap();
function peaks(buf) {
  let p = seen.get(buf);
  if (p) return p;
  const w = BIN * buf.sampleRate; p = new Float32Array(Math.ceil(buf.length / w));
  for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) { const k = i / w | 0, v = Math.abs(d[i]); if (v > p[k]) p[k] = v; } }
  seen.set(buf, p); return p;
}
/** buf の from〜to 秒の一番大きい所。wrap＝繰り返しの音 */
function around(buf, from, to, wrap = false) {
  if (!buf) return 0;
  const p = peaks(buf), n = p.length; let m = 0;
  for (let k = Math.floor(from / BIN); k <= Math.floor(to / BIN); k++) { const i = wrap ? ((k % n) + n) % n : k; if (i >= 0 && i < n && p[i] > m) m = p[i]; }
  return m;
}
/** 上限を超えないように下げる量を、急に揺れないようにならす（ならした後も、元の上限は超えない） */
function smooth(a, r = 3) {
  const low = a.map((_, k) => Math.min(...a.slice(Math.max(0, k - r), k + r + 1)));
  return Float32Array.from(low, (_, k) => { let s = 0; for (let j = k - r; j <= k + r; j++) s += low[Math.max(0, Math.min(low.length - 1, j))]; return s / (2 * r + 1); });
}

/** 選んだ後の BGM の大きさ（20msごと、0〜1）。x＝効果音一式、m＝BGM の1曲、pos＝選んだ瞬間の繰り返しの中の位置(秒)。
    場面に合わせた下げ方と、「効果音と足して LIMIT を超えない」の小さい方を取る */
function plan(T, x, m, pos) {
  const S = ms => (ms - T.HOLD) / 1000, step = .02, stop = S(T.FIT) - .08, outroAt = S(T.FIT) + .6, SLIP = .08;   // SLIP＝効果音と BGM の鳴り出しがずれる余裕
  const points = [[0, 1], [.5, .85], [S(T.SPROUT) - .25, .85], [S(T.SPROUT), .65], [S(T.UP), .65], [S(T.UP) + .4, .85], [S(T.TURN), .8], [S(T.FIT) - .45, .4], [stop, 0]];
  const shape = t => { if (t >= stop) return 0; for (let i = 1; i < points.length; i++) if (t <= points[i][0]) { const [a, u] = points[i - 1], [b, v] = points[i]; return u + (v - u) * (t - a) / Math.max(1e-3, b - a); } return 0; };
  const others = t => around(x?.b, t - SLIP, t + SLIP + step) + around(x?.ui?.place, t - SLIP, t + SLIP + step);
  const curveOf = (sec, want, own) => smooth(Array.from({ length: Math.ceil(sec / step) + 1 }, (_, k) => {
    const t = k * step, mine = own(t);
    return Math.max(0, Math.min(want(t), mine > .001 ? (LIMIT - want.fx(t)) / mine : 1));
  }));
  const loopWant = Object.assign(t => shape(t), { fx: others }), outroWant = Object.assign(() => 1, { fx: t => others(outroAt + t) });
  const curve = curveOf(stop + .1, loopWant, t => around(m.loop, pos + t - SLIP, pos + t + SLIP + step, true));
  const tail = curveOf(m.outro.duration, outroWant, t => around(m.outro, t - SLIP, t + SLIP + step));
  curve[curve.length - 1] = 0;
  return { curve, tail, step, stop, outroAt };
}

let audio = null;
const unlock = () => { try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch { /* 音が使えない端末 */ } };

/** sfx＝効果音の道具（buffers() で作った音を返す）。BGM を重ねた「ひとまとめの音の道具」を返し、画面に A／B／C／なし の切り替えを足す */
export function withBgm(sfx, T, lead) {
  const enabled = () => { try { return localStorage.getItem('gx-duel-sound') !== 'off'; } catch { return true; } };
  const asked = new URLSearchParams(location.search).get('bgm');
  const stored = () => { try { return localStorage.getItem(KEEP); } catch { return null; } };
  let pick = [asked, stored(), 'ac'].find(k => k && (k === 'none' || TUNES[k]));
  const made = {}, making = {};
  const make = key => (making[key] ||= compose(key).then(m => (made[key] = m)).catch(e => { console.warn('BGM：', e.message); }));
  const first = pick === 'none' ? Promise.resolve() : make(pick);
  const ready = Promise.all([sfx.ready, first]).then(async () => { for (const k of Object.keys(TUNES)) await make(k); });

  const hold = lead + T.HOLD, S_FIT = (T.FIT - T.HOLD) / 1000;
  let armed = false, loop = null, outro = null, planned = false;
  const source = (buffer, { when = 0, offset = 0, loopIt = false, gain } = {}) => {
    const s = audio.createBufferSource(), g = audio.createGain(); s.buffer = buffer; s.loop = loopIt; if (gain != null) g.gain.value = gain;
    s.connect(g).connect(audio.destination); s.start(when, offset); s.onended = () => { s.disconnect(); g.disconnect(); };
    return { s, g, at: when || audio.currentTime, offset };
  };
  const drop = (h, fade = .12) => {   // 大きさの予約に失敗しても、必ず止める
    if (!h) return; const now = audio.currentTime, v = h.g.gain.value;
    try { h.g.gain.cancelScheduledValues(0); h.g.gain.setValueAtTime(v, now); h.g.gain.linearRampToValueAtTime(0, now + fade); } catch { h.g.gain.value = 0; }
    try { h.s.stop(now + fade + .02); } catch { /* もう止まっている */ }
  };
  const hush = fade => { drop(loop, fade); drop(outro, fade); loop = outro = null; planned = false; };
  const frame = (el, chosen) => {
    if (!armed || pick === 'none' || !made[pick] || !audio || audio.state !== 'running' || !enabled()) return;
    const m = made[pick], now = audio.currentTime;
    if (!chosen) {
      if (planned) hush(.2);
      if (!loop && el >= 0) { loop = source(m.loop, { loopIt: true, offset: (el / 1000) % m.loop.duration, gain: 0 }); loop.g.gain.setValueAtTime(0, now); loop.g.gain.linearRampToValueAtTime(1, now + (el < 600 ? .5 : .9)); }
      return;
    }
    if (planned) return;
    planned = true;
    const t = Math.max(0, (el - hold) / 1000), len = m.loop.duration;
    if (!loop && t < S_FIT) loop = source(m.loop, { loopIt: true, offset: (el / 1000) % len, gain: 0 });
    const pos = loop ? (loop.offset + Math.max(0, now - loop.at)) % len : 0;   // いま繰り返しのどこを鳴らしているか
    const p = plan(T, sfx.buffers(), m, pos - t), from = Math.min(p.curve.length - 2, Math.round(t / p.step)), rest = p.curve.slice(from);
    if (t < p.stop && loop) {
      loop.g.gain.cancelScheduledValues(now); loop.g.gain.setValueAtTime(Math.min(loop.g.gain.value, rest[0]), now);
      try { loop.g.gain.setValueCurveAtTime(rest, now + .005, (rest.length - 1) * p.step); } catch { loop.g.gain.linearRampToValueAtTime(0, now + (rest.length - 1) * p.step); } loop.s.stop(now + (rest.length - 1) * p.step + .1);
    } else { drop(loop, .1); loop = null; }
    if (t < p.outroAt + 1) {
      const wait = Math.max(0, p.outroAt - t), skip = Math.max(0, t - p.outroAt), cut = p.tail.slice(Math.min(p.tail.length - 2, Math.round(skip / p.step)));
      outro = source(m.outro, { when: now + wait, offset: skip, gain: cut[0] });
      try { outro.g.gain.setValueCurveAtTime(cut, now + wait + .002, (cut.length - 1) * p.step); } catch { /* 下げられない端末はそのまま */ }
    }
  };
  const play = () => { sfx.play(); if (audio) hush(.08); armed = true; };
  const stop = () => { sfx.stop(); armed = false; if (audio) hush(.25); };
  document.addEventListener('visibilitychange', () => { if (document.hidden && audio) hush(.04); });

  // ── 画面の切り替えボタン（盤面と手札にかからない、「もう一度」と同じ高さの空き） ──
  const style = document.createElement('style');
  style.textContent = '#bgm{position:fixed;left:6px;top:148px;z-index:9;padding:3px 3px 2px;border-radius:10px;background:#000d;color:#ffe9a8;text-align:center;font-weight:700}'
    + '#bgm .row{display:flex;align-items:center;gap:3px}#bgm b{font-size:11px;font-weight:800;padding:0 1px}'
    + '#bgm button{min-width:36px;min-height:36px;padding:4px 3px;font-size:14px;font-weight:800;white-space:nowrap;touch-action:manipulation}#bgm button[data-bgm=ac]{min-width:46px}'
    + '#bgm button[aria-pressed=true]{background:#f1c95b;color:#1c2742}#bgm small{display:block;font-size:11px;font-weight:700;line-height:1.5}'
    + '@media (max-height:700px){#bgm{top:134px}}'
    + '@media (min-width:700px){#bgm{left:auto;right:6px;top:184px}}';
  document.head.append(style);
  const nav = document.createElement('nav'); nav.id = 'bgm'; nav.setAttribute('aria-label', 'BGMの見本');
  const row = document.createElement('div'); row.className = 'row';
  const title = document.createElement('b'); title.textContent = 'BGM'; row.append(title);
  const name = document.createElement('small');
  const buttons = ['ac', 'a', 'b', 'c', 'none'].map(key => {
    const el = document.createElement('button'); el.type = 'button'; el.textContent = LABEL[key]; el.dataset.bgm = key;
    el.setAttribute('aria-label', key === 'none' ? 'BGMなし' : 'BGM ' + LABEL[key] + ' ' + NAMES[key]);
    el.onclick = () => { if (pick === key) return; pick = key; try { localStorage.setItem(KEEP, key); } catch { /* 覚えられない端末 */ } if (audio) hush(.25); if (key !== 'none') make(key); show(); };   // 演出の途中なら、次のコマで新しい曲に替わる
    row.append(el); return el;
  });
  const show = () => { for (const el of buttons) el.setAttribute('aria-pressed', String(el.dataset.bgm === pick)); name.textContent = pick === 'none' ? 'BGMなし（効果音だけ）' : LABEL[pick] + '：' + NAMES[pick]; };
  show(); nav.append(row, name); document.body.append(nav);
  // このボタンを押した分は「ダブルタップで飛ばす」の数に入れない
  window.addEventListener('pointerdown', e => { if (nav.contains(e.target)) { e.stopPropagation(); unlock(); sfx.unlock(); } }, true);

  /** 確かめ用：実際の鳴らし方どおりに効果音と BGM を重ねて1本にして、大きさを調べる。wait＝扇で待つ秒数 */
  const check = async (key, wait = 3) => {
    await ready;
    const x = sfx.buffers(), m = made[key], H0 = hold / 1000, c = H0 + wait, p = plan(T, x, m, c % m.loop.duration), sec = c + Math.max(x.b.duration, p.outroAt + m.outro.duration) + .2;
    const render = async (withFx, withBgmToo) => {
      const ctx = offline(sec);
      const put = (buffer, when, { level: lv, loopIt = false, until, curve } = {}) => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buffer; s.loop = loopIt; if (lv) { g.gain.setValueAtTime(lv[0][1], 0); for (const [t, v] of lv) g.gain.linearRampToValueAtTime(v, t); } if (curve) g.gain.setValueCurveAtTime(curve, c + .005, (curve.length - 1) * p.step); s.connect(g).connect(ctx.destination); s.start(when); if (until) s.stop(until); };
      if (withFx) {
        put(x.a, 0, { level: [[0, 1], [c, 1], [c + .35, 0]] });
        put(x.pad, H0 - 3, { loopIt: true, level: [[0, 0], [H0 - 3, 0], [H0 - 1.5, 1], [c, 1], [c + .7, 0]], until: c + .75 });
        put(x.ui.pick, H0 + wait * .75); put(x.ui.place, c); put(x.b, c);
      }
      if (withBgmToo && m) {
        const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = m.loop; s.loop = true;
        g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(1, .5); g.gain.setValueAtTime(1, c);
        g.gain.setValueCurveAtTime(p.curve, c + .005, (p.curve.length - 1) * p.step); s.connect(g).connect(ctx.destination); s.start(0); s.stop(c + p.stop + .1);
        const o = ctx.createBufferSource(), og = ctx.createGain(); o.buffer = m.outro; og.gain.value = p.tail[0]; og.gain.setValueCurveAtTime(p.tail, c + p.outroAt + .002, (p.tail.length - 1) * p.step); o.connect(og).connect(ctx.destination); o.start(c + p.outroAt);
      }
      return ctx.startRendering();
    };
    const [mix, only] = [await render(true, true), await render(false, true)];
    const stat = buf => { let peak = 0, over = 0, at = 0; for (let k = 0; k < 2; k++) { const d = buf.getChannelData(k); for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > peak) { peak = v; at = i / RATE; } if (v > .96) over++; } } return { peak: +peak.toFixed(3), at: +at.toFixed(2), over }; };
    const rms = (buf, from, len) => { let s = 0, q = 0; for (let k = 0; k < 2; k++) { const d = buf.getChannelData(k); for (let i = from * RATE | 0; i < (from + len) * RATE && i < d.length; i++) { s += d[i] * d[i]; q++; } } return +(Math.sqrt(s / Math.max(1, q)) * 100).toFixed(1); };
    // 小さいスピーカーで聞こえる分（250Hz より上）がどれだけ残るか
    const hpCtx = offline(m.loop.duration), hs = hpCtx.createBufferSource(), f1 = hpCtx.createBiquadFilter(), f2 = hpCtx.createBiquadFilter(); hs.buffer = m.loop; f1.type = f2.type = 'highpass'; f1.frequency.value = f2.frequency.value = 250; f1.Q.value = f2.Q.value = -3; hs.connect(f1).connect(f2).connect(hpCtx.destination); hs.start();
    const high = await hpCtx.startRendering();
    const l = m.loop.getChannelData(0); let step = 0; for (let i = 1; i < l.length; i++) step = Math.max(step, Math.abs(l[i] - l[i - 1]));
    const B = ms => c + (ms - T.HOLD) / 1000;
    return { mix: stat(mix), bgm: stat(only), loopRms: rms(m.loop, 0, m.loop.duration), above250: rms(high, 0, m.loop.duration), quarters: [0, 1, 2, 3].map(i => rms(m.loop, i * m.loop.duration / 4, m.loop.duration / 4)),
      bgmAt: { 始まり: rms(only, .6, 1), 待ち: rms(only, H0 + .5, 1), お墓: rms(only, B(T.GRAVE), .5), 生え: rms(only, B(T.SPROUT + 600), .5), 決め: rms(only, B(T.FIT - 50), .3), 結び: rms(only, B(T.FIT + 500), .8), 最後: rms(only, B(T.FIT) + 3.5, .3) },
      seam: +Math.abs(l[0] - l[l.length - 1]).toFixed(4), step: +step.toFixed(4) };
  };

  return {
    play, stop, ready, check, loopOf: key => made[key]?.loop,   // loopOf は確かめ用
    unlock: () => { unlock(); sfx.unlock(); },
    frame: (el, chosen) => { sfx.frame(el, chosen); frame(el, chosen); },
    ui: kind => { unlock(); sfx.ui(kind); },
    measure: sfx.measure,
    state: () => ({ ...sfx.state(), bgm: pick, bgmMade: Object.keys(made), bgmArmed: armed, bgmLoop: !!loop, bgmOutro: !!outro, bgmAudio: audio?.state ?? null }),
  };
}
