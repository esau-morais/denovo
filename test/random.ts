/// <reference types="node" />
const RUNS = Number(process.env.RUNS) || 25

export type Dice = {
  pick: <T>(from: readonly T[]) => T
  chance: (of: number) => boolean
  upTo: (n: number) => number
}

function dice(seed: number): Dice {
  let state = seed * 0x9e3779b9
  const roll = () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
  return {
    pick: (from) => from[Math.floor(roll() * from.length)],
    chance: (of) => roll() < of,
    upTo: (n) => 1 + Math.floor(roll() * n),
  }
}

const failure = async (work: Promise<void>) =>
  work.then(
    () => null,
    (e: unknown) => (e instanceof Error ? e : new Error(String(e))),
  )

export async function always<Step>(plan: (dice: Dice) => Step[], holds: (steps: Step[]) => Promise<void>) {
  for (let seed = 1; seed <= RUNS; seed++) {
    let steps = plan(dice(seed))
    let broken = await failure(holds(steps))
    if (!broken) continue
    for (let i = 0; i < steps.length;) {
      const fewer = steps.toSpliced(i, 1)
      const still = await failure(holds(fewer))
      if (still) [steps, broken] = [fewer, still]
      else i++
    }
    const story = steps.map((s) => JSON.stringify(s)).join('\n')
    throw new Error(`These steps break it (seed ${seed}):\n${story}\n\n${broken.message}`)
  }
}
