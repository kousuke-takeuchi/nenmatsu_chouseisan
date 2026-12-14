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
