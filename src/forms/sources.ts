/**
 * 様式 PDF の出典。国税庁の利用規約の記載例「『○○』(国税庁) (当該ページの URL) を加工して作成」の形で、
 * 画面のフッター・README・出力 PDF の欄外の注記 (layouts/*.json の footnote) に同じ文言を使う
 */
export interface FormSource {
  title: string;
  url: string;
}

export const FORM_SOURCES = {
  fuyo2026: { title: '令和8年分 給与所得者の扶養控除等(異動)申告書', url: 'https://www.nta.go.jp/taxes/tetsuzuki/shinsei/annai/gensen/pdf/2026bun_01.pdf' },
  fuyo2027: { title: '令和9年分 給与所得者の扶養控除等(異動)申告書', url: 'https://www.nta.go.jp/taxes/tetsuzuki/shinsei/annai/gensen/pdf/2027bun_01.pdf' },
  kiso: {
    title: '令和8年分 給与所得者の基礎控除申告書 兼 給与所得者の配偶者控除等申告書 兼 給与所得者の特定親族特別控除申告書 兼 所得金額調整控除申告書',
    url: 'https://www.nta.go.jp/taxes/tetsuzuki/shinsei/annai/gensen/pdf/2026bun_06.pdf',
  },
  hoken: { title: '令和8年分 給与所得者の保険料控除申告書', url: 'https://www.nta.go.jp/taxes/tetsuzuki/shinsei/annai/gensen/pdf/2026bun_04.pdf' },
} as const satisfies Record<string, FormSource>;

export function sourceNote(s: FormSource): string {
  return `「${s.title}」(国税庁) (${s.url}) を加工して作成`;
}
