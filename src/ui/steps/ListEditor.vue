<script setup lang="ts" generic="T extends { id: string }">
import { ref } from 'vue';

const props = defineProps<{
  items: T[];
  addLabel: string;
  create: () => T;
  title: (item: T) => string;
  subtitle: (item: T) => string;
}>();

const dialog = ref<HTMLDialogElement | null>(null);
const editing = ref<T | null>(null);
const editingIndex = ref<number | null>(null);

function open(i: number | null) {
  editingIndex.value = i;
  editing.value = i === null ? props.create() : (JSON.parse(JSON.stringify(props.items[i])) as T);
  dialog.value?.showModal();
}
function save() {
  if (!editing.value) return;
  if (editingIndex.value === null) props.items.push(editing.value);
  else props.items[editingIndex.value] = editing.value;
  dialog.value?.close();
}
function remove(i: number) {
  if (confirm('削除しますか?')) props.items.splice(i, 1);
}
</script>

<template>
  <div class="space-y-3">
    <div v-for="(it, i) in items" :key="it.id" class="card card-border bg-base-100">
      <div class="card-body p-4 flex-row flex-wrap items-center gap-3">
        <div class="flex-1 min-w-0">
          <p class="font-semibold">{{ title(it) }}</p>
          <p class="text-sm opacity-70">{{ subtitle(it) }}</p>
        </div>
        <div class="flex gap-2">
          <button class="btn btn-sm" @click="open(i)">編集</button>
          <button class="btn btn-sm btn-ghost" @click="remove(i)">削除</button>
        </div>
      </div>
    </div>
    <button class="btn btn-outline btn-primary w-full lg:w-auto" @click="open(null)">{{ addLabel }}</button>
    <dialog ref="dialog" class="modal modal-bottom sm:modal-middle">
      <div class="modal-box max-w-3xl">
        <slot v-if="editing" name="form" :item="editing" />
        <div class="modal-action">
          <button class="btn" @click="dialog?.close()">やめる</button>
          <button class="btn btn-primary" @click="save">保存</button>
        </div>
      </div>
      <form method="dialog" class="modal-backdrop"><button>閉じる</button></form>
    </dialog>
  </div>
</template>
