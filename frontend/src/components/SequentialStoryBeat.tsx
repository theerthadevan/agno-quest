import { useEffect, useState } from 'react'

import type { NarrativeBeat } from '../types/game'

import { HighlightedText } from './HighlightedText'

interface Props {
  beat: NarrativeBeat
  keywords: string[]
  epoch: number
  msPerChar?: number
}

const LABELS = ['Situation', 'Event', 'Tension', 'Prompt'] as const

/**
 * Situation → Event → Tension → Prompt with staggered typing (game crawl, not chat).
 */
export function SequentialStoryBeat({
  beat,
  keywords,
  epoch,
  msPerChar = 10,
}: Props) {
  const tensionText = beat.tension?.trim() || '—'

  const [i0, setI0] = useState(0)
  const [i1, setI1] = useState(0)
  const [i2, setI2] = useState(0)
  const [i3, setI3] = useState(0)

  useEffect(() => {
    setI0(0)
    setI1(0)
    setI2(0)
    setI3(0)
  }, [epoch, beat.situation, beat.event, beat.tension, beat.prompt])

  useEffect(() => {
    const s0 = beat.situation.length
    const s1 = beat.event.length
    const s2 = tensionText.length
    const s3 = beat.prompt.length

    if (i0 < s0) {
      const t = window.setTimeout(() => setI0((x) => x + 1), msPerChar)
      return () => window.clearTimeout(t)
    }
    if (i1 < s1) {
      const t = window.setTimeout(() => setI1((x) => x + 1), msPerChar)
      return () => window.clearTimeout(t)
    }
    if (i2 < s2) {
      const t = window.setTimeout(() => setI2((x) => x + 1), msPerChar)
      return () => window.clearTimeout(t)
    }
    if (i3 < s3) {
      const t = window.setTimeout(() => setI3((x) => x + 1), msPerChar)
      return () => window.clearTimeout(t)
    }
    return undefined
  }, [beat, tensionText, i0, i1, i2, i3, msPerChar])

  const sections = [
    { label: LABELS[0], full: beat.situation, n: i0 },
    { label: LABELS[1], full: beat.event, n: i1 },
    { label: LABELS[2], full: tensionText, n: i2 },
    { label: LABELS[3], full: beat.prompt, n: i3 },
  ]

  const typing =
    i0 < beat.situation.length ||
    i1 < beat.event.length ||
    i2 < tensionText.length ||
    i3 < beat.prompt.length

  return (
    <div className="text-sm leading-relaxed text-zinc-300">
      <div className="flex max-h-[min(22rem,42vh)] flex-col gap-3.5 overflow-hidden">
        {sections.map(({ label, full, n }) => (
          <div key={label} className="min-w-0">
            <div className="mb-1 font-sans text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-700/85">
              {label}
            </div>
            <div className="line-clamp-5 min-h-[1.25rem] text-zinc-200">
              <HighlightedText text={full.slice(0, n)} keywords={keywords} />
            </div>
          </div>
        ))}
      </div>
      {typing ? (
        <span
          className="mt-3 inline-block h-3 w-px animate-pulse bg-amber-600/70"
          aria-hidden
        />
      ) : null}
    </div>
  )
}
