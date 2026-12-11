# 年末調整さん 実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 質問に答えると令和8年分の年末調整の申告書 (扶養控除等申告書 R8/R9、基礎控除・配偶者控除等の兼用申告書、保険料控除申告書) が国税庁様式に記入された PDF としてダウンロードできる静的 Web アプリを作る。

**Architecture:** Vue 3 の SPA。控除の計算と判定は `src/domain/` の純粋な TypeScript 関数で、回答データ `Answers` だけを入力にする。質問の流れは `src/flow/steps.ts` の定義データ。PDF は `src/forms/` で「回答 → 欄 ID と文字列」に変換し、pdf-lib で国税庁様式 PDF の座標に書き込む。サーバーは無く、データは localStorage と JSON ファイルだけ。

**Tech Stack:** Vue 3.5 / Vite 8 / TypeScript 6.0 / Tailwind CSS 4 + daisyUI 5 / pdf-lib 1.17 + @pdf-lib/fontkit / Vitest 5 / Playwright 1.66 / GitHub Pages

**設計書:** `docs/superpowers/specs/2026-12-11-nenmatsu-chouseisan-design.md` (以下「設計書」)。計算の表は設計書 5 章が正。

## Global Constraints

- リポジトリ: `C:\Users\ktake\code\personal\nenmatsu_chouseisan` (origin `https://github.com/kousuke-takeuchi/nenmatsu_chouseisan`)。作業ブランチは main で、push はユーザーの指示があるまでしない
- コミットメッセージに Claude の名義 (Co-Authored-By など) を入れない
- 画面は daisyUI の部品とクラスだけで組む。独自の CSS (色・角丸・影などの自前定義) を書かない。Tailwind のユーティリティは配置 (grid, flex, gap, padding, 幅, 表示切替) に限って使う
- スマホ優先で作り、`lg` (1024px) 以上は 3 列配置 (左: 節の一覧、中央: 質問、右: 控除のまとめ)
- 入力データを外部に送らない。`fetch` は自サイトの `templates/` と `fonts/` だけ
- 金額は円単位の整数 (`number`)。端数処理は設計書どおり (生命保険料・地震保険料・所得金額調整控除は 1 円未満切上げ、給与所得は表の式どおり切捨て)
- 年齢は「12 月 31 日時点」で判定し、1 月 1 日生まれはその前年末に 1 歳上がる (法律上の年齢計算)
- Vite の `base` は `/nenmatsu_chouseisan/`
- 画面の文言は日本語。絵文字は使わない
- テスト: `npm test` (Vitest) と `npm run e2e` (Playwright) がどちらも通ること

## ファイル構成

```
package.json, vite.config.ts, tsconfig.json, index.html, playwright.config.ts
.github/workflows/pages.yml
public/templates/   国税庁様式 PDF と SOURCES.md
public/fonts/       ipaexg.ttf とライセンス文
tools/dump-text.mjs        様式 PDF の文字と座標を書き出す (座標合わせ用)
tools/layout-proof.ts      欄の枠と ID を重ねた確認用 PDF を作る
src/main.ts, src/App.vue, src/style.css
src/domain/types.ts        回答データの型 (domain と model で共有)
src/domain/rules/r8.ts     令和8年分の表と定数
src/domain/age.ts          日付の解析、12/31 時点の年齢、和暦
src/domain/income.ts       給与所得、所得金額調整控除額、合計所得、基礎控除、区分Ⅰ
src/domain/spouse.ts       配偶者控除・配偶者特別控除
src/domain/relatives.ts    親族の区分、扶養控除・特定親族特別控除・障害者控除の額
src/domain/insurance.ts    生命保険料控除、地震保険料控除
src/domain/adjustment.ts   所得金額調整控除の要件
src/domain/deductions.ts   全体のまとめ (Summary)、警告、対象外の判定
src/model/answers.ts       空の Answers と一覧項目の作成
src/model/storage.ts       localStorage と JSON の読み書き
src/flow/validation.ts     マイナンバー、日付、必須の検査
src/flow/steps.ts          質問の定義と移動
src/forms/types.ts         Layout, Sheet, FormOutput
src/forms/fill.ts          欄へ値を入れる共通処理
src/forms/render.ts        pdf-lib での書き込み
src/forms/kiso.ts, hoken.ts, fuyo.ts   書類ごとの欄の値
src/forms/registry.ts      書類の一覧、PDF の組み立て
src/forms/layouts/*.json   欄の座標
src/ui/store.ts            画面の状態 (回答、現在の質問)
src/ui/fields/*.vue        入力部品
src/ui/layout/*.vue        画面の骨格、節の一覧、控除のまとめ
src/ui/steps/*.vue         質問ごとの画面
e2e/*.spec.ts              Playwright
```

---

### Task 1: 土台 (Vite + Vue + Tailwind + daisyUI + Vitest + Pages)

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/main.ts`, `src/App.vue`, `src/style.css`, `src/env.d.ts`, `src/smoke.test.ts`, `.gitignore`, `.github/workflows/pages.yml`

**Interfaces:**
- Produces: `npm test` (vitest run)、`npm run build` (vue-tsc + vite build)、`npm run dev`

- [ ] **Step 1: 設定ファイルを書く**

`package.json`:
```json
{
  "name": "nenmatsu-chouseisan",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vue-tsc --noEmit && vite build",
    "preview": "vite preview",
    "test": "vitest run",
    "e2e": "playwright test"
  }
}
```

`.gitignore`:
```
node_modules/
dist/
test-results/
playwright-report/
tools/out/
```

`vite.config.ts`:
```ts
/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: '/nenmatsu_chouseisan/',
  plugins: [vue(), tailwindcss()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
```

`tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "skipLibCheck": true,
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "types": ["vite/client", "node"],
    "jsx": "preserve"
  },
  "include": ["src/**/*.ts", "src/**/*.vue", "tools/**/*.ts", "vite.config.ts"]
}
```

`index.html`:
```html
<!doctype html>
<html lang="ja" data-theme="light">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>年末調整さん</title>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
```

`src/style.css`:
```css
@import "tailwindcss";
@plugin "daisyui";
```

`src/env.d.ts`:
```ts
declare module '*.vue' {
  import type { DefineComponent } from 'vue';
  const component: DefineComponent<object, object, unknown>;
  export default component;
}
```

`src/main.ts`:
```ts
import { createApp } from 'vue';
import App from './App.vue';
import './style.css';

createApp(App).mount('#app');
```

`src/App.vue` (Task 9 で置き換える仮の画面):
```vue
<template>
  <div class="navbar bg-base-100 shadow-sm">
    <span class="text-xl font-bold px-2">年末調整さん</span>
  </div>
  <main class="p-4"><button class="btn btn-primary">はじめる</button></main>
</template>
```

`src/smoke.test.ts`:
```ts
import { describe, it, expect } from 'vitest';

describe('smoke', () => {
  it('runs vitest', () => {
    expect(1 + 1).toBe(2);
  });
});
```

- [ ] **Step 2: 依存を入れる**

```bash
cd C:/Users/ktake/code/personal/nenmatsu_chouseisan
npm install vue pdf-lib @pdf-lib/fontkit
npm install -D vite @vitejs/plugin-vue typescript@~6.0.3 vue-tsc tailwindcss @tailwindcss/vite daisyui vitest @types/node @playwright/test pdfjs-dist tsx
```
TypeScript は 6.0 系に固定する (7 系はネイティブ版で vue-tsc が使う JS API が無いため)。

- [ ] **Step 3: 動くことを確かめる**

Run: `npm test` → `1 passed`
Run: `npm run build` → `dist/` ができ、エラーなし
Run: `npm run dev` を起動してブラウザで `http://localhost:5173/nenmatsu_chouseisan/` を開き、daisyUI の青いボタンが表示されることを確認して止める

- [ ] **Step 4: Pages の workflow を書く**

`.github/workflows/pages.yml`:
```yaml
name: pages
on:
  push:
    branches: [main]
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: pages
  cancel-in-progress: true
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 24
          cache: npm
      - run: npm ci
      - run: npm test
      - run: npm run build
      - uses: actions/configure-pages@v6
      - uses: actions/upload-pages-artifact@v5
        with:
          path: dist
  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v5
```

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "chore: Vite + Vue + Tailwind/daisyUI + Vitest の土台と Pages の workflow"
```

---

### Task 2: 回答データの型と年齢・和暦

**Files:**
- Create: `src/domain/types.ts`, `src/domain/age.ts`, `src/domain/age.test.ts`
- Delete: `src/smoke.test.ts`

**Interfaces:**
- Produces:
  - `types.ts` の全型 (下のコード)
  - `parseYmd(s: string): { y: number; m: number; d: number } | null`
  - `ageAtYearEnd(birthDate: string, year: number): number | null`
  - `type EraCode = 'M' | 'T' | 'S' | 'H' | 'R'`
  - `toWareki(date: string): { era: EraCode; eraName: string; year: number; month: number; day: number } | null`

- [ ] **Step 1: 型を書く**

`src/domain/types.ts`:
```ts
export type Yen = number;
export type Disability = 'none' | 'general' | 'special';
export type RelationKind =
  | 'child' | 'grandchild' | 'parent' | 'grandparent'
  | 'spouseParent' | 'spouseGrandparent' | 'sibling' | 'other';

/** 給与収入と、給与以外の所得 (所得金額。収入ではない) の見込み */
export interface IncomeEstimate {
  salaryRevenue: Yen;
  otherIncome: Yen;
}

export interface PersonBase {
  name: string;
  kana: string;
  /** YYYY-MM-DD。未入力は '' */
  birthDate: string;
  /** 12 桁の数字。未入力は '' */
  myNumber: string;
}

export interface CompanyInfo {
  name: string;
  corporateNumber: string;
  address: string;
  taxOffice: string;
}

export interface SelfInfo extends PersonBase {
  postalCode: string;
  address: string;
  householderName: string;
  householderRelation: string;
  disability: Disability;
  widowStatus: 'none' | 'widow' | 'singleParent';
  workingStudent: boolean;
}

export interface SpouseInfo extends PersonBase {
  exists: boolean;
  cohabiting: boolean;
  /** 別居している場合の住所 */
  address: string;
  nonResident: boolean;
  income: IncomeEstimate;
  disability: Disability;
}

export interface Relative extends PersonBase {
  id: string;
  relationKind: RelationKind;
  /** 申告書に書く続柄 (例: 長男、母) */
  relationLabel: string;
  cohabiting: boolean;
  address: string;
  nonResident: boolean;
  income: IncomeEstimate;
  disability: Disability;
  /** 令和8年中の異動の内容 (例: 令和8年5月 出生)。無ければ '' */
  changeNote: string;
}

export interface LifePolicy {
  id: string;
  company: string;
  kind: string;
  period: string;
  holderName: string;
  beneficiaryName: string;
  beneficiaryRelation: string;
  era: 'new' | 'old';
  category: 'general' | 'care' | 'pension';
  paid: Yen;
  /** 個人年金の支払開始日 (YYYY-MM-DD) */
  pensionStartDate: string;
}

export interface EarthquakePolicy {
  id: string;
  company: string;
  kind: string;
  period: string;
  holderName: string;
  /** 保険の目的 (例: 家屋) */
  object: string;
  /** 所在地 */
  location: string;
  type: 'earthquake' | 'oldLongTerm';
  paid: Yen;
}

export interface SocialInsurance {
  id: string;
  /** 種類 (例: 国民年金保険料) */
  kind: string;
  payee: string;
  /** 負担することになっている人の氏名 */
  burdenName: string;
  burdenRelation: string;
  paid: Yen;
}

export interface SmallBusiness {
  smeMutual: Yen;
  dcCorporate: Yen;
  ideco: Yen;
  disabilityMutual: Yen;
}

export interface Options {
  /** この会社が主たる給与の支払者 (扶養控除等申告書をここに出す) か */
  isMainEmployer: boolean;
  includeMyNumber: boolean;
  /** 令和8年分の扶養控除等申告書を出すか。null は未回答 */
  submitFuyoR8: boolean | null;
}

export interface Answers {
  schemaVersion: 1;
  taxYear: 2026;
  company: CompanyInfo;
  self: SelfInfo;
  income: IncomeEstimate;
  spouse: SpouseInfo;
  relatives: Relative[];
  lifePolicies: LifePolicy[];
  earthquakePolicies: EarthquakePolicy[];
  socialInsurances: SocialInsurance[];
  smallBusiness: SmallBusiness;
  options: Options;
}
```

- [ ] **Step 2: 年齢と和暦の失敗するテストを書く**

`src/domain/age.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { parseYmd, ageAtYearEnd, toWareki } from './age';

describe('parseYmd', () => {
  it('正しい日付を分解する', () => {
    expect(parseYmd('2004-01-02')).toEqual({ y: 2004, m: 1, d: 2 });
  });
  it('存在しない日付と形式違いは null', () => {
    expect(parseYmd('2026-02-30')).toBeNull();
    expect(parseYmd('2026/01/01')).toBeNull();
    expect(parseYmd('')).toBeNull();
  });
});

describe('ageAtYearEnd (令和8年 = 2026)', () => {
  it.each([
    ['2011-01-01', 16], // 平成23年1月1日以前 → 16歳以上
    ['2011-01-02', 15],
    ['2008-01-01', 19], // 特定扶養の下限
    ['2008-01-02', 18],
    ['2004-01-02', 22], // 特定扶養の上限、23歳未満
    ['2004-01-01', 23],
    ['1957-01-01', 70], // 昭和32年1月1日以前 → 70歳以上
    ['1957-01-02', 69],
  ])('%s 生まれは %i 歳', (birth, age) => {
    expect(ageAtYearEnd(birth, 2026)).toBe(age);
  });
  it('不正な日付は null', () => {
    expect(ageAtYearEnd('', 2026)).toBeNull();
  });
});

describe('toWareki', () => {
  it.each([
    ['2004-01-02', 'H', '平成', 16],
    ['1989-01-07', 'S', '昭和', 64],
    ['1989-01-08', 'H', '平成', 1],
    ['2019-04-30', 'H', '平成', 31],
    ['2019-05-01', 'R', '令和', 1],
    ['1926-12-25', 'S', '昭和', 1],
    ['1926-12-24', 'T', '大正', 15],
  ])('%s → %s%i', (date, era, eraName, year) => {
    const w = toWareki(date);
    expect(w).toMatchObject({ era, eraName, year });
  });
  it('月日をそのまま返す', () => {
    expect(toWareki('2004-01-02')).toMatchObject({ month: 1, day: 2 });
  });
});
```

- [ ] **Step 3: 失敗を確かめる**

Run: `npx vitest run src/domain/age.test.ts` → FAIL (Cannot find module './age')

- [ ] **Step 4: 実装する**

`src/domain/age.ts`:
```ts
export function parseYmd(s: string): { y: number; m: number; d: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return { y, m: mo, d };
}

/** その年の 12 月 31 日時点の年齢。誕生日の前日に年をとるため、1 月 1 日生まれは 1 歳上になる */
export function ageAtYearEnd(birthDate: string, year: number): number | null {
  const p = parseYmd(birthDate);
  if (!p) return null;
  return year - p.y + (p.m === 1 && p.d === 1 ? 1 : 0);
}

export type EraCode = 'M' | 'T' | 'S' | 'H' | 'R';

const ERAS: { code: EraCode; name: string; start: string }[] = [
  { code: 'R', name: '令和', start: '2019-05-01' },
  { code: 'H', name: '平成', start: '1989-01-08' },
  { code: 'S', name: '昭和', start: '1926-12-25' },
  { code: 'T', name: '大正', start: '1912-07-30' },
  { code: 'M', name: '明治', start: '1868-01-25' },
];

export function toWareki(
  date: string,
): { era: EraCode; eraName: string; year: number; month: number; day: number } | null {
  const p = parseYmd(date);
  if (!p) return null;
  for (const e of ERAS) {
    if (date >= e.start) {
      return { era: e.code, eraName: e.name, year: p.y - Number(e.start.slice(0, 4)) + 1, month: p.m, day: p.d };
    }
  }
  return null;
}
```

- [ ] **Step 5: 通ることを確かめる**

Run: `rm src/smoke.test.ts && npx vitest run src/domain/age.test.ts` → all passed

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat(domain): 回答データの型、12/31 時点の年齢と和暦"
```

---

### Task 3: 令和8年分の表と、給与所得・合計所得・基礎控除

**Files:**
- Create: `src/domain/rules/r8.ts`, `src/domain/income.ts`, `src/domain/income.test.ts`

**Interfaces:**
- Consumes: `IncomeEstimate`, `Yen` (Task 2)
- Produces:
  - `R8` (下のコードの定数一式)
  - `salaryIncome(revenue: Yen): Yen`
  - `incomeAdjustmentAmount(revenue: Yen, eligible: boolean): Yen`
  - `totalIncome(est: IncomeEstimate, adjustment?: Yen): Yen`
  - `basicDeduction(total: Yen): Yen`
  - `type Kubun1 = 'A' | 'B' | 'C'`、`kubun1(total: Yen): Kubun1 | null`

- [ ] **Step 1: 表を書く** (数値は設計書 5 章)

`src/domain/rules/r8.ts`:
```ts
/** 上限 (以下) と値の組。最後は Infinity */
export interface Bracket<T> {
  upTo: number;
  value: T;
}

export interface AbcRow {
  upTo: number;
  a: number;
  b: number;
  c: number;
}

export const R8 = {
  taxYear: 2026,
  basicDeduction: [
    { upTo: 4_890_000, value: 1_040_000 },
    { upTo: 6_550_000, value: 670_000 },
    { upTo: 23_500_000, value: 620_000 },
    { upTo: 24_000_000, value: 480_000 },
    { upTo: 24_500_000, value: 320_000 },
    { upTo: 25_000_000, value: 160_000 },
    { upTo: Infinity, value: 0 },
  ] as Bracket<number>[],
  /** 扶養親族・同一生計配偶者の合計所得の上限 */
  dependentIncomeLimit: 620_000,
  /** 改正前の上限。令和8年分の扶養控除等申告書を出し直すべきかの判定に使う */
  oldDependentIncomeLimit: 580_000,
  /** 配偶者控除を受けられる本人の合計所得の上限 */
  spouseSelfIncomeLimit: 10_000_000,
  spouseDeduction: {
    elderly: { a: 480_000, b: 320_000, c: 160_000 },
    normal: { a: 380_000, b: 260_000, c: 130_000 },
  },
  /** 配偶者特別控除。62万円超から */
  spouseSpecialTable: [
    { upTo: 950_000, a: 380_000, b: 260_000, c: 130_000 },
    { upTo: 1_000_000, a: 360_000, b: 240_000, c: 120_000 },
    { upTo: 1_050_000, a: 310_000, b: 210_000, c: 110_000 },
    { upTo: 1_100_000, a: 260_000, b: 180_000, c: 90_000 },
    { upTo: 1_150_000, a: 210_000, b: 140_000, c: 70_000 },
    { upTo: 1_200_000, a: 160_000, b: 110_000, c: 60_000 },
    { upTo: 1_250_000, a: 110_000, b: 80_000, c: 40_000 },
    { upTo: 1_300_000, a: 60_000, b: 40_000, c: 20_000 },
    { upTo: 1_330_000, a: 30_000, b: 20_000, c: 10_000 },
  ] as AbcRow[],
  /** 特定親族特別控除。62万円超から */
  tokuteiShinzokuTable: [
    { upTo: 850_000, value: 630_000 },
    { upTo: 900_000, value: 610_000 },
    { upTo: 950_000, value: 510_000 },
    { upTo: 1_000_000, value: 410_000 },
    { upTo: 1_050_000, value: 310_000 },
    { upTo: 1_100_000, value: 210_000 },
    { upTo: 1_150_000, value: 110_000 },
    { upTo: 1_200_000, value: 60_000 },
    { upTo: 1_230_000, value: 30_000 },
  ] as Bracket<number>[],
  personal: {
    ippan: 380_000,
    tokutei: 630_000,
    rojin: 480_000,
    dokyoRoshin: 580_000,
    disabled: 270_000,
    specialDisabled: 400_000,
    cohabitingSpecialDisabled: 750_000,
    widow: 270_000,
    singleParent: 350_000,
    workingStudent: 270_000,
  },
  widowSelfIncomeLimit: 5_000_000,
  workingStudentIncomeLimit: 890_000,
  workingStudentOtherIncomeLimit: 100_000,
  incomeAdjustment: { threshold: 8_500_000, cap: 10_000_000, max: 150_000 },
  /** 年末調整の対象となる給与収入の上限 */
  yearEndAdjustmentRevenueLimit: 20_000_000,
  age: { minDependent: 16, tokuteiFrom: 19, tokuteiTo: 22, under: 23, elderly: 70 },
} as const;
```

- [ ] **Step 2: 失敗するテストを書く**

`src/domain/income.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { salaryIncome, incomeAdjustmentAmount, totalIncome, basicDeduction, kubun1 } from './income';

describe('salaryIncome (令和8年分)', () => {
  it.each([
    [0, 0],
    [740_999, 0],
    [741_000, 1_000],
    [1_360_000, 620_000], // 扶養の上限 62万円に当たる給与収入
    [2_190_999, 1_450_999],
    [2_191_000, 1_451_000],
    [2_192_999, 1_451_000],
    [2_193_000, 1_453_000],
    [2_196_000, 1_456_000],
    [2_199_999, 1_456_000],
    [2_200_000, 1_460_000],
    [2_384_000, 1_588_800], // 冊子の表で確認した値
    [3_599_999, 2_437_200],
    [3_600_000, 2_440_000],
    [6_276_000, 4_580_800], // 冊子の表で確認した値
    [6_599_999, 4_836_800],
    [6_600_000, 4_840_000],
    [8_499_999, 6_549_999],
    [8_500_000, 6_550_000],
    [10_000_000, 8_050_000],
  ])('収入 %i → 所得 %i', (rev, inc) => {
    expect(salaryIncome(rev)).toBe(inc);
  });
});

describe('incomeAdjustmentAmount', () => {
  it('要件を満たさなければ 0', () => {
    expect(incomeAdjustmentAmount(9_000_000, false)).toBe(0);
  });
  it('850万円以下は 0', () => {
    expect(incomeAdjustmentAmount(8_500_000, true)).toBe(0);
  });
  it('(収入 - 850万円) × 10%、1円未満切上げ', () => {
    expect(incomeAdjustmentAmount(8_765_432, true)).toBe(26_544);
  });
  it('1,000万円を超える分は数えず最大 15万円', () => {
    expect(incomeAdjustmentAmount(12_000_000, true)).toBe(150_000);
  });
});

describe('totalIncome', () => {
  it('給与所得 - 調整控除 + 給与以外の所得', () => {
    expect(totalIncome({ salaryRevenue: 9_000_000, otherIncome: 100_000 }, 50_000)).toBe(7_050_000 - 50_000 + 100_000);
  });
  it('負にならない', () => {
    expect(totalIncome({ salaryRevenue: 0, otherIncome: -5 })).toBe(0);
  });
});

describe('basicDeduction', () => {
  it.each([
    [0, 1_040_000],
    [4_890_000, 1_040_000],
    [4_890_001, 670_000],
    [6_550_000, 670_000],
    [6_550_001, 620_000],
    [23_500_000, 620_000],
    [23_500_001, 480_000],
    [24_000_001, 320_000],
    [24_500_001, 160_000],
    [25_000_000, 160_000],
    [25_000_001, 0],
  ])('合計所得 %i → %i', (total, ded) => {
    expect(basicDeduction(total)).toBe(ded);
  });
});

describe('kubun1', () => {
  it.each([
    [9_000_000, 'A'],
    [9_000_001, 'B'],
    [9_500_000, 'B'],
    [9_500_001, 'C'],
    [10_000_000, 'C'],
    [10_000_001, null],
  ])('%i → %s', (total, k) => {
    expect(kubun1(total)).toBe(k);
  });
});
```

- [ ] **Step 3: 失敗を確かめる**

Run: `npx vitest run src/domain/income.test.ts` → FAIL (Cannot find module './income')

- [ ] **Step 4: 実装する**

`src/domain/income.ts`:
```ts
import { R8 } from './rules/r8';
import type { IncomeEstimate, Yen } from './types';

/** 給与所得控除後の給与等の金額 (令和8年分) */
export function salaryIncome(revenue: Yen): Yen {
  const a = Math.max(0, Math.floor(revenue));
  if (a < 741_000) return 0;
  if (a < 2_191_000) return a - 740_000;
  if (a < 2_193_000) return 1_451_000;
  if (a < 2_196_000) return 1_453_000;
  if (a < 2_200_000) return 1_456_000;
  if (a < 6_600_000) {
    const b = Math.floor(a / 4 / 1000) * 1000;
    // b は 1000 の倍数なので整数演算で誤差が出ない
    return a < 3_600_000 ? (b * 28) / 10 - 80_000 : (b * 32) / 10 - 440_000;
  }
  if (a < 8_500_000) return Math.floor((a * 9) / 10) - 1_100_000;
  return a - 1_950_000;
}

export function incomeAdjustmentAmount(revenue: Yen, eligible: boolean): Yen {
  const { threshold, cap, max } = R8.incomeAdjustment;
  if (!eligible || revenue <= threshold) return 0;
  return Math.min(max, Math.ceil((Math.min(revenue, cap) - threshold) / 10));
}

export function totalIncome(est: IncomeEstimate, adjustment: Yen = 0): Yen {
  return Math.max(0, salaryIncome(est.salaryRevenue) - adjustment) + Math.max(0, est.otherIncome);
}

export function basicDeduction(total: Yen): Yen {
  for (const b of R8.basicDeduction) if (total <= b.upTo) return b.value;
  return 0;
}

export type Kubun1 = 'A' | 'B' | 'C';

export function kubun1(total: Yen): Kubun1 | null {
  if (total <= 9_000_000) return 'A';
  if (total <= 9_500_000) return 'B';
  if (total <= R8.spouseSelfIncomeLimit) return 'C';
  return null;
}
```

- [ ] **Step 5: 通ることを確かめる**

Run: `npx vitest run src/domain/income.test.ts` → all passed

- [ ] **Step 6: Commit**

```bash
git add src/domain
git commit -m "feat(domain): 令和8年分の表、給与所得・合計所得・基礎控除"
```

---

### Task 4: 配偶者控除と親族の区分

**Files:**
- Create: `src/domain/spouse.ts`, `src/domain/spouse.test.ts`, `src/domain/relatives.ts`, `src/domain/relatives.test.ts`

**Interfaces:**
- Consumes: `R8`, `kubun1`, `totalIncome`, `ageAtYearEnd`, `Relative`, `Disability`
- Produces:
  - `type Kubun2 = '①' | '②' | '③' | '④'`
  - `interface SpouseResult { kind: 'deduction' | 'special' | null; kubun2: Kubun2 | null; amount: Yen; sameLivelihood: boolean }`
  - `spouseDeduction(selfTotal: Yen, spouseTotal: Yen, spouseAge: number): SpouseResult`
  - `type RelativeClass = 'nensho' | 'ippan' | 'tokutei' | 'rojin' | 'dokyoRoshin' | 'tokuteiShinzoku' | 'excluded'`
  - `DEPENDENT_CLASSES: readonly RelativeClass[]` (扶養親族に当たる区分)
  - `interface RelativeResult { id: string; age: number | null; total: Yen; cls: RelativeClass; dependentDeduction: Yen; tokuteiShinzokuDeduction: Yen; disabilityDeduction: Yen }`
  - `classifyRelative(r: Relative, year: number): RelativeResult`
  - `tokuteiShinzokuDeduction(total: Yen): Yen`
  - `disabilityDeduction(d: Disability, cohabiting: boolean): Yen`

