import type { Creature } from '../sim/creature.ts'
import type { World } from '../sim/world.ts'
import { readPalette, withAlpha, type Palette } from './palette.ts'

/*
 * Doodle drawing of the aquarium: ink outlines with a slight hand-drawn wobble, pastel fills.
 * The wobble "boils" (changes a few times per second, like hand-drawn cartoons) and tails swim,
 * unless the system asks to reduce motion.
 */

const FOOD_RADIUS = 0.035
const BOIL_MS = 140 // how often the hand-drawn wobble changes
const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

// stable per-creature numbers (the wobble of each creature is its own) and the last heading of still creatures
const ids = new WeakMap<object, number>()
const headings = new WeakMap<object, number>()
let nextId = 1
const idOf = (o: object) => {
  let id = ids.get(o)
  if (id === undefined) ids.set(o, (id = nextId++))
  return id
}

/** Deterministic noise in [-0.5, 0.5) for a pair of numbers. */
function noise(a: number, b: number): number {
  const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453
  return x - Math.floor(x) - 0.5
}

/** Draws the aquarium of the world on a square canvas: the walls are the edges of the canvas. */
export function drawAquarium(ctx: CanvasRenderingContext2D, world: World, time = 0): void {
  const p = readPalette()
  const size = ctx.canvas.width
  const half = world.settings.x_max + 1 // the walls are at -half and half
  const scale = size / (2 * half)
  const ink = Math.max(1.5, size / 400) // line width of the ink
  const boil = reduceMotion ? 0 : Math.floor(time / BOIL_MS) % 3
  const swim = reduceMotion ? 0 : time / 110 // phase of the tail strokes

  const pen: Pen = { ctx, p, ink, boil, swim, scale, px: (x) => (x + half) * scale, py: (y) => (half - y) * scale }

  drawWater(pen, size)
  drawWalls(pen, size) // under the creatures, so a creature at the glass is seen whole
  for (const food of world.foods) {
    blob(pen, pen.px(food.x), pen.py(food.y), FOOD_RADIUS * scale, idOf(food) * 7)
    fillAndStroke(pen, p.inkSoft, null)
  }
  for (const org of world.organisms) {
    if (org.eaten) continue
    if (org.alive) drawTadpole(pen, org)
    else drawBody(pen, org)
  }
  for (const pred of world.predators) drawFish(pen, pred)
}

interface Pen {
  ctx: CanvasRenderingContext2D
  p: Palette
  ink: number
  boil: number
  swim: number
  scale: number
  px: (x: number) => number
  py: (y: number) => number
}

function fillAndStroke(pen: Pen, fill: string | null, stroke: string | null, width = pen.ink) {
  const { ctx } = pen
  if (fill) {
    ctx.fillStyle = fill
    ctx.fill()
  }
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = width
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.stroke()
  }
}

/** A slightly uneven circle (or ellipse rotated by `angle`) as the current path. */
function blob(pen: Pen, cx: number, cy: number, r: number, seed: number, stretch = 1, angle = 0) {
  const { ctx } = pen
  const n = 12
  const pts: [number, number][] = []
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI
    const k = 1 + 0.16 * noise(seed + pen.boil * 31, i)
    const lx = Math.cos(a) * r * stretch * k
    const ly = Math.sin(a) * r * k
    pts.push([cx + lx * Math.cos(angle) - ly * Math.sin(angle), cy + lx * Math.sin(angle) + ly * Math.cos(angle)])
  }
  ctx.beginPath()
  const mid = (i: number) => [(pts[i][0] + pts[(i + 1) % n][0]) / 2, (pts[i][1] + pts[(i + 1) % n][1]) / 2]
  const start = mid(n - 1)
  ctx.moveTo(start[0], start[1])
  for (let i = 0; i < n; i++) {
    const m = mid(i)
    ctx.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1])
  }
  ctx.closePath()
}

/** Direction of movement on the canvas (y grows down), remembered while the creature stands still. */
function heading(c: Creature): number {
  if (Math.hypot(c.xVelocity, c.yVelocity) > 0.005) headings.set(c, Math.atan2(-c.yVelocity, c.xVelocity))
  return headings.get(c) ?? noise(idOf(c), 1) * 2 * Math.PI
}

