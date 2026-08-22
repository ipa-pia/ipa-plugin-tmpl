import type { Intent, IntentFilter } from "@ipa-schema/intent"

export type { Intent, IntentFilter }

export type PluginAction = {
  id: string
  icon: string
  name: string
  /** 宿主点击 action 时调用的 JSON-RPC 方法名（由插件 createPluginServer 注册） */
  method?: string
}

export type PluginItem = {
  id: string
  name: string
  author: string
  version?: string
  description: string
  icon: string
  tags: string[]
  custom_search_box?: {
    placeholder?: string
    scopes?: unknown[]
  }
  intent_filters?: IntentFilter[]
  actions?: PluginAction[]
}

export type SearchRequest = {
  keyword: string
  plugin?: PluginItem
  types: string[]
}

/** 宿主 → 插件 的 postMessage 消息（统一使用 payload） */
export type SearchEvent = {
  event: string
  payload: SearchRequest
}
