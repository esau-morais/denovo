import { afterAll, beforeAll, expect, it } from 'bun:test'
import { env } from 'cloudflare:workers'
import worker from '../worker/index.ts'

const SITE = 'https://denovo.test'

beforeAll(() => {
  Object.assign(env, {
    STYLE_LIMIT: { limit: async () => ({ success: true }) },
    AI: {
      run: async () => {
        throw new Error('4006: you have used up your daily free allocation')
      },
    },
  })
})
afterAll(() => {
  Object.assign(env, { DEV_LOGIN: undefined })
})

async function player(handle: string) {
  Object.assign(env, { DEV_LOGIN: '1' })
  const login = await worker.fetch(new Request(`${SITE}/auth/login?as=${handle}`))
  Object.assign(env, { DEV_LOGIN: undefined })
  const cookie = login.headers.getSetCookie()[0].split(';')[0]
  const call = async (method: string, path: string, body?: object) => {
    const init = { method, headers: { cookie, origin: SITE }, body: body && JSON.stringify(body) }
    const answer = await worker.fetch(new Request(`${SITE}/api${path}`, init))
    return { status: answer.status, body: (await answer.json()) as any }
  }
  const search = (text: string) =>
    call('PUT', '/search', {
      game: 'lol',
      server: 'br',
      mode: 'casual',
      rank: null,
      role: 'fill',
      langs: ['pt'],
      text,
      tz: 'America/Sao_Paulo',
    })
  return { call, search }
}

it('finds players and lets one ask another when the model has no allowance left', async () => {
  const [a, b] = [await player('no-model-a'), await player('no-model-b')]
  expect((await a.search('calm, plays support')).status).toBe(200)
  const found = await b.search('calm, reviews games')
  expect(found.status).toBe(200)
  const [person] = found.body.people
  expect(person.other.yes).toEqual([])
  const asked = await b.call('POST', '/asks', { to: person.id, at: person.slots[0] })
  expect(asked.status).toBe(200)
  expect((await a.call('GET', '/me')).body.asks).toHaveLength(1)
})
