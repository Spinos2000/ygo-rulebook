// 試し対戦（test.html?test=chain3）：決まった盤面と、決まった手を指すCPU。ふだんの対戦では使わない。
// チェーン3の起こし方：自分が「死者蘇生」→ CPUが「神の宣告」（チェーン2）→ 自分が「神の宣告」（チェーン3）。
// そのあと好きな順に続けると、奈落・リビングデッド・ミラーフォース・激流葬も出る。
import { createGame, moveCard, legalActions } from '../engine/game.js?v=20261218-1628-a555a105f0';
import { CARD_POOL } from '../data/cardpool.js?v=20261218-1628-a555a105f0';
                                                                      

const REVIVE = '4842', DECREE = '4861', LIVING = '4989', MIRROR = '4887', PIT = '5400', TORRENT = '5114';
const MAGICIAN = '4041', BLADER = '4983', XHEAD = '5504', FILLER = '4739';

                                                              
const SIDES               = [
  { hand: [REVIVE, XHEAD], set: [DECREE, LIVING], gy: [MAGICIAN, BLADER] },
  { hand: [FILLER, FILLER], set: [DECREE, PIT, MIRROR, TORRENT], gy: [] },
];

/** 試し対戦の始まりの盤面（自分の番のメインフェイズ1・3ターン目なので攻撃できる） */
export function chain3State()            {
  const decks = SIDES.map(side => ({ main: [...Array        (20).fill(FILLER), ...side.hand, ...side.set, ...side.gy], extra: [] }))                                                                              ;
  const s = createGame({ pool: CARD_POOL, decks, seed: 3, firstPlayer: 0, shuffle: false });
  for (const p of [0, 1]              ) {
    const pl = s.players[p];
    for (const u of [...pl.hand]) moveCard(s, u, 'deck');
    const take = (code        )         => {
      const u = pl.deck.find(x => s.cards[x].code === code);
      if (u === undefined) throw new Error(`試し対戦のカードがない: ${code}`);
      return u;
    };
    for (const code of SIDES[p].hand) moveCard(s, take(code), 'hand');
    SIDES[p].set.forEach((code, i) => {
      const u = take(code);
      moveCard(s, u, 'szone', { index: i, faceUp: false, controller: p });
      s.cards[u].enteredTurn = -1; // 前のターンから伏せてある
    });
    for (const code of SIDES[p].gy) moveCard(s, take(code), 'gy');
  }
  s.turn = 3;
  s.phase = 'main1';
  s.anim = [];
  s.log = [{ ...s.log[0], text: '試し対戦（チェーン3）。手札の「死者蘇生」を発動してください' }];
  return s;
}

/** CPUの手：決まった所で罠を使い、ほかは何もしないで番を返す */
export function chain3Decide(s           )         {
  if (s.pending) {
    const r = s.pending.request;
    if (r.kind === 'cards') return { type: 'answer', value: r.options.slice(0, Math.max(1, r.min)) };
    return { type: 'answer', value: r.kind === 'yesno' ? false : 0 };
  }
  const legal = legalActions(s);
  const use = (code        ) => legal.find(a => a.type === 'activate' && s.cards[a.card].code === code && s.cards[a.card].zone === 'szone');
  const top = s.chain[s.chain.length - 1];
  const summoned = s.lastEvents.flatMap(e => (e.type === 'summoned' ? [s.cards[e.uid].code] : []));
  const act = (top && top.player === 0 && s.cards[top.uid].code === REVIVE ? use(DECREE) : undefined)
    ?? (summoned.length && !summoned.includes(XHEAD) ? use(PIT) : undefined)
    ?? use(MIRROR)
    ?? (summoned.includes(XHEAD) ? use(TORRENT) : undefined);
  if (act) return act;
  return legal.find(a => a.type === 'pass')
    ?? legal.find(a => a.type === 'endTurn')
    ?? legal.find(a => a.type === 'nextPhase' && a.to === 'end')
    ?? legal[0];
}
