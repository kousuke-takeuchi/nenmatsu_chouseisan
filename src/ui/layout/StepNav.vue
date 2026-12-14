<script setup lang="ts">
import { computed } from 'vue';
import { store, summary, goNext, goPrev } from '../store';
import { nextStepId, prevStepId } from '../../flow/steps';

const hasPrev = computed(() => prevStepId(store.current, store.answers, summary.value) !== null);
const hasNext = computed(() => nextStepId(store.current, store.answers, summary.value) !== null);
</script>

<template>
  <div class="fixed bottom-0 inset-x-0 z-10 bg-base-100 border-t border-base-300 p-3 flex gap-3 lg:static lg:border-0 lg:p-0 lg:mt-6">
    <button class="btn flex-1 lg:flex-none" :disabled="!hasPrev" @click="goPrev">戻る</button>
    <button v-if="hasNext" class="btn btn-primary flex-1 lg:flex-none" @click="goNext">次へ</button>
  </div>
</template>
