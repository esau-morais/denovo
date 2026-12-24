import { env } from 'cloudflare:workers'
import * as Data from 'effect/Data'
import * as Effect from 'effect/Effect'
import * as Schema from 'effect/Schema'

export class AiFailed extends Data.TaggedError('AiFailed')<{ message: string }> {}

/** Workers AI models answer in `response` or, like OpenAI, in `choices`. */
const Answer = Schema.Struct({
  response: Schema.optional(Schema.Unknown),
  choices: Schema.optional(
    Schema.Array(Schema.Struct({ message: Schema.Struct({ content: Schema.NullOr(Schema.String) }) })),
  ),
})

export const askModelOnce = (model: string, question: object) =>
  Effect.tryPromise({
    try: () => env.AI.run(model as keyof AiModels, question as never),
    catch: (cause) => new AiFailed({ message: String(cause) }),
  }).pipe(
    Effect.timeout('20 seconds'),
    Effect.flatMap(Schema.decodeUnknownEffect(Answer)),
    Effect.map(({ response, choices }) => choices?.[0]?.message.content ?? response),
  )

export const jsonIn = (answer: unknown): unknown =>
  typeof answer === 'string'
    ? JSON.parse(answer.slice(answer.indexOf('{'), answer.lastIndexOf('}') + 1))
    : answer
