import { execFileSync } from "node:child_process"
import { lstatSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import type { Plugin } from "vite"

export function renderPluginTitle(html: string, name: string) {
  return html.replace("__IPA_PLUGIN_TITLE__", () =>
    name.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
  )
}

function record(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error(`${label}: expected object`)
  return value as Record<string, unknown>
}
function required(value: unknown, label: string): asserts value is string {
  if (typeof value !== "string" || !value.trim()) throw new Error(`${label}: required string`)
}
function array(value: unknown, label: string): unknown[] {
  if (!Array.isArray(value)) throw new Error(`${label}: expected array`)
  return value
}
function unique(values: unknown[], label: string) {
  if (new Set(values).size !== values.length) throw new Error(`${label}: duplicate`)
}
function id(value: unknown) {
  required(value, "id")
  // Preserve existing IDs with dots/underscores; never permit URL syntax or traversal.
  if (!/^[a-zA-Z0-9_][a-zA-Z0-9_.-]*$/.test(value) || value.length > 200)
    throw new Error("id: invalid path segment")
}
function assetPath(value: unknown) {
  required(value, "asset path")
  if (
    !/^[a-zA-Z0-9_.-]+(?:\/[a-zA-Z0-9_.-]+)*$/.test(value) ||
    value.split("/").some((part) => part === "." || part === "..")
  )
    throw new Error("asset path: expected safe relative path")
}

export function validatePluginDefinition(
  value: unknown,
  pkg: { name: string; version: string },
  methods: string[]
) {
  const definition = record(value, "plugin")
  id(definition.id)
  const meta = record(definition.meta, "meta")
  for (const field of ["name", "author", "description", "version"]) required(meta[field], field)
  if (pkg.name !== `@ipa-plugin/${definition.id}`)
    throw new Error("package name does not match id; run pnpm configure")
  if (pkg.version !== meta.version)
    throw new Error("package version does not match metadata; run pnpm configure")
  if (meta.id !== undefined && meta.id !== definition.id) throw new Error("metadata id mismatch")
  for (const tag of array(meta.tags, "tags")) required(tag, "tag")
  const names = Object.values(record(definition.methodNames, "methodNames"))
  names.forEach((name) => required(name, "method"))
  unique(names, "method")
  unique(methods, "exposed method")
  if (names.length !== methods.length || names.some((name) => !methods.includes(String(name))))
    throw new Error("declared and exposed method names differ")
  const actions = array(meta.actions ?? [], "actions").map((action) => record(action, "action"))
  for (const action of actions) {
    required(action.id, "action.id")
    required(action.name, "action.name")
    // IPA retains event actions keyed by id when method is omitted.
    if (Object.hasOwn(action, "method")) {
      required(action.method, "action.method")
      if (!methods.includes(action.method))
        throw new Error(`unknown action method: ${action.method}`)
    }
    if (typeof action.icon !== "string") throw new Error("action.icon: expected string")
    if (action.icon) assetPath(action.icon)
  }
  unique(
    actions.map((action) => action.id),
    "action id"
  )
  const filters = array(meta.intent_filters ?? [], "intent_filters").map((filter) =>
    record(filter, "filter")
  )
  for (const filter of filters) {
    required(filter.action, "filter.action")
    if (filter.type !== undefined) required(filter.type, "filter.type")
    if (filter.scheme !== undefined) required(filter.scheme, "filter.scheme")
    if (filter.priority !== undefined && !Number.isInteger(filter.priority))
      throw new Error("filter.priority: expected integer")
  }
  unique(
    filters.map((filter) =>
      JSON.stringify([filter.action, filter.type ?? null, filter.scheme ?? null])
    ),
    "intent filter"
  )
  for (const key of ["icon", "css", "js"]) if (meta[key] !== undefined) assetPath(meta[key])
}

function files(root: string, prefix = ""): string[] {
  return readdirSync(join(root, prefix))
    .flatMap((name) => {
      const path = prefix ? `${prefix}/${name}` : name
      const stat = lstatSync(join(root, path))
      if (stat.isSymbolicLink()) throw new Error(`symbolic link in package: ${path}`)
      if (
        /^(?:mock\.html|dev(?:\/|$)|src(?:\/|$)|node_modules(?:\/|$))/.test(path) ||
        /(?:^|\/)\.env(?:\.|$)/.test(path)
      )
        throw new Error(`development file in package: ${path}`)
      return stat.isDirectory() ? files(root, path) : [path]
    })
    .sort()
}

/** Match IPA install_plugin: extract the ID directory into the plugins collection. */
export function packagePlugin(dist: string, pluginId: string): string {
  id(pluginId)
  const output = resolve(dist)
  const root = join(output, pluginId)
  if (lstatSync(root).isSymbolicLink()) throw new Error("symbolic plugin directory")
  const entries = files(root)
  for (const name of ["index.html", "meta.json", "favicon.ico"])
    if (!entries.includes(name)) throw new Error(`missing package file: ${name}`)
  const meta = record(JSON.parse(readFileSync(join(root, "meta.json"), "utf8")), "meta")
  if (meta.id !== pluginId) throw new Error("package metadata id mismatch")
  const html = readFileSync(join(root, "index.html"), "utf8")
  const bases = [`ipa-plugin://localhost/${pluginId}/`, `/${pluginId}/`]
  for (const [, url] of html.matchAll(/(?:src|href)=["']([^"']+)["']/g)) {
    const base = bases.find((base) => url.startsWith(base))
    if (!base) throw new Error(`unexpected entry asset URL: ${url}`)
    const path = url.slice(base.length)
    assetPath(path)
    if (!entries.includes(path)) throw new Error(`missing entry asset: ${path}`)
  }
  for (const action of array(meta.actions ?? [], "actions")) {
    const icon = record(action, "action").icon
    if (icon) {
      const base = `ipa-plugin://localhost/${pluginId}/`
      if (typeof icon !== "string" || !icon.startsWith(base))
        throw new Error("action icon path is outside this plugin")
      const path = icon.slice(base.length)
      assetPath(path)
      if (!entries.includes(path)) throw new Error(`missing action icon: ${icon}`)
    }
  }
  const archive = join(output, `${pluginId}.zip`)
  // Remove only the reproducible archive, so removed assets cannot survive a rebuild.
  rmSync(archive, { force: true })
  execFileSync("zip", ["-q", "-r", archive, pluginId], { cwd: output })
  const unpacked = mkdtempSync(join(tmpdir(), "ipa-plugin-install-"))
  try {
    execFileSync("unzip", ["-q", archive, "-d", unpacked])
    const installed = join(unpacked, pluginId)
    if (
      JSON.stringify(readdirSync(unpacked)) !== JSON.stringify([pluginId]) ||
      JSON.stringify(files(installed)) !== JSON.stringify(entries)
    )
      throw new Error("archive layout differs from build")
    for (const path of entries)
      if (!readFileSync(join(root, path)).equals(readFileSync(join(installed, path))))
        throw new Error(`archive bytes differ: ${path}`)
  } finally {
    rmSync(unpacked, { recursive: true, force: true })
  }
  return archive
}

export function pluginBuild(
  definition: { id: string; meta: object },
  validate: () => void,
  manifest: () => object
): Plugin {
  let dist = ""
  let failed = false
  return {
    name: "ipa-plugin-package",
    apply: "build",
    buildStart() {
      validate()
      execFileSync("zip", ["-v"], { stdio: "ignore" })
      execFileSync("unzip", ["-v"], { stdio: "ignore" })
    },
    configResolved(config) {
      dist = resolve(config.root, config.build.outDir, "..")
    },
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "meta.json",
        source: JSON.stringify(manifest(), null, 2) + "\n"
      })
    },
    buildEnd(error) {
      failed = Boolean(error)
    },
    closeBundle() {
      if (!failed) packagePlugin(dist, definition.id)
    }
  }
}
