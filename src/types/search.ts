/*
 * @Author: leoking
 * @Date: 2023-05-23 14:46:50
 * @LastEditTime: 2025-06-04 19:31:18
 * @LastEditors: leoking
 * @Description:
 */

export type PluginItem = {
  id: string
  name: string
  author: string
  version?: string
  description: string
  icon: string
  tags: string[]
  search_scopes?: unknown[]
  actions?: unknown[]
}

export type SearchItem = PluginItem & {
  item_type: number
}

export type SearchRequest = {
  keyword: string
  plugin?: SearchItem | PluginItem
  types: string[]
}

export type SearchEvent = {
  event: "search"
  data: SearchRequest
}
