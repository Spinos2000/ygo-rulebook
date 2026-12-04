// 効果音の見本。音はすべてブラウザの中で組み立てる（外の音の素材・部品は使わない）。
// 音づくり（score_*）と画面の操作は分けてある。先に1枚ずつ音を書き出して音量をそろえ、押した時に映像と同時に鳴らす。
// 時刻は各3Dページの動きに合わせてある（ミリ秒）。映像のページは変えない。
const RATE = 44100;

/* ---------- 音の道具 ---------- */
function tools(ctx) {
  let seed = 12345; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const noise = ctx.createBuffer(1, RATE * 3, RATE); { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1; }
  // 出口：耳に痛い高音を削る → まとめて軽く抑える
  const bus = ctx.createGain(), shelf = ctx.createBiquadFilter(), top = ctx.createBiquadFilter(), low = ctx.createBiquadFilter(), comp = ctx.createDynamicsCompressor();
  shelf.type = 'highshelf'; shelf.frequency.value = 5200; shelf.gain.value = -5; top.type = 'lowpass'; top.frequency.value = 10500; low.type = 'highpass'; low.frequency.value = 32;
  comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = .004; comp.release.value = .18;
  bus.connect(low).connect(shelf).connect(top).connect(comp).connect(ctx.destination);
  // 余韻：自分で作った響き（左右で少し違う、消えていく雑音）
  const room = ctx.createConvolver(), ir = ctx.createBuffer(2, RATE * 1.8, RATE);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let l = 0; for (let i = 0; i < d.length; i++) { const k = i / d.length; l += (rnd() * 2 - 1 - l) * (.5 - .35 * k); d[i] = l * (1 - k) ** 3; } }
  room.buffer = ir; const wet = ctx.createGain(); wet.gain.value = .55; room.connect(wet).connect(bus);

  const out = (node, pan, send) => { const p = ctx.createStereoPanner(); p.pan.value = pan; node.connect(p).connect(bus); if (send) { const s = ctx.createGain(); s.gain.value = send; p.connect(s).connect(room); } };
  const env = (t, a, d, peak) => { const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); return g; };
  /** 雑音を削って形づくる（風・紙・石・切れる音）。f: 始めの高さ → to: 終わりの高さ */
  const air = (ms, { a = .005, d = .2, gain = .5, f = 1000, to = f, q = 1, type = 'bandpass', pan = 0, send = .15 }) => {
    const t = ms / 1000, src = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = env(t, a, d, gain);
    src.buffer = noise; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); fl.frequency.exponentialRampToValueAtTime(to, t + a + d);
    src.connect(fl).connect(g); out(g, pan, send); src.start(t, rnd() * (2.9 - Math.min(2, a + d))); src.stop(t + a + d + .05);
  };
  /** 音程のある音（低い衝撃・金属の鳴り） */
  const tone = (ms, { a = .003, d = .3, gain = .4, f = 200, to = f, type = 'sine', pan = 0, send = .2 }) => {
    const t = ms / 1000, o = ctx.createOscillator(), g = env(t, a, d, gain);
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + a + d); o.connect(g); out(g, pan, send); o.start(t); o.stop(t + a + d + .05);
  };
  /** 金属：割り切れない倍音をいくつも重ね、高いものほど早く消す */
  const metal = (ms, base, { gain = .25, d = 1, pan = 0, send = .35 } = {}) => [1, 2.76, 5.4, 8.93].forEach((r, i) => { if (base * r < 8000) for (const detune of [1, 1.006]) tone(ms, { f: base * r * detune, gain: gain / (1 + i * 1.5) / 1.6, d: d / (1 + i * .8), pan, send }); });
  /** 紙・布：短い粒をばらばらに */
  const paper = (ms, len, { gain = .2, pan = 0, f = 2600 } = {}) => { for (let i = 0; i < len / 9; i++) air(ms + i * 9 + rnd() * 8, { a: .001, d: .012 + rnd() * .02, gain: gain * (.35 + rnd() * .65) * (1 - i / (len / 9) * .6), f: f * (.7 + rnd() * .8), q: 1.2, pan: pan + (rnd() - .5) * .3, send: .08 }); };
  /** 重い一撃：下がる低音＋詰まった雑音 */
  const thud = (ms, { gain = .9, f = 110, d = .35, pan = 0 } = {}) => { tone(ms, { f, to: f * .38, gain, d, pan, send: .1 }); air(ms, { a: .002, d: .09, gain: gain * .5, f: 520, to: 130, type: 'lowpass', pan }); };
  return { air, tone, metal, paper, thud, rnd };
}

