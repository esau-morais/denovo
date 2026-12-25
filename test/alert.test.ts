/// <reference types="node" />
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'bun:test'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { env } from 'cloudflare:workers'
import type { ReportReason } from '../shared/protocol.ts'
import worker from '../worker/index.ts'

const SITE = 'https://denovo.test'
const PHONE = 'https://fcm.googleapis.com/fcm/send/phone'
const MINUTE = 60_000
const START = Date.UTC(2026, 11, 26, 12)
const before = { ...env }
const run = vi.fn()

let service: () => Promise<Response>
const pushes: { to: string; init: RequestInit }[] = []
let boss: Awaited<ReturnType<typeof player>>
let players = 0

async function player(name: string) {
  const login = await worker.fetch(new Request(`${SITE}/auth/login?as=${name}`))
  const cookie = login.headers.getSetCookie()[0].split(';')[0]
  return async (method: string, path: string, body?: object) => {
    const init = { method, headers: { cookie, origin: SITE }, body: body && JSON.stringify(body) }
    const answer = await worker.fetch(new Request(`${SITE}/api${path}`, init))
    return { status: answer.status, body: (await answer.json()) as any }
  }
}
async function report(reason: ReportReason, note = 'secretnote') {
  const [a, b] = [await player(`secretname${players++}`), await player(`sender${players++}`)]
  const { code } = (await a('POST', '/invite', { game: 'lol', server: 'br' })).body
  const { id } = (await b('POST', `/invite/${code}/accept`, {})).body
  return (await b('POST', `/duos/${id}/report`, { reason, note })).status
}
const contact = (kind: string) =>
  worker.fetch(
    new Request(`${SITE}/api/contact`, {
      method: 'POST',
      headers: { origin: SITE },
      body: JSON.stringify({ kind, body: 'secretnote' }),
    }),
  )
const settled = () => new Promise((done) => setTimeout(done, 30))
const noteOf = async (who = boss) => (await who('POST', '/push/note', { endpoint: PHONE })).body
const opensHome = () => boss('POST', '/push', { endpoint: PHONE })
const opensReview = () => boss('GET', '/admin')
const later = (minutes: number) => vi.setSystemTime(Date.now() + minutes * MINUTE)
async function halfHourly() {
  const work: Promise<unknown>[] = []
  const event = { cron: '*/30 * * * *', scheduledTime: Date.now() } as ScheduledController
  worker.scheduled(event, env, { waitUntil: (w) => void work.push(w) } as ExecutionContext)
  await Promise.all(work)
}

beforeAll(async () => {
  const curve = { name: 'ECDSA', namedCurve: 'P-256' }
  const { privateKey } = await crypto.subtle.generateKey(curve, true, ['sign', 'verify'])
  Object.assign(env, {
    DEV_LOGIN: '1',
    VAPID_KEY: JSON.stringify(await crypto.subtle.exportKey('jwk', privateKey)),
    OWNER_DISCORD_ID: 'alert-boss',
    CONTACT_LIMIT: { limit: async () => ({ success: true }) },
    AI_MODEL: 'any',
    AI: { run },
  })
  boss = await player('alert-boss')
  await env.DB.prepare(`UPDATE users SET provider = 'discord' WHERE handle = 'alert-boss'`).run()
})
afterAll(() => {
  for (const key of Object.keys(env)) if (!(key in before)) delete (env as any)[key]
  Object.assign(env, before)
})
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: START })
  await env.DB.prepare('DELETE FROM reports').run()
  await env.DB.prepare('DELETE FROM messages').run()
  pushes.length = 0
  service = async () => new Response(null, { status: 201 })
  run.mockReset().mockRejectedValue(new Error('4006: you have used up your daily free allocation'))
  vi.stubGlobal('fetch', (to: string, init: RequestInit) => {
    pushes.push({ to, init })
    return service()
  })
  await env.DB.prepare('DELETE FROM push').run()
  await opensHome()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it.each(['minor', 'sexual', 'hate'] as const)(
  'tells the owner about %s when the model is down',
  async (r) => {
    expect(await report(r)).toBe(200)
    await settled()
    expect(pushes.map((p) => p.to)).toEqual([PHONE])
    expect(pushes[0].init.body).toBeUndefined()
    expect(await noteOf()).toEqual({ k: 'review', n: 1 })
  },
)