function drawTadpole(pen: Pen, org: Creature) {
  const { ctx, p } = pen
  const id = idOf(org)
  const x = pen.px(org.x)
  const y = pen.py(org.y)
  const r = org.radius * pen.scale
  const a = heading(org)
  const back = [-Math.cos(a), -Math.sin(a)]
  const side = [-back[1], back[0]]

  // tail: a wavy stroke that swims
  ctx.beginPath()
  const steps = 7
  for (let j = 0; j <= steps; j++) {
    const t = j / steps
    const along = r * (0.8 + 2.4 * t)
    const wave = Math.sin(pen.swim + id + j * 0.9) * r * 0.45 * t
    const tx = x + back[0] * along + side[0] * wave
    const ty = y + back[1] * along + side[1] * wave
    if (j === 0) ctx.moveTo(tx, ty)
    else ctx.lineTo(tx, ty)
  }
  fillAndStroke(pen, null, p.ink)

  blob(pen, x, y, r, id)
  fillAndStroke(pen, p.green, p.ink)

  // eye, looking where it swims
  ctx.beginPath()
  ctx.arc(x + Math.cos(a) * r * 0.45 + side[0] * r * 0.25, y + Math.sin(a) * r * 0.45 + side[1] * r * 0.25, r * 0.17, 0, 2 * Math.PI)
  fillAndStroke(pen, p.ink, null)
}

/** A dead herbivore: a pale round face with crossed-out eyes and the tongue out (always drawn upright). */
function drawBody(pen: Pen, org: Creature) {
  const { ctx, p } = pen
  const x = pen.px(org.x)
  const y = pen.py(org.y)
  const r = org.radius * pen.scale
  const thin = Math.max(1, r * 0.13) // details are tiny: a finer pen than the outline

  blob(pen, x, y, r, idOf(org))
  fillAndStroke(pen, withAlpha(p.green, 0.55), p.inkSoft)

  cross(pen, x - r * 0.38, y - r * 0.2, r * 0.17, p.ink, thin)
  cross(pen, x + r * 0.38, y - r * 0.2, r * 0.17, p.ink, thin)

  // mouth and the tongue hanging out of it
  ctx.beginPath()
  ctx.moveTo(x - r * 0.32, y + r * 0.3)
  ctx.lineTo(x + r * 0.42, y + r * 0.3)
  fillAndStroke(pen, null, p.ink, thin)
  ctx.beginPath()
  ctx.moveTo(x + r * 0.02, y + r * 0.3)
  ctx.bezierCurveTo(x + r * 0.02, y + r * 0.95, x + r * 0.36, y + r * 0.95, x + r * 0.36, y + r * 0.3)
  fillAndStroke(pen, p.pink, p.ink, thin)
}

/**
 * A predator fish: swims back up (the dorsal fin on top whichever way it goes). A dead one lies flat and floats
 * belly up: the pale belly on top, the fin below, a crossed-out eye, bobbing slightly on the water.
 */
