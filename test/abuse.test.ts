/// <reference types="node" />
import { afterAll, beforeEach, expect, it } from 'bun:test'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { env } from 'cloudflare:workers'
import worker from '../worker/index.ts'
import { cleanup, heldPlayers } from '../worker/people.ts'

const SITE = 'https://denovo.test'

function allowance(most: number) {
  const used = new Map<string, number>()
  return {
    used,
    limit: async ({ key, delta = 1 }: RateLimitOptions) => {
      const n = used.get(key) ?? 0
      if (n < most) used.set(key, n + delta)
      return { success: n < most }
    },
  }
}
let address = allowance(300)
let each = allowance(120)
const before = { ...env }
beforeEach(() => {
  address = allowance(300)
  each = allowance(120)
  Object.assign(env, { DEV_LOGIN: '1', AI_MODEL: '', ADDRESS_LIMIT: address, PLAYER_LIMIT: each })
})
afterAll(() => {
  Object.assign(env, { ...before, DEV_LOGIN: undefined })
})

type Sent = { method?: string; cookie?: string; ip?: string; body?: object }
const send = (path: string, { method = 'GET', cookie = '', ip = '203.0.113.7', body }: Sent = {}) =>
  worker.fetch(
    new Request(SITE + path, {
      method,
      headers: { cookie, origin: SITE, 'cf-connecting-ip': ip },
      body: body && JSON.stringify(body),
    }),
  )
async function player(name: string, ip = '198.51.100.1') {
  const login = await send(`/auth/login?as=${name}`, { ip })
  const cookie = login.headers.getSetCookie()[0].split(';')[0]
  const call = async (method: string, path: string, body?: object) => {
    const answer = await send(`/api${path}`, { method, cookie, ip, body })
    return { status: answer.status, body: (await answer.json()) as any }
  }
  return { cookie, call }
}
async function duoOf(a: Awaited<ReturnType<typeof player>>, b: typeof a) {
  const { code } = (await a.call('POST', '/invite', { game: 'lol', server: 'br' })).body
  return (await b.call('POST', `/invite/${code}/accept`, {})).body.id as string
}
const statuses = async (n: number, one: () => Promise<{ status: number }>) => {
  const got: number[] = []
  for (let i = 0; i < n; i++) got.push((await one()).status)
  return got
}

it('slows one address on the routes that work signed out, and leaves other addresses alone', async () => {
  const got = await statuses(301, () => send('/api/invite/nothing2'))
  expect([got[299], got[300]]).toEqual([404, 429])
  expect((await send('/api/invite/nothing2', { ip: '203.0.113.8' })).status).toBe(404)
})

it('counts one home connection once, however many IPv6 addresses it uses', async () => {
  await send('/api/config', { ip: '2804:14c:1:2:aaaa::1' })
  await send('/api/config', { ip: '2804:14c:1:2:bbbb::9' })
  await send('/api/config', { ip: '2804:14c:1:3:aaaa::1' })
  expect([...address.used.values()]).toEqual([2, 1])
})

it('counts a signed-in player by account, so a shared address locks nobody out', async () => {
  const [ana, bia] = [await player('shared-ana'), await player('shared-bia')]
  address.used.set('198.51.100.1', 300)
  const got = await statuses(121, () => ana.call('GET', '/me'))
  expect([got[119], got[120]]).toEqual([200, 429])
  expect((await bia.call('GET', '/me')).status).toBe(200)
})

it('stops a flood of sign-ins before it reaches Discord, and says so on the page', async () => {
  const got = await statuses(31, () => send('/auth/callback?code=x&state=y'))
  expect(got).toEqual(Array.from({ length: 31 }, () => 302))
  const last = await send('/auth/callback?code=x&state=y')
  expect(last.headers.get('location')).toBe('/?login=slow')
})

it('asks a room for its number once, whatever else the address says', async () => {
  let asked = 0
  const kept = new Map<string, Response>()
  const cache = {
    match: async (url: string) => kept.get(url)?.clone(),
    put: async (url: string, r: Response) => void kept.set(url, r),
  }
  const { caches: real } = globalThis
  Object.assign(globalThis, { caches: { open: async () => cache } })
  Object.assign(env, { QUEUE: { getByName: () => ({ count: async () => ++asked }) } })
  for (const more of ['', '&x=1', '&x=2']) await send(`/api/live?game=lol&server=br${more}`)
  await send('/api/live?server=br&game=lol')
  Object.assign(globalThis, { caches: real })
  expect(asked).toBe(1)
})

