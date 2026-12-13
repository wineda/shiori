# tools — 検証の道具（開発時のみ）

アプリ本体からは読み込まない。Node と同梱の Chromium（`require('playwright')`）で動く。
時刻は **2026-12-12 21:10（Asia/Tokyo）に固定**（`lib.js`）。実日付には依存しない。
`www.gstatic.com`（Firebase）は遮断するので、同期は「準備できません」になるのが正常。

## まとめて回す

```bash
node tools/verify.js . /tmp/out --baseline=<改修前の版のディレクトリ>
```

check-shell → 起動時の移行（dump）→ 操作シナリオ（ops）→ 形の検査 → 前方互換 → 書き込みと送信の突き合わせ（ops-sync）→ 移動の導線と断る分岐（nav）→ 同期（sync-check）→ Service Worker（sw-check）→ 枠と守り（ui-check）、を順に回し、
golden と違えば差分を出して終了コード 1。`--skip=ops,sync` のように一部を飛ばせる（shell, dump, ops, toasts, forward, opsync, nav, sync, sw, ui）。
操作シナリオの「意図した差」（お知らせの文言を変えた、など）は `tools/ops-expected-diff.md` に理由つきで書く。
verify はこの台帳を読み、台帳に無い差・台帳にあるのに出なくなった差のどちらも失敗にする。

## ひとつずつ

