import { createPluginHost } from "@ipa/plugin-sdk"
import { ErrorCodes, ResponseError, resolve, type IntentFilter } from "@ipa-schema/intent"
import { createPluginManifest } from "../plugin.config"

const textIntent = { action: "transform", type: "text/plain" }

/** In-memory development adapter. No Tauri, global shortcuts or persistent data. */
export function createMockHost(
  iframe: HTMLIFrameElement,
  win: Window,
  origin: string,
  manifest: { id: string; name: string; intent_filters?: IntentFilter[] } = createPluginManifest()
) {
  const { id, name, intent_filters: filters = [] } = manifest
  const canSendIntent = resolve(textIntent, [{ id, label: name, filters }]).length > 0
  const state = { keyword: "", connection: "connecting", error: "" }
  let active = true
  const peer = createPluginHost({
    pluginId: id,
    iframe,
    window: win,
    origin,
    hostMethods: {
      "search.setKeyword": (params) => {
        if (!active) throw new Error("Mock host disposed")
        if (
          typeof params.keyword !== "string" ||
          new TextEncoder().encode(params.keyword).length > 4096 ||
          Object.keys(params).some((key) => key !== "keyword")
        )
          throw new ResponseError(ErrorCodes.InvalidParams, "Invalid search keyword")
        state.keyword = params.keyword
        peer.notify("search", { keyword: state.keyword })
        return { keyword: state.keyword }
      },
      "window.detach": () => {
        throw new ResponseError(-32001, "Mock host cannot create an IPA window")
      }
    }
  })
  void peer.ready
    .then(() => {
      if (active) state.connection = "connected"
    })
    .catch((error: unknown) => {
      if (active) {
        state.connection = "error"
        state.error = error instanceof Error ? error.message : "Handshake failed"
      }
    })
  function dispose() {
    if (!active) return
    active = false
    state.connection = "closed"
    peer.dispose()
    win.removeEventListener("pagehide", dispose)
  }
  win.addEventListener("pagehide", dispose)
  return {
    peer,
    state,
    canSendIntent,
    dispose,
    search(keyword: string) {
      state.keyword = keyword
      peer.notify("search", { keyword })
    },
    intent(text: string) {
      if (canSendIntent) peer.notify("intent", { ...textIntent, extras: { text } })
    }
  }
}
