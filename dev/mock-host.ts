import { createMockHost } from "./host"
import { pluginDefinition } from "../plugin.config"
import "./mock.css"

if (!import.meta.env.DEV || import.meta.env.MODE !== "mock")
  throw new Error("Run pnpm dev:mock to use the mock host")
const iframe = document.createElement("iframe")
iframe.title = "IPA 插件预览"
iframe.className = "plugin-preview mt-4 h-[70vh] w-full"
document.querySelector("#frame")!.append(iframe)
const status = document.querySelector<HTMLElement>("#status")!
const result = document.querySelector<HTMLElement>("#result")!
const keyword = document.querySelector<HTMLInputElement>("#keyword")!
const search = document.querySelector<HTMLButtonElement>("#search")!
const intent = document.querySelector<HTMLButtonElement>("#intent")!
const reverse = document.querySelector<HTMLButtonElement>("#reverse")!
let host: ReturnType<typeof createMockHost>
let generation = 0
function load() {
  const current = ++generation
  host?.dispose()
  search.disabled = intent.disabled = reverse.disabled = true
  status.textContent = "正在连接插件…"
  result.textContent = ""
  // Bind before navigating; every reload creates a new host session.
  host = createMockHost(iframe, window, window.location.origin)
  void host.peer.ready
    .then(() => {
      if (generation !== current) return
      status.textContent = "已连接插件"
      search.disabled = reverse.disabled = false
      intent.disabled = !host.canSendIntent
      intent.title = host.canSendIntent ? "" : "当前插件未声明匹配的 Intent"
    })
    .catch((error: unknown) => {
      if (generation === current)
        status.textContent = error instanceof Error ? error.message : "连接失败"
    })
  iframe.src = `/index.html?mock-session=${current}`
}
search.onclick = () => host.search(keyword.value)
intent.onclick = () => host.intent(keyword.value)
reverse.onclick = async () => {
  const current = generation
  try {
    const response = await host.peer.call(pluginDefinition.methodNames.reverseData, {
      text: keyword.value
    })
    if (generation === current) result.textContent = JSON.stringify(response)
  } catch (error) {
    if (generation === current)
      result.textContent = error instanceof Error ? error.message : "RPC 失败"
  }
}
document.querySelector<HTMLButtonElement>("#reload")!.onclick = load
load()
if (import.meta.hot)
  import.meta.hot.dispose(() => {
    generation++
    host.dispose()
  })
