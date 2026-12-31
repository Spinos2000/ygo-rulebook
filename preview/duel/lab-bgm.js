// BGM を作って鳴らす共通の土台（試作版）。カードの演出でも、これからのデュエル中の曲（通常のバトル・エースモンスターがいる時など）でも使う。
// 曲は全部ここの楽器で計算して作る（録音も外の素材も使わない）。
//   曲の書き方   ：{ len(1周の秒), room(残響の秒), wet(残響の量), drive(聞こえる大きさの調整), play(楽器), outro(楽器)＝結び（無くてもよい） }
//   compose(曲)  ：つなぎ目の無い繰り返し loop と、結び outro を作る
//   bgmChannel() ：鳴らし口。start（別の曲が鳴っていれば入れ替える）／duck（大きさの予約）／ending（結び）／stop
//   cardBgm()    ：途中で札を選ぶ演出に、繰り返しの曲を付ける（効果音の道具を包む。効果音と足して LIMIT を超えないように下げる）
//   scoreBgm()   ：始まりから時刻どおりに進む演出に、場面に合わせて書いた1本の曲を付ける
//   bgmToggle()  ：画面の「BGM オン／オフ」
const RATE = 44100;
export const PEAK = .17;        // BGM の一番大きい所（効果音の持続音や反応音と重なっても 0.96 を超えない大きさ）
const LIMIT = .945;             // 効果音と足した時の上限
const KEEP = 'gx-bgm';          // オフにしたことを覚える

