<script setup lang="ts">
import { computed, ref } from 'vue';
import { store, summary, currentErrors, resetAnswers } from '../store';
import { STEPS, visibleSteps } from '../../flow/steps';
import { exportAnswers, parseAnswers } from '../../model/storage';
import StepMenu from './StepMenu.vue';
import SummaryPanel from './SummaryPanel.vue';
import StepNav from './StepNav.vue';
import { STEP_COMPONENTS } from '../steps';
import { FORM_SOURCES } from '../../forms/sources';

const step = computed(() => STEPS.find((s) => s.id === store.current)!);
const steps = computed(() => visibleSteps(store.answers, summary.value));
const index = computed(() => steps.value.findIndex((s) => s.id === store.current));
const importError = ref('');
const fileInput = ref<HTMLInputElement | null>(null);
const drawer = ref<HTMLInputElement | null>(null);

function closeDrawer() {
  if (drawer.value) drawer.value.checked = false;
}

function closeDropdown() {
  (document.activeElement as HTMLElement | null)?.blur();
}

function download() {
  const blob = new Blob([exportAnswers(store.answers)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = '年末調整さん_令和8年分.json';
  a.click();
  URL.revokeObjectURL(a.href);
}

async function onImport(e: Event) {
  const f = (e.target as HTMLInputElement).files?.[0];
  if (!f) return;
  const r = parseAnswers(await f.text());
  if (r.ok) {
    store.answers = r.answers;
    store.loadError = null;
    importError.value = '';
  } else {
    importError.value = r.error;
  }
  (e.target as HTMLInputElement).value = '';
}

function onReset() {
  if (confirm('入力した内容をすべて消して、最初からやり直しますか?')) resetAnswers();
}
</script>

<template>
  <div class="drawer lg:drawer-open">
    <input id="nav-drawer" ref="drawer" type="checkbox" class="drawer-toggle" />
    <div class="drawer-content flex flex-col min-h-screen bg-base-200">
      <header class="navbar bg-base-100 shadow-sm sticky top-0 z-20">
        <label for="nav-drawer" class="btn btn-ghost lg:hidden" aria-label="メニュー">&#9776;</label>
        <span class="text-lg font-bold px-2 flex-1">年末調整さん</span>
        <div class="dropdown dropdown-end">
          <div tabindex="0" role="button" class="btn btn-ghost btn-sm">データ</div>
          <ul tabindex="0" class="menu dropdown-content bg-base-100 rounded-box z-30 w-56 p-2 shadow">
            <li><button type="button" @click="download(); closeDropdown()">JSON に書き出す</button></li>
            <li><button type="button" @click="fileInput?.click(); closeDropdown()">JSON を読み込む</button></li>
            <li><button type="button" @click="closeDropdown(); onReset()">最初からやり直す</button></li>
          </ul>
        </div>
        <input ref="fileInput" type="file" accept="application/json,.json" class="hidden" @change="onImport" />
      </header>

      <div v-if="store.loadError" role="alert" class="alert alert-error m-4">
        <span>保存されていたデータを読めませんでした ({{ store.loadError }})。</span>
        <button class="btn btn-sm" @click="resetAnswers">最初からやり直す</button>
      </div>
      <div v-if="importError" role="alert" class="alert alert-error m-4">読み込めませんでした: {{ importError }}</div>

      <div class="grid gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-6 lg:p-8 max-w-6xl w-full mx-auto">
        <main class="min-w-0">
          <ul class="steps steps-horizontal w-full mb-4 lg:hidden text-xs">
            <li v-for="(s, i) in steps" :key="s.id" class="step" :class="{ 'step-primary': i <= index }"></li>
          </ul>
          <div class="card bg-base-100 shadow-sm">
            <div class="card-body">
              <p class="text-sm opacity-70">{{ step.section }}</p>
              <h1 class="card-title text-xl">{{ step.title }}</h1>
              <div v-if="store.showErrors && currentErrors.length" role="alert" class="alert alert-error">
                <ul class="list-disc pl-5">
                  <li v-for="e in currentErrors" :key="e">{{ e }}</li>
                </ul>
              </div>
              <component :is="STEP_COMPONENTS[store.current]" />
              <StepNav />
            </div>
          </div>
          <div class="collapse collapse-arrow bg-base-100 shadow-sm mt-4 lg:hidden">
            <input type="checkbox" />
            <div class="collapse-title font-semibold">控除のまとめ (参考)</div>
            <div class="collapse-content"><SummaryPanel /></div>
          </div>
        </main>
        <aside class="hidden lg:block">
          <div class="sticky top-24"><SummaryPanel /></div>
        </aside>
      </div>

      <footer class="footer footer-center bg-base-100 text-base-content/70 p-4 pb-24 lg:pb-4 mt-auto text-xs">
        <aside class="space-y-1">
          <p>出典 (様式):</p>
          <ul class="space-y-1">
            <li v-for="src in FORM_SOURCES" :key="src.url" class="break-all">
              「{{ src.title }}」(国税庁) (<a :href="src.url" class="link" target="_blank" rel="noopener">{{ src.url }}</a>) を加工して作成
            </li>
          </ul>
          <p>本アプリは国税庁が作成したものではありません。</p>
          <p>フォント：IPAex フォント (IPA フォントライセンス v1.0)</p>
        </aside>
      </footer>
    </div>
    <div class="drawer-side z-30">
      <label for="nav-drawer" aria-label="閉じる" class="drawer-overlay"></label>
      <nav class="bg-base-100 min-h-full w-64 pt-4"><StepMenu @picked="closeDrawer" /></nav>
    </div>
  </div>
</template>