- [ ] **Step 1: 失敗するテストを書く**

`src/domain/spouse.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { spouseDeduction } from './spouse';

describe('spouseDeduction', () => {
  it('配偶者 62万円以下・70歳未満・本人 A → 配偶者控除 38万円 ②', () => {
    expect(spouseDeduction(5_000_000, 620_000, 40)).toEqual({ kind: 'deduction', kubun2: '②', amount: 380_000, sameLivelihood: true });
  });
  it('70歳以上 → ① 老人、本人 B なら 32万円', () => {
    expect(spouseDeduction(9_200_000, 0, 70)).toEqual({ kind: 'deduction', kubun2: '①', amount: 320_000, sameLivelihood: true });
  });
  it('62万円超 95万円以下 → ③ 配偶者特別控除、本人 C なら 13万円', () => {
    expect(spouseDeduction(9_600_000, 620_001, 40)).toEqual({ kind: 'special', kubun2: '③', amount: 130_000, sameLivelihood: false });
  });
  it.each([
    [950_001, 360_000],
    [1_000_000, 360_000],
    [1_000_001, 310_000],
    [1_250_001, 60_000],
    [1_330_000, 30_000],
    [1_330_001, 0],
  ])('配偶者 %i → 本人 A で %i', (spouseTotal, amount) => {
    expect(spouseDeduction(4_000_000, spouseTotal, 40).amount).toBe(amount);
  });
  it('本人 1,000万円超は受けられない', () => {
    expect(spouseDeduction(10_000_001, 0, 40)).toEqual({ kind: null, kubun2: null, amount: 0, sameLivelihood: true });
  });
});
```

`src/domain/relatives.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { classifyRelative, tokuteiShinzokuDeduction, disabilityDeduction } from './relatives';
import type { Relative } from './types';

function rel(over: Partial<Relative>): Relative {
  return {
    id: 'r1', name: '山田 太郎', kana: 'ヤマダ タロウ', birthDate: '2000-06-01', myNumber: '',
    relationKind: 'child', relationLabel: '長男', cohabiting: true, address: '', nonResident: false,
    income: { salaryRevenue: 0, otherIncome: 0 }, disability: 'none', changeNote: '',
    ...over,
  };
}

describe('classifyRelative (2026)', () => {
  it('16歳未満は年少 (控除 0)', () => {
    expect(classifyRelative(rel({ birthDate: '2015-04-01' }), 2026)).toMatchObject({ cls: 'nensho', dependentDeduction: 0, age: 11 });
  });
  it('16-18歳は一般 38万円', () => {
    expect(classifyRelative(rel({ birthDate: '2010-04-01' }), 2026)).toMatchObject({ cls: 'ippan', dependentDeduction: 380_000 });
  });
  it('19-22歳で所得 62万円以下は特定扶養 63万円', () => {
    expect(classifyRelative(rel({ birthDate: '2005-04-01', income: { salaryRevenue: 1_360_000, otherIncome: 0 } }), 2026))
      .toMatchObject({ cls: 'tokutei', total: 620_000, dependentDeduction: 630_000 });
  });
  it('19-22歳で所得 62万円超 123万円以下は特定親族', () => {
    expect(classifyRelative(rel({ birthDate: '2005-04-01', income: { salaryRevenue: 1_500_000, otherIncome: 0 } }), 2026))
      .toMatchObject({ cls: 'tokuteiShinzoku', total: 760_000, dependentDeduction: 0, tokuteiShinzokuDeduction: 630_000 });
  });
  it('70歳以上の同居の父母は同居老親等 58万円', () => {
    expect(classifyRelative(rel({ birthDate: '1950-04-01', relationKind: 'parent', relationLabel: '父' }), 2026))
      .toMatchObject({ cls: 'dokyoRoshin', dependentDeduction: 580_000 });
  });
  it('70歳以上で別居、または直系尊属でなければ老人扶養 48万円', () => {
    expect(classifyRelative(rel({ birthDate: '1950-04-01', relationKind: 'parent', cohabiting: false }), 2026).cls).toBe('rojin');
    expect(classifyRelative(rel({ birthDate: '1950-04-01', relationKind: 'sibling' }), 2026).cls).toBe('rojin');
  });
  it('所得が多ければ対象外', () => {
    expect(classifyRelative(rel({ birthDate: '1990-04-01', income: { salaryRevenue: 1_360_001, otherIncome: 0 } }), 2026))
      .toMatchObject({ cls: 'excluded', dependentDeduction: 0 });
  });
  it('扶養親族の同居特別障害者は 75万円', () => {
    expect(classifyRelative(rel({ birthDate: '1990-04-01', disability: 'special' }), 2026).disabilityDeduction).toBe(750_000);
  });
  it('年少扶養親族の障害者控除も受けられる', () => {
    expect(classifyRelative(rel({ birthDate: '2015-04-01', disability: 'general' }), 2026).disabilityDeduction).toBe(270_000);
  });
  it('特定親族には障害者控除が無い', () => {
    expect(classifyRelative(rel({ birthDate: '2005-04-01', disability: 'general', income: { salaryRevenue: 1_500_000, otherIncome: 0 } }), 2026).disabilityDeduction).toBe(0);
  });
  it('生年月日が無ければ対象外', () => {
    expect(classifyRelative(rel({ birthDate: '' }), 2026)).toMatchObject({ cls: 'excluded', age: null });
  });
});

describe('tokuteiShinzokuDeduction', () => {
  it.each([
    [620_000, 0],
    [620_001, 630_000],
    [850_000, 630_000],
    [850_001, 610_000],
    [1_200_001, 30_000],
    [1_230_000, 30_000],
    [1_230_001, 0],
  ])('%i → %i', (total, ded) => {
    expect(tokuteiShinzokuDeduction(total)).toBe(ded);
  });
});

describe('disabilityDeduction', () => {
  it.each([
    ['none', true, 0],
    ['general', false, 270_000],
    ['special', false, 400_000],
    ['special', true, 750_000],
  ] as const)('%s 同居=%s → %i', (d, cohab, ded) => {
    expect(disabilityDeduction(d, cohab)).toBe(ded);
  });
});
```

- [ ] **Step 2: 失敗を確かめる**

Run: `npx vitest run src/domain/spouse.test.ts src/domain/relatives.test.ts` → FAIL (module not found)

- [ ] **Step 3: 実装する**

`src/domain/spouse.ts`:
```ts
import { R8 } from './rules/r8';
import { kubun1 } from './income';
import type { Yen } from './types';

export type Kubun2 = '①' | '②' | '③' | '④';

export interface SpouseResult {
  kind: 'deduction' | 'special' | null;
  kubun2: Kubun2 | null;
  amount: Yen;
  /** 同一生計配偶者 (合計所得 62万円以下) か */
  sameLivelihood: boolean;
}

export function spouseDeduction(selfTotal: Yen, spouseTotal: Yen, spouseAge: number): SpouseResult {
  const sameLivelihood = spouseTotal <= R8.dependentIncomeLimit;
  const k = kubun1(selfTotal);
  if (!k) return { kind: null, kubun2: null, amount: 0, sameLivelihood };
  const col = k === 'A' ? 'a' : k === 'B' ? 'b' : 'c';
  if (sameLivelihood) {
    const elderly = spouseAge >= R8.age.elderly;
    const row = elderly ? R8.spouseDeduction.elderly : R8.spouseDeduction.normal;
    return { kind: 'deduction', kubun2: elderly ? '①' : '②', amount: row[col], sameLivelihood };
  }
  for (const row of R8.spouseSpecialTable) {
    if (spouseTotal <= row.upTo) {
      return { kind: 'special', kubun2: row.upTo <= 950_000 ? '③' : '④', amount: row[col], sameLivelihood };
    }
  }
  return { kind: null, kubun2: null, amount: 0, sameLivelihood };
}
```

`src/domain/relatives.ts`:
```ts
import { R8 } from './rules/r8';
import { ageAtYearEnd } from './age';
import { totalIncome } from './income';
import type { Disability, Relative, RelationKind, Yen } from './types';

export type RelativeClass = 'nensho' | 'ippan' | 'tokutei' | 'rojin' | 'dokyoRoshin' | 'tokuteiShinzoku' | 'excluded';

/** 扶養親族に当たる区分 (年少を含む) */
export const DEPENDENT_CLASSES: readonly RelativeClass[] = ['nensho', 'ippan', 'tokutei', 'rojin', 'dokyoRoshin'];

const LINEAL_ASCENDANTS: readonly RelationKind[] = ['parent', 'grandparent', 'spouseParent', 'spouseGrandparent'];

export interface RelativeResult {
  id: string;
  age: number | null;
  total: Yen;
  cls: RelativeClass;
  dependentDeduction: Yen;
  tokuteiShinzokuDeduction: Yen;
  disabilityDeduction: Yen;
}

export function tokuteiShinzokuDeduction(total: Yen): Yen {
  if (total <= R8.dependentIncomeLimit) return 0;
  for (const r of R8.tokuteiShinzokuTable) if (total <= r.upTo) return r.value;
  return 0;
}

export function disabilityDeduction(d: Disability, cohabiting: boolean): Yen {
  if (d === 'general') return R8.personal.disabled;
  if (d === 'special') return cohabiting ? R8.personal.cohabitingSpecialDisabled : R8.personal.specialDisabled;
  return 0;
}

function classOf(r: Relative, age: number, total: Yen): RelativeClass {
  const a = R8.age;
  if (total <= R8.dependentIncomeLimit) {
    if (age < a.minDependent) return 'nensho';
    if (age >= a.elderly) return LINEAL_ASCENDANTS.includes(r.relationKind) && r.cohabiting ? 'dokyoRoshin' : 'rojin';
    if (age >= a.tokuteiFrom && age <= a.tokuteiTo) return 'tokutei';
    return 'ippan';
  }
  if (age >= a.tokuteiFrom && age <= a.tokuteiTo && tokuteiShinzokuDeduction(total) > 0) return 'tokuteiShinzoku';
  return 'excluded';
}

const DEPENDENT_AMOUNT: Record<RelativeClass, Yen> = {
  nensho: 0,
  ippan: R8.personal.ippan,
  tokutei: R8.personal.tokutei,
  rojin: R8.personal.rojin,
  dokyoRoshin: R8.personal.dokyoRoshin,
  tokuteiShinzoku: 0,
  excluded: 0,
};

export function classifyRelative(r: Relative, year: number): RelativeResult {
  const age = ageAtYearEnd(r.birthDate, year);
  const total = totalIncome(r.income);
  if (age === null) {
    return { id: r.id, age, total, cls: 'excluded', dependentDeduction: 0, tokuteiShinzokuDeduction: 0, disabilityDeduction: 0 };
  }
  const cls = classOf(r, age, total);
  const isDependent = DEPENDENT_CLASSES.includes(cls);
  return {
    id: r.id,
    age,
    total,
    cls,
    dependentDeduction: DEPENDENT_AMOUNT[cls],
    tokuteiShinzokuDeduction: cls === 'tokuteiShinzoku' ? tokuteiShinzokuDeduction(total) : 0,
    disabilityDeduction: isDependent ? disabilityDeduction(r.disability, r.cohabiting) : 0,
  };
}
```

- [ ] **Step 4: 通ることを確かめる**

Run: `npx vitest run src/domain` → all passed

- [ ] **Step 5: Commit**

```bash
git add src/domain
git commit -m "feat(domain): 配偶者控除・配偶者特別控除と親族の区分"
```

---

### Task 5: 生命保険料控除と地震保険料控除

**Files:**
- Create: `src/domain/insurance.ts`, `src/domain/insurance.test.ts`

**Interfaces:**
- Consumes: `LifePolicy`, `EarthquakePolicy`, `Yen`
- Produces:
  - `formulaNew(paid: Yen): Yen` (式Ⅰ)、`formulaNewU23(paid: Yen): Yen` (式Ⅱ)、`formulaOld(paid: Yen): Yen` (式Ⅲ)、`formulaOldLongTerm(paid: Yen): Yen`
  - `interface LifeCategoryResult { newSum: Yen; oldSum: Yen; newDed: Yen; oldDed: Yen; amount: Yen }`
  - `interface LifeResult { general: LifeCategoryResult; care: LifeCategoryResult; pension: LifeCategoryResult; total: Yen }`
  - `lifeInsuranceDeduction(policies: LifePolicy[], hasUnder23Dependent: boolean): LifeResult`
  - `interface EarthquakeResult { eqSum: Yen; oldSum: Yen; amount: Yen }`
  - `earthquakeDeduction(policies: EarthquakePolicy[]): EarthquakeResult`

- [ ] **Step 1: 失敗するテストを書く**

`src/domain/insurance.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import {
  formulaNew, formulaNewU23, formulaOld, formulaOldLongTerm,
  lifeInsuranceDeduction, earthquakeDeduction,
} from './insurance';
import type { LifePolicy, EarthquakePolicy } from './types';

function life(over: Partial<LifePolicy>): LifePolicy {
  return {
    id: 'l', company: 'A生命', kind: '終身', period: '終身', holderName: '本人', beneficiaryName: '妻',
    beneficiaryRelation: '妻', era: 'new', category: 'general', paid: 0, pensionStartDate: '', ...over,
  };
}
function eq(over: Partial<EarthquakePolicy>): EarthquakePolicy {
  return { id: 'e', company: 'B損保', kind: '地震', period: '1年', holderName: '本人', object: '家屋', location: '', type: 'earthquake', paid: 0, ...over };
}

describe('式', () => {
  it.each([
    [20_000, 20_000], [20_001, 20_001], [40_000, 30_000], [40_001, 30_001], [80_000, 40_000], [80_001, 40_000],
  ])('式Ⅰ %i → %i (1円未満切上げ)', (p, d) => expect(formulaNew(p)).toBe(d));
  it.each([
    [30_000, 30_000], [60_000, 45_000], [120_000, 60_000], [200_000, 60_000],
  ])('式Ⅱ %i → %i', (p, d) => expect(formulaNewU23(p)).toBe(d));
  it.each([
    [25_000, 25_000], [50_000, 37_500], [50_001, 37_501], [100_000, 50_000], [100_001, 50_000],
  ])('式Ⅲ %i → %i', (p, d) => expect(formulaOld(p)).toBe(d));
  it.each([
    [10_000, 10_000], [10_001, 10_001], [20_000, 15_000], [30_000, 15_000],
  ])('旧長期損害 %i → %i', (p, d) => expect(formulaOldLongTerm(p)).toBe(d));
});

describe('lifeInsuranceDeduction', () => {
  it('新だけ', () => {
    const r = lifeInsuranceDeduction([life({ paid: 100_000 })], false);
    expect(r.general).toEqual({ newSum: 100_000, oldSum: 0, newDed: 40_000, oldDed: 0, amount: 40_000 });
  });
  it('新と旧の両方: 合計は 4万円が上限、旧だけの方が大きければ旧', () => {
    const r1 = lifeInsuranceDeduction([life({ paid: 30_000 }), life({ era: 'old', paid: 30_000 })], false);
    expect(r1.general.amount).toBe(40_000); // 25,000 + 27,500 → 上限 40,000
    const r2 = lifeInsuranceDeduction([life({ paid: 10_000 }), life({ era: 'old', paid: 120_000 })], false);
    expect(r2.general.amount).toBe(50_000); // 旧だけで 50,000
  });
  it('23歳未満の扶養親族がいれば一般の新は式Ⅱ、合計上限 6万円', () => {
    const r = lifeInsuranceDeduction([life({ paid: 200_000 })], true);
    expect(r.general.amount).toBe(60_000);
    const r2 = lifeInsuranceDeduction([life({ paid: 60_000 }), life({ era: 'old', paid: 60_000 })], true);
    expect(r2.general.amount).toBe(60_000); // 45,000 + 40,000 → 上限 60,000
  });
  it('介護医療は式Ⅰだけ、個人年金は新旧', () => {
    const r = lifeInsuranceDeduction([
      life({ category: 'care', paid: 100_000 }),
      life({ category: 'pension', era: 'old', paid: 100_000 }),
    ], false);
    expect(r.care.amount).toBe(40_000);
    expect(r.pension.amount).toBe(50_000);
  });
  it('3区分の合計は 12万円が上限', () => {
    const r = lifeInsuranceDeduction([
      life({ paid: 200_000 }),
      life({ category: 'care', paid: 200_000 }),
      life({ category: 'pension', era: 'old', paid: 200_000 }),
    ], true);
    expect(r.general.amount + r.care.amount + r.pension.amount).toBe(150_000);
    expect(r.total).toBe(120_000);
  });
});

describe('earthquakeDeduction', () => {
  it('地震保険料は全額、上限 5万円', () => {
    expect(earthquakeDeduction([eq({ paid: 30_000 })]).amount).toBe(30_000);
    expect(earthquakeDeduction([eq({ paid: 70_000 })]).amount).toBe(50_000);
  });
  it('両方あれば合計して上限 5万円', () => {
    expect(earthquakeDeduction([eq({ paid: 40_000 }), eq({ type: 'oldLongTerm', paid: 30_000 })]))
      .toEqual({ eqSum: 40_000, oldSum: 30_000, amount: 50_000 });
  });
});
```

- [ ] **Step 2: 失敗を確かめる**

Run: `npx vitest run src/domain/insurance.test.ts` → FAIL (module not found)

- [ ] **Step 3: 実装する**

`src/domain/insurance.ts`:
```ts
import type { EarthquakePolicy, LifePolicy, Yen } from './types';

function tiered(paid: Yen, t1: Yen, t2: Yen, t3: Yen, add2: Yen, add3: Yen, max: Yen): Yen {
  if (paid <= 0) return 0;
  if (paid <= t1) return paid;
  if (paid <= t2) return Math.ceil(paid / 2) + add2;
  if (paid <= t3) return Math.ceil(paid / 4) + add3;
  return max;
}

/** 式Ⅰ: 新生命・介護医療・新個人年金 */
export const formulaNew = (p: Yen): Yen => tiered(p, 20_000, 40_000, 80_000, 10_000, 20_000, 40_000);
/** 式Ⅱ: 23歳未満の扶養親族がいる場合の新生命 */
export const formulaNewU23 = (p: Yen): Yen => tiered(p, 30_000, 60_000, 120_000, 15_000, 30_000, 60_000);
/** 式Ⅲ: 旧生命・旧個人年金 */
export const formulaOld = (p: Yen): Yen => tiered(p, 25_000, 50_000, 100_000, 12_500, 25_000, 50_000);

export function formulaOldLongTerm(p: Yen): Yen {
  if (p <= 0) return 0;
  if (p <= 10_000) return p;
  if (p <= 20_000) return Math.ceil(p / 2) + 5_000;
  return 15_000;
}

export interface LifeCategoryResult {
  newSum: Yen;
  oldSum: Yen;
  newDed: Yen;
  oldDed: Yen;
  amount: Yen;
}

export interface LifeResult {
  general: LifeCategoryResult;
  care: LifeCategoryResult;
  pension: LifeCategoryResult;
  total: Yen;
}

function sum(ps: LifePolicy[], category: LifePolicy['category'], era: LifePolicy['era']): Yen {
  return ps.filter((p) => p.category === category && p.era === era).reduce((s, p) => s + Math.max(0, p.paid), 0);
}

function combine(newSum: Yen, oldSum: Yen, newDed: Yen, oldDed: Yen, cap: Yen): LifeCategoryResult {
  let amount: Yen;
  if (newSum > 0 && oldSum > 0) amount = Math.max(newDed, oldDed, Math.min(newDed + oldDed, cap));
  else amount = newDed + oldDed;
  return { newSum, oldSum, newDed, oldDed, amount };
}

export function lifeInsuranceDeduction(policies: LifePolicy[], hasUnder23Dependent: boolean): LifeResult {
  const gNew = sum(policies, 'general', 'new');
  const gOld = sum(policies, 'general', 'old');
  const general = combine(
    gNew, gOld,
    hasUnder23Dependent ? formulaNewU23(gNew) : formulaNew(gNew),
    formulaOld(gOld),
    hasUnder23Dependent ? 60_000 : 40_000,
  );
  const cNew = sum(policies, 'care', 'new') + sum(policies, 'care', 'old');
  const care: LifeCategoryResult = { newSum: cNew, oldSum: 0, newDed: formulaNew(cNew), oldDed: 0, amount: formulaNew(cNew) };
  const pNew = sum(policies, 'pension', 'new');
  const pOld = sum(policies, 'pension', 'old');
  const pension = combine(pNew, pOld, formulaNew(pNew), formulaOld(pOld), 40_000);
  return { general, care, pension, total: Math.min(120_000, general.amount + care.amount + pension.amount) };
}

export interface EarthquakeResult {
  eqSum: Yen;
  oldSum: Yen;
  amount: Yen;
}

export function earthquakeDeduction(policies: EarthquakePolicy[]): EarthquakeResult {
  const eqSum = policies.filter((p) => p.type === 'earthquake').reduce((s, p) => s + Math.max(0, p.paid), 0);
  const oldSum = policies.filter((p) => p.type === 'oldLongTerm').reduce((s, p) => s + Math.max(0, p.paid), 0);
  return { eqSum, oldSum, amount: Math.min(50_000, Math.min(eqSum, 50_000) + formulaOldLongTerm(oldSum)) };
}
```
介護医療保険には新旧の区別が無いので、画面で `era` を選ばせない (Task 11)。ここでは念のため両方を合算する。

- [ ] **Step 4: 通ることを確かめる**

Run: `npx vitest run src/domain/insurance.test.ts` → all passed

- [ ] **Step 5: Commit**

```bash
git add src/domain
git commit -m "feat(domain): 生命保険料控除と地震保険料控除"
```

---

### Task 6: 空の回答データと保存・読み込み

**Files:**
- Create: `src/model/answers.ts`, `src/model/storage.ts`, `src/model/storage.test.ts`

**Interfaces:**
- Consumes: `Answers` ほか Task 2 の型
- Produces:
  - `SCHEMA_VERSION = 1`、`TAX_YEAR = 2026`
  - `emptyAnswers(): Answers`、`newRelative(): Relative`、`newLifePolicy(): LifePolicy`、`newEarthquakePolicy(): EarthquakePolicy`、`newSocialInsurance(): SocialInsurance`
  - `STORAGE_KEY = 'nenmatsu-chouseisan/answers'`
  - `type LoadResult = { ok: true; answers: Answers } | { ok: false; error: string }`
  - `parseAnswers(text: string): LoadResult`
  - `loadAnswers(storage: Pick<Storage, 'getItem'>): LoadResult`
  - `saveAnswers(storage: Pick<Storage, 'setItem'>, a: Answers): void`
  - `exportAnswers(a: Answers): string`

- [ ] **Step 1: 失敗するテストを書く**

`src/model/storage.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { emptyAnswers, newRelative } from './answers';
import { parseAnswers, loadAnswers, saveAnswers, exportAnswers, STORAGE_KEY } from './storage';

function memoryStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
}

describe('storage', () => {
  it('何も保存されていなければ空の回答', () => {
    const r = loadAnswers(memoryStorage());
    expect(r).toEqual({ ok: true, answers: emptyAnswers() });
  });
  it('保存したものを読み戻せる', () => {
    const s = memoryStorage();
    const a = emptyAnswers();
    a.self.name = '山田 花子';
    a.relatives.push({ ...newRelative(), name: '山田 一郎' });
    saveAnswers(s, a);
    expect(s.m.has(STORAGE_KEY)).toBe(true);
    const r = loadAnswers(s);
    expect(r.ok && r.answers.self.name).toBe('山田 花子');
    expect(r.ok && r.answers.relatives[0]?.name).toBe('山田 一郎');
  });
  it('書き出した JSON を読み込める', () => {
    const a = emptyAnswers();
    a.company.name = '株式会社テスト';
    expect(parseAnswers(exportAnswers(a))).toEqual({ ok: true, answers: a });
  });
  it('欠けている項目は既定値で埋める', () => {
    const r = parseAnswers(JSON.stringify({ schemaVersion: 1, taxYear: 2026, self: { name: '甲' } }));
    expect(r.ok && r.answers.self.name).toBe('甲');
    expect(r.ok && r.answers.self.kana).toBe('');
    expect(r.ok && r.answers.relatives).toEqual([]);
  });
  it('壊れた JSON、版違い、年分違い、一覧が配列でないものは拒否する', () => {
    expect(parseAnswers('{').ok).toBe(false);
    expect(parseAnswers('[]').ok).toBe(false);
    expect(parseAnswers(JSON.stringify({ schemaVersion: 2, taxYear: 2026 })).ok).toBe(false);
    expect(parseAnswers(JSON.stringify({ schemaVersion: 1, taxYear: 2025 })).ok).toBe(false);
    expect(parseAnswers(JSON.stringify({ schemaVersion: 1, taxYear: 2026, relatives: {} })).ok).toBe(false);
  });
  it('newRelative は毎回違う id', () => {
    expect(newRelative().id).not.toBe(newRelative().id);
  });
});
```

- [ ] **Step 2: 失敗を確かめる**

Run: `npx vitest run src/model` → FAIL (module not found)

- [ ] **Step 3: 実装する**

`src/model/answers.ts`:
```ts
import type { Answers, EarthquakePolicy, LifePolicy, Relative, SocialInsurance } from '../domain/types';

export const SCHEMA_VERSION = 1 as const;
export const TAX_YEAR = 2026 as const;

const id = (): string => crypto.randomUUID();

export function emptyAnswers(): Answers {
  return {
    schemaVersion: SCHEMA_VERSION,
    taxYear: TAX_YEAR,
    company: { name: '', corporateNumber: '', address: '', taxOffice: '' },
    self: {
      name: '', kana: '', birthDate: '', myNumber: '', postalCode: '', address: '',
      householderName: '', householderRelation: '', disability: 'none', widowStatus: 'none', workingStudent: false,
    },
    income: { salaryRevenue: 0, otherIncome: 0 },
    spouse: {
      exists: false, name: '', kana: '', birthDate: '', myNumber: '', cohabiting: true, address: '',
      nonResident: false, income: { salaryRevenue: 0, otherIncome: 0 }, disability: 'none',
    },
    relatives: [],
    lifePolicies: [],
    earthquakePolicies: [],
    socialInsurances: [],
    smallBusiness: { smeMutual: 0, dcCorporate: 0, ideco: 0, disabilityMutual: 0 },
    options: { isMainEmployer: true, includeMyNumber: false, submitFuyoR8: null },
  };
}

export function newRelative(): Relative {
  return {
    id: id(), name: '', kana: '', birthDate: '', myNumber: '', relationKind: 'child', relationLabel: '',
    cohabiting: true, address: '', nonResident: false, income: { salaryRevenue: 0, otherIncome: 0 },
    disability: 'none', changeNote: '',
  };
}

export function newLifePolicy(): LifePolicy {
  return {
    id: id(), company: '', kind: '', period: '', holderName: '', beneficiaryName: '', beneficiaryRelation: '',
    era: 'new', category: 'general', paid: 0, pensionStartDate: '',
  };
}

export function newEarthquakePolicy(): EarthquakePolicy {
  return { id: id(), company: '', kind: '', period: '', holderName: '', object: '', location: '', type: 'earthquake', paid: 0 };
}

export function newSocialInsurance(): SocialInsurance {
  return { id: id(), kind: '', payee: '', burdenName: '', burdenRelation: '本人', paid: 0 };
}
```

