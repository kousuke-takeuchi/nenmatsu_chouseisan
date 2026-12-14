import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { LoadAsset } from './types';

const PUBLIC = fileURLToPath(new URL('../../public/', import.meta.url));

export const nodeLoadAsset: LoadAsset = async (path) => new Uint8Array(await readFile(PUBLIC + path));
