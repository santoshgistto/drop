import { Folder } from "lucide-react"
import type { Card, Space } from "./types"

export const BOOTSTRAP_SPACE_ID = "inbox"

const HELPER_NOTE_MARKDOWN =
  "# Start here\n\n- Press Cmd+N for quick capture.\n- Press Cmd+K to jump to cards, spaces, and actions.\n- Paste anywhere to save a link or note.\n- Use the dock below to add links, notes, prompts, or files."

export function createBootstrapSpaces(): Space[] {
  return [{ id: BOOTSTRAP_SPACE_ID, label: "My Drop", icon: Folder }]
}

export function createBootstrapCards(): Card[] {
  return [
    {
      id: "card_welcome",
      spaceId: BOOTSTRAP_SPACE_ID,
      type: "note",
      title: "Start here",
      grid: { x: 0, y: 0, w: 4, h: 4 },
      data: { markdown: HELPER_NOTE_MARKDOWN },
    },
    {
      id: "card_seed_video",
      spaceId: BOOTSTRAP_SPACE_ID,
      type: "url",
      title: "Seed flow video",
      grid: { x: 4, y: 0, w: 4, h: 3 },
      data: {
        url: "https://www.youtube.com/watch?v=AAhIn2nLF0k",
        note: "",
      },
    },
  ]
}

export function createBootstrapBoard() {
  return {
    spaces: createBootstrapSpaces(),
    cards: createBootstrapCards(),
    spaceId: BOOTSTRAP_SPACE_ID,
  }
}
