import { readFileSync } from "node:fs"
import { expect, it } from "vitest"
import { renderPluginTitle } from "../plugin-build"

it("uses the configured plugin name as literal title text and leaves mock pages alone", () => {
  const entry = readFileSync("index.html", "utf8")
  const mock = readFileSync("mock.html", "utf8")
  const name = "笔记 & <收藏> $& </title><script>example()</script>"
  const html = renderPluginTitle(entry, name)
  const parsed = new DOMParser().parseFromString(html, "text/html")
  expect(parsed.title).toBe(name)
  expect(html).not.toContain("<script>example()")
  expect(renderPluginTitle(mock, name)).toBe(mock)
})
