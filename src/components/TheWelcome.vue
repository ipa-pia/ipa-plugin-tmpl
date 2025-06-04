<script setup lang="ts">
import WelcomeItem from "./WelcomeItem.vue"
import DocumentationIcon from "./icons/IconDocumentation.vue"
import ToolingIcon from "./icons/IconTooling.vue"
import EcosystemIcon from "./icons/IconEcosystem.vue"
import CommunityIcon from "./icons/IconCommunity.vue"
import SupportIcon from "./icons/IconSupport.vue"
</script>

<template>
  <div>
    <WelcomeItem>
      <template #icon>
        <DocumentationIcon />
      </template>
      <template #heading>项目说明</template>
      <a href="https://ipa.leoking.xyz" target="_blank" rel="noopener">IPA</a>
      是基于Tauri开发的一款跨平台应用，软件设计为支持插件机制，用户可通过使用本模块快速开发插件。
    </WelcomeItem>
    <WelcomeItem>
      <template #icon>
        <ToolingIcon />
      </template>
      <template #heading>开发指导</template>
      <ol>
        <li>修改vite.config.ts，将pluginName修改为你的应用名称</li>
        <li>修改package.json，将name修改为你的@ipa-plugin/[你的应用名称]</li>
        <li>将你想要暴露的组件或方法放到expose.ts</li>
        <li>运行pnpm build构建插件</li>
      </ol>
    </WelcomeItem>
  </div>
</template>
