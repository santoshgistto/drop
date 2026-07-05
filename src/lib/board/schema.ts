import { z } from "zod"

/**
 * On-disk vault format — PLAN.md "Vault on disk".
 * Markdown for prose (notes, prompts), JSON for structure (spaces, layout).
 * This module is imported by BOTH the main process and the renderer,
 * so it must stay free of Electron, React, and lucide imports.
 */

export const VAULT_VERSION = 1

export const gridPosSchema = z.object({
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  w: z.number().int().min(1),
  h: z.number().int().min(1),
})

const base = {
  id: z.string().min(1),
  title: z.string(),
  grid: gridPosSchema,
}

/** Cards as they appear inside space.json. Note/prompt bodies live in .md files, not here. */
export const serializedCardSchema = z.discriminatedUnion("type", [
  z.object({ ...base, type: z.literal("url"), data: z.object({ url: z.string(), note: z.string().optional(), description: z.string().optional(), favicon: z.string().optional(), clip: z.string().optional(), clipFocus: z.number().min(0).max(100).optional(), clipTakenAt: z.string().optional() }) }),
  z.object({ ...base, type: z.literal("note"), data: z.object({ file: z.string() }) }),
  z.object({
    ...base,
    type: z.literal("prompt"),
    data: z.object({ file: z.string(), model: z.string(), tags: z.array(z.string()).optional() }),
  }),
  z.object({
    ...base,
    type: z.literal("file"),
    data: z.object({ vaultPath: z.string(), ext: z.string(), sizeLabel: z.string() }),
  }),
  z.object({
    ...base,
    type: z.literal("media"),
    data: z.object({ meta: z.string(), hue: z.number(), vaultPath: z.string().optional(), thumb: z.string().optional(), width: z.number().optional(), height: z.number().optional(), focusX: z.number().min(0).max(100).optional(), focusY: z.number().min(0).max(100).optional() }),
  }),
  z.object({
    ...base,
    type: z.literal("folder"),
    data: z.object({ folderPath: z.string(), itemCount: z.number().int() }),
  }),
])
export type SerializedCard = z.infer<typeof serializedCardSchema>

export const spaceFileSchema = z.object({
  version: z.number().default(VAULT_VERSION),
  cards: z.array(serializedCardSchema),
})
export type SpaceFile = z.infer<typeof spaceFileSchema>

export const spaceMetaSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  /** lucide icon name, mapped to a component in the renderer */
  icon: z.string().default("layout-grid"),
  bgColor: z.string().optional(),
  gap: z.number().optional(),
  cardRadius: z.number().optional(),
})
export type SpaceMeta = z.infer<typeof spaceMetaSchema>

export const vaultIndexSchema = z.object({
  version: z.number().default(VAULT_VERSION),
  name: z.string().default("duju"),
  spaces: z.array(spaceMetaSchema),
})
export type VaultIndex = z.infer<typeof vaultIndexSchema>

/** Frontmatter carried by every note/prompt .md file in the vault. */
export const mdFrontmatterSchema = z.object({
  id: z.string().min(1),
  title: z.string().default(""),
  type: z.enum(["note", "prompt"]),
  model: z.string().optional(),
  tags: z.array(z.string()).optional(),
  updated: z.string().optional(),
})
export type MdFrontmatter = z.infer<typeof mdFrontmatterSchema>

/** What crosses the IPC boundary: structure + md bodies joined back together. */
export interface VaultCardContent {
  /** markdown body for note cards, prompt body for prompt cards, keyed by card id */
  [cardId: string]: string
}

export interface VaultSpaceSnapshot {
  meta: SpaceMeta
  cards: SerializedCard[]
  content: VaultCardContent
}

export interface VaultSnapshot {
  version: number
  name: string
  spaces: VaultSpaceSnapshot[]
}
