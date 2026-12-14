<script setup lang="ts">
import { computed } from 'vue';
defineProps<{ label: string; hint?: string }>();
const model = defineModel<number>({ required: true });
const text = computed({
  get: () => (model.value ? model.value.toLocaleString('ja-JP') : ''),
  set: (v: string) => {
    const half = v.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
    const digits = half.replace(/[^\d]/g, '');
    model.value = digits ? Number(digits) : 0;
  },
});
</script>

<template>
  <fieldset class="fieldset">
    <legend class="fieldset-legend">{{ label }}</legend>
    <label class="input w-full">
      <input v-model="text" inputmode="numeric" class="grow text-right" placeholder="0" />
      <span class="label">円</span>
    </label>
    <p v-if="hint" class="label whitespace-normal">{{ hint }}</p>
  </fieldset>
</template>
