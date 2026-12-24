import { DurableObject, env } from 'cloudflare:workers'
import { desc } from 'drizzle-orm'
import * as Effect from 'effect/Effect'
import { addAll, route } from 'effect/http/HttpRouter'
import { HttpServerRequest } from 'effect/http/HttpServerRequest'
import { raw, text } from 'effect/http/HttpServerResponse'
import { GAMES, isLang, isRoom, isSetup, lateName, type Mode, MOST_LANGS } from '../shared/games.ts'
import {
  common,
  compare,
  type Fit,
  OFFER_SECONDS,
  pairUp,
  type Room,
  type Seeker,
  sharedLangs,
} from '../shared/match.ts'
import type { ClientMsg, Facts, OfferCard, Seen, ServerMsg } from '../shared/protocol.ts'
import { adult } from './auth.ts'
import { count, type Counted } from './count.ts'
import { db, includes, newId, partner } from './db.ts'
import { factsForOthers, likesOf } from './facts.ts'
import { urlOf } from './http.ts'
import { standing } from './people.ts'
import { MAX_READ, NOTHING, readAll } from './read.ts'
import { duos } from './schema.ts'
import { asked, openSearch } from './search.ts'

export type Join = Seeker & Room & { facts: Facts; hide: boolean; text: string }
type Offer = { id: string; until: number; accepted: boolean; name: string | null }
type State = Join & { offer?: Offer }
const TICK_MS = 5_000
const LONGEST_WAIT_FOR_READING_MS = 8_000
const MOST_MESSAGES = 200

const wanted = (search: Awaited<ReturnType<typeof openSearch>>) => ({
  text: search?.text ?? '',
  filters: search?.filters ?? {},
  platform: search?.platform ?? null,
  ...(search && { langs: search.langs }),
})

export class QueueRoom extends DurableObject<Env> {
  /** Cloudflare clears this when the queue hibernates, and the sentences are then read again. */
  private seen = new Map<`${string}>${string}`, Seen>()
  private reading = new Map<string, number>()
  private heard = new WeakMap<WebSocket, number>()
  private wakesAt = 0
  private fit: Fit = (me, them) => this.seen.get(`${me}>${them}`)?.points ?? 0

  async fetch(req: Request) {
    const join = JSON.parse(decodeURIComponent(req.headers.get('x-join')!)) as Join
    for (const ws of this.live().filter((ws) => this.get(ws).id === join.id)) {
      this.send(ws, { t: 'replaced' })
      this.drop(ws)
    }
    const { 0: client, 1: server } = new WebSocketPair()
    this.ctx.acceptWebSocket(server)
    server.serializeAttachment({ ...join, joinedAt: Date.now() } satisfies State)
    this.counted('join', server)
    await this.tick()
    return new Response(null, { status: 101, webSocket: client })
  }

  count() {
    return this.live().length
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    const me = this.get(ws)
    if (!me) return
    const heard = (this.heard.get(ws) ?? 0) + 1
    this.heard.set(ws, heard)
    if (heard > MOST_MESSAGES) return this.webSocketClose(ws)
    let msg: ClientMsg
    try {
      msg = JSON.parse(String(raw))
    } catch {
      return
    }
    if (msg.t === 'rank') {
      if (me.mode === 'casual' || !Number.isInteger(msg.rank) || !(msg.rank in GAMES[me.game].ranks)) return
      ws.serializeAttachment({ ...me, rank: msg.rank })
      return this.tick()
    }
    if (msg.t === 'search') {
      const saved = wanted(await openSearch(me.id, me.game))
      const now = this.get(ws)
      if (!now) return
      if (now.text !== saved.text) this.forget(me.id)
      ws.serializeAttachment({ ...now, ...saved })
      return this.tick()
    }
    if (!me.offer || me.offer.id !== msg.id) return
    const other = this.partner(ws)
    if (!other) return
    if (msg.t === 'decline') {
      const them = this.get(other)
      ws.serializeAttachment({ ...me, offer: undefined, avoid: [...me.avoid, them.id] })
      other.serializeAttachment({ ...them, offer: undefined, avoid: [...them.avoid, me.id] })
      this.send(ws, { t: 'back' })
      this.send(other, { t: 'back' })
      return this.tick()
    }
    if (msg.t !== 'accept' || me.offer.accepted) return
    const name = me.hide ? lateName(me.game, msg.name ?? '') : null
    if (me.hide && name === null) return
    ws.serializeAttachment({ ...me, offer: { ...me.offer, accepted: true, name } })
    const them = this.get(other)
    if (!them.offer!.accepted) return
    const id = newId()
    const now = Date.now()
    const fit = compare(me, them, this.fit)
    const pair = [ws, other]
    for (const s of pair) this.counted('match', s)
    for (const s of pair) this.release(s)
    try {
      await db.insert(duos).values({
        id,
        a: me.id,
        b: them.id,
        game: me.game,
        server: me.server,
        source: 'queue',
        a_name: name,
        b_name: them.offer!.name,
        fit,
        created_at: now,
        updated_at: now,
      })
      for (const s of pair) this.send(s, { t: 'duo', id })
    } finally {
      for (const s of pair) this.close(s)
    }
    this.announce()
  }

