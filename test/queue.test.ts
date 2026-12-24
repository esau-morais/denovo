import { afterAll, beforeAll, expect, it, vi } from 'bun:test'
import { env } from 'cloudflare:workers'
import type { Lang, Mode } from '../shared/games.ts'
import type { ClientMsg, ServerMsg } from '../shared/protocol.ts'
import { type Join, QueueRoom } from '../worker/queue.ts'
import { counted } from './cloudflare.ts'
import { checkCounts } from './counts.ts'
import { always, type Dice } from './random.ts'

const START = Date.UTC(2026, 11, 23, 12)
const WHO = ['ana', 'bia', 'caio', 'duda'] as const
type Who = (typeof WHO)[number]
type Step =
  | { who: Who; do: 'join'; hide: boolean }
  | { who: Who; do: 'accept' | 'decline' | 'leave' }
  | { do: 'wait'; seconds: number }
  | { do: 'database answers' | 'room restarts' }

const idOf = (who: Who) => `player-${who}`
const gameNameOf = (who: Who) => `${who}Ingame#BR1`
const LANGS_OF = { ana: ['fr', 'pt'], bia: ['pt'], caio: ['pt', 'en'], duda: ['pt'] } satisfies Record<
  Who,
  Lang[]
>
const sentenceOf = (who: Who) => `secretof${who}`

function plan({ pick, chance }: Dice): Step[] {
  const steps: Step[] = WHO.map((who) => ({ who, do: 'join', hide: chance(0.5) }))
  const more = (): Step => {
    const who = pick(WHO)
    const what = pick(['join', 'accept', 'accept', 'accept', 'decline', 'leave', 'wait', 'database', 'room'])
    if (what === 'join') return { who, do: 'join', hide: chance(0.5) }
    if (what === 'accept' || what === 'decline' || what === 'leave') return { who, do: what }
    if (what === 'wait') return { do: 'wait', seconds: pick([1, 5, 26]) }
    return { do: what === 'room' ? 'room restarts' : 'database answers' }
  }
  return [...steps, ...Array.from({ length: 16 }, more)]
}

class Socket {
  readyState: number = WebSocket.OPEN
  heard: ServerMsg[] = []
  private kept: unknown = null
  serializeAttachment(x: unknown) {
    this.kept = structuredClone(x)
  }
  deserializeAttachment() {
    return structuredClone(this.kept)
  }
  send(text: string) {
    if (this.readyState !== WebSocket.OPEN) throw new Error('closed')
    this.heard.push(JSON.parse(text))
  }
  close() {
    this.readyState = WebSocket.CLOSED
  }
}

const settle = async () => {
  for (let i = 0; i < 40; i++) await Promise.resolve()
}

const waiting: (() => void)[] = []
const { prepare } = env.DB
const slowly = (sql: string) => {
  const statement = prepare.call(env.DB, sql)
  const { bind } = statement
  statement.bind = (...values) => {
    const bound = bind(...values)
    const { run } = bound
    bound.run = async () => {
      await new Promise<void>((go) => waiting.push(go))
      return run()
    }
    return bound as never
  }
  return statement
}

let made = 0
beforeAll(() => {
  vi.useFakeTimers({ now: START })
  Object.assign(globalThis, {
    WebSocketPair: class {
      0 = {}
      1 = new Socket()
    },
  })
  Object.assign(env, { DEV_LOGIN: '1' })
  env.DB.prepare = slowly
  vi.spyOn(crypto, 'getRandomValues').mockImplementation(((bytes: Uint8Array) => {
    made++
    return bytes.map((_, i) => Math.floor(made / 30 ** i) % 30)
  }) as typeof crypto.getRandomValues)
})
afterAll(() => {
  Object.assign(env, { DEV_LOGIN: undefined })
  env.DB.prepare = prepare
  vi.useRealTimers()
  vi.restoreAllMocks()
})

type Seat = { who: Who; socket: Socket }
type Offer = Extract<ServerMsg, { t: 'offer' }>

function offerIn({ socket }: Seat) {
  if (socket.readyState !== WebSocket.OPEN) return
  const last = socket.heard.findLast((m) => m.t !== 'count')
  return last?.t === 'offer' ? last : undefined
}