export const offline = sec => new OfflineAudioContext(2, Math.ceil(sec * RATE), RATE);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
let giveTail = Promise.resolve();
const frameYield = () => new Promise(ok => { let d = false; const go = () => { if (!d) { d = true; ok(); } }; requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 120); });
const giveWay = () => (giveTail = giveTail.then(frameYield));   // 1コマ必ず描いてから次へ（順に並ぶ）   // 重い音の計算の合間に、画面へ道を譲る（残り表7・8番：押した後の0.3秒超の止まり。音は同じ）
const SEMI = { C: 0, 'C#': 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, Bb: 10, B: 11 };
/** 'A4' → 440 */
const hz = name => { const m = /^([A-G][#b]?)(\d)$/.exec(name); return 440 * 2 ** ((SEMI[m[1]] + (Number(m[2]) + 1) * 12 - 69) / 12); };

const irCache = new Map();
/** 楽器一式（曲を並べる道具）。ctx は OfflineAudioContext */
export function band(ctx, { room = 2.6, wetLevel = .42 } = {}) {
  const bus = ctx.createBiquadFilter(); bus.type = 'highpass'; bus.frequency.value = 75; // 小さいスピーカーで鳴らない低音は削る
  const top = ctx.createBiquadFilter(); top.type = 'lowpass'; top.frequency.value = 9000; bus.connect(top).connect(ctx.destination);
  const verb = ctx.createConvolver(), vbuf = ctx.createBuffer(2, Math.ceil(room * RATE), RATE);
  for (let ch = 0; ch < 2; ch++) { const key = room + ':' + ch; let d = irCache.get(key); if (!d) { d = new Float32Array(vbuf.length); let s = 2221 + ch * 53, lp = 0; for (let i = 0; i < d.length; i++) { s = (s * 48271) % 2147483647; lp += (s / 1073741824 - 1 - lp) * .3; d[i] = lp * Math.exp(-i / (RATE * room * .3)) * (i < 900 ? i / 900 : 1); } irCache.set(key, d); } vbuf.copyToChannel(d, ch); }   // 同じ部屋の響きは1回だけ計算して使い回す（音は同じ・曲ごとに数十msの計算が走っていた）
  verb.buffer = vbuf; const wet = ctx.createGain(); wet.gain.value = wetLevel; verb.connect(wet).connect(bus);
  const out = (node, rv, pan = 0) => { const p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); node.connect(p); p.connect(bus); if (rv > 0) { const r = ctx.createGain(); r.gain.value = rv; p.connect(r).connect(verb); } };
  const waveOf = amps => { const real = new Float32Array(amps.length + 1), imag = new Float32Array(amps.length + 1); amps.forEach((a, i) => { imag[i + 1] = a; }); return ctx.createPeriodicWave(real, imag); };
  const pipe = waveOf([1, .62, .3, .34, .04, .16, 0, .12, 0, .03, 0, .04]);   // オルガンの管の重なり
  const bowed = waveOf(Array.from({ length: 24 }, (_, i) => 1 / (i + 1) ** 1.05));
  const wcache = new Map(), memo = (k, make) => wcache.get(k) || (wcache.set(k, make()), wcache.get(k));   // 同じ音の波形は作り直さない（作るたびに止まる）
  const ooh = f => memo('o' + f, () => waveOf(Array.from({ length: 20 }, (_, i) => { const x = f * (i + 1); if (x > 3600) return 0; return [[420, 110, 1], [760, 120, .6], [2400, 220, .07]].reduce((s, [F, B, a]) => s + a / (1 + ((x - F) / B) ** 2), .05) / (i + 1) ** .55; })));
  const round = waveOf([1, .2, .09, .03, .015]);   // 笛の丸い響き
  const aah = f => memo('a' + f, () => waveOf(Array.from({ length: 16 }, (_, i) => { const x = f * (i + 1); if (x > 4800) return 0; return [[700, 130, 1], [1100, 150, .55], [2700, 260, .16]].reduce((s, [F, B, a]) => s + a / (1 + ((x - F) / B) ** 2), .04) / (i + 1) ** .5; })));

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
    /** 沈んでいく持続音：from の高さから to の高さへ、len 秒かけてずり下がる。voice＝'men' で低い男声のうめきにする */
    sink: (at, from, to, len, vol, { voice, attack = .5, release = .5, det = .008, lp = 900, pan = 0, rv = .65, swell = 1 } = {}) => {
      const f0 = hz(from), f1 = hz(to), g = ctx.createGain(), end = at + len + release;
      g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + Math.min(attack, len)); g.gain.linearRampToValueAtTime(vol * swell, at + len); g.gain.linearRampToValueAtTime(0, end);
      let tail = g;
      if (voice !== 'men') { const low = ctx.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = lp; low.Q.value = .6; g.connect(low); tail = low; }
      out(tail, rv, pan);
      for (const d of [-1, 1]) { const o = ctx.createOscillator(), half = ctx.createGain(); o.setPeriodicWave(voice === 'men' ? ooh(f1) : bowed); o.frequency.setValueAtTime(f0 * (1 + d * det), at); o.frequency.exponentialRampToValueAtTime(f1 * (1 + d * det), at + len); half.gain.value = .5; o.connect(half).connect(g); o.start(at); o.stop(end + .02); }
    },
    /** 葦笛（オーボエのような木管）：倍音の強い、芯のある音 */
    reed: (at, note, len, vol, o = {}) => held(waveOf([.55, 1, .78, .5, .26, .17, .1, .06, .03]), at, hz(note), len, vol, { attack: .035, release: .12, det: .0016, vib: [5.4, .006, .12], lp: 4200, rv: .45, ...o }),
    /** 低い男声の合唱「おー」：口をすぼめた共鳴で、暗く厚い声 */
    men: (at, note, len, vol, o = {}) => held(ooh(hz(note)), at, hz(note), len, vol, { attack: .3, release: .7, det: .006, vib: [4.4, .005, .35], rv: .8, ...o }),
    /** 大太鼓の一打：低い胴鳴りと、皮を打つ中くらいの高さの音（小さいスピーカーでも重く聞こえるように） */
    drum: (at, vol, { dur = .9, pan = 0 } = {}) => {
      for (const [f0, f1, v, d] of [[120, 62, 1, 1], [190, 96, .7, .55], [330, 170, .32, .22]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f1, at + .16); g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol * v, at + .005); g.gain.exponentialRampToValueAtTime(.0001, at + dur * d); o.connect(g); out(g, .35, pan); o.start(at); o.stop(at + dur * d + .02); }
      const n = ctx.createBuffer(1, Math.ceil(.12 * RATE), RATE), d = n.getChannelData(0); let sd = 977;
      for (let i = 0; i < d.length; i++) { sd = (sd * 48271) % 2147483647; d[i] = (sd / 1073741824 - 1) * Math.exp(-i / (RATE * .022)); }
      const s = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = n; lp.type = 'lowpass'; lp.frequency.value = 900; g.gain.value = vol * .8; s.connect(lp).connect(g); out(g, .45, pan); s.start(at);
    },
    /** 祈りの笛：丸い音に、吹き込む息の音を少し */
    flute: (at, note, len, vol, o = {}) => {
      const f = hz(note); held(round, at, f, len, vol, { attack: .14, release: .4, det: .0014, vib: [5.1, .007, .22], rv: .75, ...o });
      const n = ctx.createBuffer(1, Math.ceil((len + .3) * RATE), RATE), d = n.getChannelData(0); let sd = 613 + (f | 0);
      for (let i = 0; i < d.length; i++) { sd = (sd * 48271) % 2147483647; d[i] = sd / 1073741824 - 1; }
      const s = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = n; bp.type = 'bandpass'; bp.frequency.value = Math.min(6000, f * 3); bp.Q.value = 2.5;
      g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol * .5, at + .05); g.gain.linearRampToValueAtTime(vol * .16, at + .22); g.gain.linearRampToValueAtTime(0, at + len + .28);
      s.connect(bp).connect(g); out(g, .6, o.pan ?? 0); s.start(at);
    },
    /** 儀式の小太鼓の一打：響き線のざらつきと、皮の短い鳴り */
    snare: (at, vol, { pan = 0, dur = .16 } = {}) => {
      const n = ctx.createBuffer(1, Math.ceil(dur * RATE), RATE), d = n.getChannelData(0); let sd = 421 + (Math.round(at * 997) % 9973);
      for (let i = 0; i < d.length; i++) { sd = (sd * 48271) % 2147483647; d[i] = (sd / 1073741824 - 1) * Math.exp(-i / (RATE * dur * .26)); }
      const s = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = n; hp.type = 'highpass'; hp.frequency.value = 900; lp.type = 'lowpass'; lp.frequency.value = 6500; g.gain.value = vol; s.connect(hp).connect(lp).connect(g); out(g, .3, pan); s.start(at);
      ping(at, 196, vol * .5, .09, { pan, rv: .2, attack: .002 }); ping(at, 331, vol * .28, .06, { pan, rv: .2, attack: .002 });
    },
    /** 遠くの鐘 */
    toll: (at, note, vol, { dur = 3.2, pan = 0 } = {}) => { const f = hz(note); [[1, 1, 1], [2.0, .5, .7], [2.76, .34, .5], [4.1, .16, .3], [5.4, .08, .2]].forEach(([r, a, k]) => { ping(at, f * r - .6, vol * a * .5, dur * k, { pan, rv: .8 }); ping(at, f * r + .9, vol * a * .5, dur * k, { pan, rv: .8 }); }); },
    /** オルゴールの爪弾き：少しだけ音程がずれていて、古びて聞こえる */
    box: (at, note, vol, { pan = 0, off = 0 } = {}) => { const f = hz(note) * 2 ** (off / 1200); ping(at, f, vol, 1.5, { pan, rv: .55 }); ping(at, f * 2.003, vol * .22, .6, { pan, rv: .5 }); ping(at, f * 5.4, vol * .12, .13, { pan, rv: .35, attack: .001 }); ping(at, f * 1.0045, vol * .4, 1.1, { pan: -pan, rv: .6 }); },
    /** ハープの爪弾き */
    harp: (at, note, vol, { dur = 1.6, pan = 0, rv = .55 } = {}) => { const f = hz(note); for (const [m, v, d] of [[1, 1, 1], [2, .34, .6], [3, .16, .38], [4.02, .07, .22]]) ping(at, f * m, vol * v, dur * d, { pan, rv }); },
    /** 金管の1音：吹き出しで明るさが開く */
    brass: (at, note, len, vol, { attack = .14, release = .35, pan = 0, rv = .55, bright = 2600, swell = 1.1 } = {}) => {
      const g = ctx.createGain(), lp = ctx.createBiquadFilter(), end = at + len + release, f = hz(note);
      lp.type = 'lowpass'; lp.Q.value = .8; lp.frequency.setValueAtTime(520, at); lp.frequency.linearRampToValueAtTime(bright, at + attack * 1.8); lp.frequency.linearRampToValueAtTime(bright * .7, end);
      g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + attack); g.gain.linearRampToValueAtTime(vol * swell, at + len); g.gain.linearRampToValueAtTime(0, end);
      lp.connect(g); out(g, rv, pan);
      for (const d of [-1, 1]) { const o = ctx.createOscillator(), half = ctx.createGain(), v = ctx.createOscillator(), vg = ctx.createGain(); o.setPeriodicWave(bowed); o.frequency.value = f * (1 + d * .0028); half.gain.value = .5; v.frequency.value = 5.1 + d * .2; vg.gain.value = f * .003; v.connect(vg).connect(o.frequency); o.connect(half).connect(lp); o.start(at); v.start(at); o.stop(end + .02); v.stop(end + .02); }
    },
    /** ティンパニの一打（小さいスピーカー向けに上の成分も入れる） */
    timp: (at, note, vol, { dur = .7, pan = 0 } = {}) => {
      const f = hz(note);
      for (const [m, v, d] of [[1, 1, 1], [1.5, .55, .6], [2, .35, .45], [3.1, .12, .2]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(f * m * 1.06, at); o.frequency.exponentialRampToValueAtTime(f * m, at + .09); g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol * v, at + .006); g.gain.exponentialRampToValueAtTime(.0001, at + dur * d); o.connect(g); out(g, .4, pan); o.start(at); o.stop(at + dur * d + .02); }
    },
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

