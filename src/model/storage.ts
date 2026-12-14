import type { Answers } from '../domain/types';
import { emptyAnswers, newEarthquakePolicy, newLifePolicy, newRelative, newSocialInsurance, SCHEMA_VERSION, TAX_YEAR } from './answers';

export const STORAGE_KEY = 'nenmatsu-chouseisan/answers';

export type LoadResult = { ok: true; answers: Answers } | { ok: false; error: string };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const LISTS = [
  { key: 'relatives', label: '親族の一覧', make: newRelative },
  { key: 'lifePolicies', label: '生命保険の一覧', make: newLifePolicy },
  { key: 'earthquakePolicies', label: '地震保険の一覧', make: newEarthquakePolicy },
  { key: 'socialInsurances', label: '社会保険料の一覧', make: newSocialInsurance },
] as const;
const GROUPS = [
  { key: 'company', label: '勤務先' },
  { key: 'self', label: '本人' },
  { key: 'income', label: '本人の収入' },
  { key: 'spouse', label: '配偶者' },
  { key: 'smallBusiness', label: '小規模企業共済等掛金' },
  { key: 'options', label: '設定' },
] as const;

/** 既定値の形に合わせる。足りない値は既定値で補い、型 (typeof) が違う値は既定値に置き換える */
function fitToDefault(def: Obj, v: Obj): Obj {
  const out: Obj = {};
  for (const k of Object.keys(def)) {
    const d = def[k];
    const x = v[k];
    if (isObj(d)) out[k] = fitToDefault(d, isObj(x) ? x : {});
    else if (d === null) out[k] = x === null || typeof x === 'boolean' ? x : d;
    else out[k] = typeof x === typeof d ? x : d;
  }
  return out;
}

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
  for (const { key, label } of GROUPS) {
    const v = data[key];
    if (v === undefined) continue;
    if (!isObj(v)) return { ok: false, error: `${label}の形式が違います` };
    merged[key] = fitToDefault(base[key] as unknown as Obj, v);
  }
  for (const { key, label, make } of LISTS) {
    const v = data[key];
    if (v === undefined) continue;
    if (!Array.isArray(v)) return { ok: false, error: `${label}の形式が違います` };
    const items: Obj[] = [];
    for (const [i, e] of v.entries()) {
      if (!isObj(e)) return { ok: false, error: `${label}の ${i + 1} 件目の形式が違います` };
      items.push(fitToDefault(make() as unknown as Obj, e));
    }
    merged[key] = items;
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
