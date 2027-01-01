import assert from 'node:assert/strict'
import test from 'node:test'
import {
  LETTERS, MAX_LEVEL, generateSequence, matches, nextLevel, scoreSession,
  type Answer, type Cue, type Settings,
} from '../src/engine.ts'

const settings: Settings = { level: 2, rounds: 20, pace: 3, captions: false, adaptive: true }
const both = { position: true, sound: true }
const position = { position: true, sound: false }
const sound = { position: false, sound: true }
const neither = { position: false, sound: false }

// In 2-back, the four scored turns exercise the four possible responses.
const example: Cue[] = [
  { position: 0, letter: 'B' },
  { position: 1, letter: 'K' },
  { position: 0, letter: 'K' },
  { position: 8, letter: 'K' },
  { position: 0, letter: 'K' },
  { position: 3, letter: 'F' },
]

test('2-back compares with the cue two places earlier and skips warm-up', () => {
  assert.deepEqual(example.map((_, i) => matches(example, i, 2)),
    [neither, neither, position, sound, both, neither])
})

test('all lengths and levels have balanced cues even with repeated random values', () => {
  let state = 42
  const seeded = () => {
    state = (state * 16807) % 2147483647
    return state / 2147483647
  }
  for (const random of [() => 0, () => 1 - Number.EPSILON, seeded]) {
    for (const rounds of [10, 20, 30]) {
      for (let level = 1; level <= MAX_LEVEL; level++) {
        const cues = generateSequence({ ...settings, rounds, level }, random)
        assert.equal(cues.length, level + rounds)
        const counts = [0, 0, 0, 0]
        for (const [index, cue] of cues.entries()) {
          assert.ok(Number.isInteger(cue.position) && cue.position >= 0 && cue.position < 9)
          assert.ok(LETTERS.some(letter => letter === cue.letter))
          const reference = cues[index - level]
          if (!reference) continue
          const bucket = Number(cue.position === reference.position) + 2 * Number(cue.letter === reference.letter)
          counts[bucket] = counts[bucket]! + 1
        }
        assert.deepEqual(counts, [rounds / 2, rounds / 5, rounds / 5, rounds / 10])
      }
    }
  }
})

test('only whole levels from 1 through 12 are supported', () => {
  assert.equal(MAX_LEVEL, 12)
  for (const level of [0, 6.5, 13, NaN, Infinity]) {
    assert.throws(() => generateSequence({ ...settings, level }), RangeError)
  }
})

test('warm-up answers are ignored and each channel is scored independently', () => {
  const answers: Answer[] = [both, both, both, neither, both, sound]
  assert.deepEqual(scoreSession(example, answers, 2), {
    accuracy: 50,
    position: { accuracy: 100, hits: 2, misses: 0, falseAlarms: 0, correctRejections: 2 },
    sound: { accuracy: 25, hits: 1, misses: 1, falseAlarms: 2, correctRejections: 0 },
  })
})

test('omitted answers count as no taps, with scores rounded to the nearest percent', () => {
  const score = scoreSession(example, [neither, neither, both, sound, position], 2)
  assert.equal(score.accuracy, 60)
  assert.equal(score.sound.accuracy, 33)
  assert.equal(score.sound.correctRejections, 1)
  assert.equal(scoreSession(example, [], 2).accuracy, 0)
  assert.equal(scoreSession([], [], 2).accuracy, 0)
})

test('perfect recall scores 100%, while tapping everything scores 30%', () => {
  const cues = generateSequence(settings, () => 0.25)
  const correct = cues.map((_, i) => matches(cues, i, settings.level))
  assert.equal(scoreSession(cues, correct, settings.level).accuracy, 100)
  assert.equal(scoreSession(cues, cues.map(() => both), settings.level).accuracy, 30)
})

test('adaptive progression respects thresholds, manual mode and level bounds', () => {
  const score = scoreSession(example, [], 2)
  const next = (accuracy: number, overrides: Partial<Settings> = {}) =>
    nextLevel({ ...settings, ...overrides }, { ...score, accuracy })
  assert.equal(next(49), 1)
  assert.equal(next(50), 2)
  assert.equal(next(79), 2)
  assert.equal(next(80), 3)
  assert.equal(next(0, { level: 1 }), 1)
  assert.equal(next(80, { level: 6 }), 7)
  assert.equal(next(80, { level: 11 }), 12)
  assert.equal(next(100, { level: 12 }), 12)
  assert.equal(next(49, { level: 12 }), 11)
  assert.equal(next(100, { adaptive: false }), 2)
  assert.equal(next(0, { adaptive: false }), 2)
})
