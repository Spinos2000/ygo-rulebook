// カードが壊れる音（全部のカードで同じ音を使う部品）。素材は sfx の Glass Break（unfa、CC0。出どころは sfx/SOURCES.md）と、計算で作る音だけ。
// 長い「パリーーーン！」（12-08 作り直し）：①立ち上がりの「パ」（ごく短い打撃。重さはここだけで出す）②「リ」（Glass Break の本体を速さ違いで重ねる）
// ③「ーーーン」（Glass Break の割れた直後の破片の音を細かく切って散らす＋小さなかけらの「チッ」＋高いざらつき）。まばらになり、約1.5秒で消える（TAIL の間で、終わりのパラパラを早めに消す）。
// 決まった高さで長く伸びる音は使わない（鐘のように「ゴーン」と聞こえるため）。
// 重ね方・大きさはここで固定。カードごとの1本は、大きさをそろえた「後」に足す（どのカードでも同じ大きさで鳴るように）。
// 使い方：const hit = await breakSound(44100); hit.addTo([左, 右], 44100, 割れる時刻の秒 または [1枚目, 2枚目, …])
const FILE = 'sfx/221528__unfa__glass-break.mp3', FROM = .27, LEN = 1.85, TAIL = [.95, 1.78], PEAK = .95, DRIVE = 2.0;
const made = new Map();
// 山をやわらかく抑える（1 を超えない）
const soft = u => { const a = Math.abs(u); return a < .7 ? u : Math.sign(u) * (.7 + .255 * Math.tanh((a - .7) / .255)); };

/** heavy＝打撃と長い破片の全部入り（最初と最後の1枚）。間の札は破片を少なく短くして、続けて割れても音がにごらないようにする */
async function render(rate, buf, heavy) {
  const ctx = new OfflineAudioContext(2, Math.ceil(LEN * rate), rate);
  const top = ctx.createBiquadFilter(); top.type = 'lowpass'; top.frequency.value = 11000; top.connect(ctx.destination); // 耳に痛い高音を削る
  // 残響（計算で作る。左右で別の雑音。高い所ほど早く消える）
  const verb = ctx.createConvolver(), ir = ctx.createBuffer(2, Math.ceil(2.8 * rate), rate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let x = 733 + c * 41, lp = 0; for (let i = 0; i < d.length; i++) { x = (x * 48271) % 2147483647; const k = .5 * Math.exp(-i / (rate * .35)) + .06; lp += (x / 1073741824 - 1 - lp) * k; d[i] = lp * Math.exp(-i / (rate * .95)) * Math.min(1, i / 600); } }
  verb.buffer = ir; const wet = ctx.createGain(); wet.gain.value = heavy ? .62 : .38; verb.connect(wet).connect(top);
  const out_ = (node, rv) => { node.connect(top); if (rv) { const r = ctx.createGain(); r.gain.value = rv; node.connect(r).connect(verb); } };
  /** Glass Break を1枚：速さ・大きさ・出る時刻・通す帯・消えるまでの秒 */
  const glass = (speed, gain, at, type, freq, tail, rv) => {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = buf; s.playbackRate.value = speed; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(gain, at + .003); g.gain.linearRampToValueAtTime(gain * .6, at + tail * .4); g.gain.linearRampToValueAtTime(0, at + tail);
    s.connect(f).connect(g); out_(g, rv); s.start(at, FROM);
  };
  /** ざらっとした打撃 */
  const burst = (at, len, decay, gain, hp, lp, seed, rv = 0) => {
    const b = ctx.createBuffer(1, Math.ceil(len * rate), rate), n = b.getChannelData(0); let x = seed;
    for (let i = 0; i < n.length; i++) { x = (x * 48271) % 2147483647; n[i] = (x / 1073741824 - 1) * Math.exp(-i / (rate * decay)); }
    const s = ctx.createBufferSource(), h = ctx.createBiquadFilter(), l = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = b; h.type = 'highpass'; h.frequency.value = hp; l.type = 'lowpass'; l.frequency.value = lp; g.gain.value = gain;
    s.connect(h).connect(l).connect(g); out_(g, rv); s.start(at);
  };
  // ①「パ」：ざらっとした打撃と、ほんの一瞬の低い「ドッ」（0.1秒で消える。響かせない）
  burst(0, .05, .009, .85, 900, 9500, 7);
  burst(0, .18, .038, heavy ? 1.9 : 1.2, 120, 1100, 11, .12);
  { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(120, 0); o.frequency.exponentialRampToValueAtTime(55, .07);
    g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(heavy ? 1 : .6, .004); g.gain.exponentialRampToValueAtTime(.001, .11); o.connect(g).connect(top); o.start(0); o.stop(.13); }
  // ②「リ」
  glass(.86, 1.15, 0, 'highpass', 220, .9, .3);
  glass(1.2, .6, .028, 'highpass', 1500, .8, .3);
  glass(.64, heavy ? .55 : .3, 0, 'highpass', 300, .45, .2);
  glass(1.75, .6, .012, 'highpass', 3200, .9, .5);
  glass(1.45, .42, .11, 'highpass', 2600, .9, .55);
  // ③「ーーーン」
  let rnd = 97; const next = () => (rnd = (rnd * 48271) % 2147483647) / 2147483647;
  // 素材の中の「割れた直後の破片が当たる所」（0.40〜0.74秒）の一番大きい所。切った破片の大きさをそろえる基準
  let ref = 1e-6; { const d = buf.getChannelData(0); for (let i = .4 * buf.sampleRate | 0; i < .74 * buf.sampleRate; i++) ref = Math.max(ref, Math.abs(d[i])); }
  const span = heavy ? 2.35 : .75;
  for (let n = 0, total = heavy ? 120 : 34; n < total; n++) {        // 破片
    const k = n / total, at = .05 + Math.pow(k, 1.45) * span + next() * .035, from = .4 + next() * .3, speed = .8 + next() * 1.05, len = .05 + next() * .13;
    const v = (.78 - .5 * k) * (.35 + next() * 1.0) / ref;
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner();
    src.buffer = buf; src.playbackRate.value = speed; f.type = 'highpass'; f.frequency.value = n % 4 ? 1800 + next() * 2600 : 800 + next() * 700; p.pan.value = next() * 1.7 - .85;
    g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + .003); g.gain.exponentialRampToValueAtTime(v * .08, at + len); g.gain.linearRampToValueAtTime(0, at + len + .01);
    src.connect(f).connect(g).connect(p); out_(p, .45); src.start(at, from); src.stop(at + len + .02);
  }
  for (let n = 0, total = heavy ? 52 : 14; n < total; n++) {        // 小さなかけらの「チッ」（高く、すぐ消える）
    const k = n / total, at = .07 + Math.pow(k, 1.3) * span + next() * .05, o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner(), len = .018 + next() * .04, v = (.17 - .11 * k) * (.4 + next());
    o.frequency.value = 3600 + next() * 5400; p.pan.value = next() * 1.8 - .9;
    g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + .002); g.gain.exponentialRampToValueAtTime(.0005, at + len);
    o.connect(g).connect(p); out_(p, .55); o.start(at); o.stop(at + len + .01);
  }
  for (let c = 0; c < 2; c++) {                                     // 高いざらつき：粒の大きさが不ぞろいに揺れながら細っていく（左右で別）
    const len = heavy ? 2.6 : .9, b = ctx.createBuffer(1, Math.ceil(len * rate), rate), d = b.getChannelData(0), step = Math.round(.007 * rate); let x = 311 + c * 57, amp = 0;
    for (let i = 0; i < d.length; i++) { if (i % step === 0) { const r = next(); amp = r * r * r; } x = (x * 48271) % 2147483647; const t = i / rate; d[i] = (x / 1073741824 - 1) * (.15 + amp) * Math.exp(-t / (len * .3)) * Math.min(1, t / .03); }
    const src = ctx.createBufferSource(), h = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner();
    src.buffer = b; h.type = 'highpass'; h.frequency.value = 4200; g.gain.value = .34; p.pan.value = c ? .7 : -.7;
    src.connect(h).connect(g).connect(p); out_(p, .35); src.start(.04);
  }
  const out = await ctx.startRendering(), ch = [out.getChannelData(0), out.getChannelData(1)];
  let peak = 1e-6; for (const d of ch) for (const v of d) peak = Math.max(peak, Math.abs(v));
  // 少し押し込んで太くする。終わりのパラパラは TAIL の間でなめらかに消す（それより前は変えない）
  const n = ch[0].length, tail = i => Math.pow(1 - Math.min(1, Math.max(0, (i / rate - TAIL[0]) / (TAIL[1] - TAIL[0]))), 2);
  for (const d of ch) for (let i = 0; i < n; i++) d[i] = Math.tanh(d[i] / peak * DRIVE) / Math.tanh(DRIVE) * PEAK * tail(i);
  return out;
}

