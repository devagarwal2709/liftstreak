import { useState } from 'react'
import { Link } from 'react-router-dom'

const slides = [
  { verb: 'Train', title: 'Build a custom workout', to: '/workout?mode=custom', art: 'bars' },
  { verb: 'Fuel', title: 'Open the food diary', to: '/nutrition?view=diary', art: 'plate' },
  { verb: 'Learn', title: 'Browse exercise guides', to: '/exercises', art: 'trend' },
]

export default function TrainingCarousel({ decorative }) {
  const [index, setIndex] = useState(0)
  const [direction, setDirection] = useState(1)
  const slide = slides[index]
  function turn(step) {
    setDirection(step)
    setIndex(current => (current + step + slides.length) % slides.length)
  }
  return <>
    <section className="hero-image training-carousel" aria-label="Explore LiftStreak" aria-roledescription="carousel">
      <div className="training-art" aria-hidden="true">
        <svg className="dial-ring" viewBox="0 0 200 200">
          <defs><path id="dial-circle" d="M100,100 m-86,0 a86,86 0 1,1 172,0 a86,86 0 1,1 -172,0"/></defs>
          <text><textPath href="#dial-circle" textLength="540">LIFTSTREAK · TRAIN · FUEL · LEARN · </textPath></text>
        </svg>
        <div key={slide.art} className={'dial-icon ' + slide.art}><i/><i/><i/></div>
      </div>
      <div className="dial-controls">
        <button type="button" aria-label="Previous feature" onClick={() => turn(-1)}>←</button>
        <div className="dial-window" aria-hidden="true">
          <div className="dial-strip" key={index} style={{ '--step': direction }}>
            {[-2,-1,0,1,2].map(offset => {
              const word = slides[(index + offset + slides.length) % slides.length].verb
              return <span key={offset} className={offset === 0 ? 'dial-word' : undefined}>{word}</span>
            })}
          </div>
        </div>
        <button type="button" aria-label="Next feature" onClick={() => turn(1)}>→</button>
      </div>
    </section>
    {decorative ? <span className="count-accessible" aria-live="polite">{slide.verb}</span> : <Link className="hero-session" to={slide.to}>
      <span className="session-marker" aria-hidden="true" />
      <span aria-live="polite">
        <span className="mono-label" aria-hidden="true">{slide.verb}</span>
        <strong key={slide.title}>{slide.title}</strong>
      </span>
      <span className="link-arrow" aria-hidden="true">→</span>
    </Link>}
  </>
}
