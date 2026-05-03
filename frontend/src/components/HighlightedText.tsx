interface Props {
  text: string
  keywords: string[]
}

/** Highlights known entity names (longest match first). */
export function HighlightedText({ text, keywords }: Props) {
  const cleaned = keywords
    .map((k) => k.trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)

  if (!cleaned.length) {
    return <span className="whitespace-pre-wrap">{text}</span>
  }

  const escaped = cleaned.map((k) =>
    k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
  )
  const pattern = new RegExp(`(${escaped.join('|')})`, 'gi')
  const parts = text.split(pattern)

  return (
    <span className="whitespace-pre-wrap">
      {parts.map((part, i) => {
        const hit = cleaned.some(
          (k) => k.toLowerCase() === part.toLowerCase(),
        )
        if (hit) {
          return (
            <mark
              key={i}
              className="rounded-sm bg-amber-900/45 px-0.5 text-amber-100 no-underline"
            >
              {part}
            </mark>
          )
        }
        return <span key={i}>{part}</span>
      })}
    </span>
  )
}
