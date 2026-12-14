<script setup lang="ts">
defineProps<{ label: string; hint?: string; placeholder?: string; inputmode?: 'text' | 'numeric' | 'tel'; maxlength?: number }>();
const model = defineModel<string>({ required: true });
</script>

<template>
  <fieldset class="fieldset">
    <legend class="fieldset-legend">{{ label }}</legend>
    <input v-model.trim="model" class="input w-full" :placeholder="placeholder" :inputmode="inputmode" :maxlength="maxlength" />
    <p v-if="hint" class="label whitespace-normal">{{ hint }}</p>
  </fieldset>
</template>
