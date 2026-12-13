import { think, type Brain } from './brain.ts'
import { collide, rockSense, type Rock } from './rocks.ts'
import type { Random } from './random.ts'
import type { Settings } from './settings.ts'

type Kind = 'org' | 'pred'

/** Body and brain shared by herbivores and predators. Settings are read with the kind prefix ('org' / 'pred'). */
export abstract class Creature {
  readonly kind: Kind
  fitness: number // creature energy
  maxVelocity: number
  readonly momentum: number
  readonly thrust: number

  readonly radius: number // body size: the creature touches a wall with its edge, not its centre
  readonly xMax: number // how far the centre can go
  readonly yMax: number
  private readonly growth: number // how much bigger a fully fed creature is drawn (0.6 = +60%)
  private readonly growthMeals: number // meals in a generation to be fully grown
  meals = 0 // food (herbivores) or bodies (predators) eaten in this generation

  x: number
  y: number
  xTail: number
  yTail: number
  xVelocity = 0
  yVelocity = 0

  xToFood = 0 // food for herbivores, prey for predators
  yToFood = 0
  xToNeighbour = 0 // closest creature of the same kind
  yToNeighbour = 0

  readonly brain: Brain
  readonly name: string
  rocks: readonly Rock[] = [] // set by the world: obstacles to bump into (and for herbivores to feel)

  constructor(settings: Settings, kind: Kind, random: Random, brain: Brain, name: string) {
    this.kind = kind
    this.fitness = settings[`${kind}_start_fitness`]
    this.maxVelocity = settings[`${kind}_max_velocity`]
    this.momentum = settings[`${kind}_momentum`]
    this.thrust = settings[`${kind}_thrust`]

    this.radius = settings[`${kind}_radius`]
    this.xMax = settings.x_max + 1 - this.radius
    this.yMax = settings.y_max + 1 - this.radius
    this.growth = settings[`${kind}_growth`]
    this.growthMeals = settings[`${kind}_growth_meals`]

    this.x = random.uniform(settings.x_min - 1, settings.x_max + 1)
    this.y = random.uniform(settings.y_min - 1, settings.y_max + 1)
    this.xTail = this.x
    this.yTail = this.y

    this.brain = brain
    this.name = name
  }

  get alive(): boolean {
    return this.fitness > 0
  }

  /** 0 at birth, 1 when it has eaten `growthMeals` meals in this generation: the most successful grow and change colour. */
  get fed(): number {
    return Math.min(1, this.meals / this.growthMeals)
  }

  /**
   * Drawn size: grows with every meal, so the most successful creatures stand out. Only a picture: the physics
   * (walls) keeps `radius`, growing bodies changed the balance.
   */
  get drawRadius(): number {
    return this.radius * (1 + this.growth * this.fed)
  }

  inputs(): number[] {
    return [this.xVelocity, this.yVelocity, this.xToFood, this.yToFood, this.xToNeighbour, this.yToNeighbour]
  }

  think(settings: Settings): void {
    const out = think(this.brain, this.inputs())

    this.fitness -= settings[`${this.kind}_hunger_penalty`]

    this.xTail = this.x
    this.yTail = this.y

    if (this.fitness <= 0) {
      // dead creature: no thrust, the body drifts by inertia and slows down
      this.xVelocity *= settings.corpse_momentum
      this.yVelocity = this.yVelocity * settings.corpse_momentum + this.buoyancy(settings)
      this.move()
    } else {
      // network output is a thrust, velocity keeps momentum
      this.xVelocity = clamp(out[0] * this.thrust + this.xVelocity * this.momentum, this.maxVelocity)
      this.yVelocity = clamp(out[1] * this.thrust + this.yVelocity * this.momentum, this.maxVelocity)
      const rock = this.move()

      if (rock || Math.abs(this.x) >= this.xMax || Math.abs(this.y) >= this.yMax) {
        this.fitness -= settings[`${this.kind}_wall_penalty`]
      }
    }
  }

  /** Upward push on a dead body per tick (y grows upwards, to the surface of the water). */
  protected buoyancy(_settings: Settings): number {
    return 0
  }

  /**
   * Hitting a wall (with the edge of the body) stops the movement into it, so the creature does not stay pressed to it.
   * Rocks work the same way. Returns whether it touched a rock.
   */
  private move(): boolean {
    this.x += this.xVelocity
    if (Math.abs(this.x) > this.xMax) {
      this.x = Math.sign(this.x) * this.xMax
      this.xVelocity = 0
    }
    this.y += this.yVelocity
    if (Math.abs(this.y) > this.yMax) {
      this.y = Math.sign(this.y) * this.yMax
      this.yVelocity = 0
    }
    return this.rocks.length > 0 && collide(this.rocks, this, this.radius)
  }
}

