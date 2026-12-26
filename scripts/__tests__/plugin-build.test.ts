// @vitest-environment node
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { execFileSync } from "node:child_process"
import { afterEach, describe, expect, it } from "vitest"
import { packagePlugin, validatePluginDefinition } from "../plugin-build"
import { createPluginManifest, pluginDefinition } from "../../plugin.config"

const definition = () => ({
  id: "demo",
  methodNames: { ping: "ping", reverse: "reverseData" },
  meta: {
    name: "demo",
    author: "IPA",
    description: "SDK 示例",
    version: "0.0.1",
    tags: [],
    actions: [{ id: "reverse", name: "反转", icon: "", method: "reverseData" }]
  }
})
const pkg = { name: "@ipa-plugin/demo", version: "0.0.1" }
const validate = (value: unknown, methods = ["ping", "reverseData"]) =>
  validatePluginDefinition(value, pkg, methods)
const roots: string[] = []
afterEach(() => roots.splice(0).forEach((path) => rmSync(path, { recursive: true, force: true })))

describe("plugin declaration validation", () => {
  it.each([{ actions: undefined }, { actions: [] }])(
    "generates an empty toolbar for $actions",
    ({ actions }) => {
      const value = {
        ...pluginDefinition,
        meta: { ...pluginDefinition.meta, actions }
      }
      validatePluginDefinition(
        value,
        {
          name: `@ipa-plugin/${value.id}`,
          version: value.meta.version
        },
        Object.values(value.methodNames)
      )
      expect(createPluginManifest(value).actions).toEqual([])
    }
  )
  it("resolves package action icons to the plugin protocol for the host UI", () => {
    const value = {
      ...pluginDefinition,
      meta: {
        ...pluginDefinition.meta,
        actions: [{ id: "reverse", name: "反转", icon: "icons/reverse.svg" }]
      }
    }
    expect(createPluginManifest(value)).toMatchObject({
      id: value.id,
      actions: [
        { ...value.meta.actions[0], icon: `ipa-plugin://localhost/${value.id}/icons/reverse.svg` }
      ]
    })
  })
  it("accepts legacy event actions without a method and validates explicitly supplied methods", () => {
    const legacy = { id: "legacy", name: "传统事件", icon: "" }
    expect(() =>
      validate({ ...definition(), meta: { ...definition().meta, actions: [legacy] } })
    ).not.toThrow()
    for (const method of ["", " ", null, undefined, 42]) {
      expect(() =>
        validate({
          ...definition(),
          meta: { ...definition().meta, actions: [{ ...legacy, method }] }
        })
      ).toThrow("method")
    }
  })
  it("accepts RPC-only plugins and existing IDs containing dots/underscores", () => {
    expect(() => validate(definition())).not.toThrow()
    const value = definition()
    value.id = "demo.v1_test"
    expect(() =>
      validatePluginDefinition(value, { ...pkg, name: "@ipa-plugin/demo.v1_test" }, [
        "ping",
        "reverseData"
      ])
    ).not.toThrow()
  })
  it.each([
    "",
    " ",
    "../demo",
    "-demo",
    "a/b",
    "a\\b",
    "%2e%2e",
    "https:x",
    ".",
    "..",
    "demo?x",
    "demo#x"
  ])("rejects unsafe ID %j", (id) => {
    expect(() => validate({ ...definition(), id })).toThrow()
  })
  it.each(["name", "author", "description", "version"])("requires metadata %s", (field) => {
    expect(() =>
      validate({ ...definition(), meta: { ...definition().meta, [field]: " " } })
    ).toThrow(field)
  })
  it("rejects mismatched identity, version, unknown methods and duplicates", () => {
    expect(() =>
      validatePluginDefinition(definition(), { ...pkg, name: "wrong" }, ["ping", "reverseData"])
    ).toThrow("name")
    expect(() =>
      validatePluginDefinition(definition(), { ...pkg, version: "9" }, ["ping", "reverseData"])
    ).toThrow("version")
    expect(() => validate(definition(), ["ping"])).toThrow("method")
    expect(() => validate({ ...definition(), methodNames: { a: "ping", b: "ping" } })).toThrow(
      "duplicate"
    )
    expect(() =>
      validate({
        ...definition(),
        meta: {
          ...definition().meta,
          actions: [definition().meta.actions[0], definition().meta.actions[0]]
        }
      })
    ).toThrow("duplicate")
    expect(() =>
      validate({
        ...definition(),
        meta: { ...definition().meta, intent_filters: [{ action: "edit" }, { action: "edit" }] }
      })
    ).toThrow("duplicate")
  })
  it.each([
    "../icon.svg",
    "/icon.svg",
    "https://site/icon.svg",
    "%2e%2e/icon.svg",
    "a\\icon.svg",
    "a//icon.svg"
  ])("rejects unsafe asset path %s", (icon) => {
    expect(() =>
      validate({
        ...definition(),
        meta: { ...definition().meta, actions: [{ ...definition().meta.actions[0], icon }] }
      })
    ).toThrow("path")
  })
})

