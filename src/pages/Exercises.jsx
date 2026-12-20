import { Icon } from '../ui/Icon.jsx'
import { PageHeader } from '../ui/Layout.jsx'
import { Skeleton } from '../ui/Feedback.jsx'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigationType, useSearchParams } from 'react-router-dom'
import Modal from '../components/Modal.jsx'
import Layout from '../components/Layout.jsx'
import ExercisePreview from '../components/ExercisePreview.jsx'
import ViewStatus from '../components/ViewStatus.jsx'
import { fetchExercises, fetchExerciseMeta, titleCase } from '../lib/library.js'
import { useAccountData } from '../lib/accountData.jsx'
import { useAuth } from '../lib/AuthProvider.jsx'
import { trackingLabels } from '../lib/exerciseTracking.js'

const PAGE = 30
const recentKey = 'gf-exercise-searches'
const browseKey = 'gf-exercise-browse'
const emptyFilters = { q: '', muscle: '', equipment: '', level: '', category: '', favOnly: false }
let recentBrowses

function browseSnapshots() {
  if (!recentBrowses) {
    try {
      const saved = JSON.parse(sessionStorage.getItem(browseKey))
      recentBrowses = Array.isArray(saved) ? saved.filter(item => Array.isArray(item?.items)) : []
    } catch { recentBrowses = [] }
  }
  return recentBrowses
}

function rememberBrowse(snapshot) {
  recentBrowses = [snapshot, ...browseSnapshots().filter(item => item.key !== snapshot.key)].slice(0, 3)
  try { sessionStorage.setItem(browseKey, JSON.stringify(recentBrowses)) } catch {}
}

function Filter({ label, value, choices = [], change }) {
  return <label>{label}<select className="select" value={value} onChange={e => change(e.target.value)}>
    <option value="">Any</option>
    {choices.map(option => <option key={option} value={option}>{titleCase(option)}</option>)}
  </select></label>
}

function recentQueries() {
  try {
    const items = JSON.parse(localStorage.getItem(recentKey))
    return Array.isArray(items) ? items.filter(item => typeof item === 'string').slice(0, 5) : []
  } catch { return [] }
}

// Wait until the user stops typing before searching
function useDebounced(value, ms) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

