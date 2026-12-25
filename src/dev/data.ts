import {
  type DuoView,
  type Found,
  type Me,
  type OfferCard,
  type ServerMsg,
  UNNAMED,
} from '../../shared/protocol.ts'

const STATES = { demo: 'Demo data', worst: 'Worst case', empty: 'Empty', one: 'One' } as const
type State = keyof typeof STATES

const HOUR = 3_600_000
const LONG = 'aleksandra.wisniewska_kowalczyk9'
const PROFILE = 'https://discord.com/users/000000000000000000'
const duo = (id: string, handle: string, over: Partial<DuoView> = {}): DuoView => ({
  id,
  handle,
  hidden: false,
  mine: null,
  profile: over.hidden ? null : PROFILE,
  game: 'valorant',
  server: 'br',
  session: 1,
  status: 'playing',
  via: null,
  next: null,
  ...over,
})
const lol = { game: 'lol', server: 'eune' } as const

const LONGEST = [
  'fala bastante e dá todas as calls sem estresse',
  'joga de suporte',
  'topa revisar as partidas depois',
  'madrugada',
]
const card = (over: Partial<OfferCard> = {}): OfferCard => ({
  hidden: false,
  rank: 13,
  role: 'controller',
  mic: true,
  langs: ['pt'],
  yes: ['calm', 'plays smokes'],
  no: [],
  open: ['reviews games after'],
  back: 1,
  record: null,
  said: [],
  since: { year: 2019 },
  flags: [],
  ...over,
})
const BAD = card({
  hidden: true,
  rank: 28,
  role: 'support',
  langs: ['vi', 'en'],
  yes: LONGEST.slice(0, 3),
  open: LONGEST.slice(3),
  back: 4,
  record: { again: 1283, total: 1284 },
  said: ['calm', 'talks', 'angry'],
  since: { days: 12 },
  flags: ['harassment'],
})
const slots = [50, 74, 98].map((h) => Math.floor(Date.now() / HOUR) * HOUR + h * HOUR)
const until = Date.now() + 14 * 24 * HOUR
const FOUND: Record<State, Found> = {
  demo: {
    search: {
      setup: '',
      text: 'calm, plays smokes, reviews games after',
      week: [{ days: [1, 2, 3, 4, 5], from: 18, to: 23 }],
      langs: ['pt'],
      filters: { ranks: [12, 17] },
      until,
      asks: ['calm', 'plays smokes', 'reviews games after'],
      skip: [],
    },
    people: [
      { id: 'p1', play: 'ranked', slots, other: card() },
      { id: 'p2', play: 'any', slots, other: card({ rank: 12, role: 'initiator', yes: ['calm'], back: 0 }) },
      { id: 'p3', play: 'ranked', slots, other: card({ rank: 15, role: 'fill', yes: [], back: 0 }) },
    ],
    hidden: [],
    drop: [],
  },
  worst: {
    search: {
      setup: '',
      text: LONGEST.join(', '),
      week: [
        { days: [1, 3, 5], from: 6, to: 12 },
        { days: [2, 4], from: 18, to: 25 },
        { days: [0, 6], from: 13, to: 30 },
      ],
      langs: ['vi', 'pt', 'id'],
      filters: { ranks: [3, 28], roles: ['top', 'jungle', 'mid', 'bot', 'support'], mic: false },
      until,
      asks: LONGEST,
      skip: ['só mulher', 'acima de 30'],
    },
    people: [1, 2, 3].map((n) => ({ id: `p${n}`, play: 'any', slots, other: BAD })),
    hidden: [4, 5].map((n) => ({
      id: `p${n}`,
      rank: 28,
      role: 'support',
      yes: LONGEST.slice(0, 3),
      at: slots[0],
    })),
    drop: [],
  },
  empty: { search: null, people: [], hidden: [], drop: [] },
  one: {
    search: {
      setup: '',
      text: '',
      week: [{ days: [0, 6], from: 9, to: 11 }],
      langs: ['en'],
      filters: { ranks: [20, 21], mic: true },
      until,
      asks: [],
      skip: [],
    },
    people: [],
    hidden: [],
    drop: ['ranks', 'when'],
  },
}

