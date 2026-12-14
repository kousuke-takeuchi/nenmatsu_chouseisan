// 使い方: node tools/dump-text.mjs public/templates/2026bun_06.pdf [含む文字]
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

const PDFJS = fileURLToPath(new URL('../node_modules/pdfjs-dist/', import.meta.url));

const [file, filter] = process.argv.slice(2);
const doc = await getDocument({
  data: new Uint8Array(await readFile(file)),
  cMapUrl: PDFJS + 'cmaps/',
  cMapPacked: true,
  standardFontDataUrl: PDFJS + 'standard_fonts/',
}).promise;
for (let p = 1; p <= doc.numPages; p++) {
  const page = await doc.getPage(p);
  const vp = page.getViewport({ scale: 1 });
  console.log(`# page ${p - 1} size ${vp.width.toFixed(1)}x${vp.height.toFixed(1)} rotate ${page.rotate}`);
  const tc = await page.getTextContent();
  for (const it of tc.items) {
    if (!('str' in it) || !it.str.trim()) continue;
    if (filter && !it.str.includes(filter)) continue;
    const [, , , , x, y] = it.transform;
    console.log(`${p - 1}\t${x.toFixed(1)}\t${y.toFixed(1)}\t${it.width.toFixed(1)}\t${it.str}`);
  }
}