export function breakSound(rate = 44100) {
  if (!made.has(rate)) made.set(rate, (async () => {
    const res = await fetch(new URL(FILE, import.meta.url)); if (!res.ok) throw new Error('壊れる音が読めません');
    const buf = await new OfflineAudioContext(2, 1, rate).decodeAudioData(await res.arrayBuffer());
    const [full, light] = await Promise.all([render(rate, buf, true), render(rate, buf, false)]);
    return {
      buffer: full,
      /** 左右2本の配列に足す。times は秒（数か、割れる順の配列）。割れる間は下の音を少し下げて、バリーンを前に出す */
      addTo(dest, destRate, times) {
        if (destRate !== rate) throw new Error('壊れる音の周波数が違います');
        const list = [times].flat(), last = list.length - 1;
        if (last < 0) return;
        const first = list[0], end = list[last];
        dest.forEach(d => { for (let i = Math.max(0, Math.round((first - .1) * rate)); i < d.length; i++) { const t = i / rate; const k = t < first ? (t - first + .1) / .1 : t < end + .35 ? 1 : Math.max(0, 1 - (t - end - .35) / .5); if (t > end + .85) break; d[i] *= 1 - .55 * k; } });
        const bus = dest.map(d => new Float32Array(d.length));
        list.forEach((at, n) => {
          const heavy = n === 0 || n === last, src = heavy ? full : light, gain = n === 0 ? 1 : heavy ? .85 : .65;
          const side = last ? (n % 2 ? .3 : -.3) * Math.min(1, n) : 0, start = Math.round(at * rate);
          bus.forEach((d, c) => { const a = src.getChannelData(c), g = gain * (1 - Math.max(0, c ? -side : side)); for (let i = 0; i < a.length && start + i < d.length; i++) d[start + i] += a[i] * g; });
        });
        // 1本の長さが足りず余韻が途中で切れる時は、最後の 0.3 秒でなめらかに消す（ぷつっと鳴らない）
        dest.forEach((d, c) => { const n = d.length, fade = .3 * rate; for (let i = 0; i < n; i++) if (bus[c][i]) d[i] = soft(d[i] + bus[c][i] * Math.min(1, (n - i) / fade)); });
      },
    };
  })());
  return made.get(rate);
}
