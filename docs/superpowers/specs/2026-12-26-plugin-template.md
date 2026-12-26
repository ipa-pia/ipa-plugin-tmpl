# LEOK-227 已确认设计

来源：LEOK-227 授权范围、LEOK-71 四项能力验收。保留 `demo`、`@ipa/plugin-sdk` 和 IPA `packages/plugin-sdk`，仅修改模板。沿用 Vue、Vite 和现有依赖。

`plugin.config.ts` 是插件身份、展示元数据及方法名的源头。运行时代码、Vite 协议地址、构建目录和生成的 `meta.json` 引用该配置；包名和版本由配置同步并在构建前核对。动作方法必须实际暴露；RPC-only 合法。构建拒绝缺失字段、重复和危险路径。

生产入口只包含插件。独立预览保持本地；显式 mock 开发入口用真实 SDK 创建宿主与 iframe，通过公开 API 握手、通知及双向 RPC，模拟宿主不获得原生权限。测试仅替代窗口投递环境，不替代 SDK 或实现协议。

宿主来源：IPA main 的 `src-tauri/src/plugins/mod.rs` 中 `install_plugin` 将 zip 解压到插件集合目录，`get_plugin_info_external` 读取 `<id>/index.html`、`meta.json` 和 `favicon.ico`；因此产物为 `dist/demo/` 和含 `demo/` 顶层的 `dist/demo.zip`。使用已装 `zip`/`unzip`，不新增依赖；构建前检查可用性。反例：若宿主改成解压至 `<id>/`，此布局将多嵌套一层，必须随安装器变更同步回归。

新增四项业务示例只消费 LEOK-226/228 实际 SDK 导出；契约未交付前不自造同名协议，现有 SDK 保持可构建，记录待集成项。真实 IPA/Tauri/Wayland、服务及浏览器验收交负责人安排。
