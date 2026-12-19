/**
 * Form Studio (keisuu-form-studio) との比較に使う答えの組。値はすべて架空。
 * 組を足したり直したりしたら `npm run golden` で出し直し、Form Studio 側の正解も置き換える。
 */
import { emptyAnswers, newEarthquakePolicy, newLifePolicy, newRelative, newSocialInsurance } from '../../src/model/answers';
import type { Answers, EarthquakePolicy, LifePolicy, Relative, SocialInsurance } from '../../src/domain/types';
import type { FormId } from '../../src/forms/types';

export interface GoldenCase {
  /** ファイル名に使う。英小文字、数字、- だけ */
  name: string;
  title: string;
  answers: Answers;
}

/** 11 桁の本体に検査用の 1 桁を足して、形の正しい架空の個人番号を作る */
export function myNumber(body: string): string {
  if (!/^\d{11}$/.test(body)) throw new Error(`個人番号の本体は 11 桁の数字: ${body}`);
  const d = [...body].map(Number);
  let sum = 0;
  for (let n = 1; n <= 11; n++) sum += d[11 - n]! * (n <= 6 ? n + 1 : n - 5);
  const r = sum % 11;
  return body + String(r <= 1 ? 0 : 11 - r);
}

function base(): Answers {
  const a = emptyAnswers();
  a.company = { name: '株式会社サンプル商事', corporateNumber: '1234567890123', address: '東京都千代田区丸の内1-1-1', taxOffice: '麹町' };
  a.self = {
    ...a.self, name: '見本 花子', kana: 'ミホン ハナコ', birthDate: '1985-05-05', myNumber: myNumber('10000000001'),
    postalCode: '100-0001', address: '東京都千代田区千代田1-1', householderName: '見本 花子', householderRelation: '本人',
  };
  a.options = { isMainEmployer: true, includeMyNumber: true, submitFuyoR8: false };
  a.income = { salaryRevenue: 5_000_000, otherIncome: 0 };
  return a;
}

let seq = 0;
function rel(id: string, name: string, kana: string, relationLabel: string, birthDate: string, more: Partial<Relative> = {}): Relative {
  seq += 1;
  return {
    ...newRelative(), id, name, kana, relationKind: 'child', relationLabel, birthDate,
    myNumber: myNumber(String(20000000000 + seq)), ...more,
  };
}

function spouse(a: Answers, more: Partial<Answers['spouse']> = {}): void {
  a.spouse = {
    ...a.spouse, exists: true, name: '見本 太郎', kana: 'ミホン タロウ', birthDate: '1984-01-10',
    myNumber: myNumber('10000000002'), income: { salaryRevenue: 0, otherIncome: 0 }, ...more,
  };
}

const life = (id: string, more: Partial<LifePolicy>): LifePolicy => ({
  ...newLifePolicy(), id, company: `${id}生命`, kind: '終身', period: '終身', holderName: '見本 花子', beneficiaryName: '見本 太郎', ...more,
});
const eq = (id: string, more: Partial<EarthquakePolicy>): EarthquakePolicy => ({
  ...newEarthquakePolicy(), id, company: `${id}損保`, kind: '地震', period: '1年', holderName: '見本 花子', object: '家屋', ...more,
});
const social = (id: string, more: Partial<SocialInsurance>): SocialInsurance => ({
  ...newSocialInsurance(), id, kind: '国民年金保険料', payee: '日本年金機構', burdenName: '見本 花子', ...more,
});

function make(name: string, title: string, edit: (a: Answers) => void): GoldenCase {
  seq = 0;
  const answers = base();
  edit(answers);
  return { name, title, answers };
}

