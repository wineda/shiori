# 操作シナリオの「意図した差」

`node tools/ops.js`（新しい UI・`drivers/new.js`）の結果を、改修前の版から取った golden（`tools/golden/`）と比べたときに、
**わざと変えたので出る差**の台帳。`tools/compat.js --expected=tools/ops-expected-diff.md --section=<見出し>` が読む
（`tools/verify.js` が自動で渡す）。ここに無い差が出たら失敗、ここにあるのに出なくなった差があっても失敗。

書式：見出し（`## <golden のファイル名>`）の下のコードブロックに、compat.js の出力と同じ行を 1 行 1 件で書く。

## ops-dump.json

- 伝言の書き換え規則（設計ブリーフ §4.2）：振り返りを出すときに伝言（`journal:letters`）へ手を付けるのは、
  伝言欄の中身（文面・こころみの印）が、そのあて先に結ばれている文と違うときだけにした。
  改修前は、伝言欄に触れなくても、欄に出ている「結ばれている文」を `from`＝きょう・`ts`＝いま で作り直していた
  （`readAt`・`reply`・`relayTo` があれば落ちる）。
  手順 32「AI下書きを反映して出す」は伝言欄に触れていない（欄には手順 30 で結んだ 20 日後あての文が出ているだけ）。
  改修前はここで 20 日後あての文の `ts` が手順 32 の時刻に書き換わり、この版は手順 30 で結んだときの `ts` のまま残る。
  それ以外（文面・あて先・`from`・こころみの印・ほかの文）は同じ。

```
~ .journal:letters.7.ts: 1797079380000 -> 1797079260000
```

## ops-trace.json

- `fumi:lastBackupAt`：バックアップを保存した時刻を端末の中（localStorage）に控えるようにした。
  「まっさらに」の確認ダイアログで「最後にバックアップを保存した日」を見せるため。記録データ（`journal:*`）ではなく、同期・バックアップにも流れない。

- 伝言の書き換え規則（上の ops-dump.json と同じ理由）による、手順ごとの差分の違い。原因は 2 件。
  1. 手順 25「本文だけ書いて出す（伝言欄には触らない）」：改修前は、あした（12/13）あての文（種データ：`from` 12/06・こころみ）を
     取り除いて `from` 12/12・`ts`＝いま で末尾に作り直していた（配列の並びが変わるので、差分が 3〜6 番の全項目に出ていた）。
     この版は伝言に触れない（差分は振り返りの本文だけ＝`.steps.25.changes.1`〜`.22` が出なくなる）。
     手順 26「伝言を空にして出す（あした宛の文の取り消し）」で、どちらの版もその文を取り除く。改修前は末尾（6 番）から、
     この版は元の位置（3 番）から取り除くので、差分の出かたが違う（`.steps.26.changes.1`〜`.20`）。
     手順 26 のあとの `journal:letters` は両方の版で同じになる（以降の手順に差は無い）。
  2. 手順 32「AI下書きを反映して出す」：伝言欄に触れていないので、20 日後あての文の `ts` を書き換えない
     （`.steps.32.changes.2` が出なくなる）。

