import { useState } from 'react'
import {
  ChartNoAxesCombined, CircleHelp, Layers, Minus, Play, Plus, Settings as Gear, Timer,
  Volume2, VolumeX,
} from 'lucide-react'
import { Board, Flourish, Scene } from './Board'
import { Modal } from './Modal'
import { Results, Rules, SettingsPanel } from './Panels'
import Game from './Game'
import Progress from './Progress'
import { prepareVoice, say } from './audio'
import { MAX_LEVEL, MIN_LEVEL, nextLevel, type Score, type Settings } from './engine'
import { loadHistory, saveSession } from './history'
import { readPreferences, savePreferences, type Preferences } from './preferences'

type Panel = 'Progress' | 'How to play' | 'Settings' | 'Session complete'

export default function App() {
  const [prefs, setPrefs] = useState(readPreferences)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [game, setGame] = useState<Promise<boolean> | null>(null)
  const [sessions, setSessions] = useState(loadHistory)
  const [saved, setSaved] = useState(true)
  const { level, rounds, pace, muted } = prefs

  function update(patch: Partial<Preferences>) {
    const updated = { ...prefs, ...patch }
    setPrefs(updated)
    savePreferences(updated)
  }

  function play(selectedLevel: number) {
    if (selectedLevel !== level) update({ level: selectedLevel })
    setPanel(null)
    setGame(muted ? Promise.resolve(false) : prepareVoice())
  }

  function finish(settings: Settings, score: Score) {
    const timestamp = Date.now()
    const session = { id: crypto.randomUUID?.() ?? timestamp + '-' + Math.random(), timestamp, settings, score }
    setSaved(saveSession(session))
    setSessions([session, ...sessions])
    setGame(null)
    update({ level: nextLevel(settings, score) })
    setPanel('Session complete')
  }

  function showProgress() {
    // Include results from other tabs, retaining any unsaved results in memory.
    const all = new Map([...sessions, ...loadHistory()].map(item => [item.id, item]))
    setSessions([...all.values()].sort((a, b) => b.timestamp - a.timestamp))
    setPanel('Progress')
  }

  function toggleSound() {
    update({ muted: !muted })
    if (muted) prepareVoice().then(ok => { if (ok) say('B') })
  }

  const close = () => setPanel(null)
  const toggleLabel = muted ? 'Enable sound' : 'Mute sound and show letters'
  return (
    <div className={game ? 'app active-game' : 'app'}>
      <Scene />
      <header>
        <div className="brand"><img src="./lotus.webp" alt="" />Echo Pond</div>
        {!game && (
          <nav aria-label="Game controls">
            <button className="nav-action" aria-label="How to play" onClick={() => setPanel('How to play')}>
              <CircleHelp /><span>How to play</span>
            </button>
            <button className="nav-action" aria-label="Progress" onClick={showProgress}>
              <ChartNoAxesCombined /><span>Progress</span>
            </button>
            <span className="separator" />
            <button className="icon" aria-label={toggleLabel} title={toggleLabel} onClick={toggleSound}>
              {muted ? <VolumeX /> : <Volume2 />}
            </button>
            <button className="icon" title="Settings" aria-label="Settings" onClick={() => setPanel('Settings')}>
              <Gear />
            </button>
          </nav>
        )}
      </header>
      {game ? <Game prefs={prefs} ready={game} onFinish={finish} onExit={() => setGame(null)} /> : (
        <main className="home">
          <h1><Flourish />Dual N-Back<Flourish /></h1>
          <p className="intro">Match the position or {muted ? 'letter' : 'sound'} from <b>{level} {level === 1 ? 'round' : 'rounds'} ago.</b></p>
          <Board position={4} />
          <div className="level-control">
            <button className="round" aria-label="Decrease level" disabled={level <= MIN_LEVEL}
              onClick={() => update({ level: level - 1 })}><Minus /></button>
            <strong aria-live="polite">{level}-Back</strong>
            <button className="round" aria-label="Increase level" disabled={level >= MAX_LEVEL}
              onClick={() => update({ level: level + 1 })}><Plus /></button>
          </div>
          <button className="primary start" onClick={() => play(level)}><Play fill="currentColor" />Start session</button>
          <button className="summary" onClick={() => setPanel('Settings')} aria-label={`Session settings, ${rounds} rounds, ${pace} seconds per round`}>
            <Layers />{rounds} rounds<i /><Timer />{pace}s per round
          </button>
        </main>
      )}
      {panel && <Modal title={panel} key={panel} onClose={close}>
        {panel === 'Progress' && <Progress sessions={sessions} />}
        {panel === 'How to play' && <Rules level={level} muted={muted} close={close} />}
        {panel === 'Settings' && <SettingsPanel prefs={prefs} update={update} close={close} />}
        {panel === 'Session complete' && sessions[0] && <Results session={sessions[0]} newLevel={level}
          saved={saved} play={play} progress={showProgress} />}
      </Modal>}
    </div>
  )
}
