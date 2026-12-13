import type { GenerationStats } from '../sim/stats.ts'
import { FONT, readPalette, withAlpha, type Palette } from './palette.ts'

/** Paper fog over the aquarium between generations: blur, fade and the number of the next generation. */
export interface Transition {
  from: HTMLCanvasElement // the last frame of the finished generation
  finished: GenerationStats
  duration: number // ms
  elapsed: number // ms
}

const MAX_BLUR = 8 // px of the canvas
const MAX_FOG = 0.8

/**
 * The first half shows the last frame of the finished generation fading into fog, the second half shows the new
 * generation coming out of it (`drawNew` draws the current world).
 */
export function drawTransition(ctx: CanvasRenderingContext2D, t: Transition, drawNew: () => void): void {
  const p = readPalette()
  const progress = Math.min(t.elapsed / t.duration, 1)
  const fog = Math.sin(Math.PI * progress) // 0 -> 1 -> 0

  ctx.save()
  ctx.filter = `blur(${(MAX_BLUR * fog).toFixed(1)}px)`
  if (progress < 0.5) ctx.drawImage(t.from, 0, 0)
  else drawNew()
  ctx.restore()

  drawFog(ctx, p, MAX_FOG * fog)
  drawTitle(ctx, p, Math.min(1, fog * 1.5), `Generation ${t.finished.generation + 1}`, summary(t.finished))
}

/** Fast-forward: the world keeps changing under the fog, the title shows the running generation number. */
export function drawFastForward(ctx: CanvasRenderingContext2D, generation: number, left: number): void {
  const p = readPalette()
  drawFog(ctx, p, MAX_FOG)
  drawTitle(ctx, p, 1, `Generation ${generation}`, `fast-forward: ${left} left`)
}

function summary(g: GenerationStats): string {
  const herbivores = `herbivores ${g.survived}/${g.count}`
  return `Generation ${g.generation}: ${g.predCount ? `${herbivores} · predators ${g.predSurvived}/${g.predCount}` : herbivores}`
}

function drawFog(ctx: CanvasRenderingContext2D, p: Palette, alpha: number): void {
  ctx.fillStyle = withAlpha(p.paper, alpha)
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
}

function drawTitle(ctx: CanvasRenderingContext2D, p: Palette, alpha: number, title: string, subtitle: string): void {
  const size = ctx.canvas.width
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  ctx.font = `700 ${Math.round(size * 0.09)}px ${FONT}`
  const width = ctx.measureText(title).width
  // marker swipe behind the title, slightly tilted like a real stroke
  ctx.save()
  ctx.translate(size / 2, size * 0.475)
  ctx.rotate(-0.02)
  ctx.fillStyle = p.green
  ctx.beginPath()
  ctx.roundRect(-width / 2 - size * 0.02, 0, width + size * 0.04, size * 0.045, size * 0.02)
  ctx.fill()
  ctx.restore()

  ctx.fillStyle = p.ink
  ctx.fillText(title, size / 2, size * 0.45)
  ctx.fillStyle = p.inkSoft
  ctx.font = `500 ${Math.round(size * 0.036)}px ${FONT}`
  ctx.fillText(subtitle, size / 2, size * 0.56)
  ctx.restore()
}
