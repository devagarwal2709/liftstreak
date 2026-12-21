import { useId } from 'react'

const roles = { primary: 'primary target', assisting: 'secondary muscle', idle: 'not highlighted' }

export default function MuscleFigure({ side, mobileSide, parts, selected, select }) {
  const description = useId()
  const label = side === 'front' ? 'Front' : 'Back'
  const highlighted = parts.filter(part => part.role !== 'idle')
    .map(part => part.name + ' (' + roles[part.role] + ')')
  return <figure className="anatomy-figure" data-mobile={mobileSide ? side === mobileSide : undefined}>
    <svg role="img" aria-label={label + ' muscle map'} aria-describedby={description}
      viewBox={side === 'front' ? '0 0 724 1448' : '724 0 724 1448'}>
      <use aria-hidden="true" href={'/muscle-map.svg#body-' + side} />
      {parts.map(({ id, key, role }) =>
        <use key={id} href={'/muscle-map.svg#' + id} data-role={role}
          data-selected={selected === key || undefined} onClick={() => select(key, side)} />)}
    </svg>
    <figcaption>{label}<span className="count-accessible" id={description}> view. Highlighted: {highlighted.join(', ') || 'none'}.</span></figcaption>
    {parts.length > 0 && <details className="map-controls">
      <summary>{label} muscles</summary>
      <div role="group" aria-label={label + ' muscles'}>
        {parts.map(({ id, key, name, role }) =>
          <button key={id} type="button" aria-pressed={selected === key}
            onClick={() => select(key, side)}>
            {name}<span className="count-accessible">, {roles[role]}</span>
          </button>)}
      </div>
    </details>}
  </figure>
}
