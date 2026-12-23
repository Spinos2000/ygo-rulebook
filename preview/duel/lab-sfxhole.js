// ブラック・ホールの効果音（lab-45.html?card=hole 用）。録音素材（freesound の CC0、出どころは sfx/SOURCES.md）を場面に合わせて重ね、開いた時に左右のある1本へ混ぜる。
// 時刻は部品が出す cues（秒。演出の始まりから）と、前に付く発動モーションの長さ lead（秒）。大きさは決まった倍率（低い音を足しても他の音が小さく戻らないように）。
// 風が主役：揺れ＝低いうなりが育つ → 超スロー＝こもった静かな風 → 球＝重い一発 → 吸い込み＝嵐が左右を回って強まる → 球と一緒に凪ぐ → 静かな間 → 落下＝札がばらばらに
const RATE = 44100;
const FILES = {
  rumble: '431390__epicdude959__short-increasing-rumble.mp3', wind: '735350__vrymaa__wind-storm.mp3',
  suck: '453850__kyles__wind-suck.mp3', boom: '856174__brktkrgll__sub-rumble.mp3', whoosh: '446010__slavicmagic__backwards-whoosh.mp3', cards: '767310__hano-van-dalen__cards-dropping.mp3',
};

/** 録音の中の「札が当たる瞬間」を大きい順に拾う（秒） */
function onsets(buf, want = 8) {
  const d = buf.getChannelData(0), w = Math.round(buf.sampleRate * .01), list = [];
  for (let i = 0; i + w < d.length; i += w) { let p = 0; for (let j = i; j < i + w; j++) p = Math.max(p, Math.abs(d[j])); list.push({ t: i / buf.sampleRate, p }); }
  const picked = [];
  for (const x of [...list].sort((a, b) => b.p - a.p)) { if (picked.every(y => Math.abs(y.t - x.t) > .3)) picked.push(x); if (picked.length >= want) break; }
  return picked.map(x => Math.max(0, x.t - .012));
}

