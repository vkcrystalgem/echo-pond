export function Board({ position, turn = 0 }: { position?: number; turn?: number }) {
  return (
    <div className="board" aria-hidden="true">
      {Array.from({ length: 9 }, (_, cell) =>
        <div className={'cell' + (position === cell ? ' lit' : '')} key={cell}>
          {position === cell && (
            <div className="bloom" key={turn}>
              <img src="./lotus.webp" alt="" draggable={false} />
              <i /><i /><i />
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function Flourish() {
  return <span className="flourish" aria-hidden="true"><i /><i /></span>
}

export function Scene() {
  return (
    <div className="scene" aria-hidden="true">
      {Array.from({ length: 25 }, (_, i) => (
        <span className="firefly" key={i} style={{
          left: (i % 2 === 0 ? (i * 23) % 35 : 66 + (i * 27) % 34) + '%',
          top: (42 + (i * 13) % 55) + '%',
          animationDuration: (5 + i % 5) + 's',
          animationDelay: (-i * 1.72) + 's',
        }} />
      ))}
    </div>
  )
}
