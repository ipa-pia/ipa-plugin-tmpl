import { expect, it, vi } from "vitest"
import { initPlugin, pluginState } from "../src/plugin"
import { createMockHost } from "../dev/host"
import { testWindows } from "../src/__tests__/windows"

it("closes template state and listeners when the newer SDK reports session end", async () => {
  const f = testWindows()
  const host = createMockHost(f.frame.iframe, f.hostWindow.window, f.clientWindow.origin)
  const stop = initPlugin(f.clientWindow.window)
  try {
    f.frame.load()
    await host.peer.ready
    expect(pluginState.value.connection).toBe("connected")
    host.dispose()
    await vi.waitFor(() => expect(pluginState.value.connection).toBe("closed"))
    expect(f.clientWindow.count).toBe(0)
  } finally {
    stop()
    host.dispose()
  }
})
