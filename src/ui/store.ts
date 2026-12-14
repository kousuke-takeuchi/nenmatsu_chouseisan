import { computed, reactive, watch } from 'vue';
import { emptyAnswers } from '../model/answers';
import { loadAnswers, saveAnswers } from '../model/storage';
import { summarize } from '../domain/deductions';
import { nextStepId, prevStepId, STEPS, type StepId } from '../flow/steps';
import type { Answers } from '../domain/types';

const loaded = loadAnswers(localStorage);

export const store = reactive({
  answers: (loaded.ok ? loaded.answers : emptyAnswers()) as Answers,
  loadError: loaded.ok ? null : loaded.error,
  current: 'intro' as StepId,
  /** 「次へ」を押してエラーがあったときだけエラーを表示する */
  showErrors: false,
});

export const summary = computed(() => summarize(store.answers));

export const currentErrors = computed(() => STEPS.find((s) => s.id === store.current)!.validate(store.answers));

watch(
  () => store.answers,
  (a) => {
    if (!store.loadError) saveAnswers(localStorage, a);
  },
  { deep: true },
);

export function resetAnswers(): void {
  store.answers = emptyAnswers();
  store.loadError = null;
  store.current = 'intro';
  store.showErrors = false;
}

export function goTo(id: StepId): void {
  store.current = id;
  store.showErrors = false;
  window.scrollTo({ top: 0 });
}

export function goNext(): void {
  if (currentErrors.value.length > 0) {
    store.showErrors = true;
    return;
  }
  const n = nextStepId(store.current, store.answers, summary.value);
  if (n) goTo(n);
}

export function goPrev(): void {
  const p = prevStepId(store.current, store.answers, summary.value);
  if (p) goTo(p);
}
