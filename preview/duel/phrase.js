// 日本語の文を、言葉の途中で折り返さないようにする（先輩 12-14）。
// 文は1文字も変えない：区切りの良い所に <wbr> を入れ、その中では折り返さない（<ja-ph> の word-break: keep-all）。
// iPhone の Safari でも同じに見えるように、ブラウザの「文節で折り返す」機能には頼らない。
const SEG = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('ja', { granularity: 'word' }) : null;

/* 行の頭に置かない字（前の言葉に付ける） */
const HEAD_NG = /^[、。，．,.！？!?…‥」』）)】〕｝〉》ー～〜・：；:;%％－−ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮ々ゝゞ／/×＋+]/;
/* 行の終わりに置かない字（次の言葉を付ける） */
const TAIL_NG = /[「『（(【〔｛〈《／/×＋+★☆－−]$/;
const KANA = /^[ぁ-んー]+$/;
/* 前の言葉に付ける、ひらがなの助詞・語尾 */
const TAILS = /^(から|まで|より|など|ます|まし|ません|ました|です|でし|でした|だっ|だった|だろ|でしょ|する|した|して|しな|しない|でき|できる|できない|される|された|させる|させ|いる|いた|ある|あり|ない|なら|なり|なる|なっ|ので|のに|けど|れる|られ|られる|ため|こと|もの|とき|ところ|ながら|たら|れば|てい|ている|ていた|だけ|しか|ほど|くらい|ずつ|ため|ください|しまう|しまっ|おく|みる|よう|そう)$/;
/* 2文字でも、次の言葉の始まりになる語（前に付けない） */
const STARTERS = /^(この|その|あの|どの|もう|また|まず|そう|こう|ここ|そこ|どこ|これ|それ|あれ|まだ|もっ|ぜひ|さあ|よし|ほら|ねえ|うん|いえ|いい)$/;
const KANJI_END = /[一-龠々]$/, KANJI = /^[一-龠々]+$/, KATA_END = /[ァ-ヶー]$/, KATA = /^[ァ-ヶー]+$/, NUM_END = /[0-9０-９]$/, NUM_HEAD = /^[0-9０-９]/;

/** 折り返してよい単位に分ける（つなげると元の文と同じ） */
export function phrases(text) {
  if (!SEG) return [text];
  const out = [];
  for (const { segment: s } of SEG.segment(text)) {
    const prev = out[out.length - 1];
    if (prev === undefined) { out.push(s); continue; }
    const space = /^\s+$/.test(s), closed = /[\s、。！？!?：]$/.test(prev);
    const glue = space || HEAD_NG.test(s) || TAIL_NG.test(prev)
      || (!closed && KANA.test(s) && !STARTERS.test(s) && (s.length <= 2 || TAILS.test(s)))
      || (KANJI_END.test(prev) && KANJI.test(s) && (s.length === 1 || prev.match(/[一-龠々]*$/)[0].length <= 2))
      || ((KATA_END.test(prev) || /・$/.test(prev) && /[ァ-ヶー]・$/.test(prev)) && KATA.test(s))
      || (KANJI_END.test(prev) && NUM_HEAD.test(s))
      || (NUM_END.test(prev) && (NUM_HEAD.test(s) || KANJI.test(s) || KATA.test(s)));
    if (glue) out[out.length - 1] += s;
    else out.push(s);
  }
  // 最後の行に1〜2文字だけ残らないようにする
  if (out.length > 1 && out[out.length - 1].trim().length <= 2) { const last = out.pop(); out[out.length - 1] += last; }
  return out;
}

/* 折り返しを触らない所：カードの絵の中の文字・絵・入力欄 */
const SKIP = '.card, .back, ja-ph, svg, style, script, select, option, textarea, input';
const JA = /[ぁ-んァ-ヶ一-龠]/;

/** 文字1つ分を、区切りの付いた形に置きかえる */
function wrapNode(n) {
  const t = n.nodeValue, p = n.parentElement;
  if (!t || t.length < 6 || !JA.test(t) || (p && p.closest(SKIP))) return;
  const parts = phrases(t); if (parts.length < 2) return;
  const doc = n.ownerDocument, w = doc.createElement('ja-ph');
  parts.forEach((s, i) => { if (i) w.appendChild(doc.createElement('wbr')); w.appendChild(doc.createTextNode(s)); });
  n.replaceWith(w);
}

/** root の中の文章に、区切りを付け続ける（後から出た文・書き換わった文も） */
export function watchPhrases(root) {
  if (!SEG || typeof MutationObserver === 'undefined') return;
  const doc = root.ownerDocument || root;
  const walk = el => {
    const w = doc.createTreeWalker(el, NodeFilter.SHOW_TEXT), list = [];
    let n; while ((n = w.nextNode())) list.push(n);
    list.forEach(wrapNode);
  };
  walk(root);
  new MutationObserver(ms => {
    for (const m of ms) {
      if (m.type === 'characterData') { // 区切り済みの文字が直接書き換えられた時は、付け直す
        const box = m.target.parentElement?.closest('ja-ph');
        if (box) box.replaceWith(doc.createTextNode(box.textContent)); else if (m.target.isConnected) wrapNode(m.target);
      } else m.addedNodes.forEach(n => { if (!n.isConnected) return; if (n.nodeType === 3) wrapNode(n); else if (n.nodeType === 1 && !n.closest(SKIP)) walk(n); });
    }
  }).observe(root, { subtree: true, childList: true, characterData: true });
}
