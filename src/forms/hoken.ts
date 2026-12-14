import layoutJson from './layouts/hoken.json';
import { capacity, put, putDate, putTotalIncome, putYen } from './fill';
import { toWareki } from '../domain/age';
import { formulaOldLongTerm } from '../domain/insurance';
import { DEPENDENT_CLASSES } from '../domain/relatives';
import { R8 } from '../domain/rules/r8';
import type { Layout, Sheet } from './types';
import type { Answers, EarthquakePolicy, LifePolicy, SocialInsurance } from '../domain/types';
import type { Summary } from '../domain/deductions';

export const HOKEN_LAYOUT = layoutJson as Layout;

/** 様式の「計(①+③)」「計(⑥+⑦)」などの上限 */
const LIFE_SUM_CAP = 40_000;
const LIFE_SUM_CAP_U23 = 60_000;
const EARTHQUAKE_CAP = 50_000;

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

/** 生命保険の 1 行。新・旧の欄は一般と個人年金にだけある (介護医療の行は era を見ない) */
function lifeRow(sheet: Sheet, p: string, x: LifePolicy, withEra: boolean): void {
  const L = HOKEN_LAYOUT;
  put(sheet, L, `${p}.company`, x.company);
  put(sheet, L, `${p}.kind`, x.kind);
  put(sheet, L, `${p}.period`, x.period);
  put(sheet, L, `${p}.holder`, x.holderName);
  put(sheet, L, `${p}.beneficiary`, x.beneficiaryName);
  if (withEra) put(sheet, L, `${p}.era.${x.era}`, '○');
  putYen(sheet, L, `${p}.paid`, x.paid);
}

/** 個人年金の支払開始日。様式は「年・月・日」の欄だけなので、年に元号の頭文字を付ける (例: 令27) */
function pensionStart(sheet: Sheet, p: string, date: string): void {
  const L = HOKEN_LAYOUT;
  const w = toWareki(date);
  if (!w) return;
  put(sheet, L, `${p}.start.y`, `${w.eraName.slice(0, 1)}${w.year}`);
  put(sheet, L, `${p}.start.m`, w.month);
  put(sheet, L, `${p}.start.d`, w.day);
}

function eqRow(sheet: Sheet, p: string, x: EarthquakePolicy): void {
  const L = HOKEN_LAYOUT;
  put(sheet, L, `${p}.company`, x.company);
  put(sheet, L, `${p}.kind`, x.kind);
  put(sheet, L, `${p}.object`, x.object ? `（${x.object}）` : '');
  put(sheet, L, `${p}.period`, x.period);
  put(sheet, L, `${p}.holder`, x.holderName);
  put(sheet, L, `${p}.resident`, x.residentName || x.holderName);
  put(sheet, L, `${p}.type.${x.type === 'earthquake' ? 'eq' : 'old'}`, '○');
  putYen(sheet, L, `${p}.paid`, x.paid);
}

function socialRow(sheet: Sheet, p: string, x: SocialInsurance): void {
  const L = HOKEN_LAYOUT;
  put(sheet, L, `${p}.kind`, x.kind);
  put(sheet, L, `${p}.payee`, x.payee);
  put(sheet, L, `${p}.burden`, x.burdenName);
  putYen(sheet, L, `${p}.paid`, x.paid);
}