`src/model/storage.ts`:
```ts
import type { Answers } from '../domain/types';
import { emptyAnswers, SCHEMA_VERSION, TAX_YEAR } from './answers';

export const STORAGE_KEY = 'nenmatsu-chouseisan/answers';

export type LoadResult = { ok: true; answers: Answers } | { ok: false; error: string };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const LISTS = ['relatives', 'lifePolicies', 'earthquakePolicies', 'socialInsurances'] as const;
const GROUPS = ['company', 'self', 'income', 'spouse', 'smallBusiness', 'options'] as const;

export function parseAnswers(text: string): LoadResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: 'JSON として読めません' };
  }
  if (!isObj(data)) return { ok: false, error: 'データの形式が違います' };
  if (data.schemaVersion !== SCHEMA_VERSION) return { ok: false, error: `対応していないデータの版です (${String(data.schemaVersion)})` };
  if (data.taxYear !== TAX_YEAR) return { ok: false, error: `令和8年分 (2026年) のデータではありません (${String(data.taxYear)})` };
  const base = emptyAnswers();
  const merged: Obj = { ...base };
  for (const g of GROUPS) {
    const v = data[g];
    if (v === undefined) continue;
    if (!isObj(v)) return { ok: false, error: `${g} の形式が違います` };
    const def = base[g] as unknown as Obj;
    const m: Obj = { ...def, ...v };
    if (g === 'spouse' && isObj(v.income)) m.income = { ...base.spouse.income, ...v.income };
    merged[g] = m;
  }
  for (const l of LISTS) {
    const v = data[l];
    if (v === undefined) continue;
    if (!Array.isArray(v)) return { ok: false, error: `${l} の形式が違います` };
    merged[l] = v;
  }
  return { ok: true, answers: merged as unknown as Answers };
}

export function loadAnswers(storage: Pick<Storage, 'getItem'>): LoadResult {
  const t = storage.getItem(STORAGE_KEY);
  if (t === null) return { ok: true, answers: emptyAnswers() };
  return parseAnswers(t);
}

export function saveAnswers(storage: Pick<Storage, 'setItem'>, a: Answers): void {
  storage.setItem(STORAGE_KEY, JSON.stringify(a));
}

export function exportAnswers(a: Answers): string {
  return JSON.stringify(a, null, 2);
}
```

- [ ] **Step 4: 通ることを確かめる**

Run: `npx vitest run src/model` → all passed

- [ ] **Step 5: Commit**

```bash
git add src/model
git commit -m "feat(model): 空の回答データと localStorage/JSON の読み書き"
```

---

### Task 7: 控除のまとめ (Summary)、所得金額調整控除の要件、警告

**Files:**
- Create: `src/domain/adjustment.ts`, `src/domain/deductions.ts`, `src/domain/deductions.test.ts`

**Interfaces:**
- Consumes: Task 2〜5 の関数、`emptyAnswers`/`newRelative`/`newLifePolicy` (テストのみ)
- Produces:
  - `type AdjustmentReason = 'selfSpecial' | 'spouseSpecial' | 'dependentSpecial' | 'under23'`
  - `interface AdjustmentCheck { eligible: boolean; reason: AdjustmentReason | null; relativeId: string | null }`
  - `checkIncomeAdjustment(a: Answers, relatives: RelativeResult[], spouseSameLivelihood: boolean): AdjustmentCheck`
  - `interface Summary` (下のコード)
  - `summarize(a: Answers): Summary`

- [ ] **Step 1: 失敗するテストを書く**

`src/domain/deductions.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { summarize } from './deductions';
import { emptyAnswers, newRelative, newLifePolicy } from '../model/answers';
import type { Answers } from './types';

function base(): Answers {
  const a = emptyAnswers();
  a.self.name = '山田 花子';
  a.self.birthDate = '1985-05-05';
  a.income.salaryRevenue = 5_000_000;
  return a;
}

describe('summarize', () => {
  it('独身: 基礎控除だけ', () => {
    const s = summarize(base());
    expect(s.self).toMatchObject({ salaryIncome: 3_560_000, adjustment: 0, total: 3_560_000, basic: 1_040_000, kubun1: 'A' });
    expect(s.spouse).toBeNull();
    expect(s.total).toBe(1_040_000);
    expect(s.outOfScope).toEqual([]);
  });

  it('配偶者と子2人', () => {
    const a = base();
    a.spouse = { ...a.spouse, exists: true, name: '山田 太郎', birthDate: '1984-01-10', income: { salaryRevenue: 1_000_000, otherIncome: 0 } };
    a.relatives.push({ ...newRelative(), name: '一郎', birthDate: '2009-04-01' }); // 17歳 一般
    a.relatives.push({ ...newRelative(), name: '二郎', birthDate: '2016-04-01' }); // 10歳 年少
    const s = summarize(a);
    expect(s.spouse).toMatchObject({ kind: 'deduction', amount: 380_000, total: 260_000 });
    expect(s.relatives.map((r) => r.cls)).toEqual(['ippan', 'nensho']);
    expect(s.hasUnder23Dependent).toBe(true);
    expect(s.total).toBe(1_040_000 + 380_000 + 380_000);
  });

  it('高収入で23歳未満の子がいれば所得金額調整控除', () => {
    const a = base();
    a.income.salaryRevenue = 9_000_000;
    a.relatives.push({ ...newRelative(), name: '一郎', birthDate: '2016-04-01' });
    const s = summarize(a);
    expect(s.adjustment).toEqual({ eligible: true, reason: 'under23', relativeId: a.relatives[0]!.id });
    expect(s.self.adjustment).toBe(50_000);
    expect(s.self.total).toBe(7_050_000 - 50_000);
  });

  it('生命保険は23歳未満の扶養親族がいると上限 6万円', () => {
    const a = base();
    a.relatives.push({ ...newRelative(), name: '一郎', birthDate: '2016-04-01' });
    a.lifePolicies.push({ ...newLifePolicy(), paid: 200_000 });
    expect(summarize(a).life.general.amount).toBe(60_000);
  });

  it('社会保険料と小規模企業共済等掛金は全額', () => {
    const a = base();
    a.socialInsurances.push({ id: 's', kind: '国民年金保険料', payee: '日本年金機構', burdenName: '山田 花子', burdenRelation: '本人', paid: 210_000 });
    a.smallBusiness.ideco = 276_000;
    const s = summarize(a);
    expect(s.social).toBe(210_000);
    expect(s.smallBusiness).toBe(276_000);
  });

  it('給与 2,000万円超と乙欄は対象外', () => {
    const a = base();
    a.income.salaryRevenue = 20_000_001;
    a.options.isMainEmployer = false;
    expect(summarize(a).outOfScope).toHaveLength(2);
  });

  it('本人 1,000万円超で配偶者がいれば警告', () => {
    const a = base();
    a.income.salaryRevenue = 13_000_000;
    a.spouse = { ...a.spouse, exists: true, birthDate: '1985-01-10' };
    const s = summarize(a);
    expect(s.spouse?.amount).toBe(0);
    expect(s.warnings.some((w) => w.includes('1,000万円'))).toBe(true);
  });

  it('所得 58万円超 62万円以下の親族がいれば令和8年分の出し直しを勧める', () => {
    const a = base();
    a.relatives.push({ ...newRelative(), name: '母', relationKind: 'parent', birthDate: '1960-01-10', income: { salaryRevenue: 1_350_000, otherIncome: 0 } });
    expect(summarize(a).suggestFuyoR8).toBe(true);
  });

  it('異動の記載がある親族がいれば令和8年分の出し直しを勧める', () => {
    const a = base();
    a.relatives.push({ ...newRelative(), name: '三郎', birthDate: '2026-05-01', changeNote: '令和8年5月1日 出生' });
    expect(summarize(a).suggestFuyoR8).toBe(true);
  });
});
```

- [ ] **Step 2: 失敗を確かめる**

Run: `npx vitest run src/domain/deductions.test.ts` → FAIL (module not found)

- [ ] **Step 3: 実装する**

`src/domain/adjustment.ts`:
```ts
import { R8 } from './rules/r8';
import { DEPENDENT_CLASSES, type RelativeResult } from './relatives';
import type { Answers } from './types';

export type AdjustmentReason = 'selfSpecial' | 'spouseSpecial' | 'dependentSpecial' | 'under23';

export interface AdjustmentCheck {
  eligible: boolean;
  reason: AdjustmentReason | null;
  relativeId: string | null;
}

export function checkIncomeAdjustment(a: Answers, relatives: RelativeResult[], spouseSameLivelihood: boolean): AdjustmentCheck {
  const none: AdjustmentCheck = { eligible: false, reason: null, relativeId: null };
  if (a.income.salaryRevenue <= R8.incomeAdjustment.threshold) return none;
  if (a.self.disability === 'special') return { eligible: true, reason: 'selfSpecial', relativeId: null };
  if (a.spouse.exists && spouseSameLivelihood && a.spouse.disability === 'special') {
    return { eligible: true, reason: 'spouseSpecial', relativeId: null };
  }
  const deps = relatives.filter((r) => DEPENDENT_CLASSES.includes(r.cls));
  const special = deps.find((r) => a.relatives.find((x) => x.id === r.id)?.disability === 'special');
  if (special) return { eligible: true, reason: 'dependentSpecial', relativeId: special.id };
  const young = deps.find((r) => r.age !== null && r.age < R8.age.under);
  if (young) return { eligible: true, reason: 'under23', relativeId: young.id };
  return none;
}
```

`src/domain/deductions.ts`:
```ts
import { R8 } from './rules/r8';
import { ageAtYearEnd } from './age';
import { basicDeduction, incomeAdjustmentAmount, kubun1, salaryIncome, totalIncome, type Kubun1 } from './income';
import { spouseDeduction, type SpouseResult } from './spouse';
import { classifyRelative, DEPENDENT_CLASSES, disabilityDeduction, type RelativeResult } from './relatives';
import { earthquakeDeduction, lifeInsuranceDeduction, type EarthquakeResult, type LifeResult } from './insurance';
import { checkIncomeAdjustment, type AdjustmentCheck } from './adjustment';
import type { Answers, Yen } from './types';

export interface Summary {
  self: { salaryIncome: Yen; adjustment: Yen; total: Yen; basic: Yen; kubun1: Kubun1 | null };
  adjustment: AdjustmentCheck;
  /** 配偶者がいない場合は null。total は配偶者の合計所得見積額 */
  spouse: (SpouseResult & { total: Yen; age: number | null; disabilityDeduction: Yen }) | null;
  relatives: RelativeResult[];
  selfPersonal: { disability: Yen; widow: Yen; singleParent: Yen; workingStudent: Yen };
  hasUnder23Dependent: boolean;
  life: LifeResult;
  earthquake: EarthquakeResult;
  social: Yen;
  smallBusiness: Yen;
  /** 本人が申告する所得控除の参考合計 (会社の計算が正) */
  total: Yen;
  warnings: string[];
  outOfScope: string[];
  suggestFuyoR8: boolean;
}

const yen = (n: number): string => n.toLocaleString('ja-JP');

export function summarize(a: Answers): Summary {
  const year = a.taxYear;
  const relatives = a.relatives.map((r) => classifyRelative(r, year));
  const spouseTotal = a.spouse.exists ? totalIncome(a.spouse.income) : 0;
  const spouseSame = a.spouse.exists && spouseTotal <= R8.dependentIncomeLimit;
  const adjustment = checkIncomeAdjustment(a, relatives, spouseSame);
  const adj = incomeAdjustmentAmount(a.income.salaryRevenue, adjustment.eligible);
  const selfTotal = totalIncome(a.income, adj);
  const basic = basicDeduction(selfTotal);

  let spouse: Summary['spouse'] = null;
  if (a.spouse.exists) {
    const age = ageAtYearEnd(a.spouse.birthDate, year);
    const r = spouseDeduction(selfTotal, spouseTotal, age ?? 0);
    spouse = { ...r, total: spouseTotal, age, disabilityDeduction: r.sameLivelihood ? disabilityDeduction(a.spouse.disability, a.spouse.cohabiting) : 0 };
  }

  const p = R8.personal;
  const selfPersonal = {
    disability: a.self.disability === 'general' ? p.disabled : a.self.disability === 'special' ? p.specialDisabled : 0,
    widow: a.self.widowStatus === 'widow' && selfTotal <= R8.widowSelfIncomeLimit ? p.widow : 0,
    singleParent: a.self.widowStatus === 'singleParent' && selfTotal <= R8.widowSelfIncomeLimit ? p.singleParent : 0,
    workingStudent:
      a.self.workingStudent && selfTotal <= R8.workingStudentIncomeLimit && a.income.otherIncome <= R8.workingStudentOtherIncomeLimit
        ? p.workingStudent
        : 0,
  };

  const hasUnder23Dependent = relatives.some((r) => DEPENDENT_CLASSES.includes(r.cls) && r.age !== null && r.age < R8.age.under);
  const life = lifeInsuranceDeduction(a.lifePolicies, hasUnder23Dependent);
  const earthquake = earthquakeDeduction(a.earthquakePolicies);
  const social = a.socialInsurances.reduce((s, x) => s + Math.max(0, x.paid), 0);
  const sb = a.smallBusiness;
  const smallBusiness = [sb.smeMutual, sb.dcCorporate, sb.ideco, sb.disabilityMutual].reduce((s, x) => s + Math.max(0, x), 0);

  const total =
    basic +
    (spouse ? spouse.amount + spouse.disabilityDeduction : 0) +
    relatives.reduce((s, r) => s + r.dependentDeduction + r.tokuteiShinzokuDeduction + r.disabilityDeduction, 0) +
    selfPersonal.disability + selfPersonal.widow + selfPersonal.singleParent + selfPersonal.workingStudent +
    life.total + earthquake.amount + social + smallBusiness;

  const warnings: string[] = [];
  if (a.spouse.exists && selfTotal > R8.spouseSelfIncomeLimit) {
    warnings.push(`あなたの合計所得の見積額が 1,000万円を超える (${yen(selfTotal)}円) ため、配偶者控除・配偶者特別控除は受けられません。`);
  }
  if (a.self.widowStatus !== 'none' && selfTotal > R8.widowSelfIncomeLimit) {
    warnings.push('寡婦控除・ひとり親控除は、あなたの合計所得が 500万円以下の場合だけ受けられます。');
  }
  if (a.self.workingStudent && selfPersonal.workingStudent === 0) {
    warnings.push('勤労学生控除は、合計所得 89万円以下かつ給与以外の所得 10万円以下の場合だけ受けられます。');
  }
  a.relatives.forEach((r, i) => {
    const res = relatives[i]!;
    if (res.cls === 'excluded' && res.age !== null && res.age >= R8.age.minDependent) {
      warnings.push(`${r.name || '親族'}さんは所得の見積額が多いため、扶養控除の対象になりません。`);
    }
    if (r.nonResident && res.age !== null && res.age >= 30 && res.age < 70 && DEPENDENT_CLASSES.includes(res.cls)) {
      warnings.push(`国外に住む${r.name || '親族'}さんは、留学・障害者・年38万円以上の送金のどれかに当たる場合だけ扶養控除の対象です。`);
    }
  });
  if (a.spouse.exists && a.relatives.some((r) => r.relationKind === 'child')) {
    warnings.push('同じ子どもを夫婦の両方で扶養に入れることはできません。配偶者の勤務先で扶養に入れていないか確認してください。');
  }

  const outOfScope: string[] = [];
  if (a.income.salaryRevenue > R8.yearEndAdjustmentRevenueLimit) {
    outOfScope.push('給与の収入が 2,000万円を超えるため、年末調整の対象外です。確定申告をしてください。');
  }
  if (!a.options.isMainEmployer) {
    outOfScope.push('この会社に扶養控除等申告書を出していない (乙欄) ため、この会社では年末調整を受けられません。');
  }

  const inNewRange = (t: Yen) => t > R8.oldDependentIncomeLimit && t <= R8.dependentIncomeLimit;
  const suggestFuyoR8 =
    a.relatives.some((r, i) => r.changeNote.trim() !== '' || (DEPENDENT_CLASSES.includes(relatives[i]!.cls) && inNewRange(relatives[i]!.total))) ||
    (a.spouse.exists && inNewRange(spouseTotal));

  return {
    self: { salaryIncome: salaryIncome(a.income.salaryRevenue), adjustment: adj, total: selfTotal, basic, kubun1: kubun1(selfTotal) },
    adjustment, spouse, relatives, selfPersonal, hasUnder23Dependent, life, earthquake, social, smallBusiness,
    total, warnings, outOfScope, suggestFuyoR8,
  };
}
```

- [ ] **Step 4: 通ることを確かめる**

Run: `npm test` → all passed

- [ ] **Step 5: Commit**

```bash
git add src/domain
git commit -m "feat(domain): 控除のまとめ、所得金額調整控除の要件、警告と対象外の判定"
```

---

### Task 8: 入力の検査と質問の定義

**Files:**
- Create: `src/flow/validation.ts`, `src/flow/validation.test.ts`, `src/flow/steps.ts`, `src/flow/steps.test.ts`

**Interfaces:**
- Consumes: `Answers`, `Summary`, `parseYmd`
- Produces:
  - `isValidMyNumber(s: string): boolean`、`isValidDate(s: string): boolean`
  - `type StepId = 'intro' | 'company' | 'self' | 'income' | 'selfStatus' | 'spouse' | 'relatives' | 'fuyoR8' | 'life' | 'earthquake' | 'social' | 'review'`
  - `interface Step { id: StepId; section: string; title: string; visible(a: Answers, s: Summary): boolean; validate(a: Answers): string[] }`
  - `STEPS: Step[]`
  - `visibleSteps(a: Answers, s: Summary): Step[]`
  - `nextStepId(id: StepId, a: Answers, s: Summary): StepId | null`、`prevStepId(...)`

- [ ] **Step 1: 失敗するテストを書く**

`src/flow/validation.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { isValidMyNumber, isValidDate } from './validation';

describe('isValidMyNumber', () => {
  it('チェックデジットが合えば true', () => {
    expect(isValidMyNumber('123456789018')).toBe(true);
  });
  it('チェックデジット違い、桁数違い、数字以外は false', () => {
    expect(isValidMyNumber('123456789010')).toBe(false);
    expect(isValidMyNumber('12345678901')).toBe(false);
    expect(isValidMyNumber('12345678901a')).toBe(false);
  });
});

describe('isValidDate', () => {
  it('YYYY-MM-DD の実在する日付だけ true', () => {
    expect(isValidDate('2026-12-31')).toBe(true);
    expect(isValidDate('2026-02-29')).toBe(false);
    expect(isValidDate('')).toBe(false);
  });
});
```

`src/flow/steps.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { STEPS, visibleSteps, nextStepId, prevStepId } from './steps';
import { emptyAnswers, newRelative } from '../model/answers';
import { summarize } from '../domain/deductions';

describe('steps', () => {
  it('id は重複しない', () => {
    expect(new Set(STEPS.map((s) => s.id)).size).toBe(STEPS.length);
  });
  it('扶養親族がいなければ令和8年分の質問は出ない', () => {
    const a = emptyAnswers();
    expect(visibleSteps(a, summarize(a)).map((s) => s.id)).not.toContain('fuyoR8');
  });
  it('親族がいれば令和8年分の質問が出る', () => {
    const a = emptyAnswers();
    a.relatives.push(newRelative());
    expect(visibleSteps(a, summarize(a)).map((s) => s.id)).toContain('fuyoR8');
  });
  it('次と前に移動できる', () => {
    const a = emptyAnswers();
    const s = summarize(a);
    expect(nextStepId('intro', a, s)).toBe('company');
    expect(prevStepId('company', a, s)).toBe('intro');
    expect(nextStepId('review', a, s)).toBeNull();
  });
  it('本人の氏名が無ければ検査で止まる', () => {
    const a = emptyAnswers();
    expect(STEPS.find((s) => s.id === 'self')!.validate(a)).toContain('氏名を入力してください');
  });
  it('マイナンバーを書く設定で不正な番号ならエラー', () => {
    const a = emptyAnswers();
    a.options.includeMyNumber = true;
    a.self.myNumber = '123456789010';
    expect(STEPS.find((s) => s.id === 'self')!.validate(a)).toContain('あなたのマイナンバーが正しくありません');
  });
});
```

- [ ] **Step 2: 失敗を確かめる**

Run: `npx vitest run src/flow` → FAIL (module not found)

- [ ] **Step 3: 実装する**

`src/flow/validation.ts`:
```ts
import { parseYmd } from '../domain/age';

/** 個人番号のチェックデジット検査 (行政手続における特定の個人を識別するための番号の利用等に関する法律施行令の算式) */
export function isValidMyNumber(s: string): boolean {
  if (!/^\d{12}$/.test(s)) return false;
  const d = [...s].map(Number);
  let sum = 0;
  for (let n = 1; n <= 11; n++) {
    const p = d[11 - n]!;
    const q = n <= 6 ? n + 1 : n - 5;
    sum += p * q;
  }
  const r = sum % 11;
  return (r <= 1 ? 0 : 11 - r) === d[11];
}

export function isValidDate(s: string): boolean {
  return parseYmd(s) !== null;
}
```

`src/flow/steps.ts`:
```ts
import type { Answers, PersonBase } from '../domain/types';
import type { Summary } from '../domain/deductions';
import { isValidDate, isValidMyNumber } from './validation';

export type StepId =
  | 'intro' | 'company' | 'self' | 'income' | 'selfStatus' | 'spouse' | 'relatives'
  | 'fuyoR8' | 'life' | 'earthquake' | 'social' | 'review';

export interface Step {
  id: StepId;
  section: string;
  title: string;
  visible(a: Answers, s: Summary): boolean;
  validate(a: Answers): string[];
}

const always = () => true;
const none = () => [];

function person(a: Answers, p: PersonBase, who: string, needMyNumber: boolean): string[] {
  const e: string[] = [];
  if (!p.name.trim()) e.push(`${who}の氏名を入力してください`);
  if (!isValidDate(p.birthDate)) e.push(`${who}の生年月日を入力してください`);
  if (needMyNumber && a.options.includeMyNumber && p.myNumber && !isValidMyNumber(p.myNumber)) {
    e.push(`${who}のマイナンバーが正しくありません`);
  }
  return e;
}

export const STEPS: Step[] = [
  { id: 'intro', section: 'はじめに', title: 'はじめに', visible: always, validate: none },
  {
    id: 'company', section: '基本情報', title: '会社', visible: always,
    validate: (a) => (a.company.name.trim() ? [] : ['会社名を入力してください']),
  },
  {
    id: 'self', section: '基本情報', title: 'あなた', visible: always,
    validate: (a) => {
      const e: string[] = [];
      if (!a.self.name.trim()) e.push('氏名を入力してください');
      if (!a.self.kana.trim()) e.push('フリガナを入力してください');
      if (!isValidDate(a.self.birthDate)) e.push('生年月日を入力してください');
      if (!a.self.address.trim()) e.push('住所を入力してください');
      if (a.options.includeMyNumber && !isValidMyNumber(a.self.myNumber)) e.push('あなたのマイナンバーが正しくありません');
      return e;
    },
  },
  {
    id: 'income', section: '基本情報', title: '今年の収入', visible: always,
    validate: (a) => (a.income.salaryRevenue > 0 ? [] : ['今の会社の給与収入の見込みを入力してください']),
  },
  { id: 'selfStatus', section: '基本情報', title: 'あなたの状況', visible: always, validate: none },
  {
    id: 'spouse', section: '家族', title: '配偶者', visible: always,
    validate: (a) => (a.spouse.exists ? person(a, a.spouse, '配偶者', true) : []),
  },
  {
    id: 'relatives', section: '家族', title: '扶養する親族', visible: always,
    validate: (a) => a.relatives.flatMap((r, i) => person(a, r, r.name || `${i + 1}人目の親族`, true)),
  },
  {
    id: 'fuyoR8', section: '家族', title: '令和8年分の扶養控除等申告書',
    visible: (a) => a.relatives.length > 0 || a.spouse.exists,
    validate: (a) => (a.options.submitFuyoR8 === null ? ['出し直すかどうかを選んでください'] : []),
  },
  { id: 'life', section: '保険など', title: '生命保険', visible: always, validate: none },
  { id: 'earthquake', section: '保険など', title: '地震保険', visible: always, validate: none },
  { id: 'social', section: '保険など', title: '自分で払った社会保険料など', visible: always, validate: none },
  { id: 'review', section: '確認', title: '確認とダウンロード', visible: always, validate: none },
];

export function visibleSteps(a: Answers, s: Summary): Step[] {
  return STEPS.filter((x) => x.visible(a, s));
}

export function nextStepId(id: StepId, a: Answers, s: Summary): StepId | null {
  const v = visibleSteps(a, s);
  const i = v.findIndex((x) => x.id === id);
  return v[i + 1]?.id ?? null;
}

export function prevStepId(id: StepId, a: Answers, s: Summary): StepId | null {
  const v = visibleSteps(a, s);
  const i = v.findIndex((x) => x.id === id);
  return i > 0 ? v[i - 1]!.id : null;
}
```

- [ ] **Step 4: 通ることを確かめる**

Run: `npm test` → all passed

- [ ] **Step 5: Commit**

```bash
git add src/flow
git commit -m "feat(flow): マイナンバー等の検査と質問の定義"
```

---

### Task 9: 画面の骨格、入力部品、基本情報の質問

**Files:**
- Create: `src/ui/store.ts`, `src/ui/format.ts`, `src/ui/fields/TextField.vue`, `src/ui/fields/YenField.vue`, `src/ui/fields/DateField.vue`, `src/ui/fields/SelectField.vue`, `src/ui/fields/CheckField.vue`, `src/ui/layout/AppShell.vue`, `src/ui/layout/StepMenu.vue`, `src/ui/layout/SummaryPanel.vue`, `src/ui/layout/StepNav.vue`, `src/ui/steps/index.ts`, `src/ui/steps/IntroStep.vue`, `src/ui/steps/CompanyStep.vue`, `src/ui/steps/SelfStep.vue`, `src/ui/steps/IncomeStep.vue`, `src/ui/steps/SelfStatusStep.vue`, `src/ui/steps/PlaceholderStep.vue`
- Modify: `src/App.vue` (置き換え)

