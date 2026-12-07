// カードが壊れる音（全部のカードで同じ音を使う部品）。素材は sfx の Glass Break（unfa、CC0。出どころは sfx/SOURCES.md）と、計算で作る音だけ。
// 重厚で長い「バリーーーン！」（12-08 作り直し）：①立ち上がりの「バ」（腹に来る打撃とざらつき）②「リ」（Glass Break を低めの速さで重ねる）
// ③「ーン」（ガラスと金属の混じった余韻の鳴りと残響）④低い芯（下がる低音。小さなスピーカーでも聞こえるように倍音も足す）
// ⑤高くきらびやかなガラス（速く鳴らした Glass Break・高い澄んだ鳴りのゆらぎ・かけらが散る「チリン」）。
// 重ね方・大きさはここで固定。カードごとの1本は、大きさをそろえた「後」に足す（どのカードでも同じ大きさで鳴るように）。
// 使い方：const hit = await breakSound(44100); hit.addTo([左, 右], 44100, 割れる時刻の秒 または [1枚目, 2枚目, …])
const FILE = 'sfx/221528__unfa__glass-break.mp3', FROM = .27, LEN = 3.2, PEAK = .95, DRIVE = 2.0;
const made = new Map();
// 山をやわらかく抑える（1 を超えない）
const soft = u => { const a = Math.abs(u); return a < .7 ? u : Math.sign(u) * (.7 + .255 * Math.tanh((a - .7) / .255)); };

/** heavy＝低い芯と長い余韻の全部入り（最初と最後の1枚）。間の札は低い芯と余韻を控えめにして、続けて割れても音がにごらないようにする */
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
  /** 下がっていく音（低い芯）。attack 秒で立ち上がり、len 秒で消える */
  const drop = (type, at, from, to, glide, gain, len, rv = 0) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + glide);
    g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(gain, at + .006); g.gain.exponentialRampToValueAtTime(.001, at + len);
    o.connect(g); out_(g, rv); o.start(at); o.stop(at + len + .02);
  };
  /** ざらっとした打撃 */
  const burst = (at, len, decay, gain, hp, lp, seed, rv = 0) => {
    const b = ctx.createBuffer(1, Math.ceil(len * rate), rate), n = b.getChannelData(0); let x = seed;
    for (let i = 0; i < n.length; i++) { x = (x * 48271) % 2147483647; n[i] = (x / 1073741824 - 1) * Math.exp(-i / (rate * decay)); }
    const s = ctx.createBufferSource(), h = ctx.createBiquadFilter(), l = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = b; h.type = 'highpass'; h.frequency.value = hp; l.type = 'lowpass'; l.frequency.value = lp; g.gain.value = gain;
    s.connect(h).connect(l).connect(g); out_(g, rv); s.start(at);
  };
  // ①「バ」
  burst(0, .05, .009, .75, 900, 9000, 7);
  burst(0, .28, .055, heavy ? 1.15 : .8, 110, 1100, 11, .35);
  // ②「リ」：速さを下げて、薄い高音より中の厚みを前に
  glass(.86, 1.15, 0, 'highpass', 70, 1.35, .3);
  glass(1.2, .5, .03, 'highpass', 1500, .8, .25);
  glass(.52, heavy ? .9 : .5, 0, 'lowpass', 2400, heavy ? 1.8 : 1.1, .3);
  // ③「ーーーン」と ⑤ の澄んだ鳴り：きれいな倍音にならない高さを少しずつずらして重ね、うなりながら長く消える。
  // [高さ, 大きさ, 消えるまでの秒, 左右, ゆらぎの速さ（0＝ゆらさない）]
  for (const [hz, gain, len, pan, shake] of [
    [523, .24, 3.1, -.3, 0], [531, .16, 2.9, .35, 0], [842, .2, 2.8, .25, 0], [1267, .15, 2.6, -.2, 0], [1881, .1, 2.4, .15, 0], [2710, .07, 2.2, -.1, 0],
    [3140, .075, 2.9, .45, 7], [3187, .05, 2.7, -.45, 8.5], [4070, .06, 2.5, -.55, 9], [5230, .042, 2.2, .6, 11], [6420, .028, 1.8, -.35, 13], [7650, .018, 1.4, .3, 15]]) {
    const o = ctx.createOscillator(), g = ctx.createGain(), trem = ctx.createGain(), p = ctx.createStereoPanner(), l = heavy ? len : len * .4, v = gain * (heavy ? 1 : .7);
    o.frequency.value = hz; p.pan.value = pan;
    g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(v, .012); g.gain.exponentialRampToValueAtTime(v * .2, l * .55); g.gain.exponentialRampToValueAtTime(.0005, l);
    o.connect(g).connect(trem).connect(p); out_(p, .5); o.start(0); o.stop(l + .05);
    if (shake) { const w = ctx.createOscillator(), depth = ctx.createGain(); w.frequency.value = shake; depth.gain.value = .45; w.connect(depth).connect(trem.gain); w.start(0); w.stop(l + .05); }
  }
  // ⑤ 高いガラス：割れた瞬間のきらめきと、少し遅れて散るかけら
  glass(1.75, .55, .012, 'highpass', 3200, .9, .5);
  glass(1.45, .32, .13, 'highpass', 2600, .9, .55);
  for (let n = 0, rnd = 97; n < (heavy ? 34 : 10); n++) {
    const next = () => (rnd = (rnd * 48271) % 2147483647) / 2147483647, k = n / (heavy ? 34 : 10);
    const at = .06 + Math.pow(k, 1.35) * (heavy ? 1.9 : .55) + next() * .05, hz = 2900 + next() * 5200, len = .09 + next() * .22, v = (.11 - .075 * k) * (.6 + next() * .8);
    const o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner();
    o.frequency.value = hz; p.pan.value = next() * 1.6 - .8;
    g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + .003); g.gain.exponentialRampToValueAtTime(.0005, at + len);
    o.connect(g).connect(p); out_(p, .6); o.start(at); o.stop(at + len + .02);
  }
  // ④ 低い芯
  drop('triangle', 0, 230, 82, .16, heavy ? .75 : .5, heavy ? .5 : .3, .2);
  drop('sine', 0, 150, 46, .28, heavy ? .8 : .4, heavy ? .75 : .35);
  if (heavy) { drop('sine', .05, 68, 40, 1.4, .45, 2.5); drop('triangle', .04, 131, 96, 1.2, .2, 2.2, .3); }
  const out = await ctx.startRendering(), ch = [out.getChannelData(0), out.getChannelData(1)];
  let peak = 1e-6; for (const d of ch) for (const v of d) peak = Math.max(peak, Math.abs(v));
  // 少し押し込んで太くする。終わりの 0.4 秒は必ず 0 まで下げる
  const n = ch[0].length, fade = .4 * rate;
  for (const d of ch) for (let i = 0; i < n; i++) d[i] = Math.tanh(d[i] / peak * DRIVE) / Math.tanh(DRIVE) * PEAK * Math.min(1, (n - i) / fade);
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
        // 1本の長さが足りず余韻が途中で切れる時は、最後の 0.3 秒でなめらかに消す（ぷつっと鳴らない）
        dest.forEach((d, c) => { const n = d.length, fade = .3 * rate; for (let i = 0; i < n; i++) if (bus[c][i]) d[i] = soft(d[i] + bus[c][i] * Math.min(1, (n - i) / fade)); });
      },
    };
  })());
  return made.get(rate);
}
