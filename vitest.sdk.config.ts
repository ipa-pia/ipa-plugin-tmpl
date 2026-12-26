import { resolve } from "node:path"
import { defineConfig } from "vitest/config"

export default defineConfig({
  resolve: process.env.IPA_SDK_PACKAGE
    ? {
        alias: { "@ipa/plugin-sdk": resolve(process.env.IPA_SDK_PACKAGE, "dist/esm/index.js") }
      }
    : {},
  test: { environment: "node", include: ["examples/**/*.test.ts"] }
})
