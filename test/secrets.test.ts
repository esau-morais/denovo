import { afterAll, afterEach, beforeAll, expect, it, vi } from 'bun:test'
import { env } from 'cloudflare:workers'
import worker from '../worker/index.ts'
import { counted } from './cloudflare.ts'
import { checkCounts } from './counts.ts'
import { always, type Dice } from './random.ts'

const SITE = 'https://denovo.test'
const MINUTE = 60_000
const HOUR = 60 * MINUTE
const START = Date.UTC(2026, 11, 23, 12)
const DISCORD_EPOCH = Date.UTC(2015, 0, 1)
const WHO = ['ana', 'bia', 'caio'] as const
type Who = (typeof WHO)[number]

const handleOf = (who: Who) => `${who}-discord`
const discordIdOf = (who: Who) => String((BigInt(START - DISCORD_EPOCH) << 22n) + BigInt(WHO.indexOf(who)))
const gameNameOf = (who: Who) => `${who}Ingame#BR1`
const LANGS_OF: Record<Who, string[]> = { ana: ['fr', 'pt'], bia: ['pt'], caio: ['pt', 'en'] }
const sentenceOf = (who: Who) => `calm, secretof${who}`

type Refusal = { who: Who; to: Who; do: 'answer' | 'meet' | 'reply' | 'report' | 'hide'; yes: false }
type Step =
  | Refusal
  | { who: Who; to: Who; do: 'answer' | 'meet' | 'reply'; yes: true }
  | { who: Who; to: Who; do: 'invite'; hide: [boolean, boolean] }
  | { who: Who; to: Who; do: 'bring'; third: Who }
  | { who: Who; do: 'search'; hide: boolean }
  | { who: Who; to: Who; do: 'ask' }
  | { who: Who; to: Who; do: 'move' }
  | { who: Who; to: Who; do: 'show again' }
  | { who: Who; to: Who; do: 'next' | 'start' | 'reveal' | 'name' }
  | { do: 'wait'; hours: number }

const isRefusal = (s: Step): s is Refusal => 'yes' in s && !s.yes

function plan({ pick, chance, upTo }: Dice): Step[] {
  const coin = () => chance(0.5)
  const hide = (): [boolean, boolean] => [coin(), coin()]
  const three = () => {
    const [who, to, third] = WHO.map((w) => [w, upTo(1000)] as const)
      .sort((x, y) => x[1] - y[1])
      .map(([w]) => w)
    return { who, to, third }
  }
  const wait = (): Step[] => (chance(0.3) ? [{ do: 'wait', hours: pick([1, 5, upTo(30)]) }] : [])
  const stories: (() => Step[])[] = [
    () => {
      const { who, to } = three()
      const answers: Step[] = [
        chance(0.2)
          ? { who, to, do: 'report', yes: false }
          : ({ who, to, do: 'answer', yes: chance(0.6) } as Step),
        { who: to, to: who, do: 'answer', yes: chance(0.7) } as Step,
      ]
      return [
        { who, to, do: 'invite', hide: hide() },
        ...wait(),
        answers[0],
        ...wait(),
        answers[1],
        ...wait(),
      ]
    },
    () => {
      const { who, to, third } = three()
      return [
        { who, to, do: 'invite', hide: hide() },
        { who, to, do: 'answer', yes: true },
        { who: to, to: who, do: 'answer', yes: true },
        ...(coin() ? [{ who, to, do: pick(['next', 'start', 'reveal'] as const) }] : []),
        { who, to, do: 'bring', third },
        ...wait(),
        { who: to, to: third, do: 'meet', yes: coin() } as Step,
        ...wait(),
      ]
    },
    () => {
      const { who, to, third } = three()
      return [
        ...WHO.map((w): Step => ({ who: w, do: 'search', hide: coin() })),
        { who, to, do: 'ask' },
        ...wait(),
        ...(coin() ? [{ who: to, to: who, do: 'move' } as const] : []),
        { who: to, to: who, do: 'reply', yes: coin() } as Step,
        ...(coin() ? [{ who, to: third, do: 'ask' } as const] : []),
        ...wait(),
      ]
    },
    () => {
      const { who, to, third } = three()
      return [
        ...WHO.map((w): Step => ({ who: w, do: 'search', hide: coin() })),
        { who, to, do: 'hide', yes: false },
        ...wait(),
        ...(coin() ? [{ who, to, do: 'show again' } as const] : []),
        ...(coin() ? [{ who, to: third, do: 'hide', yes: false } as const] : []),
        { who: to, to: who, do: 'ask' },
        ...wait(),
      ]
    },
    () => {
      const { who, to } = three()
      return [{ who, to, do: pick(['next', 'start', 'reveal', 'name'] as const) }]
    },
  ]
  const told = Array.from({ length: 3 }, () => pick(stories)())
  const mixed: Step[] = []
  while (told.some((s) => s.length)) mixed.push(pick(told.filter((s) => s.length)).shift()!)
  return mixed
}

