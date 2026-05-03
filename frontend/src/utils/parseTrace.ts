export interface TurnFeedback {
  outcome: string
  /** 0–1 */
  probability: number | null
  /** Human-readable line */
  summary: string
}

export function extractFeedback(
  trace: Record<string, unknown> | undefined,
): TurnFeedback | null {
  if (!trace || typeof trace !== 'object') return null
  const rules = trace.rules as Record<string, unknown> | undefined
  if (!rules) return null

  const outcome = String(rules.roll_outcome ?? '').trim()
  const raw = rules.success_probability
  const probability =
    typeof raw === 'number' && !Number.isNaN(raw) ? raw : null

  if (!outcome && probability === null) return null

  const pct =
    probability !== null ? `${Math.round(probability * 100)}%` : null
  const summary = [outcome || 'resolved', pct ? `chance ${pct}` : null]
    .filter(Boolean)
    .join(' · ')

  return {
    outcome: outcome || 'unknown',
    probability,
    summary,
  }
}
