import type { GenerationStats } from '../sim/stats.ts'

const WIDTH = 480
const HEIGHT = 160
const PAD = { left: 34, right: 8, top: 8, bottom: 22 }

// colours are CSS variables, so the chart follows the light / dark theme
const LINES: { label: string; color: string; dashed?: boolean; value: (g: GenerationStats) => number }[] = [
  { label: 'Herbivores survived', color: '#6aa33a', value: (g) => g.survived / g.count },
  { label: 'Predators survived', color: '#d0607f', value: (g) => (g.predCount ? g.predSurvived / g.predCount : NaN) },
  { label: 'Herbivores killed', color: 'var(--ink)', dashed: true, value: (g) => g.killed / g.count },
]

/** Survival of both species and kills by generation, in % of the population, drawn with a shaky pen. */
export function HistoryChart({ history }: { history: GenerationStats[] }) {
  const n = Math.max(history.length, 2)
  const x = (i: number) => PAD.left + (i / (n - 1)) * (WIDTH - PAD.left - PAD.right)
  const y = (v: number) => PAD.top + (1 - v) * (HEIGHT - PAD.top - PAD.bottom)

  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="Survival by generation">
        {[0, 0.5, 1].map((v) => (
          <g key={v}>
            <line x1={PAD.left} x2={WIDTH - PAD.right} y1={y(v)} y2={y(v)} className="grid" />
            <text x={PAD.left - 5} y={y(v) + 4} textAnchor="end">
              {v * 100}%
            </text>
          </g>
        ))}
        <text x={WIDTH - PAD.right} y={HEIGHT - 4} textAnchor="end">
          generation {history.length}
        </text>
        {LINES.map((line) => {
          const points = history
            .map((g, i) => [x(i), y(line.value(g))])
            .filter(([, py]) => !Number.isNaN(py))
            .map(([px, py]) => `${px.toFixed(1)},${py.toFixed(1)}`)
            .join(' ')
          return (
            <polyline
              key={line.label}
              className="line"
              points={points}
              fill="none"
              stroke={line.color}
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={line.dashed ? '5 5' : undefined}
            />
          )
        })}
      </svg>
      <figcaption>
        {LINES.map((line) => (
          <span key={line.label} className="legend">
            <i className={line.dashed ? 'dashed' : ''} style={{ color: line.color }} /> {line.label}
          </span>
        ))}
      </figcaption>
    </figure>
  )
}