async function mix(cues, lead) {
  const SEC = lead + cues.end + .2;
  const ctx = new OfflineAudioContext(2, Math.ceil(SEC * RATE), RATE), src = {};
  await Promise.all(Object.entries(FILES).map(async ([k, f]) => {
    const res = await fetch(new URL('sfx/' + f, import.meta.url)); if (!res.ok) throw new Error('音が読めません ' + f);
    src[k] = await ctx.decodeAudioData(await res.arrayBuffer());
  }));
  const bus = ctx.createBiquadFilter(); bus.type = 'lowpass'; bus.frequency.value = 8500; bus.connect(ctx.destination); // 耳に痛い高音を削る
  const E = t => lead + t; // 演出の時刻 → 全体の時刻
  /** at は全体の秒。env＝[秒, 大きさ]（1＝素材の山をそろえた大きさ）、pan＝[秒, -1〜1]、lp＝こもり具合（[秒, Hz] の並びも可） */
  const cue = (name, at, { from = 0, to, speed = 1, lp = 12000, hp = 20, env, pan = [[0, 0]] }) => {
    const buf = src[name], rate = buf.sampleRate, a = from * rate | 0, b = Math.min(buf.length, (to ?? buf.duration) * rate | 0);
    let peak = 1e-6; for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = a; i < b; i++) peak = Math.max(peak, Math.abs(d[i])); }
    const s = ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = speed;
    const low = ctx.createBiquadFilter(); low.type = 'lowpass';
    if (Array.isArray(lp)) { low.frequency.setValueAtTime(lp[0][1], 0); for (const [t, f] of lp) low.frequency.linearRampToValueAtTime(f, at + t); } else low.frequency.value = lp;
    const high = ctx.createBiquadFilter(); high.type = 'highpass'; high.frequency.value = hp;
    const g = ctx.createGain(), p = ctx.createStereoPanner(), len = (b - a) / rate / speed;
    g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at);
    for (const [t, v] of env) g.gain.linearRampToValueAtTime(v / peak, at + Math.min(t, len));
    p.pan.setValueAtTime(pan[0][1], 0); for (const [t, v] of pan) p.pan.linearRampToValueAtTime(v, at + t);
    s.connect(low).connect(high).connect(g).connect(p).connect(bus); s.start(at, from, (b - a) / rate);
  };
  const swirl = (len, phase, w, speed, faster = 0) => Array.from({ length: Math.ceil(len / .1) + 1 }, (_, i) => { const t = i * .1; return [t, Math.sin(phase + t * speed + t * t * faster) * w]; });
  const hits = onsets(src.cards), hit = (n, at, vol, x, speed = 1) => { const from = hits[n % hits.length]; cue('cards', at, { from, to: from + .26, speed, lp: 7000, hp: 90, env: [[.004, vol], [.12, vol * .6], [.26 / speed, 0]], pan: [[0, x]] }); };

  // 札を置く（小さな置き音）
  hit(0, .84, .4, -.35, .95);
  // 小刻みに揺れて浮く：低いうなりが育つ
  cue('rumble', E(0), { speed: .82, lp: 650, env: [[.3, .22], [1.0, .5], [1.7, .26], [2.3, 0]], pan: [[0, -.25], [1.1, .25], [2.3, 0]] });
  cue('rumble', E(.5), { speed: .6, lp: 420, env: [[.5, .22], [1.1, .4], [1.8, 0]], pan: [[0, .3], [1.8, -.3]] });
  // 超スローと暗転：こもって遠のき、静かな風が低く渦巻く
  cue('wind', E(.5), { from: 60, to: 63.2, speed: .78, lp: [[0, 2200], [.8, 700], [2.4, 650]], hp: 70, env: [[.6, .24], [1.4, .3], [2.2, .22], [3.2, 0]], pan: swirl(3.2, 0, .6, 1.5) });
  // 黒い球の出現：重い一発（スマホでも分かるように中低音を足す）
  cue('boom', E(2.0), { env: [[.01, .7], [.9, .35], [2.2, 0]], hp: 28 });
  cue('boom', E(2.0), { speed: 2.4, hp: 110, lp: 1400, env: [[.01, .38], [.4, .18], [1.0, 0]] });
  { const o = ctx.createOscillator(), g = ctx.createGain(), at = E(2.0);
    o.type = 'triangle'; o.frequency.setValueAtTime(210, at); o.frequency.exponentialRampToValueAtTime(75, at + .45);
    g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.34, at + .012); g.gain.exponentialRampToValueAtTime(.001, at + .7); o.connect(g).connect(bus); o.start(at); o.stop(at + .75); }
  // 吸い込み：吸われる風と嵐の風を低く。左右をぐるぐる回り、だんだん速く強く → 終わりで一気に消える
  const quiet = cues.fall - .1, long = quiet - 2.7;
  cue('wind', E(2.7), { from: 44, to: 44 + long * .85 + .5, speed: .85, lp: [[0, 900], [long, 3200]], hp: 55, env: [[.4, .45], [long * .55, .95], [long - .25, 1.6], [long, 1.1], [long + .4, 0]], pan: swirl(long, 0, .8, 3, .9) });
  cue('wind', E(3.1), { from: 20, to: 20 + (quiet - 3.1) * 1.1 + .5, speed: 1.1, lp: 5200, hp: 320, env: [[.5, .2], [quiet - 3.5, .75], [quiet - 3.1, .6], [quiet - 2.75, 0]], pan: swirl(quiet - 3.1, Math.PI, .95, 4.5, 1.2) });
  for (let at = 2.8, n = 0; at < quiet - .4; at += 1.35, n++) { const len = Math.min(2.2, quiet - at); cue('suck', E(at), { speed: .8 + n * .08, lp: 3800, env: [[.35, .45 + n * .2], [len - .08, .6 + n * .25], [len, 0]], pan: swirl(len, n * 2.1, .85, 4 + n) }); }
  // モンスターが伸びて消える：1体ずつ、消える瞬間に向かって吸い込まれる音（割れる音は鳴らさない）
  cues.gone.forEach((t, i) => { const len = src.whoosh.duration / .9; cue('whoosh', E(t - len + .05), { speed: .9, lp: 7000, hp: 120, env: [[len * .7, .8], [len - .03, .9], [len, 0]], pan: [[0, i % 2 ? .75 : -.75], [len, 0]] }); });
  // 球が消えて静かな間 → 落下：札の枚数ぶん、落ちる時刻にばらばらに
  cues.falls.forEach((f, i) => { hit(i + 1, E(f.at), .95 - i % 3 * .15, f.x, .9 + (i % 4) * .07); hit(i + 4, E(f.at + .13), .3, f.x * .6, 1.2); });
  cue('wind', E(cues.fall + .1), { from: 70, to: 72.6, lp: 1200, hp: 90, env: [[.5, .07], [1.4, .08], [2.4, 0]], pan: swirl(2.4, 1, .5, 1.2) });
  // 枠へ戻る小さな音
  cues.home.forEach((f, i) => hit(i + 2, E(f.at), .26, f.x, 1.35));
  // 全体に敷く低い「ドゥーン」（計算で作る音）。基音のほかに倍音を重ね、スマホの小さなスピーカーでも分かるようにする
  const tone = (type, at, stop, freq, gain) => {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; g.gain.setValueAtTime(0, 0);
    o.frequency.setValueAtTime(freq[0][1], at); for (const [t, v] of freq.slice(1)) o.frequency.exponentialRampToValueAtTime(v, at + t);
    g.gain.setValueAtTime(0, at); for (const [t, v] of gain) g.gain.linearRampToValueAtTime(v, at + t);
    o.connect(g).connect(bus); o.start(at); o.stop(stop);
  };
  const LOW = [['sine', 46, .22], ['sine', 92.6, .16], ['triangle', 139, .09], ['sine', 186, .04]];
  const calm = cues.fall + .35; // 黒い球が消え切る時刻（部品の球は 落下の0.25秒前から縮み、0.35秒後に消える）
  // うねり：浮き始めから球が消える所まで、どんどん大きくなり、球と一緒にすっと凪ぐ
  { const top = cues.fall - .25, swell = Array.from({ length: Math.floor((top - .6) / .45) }, (_, i) => { const t = .25 + i * .45; return [t, (.75 + 1.45 * (t / top) ** 2) * (i % 2 ? .75 : 1)]; });
    for (const [type, hz, vol] of LOW) tone(type, E(0), E(calm) + .05, [[0, hz], [calm, hz * .84]], [...swell.map(([t, k]) => [t, vol * k]), [top, vol * 2.2], [cues.fall + .05, vol * .8], [cues.fall + .2, vol * .22], [calm, 0]]); }
  // 静かな間のあと、落下から明けるまでの低いうねり
  { const a = cues.fall + .45, len = cues.end - a, swell = Array.from({ length: Math.floor((len - .2) / .45) }, (_, i) => [.25 + i * .45, (i % 2 ? .65 : 1) * .6 * Math.min(1, .7 + i * .1)]);
    for (const [type, hz, vol] of LOW) tone(type, E(a), E(cues.end) + .02, [[0, hz], [len, hz * .88]], [...swell.map(([t, k]) => [t, vol * k]), [len, 0]]); }
  // 節目の沈み込み「どーーん」：球の出現・吸い込みのピークから球が消えるまで
  for (const [t, k, len] of [[2.0, 1, 1.5], [cues.fall - 1.2, 1.15, 1.2 + .35]]) {
    for (const [type, mul, vol] of [['sine', 1, .48], ['sine', 2, .32], ['triangle', 3, .18], ['sine', 5, .05]])
      tone(type, E(t), E(t) + len + .02, [[0, 100 * mul], [len * .7, 36 * mul]], [[.02, vol * k], [len * .45, vol * k * .7], [len * .75, vol * k * .45], [len, 0]]);
    cue('boom', E(t), { speed: 1.6, hp: 60, lp: 900, env: [[.01, .34 * k], [len * .5, .16 * k], [Math.min(len, 1), 0]] });
  }
  // 吸い込みの轟音「ドーーーー」：吸い込みの始まりから球が消えるまで、強弱をつけず鳴らし続ける（ざらついた中低音の雑音＋低い持続音。計算で作る）
  { const from = E(2.9), stop = E(calm) + .05, len = stop - from, end = E(cues.fall) - .12 - from;
    const buf = ctx.createBuffer(2, Math.ceil(len * RATE), RATE);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c); let seed = 1234 + c * 77, v = 0, sum = 0;
      for (let i = 0; i < d.length; i++) { seed = (seed * 16807) % 2147483647; v = v * .975 + (seed / 1073741824 - 1) * .16; d[i] = v; sum += v * v; }
      const n = 1 / Math.sqrt(sum / d.length); for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * n * 1.1); // 山をそろえて、ざらつかせる
    }
    const g = ctx.createGain(); g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, from);
    for (const [t, v] of [[.35, .85], [end, .85], [end + .25, .26], [len - .05, 0]]) g.gain.linearRampToValueAtTime(v, from + t);
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 55;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    const src2 = ctx.createBufferSource(); src2.buffer = buf; src2.connect(hp).connect(lp).connect(g).connect(bus); src2.start(from);
    for (const [type, hz, vol] of [['sawtooth', 55, .17], ['sawtooth', 110.7, .13], ['triangle', 221, .09]]) tone(type, from, stop, [[0, hz], [len, hz * .92]], [[.35, vol * .8], [end, vol], [end + .25, vol * .35], [len - .05, 0]]);
  }
  const out = await ctx.startRendering();

  // 大きさをそろえて、山はやわらかく抑える
  const ch = [out.getChannelData(0), out.getChannelData(1)], k = .305; let peak = 0; // 札の落下より後の音の大きさを変えない倍率
  for (const d of ch) for (let i = 0; i < d.length; i++) { const u = d[i] * k, a = Math.abs(u), o = a < .6 ? u : Math.sign(u) * (.6 + .32 * Math.tanh((a - .6) / .32)); d[i] = o; peak = Math.max(peak, Math.abs(o)); }
  // 確認用：0.5秒ごとの左右の大きさ
  const level = Array.from({ length: Math.ceil(SEC * 2) }, (_, n) => ch.map(d => { let s = 0, c = 0; for (let i = n * RATE / 2 | 0; i < (n + 1) * RATE / 2 && i < d.length; i++) { s += d[i] * d[i]; c++; } return Math.round(Math.sqrt(s / Math.max(1, c)) * 100); }));
  return { buffer: out, peak, level, sec: SEC };
}

