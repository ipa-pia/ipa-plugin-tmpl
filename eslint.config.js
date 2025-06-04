import globals from "globals"
import pluginJs from "@eslint/js"
import tseslint from "typescript-eslint"
import pluginVue from "eslint-plugin-vue"
import autoImport from "./.eslintrc-auto-import.js"
import eslintPluginPrettierRecommended from "eslint-plugin-prettier/recommended"
import { defineConfig } from "eslint/config"

/** @type {import('eslint').Linter.Config[]} */
export default defineConfig([
  {
    languageOptions: {
      globals: { ...globals.browser, ...globals.node, ...autoImport.globals }
    }
  },
  {
    languageOptions: { parserOptions: { parser: tseslint.parser } }
  },
  { files: ["**/*.vue"], extends: [pluginVue.configs["flat/essential"]] },
  { files: ["**/*.js"], extends: [pluginJs.configs.recommended] },
  { files: ["**/*.ts"], extends: [tseslint.configs.recommended] },
  {
    files: ["**/*.{js,mjs,cjs,ts,vue}"],
    extends: [eslintPluginPrettierRecommended]
  },
  { ignores: ["dist", ".eslintrc-auto-import.js", "lib", "src-tauri", "demo"] },
  { files: ["**/*.vue"], rules: { "vue/multi-word-component-names": "warn" } }
])