/** 山をやわらかく抑えて、一番大きい所を target にそろえる */
async function level(channels, target, drive) {
  const SL = 1 << 18;   // 約0.3MBずつ計算して、間に1コマ譲る（161番・結果は同じ）
  let peak = 1e-6; for (const d of channels) for (let s = 0; s < d.length; s += SL) { for (let i = s, e = Math.min(d.length, s + SL); i < e; i++) peak = Math.max(peak, Math.abs(d[i])); await giveWay(); }
  const pre = target / peak * drive, knee = target * .7; let after = 1e-6;
  for (const d of channels) for (let s = 0; s < d.length; s += SL) { for (let i = s, e = Math.min(d.length, s + SL); i < e; i++) { let u = d[i] * pre; const a = Math.abs(u); if (a > knee) u = Math.sign(u) * (knee + (target - knee) * Math.tanh((a - knee) / (target - knee))); d[i] = u; after = Math.max(after, Math.abs(u)); } await giveWay(); }
  const g = target / after; for (const d of channels) for (let s = 0; s < d.length; s += SL) { for (let i = s, e = Math.min(d.length, s + SL); i < e; i++) d[i] *= g; await giveWay(); }
}

/** 1曲ぶん作る：loop（つなぎ目の無い繰り返し）と outro（結び） */
export async function compose(tune) {
  const ctx = offline(tune.len + tune.room + 2.5), bd = band(ctx, { room: tune.room, wetLevel: tune.wet }); await giveWay(); tune.play(bd); await giveWay();
  const full = await ctx.startRendering(); await giveWay();
  const N = Math.round(tune.len * RATE), loop = ctx.createBuffer(2, N, RATE), ch = [0, 1].map(c => loop.getChannelData(c));
  for (let c = 0; c < 2; c++) { const src = full.getChannelData(c); for (let i = 0; i < src.length; i++) ch[c][i % N] += src[i]; }   // はみ出した余韻は頭に重ねる（つなぎ目が消える）
  await level(ch, PEAK, tune.drive);
  if (!tune.outro) return { loop, outro: null };
  const end = offline(tune.outroLen ?? 3.4), bd2 = band(end, { room: tune.room, wetLevel: tune.wet }); await giveWay(); tune.outro(bd2); await giveWay();
  const outro = await end.startRendering(), oc = [0, 1].map(c => outro.getChannelData(c));
  await level(oc, tune.outroPeak ?? PEAK * .9, tune.outroDrive ?? tune.drive);   // outroLen・outroPeak＝盛り上がる長い結びを書く曲だけ指定する
  const fade = Math.round(.5 * RATE); for (const d of oc) for (let i = 0; i < fade; i++) d[d.length - 1 - i] *= i / fade;
  return { loop, outro };
}

