import { useEffect,useState } from 'react'
import Modal from './Modal.jsx'
import MakeupChoices from './MakeupChoices.jsx'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider.jsx'
import { useAccountData } from '../lib/accountData.jsx'
import { displayDate } from '../lib/displayDate.js'
import { dateKey } from '../lib/storage.js'
import { reminderClock, reminderDue } from '../lib/trainingCheckin.js'
import { hasTrainingProfile, scheduledWorkout } from '../lib/workoutPlan.js'
import { useBrowserReminders } from '../lib/useBrowserReminders.js'

export default function TrainingNotice({ onStreak }){
  const { pathname } = useLocation()
  const { user } = useAuth()
  const {data,profile,ready,favourites}=useAccountData()
  const [review,setReview]=useState(null)
  const [plan, setPlan] = useState(null)
  const [now,setNow]=useState(()=>new Date())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [dismissed, setDismissed] = useState('')
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const due = reminderDue(review, now)
  const path = scheduledWorkout(plan, dateKey(now)) ? '/workout' : '/workout?mode=custom'
  useBrowserReminders(review?.notification, due, path)
  useEffect(()=>{
    if(!ready)return
    let active=true,lastDate='',savedZone='',lastZoneDate='',generation=0
    const refresh=async()=>{
      const current=++generation,instant=new Date()
      lastDate=dateKey(instant);lastZoneDate=reminderClock(savedZone || zone,instant).date
      try{
        const plan=hasTrainingProfile(profile) ? await data.getPlan(profile,favourites) : null
        const next=await data.coaching(lastDate,zone,plan)
        if(active && generation===current){
          savedZone=next.settings.zone;lastZoneDate=reminderClock(savedZone).date
          onStreak?.(next.streak)
          setPlan(plan);setReview(next);setNow(new Date())
        }
      }catch{if(active && generation===current)setReview(null)}
    }
    refresh()
    const interval=setInterval(()=>{
      const instant=new Date()
      if(dateKey(instant)!==lastDate || reminderClock(savedZone || zone,instant).date!==lastZoneDate)refresh()
      else setNow(instant)
    },30000)
    window.addEventListener('focus',refresh)
    return ()=>{active=false;clearInterval(interval);window.removeEventListener('focus',refresh)}
  },[data,profile,ready,favourites,zone,onStreak])
  const [reviewing, setReviewing] = useState(false)
  const offer = plan && review?.offer?.source < dateKey(now) ? review.offer : null
  const offerKey = offer ? 'gf-dismissed-missed-' + (user?.id ?? 'guest') + '-' + offer.source : ''
  let alreadyDismissed = dismissed === offerKey
  try { alreadyDismissed ||= Boolean(offerKey && sessionStorage.getItem(offerKey)) } catch {}
  const showOffer = pathname === '/' && Boolean(offer) && !alreadyDismissed
  if (!due && !showOffer) return null
  async function snooze() {
    setBusy(true)
    setError('')
    try { setReview(await data.coachAction(dateKey(), zone, plan, 'snooze')) }
    catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }
  return <>
    {due && <aside className="training-notice" aria-label="Scheduled reminder">
      <Link to={path}>Training reminder · Open workout</Link>
      <button type="button" className="btn-ghost sm" disabled={busy} onClick={snooze}>Snooze 30 min</button>
      {error && <span role="alert">{error}</span>}
    </aside>}
    {showOffer && <aside className="home-missed-notice" aria-label="Missed workout">
      <p><strong>Missed {offer.name} on {displayDate(offer.source, 'short')}?</strong> Review the options for this week.</p>
      <button type="button" className="btn-ghost sm" onClick={() => setReviewing(true)}>Review workout</button>
      <Modal open={reviewing} titleId="missed-title" onClose={busy ? undefined : () => setReviewing(false)}>
        <h2 id="missed-title">Review workout</h2>
        <MakeupChoices review={review} busy={busy} act={async (action, date, details) => {
          setBusy(true)
          setError('')
          try {
            await data.coachAction(dateKey(), zone, plan, action, date, details)
            window.location.reload()
          } catch (err) { setError(err.message); setBusy(false) }
        }} />
        {error && <p role="alert">{error}</p>}
        <button type="button" data-initial-focus className="btn-ghost" disabled={busy} onClick={() => setReviewing(false)}>Cancel</button>
      </Modal>
      <button type="button" className="amber-link small" onClick={() => {
        setDismissed(offerKey)
        try { sessionStorage.setItem(offerKey, '1') } catch {}
      }}>Dismiss</button>
    </aside>}
  </>
}