it('tells the owner before a slow model answers, and only once', async () => {
  let answer = (_: object) => {}
  run.mockReset().mockReturnValue(new Promise((done) => (answer = done)))
  await report('minor')
  await settled()
  expect(pushes).toHaveLength(1)
  expect((await boss('GET', '/admin')).body.reports[0].urgent).toBe(1)
  await opensReview()
  answer({ response: '{"category":"other","urgent":false}' })
  await settled()
  expect(pushes).toHaveLength(1)
  expect((await boss('GET', '/admin')).body.reports[0]).toMatchObject({ urgent: 1, triage: 'other' })
})

it('tells the owner when the model finds another report urgent, and stays quiet when it does not', async () => {
  run.mockReset().mockResolvedValue({ response: '{"category":"harassment","urgent":false}' })
  await report('harassment')
  await contact('privacy')
  await settled()
  expect(pushes).toEqual([])
  run.mockReset().mockResolvedValue({ response: '{"category":"harassment","urgent":true}' })
  await report('harassment')
  await settled()
  expect(pushes).toHaveLength(1)
  expect(await noteOf()).toEqual({ k: 'review', n: 1 })
})

it('tells the owner about a message on a player under 18, and lists it first', async () => {
  await contact('privacy')
  later(1)
  expect((await contact('minor')).status).toBe(200)
  await settled()
  expect(pushes).toHaveLength(1)
  expect(await noteOf()).toEqual({ k: 'review', n: 1 })
  expect((await boss('GET', '/admin')).body.messages.map((m: any) => m.kind)).toEqual(['minor', 'privacy'])
})

it('sends one notification for many reports, and tells the rest later with a count', async () => {
  for (let i = 0; i < 5; i++) {
    await report('hate')
    await settled()
    later(1)
  }
  expect(pushes).toHaveLength(1)
  expect(await noteOf()).toEqual({ k: 'review', n: 5 })
  later(10)
  await halfHourly()
  expect(pushes).toHaveLength(2)
  later(30)
  await halfHourly()
  expect(pushes).toHaveLength(2)
})

it('later tells a report that the model found urgent in the quiet minutes', async () => {
  let answer = (_: object) => {}
  run.mockReset().mockReturnValueOnce(new Promise((done) => (answer = done)))
  await report('harassment')
  vi.setSystemTime(Date.now() + 1000)
  await contact('minor')
  await settled()
  expect(pushes).toHaveLength(1)
  answer({ response: '{"category":"harassment","urgent":true}' })
  await settled()
  expect(pushes).toHaveLength(1)
  later(30)
  await halfHourly()
  expect(pushes).toHaveLength(2)
  expect(await noteOf()).toEqual({ k: 'review', n: 2 })
})

it('tells at once what comes after the owner opened /review', async () => {
  await report('hate')
  await settled()
  later(1)
  await opensReview()
  await report('hate')
  await settled()
  expect(pushes).toHaveLength(2)
})

it('stores the report at once when the push service hangs, and tries again when it fails', async () => {
  service = () => new Promise(() => {})
  expect(await report('minor')).toBe(200)
  expect((await boss('GET', '/admin')).body.reports).toHaveLength(1)

  await opensReview()
  service = async () => new Response(null, { status: 429 })
  expect(await report('minor')).toBe(200)
  await settled()
  pushes.length = 0
  service = async () => new Response(null, { status: 201 })
  await opensHome()
  later(30)
  await halfHourly()
  expect(pushes).toHaveLength(1)
  later(30)
  await halfHourly()
  expect(pushes).toHaveLength(1)
})