const rows = async (sql: string, ...values: string[]) =>
  (
    await env.DB.prepare(sql)
      .bind(...values)
      .all()
  ).results as Record<string, any>[]

const TABLES = ['users', 'duos', 'answers', 'invites', 'reports', 'searches', 'reads', 'asks', 'blocked']

let made = 0
const nextBytes = (bytes: Uint8Array) => {
  made++
  return bytes.map((_, i) => Math.floor(made / 30 ** i) % 30)
}

async function world() {
  made = 0
  await Promise.all(TABLES.map((t) => rows(`DELETE FROM ${t}`)))
  vi.setSystemTime(START)
  const cookies = new Map<Who, string>()
  const ids = new Map<Who, string>()
  for (const who of WHO) {
    const login = await worker.fetch(new Request(`${SITE}/auth/login?as=${handleOf(who)}`))
    cookies.set(who, login.headers.getSetCookie()[0].split(';')[0])
    const asDiscord = `UPDATE users SET provider = 'discord', provider_id = ? WHERE handle = ? RETURNING id`
    ids.set(who, (await rows(asDiscord, discordIdOf(who), handleOf(who)))[0].id)
  }
  const call = async (who: Who, method: string, path: string, body?: object) => {
    const init = {
      method,
      headers: { cookie: cookies.get(who)!, origin: SITE },
      body: body && JSON.stringify(body),
    }
    const answer = await worker.fetch(new Request(`${SITE}/api${path}`, init))
    return { status: answer.status, body: (await answer.json()) as any }
  }
  const newest = async (table: 'duos' | 'asks', x: Who, y: Who) => {
    const [a, b] = [ids.get(x)!, ids.get(y)!]
    const sql = `SELECT * FROM ${table} WHERE (a = ?1 AND b = ?2) OR (a = ?2 AND b = ?1) ORDER BY rowid DESC`
    return (await rows(sql, a, b))[0]
  }

  const hidden = new Map<string, boolean>()
  const mayRead = new Set<string>()
  const show = (person: Who, to: Who) =>
    mayRead.add(`${to} ${hidden.get(`${person} ${to}`) ? gameNameOf(person) : handleOf(person)}`)
  const meet = (x: Who, y: Who, hide: [boolean, boolean]) => {
    hidden.set(`${x} ${y}`, hide[0])
    hidden.set(`${y} ${x}`, hide[1])
    show(x, y)
    show(y, x)
  }
  const hides = new Map<Who, boolean>()
  const typed = (who: Who, hide: boolean) => (hide ? { name: gameNameOf(who) } : {})
  /** Bia types her in-game name after the match, or never. */
  const typedLate = (who: Who, hide: boolean) => (hide && who === 'bia' ? { name: '' } : typed(who, hide))

  async function take(s: Step): Promise<{ status: number; body: any } | undefined> {
    if (s.do === 'wait') {
      vi.setSystemTime(Date.now() + s.hours * HOUR)
      return
    }
    if (s.do === 'search') {
      hides.set(s.who, s.hide)
      return call(s.who, 'PUT', '/search', {
        game: 'lol',
        server: 'br',
        mode: 'casual',
        rank: null,
        role: 'fill',
        langs: LANGS_OF[s.who],
        hide: s.hide,
        text: sentenceOf(s.who),
        tz: 'America/Sao_Paulo',
      })
    }
    const { who, to } = s
    const at = Math.ceil(Date.now() / HOUR) * HOUR + 26 * HOUR
    if (s.do === 'invite') {
      const made = await call(who, 'POST', '/invite', { game: 'lol', server: 'br', ...typed(who, s.hide[0]) })
      hidden.set(`${who} ${to}`, s.hide[0])
      show(who, to)
      await call(to, 'GET', `/invite/${made.body.code}`)
      const got = await call(to, 'POST', `/invite/${made.body.code}/accept`, typedLate(to, s.hide[1]))
      if (got.status === 200) meet(who, to, s.hide)
      return got
    }
    if (s.do === 'ask') {
      const [them] = await rows('SELECT id FROM searches WHERE user_id = ?', ids.get(to)!)
      return call(who, 'POST', '/asks', { to: them?.id ?? '', at, ...typedLate(who, true) })
    }
    if (s.do === 'hide' || s.do === 'show again') {
      const [them] = await rows('SELECT id FROM searches WHERE user_id = ?', ids.get(to)!)
      if (s.do === 'hide') return call(who, 'POST', '/asks', { to: them?.id ?? '', skip: true })
      return call(who, 'DELETE', `/search/lol/hidden/${them?.id ?? 'nobody'}`)
    }
    if (s.do === 'move' || s.do === 'reply') {
      const ask = await newest('asks', who, to)
      const act = s.do === 'move' ? { act: 'time', at: at + HOUR } : { act: s.yes ? 'yes' : 'no' }
      const name = typedLate(who, hides.get(who) ?? false)
      const got = await call(who, 'POST', `/asks/${ask?.id}`, { ...act, ...name })
      if (s.do === 'reply' && s.yes && got.status === 200) {
        const duo = await newest('duos', who, to)
        const whoIsA = duo.a === ids.get(who)
        const [mine, theirs] = whoIsA ? [duo.a_name, duo.b_name] : [duo.b_name, duo.a_name]
        meet(who, to, [mine !== null, theirs !== null])
      }
      return got
    }
    const duo = await newest('duos', who, to)
    if (s.do === 'bring') {
      const made = await call(who, 'POST', '/invite', { duo: duo?.id ?? '' })
      if (made.status !== 200) return made
      const known = hidden.get(`${s.third} ${who}`) !== undefined
      hidden.set(`${who} ${s.third}`, hidden.get(`${who} ${to}`)!)
      show(who, s.third)
      const got = await call(s.third, 'POST', `/invite/${made.body.code}/accept`, {})
      if (got.status !== 200) return got
      if (!known) hidden.set(`${s.third} ${who}`, false)
      mayRead.add(`${who} ${handleOf(s.third)}`)
      mayRead.add(`${to} ${handleOf(s.third)}`)
      mayRead.add(`${to} ${hidden.get(`${who} ${to}`) ? gameNameOf(who) : handleOf(who)}`)
      return got
    }
    if (s.do === 'answer') return call(who, 'POST', `/duos/${duo?.id}/answer`, { again: s.yes })
    if (s.do === 'meet') {
      const got = await call(who, 'POST', `/duos/${duo?.id}/meet`, { ok: s.yes })
      if (s.yes && got.status === 200) {
        mayRead.add(`${to} ${duo.a_name !== null ? gameNameOf(who) : handleOf(who)}`)
        hidden.set(`${who} ${to}`, duo.a_name !== null)
      }
      return got
    }
    if (s.do === 'next') return call(who, 'POST', `/duos/${duo?.id}/next`, { at })
    if (s.do === 'report') return call(who, 'POST', `/duos/${duo?.id}/report`, { reason: 'other' })
    const named = s.do === 'name' ? { name: gameNameOf(who) } : {}
    const got = await call(who, 'POST', `/duos/${duo?.id}/${s.do}`, named)
    if (s.do === 'reveal' && got.status === 200) {
      hidden.set(`${who} ${to}`, false)
      show(who, to)
    }
    return got
  }
  const subject = async (s: Step) => {
    if (s.do === 'hide') return `${s.who} hides ${s.to}`
    if (!('yes' in s)) return s.do === 'move' ? `${s.who} ${(await newest('asks', s.who, s.to))?.id}` : null
    const row = await newest(s.do === 'reply' ? 'asks' : 'duos', s.who, s.to)
    return `${s.who} ${row?.id} ${row?.session ?? ''}`.trim()
  }
  const sees = async (who: Who) => ({
    me: (await call(who, 'GET', '/me')).body,
    search: (await call(who, 'GET', '/search/lol')).body,
  })
  return { take, subject, sees, mayRead }
}

