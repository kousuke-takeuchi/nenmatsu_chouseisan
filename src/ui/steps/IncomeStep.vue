<script setup lang="ts">
import { store, summary } from '../store';
import YenField from '../fields/YenField.vue';
import { formatYen } from '../format';
</script>

<template>
  <div class="space-y-2">
    <YenField
      v-model="store.answers.income.salaryRevenue"
      label="今の会社からの今年の給与収入の見込み (税金などが引かれる前の額)"
      hint="1月から12月に支払われる給与と賞与の合計です。12月分と冬の賞与の見込みも含めてください。年の途中で入社し、前の会社の源泉徴収票を出す場合は、その分も足してください。"
    />
    <YenField
      v-model="store.answers.income.otherIncome"
      label="給与以外の所得の見込み (任意)"
      hint="副業の事業所得や不動産所得など、収入から経費を引いた「所得」の額です。無ければ 0 のままで構いません。"
    />
    <div class="stats stats-vertical lg:stats-horizontal shadow-sm w-full">
      <div class="stat">
        <div class="stat-title">給与所得</div>
        <div class="stat-value text-xl">{{ formatYen(summary.self.salaryIncome) }}</div>
      </div>
      <div class="stat">
        <div class="stat-title">合計所得の見積額</div>
        <div class="stat-value text-xl">{{ formatYen(summary.self.total) }}</div>
      </div>
      <div class="stat">
        <div class="stat-title">基礎控除</div>
        <div class="stat-value text-xl">{{ formatYen(summary.self.basic) }}</div>
      </div>
    </div>
  </div>
</template>
