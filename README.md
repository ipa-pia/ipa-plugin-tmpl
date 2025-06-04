# IPA 插件开发指南

[ipa](https://ipa.leoking.xyz) 是一个跨平台的插件式平台，旨在为用户提供更好的使用体验。本文档将指导您如何开发和发布 IPA 插件。

## 开发规范

1. `pnpm build`之前需要更改`vite.config.ts`
2. 修改package.json中的`name`为插件名，格式为`@ipa-plugin/[pluginName]`
3. 设置`base=ipa-plugin://localhost/[pluginName]`
4. 设置`build.outDir=./dist/[pluginName]`,
5. `public/favicon.ico`视为插件的图标
6. `public/meta.json`中是插件的摘要信息

```json
{
  "name": "", // 插件名，必填
  "description": "", //描述
  "version": "", //版本号
  "author": "", // 作者，必填
  "tags": [], // 分类等
  "created_at": 1685694530738, //发布时间
  "url": "", //插件官网
  "custom_search_box": {
    "scopes": [
      //用以配置插件可提供的搜索类型，没有可为[]
      { "label": "xxx", "value": "xxx" }
    ],
    "placeholder": "" //覆盖搜索框默认提示内容
  },
  "actions": [
    // 与主搜索框平齐的插件操作图标
    { "icon": "", "name": "", "click": "[event-name]" }
  ]
}
```

1. 监听`message`事件获取来自主窗口的事件，格式形如：

```json
{
  "event": "",
  "data": {}
}
```

## 发布插件

1. 确保插件已按照规范开发完成
2. 运行`pnpm build`构建插件
3. 修改`dist/[pluginName]/meta.json`中的各项信息以描述插件
4. 将`dist/[pluginName]`目录打包为`zip`文件并提交到`ipa-plugin`仓库

> 插件源码可发布至npm平台的`@ipa-plugin/[pluginName]`
