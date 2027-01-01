import { isValidLevel, MIN_LEVEL, type Settings } from './engine'

export type Preferences = Settings & { muted: boolean }

const key = 'echo-pond:preferences:v1'
const defaults = { level: MIN_LEVEL, rounds: 20, pace: 3, adaptive: true, captions: false, muted: false }

export function readPreferences(): Preferences {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (data && isValidLevel(data.level)
        && [10, 20, 30].includes(data.rounds) && [2, 3, 4].includes(data.pace)
        && ['adaptive', 'captions', 'muted'].every(name => typeof data[name] === 'boolean')) {
      return data
    }
  } catch { /* Play with the defaults if storage is unavailable. */ }
  return defaults
}

export function savePreferences(settings: Preferences) {
  try { localStorage.setItem(key, JSON.stringify(settings)) }
  catch { /* Preferences still apply to the current tab. */ }
}
