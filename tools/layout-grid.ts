// 使い方: npx tsx tools/layout-grid.ts templates/2026bun_01.pdf
// 様式に 10pt ごとの薄い線と 50pt ごとの濃い線、座標の数字を重ねた PDF / PNG を tools/out に作る
import { writeFile, mkdir } from 'node:fs/promises';
import { basename } from 'node:path';
import { execFileSync } from 'node:child_process';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { decryptedLoadAsset } from './decrypted-asset';

const path = process.argv[2];
if (!path) throw new Error('様式のパスを指定してください (例: templates/2026bun_01.pdf)');
const name = basename(path, '.pdf');
const doc = await PDFDocument.load(await decryptedLoadAsset(path), { ignoreEncryption: true });
const font = await doc.embedFont(StandardFonts.Helvetica);
const light = rgb(0.2, 0.6, 1);
const label = { size: 6, font, color: rgb(0, 0.3, 0.8) };

for (const page of doc.getPages()) {
  const { width, height } = page.getSize();
  for (let x = 0; x <= width; x += 10) {
    const major = x % 50 === 0;
    page.drawLine({ start: { x, y: 0 }, end: { x, y: height }, thickness: major ? 0.5 : 0.2, color: light });
    if (major) {
      page.drawText(String(x), { x: x + 1, y: 2, ...label });
      page.drawText(String(x), { x: x + 1, y: height - 8, ...label });
    }
  }
  for (let y = 0; y <= height; y += 10) {
    const major = y % 50 === 0;
    page.drawLine({ start: { x: 0, y }, end: { x: width, y }, thickness: major ? 0.5 : 0.2, color: light });
    if (major) {
      page.drawText(String(y), { x: 1, y: y + 1, ...label });
      page.drawText(String(y), { x: width - 14, y: y + 1, ...label });
    }
  }
}
await mkdir('tools/out', { recursive: true });
await writeFile(`tools/out/${name}-grid.pdf`, await doc.save());
execFileSync('gswin64c', ['-q', '-dNOPAUSE', '-dBATCH', '-sDEVICE=png16m', '-r150', `-sOutputFile=tools/out/${name}-grid-%d.png`, `tools/out/${name}-grid.pdf`]);
console.log(`tools/out/${name}-grid-*.png を開いて確認してください`);