```
- .steps.25.changes.1 (was "~ .journal:letters.3.from: \"2026-12-06\" -> \"2026-12-09\"")
- .steps.25.changes.2 (was "- .journal:letters.3.kokoromi (was true)")
- .steps.25.changes.3 (was "~ .journal:letters.3.text: \"週に一度、だれかに「ありがとう」を言葉にして伝えてみる。\" -> \"この頃のわたしは、夕焼けに立ち止まれていました。そっちはどう？\"")
- .steps.25.changes.4 (was "~ .journal:letters.3.to: \"2026-12-13\" -> \"2026-12-22\"")
- .steps.25.changes.5 (was "~ .journal:letters.3.ts: 1796558460000 -> 1796821200000")
- .steps.25.changes.6 (was "~ .journal:letters.4.from: \"2026-12-09\" -> \"2026-12-07\"")
- .steps.25.changes.7 (was "~ .journal:letters.4.text: \"この頃のわたしは、夕焼けに立ち止まれていました。そっちはどう？\" -> \"朝、5分だけ机の上を片づけてみる。気分は変わるかな?\"")
- .steps.25.changes.8 (was "~ .journal:letters.4.to: \"2026-12-22\" -> \"2026-12-10\"")
- .steps.25.changes.9 (was "~ .journal:letters.4.ts: 1796821200000 -> 1796650500000")
- .steps.25.changes.10 (was "+ .journal:letters.4.kokoromi = true")
- .steps.25.changes.11 (was "+ .journal:letters.4.readAt = 1797078720000")
- .steps.25.changes.12 (was "+ .journal:letters.4.relayTo = \"2026-12-19\"")
- .steps.25.changes.13 (was "+ .journal:letters.4.reply = {\"day\":\"2026-12-12\",\"text\":\"ops：片づけたら落ち着いた\",\"ts\":1797078780000}")
- .steps.25.changes.14 (was "~ .journal:letters.5.from: \"2026-12-07\" -> \"2026-12-12\"")
- .steps.25.changes.15 (was "- .journal:letters.5.readAt (was 1797078720000)")
- .steps.25.changes.16 (was "- .journal:letters.5.relayTo (was \"2026-12-19\")")
- .steps.25.changes.17 (was "- .journal:letters.5.reply (was {\"day\":\"2026-12-12\",\"text\":\"ops：片づけたら落ち着いた\",\"ts\":1797078780000})")
- .steps.25.changes.18 (was "~ .journal:letters.5.to: \"2026-12-10\" -> \"2026-12-19\"")
- .steps.25.changes.19 (was "~ .journal:letters.5.ts: 1796650500000 -> 1797078840000")
- .steps.25.changes.20 (was "~ .journal:letters.6.text: \"朝、5分だけ机の上を片づけてみる。気分は変わるかな?\" -> \"週に一度、だれかに「ありがとう」を言葉にして伝えてみる。\"")
- .steps.25.changes.21 (was "~ .journal:letters.6.to: \"2026-12-19\" -> \"2026-12-13\"")
- .steps.25.changes.22 (was "~ .journal:letters.6.ts: 1797078840000 -> 1797078960000")
~ .steps.26.changes.1: "- .journal:letters.6 (was {\"from\":\"2026-12-12\",\"kokoromi\":true,\"text\":\"週に一度、だれかに「ありがとう」を言葉 -> "~ .journal:letters.3.from: \"2026-12-06\" -> \"2026-12-09\""
+ .steps.26.changes.2 = "- .journal:letters.3.kokoromi (was true)"
+ .steps.26.changes.3 = "~ .journal:letters.3.text: \"週に一度、だれかに「ありがとう」を言葉にして伝えてみる。\" -> \"この頃のわたしは、夕焼けに立ち止まれていました。そっちはどう？\""
+ .steps.26.changes.4 = "~ .journal:letters.3.to: \"2026-12-13\" -> \"2026-12-22\""
+ .steps.26.changes.5 = "~ .journal:letters.3.ts: 1796558460000 -> 1796821200000"
+ .steps.26.changes.6 = "~ .journal:letters.4.from: \"2026-12-09\" -> \"2026-12-07\""
+ .steps.26.changes.7 = "~ .journal:letters.4.text: \"この頃のわたしは、夕焼けに立ち止まれていました。そっちはどう？\" -> \"朝、5分だけ机の上を片づけてみる。気分は変わるかな?\""
+ .steps.26.changes.8 = "~ .journal:letters.4.to: \"2026-12-22\" -> \"2026-12-10\""
+ .steps.26.changes.9 = "~ .journal:letters.4.ts: 1796821200000 -> 1796650500000"
+ .steps.26.changes.10 = "+ .journal:letters.4.kokoromi = true"
+ .steps.26.changes.11 = "+ .journal:letters.4.readAt = 1797078720000"
+ .steps.26.changes.12 = "+ .journal:letters.4.relayTo = \"2026-12-19\""
+ .steps.26.changes.13 = "+ .journal:letters.4.reply = {\"day\":\"2026-12-12\",\"text\":\"ops：片づけたら落ち着いた\",\"ts\":1797078780000}"
+ .steps.26.changes.14 = "~ .journal:letters.5.from: \"2026-12-07\" -> \"2026-12-12\""
+ .steps.26.changes.15 = "- .journal:letters.5.readAt (was 1797078720000)"
+ .steps.26.changes.16 = "- .journal:letters.5.relayTo (was \"2026-12-19\")"
+ .steps.26.changes.17 = "- .journal:letters.5.reply (was {\"day\":\"2026-12-12\",\"text\":\"ops：片づけたら落ち着いた\",\"ts\":1797078780000})"
+ .steps.26.changes.18 = "~ .journal:letters.5.to: \"2026-12-10\" -> \"2026-12-19\""
+ .steps.26.changes.19 = "~ .journal:letters.5.ts: 1796650500000 -> 1797078840000"
+ .steps.26.changes.20 = "- .journal:letters.6 (was {\"from\":\"2026-12-12\",\"kokoromi\":true,\"text\":\"朝、5分だけ机の上を片づけてみる。気分は変わるかな?\",\"to\":\"2
- .steps.32.changes.2 (was "~ .journal:letters.7.ts: 1797079260000 -> 1797079380000")
+ .localStorage.fumi:lastBackupAt = "1797081540000"
```

