import { describe, expect, it } from 'bun:test'
import { type Game, GAMES } from '../shared/games.ts'
import type { Lang } from '../shared/games.ts'
import { allowed, changeWords, readWords, tidyText, type Wish } from '../shared/words.ts'
import en from '../src/i18n/en.ts'
import pt from '../src/i18n/pt-BR.ts'

const rank = (game: Game, name: string) => GAMES[game].ranks.indexOf(name)

describe('gender, age, nationality and the like', () => {
  it.each([
    'só mina',
    'só minas',
    'só mulher',
    'somente mulheres',
    'apenas meninas',
    'só guria',
    'quero uma mina',
    'só novinha',
    'só gatinha',
    'só moça',
    'mulherada',
    'só homem',
    'só macho',
    'só mano',
    'só cara',
    'sem mulher',
    'nada de mulher',
    'only girls',
    'girls only',
    'gamer girl',
    'e-girl',
    'egirls',
    'a girl gamer',
    'females only',
    'ladies only',
    'no girls',
    'guys only',
    'dudes only',
    'only men',
    'she/her',
    'trans only',
    '18 a 20 anos',
    '18 to 20',
    '18-25',
    '18+',
    '+18',
    '+ de 18',
    '20yo',
    '21 y/o',
    'in your 20s',
    'mid twenties',
    'over 25',
    'under 30',
    'mais de 30',
    'maior de 18',
    'maiores de idade',
    'maior de idade',
    'de maior',
    'só de maior',
    'minha idade',
    'mesma idade',
    'my age',
    'adults only',
    'só adulto',
    'no kids',
    'sem criança',
    'teens',
    '25 pra cima',
    '30 anos',
    'only brazilians',
    'só br',
    'br only',
    'só brasileiro',
    'no russians',
    'sem gringo',
    'sem argentino',
    'nada de hermano',
    'só nordestino',
    'no turks',
    'mexicans only',
    'christian only',
    'só cristão',
    'só evangélica',
    'no muslims',
    'só hétero',
    'gay',
    'só loira',
    'só gata',
    'cute',
    'white only',
    'sem autista',
    'my own age',
    'around 22',
    'solo chicas',
    'looking for a woman',
    'que não seja criança',
    'sem ser mulher',
  ])('"%s" is taken out and named back', (asked) => {
    const { wishes, refused, about } = readWords('valorant', `calmo, ${asked}, revê as partidas`)
    expect(wishes).toEqual(['calmo', 'revê as partidas'])
    expect(refused.length).toBeGreaterThan(0)
    for (const said of refused) {
      expect(asked).toContain(said)
      expect(about).not.toContain(said)
      expect(allowed(`calmo, ${asked}`)).not.toContain(said)
    }
  })

  it.each([
    'pretty chill',
    'straight to the point',
    'hot streak right now',
    'calls in portuguese',
    'cara tranquilo',
    'chill guy',
    'no ragers',
    'mature',
    'LGBT friendly',
    '3x por semana',
    'elo 1500 no máximo',
    'new to the game',
    'novo no jogo',
    'determinado',
    'me ensina a jogar',
  ])('"%s" is a wish like any other', (said) => {
    const { wishes, refused } = readWords('tft', said)
    expect([wishes.length, refused]).toEqual([1, []])
  })
})

describe('hours', () => {
  const WEEKDAYS = [1, 2, 3, 4, 5]
  const WEEKEND = [0, 6]
  const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6]
  it.each<[string, [number[], number, number][]]>([
    [
      'weekdays after 9pm, weekends 2pm to 2am',
      [
        [WEEKEND, 14, 26],
        [WEEKDAYS, 21, 25],
      ],
    ],
    [
      'seg a sex das 20h à 1h, fim de semana das 14h às 2h',
      [
        [WEEKEND, 14, 26],
        [WEEKDAYS, 20, 25],
      ],
    ],
    ['sex e sáb das 22h às 4h', [[[5, 6], 22, 28]]],
    ['friday 8pm until midnight', [[[5], 20, 24]]],
    ['domingo do meio-dia às 18h', [[[0], 12, 18]]],
    ['depois das 20h', [[EVERY_DAY, 20, 25]]],
    ['das 20 às 23', [[EVERY_DAY, 20, 23]]],
    ['from 20 to 23', [[EVERY_DAY, 20, 23]]],
    ['fds de madrugada', [[WEEKEND, 23, 28]]],
    ['18:00 - 22:00', [[EVERY_DAY, 18, 22]]],
  ])('"%s"', (said, wanted) => {
    const { week, refused } = readWords('lol', said)
    expect(week).toEqual(wanted.map(([days, from, to]) => ({ days, from, to })))
    expect(refused).toEqual([])
  })
})

