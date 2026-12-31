import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { historyCsv, loadHistory, saveSession, trend, type Session } from '../src/history.ts'

function game(timestamp = 0): Session {
  return {
    id: 'session-' + timestamp,
    timestamp,
    settings: { level: 2, pace: 3, rounds: 10, captions: false, adaptive: true },
    score: {
      accuracy: 71,
      position: { accuracy: 50, hits: 2, misses: 1, falseAlarms: 1, correctRejections: 6 },
      sound: { accuracy: 100, hits: 3, misses: 0, falseAlarms: 0, correctRejections: 7 },
    },
  }
}

function mockStorage(t: TestContext, get: () => unknown) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get })
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  })
}

test('history keeps one record per id, skips damaged data and sorts by completion time', t => {
  const entries = new Map<string, string>()
  const storage = {
    get length() { return entries.size },
    key: (i: number) => [...entries.keys()][i],
    getItem: (key: string) => entries.get(key),
    setItem: (key: string, value: string) => entries.set(key, value),
  }
  mockStorage(t, () => storage)
  entries.set('echo-pond:session:v1:broken', '{')
  entries.set('echo-pond:session:v1:bad', JSON.stringify({ ...game(), id: 'bad', score: {} }))
  entries.set('unrelated', JSON.stringify(game(9)))
  for (const time of [3, 5, 4, 3]) assert.equal(saveSession(game(time)), true)
  assert.deepEqual(loadHistory(), [game(5), game(4), game(3)])

  const bad = game()
  bad.score.sound.hits = -1
  assert.equal(saveSession(bad), false)
  assert.equal(saveSession(game(Number.NaN)), false)

  storage.setItem = () => { throw new Error('Quota exceeded') }
  assert.equal(saveSession(game(7)), false)
  assert.deepEqual(loadHistory(), [game(5), game(4), game(3)])
})

test('blocked storage is reported without interrupting a game', t => {
  mockStorage(t, () => { throw new Error('Access denied') })
  assert.deepEqual(loadHistory(), [])
  assert.equal(saveSession(game()), false)
})

function games(...scores: number[]): Session[] {
  return scores.map((accuracy, i) => {
    const session = game(scores.length - i)
    session.score.accuracy = accuracy
    return session
  })
}

test('trend compares only sessions matching current level, pace and caption mode', () => {
  assert.equal(trend([]), null)
  const sessions = games(80, 30, 20, 10, 72, 70)
  sessions[1]!.settings.level = 1
  sessions[2]!.settings.pace = 4
  sessions[3]!.settings.captions = true
  assert.equal(trend(sessions), null)
  const older = game()
  older.settings.adaptive = false
  sessions.push(older)
  assert.deepEqual(trend(sessions), {
    recent: 76, previous: 70.5, delta: 5.5, direction: 'up', window: 2,
  })
})

test('trend uses equal windows up to five and a five-point threshold in both directions', () => {
  assert.deepEqual(trend(games(60, 70, 92, 48, 5)), {
    recent: 65, previous: 70, delta: -5, direction: 'down', window: 2,
  })
  assert.equal(trend(games(70, 70, 65, 65))?.direction, 'up')
  assert.equal(trend(games(69, 70, 65, 65))?.direction, 'steady')
  assert.deepEqual(trend(games(75, 72, 70, 76, 68, 80)), {
    recent: 72.3, previous: 74.7, delta: -2.3, direction: 'steady', window: 3,
  })
  assert.deepEqual(trend(games(70, 80, 80, 80, 80, 70, 70, 70, 70, 70, 100)), {
    recent: 78, previous: 70, delta: 8, direction: 'up', window: 5,
  })
})

test('CSV export preserves UTC time, settings and both score breakdowns', () => {
  const [header, row] = historyCsv([game(123)]).trim().split('\r\n')
  assert.equal(header!.split(',').length, 17)
  assert.equal(row, '1970-01-01T00:00:00.123Z,2,10,3,false,true,71,50,2,1,1,6,100,3,0,0,7')
  assert.equal(historyCsv([]).trim(), header)
})
