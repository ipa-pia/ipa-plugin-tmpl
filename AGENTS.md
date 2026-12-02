# 开发代理指南

这是 IPA 外部 iframe 插件模板。先读 [README](README.md) 的宿主契约和插件元数据；`src/plugin.ts` 是 SDK 连接及生命周期示例，`src/` 的页面是可替换的演示，不是宿主实现。

- 创建插件时统一调整 `vite.config.ts` 的 `pluginName`、`src/plugin.ts` 的 `PLUGIN_ID`、`package.json` 包名和 `public/meta.json`；检查元数据中的 action 方法与插件暴露的方法一致。按项目替换示例页面、图标、描述与作者，保留所需的宿主协议路径和连接清理。
- 使用 `@ipa/plugin-sdk` 的连接、握手、方法和通知 API；等待 `ready` 后调用宿主能力，保留独立浏览器预览与清理逻辑。不要自行实现消息协议或假设独立预览有宿主能力。
- `pnpm-workspace.yaml` 引用相邻 IPA 的私有 SDK 和 ipa-schema 包；准备环境时按该文件提供对应工作区，缺失时先解决依赖来源。`pnpm build` 先构建 SDK，再并行类型检查和 Vite 构建；`pnpm test:unit` 是 Vitest 交互模式，自动化可用 `pnpm exec vitest run`；端到端配置见 `playwright.config.ts`，lint 范围见 `package.json`。
- 修改协议交互时更新 `src/__tests__/plugin.test.ts` 等相关用例；宿主加载、握手及实际打包目录需要在兼容的 IPA 宿主中另行验证。发布步骤和 `dist` 打包约定见 README，发布动作需单独执行。
