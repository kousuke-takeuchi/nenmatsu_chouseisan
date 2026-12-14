<script setup lang="ts">
import { computed } from 'vue';
import { store, summary, goTo } from '../store';
import { visibleSteps, type Step, type StepId } from '../../flow/steps';

const emit = defineEmits<{ picked: [] }>();

function pick(id: StepId) {
  goTo(id);
  emit('picked');
}

const groups = computed(() => {
  const out: { section: string; steps: Step[] }[] = [];
  for (const s of visibleSteps(store.answers, summary.value)) {
    const g = out.find((x) => x.section === s.section);
    if (g) g.steps.push(s);
    else out.push({ section: s.section, steps: [s] });
  }
  return out;
});
</script>

<template>
  <ul class="menu w-full">
    <li v-for="g in groups" :key="g.section">
      <h2 class="menu-title">{{ g.section }}</h2>
      <ul>
        <li v-for="s in g.steps" :key="s.id">
          <button type="button" :class="{ 'menu-active': store.current === s.id }" @click="pick(s.id)">{{ s.title }}</button>
        </li>
      </ul>
    </li>
  </ul>
</template>
