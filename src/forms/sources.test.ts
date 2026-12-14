import { describe, it, expect } from 'vitest';
import { FORM_SOURCES, sourceNote } from './sources';
import { KISO_LAYOUT } from './kiso';
import { HOKEN_LAYOUT } from './hoken';
import { FUYO_LAYOUTS } from './fuyo';
import type { Layout } from './types';

const LAYOUTS: Record<keyof typeof FORM_SOURCES, Layout> = {
  fuyo2026: FUYO_LAYOUTS[2026],
  fuyo2027: FUYO_LAYOUTS[2027],
  kiso: KISO_LAYOUT,
  hoken: HOKEN_LAYOUT,
};

describe('様式の出典', () => {
  it('記載例「『○○』(国税庁) (URL) を加工して作成」の形', () => {
    expect(sourceNote({ title: 'X', url: 'https://example/x.pdf' })).toBe('「X」(国税庁) (https://example/x.pdf) を加工して作成');
  });
  it.each(Object.keys(LAYOUTS) as (keyof typeof FORM_SOURCES)[])('%s の PDF の欄外の注記は同じ文言で、その様式の PDF の URL', (id) => {
    const src = FORM_SOURCES[id];
    expect(LAYOUTS[id].footnote?.lines[0]).toBe(sourceNote(src));
    expect(src.url.endsWith(LAYOUTS[id].template.replace('templates/', ''))).toBe(true);
  });
});
