<script setup lang="ts">
import type { Relative } from '../../domain/types';
import { store } from '../store';
import TextField from '../fields/TextField.vue';
import DateField from '../fields/DateField.vue';
import YenField from '../fields/YenField.vue';
import SelectField from '../fields/SelectField.vue';
import CheckField from '../fields/CheckField.vue';
import { DISABILITY_OPTIONS, RELATION_OPTIONS } from '../labels';
const r = defineModel<Relative>({ required: true });
</script>

<template>
  <div class="grid gap-2 lg:grid-cols-2">
    <TextField v-model="r.name" label="氏名" />
    <TextField v-model="r.kana" label="フリガナ" />
    <SelectField v-model="r.relationKind" label="あなたとの関係" :options="RELATION_OPTIONS" placeholder="選んでください" />
    <TextField v-model="r.relationLabel" label="続柄 (申告書に書く表記)" placeholder="長男、二女、父 など" />
    <DateField v-model="r.birthDate" label="生年月日" />
    <TextField v-if="store.answers.options.includeMyNumber" v-model="r.myNumber" label="マイナンバー" inputmode="numeric" :maxlength="12" />
    <YenField v-model="r.income.salaryRevenue" label="今年の給与収入の見込み" hint="アルバイト代なども含みます。" />
    <YenField v-model="r.income.otherIncome" label="給与以外の所得の見込み" hint="年金などの所得です。無ければ 0。" />
    <SelectField v-model="r.disability" label="障害者に当たりますか" :options="DISABILITY_OPTIONS" />
    <div>
      <CheckField v-model="r.cohabiting" label="あなたと同居している" />
      <CheckField v-model="r.nonResident" label="国外に住んでいる (非居住者)" />
    </div>
    <TextField v-if="!r.cohabiting" v-model="r.address" label="住所" class="lg:col-span-2" />
    <TextField
      v-model="r.changeNote"
      label="今年の異動 (任意)"
      class="lg:col-span-2"
      placeholder="例: 令和8年5月1日 出生"
      hint="今年、出生・結婚・死亡・就職などで扶養の状況が変わった場合に書きます。"
    />
  </div>
</template>
