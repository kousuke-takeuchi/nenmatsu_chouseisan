<script setup lang="ts">
import { store, summary } from '../store';
import TextField from '../fields/TextField.vue';
import DateField from '../fields/DateField.vue';
import YenField from '../fields/YenField.vue';
import SelectField from '../fields/SelectField.vue';
import CheckField from '../fields/CheckField.vue';
import { DISABILITY_OPTIONS } from '../labels';
import { formatYen } from '../format';
</script>

<template>
  <div class="space-y-2">
    <CheckField v-model="store.answers.spouse.exists" label="配偶者 (夫または妻) がいる" hint="婚姻届を出している配偶者に限ります。内縁の人は含みません。" />
    <template v-if="store.answers.spouse.exists">
      <div class="grid gap-2 lg:grid-cols-2">
        <TextField v-model="store.answers.spouse.name" label="配偶者の氏名" />
        <TextField v-model="store.answers.spouse.kana" label="フリガナ" />
        <DateField v-model="store.answers.spouse.birthDate" label="生年月日" />
        <TextField v-if="store.answers.options.includeMyNumber" v-model="store.answers.spouse.myNumber" label="配偶者のマイナンバー" inputmode="numeric" :maxlength="12" />
        <YenField v-model="store.answers.spouse.income.salaryRevenue" label="配偶者の今年の給与収入の見込み" />
        <YenField v-model="store.answers.spouse.income.otherIncome" label="配偶者の給与以外の所得の見込み" hint="年金・事業などの所得です。無ければ 0。" />
        <SelectField v-model="store.answers.spouse.disability" label="配偶者は障害者に当たりますか" :options="DISABILITY_OPTIONS" />
        <div>
          <CheckField v-model="store.answers.spouse.cohabiting" label="あなたと同居している" />
          <CheckField v-model="store.answers.spouse.nonResident" label="国外に住んでいる (非居住者)" />
        </div>
        <TextField v-if="!store.answers.spouse.cohabiting" v-model="store.answers.spouse.address" label="配偶者の住所" class="lg:col-span-2" />
      </div>
      <div v-if="summary.spouse" role="alert" class="alert">
        <span>
          配偶者の合計所得の見積額は {{ formatYen(summary.spouse.total) }} です。
          <template v-if="summary.spouse.kind === 'deduction'">配偶者控除 {{ formatYen(summary.spouse.amount) }} を受けられます。</template>
          <template v-else-if="summary.spouse.kind === 'special'">配偶者特別控除 {{ formatYen(summary.spouse.amount) }} を受けられます。</template>
          <template v-else>配偶者控除・配偶者特別控除は受けられません。</template>
        </span>
      </div>
    </template>
  </div>
</template>