**Interfaces:**
- Consumes: `summarize`, `STEPS`, `visibleSteps`, `nextStepId`, `prevStepId`, `loadAnswers`, `saveAnswers`, `exportAnswers`, `parseAnswers`, `emptyAnswers`
- Produces:
  - `store: { answers: Answers; loadError: string | null; current: StepId; showErrors: boolean }` (reactive)
  - `summary: ComputedRef<Summary>`
  - `resetAnswers(): void`、`goTo(id: StepId): void`、`goNext(): void`、`goPrev(): void`、`currentErrors: ComputedRef<string[]>`
  - `formatYen(n: number): string` (`1,234円`)
  - 入力部品: `TextField` (props: `label`, `hint?`, `placeholder?`, `inputmode?`, `maxlength?`; v-model string)、`YenField` (props: `label`, `hint?`; v-model number)、`DateField` (props: `label`, `hint?`; v-model string)、`SelectField` (props: `label`, `options: {value: string; label: string}[]`, `hint?`; v-model string)、`CheckField` (props: `label`, `hint?`; v-model boolean)
  - `STEP_COMPONENTS: Record<StepId, Component>` (`src/ui/steps/index.ts`)。Task 10・11・17 で該当 id を差し替える

- [ ] **Step 1: 状態と書式を書く**

`src/ui/format.ts`:
```ts
export function formatYen(n: number): string {
  return `${n.toLocaleString('ja-JP')}円`;
}
```

`src/ui/store.ts`:
```ts
import { computed, reactive, watch } from 'vue';
import { emptyAnswers } from '../model/answers';
import { loadAnswers, saveAnswers } from '../model/storage';
import { summarize } from '../domain/deductions';
import { nextStepId, prevStepId, STEPS, type StepId } from '../flow/steps';
import type { Answers } from '../domain/types';

const loaded = loadAnswers(localStorage);

export const store = reactive({
  answers: (loaded.ok ? loaded.answers : emptyAnswers()) as Answers,
  loadError: loaded.ok ? null : loaded.error,
  current: 'intro' as StepId,
  /** 「次へ」を押してエラーがあったときだけエラーを表示する */
  showErrors: false,
});

export const summary = computed(() => summarize(store.answers));

export const currentErrors = computed(() => STEPS.find((s) => s.id === store.current)!.validate(store.answers));

watch(
  () => store.answers,
  (a) => {
    if (!store.loadError) saveAnswers(localStorage, a);
  },
  { deep: true },
);

export function resetAnswers(): void {
  store.answers = emptyAnswers();
  store.loadError = null;
  store.current = 'intro';
  store.showErrors = false;
}

export function goTo(id: StepId): void {
  store.current = id;
  store.showErrors = false;
  window.scrollTo({ top: 0 });
}

export function goNext(): void {
  if (currentErrors.value.length > 0) {
    store.showErrors = true;
    return;
  }
  const n = nextStepId(store.current, store.answers, summary.value);
  if (n) goTo(n);
}

export function goPrev(): void {
  const p = prevStepId(store.current, store.answers, summary.value);
  if (p) goTo(p);
}
```

- [ ] **Step 2: 入力部品を書く** (daisyUI 5 の `fieldset` / `input` / `select` / `checkbox`)

`src/ui/fields/TextField.vue`:
```vue
<script setup lang="ts">
defineProps<{ label: string; hint?: string; placeholder?: string; inputmode?: 'text' | 'numeric' | 'tel'; maxlength?: number }>();
const model = defineModel<string>({ required: true });
</script>

<template>
  <fieldset class="fieldset">
    <legend class="fieldset-legend">{{ label }}</legend>
    <input v-model.trim="model" class="input w-full" :placeholder="placeholder" :inputmode="inputmode" :maxlength="maxlength" />
    <p v-if="hint" class="label whitespace-normal">{{ hint }}</p>
  </fieldset>
</template>
```

`src/ui/fields/YenField.vue`:
```vue
<script setup lang="ts">
import { computed } from 'vue';
defineProps<{ label: string; hint?: string }>();
const model = defineModel<number>({ required: true });
const text = computed({
  get: () => (model.value ? model.value.toLocaleString('ja-JP') : ''),
  set: (v: string) => {
    const digits = v.replace(/[^\d]/g, '');
    model.value = digits ? Number(digits) : 0;
  },
});
</script>

<template>
  <fieldset class="fieldset">
    <legend class="fieldset-legend">{{ label }}</legend>
    <label class="input w-full">
      <input v-model="text" inputmode="numeric" class="grow text-right" placeholder="0" />
      <span class="label">円</span>
    </label>
    <p v-if="hint" class="label whitespace-normal">{{ hint }}</p>
  </fieldset>
</template>
```

`src/ui/fields/DateField.vue`:
```vue
<script setup lang="ts">
defineProps<{ label: string; hint?: string }>();
const model = defineModel<string>({ required: true });
</script>

<template>
  <fieldset class="fieldset">
    <legend class="fieldset-legend">{{ label }}</legend>
    <input v-model="model" type="date" class="input w-full" />
    <p v-if="hint" class="label whitespace-normal">{{ hint }}</p>
  </fieldset>
</template>
```

`src/ui/fields/SelectField.vue`:
```vue
<script setup lang="ts">
defineProps<{ label: string; options: { value: string; label: string }[]; hint?: string }>();
const model = defineModel<string>({ required: true });
</script>

<template>
  <fieldset class="fieldset">
    <legend class="fieldset-legend">{{ label }}</legend>
    <select v-model="model" class="select w-full">
      <option v-for="o in options" :key="o.value" :value="o.value">{{ o.label }}</option>
    </select>
    <p v-if="hint" class="label whitespace-normal">{{ hint }}</p>
  </fieldset>
</template>
```

`src/ui/fields/CheckField.vue`:
```vue
<script setup lang="ts">
defineProps<{ label: string; hint?: string }>();
const model = defineModel<boolean>({ required: true });
</script>

<template>
  <fieldset class="fieldset">
    <label class="label cursor-pointer gap-3 text-base-content">
      <input v-model="model" type="checkbox" class="checkbox checkbox-primary" />
      <span>{{ label }}</span>
    </label>
    <p v-if="hint" class="label whitespace-normal">{{ hint }}</p>
  </fieldset>
</template>
```

- [ ] **Step 3: 骨格を書く**

`src/ui/layout/StepMenu.vue` (PC の左列とスマホのドロワーで共用):
```vue
<script setup lang="ts">
import { computed } from 'vue';
import { store, summary, goTo } from '../store';
import { visibleSteps, type Step } from '../../flow/steps';

const groups = computed(() => {
  const out: { section: string; steps: Step[] }[] = [];
  for (const s of visibleSteps(store.answers, summary.value)) {
    const g = out.find((x) => x.section === s.section);
    if (g) g.steps.push(s);
    else out.push({ section: s.section, steps: [s] });
  }
  return out;
});
</script>

<template>
  <ul class="menu w-full">
    <li v-for="g in groups" :key="g.section">
      <h2 class="menu-title">{{ g.section }}</h2>
      <ul>
        <li v-for="s in g.steps" :key="s.id">
          <a :class="{ 'menu-active': store.current === s.id }" @click="goTo(s.id)">{{ s.title }}</a>
        </li>
      </ul>
    </li>
  </ul>
</template>
```

`src/ui/layout/SummaryPanel.vue`:
```vue
<script setup lang="ts">
import { computed } from 'vue';
import { summary } from '../store';
import { formatYen } from '../format';

const rows = computed(() => {
  const s = summary.value;
  const r: [string, number][] = [['基礎控除', s.self.basic]];
  if (s.spouse) r.push([s.spouse.kind === 'special' ? '配偶者特別控除' : '配偶者控除', s.spouse.amount]);
  const dep = s.relatives.reduce((t, x) => t + x.dependentDeduction, 0);
  if (dep) r.push(['扶養控除', dep]);
  const tok = s.relatives.reduce((t, x) => t + x.tokuteiShinzokuDeduction, 0);
  if (tok) r.push(['特定親族特別控除', tok]);
  const dis = s.relatives.reduce((t, x) => t + x.disabilityDeduction, 0) + (s.spouse?.disabilityDeduction ?? 0) + s.selfPersonal.disability;
  if (dis) r.push(['障害者控除', dis]);
  if (s.selfPersonal.widow) r.push(['寡婦控除', s.selfPersonal.widow]);
  if (s.selfPersonal.singleParent) r.push(['ひとり親控除', s.selfPersonal.singleParent]);
  if (s.selfPersonal.workingStudent) r.push(['勤労学生控除', s.selfPersonal.workingStudent]);
  if (s.life.total) r.push(['生命保険料控除', s.life.total]);
  if (s.earthquake.amount) r.push(['地震保険料控除', s.earthquake.amount]);
  if (s.social) r.push(['社会保険料控除 (自分で払った分)', s.social]);
  if (s.smallBusiness) r.push(['小規模企業共済等掛金控除', s.smallBusiness]);
  if (s.self.adjustment) r.push(['所得金額調整控除', s.self.adjustment]);
  return r;
});
</script>

<template>
  <div class="card bg-base-100 shadow-sm">
    <div class="card-body gap-3">
      <h2 class="card-title text-base">控除のまとめ (参考)</h2>
      <div class="stat p-0">
        <div class="stat-title">合計所得の見積額</div>
        <div class="stat-value text-2xl">{{ formatYen(summary.self.total) }}</div>
      </div>
      <table class="table table-sm">
        <tbody>
          <tr v-for="[k, v] in rows" :key="k">
            <td>{{ k }}</td>
            <td class="text-right">{{ formatYen(v) }}</td>
          </tr>
        </tbody>
      </table>
      <div v-for="w in summary.outOfScope" :key="w" role="alert" class="alert alert-error text-sm">{{ w }}</div>
      <div v-for="w in summary.warnings" :key="w" role="alert" class="alert alert-warning text-sm">{{ w }}</div>
      <p class="text-xs opacity-70">控除額は参考です。最終的な計算は会社が行います。国税庁「令和8年分 年末調整のしかた」に基づきます。</p>
    </div>
  </div>
</template>
```

`src/ui/layout/StepNav.vue` (スマホは画面下に固定、PC はフォームの下):
```vue
<script setup lang="ts">
import { computed } from 'vue';
import { store, summary, goNext, goPrev } from '../store';
import { nextStepId, prevStepId } from '../../flow/steps';

const hasPrev = computed(() => prevStepId(store.current, store.answers, summary.value) !== null);
const hasNext = computed(() => nextStepId(store.current, store.answers, summary.value) !== null);
</script>

<template>
  <div class="fixed bottom-0 inset-x-0 z-10 bg-base-100 border-t border-base-300 p-3 flex gap-3 lg:static lg:border-0 lg:p-0 lg:mt-6">
    <button class="btn flex-1 lg:flex-none" :disabled="!hasPrev" @click="goPrev">戻る</button>
    <button v-if="hasNext" class="btn btn-primary flex-1 lg:flex-none" @click="goNext">次へ</button>
  </div>
</template>
```

`src/ui/layout/AppShell.vue`:
```vue
<script setup lang="ts">
import { computed, ref } from 'vue';
import { store, summary, currentErrors, resetAnswers } from '../store';
import { STEPS, visibleSteps } from '../../flow/steps';
import { exportAnswers, parseAnswers } from '../../model/storage';
import StepMenu from './StepMenu.vue';
import SummaryPanel from './SummaryPanel.vue';
import StepNav from './StepNav.vue';
import { STEP_COMPONENTS } from '../steps';

const step = computed(() => STEPS.find((s) => s.id === store.current)!);
const steps = computed(() => visibleSteps(store.answers, summary.value));
const index = computed(() => steps.value.findIndex((s) => s.id === store.current));
const importError = ref('');
const fileInput = ref<HTMLInputElement | null>(null);

function download() {
  const blob = new Blob([exportAnswers(store.answers)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = '年末調整さん_令和8年分.json';
  a.click();
  URL.revokeObjectURL(a.href);
}

async function onImport(e: Event) {
  const f = (e.target as HTMLInputElement).files?.[0];
  if (!f) return;
  const r = parseAnswers(await f.text());
  if (r.ok) {
    store.answers = r.answers;
    store.loadError = null;
    importError.value = '';
  } else {
    importError.value = r.error;
  }
  (e.target as HTMLInputElement).value = '';
}

function onReset() {
  if (confirm('入力した内容をすべて消して、最初からやり直しますか?')) resetAnswers();
}
</script>

<template>
  <div class="drawer lg:drawer-open">
    <input id="nav-drawer" type="checkbox" class="drawer-toggle" />
    <div class="drawer-content flex flex-col min-h-screen bg-base-200">
      <header class="navbar bg-base-100 shadow-sm sticky top-0 z-20">
        <label for="nav-drawer" class="btn btn-ghost lg:hidden" aria-label="メニュー">&#9776;</label>
        <span class="text-lg font-bold px-2 flex-1">年末調整さん</span>
        <div class="dropdown dropdown-end">
          <div tabindex="0" role="button" class="btn btn-ghost btn-sm">データ</div>
          <ul tabindex="0" class="menu dropdown-content bg-base-100 rounded-box z-30 w-56 p-2 shadow">
            <li><a @click="download">JSON に書き出す</a></li>
            <li><a @click="fileInput?.click()">JSON を読み込む</a></li>
            <li><a @click="onReset">最初からやり直す</a></li>
          </ul>
        </div>
        <input ref="fileInput" type="file" accept="application/json,.json" class="hidden" @change="onImport" />
      </header>

      <div v-if="store.loadError" role="alert" class="alert alert-error m-4">
        <span>保存されていたデータを読めませんでした ({{ store.loadError }})。</span>
        <button class="btn btn-sm" @click="resetAnswers">最初からやり直す</button>
      </div>
      <div v-if="importError" role="alert" class="alert alert-error m-4">読み込めませんでした: {{ importError }}</div>

      <div class="grid gap-4 p-4 pb-28 lg:pb-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-6 lg:p-8 max-w-6xl w-full mx-auto">
        <main class="min-w-0">
          <ul class="steps steps-horizontal w-full mb-4 lg:hidden text-xs">
            <li v-for="(s, i) in steps" :key="s.id" class="step" :class="{ 'step-primary': i <= index }"></li>
          </ul>
          <div class="card bg-base-100 shadow-sm">
            <div class="card-body">
              <p class="text-sm opacity-70">{{ step.section }}</p>
              <h1 class="card-title text-xl">{{ step.title }}</h1>
              <div v-if="store.showErrors && currentErrors.length" role="alert" class="alert alert-error">
                <ul class="list-disc pl-5">
                  <li v-for="e in currentErrors" :key="e">{{ e }}</li>
                </ul>
              </div>
              <component :is="STEP_COMPONENTS[store.current]" />
              <StepNav />
            </div>
          </div>
          <div class="collapse collapse-arrow bg-base-100 shadow-sm mt-4 lg:hidden">
            <input type="checkbox" />
            <div class="collapse-title font-semibold">控除のまとめ (参考)</div>
            <div class="collapse-content"><SummaryPanel /></div>
          </div>
        </main>
        <aside class="hidden lg:block">
          <div class="sticky top-24"><SummaryPanel /></div>
        </aside>
      </div>
    </div>
    <div class="drawer-side z-30">
      <label for="nav-drawer" aria-label="閉じる" class="drawer-overlay"></label>
      <nav class="bg-base-100 min-h-full w-64 pt-4"><StepMenu /></nav>
    </div>
  </div>
</template>
```

- [ ] **Step 4: 基本情報の質問を書く**

`src/ui/steps/PlaceholderStep.vue` (まだ作っていない質問の仮表示。Task 17 の終わりには使われなくなるので削除する):
```vue
<template>
  <p class="opacity-70">この質問は準備中です。</p>
</template>
```

`src/ui/steps/IntroStep.vue`:
```vue
<script setup lang="ts">
import { store } from '../store';
import CheckField from '../fields/CheckField.vue';
</script>

<template>
  <div class="space-y-4">
    <p>質問に答えると、会社に出す令和8年分の年末調整の申告書が国税庁の様式に記入された PDF で完成します。</p>
    <ul class="list-disc pl-5 space-y-1">
      <li>給与所得者の扶養控除等(異動)申告書 (令和8年分・令和9年分)</li>
      <li>基礎控除申告書 兼 配偶者控除等申告書 兼 特定親族特別控除申告書 兼 所得金額調整控除申告書</li>
      <li>保険料控除申告書</li>
    </ul>
    <div role="alert" class="alert alert-info">
      <span>入力した内容はこのブラウザの中だけに保存され、外部には送られません。</span>
    </div>
    <div role="alert" class="alert">
      <span>医療費控除、ふるさと納税などの寄附金控除、住宅ローン控除の1年目は年末調整では受けられません。確定申告をしてください。住宅ローン控除の2年目以降は、税務署から届いた申告書を会社に出してください。</span>
    </div>
    <CheckField
      v-model="store.answers.options.isMainEmployer"
      label="この会社に扶養控除等申告書を出している (または今回出す)"
      hint="2か所以上から給与をもらっていて、他の会社に扶養控除等申告書を出している場合は外してください。"
    />
  </div>
</template>
```

`src/ui/steps/CompanyStep.vue`:
```vue
<script setup lang="ts">
import { store } from '../store';
import TextField from '../fields/TextField.vue';
</script>

<template>
  <div class="grid gap-2 lg:grid-cols-2">
    <TextField v-model="store.answers.company.name" label="会社名 (給与の支払者の名称)" />
    <TextField v-model="store.answers.company.corporateNumber" label="法人番号 (任意)" inputmode="numeric" :maxlength="13" hint="分からなければ空欄で構いません。会社が記入します。" />
    <TextField v-model="store.answers.company.address" label="会社の所在地" class="lg:col-span-2" />
    <TextField v-model="store.answers.company.taxOffice" label="所轄税務署 (任意)" placeholder="例: 麹町" hint="「〇〇税務署長」の〇〇の部分です。分からなければ空欄で構いません。" />
  </div>
</template>
```

`src/ui/steps/SelfStep.vue`:
```vue
<script setup lang="ts">
import { store } from '../store';
import TextField from '../fields/TextField.vue';
import DateField from '../fields/DateField.vue';
import CheckField from '../fields/CheckField.vue';
</script>

<template>
  <div class="grid gap-2 lg:grid-cols-2">
    <TextField v-model="store.answers.self.name" label="氏名" placeholder="山田 花子" />
    <TextField v-model="store.answers.self.kana" label="フリガナ" placeholder="ヤマダ ハナコ" />
    <DateField v-model="store.answers.self.birthDate" label="生年月日" />
    <TextField v-model="store.answers.self.postalCode" label="郵便番号" inputmode="numeric" placeholder="100-0001" />
    <TextField v-model="store.answers.self.address" label="住所 (令和8年12月31日の時点)" class="lg:col-span-2" />
    <TextField v-model="store.answers.self.householderName" label="世帯主の氏名" />
    <TextField v-model="store.answers.self.householderRelation" label="世帯主とあなたの続柄" placeholder="本人、夫、父 など" />
    <div class="lg:col-span-2">
      <CheckField
        v-model="store.answers.options.includeMyNumber"
        label="申告書にマイナンバーを書く"
        hint="会社が既にマイナンバーを管理していれば書かなくて構いません。会社の指示に従ってください。"
      />
    </div>
    <TextField v-if="store.answers.options.includeMyNumber" v-model="store.answers.self.myNumber" label="あなたのマイナンバー (12桁)" inputmode="numeric" :maxlength="12" />
  </div>
</template>
```

`src/ui/steps/IncomeStep.vue`:
```vue
<script setup lang="ts">
import { store, summary } from '../store';
import YenField from '../fields/YenField.vue';
import { formatYen } from '../format';
</script>

<template>
  <div class="space-y-2">
    <YenField
      v-model="store.answers.income.salaryRevenue"
      label="今の会社からの今年の給与収入の見込み (税金などが引かれる前の額)"
      hint="1月から12月に支払われる給与と賞与の合計です。12月分と冬の賞与の見込みも含めてください。年の途中で入社し、前の会社の源泉徴収票を出す場合は、その分も足してください。"
    />
    <YenField
      v-model="store.answers.income.otherIncome"
      label="給与以外の所得の見込み (任意)"
      hint="副業の事業所得や不動産所得など、収入から経費を引いた「所得」の額です。無ければ 0 のままで構いません。"
    />
    <div class="stats stats-vertical lg:stats-horizontal shadow-sm w-full">
      <div class="stat">
        <div class="stat-title">給与所得</div>
        <div class="stat-value text-xl">{{ formatYen(summary.self.salaryIncome) }}</div>
      </div>
      <div class="stat">
        <div class="stat-title">合計所得の見積額</div>
        <div class="stat-value text-xl">{{ formatYen(summary.self.total) }}</div>
      </div>
      <div class="stat">
        <div class="stat-title">基礎控除</div>
        <div class="stat-value text-xl">{{ formatYen(summary.self.basic) }}</div>
      </div>
    </div>
  </div>
</template>
```

`src/ui/steps/SelfStatusStep.vue`:
```vue
<script setup lang="ts">
import { store } from '../store';
import SelectField from '../fields/SelectField.vue';
import CheckField from '../fields/CheckField.vue';
</script>

<template>
  <div class="space-y-2">
    <SelectField
      v-model="store.answers.self.disability"
      label="あなたは障害者に当たりますか"
      :options="[
        { value: 'none', label: '当たらない' },
        { value: 'general', label: '障害者 (身体障害者手帳 3〜6級など)' },
        { value: 'special', label: '特別障害者 (身体障害者手帳 1・2級など)' },
      ]"
    />
    <SelectField
      v-model="store.answers.self.widowStatus"
      label="寡婦またはひとり親に当たりますか"
      hint="ひとり親: 婚姻していない (または配偶者の生死が不明) で、所得 62万円以下の生計を一にする子がいる人。寡婦: 夫と離婚・死別した後に婚姻しておらず、ひとり親に当たらない女性 (離婚の場合は扶養親族がいること)。どちらも合計所得 500万円以下で、事実上の婚姻関係にある人がいないことが条件です。"
      :options="[
        { value: 'none', label: '当たらない' },
        { value: 'widow', label: '寡婦' },
        { value: 'singleParent', label: 'ひとり親' },
      ]"
    />
    <CheckField
      v-model="store.answers.self.workingStudent"
      label="勤労学生に当たる"
      hint="学校に通う学生で、合計所得 89万円以下 (給与だけなら年収 163万円以下)、給与以外の所得が 10万円以下の人です。"
    />
  </div>
</template>
```

`src/ui/steps/index.ts`:
```ts
import type { Component } from 'vue';
import type { StepId } from '../../flow/steps';
import IntroStep from './IntroStep.vue';
import CompanyStep from './CompanyStep.vue';
import SelfStep from './SelfStep.vue';
import IncomeStep from './IncomeStep.vue';
import SelfStatusStep from './SelfStatusStep.vue';
import PlaceholderStep from './PlaceholderStep.vue';

export const STEP_COMPONENTS: Record<StepId, Component> = {
  intro: IntroStep,
  company: CompanyStep,
  self: SelfStep,
  income: IncomeStep,
  selfStatus: SelfStatusStep,
  spouse: PlaceholderStep,
  relatives: PlaceholderStep,
  fuyoR8: PlaceholderStep,
  life: PlaceholderStep,
  earthquake: PlaceholderStep,
  social: PlaceholderStep,
  review: PlaceholderStep,
};
```

`src/App.vue`:
```vue
<script setup lang="ts">
import AppShell from './ui/layout/AppShell.vue';
</script>

<template>
  <AppShell />
</template>
```

- [ ] **Step 5: 型とビルドを確かめる**

Run: `npm run build` → エラーなし
Run: `npm test` → all passed

- [ ] **Step 6: 画面を目で確かめる**

`npm run dev` を起動し、Playwright MCP (`browser_resize` で 390x844 と 1440x900) で次を確かめる。
- スマホ幅: 上に進み具合、下に「戻る/次へ」が固定、☰ で節の一覧が開く、控除のまとめは折りたたみ
- PC 幅: 左に節の一覧、中央にフォーム、右に控除のまとめ
- 会社名を空のまま「次へ」でエラーが出て進まない。入力すると進む
- 給与収入に 5000000 を入れると、まとめに「合計所得の見積額 3,560,000円」「基礎控除 1,040,000円」
- 再読み込みしても入力が残っている

- [ ] **Step 7: Commit**

```bash
git add src
git commit -m "feat(ui): 画面の骨格 (スマホ/PC)、入力部品、基本情報の質問"
```

---

### Task 10: 配偶者・扶養親族・令和8年分の質問

**Files:**
- Create: `src/ui/steps/SpouseStep.vue`, `src/ui/steps/RelativesStep.vue`, `src/ui/steps/RelativeForm.vue`, `src/ui/steps/FuyoR8Step.vue`, `src/ui/labels.ts`
- Modify: `src/ui/steps/index.ts` (spouse, relatives, fuyoR8 を差し替え)

**Interfaces:**
- Consumes: `store`, `summary`, 入力部品、`newRelative`, `RelativeClass`
- Produces: `CLASS_LABEL: Record<RelativeClass, string>`、`RELATION_OPTIONS`、`DISABILITY_OPTIONS` (`src/ui/labels.ts`)

- [ ] **Step 1: 表示用の文言を書く**

`src/ui/labels.ts`:
```ts
import type { RelativeClass } from '../domain/relatives';

export const CLASS_LABEL: Record<RelativeClass, string> = {
  nensho: '16歳未満の扶養親族 (控除なし、住民税の欄に記載)',
  ippan: '一般の控除対象扶養親族',
  tokutei: '特定扶養親族 (19〜22歳)',
  rojin: '老人扶養親族 (70歳以上)',
  dokyoRoshin: '同居老親等 (70歳以上の同居の父母・祖父母)',
  tokuteiShinzoku: '特定親族 (19〜22歳、所得 62万円超 123万円以下)',
  excluded: '控除の対象外',
};

export const RELATION_OPTIONS = [
  { value: 'child', label: '子' },
  { value: 'grandchild', label: '孫' },
  { value: 'parent', label: 'あなたの父母' },
  { value: 'grandparent', label: 'あなたの祖父母' },
  { value: 'spouseParent', label: '配偶者の父母' },
  { value: 'spouseGrandparent', label: '配偶者の祖父母' },
  { value: 'sibling', label: '兄弟姉妹' },
  { value: 'other', label: 'その他の親族' },
];

export const DISABILITY_OPTIONS = [
  { value: 'none', label: '当たらない' },
  { value: 'general', label: '障害者' },
  { value: 'special', label: '特別障害者' },
];
```

- [ ] **Step 2: 配偶者の質問を書く**

