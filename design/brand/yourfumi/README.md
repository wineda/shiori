# YourFumi ロゴ（案B：水引の結び目）

旧「文（ふみ）」のロゴ（ペン字の一字「文」＋栞紅の傍線と封蝋の点）に代わる、英語圏向けのロゴの初版。アプリにはまだ組み込んでいない。

- **印**：水引の結び（三つの輪と交差する足）を一本の紐で描いたもの。紐は二重線（中央に細い地の線）で、交差は上下を交互にしている。小さいサイズ（32px 以下）は中央線なしの `yourfumi-mark-small.svg` / `yourfumi-favicon.svg` を使う。
- **ワードマーク**：*Your*（イタリック・墨の淡）＋ Fumi（正体・墨）。書体は EB Garamond（SIL OFL）。SVG では文字をアウトライン化しているので、フォントを同梱しなくても表示が変わらない。
- **和文**：「あなたの文」（Klee One・SIL OFL）。縦組みのロックアップ `yourfumi-logo-stacked-ja.svg` にだけ添える。
- **色**：栞紅 #9C4A50（暗い地では #C9767C）／墨 #34322E／墨の淡 #5E5A53／生成り #F7F5F0。

| ファイル | 用途 |
|---|---|
| `yourfumi-mark.svg` | 印だけ（透過） |
| `yourfumi-logo-horizontal-light.svg` / `-dark.svg` | 横組み（LP のヘッダー、SNS のバナー） |
| `yourfumi-logo-stacked-ja.svg` | 縦組み＋和文（日本語ページ、名刺など） |
| `yourfumi-icon.svg` / `-maskable.svg` / `-dark.svg` | アプリアイコン（512 角・全面塗り） |
| `png/` | 上の PNG 書き出し（icon 192/512・maskable・apple-touch-icon 180・favicon 32 など） |
| `src/build.py` | 生成スクリプト（`pip install fonttools brotli`、`EBG_DIR` に EB Garamond の TTF を置いて `python3 build.py 出力先`） |
