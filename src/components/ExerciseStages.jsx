import { useEffect, useState } from 'react'

export default function ExerciseStages({ form }) {
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [slow, setSlow] = useState(false)
  const [failed, setFailed] = useState(false)
  const last = form.stages.length - 1

  useEffect(() => {
    if (!playing || failed) return
    const timer = setTimeout(() => {
      if (step === last) setPlaying(false)
      else setStep(step + 1)
    }, slow ? 5000 : 2500)
    return () => clearTimeout(timer)
  }, [playing, slow, step, last, failed])

  return <div className="card stage-demo stack">
    {failed ? <p className="muted" role="status">The illustration couldn’t load. Follow the written stages below.</p> :
      <div className="stage-images">{form.stages.map((_, index) =>
        <img key={index} data-active={step === index} width="320" height="210" alt=""
          src={`/exercise-demos/${form.diagram}.svg#stage-${index + 1}`}
          decoding="async" onError={() => setFailed(true)} />)}</div>}
    <div className="stage-controls" aria-label="Illustrated stages" role="group">
      {form.stages.map(([title], index) => <button key={title} type="button" className="btn-ghost sm"
        aria-pressed={step === index} onClick={() => { setPlaying(false); setStep(index) }}>{title}</button>)}
    </div>
    <div role="status" aria-live={playing ? 'off' : 'polite'}>
      <p className="muted small">Stage {step + 1} of {last + 1}</p>
      <p>{form.stages[step][1]}</p>
    </div>
    {!failed && <div className="stage-controls">
      <button type="button" className="btn-ghost sm" onClick={() => {
        if (!playing && step === last) setStep(0)
        setPlaying(!playing)
      }}>{playing ? 'Pause stages' : 'Play stages'}</button>
      <button type="button" className="btn-ghost sm" onClick={() => { setPlaying(false); setStep(0) }}>Restart stages</button>
      <button type="button" className="btn-ghost sm" aria-pressed={slow} onClick={() => setSlow(!slow)}>Slower playback</button>
    </div>}
  </div>
}
