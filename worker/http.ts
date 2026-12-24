import { waitUntil } from 'cloudflare:workers'
import * as Data from 'effect/Data'
import * as Effect from 'effect/Effect'
import * as HttpServerRequest from 'effect/http/HttpServerRequest'
import * as HttpServerRespondable from 'effect/http/HttpServerRespondable'
import { jsonUnsafe as json } from 'effect/http/HttpServerResponse'
import type * as Schema from 'effect/Schema'

type Reason =
  | 'act'
  | 'age'
  | 'contact'
  | 'date'
  | 'duo'
  | 'endpoint'
  | 'expired'
  | 'gone'
  | 'held'
  | 'hours'
  | 'login'
  | 'many'
  | 'message'
  | 'missing'
  | 'name'
  | 'origin'
  | 'report'
  | 'room'
  | 'search'
  | 'slow'
  | 'time'
type Status = 400 | 401 | 403 | 404 | 409 | 429

export class Refused extends Data.TaggedError('Refused')<{ reason: Reason; status: Status }> {
  constructor(reason: Reason, status: Status) {
    super({ reason, status })
  }
  [HttpServerRespondable.symbol]() {
    return Effect.succeed(json({ error: this.reason }, { status: this.status }))
  }
}

export const ok = json({ ok: true })

export const bodyOf = <A>(schema: Schema.ConstraintDecoder<A>, reason: Reason, status: Status = 400) =>
  Effect.mapError(HttpServerRequest.schemaBodyJson(schema), () => new Refused(reason, status))

export const urlOf = (request: HttpServerRequest.HttpServerRequest) =>
  new URL((request.source as Request).url)

export const inBackground = (work: Effect.Effect<unknown, unknown>) =>
  Effect.sync(() => waitUntil(Effect.runPromise(work)))

class NoAnswer extends Data.TaggedError('NoAnswer')<{ cause: unknown }> {}

export const fetchOutside = (url: string, init: RequestInit) =>
  Effect.tryPromise({
    try: async (signal) => {
      const answer = await fetch(url, { ...init, signal })
      if (answer.status >= 500) throw answer.status
      return answer
    },
    catch: (cause) => new NoAnswer({ cause }),
  }).pipe(Effect.timeout('5 seconds'), Effect.retry({ times: 1 }))
