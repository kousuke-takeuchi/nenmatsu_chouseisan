import { describe, it, expect } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { renderForms } from './render';
import { nodeLoadAsset } from './testAssets';
import type { Layout } from './types';

const layout: Layout = {
  template: 'templates/2026bun_04.pdf',
  fields: {
    name: { page: 0, x: 100, y: 700, w: 80, size: 9 },
    num: { page: 0, x: 100, y: 680, w: 120, size: 9, pitch: 10 },
  },
};

describe('renderForms', () => {
  it('様式のページを枚数分コピーして書き込む', async () => {
    const tpl = await PDFDocument.load(await nodeLoadAsset(layout.template), { ignoreEncryption: true });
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
    const noted: Layout = { ...layout, footnote: { text: '国税庁の様式 (https://example.invalid/) を加工して作成' } };
    const bytes = await renderForms([{ formId: 'hoken', layout: noted, sheets: [{}] }], nodeLoadAsset);
    expect(bytes.length).toBeGreaterThan(plain.length);
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(2);
  });
});
