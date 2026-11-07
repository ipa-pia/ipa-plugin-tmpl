import { createApp } from "vue"
import { createPinia } from "pinia"

import App from "./App.vue"
import { initPlugin } from "./plugin"

import "./assets/tailwind.css"
import "./assets/main.css"
import router from "./router"

// 注册插件方法/监听（headless 和 UI 模式都需要）
const stopPlugin = initPlugin()
if (import.meta.hot) import.meta.hot.dispose(stopPlugin)

// headless 模式：宿主用 `?headless=1` 加载，只暴露方法、不挂载 UI
const isHeadless = new URLSearchParams(location.search).has("headless")

if (!isHeadless) {
  const app = createApp(App)
  app.use(router)
  app.use(createPinia())
  app.mount("#app")
}
