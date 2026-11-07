import { ref } from "vue"
import { createPluginClient, type PluginPeer } from "@ipa/plugin-sdk"
import type { Intent } from "@ipa-schema/intent"

/** 与 vite.config.ts 的 pluginName 一致。 */
const PLUGIN_ID = "demo"

export const pluginState = ref({
  keyword: "",
  lastIntent: undefined as Intent | undefined,
  methodResult: "",
  connection: "standalone" as "standalone" | "connecting" | "connected" | "error" | "closed",
  hostResult: "",
  error: ""
})

export const pluginMethods = {
  ping: () => ({ pong: true, time: Date.now() }),
  reverseData: (params?: Record<string, unknown>) => {
    if (params?.text !== undefined && typeof params.text !== "string")
      throw new Error("text 必须为字符串")
    const text = typeof params?.text === "string" ? params.text : pluginState.value.keyword
    return { reversed: [...text].reverse().join("") }
  }
}

let peer: PluginPeer | undefined
let stopPlugin: (() => void) | undefined

/** Both visible and headless plugins expose the same methods. A standalone
 * browser preview keeps local UI usable without pretending to have a host. */
export function initPlugin(): () => void {
  stopPlugin?.()
  if (window.parent === window) {
    pluginState.value.connection = "standalone"
    return () => {}
  }
  const connection = createPluginClient({ pluginId: PLUGIN_ID, methods: pluginMethods })
  peer = connection
  pluginState.value.connection = "connecting"
  pluginState.value.error = ""
  const stopSearch = connection.on("search", (params) => {
    if (typeof params.keyword === "string") pluginState.value.keyword = params.keyword
  })
  const stopIntent = connection.on("intent", (params) => {
    if (typeof params.action !== "string") return
    pluginState.value.lastIntent = {
      action: params.action,
      ...(typeof params.type === "string" ? { type: params.type } : {}),
      ...(typeof params.uri === "string" ? { uri: params.uri } : {}),
      ...(params.extras && typeof params.extras === "object" && !Array.isArray(params.extras)
        ? { extras: params.extras as Record<string, unknown> }
        : {})
    }
  })
  let active = true
  void connection.ready
    .then(() => {
      if (active) pluginState.value.connection = "connected"
    })
    .catch(() => {
      if (active) {
        pluginState.value.connection = "error"
        pluginState.value.error = "无法连接 IPA 宿主，请重新打开插件。"
      }
    })
  const stop = () => {
    if (!active) return
    active = false
    stopSearch()
    stopIntent()
    connection.dispose()
    window.removeEventListener("pagehide", stop)
    if (peer === connection) {
      peer = undefined
      pluginState.value.connection = "closed"
    }
    if (stopPlugin === stop) stopPlugin = undefined
  }
  stopPlugin = stop
  window.addEventListener("pagehide", stop)
  return stop
}

async function callHost(method: string, params: Record<string, unknown>) {
  const current = peer
  if (!current || pluginState.value.connection !== "connected") {
    pluginState.value.error = "请在 IPA 中打开插件并等待连接完成。"
    return
  }
  pluginState.value.error = ""
  try {
    const result = await current.call(method, params)
    if (peer === current) pluginState.value.hostResult = JSON.stringify(result)
    return result
  } catch (error) {
    if (peer === current)
      pluginState.value.error = error instanceof Error ? error.message : "宿主调用失败"
  }
}

export const setHostKeyword = (keyword: string) => callHost("search.setKeyword", { keyword })
export const detachPluginWindow = () => callHost("window.detach", {})