  async webSocketClose(ws: WebSocket) {
    this.counted('leave', ws)
    this.drop(ws)
    await this.tick()
  }

  async webSocketError(ws: WebSocket) {
    await this.webSocketClose(ws)
  }

  async alarm() {
    this.wakesAt = 0
    const now = Date.now()
    const expired = this.live().filter((ws) => {
      const { offer } = this.get(ws)
      return offer && offer.until <= now && !offer.accepted
    })
    for (const ws of expired) {
      this.send(ws, { t: 'removed' })
      this.counted('leave', ws)
      this.drop(ws)
    }
    await this.tick()
  }

  private async tick() {
    const now = Date.now()
    const idle = this.live().filter((ws) => !this.get(ws).offer)
    const bySeeker = new Map(idle.map((ws) => [this.get(ws), ws]))
    const [first] = bySeeker.keys()
    for (const me of bySeeker.keys()) this.read(me, [...bySeeker.keys()])
    const ready = [...bySeeker.keys()].filter((s) => (this.reading.get(s.id) ?? 0) <= now)
    for (const [a, b] of first ? pairUp(first, ready, now, this.fit) : []) {
      const offer = {
        id: newId(),
        until: now + (Number(this.env.OFFER_MS) || OFFER_SECONDS * 1000),
        accepted: false,
        name: null,
      }
      const play = common(first, a, b, now, this.fit)!
      for (const [me, them] of [
        [a, b],
        [b, a],
      ]) {
        const ws = bySeeker.get(me)!
        ws.serializeAttachment({ ...me, offer })
        this.send(ws, { t: 'offer', id: offer.id, until: offer.until, play, other: this.card(me, them) })
      }
    }
    this.announce()
    if (this.wakesAt > now || !this.mayMatchLater()) return
    this.wakesAt = now + TICK_MS
    await this.ctx.storage.setAlarm(this.wakesAt)
  }

  private mayMatchLater() {
    const all = this.live().map((ws) => this.get(ws))
    return all.some((a, i) => a.offer || all.slice(i + 1).some((b) => common(a, a, b, Infinity)))
  }

  private read(me: State, all: State[]) {
    if (!me.text || this.reading.has(me.id)) return
    const fresh = all
      .filter(
        (o) => (o.text || o.said.length) && !this.seen.has(`${me.id}>${o.id}`) && common(me, me, o, Infinity),
      )
      .slice(0, MAX_READ)
    if (!fresh.length) return
    for (const o of fresh) this.seen.set(`${me.id}>${o.id}`, NOTHING)
    this.reading.set(me.id, Date.now() + LONGEST_WAIT_FOR_READING_MS)
    this.ctx.waitUntil(
      Effect.runPromise(readAll(me.id, me.game, me, fresh))
        .then(({ pairs }) => {
          if (this.live().every((ws) => this.get(ws).id !== me.id || this.get(ws).text !== me.text)) return
          fresh.forEach((o, i) => {
            this.seen.set(`${me.id}>${o.id}`, pairs[i].mine)
            if (!this.seen.get(`${o.id}>${me.id}`)?.points) this.seen.set(`${o.id}>${me.id}`, pairs[i].theirs)
          })
        })
        .catch((e) => console.warn('read', String(e)))
        .then(() => {
          this.reading.delete(me.id)
          return this.tick()
        }),
    )
  }

  private forget(id: string) {
    for (const k of this.seen.keys()) if (k.split('>').includes(id)) this.seen.delete(k)
  }

