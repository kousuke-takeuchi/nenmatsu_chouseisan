import layout2026 from './layouts/fuyo2026.json';
import layout2027 from './layouts/fuyo2027.json';
import { capacity, put, putDate, putTotalIncome } from './fill';
import { classifyRelative, type RelativeResult } from '../domain/relatives';
import type { Layout, Sheet } from './types';
import type { Answers, Disability, Relative } from '../domain/types';
import type { Summary } from '../domain/deductions';

export type FuyoYear = 2026 | 2027;

/** 2026bun_01 と 2027bun_01 は表面の欄の構成が同じで、同じ欄 ID を使う */
export const FUYO_LAYOUTS: Record<FuyoYear, Layout> = {
  2026: layout2026 as Layout,
  2027: layout2027 as Layout,
};

/** 源泉控除対象親族: 控除対象扶養親族又は特定親族のうち、合計所得の見積額が 100万円以下の人 */
const SOURCE_RELATIVE_LIMIT = 1_000_000;
/** 源泉控除対象配偶者: 本人の合計所得 900万円以下、配偶者の合計所得 95万円以下 */
const SOURCE_SPOUSE_SELF_LIMIT = 9_000_000;
const SOURCE_SPOUSE_LIMIT = 950_000;
/** 非居住者の親族で「16歳以上30歳未満又は70歳以上」に当たる年齢 */
const NON_RESIDENT_YOUNG = 30;
const NON_RESIDENT_OLD = 70;

/** 入力の changeNote は令和8年中の異動。「異動月日及び事由」は当年中の異動の欄なので、令和8年分にだけ書く */
const CHANGE_NOTE_YEAR: FuyoYear = 2026;

const B_CLASSES: readonly RelativeResult['cls'][] = ['ippan', 'tokutei', 'rojin', 'dokyoRoshin', 'tokuteiShinzoku'];

interface Row {
  r: Relative;
  res: RelativeResult;
}

/**
 * 扶養控除等(異動)申告書の欄の値。year は申告書の年分。
 * 令和9年分は、家族の状況と所得が今年の入力と同じと仮定し、年齢だけ 2027 年末で判定し直す。
 */
export function fuyoSheets(a: Answers, s: Summary, year: FuyoYear): Sheet[] {
  const L = FUYO_LAYOUTS[year];
  const rows: Row[] = a.relatives.map((r) => ({ r, res: classifyRelative(r, year) }));
  const bRows = rows.filter(({ res }) => B_CLASSES.includes(res.cls) && res.total <= SOURCE_RELATIVE_LIMIT);
  const juminRows = rows.filter(({ res }) => res.cls === 'nensho');
  const bCap = Math.max(1, capacity(L, 'b'));
  const jCap = Math.max(1, capacity(L, 'jumin'));
  const count = Math.max(1, Math.ceil(bRows.length / bCap), Math.ceil(juminRows.length / jCap));

  const withChange = year === CHANGE_NOTE_YEAR;
  const sheets: Sheet[] = [];
  for (let n = 0; n < count; n++) {
    const sheet: Sheet = {};
    header(sheet, L, a);
    bRows.slice(n * bCap, (n + 1) * bCap).forEach((row, i) => bRow(sheet, L, a, row, `b.${i}`, withChange));
    juminRows.slice(n * jCap, (n + 1) * jCap).forEach((row, i) => juminRow(sheet, L, a, row, `jumin.${i}`, withChange));
    if (n === 0) {
      spouseA(sheet, L, a, s);
      partC(sheet, L, a, s, rows);
    }
    sheets.push(sheet);
  }
  return sheets;
}

/** 郵便番号は 7 桁なら上 3 桁と下 4 桁の間を空ける (様式に印字済みの「－」に重ねないため。1 字ずつ書く) */
function postal(code: string): string {
  const digits = code.replace(/[^0-9]/g, '');
  return digits.length === 7 ? `${digits.slice(0, 3)} ${digits.slice(3)}` : code;
}

function header(sheet: Sheet, L: Layout, a: Answers): void {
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
  put(sheet, L, 'self.postal', postal(a.self.postalCode));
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
  putDate(sheet, L, 'a.birth', sp.birthDate);
  putTotalIncome(sheet, L, 'a.total', s.spouse.total);
  if (sp.nonResident) put(sheet, L, 'a.nonResident', '○');
  if (!sp.cohabiting) put(sheet, L, 'a.address', sp.address);
}

