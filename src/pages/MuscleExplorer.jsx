import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Layout from '../components/Layout.jsx'
import ExercisePreview from '../components/ExercisePreview.jsx'
import { exerciseAnatomy, regions } from '../data/exerciseAnatomy.js'
import { createAtlasRenderer } from '../lib/atlasRenderer.js'
import { fetchExercise, fetchExercises, titleCase } from '../lib/library.js'
import '../styles/muscle-map.css'

const groups = {
  Chest: ['chest'], Back: ['lats', 'traps'], Shoulders: ['shoulders'],
  Arms: ['biceps', 'triceps', 'forearms'], Core: ['abdominals'],
  Legs: ['quadriceps', 'hamstrings'], Glutes: ['glutes'], Calves: ['calves'],
}
const names = {
  chest: 'Pectoralis major', shoulders: 'Deltoid group', biceps: 'Biceps brachii',
  triceps: 'Triceps brachii', forearms: 'Forearm muscle group', lats: 'Latissimus dorsi',
  traps: 'Trapezius', abdominals: 'Abdominal muscle group', glutes: 'Gluteus maximus',
  quadriceps: 'Quadriceps femoris', hamstrings: 'Posterior thigh muscle group',
  calves: 'Gastrocnemius and soleus',
}
const defaultView = yaw => ({ yaw, pitch: 0, zoom: 1 })
const sides = [['Anterior (Front) View', 0], ['Posterior (Back) View', Math.PI]]
const posterior = key => ['lats', 'traps', 'triceps', 'glutes', 'hamstrings', 'calves'].includes(key)
const clamp = (n, low, high) => Math.max(low, Math.min(n, high))
const featured = ['Barbell_Bench_Press_-_Medium_Grip', 'Barbell_Squat', 'Barbell_Deadlift', 'Pullups', 'Plank']
const examples = [...new Set([...featured, ...Object.keys(exerciseAnatomy)])].map(slug => ({
  slug, roles: exerciseAnatomy[slug].map(list => [...new Set(list.map(key => regions[key][2]))]),
}))

async function loadAtlas(part, signal) {
  const response = await fetch('/muscle-explorer/atlas.' + part, { signal })
  if (!response.ok) throw new Error('Anatomy could not be loaded.')
  return part === 'bin' ? response.arrayBuffer() : response.json()
}

// The flat muscle map uses the same artwork as the exercise guides (public/muscle-map.svg).
// Each muscle in the explorer is made of one or more regions in that file, on the front or the back of the body.
const mapParts = {
  chest: [['front', 'chest']], shoulders: [['front', 'deltoids'], ['back', 'deltoids-back']],
  biceps: [['front', 'biceps']], triceps: [['back', 'triceps']],
  forearms: [['front', 'forearms-front'], ['back', 'forearms-back']],
  lats: [['back', 'lats']], traps: [['back', 'traps']],
  abdominals: [['front', 'abs'], ['front', 'obliques']], glutes: [['back', 'glutes']],
  quadriceps: [['front', 'quads']], hamstrings: [['back', 'hamstrings']],
  calves: [['front', 'calves-front'], ['back', 'calves-back']],
}
// Bounding boxes [x, y, width, height] of each region inside the artwork, used to zoom the small thumbnail.
const bounds = {
  chest: [255, 317, 218, 118], deltoids: [195, 303, 339, 94], 'deltoids-back': [914, 311, 339, 87],
  biceps: [182, 406, 365, 87], abs: [306, 428, 117, 287], obliques: [256, 417, 217, 241],
  quads: [241, 667, 246, 281], triceps: [899, 382, 370, 153], traps: [1003, 297, 162, 176],
  lats: [966, 401, 235, 184], glutes: [976, 619, 214, 159], hamstrings: [962, 741, 243, 266],
  'forearms-front': [126, 498, 477, 188], 'forearms-back': [839, 518, 490, 170],
  'calves-front': [251, 1008, 226, 224], 'calves-back': [970, 972, 227, 318],
}