async function play(steps: Step[], no?: Refusal, silent = false) {
  const { take, subject, sees } = await world()
  const landed: Refusal[] = []
  const answered = new Set<string>()
  const seen: string[] = []
  counted.length = 0
  let ignored: string | null = null
  const ids: string[] = []
  const numbered = (id: string) => `id ${ids.includes(id) ? ids.indexOf(id) : ids.push(id) - 1}`
  for (const [i, s] of steps.entries()) {
    vi.setSystemTime(Date.now() + 1000)
    if (silent && s === no) ignored = await subject(s)
    const about = await subject(s)
    const got = ignored && about === ignored ? undefined : await take(s)
    if (isRefusal(s) && got?.status === 200 && !(s.do === 'report' && answered.has(about!))) landed.push(s)
    if ('yes' in s && about) answered.add(about)
    if (!no || i < steps.indexOf(no)) continue
    const own = 'who' in s && s.who === no.to ? got : null
    seen.push(JSON.stringify([await sees(no.to), own], null, 1).replace(/\b[2-9a-z]{12}\b/g, numbered))
  }
  checkCounts()
  return { landed, seen, counts: JSON.stringify(counted) }
}

beforeAll(() => {
  Object.assign(env, { DEV_LOGIN: '1', STYLE_LIMIT: { limit: async () => ({ success: true }) } })
  vi.useFakeTimers({ now: START })
  vi.spyOn(crypto, 'getRandomValues').mockImplementation(nextBytes as typeof crypto.getRandomValues)
})
afterEach(() => vi.setSystemTime(START))
afterAll(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  Object.assign(env, { DEV_LOGIN: undefined })
})

