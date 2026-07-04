import { BookOpen, Palette, Sparkles, Terminal } from "lucide-react"
import type { Card, Space } from "./types"

export const SEED_SPACES: Space[] = [
  { id: "design", label: "Design refs", icon: Palette },
  { id: "dev", label: "Dev docs", icon: Terminal },
  { id: "prompts", label: "Prompts", icon: Sparkles },
  { id: "reading", label: "Reading", icon: BookOpen },
]

export const SEED_CARDS: Card[] = [
  {
    id: "c_spatial",
    spaceId: "design",
    type: "url",
    title: "Spatial — a digital shoebox for your mind",
    grid: { x: 0, y: 0, w: 2, h: 2 },
    data: { url: "https://www.get-spatial.com", note: "Canvas notes app. duju = this, but bento." },
  },
  {
    id: "c_bento_refs",
    spaceId: "design",
    type: "media",
    title: "Bento layout references",
    grid: { x: 2, y: 0, w: 4, h: 2 },
    data: { meta: "Collection · 12 items", hue: 262 },
  },
  {
    id: "c_beui",
    spaceId: "design",
    type: "url",
    title: "beUI motion components",
    grid: { x: 0, y: 2, w: 2, h: 1 },
    data: { url: "https://beui.dev/components/motion", note: "Dock, morphing modal, toast stack." },
  },
  {
    id: "c_moodboards",
    spaceId: "design",
    type: "folder",
    title: "Moodboards",
    grid: { x: 2, y: 2, w: 2, h: 1 },
    data: { folderPath: "~/Pictures/Moodboards", itemCount: 34 },
  },
  {
    id: "c_wallpaper",
    spaceId: "design",
    type: "media",
    title: "Board wallpaper study",
    grid: { x: 4, y: 2, w: 2, h: 2 },
    data: { meta: "PNG · 2560×1440", hue: 152 },
  },

  {
    id: "c_pbdrift",
    spaceId: "dev",
    type: "url",
    title: "pocketbase_drift — offline-first sync",
    grid: { x: 0, y: 0, w: 2, h: 2 },
    data: { url: "https://pub.dev/packages/pocketbase_drift", note: "Sync layer target for v2." },
  },
  {
    id: "c_roadmap",
    spaceId: "dev",
    type: "note",
    title: "duju v0 roadmap",
    grid: { x: 2, y: 0, w: 2, h: 2 },
    data: {
      markdown:
        "# Ship order\n\n1. Bottom capture dock\n2. Vault + SQLite persistence\n3. Finder drop -> file/media/folder cards\n4. OG metadata fetch for url cards\n\n## Editing model\n\n- Click a title anywhere -> rename inline\n- Click a note or prompt body -> focused view\n- Files and folders only rename",
    },
  },
  {
    id: "c_dujudir",
    spaceId: "dev",
    type: "folder",
    title: "duju",
    grid: { x: 4, y: 0, w: 2, h: 1 },
    data: { folderPath: "~/Projects/duju", itemCount: 128 },
  },
  {
    id: "c_dartfile",
    spaceId: "dev",
    type: "file",
    title: "GridItemMetaData.dart",
    grid: { x: 4, y: 1, w: 2, h: 1 },
    data: { vaultPath: "vault/files/GridItemMetaData.dart", ext: "dart", sizeLabel: "3 KB · Source" },
  },

  {
    id: "c_banana",
    spaceId: "prompts",
    type: "prompt",
    title: "Nano Banana product shot",
    grid: { x: 0, y: 0, w: 2, h: 3 },
    data: {
      model: "nano-banana",
      body: "Studio photo of {product} on brushed steel, 85mm, soft key light from left, deep teal backdrop, subtle film grain, no text, 4:5.",
    },
  },
  {
    id: "c_review",
    spaceId: "prompts",
    type: "prompt",
    title: "Dart code review pass",
    grid: { x: 2, y: 0, w: 2, h: 2 },
    data: {
      model: "claude",
      body: "Review this Dart file for null-safety issues, enum serialization bugs, and copyWith fields that silently drop state. Output a numbered patch list.",
    },
  },
  {
    id: "c_hero",
    spaceId: "prompts",
    type: "prompt",
    title: "Landing page hero rewrite",
    grid: { x: 4, y: 0, w: 2, h: 2 },
    data: {
      model: "claude",
      body: "Rewrite this hero copy in 3 variants: calm/premium, playful, developer-direct. Max 9 words each, no exclamation marks.",
    },
  },

  {
    id: "c_localfirst",
    spaceId: "reading",
    type: "url",
    title: "Local-first software",
    grid: { x: 0, y: 0, w: 2, h: 2 },
    data: { url: "https://www.inkandswitch.com/local-first/", note: "Why the vault should own the data." },
  },
  {
    id: "c_clipidea",
    spaceId: "reading",
    type: "note",
    title: "Clipping idea",
    grid: { x: 2, y: 0, w: 2, h: 1 },
    data: {
      markdown:
        "Web clips as screenshots > live embeds for a shoebox.\n\nSnapshot into the vault:\n- full-page PNG\n- keep the source url\n- OCR later for search",
    },
  },
]