  private card(me: State, them: State): OfferCard {
    const at = (a: State, b: State) => this.seen.get(`${a.id}>${b.id}`) ?? NOTHING
    return {
      rank: them.rank,
      role: them.role,
      mic: them.mic,
      langs: sharedLangs(me, them),
      hidden: them.hide,
      ...asked(at(me, them), at(them, me)),
      ...them.facts,
    }
  }

  private counted(what: Counted, ws: WebSocket) {
    const me = this.get(ws)
    if (!me) return
    const { game, server, mode, joinedAt } = me
    count(what, { game, server, detail: mode, seconds: (Date.now() - joinedAt) / 1000 })
  }

  private announce() {
    const live = this.live()
    const all = live.map((ws) => this.get(ws))
    live.forEach((ws, i) => {
      const n = all.filter((o) => !all[i].avoid.includes(o.id)).length
      this.send(ws, { t: 'count', n })
    })
  }

  private drop(ws: WebSocket) {
    const other = this.partner(ws)
    if (other) {
      other.serializeAttachment({ ...this.get(other), offer: undefined })
      this.send(other, { t: 'back' })
    }
    this.close(ws)
  }

  private release(ws: WebSocket) {
    const id = this.get(ws)?.id
    if (id) this.forget(id)
    ws.serializeAttachment(null)
  }

  private close(ws: WebSocket) {
    this.release(ws)
    try {
      ws.close(1000)
    } catch {}
  }

  private partner(ws: WebSocket) {
    const id = this.get(ws)?.offer?.id
    return id ? this.live().find((o) => o !== ws && this.get(o).offer?.id === id) : undefined
  }

  private live() {
    return this.ctx
      .getWebSockets()
      .filter((ws) => ws.deserializeAttachment() && ws.readyState === WebSocket.OPEN)
  }

  private get(ws: WebSocket) {
    return ws.deserializeAttachment() as State
  }

  private send(ws: WebSocket, msg: ServerMsg) {
    try {
      ws.send(JSON.stringify(msg))
    } catch {}
  }
}

const nearestTo = (zone: string): DurableObjectLocationHint =>
  /Sao_Paulo|Santiago|Bogota/.test(zone)
    ? 'sam'
    : zone.startsWith('America')
      ? 'enam'
      : zone.startsWith('Europe')
        ? 'weur'
        : zone.startsWith('Australia')
          ? 'oc'
          : zone.includes('Dubai')
            ? 'me'
            : 'apac'

export const queueRoutes = addAll([
  route(
    'GET',
    '/api/queue',
    Effect.gen(function* () {
      const { id: uid } = yield* adult
      const request = yield* HttpServerRequest
      if (request.headers.upgrade !== 'websocket') return text('websocket only', { status: 426 })
      const q = Object.fromEntries(urlOf(request).searchParams)
      const { game = '', server = '', role = '' } = q
      if (!isRoom(game, server)) return text('bad request', { status: 400 })
      const mode = q.mode as Mode
      const rank = !q.rank || mode === 'casual' ? null : Number(q.rank)
      const langs = (q.langs ?? '').split(',').filter(isLang).slice(0, MOST_LANGS)
      if (!isSetup(game, mode, rank, role) || !langs.length) return text('bad request', { status: 400 })
      if (yield* Effect.promise(() => standing(uid))) return text('held', { status: 403 })
      const answer = yield* Effect.promise(async () => {
        const met = await db
          .select({ id: partner(duos, uid) })
          .from(duos)
          .where(includes(duos, uid))
          .orderBy(desc(duos.updated_at))
          .limit(100)
        const facts = await factsForOthers(uid)
        const join: Join = {
          id: uid,
          game,
          server,
          mode,
          rank,
          role,
          langs,
          mic: q.mic === '1',
          joinedAt: 0,
          avoid: met.map((r) => r.id),
          facts,
          said: facts.said,
          likes: await likesOf(uid),
          ...wanted(await openSearch(uid, game)),
          hide: q.hide === '1',
        }
        const incoming = request.source as Request
        const headers = new Headers(incoming.headers)
        headers.set('x-join', encodeURIComponent(JSON.stringify(join)))
        return env.QUEUE.getByName(`${game}:${server}`, {
          locationHint: nearestTo(GAMES[game].servers[server]),
        }).fetch(new Request(incoming, { headers }))
      })
      return raw(answer)
    }),
  ),
])