## ops-toasts.json

- 呟きを消したとき：改修前は何も出なかった。消す操作をすべて「すぐ消す＋もとに戻す」にしたので、お知らせ「呟きを消しました」（＋「もとに戻す」）が出る（2 手順）。
- 角度を消したとき：ことばを「削除」から「消す」に揃えた（ボタンも「消す」）。「角度を削除しました」→「角度を消しました」（3 手順）。
- 読み解きをのこしたとき：改修前は何も出なかった（保存されたか分からない、というレビュー UX-12）。あたらしくのこしたときは
  「読み解きをのこしました」（4 手順）、既にある読み解きを送り直して入れ替えたときは「読み解きを入れ替えました」（＋「もとに戻す」。
  前の読み解きが黙って消えないように。2 手順）。保存されるキーと値は変わらない（ops-dump.json は一致）。
- 文箱の便りをなおしたとき：あたらしく仕舞ったときと同じ「文箱に仕舞いました」だったのを、「便りをなおしました」に分けた（2 手順）。
- AI の下書きを、本文のある欄に反映したとき：改修前は黙って置き換えていた（レビュー UX-11）。置き換えたことを知らせ、
  「もとに戻す」で置き換え前の本文に戻せるようにした（「本文を下書きに置き換えました」）。本文が空の欄へ入れたときは何も出さない。
  手順 32 は、手順 30 で本文を空にして伝言だけ出したあと。出したあとは欄を「その日の記録」に合わせ直すので、
  欄には保存済みの振り返りが戻っており、下書きはそれを置き換える（続く「あしたへ文を出しました」は同じ）。

```
+ .11.toasts.0 = "呟きを消しました"
+ .16.toasts.0 = "呟きを消しました"
+ .35.toasts.0 = "読み解きを入れ替えました"
+ .37.toasts.0 = "読み解きをのこしました"
+ .39.toasts.0 = "読み解きを入れ替えました"
+ .40.toasts.0 = "読み解きをのこしました"
+ .41.toasts.0 = "読み解きをのこしました"
+ .42.toasts.0 = "読み解きをのこしました"
~ .32.toasts.0: "あしたへ文を出しました" -> "本文を下書きに置き換えました"
+ .32.toasts.1 = "あしたへ文を出しました"
~ .45.toasts.0: "文箱に仕舞いました" -> "便りをなおしました"
~ .46.toasts.0: "文箱に仕舞いました" -> "便りをなおしました"
~ .60.toasts.0: "角度を削除しました" -> "角度を消しました"
~ .61.toasts.0: "角度を削除しました" -> "角度を消しました"
~ .64.toasts.0: "角度を削除しました" -> "角度を消しました"
```

- 設定の自動保存（設計ブリーフ §4.6）：リマインドの時刻・AI へのお願い（プロンプト）・読み解きの角度は、欄を離れたときに保存される。
  改修前は保存のたびにお知らせ（「リマインドを 22:15 に設定」「プロンプトを保存しました」「角度を保存しました」）を出していた。
  自動保存を逐一お知らせで報告しない決まりにしたので出さない（代わりに、ひらいている欄の下に「保存しました」と短く出る）。
  保存の契機（欄の change）と保存される値は変わらない（ops-dump.json・ops-trace.json は一致、ops-sync の回数も同じ）。

```
- .55.toasts.0 (was "リマインドを 22:15 に設定")
- .56.toasts.0 (was "プロンプトを保存しました")
- .57.toasts.0 (was "プロンプトを保存しました")
- .59.toasts.0 (was "角度を保存しました")
- .59.toasts.1 (was "角度を保存しました")
- .63.toasts.0 (was "プロンプトを保存しました")
- .66.toasts.0 (was "角度を保存しました")
```