it('leaves room for a player who changes filters and hides people quickly', async () => {
  const [ana, bia] = [await player('quick-ana'), await player('quick-bia')]
  Object.assign(env, { STYLE_LIMIT: { limit: async () => ({ success: true }) } })
  const setup = { game: 'tft', server: 'br', mode: 'casual', rank: null, role: '', langs: ['pt'], tz: 'UTC' }
  await bia.call('PUT', '/search', setup)
  const got = await statuses(8, () => ana.call('PUT', '/search', setup))
  const [{ id }] = (await ana.call('GET', '/search/tft')).body.people
  got.push(...(await statuses(15, () => ana.call('POST', '/asks', { to: id, skip: true }))))
  got.push(...(await statuses(15, () => ana.call('DELETE', `/search/tft/hidden/${id}`))))
  expect(new Set(got)).toEqual(new Set([200]))
})

it('takes ten reports a day from one player', async () => {
  const [ana, bia] = [await player('many-ana'), await player('many-bia')]
  const id = await duoOf(ana, bia)
  const got = await statuses(11, () => ana.call('POST', `/duos/${id}/report`, { reason: 'other' }))
  expect(got).toEqual([...Array.from({ length: 10 }, () => 200), 429])
})

it('does not pause a player again for the same person after a report was cleared', async () => {
  const [ana, bia, caio] = [await player('hold-ana'), await player('hold-bia'), await player('hold-caio')]
  const minor = async (who: typeof ana, id: string) =>
    who.call('POST', `/duos/${id}/report`, { reason: 'minor' })
  const held = async () => (await ana.call('GET', '/me')).body.held
  const id = await duoOf(ana, bia)
  await minor(bia, id)
  expect(await held()).toBe('held')
  await env.DB.prepare('UPDATE reports SET cleared = 1 WHERE duo_id = ?').bind(id).run()
  await minor(bia, id)
  expect(await held()).toBe('')
  await minor(caio, await duoOf(ana, caio))
  expect(await held()).toBe('held')
})

const sentDaysAgo = (reported: string, days: number) =>
  env.DB.prepare(`UPDATE reports SET created_at = ? WHERE target = (SELECT id FROM users WHERE handle = ?)`)
    .bind(Date.now() - days * 86_400_000, reported)
    .run()

async function owner(name: string) {
  const who = await player(name)
  await env.DB.prepare(`UPDATE users SET provider = 'discord' WHERE handle = ?`).bind(name).run()
  Object.assign(env, { OWNER_DISCORD_ID: name })
  return who
}

const DISMISSED_FIRST = ['report', 'dismiss', 'report', 'leave']
const SENT_TWICE_FIRST = ['report', 'report', 'dismiss', 'leave']
const LEFT_FIRST = ['report', 'report', 'leave', 'dismiss']
const OLD = ['report', 'dismiss', 'report', 'a year']
it.each([[DISMISSED_FIRST], [SENT_TWICE_FIRST], [LEFT_FIRST], [OLD]])(
  'does not pause a player for a repeat of a dismissed report, and still lists it: %p',
  async (steps) => {
    const run = steps.join('-')
    const boss = await owner(`boss-${run}`)
    const [ana, bia] = [await player(`again-ana-${run}`), await player(`again-bia-${run}`)]
    const id = await duoOf(ana, bia)
    const listed = async () =>
      (await boss.call('GET', '/admin')).body.reports.filter((r: any) => r.handle === `again-ana-${run}`)
    const held = async () => (await ana.call('GET', '/me')).body.held
    let dismissed = false
    for (const step of steps) {
      if (step === 'report') await bia.call('POST', `/duos/${id}/report`, { reason: 'minor' })
      if (step === 'leave') await bia.call('DELETE', '/me')
      if (step === 'a year') {
        await sentDaysAgo(`again-ana-${run}`, 400)
        await cleanup()
      }
      if (step === 'dismiss') {
        await boss.call('POST', `/admin/report/${(await listed())[0].id}`, { act: 'clear' })
        dismissed = true
      }
      expect([step, await held()]).toEqual([step, dismissed ? '' : 'held'])
    }
    expect(await listed()).toHaveLength(1)
  },
)

