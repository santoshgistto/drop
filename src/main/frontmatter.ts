import YAML from "yaml"

/**
 * Minimal YAML-frontmatter codec for vault .md files.
 * Same on-disk format as Obsidian (and gray-matter, which it replaces):
 *
 *   ---
 *   key: value
 *   ---
 *   body…
 *
 * Kept deliberately tiny — parse never throws (malformed frontmatter degrades
 * to an empty data object with the raw text preserved as body), because a
 * hand-edited vault file must never take down a save/load cycle.
 */

export interface FrontmatterFile {
  data: Record<string, unknown>
  content: string
}

const OPEN = /^---\r?\n/
const CLOSE = /\r?\n---(\r?\n|$)/

export function parseFrontmatter(raw: string): FrontmatterFile {
  if (!OPEN.test(raw)) return { data: {}, content: raw }

  const afterOpen = raw.replace(OPEN, "")
  const close = afterOpen.match(CLOSE)
  if (!close || close.index === undefined) return { data: {}, content: raw }

  const yamlBlock = afterOpen.slice(0, close.index)
  const content = afterOpen.slice(close.index + close[0].length)

  try {
    const parsed = YAML.parse(yamlBlock)
    const data =
      parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : {}
    return { data, content }
  } catch {
    return { data: {}, content: raw }
  }
}

export function stringifyFrontmatter(body: string, data: Record<string, unknown>): string {
  const yamlBlock = YAML.stringify(data).trimEnd()
  const normalizedBody = body.replace(/\n+$/, "")
  return `---\n${yamlBlock}\n---\n${normalizedBody}\n`
}
