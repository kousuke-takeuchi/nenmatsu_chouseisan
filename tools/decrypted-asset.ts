// 様式 PDF は暗号化 (編集禁止の権限) されており、pdf-lib は復号できないので、
// 座標合わせの道具では Ghostscript で書き直した複製 (tools/out/dec/) を読む。
import { mkdir, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { basename } from 'node:path';
import { execFileSync } from 'node:child_process';
import { nodeLoadAsset } from '../src/forms/testAssets';
import type { LoadAsset } from '../src/forms/types';

export const decryptedLoadAsset: LoadAsset = async (path) => {
  if (!path.endsWith('.pdf')) return nodeLoadAsset(path);
  const out = `tools/out/dec/${basename(path)}`;
  if (!existsSync(out)) {
    await mkdir('tools/out/dec', { recursive: true });
    execFileSync('gswin64c', ['-q', '-dNOPAUSE', '-dBATCH', '-sDEVICE=pdfwrite', '-dCompatibilityLevel=1.7', `-sOutputFile=${out}`, `public/${path}`]);
  }
  return new Uint8Array(await readFile(out));
};