/** 始まりから終わりまで1本の曲を作る。tune＝{ len(秒), room, wet, drive, play(楽器) } */
export async function composeScore(tune) {
  const ctx = offline(tune.len), bd = band(ctx, { room: tune.room, wetLevel: tune.wet }); await giveWay(); tune.play(bd); await giveWay();
  const out = await ctx.startRendering(), ch = [0, 1].map(c => out.getChannelData(c));
  await level(ch, PEAK, tune.drive);
  const fade = Math.round(.8 * RATE); for (const d of ch) for (let i = 0; i < fade; i++) d[d.length - 1 - i] *= i / fade;
  return out;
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

/** BGM の大きさの予約を作る（step 秒ごと、0〜1）。want(t)＝場面に合わせた大きさ、own(t)＝BGM 自身の波の大きさ、others(t)＝同じ時に鳴る効果音の大きさ */
function limitCurve(sec, step, want, own, others) {
  return smooth(Array.from({ length: Math.ceil(sec / step) + 1 }, (_, k) => {
    const t = k * step, mine = own(t);
    return Math.max(0, Math.min(want(t), mine > .001 ? (LIMIT - others(t)) / mine : 1));
  }));
}

let audio = null;
const unlock = () => { try { audio ||= (globalThis.__fxAudioCtx ||= new (window.AudioContext || window.webkitAudioContext)()); if (audio.state === 'suspended') audio.resume(); } catch { /* 音が使えない端末 */ } };

/** BGM の鳴らし口（ページに1つ使う）。繰り返し1本と結び1本を受け持つ */
export function bgmChannel() {
  const stored = () => { try { return localStorage.getItem(KEEP); } catch { return null; } };
  let on = (new URLSearchParams(location.search).get('bgm') ?? stored()) !== 'off';
  const duelSound = () => { try { return localStorage.getItem('gx-duel-sound') !== 'off'; } catch { return true; } };
  let loop = null, tail = null;
  const source = (buffer, { when = 0, offset = 0, loopIt = false, gain } = {}) => {
    const s = audio.createBufferSource(), g = audio.createGain(); s.buffer = buffer; s.loop = loopIt; if (gain != null) g.gain.value = gain;
    s.connect(g).connect(audio.destination); s.start(when, offset); s.onended = () => { s.disconnect(); g.disconnect(); if (loop?.s === s) loop = null; if (tail?.s === s) tail = null; };
    return { s, g, buffer, at: when || audio.currentTime, offset };
  };
  const drop = (h, fade = .12) => {   // 大きさの予約に失敗しても、必ず止める
    if (!h) return; const now = audio.currentTime, v = h.g.gain.value;
    try { h.g.gain.cancelScheduledValues(0); h.g.gain.setValueAtTime(v, now); h.g.gain.linearRampToValueAtTime(0, now + fade); } catch { h.g.gain.value = 0; }
    try { h.s.stop(now + fade + .02); } catch { /* もう止まっている */ }
  };
  const listeners = [];
  const ch = {
    unlock,
    get on() { return on; },
    setOn(v) { on = v; try { localStorage.setItem(KEEP, v ? 'on' : 'off'); } catch { /* 覚えられない端末 */ } if (!v) ch.stop(.25); listeners.forEach(f => f(v)); },
    onSwitch: f => listeners.push(f),
    /** 今すぐ鳴らせるか（オン・音が許可済み・卓の音がオン） */
    get open() { return on && !!audio && audio.state === 'running' && duelSound(); },
    get looping() { return !!loop; },
    /** 繰り返しを始める。同じ曲が鳴っていれば何もしない。別の曲なら fade 秒で入れ替える */
    start(buffer, { offset = 0, fade = .9 } = {}) {
      if (!ch.open || loop?.buffer === buffer) return;
      drop(loop, fade);
      loop = source(buffer, { loopIt: true, offset: offset % buffer.duration, gain: 0 });
      const now = audio.currentTime; loop.g.gain.setValueAtTime(0, now); loop.g.gain.linearRampToValueAtTime(1, now + fade);
    },
    /** いま繰り返しのどこを鳴らしているか（秒） */
    position: () => loop ? (loop.offset + Math.max(0, audio.currentTime - loop.at)) % loop.buffer.duration : 0,
    /** 繰り返しの大きさを予約どおりに動かす。thenStop＝予約の終わりで止める */
    duck(curve, step, { thenStop = false } = {}) {
      if (!loop) return;
      const now = audio.currentTime, sec = (curve.length - 1) * step;
      loop.g.gain.cancelScheduledValues(now); loop.g.gain.setValueAtTime(Math.min(loop.g.gain.value, curve[0]), now);
      try { loop.g.gain.setValueCurveAtTime(curve, now + .005, sec); } catch { loop.g.gain.linearRampToValueAtTime(curve[curve.length - 1], now + sec); }
      if (thenStop) loop.s.stop(now + sec + .1);
    },
    /** 繰り返しだけ止める */
    stopLoop(fade) { if (audio) drop(loop, fade); loop = null; },
    /** 結びを wait 秒後に（途中からなら skip 秒目から） */
    ending(buffer, { wait = 0, skip = 0, curve, step } = {}) {
      if (!ch.open || !buffer) return;
      const now = audio.currentTime, cut = curve?.slice(Math.min(curve.length - 2, Math.round(skip / step)));
      tail = source(buffer, { when: now + wait, offset: skip, gain: cut ? cut[0] : 1 });
      if (cut) try { tail.g.gain.setValueCurveAtTime(cut, now + wait + .002, (cut.length - 1) * step); } catch { /* 下げられない端末はそのまま */ }
    },
    /** 1本の曲を、offset 秒目から1回だけ */
    once: (buffer, offset = 0) => { if (offset < buffer.duration - .2) ch.ending(buffer, { skip: offset }); },
    stop(fade = .25) { if (audio) { drop(loop, fade); drop(tail, fade); } loop = tail = null; },
    state: () => ({ on, loop: !!loop, ending: !!tail, audio: audio?.state ?? null }),
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) ch.stop(.04); });
  return ch;
}

