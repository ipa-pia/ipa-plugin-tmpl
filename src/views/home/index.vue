<script setup lang="ts">
import { ref } from "vue"
import { detachPluginWindow, pluginMethods, pluginState, setHostKeyword } from "@/plugin"
import { pluginDefinition } from "../../../plugin.config"

const hostKeyword = ref("来自插件的搜索")

const onReverse = () => {
  const result = pluginMethods[pluginDefinition.methodNames.reverseData]({
    text: pluginState.value.keyword
  })
  pluginState.value.methodResult = result.reversed
}
</script>

<template>
  <main class="mx-auto w-4/5 py-4">
    <n-card :title="`IPA 插件 ${pluginDefinition.meta.name}`" class="mb-3">
      <p class="mb-2">这是一个外部插件模板，跑在 <code>ipa-plugin://</code> iframe 中。</p>
      <p class="text-sm text-gray-500">通过共享 SDK 暴露方法、接收 Intent，并调用宿主能力。</p>
    </n-card>

    <n-card title="调用 IPA 宿主" class="mb-3">
      <p role="status" class="mb-3">
        {{
          pluginState.connection === "connected"
            ? "已连接 IPA"
            : pluginState.connection === "standalone"
              ? "独立预览：请在 IPA 中验证宿主调用"
              : pluginState.connection === "connecting"
                ? "正在连接 IPA…"
                : "连接已关闭或失败"
        }}
      </p>
      <div class="flex flex-col gap-3">
        <n-input v-model:value="hostKeyword" placeholder="要写入宿主搜索框的内容" />
        <div class="flex flex-wrap gap-2">
          <n-button
            :disabled="pluginState.connection !== 'connected'"
            @click="setHostKeyword(hostKeyword)"
          >
            更新宿主搜索框
          </n-button>
          <n-button
            :disabled="pluginState.connection !== 'connected'"
            @click="detachPluginWindow()"
          >
            分离插件窗口
          </n-button>
        </div>
        <p v-if="pluginState.error" role="alert">{{ pluginState.error }}</p>
        <output v-if="pluginState.hostResult" class="break-words">{{
          pluginState.hostResult
        }}</output>
      </div>
    </n-card>

    <n-card title="搜索联动" class="mb-3">
      <p>
        宿主搜索框实时输入：<strong>{{ pluginState.keyword || "（空）" }}</strong>
      </p>
    </n-card>

    <n-card title="方法暴露（JSON-RPC）" class="mb-3">
      <p class="mb-2">
        宿主可调用
        <code>{{ Object.values(pluginDefinition.methodNames).join("、") }}</code> 等方法。
      </p>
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
