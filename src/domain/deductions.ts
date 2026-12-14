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
  /** 控除額は変わらないが、確かめてほしいこと (情報表示) */
  notices: string[];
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
  const notices: string[] = [];
  if (a.spouse.exists && a.relatives.some((r, i) => r.relationKind === 'child' && relatives[i]!.cls !== 'excluded')) {
    notices.push('同じ子どもを夫婦の両方で扶養に入れることはできません。配偶者の勤務先で扶養に入れていないか確認してください。');
  }

  if (a.spouse.exists) {
    const spouseName = a.spouse.name.trim();
    const dup = a.relatives.some(
      (r) =>
        /配偶者|^(妻|夫)$/.test(r.relationLabel.trim()) ||
        (spouseName !== '' && a.spouse.birthDate !== '' && r.name.trim() === spouseName && r.birthDate === a.spouse.birthDate),
    );
    if (dup) warnings.push('同じ人を配偶者と扶養親族の両方に入れていないか確認してください。配偶者は扶養親族には入れられません。');
  }

  const outOfScope: string[] = [];
  if (a.income.salaryRevenue > R8.yearEndAdjustmentRevenueLimit) {
    outOfScope.push('給与の収入が 2,000万円を超えるため、年末調整の対象外です。確定申告をしてください。');
  }
  if (!a.options.isMainEmployer) {
    outOfScope.push('この会社に扶養控除等申告書を出していない (乙欄) ため、この会社では年末調整を受けられません。');
  }

  // 配偶者は年初の申告書にも 95万円以下の判定で載っているので、出し直しの理由にしない。
  // 勧めるのは、異動のある親族か、扶養親族の判定が 58万円基準と 62万円基準で変わる親族がいるときだけ
  const inNewRange = (t: Yen) => t > R8.oldDependentIncomeLimit && t <= R8.dependentIncomeLimit;
  const suggestFuyoR8 = a.relatives.some(
    (r, i) => r.changeNote.trim() !== '' || (DEPENDENT_CLASSES.includes(relatives[i]!.cls) && inNewRange(relatives[i]!.total)),
  );

  return {
    self: { salaryIncome: salaryIncome(a.income.salaryRevenue), adjustment: adj, total: selfTotal, basic, kubun1: kubun1(selfTotal) },
    adjustment, spouse, relatives, selfPersonal, hasUnder23Dependent, life, earthquake, social, smallBusiness,
    total, warnings, notices, outOfScope, suggestFuyoR8,
  };
}