/** 画面の「BGM オン／オフ」。盤面と手札にかからない、「もう一度」と同じ高さの空きに置く */
export function bgmToggle(ch, { onPress } = {}) {
  if (window.__fx3d) return; // 対戦の卓（差しこみ口）では出さない：音は卓の音の設定に合わせる
  const style = document.createElement('style');
  style.textContent = '#bgm{position:fixed;left:6px;top:134px;z-index:9;display:flex;padding:3px;border-radius:10px;background:#000d}'
    + '#bgm button{min-height:34px;font-weight:800;white-space:nowrap;touch-action:manipulation}#bgm button[aria-pressed=false]{border-color:#8b8f9c;color:#b9bdc9}'
    + '@media (min-width:700px){#bgm{left:auto;right:6px;top:184px}}';
  document.head.append(style);
  const nav = document.createElement('nav'); nav.id = 'bgm';
  const button = document.createElement('button'); button.type = 'button';
  const show = () => { button.textContent = ch.on ? '♪ BGM オン' : '♪ BGM オフ'; button.setAttribute('aria-pressed', String(ch.on)); };
  button.onclick = () => ch.setOn(!ch.on);
  ch.onSwitch(show); show(); nav.append(button); document.body.append(nav);
  // このボタンを押した分は「ダブルタップで飛ばす」の数に入れない
  window.addEventListener('pointerdown', e => { if (nav.contains(e.target)) { e.stopPropagation(); unlock(); onPress?.(); } }, true);
}

