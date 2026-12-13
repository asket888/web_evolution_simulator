import { describe, expect, it } from 'vitest'
import { instinctBrain, type Brain } from './brain.ts'
import { Organism, Predator } from './creature.ts'
import { child, evolve } from './evolution.ts'
import { Food } from './food.ts'
import { pathDist } from './geometry.ts'
import { Random } from './random.ts'
import { defaultSettings, type Settings } from './settings.ts'
import { World } from './world.ts'

const s: Settings = { ...defaultSettings }
const random = new Random(1)
const zeroBrain = (inodes: number): Brain => ({
  wih: Array.from({ length: s.hnodes }, () => Array(inodes).fill(0)),
  who: Array.from({ length: s.onodes }, () => Array(s.hnodes).fill(0)),
})

function org(x: number, y: number): Organism {
  const o = new Organism(s, random, zeroBrain(s.org_inodes), 'org')
  o.x = o.xTail = x
  o.y = o.yTail = y
  return o
}

function pred(xTail: number, yTail: number, x: number, y: number): Predator {
  const p = new Predator(s, random, zeroBrain(s.pred_inodes), 'pred')
  Object.assign(p, { xTail, yTail, x, y })
  return p
}

/** A world with exactly the given creatures and food, everything else empty. */
function world(organisms: Organism[], predators: Predator[] = [], foods: Food[] = []): World {
  const w = new World({ ...s, org_num: 0, pred_num: 0, food_num: 0 })
  w.organisms = organisms
  w.predators = predators
  w.foods = foods
  return w
}

function food(x: number, y: number): Food {
  const f = new Food(s, random)
  f.x = x
  f.y = y
  return f
}

describe('geometry', () => {
  const mover = { xTail: -1, yTail: 0, x: 1, y: 0 }
  it.each([
    ['flew through the target', { x: 0, y: 0 }, 0],
    ['flew past 0.1 away', { x: 0, y: 0.1 }, 0.1],
    ['stopped 0.12 before the target', { x: 1.12, y: 0 }, 0.12],
    ['target behind the start', { x: -1.5, y: 0 }, 0.5],
  ])('path distance: %s', (_, target, expected) => {
    expect(pathDist(mover, target)).toBeCloseTo(expected)
  })
})

describe('herbivores', () => {
  it('eat food lying on the path travelled during the tick', () => {
    const o = org(0, 0)
    Object.assign(o, { xTail: -1, x: 1 })
    const f = food(0, 0.1)
    const fitness = o.fitness
    world([o], [], [f]).step()
    expect(o.fitness).toBeCloseTo(fitness + s.food_energy - s.org_hunger_penalty)
  })

  it('dead herbivores do not eat', () => {
    const o = org(0, 0)
    o.fitness = -1
    const f = food(0, 0)
    world([o], [], [f]).step()
    expect(o.fitness).toBeLessThan(0)
  })

  it('lose energy for touching another herbivore (current positions)', () => {
    const a = org(0, 0)
    const b = org(0.05, 0)
    const w = world([a, b])
    w.step()
    expect(a.fitness).toBeCloseTo(s.org_start_fitness - s.org_org_penalty - s.org_hunger_penalty)
  })

  it('feel a wall closer than org_wall_sense: 0 far away, 1 at the wall, the sign says which wall', () => {
    const o = org(0, 0)
    expect(o.inputs()).toHaveLength(s.org_inodes)
    expect(o.inputs().slice(8, 10)).toEqual([0, 0])
    o.x = o.xMax - s.org_wall_sense / 2 // halfway into the sensing band of the right wall
    o.y = -o.yMax // touching the bottom wall
    const [wx, wy] = o.inputs().slice(8, 10)
    expect(wx).toBeCloseTo(0.5)
    expect(wy).toBeCloseTo(-1)
  })

  it('sense a predator as a threat that grows when it comes closer', () => {
    const o = org(0, 0)
    o.xToPredator = 4
    const far = o.inputs()[6]
    o.xToPredator = 1
    const near = o.inputs()[6]
    expect(far).toBeCloseTo(0.2)
    expect(near).toBeCloseTo(0.8)
    o.xToPredator = 0
    expect(o.inputs()[6]).toBe(0)
  })
})