describe('rank, role, mic, mode and platform', () => {
  const val = (name: string) => rank('valorant', name)
  it.each<[string, [number, number]]>([
    ['Platinum or Diamond', [val('Platinum 1'), val('Diamond 3')]],
    ['ouro a platina 2', [val('Gold 1'), val('Platinum 2')]],
    ['gold 2+', [val('Gold 2'), val('Radiant')]],
    ['prata pra cima', [val('Silver 1'), val('Radiant')]],
    ['gold or lower', [val('Iron 1'), val('Gold 3')]],
    ['dima', [val('Diamond 1'), val('Diamond 3')]],
  ])('"%s" is a range of ranks', (said, ranks) => {
    const { filters, wishes } = readWords('valorant', said)
    expect([filters, wishes]).toEqual([{ ranks }, []])
  })
  it('knows Roman divisions', () => {
    const { filters } = readWords('lol', 'Gold IV to Platinum II')
    expect(filters.ranks).toEqual([rank('lol', 'Gold IV'), rank('lol', 'Platinum II')])
  })

  it.each<[Game, string, object]>([
    ['lol', 'adc or jg, with mic', { filters: { roles: ['jungle', 'bot'], mic: true } }],
    ['lol', 'suporte sem microfone', { filters: { roles: ['support'], mic: false } }],
    ['overwatch', 'healer on pc, comp', { filters: { roles: ['support'] }, platform: 'pc', mode: 'ranked' }],
    [
      'overwatch',
      'tanque no ps5, casual',
      { filters: { roles: ['tank'] }, platform: 'console', mode: 'casual' },
    ],
    ['tft', 'double up', { filters: {}, mode: 'double' }],
    ['valorant', 'on pc', { filters: {}, platform: null }],
  ])('%s: "%s"', (game, said, wanted) => {
    expect(readWords(game, said)).toMatchObject(wanted)
  })

  it('gives the model only what is left after the filters', () => {
    expect(readWords('lol', 'calm, Silver to Diamond, weekdays after 8pm').about).toBe('calm')
  })

  it('does not turn what you say about yourself, or do not want, into a filter', () => {
    const said = readWords('lol', "I'm a gold support looking for a calm adc. I have a mic, no jungle")
    expect(said.filters).toEqual({ roles: ['bot'] })
    expect(readWords('lol', 'sou suporte ouro, procuro jungle').filters).toEqual({ roles: ['jungle'] })
    expect(readWords('overwatch', 'not ranked').mode).toBeNull()
    expect(readWords('overwatch', 'ranqueada ou casual').mode).toBe('any')
    expect(readWords('valorant', 'jogo durante o dia').filters).toEqual({})
  })

  it('reads every rank and role that the page shows, in both languages', () => {
    for (const [game, { ranks, roles }] of Object.entries(GAMES) as [Game, (typeof GAMES)[Game]][])
      for (const { roles: roleNames, tiers } of [en, pt]) {
        for (const role of roles.filter((r) => r !== 'fill'))
          expect(readWords(game, roleNames[role as 'top']).filters, role).toEqual({ roles: [role] })
        for (const tier of new Set(ranks.map((r) => r.split(' ')[0]))) {
          const all = ranks.flatMap((r, i) => (r.split(' ')[0] === tier ? [i] : []))
          expect(readWords(game, tiers[tier] ?? tier).filters, tier).toEqual({
            ranks: [all[0], all.at(-1)!],
          })
        }
      }
  })
})

it('replaces a filter that came from the words, and keeps one that the player set', () => {
  const evenings = [{ days: [1], from: 20, to: 23 }]
  const old = {
    text: 'calm support, Gold',
    filters: { roles: ['support'], ranks: [0, 5] as [number, number], mic: true },
    week: evenings,
    mode: 'any' as const,
    platform: null,
    langs: ['pt' as const],
  }
  const mine = ['fr' as const, 'pt' as const]
  const change = (from: Wish, text: string) => changeWords('lol', from, text, mine)
  const next = change(old, 'calm, ranked')
  expect(next).toEqual({
    text: 'calm, ranked',
    filters: { ranks: [0, 5], mic: true },
    week: evenings,
    mode: 'ranked',
    platform: null,
    langs: ['pt'],
  })
  expect(change(next, 'calm').mode).toBe('any')
  expect(change(old, old.text)).toEqual(old)
  const english = change(next, 'calm, speaks english')
  expect(english.langs).toEqual(['en'])
  expect(change(english, 'calm').langs).toEqual(mine)
})

it.each<[string, Lang[]]>([
  ['fala inglês', ['en']],
  ['suporte que fale inglês ou espanhol', ['en', 'es']],
  ['english speaker', ['en']],
  ['english only, calm', ['en']],
  ['só inglês', ['en']],
  ['call em português', ['pt']],
  ['fala pt-br', ['pt']],
  ['french speaking duo', ['fr']],
  ['speaks german/french', ['fr', 'de']],
  ['russian speaker', ['ru']],
  ['fala turco', ['tr']],
  ['que hable español', ['es']],
  ['speaks korean, japanese or chinese and thai', ['ko', 'ja', 'zh']],
  ['no english', []],
  ['não fala inglês', []],
  ['I speak english', []],
  ['eu falo inglês e português', []],
  ['plays top, calm', []],
])('takes the languages from "%s"', (text, langs) => {
  const got = readWords('lol', text)
  expect([got.langs, got.refused]).toEqual([langs, []])
  if (langs.length) expect(got.about).not.toMatch(/engl|ingl|speak|fal[ae]|hable|fr|russ/i)
})

it.each([
  ['só brasileiro', 'só brasileiro'],
  ['only french', 'only french'],
  ['só francês, calmo', 'só francês'],
  ['korean', 'korean'],
  ['no russians', 'no russians'],
  ['duo alemão', 'alemão'],
  ['only portugueses', 'only portugueses'],
  ['ingleses', 'ingleses'],
])('refuses the nationality in "%s"', (text, said) => {
  const { langs, refused, about } = readWords('lol', text)
  expect([langs, refused]).toEqual([[], [said]])
  expect(about).not.toContain(said)
})

it('takes the language and refuses the nationality of one sentence', () => {
  expect(readWords('lol', 'só brasileiro que fale inglês')).toMatchObject({
    langs: ['en'],
    refused: ['só brasileiro'],
    wishes: [],
  })
})

it('keeps the line breaks of a sentence and reads each line as its own wish', () => {
  const text = tidyText('  calm  \r\n\n\n\n plays smokes\nno mic ')
  expect(text).toBe('calm\n\nplays smokes\nno mic')
  const { wishes, filters } = readWords('valorant', text)
  expect(wishes).toEqual(['calm', 'plays smokes'])
  expect(filters.mic).toBe(false)
})