function MapFigure({ side, primary, secondary, focused, select }) {
  const role = key => primary.includes(key) ? 'primary' : secondary.includes(key) ? 'assisting' : 'idle'
  const label = side === 'front' ? 'Front' : 'Back'
  return <figure className="anatomy-figure">
    <svg aria-hidden="true" viewBox={side === 'front' ? '0 0 724 1448' : '724 0 724 1448'}>
      <use href={'/muscle-map.svg#body-' + side} />
      {Object.entries(mapParts).flatMap(([key, parts]) => parts.filter(([partSide]) => partSide === side).map(([, id]) =>
        <use key={key + id} href={'/muscle-map.svg#' + id} data-role={role(key)} data-selected={key === focused || undefined}
          onClick={() => select(key)} />))}
    </svg>
    <figcaption>{label}</figcaption>
  </figure>
}

function RegionThumb({ muscle, secondary }) {
  const parts = mapParts[muscle]
  const side = parts[0][0]
  const ids = parts.filter(([partSide]) => partSide === side).map(([, id]) => id)
  const boxes = ids.map(id => bounds[id])
  const left = Math.min(...boxes.map(b => b[0])), right = Math.max(...boxes.map(b => b[0] + b[2]))
  const top = Math.min(...boxes.map(b => b[1])), bottom = Math.max(...boxes.map(b => b[1] + b[3]))
  const size = Math.max(right - left, bottom - top) * 1.4 + 60
  const viewBox = [(left + right - size) / 2, (top + bottom - size) / 2, size, size].map(Math.round).join(' ')
  return <svg className="atlas-thumbnail atlas-thumbnail-map" viewBox={viewBox} aria-hidden="true">
    <use href={'/muscle-map.svg#body-' + side} />
    {ids.map(id => <use key={id} href={'/muscle-map.svg#' + id} data-role={secondary ? 'assisting' : 'primary'} />)}
  </svg>
}

function Figure({ model, side, skeleton, primary, secondary, focused, reset, select }) {
  const canvas = useRef(null)
  const renderer = useRef(null)
  const drag = useRef(null)
  const [caption, yaw] = sides[side]
  const [view, setView] = useState(() => defaultView(yaw))
  const [unavailable, setUnavailable] = useState(false)
  const [generation, retry] = useState(0)

  useEffect(() => {
    if (!model) return
    try {
      renderer.current = createAtlasRenderer(canvas.current, model.meta, model.vertices)
      setUnavailable(false)
    } catch {
      setUnavailable(true)
    }
    return () => { renderer.current?.dispose(); renderer.current = null }
  }, [model, generation])

  useEffect(() => { setView(defaultView(yaw)) }, [reset, yaw])
  const display = { skeleton, primary, secondary, focused }
  useEffect(() => {
    if (!renderer.current || unavailable) return
    const draw = () => renderer.current?.draw(view, display)
    draw()
    const observer = new ResizeObserver(draw)
    observer.observe(canvas.current)
    return () => observer.disconnect()
  })

  return <figure className={'atlas-figure atlas-figure-' + side}>
    <canvas ref={canvas} tabIndex={0} aria-label={caption + ' of the anatomy model. Rotate with the left and right arrow keys.'}
      onKeyDown={event => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
        event.preventDefault()
        const delta = event.key === 'ArrowLeft' ? -Math.PI / 6 : Math.PI / 6
        setView(v => ({ ...v, yaw: v.yaw + delta }))
      }}
      onWebGLContextLost={event => { event.preventDefault(); setUnavailable(true) }}
      onWebGLContextRestored={() => retry(n => n + 1)}
      onPointerDown={event => {
        if (drag.current || event.button !== 0) return
        event.currentTarget.setPointerCapture(event.pointerId)
        drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, view, moved: false }
      }}
      onPointerMove={event => {
        const start = drag.current
        if (start?.id !== event.pointerId) return
        const dx = event.clientX - start.x, dy = event.clientY - start.y
        if (Math.hypot(dx, dy) > 4) start.moved = true
        if (start.moved) setView({ ...start.view, yaw: start.view.yaw + dx * .012, pitch: clamp(start.view.pitch - dy * .008, -1.2, 1.2) })
      }}
      onPointerUp={event => {
        const start = drag.current
        if (start?.id !== event.pointerId) return
        drag.current = null
        if (!start.moved && !skeleton && !unavailable) {
          const group = renderer.current?.pick(event.clientX, event.clientY, view, display)
          if (names[group]) select(group)
        }
      }}
      onLostPointerCapture={event => { if (drag.current?.id === event.pointerId) drag.current = null }} />
    {unavailable && <div className="atlas-status" role="status">3D graphics are unavailable.
      <button type="button" className="btn-ghost" onClick={() => retry(n => n + 1)}>Retry view</button>
    </div>}
    <figcaption className="atlas-figure-actions">
      <button type="button" onClick={() => setView(defaultView(yaw))} aria-label={'Reset ' + caption}>↺</button>
      <button type="button" onClick={() => setView(v => ({ ...v, zoom: clamp(v.zoom / 1.25, .7, 2.7) }))} aria-label={'Zoom out, ' + caption}>−</button>
      <button type="button" onClick={() => setView(v => ({ ...v, zoom: clamp(v.zoom * 1.25, .7, 2.7) }))} aria-label={'Zoom in, ' + caption}>+</button>
    </figcaption>
  </figure>
}

