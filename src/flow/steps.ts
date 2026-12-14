import type { Answers, PersonBase } from '../domain/types';
import type { Summary } from '../domain/deductions';
import { birthDateError, isValidMyNumber } from './validation';

export type StepId =
  | 'intro' | 'company' | 'self' | 'income' | 'selfStatus' | 'spouse' | 'relatives'
  | 'fuyoR8' | 'life' | 'earthquake' | 'social' | 'review';

export interface Step {
  id: StepId;
  section: string;
  title: string;
  visible(a: Answers, s: Summary): boolean;
  validate(a: Answers): string[];
}

const always = () => true;
const none = () => [];

function person(a: Answers, p: PersonBase, who: string, needMyNumber: boolean): string[] {
  const e: string[] = [];
  if (!p.name.trim()) e.push(`${who}の氏名を入力してください`);
  const birth = birthDateError(p.birthDate, who);
  if (birth) e.push(birth);
  if (needMyNumber && a.options.includeMyNumber && p.myNumber && !isValidMyNumber(p.myNumber)) {
    e.push(`${who}のマイナンバーが正しくありません`);
  }
  return e;
}

export const STEPS: Step[] = [
  { id: 'intro', section: 'はじめに', title: 'はじめに', visible: always, validate: none },
  {
    id: 'company', section: '基本情報', title: '会社', visible: always,
    validate: (a) => (a.company.name.trim() ? [] : ['会社名を入力してください']),
  },
  {
    id: 'self', section: '基本情報', title: 'あなた', visible: always,
    validate: (a) => {
      const e: string[] = [];
      if (!a.self.name.trim()) e.push('氏名を入力してください');
      if (!a.self.kana.trim()) e.push('フリガナを入力してください');
      const birth = birthDateError(a.self.birthDate, 'あなた');
      if (birth) e.push(birth);
      if (!a.self.address.trim()) e.push('住所を入力してください');
      if (a.options.includeMyNumber && !isValidMyNumber(a.self.myNumber)) e.push('あなたのマイナンバーが正しくありません');
      return e;
    },
  },
  {
    id: 'income', section: '基本情報', title: '今年の収入', visible: always,
    validate: (a) => (a.income.salaryRevenue > 0 ? [] : ['今の会社の給与収入の見込みを入力してください']),
  },
  { id: 'selfStatus', section: '基本情報', title: 'あなたの状況', visible: always, validate: none },
  {
    id: 'spouse', section: '家族', title: '配偶者', visible: always,
    validate: (a) => (a.spouse.exists ? person(a, a.spouse, '配偶者', true) : []),
  },
  {
    id: 'relatives', section: '家族', title: '扶養する親族', visible: always,
    validate: (a) =>
      a.relatives.flatMap((r, i) => {
        const who = r.name || `${i + 1}人目の親族`;
        const e = person(a, r, who, true);
        if (!r.relationKind) e.push(`${who}の「あなたとの関係」を選んでください`);
        return e;
      }),
  },
  {
    id: 'fuyoR8', section: '家族', title: '令和8年分の扶養控除等申告書',
    visible: (a) => a.relatives.length > 0 || a.spouse.exists,
    validate: (a) => (a.options.submitFuyoR8 === null ? ['出し直すかどうかを選んでください'] : []),
  },
  { id: 'life', section: '保険など', title: '生命保険', visible: always, validate: none },
  { id: 'earthquake', section: '保険など', title: '地震保険', visible: always, validate: none },
  { id: 'social', section: '保険など', title: '自分で払った社会保険料など', visible: always, validate: none },
  { id: 'review', section: '確認', title: '確認とダウンロード', visible: always, validate: none },
];

export function visibleSteps(a: Answers, s: Summary): Step[] {
  return STEPS.filter((x) => x.visible(a, s));
}

export function nextStepId(id: StepId, a: Answers, s: Summary): StepId | null {
  const v = visibleSteps(a, s);
  const i = v.findIndex((x) => x.id === id);
  return v[i + 1]?.id ?? null;
}

export function prevStepId(id: StepId, a: Answers, s: Summary): StepId | null {
  const v = visibleSteps(a, s);
  const i = v.findIndex((x) => x.id === id);
  return i > 0 ? v[i - 1]!.id : null;
}