/** カードの演出に BGM を付ける。sfx＝効果音の道具。spec＝
      tune   曲
      hold   始まりから「選ぶ所」までのms（選ばないカードは 0）
      stop   選んだ所から、繰り返しを引ききるまでの秒（決め音の直前）
      outroAt 選んだ所から、結びを鳴らし始める秒
      dips   選んだ後の大きさの下げ方 [[秒, 0〜1], …]（最後は stop で 0）
      others 選んだ所から鳴る効果音の波 () => [AudioBuffer, …]
      tail   結びの大きさの下げ方 [[結びの始まりからの秒, 0〜1], …]（割れる音などをよける曲だけ）
      resume 結びの途中からでも鳴らし直せる秒数（結びが長い曲だけ。無ければ1秒）
    返すのは sfx と同じ使い方の道具（play／stop／unlock／frame／ui／ready）。 */
export function cardBgm(sfx, spec) {
  const ch = bgmChannel(), SLIP = .08, step = .02;   // SLIP＝効果音と BGM の鳴り出しがずれる余裕
  let piece = null, armed = false, planned = false;
  const ready = Promise.all([sfx.ready, compose(spec.tune).then(m => (piece = m)).catch(e => console.warn('BGM：', e.message))]);
  /** 選んだ後の大きさの予約。pos＝選んだ瞬間の繰り返しの中の位置(秒) */
  const plan = (pos, m = piece) => {
    const fx = spec.others().filter(Boolean), others = t => fx.reduce((s, b) => s + around(b, t - SLIP, t + SLIP + step), 0);
    const pts = spec.dips, shape = t => { if (t >= spec.stop) return 0; for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) { const [a, u] = pts[i - 1], [b, v] = pts[i]; return u + (v - u) * (t - a) / Math.max(1e-3, b - a); } return 0; };
    const curve = limitCurve(spec.stop + .1, step, shape, t => around(m.loop, pos + t - SLIP, pos + t + SLIP + step, true), others);
    curve[curve.length - 1] = 0;
    const tail = m.outro ? limitCurve(m.outro.duration, step, t => spec.tail ? along(spec.tail, t) : 1, t => around(m.outro, t - SLIP, t + SLIP + step), t => others(spec.outroAt + t)) : null;
    return { curve, tail, step };
  };
  const hush = fade => { ch.stop(fade); planned = false; };
  const frame = (el, chosen) => {
    if (!armed || !piece || !ch.open || el < 0) return;
    if (!chosen) {
      if (planned) hush(.2);
      ch.start(piece.loop, { offset: el / 1000, fade: el < 600 ? .5 : .9 });
      return;
    }
    if (planned) return;
    planned = true;
    const t = Math.max(0, (el - spec.hold) / 1000);
    if (t < spec.stop) ch.start(piece.loop, { offset: el / 1000, fade: .3 });
    const p = plan(ch.position() - t);
    if (t < spec.stop) ch.duck(p.curve.slice(Math.min(p.curve.length - 2, Math.round(t / step))), step, { thenStop: true }); else ch.stopLoop(.1);
    if (t < spec.outroAt + (spec.resume ?? 1)) ch.ending(piece.outro, { wait: Math.max(0, spec.outroAt - t), skip: Math.max(0, t - spec.outroAt), curve: p.tail, step });
  };
  ch.onSwitch(() => { planned = false; });   // 入れ直したら、次のコマで今の位置から
  document.addEventListener('visibilitychange', () => { if (document.hidden) planned = false; });
  bgmToggle(ch, { onPress: () => sfx.unlock() });
  return {
    ready, channel: ch, plan, piece: () => piece,
    play: () => { sfx.play(); hush(.08); armed = true; },
    stop: () => { sfx.stop(); armed = false; hush(.25); },
    unlock: () => { unlock(); sfx.unlock(); },
    frame: (el, chosen) => { sfx.frame(el, chosen); frame(el, chosen); },
    ui: kind => { unlock(); sfx.ui(kind); },
    measure: sfx.measure,
    state: () => { const s = ch.state(); return { ...sfx.state(), bgm: s.on, bgmReady: !!piece, bgmArmed: armed, bgmLoop: s.loop, bgmOutro: s.ending, bgmAudio: s.audio }; },
  };
}

