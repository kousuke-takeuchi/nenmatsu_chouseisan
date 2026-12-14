import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import type { FieldBox, FormOutput, Layout, LoadAsset, Sheet } from './types';

export const FONT_PATH = 'fonts/ipaexg.ttf';

function fitSize(font: PDFFont, text: string, width: number, size: number): number {
  let s = size;
  while (s > 4 && font.widthOfTextAtSize(text, s) > width) s -= 0.25;
  return s;
}

function drawField(page: PDFPage, font: PDFFont, box: FieldBox, value: string): void {
  if (box.pitch) {
    [...value].forEach((ch, i) => {
      const w = font.widthOfTextAtSize(ch, box.size);
      page.drawText(ch, { x: box.x + i * box.pitch! + (box.pitch! - w) / 2, y: box.y, size: box.size, font });
    });
    return;
  }
  const size = fitSize(font, value, box.w, box.size);
  const w = font.widthOfTextAtSize(value, size);
  const x = box.align === 'right' ? box.x + box.w - w : box.align === 'center' ? box.x + (box.w - w) / 2 : box.x;
  page.drawText(value, { x, y: box.y, size, font });
}

function drawFootnote(page: PDFPage, font: PDFFont, layout: Layout): void {
  const f = layout.footnote;
  if (!f) return;
  const size = f.size ?? 6;
  const leading = f.leading ?? size + 1.5;
  f.lines.forEach((line, i) => {
    page.drawText(line, { x: f.x ?? 20, y: (f.y ?? 8) - i * leading, size, font, color: rgb(0.3, 0.3, 0.3) });
  });
}

function proofSheet(layout: Layout): Sheet {
  return Object.fromEntries(
    Object.entries(layout.fields).map(([k, b]) => [k, b.pitch ? '1234567890123'.slice(0, Math.max(1, Math.floor(b.w / b.pitch))) : k]),
  );
}

export async function renderForms(outputs: FormOutput[], loadAsset: LoadAsset, opts: { proof?: boolean } = {}): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const font = await doc.embedFont(await loadAsset(FONT_PATH), { subset: true });
  for (const out of outputs) {
    const tpl = await PDFDocument.load(await loadAsset(out.layout.template));
    const indices = tpl.getPageIndices();
    for (const sheet of out.sheets) {
      const pages = await doc.copyPages(tpl, indices);
      pages.forEach((p) => doc.addPage(p));
      const values = opts.proof ? proofSheet(out.layout) : sheet;
      for (const [key, value] of Object.entries(values)) {
        const box = out.layout.fields[key];
        if (!box) throw new Error(`${out.layout.template}: 欄 ${key} が layout にありません`);
        const page = pages[box.page];
        if (!page) throw new Error(`${out.layout.template}: 欄 ${key} のページ ${box.page} がありません`);
        if (opts.proof) {
          page.drawRectangle({ x: box.x, y: box.y - 1.5, width: box.w, height: box.size + 3, borderColor: rgb(1, 0, 0), borderWidth: 0.4 });
        }
        drawField(page, font, box, value);
      }
      pages.forEach((p) => drawFootnote(p, font, out.layout));
    }
  }
  return doc.save();
}