function drawFish(pen: Pen, pred: Creature) {
  const { ctx, p } = pen
  const id = idOf(pred)
  const r = pred.radius * pen.scale
  const alive = pred.alive
  const goingLeft = Math.cos(heading(pred)) < 0
  const a = alive ? heading(pred) : goingLeft ? Math.PI : 0
  // local y of the fish is multiplied by `side`: -1 when the picture has to be mirrored to keep the back up
  const side = (goingLeft ? -1 : 1) * (alive ? 1 : -1)
  const bob = alive ? 0 : Math.sin(pen.swim * 0.3 + id) * r * 0.1
  const x = pen.px(pred.x)
  const y = pen.py(pred.y) + bob
  const cos = Math.cos(a)
  const sin = Math.sin(a)
  const at = (fx: number, fy: number): [number, number] => {
    const ly = fy * side
    return [x + (fx * cos - ly * sin) * r, y + (fx * sin + ly * cos) * r]
  }
  const fill = alive ? p.pink : withAlpha(p.pink, 0.55)
  const line = alive ? p.ink : p.inkSoft

  // the body is longer than wide: shifted back so that the nose is at the creature's radius (where it hits a wall)
  // tail fin, flapping
  const flap = alive ? Math.sin(pen.swim * 1.3 + id) * 0.35 : 0
  ctx.beginPath()
  ctx.moveTo(...at(-1.2, 0))
  ctx.lineTo(...at(-2.2, -0.8 + flap))
  ctx.quadraticCurveTo(...at(-1.9, flap * 0.5), ...at(-2.2, 0.8 + flap))
  ctx.closePath()
  fillAndStroke(pen, fill, line)

  // dorsal fin on the back
  ctx.beginPath()
  ctx.moveTo(...at(-0.95, -0.7))
  ctx.quadraticCurveTo(...at(-0.75, -1.7), ...at(0.05, -0.78))
  ctx.closePath()
  fillAndStroke(pen, fill, line)

  blob(pen, ...at(-0.3, 0), r, id * 3, 1.3, a)
  fillAndStroke(pen, fill, line)

  // pale belly
  ctx.beginPath()
  ctx.ellipse(...at(-0.35, 0.4), r * 0.8, r * 0.28, a, 0, 2 * Math.PI)
  fillAndStroke(pen, withAlpha(p.paper, 0.6), null)

  const [ex, ey] = at(0.4, -0.3)
  if (alive) {
    ctx.beginPath()
    ctx.arc(ex, ey, r * 0.14, 0, 2 * Math.PI)
    fillAndStroke(pen, p.ink, null)
  } else {
    cross(pen, ex, ey, r * 0.2, p.ink, Math.max(1, r * 0.12))
  }
}

function cross(pen: Pen, x: number, y: number, s: number, color: string, width = pen.ink) {
  const { ctx } = pen
  ctx.beginPath()
  ctx.moveTo(x - s, y - s)
  ctx.lineTo(x + s, y + s)
  ctx.moveTo(x + s, y - s)
  ctx.lineTo(x - s, y + s)
  fillAndStroke(pen, null, color, width)
}

/** Paper tinted with water and a few hand-drawn ripples (they stay in place). */
function drawWater(pen: Pen, size: number) {
  const { ctx, p } = pen
  ctx.fillStyle = p.paper
  ctx.fillRect(0, 0, size, size)
  ctx.fillStyle = withAlpha(p.blue, 0.45)
  ctx.fillRect(0, 0, size, size)

  ctx.strokeStyle = p.blue
  ctx.lineWidth = pen.ink * 1.2
  ctx.lineCap = 'round'
  for (let i = 0; i < 9; i++) {
    const cx = (0.12 + 0.76 * (noise(i, 3) + 0.5)) * size
    const cy = (0.08 + 0.84 * (i / 8)) * size
    const w = size * 0.06
    ctx.beginPath()
    for (let j = 0; j <= 8; j++) {
      const t = j / 8
      const yy = cy + Math.sin(t * 2 * Math.PI) * size * 0.006
      if (j === 0) ctx.moveTo(cx - w + 2 * w * t, yy)
      else ctx.lineTo(cx - w + 2 * w * t, yy)
    }
    ctx.stroke()
  }
}

/** The glass of the aquarium: a rectangle drawn twice by a shaky hand. */
function drawWalls(pen: Pen, size: number) {
  const { ctx, p } = pen
  const inset = pen.ink * 0.9 // the line hugs the edge of the canvas
  const corners: [number, number][] = [
    [inset, inset],
    [size - inset, inset],
    [size - inset, size - inset],
    [inset, size - inset],
  ]
  for (let pass = 0; pass < 2; pass++) {
    ctx.beginPath()
    for (let side = 0; side < 4; side++) {
      const [x0, y0] = corners[side]
      const [x1, y1] = corners[(side + 1) % 4]
      const segments = 6
      for (let j = 0; j <= segments; j++) {
        const t = j / segments
        const jitter = j === 0 || j === segments ? 0 : noise(side * 10 + j + pass * 50, pen.boil) * pen.ink * 1.6
        const x = x0 + (x1 - x0) * t + (y0 === y1 ? 0 : jitter)
        const y = y0 + (y1 - y0) * t + (y0 === y1 ? jitter : 0)
        if (side === 0 && j === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
    }
    ctx.closePath()
    ctx.strokeStyle = p.ink
    ctx.lineWidth = pass === 0 ? pen.ink * 1.6 : pen.ink * 0.8
    ctx.lineJoin = 'round'
    ctx.stroke()
  }
}
