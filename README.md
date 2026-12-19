# 年末調整さん

質問に答えると、会社に出す令和8年分の年末調整の申告書が国税庁の様式に記入された PDF で完成するブラウザアプリです。

https://kousuke-takeuchi.github.io/nenmatsu_chouseisan/

- 扶養控除等(異動)申告書 (令和8年分・令和9年分)
- 基礎控除申告書 兼 配偶者控除等申告書 兼 特定親族特別控除申告書 兼 所得金額調整控除申告書
- 保険料控除申告書

控除額は参考で、最終的な計算は会社が行います。

## データの扱い

入力した内容はブラウザの中 (localStorage) だけに保存され、外部には送られません。PDF もブラウザの中で作ります。アプリが通信するのは、自サイトに置いた様式 PDF とフォントの読み込みだけです。画面の「データ」メニューから JSON で書き出し・読み込みもできます。

## 開発

    npm install
    npm run dev      # http://localhost:5173/nenmatsu_chouseisan/
    npm test         # 計算と書類の単体テスト
    npx playwright install chromium   # 初回のみ
    npm run e2e      # Playwright (スマホ幅と PC 幅)。ビルドして preview サーバーを起動する

- 計算の根拠: 国税庁「令和8年分 年末調整のしかた」。表は `src/domain/rules/r8.ts`
- 様式の座標合わせ: `node tools/dump-text.mjs <pdf>` と `npx tsx tools/layout-proof.ts <layout名>`
- 設計: `docs/superpowers/specs/2026-12-11-nenmatsu-chouseisan-design.md`

### Form Studio との比較に使う正解

keisuu-form-studio (非公開) は、この年末調整さんの様式と計算を定義データに移し替え、同じ答えから同じ結果が出るかを確かめている。そのための正解をここから出す。

```bash
npm run golden               # tools/out/golden に出す
npm run golden -- <出力先>    # 出力先を変える
```

- 答えの組は `tools/golden/cases.ts` (値はすべて架空)。組を足したり直したりしたら出し直し、Form Studio の `fixtures/nenmatsu-r8/golden/` を置き換える。
- 出すもの: `manifest.json` (コミット、様式のページの大きさ)、`cases/` (組ごとの計算した値と、様式ごとの欄の文字)、`layouts/` (欄の位置)、`pdf/` (全部の組の PDF)、`png/` (画像で比べる 5 組と、何も書いていない下地)。
- 未コミットの変更があると `manifest.json` に `dirty: true` と出る。正解として置くのは `false` のものだけ。

## 出典とライセンス

- 様式 PDF: 次の国税庁の様式を加工したものです。
  - 「令和8年分 給与所得者の扶養控除等(異動)申告書」(国税庁) (https://www.nta.go.jp/taxes/tetsuzuki/shinsei/annai/gensen/pdf/2026bun_01.pdf) を加工して作成
  - 「令和9年分 給与所得者の扶養控除等(異動)申告書」(国税庁) (https://www.nta.go.jp/taxes/tetsuzuki/shinsei/annai/gensen/pdf/2027bun_01.pdf) を加工して作成
  - 「令和8年分 給与所得者の基礎控除申告書 兼 給与所得者の配偶者控除等申告書 兼 給与所得者の特定親族特別控除申告書 兼 所得金額調整控除申告書」(国税庁) (https://www.nta.go.jp/taxes/tetsuzuki/shinsei/annai/gensen/pdf/2026bun_06.pdf) を加工して作成
  - 「令和8年分 給与所得者の保険料控除申告書」(国税庁) (https://www.nta.go.jp/taxes/tetsuzuki/shinsei/annai/gensen/pdf/2026bun_04.pdf) を加工して作成

  原本は暗号化され文字を重ねられないため、Ghostscript で暗号を外して書き直した複製を `public/templates/` に置いています (見た目は変えていません)。取得元の URL・取得日・加工の手順は `public/templates/SOURCES.md` にあります。本アプリは国税庁が作成したものではありません。
- フォント: IPAex ゴシック (IPA フォントライセンス v1.0)。`public/fonts/` にライセンス全文 (`IPA_Font_License_Agreement_v1.0.txt`) を同梱しています。
