# IPA 插件开发指南

[ipa](https://ipa.leoking.xyz) 是一个跨平台的插件式平台。本文档指导如何基于本模板开发和发布 IPA 外部插件（iframe 型）。

## 工作原理

- 插件是完整的 Vue 应用，构建后由宿主经自定义协议 `ipa-plugin://localhost/<pluginName>/index.html` 在 iframe 中加载。
- 插件通过 `@ipa-schema/intent` 与宿主通信：
  - **暴露方法**：`createPluginServer({ methods })`，宿主经 postMessage JSON-RPC 调用。
  - **接收 Intent**：`listenIntent(pluginId, handler)`，宿主投递 intent 时回调。
  - **搜索联动**：监听 `window` 的 `message` 事件（`event: "search"`）。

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

7. 插件代码（`src/plugin.ts`）示例：

```ts
import { createPluginServer, listenIntent } from "@ipa-schema/intent"

const PLUGIN_ID = "demo"

export function initPlugin() {
  // 暴露方法给宿主调用
  createPluginServer({
    methods: {
      reverseData: (params) => ({ reversed: /* ... */ })
    }
  }).start()

  // 接收 intent
  listenIntent(PLUGIN_ID, (intent) => {
    /* 处理 intent */
  })

  // 搜索联动：宿主搜索框实时输入
  window.addEventListener("message", (e) => {
    const msg = JSON.parse(e.data)
    if (msg?.event === "search") {
      const keyword = msg.payload?.keyword
    }
  })
}
```

> 宿主 → 插件的 postMessage 消息统一为 `{ event, payload }` 格式。

## 发布插件

1. `pnpm build` 构建插件。
2. 修改 `dist/<pluginName>/meta.json` 各项信息。
3. 将 `dist/<pluginName>` 目录打包为 `zip`，提交到 `ipa-plugin` 仓库。

> 插件源码可发布至 npm 的 `@ipa-plugin/<pluginName>`。
