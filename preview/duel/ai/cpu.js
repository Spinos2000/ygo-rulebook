// CPU（第5段階）
// 考え方：候補の行動を1つずつ試し、その先を自分の次の判断の場面まで進め、盤面を点数にして一番高いものを選ぶ。
// 点数には公開情報だけを使う（相手の手札・裏側のカード・デッキの中身は見ない）。
// 先読みの中の相手は、表側でフィールドにあるカード（公開情報）の効果だけを使うと考える。
import { applyAction, legalActions, fieldCards, validateAnswer, actorOf, defOf, monstersOf, spellTrapsOf, currentStats, canAttack, opp, isOnField, couldAttackNextBattle, scriptOf, isFaceUpMonster, monsterNegated } from '../engine/game.js?v=20270101-2229-3f050f5b9b';
                                                                                     

/** 盤面の点数の重み（scripts/cpu-tune.mjs で CPU 同士を対戦させて調整した値） */
export const DEFAULT_WEIGHTS = {
  lpScale: 5000,        // LPの価値 8000×(1−e^(−LP/lpScale))：小さいほど少ないLPを重く見る
  monBase: 400,         // 表側モンスター1体の基本点
  atkW: 0.6,            // 攻撃表示モンスターの攻撃力の重み
  defPosDefW: 0.35,     // 守備表示モンスターの守備力の重み
  defPosAtkW: 0.15,     // 守備表示モンスターの攻撃力の重み
  myFaceDown: 450,      // 自分の裏側守備表示モンスターの基本点（＋攻撃力×0.3＋守備力×0.2）
  oppFaceDown: 700,     // 相手の裏側守備表示モンスター（中身は見ない）
  oppSet: 500,          // 相手のセットカード（中身は見ない）
  mySetTrap: 480,       // 自分のセットした罠
  mySetSpell: 280,      // 自分のセットした通常魔法など（手札の方が価値がある）
  faceUpST: 200,        // 表側の装備カード・永続カード
  contST: 400,          // 表側の永続魔法・永続罠（場にあって効果を出し続けるので、手札の魔法より少し高い。MIMIの横広げ）
  fieldSpell: 420,      // 表側のフィールド魔法（場にあって効果を出し続けるカードなので、手札の魔法より少し高い。MIMIの報告：サーチしたダーク・シティを発動しないまま負けた）
  handMon: 330,         // 手札のモンスター（＋攻撃力×0.02）
  handSpell: 360,       // 手札の魔法・罠
  oppHand: 350,         // 相手の手札1枚
  gyNormal: 40,         // 墓地の通常モンスター（蘇生の資源）
  gyProper: 60,         // 墓地の正規の召喚をした儀式・融合モンスター
  threatW: 0.5,         // 相手の次のバトルで受ける損害（LPと倒されるモンスター）の重み。相手の手札・伏せカードで変わるので割り引く
  lethal: 20000,        // 相手の場のモンスターだけで次のバトルで負ける盤面の減点
  doomed: 0.15,         // エンドフェイズに全て破壊される（ユベル－Das Abscheulich Ritter など）モンスターの価値の割合
  toonWorld: 1000,      // 自分の場に表側の「トゥーン・ワールド」がある（トゥーンの特殊召喚・直接攻撃の土台。払った1000LPを取り戻す分）
  toonAtk: 0.35,        // 「トゥーン・ワールド」の下で、相手に表側のトゥーンがいない時、自分の表側トゥーンの攻撃力ごとの価値（毎ターン直接攻撃できる）
  toonAreaDup: 1500,    // 「レベル制限B地区」を2枚並べる減点（1枚ごと）
  toonAreaStall: 500,   // B地区が相手のLV4以上を守備に縛っている価値（体ごと・2体まで）
  toonAreaLock: 900,    // B地区が自分のLV4以上のトゥーンを守備にして直接攻撃を止める減点（体ごと。ワールドがある時）
  toonBigHand: 400,     // B地区が無い時の、手札のブルーアイズ・トゥーン・ドラゴンとトゥーン・デーモン（出して押し切る）
  toonSetTrap: 220,     // 伏せたマジック・ガードナー・耐える罠（トゥーンの回し方：序盤は札を伏せて耐える）。手札のままだと「出さない方が高い」点数になり、手札に溜まっていた
  toonWorldHand: 600,   // 場にトゥーン・ワールドが無い時の、手札のトゥーン・ワールド1枚の価値（もくじでワールドを取らず、出せない大型を取って負けていた。dno15 総当たり 21.8%→29.6%、12-22）
  toonGuard: 400,       // マジック・ガードナーのカウンター（効果で破壊されない）を、ワールド・強者の苦痛に置いた時の加点（1枚につき最大2つまで）
  pendingHand: 0.9,     // 封印の黄金櫃などで除外し、あとで手札に戻る札の価値（手札の何割か）。数えていないと「手札が1枚減るだけ」に見え、黄金櫃を27回中1回しか使わなかった（12-23）
  setCap: 2,            // 自分の伏せ札（魔法・罠ゾーンの裏側）を、満額で数える枚数。相手のハーピィの羽根帚・大嵐がまだ墓地・除外に見えていない時（全デッキに入っている）
  setCapClear: 3,       // 相手の羽根帚・大嵐が墓地・除外に見えた後の枚数
  setOver: 0.4,         // それより多い伏せ札の価値の割合（罠480×0.4＝192 ＜ 手札360：3枚目からは手札に残す。先輩 12-23「CPU魔法罠伏せすぎじゃない？」）
  margin: 30,           // これ以上良くならない行動はしない
  previewMix: 0,        // メインフェイズ1の判断で、その後のバトルの結果をどれだけ混ぜるか（0〜1）
};
                                             

                             
                                                              
                        
                                                                              
                          
                                         
                 
                      
                         
                                         
                     
                             
                                                                
                         
 

