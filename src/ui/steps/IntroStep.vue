<script setup lang="ts">
import { store } from '../store';
import CheckField from '../fields/CheckField.vue';
</script>

<template>
  <div class="space-y-4">
    <p>質問に答えると、会社に出す令和8年分の年末調整の申告書が国税庁の様式に記入された PDF で完成します。</p>
    <ul class="list-disc pl-5 space-y-1">
      <li>給与所得者の扶養控除等(異動)申告書 (令和8年分・令和9年分)</li>
      <li>基礎控除申告書 兼 配偶者控除等申告書 兼 特定親族特別控除申告書 兼 所得金額調整控除申告書</li>
      <li>保険料控除申告書</li>
    </ul>
    <div role="alert" class="alert alert-info">
      <span>入力した内容はこのブラウザの中だけに保存され、外部には送られません。</span>
    </div>
    <div role="alert" class="alert">
      <span>医療費控除、ふるさと納税などの寄附金控除、住宅ローン控除の1年目は年末調整では受けられません。確定申告をしてください。住宅ローン控除の2年目以降は、税務署から届いた申告書を会社に出してください。</span>
    </div>
    <CheckField
      v-model="store.answers.options.isMainEmployer"
      label="この会社に扶養控除等申告書を出している (または今回出す)"
      hint="2か所以上から給与をもらっていて、他の会社に扶養控除等申告書を出している場合は外してください。"
    />
  </div>
</template>
