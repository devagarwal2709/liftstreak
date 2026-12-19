import { Icon } from '../ui/Icon.jsx'
import { ProgressRing } from '../ui/Progress.jsx'
import { Link } from 'react-router-dom'
import ShareRecap from './ShareRecap.jsx'

export function RestBar({ rest }) {
  const { timer, left } = rest
  if (!timer) return null
  const status = !left ? 'Rest complete' : timer.pausedSeconds ? 'Rest paused' : 'Rest timer'
  return <section aria-label="Rest timer" className="timer-bar visible" data-complete={left === 0 || undefined}>

    <div className="nav-inner">
      <div className="rest-clock">
        <ProgressRing value={left / Math.max(1, timer.duration || left)} size={40} tone={left <= 10 ? 'warning' : 'accent'} />
        <span className="count-accessible" role="status" aria-live="polite">
          {!left ? status : left === 10 && !timer.pausedSeconds ? '10 seconds remaining' : ''}
        </span>
        <div><div className="mono-label tight">{status}</div>
        <div role="timer" aria-live="off" data-paused={timer.pausedSeconds ? true : undefined} className={'timer-value' + (left <= 10 && left > 0 ? ' urgent' : '')}>
          {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
        </div>
      </div>
      </div>
      <div className="timer-next muted small">Up next<strong>{timer.next}</strong></div>
      <div className="rest-actions">
        <button className="btn-ghost sm" type="button" disabled={!left} onClick={rest.togglePause}>{timer.pausedSeconds ? 'Resume' : 'Pause'}</button>
        <button className="btn-ghost sm" type="button" aria-label="−15s (remove 15 seconds)" disabled={left <= 15} onClick={() => rest.extend(-15)}>−15s</button>
        <button className="btn-ghost sm" type="button" aria-label="+15s (add 15 seconds)" disabled={!left} onClick={() => rest.extend(15)}>+15s</button>
        <button className="btn-ghost sm" type="button" aria-label="+30s (add 30 seconds)" disabled={!left} onClick={() => rest.extend(30)}>+30s</button>
        <button className="btn-ghost sm" type="button" onClick={rest.stop}>{left ? 'Skip rest' : 'Dismiss'}</button>
      </div>
    </div>
  </section>
}

const formatNumber = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 })

export function workoutVolume(sets) {
  return sets.reduce((sum, { reps, weightKg }) => reps > 0 && weightKg > 0 ? sum + reps * weightKg : sum, 0)
}

export function WorkoutRecap({ celebrate, id, name, completed, total, exercises, partial, records = [], next, duration, volume, notes, standalone = false, children }) {
  const Heading = standalone ? 'h1' : 'h2'
  return <section id={id} tabIndex={id ? -1 : undefined} className="card workout-recap" aria-label="Workout recap">
    {celebrate && <div className="finish-burst" aria-hidden="true">
      {Array.from({length:16}, (_,i) => <i key={i} style={{rotate:i*22.5+'deg'}}/>)}
      <svg viewBox="0 0 48 48"><path d="M12 24l8 8 16-17" pathLength="1" fill="none" stroke="currentColor" strokeWidth="4"/></svg>
    </div>}
    <p className="eyebrow">Workout recap</p>
    <Heading>{name}</Heading>
    <dl className="recap-metrics">
      <div><dt>Sets logged</dt><dd>{completed}{total != null && ' / ' + total}</dd></div>
      <div><dt>Exercises</dt><dd>{exercises}</dd></div>
      {duration > 0 && <div><dt>Elapsed time</dt><dd>{duration < 60 ? '<1' : Math.floor(duration / 60)} min</dd></div>}
      {volume > 0 && <div><dt>Logged volume</dt><dd>{formatNumber.format(volume)} kg</dd></div>}
    </dl>
    {partial && <p className="muted">Finished early. Your logged sets are saved.</p>}
    {!!records.length && <p><strong>Personal best:</strong> {records[0]}{records.length > 1 && ' and ' + (records.length - 1) + ' more'}</p>}
    {next && <p className="muted"><strong>Next session:</strong> {next}</p>}
    {notes && <p className="muted"><strong>Notes:</strong> {notes}</p>}
    {children}
    {completed > 0 && <ShareRecap name={name} completed={completed} exercises={exercises} records={records} />}
  </section>
}

export function RecapHistoryLink({ date, id }) {
  const params = new URLSearchParams({ date, ...(id ? { session: id } : {}) })
  return <Link className="btn-ghost" to={'/history?' + params}>View in History</Link>
}

export function focusLift(id) {
  const card = document.getElementById(id)
  const fold = card?.closest('details')
  if (fold) fold.open = true
  card?.focus({ preventScroll: true })
  card?.scrollIntoView({ block: 'start', behavior: 'instant' })
}

export function ExerciseNavigation({ index, exercises, jump }) {
  return <div className="logger-nav" role="group" aria-label="Move between exercises">
    <span className="small muted">Exercise {index + 1} of {exercises.length}</span>
    <button type="button" className="btn-ghost sm" disabled={index === 0} onClick={() => jump(exercises[index - 1])}>← Previous exercise</button>
    <button type="button" className="btn-ghost sm" disabled={index + 1 === exercises.length} onClick={() => jump(exercises[index + 1])}>Next exercise <Icon name="arrow" size={16} /></button>
  </div>
}
