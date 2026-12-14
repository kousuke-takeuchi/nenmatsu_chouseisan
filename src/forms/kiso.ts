import layoutJson from './layouts/kiso.json';
import { capacity, chunk, put, putDate, putTotalIncome, putYen } from './fill';
import { salaryIncome } from '../domain/income';
import type { Layout, Sheet } from './types';
import type { Answers } from '../domain/types';
import type { Summary } from '../domain/deductions';

export const KISO_LAYOUT = layoutJson as Layout;

/** 「判定」欄の各行の上限 (合計所得の見積額)。様式の行の順 (basic.check.0 〜 8) */
const BASIC_ROWS = [4_890_000, 6_550_000, 9_000_000, 9_500_000, 10_000_000, 23_500_000, 24_000_000, 24_500_000, 25_000_000];

const KUBUN2_ROW = { '①': 1, '②': 2, '③': 3, '④': 4 } as const;

function header(sheet: Sheet, a: Answers): void {
  const L = KISO_LAYOUT;
  put(sheet, L, 'payer.name', a.company.name);
  put(sheet, L, 'payer.corpNumber', a.company.corporateNumber);
  put(sheet, L, 'payer.address', a.company.address);
  put(sheet, L, 'payer.taxOffice', a.company.taxOffice);
  put(sheet, L, 'self.kana', a.self.kana);
  put(sheet, L, 'self.name', a.self.name);
  put(sheet, L, 'self.address', a.self.address);
}

function basic(sheet: Sheet, a: Answers, s: Summary): void {
  const L = KISO_LAYOUT;
  putYen(sheet, L, 'basic.salaryRevenue', a.income.salaryRevenue);
  putYen(sheet, L, 'basic.salaryIncome', s.self.salaryIncome - s.self.adjustment);
  putYen(sheet, L, 'basic.otherIncome', a.income.otherIncome);
  putTotalIncome(sheet, L, 'basic.total', s.self.total);
  const row = BASIC_ROWS.findIndex((upTo) => s.self.total <= upTo);
  if (row >= 0) put(sheet, L, `basic.check.${row}`, '✓');
  put(sheet, L, 'basic.kubun1', s.self.kubun1 ?? '');
  putYen(sheet, L, 'basic.amount', s.self.basic);
}

function spouse(sheet: Sheet, a: Answers, s: Summary): void {
  const L = KISO_LAYOUT;
  const r = s.spouse;
  if (!r || !r.kind || !r.kubun2) return;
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
  putTotalIncome(sheet, L, 'spouse.total', r.total);
  put(sheet, L, `spouse.kubun2.${KUBUN2_ROW[r.kubun2]}`, '✓');
  put(sheet, L, 'spouse.kubun2', r.kubun2);
  putYen(sheet, L, r.kind === 'deduction' ? 'spouse.deduction' : 'spouse.special', r.amount);
}

function tokuteiRows(a: Answers, s: Summary) {
  return a.relatives.flatMap((r, i) => {
    const res = s.relatives[i]!;
    return res.cls === 'tokuteiShinzoku' ? [{ r, res }] : [];
  });
}

function adjustment(sheet: Sheet, a: Answers, s: Summary): void {
  const L = KISO_LAYOUT;
  const adj = s.adjustment;
  if (!adj.eligible || !adj.reason) return;
  put(sheet, L, `adj.check.${adj.reason}`, '✓');
  // ★欄 (特別障害者に該当する事実) は under23 以外で書く。selfSpecial は★欄だけ
  if (adj.reason !== 'under23') put(sheet, L, 'adj.fact', '特別障害者');
  if (adj.reason === 'selfSpecial') return;
  const person = adj.reason === 'spouseSpecial' ? { ...a.spouse, relationLabel: '配偶者' } : a.relatives.find((r) => r.id === adj.relativeId);
  if (!person) return;
  const total = adj.reason === 'spouseSpecial' ? (s.spouse?.total ?? 0) : (s.relatives.find((r) => r.id === adj.relativeId)?.total ?? 0);
  put(sheet, L, 'adj.kana', person.kana);
  put(sheet, L, 'adj.name', person.name);
  if (a.options.includeMyNumber) put(sheet, L, 'adj.myNumber', person.myNumber);
  put(sheet, L, 'adj.relation', person.relationLabel);
  putDate(sheet, L, 'adj.birth', person.birthDate);
  if (!person.cohabiting) put(sheet, L, 'adj.address', person.address);
  putTotalIncome(sheet, L, 'adj.total', total);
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
      putTotalIncome(sheet, L, `${p}.total`, res.total);
      putYen(sheet, L, `${p}.amount`, res.tokuteiShinzokuDeduction);
    });
    return sheet;
  });
}