| コマンド | すること |
|---|---|
| `node tools/harness.js dump <app> <out>` | 種データを IndexedDB に直接書いてから起動し、移行・掃除・補完が済んだ後の全内容を `dump.json`（いまの形の種）と `dump-legacy.json`（古い形の種）に書く。`--seed=<dump.json>` でそのファイルを種にする（前方互換の確認用） |
| `node tools/compat.js <A.json> <B.json>` | 2つの JSON を突き合わせ、完全一致なら `OK: N keys identical`、違えば差分を列挙して終了コード 1 |
| `node tools/ops.js <app> <out>` | 操作シナリオ。UI を実際に操作して書き込みを起こす（70 手順＋復元 8 通り＋「まっさらに」＋AI へ渡す文面 9 通り）。`ops-dump.json`（操作後の全内容）・`ops-trace.json`（手順ごとの差分、書き出した Markdown、復元の結果）・`ops-toasts.json`（手順ごとに出たお知らせの文言）・`ops-ai.json`（AI へ渡す文面＝クリップボードに出たお願い文）・`ops-backup.json`・`ops-export.md` を書く |
| `node tools/ops-sync.js <app> <out>` | 上の操作シナリオを、はじめからログイン済み（偽の Firebase）でそのまま流し、IndexedDB への `journal:*` の書き込み（put / delete）の列と、送信（setDoc / deleteDoc）の列を突き合わせる。ログイン後は順番・キー・中身とも 1 対 1、ログイン前の書き込みは初回マージの一括送信に入っていること。同期フックを通らない書き込みがあれば終了コード 1。記録は `fb-log.json`（golden は無い。版ごとに自分の中で突き合わせる） |
| `node tools/nav.js <app> <out>` | 移動の導線と「断る／何もしない」分岐のシナリオ（スマホ 4 場面＋PC 1 場面）。ことばで探す → その日へ飛ぶ・‹ ›・指で払う日めくり・PC の ← → / N / Esc・履歴の日送りと 2 分割・絵日記の 2 枚表示・画像ビューア・インストール案内・すでに文のある日へのつづき・空の便り・空のプロンプトの角度・空の願い・記録の無い月や期間・保存できない環境での書き出し・復元のキャンセル・旧アプリ形式の上書き。手順ごとに、ドライバの `uiState()` で読んだ状態（画面・選択日・開いているシート・ビューアと確認の開閉・検索の件数・日の詳細の見出し・文字を打てる欄）と、出たお知らせ、IndexedDB の差分を `nav-trace.json` に書く。`--only=<場面の名の一部>` で絞れる |
| `node tools/sync-check.js <app> <out>` | Firebase の3モジュールをブラウザ内の偽物に差し替え、未ログインの控え・初回マージ・`Store.set`→`setDoc`・受信→描き直し・受信した伝言が画面に出て次の保存（返事・伝言）でも手元とクラウドに残ること・ログアウトを確かめて `sync-trace.json` に書く |
| `node tools/validate-dump.js <dump か バックアップJSON>` | 保存形式の検査。契約に反する形は ERROR（終了コード 1）、契約に無い項目は WARN |
| `node tools/check-shell.js [app]` | `service-worker.js` の SHELL と、index.html から辿れるファイル（CSS の url()、JS の import、manifest のアイコン）の突き合わせ。漏れ・余り・404 で終了コード 1 |
| `node tools/sw-check.js <app> <out> [--from=<古い版>] [--case=stale-sw\|stale-index]` | Service Worker を実際に動かす（他の道具は止めている）。キャッシュに SHELL が揃うこと、通信を切って開き直しても起動すること、`--from` を付けると古い版からの入れ替え（新しい SW の取り込み → 古いキャッシュの削除 → ページの切り替え）と、その前後で記録が変わらないことを確かめる。`--case` は配信の途中で新旧がずれた状態（`--from` が要る）：`stale-sw`＝service-worker.js だけ古いまま届く（古い SW のキャッシュに新しい index.html が入る。オフラインでは起動できないので、空の画面で止まらず「開き直してください」の知らせが出て、記録が変わらないこと。オンラインでは新しい版が起動し、SW が届けば切り替わること）／`stale-index`＝index.html だけ古いまま届く（新しい SW は取り込みをやめ、古い版が動き続け、配信が揃えば 1 回で切り替わること）。どちらの版が動いているかは `window.__fumi` の有無で見る |
| `node tools/ui-check.js <app> <out>` | 新しい UI の枠と守りを実測する：Tab を 80 回押しても `.app` がずれず、閉じたシートにフォーカスが入らない／0時またぎ（23:59 → 00:01）で表示と保存先が追従／消す → もとに戻す で IndexedDB が完全に一致／書きかけがタブ移動・日付移動・再読み込み・同期受信の描き直しのあとも残る／振り返りと伝言を書いている途中で 0 時をまたいでも、書きはじめた日から次の日あてに出る（出さずにきょうへ進めば、伝言の控えはあしたあてに付け替わる）／キー操作（← → N / Esc Ctrl+Enter、IME 変換中は送信しない。シートや確認の中の Ctrl+Enter は背面を押さない）／指の操作（払って日めくり・シートを下へ引いて閉じる・背面を押して閉じる・続けて押しても取りこぼさない・キーボードが出て表示領域が縮んだ状態で下端の主ボタンを押す・拡大中は下タブを隠さない。指の動きは CDP で模擬）／見た目の切替／作り直した画面（screens：うつろい・AI 共有シート・文箱を**キーボードだけ**で操作して、Tab で届くこと・フォーカスの戻り先・保存先・控え・もとに戻す・同期受信で書きかけを上書きしないこと・44px・レールの手引きを確かめる）／履歴・ことばで探す・月の絵日記（history：カレンダーの読み上げ名・矢印キー・月送りの連打でマスが増えないこと、日の詳細の中身と前後の日（ボタン・← →・払う）、絵日記シートを払っても日の詳細に化けないこと、取り込み先の月が押した時点で決まること、消す → もとに戻す、願いの控え、横断検索の件数・種類・飛び先・上限、ヒートマップ各段階の数字のコントラスト、幅ごとのマスの大きさ）。検証の指摘の直しも入っている（screens：続けて押しても 1 回・手順の「済み」・320px の当たり判定・背の低い画面・PC の文箱 1 列・暗い配色の窓の縁／history：種類ごとの探し直し・未読の文を伏せる・文箱は平文で探す・壊れた差出日・チップの折り返し・日送りの連打・画像ビューアの読み上げ名と背面）。`--only=tab,midnight,undo,draft,keys,touch,theme,screens,history` で絞れる。結果は `ui-check.json`／作り直した振り返り（`--only=reflect`）：キーボードだけの一通りの操作、伝言の書き換え規則（触れなければ 1 文字も変えない）、保存バーの置き場所とお知らせの位置、0時またぎの状態表示 |
| `node tools/harness.js shots <app> <out>` | スマホ 390×844(dsf2)・タブレット 768×1024・PC 1280×800 × 明/暗 で、全タブ＋主なシート＋呟きの選択状態を撮る（new ドライバでは、うつろい・AI 共有シート・文箱の各状態 `09b`〜`12c` と、振り返りの各状態 `05b`〜`05i` が加わる。`--set=edge` には振り返りの `r1`〜`r6`（呟きの多い日・長文・何も無い日））。`--views=phone --schemes=light` で絞れる（ほかに `small` 320×568・`land` 844×390・`wide` 1440×900）。`--only=09,11` は名前の先頭で場面を絞る。`--set=edge` は、作り直した画面の端の状態（文箱 50 通・長文・長い英数字・表、読み解きの無いきょう＋過去 14 件、空の文箱、記録の無い期間）と、履歴・検索・絵日記の端の状態 `h1`〜`h15`（毎日書いた月・呟き 28 件の日・縦長の絵日記と横長の下絵・長い文・記録の無い状態）を別の seed で撮る。通常の場面には履歴・絵日記・ことばで探すの各状態 `07b`〜`08h` もある |
| `node tools/shots-diff.js <dirA> <dirB>` | 同名の PNG を画素単位で比べる。1画素でも違えば列挙して終了コード 1 |

