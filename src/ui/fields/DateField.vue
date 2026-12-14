<script setup lang="ts">
defineProps<{ label: string; hint?: string }>();
const model = defineModel<string>({ required: true });
</script>

<template>
  <fieldset class="fieldset">
    <legend class="fieldset-legend">{{ label }}</legend>
    <input v-model="model" type="date" class="input w-full" />
    <p v-if="hint" class="label whitespace-normal">{{ hint }}</p>
  </fieldset>
</template>
