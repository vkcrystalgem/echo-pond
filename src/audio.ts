import { LETTERS } from './engine'

let context: AudioContext | undefined
let loading: Promise<void> | undefined
let voice: AudioBufferSourceNode | undefined
const buffers = new Map<string, AudioBuffer>()

// Resume in the initial tap handler to satisfy mobile autoplay rules.
export async function prepareVoice(): Promise<boolean> {
  try {
    const audio = context ??= new AudioContext()
    const ready = audio.resume()
    loading ??= Promise.all(LETTERS.map(async letter => {
      const embedded = document.getElementById('audio-' + letter)?.getAttribute('src')
      const response = await fetch(embedded ?? `./audio/${letter}.mp3`)
      if (!response.ok) throw new Error('Letter recording unavailable')
      buffers.set(letter, await audio.decodeAudioData(await response.arrayBuffer()))
    })).then(() => undefined)
    await Promise.all([ready, loading])
    return audio.state === 'running'
  } catch {
    loading = undefined
    return false
  }
}

export function stopVoice() {
  voice?.stop()
  voice = undefined
}

export function say(letter: string): boolean {
  const buffer = buffers.get(letter)
  if (!buffer || context?.state !== 'running') return false
  stopVoice()
  voice = context.createBufferSource()
  voice.buffer = buffer
  voice.connect(context.destination)
  voice.start()
  return true
}