/* ===================== 盤面の点数 ===================== */
const WIN = 1_000_000;

function cardValueOnField(s           , uid        , viewer          , w         )         {
  const c = s.cards[uid], d = defOf(s, uid);
  const mine = c.controller === viewer;
  if (c.zone === 'mzone' || c.zone === 'emz') {
    if (!c.faceUp) return mine ? w.myFaceDown + (d.atk ?? 0) * 0.3 + (d.def ?? 0) * 0.2 : w.oppFaceDown;
    const st = currentStats(s, uid);
    return w.monBase + (c.position === 'atk' ? st.atk * w.atkW : st.def * w.defPosDefW + st.atk * w.defPosAtkW);
  }
  if (!c.faceUp) {
    if (!mine) return w.oppSet;
    if (c.equippedTo !== null) return 150; // サクリファイスに裏側で装備されたモンスター
    return d.kind === 'trap' ? w.mySetTrap : w.mySetSpell;
  }
  if (c.zone === 'fzone') return w.fieldSpell;
  if (d.subtype === '永続' && c.equippedTo === null) return w.contST;
  return w.faceUpST;
}

/** トゥーン・ワールド（4798）が自分の場に表側であると、自分のトゥーンは特殊召喚でき、相手にトゥーンがいなければ直接攻撃できる（公開情報だけで数える） */
function toonBonus(s           , p          , viewer          , w         )         {
  if (!w.toonWorld) return 0;
  const faceUpST = spellTrapsOf(s, p).filter(u => s.cards[u].faceUp);
  const world = faceUpST.some(u => s.cards[u].code === '4798');
  const area = faceUpST.filter(u => defOf(s, u).name === 'レベル制限B地区').length; // B地区は守備表示にする効果。自分のLV4以上も守備にするので、「外す」が回し方の一部
  const isToon = (u        ) => isFaceUpMonster(s, u) && defOf(s, u).name.includes('トゥーン');
  let v = 0;
  // トゥーンのデッキ（自分のカードにトゥーン・ワールドがある）だけ。前はどのデッキでもミラーフォース・魔法の筒・和睦などの伏せに足していて、
  // 伏せ札の価値が手札の約2倍になり、全デッキが罠を全部伏せていた（先輩 12-23「CPU魔法罠伏せすぎじゃない？」）
  if (p === viewer && hasToonWorld(s, p)) for (const u of spellTrapsOf(s, p)) if (!s.cards[u].faceUp && TOON_SET.test(defOf(s, u).name)) v += w.toonSetTrap; // 自分の伏せ札だけ（相手の伏せ札は見ない）
  for (const u of faceUpST) if (s.cards[u].code === '4798' || defOf(s, u).name === '強者の苦痛') v += Math.min(s.cards[u].counters.guard ?? 0, 2) * w.toonGuard; // カウンターが置かれた枚数（公開情報）
  if (area > 1) v -= (area - 1) * w.toonAreaDup; // 2枚目以降は意味がない
  if (area > 0) {
    // 序盤：相手のLV4以上の攻撃役を守備に縛る間は価値がある。中盤：自分の攻撃役（LV4のゴブリン・ヂェミナイなど）が出そろったら、自分の足かせ
    const oppBig = monstersOf(s, opp(p)).filter(u => isFaceUpMonster(s, u) && (defOf(s, u).level ?? 0) >= 4).length;
    const mineLv4 = monstersOf(s, p).filter(u => isToon(u) && (defOf(s, u).level ?? 0) >= 4).length;
    v += Math.min(oppBig, 2) * w.toonAreaStall - (world ? mineLv4 * w.toonAreaLock : 0);
  }
  if (!world) { if (w.toonWorldHand && p === viewer && s.players[p].hand.some(u => s.cards[u].code === '4798')) v += w.toonWorldHand; return v; }
  const oppToon = monstersOf(s, opp(p)).some(isToon);
  v += w.toonWorld;
  if (!oppToon) for (const u of monstersOf(s, p)) if (isToon(u) && s.cards[u].position === 'atk') v += currentStats(s, u).atk * w.toonAtk;
  // 最後：B地区が無い間は、手札のブルーアイズ・トゥーン・ドラゴンやトゥーン・デーモン（LV6以上）を出して高火力で押し切れる
  if (area === 0) for (const u of s.players[p].hand) if (['ブルーアイズ・トゥーン・ドラゴン', 'トゥーン・デーモン'].includes(defOf(s, u).name)) v += w.toonBigHand;
  return v;
}

