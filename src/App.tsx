import { useEffect, useRef, useState } from 'react'
import { defaultSettings } from './sim/settings'
import type { GenerationStats } from './sim/stats'
import { World } from './sim/world'
import { drawAquarium } from './ui/drawAquarium'
import { drawFastForward, drawTransition, type Transition } from './ui/drawTransition'
import { DoodleDefs } from './ui/DoodleDefs'
import { HistoryChart } from './ui/HistoryChart'

// Speed is in ticks per second of real time, so it is the same on 60 Hz and 120 Hz screens. 1× = 10 ticks per second
// (a generation of 300 ticks lasts 30 s); the fog between generations is shorter at higher speeds.
const SPEEDS = [
  { label: '½×', ticksPerSecond: 5, transitionMs: 2400 },
  { label: '1×', ticksPerSecond: 10, transitionMs: 2000 },
  { label: '5×', ticksPerSecond: 50, transitionMs: 1200 },
]
const MAX_FRAME_MS = 100 // after a pause of the tab do not try to catch up on all the missed time
const DEFAULT_SPEED = 1 // 1×
const SKIP_GENERATIONS = 10
const GENERATIONS_PER_FRAME_WHEN_SKIPPING = 2
const PANEL_UPDATE_EVERY_FRAMES = 6

/** What the panel shows: a snapshot of the world, so React re-renders from state, not from the mutable world. */
interface View {
  generation: number
  tick: number
  ticks: number
  history: GenerationStats[]
  skipLeft: number
}

function snapshot(world: World, skipLeft: number): View {
  return {
    generation: world.generation,
    tick: world.tick,
    ticks: world.settings.ticks,
    history: [...world.history],
    skipLeft,
  }
}

const randomSeed = () => Math.floor(Math.random() * 2 ** 31)

// how many creatures the aquarium can hold; changing a number starts a new world
const HERBIVORES = { min: 5, max: 50, step: 5 }
const PREDATORS = { min: 0, max: 5, step: 1 }
const FOOD = { min: 10, max: 30, step: 5 }

/** The world to create: a random seed and the chosen numbers of creatures. */
interface WorldSetup {
  seed: number
  herbivores: number
  predators: number
  food: number
  fightBack: boolean
  rocks: boolean
}

/** A hand-drawn checkbox; changing it starts a new world. */
function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="box" aria-hidden="true">
        <svg className="doodle-line" viewBox="0 0 20 20">
          <path d="M4 10.5 L8.3 14.6 L16.2 4.8" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      {label}
    </label>
  )
}

