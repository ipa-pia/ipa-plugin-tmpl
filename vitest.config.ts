import { fileURLToPath } from "node:url"
import { mergeConfig } from "vite"
import { configDefaults, defineConfig } from "vitest/config"
import viteConfig from "./vite.config"

export default mergeConfig(
  viteConfig({ command: "serve", mode: "test" }),
  defineConfig({
    test: {
      environment: "jsdom",
      include: ["src/**/__tests__/*.test.ts", "scripts/__tests__/*.test.ts"],
      exclude: [...configDefaults.exclude, "e2e/*"],
      root: fileURLToPath(new URL("./", import.meta.url))
    }
  })
)
