/** 答えの組 1 つから、項目ごとの値と欄ごとの文字を作る (PDF は作らない)。 */
import { summarize, type Summary } from '../../src/domain/deductions';
import { STEPS, visibleSteps } from '../../src/flow/steps';
import { attachments, buildOutputs, formEntries, handwritingNotes } from '../../src/forms/registry';
import type { FormId, FormOutput, Sheet } from '../../src/forms/types';
import type { GoldenCase } from './cases';

export const FORM_IDS: FormId[] = ['fuyo2026', 'fuyo2027', 'kiso', 'hoken'];

export type Scalar = string | number | boolean | null;

export interface GoldenForm {
  /** この答えで出す書類か */
  needed: boolean;
  fileName: string;
  /** 1 要素が 1 枚。欄の ID -> 書く文字 (書かない欄は入らない)。needed が偽でも作る */
  sheets: Sheet[];
}

export interface GoldenResult {
  name: string;
  title: string;
  answers: GoldenCase['answers'];
  /** 計算した値 (summarize の結果) を、ドットでつないだキーの平らな表にしたもの。配列は添字 */
  values: Record<string, Scalar>;
  /** 見えるステップと、ステップごとの入力の誤り */
  steps: { visible: string[]; errors: Record<string, string[]> };
  forms: Record<FormId, GoldenForm>;
  attachments: string[];
  handwritingNotes: string[];
}

/** 入れ子の値を 'self.total'、'relatives.0.cls'、'warnings.0' のようなキーの表にする。空の配列は '<キー>.length' = 0 だけになる */
export function flatten(value: unknown, prefix = '', out: Record<string, Scalar> = {}): Record<string, Scalar> {
  if (value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    out[prefix] = value;
  } else if (Array.isArray(value)) {
    out[`${prefix}.length`] = value.length;
    value.forEach((v, i) => flatten(v, `${prefix}.${i}`, out));
  } else if (typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) flatten(v, prefix ? `${prefix}.${k}` : k, out);
  } else {
    throw new Error(`${prefix}: 平らにできない値です (${typeof value})`);
  }
  return out;
}

export function buildOutputsFor(c: GoldenCase): { summary: Summary; outputs: FormOutput[] } {
  const summary = summarize(c.answers);
  return { summary, outputs: buildOutputs(FORM_IDS, c.answers, summary) };
}

export function buildResult(c: GoldenCase): GoldenResult {
  const { summary, outputs } = buildOutputsFor(c);
  const entries = formEntries(c.answers, summary);
  const forms = Object.fromEntries(
    outputs.map((o) => {
      const e = entries.find((x) => x.id === o.formId)!;
      return [o.formId, { needed: e.needed, fileName: e.fileName, sheets: o.sheets } satisfies GoldenForm];
    }),
  ) as Record<FormId, GoldenForm>;
  const visible = visibleSteps(c.answers, summary).map((s) => s.id);
  return {
    name: c.name,
    title: c.title,
    answers: c.answers,
    values: flatten(summary),
    steps: { visible, errors: Object.fromEntries(STEPS.map((s) => [s.id, s.validate(c.answers)])) },
    forms,
    attachments: attachments(c.answers, summary),
    handwritingNotes: handwritingNotes(c.answers, summary),
  };
}