function MuscleThumbnail({ model, muscle, secondary }) {
  const canvas = useRef(null)
  const renderer = useRef(null)
  const [unavailable, setUnavailable] = useState(false)
  useEffect(() => {
    try {
      renderer.current = createAtlasRenderer(canvas.current, model.meta, model.vertices)
    } catch {
      setUnavailable(true)
    }
    return () => { renderer.current?.dispose(); renderer.current = null }
  }, [model])
  useEffect(() => {
    renderer.current?.draw(defaultView(posterior(muscle) ? Math.PI : 0), {
      isolated: muscle, primary: secondary ? [] : [muscle], secondary: secondary ? [muscle] : [],
    })
  }, [model, muscle, secondary])
  return unavailable ? null : <canvas className="atlas-thumbnail" ref={canvas} aria-hidden="true" />
}

export default function MuscleExplorer() {
  const [params, setParams] = useSearchParams()
  const muscle = Object.hasOwn(names, params.get('muscle')) ? params.get('muscle') : 'chest'
  const [model, setModel] = useState(null)
  const [meta, setMeta] = useState(null)
  const [mode, setMode] = useState('map')
  const [assetError, setAssetError] = useState(false)
  const [loadAttempt, reload] = useState(0)
  const [result, setResult] = useState(null)
  const [attempt, retry] = useState(0)
  const [skeleton, setSkeleton] = useState(false)
  const [side, setSide] = useState(() => Number(posterior(muscle)))
  const [reset, setReset] = useState([0, 0])
  const [focus, setFocus] = useState('primary')
  const [assist, setAssist] = useState(null)
  const [mobile, setMobile] = useState(() => matchMedia('(max-width: 650px)').matches)
  const group = Object.keys(groups).find(key => groups[key].includes(muscle))
  const example = examples.find(item => item.roles[0].includes(muscle))
  const primary = example?.roles[0].filter(key => names[key]) ?? [muscle]
  const supporting = (example?.roles[1] ?? []).filter(key => names[key] && !primary.includes(key))
  const selected = focus === 'secondary' ? (supporting.includes(assist) ? assist : supporting[0]) : muscle
  const query = selected ?? muscle

  function showSecondary(key = supporting[0]) {
    setAssist(key)
    setFocus('secondary')
    if (mobile && key) setSide(Number(posterior(key)))
  }
  function showPrimary() {
    setFocus('primary')
    if (mobile) setSide(Number(posterior(muscle)))
  }

  useEffect(() => {
    const media = matchMedia('(max-width: 650px)')
    const change = event => setMobile(event.matches)
    media.addEventListener('change', change)
    return () => media.removeEventListener('change', change)
  }, [])
  useEffect(() => {
    // The descriptions file is small, so it always loads. The 3D model (about 3 MB) loads only if you switch to 3D.
    const controller = new AbortController()
    loadAtlas('json', controller.signal).then(data => { if (!controller.signal.aborted) setMeta(data) }).catch(() => {})
    return () => controller.abort()
  }, [])
  useEffect(() => {
    if (mode !== '3d') return undefined
    const controller = new AbortController()
    setAssetError(false)
    Promise.all([loadAtlas('json', controller.signal), loadAtlas('bin', controller.signal)])
      .then(([meta, bytes]) => {
        if (!controller.signal.aborted) setModel({ meta, vertices: new Int16Array(bytes) })
      }).catch(() => { if (!controller.signal.aborted) setAssetError(true) })
    return () => controller.abort()
  }, [loadAttempt, mode])
  useEffect(() => {
    let active = true
    setResult(null)
    const guide = query === muscle && example ? fetchExercise(example.slug).catch(() => null) : null
    Promise.all([fetchExercises({ muscle: query, limit: 3 }), guide]).then(([data, featured]) => {
      if (active) setResult({ query, items: [featured, ...data.items].filter(Boolean)
        .filter((item, index, list) => list.findIndex(candidate => candidate.slug === item.slug) === index).slice(0, 3) })
    }).catch(() => { if (active) setResult({ query, error: true }) })
    return () => { active = false }
  }, [query, muscle, example, attempt])

  function select(value) {
    setFocus('primary')
    setAssist(null)
    if (mobile) setSide(Number(posterior(value)))
    setParams({ muscle: value }, { replace: true })
  }

  return <Layout pageClass="muscle-map-page">
    <div className="atlas-layout">
      <aside className="atlas-sidebar card" aria-label="Exercise Library">
        <h2>Exercise Library</h2>
        <Link className="atlas-current" to={'/muscles?muscle=' + muscle} aria-current="page"><span aria-hidden="true">◈</span> Muscle Explorer</Link>
        <Link to="/exercises"><span aria-hidden="true">▤</span> All Exercises</Link>
        <Link to="/exercises?favOnly=1"><span aria-hidden="true">♡</span> Favourites</Link>
        <h3>Muscle Groups</h3>
        <div className="atlas-group-list">
          {Object.entries(groups).map(([name, members]) =>
            <button type="button" key={name} aria-pressed={group === name} onClick={() => select(members.includes(muscle) ? muscle : members[0])}>{name}</button>)}
        </div>
        {groups[group].length > 1 && <div className="atlas-subgroups" aria-label={group + ' regions'}>
          {groups[group].map(key => <button type="button" key={key} aria-pressed={muscle === key} onClick={() => select(key)}>{titleCase(key)}</button>)}
        </div>}
      </aside>

      <header className="atlas-heading">
        <h1>Muscle Target Map</h1>
        <p>Explore your muscles, see how they work and find exercises that train them.</p>
      </header>

      <section className="atlas-stage card" aria-label="Muscle map">
        <div className="atlas-stage-bar">
          <div className="atlas-toggle" role="group" aria-label="Map type">
            <button type="button" aria-pressed={mode === 'map'} onClick={() => setMode('map')}>Muscle map</button>
            <button type="button" aria-pressed={mode === '3d'} onClick={() => setMode('3d')}>3D (experimental)</button>
          </div>
          {mode === '3d' && <div className="atlas-mode atlas-toggle" aria-label="Anatomy layer">
            <button type="button" aria-pressed={!skeleton} onClick={() => setSkeleton(false)}>Muscles</button>
            <button type="button" aria-pressed={skeleton} onClick={() => setSkeleton(true)}>Skeleton</button>
          </div>}
        </div>
        {mode === 'map' ? <>
          <div className="atlas-map-pair">
            {['front', 'back'].map((name, index) => (!mobile || side === index) &&
              <MapFigure key={name} side={name} {...{ primary, select }} secondary={supporting} focused={selected} />)}
          </div>
          <div className="anatomy-key"><span>Primary target</span><span>Secondary muscle</span></div>
          <div className="atlas-map-views" role="group" aria-label="Body view">
            {['Front', 'Back'].map((label, index) => <button type="button" key={label} aria-pressed={side === index}
              onClick={() => setSide(index)}>{label}</button>)}
          </div>
        </> : <>
          <div className="atlas-pair">
            {sides.map(([label], index) => (!mobile || side === index) &&
              <Figure key={label} {...{ model, skeleton, select, primary }} side={index} reset={reset[index]} secondary={supporting} focused={selected} />)}
          </div>
          {!model && <div className="atlas-status" role="status">{assetError ? <>Anatomy could not be loaded.
            <button type="button" className="btn-ghost" onClick={() => reload(n => n + 1)}>Retry model</button></> : 'Loading anatomy…'}</div>}
          <div className="atlas-views" aria-label="Anatomy view">
            {sides.map(([label], index) => <button type="button" key={label} aria-pressed={side === index}
              onClick={() => { setSide(index); setReset(counts => counts.map((count, i) => count + Number(i === index))) }}>{label}</button>)}
          </div>
        </>}
      </section>

      <section className="atlas-information card" aria-label="Muscle details">
        <div className="atlas-toggle" aria-label="Muscle role">
          <button type="button" aria-pressed={focus === 'primary'} onClick={showPrimary}>Primary Focus</button>
          <button type="button" disabled={!supporting.length} aria-pressed={focus === 'secondary'} onClick={() => showSecondary()}>Secondary</button>
        </div>
        <div className="atlas-detail" aria-live="polite">
          {selected ? <>
            <div className="atlas-detail-title">
              {mode === '3d' ? model && <MuscleThumbnail model={model} muscle={selected} secondary={focus === 'secondary'} /> :
                <RegionThumb muscle={selected} secondary={focus === 'secondary'} />}
              <div><h2>{titleCase(selected)}</h2><p>{names[selected]}</p></div>
              <span className={'atlas-role ' + focus}>{titleCase(focus)}</span>
            </div>
            <h3>Function</h3><p>{(model?.meta ?? meta)?.descriptions[selected] || names[selected]}</p>
          </> : <p>No mapped assisting regions for this muscle. Select Primary Focus to return to its details.</p>}
        </div>
        <h3>{example ? 'Involved in this exercise' : 'Highlighted region'}</h3>
        {example && <p className="atlas-example">{titleCase(example.slug.replaceAll('_', ' '))}</p>}
        <ul className="atlas-legend">
          {primary.map(key => <li key={key}><span className="atlas-dot primary" />
            {key === muscle ? <button type="button" onClick={showPrimary}>Primary · {titleCase(key)}</button> :
              <span>Primary · {titleCase(key)}</span>}
          </li>)}
          {supporting.map(key => <li key={key}><span className="atlas-dot secondary" />
            <button type="button" onClick={() => showSecondary(key)}>Secondary · {titleCase(key)}</button>
          </li>)}
        </ul>
        {example && <div className="atlas-effect"><h3>Training Effect</h3>
          <p>Practise this movement to train {primary.join(' and ')}{supporting.length > 0 ? ' with help from ' + supporting.join(' and ') : ''}.</p>
        </div>}
        <section className="atlas-recommendations" aria-label="Exercise recommendations">
          <div className="atlas-recommendation-title"><h3>Exercises for {titleCase(query)}</h3>
            <Link to={'/exercises?muscle=' + query}>View all <span aria-hidden="true">→</span></Link>
          </div>
          {result?.query !== query ? <p role="status">Loading exercises…</p> : result.error ?
            <button type="button" className="btn-ghost" onClick={() => retry(n => n + 1)}>Retry exercise search</button> :
            result.items.length ? <div className="atlas-exercises">{result.items.map(item =>
              <Link className="atlas-exercise" key={item.slug} to={'/exercises/' + encodeURIComponent(item.slug)} state={{ explorerMuscle: muscle }}>
                <ExercisePreview slug={item.slug} equipment={item.equipment} primary={item.primary} compact />
                <strong>{item.name}</strong><small>{titleCase(item.equipment || item.category)}</small>
              </Link>)}</div> : <p>No matching exercises.</p>}
        </section>
      </section>
    </div>
    <p className="atlas-credit">{mode === '3d' ?
      <>BodyParts3D, © The Database Center for Life Science. <a href="/muscle-explorer/LICENSE.txt">Model credits and license</a></> :
      <>Muscle map artwork adapted from react-native-body-highlighter (MIT). <a href="/anatomy-LICENSE.txt">Credits and license</a></>}</p>
  </Layout>
}
