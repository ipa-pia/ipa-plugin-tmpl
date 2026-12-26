import type { RpcHandler } from "@ipa/plugin-sdk"
import { pluginDefinition } from "../plugin.config"

const names = pluginDefinition.methodNames
export function createPluginMethods(getKeyword: () => string = () => "") {
  return {
    [names.ping]: () => ({ pong: true, time: Date.now() }),
    [names.reverseData]: (params?: Record<string, unknown>) => {
      if (params?.text !== undefined && typeof params.text !== "string")
        throw new Error("text 必须为字符串")
      return {
        reversed: [...(typeof params?.text === "string" ? params.text : getKeyword())]
          .reverse()
          .join("")
      }
    }
  } satisfies Record<(typeof names)[keyof typeof names], RpcHandler>
}

export const pluginMethods = createPluginMethods()