function openRoom(mode: Mode = 'casual') {
  const sockets: Socket[] = []
  let alarm: number | null = null
  let wakes = 0
  const ctx = {
    getWebSockets: () => sockets,
    acceptWebSocket: (s: Socket) => sockets.push(s),
    waitUntil: (work: Promise<unknown>) => void work,
    storage: {
      setAlarm: async (at: number) => {
        wakes++
        alarm = at
      },
    },
  }
  const start = () => Object.assign(new QueueRoom(ctx as never, env as never), { ctx, env })
  let room = start()
  const seats: Seat[] = []
  const accepted = new Map<string, Set<Who>>()
  const seatOf = (who: Who) => seats.findLast((s) => s.who === who && s.socket.readyState === WebSocket.OPEN)

  async function join(who: Who, hide: boolean) {
    const wish: Join = {
      id: idOf(who),
      game: 'lol',
      server: 'br',
      mode,
      rank: null,
      role: 'fill',
      langs: LANGS_OF[who],
      mic: true,
      joinedAt: 0,
      avoid: [],
      said: [],
      likes: [],
      text: sentenceOf(who),
      filters: {},
      platform: null,
      hide,
      facts: { record: null, said: [], since: null, flags: [] },
    }
    const request = new Request('https://room', {
      headers: { 'x-join': encodeURIComponent(JSON.stringify(wish)) },
    })
    await room.fetch(request)
    seats.push({ who, socket: sockets.at(-1)! })
  }
  async function say(who: Who, what: 'accept' | 'decline') {
    const seat = seatOf(who)
    const offer = seat && offerIn(seat)
    if (!offer) return
    if (what === 'accept') accepted.set(offer.id, (accepted.get(offer.id) ?? new Set()).add(who))
    const msg: ClientMsg = { t: what, id: offer.id, ...(what === 'accept' && { name: gameNameOf(who) }) }
    void room.webSocketMessage(seat.socket as never, JSON.stringify(msg))
  }
  async function leave(who: Who) {
    const seat = seatOf(who)
    if (!seat) return
    seat.socket.close()
    void room.webSocketClose(seat.socket as never)
  }
  async function wait(seconds: number) {
    const until = Date.now() + seconds * 1000
    while (alarm !== null && alarm <= until) {
      vi.setSystemTime(Math.max(alarm, Date.now()))
      alarm = null
      await room.alarm()
      await settle()
    }
    vi.setSystemTime(until)
  }
  async function take(s: Step) {
    if (s.do === 'join') await join(s.who, s.hide)
    else if (s.do === 'accept' || s.do === 'decline') await say(s.who, s.do)
    else if (s.do === 'leave') await leave(s.who)
    else if (s.do === 'wait') await wait(s.seconds)
    else if (s.do === 'room restarts') room = start()
    else for (const go of waiting.splice(0)) go()
    await settle()
  }
  const beingSaved = (id: string) => waiting.length > 0 && accepted.get(id)?.size === 2
  const hear = ({ socket }: Seat, text: string) => room.webSocketMessage(socket as never, text)
  return { take, seats, beingSaved, hear, wakes: () => wakes }
}

function check({ seats, beingSaved }: ReturnType<typeof openRoom>) {
  const open = new Map<Offer, Who>()
  for (const seat of seats) {
    const offer = offerIn(seat)
    if (offer && !beingSaved(offer.id)) open.set(offer, seat.who)
    const text = JSON.stringify(seat.socket.heard)
    const others = WHO.filter((w) => w !== seat.who)
    const leaked = others
      .flatMap((w) => [idOf(w), gameNameOf(w), sentenceOf(w)])
      .find((x) => text.includes(x))
    const foreign = (['fr', 'en'] as const).find(
      (l) => !(LANGS_OF[seat.who] as Lang[]).includes(l) && text.includes(`"${l}"`),
    )
    if (foreign) throw new Error(`${seat.who} hears that someone speaks ${foreign}, which they do not`)
    if (leaked) throw new Error(`${seat.who} hears about ${leaked}: ${text}`)
  }
  for (const [offer, who] of open) {
    const pair = [...open].filter(([o]) => o.id === offer.id).map(([, w]) => w)
    if (new Set(pair).size !== 2) throw new Error(`Only ${pair.join()} has this offer`)
    if ([...open.values()].filter((w) => w === who).length > 1) throw new Error(`${who} has two offers`)
    if (offer.until < Date.now() - 5000) throw new Error(`${who} still has an offer that ran out`)
  }
}

it('shows an offer to two players at a time, without names, and ends it for both', async () => {
  let duos = 0
  await always(plan, async (steps) => {
    waiting.length = 0
    vi.setSystemTime(START)
    const room = openRoom()
    for (const s of [...steps, { do: 'database answers' }, { do: 'wait', seconds: 60 }] as Step[]) {
      await room.take(s)
      check(room)
    }
    duos += room.seats.filter(({ socket }) => socket.heard.some((m) => m.t === 'duo')).length
  })
  checkCounts()
  const of = (what: string) => counted.filter((c) => c.blobs?.[0] === what).length
  expect(of('match')).toBeGreaterThan(0)
  expect(of('join')).toBeGreaterThanOrEqual(of('match') + of('leave'))
  expect(duos).toBeGreaterThan(0)
}, 600_000)

const joinAll = async (room: ReturnType<typeof openRoom>, ...who: Who[]) => {
  for (const w of who) await room.take({ who: w, do: 'join', hide: false })
}

it('sounds the same when the other player skips as when they leave', async () => {
  const heard = async (what: 'decline' | 'leave') => {
    vi.setSystemTime(START)
    const room = openRoom()
    await joinAll(room, 'ana', 'bia')
    const { socket } = room.seats[0]
    const from = socket.heard.length
    await room.take({ who: 'bia', do: what })
    await room.take({ do: 'wait', seconds: 20 })
    return socket.heard.slice(from)
  }
  expect(await heard('decline')).toEqual(await heard('leave'))
})

it('sleeps while nobody in the room can play together, and wakes once per tick however much one player sends', async () => {
  vi.setSystemTime(START)
  const room = openRoom('any')
  await joinAll(room, 'ana', 'bia')
  const wakes = room.wakes()
  for (let i = 0; i < 50; i++) await room.hear(room.seats[0], JSON.stringify({ t: 'rank', rank: i % 3 }))
  expect(room.wakes()).toBe(wakes)
  await room.take({ who: 'ana', do: 'decline' })
  await room.take({ do: 'wait', seconds: 60 })
  const asleep = room.wakes()
  await room.take({ do: 'wait', seconds: 600 })
  expect(room.wakes()).toBe(asleep)
})

it('closes a connection that keeps sending', async () => {
  vi.setSystemTime(START)
  const room = openRoom('any')
  await joinAll(room, 'ana', 'bia')
  const [ana, bia] = room.seats
  const late = JSON.stringify({ t: 'rank', rank: 1 })
  for (let i = 0; i < 201; i++) await room.hear(ana, late)
  expect(ana.socket.readyState).toBe(WebSocket.CLOSED)
  const told = bia.socket.heard.length
  for (let i = 0; i < 50; i++) await room.hear(ana, late)
  expect(bia.socket.heard.length).toBe(told)
})
