import { useId, useState } from 'react'
import { ArrowRight, ChevronDown, Download, Smartphone, TrendingDown, TrendingUp } from 'lucide-react'
import { historyCsv, trend, type Session } from './history.ts'
import './progress.css'

const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })
const time = new Intl.DateTimeFormat(undefined, { timeStyle: 'medium' })

function group({ settings }: Session) {
  return `${settings.level}-Back · ${settings.pace}s · ${settings.captions ? 'Visible letters' : 'Audio only'}`
}

function downloadHistory(sessions: Session[]) {
  const file = new Blob([historyCsv(sessions)], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = 'echo-pond-history.csv'
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 30000)
}

function Chart({ sessions }: { sessions: Session[] }) {
  const gradient = useId()
  const comparison = trend(sessions)
  const scores = sessions.slice(0, 10).reverse().map(session => session.score.accuracy)
  const latest = scores.at(-1)
  const points = scores.map((score, i) => ({
    x: scores.length === 1 ? 50 : 100 * i / (scores.length - 1),
    y: 100 - score,
  }))
  const line = points.map(({ x, y }) => `${x},${y}`).join(' ')
  const remaining = 4 - scores.length
  const { direction, delta } = comparison ?? {}
  const Icon = direction === 'up' ? TrendingUp : direction === 'down' ? TrendingDown : ArrowRight

  return (
    <div className="progress-chart" aria-live="polite">
      <div className="progress-bar">
        {direction && delta !== undefined ? (
          <strong className="progress-change">
            <Icon size={19} aria-hidden />
            {direction === 'up' ? 'Improving' : direction === 'down' ? 'Declining' : 'Steady'}
            {' · '}{delta > 0 ? '+' : ''}{delta} pts
          </strong>
        ) : (
          <strong>{scores.length} of 4 sessions</strong>
        )}
        <span>Latest <b>{latest}%</b></span>
      </div>
      <div className="progress-graph">
        <div className="progress-axis" aria-hidden>
          <span>100%</span><span>50%</span><span>0%</span>
        </div>
        <svg role="img" aria-label={`Recent scores from oldest to newest, ${scores.join('%, ')}%`}>
          {[0, 50, 100].map(y => <line key={y} y1={y + '%'} y2={y + '%'} x2="100%" stroke="var(--line)" />)}
          {scores.length > 1 && (
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" overflow="visible">
              <defs>
                <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="100%" gradientUnits="userSpaceOnUse">
                  <stop stopColor="var(--pink)" stopOpacity=".3" />
                  <stop offset="1" stopColor="var(--pink)" stopOpacity=".02" />
                </linearGradient>
              </defs>
              <polygon points={`0,100 ${line} 100,100`} fill={`url(#${gradient})`} />
              <polyline points={line} fill="none" stroke="var(--pink)" strokeWidth="2.5"
                vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
            </svg>
          )}
          {points.map(({ x, y }, i) => (
            <circle key={i} cx={x + '%'} cy={y + '%'} r={i === scores.length - 1 ? 5 : 3.5}
              fill={i === scores.length - 1 ? 'var(--gold)' : 'var(--pink)'}>
              <title>{date.format(sessions[scores.length - i - 1]!.timestamp)} · {scores[i]}%</title>
            </circle>
          ))}
        </svg>
      </div>
      <p>
        {comparison
          ? <>Your last {comparison.window} sessions averaged <b>{comparison.recent}%</b>, compared with <b>{comparison.previous}%</b> for the previous&nbsp;{comparison.window}.</>
          : <>Play {remaining} more {remaining === 1 ? 'session' : 'sessions'} at these settings to see your trend.</>}
      </p>
    </div>
  )
}

function Entry({ session }: { session: Session }) {
  const { timestamp, settings, score } = session
  return (
    <details className="progress-entry">
      <summary>
        <time dateTime={new Date(timestamp).toISOString()}>
          {date.format(timestamp)} <span>{time.format(timestamp)}</span>
        </time>
        <span>{settings.level}-Back</span>
        <strong>{score.accuracy}%</strong>
        <ChevronDown size={16} aria-hidden />
      </summary>
      <div>
        {settings.rounds} rounds · {settings.pace}s · {settings.captions ? 'Visible letters' : 'Audio only'} · {settings.adaptive ? 'Adaptive' : 'Manual'}
      </div>
      <table aria-label="Session breakdown">
        <thead>
          <tr><th>Match</th><th>Score</th><th>Hits</th><th>Missed</th><th>Wrong</th></tr>
        </thead>
        <tbody>
          {(['position', 'sound'] as const).map(key => (
            <tr key={key}>
              <th scope="row">{key === 'position' ? 'Position' : 'Letter'}</th>
              <td>{score[key].accuracy}%</td>
              <td>{score[key].hits}</td>
              <td>{score[key].misses}</td>
              <td>{score[key].falseAlarms}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  )
}

export default function Progress({ sessions }: { sessions: Session[] }) {
  const [selected, setSelected] = useState('')
  const [limit, setLimit] = useState(10)
  const groups = [...new Set(sessions.map(group))]
  const active = groups.includes(selected) ? selected : groups[0]
  const storageNote = (
    <p className="progress-storage"><Smartphone size={15} aria-hidden />History stays in this browser on this device.</p>
  )

  if (!sessions.length) return (
    <div className="progress-empty">
      <div><img src="./lotus.webp" alt="" width="120" height="60" /></div>
      <h3>No sessions yet</h3>
      <p>Finish a session to save your first score. Play four with the same level, pace and letter display to see your trend.</p>
      {storageNote}
    </div>
  )

  return (
    <div className="progress-content">
      <div className="progress-bar">
        <h3>Score trend</h3>
        {groups.length > 1 ? (
          <div className="progress-filter">
            <select aria-label="Compare sessions by level, pace and captions"
              value={active} onChange={event => setSelected(event.target.value)}>
              {groups.map(name => <option key={name}>{name}</option>)}
            </select>
            <ChevronDown size={16} aria-hidden />
          </div>
        ) : <span>{active}</span>}
      </div>
      <Chart sessions={sessions.filter(session => group(session) === active)} />
      <div className="progress-bar">
        <h3>All sessions</h3>
        <button type="button" onClick={() => downloadHistory(sessions)}>
          <Download size={16} aria-hidden /> Export CSV
        </button>
      </div>
      {sessions.slice(0, limit).map(session => <Entry key={session.id} session={session} />)}
      {sessions.length > limit && (
        <button type="button" className="progress-more" onClick={() => setLimit(limit + 10)}>Show more sessions</button>
      )}
      {storageNote}
    </div>
  )
}
