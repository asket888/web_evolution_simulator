import type { Random } from './random.ts'

/** Neural network with one hidden layer: inputs -> tanh hidden layer -> tanh outputs (scaled to [-0.5, 0.5]). */
export interface Brain {
  wih: number[][] // weights input -> hidden, rows are hidden neurons
  who: number[][] // weights hidden -> output, columns are hidden neurons
}

export function randomBrain(random: Random, inodes: number, hnodes: number, onodes: number): Brain {
  const matrix = (rows: number, cols: number) =>
    Array.from({ length: rows }, () => Array.from({ length: cols }, () => random.uniform(-1, 1)))
  return { wih: matrix(hnodes, inodes), who: matrix(onodes, hnodes) }
}

/**
 * Herbivore instinct for the first generation: swim to the closest food, flee from a close predator (the threat input
 * grows as the predator comes closer) and slow down near the target. Built and jittered like `instinctBrain`.
 */
export function herbivoreInstinctBrain(random: Random, inodes: number, hnodes: number, onodes: number, noise: number): Brain {
  // inputs: 0-1 velocity, 2-3 food, 4-5 neighbour, 6-7 predator threat (0..1, grows when it comes closer),
  // 8-9 walls (0..1, grows near a wall)
  const FOOD = 1.5
  const FLEE = -6 // a close predator outweighs any food
  const WALL = -3 // keep off the walls, so fleeing does not end in a corner
  const DAMPING = 2
  const DRIVE = 3
  const wih = Array.from({ length: hnodes }, () => Array<number>(inodes).fill(0))
  const who = Array.from({ length: onodes }, () => Array<number>(hnodes).fill(0))
  for (const axis of [0, 1]) {
    wih[axis][axis] = -DAMPING
    wih[axis][2 + axis] = FOOD
    wih[axis][6 + axis] = FLEE
    if (8 + axis < inodes) wih[axis][8 + axis] = WALL
    who[axis][axis] = DRIVE
  }
  const jitter = (w: number) => w + random.normal(0, noise)
  return { wih: wih.map((row) => row.map(jitter)), who: who.map((row) => row.map(jitter)) }
}

/**
 * Predator instinct for the first generation: swim to the closest target and slow down near it.
 * Uses that the prey input is zero while a body is in sight and the body input is zero while hunting, so
 * "prey + body" means "the body if there is one, otherwise the prey". Two hidden neurons steer along x and y
 * (target direction minus own velocity, so it does not overshoot too much); the other neurons and all weights get
 * gaussian noise, so every predator is a bit different and evolution has something to build on.
 */
export function instinctBrain(
  random: Random,
  inodes: number,
  hnodes: number,
  onodes: number,
  noise: number,
  caution = 0, // how hard a horned herbivore nearby pushes away (inputs 8-9); 0: those inputs start silent
): Brain {
  // inputs: 0-1 velocity, 2-3 prey, 4-5 neighbour, 6-7 body, 8-9 horned herbivore (danger)
  const TARGET = 1.5 // how hard the direction to the target pulls (distances saturate tanh quickly)
  const DAMPING = 2 // how much the own velocity holds it back
  const DRIVE = 3 // hidden -> output: full thrust
  const wih = Array.from({ length: hnodes }, () => Array<number>(inodes).fill(0))
  const who = Array.from({ length: onodes }, () => Array<number>(hnodes).fill(0))
  for (const axis of [0, 1]) {
    wih[axis][axis] = -DAMPING
    wih[axis][2 + axis] = TARGET
    wih[axis][6 + axis] = TARGET
    if (inodes > 9) wih[axis][8 + axis] = -caution
    who[axis][axis] = DRIVE
  }
  const jitter = (w: number) => w + random.normal(0, noise)
  // without caution the sense of horns starts silent (no noise either), evolution decides what to do with it
  const silent = (input: number) => input >= 8 && caution === 0
  return {
    wih: wih.map((row) => row.map((w, input) => (silent(input) ? 0 : jitter(w)))),
    who: who.map((row) => row.map(jitter)),
  }
}

export function think(brain: Brain, inputs: number[]): number[] {
  const hidden = brain.wih.map((row) => Math.tanh(dot(row, inputs)))
  return brain.who.map((row) => Math.tanh(dot(row, hidden)) * 0.5)
}

function dot(a: number[], b: number[]): number {
  let sum = 0
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i]
  return sum
}
