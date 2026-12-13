/**
 * Simulation parameters. Names are the same as in the Python version (settings.py). Defaults differ in:
 * - ticks 300 instead of 100, with per-tick hunger and penalties divided by 3 (the same energy budget per generation)
 * - 3 predators instead of 4, born with the hunting instinct (pred_instinct)
 * - org_radius / pred_radius: creatures touch walls with the edge of the body
 * - pred_corpse_buoyancy: dead predators float up to the surface (the top wall)
 * - org_wall_sense: herbivores feel the walls (two more inputs, org_inodes 10)
 * - org_horn: a fully fed herbivore grows a horn; only a bigger predator can kill it and gets hurt (pred_horn_damage);
 *   predators feel horned herbivores (two more inputs, pred_inodes 10); the horn hurts any predator touching it; with org_fight_back it goes for smaller predators
 */
export interface Settings {
  // evolution
  gens: number // number of generations
  org_num: number // number of herbivores
  food_num: number // number of food particles
  pred_num: number // number of predators
  elitism_org: number // share of herbivores that survive unchanged and become parents
  elitism_pred: number // share of predators that survive unchanged and become parents
  mutate: number // probability to mutate each weight of a child
  mutate_sigma: number // std of gaussian noise added to a mutated weight

  // food
  food_energy: number // energy of one food particle

  // herbivores
  org_radius: number // body radius: touches walls with its edge (also the drawn size)
  org_vision_dist: number
  org_momentum: number // velocity kept from the previous tick
  org_thrust: number // how much the network output changes velocity per tick
  org_max_velocity: number
  org_start_fitness: number // start energy
  org_eat_dist: number // reach for food (from the path travelled during a tick)
  org_org_dist: number // touching distance between herbivores
  org_org_penalty: number // energy lost per tick for touching another herbivore
  org_hunger_penalty: number // energy lost every tick
  org_wall_penalty: number // energy lost per tick at a wall
  org_wall_sense: number // herbivores feel a wall from this distance (two inputs: closeness to the wall along x and y)
  org_horn: boolean // a fully fed herbivore grows a horn: a smaller predator cannot kill it, a bigger one gets hurt
  org_fight_back: boolean // a horned herbivore goes for smaller predators it sees (the horn hurts on any contact anyway)
  org_attack_dist: number // reach of the horn (from the herbivore's path)
  org_attack_damage: number // predator energy lost per tick of touching a horned herbivore
  org_growth: number // a well-fed herbivore is drawn bigger: +60% when fully fed (and turns from pale green to yellow)
  org_growth_meals: number // food eaten in a generation to be fully grown
  org_instinct: boolean // first-generation herbivores are born able to eat and flee (see herbivoreInstinctBrain)
  org_instinct_noise: number

  // predators
  pred_create: boolean
  pred_radius: number
  pred_vision_dist: number
  pred_momentum: number
  pred_thrust: number
  pred_max_velocity: number
  pred_start_fitness: number
  pred_eat_dist: number // reach to kill a living herbivore (from the path)
  pred_body_eat_dist: number // reach to eat a dead body (from the path)
  pred_carrion_energy: number // energy for eating a body (killed or died by itself)
  pred_body_priority: 'always' | 'closer' // no hunting while a body is in sight / only if it is closer than any prey
  pred_pred_dist: number
  pred_pred_penalty: number
  pred_hunger_penalty: number
  pred_wall_penalty: number
  pred_horn_damage: number // predator energy lost when it kills a horned herbivore
  rocks: boolean // random rocks in the aquarium: obstacles like the walls, the same for the whole world
  rock_max_share: number // rocks cover at most this share of the aquarium
  rock_gap: number // free water between a rock and a wall or another rock
  pred_caution: number // innate caution: how hard a horned herbivore nearby pushes a predator away (0: none, learn it)
  pred_horn_sense: number // predators feel a horned herbivore from this distance (two inputs, they start silent)
  pred_growth: number // a well-fed predator is drawn bigger: +50% when fully fed (and turns from pale pink to red)
  pred_growth_meals: number // bodies eaten in a generation to be fully grown
  pred_instinct: boolean // first-generation predators are born able to hunt (see instinctBrain), not with random brains
  pred_instinct_noise: number // std of the noise on the instinct weights: every predator is a bit different
  pred_corpse_buoyancy: number // a dead predator floats up: upward push per tick (top speed = buoyancy / (1 - corpse_momentum))

  // simulation
  seed: number
  ticks: number // time steps in a generation
  corpse_momentum: number // dead bodies drift by inertia and slow down by this factor per tick
  x_min: number
  x_max: number
  y_min: number
  y_max: number

  // neural network
  org_inodes: number // herbivore inputs: velocity, food, neighbour, predator threat, walls (x, y each)
  pred_inodes: number // predator inputs: velocity, prey, neighbour, body, horned herbivore (x, y each)
  hnodes: number
  onodes: number
}

export const defaultSettings: Settings = {
  gens: 100,
  org_num: 30,
  food_num: 15,
  pred_num: 3,
  elitism_org: 0.35,
  elitism_pred: 0.5,
  mutate: 0.1,
  mutate_sigma: 0.5,

  food_energy: 2,

  org_radius: 0.07,
  org_vision_dist: 5,
  org_momentum: 0.9,
  org_thrust: 0.2,
  org_max_velocity: 1.0,
  org_start_fitness: 5,
  org_eat_dist: 0.15,
  org_org_dist: 0.1,
  org_org_penalty: 0.02,
  org_hunger_penalty: 0.0233,
  org_wall_penalty: 0.01,
  org_wall_sense: 1,
  org_horn: true,
  org_fight_back: false,
  org_attack_dist: 0.15,
  org_attack_damage: 2,
  org_growth: 0.6,
  org_growth_meals: 15,
  org_instinct: false,
  org_instinct_noise: 0.3,

  pred_create: true,
  pred_radius: 0.1,
  pred_vision_dist: 10,
  pred_momentum: 0.8125,
  pred_thrust: 0.3,
  pred_max_velocity: 0.8,
  pred_start_fitness: 7,
  pred_eat_dist: 0.1,
  pred_body_eat_dist: 0.2,
  pred_carrion_energy: 6,
  pred_body_priority: 'always',
  pred_pred_dist: 0.2,
  pred_pred_penalty: 0.0667,
  pred_hunger_penalty: 0.0233,
  pred_wall_penalty: 0.01,
  pred_corpse_buoyancy: 0.025,
  pred_horn_damage: 8, // more than a body gives (pred_carrion_energy 6): a horned herbivore is not worth it
  rocks: false,
  rock_max_share: 0.25,
  rock_gap: 0.6,
  pred_caution: 4,
  pred_horn_sense: 3,
  pred_growth: 0.5,
  pred_growth_meals: 5,
  pred_instinct: true,
  pred_instinct_noise: 0.3,

  seed: 333,
  ticks: 300,
  corpse_momentum: 0.7,
  x_min: -3,
  x_max: 3,
  y_min: -3,
  y_max: 3,

  org_inodes: 10,
  pred_inodes: 10,
  hnodes: 5,
  onodes: 2,
}
