import MuscleFigure from './MuscleFigure.jsx'
import { Icon } from '../ui/Icon.jsx'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { regions } from '../data/exerciseAnatomy.js'

const effects = {
  'calves-back': 'Raise the heel as you press through the ball of the foot.',
  'forearms-front': 'Help hold the weight and steady the wrist.',
  chest: 'Brings the upper arm across the chest during pressing.',
  deltoids: 'Help move the upper arm forward during pressing.',
  triceps: 'Straighten the elbow during presses and extensions.',
  quads: 'Straighten the knees as you rise.',
  glutes: 'Extend the hips as you stand.',
  hamstrings: 'Assist hip extension during the lift.',
  erectors: 'Help keep the trunk steady under load.',
  lats: 'Draw the upper arms toward the torso during a pull.',
  biceps: 'Bend the elbows during pulls and curls.',
  traps: 'Help control the shoulder blades during a pull.',
  abs: 'Flex the trunk or brace it during a hold.',
  obliques: 'Brace the sides of the trunk and resist rotation.',
}

const views = ['front', 'back']

export default function MuscleMap({ mapping: [primary, secondary] }) {
  const [selected, setSelected] = useState(primary[0])
  const [side, setSide] = useState(regions[primary[0]][1])
  const isPrimary = primary.includes(selected)
  const [name, , filter] = regions[selected]
  function select(id) {
    setSelected(id)
    setSide(regions[id][1])
  }
  return <section id="targets" className="card muscle-map" aria-labelledby="muscle-map-title">
    <h2 id="muscle-map-title">Muscles worked</h2>
    <div className="anatomy-layout">
      <div className="anatomy-canvas">
        <div className="anatomy-view-switch" role="group" aria-label="Body view">
          {views.map(view => <button type="button" className="chip" key={view} aria-pressed={view === side}
            onClick={() => setSide(view)}>{view === 'front' ? 'Front' : 'Back'}</button>)}
        </div>
        <div className="anatomy-pair">{views.map(view => <MuscleFigure key={view} side={view} mobileSide={side}
          selected={selected} select={select} parts={[...primary, ...secondary].filter(id => regions[id][1] === view)
            .map(id => ({ id, key:id, name:regions[id][0], role:primary.includes(id) ? 'primary' : 'assisting' }))} />)}</div>
        <div className="anatomy-key"><span>Primary target</span><span>Secondary muscle</span></div>
      </div>
      <div className="anatomy-details">
        <div className="btn-row" role="group" aria-label="Muscle role">
          <button className="chip" type="button" aria-pressed={isPrimary} onClick={() => select(primary[0])}>Primary focus</button>
          <button className="chip" type="button" aria-pressed={!isPrimary} onClick={() => select(secondary[0])} disabled={!secondary.length}>Secondary</button>
        </div>
        <div className="muscle-choices">{(isPrimary ? primary : secondary).map(id =>
          <button type="button" className="btn-ghost" key={id} aria-pressed={id === selected} onClick={() => select(id)}>
            {regions[id][0]}</button>)}</div>
        <div className="training-effect" aria-live="polite">
          <h3>Training effect</h3><strong>{name}</strong><p>{effects[selected]}</p>
          {['chest','shoulders','biceps','triceps','quadriceps','glutes','hamstrings','forearms','calves','traps','lats','abdominals'].includes(filter) && <Link className="btn-ghost sm" to={'/muscles?muscle=' + filter}>Open on the muscle map</Link>}
          <Link className="amber-link" to={'/exercises?' + new URLSearchParams({ muscle: filter })}>Browse {filter} exercises <Icon name="arrow" size={16} /></Link>
        </div>
      </div>
    </div>
  </section>
}