`src/ui/steps/SpouseStep.vue`:
```vue
<script setup lang="ts">
import { store, summary } from '../store';
import TextField from '../fields/TextField.vue';
import DateField from '../fields/DateField.vue';
import YenField from '../fields/YenField.vue';
import SelectField from '../fields/SelectField.vue';
import CheckField from '../fields/CheckField.vue';
import { DISABILITY_OPTIONS } from '../labels';
import { formatYen } from '../format';
</script>

<template>
  <div class="space-y-2">
    <CheckField v-model="store.answers.spouse.exists" label="配偶者 (夫または妻) がいる" hint="婚姻届を出している配偶者に限ります。内縁の人は含みません。" />
    <template v-if="store.answers.spouse.exists">
      <div class="grid gap-2 lg:grid-cols-2">
        <TextField v-model="store.answers.spouse.name" label="配偶者の氏名" />
        <TextField v-model="store.answers.spouse.kana" label="フリガナ" />
        <DateField v-model="store.answers.spouse.birthDate" label="生年月日" />
        <TextField v-if="store.answers.options.includeMyNumber" v-model="store.answers.spouse.myNumber" label="配偶者のマイナンバー" inputmode="numeric" :maxlength="12" />
        <YenField v-model="store.answers.spouse.income.salaryRevenue" label="配偶者の今年の給与収入の見込み" />
        <YenField v-model="store.answers.spouse.income.otherIncome" label="配偶者の給与以外の所得の見込み" hint="年金・事業などの所得です。無ければ 0。" />
        <SelectField v-model="store.answers.spouse.disability" label="配偶者は障害者に当たりますか" :options="DISABILITY_OPTIONS" />
        <div>
          <CheckField v-model="store.answers.spouse.cohabiting" label="あなたと同居している" />
          <CheckField v-model="store.answers.spouse.nonResident" label="国外に住んでいる (非居住者)" />
        </div>
        <TextField v-if="!store.answers.spouse.cohabiting" v-model="store.answers.spouse.address" label="配偶者の住所" class="lg:col-span-2" />
      </div>
      <div v-if="summary.spouse" class="alert">
        <span>
          配偶者の合計所得の見積額は {{ formatYen(summary.spouse.total) }} です。
          <template v-if="summary.spouse.kind === 'deduction'">配偶者控除 {{ formatYen(summary.spouse.amount) }} を受けられます。</template>
          <template v-else-if="summary.spouse.kind === 'special'">配偶者特別控除 {{ formatYen(summary.spouse.amount) }} を受けられます。</template>
          <template v-else>配偶者控除・配偶者特別控除は受けられません。</template>
        </span>
      </div>
    </template>
  </div>
</template>
```

- [ ] **Step 3: 親族の一覧と編集を書く** (編集は daisyUI の modal)

`src/ui/steps/RelativeForm.vue`:
```vue
<script setup lang="ts">
import type { Relative } from '../../domain/types';
import { store } from '../store';
import TextField from '../fields/TextField.vue';
import DateField from '../fields/DateField.vue';
import YenField from '../fields/YenField.vue';
import SelectField from '../fields/SelectField.vue';
import CheckField from '../fields/CheckField.vue';
import { DISABILITY_OPTIONS, RELATION_OPTIONS } from '../labels';
const r = defineModel<Relative>({ required: true });
</script>

<template>
  <div class="grid gap-2 lg:grid-cols-2">
    <TextField v-model="r.name" label="氏名" />
    <TextField v-model="r.kana" label="フリガナ" />
    <SelectField v-model="r.relationKind" label="あなたとの関係" :options="RELATION_OPTIONS" />
    <TextField v-model="r.relationLabel" label="続柄 (申告書に書く表記)" placeholder="長男、二女、父 など" />
    <DateField v-model="r.birthDate" label="生年月日" />
    <TextField v-if="store.answers.options.includeMyNumber" v-model="r.myNumber" label="マイナンバー" inputmode="numeric" :maxlength="12" />
    <YenField v-model="r.income.salaryRevenue" label="今年の給与収入の見込み" hint="アルバイト代なども含みます。" />
    <YenField v-model="r.income.otherIncome" label="給与以外の所得の見込み" hint="年金などの所得です。無ければ 0。" />
    <SelectField v-model="r.disability" label="障害者に当たりますか" :options="DISABILITY_OPTIONS" />
    <div>
      <CheckField v-model="r.cohabiting" label="あなたと同居している" />
      <CheckField v-model="r.nonResident" label="国外に住んでいる (非居住者)" />
    </div>
    <TextField v-if="!r.cohabiting" v-model="r.address" label="住所" class="lg:col-span-2" />
    <TextField
      v-model="r.changeNote"
      label="今年の異動 (任意)"
      class="lg:col-span-2"
      placeholder="例: 令和8年5月1日 出生"
      hint="今年、出生・結婚・死亡・就職などで扶養の状況が変わった場合に書きます。"
    />
  </div>
</template>
```

`src/ui/steps/RelativesStep.vue`:
```vue
<script setup lang="ts">
import { ref } from 'vue';
import { store, summary } from '../store';
import { newRelative } from '../../model/answers';
import type { Relative } from '../../domain/types';
import RelativeForm from './RelativeForm.vue';
import { CLASS_LABEL } from '../labels';
import { formatYen } from '../format';

const dialog = ref<HTMLDialogElement | null>(null);
const editing = ref<Relative>(newRelative());
const editingIndex = ref<number | null>(null);

function open(i: number | null) {
  editingIndex.value = i;
  editing.value = i === null ? newRelative() : (JSON.parse(JSON.stringify(store.answers.relatives[i])) as Relative);
  dialog.value?.showModal();
}
function save() {
  if (editingIndex.value === null) store.answers.relatives.push(editing.value);
  else store.answers.relatives[editingIndex.value] = editing.value;
  dialog.value?.close();
}
function remove(i: number) {
  if (confirm(`${store.answers.relatives[i]?.name || 'この親族'} を削除しますか?`)) store.answers.relatives.splice(i, 1);
}
</script>

<template>
  <div class="space-y-3">
    <p>あなたと生計を一にする配偶者以外の親族 (子、父母など) を追加してください。16歳未満の子も追加します (住民税の欄に書くため)。</p>
    <div v-for="(r, i) in store.answers.relatives" :key="r.id" class="card card-border bg-base-100">
      <div class="card-body p-4 flex-row items-center gap-3">
        <div class="flex-1 min-w-0">
          <p class="font-semibold">{{ r.name || '(氏名未入力)' }} <span class="opacity-70 text-sm">{{ r.relationLabel }}</span></p>
          <p class="text-sm">
            <span class="badge badge-soft badge-primary">{{ CLASS_LABEL[summary.relatives[i]!.cls] }}</span>
            <span class="ml-2 opacity-70">所得見積額 {{ formatYen(summary.relatives[i]!.total) }}</span>
          </p>
        </div>
        <button class="btn btn-sm" @click="open(i)">編集</button>
        <button class="btn btn-sm btn-ghost" @click="remove(i)">削除</button>
      </div>
    </div>
    <button class="btn btn-outline btn-primary w-full lg:w-auto" @click="open(null)">親族を追加</button>

    <dialog ref="dialog" class="modal modal-bottom sm:modal-middle">
      <div class="modal-box max-w-3xl">
        <h3 class="text-lg font-bold mb-2">{{ editingIndex === null ? '親族を追加' : '親族を編集' }}</h3>
        <RelativeForm v-model="editing" />
        <div class="modal-action">
          <button class="btn" @click="dialog?.close()">やめる</button>
          <button class="btn btn-primary" @click="save">保存</button>
        </div>
      </div>
      <form method="dialog" class="modal-backdrop"><button>閉じる</button></form>
    </dialog>
  </div>
</template>
```
`JSON.parse(JSON.stringify(...))` は Vue の Proxy を外した複製を作るため。

- [ ] **Step 4: 令和8年分の質問を書く**

`src/ui/steps/FuyoR8Step.vue`:
```vue
<script setup lang="ts">
import { computed } from 'vue';
import { store, summary } from '../store';

const value = computed({
  get: () => (store.answers.options.submitFuyoR8 === null ? '' : String(store.answers.options.submitFuyoR8)),
  set: (v: string) => (store.answers.options.submitFuyoR8 = v === 'true'),
});
</script>

<template>
  <div class="space-y-3">
    <p>令和8年分の扶養控除等申告書は、年の初めに会社に出しているはずです。今年の途中で家族の状況が変わった場合は、年末調整の前に出し直します。</p>
    <div v-if="summary.suggestFuyoR8" role="alert" class="alert alert-warning">
      <span>出し直しが必要そうです。今年の異動が書かれた親族がいるか、扶養の所得の上限が 58万円から 62万円に上がったことで新たに扶養に入る人がいます。</span>
    </div>
    <div v-else role="alert" class="alert">
      <span>入力内容からは、出し直しは不要に見えます。年の初めに出した内容から変わっていなければ「出し直さない」を選んでください。</span>
    </div>
    <div class="flex flex-col gap-2">
      <label class="label cursor-pointer gap-3 text-base-content">
        <input v-model="value" type="radio" value="true" class="radio radio-primary" />
        <span>令和8年分を出し直す (令和9年分と一緒に作る)</span>
      </label>
      <label class="label cursor-pointer gap-3 text-base-content">
        <input v-model="value" type="radio" value="false" class="radio radio-primary" />
        <span>出し直さない (令和9年分だけ作る)</span>
      </label>
    </div>
  </div>
</template>
```

- [ ] **Step 5: 差し替えて確かめる**

`src/ui/steps/index.ts` の import に `SpouseStep`, `RelativesStep`, `FuyoR8Step` を足し、`spouse: SpouseStep, relatives: RelativesStep, fuyoR8: FuyoR8Step` にする。

Run: `npm run build` → エラーなし
画面確認 (390x844 と 1440x900): 配偶者の収入 1,000,000 で「配偶者控除 380,000円」、親族に 2005-04-01 生まれ・給与 1,500,000 を追加すると「特定親族」のバッジ、モーダルがスマホでは下から出る

- [ ] **Step 6: Commit**

```bash
git add src
git commit -m "feat(ui): 配偶者・扶養親族・令和8年分の出し直しの質問"
```

---

### Task 11: 生命保険・地震保険・社会保険料などの質問

**Files:**
- Create: `src/ui/steps/ListEditor.vue`, `src/ui/steps/LifeStep.vue`, `src/ui/steps/EarthquakeStep.vue`, `src/ui/steps/SocialStep.vue`
- Modify: `src/ui/steps/index.ts` (life, earthquake, social を差し替え)

**Interfaces:**
- Consumes: `newLifePolicy`, `newEarthquakePolicy`, `newSocialInsurance`, 入力部品
- Produces: `ListEditor` (props: `items: T[]`, `addLabel: string`, `create: () => T`, `title: (item: T) => string`, `subtitle: (item: T) => string`; slot `form` に `{ item }` を渡す。追加・編集・削除を modal で行い `items` を直接変更する)

- [ ] **Step 1: 一覧の共通部品を書く**

`src/ui/steps/ListEditor.vue`:
```vue
<script setup lang="ts" generic="T extends { id: string }">
import { ref } from 'vue';

const props = defineProps<{
  items: T[];
  addLabel: string;
  create: () => T;
  title: (item: T) => string;
  subtitle: (item: T) => string;
}>();

const dialog = ref<HTMLDialogElement | null>(null);
const editing = ref<T | null>(null);
const editingIndex = ref<number | null>(null);

function open(i: number | null) {
  editingIndex.value = i;
  editing.value = i === null ? props.create() : (JSON.parse(JSON.stringify(props.items[i])) as T);
  dialog.value?.showModal();
}
function save() {
  if (!editing.value) return;
  if (editingIndex.value === null) props.items.push(editing.value);
  else props.items[editingIndex.value] = editing.value;
  dialog.value?.close();
}
function remove(i: number) {
  if (confirm('削除しますか?')) props.items.splice(i, 1);
}
</script>

<template>
  <div class="space-y-3">
    <div v-for="(it, i) in items" :key="it.id" class="card card-border bg-base-100">
      <div class="card-body p-4 flex-row items-center gap-3">
        <div class="flex-1 min-w-0">
          <p class="font-semibold">{{ title(it) }}</p>
          <p class="text-sm opacity-70">{{ subtitle(it) }}</p>
        </div>
        <button class="btn btn-sm" @click="open(i)">編集</button>
        <button class="btn btn-sm btn-ghost" @click="remove(i)">削除</button>
      </div>
    </div>
    <button class="btn btn-outline btn-primary w-full lg:w-auto" @click="open(null)">{{ addLabel }}</button>
    <dialog ref="dialog" class="modal modal-bottom sm:modal-middle">
      <div class="modal-box max-w-3xl">
        <slot v-if="editing" name="form" :item="editing" />
        <div class="modal-action">
          <button class="btn" @click="dialog?.close()">やめる</button>
          <button class="btn btn-primary" @click="save">保存</button>
        </div>
      </div>
      <form method="dialog" class="modal-backdrop"><button>閉じる</button></form>
    </dialog>
  </div>
</template>
```

- [ ] **Step 2: 生命保険の質問を書く**

`src/ui/steps/LifeStep.vue`:
```vue
<script setup lang="ts">
import { store, summary } from '../store';
import { newLifePolicy } from '../../model/answers';
import type { LifePolicy } from '../../domain/types';
import ListEditor from './ListEditor.vue';
import TextField from '../fields/TextField.vue';
import YenField from '../fields/YenField.vue';
import SelectField from '../fields/SelectField.vue';
import DateField from '../fields/DateField.vue';
import { formatYen } from '../format';

const CATEGORY = { general: '一般の生命保険', care: '介護医療保険', pension: '個人年金保険' } as const;
const title = (p: LifePolicy) => `${p.company || '(会社名未入力)'} ${CATEGORY[p.category]}`;
const subtitle = (p: LifePolicy) => `${p.category === 'care' ? '' : p.era === 'new' ? '新契約 ' : '旧契約 '}${formatYen(p.paid)}`;
</script>

<template>
  <div class="space-y-3">
    <p>保険会社から届いた「生命保険料控除証明書」を見ながら入力してください。証明書の「新・旧」の区分と、「一般・介護医療・個人年金」の区分をそのまま選びます。</p>
    <ListEditor :items="store.answers.lifePolicies" add-label="生命保険を追加" :create="newLifePolicy" :title="title" :subtitle="subtitle">
      <template #form="{ item }">
        <div class="grid gap-2 lg:grid-cols-2">
          <TextField v-model="item.company" label="保険会社等の名称" />
          <TextField v-model="item.kind" label="保険等の種類" placeholder="終身、定期、医療 など" />
          <SelectField v-model="item.category" label="区分" :options="[
            { value: 'general', label: '一般の生命保険' },
            { value: 'care', label: '介護医療保険' },
            { value: 'pension', label: '個人年金保険' },
          ]" />
          <SelectField v-if="item.category !== 'care'" v-model="item.era" label="新・旧の区分" hint="平成24年1月1日以後の契約は新、それより前は旧です。" :options="[
            { value: 'new', label: '新' },
            { value: 'old', label: '旧' },
          ]" />
          <TextField v-model="item.period" label="保険期間 (年金は支払期間)" placeholder="終身、20年 など" />
          <TextField v-model="item.holderName" label="保険等の契約者の氏名" />
          <TextField v-model="item.beneficiaryName" label="保険金等の受取人の氏名" />
          <TextField v-model="item.beneficiaryRelation" label="受取人のあなたとの続柄" placeholder="本人、妻 など" />
          <DateField v-if="item.category === 'pension'" v-model="item.pensionStartDate" label="年金の支払開始日" />
          <YenField v-model="item.paid" label="今年支払った保険料の額" hint="証明書の「申告額」(12月まで払った場合の見込み額) を入力します。" />
        </div>
      </template>
    </ListEditor>
    <div class="alert">
      <span>生命保険料控除: {{ formatYen(summary.life.total) }}<template v-if="summary.hasUnder23Dependent"> (23歳未満の扶養親族がいるため、一般の生命保険は上限 6万円)</template></span>
    </div>
  </div>
</template>
```
介護医療保険を選んだときは `era` を `'new'` のまま使う (計算は Task 5 で新旧を合算している)。

- [ ] **Step 3: 地震保険の質問を書く**

`src/ui/steps/EarthquakeStep.vue`:
```vue
<script setup lang="ts">
import { store, summary } from '../store';
import { newEarthquakePolicy } from '../../model/answers';
import type { EarthquakePolicy } from '../../domain/types';
import ListEditor from './ListEditor.vue';
import TextField from '../fields/TextField.vue';
import YenField from '../fields/YenField.vue';
import SelectField from '../fields/SelectField.vue';
import { formatYen } from '../format';

const title = (p: EarthquakePolicy) => p.company || '(会社名未入力)';
const subtitle = (p: EarthquakePolicy) => `${p.type === 'earthquake' ? '地震保険料' : '旧長期損害保険料'} ${formatYen(p.paid)}`;
</script>

<template>
  <div class="space-y-3">
    <p>損害保険会社から届いた「地震保険料控除証明書」を見ながら入力してください。</p>
    <ListEditor :items="store.answers.earthquakePolicies" add-label="地震保険を追加" :create="newEarthquakePolicy" :title="title" :subtitle="subtitle">
      <template #form="{ item }">
        <div class="grid gap-2 lg:grid-cols-2">
          <TextField v-model="item.company" label="保険会社等の名称" />
          <TextField v-model="item.kind" label="保険等の種類 (目的)" placeholder="地震、火災 など" />
          <SelectField v-model="item.type" label="地震保険料か旧長期損害保険料か" :options="[
            { value: 'earthquake', label: '地震保険料' },
            { value: 'oldLongTerm', label: '旧長期損害保険料 (平成18年以前の長期契約)' },
          ]" />
          <TextField v-model="item.period" label="保険期間" />
          <TextField v-model="item.holderName" label="保険等の契約者の氏名" />
          <TextField v-model="item.object" label="保険の対象" placeholder="家屋、家財 など" />
          <TextField v-model="item.location" label="対象の所在地 (任意)" class="lg:col-span-2" />
          <YenField v-model="item.paid" label="今年支払った保険料の額" />
        </div>
      </template>
    </ListEditor>
    <div class="alert"><span>地震保険料控除: {{ formatYen(summary.earthquake.amount) }}</span></div>
  </div>
</template>
```

- [ ] **Step 4: 社会保険料などの質問を書く**

`src/ui/steps/SocialStep.vue`:
```vue
<script setup lang="ts">
import { store, summary } from '../store';
import { newSocialInsurance } from '../../model/answers';
import type { SocialInsurance } from '../../domain/types';
import ListEditor from './ListEditor.vue';
import TextField from '../fields/TextField.vue';
import YenField from '../fields/YenField.vue';
import { formatYen } from '../format';

const title = (p: SocialInsurance) => p.kind || '(種類未入力)';
const subtitle = (p: SocialInsurance) => `${p.burdenName} ${formatYen(p.paid)}`;
</script>

<template>
  <div class="space-y-4">
    <p>給与から引かれている社会保険料は会社が計算するので、ここには入れません。あなたが自分で払った分 (家族の分を含む) だけを入力します。</p>
    <h2 class="font-semibold">社会保険料</h2>
    <ListEditor :items="store.answers.socialInsurances" add-label="社会保険料を追加" :create="newSocialInsurance" :title="title" :subtitle="subtitle">
      <template #form="{ item }">
        <div class="grid gap-2 lg:grid-cols-2">
          <TextField v-model="item.kind" label="社会保険の種類" placeholder="国民年金保険料、国民健康保険税 など" />
          <TextField v-model="item.payee" label="保険料の支払先" placeholder="日本年金機構、〇〇市 など" />
          <TextField v-model="item.burdenName" label="負担することになっている人の氏名" />
          <TextField v-model="item.burdenRelation" label="その人のあなたとの続柄" placeholder="本人、子 など" />
          <YenField v-model="item.paid" label="今年支払った保険料の額" hint="国民年金保険料は証明書の添付が必要です。" />
        </div>
      </template>
    </ListEditor>
    <h2 class="font-semibold">小規模企業共済等掛金 (自分で払った分)</h2>
    <div class="grid gap-2 lg:grid-cols-2">
      <YenField v-model="store.answers.smallBusiness.ideco" label="個人型確定拠出年金 (iDeCo) の掛金" hint="給与から天引きされている場合は入れません。" />
      <YenField v-model="store.answers.smallBusiness.dcCorporate" label="企業型確定拠出年金の加入者掛金" />
      <YenField v-model="store.answers.smallBusiness.smeMutual" label="小規模企業共済の掛金" />
      <YenField v-model="store.answers.smallBusiness.disabilityMutual" label="心身障害者扶養共済の掛金" />
    </div>
    <div class="alert"><span>社会保険料控除: {{ formatYen(summary.social) }} / 小規模企業共済等掛金控除: {{ formatYen(summary.smallBusiness) }}</span></div>
  </div>
</template>
```

- [ ] **Step 5: 差し替えて確かめる**

`src/ui/steps/index.ts` に `LifeStep`, `EarthquakeStep`, `SocialStep` を足して差し替える。

Run: `npm run build` → エラーなし
画面確認: 一般・新 100,000円 を追加すると生命保険料控除 40,000円。介護医療を選ぶと新・旧の選択が消える

- [ ] **Step 6: Commit**

```bash
git add src
git commit -m "feat(ui): 生命保険・地震保険・社会保険料などの質問"
```

---

### Task 12: 様式 PDF とフォントの取得

**Files:**
- Create: `public/templates/2026bun_01.pdf`, `public/templates/2026bun_06.pdf`, `public/templates/2026bun_04.pdf`, `public/templates/SOURCES.md`, `public/fonts/ipaexg.ttf`, `public/fonts/IPA_Font_License_Agreement_v1.0.txt`
- (取得できた場合だけ) `public/templates/2027bun_01.pdf`

**Interfaces:**
- Produces: 上のファイル。`SOURCES.md` に取得元 URL・取得日・SHA-256・印字の確認結果

- [ ] **Step 1: 国税庁から直接取れるか確かめる**

Run (PowerShell): `Invoke-WebRequest -Method Head https://www.nta.go.jp/taxes/tetsuzuki/shinsei/annai/gensen/pdf/2027bun_01.pdf | Select-Object StatusCode`
- 200 なら 4 つとも `https://www.nta.go.jp/taxes/tetsuzuki/shinsei/annai/gensen/pdf/<名前>.pdf` から取る (Step 3 へ)
- 503 (2026-12-11 時点の状態) なら Step 2 の Web アーカイブから取る

- [ ] **Step 2: Web アーカイブから取る**

アーカイブは連続アクセスで 429 を返すので、1 ファイルごとに 30 秒以上あけ、`id_` 付きの URL (中身そのまま) を使う。2026-12-11 に CDX で確認した、状態 200・application/pdf の版:

| ファイル | 版 (timestamp) | 大きさ |
|---|---|---|
| 2026bun_01.pdf | 20251112071730 より新しいものを CDX で選ぶ (下のコマンド) | 約 1.17MB |
| 2026bun_06.pdf | 20260813153650 | 594,099 |
| 2026bun_04.pdf | 20261129121020 | 833,721 |
| 2027bun_01.pdf | 無し | |

```powershell
$dst = "C:\Users\ktake\code\personal\nenmatsu_chouseisan\public\templates"
New-Item -ItemType Directory -Force $dst | Out-Null
# 2026bun_01 の最新の 200 の版を調べる
(Invoke-WebRequest "https://web.archive.org/cdx/search/cdx?url=www.nta.go.jp/taxes/tetsuzuki/shinsei/annai/gensen/pdf/2026bun_01.pdf&filter=statuscode:200&fl=timestamp,length").Content
# 一番新しい timestamp を $ts01 に入れてから
Invoke-WebRequest "https://web.archive.org/web/${ts01}id_/https://www.nta.go.jp/taxes/tetsuzuki/shinsei/annai/gensen/pdf/2026bun_01.pdf" -OutFile "$dst\2026bun_01.pdf"
Start-Sleep -Seconds 30
Invoke-WebRequest "https://web.archive.org/web/20260813153650id_/https://www.nta.go.jp/taxes/tetsuzuki/shinsei/annai/gensen/pdf/2026bun_06.pdf" -OutFile "$dst\2026bun_06.pdf"
Start-Sleep -Seconds 30
Invoke-WebRequest "https://web.archive.org/web/20261129121020id_/https://www.nta.go.jp/taxes/tetsuzuki/shinsei/annai/gensen/pdf/2026bun_04.pdf" -OutFile "$dst\2026bun_04.pdf"
```
各ファイルの先頭 5 バイトが `%PDF-` であることを確かめる (`Get-Content -Encoding Byte -TotalCount 5`)。HTML (429 のページ) だったら時間をあけて取り直す。

- [ ] **Step 3: 印字を確かめる**

`node tools/dump-text.mjs` は Task 13 で作るので、ここでは `pdfjs-dist` を使う一時的な確認をしない。代わりに各 PDF を gswin64c で PNG にして目で確かめる:
```powershell
New-Item -ItemType Directory -Force tools\out | Out-Null
gswin64c -q -dNOPAUSE -dBATCH -sDEVICE=png16m -r80 -sOutputFile=tools\out\2026bun_06-%d.png public\templates\2026bun_06.pdf
```
確かめること:
- 2026bun_06: 「令和8年分」で、配偶者の判定欄が「62万円以下」「62万円超95万円以下」、特定親族の欄があること。改正前 (58万円) の版だったら、SOURCES.md にそう書き、ユーザーに報告する (nta.go.jp の復旧後に取り直す)
- 2026bun_04: 「令和8年分」で、生命保険料控除に 23歳未満の扶養親族の特例欄があること
- 2026bun_01: 「令和8年分」。所得の判定金額の印字 (58万円か 62万円か) を記録する (設計書 6.4)
- 各ページの向きと大きさ (A4 縦か横か)

- [ ] **Step 4: 国税庁サイトの利用規約を確かめる**

`https://www.nta.go.jp/chuijiko/riyokiyaku.htm` (停止中なら Web アーカイブの写し) を読み、様式 PDF の再配布と出典表示の要件を SOURCES.md に書き写す。再配布が認められない内容だった場合は、ここで止めてユーザーに報告する。

- [ ] **Step 5: フォントを取る**

```powershell
$tmp = "$env:TEMP\ipaex"; New-Item -ItemType Directory -Force $tmp | Out-Null
Invoke-WebRequest https://moji.or.jp/wp-content/ipafont/IPAexfont/IPAexfont00401.zip -OutFile "$tmp\ipaex.zip"
Expand-Archive "$tmp\ipaex.zip" -DestinationPath $tmp -Force
New-Item -ItemType Directory -Force public\fonts | Out-Null
Copy-Item "$tmp\IPAexfont00401\ipaexg.ttf" public\fonts\
Copy-Item "$tmp\IPAexfont00401\IPA_Font_License_Agreement_v1.0.txt" public\fonts\
```

- [ ] **Step 6: SOURCES.md を書く**

`public/templates/SOURCES.md` (値は実際に取得したもので埋める):
```markdown
# 様式 PDF の出典

出典: 国税庁ホームページ (https://www.nta.go.jp/)。利用規約: <Step 4 で確認した要件>

| ファイル | 元の URL | 取得元 | 取得日 | SHA-256 | 印字の確認 |
|---|---|---|---|---|---|
| 2026bun_01.pdf | https://www.nta.go.jp/taxes/tetsuzuki/shinsei/annai/gensen/pdf/2026bun_01.pdf | <nta.go.jp か web.archive.org/web/<ts>id_/...> | <日付> | <hash> | <58万円/62万円> |
| 2026bun_06.pdf | ... | ... | ... | ... | <令和8年改正後か> |
| 2026bun_04.pdf | ... | ... | ... | ... | <23歳未満特例欄の有無> |
| 2027bun_01.pdf | ... | 未取得 (nta.go.jp 停止中、アーカイブに無し) | | | |

フォント: IPAexゴシック 004.01 (https://moji.or.jp/ipafont/)。IPA フォントライセンス v1.0 (public/fonts/IPA_Font_License_Agreement_v1.0.txt)。
```
SHA-256 は `Get-FileHash public\templates\*.pdf` で求める。

