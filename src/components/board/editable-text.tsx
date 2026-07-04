import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

interface EditableTitleProps {
  value: string
  onCommit: (v: string) => void
  className?: string
  clamp?: 1 | 2
  placeholder?: string
}

/** Universal inline rename — click the title, type, Enter/blur commits, Esc reverts. */
export function EditableTitle({
  value,
  onCommit,
  className,
  clamp = 2,
  placeholder = "Untitled",
}: EditableTitleProps) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  const ref = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (editing) {
      ref.current?.focus()
      ref.current?.select()
    }
  }, [editing])

  const commit = () => {
    setEditing(false)
    const v = draft.trim()
    if (v && v !== value) onCommit(v)
    else setDraft(value)
  }

  if (editing) {
    return (
      <Input
        ref={ref}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          e.stopPropagation()
          if (e.key === "Enter") commit()
          if (e.key === "Escape") {
            setDraft(value)
            setEditing(false)
          }
        }}
        className={cn("no-drag -mx-1 h-auto px-1 py-0", className)}
      />
    )
  }

  return (
    <div
      title="Click to rename"
      onClick={(e) => {
        e.stopPropagation()
        setDraft(value)
        setEditing(true)
      }}
      className={cn(
        "no-drag cursor-text rounded-md transition-colors hover:bg-muted",
        clamp === 1 ? "truncate" : "line-clamp-2",
        className,
      )}
    >
      {value || <span className="text-muted-foreground">{placeholder}</span>}
    </div>
  )
}

interface EditableAnnotationProps {
  value: string | undefined
  onCommit: (v: string) => void
}

/** Click-to-edit annotation used on URL cards. */
export function EditableAnnotation({ value, onCommit }: EditableAnnotationProps) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value ?? "")
  const ref = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (editing) ref.current?.focus()
  }, [editing])

  const commit = () => {
    setEditing(false)
    onCommit(draft.trim())
  }

  if (editing) {
    return (
      <Textarea
        ref={ref}
        rows={2}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          e.stopPropagation()
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault()
            commit()
          }
          if (e.key === "Escape") {
            setDraft(value ?? "")
            setEditing(false)
          }
        }}
        className="no-drag min-h-0 px-2 py-1 text-xs leading-relaxed"
      />
    )
  }

  return (
    <div
      title="Click to edit note"
      onClick={(e) => {
        e.stopPropagation()
        setDraft(value ?? "")
        setEditing(true)
      }}
      className={cn(
        "no-drag min-h-0 flex-1 cursor-text overflow-hidden rounded-md text-xs leading-relaxed transition-colors hover:bg-muted",
        value ? "text-muted-foreground" : "text-muted-foreground/60",
      )}
    >
      {value || "Add a note…"}
    </div>
  )
}
