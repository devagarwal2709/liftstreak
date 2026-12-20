import { useState } from 'react'
import { displayDate } from '../lib/displayDate.js'
import { makeupPolicy } from '../lib/makeupPolicy.js'
import { decisionKey } from '../lib/makeup.js'
import CoachLink from './CoachLink.jsx'
const labels={move:'Move to a rest day',spread:'Spread the sets',easy:'Take an easy return session',skip:'Skip this workout'}
const confirmLabels = { move: 'Confirm move', spread: 'Confirm set changes', easy: 'Confirm easy session', skip: 'Confirm skip' }
const descriptions = {
  move: 'Keep the workout together on another day.',
  spread: 'Add selected sets to the rest of your week.',
  easy: 'Start again with a lower workload.',
  skip: 'Leave the rest of your schedule as it is.',
}

export default function MakeupChoices({review,busy,act}){
  const [reason,setReason]=useState('other')
  const [preview, setPreview] = useState(null)
  const offer=review.offer
  return <>
    {offer && <section className={offer.options.length === 1 ? 'makeup-offer single-option' : 'makeup-offer'}><h3>Missed {offer.name} · {displayDate(offer.source)}</h3>
      <p>{offer.options.length===1?'Skip this workout or leave it marked as missed. Neither adds sets to another day.':'Choose what fits the rest of your week.'}</p>
      {offer.note && <p>{offer.note}</p>}
      {offer.options.map(option => {
        const choice = decisionKey(option)
        const key = offer.source + choice
        const open = preview === key
        const previewId = 'makeup-preview-' + option.kind
        return <div className={'makeup-option' + (open ? ' makeup-option-open' : '')} key={option.kind}>
          <strong>{labels[option.kind]}</strong>
          <p className="muted small">{descriptions[option.kind]}</p>
          <button type="button" className="btn-ghost" aria-expanded={open} aria-controls={previewId}
            disabled={busy} onClick={() => setPreview(open ? null : key)}>{open ? 'Close preview' : 'Preview change'}</button>
          <div id={previewId} className="makeup-change" hidden={!open}>
            {option.kind === 'move' && <p className="muted small">Leave {makeupPolicy.recoveryHours} hours between workouts using the same muscles.</p>}
            {option.kind === 'skip' ? <>
              <p>Mark {displayDate(offer.source)} as skipped. Your logged sets stay saved.</p>
              <label>Reason (optional)<select value={reason} onChange={e => setReason(e.target.value)}>
                <option value="other">Prefer to skip</option><option value="sick">Sick</option><option value="injured">Injured</option><option value="travelling">Travelling</option>
              </select></label>
            </> : <><h4>What will change</h4>
              {option.kind === 'move' && <p>{offer.name} · {displayDate(offer.source)} → {displayDate(option.changes[0].date)}</p>}
              <ul>{option.changes.map(change => <li key={change.date}>
              <strong>{displayDate(change.date)} · {change.workout?.name ?? offer.name}</strong><p>{option.kind === 'move' && change.workout?.exercises?.length
                ? change.workout.exercises.filter(ex => !ex.timed).map(ex => ex.name + ' × ' + ex.sets + ' sets').join(' · ')
                : change.details.join(' · ')}</p>
            </li>)}</ul></>}
            <button type="button" className="btn-primary" disabled={busy}
              onClick={() => act('apply', offer.source, { choice, reason: option.kind === 'skip' ? reason : 'other' })}>{confirmLabels[option.kind]}</button>
          </div>
        </div>
      })}
    </section>}
    {review.active.map(d=><div className="makeup-option" key={d.source}><strong>{d.name} · {displayDate(d.source)} · {labels[d.kind]}</strong>
      {d.changes.map(c=><p key={c.date}>{displayDate(c.date)} · {c.workout?.name ?? d.name} · {c.details.join(' · ')}</p>)}
      <CoachLink kind="change" date={d.source}>Why did my plan change?</CoachLink>
      <button type="button" className="btn-ghost" disabled={busy || d.started} onClick={()=>act('undo',d.source)}>
        {d.started?'Workout already started':'Undo change'}</button></div>)}
  </>
}