describe('creatures', () => {
  it('stop when the edge of the body touches a wall, lose the velocity into it and pay the wall penalty', () => {
    const o = org(3.8, 0)
    o.xVelocity = 0.9
    o.brain.who[0][0] = 0 // no thrust
    o.think(s)
    expect(o.x).toBeCloseTo(s.x_max + 1 - s.org_radius)
    expect(o.xVelocity).toBe(0)
    expect(o.fitness).toBeCloseTo(s.org_start_fitness - s.org_hunger_penalty - s.org_wall_penalty)
  })

  it('keep the sign when the speed is clamped', () => {
    const p = pred(0, 0, 0, 0)
    p.xVelocity = -5 // no thrust (zero brain): -5 * momentum is still far beyond the limit
    p.think(s)
    expect(p.xVelocity).toBe(-s.pred_max_velocity)
  })

  it('dead predators float up to the surface and stay there', () => {
    const p = pred(0, 0, 0, 0)
    p.fitness = 0
    let ticks = 0
    for (; ticks < 300 && p.y < p.yMax; ticks++) p.think(s)
    expect(p.y).toBeCloseTo(s.y_max + 1 - s.pred_radius)
    expect(ticks).toBeLessThan(120)
    for (let i = 0; i < 20; i++) p.think(s)
    expect(p.y).toBeCloseTo(s.y_max + 1 - s.pred_radius)
  })

  it('dead herbivore bodies do not float', () => {
    const o = org(0, 0)
    o.fitness = 0
    for (let i = 0; i < 50; i++) o.think(s)
    expect(o.y).toBe(0)
  })

  it('dead bodies drift by inertia and slow down', () => {
    const o = org(0, 0)
    o.fitness = 0
    o.xVelocity = 0.6
    const xs: number[] = []
    for (let i = 0; i < 6; i++) {
      o.think(s)
      xs.push(o.x)
    }
    expect(xs[5]).toBeGreaterThan(xs[0])
    expect(xs[5] - xs[4]).toBeLessThan(xs[1] - xs[0])
    expect(xs[5]).toBeLessThan((0.6 * s.corpse_momentum) / (1 - s.corpse_momentum) + 1e-9)
  })
})

describe('predators', () => {
  it('kill a living herbivore on their path, get no energy, the body stays', () => {
    const p = pred(-1, 0, 1, 0)
    const o = org(0, 0.05)
    const energy = p.fitness
    world([o], [p]).step()
    expect(o.killed).toBe(true)
    expect(o.alive).toBe(false)
    expect(o.eaten).toBe(false)
    expect(p.fitness).toBeCloseTo(energy - s.pred_hunger_penalty)
  })

  it('cannot eat a body in the same tick it was killed, but eat it on the next approach', () => {
    const p = pred(-1, 0, 1, 0)
    const o = org(0, 0.05)
    const w = world([o], [p])
    w.step()
    expect(o.eaten).toBe(false)
    expect(o.edible).toBe(true)
    // the predator comes back along the same line
    Object.assign(p, { xTail: 1, yTail: 0, x: -1, y: 0, xVelocity: 0, yVelocity: 0 })
    Object.assign(o, { x: 0, y: 0.05, xTail: 0, yTail: 0.05, xVelocity: 0, yVelocity: 0 })
    const energy = p.fitness
    w.step()
    expect(o.eaten).toBe(true)
    expect(p.fitness).toBeCloseTo(energy + s.pred_carrion_energy - s.pred_hunger_penalty)
  })

  it('eat a herbivore that died by itself for the same energy', () => {
    const o = org(0, 0.15)
    o.fitness = 0.01
    o.think(s) // starves this tick, edible from the next one
    const p = pred(-1, 0, 1, 0)
    const energy = p.fitness
    world([o], [p]).step()
    expect(o.eaten).toBe(true)
    expect(p.fitness).toBeCloseTo(energy + s.pred_carrion_energy - s.pred_hunger_penalty)
  })

  it('do not hunt while a body is in sight', () => {
    const body = org(3, 3)
    body.fitness = -1
    body.edible = true
    const prey = org(0, 0.05)
    const p = pred(-1, 0, 1, 0)
    world([body, prey], [p]).step()
    expect(prey.killed).toBe(false)
    expect(p.xToFood).toBe(0) // prey is not a target
    expect(p.xToBody).toBeCloseTo(2) // but the body is
  })

  it('dead predators do not hunt', () => {
    const p = pred(-1, 0, 1, 0)
    p.fitness = 0
    const o = org(0, 0)
    world([o], [p]).step()
    expect(o.killed).toBe(false)
  })
})

