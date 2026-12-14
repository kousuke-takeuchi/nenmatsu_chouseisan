<script setup lang="ts">
import { store, summary } from '../store';
import { newLifePolicy } from '../../model/answers';
import type { LifePolicy } from '../../domain/types';
import ListEditor from './ListEditor.vue';
import TextField from '../fields/TextField.vue';
import YenField from '../fields/YenField.vue';
import SelectField from '../fields/SelectField.vue';
import DateField from '../fields/DateField.vue';
import { formatYen } from '../format';

const CATEGORY = { general: '一般の生命保険', care: '介護医療保険', pension: '個人年金保険' } as const;
const title = (p: LifePolicy) => `${p.company || '(会社名未入力)'} ${CATEGORY[p.category]}`;
const subtitle = (p: LifePolicy) => `${p.category === 'care' ? '' : p.era === 'new' ? '新契約 ' : '旧契約 '}${formatYen(p.paid)}`;
</script>

<template>
  <div class="space-y-3">
    <p>保険会社から届いた「生命保険料控除証明書」を見ながら入力してください。証明書の「新・旧」の区分と、「一般・介護医療・個人年金」の区分をそのまま選びます。</p>
    <ListEditor :items="store.answers.lifePolicies" add-label="生命保険を追加" :create="newLifePolicy" :title="title" :subtitle="subtitle">
      <template #form="{ item }">
        <div class="grid gap-2 lg:grid-cols-2">
          <TextField v-model="item.company" label="保険会社等の名称" />
          <TextField v-model="item.kind" label="保険等の種類" placeholder="終身、定期、医療 など" />
          <SelectField v-model="item.category" label="区分" :options="[
            { value: 'general', label: '一般の生命保険' },
            { value: 'care', label: '介護医療保険' },
            { value: 'pension', label: '個人年金保険' },
          ]" />
          <SelectField v-if="item.category !== 'care'" v-model="item.era" label="新・旧の区分" hint="平成24年1月1日以後の契約は新、それより前は旧です。" :options="[
            { value: 'new', label: '新' },
            { value: 'old', label: '旧' },
          ]" />
          <TextField v-model="item.period" label="保険期間 (年金は支払期間)" placeholder="終身、20年 など" />
          <TextField v-model="item.holderName" label="保険等の契約者の氏名" />
          <TextField v-model="item.beneficiaryName" label="保険金等の受取人の氏名" />
          <TextField v-model="item.beneficiaryRelation" label="受取人のあなたとの続柄" placeholder="本人、妻 など" />
          <DateField v-if="item.category === 'pension'" v-model="item.pensionStartDate" label="年金の支払開始日" />
          <YenField v-model="item.paid" label="今年支払った保険料の額" hint="証明書の「申告額」(12月まで払った場合の見込み額) を入力します。" />
        </div>
      </template>
    </ListEditor>
    <div class="alert">
      <span>生命保険料控除: {{ formatYen(summary.life.total) }}<template v-if="summary.hasUnder23Dependent"> (23歳未満の扶養親族がいるため、一般の生命保険は上限 6万円)</template></span>
    </div>
  </div>
</template>