どれも pageerror・console.error・同一オリジンの 4xx / 5xx を集め、1 件でもあれば終了コード 1（数えないのは、遮断している www.gstatic.com の読み込み失敗だけ）。

## golden（`tools/golden/`）

**改修前の版**（コミット `6a5e0bd`）を上の道具で動かした結果。

| ファイル | 中身 |
|---|---|
| `dump.json` / `dump-legacy.json` | 起動後の IndexedDB（いまの形の種／古い形の種） |
| `ops-dump.json` / `ops-trace.json` / `ops-toasts.json` / `ops-ai.json` | 操作シナリオの結果（操作後の全内容／手順ごとの差分／出たお知らせの文言／AI へ渡す文面） |
| `nav-trace.json` | 移動の導線と断る分岐の、手順ごとの状態・お知らせ・差分 |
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

- **シナリオ**（何をどの順でするか）は `ops.js`・`nav.js`・`harness.js`・`sync-check.js` が持つ。UI のセレクタは書かない。
- **ドライバ**（その UI でどう操作するか）は `drivers/` にある。`old.js` は改修前の UI 用、`new.js` は作り直した UI 用。
  画面を作り直したら、`new.js` に**同じ名前・同じ引数**の関数を書き直す（`old.js` の各関数のコメントが仕様）。
  既定では `js/main.js` があれば `new`、無ければ `old` を使う（`--driver=` で指定もできる）。
  状態の読み取りは `uiState()`（DOM の形ではなく、画面・選択日・シートなどの「状態」を返す）にまとめてあり、nav.js はこれだけを記録する。
  `new.js` にだけある関数：`undo()`（出ているお知らせの「もとに戻す」を押す）・`cancelConfirm()`（確認ダイアログを「やめる」で閉じる）・`setTheme()`。
  撮影場面だけが使うもの：`openPastInsight(i)`（これまでの読み解きの i 番目を開く）・`fillBridgePaste(text)`（AI 共有シートの貼り付け欄を埋める。のこさない）・`openFubakoNew()`・`openFubakoEditor(id)`。
- 手順のたびに時計を 1 分進めるので、id（`'m'+Date.now()` など）と ts は毎回同じになる。

## 確かめられないこと

実機（iOS / Android）のソフトキーボード・セーフエリア・共有シート・戻るボタン、実際の Firebase との通信。
