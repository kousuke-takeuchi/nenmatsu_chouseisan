<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { store, summary, goTo } from '../store';
import { visibleSteps } from '../../flow/steps';
import { attachments, browserLoadAsset, buildOutputs, formEntries, handwritingNotes } from '../../forms/registry';
import { renderForms } from '../../forms/render';
import type { FormId } from '../../forms/types';

const entries = computed(() => formEntries(store.answers, summary.value));
const selected = ref<FormId[]>([]);
watch(entries, (e) => (selected.value = e.filter((x) => x.needed && x.available).map((x) => x.id)), { immediate: true });

const stepErrors = computed(() =>
  visibleSteps(store.answers, summary.value)
    .map((s) => ({ step: s, errors: s.validate(store.answers) }))
    .filter((x) => x.errors.length > 0),
);
const DRAFT_NOTE = '未入力の項目があります。下書きとして作成します';
const certificates = computed(() => attachments(store.answers, summary.value));
const notes = computed(() => handwritingNotes(store.answers, summary.value));
const busy = ref(false);
const error = ref('');
const previewUrl = ref('');

const pdfBlob = (bytes: Uint8Array) => new Blob([bytes.slice()], { type: 'application/pdf' });

function save(bytes: Uint8Array, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(pdfBlob(bytes));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

async function run(fn: () => Promise<void>) {
  busy.value = true;
  error.value = '';
  try {
    await fn();
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  } finally {
    busy.value = false;
  }
}

const downloadAll = () =>
  run(async () => save(await renderForms(buildOutputs(selected.value, store.answers, summary.value), browserLoadAsset), '年末調整_令和8年分.pdf'));

const downloadOne = (id: FormId) =>
  run(async () => {
    const e = entries.value.find((x) => x.id === id)!;
    save(await renderForms(buildOutputs([id], store.answers, summary.value), browserLoadAsset), e.fileName);
  });

const preview = () =>
  run(async () => {
    if (previewUrl.value) URL.revokeObjectURL(previewUrl.value);
    const bytes = await renderForms(buildOutputs(selected.value, store.answers, summary.value), browserLoadAsset);
    previewUrl.value = URL.createObjectURL(pdfBlob(bytes));
  });

onBeforeUnmount(() => previewUrl.value && URL.revokeObjectURL(previewUrl.value));
</script>

<template>
  <div class="space-y-4">
    <div v-for="x in stepErrors" :key="x.step.id" role="alert" class="alert alert-error">
      <span>「{{ x.step.title }}」に未入力または誤りがあります: {{ x.errors.join(' / ') }}</span>
      <button class="btn btn-sm" @click="goTo(x.step.id)">直す</button>
    </div>

    <h2 class="font-semibold">作る書類</h2>
    <div v-for="e in entries" :key="e.id" class="card card-border bg-base-100">
      <div class="card-body p-4 gap-2">
        <label class="label cursor-pointer gap-3 text-base-content items-start whitespace-normal">
          <input v-model="selected" type="checkbox" class="checkbox checkbox-primary mt-1" :value="e.id" :disabled="!e.available" />
          <span>
            <span class="font-semibold">{{ e.title }}</span>
            <span v-if="e.needed && e.available" class="badge badge-soft badge-primary ml-2">必要</span>
            <span class="block text-sm opacity-70">{{ e.note }}</span>
          </span>
        </label>
        <div v-if="e.available" class="card-actions justify-end items-center">
          <span v-if="stepErrors.length > 0" class="badge badge-warning h-auto whitespace-normal text-left">{{ DRAFT_NOTE }}</span>
          <button class="btn btn-sm" :disabled="busy" @click="downloadOne(e.id)">この書類だけダウンロード</button>
        </div>
      </div>
    </div>

    <div class="flex flex-col gap-2 lg:flex-row lg:flex-wrap">
      <button class="btn btn-primary" :disabled="busy || selected.length === 0 || stepErrors.length > 0" @click="downloadAll">
        <span v-if="busy" class="loading loading-spinner"></span>
        選んだ書類をまとめてダウンロード
      </button>
      <button class="btn hidden lg:inline-flex" :disabled="busy || selected.length === 0" @click="preview">プレビュー</button>
      <span v-if="stepErrors.length > 0" class="badge badge-warning h-auto whitespace-normal text-left hidden lg:inline-flex self-center">{{ DRAFT_NOTE }}</span>
    </div>
    <div v-if="error" role="alert" class="alert alert-error"><span>PDF を作れませんでした: {{ error }}</span></div>

    <iframe v-if="previewUrl" :src="previewUrl" class="hidden lg:block w-full h-[80vh] border border-base-300" title="プレビュー"></iframe>

    <h2 class="font-semibold">一緒に出す証明書</h2>
    <ul v-if="certificates.length" class="list-disc pl-5">
      <li v-for="x in certificates" :key="x">{{ x }}</li>
    </ul>
    <p v-else class="opacity-70">ありません。</p>

    <template v-if="notes.length">
      <h2 class="font-semibold">印刷後に手書きするもの</h2>
      <div v-for="n in notes" :key="n" role="status" class="alert alert-info alert-soft">
        <span>{{ n }}</span>
      </div>
    </template>

    <div role="alert" class="alert">
      <span>印刷して、会社の指示に従って提出してください。医療費控除・ふるさと納税などは確定申告が必要です。</span>
    </div>
  </div>
</template>