function bRow(sheet: Sheet, L: Layout, a: Answers, { r, res }: Row, p: string, withChange: boolean): void {
  put(sheet, L, `${p}.kana`, r.kana);
  put(sheet, L, `${p}.name`, r.name);
  if (a.options.includeMyNumber) put(sheet, L, `${p}.myNumber`, r.myNumber);
  put(sheet, L, `${p}.relation`, r.relationLabel);
  putDate(sheet, L, `${p}.birth`, r.birthDate);
  if (res.cls === 'dokyoRoshin') put(sheet, L, `${p}.elderly.dokyo`, '✓');
  if (res.cls === 'rojin') put(sheet, L, `${p}.elderly.other`, '✓');
  if (res.cls === 'tokutei') put(sheet, L, `${p}.tokutei`, '✓');
  if (res.cls === 'tokuteiShinzoku') put(sheet, L, `${p}.tokuteiShinzoku`, '✓');
  putTotalIncome(sheet, L, `${p}.total`, res.total);
  // 非居住者: 年齢で決まる項目だけ印を付ける。30歳以上70歳未満の「留学」「障害者」「38万円以上の支払」は入力が無いので手書き
  const age = res.age ?? 0;
  if (r.nonResident && (res.cls === 'tokuteiShinzoku' || age < NON_RESIDENT_YOUNG || age >= NON_RESIDENT_OLD)) {
    put(sheet, L, `${p}.nonResident.age`, '✓');
  }
  if (!r.cohabiting) put(sheet, L, `${p}.address`, r.address);
  if (withChange) put(sheet, L, `${p}.change`, r.changeNote);
}

function juminRow(sheet: Sheet, L: Layout, a: Answers, { r, res }: Row, p: string, withChange: boolean): void {
  put(sheet, L, `${p}.kana`, r.kana);
  put(sheet, L, `${p}.name`, r.name);
  if (a.options.includeMyNumber) put(sheet, L, `${p}.myNumber`, r.myNumber);
  put(sheet, L, `${p}.relation`, r.relationLabel);
  putDate(sheet, L, `${p}.birth`, r.birthDate);
  if (!r.cohabiting) put(sheet, L, `${p}.address`, r.address);
  if (r.nonResident) put(sheet, L, `${p}.nonResident`, '○');
  putTotalIncome(sheet, L, `${p}.total`, res.total);
  if (withChange) put(sheet, L, `${p}.change`, r.changeNote);
}

const DISABILITY_LABEL: Record<Exclude<Disability, 'none'>, string> = { general: '障害者', special: '特別障害者' };

function partC(sheet: Sheet, L: Layout, a: Answers, s: Summary, rows: Row[]): void {
  const detail: string[] = [];
  const self = a.self.disability;
  if (self !== 'none') {
    put(sheet, L, self === 'general' ? 'c.disabled.self' : 'c.special.self', '✓');
    detail.push(`本人 ${DISABILITY_LABEL[self]}`);
  }
  const sp = a.spouse;
  if (sp.exists && s.spouse?.sameLivelihood && sp.disability !== 'none') {
    const key = sp.disability === 'general' ? 'c.disabled.spouse' : sp.cohabiting ? 'c.cohabSpecial.spouse' : 'c.special.spouse';
    put(sheet, L, key, '✓');
    detail.push(`配偶者 ${DISABILITY_LABEL[sp.disability]}`);
  }
  const deps = rows.filter(({ res }) => res.disabilityDeduction > 0);
  const count = (pred: (r: Relative) => boolean) => deps.filter(({ r }) => pred(r)).length;
  const g = count((r) => r.disability === 'general');
  const sp1 = count((r) => r.disability === 'special' && !r.cohabiting);
  const cs = count((r) => r.disability === 'special' && r.cohabiting);
  if (g) put(sheet, L, 'c.disabled.dependents', g);
  if (sp1) put(sheet, L, 'c.special.dependents', sp1);
  if (cs) put(sheet, L, 'c.cohabSpecial.dependents', cs);
  for (const { r } of deps) if (r.disability !== 'none') detail.push(`${r.relationLabel} ${DISABILITY_LABEL[r.disability]}`);
  if (detail.length > 0) put(sheet, L, 'c.disabled', '✓');
  // 印は本人の選択ではなく計算の結果で付ける。所得要件を満たさず控除が 0 円なら申告しない
  if (s.selfPersonal.widow > 0) put(sheet, L, 'c.widow', '✓');
  if (s.selfPersonal.singleParent > 0) put(sheet, L, 'c.singleParent', '✓');
  if (s.selfPersonal.workingStudent > 0) {
    put(sheet, L, 'c.student', '✓');
    detail.push('本人 勤労学生');
  }
  put(sheet, L, 'c.detail', detail.join('、'));
}
