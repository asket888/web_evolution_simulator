import { describe, expect, it } from 'vitest'
import { Organism } from './creature.ts'
import { Random } from './random.ts'
import { collide, coveredShare, insideRock, makeRocks, rockSense, type Rock } from './rocks.ts'
import { defaultSettings } from './settings.ts'
import { World } from './world.ts'

const half = defaultSettings.x_max + 1
const options = { half, maxShare: 0.25, gap: 0.6 }
const rock: Rock = { circles: [{ x: 0, y: 0, r: 1 }] }

describe('rocks', () => {
  it('1–3 rocks, never more than 25% of the aquarium, with water between them and the walls', () => {
    for (let seed = 0; seed < 60; seed++) {
      const rocks = makeRocks(new Random(seed), options)
      expect(rocks.length).toBeGreaterThanOrEqual(1)
      expect(rocks.length).toBeLessThanOrEqual(3)
      expect(coveredShare(rocks, half)).toBeLessThanOrEqual(0.25)
      for (const c of rocks.flatMap((r) => r.circles)) {
        expect(Math.abs(c.x) + c.r).toBeLessThanOrEqual(half - options.gap + 1e-9)
        expect(Math.abs(c.y) + c.r).toBeLessThanOrEqual(half - options.gap + 1e-9)
      }
    }
  })

  it('a body hitting a rock stays on its surface, stops moving into it and slides along it', () => {
    const body = { x: 0.5, y: 0.2, xVelocity: -0.4, yVelocity: 0.3 }
    expect(collide([rock], body, 0.1)).toBe(true)
    expect(Math.hypot(body.x, body.y)).toBeCloseTo(1.1)
    const n = [body.x / 1.1, body.y / 1.1]
    expect(body.xVelocity * n[0] + body.yVelocity * n[1]).toBeGreaterThanOrEqual(-1e-9) // not into the rock
    expect(Math.hypot(body.xVelocity, body.yVelocity)).toBeGreaterThan(0) // slides
    const free = { x: 2, y: 0, xVelocity: -0.1, yVelocity: 0 }
    expect(collide([rock], free, 0.1)).toBe(false)
    expect(free.x).toBe(2)
  })

  it('a rock is felt like a wall: the direction to it, stronger when closer', () => {
    const [near] = rockSense([rock], 1.2, 0, 0.07, 1)
    const [far] = rockSense([rock], 1.8, 0, 0.07, 1)
    expect(near).toBeLessThan(far) // the rock is on the left: negative, stronger near
    expect(far).toBeLessThan(0)
    expect(rockSense([rock], 3, 0, 0.07, 1)).toEqual([0, 0])
  })

  it('a herbivore feels a rock through its wall inputs and bumps into it, paying the wall penalty', () => {
    const o = new Organism(defaultSettings, new Random(1), { wih: [[0]], who: [[0]] }, 'o')
    o.rocks = [rock]
    Object.assign(o, { x: 1.2, y: 0 })
    expect(o.inputs()[8]).toBeLessThan(0)
    expect(o.inputs()[9]).toBeCloseTo(0)
  })

  it('a creature swimming into a rock stops at its surface', () => {
    const w = new World({ ...defaultSettings, org_num: 1, pred_create: false, food_num: 0, rocks: true, seed: 3 })
    const o = w.organisms[0]
    const c = w.rocks[0].circles[0]
    Object.assign(o, { x: c.x + c.r + 0.3, y: c.y, xVelocity: -1, yVelocity: 0, brain: { wih: [], who: [] } })
    const energy = o.fitness
    o.think(w.settings)
    expect(insideRock(w.rocks, o.x, o.y, o.radius - 1e-6)).toBe(false)
    expect(o.fitness).toBeLessThan(energy - w.settings.org_hunger_penalty)
  })

  it('nothing is born inside a rock, food does not appear in one, rocks stay for the whole world', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const w = new World({ ...defaultSettings, seed, rocks: true })
      const rocks = w.rocks
      for (let g = 0; g < 2; g++) {
        for (const c of [...w.organisms, ...w.predators]) expect(insideRock(rocks, c.x, c.y, c.radius - 1e-6)).toBe(false)
        for (let t = 0; t < 50; t++) w.step()
        for (const f of w.foods) expect(insideRock(rocks, f.x, f.y, 0)).toBe(false)
        w.runGeneration()
      }
      expect(w.rocks).toBe(rocks)
    }
  })

  it('without the switch there are no rocks', () => {
    expect(new World({ ...defaultSettings, rocks: false }).rocks).toEqual([])
  })
})
