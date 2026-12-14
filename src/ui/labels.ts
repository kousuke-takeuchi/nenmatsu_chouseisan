import type { RelativeClass } from '../domain/relatives';

export const CLASS_LABEL: Record<RelativeClass, string> = {
  nensho: '16歳未満の扶養親族 (控除なし、住民税の欄に記載)',
  ippan: '一般の控除対象扶養親族',
  tokutei: '特定扶養親族 (19〜22歳)',
  rojin: '老人扶養親族 (70歳以上)',
  dokyoRoshin: '同居老親等 (70歳以上の同居の父母・祖父母)',
  tokuteiShinzoku: '特定親族 (19〜22歳、所得 62万円超 123万円以下)',
  excluded: '控除の対象外',
};

export const RELATION_OPTIONS = [
  { value: 'child', label: '子' },
  { value: 'grandchild', label: '孫' },
  { value: 'parent', label: 'あなたの父母' },
  { value: 'grandparent', label: 'あなたの祖父母' },
  { value: 'spouseParent', label: '配偶者の父母' },
  { value: 'spouseGrandparent', label: '配偶者の祖父母' },
  { value: 'sibling', label: '兄弟姉妹' },
  { value: 'other', label: 'その他の親族' },
];

export const DISABILITY_OPTIONS = [
  { value: 'none', label: '当たらない' },
  { value: 'general', label: '障害者' },
  { value: 'special', label: '特別障害者' },
];
