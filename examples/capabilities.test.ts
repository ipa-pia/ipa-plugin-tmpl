import { afterEach, describe, expect, it, vi } from "vitest"
import {
  createPluginClient,
  createPluginHost,
  type PluginContext,
  type PluginShortcutResult
} from "@ipa/plugin-sdk"
import { ResponseError } from "@ipa-schema/intent"
import { startCapabilityExample } from "./capabilities"
import { pluginDefinition } from "../plugin.config"
import { methods, manifest } from "./manifest"
import { testWindows } from "../src/__tests__/windows"

const stops: (() => void | Promise<void>)[] = []
afterEach(async () => {
  for (const stop of stops.splice(0).reverse()) await stop()
  vi.useRealTimers()
})

/** In-memory business fixtures, not IPA permission or native backend implementations. */
function fixture(
  options: {
    appResult?: PluginShortcutResult
    malformedContext?: boolean
    emptyHost?: boolean
    timeoutContext?: boolean
  } = {}
) {
  const f = testWindows()
  const subscriptions = new Map<string, string>()
  const shortcuts = new Set<string>()
  let keyword = "initial"
  let finishSubscribe: (() => void) | undefined
  let pauseSubscribe = false
  const host = createPluginHost({
    iframe: f.frame.iframe,
    window: f.hostWindow.window,
    origin: f.clientWindow.origin,
    pluginId: manifest.id,
    hostMethods: options.emptyHost
      ? {}
      : {
          "context.get": async () =>
            options.timeoutContext
              ? new Promise(() => {})
              : options.malformedContext
                ? { pluginId: "other" }
                : context(),
          "search.getKeyword": () => ({ keyword }),
          "search.setKeyword": (params) => {
            keyword = String(params.keyword)
            return { keyword }
          },
          "events.subscribe": async (params) => {
            if (pauseSubscribe)
              await new Promise<void>((resolve) => {
                finishSubscribe = resolve
              })
            const subscriptionId = `${(await host.ready).instanceId}:${params.name}`
            subscriptions.set(subscriptionId, String(params.name))
            return { subscriptionId }
          },
          "events.unsubscribe": (params) => {
            if (!subscriptions.delete(String(params.subscriptionId)))
              throw new ResponseError(-32602, "Unknown subscription")
            return { removed: true }
          },
          "shortcuts.register": (params) => {
            const result: PluginShortcutResult =
              params.scope === "global"
                ? { id: String(params.id), state: "failed", reason: "PERMISSION_DENIED" }
                : (options.appResult ?? { id: String(params.id), state: "registered" })
            if (result.state === "registered") shortcuts.add(result.id)
            return result
          },
          "shortcuts.unregister": (params) => ({ removed: shortcuts.delete(String(params.id)) })
        }
  })
  async function context(): Promise<PluginContext> {
    const { pluginId, instanceId, documentId } = await host.ready
    return {
      pluginId,
      instanceId,
      documentId,
      window: { kind: "main" },
      search: { keyword },
      appearance: { theme: "dark" }
    }
  }
  host.onSessionEnd?.(() => {
    subscriptions.clear()
    shortcuts.clear()
  })
  const client = createPluginClient({
    window: f.clientWindow.window,
    pluginId: manifest.id,
    methods
  })
  stops.push(host.dispose, client.dispose)
  f.frame.load()
  return {
    ...f,
    host,
    client,
    subscriptions,
    shortcuts,
    context,
    pause() {
      pauseSubscribe = true
    },
    resume() {
      pauseSubscribe = false
      finishSubscribe?.()
    },
    get waiting() {
      return Boolean(finishSubscribe)
    },
    dispatch(name: string, payload: object) {
      for (const [subscriptionId, subscribed] of subscriptions)
        if (subscribed === name) host.notify("events.dispatch", { subscriptionId, name, payload })
    }
  }
}

