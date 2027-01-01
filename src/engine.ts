export type Settings = {
  level: number
  rounds: number
  pace: number
  captions: boolean
  adaptive: boolean
}

export const LETTERS = ['B', 'F', 'K', 'M', 'Q', 'R', 'S', 'T'] as const
export const MIN_LEVEL = 1
export const MAX_LEVEL = 12
const POSITIONS = [0, 1, 2, 3, 4, 5, 6, 7, 8]

export function isValidLevel(level: unknown): level is number {
  return typeof level === 'number' && Number.isInteger(level) && level >= MIN_LEVEL && level <= MAX_LEVEL
}

export type Cue = { position: number; letter: string }
export type Answer = { position: boolean; sound: boolean }
export type Breakdown = {
  accuracy: number
  hits: number
  misses: number
  falseAlarms: number
  correctRejections: number
}
export type Score = { accuracy: number; position: Breakdown; sound: Breakdown }

// Plan the matches first so every session has the same number of opportunities
// per channel. Shuffle the whole plan to avoid a predictable ten-turn cycle.
function matchPlan(rounds: number, random: () => number): Answer[] {
  const plan = Array.from({ length: rounds }, (_, i) => ({
    position: i < rounds * 0.3,
    sound: i >= rounds * 0.2 && i < rounds * 0.5,
  }))
  for (let i = rounds - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const swap = plan[i]!
    plan[i] = plan[j]!
    plan[j] = swap
  }
  return plan
}

export function generateSequence(
  { level, rounds }: Settings,
  random: () => number = Math.random,
): Cue[] {
  if (!isValidLevel(level) || ![10, 20, 30].includes(rounds)) {
    throw new RangeError(`Choose a level from ${MIN_LEVEL} to ${MAX_LEVEL} and 10, 20 or 30 rounds.`)
  }

  const plan = matchPlan(rounds, random)
  const cues: Cue[] = []
  function pickOther<T>(options: readonly T[], previous?: T): T {
    const pool = options.filter(option => option !== previous)
    return pool[Math.floor(random() * pool.length)]!
  }

  for (let i = 0; i < level + rounds; i++) {
    // Negative indices during warm-up yield no reference and no target.
    const reference = cues[i - level]
    const target = plan[i - level]
    cues.push({
      position: target?.position ? reference!.position : pickOther(POSITIONS, reference?.position),
      letter: target?.sound ? reference!.letter : pickOther(LETTERS, reference?.letter),
    })
  }
  return cues
}

export function matches(cues: Cue[], index: number, level: number): Answer {
  const current = cues[index]
  const reference = cues[index - level]
  if (!current || !reference) return { position: false, sound: false }
  return {
    position: current.position === reference.position,
    sound: current.letter === reference.letter,
  }
}

function emptyBreakdown(): Breakdown {
  return { accuracy: 0, hits: 0, misses: 0, falseAlarms: 0, correctRejections: 0 }
}

// True negatives don't earn points. Ignoring every cue always scores zero.
function accuracy(...channels: Breakdown[]): number {
  let hits = 0
  let total = 0
  for (const channel of channels) {
    hits += channel.hits
    total += channel.hits + channel.misses + channel.falseAlarms
  }
  return total ? Math.round(100 * hits / total) : 0
}

/** Answers use full cue indices including the initial unscored warm-up. */
export function scoreSession(cues: Cue[], answers: Answer[], level: number): Score {
  const position = emptyBreakdown()
  const sound = emptyBreakdown()
  const channels = { position, sound }
  for (let i = level; i < cues.length; i++) {
    const expected = matches(cues, i, level)
    for (const key of ['position', 'sound'] as const) {
      const tapped = answers[i]?.[key]
      const result = expected[key]
        ? (tapped ? 'hits' : 'misses')
        : (tapped ? 'falseAlarms' : 'correctRejections')
      channels[key][result]++
    }
  }
  position.accuracy = accuracy(position)
  sound.accuracy = accuracy(sound)
  return { accuracy: accuracy(position, sound), position, sound }
}

export function nextLevel({ level, adaptive }: Settings, score: Score): number {
  if (!adaptive) return level
  if (score.accuracy >= 80) return Math.min(level + 1, MAX_LEVEL)
  if (score.accuracy < 50) return Math.max(level - 1, MIN_LEVEL)
  return level
}
