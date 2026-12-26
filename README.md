# IPA 外部插件模板

这是运行在 IPA iframe 中的插件，宿主地址为 `ipa-plugin://localhost/<id>/index.html`。模板使用 `@ipa/plugin-sdk` 的握手、双向 RPC、通知和清理 API，不实现通信协议。独立预览只运行本地 UI，宿主能力需等待 `peer.ready`。

## 环境与依赖来源

- Node.js **22.18+**（`pnpm configure` 使用原生 TypeScript 执行）、pnpm、SDK 构建所需 Bun，以及系统 `zip` / `unzip`。打包前自动检查压缩工具；Windows 可使用 WSL。
- SDK 为 IPA 私有 workspace 包，不是可以从 npm 自动补齐的依赖。保留 `@ipa/plugin-sdk` 名称和 IPA 中的 `packages/plugin-sdk` 位置。
- `pnpm-workspace.yaml` 的相对布局如下；独立克隆此模板不足以安装依赖，必须先取得兼容版本的 IPA 与 ipa-schema 源码，或由维护者提供等价的本地 workspace。不要将缺失私有包替换为同名第三方包。

```text
frontend/
  ipa/packages/plugin-sdk/
  @ipa-schema/packages/*
  starter/ipa-plugin-tmpl/   # 当前目录
```

准备对应工作区后执行 `pnpm install`。基础包变更先构建对应 ipa-schema 包；`pnpm build` 会先构建 SDK，再并行执行类型检查和 Vite 打包。已有工具可直接用 `node_modules/.bin/vitest run`、`vue-tsc`、`vite build` 检查，避免让 pnpm 为联调重新安装相邻工作区。

## 配置与方法

只在 `plugin.config.ts` 编辑身份、版本、展示信息、搜索配置、Intent filters、动作及方法名。当前安装 ID 保持 `demo`。修改后运行 `pnpm configure` 同步 `package.json` 包名和版本；构建会拒绝二者不一致。`public/meta.json` 已改为构建生成，勿手改产物。

`src/plugin-methods.ts` 按声明的方法名实现插件 RPC，并用 SDK 的 `RpcHandler` 类型约束。`src/plugin.ts` 负责连接、通知及生命周期，UI 在 `src/views/home/index.vue`。替换示例时同步配置、方法实现、页面和 `public/favicon.ico`。

- 构建校验必填字段、插件 ID/包名/版本、声明与实际方法表、动作方法、重复动作 ID/方法名/Intent filters，以及资源路径。
- 不需要工具栏按钮时，省略 `actions` 或写成 `actions: []` 均可。生成的清单包含空动作列表，插件仍可暴露 RPC 方法。
- ID 可以包含现有兼容的点、下划线及连字符，禁止路径分隔符、URL 参数及编码穿越，并拒绝短横开头，避免压缩工具参数歧义。动作图标在配置中使用包内相对路径，`createPluginManifest()` 生成宿主可加载的插件协议 URL；空字符串表示不指定图标，打包时检查目标文件确实存在。
- **RPC-only 合法**：删除 `intent_filters` 或设为空数组即可。动作若提供 `method`，必须是实际暴露的非空方法名；省略时兼容 IPA 按按钮 ID 投递传统事件的行为，显式空字符串或非字符串仍拒绝。没有 filters 不代表插件获得定向 Intent 能力。安装/启用和路由资格由 IPA 宿主判断。
- 页面标题和卡片读取 `meta.name`，资源前缀、输出目录、ZIP 文件名与清单 ID 读取 `id`。例如 ID 为 `demo` 时，资源在 IPA 中解析为 `ipa-plugin://localhost/demo/...`。
- 修改对外 RPC 名称时保留 `methodNames` 的键，修改对应的值。例如将 `reverseData` 的值改成 `"kit.reverse"`，模板、模拟宿主和测试会使用新名称。已有插件的外部调用方仍需同步更新。

## 本地开发与模拟宿主

```sh
pnpm dev          # 独立预览；宿主按钮禁用
pnpm dev:mock     # 显式 mock 模式，打开 /mock.html
```

模拟宿主在导航 iframe 前调用真实 `createPluginHost`，插件仍调用真实 `createPluginClient`。页面可发送搜索/Intent、查看反转 RPC 返回并重载插件。插件也可写模拟搜索框。模拟数据只保存在当前页面内存；分离窗口明确返回不支持，不冒充 Tauri 成功。

