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

- [ ] 先写验证 RPC-only、必填、重复、路径和方法对应的失败测试，运行 Vitest 观察缺失行为。
- [ ] 实现配置、校验、同步包名及 Vite 生成/打包，保留 demo。
- [ ] 对真实构建目录执行压缩和解压比对；故意缺入口、缺资源、混入 mock 或符号链接应失败。
- [ ] 全量单测、类型检查和静态构建通过后提交独立变更。

### Task 2: 真实 SDK 模拟宿主与验收

**Files:** `dev/`、`mock.html`、`src/plugin.ts`、`src/plugin-methods.ts`、`src/__tests__/`、`e2e/`、README。
**Interfaces:** Task 1 的配置及方法表由运行时和 mock 共享；SDK 使用 `createPluginHost`/`createPluginClient`，不自建协议。

- [ ] 先写握手、检索通知、intent、RPC 成败、早调用、晚返回、清理及隔离测试并观察失败。
- [ ] 实现仅显式 dev mock 模式的入口，正常预览不连接宿主。
- [ ] 替换占位 e2e，编写可由负责人在获授权时运行的实际交互验收。
- [ ] 核对 LEOK-226/228 最新实际公开契约；可用则补四项示例及测试，否则文档列待验与来源。
- [ ] 执行全量单测、类型、lint、生产构建、zip 解压检查与独立 diff 自审，然后提交并创建 main 目标 PR。
