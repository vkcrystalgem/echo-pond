import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { AudioLines, Captions, Check, Focus, Pause, Play, VolumeOff } from 'lucide-react'
import { generateSequence, matches, scoreSession, type Answer, type Score, type Settings } from './engine'
import { prepareVoice, say, stopVoice } from './audio'
import { Board } from './Board'
import { Modal } from './Modal'
import type { Preferences } from './preferences'

interface Props {
  prefs: Preferences
  ready: Promise<boolean>
  onFinish: (settings: Settings, score: Score) => void
  onExit: () => void
}

type Phase = 'loading' | 'countdown' | 'playing' | 'paused'
const channels = ['position', 'sound'] as const

export default function Game({ prefs, ready, onFinish, onExit }: Props) {
  const { level, pace, rounds, adaptive, muted } = prefs
  const [cues] = useState(() => generateSequence(prefs))
  const [phase, setPhase] = useState<Phase>('loading')
  const [count, setCount] = useState(3)
  const [index, setIndex] = useState(0)
  const [fallback, setFallback] = useState(false)
  const [answers, setAnswers] = useState<Answer[]>([])
  const answerRef = useRef(answers)
  const [readiness, setReadiness] = useState({ promise: ready })
  const captions = prefs.captions || muted || fallback
  const cue = cues[index]!
  const warmup = index < level
  const playing = phase === 'playing'
  const accepting = playing && !warmup
  const showing = playing || phase === 'countdown'
  const expected = matches(cues, index, level)

  useEffect(() => {
    if (phase !== 'loading') return
    let active = true
    const start = (hasAudio: boolean) => {
      if (!active) return
      active = false
      if (!hasAudio && !muted) setFallback(true)
      setCount(3)
      setPhase(document.hidden ? 'paused' : 'countdown')
    }
    const timer = window.setTimeout(() => start(false), 4000)
    readiness.promise.then(start)
    return () => { active = false; clearTimeout(timer) }
  }, [phase, readiness, muted])

  useEffect(() => {
    function onVisibilityChange() {
      if (document.hidden) {
        stopVoice()
        setPhase('paused')
      }
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
      stopVoice()
    }
  }, [])

  function resume() {
    setReadiness({ promise: muted || fallback ? Promise.resolve(false) : prepareVoice() })
    setPhase('loading')
  }

  useEffect(() => {
    if (phase !== 'countdown') return
    const timer = setTimeout(() => {
      if (count > 1) setCount(count - 1)
      else setPhase('playing')
    }, 850)
    return () => clearTimeout(timer)
  }, [count, phase])

  useEffect(() => {
    if (playing && !muted && !fallback && !say(cue.letter)) setFallback(true)
    return stopVoice
  }, [index, cue, playing, muted, fallback])

  useEffect(() => {
    if (!playing) return
    const timer = setTimeout(() => {
      if (index + 1 < cues.length) setIndex(index + 1)
      else onFinish({ level, pace, rounds, captions, adaptive }, scoreSession(cues, answerRef.current, level))
    }, pace * 1000)
    return () => clearTimeout(timer)
  }, [playing, index, level, pace, rounds, cues, captions, adaptive, onFinish])

  function respond(channel: keyof Answer) {
    if (!accepting || answerRef.current[index]?.[channel]) return
    const next = [...answerRef.current]
    next[index] = { position: false, sound: false, ...next[index], [channel]: true }
    answerRef.current = next
    setAnswers(next)
  }

  // Bind the current round before the enabled response buttons appear.
  useLayoutEffect(() => {
    function keyDown(e: KeyboardEvent) {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key.toLowerCase() === 'a') respond('position')
      if (e.key.toLowerCase() === 'l') respond('sound')
      if (e.key === 'Escape' && showing) setPhase('paused')
    }
    window.addEventListener('keydown', keyDown)
    return () => window.removeEventListener('keydown', keyDown)
  })

  return (
    <>
      <div className="play-tools">
        {muted && <VolumeOff aria-label="Silent mode" />}
        <button className="nav-action" aria-label="Pause" disabled={!showing} onClick={() => setPhase('paused')}>
          <Pause fill="currentColor" size={18} /> <span>Pause</span>
        </button>
      </div>
      <main className="game">
        <div className="round-info">
          <strong>{level}-Back</strong>
          <span>{warmup ? `Warm-up ${index + 1} / ${level}` : `Round ${index + 1 - level} / ${rounds}`}</span>
        </div>
        <div className="time-track">{playing &&
          <div key={index} style={{ '--pace': pace + 's' } as CSSProperties} />}</div>
        <div className="cue-line" aria-live="polite" aria-atomic="true">
          {playing ? <>
            <span className="sr-only">Row {Math.floor(cue.position / 3) + 1}, column {cue.position % 3 + 1}.</span>
            {captions
              ? <span key={index} className="letter"><Captions size={24} />{cue.letter}</span>
              : <span className="wave" key={index} aria-label="Listen">{Array.from({ length: 9 }, (_, n) =>
                <i key={n} style={{ animationDelay: n * 0.04 + 's' }} />)}</span>}
          </> : phase === 'loading' ? 'Preparing…' : 'Get ready'}
        </div>
        <div className="game-board">
          <Board position={playing ? cue.position : undefined} turn={index} />
          {phase === 'countdown' && <strong key={count} className="countdown">{count}</strong>}
        </div>
        <p className="prompt">{warmup
          ? 'Just remember the position and letter.'
          : `Tap each match from ${level} ${level === 1 ? 'round' : 'rounds'} ago.`}</p>
        <div className="responses">
          {channels.map(channel => {
            const pressed = !!answers[index]?.[channel]
            const position = channel === 'position'
            const label = position ? 'Position' : muted || fallback ? 'Letter' : 'Sound'
            const Icon = position ? Focus : muted || fallback ? Captions : AudioLines
            return (
              <button className={'response' + (pressed ? expected[channel] ? ' hit' : ' wrong' : '')}
                key={channel} aria-label={label} aria-pressed={pressed} disabled={!accepting}
                onClick={() => respond(channel)}>
                {pressed && expected[channel] ? <Check /> : <Icon />}
                {label}
                <kbd>{position ? 'A' : 'L'}</kbd>
              </button>
            )
          })}
        </div>
        {fallback && <p className="fallback">Audio unavailable. Letters are shown on screen.</p>}
      </main>
      {phase === 'paused' && (
        <Modal title="Session paused" locked className="pause-modal" onClose={resume}>
          <p>The current cue will repeat when you resume. Ending early won’t save a score.</p>
          <button className="primary" onClick={resume}><Play fill="currentColor" size={18} />Resume</button>
          <button className="secondary" onClick={onExit}>End session</button>
        </Modal>
      )}
    </>
  )
}