/** Herbivore: looks for food, avoids other herbivores, walls and predators. */
export class Organism extends Creature {
  readonly vision: number
  readonly wallSense: number // distance from which a wall is felt
  readonly hornEnabled: boolean
  readonly fightBack: boolean
  edible = false // dead body that predators can eat (from the tick after death)
  killed = false // killed by a predator
  eaten = false // eaten by a predator: the body is gone
  xToPredator = 0 // closest visible predator, 0 when none is visible
  yToPredator = 0
  predatorBigger = true // is the closest visible predator bigger than this herbivore

  constructor(settings: Settings, random: Random, brain: Brain, name: string) {
    super(settings, 'org', random, brain, name)
    this.vision = settings.org_vision_dist
    this.wallSense = settings.org_wall_sense
    this.hornEnabled = settings.org_horn
    this.fightBack = settings.org_fight_back
  }

  /** A fully fed herbivore grows a horn (org_horn): smaller predators cannot kill it, bigger ones get hurt doing it. */
  get horned(): boolean {
    return this.hornEnabled && this.fed >= 1
  }

  /**
   * The predator is sensed as a threat: direction to it scaled by closeness (0 at the edge of vision, 1 at contact),
   * so a far predator does not distract from food and a close one dominates.
   * A horned herbivore does not fear a predator smaller than itself (it cannot kill it): the threat is zero, and with
   * fight back it turns into a pull towards the predator. A bigger predator stays a threat. Built into the threat, not
   * a separate input: an extra input made the small brain worse.
   * Walls are sensed the same way along x and y: 0 farther than `wallSense`, 1 at the wall, the sign says which wall.
   * Rocks add to the same inputs: the direction to the closest rock, by closeness.
   * Without it a herbivore fleeing a predator runs into the wall and gets cornered there.
   */
  inputs(): number[] {
    let threatX = 0
    let threatY = 0
    const d = Math.hypot(this.xToPredator, this.yToPredator)
    if (d > 0) {
      const danger = !this.horned || this.predatorBigger ? 1 : this.fightBack ? -1 : 0
      const strength = (danger * (1 - d / this.vision)) / d
      threatX = this.xToPredator * strength
      threatY = this.yToPredator * strength
    }
    const wall = (pos: number, max: number) => Math.sign(pos) * Math.max(0, 1 - (max - Math.abs(pos)) / this.wallSense)
    // rocks are felt the same way as walls, through the same two inputs
    const [rockX, rockY] = this.rocks.length ? rockSense(this.rocks, this.x, this.y, this.radius, this.wallSense) : [0, 0]
    const sum = (a: number, b: number) => Math.max(-1, Math.min(1, a + b))
    return [...super.inputs(), threatX, threatY, sum(wall(this.x, this.xMax), rockX), sum(wall(this.y, this.yMax), rockY)]
  }

  think(settings: Settings): void {
    super.think(settings)
    // a body becomes edible on the tick after death: a predator that killed it has to come back to eat
    this.edible = this.fitness <= 0 && !this.eaten
  }
}

/** Predator: kills herbivores, eats bodies, avoids other predators and walls. */
export class Predator extends Creature {
  killedByPrey = false // killed by a horn: a horned herbivore it attacked, or one fighting back (org_fight_back)
  wounds = 0 // hits by horns in this generation
  xToBody = 0 // closest dead (not eaten) herbivore, 0 when none is visible
  yToBody = 0
  xToHorn = 0 // closest horned herbivore within pred_horn_sense, 0 when none
  yToHorn = 0
  readonly hornSense: number

  constructor(settings: Settings, random: Random, brain: Brain, name: string) {
    super(settings, 'pred', random, brain, name)
    this.hornSense = settings.pred_horn_sense
  }

  /** A horn hit: energy lost, and death by a horn is remembered for the stats. */
  wound(damage: number): void {
    this.fitness -= damage
    this.wounds++
    if (!this.alive) this.killedByPrey = true
  }

  /** A dead predator floats up to the surface (the top wall) and stays there, like a real fish. */
  protected buoyancy(settings: Settings): number {
    return settings.pred_corpse_buoyancy
  }

  /**
   * The closest horned herbivore is sensed as a danger (direction scaled by closeness, 0 farther than hornSense, 1 at
   * contact). The predator is not told what to do with it: evolution finds out that it is better kept away from.
   */
  inputs(): number[] {
    let hornX = 0
    let hornY = 0
    const d = Math.hypot(this.xToHorn, this.yToHorn)
    if (d > 0) {
      const strength = Math.max(0, 1 - d / this.hornSense) / d
      hornX = this.xToHorn * strength
      hornY = this.yToHorn * strength
    }
    return [...super.inputs(), this.xToBody, this.yToBody, hornX, hornY]
  }
}

function clamp(value: number, limit: number): number {
  return Math.min(Math.max(value, -limit), limit)
}