const ME: Record<State, NonNullable<Me>> = {
  demo: {
    handle: 'kai',
    held: '',
    adult: true,
    flags: [],
    review: null,
    searches: [
      { game: 'valorant', until },
      { game: 'lol', until },
    ],
    asks: [
      { id: 'k1', game: 'valorant', server: 'br', at: slots[0], turn: true, play: 'ranked', other: card() },
    ],
    duos: [duo('d1', 'nina', { status: 'kept', session: 2 }), duo('d2', 'leo')],
  },
  worst: {
    handle: LONG,
    held: '',
    adult: true,
    flags: [],
    review: null,
    searches: [{ game: 'lol', until }],
    asks: [true, false].map((turn, i) => ({
      id: `k${i}`,
      game: 'lol',
      server: 'eune',
      at: slots[i],
      turn,
      play: 'any',
      other: BAD,
    })),
    duos: [
      duo('w1', 'bartholomew_fitzgerald.northwind', { ...lol, status: 'asked', via: LONG }),
      duo('w2', 'jo', {
        status: 'kept',
        session: 1284,
        next: { at: Date.now() + 200 * HOUR, mine: false, ok: false },
      }),
      duo('w3', '_____________', {
        ...lol,
        status: 'kept',
        session: 99,
        next: { at: Date.now() + 26 * HOUR, mine: true, ok: false },
      }),
      duo('w4', 'konstantin.oberhauser.wettstein_', {
        game: 'overwatch',
        server: 'americas',
        status: 'kept',
        next: { at: Date.now() + 340 * HOUR, mine: true, ok: true },
      }),
      duo('w5', '4417', { game: 'tft', server: 'sea', status: 'waiting' }),
      duo('w6', UNNAMED, { hidden: true }),
      duo('w7', 'leo', { mine: '' }),
      duo('w8', 'Wisniewska Kowal#KR1TX', {
        ...lol,
        status: 'kept',
        hidden: true,
        mine: 'Konstantin Ober#EUNE1',
        next: { at: Date.now(), mine: true, ok: true },
      }),
      duo('w9', UNNAMED, {
        status: 'kept',
        hidden: true,
        next: { at: Date.now() + 50 * HOUR, mine: true, ok: true },
      }),
      ...Array.from({ length: 15 }, (_, i) => duo(`x${i}`, `player_${i}`, { ...lol, status: 'kept' })),
    ],
  },
  empty: { handle: 'jo', held: '', adult: true, flags: [], review: null, asks: [], searches: [], duos: [] },
  one: {
    handle: 'jo',
    held: '',
    adult: true,
    flags: [],
    review: null,
    asks: [],
    searches: [{ game: 'tft', until }],
    duos: [duo('o1', 'al')],
  },
}
const PREFS: Partial<Record<State, unknown>> = {
  worst: {
    game: 'lol',
    langs: ['vi', 'pt', 'id'],
    mic: false,
    by: { lol: { server: 'eune', mode: 'any', rank: null, role: 'support' } },
  },
}
const LIVE: Record<State, number> = { demo: 12, worst: 1284, empty: 0, one: 1 }
const QUEUE: Record<State, [ms: number, msg: ServerMsg][]> = {
  demo: [[0, { t: 'count', n: 2 }]],
  worst: [
    [0, { t: 'count', n: 1 }],
    [2500, { t: 'count', n: 1284 }],
    [5000, { t: 'back' }],
    [
      10_000,
      {
        t: 'offer',
        id: 'o',
        until: Date.now() + 90_000,
        play: 'any',
        other: { ...BAD, no: ['madrugada'], open: [] },
      },
    ],
  ],
  empty: [[0, { t: 'count', n: 1 }]],
  one: [[0, { t: 'count', n: 2 }]],
}

export function install() {
  const wanted = new URLSearchParams(location.search).get('data') ?? ''
  const state = (wanted in STATES ? wanted : 'demo') as State

  globalThis.firstMe = undefined
  const real = window.fetch.bind(window)
  window.fetch = async (input, init) => {
    const path = new URL(input instanceof Request ? input.url : String(input), location.href).pathname
    const sent = init?.body ? JSON.parse(String(init.body)) : {}
    const found = FOUND[state === 'empty' && init?.method === 'PUT' ? 'demo' : state]
    const answer =
      path === '/api/me'
        ? ME[state]
        : path === '/api/live'
          ? { n: LIVE[state] }
          : path.startsWith('/api/search') || path === '/api/asks'
            ? { ...found, people: found.people.filter((p) => !sent.skip || p.id !== sent.to) }
            : undefined
    return answer ? Response.json(answer) : real(input, init)
  }

  let prefs = JSON.stringify(
    PREFS[state] ?? { game: new URLSearchParams(location.search).get('game') ?? 'valorant' },
  )
  const { getItem, setItem } = Storage.prototype
  Storage.prototype.getItem = function (k) {
    return k === 'prefs.2' ? prefs : getItem.call(this, k)
  }
  Storage.prototype.setItem = function (k, v) {
    if (k === 'prefs.2') prefs = v
    else setItem.call(this, k, v)
  }

  const RealSocket = window.WebSocket
  window.WebSocket = new Proxy(RealSocket, {
    construct(target, [url, protocols]: [string, string?]) {
      if (!String(url).includes('/api/queue')) return new target(url, protocols)
      const fake = {
        readyState: 1,
        send() {},
        close() {
          timers.forEach(clearTimeout)
        },
        onopen: () => {},
        onmessage: (_: { data: string }) => {},
      }
      const timers = QUEUE[state].map(([ms, msg]) =>
        setTimeout(() => fake.onmessage({ data: JSON.stringify(msg) }), ms),
      )
      return fake
    },
  })

  const bar = document.createElement('nav')
  bar.style.cssText =
    'position:fixed;left:50%;bottom:10px;transform:translateX(-50%);z-index:99;display:flex;gap:2px;padding:3px;border-radius:9px;background:#ddd;font:13px system-ui;white-space:nowrap'
  for (const [k, label] of Object.entries(STATES)) {
    const a = document.createElement('button')
    a.textContent = label
    a.style.cssText = `padding:4px 10px;border-radius:7px;cursor:pointer;color:#222;background:${k === state ? '#fff' : 'transparent'}`
    a.onclick = () => {
      const q = new URLSearchParams(location.search)
      q.set('data', k)
      location.search = String(q)
    }
    bar.appendChild(a)
  }
  document.body.appendChild(bar)
}
