<script setup lang="ts">
defineProps<{ label: string; hint?: string }>();
const model = defineModel<boolean>({ required: true });
</script>

<template>
  <fieldset class="fieldset">
    <label class="label cursor-pointer gap-3 whitespace-normal text-base-content">
      <input v-model="model" type="checkbox" class="checkbox checkbox-primary" />
      <span>{{ label }}</span>
    </label>
    <p v-if="hint" class="label whitespace-normal">{{ hint }}</p>
  </fieldset>
</template>