describe("LEOK-228 SDK consumer examples", () => {
  it("reads typed context/search, exchanges data, receives events and releases subscriptions and app shortcut", async () => {
    const f = fixture()
    const contexts: PluginContext[] = []
    const searches: string[] = []
    const activated: string[] = []
    const example = startCapabilityExample(f.client, {
      onContext: (value) => contexts.push(value),
      onKeyword: (value) => searches.push(value),
      onActivated: (id) => activated.push(id)
    })
    stops.push(example.dispose)
    await example.ready
    expect(contexts[0]).toMatchObject({
      pluginId: manifest.id,
      window: { kind: "main" },
      appearance: { theme: "dark" }
    })
    expect(searches).toEqual(["initial"])
    expect(f.subscriptions.size).toBe(2)
    expect(f.shortcuts.has("example.reverse")).toBe(true)
    await example.setKeyword("from plugin")
    expect(searches).toEqual(["initial", "from plugin"])
    expect(await f.host.call(pluginDefinition.methodNames.reverseData, { text: "A😀中" })).toEqual({
      reversed: "中😀A"
    })
    f.dispatch("search.changed", { keyword: "event" })
    f.host.notify("shortcuts.activated", { id: "example.reverse" })
    f.host.notify("shortcuts.activated", { id: "foreign" })
    await vi.waitFor(() => expect(searches).toContain("event"))
    expect(activated).toEqual(["example.reverse"])
    const context = await f.context()
    f.dispatch("context.changed", { ...context, appearance: { theme: "light" } })
    await vi.waitFor(() => expect(contexts.at(-1)?.appearance.theme).toBe("light"))
    const global = await example.tryGlobalShortcut()
    expect(global).toEqual({ id: "example.global", state: "failed", reason: "PERMISSION_DENIED" })
    expect(f.shortcuts.size).toBe(1)
    await example.dispose()
    expect(f.subscriptions.size).toBe(0)
    expect(f.shortcuts.size).toBe(0)
    await expect(example.setKeyword("closed")).rejects.toThrow("closed")
  })
  it.each([
    { id: "example.reverse", state: "failed", reason: "CONFLICT" },
    { id: "example.reverse", state: "unsupported", reason: "UNSUPPORTED" }
  ] as const)("reports shortcut failure %j instead of assuming success", async (appResult) => {
    const f = fixture({ appResult })
    const results: PluginShortcutResult[] = []
    const example = startCapabilityExample(f.client, { onShortcut: (value) => results.push(value) })
    stops.push(example.dispose)
    await example.ready
    expect(results).toEqual([appResult])
    expect(f.shortcuts.size).toBe(0)
  })
  it("cleans a subscription acquired after the example was stopped", async () => {
    const f = fixture()
    f.pause()
    const example = startCapabilityExample(f.client, {})
    stops.push(example.dispose)
    await vi.waitFor(() => expect(f.waiting).toBe(true))
    await example.dispose()
    f.resume()
    await example.ready
    expect(f.subscriptions.size).toBe(0)
    expect(f.shortcuts.size).toBe(0)
  })
  it("fails explicitly with malformed context or an older/headless host", async () => {
    for (const options of [{ malformedContext: true }, { emptyHost: true }]) {
      const f = fixture(options)
      const example = startCapabilityExample(f.client, {})
      stops.push(example.dispose)
      await expect(example.ready).rejects.toThrow()
      expect(f.subscriptions.size).toBe(0)
      expect(f.shortcuts.size).toBe(0)
    }
  })
  it("enforces SDK keyword bounds and invalidates on session disposal", async () => {
    const f = fixture()
    const example = startCapabilityExample(f.client, {})
    stops.push(example.dispose)
    await example.ready
    await expect(example.setKeyword("中".repeat(1366))).rejects.toThrow("keyword")
    f.client.dispose()
    await vi.waitFor(() => expect(f.subscriptions.size).toBe(0))
    expect(f.shortcuts.size).toBe(0)
    await expect(example.setKeyword("stale")).rejects.toThrow("closed")
  })
  it("keeps same-plugin subscriptions and context isolated across two windows", async () => {
    const f = fixture(),
      g = fixture()
    const left: string[] = [],
      right: string[] = []
    const first = startCapabilityExample(f.client, { onKeyword: (value) => left.push(value) })
    const second = startCapabilityExample(g.client, { onKeyword: (value) => right.push(value) })
    stops.push(first.dispose, second.dispose)
    await Promise.all([first.ready, second.ready])
    f.dispatch("search.changed", { keyword: "only left" })
    await vi.waitFor(() => expect(left).toContain("only left"))
    expect(right).toEqual(["initial"])
    expect((await f.context()).instanceId).not.toBe((await g.context()).instanceId)
  })
  it("surfaces an actual RPC timeout and leaves no business resources", async () => {
    vi.useFakeTimers()
    const f = fixture({ timeoutContext: true })
    const example = startCapabilityExample(f.client, {})
    stops.push(example.dispose)
    await vi.advanceTimersByTimeAsync(10_001)
    await expect(example.ready).rejects.toThrow("timeout")
    expect(f.subscriptions.size).toBe(0)
    expect(f.shortcuts.size).toBe(0)
  })
  it("handles repeated mount/dispose and concurrent data RPC without duplicate listeners", async () => {
    const f = fixture()
    for (let cycle = 0; cycle < 25; cycle++) {
      const example = startCapabilityExample(f.client, {})
      await example.ready
      const inputs = Array.from({ length: 8 }, (_, index) => `cycle ${cycle}, request ${index}`)
      const results = await Promise.all(inputs.map((input) => example.setKeyword(input)))
      expect(results.map((result) => result.keyword)).toEqual(inputs)
      await example.dispose()
      expect(f.subscriptions.size).toBe(0)
      expect(f.shortcuts.size).toBe(0)
    }
    expect(f.clientWindow.listeners.get("message")?.size).toBe(1)
    expect(f.clientWindow.listeners.get("keydown")?.size ?? 0).toBe(0)
  })
})
