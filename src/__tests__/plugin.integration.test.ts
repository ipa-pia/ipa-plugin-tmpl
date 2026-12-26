import { pluginDefinition } from "../../plugin.config"
import { afterEach, describe, expect, it, vi } from "vitest"
import { createPluginClient, createPluginHost } from "@ipa/plugin-sdk"
import type { IntentFilter } from "@ipa-schema/intent"
import { initPlugin, pluginState, setHostKeyword } from "../plugin"
import { createMockHost } from "../../dev/host"
import { testWindows } from "./windows"

const stops: (() => void)[] = []
afterEach(() => {
  stops
    .splice(0)
    .reverse()
    .forEach((stop) => stop())
  vi.useRealTimers()
})

function setup(filters?: IntentFilter[]) {
  const windows = testWindows()
  const host = createMockHost(
    windows.frame.iframe,
    windows.hostWindow.window,
    windows.clientWindow.origin,
    { id: pluginDefinition.id, name: pluginDefinition.meta.name, intent_filters: filters }
  )
  stops.push(host.dispose)
  stops.push(initPlugin(windows.clientWindow.window))
  return { ...windows, host }
}

describe("template with the actual SDK and mock host", () => {
  it("handshakes, receives search and intent, and returns bidirectional RPC results", async () => {
    const f = setup([{ action: "transform", type: "text/*" }])
    expect(pluginState.value.connection).toBe("connecting")
    await setHostKeyword("too early")
    expect(f.host.state.keyword).toBe("")
    f.frame.load()
    const ready = await f.host.peer.ready
    const { reverseData } = pluginDefinition.methodNames
    expect(ready.methods).toContain(reverseData)
    expect(pluginState.value.connection).toBe("connected")
    expect(f.host.canSendIntent).toBe(true)
    f.host.search("搜索测试")
    f.host.intent("文本")
    await vi.waitFor(() => expect(pluginState.value.keyword).toBe("搜索测试"))
    expect(pluginState.value.lastIntent).toMatchObject({
      action: "transform",
      type: "text/plain",
      extras: { text: "文本" }
    })
    expect(await f.host.peer.call(reverseData)).toEqual({ reversed: "试测索搜" })
    expect(await f.host.peer.call(reverseData, { text: "A😀中" })).toEqual({ reversed: "中😀A" })
    await setHostKeyword("updated")
    expect(f.host.state.keyword).toBe("updated")
    expect(pluginState.value.hostResult).toBe('{"keyword":"updated"}')
    await expect(f.host.peer.call("missing")).rejects.toMatchObject({ code: -32601 })
    await expect(f.host.peer.call(reverseData, { text: 4 })).rejects.toThrow("text")
    f.host.dispose()
    stops.pop()?.()
    expect(f.hostWindow.count).toBe(0)
    expect(f.clientWindow.count).toBe(0)
    expect(f.frame.listeners.size).toBe(0)
  })
  it.each([
    { filters: undefined },
    { filters: [] },
    { filters: [{ action: "edit" }] },
    { filters: [{ action: "transform", type: "image/*" }] },
    { filters: [{ action: "transform", scheme: "file" }] }
  ])(
    "blocks unmatched Intent delivery but keeps RPC available for $filters",
    async ({ filters }) => {
      const f = setup(filters)
      f.frame.load()
      await f.host.peer.ready
      f.host.intent("not allowed")
      // The RPC reply follows the notification in the same SDK connection.
      const result = await f.host.peer.call(pluginDefinition.methodNames.reverseData, {
        text: "abc"
      })
      expect(result).toEqual({ reversed: "cba" })
      expect(pluginState.value.lastIntent).toBeUndefined()
      expect(f.host.canSendIntent).toBe(false)
    }
  )
  it("reports a rejected host action and closes all listeners on pagehide", async () => {
    const f = setup()
    f.frame.load()
    await f.host.peer.ready
    await setHostKeyword("x".repeat(4097))
    expect(pluginState.value.error).toContain("keyword")
    expect(f.host.state.keyword).toBe("")
    f.clientWindow.hide()
    expect(pluginState.value.connection).toBe("closed")
    expect(f.clientWindow.count).toBe(0)
  })
  it("reports handshake failure without fabricating a host", async () => {
    vi.useFakeTimers()
    const f = setup()
    await vi.advanceTimersByTimeAsync(10_001)
    expect(pluginState.value.connection).toBe("error")
    expect(pluginState.value.error).toContain("宿主")
    expect(f.host.state.keyword).toBe("")
  })
  it("reinitializes with a fresh document and does not retain search handlers", async () => {
    const f = setup()
    f.frame.load()
    const first = await f.host.peer.ready
    stops.push(initPlugin(f.clientWindow.window))
    f.frame.load()
    const next = await f.host.peer.ready
    expect(next.documentId).not.toBe(first.documentId)
    f.host.search("new document")
    await vi.waitFor(() => expect(pluginState.value.keyword).toBe("new document"))
    expect(f.clientWindow.listeners.get("message")?.size).toBe(1)
  })
  it("does not share a mock host search or notifications with another iframe", async () => {
    const f = setup()
    const other = testWindows()
    const host = createMockHost(
      other.frame.iframe,
      other.hostWindow.window,
      other.clientWindow.origin
    )
    const client = createPluginClient({
      pluginId: pluginDefinition.id,
      methods: {},
      window: other.clientWindow.window
    })
    stops.push(host.dispose, client.dispose)
    f.frame.load()
    other.frame.load()
    await Promise.all([host.peer.ready, f.host.peer.ready])
    await client.call("search.setKeyword", { keyword: "other" })
    expect(host.state.keyword).toBe("other")
    expect(f.host.state.keyword).toBe("")
    expect(pluginState.value.keyword).toBe("")
  })
  it("ignores a real RPC response finishing after disposal", async () => {
    const f = testWindows()
    let finish!: (value: unknown) => void
    let entered!: () => void
    const started = new Promise<void>((resolve) => {
      entered = resolve
    })
    const host = createPluginHost({
      iframe: f.frame.iframe,
      window: f.hostWindow.window,
      pluginId: pluginDefinition.id,
      origin: f.clientWindow.origin,
      hostMethods: {
        "search.setKeyword": () => {
          entered()
          return new Promise((resolve) => {
            finish = resolve
          })
        }
      }
    })
    stops.push(host.dispose)
    const stop = initPlugin(f.clientWindow.window)
    stops.push(stop)
    f.frame.load()
    await host.ready
    const pending = setHostKeyword("late")
    await started
    stop()
    finish({ keyword: "late" })
    await pending
    expect(pluginState.value.hostResult).toBe("")
    expect(pluginState.value.connection).toBe("closed")
  })
})
