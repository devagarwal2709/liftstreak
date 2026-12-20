import { Icon } from '../ui/Icon.jsx'
import { PageHeader } from '../ui/Layout.jsx'
import { Skeleton } from '../ui/Feedback.jsx'
import { useEffect, useMemo, useRef, useState } from 'react'
import { displayDate, validDateKey } from '../lib/displayDate.js'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import Layout from '../components/Layout.jsx'
import ViewStatus from '../components/ViewStatus.jsx'
import { useAuth } from '../lib/AuthProvider.jsx'
import { api, authenticatedFetch } from '../lib/api.js'
import { routeWithReturn } from '../lib/routes.js'

import { durationChanges, hasTrainingProfile } from '../lib/workoutPlan.js'
import { useAccountData } from '../lib/accountData.jsx'
const STARTERS = [
  ['My training plan', 'Show my current workout plan.'],
  ['Find squat exercises', 'Find squat exercises in the library.'],
  ['Shorter workout', 'Propose a shorter workout.'],
  ['Recent workouts', 'Summarise my workout logs from the last two weeks.'],
  ['Food diary', 'What meals did I log today?'],
  ['Meal plan', 'Show my meal plan for today.'],
  ['Food search', 'Find food rajma.'],
  ['Nutrition targets', 'What are my saved calorie and macro targets?'],
]
const LIMIT = 600
const contextualQuestions = {
  why: 'Why is this exercise in my workout?',
  next: 'What should I lift next for this exercise?',
  change: 'Why did my plan change on this date?',
}

function CoachReply({ text }) {
  const lines = text.split('\n')
  const source = lines.find(line => /^Source: (?:your saved schedule change in History|saved workout for \d{4}-\d{2}-\d{2}|current schedule for \d{4}-\d{2}-\d{2}|\d{4}-\d{2}-\d{2} · set \d+)/.test(line))
  if (!source) return <p>{text}</p>
  const date = source.match(/\d{4}-\d{2}-\d{2}/)?.[0]
  return <>
    <p>{lines.filter(line => line !== source).join('\n')}</p>
    <div className="coach-source">
      <span className="muted small">Source named in reply</span><p>{source.slice('Source: '.length)}</p>
      <Link to={source.startsWith('Source: current schedule') ? '/plan'
        : date ? '/history?date=' + date : '/history?view=calendar'} className="amber-link small">
        {source.startsWith('Source: current schedule') ? 'Open plan' : date ? 'Open workout history for ' + displayDate(date) : 'Open training calendar'} <Icon name="arrow" size={16} />
      </Link>
    </div>
  </>
}

async function readReply(body, receive) {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffered = ''
  try {
    while (true) {
      const { value, done } = await reader.read()
      buffered += decoder.decode(value, { stream: !done })
      const lines = buffered.split('\n')
      buffered = lines.pop()
      for (const line of lines) if (line) receive(JSON.parse(line))
      if (done) {
        if (buffered.trim()) receive(JSON.parse(buffered))
        return
      }
    }
  } finally {
    reader.releaseLock()
  }
}

export default function Coach() {
  const { user, loading } = useAuth()
  const { search } = useLocation()
  const [params, setParams] = useSearchParams()
  const kind = params.get('context')
  const date = params.get('date')
  const slug = params.get('exercise')
  const context = useMemo(() => {
    if (!validDateKey(date)) return null
    if (kind === 'change') return { kind, date }
    return (kind === 'why' || kind === 'next') && /^[a-z0-9_-]{1,200}$/i.test(slug ?? '') ? { kind, date, slug } : null
  }, [kind, date, slug])
  const clearContext = () => {
    if (!context) return
    setParams(current => {
      const next = new URLSearchParams(current)
      for (const key of ['context', 'date', 'exercise']) next.delete(key)
      return next
    }, { replace: true })
  }
  return (
    <Layout pageClass="coach-page">
      <header className="coach-heading">
        <PageHeader title="Training coach" />
      </header>
      {loading ? <ViewStatus kind="loading" title="Loading your account…" /> : user
        ? <CoachChat key={user.id} context={context} clearContext={clearContext} />
        : <div className="card coach-gate">
            <h2>Coach requires an account</h2>
            <p>Log in to ask about your saved plan and workouts.</p>
            <Link to={routeWithReturn('/login', '/coach' + (context ? search : ''))} className="btn-primary">Log in to use Coach</Link>
          </div>}
    </Layout>
  )
}