describe('growth', () => {
  it('a herbivore counts the food it eats and is drawn bigger with it, up to org_growth when fully fed', () => {
    const o = org(0, 0)
    Object.assign(o, { xTail: -1, x: 1 })
    world([o], [], [food(0, 0.05)]).step()
    expect(o.meals).toBe(1)
    expect(o.drawRadius).toBeCloseTo(s.org_radius * (1 + s.org_growth / s.org_growth_meals))
    o.meals = 100
    expect(o.fed).toBe(1)
    expect(o.drawRadius).toBeCloseTo(s.org_radius * (1 + s.org_growth))
    expect(o.radius).toBe(s.org_radius) // only the picture grows: walls work as before
  })

  it('a predator counts the bodies it eats', () => {
    const body = org(0, 0.05)
    body.fitness = -1
    body.edible = true
    const p = pred(-1, 0, 1, 0)
    world([body], [p]).step()
    expect(p.meals).toBe(1)
    expect(p.drawRadius).toBeGreaterThan(s.pred_radius)
  })

  it('the next generation is born small again', () => {
    const w = new World(s)
    w.organisms.forEach((o) => (o.meals = 50))
    w.runGeneration() // ends right after breeding the next generation
    expect(w.organisms.every((o) => o.meals === 0 && o.drawRadius === s.org_radius)).toBe(true)
    expect(w.predators.every((p) => p.meals === 0 && p.drawRadius === s.pred_radius)).toBe(true)
  })
})

describe('horn', () => {
  const horned = (x: number, y: number) => {
    const o = org(x, y)
    o.meals = s.org_growth_meals // fully fed
    return o
  }
  const bigPred = (xTail: number, yTail: number, x: number, y: number) => {
    const p = pred(xTail, yTail, x, y)
    p.meals = s.pred_growth_meals // fully fed: bigger than a horned herbivore
    return p
  }

  it('only a fully fed herbivore has a horn; a well-fed predator is bigger than it, a hungry one smaller', () => {
    const o = org(0, 0)
    o.meals = s.org_growth_meals - 1
    expect(o.horned).toBe(false)
    o.meals = s.org_growth_meals
    expect(o.horned).toBe(true)
    expect(pred(0, 0, 0, 0).drawRadius).toBeLessThan(o.drawRadius)
    expect(bigPred(0, 0, 0, 0).drawRadius).toBeGreaterThan(o.drawRadius)
  })

  it('a smaller predator cannot kill a horned herbivore and does not chase it', () => {
    const o = horned(0, 0.05)
    const p = pred(-1, 0, 1, 0)
    world([o], [p]).step()
    expect(o.killed).toBe(false)
    expect(p.xToFood).toBe(0)
  })

  it('a bigger predator can kill a horned herbivore, but gets hurt by the horn', () => {
    const o = horned(0, 0.05)
    const p = bigPred(-1, 0, 1, 0)
    const energy = p.fitness
    world([o], [p]).step()
    expect(o.killed).toBe(true)
    expect(p.wounds).toBe(1)
    expect(p.fitness).toBeCloseTo(energy - s.pred_horn_damage - s.pred_hunger_penalty)
  })

  it('a herbivore one meal short of the horn is prey even for a small predator, without any damage', () => {
    const o = org(0, 0.05)
    o.meals = s.org_growth_meals - 1
    const p = pred(-1, 0, 1, 0)
    world([o], [p]).step()
    expect(o.killed).toBe(true)
    expect(p.wounds).toBe(0)
  })

  it('a horned herbivore fears a bigger predator, not a smaller one; with fight back a smaller one pulls it', () => {
    const o = horned(0, 0)
    o.xToPredator = 1
    o.predatorBigger = true
    expect(o.inputs()[6]).toBeGreaterThan(0) // a threat: points at the predator
    o.predatorBigger = false
    expect(o.inputs()[6]).toBe(0)
    expect(o.inputs()).toHaveLength(s.org_inodes)
    const fighter = new Organism({ ...s, org_fight_back: true }, random, zeroBrain(s.org_inodes), 'fighter')
    Object.assign(fighter, { x: 0, y: 0, xToPredator: 1, yToPredator: 0, meals: s.org_growth_meals, predatorBigger: false })
    expect(fighter.inputs()[6]).toBeLessThan(0)
  })

  it('a predator feels the closest horned herbivore within pred_horn_sense, not ordinary ones', () => {
    const p = pred(0, 0, 0, 0)
    world([horned(1, 0), org(0.5, 0)], [p]).step()
    expect(p.xToHorn).toBeCloseTo(1)
    expect(p.inputs()).toHaveLength(s.pred_inodes)
    expect(p.inputs()[8]).toBeCloseTo((1 - 1 / s.pred_horn_sense) * 1)
    const far = pred(0, 0, 0, 0)
    world([horned(s.pred_horn_sense + 0.5, 0)], [far]).step()
    expect(far.xToHorn).toBe(0)
  })

  it('the horn hurts any predator that touches it, bigger or smaller, with or without fight back', () => {
    for (const make of [pred, bigPred]) {
      const o = horned(-0.5, 0)
      Object.assign(o, { xTail: -0.5, x: 0.5 }) // swims through the predator
      const p = make(0, 0, 0, 0)
      const energy = p.fitness
      world([o], [p]).step()
      expect(p.wounds).toBe(1)
      expect(p.fitness).toBeCloseTo(energy - s.org_attack_damage - s.pred_hunger_penalty)
    }
  })

  it('an ordinary herbivore touching a predator does not hurt it', () => {
    const o = org(-0.5, 0)
    o.meals = s.org_growth_meals - 1
    Object.assign(o, { xTail: -0.5, x: 0.5 })
    const p = pred(0, 0, 0, 0)
    world([o], [p]).step()
    expect(p.wounds).toBe(0)
  })

  it('repeated horn hits can kill a predator', () => {
    const o = horned(-0.5, 0)
    const p = pred(0, 0, 0, 0)
    const w = world([o], [p])
    let hits = 0
    while (p.alive && hits < 50) {
      Object.assign(o, { xTail: -0.5, x: 0.5, y: 0, yTail: 0, fitness: 5 })
      Object.assign(p, { x: 0, y: 0, xTail: 0, yTail: 0 })
      w.step()
      hits++
    }
    expect(p.alive).toBe(false)
    expect(p.killedByPrey).toBe(true)
  })
})

