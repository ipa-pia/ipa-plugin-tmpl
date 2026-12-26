import ts from "typescript"
import { resolve } from "node:path"

const config = ts.readConfigFile("tsconfig.sdk.json", ts.sys.readFile)
if (config.error) throw new Error(ts.flattenDiagnosticMessageText(config.error.messageText, "\n"))
const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, process.cwd())
// Explicit offline acceptance against a separately built SDK, without replacing
// any shared node_modules symlink or importing private SDK sources.
if (process.env.IPA_SDK_PACKAGE) {
  parsed.options.paths = {
    ...parsed.options.paths,
    "@ipa/plugin-sdk": [resolve(process.env.IPA_SDK_PACKAGE, "dist/types/index.d.ts")]
  }
}
const program = ts.createProgram(parsed.fileNames, { ...parsed.options, noEmit: true })
const errors = [...parsed.errors, ...ts.getPreEmitDiagnostics(program)]
if (errors.length) {
  process.stderr.write(
    ts.formatDiagnosticsWithColorAndContext(errors, {
      getCurrentDirectory: ts.sys.getCurrentDirectory,
      getCanonicalFileName: (file) => file,
      getNewLine: () => "\n"
    })
  )
  process.exitCode = 1
} else {
  process.stdout.write("SDK manifest and capability examples: type check passed\n")
}
