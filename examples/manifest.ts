import type { PluginAction, PluginManifest, PluginMethods } from "@ipa/plugin-sdk"
import { createPluginManifest } from "../plugin.config"
import { pluginMethods } from "../src/plugin-methods"

/** Same object used to generate meta.json; requires LEOK-228 SDK declarations. */
export const manifest = createPluginManifest() satisfies PluginManifest<keyof typeof pluginMethods>

export const actions: PluginAction[] = manifest.actions
export const methods: PluginMethods = pluginMethods
