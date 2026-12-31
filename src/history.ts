import type { Score, Settings } from './engine.ts'

export type Session = {
  id: string
  timestamp: number
  settings: Settings
  score: Score
}

export type Trend = {
  direction: 'up' | 'down' | 'steady'
  delta: number
  recent: number
  previous: number
  window: number
}

// Separate keys let two tabs finish a session without overwriting one another.
const prefix = 'echo-pond:session:v1:'

function validSession(value: unknown): value is Session {
  if (!value || typeof value !== 'object') return false
  const { id, timestamp, settings, score } = value as Session
  if (
    typeof id !== 'string' || !id.trim() ||
    !Number.isInteger(timestamp) || timestamp < 0 || timestamp > 8.64e15 ||
    !settings || !score
  ) return false

  const { level, pace, rounds, captions, adaptive } = settings
  if (
    !Number.isInteger(level) || level < 1 || level > 6 ||
    ![2, 3, 4].includes(pace) || ![10, 20, 30].includes(rounds) ||
    typeof captions !== 'boolean' || typeof adaptive !== 'boolean'
  ) return false

  const percentage = (n: number) => Number.isFinite(n) && n >= 0 && n <= 100
  return percentage(score.accuracy) && [score.position, score.sound].every(channel => {
    if (!channel || !percentage(channel.accuracy)) return false
    const { hits, misses, falseAlarms, correctRejections } = channel
    return [hits, misses, falseAlarms, correctRejections].every(n => Number.isInteger(n) && n >= 0)
      && hits + misses + falseAlarms + correctRejections === rounds
  })
}

export function loadHistory(): Session[] {
  const sessions: Session[] = []
  try {
    const storage = globalThis.localStorage
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i)
      if (!key?.startsWith(prefix)) continue
      const raw = storage.getItem(key)
      if (!raw) continue
      try {
        const session: unknown = JSON.parse(raw)
        if (validSession(session) && key === prefix + session.id) sessions.push(session)
      } catch {
        // A damaged entry must not hide the rest of the history.
      }
    }
  } catch {
    // Some browsers deny access to localStorage, even on reading the property.
  }
  return sessions.sort((a, b) => b.timestamp - a.timestamp)
}

export function saveSession(session: Session): boolean {
  if (!validSession(session)) return false
  try {
    globalThis.localStorage.setItem(prefix + session.id, JSON.stringify(session))
    return true
  } catch {
    return false
  }
}

/** Newest first. Compare like settings to avoid counting a harder level as a decline. */
export function trend(sessions: Session[]): Trend | null {
  if (!sessions.length) return null
  const { level, pace, captions } = sessions[0]!.settings
  const scores: number[] = []
  for (const { settings, score } of sessions) {
    if (settings.level === level && settings.pace === pace && settings.captions === captions) {
      scores.push(score.accuracy)
      if (scores.length === 10) break
    }
  }
  const window = Math.floor(scores.length / 2)
  if (window < 2) return null

  const mean = (offset: number) =>
    scores.slice(offset, offset + window).reduce((sum, n) => sum + n, 0) / window
  const recent = mean(0)
  const previous = mean(window)
  const tenth = (n: number) => Math.round(n * 10) / 10
  const delta = tenth(recent - previous)
  return {
    direction: delta >= 5 ? 'up' : delta <= -5 ? 'down' : 'steady',
    delta,
    recent: tenth(recent),
    previous: tenth(previous),
    window,
  }
}

export function historyCsv(sessions: Session[]): string {
  const columns = [
    'Timestamp (UTC)', 'N-back', 'Rounds', 'Pace (seconds)', 'Captions', 'Adaptive',
    'Accuracy (%)', ...['Position', 'Sound'].flatMap(channel =>
      ['accuracy (%)', 'hits', 'misses', 'false alarms', 'correct rejections'].map(field =>
        channel + ' ' + field)),
  ]
  const rows = sessions.map(({ timestamp, settings, score }) => [
    new Date(timestamp).toISOString(), settings.level, settings.rounds, settings.pace,
    settings.captions, settings.adaptive, score.accuracy,
    ...[score.position, score.sound].flatMap(channel => [
      channel.accuracy, channel.hits, channel.misses, channel.falseAlarms, channel.correctRejections,
    ]),
  ])
  return [columns, ...rows].map(row => row.join(',')).join('\r\n') + '\r\n'
}
