import { pluginDefinition } from "../../plugin.config"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createPluginClient } from "@ipa/plugin-sdk"
import { detachPluginWindow, initPlugin, pluginState, setHostKeyword } from "../plugin"

vi.mock("@ipa/plugin-sdk", () => ({ createPluginClient: vi.fn() }))
const sdk = vi.mocked(createPluginClient)
const parentDescriptor = Object.getOwnPropertyDescriptor(window, "parent")!
let stop: (() => void) | undefined
function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}
function connection() {
  const ready = deferred<{
    protocol: 1
    pluginId: string
    instanceId: string
    documentId: string
    methods: string[]
  }>()
  const dispose = vi.fn()
  const unsubscribe = vi.fn()
  const call = vi.fn().mockResolvedValue({ keyword: "updated" })
  return {
    ready,
    dispose,
    unsubscribe,
    call,
    peer: {
      ready: ready.promise,
      call,
      notify: vi.fn(),
      on: vi.fn().mockReturnValue(unsubscribe),
      dispose
    }
  }
}
beforeEach(() => {
  sdk.mockReset()
  pluginState.value.hostResult = ""
  pluginState.value.error = ""
  Object.defineProperty(window, "parent", { value: {}, configurable: true })
})
afterEach(() => {
  stop?.()
  stop = undefined
  Object.defineProperty(window, "parent", parentDescriptor)
})
function connected(c: ReturnType<typeof connection>) {
  c.ready.resolve({
    protocol: 1,
    pluginId: pluginDefinition.id,
    instanceId: "session",
    documentId: "document",
    methods: []
  })
  return Promise.resolve()
}

describe("template SDK lifecycle", () => {
  it("keeps standalone preview local and reports unavailable host actions", async () => {
    Object.defineProperty(window, "parent", { value: window, configurable: true })
    stop = initPlugin()
    await setHostKeyword("preview")
    expect(sdk).not.toHaveBeenCalled()
    expect(pluginState.value.connection).toBe("standalone")
    expect(pluginState.value.error).toContain("IPA")
  })
  it("waits for readiness and exposes both plugin methods and host requests", async () => {
    const c = connection()
    sdk.mockReturnValue(c.peer)
    stop = initPlugin()
    expect(pluginState.value.connection).toBe("connecting")
    await setHostKeyword("early")
    expect(c.call).not.toHaveBeenCalled()
    await connected(c)
    await setHostKeyword("updated")
    expect(c.call).toHaveBeenCalledWith("search.setKeyword", { keyword: "updated" })
    expect(pluginState.value.hostResult).toContain("updated")
    await detachPluginWindow()
    expect(c.call).toHaveBeenCalledWith("window.detach", {})
    expect(sdk.mock.calls[0][0].methods).toHaveProperty([pluginDefinition.methodNames.ping])
    stop()
    stop()
    expect(c.dispose).toHaveBeenCalledOnce()
    expect(c.unsubscribe).toHaveBeenCalledTimes(2)
  })
  it("discards host results that finish after the plugin is closed", async () => {
    const c = connection()
    const request = deferred<unknown>()
    c.call.mockReturnValue(request.promise)
    sdk.mockReturnValue(c.peer)
    stop = initPlugin()
    await connected(c)
    const pending = setHostKeyword("late")
    stop()
    request.resolve({ keyword: "late" })
    await pending
    expect(pluginState.value.connection).toBe("closed")
    expect(pluginState.value.hostResult).toBe("")
  })
})
