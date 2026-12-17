// 自動の対戦の「ルールの崩れ」の検査（auto-duel.mjs と一緒に tools/ へ写す。依存なし）
/** 1手ごとに、ルールの決まりが崩れていないか調べる（崩れていれば種類の名前を返す） */
export function check(s) {
  const bad = [];
  const seen = new Map();
  for (const p of [0, 1]) {
    const P = s.players[p];
    if (P.lp < 0 && s.winner === null) bad.push(`LPが負のまま続く(P${p}:${P.lp})`);
    if (P.mzone.length > 5 || P.szone.length > 5) bad.push(`場のマスが6つ以上(P${p})`);
    const put = (arr, zone) => arr.forEach((u, i) => {
      if (u === null || u === undefined) return;
      const c = s.cards[u];
      if (!c) { bad.push(`存在しないカードが${zone}にいる(uid${u})`); return; }
      if (seen.has(u)) bad.push(`カードが2か所にいる(uid${u}:${seen.get(u)}と${p}:${zone})`);
      seen.set(u, `${p}:${zone}`);
      if (c.zone !== zone && !(zone === 'mzone' && c.zone === 'emz')) bad.push(`置き場と中身が食い違う(uid${u}:${p}:${zone}と${c.zone})`);
    });
    put(P.deck, 'deck'); put(P.hand, 'hand'); put(P.gy, 'gy'); put(P.banished, 'banished'); put(P.extra, 'extra');
    put(P.mzone, 'mzone'); put(P.szone, 'szone'); put([P.fzone], 'fzone');
  }
  for (const e of s.emz) if (e !== null) { const c = s.cards[e]; if (!c || c.zone !== 'emz') bad.push(`EXゾーンの食い違い(uid${e})`); }
  // 置き場に載っていないカード（トークンが消えた分を除く）
  let lost = 0; for (const u of Object.keys(s.cards)) { const c = s.cards[u]; if (c.zone !== 'none' && c.zone !== 'emz' && !seen.has(Number(u))) lost++; }
  if (lost) bad.push(`どこにも置かれていないカードがある(${lost}枚)`);
  return bad;
}

