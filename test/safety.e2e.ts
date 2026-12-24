import { expect, test } from 'bun:test'

const U = process.env.URL ?? 'http://127.0.0.1:8790',
  run = Math.random().toString(36).slice(2, 7)
async function player(name: string) {
  const r = await fetch(`${U}/auth/login?as=${name}-${run}`, { redirect: 'manual' }),
    cookie = r.headers.get('set-cookie')?.split(';')[0] ?? ''
  const call = (path: string, body?: unknown) =>
    fetch(`${U}/api${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { cookie, origin: U, 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    })
  return { to: r.headers.get('location'), call, me: async () => (await call('/me')).json() as any }
}
const born = (years: number, days = 0) => {
  const d = new Date()
  d.setUTCFullYear(d.getUTCFullYear() - years)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}
test('a new account must give an adult date before inviting or queueing', async () => {
  const p = await player('new-a')
  expect((await p.me()).adult).toBe(false)
  expect((await p.call('/invite', { game: 'lol', server: 'br' })).status).toBe(403)
  expect((await p.call('/age', { birth: '2001-02-31' })).status).toBe(400)
  expect((await p.call('/age', { birth: 'x' })).status).toBe(400)
  expect(await (await p.call('/age', { birth: born(18) })).json()).toEqual({ adult: true })
  expect((await p.me()).adult).toBe(true)
  expect((await p.call('/invite', { game: 'lol', server: 'br' })).status).toBe(200)
})
test('one day under 18 deletes the account and blocks a retry', async () => {
  const p = await player('new-b')
  expect(await (await p.call('/age', { birth: born(18, 1) })).json()).toEqual({ adult: false })
  expect(await p.me()).toBeNull()
  expect((await player('new-b')).to).toBe('/?login=blocked')
})
test('one report of a minor pauses the player', async () => {
  const [a, b] = await Promise.all([player('ca'), player('cb')])
  const { code } = (await (await a.call('/invite', { game: 'lol', server: 'br' })).json()) as any
  const { id } = (await (await b.call(`/invite/${code}/accept`, {})).json()) as any
  expect((await b.call(`/duos/${id}/report`, { reason: 'minor', note: 'tem 14 anos' })).status).toBe(200)
  expect((await a.me()).held).toBe('held')
  expect((await b.me()).held).toBe('')
})
test('a report takes the duo away from the reporter and shows the other player nothing', async () => {
  const [a, b] = await Promise.all([player('ra'), player('rb')])
  const { code } = (await (await a.call('/invite', { game: 'lol', server: 'br' })).json()) as any
  const { id } = (await (await b.call(`/invite/${code}/accept`, {})).json()) as any
  const before = (await a.me()).duos
  await b.call(`/duos/${id}/report`, { reason: 'other' })
  expect((await b.me()).duos).toEqual([])
  expect((await a.me()).duos).toEqual(before)
})
test('review data is hidden from players', async () => {
  const p = await player('d')
  expect((await p.call('/admin')).status).toBe(404)
  expect((await p.call('/admin/unban/x', {})).status).toBe(404)
  expect((await p.me()).review).toBeNull()
  expect((await fetch(`${U}/api/admin`)).status).toBe(401)
})
test('contact works signed out, needs text and slows spam', async () => {
  const send = (b: object) =>
    fetch(`${U}/api/contact`, {
      method: 'POST',
      headers: { origin: U, 'content-type': 'application/json' },
      body: JSON.stringify(b),
    }).then((r) => r.status)
  expect([
    await send({ kind: 'nope', body: 'x' }),
    await send({ kind: 'privacy', body: ' ' }),
    await send({ kind: 'privacy', body: 'apaga meus dados', reply: 'x@example.com' }),
    await send({ kind: 'privacy', body: 'again' }),
  ]).toEqual([400, 400, 200, 429])
})
