# YourFumi（あなたの文）

> きのうのわたしから、あしたのわたしへ。その場の**呟き**と一日の**振り返り**を、言葉だけで束ねる日記。（旧名「文（ふみ）」「栞」。保存の識別子 `shiori` は互換のためそのまま）

便箋の生成りと墨色に、封蝋の朱＝**栞紅 #9C4A50** をひとしずく（暗い配色「夜の便箋」もあり、端末の設定に合わせて切り替わる）。UI と呟きはゴシック、振り返りや届いた文など「読む側」は手書きのペン字（Klee One）。気分の入力は置かず、書くことそのものに集中する、静かなジャーナリング PWA です。

## 特徴

- **5タブ**：呟き（即時の一言・ゴシック。届いた文もここに）／振り返り（一日の内省・ペン字、便箋の罫。「未来のわたしへ」の伝言）／履歴（件数ヒートマップのカレンダー・日の詳細・月の絵日記・ことばで探す）／うつろい（期間のAI読み解き）／文箱（AI からの便りを仕舞う）。
- **操作**：呟き・振り返りの日付はヘッダーの ‹ › と日付ピッカー（指で払ってもめくれる）。消すとすぐ消えて「もとに戻す」で戻せる。書きかけは端末の中に控えるので、画面を移っても再読み込みしても残る。PC では ← → 日をめくる・N 呟く・/ 探す・Esc・Ctrl/⌘+Enter。
- **画面の幅**：スマホは下タブ、600px 以上は左のアイコンレール、900px 以上はレール（キー操作の手引きつき）。
- **AIはキー不要の「共有→貼り付け」方式**：サーバーもAPIキーも持たず、OSの共有シートで手持ちのAIアプリ（Claude / ChatGPT / Gemini など）に渡し、返信を貼り付けて取り込む。AI出力は必ず下書きで、自動保存しない。
- **オフラインで動く PWA**：ホーム画面に追加してアプリのように起動。フォントも同梱し、通信なしで描画。
- **消えにくい保存**：記録は IndexedDB に保存。ブラウザの「キャッシュ削除」では消えません（アプリ本体のキャッシュとは別枠）。
- **持ち出せる**：Markdown 書き出し（読む用）と JSON バックアップ／復元（丸ごと戻す用）。

## 技術構成

素の **HTML / CSS / JavaScript**。ビルドツール・フレームワーク・実行時の外部依存は **なし**。

| ファイル | 役割 |
|---|---|
| `index.html` | マークアップ（画面の枠・シートの器） |
| `css/` | スタイル：`tokens.css` 色・文字・余白などのトークン（明／暗）／`base.css` リセットとフォント／`components.css` 共通部品／`shell.css` 画面の枠／`screens.css` 各画面 |
| `js/main.js` | 入口（起動の順番。ES Modules・ビルドなし） |
| `js/core/` | データの核：`store.js` 保存庫（IndexedDB）／`dates.js` 日付／`i18n.js` 表示言語（`t('…')`）／`model.js` 呟き・振り返り・文・文箱・設定の読み書き／`merge.js` 非破壊マージとサンプル掃除／`backup.js` 書き出し・バックアップ・復元／`ai.js` AI に渡す文面／`markdown.js` かんたん Markdown／`sync.js` 端末間の同期 |
| `js/ui/` | `kit.js` 部品の動き（テンプレート・シート・トースト・取り消し・下書きなど）／`shell.js` 画面の枠（ナビ・ヘッダー・選択日・キー操作・見た目の切替・PWA 登録）／画面ごとのモジュール：`murmur.js` 呟き・`letter.js` 届いた文・`reflect.js` 振り返り・`history.js` 履歴・`enikki.js` 月の絵日記・`search.js` ことばで探す・`utsuroi.js` うつろい・`fubako.js` 文箱・`share.js` AI 共有シート・`settings.js` 設定と同期の表示 |
| `js/i18n/` | `en.js` 英語の辞書（鍵は日本語の文。無い文は日本語のまま出る） |
| `manifest.webmanifest` | PWA マニフェスト |
| `service-worker.js` | アプリ本体をキャッシュしてオフライン起動 |
| `fonts/` | 自己ホストの日本語フォント（woff2）＋ ライセンス |
| `icons/` | アプリアイコン（水引の結び目・192/512・maskable・apple-touch-icon）、ロゴの型 `mark.svg`、`favicon.svg` |
| `tools/` | 開発時の検証ツール（アプリには不要。使い方は `tools/README.md`） |
| `docs/` | 仕様と決定の記録 `shiori-spec.md`、まんがマニュアル `fumi-manga-manual.html` |
| `design/` | 過去の資料（アプリからは読まない）：`mocks/` 画面ごとのモック／`boards/` デザイン・ロゴの案ボード／`legacy/` 旧プロトタイプ `shiori-journal-v15.html` |

保存キー（IndexedDB `shiori` / ストア `kv`）：`journal:day:YYYY-MM-DD` ／ `journal:letters` ／ `journal:fubako` ／ `journal:settings` ／ `journal:insight:*` ／ `journal:enikki:YYYY-MM` ／ `journal:shitae:YYYY-MM`。端末の中だけの好みや書きかけは localStorage の `fumi:*`（同期・バックアップには流れない）。形と約束は `docs/shiori-spec.md` §0.2。

