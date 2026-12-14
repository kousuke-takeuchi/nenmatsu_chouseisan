export interface FieldBox {
  page: number;
  /** 欄の左端 (pt) */
  x: number;
  /** 文字の基線 (pt、原点は左下) */
  y: number;
  /** 欄の幅 (pt)。収まらなければ文字を小さくする */
  w: number;
  /** 文字の大きさ (pt) */
  size: number;
  align?: 'left' | 'center' | 'right';
  /** 1 字ずつの枠の間隔 (pt)。マイナンバーなど */
  pitch?: number;
}

/** 出力 PDF の全ページの欄外に入れる、出典と加工の旨の注記 */
export interface Footnote {
  /** 上から順に描く行。例: 「令和8年分 保険料控除申告書」(国税庁) (URL) を加工して作成 */
  lines: string[];
  /** 左端 (pt)。省略時 20 */
  x?: number;
  /** 1 行目の基線 (pt)。2 行目以降は行送りの分だけ下へずらす。省略時 8 */
  y?: number;
  /** 文字の大きさ (pt)。省略時 6 */
  size?: number;
  /** 行送り (pt)。省略時は文字の大きさ + 1.5 */
  leading?: number;
}

export interface Layout {
  /** public/ からのパス */
  template: string;
  fields: Record<string, FieldBox>;
  footnote?: Footnote;
}

export type Sheet = Record<string, string>;

export type FormId = 'fuyo2026' | 'fuyo2027' | 'kiso' | 'hoken';

export interface FormOutput {
  formId: FormId;
  layout: Layout;
  /** 1 要素が様式 1 部 (全ページ) */
  sheets: Sheet[];
}

export type LoadAsset = (path: string) => Promise<Uint8Array>;
