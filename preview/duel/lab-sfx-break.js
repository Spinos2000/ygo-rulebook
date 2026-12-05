// カードが壊れる音（全部のカードで同じ音を使う部品）。素材は sfx の Glass Break（unfa、CC0。出どころは sfx/SOURCES.md）。
// 「バリーン！」：Glass Break を速さ違いで重ね（本体・遅くした重み・速くした細かい破片）、立ち上がりの打撃音と低い「ドン」は計算で足す。
// 重ね方・大きさはここで固定。カードごとの1本は、大きさをそろえた「後」に足す（どのカードでも同じ大きさで鳴るように）。
// 使い方：const hit = await breakSound(44100); hit.addTo([左, 右], 44100, 割れる時刻の秒 または [1枚目, 2枚目, …])
const FILE = 'sfx/221528__unfa__glass-break.mp3', FROM = .27, LEN = 1.2, PEAK = .95, DRIVE = 1.9;
const made = new Map();
// 山をやわらかく抑える（1 を超えない）
const soft = u => { const a = Math.abs(u); return a < .7 ? u : Math.sign(u) * (.7 + .28 * Math.tanh((a - .7) / .28)); };

/** heavy＝低い重みと「ドン」付き（最初と最後の1枚）。間の札は軽い方にして、音がにごらないようにする */
async function render(rate, buf, heavy) {
  const ctx = new OfflineAudioContext(2, Math.ceil(LEN * rate), rate);
  const top = ctx.createBiquadFilter(); top.type = 'lowpass'; top.frequency.value = 10000; top.connect(ctx.destination); // 耳に痛い高音を削る
  const layer = (speed, gain, at, type, freq) => {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = buf; s.playbackRate.value = speed; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(gain, at + .003); g.gain.linearRampToValueAtTime(gain * .6, at + .45); g.gain.linearRampToValueAtTime(0, LEN);
    s.connect(f).connect(g).connect(top); s.start(at, FROM);
  };
  layer(1, 1, 0, 'highpass', 60);
  layer(1.32, .55, .028, 'highpass', 1600);
  if (heavy) layer(.6, .8, 0, 'lowpass', 2600);
  // 立ち上がりの打撃音（ごく短いざらっとした音）
  const click = ctx.createBuffer(1, Math.ceil(.05 * rate), rate), n = click.getChannelData(0); let seed = 7;
  for (let i = 0; i < n.length; i++) { seed = (seed * 48271) % 2147483647; n[i] = (seed / 1073741824 - 1) * Math.exp(-i / (rate * .009)); }
  const c = ctx.createBufferSource(), cf = ctx.createBiquadFilter(), cg = ctx.createGain();
  c.buffer = click; cf.type = 'highpass'; cf.frequency.value = 900; cg.gain.value = .8; c.connect(cf).connect(cg).connect(top); c.start(0);
  if (heavy) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(150, 0); o.frequency.exponentialRampToValueAtTime(48, .22);
    g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(.9, .006); g.gain.exponentialRampToValueAtTime(.001, .4);
    o.connect(g).connect(top); o.start(0); o.stop(.42);
  }
  const out = await ctx.startRendering(), ch = [out.getChannelData(0), out.getChannelData(1)];
  let peak = 1e-6; for (const d of ch) for (const v of d) peak = Math.max(peak, Math.abs(v));
  // 少し押し込んで、短い間の鳴りを太くする
  for (const d of ch) for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] / peak * DRIVE) / Math.tanh(DRIVE) * PEAK;
  return out;
}

export function breakSound(rate = 44100) {
  if (!made.has(rate)) made.set(rate, (async () => {
    const res = await fetch(FILE); if (!res.ok) throw new Error('壊れる音が読めません');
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
        dest.forEach((d, c) => { for (let i = 0; i < d.length; i++) if (bus[c][i]) d[i] = soft(d[i] + bus[c][i]); });
      },
    };
  })());
  return made.get(rate);
}
