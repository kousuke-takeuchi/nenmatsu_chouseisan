import { test, expect, type Locator, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
// @ts-expect-error pdfjs-dist の legacy ビルドは型定義を持たない
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';

/** legend の文字で fieldset を探して、その中の入力欄に値を入れる */
async function fill(page: Page, label: string, value: string, scope: Locator = page.locator('body')) {
  await scope.locator('fieldset', { has: page.getByText(label, { exact: true }) }).locator('input').first().fill(value);
}
const next = (page: Page) => page.getByRole('button', { name: '次へ' }).click();
const heading = (page: Page, name: string) => page.getByRole('heading', { name, level: 1 });

async function freshStart(page: Page) {
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
}

const CMAPS = resolve('node_modules/pdfjs-dist/cmaps');
const FONTS = resolve('node_modules/pdfjs-dist/standard_fonts');

async function pdfText(bytes: Uint8Array): Promise<string> {
  const doc = await pdfjs.getDocument({ data: bytes, cMapUrl: `${CMAPS}/`, cMapPacked: true, standardFontDataUrl: `${FONTS}/`, verbosity: 0 }).promise;
  let out = '';
  for (let i = 1; i <= doc.numPages; i++) {
    const content = await (await doc.getPage(i)).getTextContent();
    out += content.items.map((x: { str?: string }) => x.str ?? '').join('');
  }
  return out.replace(/\s+/g, '');
}

test('独身の人が保険を入力して PDF をダウンロードできる', async ({ page }) => {
  await freshStart(page);

  await expect(heading(page, 'はじめに')).toBeVisible();
  await next(page);

  await expect(heading(page, '会社')).toBeVisible();
  await next(page);
  await expect(page.getByText('会社名を入力してください')).toBeVisible();
  await fill(page, '会社名 (給与の支払者の名称)', '株式会社テスト');
  await next(page);

  await expect(heading(page, 'あなた')).toBeVisible();
  await fill(page, '氏名', '山田 花子');
  await fill(page, 'フリガナ', 'ヤマダ ハナコ');
  await fill(page, '生年月日', '1985-05-05');
  await fill(page, '住所 (令和8年12月31日の時点)', '東京都千代田区千代田1-1');
  await next(page);

  await expect(heading(page, '今年の収入')).toBeVisible();
  await fill(page, '今の会社からの今年の給与収入の見込み (税金などが引かれる前の額)', '5000000');
  await expect(page.getByText('3,560,000円').first()).toBeVisible();
  await next(page);

  await expect(heading(page, 'あなたの状況')).toBeVisible();
  await next(page);
  await expect(heading(page, '配偶者')).toBeVisible();
  await next(page);
  await expect(heading(page, '扶養する親族')).toBeVisible();
  await next(page);

  // 生命保険を 2 件入れて、1 件を confirm で削除する
  await expect(heading(page, '生命保険')).toBeVisible();
  for (const company of ['テスト生命', '消す生命']) {
    await page.getByRole('button', { name: '生命保険を追加' }).click();
    const dialog = page.getByRole('dialog');
    await fill(page, '保険会社等の名称', company, dialog);
    await fill(page, '今年支払った保険料の額', '80000', dialog);
    await dialog.getByRole('button', { name: '保存' }).click();
    await expect(page.getByText(`${company} 一般の生命保険`)).toBeVisible();
  }
  page.once('dialog', (d) => d.accept());
  await page.locator('.card-border', { hasText: '消す生命' }).getByRole('button', { name: '削除' }).click();
  await expect(page.getByText('消す生命')).toHaveCount(0);
  await expect(page.getByText('テスト生命 一般の生命保険')).toBeVisible();
  await next(page);

  await expect(heading(page, '地震保険')).toBeVisible();
  await next(page);
  await expect(heading(page, '自分で払った社会保険料など')).toBeVisible();
  await next(page);

  await expect(heading(page, '確認とダウンロード')).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: '選んだ書類をまとめてダウンロード' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('年末調整_令和8年分.pdf');
  const bytes = new Uint8Array(await readFile((await download.path())!));
  expect(Buffer.from(bytes.subarray(0, 5)).toString()).toBe('%PDF-');

  const text = await pdfText(bytes);
  expect(text).toContain('株式会社テスト');
  expect(text).toContain('山田花子');
  expect(text).toContain('東京都千代田区千代田1-1');
  expect(text).toContain('テスト生命');
  expect(text).not.toContain('消す生命');
});

test('再読み込みしても入力が残る', async ({ page }) => {
  await freshStart(page);
  await next(page);
  await fill(page, '会社名 (給与の支払者の名称)', '株式会社のこる');
  await page.reload();
  await next(page);
  await expect(page.locator('main input').first()).toHaveValue('株式会社のこる');
});

test('PC 幅では節の一覧と控除のまとめが並ぶ', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC 幅だけ');
  await page.goto('./');
  await expect(page.locator('aside.hidden').getByText('控除のまとめ (参考)')).toBeVisible();
  await expect(page.locator('.drawer-side').getByText('基本情報', { exact: true })).toBeVisible();
});

