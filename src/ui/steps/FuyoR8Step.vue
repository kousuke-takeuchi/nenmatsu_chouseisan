<script setup lang="ts">
import { computed } from 'vue';
import { store, summary } from '../store';

const value = computed({
  get: () => (store.answers.options.submitFuyoR8 === null ? '' : String(store.answers.options.submitFuyoR8)),
  set: (v: string) => (store.answers.options.submitFuyoR8 = v === 'true'),
});
</script>

<template>
  <div class="space-y-3">
    <p>令和8年分の扶養控除等申告書は、年の初めに会社に出しているはずです。今年の途中で家族の状況が変わった場合は、年末調整の前に出し直します。</p>
    <div v-if="summary.suggestFuyoR8" role="alert" class="alert alert-warning">
      <span>出し直しが必要そうです。今年の異動が書かれた親族がいるか、扶養の所得の上限が 58万円から 62万円に上がったことで新たに扶養に入る人がいます。</span>
    </div>
    <div v-else role="alert" class="alert">
      <span>入力内容からは、出し直しは不要に見えます。年の初めに出した内容から変わっていなければ「出し直さない」を選んでください。</span>
    </div>
    <div class="flex flex-col gap-2">
      <label class="label cursor-pointer gap-3 whitespace-normal text-base-content">
        <input v-model="value" type="radio" value="true" class="radio radio-primary" />
        <span>令和8年分を出し直す (令和9年分と一緒に作る)</span>
      </label>
      <label class="label cursor-pointer gap-3 whitespace-normal text-base-content">
        <input v-model="value" type="radio" value="false" class="radio radio-primary" />
        <span>出し直さない (令和9年分だけ作る)</span>
      </label>
    </div>
  </div>
</template>
