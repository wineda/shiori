# 栞（しおり）

> 明日のわたしへの伝言。その場の**呟き**と一日の**振り返り**を、言葉だけで束ねる日記。

便箋の生成りと墨色に、封蝋の朱＝**栞紅 #9C4A50** をひとしずく。UI と呟きはゴシック、振り返りや届いた文など「読む側」は手書きのペン字（Klee One）。気分の入力は置かず、書くことそのものに集中する、静かなジャーナリング PWA です。

## 特徴

- **4タブ**：呟き（即時の一言・ゴシック）／振り返り（一日の内省・ペン字、便箋の罫）／履歴（件数ヒートマップのカレンダー）／うつろい（期間のAI読み解き）。
- **AIはキー不要の「共有→貼り付け」方式**：サーバーもAPIキーも持たず、OSの共有シートで手持ちのAIアプリ（Claude / ChatGPT / Gemini など）に渡し、返信を貼り付けて取り込む。AI出力は必ず下書きで、自動保存しない。
- **オフラインで動く PWA**：ホーム画面に追加してアプリのように起動。フォントも同梱し、通信なしで描画。
- **消えにくい保存**：記録は IndexedDB に保存。ブラウザの「キャッシュ削除」では消えません（アプリ本体のキャッシュとは別枠）。
- **持ち出せる**：Markdown 書き出し（読む用）と JSON バックアップ／復元（丸ごと戻す用）。

## 技術構成

素の **HTML / CSS / JavaScript**。ビルドツール・フレームワーク・実行時の外部依存は **なし**。

| ファイル | 役割 |
|---|---|
| `index.html` | マークアップ |
| `css/` | スタイル：`tokens.css` 色・文字・余白などのトークン（明／暗）／`base.css` リセットとフォント／`components.css` 共通部品／`shell.css` 画面の枠／`screens.css` 各画面 |
| `js/main.js` | 入口（起動の順番。ES Modules・ビルドなし） |
| `js/core/` | データの核：`store.js` 保存庫（IndexedDB）／`dates.js` 日付／`model.js` 呟き・振り返り・文・文箱・設定の読み書き／`merge.js` 非破壊マージとサンプル掃除／`backup.js` 書き出し・バックアップ・復元／`ai.js` AI に渡す文面／`markdown.js` かんたん Markdown／`sync.js` 端末間の同期 |
| `js/ui/` | `kit.js` 部品の動き（テンプレート・シート・トースト・取り消し・下書きなど）／`shell.js` 画面の枠（ナビ・ヘッダー・選択日・キー操作・見た目の切替・PWA 登録）／画面ごとのモジュール：`murmur.js` 呟き・`letter.js` 届いた文・`reflect.js` 振り返り・`history.js` 履歴・`enikki.js` 月の絵日記・`search.js` ことばで探す・`utsuroi.js` うつろい・`fubako.js` 文箱・`share.js` AI 共有シート・`settings.js` 設定と同期の表示 |
| `manifest.webmanifest` | PWA マニフェスト |
| `service-worker.js` | アプリ本体をキャッシュしてオフライン起動 |
| `fonts/` | 自己ホストの日本語フォント（woff2）＋ ライセンス |
| `icons/` | アプリアイコン（ロゴC・192/512・maskable） |
| `tools/` | 開発時の検証ツール（アプリには不要。使い方は `tools/README.md`） |

保存キー：`journal:day:YYYY-MM-DD` ／ `journal:settings` ／ `journal:insight:*`

## ローカルで動かす

Service Worker は `file://` では動かないため、簡易サーバー経由で開きます。

```bash
python3 -m http.server 8000
# → http://localhost:8000/index.html
```

（`npx serve` など任意の静的サーバーでも可）

- 初回起動時に過去約20日分のサンプルデータを種まきします（設定から「まっさらに」で初期化可）。
- 動作確認：DevTools → Application で **Manifest** / **Service Workers**（activated）/ **Cache Storage**（`shiori-shell-v1`）/ **IndexedDB**（`shiori`）を確認。Network を Offline にしてリロードしても起動します。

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

## PWA としてインストール

- **Android（Chrome/Edge）**：初回に出る「追加」バナー、またはアドレスバーのインストールアイコンから。
- **iOS（Safari 16.4+）**：共有 ⬆︎ →「ホーム画面に追加」。通知はインストール後かつ iOS 16.4 以降が前提。
- 未インストールの iOS Safari では、長期間未使用（約7日）でサイトデータが消える可能性があります（ITP）。ホーム画面に追加すると回避でき、加えて JSON バックアップで機種変・紛失にも備えられます。

## データとプライバシー

- 記録は端末内の IndexedDB にのみ保存。サーバーへ送信しません（AIは共有シート経由で、送る内容はユーザーが確認）。
- 初回に `navigator.storage.persist()` で自動削除の対象外を要求します（許可されるかはブラウザ判断）。
- バックアップ：設定 →「バックアップを保存（JSON）」で画像も含め丸ごと書き出し。復元は「マージ／上書き」を選択。

## ライセンス

- アプリのコード：`LICENSE` を参照。
- 同梱フォント：**SIL Open Font License 1.1**
  - Klee One — `fonts/OFL-KleeOne.txt`
  - Shippori Mincho — `fonts/OFL-ShipporiMincho.txt`（アプリでは使わず、`fumi-*-mock.html` の比較用にだけ残している）
  - Zen Kaku Gothic New — `fonts/OFL-ZenKakuGothicNew.txt`