## ops-ai.json

差なし（AI へ渡す文面は改修前の版と完全に一致）。

```
```

## sync-trace.json

- `fumi:syncQuiet`：自分でログアウトした端末では、ヘッダーの雲（同期の異常の知らせ）を出さないための、端末の中だけの控え（localStorage）。
  ヘッダーの雲を「同期中と、同期していたはずなのに同期できていないときだけ出す」ようにしたのに伴う。ログインし直すと消える。記録データではない。

```
+ .steps.15.localStorage.fumi:syncQuiet = "1"
+ .steps.16.localStorage.fumi:syncQuiet = "1"
```

- 届いた文（結ばれたままのカード）：改修前は、ひらく前から差出人の一行と本文が見えない要素として画面の中に入っていた。
  作り直した届いた文（js/ui/letter.js）は、ひらくまで本文を画面に出さない（結びの上の一行 cap だけ）。ひらいたあとの from / text は改修前と同じ
  （ops・sync-check の「ひらく」以降の手順で一致）。保存される値（journal:letters）に差は無い。

```
~ .steps.9.result.arrived.from: "12月10日のわたしから（2日前）" -> null
~ .steps.9.result.arrived.text: "受信した、きょう届く文" -> null
```

- 設定の同期欄：改修前は、畳んだ見出しの添え書き（`#accSyncSub`。ログイン中だけ「同期中」）があった。設定の巨大なアコーディオンをやめたので、
  この添え書きは無い（同期欄はいつも見えていて、状態は `#syncStatus` の印「ログイン中／未ログイン」と `#syncDetail` が示す。こちらは改修前と同じ値）。
  表示だけの差で、保存される値・Firebase の呼び出しに差は無い。

```
~ .steps.0.ui.sub: "" -> null
~ .steps.1.ui.sub: "" -> null
~ .steps.2.ui.sub: "同期中" -> null
~ .steps.3.ui.sub: "同期中" -> null
~ .steps.4.ui.sub: "同期中" -> null
~ .steps.5.ui.sub: "同期中" -> null
~ .steps.6.ui.sub: "同期中" -> null
~ .steps.7.ui.sub: "同期中" -> null
~ .steps.8.ui.sub: "同期中" -> null
~ .steps.9.ui.sub: "同期中" -> null
~ .steps.10.ui.sub: "同期中" -> null
~ .steps.11.ui.sub: "同期中" -> null
~ .steps.12.ui.sub: "同期中" -> null
~ .steps.13.ui.sub: "同期中" -> null
~ .steps.14.ui.sub: "同期中" -> null
~ .steps.15.ui.sub: "" -> null
~ .steps.16.ui.sub: "" -> null
```

## nav-trace.json

- 「/」でことばで探すをひらく：新しく足したキー操作（改修前は何も起きない）。検索がひらき、入力欄にフォーカスが入る。
- Esc でシートをとじる：改修前は Esc でシートが閉じなかった。シートを `<dialog>` に載せ替え、Esc で閉じる（フォーカスは開いた所へ戻る）ようにした。
- 文箱：本文が空のまま「仕舞う」を押して断られたとき、本文の欄へフォーカスを戻す（改修前は押したボタンに残った）。
  お知らせ「本文が空です」は同じ。何を直せばよいかが分かるように。
- 下絵：願いが空のまま「この願いをAIへ（共有）」を押して断られたとき、願いの欄へフォーカスを戻す（改修前は押したボタンに残った）。
  お知らせ「願いをひとこと書いてください」は同じ。文箱の「本文が空です」と同じ作法。

```
~ .sessions.スマホ：断る分岐.6.ui.typing: null -> "other"
~ .sessions.スマホ：断る分岐.12.ui.typing: null -> "other"
~ .sessions.PC：キー操作.13.ui.search: false -> true
~ .sessions.PC：キー操作.13.ui.typing: null -> "search"
~ .sessions.PC：キー操作.15.ui.sheet: "fubako" -> null
```

- 設定の自動保存（ops-toasts.json の節と同じ理由）：角度のお願いを書き換えて欄を離れたときのお知らせ「角度を保存しました」を出さない
  （ひらいている行の下に「保存しました」と出る）。保存される値は同じ。

```
- .sessions.スマホ：断る分岐.8.toasts.0 (was "角度を保存しました")
```
