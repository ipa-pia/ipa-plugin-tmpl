// @vitest-environment node
import { fileURLToPath } from "node:url"
import { build } from "vite"
import tailwindcss from "@tailwindcss/vite"
import { expect, it } from "vitest"

it("builds app utilities without scanning the development mock page", async () => {
  const result = await build({
    configFile: false,
    logLevel: "silent",
    plugins: [tailwindcss()],
    build: {
      write: false,
      rollupOptions: {
        input: fileURLToPath(new URL("../../src/assets/tailwind.css", import.meta.url))
      }
    }
  })
  const bundles = Array.isArray(result) ? result : "output" in result ? [result] : []
  const css = bundles
    .flatMap((bundle) => bundle.output)
    .filter((item) => item.type === "asset" && item.fileName.endsWith(".css"))
    .map((item) => (item.type === "asset" ? String(item.source) : ""))
    .join("\n")
  expect(css).toContain("flex-direction:column")
  expect(css).not.toContain("70vh")
})