/** p の墓地・除外に、表側で「ハーピィの羽根帚」「大嵐」が見えている（公開情報だけ。相手の手札・デッキは見ない） */
const MASS_REMOVAL = /^(ハーピィの羽根帚|大嵐)$/;
function massRemovalSeen(s           , p          )          {
  const pl = s.players[p];
  return pl.gy.some(u => MASS_REMOVAL.test(defOf(s, u).name)) || pl.banished.some(u => s.cards[u].faceUp && MASS_REMOVAL.test(defOf(s, u).name));
}

/** p のカード（デッキ・手札・場・墓地すべて）にトゥーン・ワールドがあるか。自分のデッキの中身なので見てよい */
const toonDeckCache = new WeakMap                            ();
function hasToonWorld(s           , p          )          {
  let r = toonDeckCache.get(s.cards);
  if (!r) { r = [false, false]; for (const c of Object.values(s.cards)) if (c.code === '4798') r[c.owner] = true; toonDeckCache.set(s.cards, r); }
  return r[p];
}

/**
 * CPUが伏せても発動しない札（CPU同士132戦で、伏せて残った回数のうち発動が1割未満。12-24 測定）。伏せると魔法・罠のマスを埋めたまま残るので、手札に残す。
 * カウンター罠（神の宣告・神の警告・マジック・ジャマー・ネクロバレーの王墓 など）も、払うLPや手札に見合う点数にならず、ほぼ発動しない
 */
const CPU_NEVER_USES = /^(バースト・リバース|もの忘れ|おジャマトリオ|闇の取引|復活の墓穴|ディメンション・マジック)$/;
/** トゥーンの回し方で伏せて耐える札（先輩の回し方） */
const TOON_SET = /マジック・ガードナー|光の護封剣|威嚇する咆哮|和睦の使者|聖なるバリア|魔法の筒|悪魔の手鏡|魔法効果の矢/;
/** 伏せ札の合計が上限に届いていても、もう1枚まで伏せてよい札（相手の番に使う意味が大きい物：相手の攻撃を止める・返す罠） */
const KEY_DEFENSE = /^(聖なるバリア －ミラーフォース－|魔法の筒|和睦の使者|威嚇する咆哮|次元幽閉|奈落の落とし穴|激流葬)$/;
/** p の場の伏せ札（魔法・罠ゾーンの裏側。装備されたモンスターは数えない）の数 */
const faceDownSets = (s           , p          ) => s.players[p].szone.filter(u => u !== null && !s.cards[u].faceUp && s.cards[u].equippedTo === null).length;
/**
 * 新しく伏せてよいか（先輩 12-23・12-24「CPU魔法罠伏せすぎじゃない？」）：
 * - CPUが発動しない札は伏せない
 * - 場の伏せ札の合計は、ふだん setCap 枚まで（相手の羽根帚・大嵐が墓地・除外に見えた後は setCapClear 枚）
 * - 速攻魔法と、相手の攻撃を止める罠は、相手に次のバトルで攻撃できるモンスターがいる時だけ、もう1枚まで
 * フィールド魔法はフィールドゾーンに置くので数えない
 */
function setAllowed(s           , me          , uid        , w         )          {
  const d = defOf(s, uid);
  if (d.kind === 'spell' && d.subtype === 'フィールド') return true;
  if ((d.kind === 'trap' && d.subtype === 'カウンター') || CPU_NEVER_USES.test(d.name)) return false;
  // 速攻魔法以外の魔法は、自分のメインフェイズにしか発動できないので、伏せても使い道が無い（今発動できない融合・サイバーダーク・インパクト！などが溜まっていた）。
  // 手札が7枚以上でエンドフェイズに捨てる時と、トゥーンのデッキの回し方（光の護封剣・マジック・ガードナーを伏せて耐える）だけは伏せてよい
  if (d.kind === 'spell' && d.subtype !== '速攻' && s.players[me].hand.length <= 6 && !(hasToonWorld(s, me) && TOON_SET.test(d.name))) return false;
  const n = faceDownSets(s, me), cap = massRemovalSeen(s, opp(me)) ? w.setCapClear : w.setCap;
  if (n < cap) return true;
  const key = (d.kind === 'spell' && d.subtype === '速攻') || KEY_DEFENSE.test(d.name);
  return key && n < cap + 1 && monstersOf(s, opp(me)).some(u => couldAttackNextBattle(s, u));
}

const handCardValue = (s           , uid        , w         ) => {
  const d = defOf(s, uid);
  return d.kind === 'monster' ? w.handMon + (d.atk ?? 0) * 0.02 : w.handSpell;
};