let audio = null;
export function unlockHole() { try { audio ||= (globalThis.__fxAudioCtx ||= new (window.AudioContext || window.webkitAudioContext)()); if (audio.state === 'suspended') audio.resume(); } catch { /* 音が使えない端末 */ } }
/** cardSound（羽根帚）と同じ使い方。play には「演出の最初（発動モーションの始まり）からの経過ミリ秒」を返す関数を渡す */
export function holeSound(cues, lead) {
  const enabled = () => { try { return localStorage.getItem('gx-duel-sound') !== 'off'; } catch { return true; } };
  let mixed = null, failed = null, playing = null, token = 0;
  const ready = mix(cues, lead).then(m => { mixed = m; return m; }).catch(e => { failed = e; console.warn('効果音：', e.message); return null; });
  const stop = () => { token++; if (playing) { try { playing.stop(); } catch { /* もう止まっている */ } playing.disconnect(); playing = null; } };
  const unlock = () => { audio ||= (globalThis.__fxAudioCtx ||= new (window.AudioContext || window.webkitAudioContext)()); if (audio.state === 'suspended') audio.resume(); };
  const play = elapsed => {
    stop(); if (!enabled()) return;
    unlock(); const mine = token, asked = performance.now();
    ready.then(() => {
      if (mine !== token || !mixed || audio.state !== 'running') return;
      const at = (elapsed() ?? (performance.now() - asked)) / 1000; if (at >= mixed.sec) return;
      playing = audio.createBufferSource(); playing.buffer = mixed.buffer; playing.connect(audio.destination); playing.start(0, Math.max(0, at));
    });
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  return { play, stop, unlock, ready, buffer: () => mixed?.buffer, state:() => ({ enabled: enabled(), playing: !!playing, audio: audio?.state ?? null, failed: failed?.message ?? null }) };
}
