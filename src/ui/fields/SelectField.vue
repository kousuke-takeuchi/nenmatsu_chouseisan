<script setup lang="ts">
defineProps<{ label: string; options: { value: string; label: string }[]; hint?: string; placeholder?: string }>();
const model = defineModel<string>({ required: true });
</script>

<template>
  <fieldset class="fieldset">
    <legend class="fieldset-legend">{{ label }}</legend>
    <select v-model="model" class="select w-full">
      <option v-if="placeholder" disabled value="">{{ placeholder }}</option>
      <option v-for="o in options" :key="o.value" :value="o.value">{{ o.label }}</option>
    </select>
    <p v-if="hint" class="label whitespace-normal">{{ hint }}</p>
  </fieldset>
</template>
