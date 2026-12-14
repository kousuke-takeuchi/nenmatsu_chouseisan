<script setup lang="ts">
import { ref } from 'vue';
import { store, summary } from '../store';
import { newRelative } from '../../model/answers';
import type { Relative } from '../../domain/types';
import RelativeForm from './RelativeForm.vue';
import { CLASS_LABEL } from '../labels';
import { formatYen } from '../format';

const dialog = ref<HTMLDialogElement | null>(null);
const editing = ref<Relative>(newRelative());
const editingIndex = ref<number | null>(null);

function open(i: number | null) {
  editingIndex.value = i;
  editing.value = i === null ? newRelative() : (JSON.parse(JSON.stringify(store.answers.relatives[i])) as Relative);
  dialog.value?.showModal();
}
function save() {
  if (editingIndex.value === null) store.answers.relatives.push(editing.value);
  else store.answers.relatives[editingIndex.value] = editing.value;
  dialog.value?.close();
}
function remove(i: number) {
  if (confirm(`${store.answers.relatives[i]?.name || 'この親族'} を削除しますか?`)) store.answers.relatives.splice(i, 1);
}
</script>

<template>
  <div class="space-y-3">
    <p>あなたと生計を一にする配偶者以外の親族 (子、父母など) を追加してください。16歳未満の子も追加します (住民税の欄に書くため)。</p>
    <div class="space-y-3">
      <div v-for="(r, i) in store.answers.relatives" :key="r.id" class="card card-border bg-base-100">
        <div class="card-body p-4 flex-row flex-wrap items-center gap-3">
          <div class="flex-1 min-w-0">
            <p class="font-semibold">{{ r.name || '(氏名未入力)' }} <span class="opacity-70 text-sm">{{ r.relationLabel }}</span></p>
            <p class="text-sm flex flex-wrap items-center gap-2">
              <span class="badge badge-soft badge-primary h-auto whitespace-normal text-left">{{ CLASS_LABEL[summary.relatives[i]!.cls] }}</span>
              <span class="opacity-70">所得見積額 {{ formatYen(summary.relatives[i]!.total) }}</span>
            </p>
          </div>
          <div class="flex gap-2">
            <button class="btn btn-sm" @click="open(i)">編集</button>
            <button class="btn btn-sm btn-ghost" @click="remove(i)">削除</button>
          </div>
        </div>
      </div>
    </div>
    <button class="btn btn-outline btn-primary w-full lg:w-auto" @click="open(null)">親族を追加</button>

    <dialog ref="dialog" class="modal modal-bottom sm:modal-middle">
      <div class="modal-box max-w-3xl">
        <h3 class="text-lg font-bold mb-2">{{ editingIndex === null ? '親族を追加' : '親族を編集' }}</h3>
        <RelativeForm v-model="editing" />
        <div class="modal-action">
          <button class="btn" @click="dialog?.close()">やめる</button>
          <button class="btn btn-primary" @click="save">保存</button>
        </div>
      </div>
      <form method="dialog" class="modal-backdrop"><button>閉じる</button></form>
    </dialog>
  </div>
</template>