- [ ] **Step 7: Commit**

```bash
git add public
git commit -m "chore: 国税庁の様式 PDF と IPAex フォントを追加 (出典を SOURCES.md に記録)"
```

---

### Task 13: PDF の書き込み処理と座標合わせの道具

**Files:**
- Create: `src/forms/types.ts`, `src/forms/fill.ts`, `src/forms/fill.test.ts`, `src/forms/render.ts`, `src/forms/render.test.ts`, `src/forms/testAssets.ts`, `tools/dump-text.mjs`, `tools/layout-proof.ts`

**Interfaces:**
- Consumes: `toWareki`, `EraCode`
- Produces:
  - `interface FieldBox { page: number; x: number; y: number; w: number; size: number; align?: 'left' | 'center' | 'right'; pitch?: number }` (座標は PDF の pt、原点は左下、y は文字の基線)
  - `interface Layout { template: string; fields: Record<string, FieldBox> }`
  - `type Sheet = Record<string, string>`
  - `type FormId = 'fuyo2026' | 'fuyo2027' | 'kiso' | 'hoken'`
  - `interface FormOutput { formId: FormId; layout: Layout; sheets: Sheet[] }`
  - `type LoadAsset = (path: string) => Promise<Uint8Array>`
  - `put(sheet: Sheet, layout: Layout, key: string, value: string | number | null | undefined): void` (空は入れない。layout に無い key は例外)
  - `putYen(sheet, layout, key, n: number): void` (0 は入れない、`1,234` 形式)
  - `putDate(sheet, layout, prefix: string, date: string): void` (`${prefix}.era.${EraCode}` に `○`、`${prefix}.y` `.m` `.d`)
  - `capacity(layout: Layout, prefix: string): number` (`${prefix}.0.` 〜 の行数)
  - `chunk<T>(items: T[], size: number): T[][]` (空なら `[[]]`)
  - `renderForms(outputs: FormOutput[], loadAsset: LoadAsset, opts?: { proof?: boolean }): Promise<Uint8Array>`
  - `nodeLoadAsset: LoadAsset` (`src/forms/testAssets.ts`、テストと tools 用。`public/` から読む)

- [ ] **Step 1: 失敗するテストを書く**

`src/forms/fill.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { put, putYen, putDate, capacity, chunk } from './fill';
import type { Layout, Sheet } from './types';

const box = { page: 0, x: 0, y: 0, w: 100, size: 8 };
const layout: Layout = {
  template: 't.pdf',
  fields: {
    name: box, amount: box, 'b.era.H': box, 'b.era.S': box, 'b.y': box, 'b.m': box, 'b.d': box,
    'row.0.name': box, 'row.1.name': box, 'row.2.name': box,
  },
};

describe('fill', () => {
  it('put は空を入れず、layout に無い欄は例外', () => {
    const s: Sheet = {};
    put(s, layout, 'name', '山田');
    put(s, layout, 'amount', '');
    expect(s).toEqual({ name: '山田' });
    expect(() => put(s, layout, 'nope', 'x')).toThrow(/nope/);
  });
  it('putYen は 3 桁区切り、0 は入れない', () => {
    const s: Sheet = {};
    putYen(s, layout, 'amount', 1234567);
    expect(s.amount).toBe('1,234,567');
    const s2: Sheet = {};
    putYen(s2, layout, 'amount', 0);
    expect(s2).toEqual({});
  });
  it('putDate は元号に ○、年月日を分けて入れる', () => {
    const s: Sheet = {};
    putDate(s, layout, 'b', '2004-01-02');
    expect(s).toEqual({ 'b.era.H': '○', 'b.y': '16', 'b.m': '1', 'b.d': '2' });
  });
  it('capacity は行数を数える', () => {
    expect(capacity(layout, 'row')).toBe(3);
    expect(capacity(layout, 'none')).toBe(0);
  });
  it('chunk は分割し、空なら 1 枚', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([], 2)).toEqual([[]]);
  });
});
```

`src/forms/render.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { renderForms } from './render';
import { nodeLoadAsset } from './testAssets';
import type { Layout } from './types';

const layout: Layout = {
  template: 'templates/2026bun_04.pdf',
  fields: {
    name: { page: 0, x: 100, y: 700, w: 80, size: 9 },
    num: { page: 0, x: 100, y: 680, w: 120, size: 9, pitch: 10 },
  },
};

describe('renderForms', () => {
  it('様式のページを枚数分コピーして書き込む', async () => {
    const tpl = await PDFDocument.load(await nodeLoadAsset(layout.template), { ignoreEncryption: true });
    const bytes = await renderForms(
      [{ formId: 'hoken', layout, sheets: [{ name: '山田 花子', num: '123456789018' }, { name: '二枚目' }] }],
      nodeLoadAsset,
    );
    const out = await PDFDocument.load(bytes);
    expect(out.getPageCount()).toBe(tpl.getPageCount() * 2);
  });
  it('layout に無い欄は例外', async () => {
    await expect(renderForms([{ formId: 'hoken', layout, sheets: [{ nope: 'x' }] }], nodeLoadAsset)).rejects.toThrow(/nope/);
  });
  it('proof は全部の欄に ID を書く', async () => {
    const bytes = await renderForms([{ formId: 'hoken', layout, sheets: [{}] }], nodeLoadAsset, { proof: true });
    expect(bytes.length).toBeGreaterThan(1000);
  });
});
```

- [ ] **Step 2: 失敗を確かめる**

Run: `npx vitest run src/forms` → FAIL (module not found)

- [ ] **Step 3: 実装する**

`src/forms/types.ts`:
```ts
export interface FieldBox {
  page: number;
  /** 欄の左端 (pt) */
  x: number;
  /** 文字の基線 (pt、原点は左下) */
  y: number;
  /** 欄の幅 (pt)。収まらなければ文字を小さくする */
  w: number;
  /** 文字の大きさ (pt) */
  size: number;
  align?: 'left' | 'center' | 'right';
  /** 1 字ずつの枠の間隔 (pt)。マイナンバーなど */
  pitch?: number;
}

export interface Layout {
  /** public/ からのパス */
  template: string;
  fields: Record<string, FieldBox>;
}

export type Sheet = Record<string, string>;

export type FormId = 'fuyo2026' | 'fuyo2027' | 'kiso' | 'hoken';

export interface FormOutput {
  formId: FormId;
  layout: Layout;
  /** 1 要素が様式 1 部 (全ページ) */
  sheets: Sheet[];
}

export type LoadAsset = (path: string) => Promise<Uint8Array>;
```

`src/forms/fill.ts`:
```ts
import { toWareki } from '../domain/age';
import type { Layout, Sheet } from './types';

export function put(sheet: Sheet, layout: Layout, key: string, value: string | number | null | undefined): void {
  if (!(key in layout.fields)) throw new Error(`${layout.template}: 欄 ${key} が layout にありません`);
  if (value === null || value === undefined || value === '') return;
  sheet[key] = String(value);
}

export function putYen(sheet: Sheet, layout: Layout, key: string, n: number): void {
  put(sheet, layout, key, n ? n.toLocaleString('ja-JP') : '');
}

export function putDate(sheet: Sheet, layout: Layout, prefix: string, date: string): void {
  const w = toWareki(date);
  if (!w) return;
  put(sheet, layout, `${prefix}.era.${w.era}`, '○');
  put(sheet, layout, `${prefix}.y`, w.year);
  put(sheet, layout, `${prefix}.m`, w.month);
  put(sheet, layout, `${prefix}.d`, w.day);
}

export function capacity(layout: Layout, prefix: string): number {
  let n = 0;
  const keys = Object.keys(layout.fields);
  while (keys.some((k) => k.startsWith(`${prefix}.${n}.`))) n++;
  return n;
}

export function chunk<T>(items: T[], size: number): T[][] {
  if (items.length === 0 || size <= 0) return [[]];
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}
```

`src/forms/render.ts`:
```ts
import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import type { FieldBox, FormOutput, Layout, LoadAsset, Sheet } from './types';

export const FONT_PATH = 'fonts/ipaexg.ttf';

function fitSize(font: PDFFont, text: string, width: number, size: number): number {
  let s = size;
  while (s > 4 && font.widthOfTextAtSize(text, s) > width) s -= 0.25;
  return s;
}

function drawField(page: PDFPage, font: PDFFont, box: FieldBox, value: string): void {
  if (box.pitch) {
    [...value].forEach((ch, i) => {
      const w = font.widthOfTextAtSize(ch, box.size);
      page.drawText(ch, { x: box.x + i * box.pitch! + (box.pitch! - w) / 2, y: box.y, size: box.size, font });
    });
    return;
  }
  const size = fitSize(font, value, box.w, box.size);
  const w = font.widthOfTextAtSize(value, size);
  const x = box.align === 'right' ? box.x + box.w - w : box.align === 'center' ? box.x + (box.w - w) / 2 : box.x;
  page.drawText(value, { x, y: box.y, size, font });
}

function proofSheet(layout: Layout): Sheet {
  return Object.fromEntries(
    Object.entries(layout.fields).map(([k, b]) => [k, b.pitch ? '1234567890123'.slice(0, Math.max(1, Math.floor(b.w / b.pitch))) : k]),
  );
}

export async function renderForms(outputs: FormOutput[], loadAsset: LoadAsset, opts: { proof?: boolean } = {}): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const font = await doc.embedFont(await loadAsset(FONT_PATH), { subset: true });
  for (const out of outputs) {
    const tpl = await PDFDocument.load(await loadAsset(out.layout.template), { ignoreEncryption: true });
    const indices = tpl.getPageIndices();
    for (const sheet of out.sheets) {
      const pages = await doc.copyPages(tpl, indices);
      pages.forEach((p) => doc.addPage(p));
      const values = opts.proof ? proofSheet(out.layout) : sheet;
      for (const [key, value] of Object.entries(values)) {
        const box = out.layout.fields[key];
        if (!box) throw new Error(`${out.layout.template}: 欄 ${key} が layout にありません`);
        const page = pages[box.page];
        if (!page) throw new Error(`${out.layout.template}: 欄 ${key} のページ ${box.page} がありません`);
        if (opts.proof) {
          page.drawRectangle({ x: box.x, y: box.y - 1.5, width: box.w, height: box.size + 3, borderColor: rgb(1, 0, 0), borderWidth: 0.4 });
        }
        drawField(page, font, box, value);
      }
    }
  }
  return doc.save();
}
```

`src/forms/testAssets.ts`:
```ts
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { LoadAsset } from './types';

const PUBLIC = fileURLToPath(new URL('../../public/', import.meta.url));

export const nodeLoadAsset: LoadAsset = async (path) => new Uint8Array(await readFile(PUBLIC + path));
```

- [ ] **Step 4: 通ることを確かめる**

Run: `npx vitest run src/forms` → all passed

- [ ] **Step 5: 座標合わせの道具を書く**

