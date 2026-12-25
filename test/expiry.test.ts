import { afterAll, afterEach, expect, it, vi } from 'bun:test'
import { env } from 'cloudflare:workers'
import worker from '../worker/index.ts'
import { counted } from './cloudflare.ts'

afterEach(() => vi.useRealTimers())

const HOUR = 3_600_000
Object.assign(env, { DEV_LOGIN: '1', STYLE_LIMIT: { limit: async () => ({ success: true }) } })
afterAll(() => Object.assign(env, { DEV_LOGIN: undefined }))

async function player(name: string) {
  const site = 'https://denovo.test'
  const login = await worker.fetch(new Request(`${site}/auth/login?as=${name}`))
  const cookie = login.headers.getSetCookie()[0].split(';')[0]
  return async (method: string, path: string, body?: object) => {
    const headers = { cookie, origin: site }
    const init = { method, headers, body: body && JSON.stringify(body) }
    const answer = await worker.fetch(new Request(`${site}/api${path}`, init))
    return { status: answer.status, body: (await answer.json()) as any }
  }
}

it('refuses an answer to an invitation that ran out', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.UTC(2026, 11, 23, 12) })
  const [ana, bia] = [await player('ana'), await player('bia')]
  const setup = { game: 'lol', server: 'las', mode: 'casual', rank: null, role: 'fill', langs: ['pt'] }
  const search = {
    ...setup,
    week: [{ days: [0, 1, 2, 3, 4, 5, 6], from: 8, to: 23 }],
    tz: 'America/Sao_Paulo',
  }
  await ana('PUT', '/search', search)
  const [person] = (await bia('PUT', '/search', search)).body.people
  await bia('POST', '/asks', { to: person.id, at: person.slots[0] })
  const [ask] = (await ana('GET', '/me')).body.asks
  const { code } = (await bia('POST', '/invite', { game: 'lol', server: 'las' })).body

  vi.setSystemTime(person.slots[0] + 24 * HOUR)
  expect((await ana('POST', `/asks/${ask.id}`, { act: 'yes' })).status).toBe(404)
  expect((await ana('POST', `/invite/${code}/accept`, {})).status).toBe(404)
  expect((await ana('GET', '/me')).body).toMatchObject({ asks: [], duos: [] })
})

it('finds and shows a search that the old code saved, and saving it again keeps its hours', async () => {
  const [old, eva] = [await player('old'), await player('eva')]
  const setup = { game: 'lol', server: 'tr', mode: 'casual', rank: null, role: 'fill', langs: ['tr'] }
  const evenings = [{ days: [0, 1, 2, 3, 4, 5, 6], from: 18, to: 23 }]
  await old('PUT', '/search', { ...setup, week: evenings, tz: 'UTC' })
  const { DB } = env
  const id =
    (await old('GET', '/search/lol')).body.search &&
    (await DB.prepare("SELECT id FROM searches WHERE server = 'tr'").all()).results[0].id
  await DB.prepare(`UPDATE searches SET week = '[]', hours = '["wd","ed"]' WHERE id = ?`).bind(id).all()

  const days = [{ days: [0, 1, 2, 3, 4, 5, 6], from: 8, to: 18 }]
  const { search } = (await old('GET', '/search/lol')).body
  expect([search.week, search.filters]).toEqual([days, {}])
  const wanted = { ...setup, tz: 'UTC' }
  expect((await eva('PUT', '/search', { ...wanted, week: evenings })).body.people).toEqual([])
  expect((await eva('PUT', '/search', { ...wanted, week: days })).body.people.length).toBe(1)
  expect((await old('PUT', '/search', { ...wanted, week: search.week })).body.search.week).toEqual(days)
})

it('looks past the best matches when they do not answer', async () => {
  const me = await player('patient')
  const setup = { game: 'lol', server: 'oce', mode: 'ranked', role: 'fill', langs: ['en'], tz: 'UTC' }
  const { DB } = env
  const [now, there] = [Date.now(), "SELECT id, user_id FROM searches WHERE server = 'oce'"]
  for (let i = 0; i < 24; i++) await (await player(`silent${i}`))('PUT', '/search', { ...setup, rank: 12 })
  const silent = (await DB.prepare(there).all<{ id: string; user_id: string }>()).results
  await DB.prepare("UPDATE searches SET seen_at = ? WHERE server = 'oce'")
    .bind(now - 3 * 24 * HOUR)
    .run()
  for (const { user_id } of silent)
    for (const n of [1, 2])
      await DB.prepare(
        "INSERT INTO asks (id, a, b, game, server, play, at, turn, until, created_at) VALUES (?, ?, ?, 'lol', 'oce', 'ranked', ?, ?, ?, ?)",
      )
        .bind(`${user_id}-${n}`, `gone${n}`, user_id, now, user_id, now - HOUR, now - 2 * 24 * HOUR)
        .run()
  await (
    await player('answers')
  )('PUT', '/search', { ...setup, rank: 14 })
  const { people } = (await me('PUT', '/search', { ...setup, rank: 12 })).body
  expect(people.map((p: any) => p.other.rank)).toEqual([14])
})

it('counts why a search found nobody', async () => {
  const [ana, bia] = [await player('counted-ana'), await player('counted-bia')]
  const setup = {
    game: 'lol',
    server: 'jp',
    mode: 'casual',
    rank: null,
    role: 'fill',
    langs: ['ja'],
    tz: 'UTC',
  }
  const [mornings, nights] = [6, 20].map((from) => [{ days: [0, 1, 2, 3, 4, 5, 6], from, to: from + 3 }])
  const outcome = async (more: object) => {
    counted.length = 0
    await bia('PUT', '/search', { ...setup, week: mornings, ...more })
    return counted.map((c) => c.blobs!.join(' '))
  }
  expect(await outcome({})).toEqual(['search lol jp nobody'])
  await ana('PUT', '/search', { ...setup, week: mornings })
  expect(await outcome({})).toEqual(['search lol jp found'])
  expect(await outcome({ langs: ['ko'] })).toEqual(['search lol jp choices'])
  expect(await outcome({ week: nights })).toEqual(['search lol jp times'])
  expect(await outcome({ filters: { mic: true } })).toEqual(['search lol jp filters'])
  expect(await outcome({ week: nights, filters: { mic: true } })).toEqual(['search lol jp filters'])
})
