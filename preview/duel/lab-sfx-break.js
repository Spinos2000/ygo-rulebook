// カードが壊れる音（全部のカードで同じ音を使う部品）。素材は sfx の Glass Break（unfa、CC0。出どころは sfx/SOURCES.md）。
// 切る所・音の削り方・大きさはここで固定。カードごとの1本は、大きさをそろえた「後」に足す（どのカードでも同じ大きさで鳴るように）。
// 使い方：const hit = await breakSound(); hit.addTo([左, 右], サンプリング周波数, 割れる時刻の秒)
const FILE = 'sfx/221528__unfa__glass-break.mp3', FROM = .27, LEN = 1.2, PEAK = .8;
const made = new Map();

export function breakSound(rate = 44100) {
  if (!made.has(rate)) made.set(rate, (async () => {
    const ctx = new OfflineAudioContext(2, Math.ceil(LEN * rate), rate);
    const res = await fetch(FILE); if (!res.ok) throw new Error('壊れる音が読めません');
    const buf = await ctx.decodeAudioData(await res.arrayBuffer());
    const s = ctx.createBufferSource(), low = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = buf; low.type = 'lowpass'; low.frequency.value = 8500; // 耳に痛い高音を削る
    g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(1, .005); g.gain.linearRampToValueAtTime(.67, .4); g.gain.linearRampToValueAtTime(0, LEN);
    s.connect(low).connect(g).connect(ctx.destination); s.start(0, FROM, LEN);
    const out = await ctx.startRendering(), ch = [out.getChannelData(0), out.getChannelData(1)];
    let peak = 1e-6; for (const d of ch) for (const v of d) peak = Math.max(peak, Math.abs(v));
    for (const d of ch) for (let i = 0; i < d.length; i++) d[i] *= PEAK / peak;
    return {
      buffer: out,
      /** 左右2本の配列に、at 秒から足す。山はやわらかく抑える */
      addTo(dest, destRate, at) {
        if (destRate !== rate) throw new Error('壊れる音の周波数が違います');
        const start = Math.round(at * rate);
        dest.forEach((d, c) => { for (let i = 0; i < ch[c].length && start + i < d.length; i++) { const u = d[start + i] + ch[c][i], a = Math.abs(u); d[start + i] = a < .6 ? u : Math.sign(u) * (.6 + .32 * Math.tanh((a - .6) / .32)); } });
      },
    };
  })());
  return made.get(rate);
}