test('フッターに 4 様式の出典を記載例の形で出し、横にはみ出さない', async ({ page }) => {
  await page.goto('./');
  const footer = page.locator('footer');
  for (const f of ['2026bun_01', '2027bun_01', '2026bun_06', '2026bun_04']) {
    const url = `https://www.nta.go.jp/taxes/tetsuzuki/shinsei/annai/gensen/pdf/${f}.pdf`;
    await expect(footer.getByRole('link', { name: url })).toHaveAttribute('href', url);
  }
  await expect(footer.getByText('「令和8年分 給与所得者の保険料控除申告書」(国税庁)')).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('未来の生年月日は範囲外として知らせる', async ({ page }) => {
  await freshStart(page);
  await next(page);
  await fill(page, '会社名 (給与の支払者の名称)', '株式会社テスト');
  await next(page);
  await expect(heading(page, 'あなた')).toBeVisible();
  await fill(page, '生年月日', '2030-01-01');
  await next(page);
  await expect(page.getByText(/あなたの生年月日が範囲外です/)).toBeVisible();
});

/** 回答を localStorage に入れて読み直し、メニューから節を開く */
async function seed(page: Page, answers: object) {
  await page.goto('./');
  await page.evaluate((a) => localStorage.setItem('nenmatsu-chouseisan/answers', JSON.stringify(a)), answers);
  await page.reload();
}
async function openStep(page: Page, title: string, isMobile: boolean) {
  if (isMobile) await page.getByLabel('メニュー').click();
  await page.locator('.drawer-side').getByRole('button', { name: title, exact: true }).click();
  await expect(heading(page, title)).toBeVisible();
}

const SEEDED = {
  schemaVersion: 1,
  taxYear: 2026,
  // 会社名を空にして、未入力がある状態にする
  company: { name: '', corporateNumber: '', address: '', taxOffice: '' },
  self: { name: '山田 花子', kana: 'ヤマダ ハナコ', birthDate: '1985-05-05', address: '東京都千代田区千代田1-1', disability: 'general' },
  income: { salaryRevenue: 5_000_000, otherIncome: 0 },
  spouse: { exists: true, name: '山田 太郎', kana: 'ヤマダ タロウ', birthDate: '1984-01-10', cohabiting: true, nonResident: false, income: { salaryRevenue: 0, otherIncome: 0 } },
  relatives: [
    { id: 'c1', name: '山田 一郎', kana: 'ヤマダ イチロウ', relationKind: 'child', relationLabel: '長男', birthDate: '2016-04-01', cohabiting: true },
    { id: 'b1', name: '山田 次郎', kana: 'ヤマダ ジロウ', relationKind: 'sibling', relationLabel: '弟', birthDate: '1985-01-10', cohabiting: false, address: '米国', nonResident: true },
  ],
  options: { isMainEmployer: true, includeMyNumber: false, submitFuyoR8: false },
};

test('未入力があっても 1 書類ずつは下書きとして作れ、手書きの案内と国外の親族の添付書類を出す', async ({ page, isMobile }) => {
  await seed(page, SEEDED);
  await openStep(page, '確認とダウンロード', isMobile);

  await expect(page.getByText(/「会社」に未入力または誤りがあります/)).toBeVisible();
  await expect(page.getByRole('button', { name: '選んだ書類をまとめてダウンロード' })).toBeDisabled();
  await expect(page.getByText('未入力の項目があります。下書きとして作成します').first()).toBeVisible();
  if (!isMobile) await expect(page.getByRole('button', { name: 'プレビュー' })).toBeEnabled();

  await expect(page.getByRole('heading', { name: '印刷後に手書きするもの' })).toBeVisible();
  await expect(page.getByText('障害者手帳の種類・交付年月日・等級などは、印刷後に手書きしてください')).toBeVisible();
  await expect(
    page.getByText('山田 次郎さんが留学・障害者・38万円以上の送金のどれに当たるかを、印刷後に扶養控除等申告書の欄に手書きしてください'),
  ).toBeVisible();
  await expect(page.getByText('親族関係書類', { exact: true })).toBeVisible();
  await expect(page.getByText('送金関係書類 (38万円以上の送金をした場合など)')).toBeVisible();

  const kiso = page.locator('.card-border', { hasText: '基礎控除申告書' });
  const [download] = await Promise.all([page.waitForEvent('download'), kiso.getByRole('button', { name: 'この書類だけダウンロード' }).click()]);
  expect(download.suggestedFilename()).toBe('年末調整_基礎控除申告書等_令和8年分.pdf');
  const text = await pdfText(new Uint8Array(await readFile((await download.path())!)));
  expect(text).toContain('山田花子');
});

test('夫婦で同じ子を扶養に入れない注意は、警告ではなくお知らせとして出す', async ({ page, isMobile }) => {
  test.skip(isMobile, '控除のまとめが常に見える PC 幅で確かめる');
  await seed(page, SEEDED);
  const notice = page.locator('aside.hidden .alert-info', { hasText: '同じ子どもを夫婦の両方で扶養に入れることはできません' });
  await expect(notice).toBeVisible();
  await expect(page.locator('aside.hidden .alert-warning', { hasText: '同じ子どもを夫婦の両方' })).toHaveCount(0);
});

test('親族の「あなたとの関係」は未選択で始まり、選ぶまで次へ進めない', async ({ page, isMobile }) => {
  await seed(page, { ...SEEDED, relatives: [] });
  await openStep(page, '扶養する親族', isMobile);
  await page.getByRole('button', { name: '親族を追加' }).click();
  const dialog = page.getByRole('dialog');
  const relation = dialog.locator('fieldset', { has: page.getByText('あなたとの関係', { exact: true }) }).locator('select');
  await expect(relation).toHaveValue('');
  await fill(page, '氏名', '山田 一郎', dialog);
  await fill(page, '生年月日', '2016-04-01', dialog);
  await dialog.getByRole('button', { name: '保存' }).click();
  await next(page);
  await expect(page.getByText('山田 一郎の「あなたとの関係」を選んでください')).toBeVisible();
});