/**
 * 相手の次のバトルフェイズの見積もり（公開情報だけ）。
 * 相手の表側攻撃表示モンスターが、攻撃力の高い順に、倒せる自分のモンスターのうち一番強いものを攻撃し、
 * 自分のモンスターがいなくなったら残りはダイレクトアタックする。裏側のモンスターは、相手から見えないので守備力1500とみなす
 */
export function battleThreat(s           , p          , viewer          )                                     {
  // エンドフェイズに全て破壊されるモンスターは、次のバトルまで残らない
  const wipers = endWipers(s);
  const doomed = (u        ) => wipers.some(x => x !== u);
  const attackers = monstersOf(s, opp(p)).filter(u => couldAttackNextBattle(s, u) && !doomed(u)).map(u => currentStats(s, u).atk).sort((a, b) => b - a);
  const blockers = monstersOf(s, p).filter(u => !doomed(u)).map(u => {
    const c = s.cards[u];
    // 戦闘では破壊されないモンスターは倒せない（攻撃しない）
    if (c.faceUp && scriptOf(s, u).battleIndestructible) return { u, atkPos: false, v: Infinity };
    if (!c.faceUp) return { u, atkPos: false, v: viewer === p ? (defOf(s, u).def ?? 0) : 1500 };
    const st = currentStats(s, u);
    return c.position === 'atk' ? { u, atkPos: true, v: st.atk } : { u, atkPos: false, v: st.def };
  });
  let damage = 0;
  const lost           = [];
  for (const atk of attackers) {
    if (!blockers.length) { damage += atk; continue; }
    // 倒せる中で一番強いモンスターを狙う
    let pick = -1;
    blockers.forEach((b, i) => { if (atk > b.v && (pick < 0 || b.v > blockers[pick].v)) pick = i; });
    if (pick < 0) continue; // 倒せる相手がいないので攻撃しない
    const b = blockers[pick];
    if (b.atkPos) damage += atk - b.v;
    lost.push(b.u);
    blockers.splice(pick, 1);
  }
  return { damage, lost };
}

/** エンドフェイズに自分以外のモンスターを全て破壊するカード（ユベル－Das Abscheulich Ritter など）。表側で効果が無効になっていないもの */
function endWipers(s           )           {
  return [...monstersOf(s, 0), ...monstersOf(s, 1)].filter(u => isFaceUpMonster(s, u) && scriptOf(s, u).endWipe && !monsterNegated(s, u));
}

/** 相手の次のバトルで受ける損害の見積もり（LPの減少と、倒されるモンスターの価値） */
function exposure(s           , p          , viewer          , w         )         {
  const { damage, lost } = battleThreat(s, p, viewer);
  if (!damage && !lost.length) return 0;
  const lp = s.players[p].lp;
  if (damage >= lp) return w.lethal; // 盤面だけで負ける
  const lpLoss = 8000 * (Math.exp(-(lp - damage) / w.lpScale) - Math.exp(-lp / w.lpScale));
  const monLoss = lost.reduce((a, u) => a + cardValueOnField(s, u, viewer, w), 0);
  return w.threatW * (lpLoss + monLoss);
}

/** viewer から見た盤面の点数 */
export function evaluate(s           , viewer          , weights                   = {})         {
  const w = { ...DEFAULT_WEIGHTS, ...weights };
  return evalW(s, viewer, w);
}
function evalW(s           , viewer          , w         )         {
  if (s.winner !== null) return s.winner === viewer ? WIN : -WIN;
  let score = 0;
  // エンドフェイズに自分以外のモンスターを全て破壊するカード：それ以外のモンスターは、もうすぐ消えるので価値を割り引く
  const wipers = endWipers(s);
  for (const p of [0, 1]              ) {
    const sign = p === viewer ? 1 : -1;
    const pl = s.players[p];
    let v = 8000 * (1 - Math.exp(-pl.lp / w.lpScale));
    for (const u of monstersOf(s, p)) v += cardValueOnField(s, u, viewer, w) * (wipers.some(x => x !== u) ? w.doomed : 1);
    let sets = 0;
    const cap = p === viewer ? (massRemovalSeen(s, opp(p)) ? w.setCapClear : w.setCap) : Infinity;
    for (const u of spellTrapsOf(s, p)) {
      const c = s.cards[u];
      // 自分の伏せ札：cap 枚を超えた分は、まとめて壊される（羽根帚・大嵐）・使い切れない分として割り引く。人の上手な遊び方は2〜3枚まで
      const over = p === viewer && !c.faceUp && c.zone === 'szone' && c.equippedTo === null && ++sets > cap;
      v += cardValueOnField(s, u, viewer, w) * (over ? w.setOver : 1);
    }
    v += p === viewer ? pl.hand.reduce((a, u) => a + handCardValue(s, u, w), 0) : pl.hand.length * w.oppHand;
    for (const l of s.lingering) if (l.type === 'returnAtStandby' && l.player === p && l.uid != null && s.cards[l.uid]?.zone === 'banished') v += w.pendingHand * (p === viewer ? handCardValue(s, l.uid, w) : w.oppHand);
    for (const u of pl.gy) {
      const d = defOf(s, u);
      if (d.kind === 'monster' && d.frame === 'normal') v += w.gyNormal;
      if (d.kind === 'monster' && s.cards[u].proper) v += w.gyProper;
    }
    if (pl.deck.length < 4) v -= (4 - pl.deck.length) * 600;
    v -= exposure(s, p, viewer, w);
    v += toonBonus(s, p, viewer, w);
    score += sign * v;
  }
  return score;
}