it('pauses a player for a first under-18 report after another report was dismissed', async () => {
  const boss = await owner('boss-first')
  const [ana, bia] = [await player('first-ana'), await player('first-bia')]
  const id = await duoOf(ana, bia)
  const held = async () => (await ana.call('GET', '/me')).body.held
  await bia.call('POST', `/duos/${id}/report`, { reason: 'minor' })
  await bia.call('POST', `/duos/${id}/report`, { reason: 'noshow' })
  const { reports } = (await boss.call('GET', '/admin')).body
  const other = reports.find((r: any) => r.handle === 'first-ana' && r.reason === 'noshow')
  await boss.call('POST', `/admin/report/${other.id}`, { act: 'clear' })
  expect(await held()).toBe('held')
  await env.DB.prepare(`DELETE FROM reports WHERE duo_id = ? AND reason = 'minor'`).bind(id).run()
  expect(await held()).toBe('')
  await bia.call('POST', `/duos/${id}/report`, { reason: 'minor' })
  expect(await held()).toBe('held')
})

it('keeps a player who may be under 18 paused until a person reviews it', async () => {
  const [ana, bia] = [await player('young-ana'), await player('young-bia')]
  const id = await duoOf(ana, bia)
  await bia.call('POST', `/duos/${id}/report`, { reason: 'minor' })
  const held = async () => (await ana.call('GET', '/me')).body.held
  const [who] = (
    await env.DB.prepare(`SELECT id FROM users WHERE handle = 'young-ana'`).all<{ id: string }>()
  ).results
  for (const days of [31, 400]) {
    await sentDaysAgo('young-ana', days)
    await cleanup()
    expect(await held()).toBe('held')
    expect(await heldPlayers()).toContainEqual(who)
  }
  await env.DB.prepare('UPDATE reports SET cleared = 1 WHERE duo_id = ?').bind(id).run()
  expect(await held()).toBe('')
  await cleanup()
  const left = await env.DB.prepare('SELECT id FROM reports WHERE duo_id = ?').bind(id).all()
  expect(left.results).toEqual([])
})

it('keeps that pause when the person who reported deletes the account', async () => {
  const [ana, bia] = [await player('left-ana'), await player('left-bia')]
  const id = await duoOf(ana, bia)
  await bia.call('POST', `/duos/${id}/report`, { reason: 'minor' })
  await bia.call('DELETE', '/me')
  expect((await ana.call('GET', '/me')).body.held).toBe('held')

  await sentDaysAgo('left-ana', 400)
  await ana.call('DELETE', '/me')
  await cleanup()
  const left = await env.DB.prepare('SELECT id FROM reports WHERE duo_id = ?').bind(id).all()
  expect(left.results).toEqual([])
})

it('keeps only a report marked as evidence when its sender deletes the account', async () => {
  const [ana, bia] = [await player('proof-ana'), await player('proof-bia')]
  const id = await duoOf(ana, bia)
  for (const reason of ['other', 'cheating']) await bia.call('POST', `/duos/${id}/report`, { reason })
  await env.DB.prepare(`UPDATE reports SET hold = 1 WHERE duo_id = ? AND reason = 'cheating'`).bind(id).run()
  await bia.call('DELETE', '/me')
  await sentDaysAgo('proof-ana', 400)
  await cleanup()
  const left = await env.DB.prepare('SELECT reason FROM reports WHERE duo_id = ?').bind(id).all()
  expect(left.results).toEqual([{ reason: 'cheating' }])
})

it('ends the pause for other reasons after 30 days', async () => {
  const bad = await player('late-bad')
  for (const name of ['late-ana', 'late-bia', 'late-caio']) {
    const other = await player(name)
    const id = await duoOf(bad, other)
    await env.DB.prepare(`UPDATE duos SET source = 'queue' WHERE id = ?`).bind(id).run()
    await other.call('POST', `/duos/${id}/report`, { reason: 'harassment' })
  }
  const held = async () => (await bad.call('GET', '/me')).body.held
  await sentDaysAgo('late-bad', 29)
  expect(await held()).toBe('held')
  await sentDaysAgo('late-bad', 31)
  expect(await held()).toBe('')
})

const headers = readFileSync('public/_headers', 'utf8')
const page = readFileSync('index.html', 'utf8')

it('allows the scripts in index.html, with the one they add, and no other inline script', () => {
  const inline = [/<script>([\s\S]*?)<\/script>/g, /textContent: "(.*?)"/g]
    .flatMap((p) => [...page.matchAll(p)])
    .map(([, code]) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`)
  const allowed = headers.match(/script-src ([^;]*)/)![1].split(' ')
  expect(allowed).toEqual(["'self'", ...inline])
})
