<script setup lang="ts">
import { store } from '../store';
import SelectField from '../fields/SelectField.vue';
import CheckField from '../fields/CheckField.vue';
</script>

<template>
  <div class="space-y-2">
    <SelectField
      v-model="store.answers.self.disability"
      label="あなたは障害者に当たりますか"
      :options="[
        { value: 'none', label: '当たらない' },
        { value: 'general', label: '障害者 (身体障害者手帳 3〜6級など)' },
        { value: 'special', label: '特別障害者 (身体障害者手帳 1・2級など)' },
      ]"
    />
    <SelectField
      v-model="store.answers.self.widowStatus"
      label="寡婦またはひとり親に当たりますか"
      hint="ひとり親: 婚姻していない (または配偶者の生死が不明) で、所得 62万円以下の生計を一にする子がいる人。寡婦: 夫と離婚・死別した後に婚姻しておらず、ひとり親に当たらない女性 (離婚の場合は扶養親族がいること)。どちらも合計所得 500万円以下で、事実上の婚姻関係にある人がいないことが条件です。"
      :options="[
        { value: 'none', label: '当たらない' },
        { value: 'widow', label: '寡婦' },
        { value: 'singleParent', label: 'ひとり親' },
      ]"
    />
    <CheckField
      v-model="store.answers.self.workingStudent"
      label="勤労学生に当たる"
      hint="学校に通う学生で、合計所得 89万円以下 (給与だけなら年収 163万円以下)、給与以外の所得が 10万円以下の人です。"
    />
  </div>
</template>
