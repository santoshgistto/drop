import { Fragment, useMemo } from "react"
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { useBoard } from "@/store/board"

/**
 * Read-only markdown for note card faces. Deliberately tiny: no Milkdown on
 * the board (dozens of instances), no dangerouslySetInnerHTML — a line-based
 * pass building React nodes for the handful of constructs a glanceable
 * preview needs. The editor remains the source of truth for full fidelity.
 *
 * Wikilinks resolve live against the store (title + dead state) and clicking
 * a chip jumps to the referenced card without opening the note.
 */

/* ---------------------------------------------------------------- inline */

// One pass, first-match-wins: code span | wikilink | bold | italic | md link.
const INLINE =
  /(`[^`\n]+`)|(\[\[[^\][|\n]+(?:\|[^\][\n]+)?\]\])|(\*\*[^*\n]+\*\*)|(\*[^*\n]+\*)|(\[[^\]\n]+\]\([^)\n]+\))/g

const WIKI = /^\[\[([^\][|\n]+)(?:\|([^\][\n]+))?\]\]$/

function WikiChip({ raw }: { raw: string }) {
  const m = raw.match(WIKI)
  const id = m?.[1]?.trim() ?? ""
  const cards = useBoard((s) => s.cards)
  const setSpace = useBoard((s) => s.setSpace)
  const setFocused = useBoard((s) => s.setFocused)
  const target = cards.find((c) => c.id === id)
  const label = target ? target.title || "Untitled" : (m?.[2] ?? id)

  return (
    <button
      type="button"
      onClick={(e) => {
        if (!target) return
        e.stopPropagation() // don't open this note — jump to the referenced card
        setSpace(target.spaceId)
        setFocused(target.id)
      }}
      className={cn(
        "inline rounded-[5px] border px-1 py-px align-baseline text-[11px] font-medium",
        target
          ? "cursor-pointer border-primary/30 bg-primary/10 text-primary"
          : "cursor-default border-border bg-muted text-muted-foreground line-through",
      )}
    >
      {label}
    </button>
  )
}

function renderInline(text: string): ReactNode[] {
  const out: ReactNode[] = []
  let last = 0
  let key = 0
  for (const m of text.matchAll(INLINE)) {
    const i = m.index ?? 0
    if (i > last) out.push(text.slice(last, i))
    const [raw, code, wiki, bold, italic, link] = m
    if (code) {
      out.push(
        <code key={key++} className="rounded bg-background/60 px-1 font-mono text-[11px]">
          {code.slice(1, -1)}
        </code>,
      )
    } else if (wiki) {
      out.push(<WikiChip key={key++} raw={wiki} />)
    } else if (bold) {
      out.push(
        <strong key={key++} className="font-semibold text-foreground/80">
          {bold.slice(2, -2)}
        </strong>,
      )
    } else if (italic) {
      out.push(<em key={key++}>{italic.slice(1, -1)}</em>)
    } else if (link) {
      // preview shows the label; the live href belongs to the editor
      out.push(
        <span key={key++} className="text-primary/80 underline decoration-primary/30">
          {link.slice(1, link.indexOf("]"))}
        </span>,
      )
    } else {
      out.push(raw)
    }
    last = i + raw.length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

/* ---------------------------------------------------------------- blocks */

interface Block {
  kind: "h" | "p" | "li" | "task" | "quote" | "code" | "hr"
  depth?: number
  checked?: boolean
  text: string
}

function parseBlocks(markdown: string, maxBlocks: number): Block[] {
  const blocks: Block[] = []
  const lines = markdown.split("\n")
  let inFence = false
  let fence: string[] = []

  for (const line of lines) {
    if (blocks.length >= maxBlocks) break

    if (/^```/.test(line.trim())) {
      if (inFence) {
        blocks.push({ kind: "code", text: fence.join("\n") })
        fence = []
      }
      inFence = !inFence
      continue
    }
    if (inFence) {
      fence.push(line)
      continue
    }

    const t = line.trim()
    if (!t) continue
    const h = t.match(/^(#{1,4})\s+(.*)/)
    if (h) {
      blocks.push({ kind: "h", depth: h[1].length, text: h[2] })
      continue
    }
    const task = t.match(/^[-*]\s+\[([ xX])\]\s+(.*)/)
    if (task) {
      blocks.push({ kind: "task", checked: task[1] !== " ", text: task[2] })
      continue
    }
    const li = t.match(/^(?:[-*]|\d+\.)\s+(.*)/)
    if (li) {
      blocks.push({ kind: "li", text: li[1] })
      continue
    }
    if (/^>\s?/.test(t)) {
      blocks.push({ kind: "quote", text: t.replace(/^>\s?/, "") })
      continue
    }
    if (/^(-{3,}|\*{3,})$/.test(t)) {
      blocks.push({ kind: "hr", text: "" })
      continue
    }
    blocks.push({ kind: "p", text: t })
  }
  if (inFence && fence.length) blocks.push({ kind: "code", text: fence.join("\n") })
  return blocks
}

const H_SIZE: Record<number, string> = {
  1: "text-[13px]",
  2: "text-[12.5px]",
  3: "text-[12px]",
  4: "text-[12px]",
}

/** Renders markdown for a card face. Overflow is clipped by the card. */
export function NotePreview({ markdown }: { markdown: string }) {
  // A card face shows a handful of lines at most — never parse a long doc.
  const blocks = useMemo(() => parseBlocks(markdown, 24), [markdown])

  if (blocks.length === 0) return null

  return (
    <div className="space-y-1 text-[12px] leading-relaxed text-muted-foreground">
      {blocks.map((b, i) => {
        if (b.kind === "hr") return <div key={i} className="my-1.5 h-px bg-border" />
        if (b.kind === "code")
          return (
            <pre
              key={i}
              className="overflow-hidden rounded-md bg-background/60 px-2 py-1.5 font-mono text-[11px] leading-normal whitespace-pre-wrap"
            >
              {b.text}
            </pre>
          )
        if (b.kind === "h")
          return (
            <p
              key={i}
              className={cn("font-display font-bold text-foreground", H_SIZE[b.depth ?? 1])}
            >
              {renderInline(b.text)}
            </p>
          )
        if (b.kind === "li")
          return (
            <p key={i} className="flex gap-1.5">
              <span className="select-none text-primary">•</span>
              <span className="min-w-0">{renderInline(b.text)}</span>
            </p>
          )
        if (b.kind === "task")
          return (
            <p key={i} className="flex items-baseline gap-1.5">
              <span
                className={cn(
                  "inline-block size-3 shrink-0 translate-y-px rounded-[4px] border",
                  b.checked ? "border-primary bg-primary" : "border-border bg-background/50",
                )}
              />
              <span className={cn("min-w-0", b.checked && "line-through opacity-60")}>
                {renderInline(b.text)}
              </span>
            </p>
          )
        if (b.kind === "quote")
          return (
            <p key={i} className="border-l-2 border-primary/50 pl-2 italic">
              {renderInline(b.text)}
            </p>
          )
        return <Fragment key={i}>{<p>{renderInline(b.text)}</p>}</Fragment>
      })}
    </div>
  )
}