/* ---------- 3つの音の筋書き ---------- */
// 手札断殺：紙の札が出る → 刀を抜いて構える → 一太刀・二太刀（風切り→刃の鳴り→紙が裂ける） → 札が落ちる → 2枚ずつ引く
function sever({ air, metal, paper, thud, tone }) {
  [300, 430, 560, 690].forEach((ms, i) => { air(ms, { a: .12, d: .2, gain: .14, f: 500, to: 1800, pan: i % 2 ? .3 : -.3 }); paper(ms + 380, 70, { gain: .12, pan: i % 2 ? .3 : -.3 }); });
  air(720, { a: .2, d: .25, gain: .12, f: 1500, to: 4800, q: 5, pan: -.5, send: .3 }); metal(1040, 1320, { gain: .09, d: .6, pan: -.45 }); // 予兆：鞘走りと鍔の音
  [[1350, -1], [1750, 1]].forEach(([at, side], n) => {
    air(at - 170, { a: .15, d: .1, gain: .55, f: 420, to: 3200, q: 1.8, pan: .6 * side });          // 風切り
    air(at - 40, { a: .04, d: .16, gain: .5, f: 3600, to: 900, q: 1.1, pan: -.5 * side });
    metal(at, n ? 1050 : 920, { gain: .3, d: 1.1, pan: -.25 * side });                              // 刃の鳴り
    paper(at + 5, 150, { gain: .42, f: 2200 });                                                      // 紙が裂ける
    thud(at, { gain: .65 + n * .2, f: 130 - n * 25, d: .28 });
    paper(at + 620, 120, { gain: .1, pan: .4 }); air(at + 640, { a: .18, d: .35, gain: .13, f: 1100, to: 300, pan: .5 }); // 落ちていく
  });
  [2850, 2990, 3130, 3270].forEach((ms, i) => { paper(ms, 110, { gain: .16, pan: i < 2 ? -.2 : .2, f: 3000 }); air(ms + 380, { a: .004, d: .07, gain: .26, f: 900, to: 400, pan: i < 2 ? -.2 : .2 }); });
  tone(3750, { f: 196, d: 1.2, gain: .07, send: .5 }); tone(3750, { f: 294, d: 1.1, gain: .05, send: .5 });
}
// 増援：札が持ち上がる → 地面に落ちる → 剣が空から降る → 石に突き刺さる（鋼の鳴り） → ひびと石 → 光になって手札へ
function reinforce({ air, metal, paper, thud, tone, rnd }) {
  air(0, { a: .25, d: .25, gain: .18, f: 350, to: 1600 }); paper(40, 120, { gain: .13 });
  [196, 247, 294].forEach((f, i) => tone(60 + i * 90, { f, a: .08, d: .9, gain: .09, type: 'triangle', send: .45 }));
  thud(1250, { gain: .55, f: 150, d: .2 }); paper(1250, 60, { gain: .2, f: 1600 }); air(1380, { a: .002, d: .05, gain: .18, f: 700 });
  air(1330, { a: .3, d: .06, gain: .5, f: 300, to: 3400, q: 2.2 }); tone(1360, { a: .28, d: .05, gain: .08, f: 420, to: 1300 }); // 予兆：降ってくる
  thud(1680, { gain: 1, f: 105, d: .6 }); metal(1680, 440, { gain: .42, d: 2.1 }); metal(1695, 1180, { gain: .16, d: .9 });       // 一撃：突き刺さる
  air(1680, { a: .002, d: .22, gain: .6, f: 1900, to: 500, q: .8 });                                                           // 石が割れる
  for (let i = 0; i < 16; i++) { const ms = 1740 + i * 32 + rnd() * 40; air(ms, { a: .001, d: .03 + rnd() * .04, gain: .24 * (1 - i / 20), f: 500 + rnd() * 1400, q: 4, pan: (rnd() - .5) * 1.2 }); }
  for (let i = 0; i < 9; i++) tone(1700 + i * 55, { f: 440 * (1 + Math.sin(i * 2.4) * .012), d: .12, gain: .08 * (1 - i / 10), send: .3 }); // 刀身の震え
  air(2900, { a: .45, d: .4, gain: .2, f: 600, to: 3800, q: .9, send: .5 });
  [523, 659, 784, 1047].forEach((f, i) => tone(2950 + i * 140, { f, d: .9, gain: .09, send: .6, pan: (i - 1.5) * .2 }));
  air(3800, { a: .3, d: .35, gain: .2, f: 1800, to: 400, pan: 0 }); thud(4480, { gain: .25, f: 170, d: .14 }); paper(4440, 60, { gain: .14 });
}
// 次元幽閉：低いうなり → 空間が裂ける → 鎖が飛んで巻きつく → 締め上げて震える → 吸いこまれる → 裂け目が閉じて鳴り響く
function prison({ air, metal, thud, tone, rnd }) {
  tone(0, { a: .3, d: .5, gain: .16, f: 55, to: 72 }); air(60, { a: .28, d: .1, gain: .2, f: 200, to: 900, q: 3 });
  air(350, { a: .004, d: .4, gain: .75, f: 3400, to: 260, q: .9 }); thud(360, { gain: .8, f: 90, d: .55 });                     // 裂ける
  for (let i = 0; i < 12; i++) air(360 + i * 14 + rnd() * 12, { a: .001, d: .025, gain: .35 * (1 - i / 16), f: 900 + rnd() * 2600, q: 3, pan: (rnd() - .5) });
  air(500, { a: .5, d: 1.9, gain: .18, f: 320, to: 620, q: 2.5, send: .5 }); tone(500, { a: .5, d: 1.9, gain: .13, f: 62, to: 48 }); // 裂け目の風
  const link = (ms, g, pan) => { metal(ms, 620 + rnd() * 900, { gain: g, d: .13 + rnd() * .12, pan, send: .2 }); air(ms, { a: .001, d: .02, gain: g * .8, f: 2200 + rnd() * 1500, q: 2, pan }); };
  for (let i = 0; i < 22; i++) link(900 + i * 24 + rnd() * 14, .11 + i * .004, Math.sin(i * .9) * .7);                           // 鎖が巻きつく
  thud(1420, { gain: .6, f: 120, d: .3 }); metal(1420, 310, { gain: .28, d: .8 });                                              // 締まる
  for (let i = 0; i < 6; i++) link(1440 + i * 40, .12, (i % 2 ? .4 : -.4));
  air(1650, { a: .75, d: .08, gain: .6, f: 240, to: 2600, q: 1.6, send: .3 }); tone(1650, { a: .72, d: .08, gain: .2, f: 70, to: 230, type: 'triangle' }); // 吸いこむ
  for (let i = 0; i < 14; i++) link(1700 + i * 52, .1 * (1 - i / 18), Math.sin(i) * .5 * (1 - i / 14));
  thud(2680, { gain: 1.1, f: 85, d: .9 }); metal(2680, 196, { gain: .38, d: 1.9, send: .55 }); air(2680, { a: .002, d: .3, gain: .45, f: 1200, to: 200, type: 'lowpass', send: .5 }); // 閉じる
  air(2850, { a: .15, d: 1.1, gain: .08, f: 900, to: 300, send: .6 });
}
const SCORES = { sever: { play: sever, sec: 5.8, page: 'lab-sever.html' }, reinforce: { play: reinforce, sec: 6.4, page: 'lab-reinforce.html' }, prison: { play: prison, sec: 5, page: 'lab-prison.html' } };

