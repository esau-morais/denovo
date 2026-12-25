import { afterAll, expect, test } from 'bun:test'

const URL_ = process.env.URL ?? 'http://127.0.0.1:8787'
const run = Math.random().toString(36).slice(2, 7)
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6]
const ALWAYS = [{ days: EVERY_DAY, from: 8, to: 28 }]

const made: (() => Promise<unknown>)[] = []
afterAll(async () => {
  for (const end of made) await end()
})

async function player(name: string) {
  const res = await fetch(`${URL_}/auth/login?as=${name}-${run}`, { redirect: 'manual' })
  const cookie = res.headers.get('set-cookie')!.split(';')[0]
  const call = (path: string, body?: unknown, method = body ? 'POST' : 'GET') =>
    fetch(`${URL_}/api${path}`, {
      method,
      headers: { cookie, origin: URL_, 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    })
  const save = (server: string, over: object = {}) =>
    call(
      '/search',
      {
        game: 'lol',
        server,
        mode: 'casual',
        rank: null,
        role: 'fill',
        langs: ['pt'],
        mic: true,
        hide: false,
        text: '',
        week: ALWAYS,
        tz: 'America/Sao_Paulo',
        ...over,
      },
      'PUT',
    )
  made.push(() => call('/me', {}, 'DELETE'))
  return {
    name: `${name}-${run}`,
    call,
    save,
    me: async () => (await call('/me')).json() as any,
    found: async () => (await call('/search/lol')).json() as any,
    hide: (id: string) => json(call('/asks', { to: id, skip: true })),
    showAgain: (id: string) => call(`/search/lol/hidden/${id}`, undefined, 'DELETE'),
  }
}
const json = async (r: Promise<Response>) => (await r).json() as any
const LANGS = ['de', 'fr', 'tr', 'ru', 'pl', 'ar', 'ko', 'ja', 'zh', 'th', 'vi', 'id']
const langs = [LANGS[Math.floor(Math.random() * LANGS.length)]]

test('someone who saved a search earlier is found later, in my own words, and their sentence never leaves the server', async () => {
  const [a, b, c] = await Promise.all(['s1', 's2', 's3'].map(player))
  expect((await json(a.save('kr', { langs, text: 'plays support, calm, secretword' }))).people).toEqual([])
  await c.save('kr', { langs, text: 'not calm, loud' })
  const got = await json(b.save('kr', { langs, text: 'calm, reviews games' }))
  expect(got.search.asks).toEqual(['calm', 'reviews games'])
  const first = got.people.find((p: any) => p.other.yes.length)
  expect([first.other.yes, first.other.open, first.other.back]).toEqual([['calm'], ['reviews games'], 1])
  expect(first.slots.length).toBe(3)
  expect(got.people.at(-1).other.no).toEqual(['calm'])
  const all = JSON.stringify([got, await b.me()])
  for (const x of ['secretword', 'loud', a.name, c.name]) expect(all).not.toContain(x)
  expect((await a.found()).people.map((p: any) => p.other.back)).toContain(1)
})

test('asking, moving the time and saying yes leads to a duo with that time, and only then to names', async () => {
  const [a, b] = await Promise.all(['t1', 't2'].map(player))
  await a.save('jp', { langs })
  const {
    people: [p],
  } = await json(b.save('jp', { langs, hide: true }))
  expect((await b.call('/asks', { to: p.id, at: p.slots[0], name: 'no tag' })).status).toBe(400)
  expect((await b.call('/asks', { to: p.id, at: Date.now() + 1000, name: 'Kai#BR1' })).status).toBe(400)
  const after = await json(b.call('/asks', { to: p.id, at: p.slots[0], name: 'Kai#BR1' }))
  expect(after.people.some((x: any) => x.id === p.id)).toBe(false)
  const [ask] = (await a.me()).asks,
    [mine] = (await b.me()).asks
  expect([ask.turn, ask.at, ask.other.hidden, mine.turn]).toEqual([true, p.slots[0], true, false])
  expect(JSON.stringify([await a.me(), await b.me()])).not.toMatch(/Kai#BR1/)
  expect((await b.call(`/asks/${ask.id}`, { act: 'yes' })).status).toBe(404)
  await a.call(`/asks/${ask.id}`, { act: 'time', at: p.slots[1] })
  expect((await b.me()).asks[0]).toMatchObject({ turn: true, at: p.slots[1] })
  const { id } = await json(b.call(`/asks/${ask.id}`, { act: 'yes' }))
  const [da, db] = [(await a.me()).duos[0], (await b.me()).duos[0]]
  expect([da.id, da.handle, da.status, da.next]).toEqual([
    id,
    'Kai#BR1',
    'playing',
    { at: p.slots[1], mine: false, ok: true },
  ])
  expect(db.handle).toBe(a.name)
  expect(JSON.stringify(await a.me())).not.toContain(b.name)
  expect((await a.me()).asks).toEqual([])
  await a.call(`/duos/${id}/answer`, { again: true })
  expect((await a.me()).searches.length).toBe(1)
  await b.call(`/duos/${id}/answer`, { again: true })
  const end = await a.me()
  expect([end.duos[0].status, end.duos[0].next, end.searches]).toEqual(['kept', null, []])
})

test('a no looks the same as no answer', async () => {
  const [a, b, c] = await Promise.all(['n1', 'n2', 'n3'].map(player))
  await a.save('oce', { langs })
  await b.save('oce', { langs })
  const { people } = await json(c.save('oce', { langs }))
  const at = people[0].slots[0]
  for (const p of people) await c.call('/asks', { to: p.id, at })
  const asks = (await c.me()).asks
  expect(asks.length).toBe(2)
  await a.call(`/asks/${(await a.me()).asks[0].id}`, { act: 'no' })
  expect((await c.me()).asks).toEqual(asks)
  expect((await a.me()).asks).toEqual([])
  expect((await a.found()).people.map((p: any) => p.id)).not.toContain((await c.found()).search.id)
})

test('three open asks at most in each direction, and passing over someone is silent', async () => {
  const names = ['m0', 'm1', 'm2', 'm3', 'm4'],
    [star, ...fans] = await Promise.all(names.map(player))
  await star.save('las', { langs })
  const save = (i: number) => json(fans[i].save('las', { langs, role: ['top', 'mid', 'bot', 'jungle'][i] }))
  const [{ id: starId, slots }] = (await save(0)).people
  await Promise.all([1, 2, 3].map(save))
  const sent = []
  for (const f of fans) sent.push((await f.call('/asks', { to: starId, at: slots[0] })).status)
  expect(sent).toEqual([200, 200, 200, 404])
  expect((await star.me()).asks.length).toBe(3)
  const { people } = await fans[3].found()
  expect(people.some((p: any) => p.id === starId)).toBe(false)
  const next = await json(fans[3].call('/asks', { to: people[0].id, skip: true }))
  expect(next.people.some((p: any) => p.id === people[0].id)).toBe(false)
  for (const f of fans.slice(0, 3)) expect((await f.me()).asks.filter((k: any) => k.turn)).toEqual([])
})

test('hiding someone can be undone, and only by the one who hid them', async () => {
  const [a, b, c] = await Promise.all(['hide1', 'hide2', 'hide3'].map(player))
  await Promise.all([a, b, c].map((p) => p.save('euw', { langs })))
  const ids = (l: any[]) => l.map((x) => x.id)
  const start = await a.found()
  const [first, second] = ids(start.people)
  const [seenByB, seenByC] = await Promise.all([b.found(), c.found()])

  const got = await a.hide(first)
  expect(ids(got.people)).toEqual([second])
  expect(got.hidden).toEqual([{ id: first, rank: null, role: 'fill', yes: [], at: expect.any(Number) }])
  await a.hide(first)
  expect((await a.found()).hidden).toHaveLength(1)

  const [hid, theirs] = ids(seenByC.people).includes(first) ? [b, seenByB] : [c, seenByC]
  expect(theirs.people).toHaveLength(2)
  expect(await hid.found()).toEqual(theirs)
  for (const id of [...ids(theirs.people), first, 'nobody'])
    expect(await json(hid.showAgain(id))).toEqual(theirs)
  expect(ids((await a.found()).hidden)).toEqual([first])

  const back = await json(a.showAgain(first))
  expect([ids(back.people).toSorted(), back.hidden]).toEqual([[first, second].toSorted(), []])
  expect(await hid.found()).toEqual(theirs)
  expect((await hid.me()).asks).toEqual([])
})

test('someone I asked is never in the list of hidden people, whatever they answered', async () => {
  const [a, b] = await Promise.all(['asked1', 'asked2'].map(player))
  await b.save('na', { langs })
  const { people } = await json(a.save('na', { langs }))
  const { id, slots } = people[0]
  await a.call('/asks', { to: id, at: slots[0] })
  const none = async () => {
    const { people, hidden } = await a.found()
    expect([people, hidden]).toEqual([[], []])
  }
  await none()
  await a.showAgain(id)
  await none()
  const [ask] = (await b.me()).asks
  expect(ask.turn).toBe(true)
  await b.call(`/asks/${ask.id}`, { act: 'no' })
  await none()
  expect((await json(a.showAgain(id))).people).toEqual([])
  await a.hide(id)
  await none()
  await a.showAgain(id)
  await none()
  expect((await a.me()).asks).toHaveLength(1)
})

test('bad searches are refused with a reason, and deleting one removes it for others', async () => {
  const [a, b, x] = await Promise.all(['d1', 'd2', 'new-d3'].map(player))
  const why = async (over: object) => (await json(a.save('ru', { langs, ...over }))).error
  for (const text of [
    'add me kai#BR1',
    'https://x.y',
    'meu insta @kai',
    'discord.gg/abc',
    'me chama 11 99999-8888',
    'a@b.co',
    'kai.gg',
  ])
    expect(await why({ text }), text).toBe('contact')
  expect([
    await why({ week: [{ days: [1], from: 9, to: 9 }] }),
    await why({ tz: 'x' }),
    await why({ mode: 'ranked' }),
    await why({ server: 'moon' }),
    await why({ filters: { ranks: [5, 2] } }),
    await why({ filters: { ranks: [0, 99] } }),
    await why({ filters: { roles: ['duelist'] } }),
  ]).toEqual(['search', 'search', 'search', 'search', 'search', 'search', 'search'])
  expect((await x.save('ru', { langs })).status).toBe(403)
  const text = 'calm, 18h às 23h, 3x por semana. Elo 1500+, 24/7, no ragers!'
  expect((await json(a.save('ru', { langs, text }))).search.text).toBe(text)
  expect((await json(b.save('ru', { langs }))).people.length).toBe(1)
  expect((await b.save('ru', { langs, week: 'any' })).status).toBe(400)
  await a.call('/search/lol', {}, 'DELETE')
  expect((await b.found()).people).toEqual([])
  expect((await a.found()).search).toBeNull()
  for (const endpoint of [
    'http://fcm.googleapis.com/x',
    'https://evil.example/fcm.googleapis.com',
    'https://xfcm.googleapis.com.evil.example',
    'https://localhost',
  ])
    expect((await a.call('/push', { endpoint })).status, endpoint).toBe(400)
  await a.call('/push', { endpoint: `https://fcm.googleapis.com/${run}` })
  expect(await json(b.call('/push/note', { endpoint: `https://fcm.googleapis.com/${run}` }))).toBeNull()
  await a.call('/me', {}, 'DELETE')
})

test('people with no shared hours do not see each other', async () => {
  const [a, b, c] = await Promise.all(['h1', 'h2', 'h3'].map(player))
  await a.save('tr', { langs, week: [{ days: EVERY_DAY, from: 8, to: 18 }] })
  await b.save('tr', { langs, week: [{ days: EVERY_DAY, from: 23, to: 28 }] })
  expect(await b.found()).toMatchObject({ people: [], drop: ['when'] })
  expect(
    (await json(c.save('tr', { langs, week: [{ days: EVERY_DAY, from: 8, to: 18 }] }))).people.length,
  ).toBe(1)
})

test('both players must have what the other one asked for, and an empty list says what to give up', async () => {
  const [a, b, c] = await Promise.all(['f1', 'f2', 'f3'].map(player))
  const top = (await json(a.save('sea', { langs, role: 'top', mic: false }))).search
  const support = (await json(b.save('sea', { langs, role: 'support', filters: { mic: true } }))).search
  expect(support.filters).toEqual({ mic: true })
  expect(await b.found()).toMatchObject({ people: [], drop: ['mic'] })
  expect(await a.found()).toMatchObject({ people: [], drop: [] })

  const wants = (filters: object) => json(c.save('sea', { langs, role: 'mid', filters }))
  const [aId, bId] = [await a.found(), await b.found()].map((x) => x.people)
  expect([aId, bId]).toEqual([[], []])
  const anyone = await wants({})
  expect([anyone.people.length, anyone.drop, top.filters]).toEqual([2, [], {}])
  const one = await wants({ roles: ['support'] })
  expect([one.people.length, one.people[0].other.role, one.drop]).toEqual([1, 'support', []])
  const none = await wants({ roles: ['jungle'], mic: true })
  expect([none.people, none.drop]).toEqual([[], ['roles']])

  const left = anyone.people.find((p: any) => p.other.role === 'top')
  expect((await c.call('/asks', { to: left.id, at: left.slots[0] })).status).toBe(404)
  await wants({ roles: ['top'] })
  expect((await c.call('/asks', { to: left.id, at: left.slots[0] })).status).toBe(200)
})

test('a filter can change without reading the sentence again, and new words are read', async () => {
  const [a, b] = await Promise.all(['w1', 'w2'].map(player))
  await a.save('tw', { langs, text: 'calm' })
  const text = 'calm, adc'
  const first = await json(b.save('tw', { langs, text }))
  expect([first.search.asks, first.people[0].other.yes]).toEqual([['calm'], ['calm']])
  const next = await json(b.save('tw', { langs, text, filters: { mic: true } }))
  expect([next.search.asks, next.search.filters, next.people[0].other.yes]).toEqual([
    ['calm'],
    { mic: true },
    ['calm'],
  ])
  expect((await json(b.save('tw', { langs, text: 'loud' }))).search.asks).toEqual(['loud'])
})

test('words about gender, age or nationality are named back and never saved as a wish', async () => {
  const [a, b] = await Promise.all(['r1', 'r2'].map(player))
  await a.save('vn', { langs, text: 'mina de 19 anos, brasileira, calmo' })
  const said = 'calmo, só mina, 18 a 20 anos, sem gringo'
  const got = await json(b.save('vn', { langs, text: said }))
  expect(got.search.asks).toEqual(['calmo'])
  expect(got.search.skip.toSorted()).toEqual(['18 a 20 anos', 'sem gringo', 'só mina'])
  expect(got.people[0].other).toMatchObject({ yes: ['calmo'], no: [], open: [] })
  const only = (await json(b.save('vn', { langs, text: 'só mulher' }))).search
  expect([only.asks, only.skip]).toEqual([[], ['só mulher']])
  expect((await b.found()).people.length).toBe(1)
})

test('Overwatch players on PC and console do not see each other', async () => {
  const [a, b, c] = await Promise.all(['o1', 'o2', 'o3'].map(player))
  const save = (p: typeof a, platform: string) => json(p.save('asia', { game: 'overwatch', langs, platform }))
  await save(a, 'pc')
  expect((await save(b, 'console')).people).toEqual([])
  expect((await save(c, 'pc')).people.length).toBe(1)
  expect((await a.save('jp', { langs, platform: 'amiga' })).status).toBe(400)
})

test('someone who gave no hours can play any time, and is asked to play in the evening', async () => {
  const [a, b, c] = await Promise.all(['z1', 'z2', 'z3'].map(player))
  /** The first time can be later than usual, because it is at least two hours from now. */
  const laterHours = ({ slots }: { slots: number[] }) =>
    slots.slice(1).map((at) => new Date(at - 3 * 3_600_000).getUTCHours())
  expect((await json(a.save('me', { langs, week: undefined }))).search.week).toEqual([])
  const both = (await json(b.save('me', { langs, week: [] }))).people
  expect(both.map(laterHours)).toEqual([[20, 20]])
  const night = [{ days: EVERY_DAY, from: 26, to: 30 }]
  const { people } = await json(c.save('me', { langs, week: night }))
  expect(people.map(laterHours)).toEqual([
    [2, 2],
    [2, 2],
  ])
  const [ask] = (await json(c.call('/asks', { to: people[0].id, at: people[0].slots[0] }))).people
  expect(laterHours(ask)).toEqual([2, 2])
})

test('the live queue uses the saved sentence', async () => {
  const [a, b] = await Promise.all(['q1', 'q2'].map(player))
  await a.save('eune', { langs, text: 'plays support, calm' })
  await b.save('eune', { langs, text: 'calm' })
  const open = async (p: typeof a) => {
    const cookie = (await fetch(`${URL_}/auth/login?as=${p.name}`, { redirect: 'manual' })).headers
      .get('set-cookie')!
      .split(';')[0]
    const ws = new WebSocket(
      `${URL_.replace('http', 'ws')}/api/queue?game=lol&role=fill&server=eune&mode=casual&rank=&langs=${langs}&mic=1&hide=0`,
      { headers: { cookie, origin: URL_ } } as never,
    )
    const offer = new Promise<any>((ok) => {
      ws.onmessage = (e) => {
        const m = JSON.parse(e.data)
        if (m.t === 'offer') ok(m)
      }
    })
    return { ws, offer }
  }
  const [x, y] = [await open(a), await open(b)]
  const [ox, oy] = await Promise.all([x.offer, y.offer])
  expect([oy.other.yes, ox.other.back]).toEqual([['calm'], 1])
  expect(JSON.stringify(oy)).not.toContain('plays support')
  x.ws.close()
  y.ws.close()
})

test('the live queue keeps the filters of the saved search, also when they change', async () => {
  const [a, b] = await Promise.all(['v1', 'v2'].map(player))
  await a.save('lan', { langs, filters: { roles: ['support'] } })
  await b.save('lan', { langs })
  const open = async (p: typeof a, role: string) => {
    const cookie = (await fetch(`${URL_}/auth/login?as=${p.name}`, { redirect: 'manual' })).headers
      .get('set-cookie')!
      .split(';')[0]
    const heard: any[] = []
    const ws = new WebSocket(
      `${URL_.replace('http', 'ws')}/api/queue?game=lol&role=${role}&server=lan&mode=casual&rank=&langs=${langs}&mic=1&hide=0`,
      { headers: { cookie, origin: URL_ } } as never,
    )
    const offer = new Promise<void>((ok) => {
      ws.onmessage = (e) => {
        heard.push(JSON.parse(e.data).t)
        if (heard.at(-1) === 'offer') ok()
      }
    })
    await new Promise((ok) => {
      ws.onopen = ok
    })
    return { ws, heard, offer }
  }
  const [x, y] = [await open(a, 'mid'), await open(b, 'top')]
  await Bun.sleep(1000)
  expect([...x.heard, ...y.heard]).not.toContain('offer')
  await a.save('lan', { langs, filters: { roles: ['top'] } })
  x.ws.send(JSON.stringify({ t: 'search' }))
  await Promise.all([x.offer, y.offer])
  x.ws.close()
  y.ws.close()
})

test('languages: one in common is enough, and nobody hears about the others', async () => {
  const [a, b, c] = await Promise.all(['lang1', 'lang2', 'lang3'].map(player))
  const [mine] = langs
  const own = async (p: typeof a, langs: string[]) => json(p.save('na', { game: 'tft', role: '', langs }))
  await own(a, [mine, 'es'])
  await own(c, ['es'])
  const got = await own(b, ['en', mine])
  expect(got.search.langs).toEqual(['en', mine])
  expect(got.people.map((p: any) => p.other.langs)).toEqual([[mine]])
  await b.call('/asks', { to: got.people[0].id, at: got.people[0].slots[0] })
  expect([(await a.me()).asks[0].other.langs, (await b.me()).asks[0].other.langs]).toEqual([[mine], [mine]])
  for (const wrong of [[], ['xx'], ['en', 'en'], ['en', 'pt', 'es', 'fr']])
    expect((await b.save('na', { langs: wrong })).status).toBe(400)
})

test('a page from before the deploy changes only what it knows', async () => {
  const a = await player('oldpage')
  const filters = { roles: ['support'], mic: true }
  await a.save('br', { langs: ['fr', 'pt'], filters, week: [{ days: [1], from: 20, to: 23 }] })
  const { search } = await a.found()
  const old = { langs: undefined, week: undefined, filters: undefined, hours: ['wd'] }
  const save = async (lang: string) => (await json(a.save('br', { ...old, lang }))).search
  expect(await save('pt')).toMatchObject({ week: search.week, filters, langs: ['fr', 'pt'] })
  expect((await save('es')).langs).toEqual(['es'])
})
