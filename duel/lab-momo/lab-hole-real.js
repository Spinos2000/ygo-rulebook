// ブラック・ホール：卓の本当の結果を読む・時刻・効果音・墓地の枚数（3D と 2D で同じ物を使う）
import { holeSound, unlockHole } from './lab-sfxhole.js?v=20261206033928';
// 画面（卓の中も）を一度でも押したら、以後は音が出せる
addEventListener('pointerdown', unlockHole, true);
export const CODE = '4342', LEAD = 1550; // LEAD＝発動モーション（lab-activate と同じ）
const FIRST = 3100, STEP = 420, SUCK = 1700;
const H = n => { const v = Math.sin(n * 91.73 + 7.1) * 43758.5453; return v - Math.floor(v); };

/** 使った側・発動した札・盤の札すべて（destroy＝モンスターゾーンにいて、結果では場を離れた札） */
export function reading(host) {
  const S = host.__duel.state, root = host.document.getElementById('duel-host').shadowRoot;
  const used = Object.entries(S.cards).filter(([, c]) => c.code === CODE);
  // 伏せてあるだけの同じ札は数えない（表になって解決している札。墓地なら新しい方）
  const open = used.filter(([, c]) => c.faceUp !== false);
  const [uid, card] = open.find(([, c]) => c.zone === 'szone') || open.filter(([, c]) => c.zone === 'gy').sort((a, b) => (b[1].serial || 0) - (a[1].serial || 0))[0] || [null, null];
  const caster = card?.controller ?? 0, targets = [];
  for (const el of root.querySelectorAll('#board [data-zone] [data-uid]')) {
    const id = el.dataset.uid, [p, kind] = el.closest('[data-zone]').dataset.zone.split(':'), c = S.cards[Number(id)];
    if (!c || kind === 'fz' || String(id) === String(uid)) continue;
    const owner = c.owner ?? Number(p);
    targets.push({ uid: id, el, card: c, to: owner, back: el.classList.contains('back'), destroy: (kind === 'mz' || kind === 'emz') && !/^e?mzone$/.test(c.zone) });
  }
  const own = uid == null ? null : root.querySelector(`#board [data-uid="${uid}"]`);
  const slot = own || [...root.querySelectorAll(`#board [data-zone^="${caster}:st"]`)].find(e => !e.querySelector('[data-uid]'));
  return { S, root, caster, targets, uid, card, own, slot, gy: root.querySelector(`[data-pile="${caster}:gy"]`), hand: root.getElementById('hand' + caster) };
}

/** 演出の時刻（ミリ秒。発動モーションの後を0とする）。lab-hole45 と同じ式 */
export function timing(doomed) {
  const lastIn = FIRST + Math.max(0, doomed - 1) * STEP + SUCK, FALL = Math.max(5600, lastIn + 350);
  return { lastIn, FALL, BACK: FALL + 1700, END: FALL + 2800 };
}
export const goneAt = i => FIRST + i * STEP + SUCK;
/** 2D用の効果音の時刻（3D は部品の cues を使う）。xs＝残る札の左右の位置（-1〜1） */
export function cuesFor(doomed, xs) {
  const { lastIn, FALL, BACK, END } = timing(doomed);
  return {
    end: END / 1000, fall: FALL / 1000, lastIn: lastIn / 1000,
    gone: Array.from({ length: doomed }, (_, i) => goneAt(i) / 1000),
    falls: xs.map((x, i) => ({ at: (FALL + H(i * 13 + 2) * 520 + 430 + H(i * 13 + 3) * 200) / 1000, x })),
    home: xs.map((x, i) => ({ at: (BACK + H(i * 13 + 1) * 250 + 480) / 1000, x })),
  };
}

/** 効果音。時刻が同じなら作り直さない */
const made = new Map();
export function soundFor(cues) {
  const key = JSON.stringify([cues.end, cues.gone, cues.falls, cues.home]);
  if (!made.has(key)) made.set(key, holeSound(cues, LEAD / 1000));
  return made.get(key);
}

/** 墓地の枚数：光が届くまでは届く前の数を出す。set(演出の時刻)／restore()。卓が描き直した値は書きかえない */
export function graveCounts(real, arrive, end) {
  const { S, root, caster } = real;
  const piles = [0, 1].map(p => ({ p, final: S.players?.[p]?.gy?.length, wrote: null }));
  const cell = p => root.querySelector(`[data-pile="${p}:gy"] .cnt`);
  const write = (g, n, value) => { if (n.textContent !== value) n.textContent = value; g.wrote = value; };
  return {
    set(t) {
      for (const g of piles) {
        const n = cell(g.p); if (!n || g.final == null) continue;
        const waiting = arrive.filter(a => a.to === g.p && a.at > t).length + (g.p === caster && real.card?.zone === 'gy' && t < end - 150 ? 1 : 0);
        write(g, n, String(Math.max(0, g.final - waiting)));
      }
    },
    restore() { for (const g of piles) { const n = cell(g.p); if (n && g.wrote != null && n.textContent === g.wrote) n.textContent = String(g.final); g.wrote = null; } },
  };
}