/* ===================== 候補の列挙 ===================== */
function combos   (arr     , k        , cap        )        {
  const res        = [];
  const rec = (start        , cur     ) => {
    if (res.length >= cap) return;
    if (cur.length === k) { res.push([...cur]); return; }
    for (let i = start; i < arr.length; i++) { cur.push(arr[i]); rec(i + 1, cur); cur.pop(); }
  };
  rec(0, []);
  return res;
}

/** 選択に対する有効な答えの候補 */
export function answerCandidates(s           , r               , cap = 40)            {
  if (r.kind === 'yesno') return [true, false];
  if (r.kind === 'option') return r.options.map((_, i) => i);
  const out            = [];
  for (let k = r.min; k <= Math.min(r.max, r.options.length) && out.length < cap; k++) {
    for (const v of combos(r.options, k, cap * 4)) {
      if (!validateAnswer(s, r, v)) out.push(v);
      if (out.length >= cap) break;
    }
  }
  // 部分和の条件（儀式召喚など）で上の範囲に答えが無い場合は総当たり
  if (!out.length) {
    const n = Math.min(r.options.length, 16);
    for (let mask = 1; mask < 1 << n && out.length < cap; mask++) {
      const v = r.options.filter((_, i) => mask & (1 << i));
      if (!validateAnswer(s, r, v)) out.push(v);
    }
  }
  return out;
}

const isFreeDecision = (s           ) => !s.pending && s.window.kind === 'open' && s.chain.length === 0;

/* ===================== 先読み ===================== */
class Thinker {
  w         ;
  me          ;
  full         ;
  constructor(w         , me          , full = false) { this.w = w; this.me = me; this.full = full; }

  score(s           , viewer           = this.me)         { return evalW(s, viewer, this.w); }

  /** 状態を、次に誰かが自由に行動できる場面かターンが変わるところまで進める */
  rollout(s           , me          , depth        , turn        )            {
    for (let i = 0; i < 80; i++) {
      if (s.winner !== null || s.turn !== turn || isFreeDecision(s)) return s;
      try {
        if (s.pending) {
          const r = s.pending.request;
          s = applyAction(s, { type: 'answer', value: r.player === me && depth > 0 ? this.bestAnswer(s, me, depth - 1) : defaultAnswer(s, r) });
        } else {
          const w = s.window;
          s = applyAction(s, depth >= 0 && w.kind === 'priority' && w.player !== me ? this.opponentReply(s, w.player) : { type: 'pass' });
        }
      } catch {
        return s;
      }
    }
    return s;
  }

  /** 先読みの中の相手の応答：表側のフィールドのカードの効果を使うと良くなるなら使う */
  opponentReply(s           , p          )         {
    const pub = legalActions(s).filter(a => a.type === 'activate' && (this.full || (isOnField(s.cards[a.card]) && s.cards[a.card].faceUp)));
    if (!pub.length) return { type: 'pass' };
    const t = (a        ) => { try { return this.score(this.rollout(applyAction(s, a), p, -1, s.turn), p); } catch { return -Infinity; } };
    let best         = { type: 'pass' }, bestScore = t(best) + this.w.margin;
    for (const a of pub) { const sc = t(a); if (sc > bestScore) { bestScore = sc; best = a; } }
    return best;
  }

  /**
   * メインフェイズ1の候補を、その後のバトルフェイズまで見て評価する。
   * バトルでは相手は表側のカードの効果しか使わない（伏せカードは見えない）ので楽観的になる。そのため静的な点数と半々で混ぜる
   */
  withBattlePreview(s           , turn        )         {
    const stat = this.score(s);
    if (s.winner !== null || s.turn !== turn || !isFreeDecision(s) || s.phase !== 'main1' || s.turnPlayer !== this.me) return stat;
    let b           ;
    try { b = this.rollout(applyAction(s, { type: 'nextPhase', to: 'battle' }), this.me, 0, turn); } catch { return stat; }
    for (let i = 0; i < 6 && b.winner === null && b.turn === turn && isFreeDecision(b) && b.phase === 'battle'; i++) {
      const atks = legalActions(b).filter(a => a.type === 'attack');
      let best                   = null, bestScore = this.score(b);
      for (const a of atks) {
        let n           ;
        try { n = this.rollout(applyAction(b, a), this.me, 0, turn); } catch { continue; }
        const sc = this.score(n);
        if (sc > bestScore) { bestScore = sc; best = n; }
      }
      if (!best) break;
      b = best;
    }
    return this.w.previewMix * this.score(b) + (1 - this.w.previewMix) * stat;
  }

