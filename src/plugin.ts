import { ref } from "vue"
import { createPluginClient, type PluginPeer } from "@ipa/plugin-sdk"
import type { Intent } from "@ipa-schema/intent"
import { pluginDefinition } from "../plugin.config"
import { createPluginMethods } from "./plugin-methods"

export const pluginState = ref({
  keyword: "",
  lastIntent: undefined as Intent | undefined,
  methodResult: "",
  connection: "standalone" as "standalone" | "connecting" | "connected" | "error" | "closed",
  hostResult: "",
  error: ""
})

export const pluginMethods = createPluginMethods(() => pluginState.value.keyword)

let peer: PluginPeer | undefined
let stopPlugin: (() => void) | undefined

/** Both visible and headless plugins expose the same methods. A standalone
 * browser preview keeps local UI usable without pretending to have a host. */
export function initPlugin(win: Window = window): () => void {
  stopPlugin?.()
  pluginState.value.keyword = ""
  pluginState.value.lastIntent = undefined
  pluginState.value.hostResult = ""
  pluginState.value.error = ""
  if (win.parent === win) {
    pluginState.value.connection = "standalone"
    return () => {}
  }
  const connection = createPluginClient({
    pluginId: pluginDefinition.id,
    methods: pluginMethods,
    window: win,
    // An explicit development mode is the only opt-in to a local parent origin.
    ...(import.meta.env.DEV && import.meta.env.MODE === "mock"
      ? { hostOrigin: win.location.origin }
      : {})
  })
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
  const stop = (): void => {
    if (!active) return
    active = false
    stopSession?.()
    stopSearch()
    stopIntent()
    connection.dispose()
    win.removeEventListener("pagehide", stop)
    if (peer === connection) {
      peer = undefined
      pluginState.value.connection = "closed"
    }
    if (stopPlugin === stop) stopPlugin = undefined
  }
  // LEOK-228 adds this optional SDK lifecycle member. Structural compatibility
  // keeps the existing SDK usable without recreating its session protocol.
  const lifecycle: PluginPeer & { onSessionEnd?: (cleanup: () => void) => () => void } = connection
  const stopSession = lifecycle.onSessionEnd?.(stop)
  stopPlugin = stop
  win.addEventListener("pagehide", stop)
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
