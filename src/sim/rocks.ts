import type { Random } from './random.ts'

/** A rock is a few overlapping circles: an irregular blob, and simple physics (pushing out of a circle). */
export interface Circle {
  x: number
  y: number
  r: number
}

export interface Rock {
  circles: Circle[]
}

/** Something that moves and collides: a creature (the centre stays `radius` away from the rock). */
interface Body {
  x: number
  y: number
  xVelocity: number
  yVelocity: number
}

export interface RockOptions {
  half: number // the walls are at -half and half
  maxShare: number // the rocks cover at most this share of the aquarium
  gap: number // free water between a rock and a wall or another rock, so no corner is closed off
}

/**
 * 1–3 random rocks covering about 7–16% of the aquarium (never more than `maxShare`). Each rock is a main circle with 2–4
 * lobes around it. Rocks keep `gap` of water to the walls and to each other.
 */
export function makeRocks(random: Random, o: RockOptions): Rock[] {
  const area = (2 * o.half) ** 2
  const count = 1 + Math.floor(random.uniform(0, 3))
  const share = Math.min(o.maxShare * 0.9, random.uniform(0.07, 0.16))
  const rocks: Rock[] = []
  for (let k = 0; k < count; k++) {
    // radius of a circle with the rock's share of the area, a bit more: the lobes overlap
    const size = 1.15 * Math.sqrt((share * area) / count / Math.PI)
    for (let attempt = 0; attempt < 300; attempt++) {
      // a rock that does not fit anywhere gets a bit smaller every 20 attempts
      const rock = blobRock(random, size * 0.92 ** Math.floor(attempt / 20), o.half)
      const fits = rock.circles.every(
        (c) =>
          Math.abs(c.x) + c.r <= o.half - o.gap &&
          Math.abs(c.y) + c.r <= o.half - o.gap &&
          rocks.every((other) => other.circles.every((d) => Math.hypot(c.x - d.x, c.y - d.y) >= c.r + d.r + o.gap)),
      )
      if (fits && coveredShare([...rocks, rock], o.half) <= o.maxShare) {
        rocks.push(rock)
        break
      }
    }
  }
  return rocks
}

function blobRock(random: Random, size: number, half: number): Rock {
  const x = random.uniform(-half * 0.6, half * 0.6)
  const y = random.uniform(-half * 0.6, half * 0.6)
  const circles: Circle[] = [{ x, y, r: size * 0.72 }]
  const lobes = 2 + Math.floor(random.uniform(0, 3))
  const turn = random.uniform(0, 2 * Math.PI)
  for (let i = 0; i < lobes; i++) {
    const a = turn + (i / lobes) * 2 * Math.PI + random.uniform(-0.5, 0.5)
    const d = size * random.uniform(0.45, 0.8)
    circles.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, r: size * random.uniform(0.38, 0.62) })
  }
  return { circles }
}

/** Share of the aquarium covered by rocks (counted on a grid). */
export function coveredShare(rocks: readonly Rock[], half: number, cells = 80): number {
  let inside = 0
  for (let i = 0; i < cells; i++) {
    for (let j = 0; j < cells; j++) {
      const x = -half + ((i + 0.5) / cells) * 2 * half
      const y = -half + ((j + 0.5) / cells) * 2 * half
      if (insideRock(rocks, x, y, 0)) inside++
    }
  }
  return inside / (cells * cells)
}

/** Is the point inside a rock (or closer than `margin` to it)? */
export function insideRock(rocks: readonly Rock[], x: number, y: number, margin: number): boolean {
  return rocks.some((rock) => rock.circles.some((c) => Math.hypot(x - c.x, y - c.y) < c.r + margin))
}

/**
 * Hitting a rock (with the edge of the body) works like a wall: the body is put back on the surface and the movement
 * into the rock stops, the movement along it stays (it slides around). Returns whether it touched a rock.
 */
export function collide(rocks: readonly Rock[], body: Body, radius: number): boolean {
  let touched = false
  for (let pass = 0; pass < 2; pass++) {
    // a second pass: being pushed out of one circle can push into the next one of the same rock
    for (const rock of rocks) {
      for (const c of rock.circles) {
        const dx = body.x - c.x
        const dy = body.y - c.y
        const d = Math.hypot(dx, dy)
        const min = c.r + radius
        if (d >= min) continue
        touched = true
        const nx = d > 0 ? dx / d : 1
        const ny = d > 0 ? dy / d : 0
        body.x = c.x + nx * min
        body.y = c.y + ny * min
        const into = body.xVelocity * nx + body.yVelocity * ny
        if (into < 0) {
          body.xVelocity -= into * nx
          body.yVelocity -= into * ny
        }
      }
    }
  }
  return touched
}

/**
 * How a close rock is felt, like a wall: direction to the closest rock surface scaled by closeness (0 farther than
 * `sense`, 1 at contact).
 */
export function rockSense(rocks: readonly Rock[], x: number, y: number, radius: number, sense: number): [number, number] {
  let best = sense
  let sx = 0
  let sy = 0
  for (const rock of rocks) {
    for (const c of rock.circles) {
      const d = Math.hypot(c.x - x, c.y - y)
      const gap = d - c.r - radius
      if (gap < best && d > 0) {
        best = gap
        const closeness = Math.min(1, 1 - Math.max(0, gap) / sense)
        sx = ((c.x - x) / d) * closeness
        sy = ((c.y - y) / d) * closeness
      }
    }
  }
  return [sx, sy]
}
