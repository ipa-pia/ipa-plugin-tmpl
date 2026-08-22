<script setup lang="ts">
import { pluginMethods, pluginState } from "@/plugin"

const onReverse = () => {
  const result = pluginMethods.reverseData({ text: pluginState.value.keyword })
  pluginState.value.methodResult = result.reversed
}
</script>

<template>
  <main class="mx-auto w-4/5 py-4">
    <n-card title="IPA 插件 demo" class="mb-3">
      <p class="mb-2">这是一个外部插件模板，跑在 <code>ipa-plugin://</code> iframe 中。</p>
      <p class="text-sm text-gray-500">
        它通过 <code>@ipa-schema/intent</code> 暴露方法、接收 intent，并联动宿主搜索框。
      </p>
    </n-card>

    <n-card title="搜索联动" class="mb-3">
      <p>
        宿主搜索框实时输入：<strong>{{ pluginState.keyword || "（空）" }}</strong>
      </p>
    </n-card>

    <n-card title="方法暴露（JSON-RPC）" class="mb-3">
      <p class="mb-2">宿主可调用 <code>ping</code>、<code>reverseData</code> 等方法。</p>
      <div class="flex flex-row items-center gap-2">
        <n-button size="small" type="primary" @click="onReverse">反转当前关键词</n-button>
        <span>{{ pluginState.methodResult || "（点按钮试试）" }}</span>
      </div>
    </n-card>

    <n-card title="Intent 处理">
      <p>最近收到的 intent：</p>
      <pre class="rounded bg-gray-50 p-2 text-xs">{{
        JSON.stringify(pluginState.lastIntent ?? null, null, 2)
      }}</pre>
    </n-card>
  </main>
</template>