it('keeps the alert when another notification comes before the phone wakes', async () => {
  const setup = {
    game: 'lol',
    server: 'ru',
    mode: 'casual',
    rank: null,
    role: 'fill',
    langs: ['ru'],
    tz: 'UTC',
  }
  Object.assign(env, { STYLE_LIMIT: { limit: async () => ({ success: true }) } })
  await env.DB.prepare(`UPDATE users SET adult_at = 1 WHERE handle = 'alert-boss'`).run()
  await boss('PUT', '/search', setup)
  const other = await player('asks-boss')
  const [person] = (await other('PUT', '/search', setup)).body.people
  await settled()
  pushes.length = 0
  await report('minor')
  await settled()
  expect((await other('POST', '/asks', { to: person.id, at: person.slots[0] })).status).toBe(200)
  await settled()
  expect(pushes).toHaveLength(2)
  expect(await noteOf()).toEqual({ k: 'review', n: 1 })
  await opensReview()
  expect(await noteOf()).toBeNull()
})

it('tells nobody else, and nobody at all without an owner', async () => {
  const kai = await player('not-the-boss')
  await kai('POST', '/push', { endpoint: `${PHONE}-of-kai` })
  await report('minor')
  await settled()
  expect(pushes.map((p) => p.to)).toEqual([PHONE])
  expect(await noteOf(kai)).toBeNull()
  Object.assign(env, { OWNER_DISCORD_ID: undefined })
  await opensReview()
  expect(await report('minor')).toBe(200)
  await settled()
  Object.assign(env, { OWNER_DISCORD_ID: 'alert-boss' })
  expect(pushes).toHaveLength(1)
})

async function inBrowser(lang: string, note: object | null, open: string[]) {
  const on: Record<string, (e: object) => void> = {}
  const shown: [string, NotificationOptions & { renotify: boolean }][] = []
  const opened: string[] = []
  const windows = open.map((url) => ({ url, focus: async () => void opened.push(`focus ${url}`) }))
  const self = {
    addEventListener: (name: string, does: (e: object) => void) => void (on[name] = does),
    registration: {
      pushManager: { getSubscription: async () => ({ endpoint: PHONE }) },
      showNotification: async (...what: (typeof shown)[number]) => void shown.push(what),
    },
    clients: { matchAll: async () => windows, openWindow: async (to: string) => void opened.push(to) },
  }
  const fetch = async () => Response.json(note)
  const location = { href: `${SITE}/sw.js?lang=${lang}` }
  runInNewContext(readFileSync('public/sw.js', 'utf8'), { self, fetch, location, URL, Intl })
  const fire = async (name: string, event: object = {}) => {
    let work: Promise<unknown> = Promise.resolve()
    on[name]({ ...event, waitUntil: (w: Promise<unknown>) => void (work = w) })
    await work
  }
  await fire('push')
  const [[title, options]] = shown
  await fire('notificationclick', { notification: { ...options, close() {} } })
  return { title, options, opened }
}

it('says only that something urgent waits, in both languages, and opens /review', async () => {
  const one = await inBrowser('en', { k: 'review', n: 1 }, [])
  expect(one).toMatchObject({ title: 'Urgent report waiting', options: { body: '' }, opened: ['/review'] })
  const [queue, review] = [`${SITE}/queue`, `${SITE}/review`]
  const many = await inBrowser('pt-BR', { k: 'review', n: 3 }, [queue])
  expect(many).toMatchObject({ title: '3 denúncias urgentes esperando', opened: ['/review'] })
  expect(many.options.tag).toBe(one.options.tag)
  expect((await inBrowser('en', { k: 'review', n: 1 }, [queue, review])).opened).toEqual([`focus ${review}`])
  const fit = await inBrowser('en', { k: 'fit', game: 'lol' }, [queue])
  expect(fit).toMatchObject({ options: { data: '/queue' }, opened: [`focus ${queue}`] })
})
