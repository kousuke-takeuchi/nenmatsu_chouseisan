<script setup lang="ts">
import { store, summary } from '../store';
import { newSocialInsurance } from '../../model/answers';
import type { SocialInsurance } from '../../domain/types';
import ListEditor from './ListEditor.vue';
import TextField from '../fields/TextField.vue';
import YenField from '../fields/YenField.vue';
import { formatYen } from '../format';

const title = (p: SocialInsurance) => p.kind || '(種類未入力)';
const subtitle = (p: SocialInsurance) => `${p.burdenName} ${formatYen(p.paid)}`;
</script>

<template>
  <div class="space-y-4">
    <p>給与から引かれている社会保険料は会社が計算するので、ここには入れません。あなたが自分で払った分 (家族の分を含む) だけを入力します。</p>
    <h2 class="font-semibold">社会保険料</h2>
    <ListEditor :items="store.answers.socialInsurances" add-label="社会保険料を追加" :create="newSocialInsurance" :title="title" :subtitle="subtitle">
      <template #form="{ item }">
        <div class="grid gap-2 lg:grid-cols-2">
          <TextField v-model="item.kind" label="社会保険の種類" placeholder="国民年金保険料、国民健康保険税 など" />
          <TextField v-model="item.payee" label="保険料の支払先" placeholder="日本年金機構、〇〇市 など" />
          <TextField v-model="item.burdenName" label="負担することになっている人の氏名" />
          <TextField v-model="item.burdenRelation" label="その人のあなたとの続柄" placeholder="本人、子 など" />
          <YenField v-model="item.paid" label="今年支払った保険料の額" hint="国民年金保険料は証明書の添付が必要です。" />
        </div>
      </template>
    </ListEditor>
    <h2 class="font-semibold">小規模企業共済等掛金 (自分で払った分)</h2>
    <div class="grid gap-2 lg:grid-cols-2">
      <YenField v-model="store.answers.smallBusiness.ideco" label="個人型確定拠出年金 (iDeCo) の掛金" hint="給与から天引きされている場合は入れません。" />
      <YenField v-model="store.answers.smallBusiness.dcCorporate" label="企業型確定拠出年金の加入者掛金" />
      <YenField v-model="store.answers.smallBusiness.smeMutual" label="小規模企業共済の掛金" />
      <YenField v-model="store.answers.smallBusiness.disabilityMutual" label="心身障害者扶養共済の掛金" />
    </div>
    <div class="alert"><span>社会保険料控除: {{ formatYen(summary.social) }} / 小規模企業共済等掛金控除: {{ formatYen(summary.smallBusiness) }}</span></div>
  </div>
</template>
