// 使い方: npx tsx tools/layout-proof.ts kiso   (src/forms/layouts/kiso.json を使う)
import { writeFile, mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { renderForms } from '../src/forms/render';
import { decryptedLoadAsset } from './decrypted-asset';
import type { Layout } from '../src/forms/types';

const name = process.argv[2];
if (!name) throw new Error('layout 名を指定してください (kiso / hoken / fuyo2026 / fuyo2027)');
const layout = (await import(`../src/forms/layouts/${name}.json`, { with: { type: 'json' } })).default as Layout;
const bytes = await renderForms([{ formId: 'kiso', layout, sheets: [{}] }], decryptedLoadAsset, { proof: true });
await mkdir('tools/out', { recursive: true });
await writeFile(`tools/out/${name}-proof.pdf`, bytes);
execFileSync('gswin64c', ['-q', '-dNOPAUSE', '-dBATCH', '-sDEVICE=png16m', '-r110', `-sOutputFile=tools/out/${name}-proof-%d.png`, `tools/out/${name}-proof.pdf`]);
console.log(`tools/out/${name}-proof-*.png を開いて確認してください`);
