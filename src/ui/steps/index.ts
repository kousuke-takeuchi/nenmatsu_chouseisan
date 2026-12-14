import type { Component } from 'vue';
import type { StepId } from '../../flow/steps';
import IntroStep from './IntroStep.vue';
import CompanyStep from './CompanyStep.vue';
import SelfStep from './SelfStep.vue';
import IncomeStep from './IncomeStep.vue';
import SelfStatusStep from './SelfStatusStep.vue';
import SpouseStep from './SpouseStep.vue';
import RelativesStep from './RelativesStep.vue';
import FuyoR8Step from './FuyoR8Step.vue';
import LifeStep from './LifeStep.vue';
import EarthquakeStep from './EarthquakeStep.vue';
import SocialStep from './SocialStep.vue';
import PlaceholderStep from './PlaceholderStep.vue';

export const STEP_COMPONENTS: Record<StepId, Component> = {
  intro: IntroStep,
  company: CompanyStep,
  self: SelfStep,
  income: IncomeStep,
  selfStatus: SelfStatusStep,
  spouse: SpouseStep,
  relatives: RelativesStep,
  fuyoR8: FuyoR8Step,
  life: LifeStep,
  earthquake: EarthquakeStep,
  social: SocialStep,
  review: PlaceholderStep,
};