it('shows the same after a no as after no answer', async () => {
  const refused = new Set<string>()
  await always(plan, async (steps) => {
    const { landed } = await play(steps)
    for (const no of landed) {
      refused.add(no.do)
      const story =
        no.do === 'hide' ? steps.filter((s) => s.do !== 'ask' || s.who !== no.who || s.to !== no.to) : steps
      const [told, silent] = [await play(story, no), await play(story, no, true)]
      if (told.counts !== silent.counts)
        throw new Error(`The counts show that ${no.who} said no:\n${told.counts}\n${silent.counts}`)
      const at = told.seen.findIndex((x, i) => x !== silent.seen[i])
      if (at < 0) continue
      const [a, b] = [told, silent].map((w) => w.seen[at].split('\n'))
      const line = a.findIndex((x, i) => x !== b[i])
      const near = (x: string[]) => x.slice(Math.max(0, line - 3), line + 4).join('\n')
      throw new Error(
        `${no.to} can tell that ${no.who} said no, after ${JSON.stringify(story[story.indexOf(no) + at])}.\n` +
          `With the no:\n${near(a)}\nWithout an answer:\n${near(b)}`,
      )
    }
  })
  expect([...refused].sort()).toEqual(['answer', 'hide', 'meet', 'reply', 'report'])
}, 600_000)

it(
  'shows a name only after both agreed, and never shows what a player wrote',
  () =>
    always(plan, async (steps) => {
      const { take, sees, mayRead } = await world()
      for (const s of steps) {
        vi.setSystemTime(Date.now() + 1000)
        const got = await take(s)
        for (const viewer of WHO) {
          const text = JSON.stringify([await sees(viewer), 'who' in s && s.who === viewer ? got : null])
          const foreign = ['fr', 'en'].find((l) => !LANGS_OF[viewer].includes(l) && text.includes(`"${l}"`))
          if (foreign) throw new Error(`${viewer} sees that someone speaks ${foreign}, which they do not`)
          for (const other of WHO.filter((w) => w !== viewer))
            for (const secret of [handleOf(other), discordIdOf(other), gameNameOf(other), `secretof${other}`])
              if (
                text.includes(secret) &&
                !mayRead.has(`${viewer} ${secret === discordIdOf(other) ? handleOf(other) : secret}`)
              )
                throw new Error(`${viewer} sees ${secret} after ${JSON.stringify(s)}`)
        }
      }
    }),
  60_000,
)