export default function Exercises() {
  const { data, ready, favourites, saveFavourite } = useAccountData()
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const { search, state, key } = useLocation()
  const navigationType = useNavigationType()
  const f = { q: (params.get('q') ?? '').slice(0, 100), muscle: params.get('muscle') || '',
    equipment: params.get('equipment') || '', category: params.get('category') || '',
    level: params.get('level') || '', favOnly: params.get('favOnly') === '1' }
  const sort = params.get('sort') === 'name-desc' ? 'name-desc' : 'name-asc'
  const q = useDebounced(f.q, 250)
  const [recent, setRecent] = useState(recentQueries)
  const [expanded, setExpanded] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const favouritesButton = useRef(null)
  const searchField = useRef(null)
  const cardLinks = useRef(new Map())
  const [savedBrowse] = useState(() => browseSnapshots().find(item => item.search === search &&
    (state?.restoreLibrary === item.key || (navigationType === 'POP' && key === item.key))))
  const restore = useRef(savedBrowse)
  const [returnPosition, setReturnPosition] = useState(null)
  const [meta, setMeta] = useState(() => restore.current?.meta ?? null)
  const [retry, setRetry] = useState(0)
  const [metaError, setMetaError] = useState(false)
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [pageError, setPageError] = useState('')
  const [favError, setFavError] = useState('')
  const [favNotice, setFavNotice] = useState('')
  const [pendingFav, setPendingFav] = useState('')
  const pageRequest = useRef(0)
  const favLock = useRef(false)
  function updateFilters(values) {
    setParams(current => {
      const next = new URLSearchParams(current)
      for (const [key, value] of Object.entries(values)) {
        if (value) next.set(key, value === true ? '1' : value)
        else next.delete(key)
      }
      return next
    }, { replace: true })
  }
  const set = (key, value) => updateFilters({ [key]: value })
  const { muscle, equipment, level, category, favOnly } = f
  const browseOwner = favOnly ? user?.id ?? 'guest' : ''
  const activeFilters = Object.entries({ muscle, equipment, level, category }).filter(([, value]) => value)
  const advancedCount = activeFilters.length
  const filteredFavourites = favOnly ? favourites : undefined
  const savedKey = filteredFavourites?.join(',')
  const favouriteSource = favOnly ? data : null
  const readyForQuery = !favOnly || ready
  const waitingForQuery = f.q !== q
  const loadPage = useCallback(offset => {
    const query = { q, muscle, equipment, level, category, sort, limit: PAGE, offset }
    return favouriteSource ? favouriteSource.searchFavourites(filteredFavourites, query) : fetchExercises(query)
  }, [q, muscle, equipment, level, category, sort, favouriteSource, filteredFavourites])

  useEffect(() => {
    let active = true
    setMetaError(false)
    fetchExerciseMeta().then(result => { if (active) setMeta(result) }).catch(() => { if (active) setMetaError(true) })
    return () => { active = false }
  }, [retry])

  // Every time the search or a filter changes, fetch page 1 again from the API
  useEffect(() => {
    if (waitingForQuery || !readyForQuery) return
    let cancelled = false
    pageRequest.current++
    setError('')
    setPageError('')
    const previous = restore.current
    restore.current = null
    if (previous?.search === search && previous.savedKey === savedKey && previous.owner === browseOwner) {
      setItems(previous.items); setTotal(previous.total); setLoading(false)
      setReturnPosition(previous)
      return
    }
    setLoading(true)
    setItems([])
    setTotal(0)
    loadPage(0)
      .then(d => {
        if (cancelled) return
        setItems(d.items)
        setTotal(d.total)
        if (previous) setReturnPosition(previous)
      })
      .catch(e => { if (!cancelled) setError(e.message) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true; pageRequest.current++ }
  }, [readyForQuery, loadPage, retry, savedKey, search, waitingForQuery, browseOwner])

  useEffect(() => {
    if (!returnPosition) return
    const link = cardLinks.current.get(returnPosition.slug)
    const restored = returnPosition.top != null && Boolean(link)
    if (restored) window.scrollBy({ top: link.getBoundingClientRect().top - returnPosition.top, behavior: 'instant' })
    if (link) link.focus({ preventScroll: restored })
    else (f.favOnly ? favouritesButton : searchField).current?.focus()
    setReturnPosition(null)
  }, [returnPosition, f.favOnly])

  async function more() {
    if (loading || waitingForQuery) return
    const request = ++pageRequest.current
    setLoading(true)
    setPageError('')
    try {
      const d = await loadPage(items.length)
      if (request !== pageRequest.current) return
      setItems(prev => [...prev, ...d.items])
      setTotal(d.total)
      if (d.items.length) setReturnPosition({ slug: d.items[0].slug })
    } catch (e) {
      if (request === pageRequest.current) setPageError(e.message)
    } finally {
      if (request === pageRequest.current) setLoading(false)
    }
  }

  const clear = () => updateFilters(emptyFilters)
  async function toggleFavourite(item, saved) {
    if (!ready || favLock.current) return
    favLock.current = true
    setPendingFav(item.slug); setFavError(''); setFavNotice('')
    try {
      await saveFavourite(item.slug, !saved)
      if (favOnly && saved) favouritesButton.current?.focus()
      setFavNotice(item.name + (saved ? ' removed from favourites.' : ' saved to favourites.'))
    } catch (err) { setFavError(err.message) }
    finally { favLock.current = false; setPendingFav('') }
  }
  function remember(search) {
    const term = search.trim().slice(0, 100)
    if (!term) return
    const updated = [term, ...recent.filter(item => item.toLowerCase() !== term.toLowerCase())].slice(0, 5)
    setRecent(updated)
    try { localStorage.setItem(recentKey, JSON.stringify(updated)) } catch {}
  }

  const busy = loading || waitingForQuery
  return (
    <Layout back="/" backLabel="Today" pageClass="exercise-library-page">
      <header className="page-header library-heading">
        <div>
          <PageHeader title="Exercise library" />
          <p className="muted">Find a movement, see how to do it, and save it for your next workout.</p>
        </div>
        <nav className="btn-row" aria-label="Exercise views"><span className="chip on" aria-current="page">Library</span><Link className="chip" to="/muscles">Muscle map <Icon name="arrow" size={16} /></Link></nav>
      </header>

      <section className="library-controls" aria-label="Find exercises">
        <div className="library-controls-row">
          <form className="library-search" role="search" onSubmit={e => { e.preventDefault(); remember(f.q) }}>
            <div className="query-box">
              <input id="library-search" ref={searchField} className="search-input" type="search" maxLength={100} aria-label="Search exercises" placeholder="Try plank or OHP" value={f.q} onChange={e => set('q', e.target.value)} />
              {f.q && <button type="button" aria-label="Clear search" onClick={() => {
                set('q', ''); searchField.current?.focus()
              }}>×</button>}
            </div>
            <button type="submit" className={!busy && !items.length ? "btn-ghost" : "btn-primary"}>Search</button>
          </form>
          <div className="library-toolbar">
            <label>Sort by<select className="select" value={sort} onChange={event => set('sort', event.target.value === 'name-asc' ? '' : 'name-desc')}>
              <option value="name-asc">Name A–Z</option><option value="name-desc">Name Z–A</option>
            </select></label>
            {meta && <button type="button" className="btn-ghost sm" aria-haspopup="dialog" onClick={() => setFiltersOpen(!filtersOpen)}>
              More filters{advancedCount > 0 && ' (' + advancedCount + ')'}
            </button>}
            <button type="button" ref={favouritesButton} className={'chip' + (favOnly ? ' on' : '')} aria-pressed={favOnly} disabled={!ready} onClick={() => set('favOnly', !favOnly)}>★ Favourites</button>
            {meta?.muscles?.length > 4 && <button className="chip" type="button" aria-controls="muscle-options"
              aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
              {expanded ? 'Collapse groups' : 'Show all groups'}
            </button>}
          </div>
          {meta && <Modal open={filtersOpen} titleId="library-filters" onClose={()=>setFiltersOpen(false)}>
            <h2 id="library-filters">Filter exercises</h2>
            <div className="library-advanced-filters">
              <Filter label="Muscle group" choices={meta.muscles} value={muscle} change={value => set('muscle', value)} />
              <Filter label="Equipment" choices={meta.equipment} value={equipment} change={value => set('equipment', value)} />
              <Filter label="Experience level" choices={meta.levels} value={level} change={value => set('level', value)} />
              {meta.categories?.length > 0 && <Filter label="Exercise type" choices={meta.categories} value={category} change={value => set('category', value)} />}
            </div>
            <div className="btn-row filter-actions">
              <button type="button" className="btn-primary" onClick={() => setFiltersOpen(false)}>Show results</button>
              <button type="button" className="btn-ghost" disabled={!advancedCount && !favOnly}
                onClick={() => updateFilters({ muscle: '', equipment: '', level: '', category: '', favOnly: false })}>Clear filters</button>
            </div>
          </Modal>}
        </div>
        {meta?.muscles?.length > 0 && <div id="muscle-options" data-expanded={expanded} className="library-muscles" role="group" aria-label="Muscle group">
          {['', ...meta.muscles].map(value => <button key={value} className={'chip' + (muscle === value ? ' on' : '')}
            type="button" aria-pressed={muscle === value} onClick={() => set('muscle', value)}>{value ? titleCase(value) : 'All muscles'}</button>)}
        </div>}
        {!f.q.trim() && !!recent.length && <div className="library-recent" aria-label="Recent exercise searches">
          <span className="muted small">Recent searches</span>
          {recent.map(term => <button key={term} type="button" className="chip" onClick={() => { set('q', term); remember(term) }}>{term}</button>)}
          <button type="button" className="amber-link small" onClick={() => {
            setRecent([])
            try { localStorage.removeItem(recentKey) } catch {}
          }}>Clear recent</button>
        </div>}
        {(f.q || activeFilters.length > 0 || favOnly) && <div className="library-filter-chips" aria-label="Active filters">
          {activeFilters.map(([key, value]) =>
            <button type="button" className="chip on" key={key} aria-label={titleCase(value) + ' filter, remove'} onClick={() => {
              set(key, ''); searchField.current?.focus()
            }}>{titleCase(value)} <span aria-hidden="true">×</span></button>)}
          <button type="button" className="amber-link clear-filters" onClick={() => { clear(); searchField.current?.focus() }}>Clear all</button>
        </div>}
      </section>
      <p role="status" className="count-accessible">{favNotice}</p>
      {favError && <p className="error" role="alert">{favError}</p>}
      {metaError && !error && <ViewStatus kind="error" title="Couldn’t load filters" retry={() => setRetry(n => n + 1)} />}
      {error && <ViewStatus kind="error" title="Couldn’t load exercises" retry={() => setRetry(n => n + 1)}>{error}</ViewStatus>}

      <div className="library-results-bar">
        {!busy && <output>{error ? '' : items.length + ' of ' + total + (total === 1 ? ' exercise' : ' exercises')}</output>}
        <a href="#library-search" className="amber-link">Refine results ↑</a>
      </div>
      {busy && (!items.length || waitingForQuery) && <Skeleton shape="card" rows={8} label="Loading exercises…" />}
      {!error && !waitingForQuery && <div className="library-grid" aria-busy={busy}>
        {items.map(e => {
          const saved = favourites?.includes(e.slug) ?? false
          return <article className="card library-card" key={e.slug}>
            <Link to={`/exercises/${encodeURIComponent(e.slug)}`} state={{ from: '/exercises' + search, librarySearch: search, libraryKey: key }}
              ref={node => { if (node) cardLinks.current.set(e.slug, node); else cardLinks.current.delete(e.slug) }}
              className="library-card-link" onClick={event => {
                remember(f.q)
                rememberBrowse({ search, key, items, total, savedKey, meta, owner: browseOwner, slug: e.slug,
                  top: event.currentTarget.getBoundingClientRect().top })
              }}>
              <ExercisePreview library slug={e.slug} equipment={e.equipment} primary={e.primary} />
              <div className="library-card-copy">
                <h2 className="row-name">{e.name}</h2>
                <p>{[e.primary.map(titleCase).join(', '), titleCase(e.equipment)].filter(Boolean).join(' · ')}</p>
              </div>
            </Link>
            <button type="button" className={'fav-btn' + (saved ? ' on' : '')} aria-label={'Favourite ' + e.name} aria-pressed={saved}
              aria-disabled={!ready || Boolean(pendingFav)} onClick={() => toggleFavourite(e, saved)}>{saved ? '★' : '☆'}</button>
            <div className="library-card-meta">
              <span className={'tag ' + (e.level === 'beginner' ? 'amber' : e.level === 'intermediate' ? 'blue' : 'muted')}>{e.level}</span>
              <span className="muted small">{[titleCase(e.category), trackingLabels[e.mode]].filter(Boolean).join(' · ')}</span>
            </div>
          </article>
        })}
      </div>}

      {!busy && !error && items.length === 0 && (
        <><ViewStatus title={favOnly ? 'No matching favourites' : 'No matching exercises'}>
          {favOnly ? 'Save exercises with the star, or browse the full library.' : 'Try a shorter exercise name or clear the filters.'}
        </ViewStatus><button className="btn-primary sm" type="button"
          onClick={clear}>Show all exercises</button></>
      )}
      {pageError && <ViewStatus kind="error" title="Couldn’t load more exercises" retry={more}>{pageError}</ViewStatus>}
      {!error && !pageError && !waitingForQuery && items.length < total && (
        <div className="btn-row center spaced">
          <button className="btn-ghost" onClick={more} disabled={loading}>{loading ? 'Loading…' : 'Show more'}</button>
        </div>
      )}
    </Layout>
  )
}
