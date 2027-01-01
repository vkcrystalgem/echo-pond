import { useState } from 'react'
import { ArrowUp, AudioLines, ChartNoAxesCombined, Check, Focus, Play, RotateCcw, Volume2 } from 'lucide-react'
import { prepareVoice, say } from './audio'
import { LETTERS, MAX_LEVEL, MIN_LEVEL } from './engine'
import type { Preferences } from './preferences'
import type { Session } from './history'

export function Rules({ level, muted, close }: { level: number; muted: boolean; close: () => void }) {
  const [example, setExample] = useState(0)
  const examples = [
    { cell: 2, letter: 'F', text: 'Only the position repeats. Tap Position.' },
    { cell: 6, letter: 'B', text: 'Only the letter repeats. Tap ' + (muted ? 'Letter.' : 'Sound.') },
    { cell: 2, letter: 'B', text: 'Both repeat. Tap both buttons.' },
    { cell: 4, letter: 'K', text: 'Neither repeats. Wait for the next round.' },
  ]
  const current = examples[example]!
  return (
    <div className="rules">
      <p>Watch the lotus and {muted ? 'read' : 'listen for'} the letter. At <b>{level}-Back</b>, compare each pair with the one from <b>{level} {level === 1 ? 'round' : 'rounds'} ago</b>.</p>
      <div className="action-rule"><Focus /><p>Tap <b>Position</b> if the lotus is in the same square.</p></div>
      <div className="action-rule"><AudioLines /><p>Tap <b>{muted ? 'Letter' : 'Sound'}</b> if the letter is the same.</p></div>
      <p>Tap both if both match. If neither matches, wait.</p>
      <div className="examples">
        <div className="mini-pair">
          {[{ cell: 2, letter: 'B' }, current].map((item, id) => (
            <div className="mini-turn" key={id}>
              {id ? 'Now' : level === 1 ? '1 round ago' : level + ' rounds ago'}
              <div className="mini-cue">
                <div className="mini-grid">{Array.from({ length: 9 }, (_, i) =>
                  <div className={item.cell === i ? 'marked' : ''} key={i} />)}</div>
                <strong>{item.letter}</strong>
              </div>
            </div>
          ))}
        </div>
        <div aria-live="polite">{current.text}</div>
        <button className="text-btn" onClick={() => setExample((example + 1) % examples.length)}>
          Next example · {example + 1} / 4
        </button>
      </div>
      <p className="hint">Start by memorizing {level === 1 ? 'the first pair' : 'the first ' + level + ' pairs'} during warm-up. Then respond before the timer runs out. On a keyboard, use A for position and L for the letter.</p>
      <button className="primary" onClick={close}>Got it</button>
    </div>
  )
}

function Option({ label, info, enabled, change }: {
  label: string; info: string; enabled: boolean; change: (selected: boolean) => void
}) {
  return (
    <button role="switch" aria-label={label} aria-checked={enabled}
      className="switch-row" onClick={() => change(!enabled)}>
      <span><b>{label}</b><small>{info}</small></span><span className="switch" />
    </button>
  )
}

export function SettingsPanel({ prefs, update, close }: {
  prefs: Preferences; update: (patch: Partial<Preferences>) => void; close: () => void
}) {
  const [failed, setFailed] = useState(false)
  const [previewIndex, setPreviewIndex] = useState(-1)
  async function testVoice() {
    const next = (previewIndex + 1) % LETTERS.length
    const played = await prepareVoice() && say(LETTERS[next]!)
    setFailed(!played)
    if (played) setPreviewIndex(next)
  }
  return (
    <div className="prefs">
      {(['rounds', 'pace'] as const).map(key => (
        <fieldset key={key}>
          <legend>{key === 'rounds' ? 'Rounds per session' : 'Time per round'}</legend>
          <div className="choices">
            {(key === 'rounds' ? [10, 20, 30] : [2, 3, 4]).map(n =>
              <button type="button" aria-pressed={n === prefs[key]} key={n}
                onClick={() => update({ [key]: n })}>{n}{key === 'pace' ? ' sec' : ''}</button>)}
          </div>
        </fieldset>
      ))}
      <Option label="Adaptive difficulty" enabled={prefs.adaptive} change={adaptive => update({ adaptive })}
        info={`Move up at 80% or higher and down below 50%. Choose any level manually, from ${MIN_LEVEL} to ${MAX_LEVEL}.`} />
      <Option label="Spoken letters" enabled={!prefs.muted} change={enabled => update({ muted: !enabled })}
        info={prefs.muted ? 'Silent mode shows each letter on screen.' : 'Listen for a new letter each round.'} />
      {!prefs.muted && <>
        <button className="test-sound text-btn" aria-label="Test sound" onClick={testVoice}>
          <Volume2 size={17} /> Test sound
          <span aria-live="polite">{!failed && previewIndex >= 0 && '· ' + LETTERS[previewIndex]}</span>
        </button>
        {failed && <p role="alert">Audio unavailable. Letters will appear on screen.</p>}
        <Option label="Show letters" enabled={prefs.captions} change={captions => update({ captions })}
          info="Display the letter as you hear it." />
      </>}
      <button className="primary" onClick={close}><Check size={20}/>Done</button>
    </div>
  )
}

export function Results({ session, newLevel, saved, play, progress }: {
  session: Session; newLevel: number; saved: boolean; play: (level: number) => void; progress: () => void
}) {
  const { score, settings: { level } } = session
  return (
    <div className="results">
      <div className="total-score">{score.accuracy}%</div>
      <p>{level}-Back · {session.settings.rounds} rounds</p>
      <div className="stats">
        <div className="stats-row"><span /><span>Hits</span><span>Missed</span><span>Wrong</span></div>
        {(['position', 'sound'] as const).map(key => (
          <div className="stats-row" key={key}>
            <strong>{key === 'position' ? 'Position' : 'Letter'}</strong>
            <span>{score[key].hits}</span><span>{score[key].misses}</span><span>{score[key].falseAlarms}</span>
          </div>
        ))}
      </div>
      <p className="hint">Score = hits ÷ (matches + wrong taps).<br />Warm-ups don’t count.</p>
      {!saved && <p className="warning" role="alert">Storage unavailable. This score will be lost when you close or refresh the page. You can export it in Progress.</p>}
      {newLevel > level ? <>
        <button className="primary" onClick={() => play(newLevel)}><ArrowUp size={21} />Level up to {newLevel}-Back</button>
        <button className="secondary replay" onClick={() => play(level)}><RotateCcw size={19} />Replay {level}-Back</button>
      </> : <>
        {newLevel < level && <p className="feedback">Let’s practice a shorter sequence. Next up is {newLevel}-Back.</p>}
        <button className="primary" onClick={() => play(newLevel)}><Play size={19} fill="currentColor" />Play again · {newLevel}-Back</button>
      </>}
      <button className="secondary" onClick={progress}><ChartNoAxesCombined size={20} />View progress</button>
    </div>
  )
}
