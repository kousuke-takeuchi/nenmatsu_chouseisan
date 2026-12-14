import { describe, it, expect } from 'vitest';
import { fileURLToPath } from 'node:url';
import { PDFDocument } from 'pdf-lib';
import { renderForms } from './render';
import { nodeLoadAsset } from './testAssets';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { Layout } from './types';

const PDFJS = fileURLToPath(new URL('../../node_modules/pdfjs-dist/', import.meta.url));

async function pageText(bytes: Uint8Array, pageNo: number): Promise<string> {
  const doc = await getDocument({ data: bytes, cMapUrl: PDFJS + 'cmaps/', cMapPacked: true, standardFontDataUrl: PDFJS + 'standard_fonts/' }).promise;
  const tc = await (await doc.getPage(pageNo)).getTextContent();
  return tc.items.map((it) => ('str' in it ? it.str : '')).join('');
}

const layout: Layout = {
  template: 'templates/2026bun_04.pdf',
  fields: {
    name: { page: 0, x: 100, y: 700, w: 80, size: 9 },
    num: { page: 0, x: 100, y: 680, w: 120, size: 9, pitch: 10 },
  },
};

describe('renderForms', () => {
  it('様式のページを枚数分コピーして書き込む', async () => {
    const tpl = await PDFDocument.load(await nodeLoadAsset(layout.template));
    const bytes = await renderForms(
      [{ formId: 'hoken', layout, sheets: [{ name: '山田 花子', num: '123456789018' }, { name: '二枚目' }] }],
      nodeLoadAsset,
    );
    const out = await PDFDocument.load(bytes);
    expect(out.getPageCount()).toBe(tpl.getPageCount() * 2);
  });
  it('layout に無い欄は例外', async () => {
    await expect(renderForms([{ formId: 'hoken', layout, sheets: [{ nope: 'x' }] }], nodeLoadAsset)).rejects.toThrow(/nope/);
  });
  it('proof は全部の欄に ID を書く', async () => {
    const bytes = await renderForms([{ formId: 'hoken', layout, sheets: [{}] }], nodeLoadAsset, { proof: true });
    expect(bytes.length).toBeGreaterThan(1000);
  });
  it('注記を指定すると全ページに描く (指定なしより大きくなる)', async () => {
    const plain = await renderForms([{ formId: 'hoken', layout, sheets: [{}] }], nodeLoadAsset);
    const noted: Layout = { ...layout, footnote: { lines: ['国税庁の様式 (https://example.invalid/) を加工して作成'] } };
    const bytes = await renderForms([{ formId: 'hoken', layout: noted, sheets: [{}] }], nodeLoadAsset);
    expect(bytes.length).toBeGreaterThan(plain.length);
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(2);
  });

  it.each(['2026bun_01', '2026bun_04', '2026bun_06', '2027bun_01'])('様式 %s は暗号なしで読めて 2 ページ', async (name) => {
    const tpl = await PDFDocument.load(await nodeLoadAsset(`templates/${name}.pdf`));
    expect(tpl.getPageCount()).toBe(2);
  });
  it('書き込んだ出力を pdfjs で読み直すと、書いた文字と注記と様式の元の文字が取れる', async () => {
    const onPage: Layout = {
      template: 'templates/2026bun_04.pdf',
      fields: { name: { page: 0, x: 100, y: 500, w: 120, size: 9 } },
      footnote: { lines: ['国税庁の様式 (https://example.invalid/) を加工して作成'] },
    };
    const bytes = await renderForms([{ formId: 'kiso', layout: onPage, sheets: [{ name: '山田 花子' }] }], nodeLoadAsset);
    const text = await pageText(bytes, 1);
    expect(text).toContain('山田 花子');
    expect(text).toContain('国税庁の様式');
    expect(text).toContain('の金額の合計額');
  });
  it('注記は複数行を描ける', async () => {
    const noted: Layout = { ...layout, footnote: { lines: ['一行目の注記', '二行目の注記'], x: 30, y: 580, size: 5 } };
    const text = await pageText(await renderForms([{ formId: 'hoken', layout: noted, sheets: [{}] }], nodeLoadAsset), 1);
    expect(text).toContain('一行目の注記');
    expect(text).toContain('二行目の注記');
  });
});