function DurationPreview({ profile, favourites, minutes }) {
  const days = useMemo(() => durationChanges(profile, favourites, minutes), [profile, favourites, minutes])
  return <section className="duration-preview">
    <h4>Changes to a usual week</h4>
    {days.length ? days.map(day => <div key={day.index}>
      <strong>{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][day.index]} · {day.name}</strong>
      <ul>{day.changes.map(ex => <li key={ex.id}>{ex.name} · {ex.from} → {ex.to} sets</li>)}</ul>
    </div>) : <p>The time budget changes. Exercises and sets stay the same.</p>}
    <p className="small muted">Started workouts keep their saved exercises. Individual rescheduled days may differ.</p>
  </section>
}

function CoachChat({ context, clearContext }) {
  const { reload, profile, favourites } = useAccountData()
  const canPreview = proposal => hasTrainingProfile(profile) && (profile.sessionMinutes ?? 45) === (proposal.from ?? 45)
  const [deciding, setDeciding] = useState(false)
  async function decide(id, approve) {
    setDeciding(true)
    setError('')
    try {
      const { message } = await api('POST', '/coach/proposals/' + encodeURIComponent(id), { approve })
      setMessages(items => items.map(item => item.id === id ? message : item))
      if (message.proposal.status === 'approved') await reload()
    } catch (err) {
      setError(err.message || 'Reopen this chat to check the decision.')
    } finally {
      setDeciding(false)
    }
  }
  const [chats, setChats] = useState([])
  const [chatList, setChatList] = useState('loading')
  const [retryList, setRetryList] = useState(0)
  const [aiEnabled, setAIEnabled] = useState(false)
  const [chatId, setChatId] = useState(null)
  const [messages, setMessages] = useState([])
  const [matches, setMatches] = useState([])
  const [draft, setDraft] = useState(() => context ? contextualQuestions[context.kind] : '')
  const [error, setError] = useState('')
  const [failedChat, setFailedChat] = useState(null)
  const [retrySend, setRetrySend] = useState(null)
  const [busy, setBusy] = useState(false)
  const [loadingChat, setLoadingChat] = useState(false)
  const controller = useRef(null)
  const thread = useRef(null)
  const follow = useRef(true)
  const input = useRef(null)
  const opening = useRef(0)
  useEffect(() => {
    if (context) {
      setDraft(contextualQuestions[context.kind])
      setRetrySend(null)
    }
  }, [context])

  useEffect(() => {
    let active = true
    setChatList('loading')
    api('GET', '/coach/conversations')
      .then(result => {
        if (active) {
          setChats(current => [...current, ...result.conversations.filter(chat => !current.some(item => item.id === chat.id))])
          setAIEnabled(result.aiEnabled)
          setChatList('ready')
        }
      })
      .catch(() => { if (active) setChatList('error') })
    return () => { active = false }
  }, [retryList])
  useEffect(() => () => { opening.current++; controller.current?.abort() }, [])

  useEffect(() => {
    if (follow.current && thread.current) thread.current.scrollTop = thread.current.scrollHeight
  }, [messages])

  function newChat() {
    opening.current++
    setLoadingChat(false)
    setChatId(null)
    follow.current = true
    setMessages([])
    setMatches([])
    setDraft('')
    clearContext()
    setError('')
    setFailedChat(null)
    setRetrySend(null)
    input.current?.focus()
  }

  async function openChat(id) {
    const request = ++opening.current
    setLoadingChat(true)
    setError('')
    setFailedChat(null)
    setRetrySend(null)
    try {
      const chat = await api('GET', '/coach/conversations/' + encodeURIComponent(id))
      if (request !== opening.current) return
      setChatId(id)
      follow.current = true
      setMessages(chat.messages)
      setMatches([])
      setDraft('')
      clearContext()
    } catch {
      if (request === opening.current) setFailedChat(id)
    } finally {
      if (request === opening.current) setLoadingChat(false)
    }
  }

  async function send(text, selectedContext) {
    const question = text.trim()
    if (!question || question.length > LIMIT || controller.current || loadingChat) return
    const request = new AbortController()
    controller.current = request
    setBusy(true)
    setError('')
    setFailedChat(null)
    setRetrySend(null)
    let startedChat = null
    let receivedReply = false
    try {
      const response = await authenticatedFetch('POST', '/coach/messages', {
        text: question, conversationId: chatId || undefined,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        ...(selectedContext ? { context: selectedContext } : {}),
      }, request.signal)
      await readReply(response.body, event => {
        if (event.type === 'started') {
          startedChat = event.conversationId
          setDraft('')
          if (selectedContext) clearContext()
          setMatches([])
          setChatId(event.conversationId)
          setMessages(current => [...current, event.message])
          setChats(current => {
            const chat = current.find(item => item.id === event.conversationId)
            return [{ id: event.conversationId, title: chat?.title || question.slice(0, 65) },
              ...current.filter(item => item.id !== event.conversationId)].slice(0, 30)
          })
        }
        if (event.type === 'reply') {
          receivedReply = true
          setMessages(current => [...current, event.message])
          setMatches(event.exercises)
        }
        if (event.type === 'error') throw new Error(event.message)
      })
      if (!receivedReply) throw new Error('The reply was interrupted. Reopen the chat to check for a saved reply.')
    } catch (err) {
      if (!request.signal.aborted) {
        setError(err.message || 'Couldn’t send your question.')
        if (startedChat) setFailedChat(startedChat)
        else setRetrySend({ question, context: selectedContext })
      }
    } finally {
      controller.current = null
      if (!request.signal.aborted) setBusy(false)
    }
  }

  const prompts = STARTERS.map(([label, question]) => <button key={label} type="button" disabled={busy} onClick={() => {
    setDraft(question); setRetrySend(null); input.current?.focus()
  }}>{label}<Icon name="arrow" size={16} /></button>)
  return (
    <div className="coach-grid">
      <section className={messages.length ? "coach-panel card chatting" : "coach-panel card"} aria-label="Training conversation">
        <div className="coach-mode"><span aria-hidden="true" />{aiEnabled ? 'AI coach enabled' : 'LiftStreak guide'}</div>
        <form className="coach-compose" onSubmit={event => { event.preventDefault(); send(draft, context) }}>
          {context && <div className="coach-context-preview">
            <Link className="amber-link small" to={'/history?' + new URLSearchParams({ date: context.date,
              ...(context.kind === 'change' ? { view: 'calendar' } : {}) })}>
              {context.kind === 'change' ? 'Schedule change' : context.slug.replaceAll('_', ' ')} · {displayDate(context.date)}
            </Link>
            <button type="button" className="amber-link small" disabled={busy} onClick={() => {
              clearContext(); setRetrySend(null); input.current?.focus()
            }}>Clear context</button>
          </div>}
          {failedChat && <ViewStatus kind="error" title="Reload the saved chat" retry={() => openChat(failedChat)} />}
          {error && <p className="error" role="alert">{error}{retrySend && <> <button type="button" className="amber-link"
            onClick={() => send(retrySend.question, retrySend.context)}>Retry question</button></>}</p>}
          <label className="mono-label" htmlFor="coach-question">Your question</label>
          <textarea ref={input} id="coach-question" rows={2} maxLength={LIMIT} value={draft} disabled={busy}
            placeholder="Ask about your training…" onChange={event => { setDraft(event.target.value); setRetrySend(null) }} />
          <div className="coach-actions">
            <span className="muted small">{draft.length}/{LIMIT}</span>
            <button className="btn-primary" disabled={busy || loadingChat || !draft.trim()}>Send <span aria-hidden="true">↑</span></button>
          </div>
          <p className="muted small">Chats are saved. When AI is enabled, relevant training and nutrition data and your question go to the AI provider. For medical advice, speak with a qualified professional.</p>
        </form>
        <div className="coach-thread" ref={thread} onScroll={({ currentTarget: el }) => {
          follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 32
        }} role="log" aria-label="Messages" aria-busy={loadingChat}>
          {loadingChat ? <p className="muted" role="status">Opening chat…</p> : !messages.length ? (
            <div className="coach-starters">
              <div className="coach-prompts">
                {prompts.slice(0, 2)}
                <details><summary>More questions</summary><div className="coach-prompts">{prompts.slice(2)}</div></details>
              </div>
            </div>
          ) : messages.map(message => (
            <article className={'coach-message ' + (message.role === 'user' ? 'coach-user' : 'coach-answer')} key={message.id}>
              <strong>{message.role === 'user' ? 'You' : 'Coach'}</strong>
              {message.role === 'user' ? <p>{message.text}</p> : <CoachReply text={message.text} />}
              {message.proposal && (message.proposal.status === 'pending'
                ? <div className="coach-proposal">
                    <h3>Proposed workout duration</h3>
                    <dl>
                      <div><dt>Current plan</dt><dd>{message.proposal.from ?? 45} min</dd></div>
                      <div><dt>Suggested plan</dt><dd>{message.proposal.to} min</dd></div>
                    </dl>
                    <p className="small">{Math.abs(message.proposal.to - (message.proposal.from ?? 45))} minutes {message.proposal.to < (message.proposal.from ?? 45) ? 'less' : 'more'} per future scheduled workout.</p>
                    {canPreview(message.proposal)
                      ? <DurationPreview profile={profile} favourites={favourites} minutes={message.proposal.to} />
                      : <p>Current plan unavailable or changed. Open Plan and request a new preview.</p>}
                    <div className="coach-actions">
                      <button className="btn-ghost" disabled={deciding || busy || !canPreview(message.proposal)} onClick={() => decide(message.id, true)}>Apply change</button>
                      <button className="btn-ghost" disabled={deciding || busy} onClick={() => decide(message.id, false)}>Keep current plan</button>
                    </div>
                  </div>
                : <p role="status">{{
                    approved: <>Workout duration updated to {message.proposal.to} min. <Link className="amber-link" to="/plan">View updated plan</Link></>,
                    declined: 'Kept your current plan.', expired: 'Your plan changed since this suggestion. Ask for a new one.',
                  }[message.proposal.status]}</p>)}
            </article>
          ))}
          {matches.length > 0 && <div className="coach-results">
            {matches.map(exercise => <Link key={exercise.slug} to={'/exercises/' + encodeURIComponent(exercise.slug)}>{exercise.name} <Icon name="arrow" size={16} /></Link>)}
          </div>}
          {busy && <p className="coach-wait muted loading-label" role="status">Preparing your reply…</p>}
        </div>

      </section>
      <aside className="coach-sidebar card" aria-label="Saved chats">
        <button type="button" className="btn-ghost" onClick={newChat} disabled={busy || deciding}><span aria-hidden="true">＋</span> New chat</button>
        <h2>Saved chats</h2>
        {chatList === 'loading' && <Skeleton shape="list" label="Loading saved chats…" />}
        {chatList === 'error' && <ViewStatus kind="error" title="Couldn’t load saved chats" retry={() => setRetryList(n => n + 1)} />}
        {chatList === 'ready' && !chats.length && <p className="muted small">Your chats will appear here.</p>}
        {chats.map(chat => (
          <button key={chat.id} type="button" className="coach-history" disabled={busy || deciding}
            aria-current={chat.id === chatId ? 'true' : undefined} onClick={() => openChat(chat.id)}>
            {chat.title}
          </button>
        ))}
      </aside>
    </div>
  )
}