`tools/dump-text.mjs` (様式の印字文字と座標を出す。欄の位置を探す手がかり):
```js
// 使い方: node tools/dump-text.mjs public/templates/2026bun_06.pdf [含む文字]
import { readFile } from 'node:fs/promises';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

const [file, filter] = process.argv.slice(2);
const doc = await getDocument({ data: new Uint8Array(await readFile(file)) }).promise;
for (let p = 1; p <= doc.numPages; p++) {
  const page = await doc.getPage(p);
  const vp = page.getViewport({ scale: 1 });
  console.log(`# page ${p - 1} size ${vp.width.toFixed(1)}x${vp.height.toFixed(1)} rotate ${page.rotate}`);
  const tc = await page.getTextContent();
  for (const it of tc.items) {
    if (!('str' in it) || !it.str.trim()) continue;
    if (filter && !it.str.includes(filter)) continue;
    const [, , , , x, y] = it.transform;
    console.log(`${p - 1}\t${x.toFixed(1)}\t${y.toFixed(1)}\t${it.width.toFixed(1)}\t${it.str}`);
  }
}
```

`tools/layout-proof.ts` (全部の欄に ID と赤枠を書いた PDF を作り、PNG にする):
```ts
// 使い方: npx tsx tools/layout-proof.ts kiso   (src/forms/layouts/kiso.json を使う)
import { writeFile, mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { renderForms } from '../src/forms/render';
import { nodeLoadAsset } from '../src/forms/testAssets';
import type { Layout } from '../src/forms/types';

const name = process.argv[2];
if (!name) throw new Error('layout 名を指定してください (kiso / hoken / fuyo2026 / fuyo2027)');
const layout = (await import(`../src/forms/layouts/${name}.json`, { with: { type: 'json' } })).default as Layout;
const bytes = await renderForms([{ formId: 'kiso', layout, sheets: [{}] }], nodeLoadAsset, { proof: true });
await mkdir('tools/out', { recursive: true });
await writeFile(`tools/out/${name}-proof.pdf`, bytes);
execFileSync('gswin64c', ['-q', '-dNOPAUSE', '-dBATCH', '-sDEVICE=png16m', '-r110', `-sOutputFile=tools/out/${name}-proof-%d.png`, `tools/out/${name}-proof.pdf`]);
console.log(`tools/out/${name}-proof-*.png を開いて確認してください`);
```

Run: `node tools/dump-text.mjs public/templates/2026bun_04.pdf 保険会社` → `# page 0 size ... rotate ...` と、「保険会社」を含む行が座標付きで出る。全テンプレートで `rotate` が 0 であることを確かめる。0 でないものがあれば、座標の変換が必要になるので止めて報告する。

- [ ] **Step 6: Commit**

```bash
git add src/forms tools
git commit -m "feat(forms): pdf-lib での様式への書き込みと、座標合わせの道具"
```

---

### 座標合わせの進め方 (Task 14〜16 で共通)

各書類の layout JSON は次の手順で作る。数値は様式 PDF を測って決めるもので、計画には書けない。

1. `node tools/dump-text.mjs public/templates/<様式>.pdf > tools/out/<様式>.txt` で印字の文字と座標を出す
2. 欄の見出し (例:「保険会社等の名称」) の座標から、その欄に文字を書く位置 (`x`: 欄の左端 + 2pt 程度、`y`: 欄の下端 + 2pt 程度、`w`: 欄の幅 - 4pt) を決めて JSON に書く。行が並ぶ欄は行の間隔を測り、`row.0` 〜 `row.N` を書く
3. マイナンバーの欄は 1 字目の枠の左端を `x`、枠の間隔を `pitch` にする
4. `npx tsx tools/layout-proof.ts <名前>` で赤枠と ID を重ねた PNG を作り、Read ツールで開いて、すべての赤枠が該当する欄の中に収まっていることを確かめる。ずれていれば直して繰り返す
5. 各 Task の「欄の ID」の表にある ID はすべて JSON に入れる。様式に該当する欄が無かった ID は、mapper とテストからも消し、消した ID を Task の報告に書く。様式にあって表に無い欄は、年末調整に必要なもの (法令上の記載事項) なら ID を足して mapper に追加する

文字の大きさは、通常の欄 8pt、小さい欄 6.5pt、マイナンバー 9pt を目安にする。

---

### Task 14: 基礎控除・配偶者控除等の兼用申告書

**Files:**
- Create: `src/forms/layouts/kiso.json`, `src/forms/kiso.ts`, `src/forms/kiso.test.ts`, `src/forms/fixtures.ts`

**Interfaces:**
- Consumes: `put`, `putYen`, `putDate`, `capacity`, `chunk`, `Summary`, `Answers`, `salaryIncome`, `renderForms`, `nodeLoadAsset`
- Produces:
  - `KISO_LAYOUT: Layout` (= kiso.json)
  - `kisoSheets(a: Answers, s: Summary): Sheet[]`
  - `fixtures.ts`: `single(): Answers`、`family(): Answers` (配偶者と子 2 人)、`highIncome(): Answers` (共働き・給与 950万円・23歳未満の子)、`student(): Answers` (19〜22歳の大学生の特定親族)、`oldPolicies(): Answers` (旧契約の生命保険と地震・旧長期損害保険、国民年金、iDeCo)

**欄の ID** (様式 2026bun_06):

| ID | 内容 | 入れる値 |
|---|---|---|
| `payer.name` / `payer.corpNumber` / `payer.address` / `payer.taxOffice` | 給与の支払者 | company の各値 (法人番号は pitch) |
| `self.kana` / `self.name` / `self.myNumber` / `self.address` | あなた | self の各値。myNumber は `includeMyNumber` の時だけ |
| `basic.salaryRevenue` / `basic.salaryIncome` / `basic.otherIncome` / `basic.total` | 基礎控除の所得の計算 | `a.income.salaryRevenue`, `s.self.salaryIncome - s.self.adjustment`, `a.income.otherIncome`, `s.self.total` |
| `basic.check.0` 〜 `basic.check.6` | 判定 (900万円以下 / 900-950万円 / 950-1,000万円 / 1,000-2,350万円 / 2,350-2,400万円 / 2,400-2,450万円 / 2,450-2,500万円) | 該当行に `✓` |
| `basic.kubun1` | 区分Ⅰ | `A` / `B` / `C` |
| `basic.amount` | 基礎控除の額 | `s.self.basic` |
| `spouse.kana` / `spouse.name` / `spouse.myNumber` / `spouse.address` | 配偶者の氏名等 | 配偶者控除・特別控除を受ける時だけ。address は別居の時だけ |
| `spouse.birth.era.{M,T,S,H}` / `spouse.birth.y` / `.m` / `.d` | 生年月日 | putDate |
| `spouse.nonResident` | 非居住者である配偶者 | `○` |
| `spouse.salaryRevenue` / `spouse.salaryIncome` / `spouse.otherIncome` / `spouse.total` | 配偶者の所得の見積額の計算 | |
| `spouse.kubun2.1` 〜 `spouse.kubun2.4` | 区分Ⅱ (①〜④) の判定 | 該当に `✓` |
| `spouse.deduction` / `spouse.special` | 配偶者控除の額 / 配偶者特別控除の額 | kind に応じてどちらか |
| `tokutei.N.kana` / `.name` / `.myNumber` / `.relation` / `.birth.era.H` / `.birth.y` / `.m` / `.d` / `.address` / `.nonResident` / `.salaryRevenue` / `.salaryIncome` / `.otherIncome` / `.total` / `.amount` | 特定親族 (行 N) | 特定親族ごと。生年月日は平成だけなので era は H のみ |
| `adj.check.selfSpecial` / `adj.check.spouseSpecial` / `adj.check.dependentSpecial` / `adj.check.under23` | 所得金額調整控除の要件 | 該当に `✓` |
| `adj.kana` / `adj.name` / `adj.myNumber` / `adj.relation` / `adj.birth.era.{M,T,S,H,R}` / `adj.birth.y` / `.m` / `.d` / `adj.cohabiting` / `adj.total` / `adj.fact` | 該当する人 | 配偶者または親族。cohabiting は同居なら `○`、fact は特別障害者の時 `特別障害者` |

- [ ] **Step 1: 座標を測って `src/forms/layouts/kiso.json` を作る** (上の「座標合わせの進め方」)

JSON の形:
```json
{
  "template": "templates/2026bun_06.pdf",
  "fields": {
    "payer.name": { "page": 0, "x": 0, "y": 0, "w": 0, "size": 8 }
  }
}
```
(各値は測ったもの。全 ID を書く)

- [ ] **Step 2: 典型例のデータを書く**

`src/forms/fixtures.ts`:
```ts
import { emptyAnswers, newEarthquakePolicy, newLifePolicy, newRelative, newSocialInsurance } from '../model/answers';
import type { Answers } from '../domain/types';

function common(): Answers {
  const a = emptyAnswers();
  a.company = { name: '株式会社サンプル', corporateNumber: '1234567890123', address: '東京都千代田区丸の内1-1-1', taxOffice: '麹町' };
  a.self = {
    ...a.self, name: '山田 花子', kana: 'ヤマダ ハナコ', birthDate: '1985-05-05', myNumber: '123456789018',
    postalCode: '100-0001', address: '東京都千代田区千代田1-1', householderName: '山田 花子', householderRelation: '本人',
  };
  a.options.includeMyNumber = true;
  a.options.submitFuyoR8 = false;
  a.income.salaryRevenue = 5_000_000;
  return a;
}

export function single(): Answers {
  return common();
}

export function family(): Answers {
  const a = common();
  a.spouse = { ...a.spouse, exists: true, name: '山田 太郎', kana: 'ヤマダ タロウ', birthDate: '1984-01-10', income: { salaryRevenue: 1_000_000, otherIncome: 0 } };
  a.relatives = [
    { ...newRelative(), id: 'c1', name: '山田 一郎', kana: 'ヤマダ イチロウ', relationLabel: '長男', birthDate: '2009-04-01' },
    { ...newRelative(), id: 'c2', name: '山田 二郎', kana: 'ヤマダ ジロウ', relationLabel: '二男', birthDate: '2016-04-01' },
  ];
  return a;
}

export function highIncome(): Answers {
  const a = common();
  a.income.salaryRevenue = 9_500_000;
  a.spouse = { ...a.spouse, exists: true, name: '山田 太郎', kana: 'ヤマダ タロウ', birthDate: '1984-01-10', income: { salaryRevenue: 6_000_000, otherIncome: 0 } };
  a.relatives = [{ ...newRelative(), id: 'c1', name: '山田 一郎', kana: 'ヤマダ イチロウ', relationLabel: '長男', birthDate: '2016-04-01' }];
  return a;
}

export function student(): Answers {
  const a = common();
  a.relatives = [
    {
      ...newRelative(), id: 's1', name: '山田 三郎', kana: 'ヤマダ サブロウ', relationLabel: '三男', birthDate: '2005-04-01',
      cohabiting: false, address: '京都府京都市左京区1-1', income: { salaryRevenue: 1_500_000, otherIncome: 0 },
    },
  ];
  return a;
}

export function oldPolicies(): Answers {
  const a = common();
  a.lifePolicies = [
    { ...newLifePolicy(), id: 'l1', company: 'A生命', kind: '終身', period: '終身', holderName: '山田 花子', beneficiaryName: '山田 太郎', beneficiaryRelation: '夫', era: 'old', paid: 120_000 },
    { ...newLifePolicy(), id: 'l2', company: 'B生命', kind: '医療', period: '終身', holderName: '山田 花子', beneficiaryName: '山田 花子', beneficiaryRelation: '本人', category: 'care', paid: 50_000 },
    { ...newLifePolicy(), id: 'l3', company: 'C生命', kind: '個人年金', period: '10年', holderName: '山田 花子', beneficiaryName: '山田 花子', beneficiaryRelation: '本人', category: 'pension', era: 'new', paid: 60_000, pensionStartDate: '2045-05-05' },
  ];
  a.earthquakePolicies = [
    { ...newEarthquakePolicy(), id: 'e1', company: 'D損保', kind: '地震', period: '1年', holderName: '山田 花子', object: '家屋', location: '東京都千代田区千代田1-1', paid: 30_000 },
    { ...newEarthquakePolicy(), id: 'e2', company: 'E損保', kind: '積立火災', period: '10年', holderName: '山田 花子', object: '家財', type: 'oldLongTerm', paid: 15_000 },
  ];
  a.socialInsurances = [{ ...newSocialInsurance(), id: 'n1', kind: '国民年金保険料', payee: '日本年金機構', burdenName: '山田 一郎', burdenRelation: '子', paid: 210_120 }];
  a.smallBusiness.ideco = 276_000;
  return a;
}
```

- [ ] **Step 3: 失敗するテストを書く**

`src/forms/kiso.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { kisoSheets, KISO_LAYOUT } from './kiso';
import { renderForms } from './render';
import { nodeLoadAsset } from './testAssets';
import { summarize } from '../domain/deductions';
import * as fx from './fixtures';

describe('kisoSheets', () => {
  it('独身: 基礎控除だけ', () => {
    const a = fx.single();
    const [sheet] = kisoSheets(a, summarize(a));
    expect(sheet).toMatchObject({ 'basic.total': '3,560,000', 'basic.check.0': '✓', 'basic.kubun1': 'A', 'basic.amount': '1,040,000' });
    expect(sheet!['spouse.name']).toBeUndefined();
  });
  it('配偶者控除', () => {
    const a = fx.family();
    const [sheet] = kisoSheets(a, summarize(a));
    expect(sheet).toMatchObject({ 'spouse.name': '山田 太郎', 'spouse.total': '260,000', 'spouse.kubun2.2': '✓', 'spouse.deduction': '380,000' });
  });
  it('所得金額調整控除の要件と該当者', () => {
    const a = fx.highIncome();
    const [sheet] = kisoSheets(a, summarize(a));
    expect(sheet).toMatchObject({ 'adj.check.under23': '✓', 'adj.name': '山田 一郎', 'adj.relation': '長男' });
  });
  it('特定親族', () => {
    const a = fx.student();
    const [sheet] = kisoSheets(a, summarize(a));
    expect(sheet).toMatchObject({ 'tokutei.0.name': '山田 三郎', 'tokutei.0.total': '760,000', 'tokutei.0.amount': '630,000' });
  });
  it.each(['single', 'family', 'highIncome', 'student'] as const)('%s の欄の値 (スナップショット)', (name) => {
    const a = fx[name]();
    expect(kisoSheets(a, summarize(a))).toMatchSnapshot();
  });
  it('PDF が作れる', async () => {
    const a = fx.family();
    const bytes = await renderForms([{ formId: 'kiso', layout: KISO_LAYOUT, sheets: kisoSheets(a, summarize(a)) }], nodeLoadAsset);
    expect(bytes.length).toBeGreaterThan(10_000);
  });
});
```

- [ ] **Step 4: 失敗を確かめる**

Run: `npx vitest run src/forms/kiso.test.ts` → FAIL (module not found)

- [ ] **Step 5: 実装する**

`src/forms/kiso.ts`:
```ts
import layoutJson from './layouts/kiso.json';
import { capacity, chunk, put, putDate, putYen } from './fill';
import { salaryIncome } from '../domain/income';
import type { Layout, Sheet } from './types';
import type { Answers } from '../domain/types';
import type { Summary } from '../domain/deductions';

export const KISO_LAYOUT = layoutJson as Layout;

const BASIC_ROWS = [9_000_000, 9_500_000, 10_000_000, 23_500_000, 24_000_000, 24_500_000, 25_000_000];

function header(sheet: Sheet, a: Answers): void {
  const L = KISO_LAYOUT;
  put(sheet, L, 'payer.name', a.company.name);
  put(sheet, L, 'payer.corpNumber', a.company.corporateNumber);
  put(sheet, L, 'payer.address', a.company.address);
  put(sheet, L, 'payer.taxOffice', a.company.taxOffice);
  put(sheet, L, 'self.kana', a.self.kana);
  put(sheet, L, 'self.name', a.self.name);
  if (a.options.includeMyNumber) put(sheet, L, 'self.myNumber', a.self.myNumber);
  put(sheet, L, 'self.address', a.self.address);
}

function basic(sheet: Sheet, a: Answers, s: Summary): void {
  const L = KISO_LAYOUT;
  putYen(sheet, L, 'basic.salaryRevenue', a.income.salaryRevenue);
  putYen(sheet, L, 'basic.salaryIncome', s.self.salaryIncome - s.self.adjustment);
  putYen(sheet, L, 'basic.otherIncome', a.income.otherIncome);
  putYen(sheet, L, 'basic.total', s.self.total);
  const row = BASIC_ROWS.findIndex((upTo) => s.self.total <= upTo);
  if (row >= 0) put(sheet, L, `basic.check.${row}`, '✓');
  put(sheet, L, 'basic.kubun1', s.self.kubun1 ?? '');
  putYen(sheet, L, 'basic.amount', s.self.basic);
}

function spouse(sheet: Sheet, a: Answers, s: Summary): void {
  const L = KISO_LAYOUT;
  const r = s.spouse;
  if (!r || !r.kind) return;
  const sp = a.spouse;
  put(sheet, L, 'spouse.kana', sp.kana);
  put(sheet, L, 'spouse.name', sp.name);
  if (a.options.includeMyNumber) put(sheet, L, 'spouse.myNumber', sp.myNumber);
  putDate(sheet, L, 'spouse.birth', sp.birthDate);
  if (!sp.cohabiting) put(sheet, L, 'spouse.address', sp.address);
  if (sp.nonResident) put(sheet, L, 'spouse.nonResident', '○');
  putYen(sheet, L, 'spouse.salaryRevenue', sp.income.salaryRevenue);
  putYen(sheet, L, 'spouse.salaryIncome', salaryIncome(sp.income.salaryRevenue));
  putYen(sheet, L, 'spouse.otherIncome', sp.income.otherIncome);
  putYen(sheet, L, 'spouse.total', r.total);
  const k = { '①': 1, '②': 2, '③': 3, '④': 4 }[r.kubun2!];
  put(sheet, L, `spouse.kubun2.${k}`, '✓');
  putYen(sheet, L, r.kind === 'deduction' ? 'spouse.deduction' : 'spouse.special', r.amount);
}

function tokuteiRows(a: Answers, s: Summary) {
  return a.relatives.filter((_, i) => s.relatives[i]!.cls === 'tokuteiShinzoku').map((r) => ({ r, res: s.relatives.find((x) => x.id === r.id)! }));
}

function adjustment(sheet: Sheet, a: Answers, s: Summary): void {
  const L = KISO_LAYOUT;
  const adj = s.adjustment;
  if (!adj.eligible || !adj.reason) return;
  put(sheet, L, `adj.check.${adj.reason}`, '✓');
  if (adj.reason === 'selfSpecial') return;
  const person = adj.reason === 'spouseSpecial' ? { ...a.spouse, relationLabel: '配偶者' } : a.relatives.find((r) => r.id === adj.relativeId);
  if (!person) return;
  const total = adj.reason === 'spouseSpecial' ? s.spouse?.total ?? 0 : s.relatives.find((r) => r.id === adj.relativeId)?.total ?? 0;
  put(sheet, L, 'adj.kana', person.kana);
  put(sheet, L, 'adj.name', person.name);
  if (a.options.includeMyNumber) put(sheet, L, 'adj.myNumber', person.myNumber);
  put(sheet, L, 'adj.relation', person.relationLabel);
  putDate(sheet, L, 'adj.birth', person.birthDate);
  if (person.cohabiting) put(sheet, L, 'adj.cohabiting', '○');
  putYen(sheet, L, 'adj.total', total);
  if (adj.reason !== 'under23') put(sheet, L, 'adj.fact', '特別障害者');
}

export function kisoSheets(a: Answers, s: Summary): Sheet[] {
  const L = KISO_LAYOUT;
  const pages = chunk(tokuteiRows(a, s), Math.max(1, capacity(L, 'tokutei')));
  return pages.map((rows, pageIndex) => {
    const sheet: Sheet = {};
    header(sheet, a);
    if (pageIndex === 0) {
      basic(sheet, a, s);
      spouse(sheet, a, s);
      adjustment(sheet, a, s);
    }
    rows.forEach(({ r, res }, i) => {
      const p = `tokutei.${i}`;
      put(sheet, L, `${p}.kana`, r.kana);
      put(sheet, L, `${p}.name`, r.name);
      if (a.options.includeMyNumber) put(sheet, L, `${p}.myNumber`, r.myNumber);
      put(sheet, L, `${p}.relation`, r.relationLabel);
      putDate(sheet, L, `${p}.birth`, r.birthDate);
      if (!r.cohabiting) put(sheet, L, `${p}.address`, r.address);
      if (r.nonResident) put(sheet, L, `${p}.nonResident`, '○');
      putYen(sheet, L, `${p}.salaryRevenue`, r.income.salaryRevenue);
      putYen(sheet, L, `${p}.salaryIncome`, salaryIncome(r.income.salaryRevenue));
      putYen(sheet, L, `${p}.otherIncome`, r.income.otherIncome);
      putYen(sheet, L, `${p}.total`, res.total);
      putYen(sheet, L, `${p}.amount`, res.tokuteiShinzokuDeduction);
    });
    return sheet;
  });
}
```
`adj.birth.era` は R まで、`tokutei.N.birth.era` は H だけを layout に持つ。putDate が layout に無い元号の欄を指すと例外になるので、特定親族 (平成16〜20年生まれ) 以外の日付をそこに入れないこと。

- [ ] **Step 6: 通ることを確かめ、PDF を目で見る**

Run: `npx vitest run src/forms/kiso.test.ts` → all passed (スナップショットが新しく作られる)

`family()` の PDF を作って PNG にし、Read ツールで開いて、記入された値が正しい欄に入っていることを確かめる:
```bash
npx tsx -e "import('./src/forms/kiso.ts').then(async m=>{const {renderForms}=await import('./src/forms/render.ts');const {nodeLoadAsset}=await import('./src/forms/testAssets.ts');const {summarize}=await import('./src/domain/deductions.ts');const fx=await import('./src/forms/fixtures.ts');const a=fx.family();const b=await renderForms([{formId:'kiso',layout:m.KISO_LAYOUT,sheets:m.kisoSheets(a,summarize(a))}],nodeLoadAsset);(await import('node:fs')).writeFileSync('tools/out/kiso-family.pdf',b)})"
gswin64c -q -dNOPAUSE -dBATCH -sDEVICE=png16m -r110 -sOutputFile=tools/out/kiso-family-%d.png tools/out/kiso-family.pdf
```
スナップショットの値は、この PNG と設計書 5 章の表で正しいと確かめた後にコミットする。

- [ ] **Step 7: Commit**

```bash
git add src/forms
git commit -m "feat(forms): 基礎控除・配偶者控除等の兼用申告書"
```

---

### Task 15: 保険料控除申告書

**Files:**
- Create: `src/forms/layouts/hoken.json`, `src/forms/hoken.ts`, `src/forms/hoken.test.ts`

**Interfaces:**
- Consumes: Task 13・14 と同じ
- Produces: `HOKEN_LAYOUT: Layout`、`hokenSheets(a: Answers, s: Summary): Sheet[]`

**欄の ID** (様式 2026bun_04):

| ID | 内容 | 入れる値 |
|---|---|---|
| `payer.name` / `payer.corpNumber` / `payer.address` / `payer.taxOffice` / `self.kana` / `self.name` / `self.address` | 見出し | Task 14 と同じ |
| `life.general.N.company` / `.kind` / `.period` / `.holder` / `.beneficiary` / `.relation` / `.era` / `.paid` | 一般の生命保険料 (行 N) | era は `新` / `旧` |
| `life.general.newSum` / `life.general.oldSum` / `life.general.newDed` / `life.general.oldDed` / `life.general.amount` | 一般の計算欄 (a 新の合計、b 旧の合計、式での控除額、控除額) | LifeCategoryResult |
| `life.care.N.company` / `.kind` / `.period` / `.holder` / `.beneficiary` / `.relation` / `.paid` | 介護医療保険料 | |
| `life.care.sum` / `life.care.amount` | 介護医療の計算欄 | |
| `life.pension.N.company` / `.kind` / `.period` / `.holder` / `.beneficiary` / `.relation` / `.startDate` / `.era` / `.paid` | 個人年金保険料 | startDate は和暦の文字列 (例: `令和27年5月5日`) |
| `life.pension.newSum` / `.oldSum` / `.newDed` / `.oldDed` / `.amount` | 個人年金の計算欄 | |
| `life.total` | 生命保険料控除額 | |
| `life.u23.name` / `life.u23.relation` / `life.u23.birth.era.{H,R}` / `.y` / `.m` / `.d` / `life.u23.total` / `life.u23.address` | 23歳未満の扶養親族 (特例) | 最初の 23歳未満の扶養親族。address は別居の時だけ |
| `eq.N.company` / `.kind` / `.period` / `.holder` / `.object` / `.location` / `.type` / `.paid` | 地震保険料 (行 N) | type は `地震` / `旧長期` |
| `eq.eqSum` / `eq.oldSum` / `eq.amount` | 地震の計算欄 | |
| `social.N.kind` / `.payee` / `.burden` / `.relation` / `.paid` | 社会保険料 (行 N) | |
| `social.total` | 合計 | |
| `sb.sme` / `sb.dcCorp` / `sb.ideco` / `sb.disability` / `sb.total` | 小規模企業共済等掛金 | |

- [ ] **Step 1: 座標を測って `src/forms/layouts/hoken.json` を作る** (`template` は `templates/2026bun_04.pdf`)

- [ ] **Step 2: 失敗するテストを書く**

`src/forms/hoken.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { hokenSheets, HOKEN_LAYOUT } from './hoken';
import { renderForms } from './render';
import { nodeLoadAsset } from './testAssets';
import { summarize } from '../domain/deductions';
import { newLifePolicy } from '../model/answers';
import * as fx from './fixtures';

describe('hokenSheets', () => {
  it('旧契約・介護医療・個人年金・地震・社会保険料・iDeCo', () => {
    const a = fx.oldPolicies();
    const [sheet] = hokenSheets(a, summarize(a));
    expect(sheet).toMatchObject({
      'life.general.0.company': 'A生命',
      'life.general.0.era': '旧',
      'life.general.oldSum': '120,000',
      'life.general.amount': '50,000',
      'life.care.amount': '32,500',
      'life.pension.0.startDate': '令和27年5月5日',
      'life.pension.amount': '35,000',
      'life.total': '117,500',
      'eq.amount': '42,500',
      'social.0.kind': '国民年金保険料',
      'social.total': '210,120',
      'sb.ideco': '276,000',
      'sb.total': '276,000',
    });
  });
  it('23歳未満の扶養親族の特例欄', () => {
    const a = fx.family();
    a.lifePolicies.push({ ...newLifePolicy(), id: 'x', company: 'A生命', paid: 100_000 });
    const [sheet] = hokenSheets(a, summarize(a));
    expect(sheet).toMatchObject({ 'life.u23.name': '山田 一郎', 'life.u23.relation': '長男', 'life.general.amount': '55,000' });
  });
  it('行が足りなければ 2 部目に続ける', () => {
    const a = fx.single();
    const n = 12;
    for (let i = 0; i < n; i++) a.lifePolicies.push({ ...newLifePolicy(), id: `p${i}`, company: `会社${i}`, paid: 1000 });
    const sheets = hokenSheets(a, summarize(a));
    expect(sheets.length).toBeGreaterThan(1);
    expect(sheets[1]!['life.general.0.company']).toBeDefined();
    expect(sheets[1]!['life.total']).toBeUndefined(); // 合計は 1 部目だけ
  });
  it('oldPolicies の欄の値 (スナップショット)', () => {
    const a = fx.oldPolicies();
    expect(hokenSheets(a, summarize(a))).toMatchSnapshot();
  });
  it('PDF が作れる', async () => {
    const a = fx.oldPolicies();
    const bytes = await renderForms([{ formId: 'hoken', layout: HOKEN_LAYOUT, sheets: hokenSheets(a, summarize(a)) }], nodeLoadAsset);
    expect(bytes.length).toBeGreaterThan(10_000);
  });
});
```
期待値の根拠: 旧一般 120,000 → 式Ⅲ 50,000。介護医療 50,000 → 式Ⅰ `ceil(50,000/4) + 20,000 = 32,500`。個人年金 新 60,000 → `15,000 + 20,000 = 35,000`。合計 117,500。地震 30,000 + 旧長期 15,000 → `30,000 + (7,500 + 5,000) = 42,500`。特例のテストは 23歳未満の扶養親族がいるので一般 新 100,000 → 式Ⅱ `25,000 + 30,000 = 55,000`。

- [ ] **Step 3: 失敗を確かめる**

Run: `npx vitest run src/forms/hoken.test.ts` → FAIL (module not found)

- [ ] **Step 4: 実装する**

`src/forms/hoken.ts`:
```ts
import layoutJson from './layouts/hoken.json';
import { capacity, put, putDate, putYen } from './fill';
import { toWareki } from '../domain/age';
import { DEPENDENT_CLASSES } from '../domain/relatives';
import { R8 } from '../domain/rules/r8';
import type { Layout, Sheet } from './types';
import type { Answers, EarthquakePolicy, LifePolicy, SocialInsurance } from '../domain/types';
import type { Summary } from '../domain/deductions';

export const HOKEN_LAYOUT = layoutJson as Layout;

function wareki(date: string): string {
  const w = toWareki(date);
  return w ? `${w.eraName}${w.year}年${w.month}月${w.day}日` : '';
}

function header(sheet: Sheet, a: Answers): void {
  const L = HOKEN_LAYOUT;
  put(sheet, L, 'payer.name', a.company.name);
  put(sheet, L, 'payer.corpNumber', a.company.corporateNumber);
  put(sheet, L, 'payer.address', a.company.address);
  put(sheet, L, 'payer.taxOffice', a.company.taxOffice);
  put(sheet, L, 'self.kana', a.self.kana);
  put(sheet, L, 'self.name', a.self.name);
  put(sheet, L, 'self.address', a.self.address);
}

function lifeRow(sheet: Sheet, p: string, x: LifePolicy, withEra: boolean): void {
  const L = HOKEN_LAYOUT;
  put(sheet, L, `${p}.company`, x.company);
  put(sheet, L, `${p}.kind`, x.kind);
  put(sheet, L, `${p}.period`, x.period);
  put(sheet, L, `${p}.holder`, x.holderName);
  put(sheet, L, `${p}.beneficiary`, x.beneficiaryName);
  put(sheet, L, `${p}.relation`, x.beneficiaryRelation);
  if (withEra) put(sheet, L, `${p}.era`, x.era === 'new' ? '新' : '旧');
  putYen(sheet, L, `${p}.paid`, x.paid);
}

function eqRow(sheet: Sheet, p: string, x: EarthquakePolicy): void {
  const L = HOKEN_LAYOUT;
  put(sheet, L, `${p}.company`, x.company);
  put(sheet, L, `${p}.kind`, x.kind);
  put(sheet, L, `${p}.period`, x.period);
  put(sheet, L, `${p}.holder`, x.holderName);
  put(sheet, L, `${p}.object`, x.object);
  put(sheet, L, `${p}.location`, x.location);
  put(sheet, L, `${p}.type`, x.type === 'earthquake' ? '地震' : '旧長期');
  putYen(sheet, L, `${p}.paid`, x.paid);
}

function socialRow(sheet: Sheet, p: string, x: SocialInsurance): void {
  const L = HOKEN_LAYOUT;
  put(sheet, L, `${p}.kind`, x.kind);
  put(sheet, L, `${p}.payee`, x.payee);
  put(sheet, L, `${p}.burden`, x.burdenName);
  put(sheet, L, `${p}.relation`, x.burdenRelation);
  putYen(sheet, L, `${p}.paid`, x.paid);
}

function totals(sheet: Sheet, a: Answers, s: Summary): void {
  const L = HOKEN_LAYOUT;
  const g = s.life.general;
  putYen(sheet, L, 'life.general.newSum', g.newSum);
  putYen(sheet, L, 'life.general.oldSum', g.oldSum);
  putYen(sheet, L, 'life.general.newDed', g.newDed);
  putYen(sheet, L, 'life.general.oldDed', g.oldDed);
  putYen(sheet, L, 'life.general.amount', g.amount);
  putYen(sheet, L, 'life.care.sum', s.life.care.newSum);
  putYen(sheet, L, 'life.care.amount', s.life.care.amount);
  const pn = s.life.pension;
  putYen(sheet, L, 'life.pension.newSum', pn.newSum);
  putYen(sheet, L, 'life.pension.oldSum', pn.oldSum);
  putYen(sheet, L, 'life.pension.newDed', pn.newDed);
  putYen(sheet, L, 'life.pension.oldDed', pn.oldDed);
  putYen(sheet, L, 'life.pension.amount', pn.amount);
  putYen(sheet, L, 'life.total', s.life.total);
  putYen(sheet, L, 'eq.eqSum', s.earthquake.eqSum);
  putYen(sheet, L, 'eq.oldSum', s.earthquake.oldSum);
  putYen(sheet, L, 'eq.amount', s.earthquake.amount);
  putYen(sheet, L, 'social.total', s.social);
  const sb = a.smallBusiness;
  putYen(sheet, L, 'sb.sme', sb.smeMutual);
  putYen(sheet, L, 'sb.dcCorp', sb.dcCorporate);
  putYen(sheet, L, 'sb.ideco', sb.ideco);
  putYen(sheet, L, 'sb.disability', sb.disabilityMutual);
  putYen(sheet, L, 'sb.total', s.smallBusiness);

  if (s.hasUnder23Dependent && g.newSum > 0) {
    const i = s.relatives.findIndex((r) => DEPENDENT_CLASSES.includes(r.cls) && r.age !== null && r.age < R8.age.under);
    const r = a.relatives[i];
    if (r) {
      put(sheet, L, 'life.u23.name', r.name);
      put(sheet, L, 'life.u23.relation', r.relationLabel);
      putDate(sheet, L, 'life.u23.birth', r.birthDate);
      putYen(sheet, L, 'life.u23.total', s.relatives[i]!.total);
      if (!r.cohabiting) put(sheet, L, 'life.u23.address', r.address);
    }
  }
}

export function hokenSheets(a: Answers, s: Summary): Sheet[] {
  const L = HOKEN_LAYOUT;
  const lists = {
    general: a.lifePolicies.filter((p) => p.category === 'general'),
    care: a.lifePolicies.filter((p) => p.category === 'care'),
    pension: a.lifePolicies.filter((p) => p.category === 'pension'),
    eq: a.earthquakePolicies,
    social: a.socialInsurances,
  };
  const cap = {
    general: capacity(L, 'life.general'),
    care: capacity(L, 'life.care'),
    pension: capacity(L, 'life.pension'),
    eq: capacity(L, 'eq'),
    social: capacity(L, 'social'),
  };
  const count = Math.max(
    1,
    ...(Object.keys(lists) as (keyof typeof lists)[]).map((k) => Math.ceil(lists[k].length / Math.max(1, cap[k]))),
  );
  const sheets: Sheet[] = [];
  for (let n = 0; n < count; n++) {
    const sheet: Sheet = {};
    header(sheet, a);
    const slice = <T>(xs: T[], c: number) => xs.slice(n * c, n * c + c);
    slice(lists.general, cap.general).forEach((x, i) => lifeRow(sheet, `life.general.${i}`, x, true));
    slice(lists.care, cap.care).forEach((x, i) => lifeRow(sheet, `life.care.${i}`, x, false));
    slice(lists.pension, cap.pension).forEach((x, i) => {
      lifeRow(sheet, `life.pension.${i}`, x, true);
      put(sheet, L, `life.pension.${i}.startDate`, wareki(x.pensionStartDate));
    });
    slice(lists.eq, cap.eq).forEach((x, i) => eqRow(sheet, `eq.${i}`, x));
    slice(lists.social, cap.social).forEach((x, i) => socialRow(sheet, `social.${i}`, x));
    if (n === 0) totals(sheet, a, s);
    sheets.push(sheet);
  }
  return sheets;
}
```

- [ ] **Step 5: 通ることを確かめ、PDF を目で見る**

Run: `npx vitest run src/forms/hoken.test.ts` → all passed
Task 14 Step 6 と同じ方法で `oldPolicies()` の PDF を PNG にして、Read ツールで確かめる。

- [ ] **Step 6: Commit**

```bash
git add src/forms
git commit -m "feat(forms): 保険料控除申告書"
```

---

### Task 16: 扶養控除等申告書 (令和8年分・令和9年分)

**Files:**
- Create: `src/forms/layouts/fuyo2026.json`, `src/forms/fuyo.ts`, `src/forms/fuyo.test.ts`
- (2027bun_01.pdf を取得できた場合だけ) `src/forms/layouts/fuyo2027.json`

**Interfaces:**
- Consumes: Task 13・14 と同じ、`classifyRelative`, `spouseDeduction`, `totalIncome`, `ageAtYearEnd`
- Produces:
  - `FUYO_LAYOUTS: Partial<Record<2026 | 2027, Layout>>` (2027 は取得できた時だけ入る)
  - `fuyoSheets(a: Answers, s: Summary, year: 2026 | 2027): Sheet[]`

**令和9年分の考え方:** 来年の家族の状況と所得は、今年の入力と同じと仮定する (画面でそう伝える)。年齢は 2027 年末で判定し直す (`classifyRelative(r, 2027)`)。源泉控除対象配偶者は、本人の合計所得 900万円以下かつ配偶者の合計所得 95万円以下。

**欄の ID** (様式 2026bun_01。2027bun_01 も同じ ID で測る):

| ID | 内容 | 入れる値 |
|---|---|---|
| `payer.name` / `payer.corpNumber` / `payer.address` / `payer.taxOffice` | 給与の支払者 | |
| `self.kana` / `self.name` / `self.myNumber` / `self.birth.era.{S,H}` / `.y` / `.m` / `.d` / `self.householder` / `self.householderRelation` / `self.postal` / `self.address` | あなた | |
| `self.spouse.yes` / `self.spouse.no` | 配偶者の有無 | 該当に `○` |
| `a.kana` / `a.name` / `a.myNumber` / `a.relation` / `a.birth.era.{M,T,S,H}` / `.y` / `.m` / `.d` / `a.elderly` / `a.total` / `a.nonResident` / `a.address` / `a.change` | A 源泉控除対象配偶者 | 源泉控除対象配偶者の時だけ。elderly は 70歳以上で `○` |
| `b.N.kana` / `.name` / `.myNumber` / `.relation` / `.birth.era.{M,T,S,H,R}` / `.y` / `.m` / `.d` / `.elderly.dokyo` / `.elderly.other` / `.tokutei` / `.total` / `.nonResident` / `.address` / `.change` | B 控除対象扶養親族 (行 N) | 16歳以上の扶養親族。令和9年分は特定親族のうち所得 100万円以下も入れる (源泉控除対象親族)。区分の欄に `○` |
| `c.disabled.self` / `c.disabled.spouse` / `c.disabled.dependents` / `c.special.self` / `c.special.spouse` / `c.special.dependents` / `c.cohabSpecial.spouse` / `c.cohabSpecial.dependents` / `c.widow` / `c.singleParent` / `c.student` / `c.detail` | C 障害者・寡婦・ひとり親・勤労学生 | 本人・同一生計配偶者は `○`、扶養親族は人数。detail は障害の内容 (例: `長男 身体障害者手帳2級`) |
| `jumin.N.kana` / `.name` / `.myNumber` / `.relation` / `.birth.era.{H,R}` / `.y` / `.m` / `.d` / `.address` / `.total` / `.change` | 住民税に関する事項 (16歳未満の扶養親族) | 年少扶養親族 |

- [ ] **Step 1: 座標を測って `src/forms/layouts/fuyo2026.json` を作る** (`template` は `templates/2026bun_01.pdf`)

2027bun_01.pdf が Task 12 で取得できていれば、同じ手順で `fuyo2027.json` も作る。取得できていなければ作らない。

- [ ] **Step 2: 失敗するテストを書く**

`src/forms/fuyo.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { fuyoSheets, FUYO_LAYOUTS } from './fuyo';
import { renderForms } from './render';
import { nodeLoadAsset } from './testAssets';
import { summarize } from '../domain/deductions';
import { newRelative } from '../model/answers';
import * as fx from './fixtures';

describe('fuyoSheets 2026', () => {
  it('源泉控除対象配偶者、控除対象扶養親族、16歳未満は住民税欄', () => {
    const a = fx.family();
    const [sheet] = fuyoSheets(a, summarize(a), 2026);
    expect(sheet).toMatchObject({
      'self.name': '山田 花子',
      'self.spouse.yes': '○',
      'a.name': '山田 太郎',
      'b.0.name': '山田 一郎',
      'b.0.relation': '長男',
      'jumin.0.name': '山田 二郎',
    });
    expect(sheet!['b.1.name']).toBeUndefined();
  });
  it('特定扶養と同居老親等の印', () => {
    const a = fx.single();
    a.relatives = [
      { ...newRelative(), id: 't', name: '学生', relationLabel: '長女', birthDate: '2005-04-01' },
      { ...newRelative(), id: 'p', name: '父', relationKind: 'parent', relationLabel: '父', birthDate: '1950-04-01' },
    ];
    const [sheet] = fuyoSheets(a, summarize(a), 2026);
    expect(sheet).toMatchObject({ 'b.0.tokutei': '○', 'b.1.elderly.dokyo': '○' });
  });
  it('障害者の欄', () => {
    const a = fx.single();
    a.self.disability = 'general';
    a.relatives = [{ ...newRelative(), id: 'd', name: '子', relationLabel: '長男', birthDate: '2000-04-01', disability: 'special' }];
    const [sheet] = fuyoSheets(a, summarize(a), 2026);
    expect(sheet).toMatchObject({ 'c.disabled.self': '○', 'c.cohabSpecial.dependents': '1' });
  });
  it('扶養親族が行数を超えたら 2 部目に続ける', () => {
    const a = fx.single();
    for (let i = 0; i < 9; i++) a.relatives.push({ ...newRelative(), id: `k${i}`, name: `子${i}`, birthDate: '2008-06-01' });
    const sheets = fuyoSheets(a, summarize(a), 2026);
    expect(sheets.length).toBeGreaterThan(1);
  });
  it('family の欄の値 (スナップショット)', () => {
    const a = fx.family();
    expect(fuyoSheets(a, summarize(a), 2026)).toMatchSnapshot();
  });
  it('PDF が作れる', async () => {
    const a = fx.family();
    const bytes = await renderForms([{ formId: 'fuyo2026', layout: FUYO_LAYOUTS[2026]!, sheets: fuyoSheets(a, summarize(a), 2026) }], nodeLoadAsset);
    expect(bytes.length).toBeGreaterThan(10_000);
  });
});

describe('fuyoSheets 2027', () => {
  it.runIf(FUYO_LAYOUTS[2027] !== undefined)('年齢を 2027 年末で判定し直す (2008-06-01 生まれは特定扶養になる)', () => {
    const a = fx.single();
    a.relatives = [{ ...newRelative(), id: 'k', name: '子', relationLabel: '長男', birthDate: '2008-06-01' }];
    const [sheet] = fuyoSheets(a, summarize(a), 2027);
    expect(sheet).toMatchObject({ 'b.0.tokutei': '○' });
  });
});
```

- [ ] **Step 3: 失敗を確かめる**

Run: `npx vitest run src/forms/fuyo.test.ts` → FAIL (module not found)

- [ ] **Step 4: 実装する**

`src/forms/fuyo.ts`:
```ts
import layout2026 from './layouts/fuyo2026.json';
import { capacity, put, putDate, putYen } from './fill';
import { classifyRelative, type RelativeResult } from '../domain/relatives';
import { ageAtYearEnd } from '../domain/age';
import { R8 } from '../domain/rules/r8';
import type { Layout, Sheet } from './types';
import type { Answers, Relative } from '../domain/types';
import type { Summary } from '../domain/deductions';

const layouts = import.meta.glob<{ default: Layout }>('./layouts/fuyo2027.json', { eager: true });

export const FUYO_LAYOUTS: Partial<Record<2026 | 2027, Layout>> = {
  2026: layout2026 as Layout,
  2027: layouts['./layouts/fuyo2027.json']?.default,
};

/** 令和9年分の源泉控除対象親族: 特定親族のうち合計所得 100万円以下 */
const SOURCE_RELATIVE_LIMIT = 1_000_000;
/** 源泉控除対象配偶者 */
const SOURCE_SPOUSE_SELF_LIMIT = 9_000_000;
const SOURCE_SPOUSE_LIMIT = 950_000;

interface Row {
  r: Relative;
  res: RelativeResult;
}

export function fuyoSheets(a: Answers, s: Summary, year: 2026 | 2027): Sheet[] {
  const L = FUYO_LAYOUTS[year];
  if (!L) throw new Error(`令和${year - 2018}年分の扶養控除等申告書の様式がありません`);
  const rows: Row[] = a.relatives.map((r) => ({ r, res: classifyRelative(r, year) }));
  const isB = ({ res }: Row) =>
    ['ippan', 'tokutei', 'rojin', 'dokyoRoshin'].includes(res.cls) ||
    (year === 2027 && res.cls === 'tokuteiShinzoku' && res.total <= SOURCE_RELATIVE_LIMIT);
  const bRows = rows.filter(isB);
  const juminRows = rows.filter(({ res }) => res.cls === 'nensho');
  const bCap = Math.max(1, capacity(L, 'b'));
  const jCap = Math.max(1, capacity(L, 'jumin'));
  const count = Math.max(1, Math.ceil(bRows.length / bCap), Math.ceil(juminRows.length / jCap));

  const sheets: Sheet[] = [];
  for (let n = 0; n < count; n++) {
    const sheet: Sheet = {};
    header(sheet, a, L);
    bRows.slice(n * bCap, n * bCap + bCap).forEach((row, i) => bRow(sheet, L, a, row, `b.${i}`));
    juminRows.slice(n * jCap, n * jCap + jCap).forEach((row, i) => juminRow(sheet, L, a, row, `jumin.${i}`));
    if (n === 0) {
      spouseA(sheet, L, a, s);
      partC(sheet, L, a, s, rows);
    }
    sheets.push(sheet);
  }
  return sheets;
}

function header(sheet: Sheet, a: Answers, L: Layout): void {
  put(sheet, L, 'payer.name', a.company.name);
  put(sheet, L, 'payer.corpNumber', a.company.corporateNumber);
  put(sheet, L, 'payer.address', a.company.address);
  put(sheet, L, 'payer.taxOffice', a.company.taxOffice);
  put(sheet, L, 'self.kana', a.self.kana);
  put(sheet, L, 'self.name', a.self.name);
  if (a.options.includeMyNumber) put(sheet, L, 'self.myNumber', a.self.myNumber);
  putDate(sheet, L, 'self.birth', a.self.birthDate);
  put(sheet, L, 'self.householder', a.self.householderName);
  put(sheet, L, 'self.householderRelation', a.self.householderRelation);
  put(sheet, L, 'self.postal', a.self.postalCode);
  put(sheet, L, 'self.address', a.self.address);
  put(sheet, L, a.spouse.exists ? 'self.spouse.yes' : 'self.spouse.no', '○');
}

function spouseA(sheet: Sheet, L: Layout, a: Answers, s: Summary): void {
  if (!a.spouse.exists || !s.spouse) return;
  if (s.self.total > SOURCE_SPOUSE_SELF_LIMIT || s.spouse.total > SOURCE_SPOUSE_LIMIT) return;
  const sp = a.spouse;
  put(sheet, L, 'a.kana', sp.kana);
  put(sheet, L, 'a.name', sp.name);
  if (a.options.includeMyNumber) put(sheet, L, 'a.myNumber', sp.myNumber);
  put(sheet, L, 'a.relation', '配偶者');
  putDate(sheet, L, 'a.birth', sp.birthDate);
  const age = ageAtYearEnd(sp.birthDate, a.taxYear);
  if (age !== null && age >= R8.age.elderly) put(sheet, L, 'a.elderly', '○');
  putYen(sheet, L, 'a.total', s.spouse.total);
  if (sp.nonResident) put(sheet, L, 'a.nonResident', '○');
  if (!sp.cohabiting) put(sheet, L, 'a.address', sp.address);
}

function bRow(sheet: Sheet, L: Layout, a: Answers, { r, res }: Row, p: string): void {
  put(sheet, L, `${p}.kana`, r.kana);
  put(sheet, L, `${p}.name`, r.name);
  if (a.options.includeMyNumber) put(sheet, L, `${p}.myNumber`, r.myNumber);
  put(sheet, L, `${p}.relation`, r.relationLabel);
  putDate(sheet, L, `${p}.birth`, r.birthDate);
  if (res.cls === 'dokyoRoshin') put(sheet, L, `${p}.elderly.dokyo`, '○');
  if (res.cls === 'rojin') put(sheet, L, `${p}.elderly.other`, '○');
  if (res.cls === 'tokutei' || res.cls === 'tokuteiShinzoku') put(sheet, L, `${p}.tokutei`, '○');
  putYen(sheet, L, `${p}.total`, res.total);
  if (r.nonResident) put(sheet, L, `${p}.nonResident`, '○');
  if (!r.cohabiting) put(sheet, L, `${p}.address`, r.address);
  put(sheet, L, `${p}.change`, r.changeNote);
}

function juminRow(sheet: Sheet, L: Layout, a: Answers, { r, res }: Row, p: string): void {
  put(sheet, L, `${p}.kana`, r.kana);
  put(sheet, L, `${p}.name`, r.name);
  if (a.options.includeMyNumber) put(sheet, L, `${p}.myNumber`, r.myNumber);
  put(sheet, L, `${p}.relation`, r.relationLabel);
  putDate(sheet, L, `${p}.birth`, r.birthDate);
  if (!r.cohabiting) put(sheet, L, `${p}.address`, r.address);
  putYen(sheet, L, `${p}.total`, res.total);
  put(sheet, L, `${p}.change`, r.changeNote);
}

function partC(sheet: Sheet, L: Layout, a: Answers, s: Summary, rows: Row[]): void {
  if (a.self.disability === 'general') put(sheet, L, 'c.disabled.self', '○');
  if (a.self.disability === 'special') put(sheet, L, 'c.special.self', '○');
  const sp = a.spouse;
  if (sp.exists && s.spouse?.sameLivelihood) {
    if (sp.disability === 'general') put(sheet, L, 'c.disabled.spouse', '○');
    if (sp.disability === 'special') put(sheet, L, sp.cohabiting ? 'c.cohabSpecial.spouse' : 'c.special.spouse', '○');
  }
  const deps = rows.filter(({ res }) => res.disabilityDeduction > 0);
  const count = (pred: (r: Relative) => boolean) => deps.filter(({ r }) => pred(r)).length;
  const g = count((r) => r.disability === 'general');
  const sp1 = count((r) => r.disability === 'special' && !r.cohabiting);
  const cs = count((r) => r.disability === 'special' && r.cohabiting);
  if (g) put(sheet, L, 'c.disabled.dependents', g);
  if (sp1) put(sheet, L, 'c.special.dependents', sp1);
  if (cs) put(sheet, L, 'c.cohabSpecial.dependents', cs);
  if (a.self.widowStatus === 'widow') put(sheet, L, 'c.widow', '○');
  if (a.self.widowStatus === 'singleParent') put(sheet, L, 'c.singleParent', '○');
  if (a.self.workingStudent) put(sheet, L, 'c.student', '○');
  const detail = deps.map(({ r }) => `${r.relationLabel} ${r.disability === 'special' ? '特別障害者' : '障害者'}`).join('、');
  put(sheet, L, 'c.detail', detail);
}
```
`fuyo2027.json` が無い時は `import.meta.glob` が空のオブジェクトを返すので、ビルドは通る。

- [ ] **Step 5: 通ることを確かめ、PDF を目で見る**

Run: `npx vitest run src/forms/fuyo.test.ts` → all passed (2027 のテストは様式が無ければ skip)
Task 14 Step 6 と同じ方法で `family()` の PDF を PNG にして確かめる。

- [ ] **Step 6: Commit**

```bash
git add src/forms
git commit -m "feat(forms): 扶養控除等申告書 (令和8年分、令和9年分は様式の取得後)"
```

---

### Task 17: 確認とダウンロードの画面

**Files:**
- Create: `src/forms/registry.ts`, `src/forms/registry.test.ts`, `src/ui/steps/ReviewStep.vue`
- Modify: `src/ui/steps/index.ts` (review を差し替え、PlaceholderStep の import を消す)
- Delete: `src/ui/steps/PlaceholderStep.vue`

**Interfaces:**
- Consumes: `kisoSheets`, `hokenSheets`, `fuyoSheets`, `FUYO_LAYOUTS`, `KISO_LAYOUT`, `HOKEN_LAYOUT`, `renderForms`
- Produces:
  - `interface FormEntry { id: FormId; title: string; fileName: string; needed: boolean; available: boolean; note: string }`
  - `formEntries(a: Answers, s: Summary): FormEntry[]`
  - `buildOutputs(ids: FormId[], a: Answers, s: Summary): FormOutput[]`
  - `browserLoadAsset: LoadAsset` (`import.meta.env.BASE_URL` から fetch)
  - `attachments(a: Answers): string[]` (添付する証明書の一覧)

- [ ] **Step 1: 失敗するテストを書く**

`src/forms/registry.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { formEntries, buildOutputs, attachments } from './registry';
import { summarize } from '../domain/deductions';
import { renderForms } from './render';
import { nodeLoadAsset } from './testAssets';
import * as fx from './fixtures';

describe('registry', () => {
  it('独身で保険が無ければ保険料控除申告書は不要', () => {
    const a = fx.single();
    const e = formEntries(a, summarize(a));
    expect(e.find((x) => x.id === 'kiso')!.needed).toBe(true);
    expect(e.find((x) => x.id === 'hoken')!.needed).toBe(false);
    expect(e.find((x) => x.id === 'fuyo2026')!.needed).toBe(false); // submitFuyoR8 = false
  });
  it('保険があれば保険料控除申告書が要る', () => {
    const a = fx.oldPolicies();
    expect(formEntries(a, summarize(a)).find((x) => x.id === 'hoken')!.needed).toBe(true);
  });
  it('ファイル名', () => {
    const a = fx.single();
    expect(formEntries(a, summarize(a)).find((x) => x.id === 'kiso')!.fileName).toBe('年末調整_基礎控除申告書等_令和8年分.pdf');
  });
  it('添付する証明書', () => {
    const a = fx.oldPolicies();
    const list = attachments(a);
    expect(list.some((x) => x.includes('A生命'))).toBe(true);
    expect(list.some((x) => x.includes('国民年金'))).toBe(true);
    expect(list.some((x) => x.includes('個人型確定拠出年金'))).toBe(true);
  });
  it('旧生命保険で 9,000円以下なら証明書は不要', () => {
    const a = fx.oldPolicies();
    a.lifePolicies[0]!.paid = 9_000;
    expect(attachments(a).some((x) => x.includes('A生命'))).toBe(false);
  });
  it('選んだ書類をまとめて 1 つの PDF にできる', async () => {
    const a = fx.oldPolicies();
    const s = summarize(a);
    const bytes = await renderForms(buildOutputs(['kiso', 'hoken'], a, s), nodeLoadAsset);
    expect(bytes.length).toBeGreaterThan(10_000);
  });
});
```

- [ ] **Step 2: 失敗を確かめる**

Run: `npx vitest run src/forms/registry.test.ts` → FAIL (module not found)

- [ ] **Step 3: 実装する**

`src/forms/registry.ts`:
```ts
import { KISO_LAYOUT, kisoSheets } from './kiso';
import { HOKEN_LAYOUT, hokenSheets } from './hoken';
import { FUYO_LAYOUTS, fuyoSheets } from './fuyo';
import type { FormId, FormOutput, LoadAsset } from './types';
import type { Answers } from '../domain/types';
import type { Summary } from '../domain/deductions';

export interface FormEntry {
  id: FormId;
  title: string;
  fileName: string;
  needed: boolean;
  available: boolean;
  note: string;
}

const file = (name: string) => `年末調整_${name}_令和8年分.pdf`;

export function formEntries(a: Answers, s: Summary): FormEntry[] {
  const hasHoken =
    a.lifePolicies.length > 0 || a.earthquakePolicies.length > 0 || a.socialInsurances.length > 0 || s.smallBusiness > 0;
  return [
    {
      id: 'fuyo2026', title: '令和8年分 扶養控除等(異動)申告書', fileName: file('扶養控除等申告書'),
      needed: a.options.submitFuyoR8 === true, available: FUYO_LAYOUTS[2026] !== undefined,
      note: '今年の家族の状況が変わった場合に出し直します。',
    },
    {
      id: 'fuyo2027', title: '令和9年分 扶養控除等(異動)申告書', fileName: '年末調整_扶養控除等申告書_令和9年分.pdf',
      needed: true, available: FUYO_LAYOUTS[2027] !== undefined,
      note: FUYO_LAYOUTS[2027]
        ? '来年の毎月の給与のための申告書です。家族の状況と所得は今年と同じと仮定して作ります。'
        : '国税庁の様式を取得できていないため、まだ作れません。会社から配られた用紙に記入してください。',
    },
    {
      id: 'kiso', title: '基礎控除申告書 兼 配偶者控除等申告書 兼 特定親族特別控除申告書 兼 所得金額調整控除申告書',
      fileName: file('基礎控除申告書等'), needed: true, available: true, note: '全員が出します。',
    },
    {
      id: 'hoken', title: '令和8年分 保険料控除申告書', fileName: file('保険料控除申告書'),
      needed: hasHoken, available: true, note: '生命保険・地震保険・自分で払った社会保険料などがある場合に出します。',
    },
  ];
}

export function buildOutputs(ids: FormId[], a: Answers, s: Summary): FormOutput[] {
  return ids.map((id) => {
    switch (id) {
      case 'kiso':
        return { formId: id, layout: KISO_LAYOUT, sheets: kisoSheets(a, s) };
      case 'hoken':
        return { formId: id, layout: HOKEN_LAYOUT, sheets: hokenSheets(a, s) };
      case 'fuyo2026':
        return { formId: id, layout: FUYO_LAYOUTS[2026]!, sheets: fuyoSheets(a, s, 2026) };
      case 'fuyo2027':
        return { formId: id, layout: FUYO_LAYOUTS[2027]!, sheets: fuyoSheets(a, s, 2027) };
    }
  });
}

export const browserLoadAsset: LoadAsset = async (path) => {
  const res = await fetch(`${import.meta.env.BASE_URL}${path}`);
  if (!res.ok) throw new Error(`${path} を読み込めませんでした (${res.status})`);
  return new Uint8Array(await res.arrayBuffer());
};

export function attachments(a: Answers): string[] {
  const out: string[] = [];
  for (const p of a.lifePolicies) {
    if (p.paid <= 0) continue;
    if (p.category !== 'care' && p.era === 'old' && p.paid <= 9_000) continue;
    out.push(`${p.company} の生命保険料控除証明書`);
  }
  for (const p of a.earthquakePolicies) if (p.paid > 0) out.push(`${p.company} の地震保険料控除証明書`);
  for (const p of a.socialInsurances) {
    if (p.paid > 0 && /国民年金/.test(p.kind)) out.push(`${p.kind} の社会保険料 (国民年金保険料等) 控除証明書`);
  }
  const sb = a.smallBusiness;
  if (sb.smeMutual > 0) out.push('小規模企業共済の掛金払込証明書');
  if (sb.dcCorporate > 0) out.push('企業型確定拠出年金の掛金払込証明書');
  if (sb.ideco > 0) out.push('個人型確定拠出年金 (iDeCo) の小規模企業共済等掛金払込証明書');
  if (sb.disabilityMutual > 0) out.push('心身障害者扶養共済の掛金払込証明書');
  return out;
}
```

- [ ] **Step 4: 確認画面を書く**

`src/ui/steps/ReviewStep.vue`:
```vue
<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { store, summary, goTo } from '../store';
import { visibleSteps } from '../../flow/steps';
import { attachments, browserLoadAsset, buildOutputs, formEntries } from '../../forms/registry';
import { renderForms } from '../../forms/render';
import type { FormId } from '../../forms/types';
import SummaryPanel from '../layout/SummaryPanel.vue';

const entries = computed(() => formEntries(store.answers, summary.value));
const selected = ref<FormId[]>([]);
watch(entries, (e) => (selected.value = e.filter((x) => x.needed && x.available).map((x) => x.id)), { immediate: true });

const stepErrors = computed(() =>
  visibleSteps(store.answers, summary.value)
    .map((s) => ({ step: s, errors: s.validate(store.answers) }))
    .filter((x) => x.errors.length > 0),
);
const busy = ref(false);
const error = ref('');
const previewUrl = ref('');

function save(bytes: Uint8Array, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

async function run(fn: () => Promise<void>) {
  busy.value = true;
  error.value = '';
  try {
    await fn();
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  } finally {
    busy.value = false;
  }
}

const downloadAll = () =>
  run(async () => save(await renderForms(buildOutputs(selected.value, store.answers, summary.value), browserLoadAsset), '年末調整_令和8年分.pdf'));

const downloadOne = (id: FormId) =>
  run(async () => {
    const e = entries.value.find((x) => x.id === id)!;
    save(await renderForms(buildOutputs([id], store.answers, summary.value), browserLoadAsset), e.fileName);
  });

const preview = () =>
  run(async () => {
    if (previewUrl.value) URL.revokeObjectURL(previewUrl.value);
    const bytes = await renderForms(buildOutputs(selected.value, store.answers, summary.value), browserLoadAsset);
    previewUrl.value = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  });

onBeforeUnmount(() => previewUrl.value && URL.revokeObjectURL(previewUrl.value));
</script>

<template>
  <div class="space-y-4">
    <div v-for="x in stepErrors" :key="x.step.id" role="alert" class="alert alert-error">
      <span>「{{ x.step.title }}」に未入力または誤りがあります: {{ x.errors.join(' / ') }}</span>
      <button class="btn btn-sm" @click="goTo(x.step.id)">直す</button>
    </div>

    <div class="lg:hidden"><SummaryPanel /></div>

    <h2 class="font-semibold">作る書類</h2>
    <div v-for="e in entries" :key="e.id" class="card card-border bg-base-100">
      <div class="card-body p-4 gap-2">
        <label class="label cursor-pointer gap-3 text-base-content items-start whitespace-normal">
          <input v-model="selected" type="checkbox" class="checkbox checkbox-primary mt-1" :value="e.id" :disabled="!e.available" />
          <span>
            <span class="font-semibold">{{ e.title }}</span>
            <span v-if="e.needed && e.available" class="badge badge-soft badge-primary ml-2">必要</span>
            <span class="block text-sm opacity-70">{{ e.note }}</span>
          </span>
        </label>
        <div v-if="e.available" class="card-actions justify-end">
          <button class="btn btn-sm" :disabled="busy" @click="downloadOne(e.id)">この書類だけダウンロード</button>
        </div>
      </div>
    </div>

    <div class="flex flex-col gap-2 lg:flex-row">
      <button class="btn btn-primary" :disabled="busy || selected.length === 0 || stepErrors.length > 0" @click="downloadAll">
        <span v-if="busy" class="loading loading-spinner"></span>
        選んだ書類をまとめてダウンロード
      </button>
      <button class="btn hidden lg:inline-flex" :disabled="busy || selected.length === 0" @click="preview">プレビュー</button>
    </div>
    <div v-if="error" role="alert" class="alert alert-error"><span>PDF を作れませんでした: {{ error }}</span></div>

    <iframe v-if="previewUrl" :src="previewUrl" class="hidden lg:block w-full h-[80vh] border border-base-300" title="プレビュー"></iframe>

    <h2 class="font-semibold">一緒に出す証明書</h2>
    <ul v-if="attachments(store.answers).length" class="list-disc pl-5">
      <li v-for="x in attachments(store.answers)" :key="x">{{ x }}</li>
    </ul>
    <p v-else class="opacity-70">ありません。</p>

    <div role="alert" class="alert">
      <span>印刷して、会社の指示に従って提出してください。医療費控除・ふるさと納税などは確定申告が必要です。</span>
    </div>
  </div>
</template>
```

- [ ] **Step 5: 差し替えて確かめる**

`src/ui/steps/index.ts` で `review: ReviewStep` にし、`PlaceholderStep` の import と行を消して `src/ui/steps/PlaceholderStep.vue` を削除する。

Run: `npm test` → all passed
Run: `npm run build` → エラーなし
画面確認: 全部の質問に答えて確認画面で「まとめてダウンロード」→ PDF が保存され、開くと様式に記入されている。PC 幅でプレビューが表示される

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat(ui): 確認とダウンロードの画面、書類の一覧と添付する証明書"
```

---

### Task 18: 端から端までのテストと README

**Files:**
- Create: `playwright.config.ts`, `e2e/flow.spec.ts`, `README.md`

**Interfaces:**
- Consumes: 完成した画面

- [ ] **Step 1: Playwright の設定を書く**

`playwright.config.ts`:
```ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  use: { baseURL: 'http://localhost:4173/nenmatsu_chouseisan/' },
  webServer: {
    command: 'npm run build && npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173/nenmatsu_chouseisan/',
    reuseExistingServer: true,
    timeout: 180_000,
  },
  projects: [
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
  ],
});
```

Run: `npx playwright install chromium`

- [ ] **Step 2: テストを書く**

`e2e/flow.spec.ts`:
```ts
import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

