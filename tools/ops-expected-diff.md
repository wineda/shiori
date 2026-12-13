# 操作シナリオの「意図した差」

`node tools/ops.js`（新しい UI・`drivers/new.js`）の結果を、改修前の版から取った golden（`tools/golden/`）と比べたときに、
**わざと変えたので出る差**の台帳。`tools/compat.js --expected=tools/ops-expected-diff.md --section=<見出し>` が読む
（`tools/verify.js` が自動で渡す）。ここに無い差が出たら失敗、ここにあるのに出なくなった差があっても失敗。

書式：見出し（`## <golden のファイル名>`）の下のコードブロックに、compat.js の出力と同じ行を 1 行 1 件で書く。

## ops-dump.json

差なし（IndexedDB の中身は改修前の版と完全に一致）。

```
```

## ops-trace.json

- `fumi:lastBackupAt`：バックアップを保存した時刻を端末の中（localStorage）に控えるようにした。
  「まっさらに」の確認ダイアログで「最後にバックアップを保存した日」を見せるため。記録データ（`journal:*`）ではなく、同期・バックアップにも流れない。

```
+ .localStorage.fumi:lastBackupAt = "1797081540000"
```

## ops-toasts.json

- 呟きを消したとき：改修前は何も出なかった。消す操作をすべて「すぐ消す＋もとに戻す」にしたので、お知らせ「呟きを消しました」（＋「もとに戻す」）が出る（2 手順）。
- 角度を消したとき：ことばを「削除」から「消す」に揃えた（ボタンも「消す」）。「角度を削除しました」→「角度を消しました」（3 手順）。

```
+ .11.toasts.0 = "呟きを消しました"
+ .16.toasts.0 = "呟きを消しました"
~ .60.toasts.0: "角度を削除しました" -> "角度を消しました"
~ .61.toasts.0: "角度を削除しました" -> "角度を消しました"
~ .64.toasts.0: "角度を削除しました" -> "角度を消しました"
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

## nav-trace.json

- 「/」でことばで探すをひらく：新しく足したキー操作（改修前は何も起きない）。検索がひらき、入力欄にフォーカスが入る。
- Esc でシートをとじる：改修前は Esc でシートが閉じなかった。シートを `<dialog>` に載せ替え、Esc で閉じる（フォーカスは開いた所へ戻る）ようにした。

```
~ .sessions.PC：キー操作.13.ui.search: false -> true
~ .sessions.PC：キー操作.13.ui.typing: null -> "search"
~ .sessions.PC：キー操作.15.ui.sheet: "fubako" -> null
```
