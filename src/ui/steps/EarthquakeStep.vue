<script setup lang="ts">
import { store, summary } from '../store';
import { newEarthquakePolicy } from '../../model/answers';
import type { EarthquakePolicy } from '../../domain/types';
import ListEditor from './ListEditor.vue';
import TextField from '../fields/TextField.vue';
import YenField from '../fields/YenField.vue';
import SelectField from '../fields/SelectField.vue';
import { formatYen } from '../format';

const title = (p: EarthquakePolicy) => p.company || '(会社名未入力)';
const subtitle = (p: EarthquakePolicy) => `${p.type === 'earthquake' ? '地震保険料' : '旧長期損害保険料'} ${formatYen(p.paid)}`;
</script>

<template>
  <div class="space-y-3">
    <p>損害保険会社から届いた「地震保険料控除証明書」を見ながら入力してください。</p>
    <ListEditor :items="store.answers.earthquakePolicies" add-label="地震保険を追加" :create="newEarthquakePolicy" :title="title" :subtitle="subtitle">
      <template #form="{ item }">
        <div class="grid gap-2 lg:grid-cols-2">
          <TextField v-model="item.company" label="保険会社等の名称" />
          <TextField v-model="item.kind" label="保険等の種類 (目的)" placeholder="地震、火災 など" />
          <SelectField v-model="item.type" label="地震保険料か旧長期損害保険料か" :options="[
            { value: 'earthquake', label: '地震保険料' },
            { value: 'oldLongTerm', label: '旧長期損害保険料 (平成18年以前の長期契約)' },
          ]" />
          <TextField v-model="item.period" label="保険期間" />
          <TextField v-model="item.holderName" label="保険等の契約者の氏名" />
          <TextField v-model="item.object" label="保険の対象" placeholder="家屋、家財 など" />
          <TextField v-model="item.residentName" label="家屋に住んでいる人・家財を使っている人の氏名" hint="契約者と同じなら空欄でかまいません" />
          <YenField v-model="item.paid" label="今年支払った保険料の額" />
        </div>
      </template>
    </ListEditor>
    <div class="alert"><span>地震保険料控除: {{ formatYen(summary.earthquake.amount) }}</span></div>
  </div>
</template>
