import { createMockHost } from "./host"
import { pluginDefinition } from "../plugin.config"
import "../src/assets/tailwind.css"

if (!import.meta.env.DEV || import.meta.env.MODE !== "mock")
  throw new Error("Run pnpm dev:mock to use the mock host")
const iframe = document.createElement("iframe")
iframe.title = "IPA 插件预览"
iframe.className = "plugin-preview mt-4 h-[70vh] w-full"
document.querySelector("#frame")!.append(iframe)
const status = document.querySelector<HTMLElement>("#status")!
const result = document.querySelector<HTMLElement>("#result")!
const keyword = document.querySelector<HTMLInputElement>("#keyword")!
const buttons = ["search", "intent", "reverse"].map((id) =>
  document.querySelector<HTMLButtonElement>(`#${id}`)!
)
let host: ReturnType<typeof createMockHost>
let generation = 0
function load() {
  const current = ++generation
  host?.dispose()
  buttons.forEach((button) => {
    button.disabled = true
  })
  status.textContent = "正在连接插件…"
  result.textContent = ""
  // Bind before navigating; every reload creates a new host session.
  host = createMockHost(iframe, window, window.location.origin)
  void host.peer.ready
    .then(() => {
      if (generation !== current) return
      status.textContent = "已连接插件"
      buttons.forEach((button) => {
        button.disabled = false
      })
    })
    .catch((error: unknown) => {
      if (generation === current)
        status.textContent = error instanceof Error ? error.message : "连接失败"
    })
  iframe.src = `/index.html?mock-session=${current}`
}
buttons[0].onclick = () => host.search(keyword.value)
buttons[1].onclick = () => host.intent(keyword.value)
buttons[2].onclick = async () => {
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
