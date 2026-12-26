# Plugin template implementation plan

> **For agentic workers:** Execute task by task with superpowers:executing-plans. 本任务明确不额外委派，直接在提供的隔离工作树实施。

**Goal:** 统一插件声明，生成可安装包，并以真实 SDK 验证开发入口与生命周期。

**Architecture:** 配置生成元数据，构建插件验证声明并压缩。mock 宿主通过 SDK 公开入口连接 iframe，生产只编译正常入口。

**Tech Stack:** TypeScript、Vue、Vite、Vitest、系统 zip/unzip。

**Spec:** `docs/superpowers/specs/2026-12-26-plugin-template.md`

## Global Constraints

- 保留 `demo`、`@ipa/plugin-sdk` 和 IPA `packages/plugin-sdk`；不改直接依赖、不新增权限。
- 仅当前分支追加提交，不改主工作区，不启动服务、浏览器、部署、合并或发布。
- SDK 新业务契约由 LEOK-228 负责，未可用时不自行实现。

## Review Focus

- 重复动作/方法、RPC-only、元数据缺失必须有明确结果。
- ID、资源路径的编码穿越、绝对地址和分隔符不得进入产物。
- 异常 RPC、握手失败、旧会话返回和重载清理不得污染新状态。
- zip 必须单顶层且不含 mock 或开发文件；解压逐文件对比。
- 默认独立预览不能获得模拟宿主能力。

### Task 1: 声明与打包

**Files:** `plugin.config.ts`、`scripts/plugin-build.ts`、`scripts/__tests__/plugin-build.test.ts`、`vite.config.ts`、`package.json`、README。
**Interfaces:** 配置提供 id/meta/methodNames；`validatePluginDefinition(unknown, packageInfo, string[])` 校验实际暴露方法；Vite 插件输出 metadata 与 zip。

- [x] 先写验证 RPC-only、必填、重复、路径和方法对应的失败测试，运行 Vitest 观察缺失行为。
- [x] 实现配置、校验、同步包名及 Vite 生成/打包，保留 demo。
- [x] 对真实构建目录执行压缩和解压比对；故意缺入口、缺资源、混入 mock 或符号链接应失败。
- [x] 全量单测、类型检查和静态构建通过后提交独立变更（`5b0347a`）。

### Task 2: 真实 SDK 模拟宿主与验收

**Files:** `dev/`、`mock.html`、`src/plugin.ts`、`src/plugin-methods.ts`、`src/__tests__/`、`e2e/`、README。
**Interfaces:** Task 1 的配置及方法表由运行时和 mock 共享；SDK 使用 `createPluginHost`/`createPluginClient`，不自建协议。

- [x] 先写握手、检索通知、intent、RPC 成败、早调用、晚返回、清理及隔离测试并观察失败。
- [x] 实现仅显式 dev mock 模式的入口，正常预览不连接宿主。
- [x] 替换占位 e2e，编写可由负责人在获授权时运行的实际交互验收。
- [x] 核对 LEOK-226/228 最新实际公开契约，补四项正式 API 示例及测试。
- [x] 执行全量单测、类型、lint、生产构建、zip 解压检查与完整 diff 自审；通过提交和 main 目标 PR 交付，链接记录在最终工单评论。

## 执行记录与复核

- 旧 SDK 默认模板 44 项、新 SDK 替换后的模板 44 项，以及新能力独立消费 10 项测试通过；两版 SDK 在本工作树的独立副本构建。四项示例独立于默认入口，保留旧版导出兼容。
- 追加兼容无 method 的传统事件按钮；显式空值与错误方法仍拒绝。动作图标由同源清单生成插件协议地址并验包内文件。
- 产物复核发现 Tailwind 自动扫描会带入 mock 样式；实际 CSS 构建回归先失败，再通过独立 source 范围修复。
- 按任务不额外委派，完整 diff 由实现者自审；没有独立审查者。服务、浏览器和真实 Tauri/Wayland 验收未获授权，留给负责人安排。
- 原 pre-commit 流程保持不变。安装副本现有钩子会触发 pnpm 的自动依赖检查并报私有 workspace 缺失；后续提交先用已安装工具完成同等或更严格的格式/lint 检查，再跳过该副本旧钩子，避免自动重装。
