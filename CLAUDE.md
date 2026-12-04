# ygo-rulebook 作業メモ

- 本番は `index.html`、試作は `preview/index.html`（https://spinos2000.github.io/ygo-rulebook/preview/）。
- 変更はまず `preview/index.html` で作り、ユーザーがOKしたら `index.html` にコピーして本番へ。
- 本番に出すときは、`AUTO_LOG` 配列（更新履歴のスクリプト内）に1件追加する。id は `auto-日付-内容`、createdAt は公開時刻（ms）。これで更新履歴とお知らせに自動で載る。
- デザイン（12-04〜 v6）：試作版は「MASTER RULE CLASSIC」の新デザイン。決まりは `D:/20261117/docs/DESIGN.md`（白地・紺・オレンジ、細い線、Zen Kaku Gothic New＋Oswald、絵文字でなく線の記号）。見た目の上書きは `preview/design/site.css`・`site.js`。本番はまだ前のデザイン（v5）。
- Firestore のルールは `firestore.rules`。変更したらユーザーにFirebaseコンソールで「公開」してもらう。
- 本番（index.html）の土台は CSS の「デザイン v5」（外側の箱だけ濃い線＋ずらした影、角丸 16/12/10）。試作版の新しい部品は DESIGN.md に合わせる。
