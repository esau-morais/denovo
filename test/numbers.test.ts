/// <reference types="node" />
import { beforeAll, expect, it } from 'bun:test'
import { DatabaseSync } from 'node:sqlite'
import { QUESTIONS } from '../scripts/questions.ts'
import { migrations } from './d1.ts'

const db = new DatabaseSync(':memory:')
const HOUR = 3_600_000
const NOW = Date.now()
const ago = (hours: number) => NOW - hours * HOUR
const ask = (part: string) =>
  db
    .prepare(Object.entries(QUESTIONS).find(([q]) => q.includes(part))![1])
    .all()
    .map((r) => ({ ...r }))
const add = (table: string, row: Record<string, string | number | null>) =>
  db
    .prepare(
      `INSERT INTO ${table} (${Object.keys(row).join()}) VALUES (${Object.keys(row)
        .map(() => '?')
        .join()})`,
    )
    .run(...Object.values(row))

const user = (id: string, hours: number, adult = true, seen = hours) =>
  add('users', {
    id,
    provider: 'dev',
    provider_id: id,
    handle: id,
    created_at: ago(hours),
    adult_at: adult ? ago(hours) : null,
    seen_at: ago(seen),
  })
const duo = (
  id: string,
  a: string,
  b: string,
  source: string,
  hours: number,
  session = 1,
  status = 'playing',
) =>
  add('duos', {
    id,
    a,
    b,
    game: 'valorant',
    server: 'br',
    source,
    status,
    session,
    created_at: ago(hours),
    updated_at: ago(hours),
  })
const answer = (
  duo_id: string,
  session: number,
  user_id: string,
  about: string,
  again: 0 | 1,
  hours: number,
) => add('answers', { duo_id, session, user_id, about, again, created_at: ago(hours) })
const search = (id: string, user_id: string, over: Record<string, string | number | null> = {}) =>
  add('searches', {
    id,
    user_id,
    game: 'valorant',
    server: 'br',
    mode: 'ranked',
    rank: 10,
    role: '',
    lang: 'pt',
    mic: 1,
    hide: 0,
    text: 'x',
    hours: '["we"]',
    tz: 'America/Sao_Paulo',
    expires_at: NOW + 24 * HOUR,
    seen_at: ago(1),
    ...over,
  })
const request = (id: string, a: string, b: string, status: string, hours: number, until: number) =>
  add('asks', {
    id,
    a,
    b,
    game: 'valorant',
    server: 'br',
    play: 'ranked',
    at: NOW,
    turn: b,
    status,
    until,
    created_at: ago(hours),
  })

beforeAll(() => {
  for (const sql of migrations) db.exec(sql)
  user('a', 24 * 20, true, 24 * 20)
  user('b', 24 * 20, true, 24 * 20)
  user('c', 24 * 20, true, 24 * 20)
  user('d', 30)
  user('e', 30, false)
  duo('q', 'a', 'b', 'queue', 24 * 19, 3, 'kept')
  for (const s of [1, 2])
    for (const [x, y] of [
      ['a', 'b'],
      ['b', 'a'],
    ])
      answer('q', s, x, y, 1, 24 * 5)
  duo('s', 'c', 'd', 'search', 28)
  answer('s', 1, 'c', 'd', 1, 27)
  answer('s', 1, 'd', 'c', 0, 27)
  request('r1', 'c', 'd', 'yes', 30, ago(1))
  request('r2', 'a', 'd', 'open', 80, ago(8))
  request('r3', 'a', 'c', 'open', 1, NOW + 5 * HOUR)
  request('r4', 'b', 'c', 'no', 9, ago(2))
  add('push', { endpoint: 'x', user_id: 'c', created_at: ago(5) })
  search('1', 'a')
  search('2', 'b', { rank: 20 })
  search('3', 'c', { lang: 'en', langs: '["en","pt"]', hours: '[]' })
  search('4', 'd', { server: 'kr', hours: '["we","el"]' })
  search('5', 'e', { mode: 'casual', rank: null, lang: 'en' })
})

it('answers from made-up rows', () => {
  const funnel = ask('how far')
  expect(funnel.map(({ day: _, ...r }) => r)).toEqual([
    { accounts: 2, adults: 1, with_a_duo: 1, with_two_yeses: 0 },
    { accounts: 3, adults: 3, with_a_duo: 3, with_two_yeses: 2 },
  ])
  expect(ask('Pairs by').map(({ hour: _, ...r }) => r)).toEqual(
    expect.arrayContaining([
      { game: 'valorant', server: 'br', live_queue: 1, search: 0, invites: 0 },
      { game: 'valorant', server: 'br', live_queue: 0, search: 1, invites: 0 },
    ]),
  )
  expect(ask('say they play')[0]).toMatchObject({
    server: 'br',
    any_time: 1,
    weekday_day: 0,
    weekday_evening: 3,
    weekend_night: 0,
    searches: 4,
  })
  expect(ask('leaves an open search')).toEqual([
    {
      game: 'valorant',
      server: 'br',
      searches: 4,
      nobody_on_the_server: 0,
      lost_by_language: 0,
      lost_by_mode: 1,
      lost_by_rank: 1,
      someone_left: 2,
    },
    {
      game: 'valorant',
      server: 'kr',
      searches: 1,
      nobody_on_the_server: 1,
      lost_by_language: 0,
      lost_by_mode: 0,
      lost_by_rank: 0,
      someone_left: 0,
    },
  ])
  expect(ask('How long until')).toEqual([{ game: 'valorant', pairs: 1, median_hours: 2 }])
  expect(ask('Requests that')).toEqual([
    { has_notifications: 0, requests: 2, answered: 1, ran_out: 1 },
    { has_notifications: 1, requests: 1, answered: 1, ran_out: 0 },
  ])
  expect(ask('Do pairs last')).toEqual(
    expect.arrayContaining([
      {
        source: 'queue',
        game: 'valorant',
        pairs: 1,
        both_answered: 1,
        two_yeses: 1,
        played_again: 1,
        played_three_times: 1,
      },
      {
        source: 'search',
        game: 'valorant',
        pairs: 1,
        both_answered: 1,
        two_yeses: 0,
        played_again: 0,
        played_three_times: 0,
      },
    ]),
  )
  expect(ask('first duo')).toEqual(
    expect.arrayContaining([
      { first: 'queue', accounts: 2 },
      { first: 'search', accounts: 2 },
      { first: 'no duo yet', accounts: 1 },
    ]),
  )
  expect(ask('a week or more')).toMatchObject([{ accounts: 3, came_back: 3 }])
})

it('returns no name, sentence or account ID', () => {
  for (const sql of Object.values(QUESTIONS)) {
    const text = JSON.stringify(db.prepare(sql).all())
    expect(text).not.toMatch(/"(id|user_id|handle|text|a|b)":/)
  }
})