export const CASES: GoldenCase[] = [
  make('single', '独身。基礎控除だけ', () => {}),
  make('family', '配偶者控除 (②) と、16 歳以上と 16 歳未満の子', (a) => {
    spouse(a, { income: { salaryRevenue: 1_000_000, otherIncome: 0 } });
    a.relatives = [
      rel('c1', '見本 一郎', 'ミホン イチロウ', '長男', '2009-04-01'),
      rel('c2', '見本 二郎', 'ミホン ジロウ', '二男', '2016-04-01'),
    ];
  }),
  make('no-mynumber', '個人番号を書かない。世帯主が別の人', (a) => {
    a.options.includeMyNumber = false;
    a.self.householderName = '見本 太郎';
    a.self.householderRelation = '夫';
    a.self.postalCode = '1500001';
    spouse(a, { income: { salaryRevenue: 0, otherIncome: 0 } });
  }),
  make('spouse-elderly', '70 歳以上の配偶者 (①)、所得 0 円', (a) => {
    spouse(a, { birthDate: '1956-12-31' });
  }),
  make('spouse-special-3', '配偶者特別控除 (③)。配偶者の所得 76 万円', (a) => {
    spouse(a, { income: { salaryRevenue: 1_500_000, otherIncome: 0 } });
  }),
  make('spouse-special-4', '配偶者特別控除 (④)。配偶者の所得 116 万円、別居', (a) => {
    spouse(a, { income: { salaryRevenue: 1_900_000, otherIncome: 0 }, cohabiting: false, address: '大阪府大阪市北区1-1' });
  }),
  make('spouse-over', '配偶者の所得が 133 万円を超えて対象外', (a) => {
    spouse(a, { income: { salaryRevenue: 3_000_000, otherIncome: 200_000 } });
  }),
  make('self-kubun-b', '本人の合計所得 925 万円 (区分 B)、配偶者控除', (a) => {
    a.income = { salaryRevenue: 11_200_000, otherIncome: 0 };
    spouse(a);
  }),
  make('self-over-10m', '本人の合計所得が 1,000 万円を超える。配偶者は載らない', (a) => {
    a.income = { salaryRevenue: 12_500_000, otherIncome: 300_000 };
    spouse(a);
  }),
  make('high-income-under23', '所得金額調整控除 (23 歳未満の扶養親族)', (a) => {
    a.income.salaryRevenue = 9_500_000;
    spouse(a, { income: { salaryRevenue: 6_000_000, otherIncome: 0 } });
    a.relatives = [rel('c1', '見本 一郎', 'ミホン イチロウ', '長男', '2016-04-01')];
  }),
  make('adjustment-self-special', '所得金額調整控除 (本人が特別障害者)', (a) => {
    a.income.salaryRevenue = 9_000_000;
    a.self.disability = 'special';
  }),
  make('adjustment-spouse-special', '所得金額調整控除 (同一生計配偶者が特別障害者)', (a) => {
    a.income.salaryRevenue = 10_000_000;
    spouse(a, { disability: 'special' });
  }),
  make('adjustment-dependent-special', '所得金額調整控除 (扶養親族が特別障害者)', (a) => {
    a.income.salaryRevenue = 9_000_000;
    a.relatives = [rel('c1', '見本 一郎', 'ミホン イチロウ', '長男', '2000-02-02', { disability: 'special' })];
  }),
  make('out-of-scope', '給与が 2,000 万円を超え、主たる給与の支払者でもない (年末調整の対象外)', (a) => {
    a.income.salaryRevenue = 21_000_000;
    a.options.isMainEmployer = false;
  }),
  make('tokutei-shinzoku', '特定親族特別控除。別居の大学生、所得 95 万円', (a) => {
    a.relatives = [
      rel('s1', '見本 三郎', 'ミホン サブロウ', '三男', '2005-04-01', {
        cohabiting: false, address: '京都府京都市左京区1-1', income: { salaryRevenue: 1_500_000, otherIncome: 190_000 },
      }),
    ];
  }),
  make('elderly-parents', '同居老親等、別居の老人扶養親族、特定扶養親族', (a) => {
    a.relatives = [
      rel('p1', '見本 梅', 'ミホン ウメ', '母', '1950-03-03', { relationKind: 'parent' }),
      rel('g1', '見本 松', 'ミホン マツ', '祖父', '1930-01-01', { relationKind: 'grandparent', cohabiting: false, address: '北海道札幌市中央区1-1' }),
      rel('c1', '見本 桜', 'ミホン サクラ', '長女', '2005-08-08'),
    ];
  }),
  make('disabilities', '本人、配偶者、扶養親族の障害者の区分', (a) => {
    a.self.disability = 'general';
    spouse(a, { disability: 'special' });
    a.relatives = [
      rel('c1', '見本 一郎', 'ミホン イチロウ', '長男', '2008-02-02', { disability: 'special', cohabiting: false, address: '神奈川県横浜市西区1-1' }),
      rel('c2', '見本 二郎', 'ミホン ジロウ', '二男', '2012-06-06', { disability: 'general' }),
      rel('p1', '見本 梅', 'ミホン ウメ', '母', '1952-09-09', { relationKind: 'parent', disability: 'special' }),
    ];
  }),
  make('single-parent', 'ひとり親と 16 歳未満の子', (a) => {
    a.income.salaryRevenue = 4_000_000;
    a.self.widowStatus = 'singleParent';
    a.relatives = [rel('c1', '見本 葵', 'ミホン アオイ', '長女', '2018-11-11')];
  }),
  make('widow-over-limit', '寡婦だが合計所得が 500 万円を超える', (a) => {
    a.income.salaryRevenue = 7_500_000;
    a.self.widowStatus = 'widow';
  }),
  make('working-student', '勤労学生', (a) => {
    a.income = { salaryRevenue: 1_500_000, otherIncome: 50_000 };
    a.self.birthDate = '2005-07-07';
    a.self.workingStudent = true;
  }),
  make('non-resident', '国外に住む配偶者と親族', (a) => {
    spouse(a, { nonResident: true, cohabiting: false, address: 'アメリカ合衆国 カリフォルニア州' });
    a.relatives = [
      rel('c1', '見本 一郎', 'ミホン イチロウ', '長男', '2001-05-05', { nonResident: true, cohabiting: false, address: 'アメリカ合衆国 カリフォルニア州' }),
      rel('b1', '見本 次郎', 'ミホン ジロウ', '弟', '1981-05-05', { relationKind: 'sibling', nonResident: true, cohabiting: false, address: 'カナダ オンタリオ州' }),
      rel('c2', '見本 葵', 'ミホン アオイ', '長女', '2015-05-05', { nonResident: true, cohabiting: false, address: 'アメリカ合衆国 カリフォルニア州' }),
    ];
  }),
  make('fuyo-r8-change', '令和8年分を出し直す。年の途中の異動と、所得 60 万円の親族', (a) => {
    a.options.submitFuyoR8 = true;
    spouse(a, { income: { salaryRevenue: 1_300_000, otherIncome: 0 } });
    a.relatives = [
      rel('c1', '見本 陽', 'ミホン ハル', '長男', '2026-05-20', { changeNote: '令和8年5月20日 出生' }),
      rel('c2', '見本 桜', 'ミホン サクラ', '長女', '2007-03-03', { income: { salaryRevenue: 1_340_000, otherIncome: 0 } }),
    ];
  }),
  make('many-relatives', '扶養親族が多く、扶養控除等申告書が 2 枚になる', (a) => {
    a.options.submitFuyoR8 = true;
    spouse(a);
    a.relatives = [
      rel('p1', '見本 梅', 'ミホン ウメ', '母', '1950-03-03', { relationKind: 'parent' }),
      rel('p2', '見本 竹', 'ミホン タケ', '父', '1948-04-04', { relationKind: 'parent' }),
      rel('c1', '見本 一郎', 'ミホン イチロウ', '長男', '2004-06-01'),
      rel('c2', '見本 二郎', 'ミホン ジロウ', '二男', '2006-07-01'),
      rel('c3', '見本 三郎', 'ミホン サブロウ', '三男', '2008-08-01'),
      rel('c4', '見本 桜', 'ミホン サクラ', '長女', '2010-09-01'),
      rel('c5', '見本 葵', 'ミホン アオイ', '二女', '2012-10-01'),
      rel('c6', '見本 陽', 'ミホン ハル', '四男', '2014-11-01'),
      rel('c7', '見本 凛', 'ミホン リン', '三女', '2016-12-01'),
    ];
  }),
  make('many-tokutei', '特定親族が 3 人で、基礎控除申告書が 2 枚になる', (a) => {
    a.relatives = [
      rel('s1', '見本 一郎', 'ミホン イチロウ', '長男', '2004-06-01', { income: { salaryRevenue: 1_400_000, otherIncome: 0 } }),
      rel('s2', '見本 二郎', 'ミホン ジロウ', '二男', '2005-07-01', { income: { salaryRevenue: 1_700_000, otherIncome: 0 } }),
      rel('s3', '見本 桜', 'ミホン サクラ', '長女', '2007-08-01', { income: { salaryRevenue: 1_960_000, otherIncome: 0 } }),
    ];
  }),
  make('insurance-mixed', '生命保険 (旧の一般、介護医療、新の個人年金)、地震保険、社会保険料、iDeCo', (a) => {
    a.lifePolicies = [
      life('A', { era: 'old', paid: 120_000 }),
      life('B', { kind: '医療', category: 'care', beneficiaryName: '見本 花子', paid: 50_000 }),
      life('C', { kind: '個人年金', period: '10年', category: 'pension', beneficiaryName: '見本 花子', paid: 60_000, pensionStartDate: '2045-05-05' }),
    ];
    a.earthquakePolicies = [
      eq('D', { residentName: '見本 太郎', paid: 30_000 }),
      eq('E', { kind: '積立火災', period: '10年', object: '家財', type: 'oldLongTerm', paid: 15_000 }),
    ];
    a.socialInsurances = [social('n1', { burdenName: '見本 一郎', paid: 210_120 })];
    a.smallBusiness.ideco = 276_000;
  }),
  make('life-under23', '生命保険の新旧両方と、23 歳未満の扶養親族の特例。合計は 12 万円が上限', (a) => {
    a.relatives = [rel('c1', '見本 一郎', 'ミホン イチロウ', '長男', '2010-04-01')];
    a.lifePolicies = [
      life('A', { era: 'new', paid: 90_000 }),
      life('B', { era: 'old', paid: 30_000 }),
      life('C', { era: 'new', paid: 40_000 }),
      life('D', { kind: '医療', category: 'care', paid: 100_000 }),
      life('E', { kind: '個人年金', category: 'pension', era: 'old', paid: 110_000, pensionStartDate: '2040-04-01' }),
      life('F', { kind: '個人年金', category: 'pension', era: 'new', paid: 25_000, pensionStartDate: '2050-10-01' }),
    ];
  }),
  make('other-deductions', '地震保険料の上限、社会保険料 2 件、小規模企業共済等の 4 種類', (a) => {
    a.earthquakePolicies = [eq('D', { paid: 62_000 }), eq('E', { kind: '長期損害', type: 'oldLongTerm', paid: 18_000 })];
    a.socialInsurances = [
      social('n1', { paid: 203_760 }),
      social('n2', { kind: '国民健康保険料', payee: '千代田区', paid: 88_400 }),
    ];
    a.smallBusiness = { smeMutual: 840_000, dcCorporate: 120_000, ideco: 144_000, disabilityMutual: 60_000 };
  }),
  make('hoken-two-sheets', '一般の生命保険が 5 件で、保険料控除申告書が 2 枚になる', (a) => {
    a.lifePolicies = ['A', 'B', 'C', 'D', 'E'].map((id, i) => life(id, { era: i % 2 === 0 ? 'new' : 'old', paid: 10_000 + i * 5_000 }));
  }),
  make('kubun-c-spouse', '本人の合計所得 955 万円 (区分 C)。配偶者控除は C 列', (a) => {
    a.income = { salaryRevenue: 11_500_000, otherIncome: 0 };
    spouse(a);
  }),
  make('jan-first-births', '1 月 1 日生まれで年齢が 1 つ上になり、区分が変わる (16 歳、23 歳、70 歳)', (a) => {
    a.relatives = [
      rel('c1', '見本 一郎', 'ミホン イチロウ', '長男', '2011-01-01'),
      rel('c2', '見本 二郎', 'ミホン ジロウ', '二男', '2004-01-01'),
      rel('p1', '見本 梅', 'ミホン ウメ', '母', '1957-01-01', { relationKind: 'parent' }),
    ];
  }),
  make('income-boundaries', '所得の境ちょうど。本人 900 万円、配偶者 95 万円、親族 62 万円と 123 万円とその 1 円上', (a) => {
    a.income = { salaryRevenue: 10_950_000, otherIncome: 0 };
    spouse(a, { income: { salaryRevenue: 0, otherIncome: 950_000 } });
    a.relatives = [
      rel('c1', '見本 一郎', 'ミホン イチロウ', '長男', '2009-04-01', { income: { salaryRevenue: 0, otherIncome: 620_000 } }),
      rel('c2', '見本 二郎', 'ミホン ジロウ', '二男', '2009-05-01', { income: { salaryRevenue: 0, otherIncome: 620_001 } }),
      rel('c3', '見本 三郎', 'ミホン サブロウ', '三男', '2005-04-01', { income: { salaryRevenue: 0, otherIncome: 1_230_000 } }),
      rel('c4', '見本 四郎', 'ミホン シロウ', '四男', '2005-05-01', { income: { salaryRevenue: 0, otherIncome: 1_230_001 } }),
    ];
  }),
];

/** 画像でも比べる組 (答えの組、様式、何枚目か)。Form Studio 側のテストの時間を抑えるため 5 つに絞る */
export const IMAGE_PAIRS: { case: string; form: FormId; sheet: number }[] = [
  { case: 'family', form: 'kiso', sheet: 0 },
  { case: 'elderly-parents', form: 'fuyo2027', sheet: 0 },
  { case: 'insurance-mixed', form: 'hoken', sheet: 0 },
  { case: 'many-relatives', form: 'fuyo2026', sheet: 1 },
  { case: 'many-tokutei', form: 'kiso', sheet: 1 },
];
