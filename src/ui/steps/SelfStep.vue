<script setup lang="ts">
import { store } from '../store';
import TextField from '../fields/TextField.vue';
import DateField from '../fields/DateField.vue';
import CheckField from '../fields/CheckField.vue';
</script>

<template>
  <div class="grid gap-2 lg:grid-cols-2">
    <TextField v-model="store.answers.self.name" label="氏名" placeholder="山田 花子" />
    <TextField v-model="store.answers.self.kana" label="フリガナ" placeholder="ヤマダ ハナコ" />
    <DateField v-model="store.answers.self.birthDate" label="生年月日" />
    <TextField v-model="store.answers.self.postalCode" label="郵便番号" inputmode="numeric" placeholder="100-0001" />
    <TextField v-model="store.answers.self.address" label="住所 (令和8年12月31日の時点)" class="lg:col-span-2" />
    <TextField v-model="store.answers.self.householderName" label="世帯主の氏名" />
    <TextField v-model="store.answers.self.householderRelation" label="世帯主とあなたの続柄" placeholder="本人、夫、父 など" />
    <div class="lg:col-span-2">
      <CheckField
        v-model="store.answers.options.includeMyNumber"
        label="申告書にマイナンバーを書く"
        hint="会社が既にマイナンバーを管理していれば書かなくて構いません。会社の指示に従ってください。"
      />
    </div>
    <TextField v-if="store.answers.options.includeMyNumber" v-model="store.answers.self.myNumber" label="あなたのマイナンバー (12桁)" inputmode="numeric" :maxlength="12" />
  </div>
</template>