function App() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const world = useRef<World | null>(null)
  const skipLeft = useRef(0)
  const transition = useRef<Transition | null>(null) // fog between generations
  const [view, setView] = useState<View | null>(null)
  // every 'New world' click or change of a number creates a new world with a random seed
  const [setup, setSetup] = useState<WorldSetup>(() => ({
    seed: randomSeed(),
    herbivores: defaultSettings.org_num,
    predators: defaultSettings.pred_num,
    food: defaultSettings.food_num,
    fightBack: defaultSettings.org_fight_back,
    rocks: defaultSettings.rocks,
  }))
  const [playing, setPlaying] = useState(true)
  const [speed, setSpeed] = useState(DEFAULT_SPEED)

  // a new world for every "New world" click
  useEffect(() => {
    world.current = new World({
      ...defaultSettings,
      seed: setup.seed,
      org_num: setup.herbivores,
      pred_num: setup.predators,
      pred_create: setup.predators > 0,
      food_num: setup.food,
      org_fight_back: setup.fightBack,
      rocks: setup.rocks,
    })
    skipLeft.current = 0
    transition.current = null
    setView(snapshot(world.current, 0))
  }, [setup])

  // animation loop: simulate, draw the aquarium, refresh the panel a few times per second
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx) return
    let frame = 0
    let pending = 0 // fractional ticks between frames
    let id = 0
    let lastTime = 0

    const loop = (now: number) => {
      const dt = lastTime ? now - lastTime : 0
      lastTime = now
      const w = world.current
      if (w) {
        const skipping = skipLeft.current > 0
        if (skipping) {
          for (let i = 0; i < GENERATIONS_PER_FRAME_WHEN_SKIPPING && skipLeft.current > 0; i++) {
            w.runGeneration()
            skipLeft.current--
          }
          transition.current = null
          drawAquarium(ctx, w, now)
          drawFastForward(ctx, w.generation, skipLeft.current)
        } else {
          if (playing && transition.current) transition.current.elapsed += dt
          if (transition.current && transition.current.elapsed >= transition.current.duration) transition.current = null

          if (playing && !transition.current) {
            pending += (SPEEDS[speed].ticksPerSecond * Math.min(dt, MAX_FRAME_MS)) / 1000
            for (; pending >= 1; pending--) {
              const finished = w.step()
              if (finished) {
                // keep the last frame of the finished generation (still on the canvas) for the fog transition
                const from = document.createElement('canvas')
                from.width = ctx.canvas.width
                from.height = ctx.canvas.height
                from.getContext('2d')?.drawImage(ctx.canvas, 0, 0)
                transition.current = { from, finished, duration: SPEEDS[speed].transitionMs, elapsed: 0 }
                pending = 0
                break
              }
            }
          }

          const t = transition.current
          if (t) drawTransition(ctx, t, () => drawAquarium(ctx, w, now))
          else drawAquarium(ctx, w, now)
        }
        if (skipping || ++frame % PANEL_UPDATE_EVERY_FRAMES === 0) setView(snapshot(w, skipLeft.current))
      }
      id = requestAnimationFrame(loop)
    }
    id = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(id)
  }, [playing, speed, setup])

  const last = view?.history.at(-1)
  const skipping = (view?.skipLeft ?? 0) > 0

  return (
    <main className="app">
      <DoodleDefs />
      <header className="title">
        <h1>Evolution simulator</h1>
      </header>

      {/* drawn at twice the displayed size, so thin ink lines stay sharp on phones */}
      <canvas ref={canvas} className="aquarium" width={960} height={960} />

      {view && (
        <section className="status">
          <span>
            Generation <b>{view.generation}</b>
          </span>
          {skipping ? (
            <span className="soft">fast-forward: {view.skipLeft} left</span>
          ) : (
            <span className="soft">
              tick {view.tick} / {view.ticks}
            </span>
          )}
        </section>
      )}

      <section className="counters">
        <Counter
          label="Herbivores"
          tone="green"
          value={setup.herbivores}
          range={HERBIVORES}
          onChange={(herbivores) => setSetup({ ...setup, seed: randomSeed(), herbivores })}
        />
        <Counter
          label="Predators"
          tone="pink"
          value={setup.predators}
          range={PREDATORS}
          onChange={(predators) => setSetup({ ...setup, seed: randomSeed(), predators })}
        />
        <Counter
          label="Food"
          tone="blue"
          value={setup.food}
          range={FOOD}
          onChange={(food) => setSetup({ ...setup, seed: randomSeed(), food })}
        />
      </section>

      <section className="toggles">
        <Toggle
          label="Herbivores fight back"
          checked={setup.fightBack}
          onChange={(fightBack) => setSetup({ ...setup, seed: randomSeed(), fightBack })}
        />
        <Toggle
          label="Rocks"
          checked={setup.rocks}
          onChange={(rocks) => setSetup({ ...setup, seed: randomSeed(), rocks })}
        />
      </section>

      <svg className="divider doodle-line" viewBox="0 0 320 12" preserveAspectRatio="none" aria-hidden="true">
        <path
          d="M2 6 C 22 1, 38 11, 58 6 S 98 1, 118 6 S 158 11, 178 6 S 218 1, 238 6 S 278 11, 298 6 S 314 4, 318 6"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>

      <section className="controls playback">
        <button
          className={`btn icon ${playing ? 'pink' : 'blue'}`}
          aria-label={playing ? 'Pause' : 'Play'}
          title={playing ? 'Pause' : 'Play'}
          onClick={() => setPlaying((p) => !p)}
          disabled={skipping}
        >
          {playing ? <PauseIcon /> : <PlayIcon />}
        </button>
        <div className="speeds" role="group" aria-label="Speed">
          {SPEEDS.map((s, i) => (
            <button key={s.label} className="btn" aria-pressed={i === speed} onClick={() => setSpeed(i)}>
              {s.label}
            </button>
          ))}
        </div>
        <button className="btn" onClick={() => (skipLeft.current += SKIP_GENERATIONS)}>
          +{SKIP_GENERATIONS} gens
        </button>
        <button className="btn blue" onClick={() => setSetup((w) => ({ ...w, seed: randomSeed() }))}>
          New world
        </button>
      </section>

      {last && view && (
        <details className="stats">
          <summary>
            <h2>Generation {last.generation} stats</h2>
            <svg className="chevron" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M3.5 6 C 6 8.5, 7 10, 8 11 C 9 9.8, 10.5 8.2, 12.5 5.6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </summary>
          <p>
            <b className="mark herbivore">Herbivores</b> survived {last.survived}/{last.count} · killed {last.killed} · died{' '}
            {last.died} · energy best {last.best.toFixed(1)}, avg {last.avg.toFixed(1)}
          </p>
          {last.predCount > 0 && (
            <p>
              <b className="mark predator">Predators</b> survived {last.predSurvived}/{last.predCount} · eaten {last.bodiesEaten} ·
              energy best {last.predBest.toFixed(1)}, avg {last.predAvg.toFixed(1)}
            </p>
          )}
          <HistoryChart history={view.history} />
        </details>
      )}
    </main>
  )
}

/** Hand-drawn pause and play signs (slightly uneven lines, like the rest of the page). */
const PauseIcon = () => (
  <svg className="doodle-line" width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
    <path d="M6.2 3.6 L6 16.3 M13.8 3.4 L14.1 16.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
  </svg>
)
const PlayIcon = () => (
  <svg className="doodle-line" width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
    <path d="M5.6 3.4 L16.4 10.2 L5.4 16.6 Z" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
  </svg>
)

/** A hand-drawn counter: the label above, "− 30 +" below. */
function Counter(props: {
  label: string
  tone: 'green' | 'pink' | 'blue'
  value: number
  range: { min: number; max: number; step: number }
  onChange: (value: number) => void
}) {
  const { label, tone, value, range, onChange } = props
  return (
    <div className="counter" role="group" aria-label={label}>
      <span className={`mark ${tone}`}>{label}</span>
      <div className="counter-row">
        <button
          className="btn"
          aria-label={`Less: ${label.toLowerCase()}`}
          disabled={value <= range.min}
          onClick={() => onChange(Math.max(range.min, value - range.step))}
        >
          −
        </button>
        <output className="count" aria-live="polite">
          {value}
        </output>
        <button
          className="btn"
          aria-label={`More: ${label.toLowerCase()}`}
          disabled={value >= range.max}
          onClick={() => onChange(Math.min(range.max, value + range.step))}
        >
          +
        </button>
      </div>
    </div>
  )
}

export default App
