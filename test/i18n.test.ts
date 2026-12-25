import { expect, it } from 'bun:test'
import { GAMES } from '../shared/games.ts'
import { DISCORD_URL } from '../src/home/discord.ts'
import changelog, { dayName, type Entry, liveDays } from '../src/i18n/changelog.ts'
import en from '../src/i18n/en.ts'
import legalEn from '../src/i18n/legal.en.ts'
import legalPt from '../src/i18n/legal.pt-BR.ts'
import pt from '../src/i18n/pt-BR.ts'

const shape = (x: unknown): unknown =>
  typeof x === 'object' && x
    ? Object.fromEntries(
        Object.entries(x)
          .filter(([k]) => k !== 'tiers')
          .map(([k, v]) => [k, shape(v)]),
      )
    : typeof x
const functions = (x: object, path = ''): [string, (...a: unknown[]) => string][] =>
  Object.entries(x).flatMap(([k, v]) =>
    typeof v === 'function' ? [[path + k, v]] : typeof v === 'object' ? functions(v, `${path}${k}.`) : [],
  ) as never
const all = Object.values(GAMES)

it('has the same texts in both languages', () => {
  expect(shape(pt)).toEqual(shape(en))
  expect(shape(legalPt)).toEqual(shape(legalEn))
})

it('uses the same values in a text in both languages', () => {
  const args = ['<a>', '<b>']
  const used = (texts: object) =>
    Object.fromEntries(
      functions(texts).map(([name, text]) => [name, args.filter((a) => text(...args).includes(a))]),
    )
  expect(used(pt)).toEqual(used(en))
})

it('names every server, role and rank in both languages', () => {
  for (const { servers, roles } of all)
    for (const m of [en, pt]) {
      expect(Object.keys(m.servers)).toEqual(expect.arrayContaining(Object.keys(servers)))
      expect(Object.keys(m.roles)).toEqual(expect.arrayContaining([...roles]))
    }
  const words = new Set(
    all.flatMap((g) => g.ranks.flatMap((r) => r.match(/[A-Z][a-z]+|LP|under|over/g) ?? [])),
  )
  expect([...words].filter((w) => !pt.tiers[w])).toEqual(['Bronze'])
})

const texts = (x: unknown): string[] => {
  if (typeof x === 'string') return [x]
  if (typeof x === 'function') return [String(x)]
  return typeof x === 'object' && x ? Object.values(x).flatMap(texts) : []
}
it('says on the privacy page that the browser remembers the answer to the Discord invite', () => {
  if (!DISCORD_URL) return
  for (const legal of [legalEn, legalPt])
    expect(texts(legal).join()).toMatch(/invite to our Discord|convite do nosso Discord/)
})

it('says on the privacy page that a report marked as evidence stays when its sender deletes the account', () => {
  expect(texts(legalEn.privacy).join()).toMatch(/Two kinds stay.*marked as evidence/)
  expect(texts(legalPt.privacy).join()).toMatch(/Dois tipos ficam.*marcamos como prova/)
})

it('gives every entry of the changelog its own id, a real date or none, and short texts', () => {
  const ids = changelog.map(({ id }) => id)
  expect(new Set(ids).size).toBe(ids.length)
  expect(ids.filter((id) => !/^[a-z]+(-[a-z]+)*$/.test(id))).toEqual([])
  const dates = changelog.flatMap(({ date }) => date ?? [])
  expect(dates.filter((d) => new Date(d).toISOString().slice(0, 10) !== d)).toEqual([])
  const said = changelog.flatMap(({ title, text }) => [...Object.values(title), ...Object.values(text)])
  expect(said.filter((s) => !s.trim() || s.split(' ').length > 45)).toEqual([])
})

it('shows the newest day of the changelog first and leaves out what is not live', () => {
  const entry = (id: string, date: string | null): Entry => ({ ...changelog[0], id, date })
  const days = liveDays([entry('a', '2026-12-25'), entry('b', null), entry('c', '2027-01-02')])
  expect(days.map(([date, entries]) => [date, ...entries.map(({ id }) => id)])).toEqual([
    ['2027-01-02', 'c'],
    ['2026-12-25', 'a'],
  ])
  expect(dayName('2026-12-25', 'en')).toBe('25 December 2026')
  expect(dayName('2026-12-25', 'pt-BR')).toBe('25 de dezembro de 2026')
})

const BANNED = {
  'the disc is not money, because Riot forbids crypto': /\b(coins?|tokens?|crypto|moedas?|fichas?|cripto)\b/i,
  'two players decide after every game, not after three':
    /\b(three|3) (games|matches)\b|\b(três|3) (jogos|partidas)\b/i,
  'dashes are not our punctuation': /[–—]/,
}

it.each(Object.entries(BANNED))('%s', (_, banned) => {
  expect(texts([en, pt, legalEn, legalPt, changelog]).filter((t) => banned.test(t))).toEqual([])
})
