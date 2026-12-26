import { readFileSync, writeFileSync } from "node:fs"
import { pluginDefinition } from "../plugin.config.ts"

const path = new URL("../package.json", import.meta.url)
const pkg = JSON.parse(readFileSync(path, "utf8"))
pkg.name = `@ipa-plugin/${pluginDefinition.id}`
pkg.version = pluginDefinition.meta.version
writeFileSync(path, JSON.stringify(pkg, null, 2) + "\n")
