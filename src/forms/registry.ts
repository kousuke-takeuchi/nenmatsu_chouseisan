import { KISO_LAYOUT, kisoSheets } from './kiso';
import { HOKEN_LAYOUT, hokenSheets } from './hoken';
import { FUYO_LAYOUTS, fuyoSheets } from './fuyo';
import { STEPS } from '../flow/steps';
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

/** 令和8年分を出し直すかの質問が表示されているときだけ、その答えを見る (家族を消しても答えは残るため) */
const fuyoR8Visible = (a: Answers, s: Summary) => STEPS.find((x) => x.id === 'fuyoR8')!.visible(a, s);

export function formEntries(a: Answers, s: Summary): FormEntry[] {
  const hasHoken =
    a.lifePolicies.length > 0 || a.earthquakePolicies.length > 0 || a.socialInsurances.length > 0 || s.smallBusiness > 0;
  return [
    {
      id: 'fuyo2026', title: '令和8年分 扶養控除等(異動)申告書', fileName: file('扶養控除等申告書'),
      needed: fuyoR8Visible(a, s) && a.options.submitFuyoR8 === true, available: FUYO_LAYOUTS[2026] !== undefined,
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
        return { formId: id, layout: FUYO_LAYOUTS[2026], sheets: fuyoSheets(a, s, 2026) };
      case 'fuyo2027':
        return { formId: id, layout: FUYO_LAYOUTS[2027], sheets: fuyoSheets(a, s, 2027) };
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
