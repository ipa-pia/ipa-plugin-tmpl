import { createPluginServer, listenIntent } from "@ipa-schema/intent"
import type { Intent } from "@ipa-schema/intent"

/** 与 vite.config.ts 的 pluginName 一致 */
const PLUGIN_ID = "demo"

/** 插件运行时状态（demo UI 展示用） */
export const pluginState = ref({
  keyword: "",
  lastIntent: undefined as Intent | undefined,
  methodResult: ""
})

/**
 * 插件暴露给宿主的方法（JSON-RPC）。
 * 宿主通过 intentDispatcher.invoke(pluginId, method, params) 调用。
 */
export const pluginMethods = {
  ping: () => ({ pong: true, time: Date.now() }),
  reverseData: (params?: Record<string, unknown>) => {
    const text = (params?.text as string) || pluginState.value.keyword || ""
    return { reversed: [...text].reverse().join("") }
  }
}

/**
 * 初始化插件：
 * 1. createPluginServer 注册 JSON-RPC 方法
 * 2. listenIntent 接收宿主投递的 intent
 * 3. 监听宿主搜索框实时输入（event: "search"）
 */
export function initPlugin() {
  const server = createPluginServer({ methods: pluginMethods })
  server.start()

  listenIntent(PLUGIN_ID, (intent) => {
    pluginState.value.lastIntent = intent
  })

  window.addEventListener("message", (e) => {
    try {
      const msg = JSON.parse(e.data)
      if (msg?.event === "search" && typeof msg?.payload?.keyword === "string") {
        pluginState.value.keyword = msg.payload.keyword
      }
    } catch {
      // ignore non-JSON messages
    }
  })
}