/** 点の並び [[秒, 大きさ], …] を結んだ折れ線の、t 秒の値 */
const along = (pts, t) => { if (t <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) { const [a, u] = pts[i - 1], [b, v] = pts[i]; return u + (v - u) * (t - a) / Math.max(1e-3, b - a); } return pts[pts.length - 1][1]; };

/** 曲の波そのものを、場面ごとの下げ方と「効果音と足して LIMIT を超えない」に合わせて小さくする。曲と効果音は同じ時刻から鳴る */
async function bake(score, dips, fx) {
  const step = .01, SLIP = .06;
  await giveWay();
  const curve = limitCurve(score.duration, step, t => along(dips, t), t => around(score, t - .02, t + .03), t => around(fx, t - SLIP, t + SLIP + step));
  await giveWay();
  for (let c = 0; c < score.numberOfChannels; c++) { const d = score.getChannelData(c); for (let s = 0; s < d.length; s += 1 << 18) { for (let i = s, e = Math.min(d.length, s + (1 << 18)); i < e; i++) { const x = i / score.sampleRate / step, k = Math.min(curve.length - 2, x | 0); d[i] *= curve[k] + (curve[k + 1] - curve[k]) * Math.min(1, x - k); } await giveWay(); } }
  seen.delete(score);
  return score;
}

