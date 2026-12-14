import type { Component } from 'vue';
import type { StepId } from '../../flow/steps';
import IntroStep from './IntroStep.vue';
import CompanyStep from './CompanyStep.vue';
import SelfStep from './SelfStep.vue';
import IncomeStep from './IncomeStep.vue';
import SelfStatusStep from './SelfStatusStep.vue';
import PlaceholderStep from './PlaceholderStep.vue';

export const STEP_COMPONENTS: Record<StepId, Component> = {
  intro: IntroStep,
  company: CompanyStep,
  self: SelfStep,
  income: IncomeStep,
  selfStatus: SelfStatusStep,
  spouse: PlaceholderStep,
  relatives: PlaceholderStep,
  fuyoR8: PlaceholderStep,
  life: PlaceholderStep,
  earthquake: PlaceholderStep,
  social: PlaceholderStep,
  review: PlaceholderStep,
};
