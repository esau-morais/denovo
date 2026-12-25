import { expect, test } from 'bun:test'

const URL_ = process.env.URL ?? 'http://127.0.0.1:8787'
const run = Math.random().toString(36).slice(2, 7)

async function player(name: string) {
  const res = await fetch(`${URL_}/auth/login?as=${name}-${run}`, { redirect: 'manual' })
  const cookie = res.headers.get('set-cookie')!.split(';')[0]
  const call = (path: string, body?: unknown, method = body ? 'POST' : 'GET', origin = URL_) =>
    fetch(`${URL_}/api${path}`, {
      method,
      headers: { cookie, origin, 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    })
  const queue = (
    rank: number | '' = 9,
    server = 'kr',
    game = 'valorant',
    role = game === 'tft' ? '' : 'fill',
    mode = game === 'tft' ? 'any' : 'ranked',
    hide = false,
  ) => {
    const ws = new WebSocket(
      `${URL_.replace('http', 'ws')}/api/queue?game=${game}&role=${role}&server=${server}&mode=${mode}&rank=${rank}&langs=en&mic=1&hide=${hide ? 1 : 0}`,
      { headers: { cookie, origin: URL_ } } as never,
    )
    const log: any[] = [],
      waiters: (() => void)[] = []
    ws.onmessage = (e) => {
      log.push(JSON.parse(e.data))
      for (const wake of waiters.splice(0)) wake()
    }
    const next = async (t: string) => {
      for (;;) {
        const i = log.findIndex((m) => m.t === t)
        if (i >= 0) return log.splice(0, i + 1).at(-1)
        await new Promise<void>((ok) => waiters.push(ok))
      }
    }
    return { ws, log, next, send: (m: unknown) => ws.send(JSON.stringify(m)) }
  }
  return { cookie, call, queue, me: async () => (await call('/me')).json() as any }
}
type P = Awaited<ReturnType<typeof player>>

async function viaQueue(a: P, b: P, server: string) {
  const [qa, qb] = [a.queue(9, server), b.queue(9, server)]
  const [oa] = await Promise.all([qa.next('offer'), qb.next('offer')])
  qa.send({ t: 'accept', id: oa.id })
  qb.send({ t: 'accept', id: oa.id })
  const [da] = await Promise.all([qa.next('duo'), qb.next('duo')])
  return da.id as string
}
async function viaInvite(a: P, b: P) {
  const { code } = (await (await a.call('/invite', { game: 'valorant', server: 'br' })).json()) as any
  return ((await (await b.call(`/invite/${code}/accept`, {})).json()) as any).id as string
}

test('Discord sends a player back to the address they came from, also on a local server', async () => {
  const { headers } = await fetch(`${URL_}/auth/login`, { redirect: 'manual' })
  const to = new URL(headers.get('location')!)
  expect(to.searchParams.get('redirect_uri')).toBe(`${URL_}/auth/callback`)
})

test('skipping keeps both in the queue and they are not offered to each other again', async () => {
  const [a, b, c] = await Promise.all(['a1', 'b1', 'c1'].map(player))
  const qa = a.queue(9, 'ap'),
    qb = b.queue(9, 'ap')
  const offer = await qa.next('offer')
  await qb.next('offer')
  expect(Object.keys(offer.other).sort()).toEqual([
    'back',
    'flags',
    'hidden',
    'langs',
    'mic',
    'no',
    'open',
    'rank',
    'record',
    'role',
    'said',
    'since',
    'yes',
  ])
  expect(offer.play).toBe('ranked')
  qa.send({ t: 'decline', id: offer.id })
  expect(await qa.next('back')).toEqual({ t: 'back' })
  expect(await qb.next('back')).toEqual({ t: 'back' })
  await Bun.sleep(6000)
  expect([...qa.log, ...qb.log].some((m) => m.t === 'offer')).toBe(false)
  const qc = c.queue(9, 'ap')
  await qc.next('offer')
  for (const { ws } of [qa, qb, qc]) ws.close()
}, 20_000)

test('leaving during an offer returns the partner to the queue', async () => {
  const [a, b] = await Promise.all(['a2', 'b2'].map(player))
  const qa = a.queue(9, 'eu'),
    qb = b.queue(9, 'eu')
  await Promise.all([qa.next('offer'), qb.next('offer')])
  qa.ws.close()
  expect(await qb.next('back')).toEqual({ t: 'back' })
  expect((await qb.next('count')).n).toBe(1)
  qb.ws.close()
}, 15_000)

test('an unanswered offer removes the idle player and keeps the one who accepted', async () => {
  const [a, b] = await Promise.all(['a3', 'b3'].map(player))
  const qa = a.queue(9, 'na'),
    qb = b.queue(9, 'na')
  const o = await qa.next('offer')
  qa.send({ t: 'accept', id: o.id })
  await qb.next('removed')
  expect(await qa.next('back')).toEqual({ t: 'back' })
  qa.ws.close()
}, 45_000)

test('a no looks the same as no answer, in either order', async () => {
  const [a, b, c, d] = await Promise.all(['a4', 'b4', 'c4', 'd4'].map(player))
  const [no, silent] = [await viaInvite(a, b), await viaInvite(c, d)]
  await b.call(`/duos/${no}/answer`, { again: false })
  const strip = (m: any) => m.duos.map(({ id, handle, ...rest }: any) => rest)
  expect(strip(await a.me())).toEqual(strip(await c.me()))
  await a.call(`/duos/${no}/answer`, { again: true })
  await c.call(`/duos/${silent}/answer`, { again: true })
  expect(strip(await a.me())).toEqual(strip(await c.me()))
  expect((await a.me()).duos[0].status).toBe('waiting')
  expect((await b.me()).duos).toEqual([])
  expect(await a.me()).not.toHaveProperty('record')
})

test('casual needs no rank, and adding one later opens ranked without losing the place', async () => {
  const [a, b, c] = await Promise.all(['a12', 'b12', 'c12'].map(player))
  const qa = a.queue('', 'jp', 'lol', 'mid', 'any'),
    qb = b.queue(12, 'jp', 'lol', 'top')
  await Promise.all([qa.next('count'), qb.next('count')])
  await Bun.sleep(500)
  expect([...qa.log, ...qb.log].some((m) => m.t === 'offer')).toBe(false)
  qa.send({ t: 'rank', rank: 9999 })
  qa.send({ t: 'rank', rank: 12 })
  const offer = await qb.next('offer')
  expect([offer.play, offer.other.rank]).toEqual(['ranked', 12])
  for (const { ws } of [qa, qb]) ws.close()
  const refused = [c.queue('', 'jp', 'lol', 'mid', 'ranked'), c.queue(9, 'jp', 'lol', 'mid', 'double')]
  await Promise.all(refused.map(({ ws }) => new Promise((ok) => (ws.onclose = ok))))
  expect(refused.flatMap(({ log }) => log)).toEqual([])
  const one = a.queue('', 'oce', 'lol', 'mid', 'any'),
    two = c.queue(3, 'oce', 'lol', 'top', 'casual')
  const casual = await one.next('offer')
  expect([casual.play, casual.other.rank]).toEqual(['casual', null])
  for (const { ws } of [one, two]) ws.close()
}, 15_000)

test('the same player opening a second tab closes the first without a loop', async () => {
  const a = await player('a8')
  const one = a.queue(9, 'kr')
  await one.next('count')
  const two = a.queue(9, 'kr')
  await one.next('replaced')
  expect((await two.next('count')).n).toBe(1)
  two.ws.close()
})

test('games do not share a queue and same-lane players are not paired', async () => {
  const [a, b, c, d] = await Promise.all(['a9', 'b9', 'c9', 'd9'].map(player))
  const mid = a.queue(12, 'br', 'lol', 'mid'),
    mid2 = b.queue(12, 'br', 'lol', 'mid'),
    tft = c.queue(12, 'br', 'tft')
  await tft.next('count')
  await Bun.sleep(500)
  expect([mid, mid2, tft].some((q) => q.log.some((m) => m.t === 'offer'))).toBe(false)
  const top = d.queue(12, 'br', 'lol', 'top')
  expect((await top.next('offer')).other.role).toBe('mid')
  for (const { ws } of [mid, mid2, tft, top]) ws.close()
}, 15_000)

test('answers are final and strangers cannot touch a duo', async () => {
  const [a, b, x] = await Promise.all(['a5', 'b5', 'x5'].map(player))
  const id = await viaInvite(a, b)
  expect((await x.call(`/duos/${id}/answer`, { again: true })).status).toBe(404)
  expect((await x.call(`/duos/${id}/report`, { reason: 'other' })).status).toBe(400)
  await a.call(`/duos/${id}/answer`, { again: true })
  await b.call(`/duos/${id}/answer`, { again: true })
  expect((await a.me()).duos[0].status).toBe('kept')
  const at = Date.now() + 3_600_000
  await a.call(`/duos/${id}/next`, { at })
  await a.call(`/duos/${id}/next`, { at })
  expect((await b.me()).duos[0].next.ok).toBe(false)
  await b.call(`/duos/${id}/next`, { at })
  expect((await a.me()).duos[0].next.ok).toBe(true)
})

test('three queue partners reporting someone holds them, invites do not count', async () => {
  const names = ['bad', 'r1', 'r2', 'r3', 'f1', 'f2', 'f3'].map((n) => `${n}6`)
  const [bad, r1, r2, r3, ...friends] = await Promise.all(names.map(player))
  for (const f of friends)
    await f.call(`/duos/${await viaInvite(bad, f)}/report`, { reason: 'harassment', note: 'x' })
  expect((await bad.me()).held).toBe('')
  for (const r of [r1, r2, r3])
    await r.call(`/duos/${await viaQueue(bad, r, 'latam')}/report`, { reason: 'harassment', note: 'x' })
  expect((await bad.me()).held).toBe('held')
}, 20_000)

async function keep(a: P, b: P) {
  const id = await viaInvite(a, b)
  await a.call(`/duos/${id}/answer`, { again: true })
  await b.call(`/duos/${id}/answer`, { again: true })
  return id
}
const third = async (a: P, duo: string) =>
  ((await (await a.call('/invite', { game: 'valorant', server: 'br', duo })).json()) as any).code as string

test('a duo can bring a third, and the partner decides before being shown', async () => {
  const [a, b, c, x] = await Promise.all(['a10', 'b10', 'c10', 'x10'].map(player))
  const open = await viaInvite(a, x)
  expect((await a.call('/invite', { game: 'valorant', server: 'br', duo: open })).status).toBe(400)
  const duo = await keep(a, b)
  expect((await x.call('/invite', { game: 'valorant', server: 'br', duo })).status).toBe(400)
  const code = await third(a, duo)
  expect((await b.call(`/invite/${code}/accept`, {})).status).toBe(404)
  const shown = JSON.stringify(await (await c.call(`/invite/${code}`)).json())
  expect(shown).not.toContain(`b10-${run}`)
  await c.call(`/invite/${code}/accept`, {})
  const before = await c.me()
  expect(before.duos.map((d: any) => d.handle)).toEqual([`a10-${run}`])
  const ask = (await b.me()).duos.find((d: any) => d.status === 'asked')
  expect([ask.handle, ask.via, ask.profile]).toEqual([`c10-${run}`, `a10-${run}`, null])
  for (const p of [a, c, x]) expect((await p.call(`/duos/${ask.id}/meet`, { ok: true })).status).toBe(404)
  await b.call(`/duos/${ask.id}/meet`, { ok: true })
  expect((await c.me()).duos.map((d: any) => d.handle).sort()).toEqual([`a10-${run}`, `b10-${run}`])
})

test('a partner who refuses stays unknown, and people who already met are not introduced again', async () => {
  const [a, b, c, d] = await Promise.all(['a11', 'b11', 'c11', 'd11'].map(player))
  const duo = await keep(a, b)
  await c.call(`/invite/${await third(a, duo)}/accept`, {})
  const before = await c.me()
  await b.call(`/duos/${(await b.me()).duos.find((x: any) => x.status === 'asked').id}/meet`, { ok: false })
  expect(await c.me()).toEqual(before)
  await b.call(`/duos/${await viaInvite(b, d)}/report`, { reason: 'other' })
  await d.call(`/invite/${await third(a, duo)}/accept`, {})
  expect((await b.me()).duos.some((x: any) => x.status === 'asked')).toBe(false)
  const ac = (await a.me()).duos.find((x: any) => x.handle === `c11-${run}`).id
  await a.call(`/duos/${ac}/answer`, { again: true })
  await c.call(`/duos/${ac}/answer`, { again: true })
  const again = (await (await c.call(`/invite/${await third(a, duo)}/accept`, {})).json()) as any
  expect(again.id).toBe(ac)
})

test('requests from another site are refused, invites work once, deletion is complete', async () => {
  const [a, b, c] = await Promise.all(['a7', 'b7', 'c7'].map(player))
  expect((await a.call('/me', {}, 'DELETE', 'https://evil.example')).status).toBe(403)
  const { code } = (await (await a.call('/invite', { game: 'valorant', server: 'br' })).json()) as any
  expect((await a.call(`/invite/${code}/accept`, {})).status).toBe(404)
  expect((await b.call(`/invite/${code}/accept`, {})).status).toBe(200)
  expect((await c.call(`/invite/${code}/accept`, {})).status).toBe(404)
  await a.call('/me', {}, 'DELETE')
  expect(await a.me()).toBeNull()
  expect((await b.me()).duos).toEqual([])
})

const kept = async (a: P, b: P, id: string) => {
  await a.call(`/duos/${id}/answer`, { session: 1, again: true })
  await b.call(`/duos/${id}/answer`, { session: 1, again: true })
}
const leaks = async (p: P, name: string, extra: unknown = '') =>
  JSON.stringify([await p.me(), extra]).includes(name)

test('a hidden player from the queue is seen by their in-game name only, until they show their Discord', async () => {
  const [a, b] = await Promise.all(['hid1', 'see1'].map(player))
  const secret = `hid1-${run}`
  const qa = a.queue(9, 'latam', 'valorant', 'fill', 'ranked', true),
    qb = b.queue(9, 'latam')
  const [, ob] = await Promise.all([qa.next('offer'), qb.next('offer')])
  expect(ob.other.hidden).toBe(true)
  qb.send({ t: 'accept', id: ob.id })
  qa.send({ t: 'accept', id: ob.id, name: 'no tag' })
  await Bun.sleep(300)
  expect(qa.log.some((m) => m.t === 'duo')).toBe(false)
  qa.send({ t: 'accept', id: ob.id, name: 'Kai Two # BR1' })
  const [{ id }] = await Promise.all([qb.next('duo'), qa.next('duo')])
  const seen = (await b.me()).duos[0]
  expect([seen.handle, seen.hidden, seen.profile, seen.mine]).toEqual(['Kai Two#BR1', true, null, null])
  expect((await a.me()).duos[0].mine).toBe('Kai Two#BR1')
  expect(await leaks(b, secret, qb.log)).toBe(false)
  expect((await a.call(`/duos/${id}/reveal`, {})).status).toBe(404)
  await kept(a, b, id)
  expect(await leaks(b, secret)).toBe(false)
  await b.call(`/duos/${id}/reveal`, {})
  expect(await leaks(b, secret)).toBe(false)
  expect((await a.call(`/duos/${id}/reveal`, {})).status).toBe(200)
  const after = (await b.me()).duos[0]
  expect([after.handle, after.hidden]).toEqual([secret, false])
}, 20_000)

test('a hidden player can match first and type their in-game name later', async () => {
  const [a, b] = await Promise.all(['late1', 'late2'].map(player))
  const secret = `late1-${run}`
  const qa = a.queue(9, 'kr', 'lol', 'fill', 'ranked', true),
    qb = b.queue(9, 'kr', 'lol')
  const [, ob] = await Promise.all([qa.next('offer'), qb.next('offer')])
  for (const q of [qa, qb]) q.send({ t: 'accept', id: ob.id })
  const [{ id }] = await Promise.all([qb.next('duo'), qa.next('duo')])
  const seen = async () => {
    const { handle, hidden, profile } = (await b.me()).duos[0]
    return [handle, hidden, profile]
  }
  expect(await seen()).toEqual(['???', true, null])
  expect((await a.me()).duos[0].mine).toBe('')
  expect((await a.call('/invite', { game: 'lol', server: 'kr', duo: id })).status).toBe(400)
  expect((await a.call(`/duos/${id}/name`, { name: 'no tag' })).status).toBe(400)
  expect((await b.call(`/duos/${id}/name`, { name: 'Eve#KR1' })).status).toBe(200)
  expect((await a.me()).duos[0].hidden).toBe(false)
  expect((await a.call(`/duos/${id}/name`, { name: 'Kai#KR1' })).status).toBe(200)
  expect(await seen()).toEqual(['Kai#KR1', true, null])
  await a.call(`/duos/${id}/name`, {})
  expect(await seen()).toEqual(['Kai#KR1', true, null])
  expect(await leaks(b, secret, qb.log)).toBe(false)
}, 20_000)

test('hidden names hold across invites and a third player', async () => {
  const [a, b, c] = await Promise.all(['hid2', 'hid3', 'hid4'].map(player))
  const names = ['hid2', 'hid3', 'hid4'].map((n) => `${n}-${run}`)
  expect((await a.call('/invite', { game: 'valorant', server: 'br', name: 'bad' })).status).toBe(400)
  const { code } = (await (
    await a.call('/invite', { game: 'valorant', server: 'br', name: 'Ana#BR1' })
  ).json()) as any
  const open = await (await fetch(`${URL_}/api/invite/${code}`)).text()
  expect(open).toContain('Ana#BR1')
  expect(open).not.toContain(names[0])
  expect((await b.call(`/invite/${code}/accept`, { name: 'bad' })).status).toBe(400)
  const { id } = (await (await b.call(`/invite/${code}/accept`, { name: 'Bia#BR1' })).json()) as any
  expect(await leaks(a, names[1])).toBe(false)
  expect(await leaks(b, names[0])).toBe(false)
  await kept(a, b, id)
  const third = (await (await a.call('/invite', { game: 'valorant', server: 'br', duo: id })).json()) as any
  const link = await (await fetch(`${URL_}/api/invite/${third.code}`)).text()
  expect(link).toContain('Ana#BR1')
  expect(link).not.toContain(names[0])
  expect((await c.call(`/invite/${third.code}/accept`, { name: 'Caio#BR1' })).status).toBe(200)
  const asked = (await b.me()).duos.find((d: any) => d.status === 'asked')
  expect([asked.handle, asked.via, asked.mine]).toEqual(['Caio#BR1', 'Ana#BR1', 'Bia#BR1'])
  await b.call(`/duos/${asked.id}/meet`, { ok: true })
  for (const [who, others] of [
    [a, [1, 2]],
    [b, [0, 2]],
    [c, [0, 1]],
  ] as const)
    for (const o of others) expect(await leaks(who, names[o])).toBe(false)
}, 20_000)

test('tags about a past duo need an answer first and accept only the fixed list', async () => {
  const [a, b] = await Promise.all(['tag1', 'tag2'].map(player))
  const id = await viaInvite(a, b)
  expect((await a.call(`/duos/${id}/tags`, { tags: ['calm'] })).status).toBe(404)
  await a.call(`/duos/${id}/answer`, { again: true })
  expect((await a.call(`/duos/${id}/tags`, { tags: ['calm', 'idiot'] })).status).toBe(200)
  expect(JSON.stringify(await b.me())).not.toContain('calm')
}, 20_000)

const get = async (path: string) => {
  const res = await fetch(URL_ + path, { redirect: 'manual' })
  return { status: res.status, type: res.headers.get('content-type'), text: await res.text() }
}

test('answers 404 for an address that does not exist, with a page that still opens', async () => {
  for (const path of [
    '/made-up',
    '/pt/made-up',
    '/pt/pt',
    '/pt/queue',
    '/privacy/made-up',
    '/duo',
    '/llms.txt',
    '/.well-known/ai-catalog.json',
  ]) {
    const { status, text } = await get(path)
    expect([path, status]).toEqual([path, 404])
    expect(text).toContain('id="root"')
  }
})

test('opens private screens but keeps them out of search', async () => {
  for (const path of [
    '/queue',
    '/ask/x',
    '/duo/x',
    '/share',
    '/share/x',
    '/review',
    '/i/x',
    '/i/x?utm_source=x',
  ]) {
    const { status, text } = await get(path)
    expect([path, status, text.includes('content="noindex"')]).toEqual([path, 200, true])
  }
})

test('opens public pages at the address they name themselves', async () => {
  const sheets = ['/privacy', '/terms', '/contact', '/changelog']
  for (const path of ['/', '/pt', ...sheets, ...sheets.map((sheet) => `/pt${sheet}`)]) {
    const { status, text } = await get(`${path}?utm_source=x`)
    expect([path, status, text.includes('noindex')]).toEqual([path, 200, false])
    expect(new URL(text.match(/rel="canonical" href="(.*?)"/)![1]).pathname).toBe(path)
  }
})

test('serves robots.txt and the sitemap as what they are', async () => {
  expect((await get('/robots.txt')).type).toContain('text/plain')
  expect((await get('/sitemap.xml')).type).toContain('xml')
})

test('lets a browser keep a file, but not the answer that it is missing', async () => {
  const cacheOf = async (path: string) => (await fetch(URL_ + path)).headers.get('cache-control')
  const [script] = (await get('/')).text.match(/\/assets\/index-[^"]+\.js/)!
  expect(await cacheOf(script)).toContain('stale-while-revalidate')
  expect(await cacheOf('/assets/missing.js')).toBe('public, max-age=0, must-revalidate')
})
