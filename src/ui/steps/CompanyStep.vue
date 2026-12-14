<script setup lang="ts">
import { store } from '../store';
import TextField from '../fields/TextField.vue';
</script>

<template>
  <div class="grid gap-2 lg:grid-cols-2">
    <TextField v-model="store.answers.company.name" label="会社名 (給与の支払者の名称)" />
    <TextField v-model="store.answers.company.corporateNumber" label="法人番号 (任意)" inputmode="numeric" :maxlength="13" hint="分からなければ空欄で構いません。会社が記入します。" />
    <TextField v-model="store.answers.company.address" label="会社の所在地" class="lg:col-span-2" />
    <TextField v-model="store.answers.company.taxOffice" label="所轄税務署 (任意)" placeholder="例: 麹町" hint="「〇〇税務署長」の〇〇の部分です。分からなければ空欄で構いません。" />
  </div>
</template>
