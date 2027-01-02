// 演出の差しこみ口の表（カード名 → 演出ファイル）。完成した演出は「演出ファイル（lab-○○.js・lab-stage.js の部品の形）＋ここに1行」を足すだけで卓に出る。
// 作り直し（node scripts/build.mjs）の対象外。preview/duel に置く（同じ場所の fx-plugin.js が読む）。手順：docs/fx-plugin.md
//   part：演出ファイル（このファイルからの相対）　v：演出ファイルを直した時に変える文字（ブラウザの覚えを新しくする）
//   slow：初回の描く準備が長くかかる演出だけに書く（ミリ秒。ふつうは 2000 を超えると3Dを全部やめる）
//   cast:true：発動の演出（__cast の部品）も出す。part の無い行は、発動の演出だけ
//   hold：卓に残る演出（部品は prepare と hold を持つ）
//   off:true：そのカードだけ今の演出（sig.js）に戻す　　表の中の __off:true：全部を今の演出に戻す（緊急用）
// 表に無いカード・読み込みの失敗・時間切れ・重い端末は、自動で今の演出に戻る。
export default {
  // 墓地へ行く共通の演出（対戦の差しこみ口の grave()。12-14 演出）。spent:true＝3D演出の「発動した札が墓地へ行く所」を共通の「使用後」に入れ替える。
  // 差しこみ口（fx-plugin.js）が grave() を持つ版になって初めて効く（古い版はこの行を読まない）
  __grave: { part: 'lab-grave45.js', v: '20270106000000', spent: true },
  // 普通の召喚の演出（差しこみ口の summon()。通常・アドバンス・裏向きセット・反転召喚。12-14 演出）
  __summon: { part: 'lab-summon45.js', v: '20261218110000' },
  // 効果発動の光（全部の札に共通。チェーンの窓が出ている間ずっと光り、処理が始まる時に消える。魔法＝緑・罠＝赤紫・モンスター効果＝橙。12-16 演出）
  __glow: { part: 'lab-activate-glow.js', v: '20270180000000' },
  // つながりの光（装備魔法・モンスター効果の装備・ユニオン・モンスターを対象にとって場に残る罠。付けた札とモンスターを結ぶ。12-16 演出）
  __link: { part: 'lab-link-glow.js', v: '20270144000000' },
  // チェーンの演出（チェーンが2つ以上になった時、乗った札ごとに回る鎖と立体のチェーン番号。12-16 演出）
  __chain: { part: 'lab-chain45.js', v: '20270142000000' },
  // 発動の演出 → 置いた所で光と霧が流れ続ける（相手が考え中）の部品。cast:true の札の発動で出る（12-13）
  __cast: { part: 'lab-castwait.js', v: '20270309000000' },
  // 伏せた罠の発動（魔法の発動の色ちがい）。下の行に無い罠でも出る。切る時は off:true
  __trap: {},
  '暗黒界の取引': { part: 'lab-bt-dealingmid.js', v: '20270311000000', slow: 6000, cast: true },
  'サイクロン': { part: 'lab-bt-cyclonemid.js', v: '20270311000000', slow: 6000, cast: true },
  'ハーピィの羽根帚': { part: 'lab-bt-harpiemid.js', v: '20270311000000', cast: true },
  '神の宣告': { part: 'lab-bt-decreemid.js', v: '20270311000000' },
  '聖なるバリア －ミラーフォース－': { part: 'lab-bt-mirrormid.js', v: '20270311000000' },
  '奈落の落とし穴': { part: 'lab-bt-pitmid.js', v: '20270311000000' },
  'ディメンション・マジック': { part: 'lab-bt-dimensionmid.js', v: '20270311000000', cast: true },
  '死者蘇生': { part: 'lab-bt-rebornmid.js', v: '20270311000000', cast: true },
  'リビングデッドの呼び声': { stays: true, part: 'lab-bt-livingmid.js', v: '20270311000000' },
  '早すぎた埋葬': { stays: true, part: 'lab-bt-prematuremid.js', v: '20270311000000', cast: true },
  'テラ・フォーミング': { part: 'lab-bt-terramid.js', v: '20270311000000', slow: 6000, cast: true },
  'おろかな埋葬': { part: 'lab-bt-foolishmid.js', v: '20270311000000', slow: 6000, cast: true },
  '光の護封剣': { part: 'lab-bt-swordmid.js', v: '20270311000000', hold: true, slow: 8000, cast: true },
  'ブラック・ホール': { part: 'lab-bt-holemid.js', v: '20270311000000', cast: true },
  '激流葬': { part: 'lab-bt-torrentmid.js', v: '20270311000000', slow: 6000 },
  // フィールド魔法：死皇帝の陵墓（先輩が完成にした 37fda312 を対戦につないだ版。stays＝札は場に残る。景色は部品が自分で保ち、場を離れたかも自分で見張る）。電子盤の部品 lab-fxmat-mat.js の setFloor・setField が要る
  '死皇帝の陵墓': { part: 'lab-field-tomb.js', v: '20270405010000', stays: true, cast: true },
  // フィールド魔法：王家の眠る谷－ネクロバレー（先輩OK 01-02。陵墓と同じつなぎ方：stays・cast・発動で流れ・場から離れたらガラスの割れ）
  '王家の眠る谷－ネクロバレー': { part: 'lab-field-necro-part.js', v: '20270502000000', stays: true, cast: true },
};
