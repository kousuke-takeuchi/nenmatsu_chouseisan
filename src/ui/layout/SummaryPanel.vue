<script setup lang="ts">
import { computed } from 'vue';
import { summary } from '../store';
import { formatYen } from '../format';

const rows = computed(() => {
  const s = summary.value;
  const r: [string, number][] = [['基礎控除', s.self.basic]];
  if (s.spouse) r.push([s.spouse.kind === 'special' ? '配偶者特別控除' : '配偶者控除', s.spouse.amount]);
  const dep = s.relatives.reduce((t, x) => t + x.dependentDeduction, 0);
  if (dep) r.push(['扶養控除', dep]);
  const tok = s.relatives.reduce((t, x) => t + x.tokuteiShinzokuDeduction, 0);
  if (tok) r.push(['特定親族特別控除', tok]);
  const dis = s.relatives.reduce((t, x) => t + x.disabilityDeduction, 0) + (s.spouse?.disabilityDeduction ?? 0) + s.selfPersonal.disability;
  if (dis) r.push(['障害者控除', dis]);
  if (s.selfPersonal.widow) r.push(['寡婦控除', s.selfPersonal.widow]);
  if (s.selfPersonal.singleParent) r.push(['ひとり親控除', s.selfPersonal.singleParent]);
  if (s.selfPersonal.workingStudent) r.push(['勤労学生控除', s.selfPersonal.workingStudent]);
  if (s.life.total) r.push(['生命保険料控除', s.life.total]);
  if (s.earthquake.amount) r.push(['地震保険料控除', s.earthquake.amount]);
  if (s.social) r.push(['社会保険料控除 (自分で払った分)', s.social]);
  if (s.smallBusiness) r.push(['小規模企業共済等掛金控除', s.smallBusiness]);
  if (s.self.adjustment) r.push(['所得金額調整控除', s.self.adjustment]);
  return r;
});
</script>

<template>
  <div class="card bg-base-100 shadow-sm">
    <div class="card-body gap-3">
      <h2 class="card-title text-base">控除のまとめ (参考)</h2>
      <div class="stat p-0">
        <div class="stat-title">合計所得の見積額</div>
        <div class="stat-value text-2xl">{{ formatYen(summary.self.total) }}</div>
      </div>
      <table class="table table-sm">
        <tbody>
          <tr v-for="[k, v] in rows" :key="k">
            <td>{{ k }}</td>
            <td class="text-right">{{ formatYen(v) }}</td>
          </tr>
        </tbody>
      </table>
      <div v-for="w in summary.outOfScope" :key="w" role="alert" class="alert alert-error text-sm">{{ w }}</div>
      <div v-for="w in summary.warnings" :key="w" role="alert" class="alert alert-warning text-sm">{{ w }}</div>
      <div v-for="n in summary.notices" :key="n" role="status" class="alert alert-info alert-soft text-sm">{{ n }}</div>
      <p class="text-xs opacity-70">控除額は参考です。最終的な計算は会社が行います。国税庁「令和8年分 年末調整のしかた」に基づきます。</p>
    </div>
  </div>
</template>
