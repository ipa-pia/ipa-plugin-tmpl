import {
  createPluginApi,
  type PluginContext,
  type PluginPeer,
  type PluginShortcutResult,
  type PluginSubscription
} from "@ipa/plugin-sdk"

export interface ExampleObserver {
  onContext?: (context: PluginContext) => void
  onKeyword?: (keyword: string) => void
  onShortcut?: (result: PluginShortcutResult) => void
  onActivated?: (id: string) => void
  onCleanupError?: (error: unknown) => void
}

/** Optional LEOK-228 SDK example. Call once for each newly connected document.
 * Keep its controller; await dispose() before disposing the peer when possible.
 * No permission requests, raw invoke, shared storage or handwritten envelopes.
 */
export function startCapabilityExample(peer: PluginPeer, observer: ExampleObserver) {
  const api = createPluginApi(peer)
  const session = peer.ready
  let active = true
  let sessionEnded = false
  const current = () => !sessionEnded && peer.ready === session
  const subscriptions = new Map<string, PluginSubscription>()
  const shortcuts = new Set<string>()
  const stopDispatch = api.events.onDispatch((event) => {
    if (!active || subscriptions.get(event.name)?.subscriptionId !== event.subscriptionId) return
    if (event.name === "context.changed") observer.onContext?.(event.payload)
    else observer.onKeyword?.(event.payload.keyword)
  })
  const stopActivated = api.shortcuts.onActivated(({ id }) => {
    if (active && shortcuts.has(id)) observer.onActivated?.(id)
  })
  function stopLocal() {
    active = false
    stopDispatch()
    stopActivated()
  }
  const stopSession = peer.onSessionEnd?.(() => {
    sessionEnded = true
    stopLocal()
    // The host owns reclamation after session loss; never send old IDs to a new one.
    subscriptions.clear()
    shortcuts.clear()
  })
  async function dispose() {
    stopLocal()
    stopSession?.()
    const pending = !current()
      ? []
      : [
          ...[...subscriptions.values()].map((subscription) =>
            api.events.unsubscribe(subscription)
          ),
          ...[...shortcuts].map((id) => api.shortcuts.unregister({ id }))
        ]
    subscriptions.clear()
    shortcuts.clear()
    for (const result of await Promise.allSettled(pending))
      if (result.status === "rejected") observer.onCleanupError?.(result.reason)
  }
  async function register(scope: "app" | "global", id: string, accelerator: string) {
    const result = await api.shortcuts.register({ id, scope, accelerator })
    if (result.state === "registered") {
      if (active) shortcuts.add(result.id)
      else if (current()) await api.shortcuts.unregister({ id: result.id })
    }
    if (active) observer.onShortcut?.(result)
    return result
  }
  const ready = (async () => {
    const info = await session
    if (!active) return
    for (const method of [
      "context.get",
      "search.getKeyword",
      "search.setKeyword",
      "events.subscribe",
      "events.unsubscribe",
      "shortcuts.register",
      "shortcuts.unregister"
    ])
      if (!info.methods.includes(method)) throw new Error(`Host capability unavailable: ${method}`)
    const context = await api.context.get()
    if (!active) return
    observer.onContext?.(context)
    const search = await api.search.getKeyword()
    if (!active) return
    observer.onKeyword?.(search.keyword)
    for (const name of ["search.changed", "context.changed"] as const) {
      const subscription = await api.events.subscribe({ name })
      if (!active) {
        if (current()) await api.events.unsubscribe(subscription)
        return
      }
      subscriptions.set(name, subscription)
    }
    await register("app", "example.reverse", "Ctrl+Shift+Y")
  })().catch(async (error: unknown) => {
    await dispose()
    throw error
  })
  // Consumers await ready; navigation before a consumer attaches is also normal.
  void ready.catch(() => {})
  return {
    ready,
    dispose,
    async setKeyword(keyword: string) {
      if (!active) throw new Error("Capability example is closed")
      await ready
      if (!active) throw new Error("Capability example is closed")
      const result = await api.search.setKeyword({ keyword })
      if (!active) throw new Error("Capability example is closed")
      observer.onKeyword?.(result.keyword)
      return result
    },
    /** Explicit demo action only. Host consent/conflict/platform policy decides;
     * PERMISSION_DENIED and UNSUPPORTED are displayed as failures, never bypassed.
     */
    async tryGlobalShortcut() {
      if (!active) throw new Error("Capability example is closed")
      await ready
      if (!active) throw new Error("Capability example is closed")
      return register("global", "example.global", "Ctrl+Alt+Y")
    }
  }
}
