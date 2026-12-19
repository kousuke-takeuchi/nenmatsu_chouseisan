// 使い方: npm run golden            (tools/out/golden に出す)
//         npm run golden -- <出力先>
// 答えの組 (cases.ts) を流し、Form Studio との比較に使う正解 (項目ごとの値、欄ごとの文字、PDF、画像) を出す。
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFDocument } from 'pdf-lib';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { R8 } from '../../src/domain/rules/r8';
import { FUYO_LAYOUTS } from '../../src/forms/fuyo';
import { HOKEN_LAYOUT } from '../../src/forms/hoken';
import { KISO_LAYOUT } from '../../src/forms/kiso';
import { renderForms } from '../../src/forms/render';
import { FORM_SOURCES } from '../../src/forms/sources';
import { nodeLoadAsset } from '../../src/forms/testAssets';
import type { FormId, Layout } from '../../src/forms/types';
import { FORM_IDS, buildOutputsFor, buildResult } from './build';
import { CASES, IMAGE_PAIRS } from './cases';

/** 画像にするときの細かさ。Form Studio 側のテストも同じ値で描く */
const DPI = 100;
const PDFJS = fileURLToPath(new URL('../../node_modules/pdfjs-dist/', import.meta.url));
const ROOT = fileURLToPath(new URL('../../', import.meta.url));

const LAYOUTS: Record<FormId, Layout> = { fuyo2026: FUYO_LAYOUTS[2026], fuyo2027: FUYO_LAYOUTS[2027], kiso: KISO_LAYOUT, hoken: HOKEN_LAYOUT };

const sha256 = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex');

const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

function git(...args: string[]): string {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();
}

/** Node で pdfjs が使う画布 (pdfjs-dist が連れてくる @napi-rs/canvas)。pdfjs の型は object としか言わないので、使うところだけ書く */
interface NodeCanvasFactory {
  create(width: number, height: number): { canvas: { toBuffer(mime: 'image/png'): Uint8Array }; context: unknown };
}

/** PDF の 1 ページ (0 から) を PNG にする */
async function pagePng(pdf: Uint8Array, pageIndex: number): Promise<Uint8Array> {
  const task = getDocument({
    data: pdf.slice(), cMapUrl: `${PDFJS}cmaps/`, cMapPacked: true, standardFontDataUrl: `${PDFJS}standard_fonts/`, verbosity: 0,
  });
  const doc = await task.promise;
  const page = await doc.getPage(pageIndex + 1);
  const viewport = page.getViewport({ scale: DPI / 72 });
  const { canvas, context } = (doc.canvasFactory as NodeCanvasFactory).create(Math.ceil(viewport.width), Math.ceil(viewport.height));
  await page.render({ canvas: canvas as unknown as HTMLCanvasElement, canvasContext: context as unknown as CanvasRenderingContext2D, viewport }).promise;
  const png = new Uint8Array(canvas.toBuffer('image/png'));
  await task.destroy();
  return png;
}

const outDir = process.argv[2] ?? join(ROOT, 'tools/out/golden');
await rm(outDir, { recursive: true, force: true });
for (const d of ['cases', 'layouts', 'pdf', 'png']) await mkdir(join(outDir, d), { recursive: true });

const forms: Record<string, unknown> = {};
for (const id of FORM_IDS) {
  const layout = LAYOUTS[id];
  const template = await nodeLoadAsset(layout.template);
  const tpl = await PDFDocument.load(template);
  forms[id] = {
    title: FORM_SOURCES[id].title,
    sourceUrl: FORM_SOURCES[id].url,
    template: layout.template,
    templateSha256: sha256(template),
    pages: tpl.getPages().map((p) => ({ widthPt: p.getWidth(), heightPt: p.getHeight() })),
    layout: `layouts/${id}.json`,
    /** 何も書いていない様式 (注記だけ) の 1 ページ目。欄ごとの位置を比べるときの下地 */
    blankPng: `png/blank-${id}.png`,
  };
  await writeFile(join(outDir, 'layouts', `${id}.json`), json(layout));
  const blank = await renderForms([{ formId: id, layout, sheets: [{}] }], nodeLoadAsset);
  await writeFile(join(outDir, 'png', `blank-${id}.png`), await pagePng(blank, 0));
}

for (const c of CASES) {
  await writeFile(join(outDir, 'cases', `${c.name}.json`), json(buildResult(c)));
  const { outputs } = buildOutputsFor(c);
  for (const o of outputs) {
    const pdf = await renderForms([o], nodeLoadAsset);
    await writeFile(join(outDir, 'pdf', `${c.name}-${o.formId}.pdf`), pdf);
    for (const p of IMAGE_PAIRS.filter((x) => x.case === c.name && x.form === o.formId)) {
      // 様式 1 部は全ページ (表と裏) なので、n 枚目の表は n * ページ数
      const pagesPerSheet = (forms[o.formId] as { pages: unknown[] }).pages.length;
      await writeFile(join(outDir, 'png', `${c.name}-${o.formId}-${p.sheet}.png`), await pagePng(pdf, p.sheet * pagesPerSheet));
    }
  }
}

await writeFile(
  join(outDir, 'manifest.json'),
  json({
    source: 'kousuke-takeuchi/nenmatsu_chouseisan',
    commit: git('rev-parse', 'HEAD'),
    /** 作業ツリーに未コミットの変更があるか。正解として置くのは false のものだけ */
    dirty: git('status', '--porcelain') !== '',
    taxYear: R8.taxYear,
    dpi: DPI,
    font: 'IPAexゴシック',
    forms,
    cases: CASES.map((c) => ({ name: c.name, title: c.title, file: `cases/${c.name}.json` })),
    images: IMAGE_PAIRS.map((p) => ({ ...p, file: `png/${p.case}-${p.form}-${p.sheet}.png` })),
  }),
);
console.log(`${outDir} に ${CASES.length} 組を出しました`);
