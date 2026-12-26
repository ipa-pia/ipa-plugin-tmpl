/** 插件声明的唯一编辑入口；修改后运行 pnpm configure 同步 package.json。 */
const methodNames = { ping: "ping", reverseData: "reverseData" } as const

export const pluginDefinition = {
  id: "demo",
  methodNames,
  meta: {
    name: "demo",
    description: "IPA 外部插件示例：搜索联动、Intent 与双向 RPC",
    version: "0.0.1",
    author: "IPA contributors",
    tags: ["示例"],
    created_at: 1685694530738,
    url: "https://github.com/ipa-pia/ipa-plugin-tmpl",
    custom_search_box: { placeholder: "输入内容即时搜索", scopes: [] },
    intent_filters: [
      { action: "edit", type: "text/plain" },
      { action: "transform", type: "text/plain" }
    ],
    actions: [{ icon: "", name: "反转", id: "reverse", method: methodNames.reverseData }]
  }
}

// Keep builds compatible with SDK versions before PluginManifest. The SDK
// example checks the generated result against the public declaration.
type ManifestSource = {
  id: string
  meta: Omit<typeof pluginDefinition.meta, "actions"> & {
    actions?: {
      id: string
      name: string
      icon: string
      method?: (typeof methodNames)[keyof typeof methodNames]
    }[]
  }
}

/** IPA renders action.icon in its own document, so package paths need a plugin URL. */
export function createPluginManifest({ id, meta }: ManifestSource = pluginDefinition) {
  return {
    ...meta,
    id,
    actions: (meta.actions ?? []).map((action) => ({
      ...action,
      icon: action.icon ? `ipa-plugin://localhost/${id}/${action.icon}` : ""
    }))
  }
}