/** 始まりから時刻どおりに進む演出に BGM を付ける。sfx＝効果音の道具（play(経過msを返す関数)／stop／unlock／ready／state／buffer()＝作った効果音の1本）。
    spec＝{ tune, dips: [[演出の最初からの秒, 0〜1], …] }。返すのは sfx と同じ使い方の道具。 */
export function scoreBgm(sfx, spec) {
  const ch = bgmChannel();
  let score = null, startedAt = null, token = 0;
  const ready = Promise.all([sfx.ready, composeScore(spec.tune)]).then(async ([, buf]) => { score = await bake(buf, spec.dips, sfx.buffer?.()); }).catch(e => console.warn('BGM：', e.message));
  const go = () => { if (score && startedAt != null) ch.once(score, Math.max(0, (performance.now() - startedAt) / 1000)); };
  const play = elapsed => {
    sfx.play(elapsed); ch.stop(.06); unlock();
    const mine = ++token, asked = performance.now();
    startedAt = asked - (elapsed?.() ?? 0);
    ready.then(() => { if (mine !== token) return; startedAt = performance.now() - (elapsed?.() ?? performance.now() - asked); go(); });
  };
  const stop = () => { sfx.stop(); token++; startedAt = null; ch.stop(.25); };
  ch.onSwitch(on => { if (on) go(); });   // 途中で入れ直したら、今の位置から
  document.addEventListener('visibilitychange', () => { if (document.hidden) { token++; startedAt = null; } });
  bgmToggle(ch, { onPress: () => sfx.unlock() });
  return { play, stop, ready, channel: ch, piece: () => score, effects: () => sfx.buffer?.(),   // piece・effects は確かめ用
    unlock: () => { unlock(); sfx.unlock(); }, frame() {}, ui() {}, state: () => { const s = ch.state(); return { ...sfx.state(), bgm: s.on, bgmReady: !!score, bgmPlaying: s.ending, bgmAudio: s.audio }; } };
}