async function fill(page: Page, label: string, value: string) {
  await page.locator('fieldset', { has: page.getByText(label, { exact: true }) }).locator('input').first().fill(value);
}
const next = (page: Page) => page.getByRole('button', { name: '次へ' }).click();

test('独身の人が最初から PDF をダウンロードできる', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  await expect(page.getByRole('heading', { name: 'はじめに' })).toBeVisible();
  await next(page);

  await next(page);
  await expect(page.getByText('会社名を入力してください')).toBeVisible();
  await fill(page, '会社名 (給与の支払者の名称)', '株式会社テスト');
  await next(page);

  await fill(page, '氏名', '山田 花子');
  await fill(page, 'フリガナ', 'ヤマダ ハナコ');
  await fill(page, '生年月日', '1985-05-05');
  await fill(page, '住所 (令和8年12月31日の時点)', '東京都千代田区千代田1-1');
  await next(page);

  await fill(page, '今の会社からの今年の給与収入の見込み (税金などが引かれる前の額)', '5000000');
  await expect(page.getByText('3,560,000円').first()).toBeVisible();
  await next(page); // 収入
  await next(page); // あなたの状況
  await next(page); // 配偶者
  await next(page); // 扶養する親族
  await next(page); // 生命保険
  await next(page); // 地震保険
  await next(page); // 社会保険料など

  await expect(page.getByRole('heading', { name: '確認とダウンロード' })).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: '選んだ書類をまとめてダウンロード' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('年末調整_令和8年分.pdf');
  const bytes = await readFile((await download.path())!);
  expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
});

test('再読み込みしても入力が残る', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await next(page);
  await fill(page, '会社名 (給与の支払者の名称)', '株式会社のこる');
  await page.reload();
  await page.getByRole('button', { name: '次へ' }).click();
  await expect(page.locator('input').first()).toHaveValue('株式会社のこる');
});

test('PC 幅では節の一覧と控除のまとめが並ぶ', async ({ page, isMobile }) => {
  test.skip(isMobile, 'PC 幅だけ');
  await page.goto('./');
  await expect(page.locator('aside').getByText('控除のまとめ (参考)')).toBeVisible();
  await expect(page.locator('.drawer-side').getByText('基本情報')).toBeVisible();
});
```
`fill` は `legend` の文字で fieldset を探す。部品の label 文字を変えた場合はここも合わせる。

- [ ] **Step 3: 通ることを確かめる**

Run: `npm run e2e` → 2 つの project でそれぞれ passed (PC 幅だけのテストはスマホで skip)

- [ ] **Step 4: README を書く**

`README.md`:
```markdown
# 年末調整さん

質問に答えると、会社に出す令和8年分の年末調整の申告書が国税庁の様式に記入された PDF で完成するブラウザアプリです。

https://kousuke-takeuchi.github.io/nenmatsu_chouseisan/

- 扶養控除等(異動)申告書 (令和8年分。令和9年分は様式の取得後)
- 基礎控除申告書 兼 配偶者控除等申告書 兼 特定親族特別控除申告書 兼 所得金額調整控除申告書
- 保険料控除申告書

入力した内容はブラウザの中 (localStorage) だけに保存され、外部には送られません。控除額は参考で、最終的な計算は会社が行います。

## 開発

    npm install
    npm run dev      # http://localhost:5173/nenmatsu_chouseisan/
    npm test         # 計算と書類の単体テスト
    npm run e2e      # Playwright (スマホ幅と PC 幅)

- 計算の根拠: 国税庁「令和8年分 年末調整のしかた」。表は `src/domain/rules/r8.ts`
- 様式の座標合わせ: `node tools/dump-text.mjs <pdf>` と `npx tsx tools/layout-proof.ts <layout名>`
- 設計: `docs/superpowers/specs/2026-12-11-nenmatsu-chouseisan-design.md`

## 出典とライセンス

- 様式 PDF: 国税庁ホームページ (詳細は `public/templates/SOURCES.md`)
- フォント: IPAexゴシック (IPA フォントライセンス v1.0、`public/fonts/`)
```

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "test: Playwright でスマホ/PC の端から端まで、README"
```

---

## 実装後に残ること (この計画の範囲外)

- push と GitHub Pages の有効化 (リポジトリの Settings > Pages で Source を GitHub Actions にする)。ユーザーの指示で行う
- nta.go.jp の復旧後: 2027bun_01.pdf を取得して `fuyo2027.json` を作る (Task 12・16 の手順)。2026bun_06.pdf が改正前の版だった場合は取り直して座標を確かめ直す