  /**
   * メインフェイズで、この後に続けて行う行動まで見る（「召喚師のスキルで手札に加えて、古のルールで特殊召喚」のような2手以上の流れ）。
   * 1手ずつ最も良くなる行動を選び、良くならなくなるか steps 手で止めて、その盤面の点数を返す
   */
  continuePlan(s           , turn        , steps        , depth        )         {
    let cur = s, curScore = this.score(s);
    for (let i = 0; i < steps; i++) {
      if (cur.winner !== null || cur.turn !== turn || !isFreeDecision(cur) || cur.turnPlayer !== this.me || (cur.phase !== 'main1' && cur.phase !== 'main2')) break;
      let best                   = null, bestScore = curScore + this.w.margin;
      for (const a of legalActions(cur)) {
        if (a.type === 'nextPhase' || a.type === 'endTurn') continue;
        let n           ;
        try { n = this.rollout(applyAction(cur, a), this.me, depth, turn); } catch { continue; }
        const sc = this.score(n);
        if (sc > bestScore) { bestScore = sc; best = n; }
      }
      if (!best) break;
      cur = best; curScore = bestScore;
    }
    return curScore;
  }

  bestAnswer(s           , me          , depth        )          {
    const cands = answerCandidates(s, s.pending .request);
    let best = cands[0], bestScore = -Infinity;
    for (const v of cands) {
      let next           ;
      try { next = applyAction(s, { type: 'answer', value: v }); } catch { continue; }
      const sc = this.score(this.rollout(next, me, depth, s.turn), me);
      if (sc > bestScore) { bestScore = sc; best = v; }
    }
    return best;
  }
}

function defaultAnswer(s           , r               )          {
  if (r.kind === 'yesno') return true;
  if (r.kind === 'option') return 0;
  return answerCandidates(s, r, 1)[0] ?? r.options.slice(0, r.min);
}

/* ===================== 判断 ===================== */
function phaseAdvance(s           , acts          )                {
  const has = (to        ) => acts.find(a => a.type === 'nextPhase' && a.to === to) ?? null;
  const p = s.turnPlayer;
  if (s.phase === 'main1') return (monstersOf(s, p).some(u => canAttack(s, u)) ? has('battle') : null) ?? has('end');
  if (s.phase === 'battle') return has('main2') ?? has('end');
  if (s.phase === 'main2') return has('end');
  return acts.find(a => a.type === 'endTurn') ?? null;
}

/** 候補と点数。base：何もしない（パス・フェイズを進める）場合の行動。点数は先読み後の盤面の点数 */
                                                                            
                                                                                  

/** 今の手番の候補を全て点数にする（選択待ちなら答えの候補） */
export function scoreCandidates(s           , opt             = {})            {
  const me = actorOf(s);
  const depth = opt.depth ?? 1;
  const T = new Thinker({ ...DEFAULT_WEIGHTS, ...opt.weights }, me, !!opt.fullOpponent);
  const margin = T.w.margin;
  if (s.pending) {
    const list           = [];
    for (const v of answerCandidates(s, s.pending.request)) {
      try { const after = T.rollout(applyAction(s, { type: 'answer', value: v }), me, depth, s.turn); list.push({ action: { type: 'answer', value: v }, score: T.score(after, me), after }); } catch { /* 選べない答え */ }
    }
    return { list, base: null, margin: 0 };
  }

  const acts = legalActions(s);
  if (!acts.length) throw new Error('行動がありません');
  const turn = s.turn;
  const one = (a        )         => {
    try { const after = T.rollout(applyAction(s, a), me, depth, turn); return { action: a, score: T.score(after), after }; } catch { return { action: a, score: -Infinity }; }
  };

  if (s.window.kind === 'priority') {
    const list = acts.filter(a => a.type !== 'pass').map(one);
    return { list, base: one({ type: 'pass' }), margin };
  }

  const advance = phaseAdvance(s, acts);
  const preview = T.w.previewMix > 0 && s.phase === 'main1' && s.turn > 1;
  const plan = (s.phase === 'main1' || s.phase === 'main2') ? (opt.planSteps ?? 3) : 0;
  const scoreMain = (a        )         => {
    if (a.type === 'nextPhase') return one(a);
    try {
      const n = T.rollout(applyAction(s, a), me, depth, turn);
      const score = preview ? T.withBattlePreview(n, turn) : plan > 0 ? T.continuePlan(n, turn, plan, depth) : T.score(n);
      return { action: a, score, after: n };
    } catch { return { action: a, score: -Infinity }; }
  };
  // フェイズを進める行動も、同じ物差し（バトルの結果込み）で比べる
  const base                = advance ? (preview && advance.type === 'nextPhase' && advance.to === 'battle' ? { action: advance, score: T.withBattlePreview(s, turn) } : one(advance)) : null;
  let plays = acts.filter(a => a.type !== 'nextPhase' && a.type !== 'endTurn');
  // 今発動できる魔法（速攻魔法以外）は、伏せずに発動する。伏せても自分のメインフェイズにしか発動できないので、伏せる意味が無い。
  // 点数が同じ（伏せてから発動＝発動）だと先に並ぶ「伏せる」を選び、通常魔法まで伏せていた（先輩 12-23「CPU魔法罠伏せすぎじゃない？」）
  const canAct = new Set(plays.filter(a => a.type === 'activate').map(a => (a                    ).card));
  plays = plays.filter(a => { if (a.type !== 'setSpellTrap' || !canAct.has(a.card)) return true; const d = defOf(s, a.card); return d.kind !== 'spell' || d.subtype === '速攻'; });
  // バトルフェイズに入る前は、罠・魔法のセットを後回しにする（バトルの結果を見てからメインフェイズ2でセットする）
  if (s.phase === 'main1' && advance?.type === 'nextPhase' && advance.to === 'battle') plays = plays.filter(a => a.type !== 'setSpellTrap');
  plays = plays.filter(a => a.type !== 'setSpellTrap' || setAllowed(s, me, a.card, T.w));
  plays = plays.slice(0, opt.maxCandidates ?? 60);
  return { list: plays.map(scoreMain), base: base ?? (acts[0] ? { action: acts[0], score: -Infinity } : null), margin };
}

