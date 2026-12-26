# SDK 对接与验收来源

模板基线 `473cef9`；IPA 已核对源码基线 main `ac1ce9b`。实际 workspace 消费入口由 `node_modules/@ipa/plugin-sdk` 指向 IPA `packages/plugin-sdk`，运行时使用 `exports.import` 的 `dist/esm/index.js`，类型检查使用 `exports.types` 的 `dist/types/index.d.ts`。不能只更新源码而使用陈旧产物。

LEOK-226 首条评论（2026-12-26）及负责人补充确认四项方向；已按 LEOK-228 实际导出实现。来源为 IPA `e5284c6` 声明、`cd6757b` 会话清理、`bef40f7` 上下文与搜索、`9344bf8` 事件、`30efc17` 快捷键；交付汇总为 `54acc07`（[IPA MR !27](http://git.leoking.xyz/ipa-pia/ipa/-/merge_requests/27)）。模板不引用 IPA 私有源码或新增直接依赖。

| 能力     | SDK 正式入口                                      | 模板示例与验收                                                                                                                                 |
| -------- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| 声明类型 | `PluginManifest`、`PluginAction`、`PluginMethods` | `examples/manifest.ts` 消费同一份配置及方法；构建的 `meta.json` 无第二份手写清单                                                               |
| 快捷键   | `api.shortcuts.register/onActivated/unregister`   | 默认只注册 app 键。显式 `tryGlobalShortcut()` 演示真实拒绝；测试覆盖注册、激活、注销、CONFLICT、PERMISSION_DENIED、UNSUPPORTED，不代替系统验收 |
| 事件     | `api.events.subscribe/onDispatch/unsubscribe`     | 订阅 `search.changed`、`context.changed`，按订阅 ID 过滤投递；覆盖正常取消、中途关闭和两窗口隔离                                               |
| 数据互传 | `api.search.getKeyword/setKeyword`；插件显式 RPC  | 搜索读写与反转返回值；UTF-8 关键词超限和真实 RPC 超时；并发数据调用和重复装配清理                                                              |
| 上下文   | `api.context.get` 与 `context.changed`            | 使用正式 `PluginContext`，显示当前窗口及主题；异常/跨会话结果由 SDK 验证，不自行添加 locale 或账户字段                                         |

离线办法：运行模板全量 Vitest、应用与构建脚本类型检查、生产构建；构建自动解压验收 zip。`src/__tests__/plugin.integration.test.ts` 通过 SDK 公开入口运行实际握手与 RPC，窗口投递 double 的来源为 IPA `packages/plugin-sdk/tests/plugin/bridge.test.ts`，不实现协议。`examples/capabilities.test.ts` 只用内存业务夹具，不代替宿主授权或原生后端。

新 SDK 在模板 `.validation/` 的独立副本构建（`30efc17`，与 `54acc07` 的 SDK 运行时/声明源码相同），未写 IPA 主工作区或实现者工作树。通过 `IPA_SDK_PACKAGE` 指向该包，执行 `scripts/check-sdk.ts` 和 `vitest.sdk.config.ts`，验证同源清单类型、四项业务、失败与清理，并覆盖 25 次挂载/释放及 200 次数据调用（每批 8 个并发）。基线 `ac1ce9b` SDK 也在独立副本构建，默认模板继续消费旧 SDK。两个版本的构建产物消费分别验证，不能把新能力测试当作旧版具备这些 API。

默认入口不编译 `examples/`，因此保留旧 SDK 构建兼容。`examples/runtime.test.ts` 验证模板可消费新版可选 `onSessionEnd`，让宿主关闭后本地状态与处理器同步关闭。示例装配方式和独立包路径检查命令见 README。

尚未验证：真实 IPA 安装和协议加载、Tauri/Wayland 全局键、多窗口焦点与原生清理；当前任务明确禁止启动服务与浏览器。负责人获授权后可运行 Playwright，再在兼容 IPA 中安装生成 zip，分别验证可见/headless、重载/卸载与双窗口。LEOK-115/116 保持搁置。