describe("IPA install archive", () => {
  function fixture() {
    const root = mkdtempSync(join(tmpdir(), "ipa-template-"))
    roots.push(root)
    mkdirSync(join(root, "demo", "assets"), { recursive: true })
    writeFileSync(
      join(root, "demo", "index.html"),
      '<script type="module" src="ipa-plugin://localhost/demo/assets/app.js"></script>'
    )
    writeFileSync(
      join(root, "demo", "meta.json"),
      JSON.stringify({ ...definition().meta, id: "demo" })
    )
    writeFileSync(join(root, "demo", "favicon.ico"), "icon")
    writeFileSync(join(root, "demo", "assets", "app.js"), "export const example = true")
    return root
  }
  it("creates a single ID directory and verifies extracted files byte for byte", () => {
    const root = fixture()
    const zip = packagePlugin(root, "demo")
    expect(zip).toBe(join(root, "demo.zip"))
    const names = execFileSync("unzip", ["-Z1", zip], { encoding: "utf8" }).trim().split("\n")
    expect(names).toContain("demo/index.html")
    expect(names).toContain("demo/meta.json")
    expect(names.every((name) => name.startsWith("demo/"))).toBe(true)
    execFileSync("unzip", ["-q", zip, "-d", join(root, "installed")])
    expect(readFileSync(join(root, "installed/demo/assets/app.js"), "utf8")).toBe(
      "export const example = true"
    )
  })
  it("accepts Vite origin-relative assets and rejects another plugin's path", () => {
    const root = fixture()
    writeFileSync(
      join(root, "demo/index.html"),
      '<script type="module" src="/demo/assets/app.js"></script>'
    )
    expect(() => packagePlugin(root, "demo")).not.toThrow()
    writeFileSync(
      join(root, "demo/index.html"),
      '<script type="module" src="/other/assets/app.js"></script>'
    )
    expect(() => packagePlugin(root, "demo")).toThrow("URL")
  })
  it("checks packaged action icon URLs against this plugin's extracted assets", () => {
    const root = fixture()
    const meta = {
      ...definition().meta,
      id: "demo",
      actions: [
        { ...definition().meta.actions[0], icon: "ipa-plugin://localhost/demo/assets/action.svg" }
      ]
    }
    writeFileSync(join(root, "demo/meta.json"), JSON.stringify(meta))
    writeFileSync(join(root, "demo/assets/action.svg"), "<svg/>")
    expect(() => packagePlugin(root, "demo")).not.toThrow()
    meta.actions[0].icon = "ipa-plugin://localhost/other/assets/action.svg"
    writeFileSync(join(root, "demo/meta.json"), JSON.stringify(meta))
    expect(() => packagePlugin(root, "demo")).toThrow("path")
  })
  it.each(["index.html", "meta.json", "favicon.ico", "assets/app.js"])(
    "fails for missing %s",
    (path) => {
      const root = fixture()
      rmSync(join(root, "demo", path))
      expect(() => packagePlugin(root, "demo")).toThrow()
    }
  )
  it("rejects symbolic links and development files", () => {
    const root = fixture()
    symlinkSync(join(root, "demo/index.html"), join(root, "demo/linked.html"))
    expect(() => packagePlugin(root, "demo")).toThrow("symbolic")
    rmSync(join(root, "demo/linked.html"))
    writeFileSync(join(root, "demo/mock.html"), "dev")
    expect(() => packagePlugin(root, "demo")).toThrow("development")
  })
})
