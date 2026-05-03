import type { GameState, NarrativeBeat } from '../types/game'

export function joinBeatForFallback(beat: NarrativeBeat | null): string {
  if (!beat) return ''
  return [beat.situation, beat.event, beat.tension, beat.prompt].join('\n')
}

/** When API returns no choices, build 3–4 travel/survey/social options from state + narrative */
export function deriveFallbackChoices(
  state: GameState | null,
  narrative: string,
): string[] {
  const out: string[] = []
  if (state) {
    const cur = state.world.locations[state.world.current_location_id]
    for (const cid of cur.connections.slice(0, 2)) {
      const loc = state.world.locations[cid]
      if (loc) out.push(`Go toward ${loc.name}.`)
    }
    const here = Object.values(state.npcs).filter(
      (n) => n.location_id === state.world.current_location_id,
    )
    if (here[0]) {
      const first = here[0].name.split(/\s+/)[0] ?? here[0].name
      out.push(`Address ${first} cautiously.`)
    }
  }
  out.push('Study the ground, air, and sounds before moving.')
  out.push('Risk a bold or reckless course of action.')
  const lower = narrative.toLowerCase()
  if (lower.includes('gate') || lower.includes('guard'))
    out.push('Try to pass unseen or blend with travelers.')
  while (out.length < 3) out.push('Hold position and reassess.')
  return [...new Set(out)].slice(0, 5)
}