/** 点数の一番高い行動（何もしない行動は margin だけ有利に扱う） */
/**
 * 自分の場の札だけが失われる発動か（12-24 先輩「相手の場にモンスターがいないのに、ブラック・ホールで自分のライコウだけを壊した。おかしいよね？」）。
 * 発動を処理し終えるまで進め、場から消えた札を数える。発動した札そのものは数えない。
 * 自分が1枚以上失い、相手が失う数が自分以下なら true（場を全部壊す札は「相手が失う物が多い時だけ」。サイクロンで自分の札を割る手も入る）
 */
export function selfLoss(s           , a        , me          )                                          {
  if (a.type !== 'activate') return null;
  const before = (p          ) => fieldCards(s, p).filter(u => u !== a.card).map(u => `${u}:${s.cards[u].serial}`);
  const mine0 = before(me), theirs0 = before(opp(me));
  if (!mine0.length) return null;
  let t           ;
  try { t = applyAction(s, a); } catch { return null; }
  for (let i = 0; i < 30 && t.winner === null && (t.pending || t.chain.length > 0 || t.window.kind !== 'open'); i++) {
    try { t = applyAction(t, cpuDecide(t, { depth: 0, planSteps: 0, noWipeGuard: true })); } catch { break; }
  }
  const alive = (p          ) => new Set(fieldCards(t, p).map(u => `${u}:${t.cards[u].serial}`));
  const am = alive(me), at = alive(opp(me));
  const gone = (list          , now             ) => list.filter(k => !now.has(k) && !(alive(opp(me)).has(k) || alive(me).has(k))).length;
  return { mine: gone(mine0, new Set([...am, ...at])), theirs: gone(theirs0, new Set([...am, ...at])) };
}
/** 場を全部壊す札の発動か（ブラック・ホール・激流葬・混沌帝龍など。「自分フィールドの」だけを壊す札は入れない） */
export function isWipe(s           , a        )          {
  if (a.type !== 'activate') return false;
  const e = (scriptOf(s, a.card).effects ?? []).find(x => x.id === (a                       ).effect) ?? (scriptOf(s, a.card).effects ?? [])[0];
  return !!e && /^フィールドの(他の)?(モンスター|カード)を全て破壊/.test((e.label ?? "").replace(/^[①-⑩]：/, "").replace(/^[^、]*、(?=フィールド)/, ""));
}
/** 12-24 CODEの決め：場を全部壊す札は、相手の場の札が自分より多く減る時だけ使う（相手の場にモンスターが0の時、墓地をそろえるためには使わない。
 * 墓地をそろえる手は、戦闘・リリース・コストなど、ほかの道を先にする。そのターンに勝ちきれる時は、levelThink の先の「とどめ」が先に選ぶ）。
 * 場を全部壊す札でない手（次の召喚の準備になる手など）は、ここでは外さない */
export const selfLossBad = (s           , a        , r                                         ) => !!r && isWipe(s, a) && r.theirs <= r.mine;

/**
 * 死者蘇生を「使える時にすぐ使う」のをやめる（先輩 12-31「勝ち筋や逆転時ではなく、使える時に使っているのをやめさせて」）。
 * 発動を処理し終えるまで進め、場に出たモンスターを見る。次のどれでもない時は「雑な蘇生」として、ほかに手がある時は選ばない（手札に持っておく）：
 *  ① このターンに勝てる（相手の場にモンスターがいなくて、攻撃できる攻撃力の合計が相手のLP以上）
 *  ② 相手の表側の一番強いモンスターより攻撃力が高い（倒せる・止められる）
 *  ③ 自分のLPが危ない（相手の場だけで次のバトルにLPの半分以上を受ける）時に、受けるダメージが減る
 *  ④ 相手の墓地のモンスターを奪う（攻撃力1500以上）　⑤ 攻撃力2400以上の強い札　⑥ 手札の上級モンスターのリリースがそろう
 * 蘇生できなかった時（無効にされた時など）は止めない
 */
