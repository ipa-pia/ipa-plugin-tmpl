/** Window transport double only: all handshake/RPC messages belong to the real SDK.
 * Based on IPA packages/plugin-sdk/tests/plugin/bridge.test.ts (ac1ce9b).
 */
type Listener = (event: MessageEvent) => void
export class TestWindow {
  readonly listeners = new Map<string, Set<Listener>>()
  other!: TestWindow
  parent!: TestWindow
  readonly location: { origin: string }
  constructor(readonly origin: string) {
    this.location = { origin }
  }
  addEventListener(type: string, listener: Listener) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set())
    this.listeners.get(type)!.add(listener)
  }
  removeEventListener(type: string, listener: Listener) {
    this.listeners.get(type)?.delete(listener)
  }
  postMessage(data: unknown, targetOrigin: string) {
    if (targetOrigin !== this.origin) return
    const cloned = structuredClone(data)
    queueMicrotask(() => {
      for (const listener of this.listeners.get("message") ?? [])
        listener({
          data: cloned,
          origin: this.other.origin,
          source: this.other
        } as unknown as MessageEvent)
    })
  }
  hide() {
    for (const listener of this.listeners.get("pagehide") ?? []) listener({} as MessageEvent)
  }
  get count() {
    return [...this.listeners.values()].reduce((total, set) => total + set.size, 0)
  }
  get window() {
    return this as unknown as Window
  }
}
export class TestFrame {
  readonly listeners = new Set<() => void>()
  constructor(readonly contentWindow: TestWindow) {}
  addEventListener(_type: string, listener: () => void) {
    this.listeners.add(listener)
  }
  removeEventListener(_type: string, listener: () => void) {
    this.listeners.delete(listener)
  }
  load() {
    for (const listener of this.listeners) listener()
  }
  get iframe() {
    return this as unknown as HTMLIFrameElement
  }
}
export function testWindows() {
  const hostWindow = new TestWindow("http://localhost:1420")
  const clientWindow = new TestWindow("ipa-plugin://localhost")
  hostWindow.other = clientWindow
  hostWindow.parent = hostWindow
  clientWindow.other = hostWindow
  clientWindow.parent = hostWindow
  return { hostWindow, clientWindow, frame: new TestFrame(clientWindow) }
}
