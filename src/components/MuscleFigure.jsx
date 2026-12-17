import { useId } from 'react'

const roles = { primary: 'primary target', assisting: 'secondary muscle', idle: 'not highlighted' }

export default function MuscleFigure({ side, mobileSide, parts, selected, select }) {
  const description = useId()
  const label = side === 'front' ? 'Front' : 'Back'
  const highlighted = parts.filter(part => part.role !== 'idle')
    .map(part => part.name + ' (' + roles[part.role] + ')')
  return <figure className="anatomy-figure" data-mobile={mobileSide ? side === mobileSide : undefined}>
    <svg role="group" aria-label={label + ' muscle map'} aria-describedby={description}
      viewBox={side === 'front' ? '0 0 724 1448' : '724 0 724 1448'}>
      <use aria-hidden="true" href={'/muscle-map.svg#body-' + side} />
      {parts.map(({ id, key, name, role }) =>
        <g key={id} role="button" tabIndex={0} aria-label={name + ', ' + roles[role]}
          aria-pressed={selected === key} onClick={() => select(key)}
          onKeyDown={event => {
            if (event.key !== 'Enter' && event.key !== ' ') return
            event.preventDefault()
            if (!event.repeat) select(key)
          }}>
          <use href={'/muscle-map.svg#' + id} data-role={role} data-selected={selected === key || undefined} />
        </g>)}
    </svg>
    <figcaption>{label}<span className="count-accessible" id={description}> view. Highlighted: {highlighted.join(', ') || 'none'}.</span></figcaption>
  </figure>
}