## ローカルで動かす

Service Worker は `file://` では動かないため、簡易サーバー経由で開きます。

```bash
python3 -m http.server 8000
# → http://localhost:8000/index.html
```

（`npx serve` など任意の静的サーバーでも可）

- サンプルデータの種まきはしません（空の日記で始まります）。
- 動作確認：DevTools → Application で **Manifest** / **Service Workers**（activated）/ **Cache Storage**（`fumi-shell-v…`。版は `service-worker.js` の `CACHE`）/ **IndexedDB**（`shiori`）を確認。Network を Offline にしてリロードしても起動します。

## 開発者向け

### 構成

- `js/core/` はデータの核で DOM に触れない。書き込みは必ず `Store.set` / `Store.del`（同期のフックが掛かる）。画面は `js/ui/` のモジュールごとに `mount()` され、画面どうしは import し合わず `kit.bus` で知らせ合う。起動の順番は `js/main.js` の冒頭コメント。
- 部品と枠の決まりは `css/components.css`・`js/ui/kit.js`・`js/ui/shell.js` の冒頭コメントが規約書。色・文字・余白は `css/tokens.css` の変数だけを使う。
- 決定の記録とデータ互換の約束は `docs/shiori-spec.md` §0。

### 表示言語（日本語／英語）

設定「見た目と操作」で切り替える（既定は日本語。端末の中だけの好み `fumi:lang`）。文言はコードに日本語のまま書いて `t('…')` で包み、英語は `js/i18n/en.js` に足す。いま英語になるのは、画面の枠・呟き・届いた文・振り返り。決まりは `docs/shiori-spec.md` §0.5、突き合わせは `node tools/i18n-check.js .`。

### 検証

```bash
node tools/verify.js . /tmp/out --baseline=<改修前の版のディレクトリ>   # 互換の一式（この環境で約 11 分。単独で回す）
node tools/harness.js shots . /tmp/shots --only=05,13                     # 画面を撮る（全場面は時間がかかるので絞る）
```

Node と同梱の Chromium（Playwright）で動き、時刻は固定。詳しくは `tools/README.md`。

## ビルド

**ビルド工程はありません。** 静的ファイルをそのまま配信します。

フォントだけは配布容量のため、実使用の5フェイス（ペン字 Klee One 400/600・ゴシック 400/500/700）を woff2 にサブセット化して同梱しています。作り直す場合の一度きりの手順（開発時のみ・アプリには不要）：

```bash
pip install fonttools brotli
# 例：Klee One Regular を全字サブセット化
pyftsubset KleeOne-Regular.ttf \
  --unicodes="U+0020-007E,U+00A0-00FF,U+2000-206F,U+3000-30FF,U+3190-31FF,U+3200-33FF,U+4E00-9FFF,U+F900-FAFF,U+FE30-FE4F,U+FF00-FFEF" \
  --layout-features='kern,liga,palt,vert,vrt2,locl' --flavor=woff2 \
  --output-file=fonts/KleeOne-400.woff2
```

## デプロイ

**任意の静的ホスティング**に置くだけで公開できます（GitHub Pages / Netlify / Cloudflare Pages / 任意の S3+CDN など）。

- Service Worker と PWA インストールには **HTTPS**（または localhost）が必要です。ほとんどの静的ホストは HTTPS 標準対応。
- 資産は相対パスで記述しているため、ルート直下でもサブディレクトリ配信でも動きます。
- 配信するファイルを足す・名前を変えるときは、`service-worker.js` の `SHELL`（事前キャッシュの一覧）と `CACHE`（版の名前）を必ず一緒に直します（`node tools/check-shell.js .` で突き合わせ）。

## PWA としてインストール

- **Android（Chrome/Edge）**：初回に出る「追加」バナー、またはアドレスバーのインストールアイコンから。
- **iOS（Safari 16.4+）**：共有 ⬆︎ →「ホーム画面に追加」。（リマインドは時刻を控えるだけで、通知はまだ出しません）
- 未インストールの iOS Safari では、長期間未使用（約7日）でサイトデータが消える可能性があります（ITP）。ホーム画面に追加すると回避でき、加えて JSON バックアップで機種変・紛失にも備えられます。

## データとプライバシー

- 記録は端末内の IndexedDB に保存。設定の「記録を守る」で Google にログインしたときだけ、Firebase（Firestore）で自分の端末どうしを同期します（未ログインなら端末の外へ送りません）。AI は共有シート経由で、送る内容はユーザーが確認。
- 初回に `navigator.storage.persist()` で自動削除の対象外を要求します（許可されるかはブラウザ判断）。
- バックアップ：設定 →「記録を守る」→「バックアップを保存する」で画像も含め丸ごと JSON に書き出し（`fumi_backup_YYYY-MM-DD.json`）。復元は「マージ／上書き」を選択。読みもの用の Markdown 書き出しもここ。

## ライセンス

- アプリのコード：`LICENSE` を参照。
- 同梱フォント：**SIL Open Font License 1.1**
  - Klee One — `fonts/OFL-KleeOne.txt`
  - Shippori Mincho — `fonts/OFL-ShipporiMincho.txt`（アプリでは使わず、`design/` のモックの比較用にだけ残している）
  - Zen Kaku Gothic New — `fonts/OFL-ZenKakuGothicNew.txt`