describe('predator instinct', () => {
  it('without caution the sense of horns starts silent: zero weights for those inputs', () => {
    const b = instinctBrain(new Random(9), s.pred_inodes, s.hnodes, s.onodes, 0.3)
    expect(b.wih.every((row) => row[8] === 0 && row[9] === 0)).toBe(true)
    expect(b.wih[0][2]).not.toBe(0) // the instinct to go for the prey is there
  })

  it('innate caution pushes away from a horned herbivore (negative weights on the horn inputs)', () => {
    const b = instinctBrain(new Random(9), s.pred_inodes, s.hnodes, s.onodes, 0, 4)
    expect(b.wih[0][8]).toBe(-4)
    expect(b.wih[1][9]).toBe(-4)
    expect(b.wih[0][2]).toBeGreaterThan(0)
  })
})

describe('evolution', () => {
  it('crossover takes every hidden neuron whole from one parent', () => {
    const a = zeroBrain(s.org_inodes)
    const b: Brain = {
      wih: a.wih.map((row) => row.map(() => 1)),
      who: a.who.map((row) => row.map(() => 1)),
    }
    const kid = child(a, b, { ...s, mutate: 0 }, new Random(3))
    kid.wih.forEach((row, n) => {
      expect(new Set(row).size).toBe(1)
      expect(kid.who.every((out) => out[n] === row[0])).toBe(true)
    })
  })

  it('keeps the best creatures unchanged and refills the population', () => {
    const r = new Random(5)
    const old = Array.from({ length: 10 }, (_, i) => {
      const o = org(0, 0)
      o.fitness = i
      return o
    })
    const next = evolve(old, 0.3, s, r, (brain, name) => new Organism(s, r, brain, name), (i) => `child${i}`)
    expect(next).toHaveLength(10)
    expect(next.slice(0, 3).map((o) => o.brain)).toEqual([old[9].brain, old[8].brain, old[7].brain])
    expect(next[3].name).toBe('child0')
  })
})

describe('world', () => {
  it('the same seed gives the same run', () => {
    const run = () => {
      const w = new World({ ...s, seed: 7 })
      return [w.runGeneration(), w.runGeneration()]
    }
    expect(run()).toEqual(run())
  })

  it.each([
    [5, 0, 10],
    [5, 1, 30],
    [50, 5, 10],
    [50, 5, 30],
  ])('works with %i herbivores, %i predators and %i food (the limits of the page counters)', (herbivores, predators, food) => {
    const w = new World({ ...s, org_num: herbivores, pred_num: predators, pred_create: predators > 0, food_num: food })
    w.runGeneration()
    w.runGeneration()
    expect(w.organisms).toHaveLength(herbivores)
    expect(w.predators).toHaveLength(predators)
    expect(w.history.at(-1)?.count).toBe(herbivores)
    expect(w.foods).toHaveLength(food)
  })

  it('a generation lasts settings.ticks ticks and breeds a full new population', () => {
    const w = new World(s)
    let ticks = 0
    while (!w.step()) ticks++
    expect(ticks + 1).toBe(s.ticks)
    expect(w.generation).toBe(2)
    expect(w.organisms).toHaveLength(s.org_num)
    expect(w.predators).toHaveLength(s.pred_num)
    expect(w.history).toHaveLength(1)
  })
})