“发送 Intent”使用 `@ipa-schema/intent` 匹配清单中的 `intent_filters`。示例发送 `transform` 动作和 `text/plain` 文本。未声明匹配规则时，按钮禁用，模拟宿主也会阻止投递。搜索和 RPC 可独立使用。

只有 `DEV && MODE === "mock"` 时客户端接受当前页面的精确 origin，默认仍使用 SDK 的 IPA origin 约束。生产只构建 `index.html`，拒绝 `--mode mock`，不包含模拟页面、适配器或额外权限。模拟宿主不是任意父页面获得宿主能力的后门。`dev/host.ts` 是测试适配器，不是 IPA 宿主实现。

`pagehide`、重新初始化及 HMR 都取消通知处理器并 `dispose`；关闭后到达的 RPC 结果不会更新 UI。headless 由 IPA 以 `?headless=1` 加载，只暴露方法、不挂载 UI；不能据此索取可见窗口权限。

## 检查与安装包

```sh
pnpm exec vitest run             # 自动化；test:unit 默认交互模式
pnpm type-check
pnpm lint
pnpm build
```

构建生成 `dist/demo/` 和 **`dist/demo.zip`**。zip 包含单个 `demo/` 顶层目录，其中有 `index.html`、`meta.json`、`favicon.ico` 和资源文件；不能只压缩目录内容。打包会拒绝缺入口/资源、符号链接和开发文件，并自动解压到临时目录，核对全部路径与文件字节；每次重建 zip，避免遗留旧资源。

布局依据：IPA main `ac1ce9b` 的 `src-tauri/src/plugins/mod.rs`：`install_plugin` 将 zip 解压到插件集合目录，随后 `get_plugin_info_external(id)` 读取 `<id>/index.html` 和 `<id>/meta.json`；`src-tauri/src/common/mod.rs` 的 `unzip_file` 保留 zip 内路径。宿主安装器变更时应重新运行布局验收。构建生成 zip **不代表已发布或已安装**；发布、提交插件市场和真实宿主安装均单独执行。

Vitest 覆盖声明校验和 zip 解压，以及真实 SDK 的握手、通知、双向 RPC、失败、重载、隔离和清理，仅替代窗口投递环境。Playwright 用例覆盖独立预览和模拟宿主交互，需要先获得启动服务/浏览器的授权；`pnpm test:e2e` 会启动本机 mock 开发服务，本任务未运行。真实 Tauri 加载、安装和多窗口、全局快捷键及 Wayland 验收交负责人安排。

## LEOK-71 新能力对接

契约来源为 LEOK-226 首条结论及 LEOK-228 的 SDK 实现（IPA `54acc07`，MR !27）。`examples/manifest.ts` 将**同一份清单与方法表**约束为 SDK 的 `PluginManifest<keyof typeof pluginMethods>`、`PluginAction`、`PluginMethods`；`examples/capabilities.ts` 使用正式 `createPluginApi(peer)` 演示四项能力，不自建协议。

旧版 SDK 仍用于默认入口；新能力示例独立检查，避免旧版缺少导出时阻断构建。准备新 SDK 后，在插件会话的装配处调用：

```ts
import { startCapabilityExample } from "./examples/capabilities"

const example = startCapabilityExample(peer, {
  onContext: (context) => console.log(context),
  onKeyword: (keyword) => console.log(keyword),
  onShortcut: (result) => console.log(result),
  onActivated: (id) => console.log(id)
})
await example.ready
await example.setKeyword("来自插件")
// 全局键仅按显式用户操作调用 example.tryGlobalShortcut()，不自动注册。
// 关闭前先释放业务资源，再由拥有连接的代码执行 peer.dispose()。
await example.dispose()
```

`ready` 校验宿主是否广告相应方法，旧宿主或 headless 明确报能力不可用。默认只注册 app 快捷键；全局示例不申请权限、不调用原生后端，当前宿主返回 `PERMISSION_DENIED` 或 `UNSUPPORTED`。页面/会话结束、失败及初始化中途关闭均停止回调并回收订阅和键；更换会话须新建示例控制器。

```sh
pnpm type-check:sdk
pnpm test:sdk
```

两条命令需要新 SDK 的已构建导出；它们不属于旧 SDK 的默认 `build` / 单测。可通过 `IPA_SDK_PACKAGE=/path/to/isolated/ipa/packages/plugin-sdk` 指向**独立副本中已构建的包目录**，只读使用 `dist/types` / `dist/esm`，不改共享链接。该变量也可用于 `vite build` 和模板 Vitest，验证替换后的生产消费。详细来源、已验范围与真实宿主待验项见 [SDK 对接记录](docs/sdk-integration.md)。