function lifeTotals(sheet: Sheet, a: Answers, s: Summary): void {
  const L = HOKEN_LAYOUT;
  const u23 = s.hasUnder23Dependent;
  const g = s.life.general;
  putYen(sheet, L, 'life.general.newSum', g.newSum);
  putYen(sheet, L, 'life.general.oldSum', g.oldSum);
  // 式Ⅰ (①・④) と式Ⅱ (②・⑤) のどちらの段に書くかは 23歳未満の扶養親族の有無で決まる
  putYen(sheet, L, u23 ? 'life.general.newDedU23' : 'life.general.newDed', g.newDed);
  putYen(sheet, L, 'life.general.oldDed', g.oldDed);
  // 「計」(④・⑤・⑧) は新保険料等があるときだけ書く。旧だけなら ㋑・㋩ は ③・⑦ そのもの
  if (g.newSum > 0) {
    putYen(sheet, L, u23 ? 'life.general.sumU23' : 'life.general.sum', Math.min(g.newDed + g.oldDed, u23 ? LIFE_SUM_CAP_U23 : LIFE_SUM_CAP));
  }
  putYen(sheet, L, 'life.general.amount', g.amount);
  if (g.newSum > 0) put(sheet, L, u23 ? 'life.general.u23.yes' : 'life.general.u23.no', '○');

  putYen(sheet, L, 'life.care.sum', s.life.care.newSum);
  putYen(sheet, L, 'life.care.amount', s.life.care.amount);

  const pn = s.life.pension;
  putYen(sheet, L, 'life.pension.newSum', pn.newSum);
  putYen(sheet, L, 'life.pension.oldSum', pn.oldSum);
  putYen(sheet, L, 'life.pension.newDed', pn.newDed);
  putYen(sheet, L, 'life.pension.oldDed', pn.oldDed);
  if (pn.newSum > 0) putYen(sheet, L, 'life.pension.sum', Math.min(pn.newDed + pn.oldDed, LIFE_SUM_CAP));
  putYen(sheet, L, 'life.pension.amount', pn.amount);
  putYen(sheet, L, 'life.total', s.life.total);

  // ☆欄: 一般の新保険料に式Ⅱを使ったときの、最初の 23歳未満の扶養親族
  if (!u23 || g.newSum <= 0) return;
  const i = s.relatives.findIndex((r) => DEPENDENT_CLASSES.includes(r.cls) && r.age !== null && r.age < R8.age.under);
  const r = a.relatives[i];
  if (!r) return;
  put(sheet, L, 'life.u23.kana', r.kana);
  put(sheet, L, 'life.u23.name', r.name);
  if (a.options.includeMyNumber) put(sheet, L, 'life.u23.myNumber', r.myNumber);
  put(sheet, L, 'life.u23.relation', r.relationLabel);
  putDate(sheet, L, 'life.u23.birth', r.birthDate);
  putTotalIncome(sheet, L, 'life.u23.total', s.relatives[i]!.total);
  if (!r.cohabiting) put(sheet, L, 'life.u23.address', r.address);
}

function otherTotals(sheet: Sheet, a: Answers, s: Summary): void {
  const L = HOKEN_LAYOUT;
  const eq = s.earthquake;
  putYen(sheet, L, 'eq.eqSum', eq.eqSum);
  putYen(sheet, L, 'eq.oldSum', eq.oldSum);
  putYen(sheet, L, 'eq.eqDed', Math.min(eq.eqSum, EARTHQUAKE_CAP));
  putYen(sheet, L, 'eq.oldDed', formulaOldLongTerm(eq.oldSum));
  putYen(sheet, L, 'eq.amount', eq.amount);
  putYen(sheet, L, 'social.total', s.social);
  const sb = a.smallBusiness;
  putYen(sheet, L, 'sb.sme', sb.smeMutual);
  putYen(sheet, L, 'sb.dcCorp', sb.dcCorporate);
  putYen(sheet, L, 'sb.ideco', sb.ideco);
  putYen(sheet, L, 'sb.disability', sb.disabilityMutual);
  putYen(sheet, L, 'sb.total', s.smallBusiness);
}

export function hokenSheets(a: Answers, s: Summary): Sheet[] {
  const L = HOKEN_LAYOUT;
  // 区分の振り分けは category だけで決める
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
  const keys = Object.keys(lists) as (keyof typeof lists)[];
  const count = Math.max(1, ...keys.map((k) => Math.ceil(lists[k].length / Math.max(1, cap[k]))));
  const sheets: Sheet[] = [];
  for (let n = 0; n < count; n++) {
    const sheet: Sheet = {};
    header(sheet, a);
    const slice = <T>(xs: T[], c: number): T[] => xs.slice(n * c, n * c + c);
    slice(lists.general, cap.general).forEach((x, i) => lifeRow(sheet, `life.general.${i}`, x, true));
    slice(lists.care, cap.care).forEach((x, i) => lifeRow(sheet, `life.care.${i}`, x, false));
    slice(lists.pension, cap.pension).forEach((x, i) => {
      lifeRow(sheet, `life.pension.${i}`, x, true);
      pensionStart(sheet, `life.pension.${i}`, x.pensionStartDate);
    });
    slice(lists.eq, cap.eq).forEach((x, i) => eqRow(sheet, `eq.${i}`, x));
    slice(lists.social, cap.social).forEach((x, i) => socialRow(sheet, `social.${i}`, x));
    if (n === 0) {
      lifeTotals(sheet, a, s);
      otherTotals(sheet, a, s);
    }
    sheets.push(sheet);
  }
  return sheets;
}