export const REVIVE_CODES = new Set(['4842']);
export function reviveCheck(s           , a        , me          )                                                           {
  if (a.type !== 'activate' || !REVIVE_CODES.has(s.cards[a.card]?.code) || s.cards[a.card].zone !== 'hand' && s.cards[a.card].zone !== 'szone') return null;
  const o = opp(me);
  const mine0 = new Set(monstersOf(s, me));
  let t           ;
  try { t = applyAction(s, a); } catch { return null; }
  for (let i = 0; i < 30 && t.winner === null && (t.pending || t.chain.length > 0 || t.window.kind !== 'open'); i++) {
    try { t = applyAction(t, cpuDecide(t, { depth: 0, planSteps: 0, noWipeGuard: true })); } catch { break; }
  }
  if (t.winner === me) return { bad: false, uid: null, why: '勝ち' };
  const up = monstersOf(t, me).filter(u => !mine0.has(u));
  if (!up.length) return null;
  const u = up[0], atk = currentStats(t, u).atk;
  const canHit = s.phase === 'main1' && s.turn > 1;
  const oppMons = monstersOf(t, o);
  if (canHit && !oppMons.length) {
    const sum = monstersOf(t, me).filter(x => t.cards[x].faceUp && t.cards[x].position === 'atk' && canAttack(t, x)).reduce((v, x) => v + currentStats(t, x).atk, 0);
    if (sum >= t.players[o].lp) return { bad: false, uid: u, why: '勝ち筋' };
  }
  const shown = oppMons.filter(x => t.cards[x].faceUp).map(x => currentStats(t, x).atk);
  if (shown.length && atk > Math.max(...shown)) return { bad: false, uid: u, why: '一番強い札より上' };
  const lp = s.players[me].lp, d0 = battleThreat(s, me, me).damage;
  if (d0 * 2 >= lp && battleThreat(t, me, me).damage < d0) return { bad: false, uid: u, why: '壁' };
  if (s.cards[u].owner === o && atk >= 1500) return { bad: false, uid: u, why: '奪う' };
  if (atk >= 2400) return { bad: false, uid: u, why: '強い札' };
  if (!t.players[me].normalSummonUsed) {
    const n0 = mine0.size, n1 = monstersOf(t, me).length;
    const need = t.players[me].hand.map(h => defOf(t, h)).filter(d => d.kind === 'monster' && (d.level ?? 0) >= 5).map(d => ((d.level ?? 0) >= 7 ? 2 : 1));
    if (need.some(k => n0 < k && n1 >= k)) return { bad: false, uid: u, why: 'リリース' };
  }
  return { bad: true, uid: u, why: '雑' };
}

export function pickBest(set           )         {
  let best = set.base, bestScore = set.base ? set.base.score + set.margin : -Infinity;
  for (const c of set.list) if (c.score > bestScore) { bestScore = c.score; best = c; }
  if (!best) throw new Error('行動がありません');
  return best.action;
}

/** 今の手番で CPU が取る行動（選択待ちなら答え） */
export function cpuDecide(s           , opt             = {})         {
  const set = scoreCandidates(s, opt);
  if (s.pending) {
    let best = set.list[0], bs = -Infinity;
    for (const c of set.list) if (c.score > bs) { bs = c.score; best = c; }
    return best ? best.action : { type: 'answer', value: defaultAnswer(s, s.pending.request) };
  }
  // 12-24：場を全部壊す札で、相手の場が自分より減らない手は、ほかに手がある時は選ばない（先輩「このブラックホールはなに？」・144番）
  if (!opt.noWipeGuard) { const me = actorOf(s); const bad = set.list.filter(c => isWipe(s, c.action) && selfLossBad(s, c.action, selfLoss(s, c.action, me))); if (bad.length && (set.base || set.list.length > bad.length)) return pickBest({ ...set, list: set.list.filter(c => !bad.includes(c)), base: set.base && bad.includes(set.base) ? undefined : set.base }); }
  // 12-31：雑な死者蘇生（勝ち筋・逆転・壁などにならない蘇生）は、ほかに手がある時は選ばない
  if (!opt.noWipeGuard && !opt.noReviveGuard) { const me = actorOf(s); const bad = set.list.filter(c => reviveCheck(s, c.action, me)?.bad); if (bad.length && (set.base || set.list.length > bad.length)) return pickBest({ ...set, list: set.list.filter(c => !bad.includes(c)) }); }
  return pickBest(set);
}

/** 自由に行動できる場面での各候補の点数（調査用） */
export function explainScores(s           , opt             = {})                     {
  const me = actorOf(s);
  const T = new Thinker({ ...DEFAULT_WEIGHTS, ...opt.weights }, me);
  return legalActions(s).map(a => {
    try { return [a, T.score(T.rollout(applyAction(s, a), me, opt.depth ?? 1, s.turn))]                    ; } catch { return [a, -Infinity]                    ; }
  });
}

export function cpuIsActor(s           , cpu          )          {
  return s.winner === null && actorOf(s) === cpu;
}
