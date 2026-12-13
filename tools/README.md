# tools — 検証の道具（開発時のみ）

アプリ本体からは読み込まない。Node と同梱の Chromium（`require('playwright')`）で動く。
時刻は **2026-12-12 21:10（Asia/Tokyo）に固定**（`lib.js`）。実日付には依存しない。
`www.gstatic.com`（Firebase）は遮断するので、同期は「準備できません」になるのが正常。

## まとめて回す

```bash
node tools/verify.js . /tmp/out --baseline=<改修前の版のディレクトリ>
```

check-shell → 起動時の移行（dump）→ 操作シナリオ（ops）→ 同期（sync-check）→ 形の検査 → 前方互換 → Service Worker（sw-check）→ 枠と守り（ui-check）、を順に回し、
golden と違えば差分を出して終了コード 1。`--skip=ops,sync` のように一部を飛ばせる。
操作シナリオの「意図した差」（お知らせの文言を変えた、など）は `tools/ops-expected-diff.md` に理由つきで書く。
verify はこの台帳を読み、台帳に無い差・台帳にあるのに出なくなった差のどちらも失敗にする。

## ひとつずつ

| コマンド | すること |
|---|---|
| `node tools/harness.js dump <app> <out>` | 種データを IndexedDB に直接書いてから起動し、移行・掃除・補完が済んだ後の全内容を `dump.json`（いまの形の種）と `dump-legacy.json`（古い形の種）に書く。`--seed=<dump.json>` でそのファイルを種にする（前方互換の確認用） |
| `node tools/compat.js <A.json> <B.json>` | 2つの JSON を突き合わせ、完全一致なら `OK: N keys identical`、違えば差分を列挙して終了コード 1 |
| `node tools/ops.js <app> <out>` | 操作シナリオ。UI を実際に操作して書き込みを起こす（70 手順＋復元 8 通り＋「まっさらに」＋AI へ渡す文面 9 通り）。`ops-dump.json`（操作後の全内容）・`ops-trace.json`（手順ごとの差分、書き出した Markdown、復元の結果）・`ops-toasts.json`（手順ごとに出たお知らせの文言）・`ops-ai.json`（AI へ渡す文面＝クリップボードに出たお願い文）・`ops-backup.json`・`ops-export.md` を書く |
| `node tools/sync-check.js <app> <out>` | Firebase の3モジュールをブラウザ内の偽物に差し替え、未ログインの控え・初回マージ・`Store.set`→`setDoc`・受信→描き直し・ログアウトを確かめて `sync-trace.json` に書く |
| `node tools/validate-dump.js <dump か バックアップJSON>` | 保存形式の検査。契約に反する形は ERROR（終了コード 1）、契約に無い項目は WARN |
| `node tools/check-shell.js [app]` | `service-worker.js` の SHELL と、index.html から辿れるファイル（CSS の url()、JS の import、manifest のアイコン）の突き合わせ。漏れ・余り・404 で終了コード 1 |
| `node tools/sw-check.js <app> <out> [--from=<古い版>]` | Service Worker を実際に動かす（他の道具は止めている）。キャッシュに SHELL が揃うこと、通信を切って開き直しても起動すること、`--from` を付けると古い版からの入れ替え（新しい SW の取り込み → 古いキャッシュの削除 → ページの切り替え）と、その前後で記録が変わらないことを確かめる |
| `node tools/ui-check.js <app> <out>` | 新しい UI の枠と守りを実測する：Tab を 80 回押しても `.app` がずれず、閉じたシートにフォーカスが入らない／0時またぎ（23:59 → 00:01）で表示と保存先が追従／消す → もとに戻す で IndexedDB が完全に一致／書きかけがタブ移動・日付移動・再読み込み・同期受信の描き直しのあとも残る／キー操作（← → N / Esc Ctrl+Enter、IME 変換中は送信しない）／指の操作（払って日めくり・シートを下へ引いて閉じる・背面を押して閉じる・続けて押しても取りこぼさない。指の動きは CDP で模擬）／見た目の切替。`--only=tab,midnight,undo,draft,keys,touch,theme` で絞れる。結果は `ui-check.json` |
| `node tools/harness.js shots <app> <out>` | スマホ 390×844(dsf2)・タブレット 768×1024・PC 1280×800 × 明/暗 で、全タブ＋主なシート＋呟きの選択状態を撮る（78 枚）。`--views=phone --schemes=light` で絞れる |
| `node tools/shots-diff.js <dirA> <dirB>` | 同名の PNG を画素単位で比べる。1画素でも違えば列挙して終了コード 1 |

どれも pageerror・console.error・同一オリジンの 4xx / 5xx を集め、1 件でもあれば終了コード 1（数えないのは、遮断している www.gstatic.com の読み込み失敗だけ）。

## golden（`tools/golden/`）

**改修前の版**（コミット `6a5e0bd`）を上の道具で動かした結果。

| ファイル | 中身 |
|---|---|
| `dump.json` / `dump-legacy.json` | 起動後の IndexedDB（いまの形の種／古い形の種） |
| `ops-dump.json` / `ops-trace.json` / `ops-toasts.json` / `ops-ai.json` | 操作シナリオの結果（操作後の全内容／手順ごとの差分／出たお知らせの文言／AI へ渡す文面） |
| `sync-trace.json` | 同期の確認の結果 |

互換の確認は「同じ道具を新しい版に当てて、golden と一致するか」。データの持ち方を意図して変えたとき
（設計上の決定によるもの）は、差分を `tools/ops-expected-diff.md` に理由つきで書き、それ以外の差分はゼロにする
（`node tools/compat.js <golden> <結果> --expected=tools/ops-expected-diff.md --section=<golden のファイル名>`）。
golden を取り直すのは、種データやシナリオを足したときだけ（必ず改修前の版から取り直す）。

## 種データ（`seed.js`）

- `buildSeed(today)` … いまの版が書く形（画面の確認と操作シナリオの土台）
- `buildLegacySeed(today)` … 古い版が残した形：旧 `day.toTomorrow`、サンプル id（`s数字_数字`）と定型文の振り返り、
  角度一覧の無い古い設定、`source:'import'`、画像の無い下絵、`ts` の無い追伸、空の日、未知の項目 など

## シナリオとドライバ

- **シナリオ**（何をどの順でするか）は `ops.js`・`harness.js`・`sync-check.js` が持つ。UI のセレクタは書かない。
- **ドライバ**（その UI でどう操作するか）は `drivers/` にある。`old.js` は改修前の UI 用、`new.js` は作り直した UI 用。
  画面を作り直したら、`new.js` に**同じ名前・同じ引数**の関数を書き直す（`old.js` の各関数のコメントが仕様）。
  既定では `js/main.js` があれば `new`、無ければ `old` を使う（`--driver=` で指定もできる）。
  `new.js` にだけある関数：`undo()`（出ているお知らせの「もとに戻す」を押す）・`cancelConfirm()`（確認ダイアログを「やめる」で閉じる）・`setTheme()`。
- 手順のたびに時計を 1 分進めるので、id（`'m'+Date.now()` など）と ts は毎回同じになる。

## 確かめられないこと

実機（iOS / Android）のソフトキーボード・セーフエリア・共有シート・戻るボタン、実際の Firebase との通信。
