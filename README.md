# IPA 插件开发指南

[ipa](https://ipa.leoking.xyz) 是一个跨平台的插件式平台。本文档指导如何基于本模板开发和发布 IPA 外部插件（iframe 型）。

## 工作原理

IPA 是宿主，本模板是通过 `ipa-plugin://localhost/<pluginName>/index.html` 加载的 iframe 插件。插件 SDK 来自 IPA 仓库的 `@ipa/plugin-sdk`；通用 Intent 与 JSON-RPC 能力继续由 `@ipa-schema/intent` 提供，底层复用 `vscode-jsonrpc`。模板不实现消息协议。

- `createPluginClient({ pluginId, methods })` 暴露插件方法；宿主可以调用 `ping`、`reverseData` 并等待返回值。
- `peer.ready` 完成后，插件通过 `peer.call("search.setKeyword", { keyword })`、`peer.call("window.detach", {})` 调用限定宿主能力并取得结果。
- `peer.on("search", handler)`、`peer.on("intent", handler)` 接收宿主通知，返回取消订阅函数。
- `peer.dispose()` 结束连接与待处理请求。模板在 `pagehide`、重新初始化和 HMR 时清理。

连接按插件文档与宿主实例隔离，完成握手后才能调用。默认仅接受 IPA 的生产/开发宿主 origin。独立浏览器预览不连接宿主，宿主按钮禁用；无头运行仍暴露插件方法，但宿主不授予搜索框和窗口能力。分离窗口由新的宿主实例建立独立连接。

当前 SDK 是 IPA 仓库下的私有 workspace 包。开发时需让 `pnpm-workspace.yaml` 中的相邻 IPA、ipa-schema 路径可用；标准 `pnpm build` 会先构建 SDK。修改基础库后，请先构建对应的基础包。

## 开发规范

1. 构建前修改 `vite.config.ts` 的 `pluginName`（与目录、协议路径一致）。
2. 修改 `package.json` 的 `name` 为插件名，格式 `@ipa-plugin/<pluginName>`。
3. `base` 设为 `ipa-plugin://localhost/<pluginName>`。
4. `build.outDir` 设为 `./dist/<pluginName>`。
5. `public/favicon.ico` 作为插件图标。
6. `public/meta.json` 描述插件摘要，字段说明：

```json
{
  "name": "", // 插件名，必填
  "description": "", // 描述
  "version": "", // 版本号
  "author": "", // 作者，必填
  "tags": [], // 分类
  "created_at": 0, // 发布时间戳
  "url": "", // 插件官网
  "custom_search_box": {
    "scopes": [], // 插件提供的搜索类型
    "placeholder": "" // 覆盖宿主搜索框提示
  },
  "intent_filters": [
    // 插件声明能处理的意图（action + MIME 通配）
    { "action": "edit", "type": "text/plain" }
  ],
  "actions": [
    // 与宿主搜索框平齐的操作图标；method 为插件暴露的 JSON-RPC 方法名
    { "icon": "", "name": "反转", "id": "reverse", "method": "reverseData" }
  ]
}
```

7. 插件入口示例（完整生命周期和错误处理见 `src/plugin.ts`）：

```ts
import { createPluginClient } from "@ipa/plugin-sdk"

const peer = createPluginClient({
  pluginId: "demo",
  methods: { ping: () => ({ pong: true }) }
})
const stopSearch = peer.on("search", ({ keyword }) => {
  // 更新插件自己的搜索结果
})
await peer.ready
await peer.call("search.setKeyword", { keyword: "来自插件" })
// 卸载时：stopSearch(); peer.dispose()
```

无需引用 Tauri，也不要向宿主传入任意 Rust 命令、插件 ID 或目标窗口来扩大调用范围。未来宿主能力通过有类型、经过参数校验的方法逐项增加。

## 发布插件

1. `pnpm build` 构建插件。
2. 修改 `dist/<pluginName>/meta.json` 各项信息。
3. 将 `dist/<pluginName>` 目录打包为 `zip`，提交到 `ipa-plugin` 仓库。

> 插件源码可发布至 npm 的 `@ipa-plugin/<pluginName>`。
