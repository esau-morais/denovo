import { pairUp, type Seeker } from '../shared/match.ts'

const TIER_SHARE = [6, 14, 19, 20, 17, 12, 8, 3.7, 0.3]
const PATIENCE = 10 * 60_000
const HOURS = 200
let seed = 7
const rnd = () => {
  seed = (seed * 48271) % 2147483647
  return seed / 2147483647
}

function rank() {
  let x = rnd() * 100
  const t = TIER_SHARE.findIndex((s) => {
    x -= s
    return x < 0
  })
  return t < 0 || t === 8 ? 24 : t * 3 + Math.floor(rnd() * 3)
}

console.log('arrivals/hour | matched | under 3 min | median wait | rank gap')
for (const perHour of [2, 5, 10, 20, 40, 60, 100, 200]) {
  let waiting: Seeker[] = [],
    n = 0,
    matched = 0,
    fast = 0,
    gap = 0
  const waits: number[] = []
  for (let t = 0; t < HOURS * 3_600_000; t += 5000) {
    if (rnd() < perHour / 720)
      waiting.push({
        id: `${n++}`,
        mode: 'ranked',
        rank: rank(),
        langs: rnd() < 0.85 ? ['pt'] : ['pt', 'en'],
        mic: rnd() < 0.8,
        role: '',
        joinedAt: t,
        avoid: [],
        said: [],
        likes: [],
        filters: {},
        platform: null,
      })
    for (const [a, b] of pairUp({ game: 'valorant', server: 'br' }, waiting, t)) {
      waiting = waiting.filter((s) => s !== a && s !== b)
      gap += Math.abs(a.rank! - b.rank!)
      for (const s of [a, b]) {
        matched++
        waits.push(t - s.joinedAt)
        fast += Number(t - s.joinedAt <= 180_000)
      }
    }
    waiting = waiting.filter((s) => t - s.joinedAt < PATIENCE)
  }
  waits.sort((a, b) => a - b)
  console.log(
    `${perHour} | ${Math.round((100 * matched) / n)}% | ${Math.round((100 * fast) / n)}% | ${Math.round(waits[waits.length >> 1] / 1000)}s | ${((2 * gap) / matched).toFixed(1)}`,
  )
}
