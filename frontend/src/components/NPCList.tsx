import { useEffect, useRef, useState } from 'react'

import type { GameState, NPC } from '../types/game'

interface Props {
  state: GameState | null
}

function npcsHere(state: GameState) {
  const lid = state.world.current_location_id
  return Object.values(state.npcs).filter((n) => n.location_id === lid)
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    const a = parts[0][0] ?? ''
    const b = parts[1][0] ?? ''
    return (a + b).toUpperCase()
  }
  return name.slice(0, 2).toUpperCase() || '?'
}

/** RPG-style trust / suspicion derived from relationship (-100 … 100) */
function trustSuspicionPct(relationship: number): { trust: number; suspicion: number } {
  const trust = Math.round(Math.min(100, Math.max(0, (relationship + 100) / 2)))
  const suspicion = Math.round(Math.min(100, Math.max(0, (100 - relationship) / 2)))
  return { trust, suspicion }
}

function moodPalette(mood: string): {
  label: string
  pillClass: string
  dotClass: string
} {
  const m = mood.toLowerCase()
  if (/alert|wary|hostile|angry|tense|violent/i.test(m)) {
    return {
      label: mood,
      pillClass:
        'border-red-900/50 bg-red-950/50 text-red-200/95 ring-red-900/30',
      dotClass: 'bg-red-500',
    }
  }
  if (/suspicious|cold|grim|dark/i.test(m)) {
    return {
      label: mood,
      pillClass:
        'border-amber-900/50 bg-amber-950/45 text-amber-100/95 ring-amber-900/35',
      dotClass: 'bg-amber-500',
    }
  }
  if (/^neutral$|idle|still|composed/i.test(m)) {
    return {
      label: mood,
      pillClass: 'border-zinc-700 bg-zinc-900/80 text-zinc-300 ring-zinc-800',
      dotClass: 'bg-zinc-500',
    }
  }
  if (/friendly|warm|kind|calm|patient|quiet/i.test(m)) {
    return {
      label: mood,
      pillClass:
        'border-emerald-900/45 bg-emerald-950/35 text-emerald-100/90 ring-emerald-900/25',
      dotClass: 'bg-emerald-500',
    }
  }
  return {
    label: mood,
    pillClass:
      'border-violet-900/40 bg-violet-950/40 text-violet-100/90 ring-violet-900/25',
    dotClass: 'bg-violet-500',
  }
}

function NPCCharacterCard({ npc }: { npc: NPC }) {
  const { trust, suspicion } = trustSuspicionPct(npc.relationship)
  const mood = moodPalette(npc.mood)
  const prevSig = useRef<string | null>(null)
  const isFirst = useRef(true)
  const [statBump, setStatBump] = useState(false)

  useEffect(() => {
    const sig = `${npc.relationship}|${npc.mood}|${npc.name}`
    if (isFirst.current) {
      isFirst.current = false
      prevSig.current = sig
      return
    }
    if (prevSig.current !== sig) {
      prevSig.current = sig
      setStatBump(true)
      const t = window.setTimeout(() => setStatBump(false), 650)
      return () => window.clearTimeout(t)
    }
  }, [npc.relationship, npc.mood, npc.name])

  return (
    <li
      className={[
        'group rounded-xl border bg-gradient-to-br from-zinc-950 via-zinc-950 to-black/90 p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] transition-all duration-300',
        'border-zinc-800/90 ring-1 ring-zinc-800/70',
        'hover:-translate-y-0.5 hover:border-amber-900/45 hover:shadow-[0_12px_36px_rgba(0,0,0,0.55),0_0_24px_rgba(251,146,60,0.07)] hover:ring-amber-900/25',
        statBump ? 'npc-card-stat-bump' : '',
      ].join(' ')}
    >
      <div className="flex gap-3">
        <div
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-zinc-700 bg-gradient-to-br from-zinc-800 to-zinc-950 font-sans text-xs font-bold tracking-tight text-amber-100/95 shadow-inner ring-2 ring-black/40 transition group-hover:border-amber-800/50 group-hover:ring-amber-950/40"
          aria-hidden
        >
          {initials(npc.name)}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate font-semibold leading-tight text-zinc-50">{npc.name}</p>
              <p className="mt-0.5 truncate font-sans text-[11px] font-medium uppercase tracking-wide text-zinc-500">
                {npc.role}
              </p>
            </div>
            <span
              className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 font-sans text-[9px] font-semibold uppercase tracking-wider ring-1 ${mood.pillClass}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${mood.dotClass}`} aria-hidden />
              {mood.label}
            </span>
          </div>

          <div className="mt-3 space-y-2">
            <div>
              <div className="mb-0.5 flex justify-between font-sans text-[9px] uppercase tracking-wider text-zinc-600">
                <span className="text-emerald-600/90">Trust</span>
                <span className="font-mono text-zinc-500">{trust}%</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-zinc-900 ring-1 ring-zinc-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-950 to-emerald-700 transition-[width] duration-500 ease-out"
                  style={{ width: `${trust}%` }}
                />
              </div>
            </div>
            <div>
              <div className="mb-0.5 flex justify-between font-sans text-[9px] uppercase tracking-wider text-zinc-600">
                <span className="text-red-600/85">Suspicion</span>
                <span className="font-mono text-zinc-500">{suspicion}%</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-zinc-900 ring-1 ring-zinc-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-red-950 to-red-700 transition-[width] duration-500 ease-out"
                  style={{ width: `${suspicion}%` }}
                />
              </div>
            </div>
          </div>

          {npc.traits.length ? (
            <div className="mt-3 flex flex-wrap gap-1">
              {npc.traits.slice(0, 4).map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center rounded border border-zinc-800/90 bg-black/40 px-1.5 py-0.5 font-sans text-[9px] text-zinc-400 transition group-hover:border-zinc-700"
                >
                  {t}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </li>
  )
}

export function NPCList({ state }: Props) {
  if (!state) return null

  const here = npcsHere(state)

  return (
    <section>
      <h2 className="font-sans text-[10px] font-semibold uppercase tracking-[0.22em] text-amber-800/90">
        Party & locals
      </h2>
      {here.length ? (
        <ul className="mt-3 space-y-3">
          {here.map((n) => (
            <NPCCharacterCard key={n.id} npc={n} />
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-xs text-zinc-600">No figures in this scene.</p>
      )}
    </section>
  )
}
