# 様式 PDF の出典

出典: 国税庁ホームページ (https://www.nta.go.jp/taxes/tetsuzuki/shinsei/annai/gensen/ の各 PDF)。

利用規約 (https://www.nta.go.jp/chuijiko/copy.htm、2026-12-14 確認): 著作権は特記がなければ国税庁に帰属し、「公共データ利用規約 (第1.0版)」に準拠した条件で利用できる (再配布を含む)。条件は次のとおり。

- 利用するときは出典を記載する。記載例: `出典：国税庁ホームページ (当該ページの URL)`
- 編集・加工して利用する場合は、出典とは別に加工した旨を記載する。記載例: `「○○」(国税庁) (URL) を加工して作成`
- 加工した情報を、国が作成したかのような態様で公表・利用しない

このアプリは様式に利用者の入力を重ねて出力するため、アプリのフッターと出力 PDF の注記に、出典と加工の旨を書く。

| ファイル | 元の URL | 取得元 | 取得日 | Last-Modified | 原本の SHA-256 | 置いている複製の SHA-256 | 印字の確認 |
|---|---|---|---|---|---|---|---|
| 2026bun_01.pdf | https://www.nta.go.jp/taxes/tetsuzuki/shinsei/annai/gensen/pdf/2026bun_01.pdf | nta.go.jp (直接) | 2026-12-14 | 2026-12-12 04:54:51 GMT | 15bae0d3fbca3dde48ebd2db2851af37eefee0f1e2ae682b9313e9d2e3fb427c | 9df0d272fc0a6d8ecd4ba14f3483cc1e8cda793c8b600b4774fa18c0a6531971 | 令和8年分 扶養控除等(異動)申告書。裏面の説明の判定金額は 58万円 (改正前の金額。特定親族は 58万円超123万円以下) |
| 2027bun_01.pdf | https://www.nta.go.jp/taxes/tetsuzuki/shinsei/annai/gensen/pdf/2027bun_01.pdf | nta.go.jp (直接) | 2026-12-14 | 2026-12-12 04:54:50 GMT | 78aaa750e0e569737eaf1e4c494cb1732ee8171bb740fe6f0e3e9006b9ddcdbc | 4d624810347fc0b8518496c1a6ff884a68d89e1e42e54f142a30b2ed3a385391 | 令和9年分 扶養控除等(異動)申告書。裏面の説明の判定金額は 62万円 (特定親族は 62万円超123万円以下)。表面の欄の構成は 2026bun_01 と同じ (年の表記と生年月日の範囲だけ 1 年ずれる) |
| 2026bun_06.pdf | https://www.nta.go.jp/taxes/tetsuzuki/shinsei/annai/gensen/pdf/2026bun_06.pdf | nta.go.jp (直接) | 2026-12-14 | 2026-12-12 04:54:50 GMT | c3806d528ec07799215187ab1e78cbfe10cf597884d6573b5c01b906d26461da | 2da22c285bb08fe3cad0b70284ce5af81ca98b1fda4a2fb43edde43fba302e5b | 令和8年分 基礎控除・配偶者控除等・特定親族特別控除・所得金額調整控除の兼用申告書。改正後の版 (「令和8年12月年末調整用」の印、配偶者の判定欄 62万円以下 / 62万円超95万円以下 / 95万円超133万円以下、特定親族特別控除の欄あり) |
| 2026bun_04.pdf | https://www.nta.go.jp/taxes/tetsuzuki/shinsei/annai/gensen/pdf/2026bun_04.pdf | nta.go.jp (直接) | 2026-12-14 | 2026-12-12 04:54:50 GMT | 7bc20e3ff5603fdec5c9d24ad322f08741c40284fdb8dec43687ba327cb58b7c | cda3e1b3ac2c592112344409fd7a2162a080964f3127047c2a6d26d8616b485a | 令和8年分 保険料控除申告書。年齢23歳未満の扶養親族の特例欄あり |

## 置いている PDF への加工

国税庁の原本は 4 つとも暗号化され、変更と注釈を禁じる権限が付いている。pdf-lib は暗号化された PDF に文字を重ねられないため、原本を Ghostscript で書き直し、暗号を外した複製を置いている。様式の見た目は変えていない (100dpi で画像にして比べ、違いは文字の縁のにじみ程度で全画素の 0.07% 以下)。利用規約は加工を認めており、出力 PDF の欄外とアプリのフッターに加工した旨を書く。

作り直すときのコマンド (GPL Ghostscript 10.05.0 で作成):

```
gswin64c -q -dNOPAUSE -dBATCH -sDEVICE=pdfwrite -dCompatibilityLevel=1.7 -dPDFSETTINGS=/prepress -sOutputFile=<出力> <原本>
```

4 つとも A4 横 (842x595pt)、2 ページ (1 ページ目が様式、2 ページ目が裏面の説明)、回転 0。

フォント: IPAexゴシック 004.01 (https://moji.or.jp/ipafont/)。IPA フォントライセンス v1.0 (public/fonts/IPA_Font_License_Agreement_v1.0.txt)。
