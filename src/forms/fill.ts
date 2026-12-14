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

/**
 * 合計所得の見積額の欄。その人が欄に載るときに呼び、0 円でも「0」と書く
 * (空欄だと書き忘れと区別できないため)。人が載らない欄では呼ばない
 */
export function putTotalIncome(sheet: Sheet, layout: Layout, key: string, n: number): void {
  put(sheet, layout, key, n.toLocaleString('ja-JP'));
}

/**
 * 日付を元号の印と年・月・日に分けて書く。様式に無い元号 (例: 配偶者欄に令和) の日付は、
 * PDF の作成を止めないよう元号の印だけ省き、年月日の数字は書く。入力の範囲は flow の検査ではじく
 */
export function putDate(sheet: Sheet, layout: Layout, prefix: string, date: string): void {
  const w = toWareki(date);
  if (!w) return;
  const eraKey = `${prefix}.era.${w.era}`;
  if (eraKey in layout.fields) put(sheet, layout, eraKey, '○');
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