/** 書き出して、3つの大きさをそろえる（いちばん大きい0.4秒の平均と、最大の山で決める） */
async function render(key) {
  const s = SCORES[key], ctx = new OfflineAudioContext(2, Math.ceil(s.sec * RATE), RATE);
  s.play(tools(ctx));
  const buf = await ctx.startRendering(), ch = [buf.getChannelData(0), buf.getChannelData(1)];
  let peak = 0, loud = 0; const win = RATE * .4 | 0;
  for (const d of ch) for (let i = 0; i < d.length; i += win) { let sum = 0; for (let j = i; j < Math.min(i + win, d.length); j++) { sum += d[j] * d[j]; peak = Math.max(peak, Math.abs(d[j])); } loud = Math.max(loud, Math.sqrt(sum / win)); }
  const k = Math.min(.105 / loud, .89 / peak);
  for (const d of ch) for (let i = 0; i < d.length; i++) d[i] *= k;
  return { buf, stats: { peak: +(peak * k).toFixed(3), loud: +(loud * k).toFixed(3), sec: s.sec } };
}

/* ---------- 画面 ---------- */
const say = document.getElementById('say'), stage = document.getElementById('stage'), keys = [...document.querySelectorAll('[data-k]')];
const sounds = {}, frames = {};
let audio = null, playing = null;
try {
  for (const key of Object.keys(SCORES)) sounds[key] = await render(key);
  window.sfxStats = Object.fromEntries(Object.entries(sounds).map(([k, v]) => [k, v.stats]));
  say.textContent = ''; keys.forEach(b => { b.disabled = false; });
} catch (e) { say.textContent = '音を作れませんでした：' + e.message; console.error(e); }

/** 映像のページを先に読みこんでおく */
const frame = key => frames[key] || (frames[key] = new Promise(ok => {
  const f = document.createElement('iframe'); f.title = key; f.style.visibility = 'hidden';
  f.addEventListener('load', () => setTimeout(() => ok(f), 600), { once: true });
  f.src = `${SCORES[key].page}?board=1`; stage.appendChild(f);
}));

keys.forEach(b => b.addEventListener('click', async () => {
  const key = b.dataset.k;
  // iPhone：押した瞬間に音の出口を作って起こす
  if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
  audio.resume();
  if (playing) { try { playing.stop(); } catch (e) { /* もう止まっている */ } }
  keys.forEach(x => x.classList.toggle('on', x === b));
  // ほかの映像は片づけて、選んだものだけを出す
  for (const k of Object.keys(frames)) if (k !== key) { frames[k].then(f => f.remove()); delete frames[k]; }
  say.textContent = '映像を読みこんでいます…';
  const f = await frame(key);
  say.textContent = ''; f.style.visibility = 'visible';
  // 映像を頭から始め直すのと同時に音を鳴らす
  f.contentDocument.getElementById('again').click();
  playing = audio.createBufferSource(); playing.buffer = sounds[key].buf; playing.connect(audio.destination);
  playing.start(audio.currentTime + .02);
}));
