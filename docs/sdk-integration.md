# SDK 对接与验收来源

模板基线 `473cef9`；IPA 已核对源码基线 main `ac1ce9b`。实际 workspace 消费入口由 `node_modules/@ipa/plugin-sdk` 指向 IPA `packages/plugin-sdk`，运行时使用 `exports.import` 的 `dist/esm/index.js`，类型检查使用 `exports.types` 的 `dist/types/index.d.ts`。不能只更新源码而使用陈旧产物。

LEOK-226 首条评论（2026-12-26）及负责人补充确认四项方向；最终以 LEOK-228 同名 SDK 导出为准，不能仅据建议字符串声称已经集成。

| 能力     | 已确认方向                                                              | 现有 SDK 状态 / 后续验收                                                                                                                       |
| -------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| 声明类型 | `PluginManifest`、`PluginAction`，从 IPA 复制下沉并注明来源             | 基线未导出；可用后将同一份 `plugin.config.ts` 清单以 `satisfies PluginManifest` 验证，宿主消费同份生成的 `meta.json`，不得另造模板专属共享类型 |
| 快捷键   | `shortcuts.register/unregister`、`shortcuts.activated`，区分 app/global | 基线无业务封装；接入正式导出后示例注册与注销 app 键。global 不请求新增权限；未授权/冲突/Wayland 不支持应显示真实失败，mock 不代替系统验收      |
| 事件     | `events.subscribe/unsubscribe`、`events.dispatch`，首批 search/context  | 基线只有 `peer.on`；后续演示正式业务订阅与取消，测试重载释放和两个 iframe 定向隔离，不能把本地处理器注册等同宿主订阅                           |
| 数据互传 | `search.getKeyword`；插件数据通过显式 RPC                               | 已演示 `search.setKeyword` 和反转 RPC；新 getter 等正式 SDK 就绪后接入，验证 4096 UTF-8 字节和 64 KiB 边界、非法参数及超时                     |
| 上下文   | `context.get` 与 `context.changed`；宿主提供会话/窗口/搜索/主题         | 基线无正式快照类型；后续验证只读和变化、清理、不含 Token/其他插件信息，不自行增加 locale                                                       |

离线办法：运行模板全量 Vitest、应用与构建脚本类型检查、生产构建；构建自动解压验收 zip。`src/__tests__/plugin.integration.test.ts` 通过 SDK 公开入口运行实际握手与 RPC，窗口投递 double 的来源为 IPA `packages/plugin-sdk/tests/plugin/bridge.test.ts`，不实现协议。

尚未验证：真实 IPA 安装和协议加载、Tauri/Wayland 全局键、多窗口焦点与原生清理；当前任务明确禁止启动服务与浏览器。负责人获授权后可运行 Playwright，再在兼容 IPA 中安装生成 zip，分别验证可见/headless、重载/卸载与双窗口。LEOK-115/116 保持搁置。
