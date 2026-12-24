import { ALL_DAYS, FIRST_HOUR, LAST_HOUR, type Span, tidy } from './time.ts'

const DAYS: [RegExp, number[]][] = [
  [/\b(every ?day|daily|all week|any day|todo(?:s os)? dias?|sempre)\b/gi, ALL_DAYS],
  [
    /\b(week ?days?|week ?nights?|mon(?:day)? (?:to|-) fri(?:day)?|during the week|dias? de semana|durante a semana|seg(?:unda)?(?:-feira)? a sex(?:ta)?(?:-feira)?)\b/gi,
    [1, 2, 3, 4, 5],
  ],
  [/\b(week ?ends?|fi(?:m|ns) de semana|fds)\b/gi, [0, 6]],
  [/\b(sun(?:day)?s?|domingos?|dom)\b/gi, [0]],
  [/\b(mon(?:day)?s?|segundas?(?:-feira)?|seg)\b/gi, [1]],
  [/\b(tue(?:s|sday)?s?|ter[cç]as?(?:-feira)?|ter)\b/gi, [2]],
  [/\b(wed(?:nesday)?s?|quartas?(?:-feira)?|qua)\b/gi, [3]],
  [/\b(thu(?:rs|rsday)?s?|quintas?(?:-feira)?|qui)\b/gi, [4]],
  [/\b(fri(?:day)?s?|sextas?(?:-feira)?|sex)\b/gi, [5]],
  [/(?<![\p{L}])(sat(?:urday)?s?|s[aá]bados?|s[aá]b)(?![\p{L}])/giu, [6]],
]

const PARTS: [RegExp, number, number][] = [
  [/\b(until late|till late|at[eé] tarde)\b/gi, 18, 27],
  [/\b(all day|o dia todo|dia inteiro|qualquer hora|any ?time)\b/gi, 8, 25],
  [/(?<![\p{L}])(mornings?|(?:de |pela )?manh[aã]s?)(?![\p{L}])/giu, 8, 12],
  [/\b(late afternoons?|fim da tarde)\b/gi, 16, 19],
  [/\b(afternoons?|(?:[aà]|de) ?tardes?|tardes?)\b/gi, 12, 18],
  [/\b(late nights?|late|after midnight|(?:de )?madrugadas?)\b/gi, 23, 28],
  [/\b(evenings?|(?:[aà]|de) ?noites?|noites?)\b/gi, 18, 23],
  [/\b(nights?)\b/gi, 20, 25],
]

const CLOCK = '(\\d{1,2})(?::(\\d\\d)|h(\\d\\d)?)?\\s*(am|pm|hrs?)?'
const RANGE = new RegExp(
  `\\b(?:from |between |das? |entre )?(?:as |às )?${CLOCK}\\s*(?:-|to|until|till|and|a|às|as|à|até|ate|e)\\s*(?:as |às |à )?${CLOCK}(?![\\d+])`,
  'gi',
)
const AFTER = new RegExp(
  `\\b(?:after|from|past|depois d[ae]s?|a partir d[ae]s?|ap[oó]s)\\s*(?:as |às )?${CLOCK}(?!\\d)`,
  'gi',
)
const BEFORE = new RegExp(
  `\\b(?:before|until|till|antes d[ae]s?|at[eé])\\s*(?:as |às )?${CLOCK}(?!\\d)`,
  'gi',
)
const EXCEPT = /(?<![\p{L}])(except|but not|not|menos|exceto)(?![\p{L}])/iu
const BEFORE_DAY =
  /(?:\s(?:and|but|e|mas)\s+)(?=(?:on |at |nos? |aos? )?(?:week|fim|fins|fds|s[aá]b|dom|sat|sun))/i
const hasClock = (s: string) =>
  /\d\s*(am|pm|h)|\d:\d\d|\b(after|before|from|past|until|between|depois|antes|partir|ap[oó]s|at[eé]|das|entre)\b/i.test(
    s,
  )

const to24 = (hour: number, half: string | undefined) => {
  const h = hour % 24
  if (half?.toLowerCase() === 'pm') return h < 12 ? h + 12 : h
  return half?.toLowerCase() === 'am' && h === 12 ? 0 : h
}
const onDay = (hour: number) => (hour < FIRST_HOUR ? hour + 24 : hour)

const JOINING =
  /(?<![\p{L}])(and|or|on|in|the|at|i|play|usually|around|e|ou|na|no|nas|nos|aos?|de|das?|[aà]s?|eu|jogo|costumo jogar)(?![\p{L}])/giu

export type SaidWeek = { spans: Span[]; rest: string }

type Times = { from: number; to: number }[]

function readClause(clause: string) {
  let rest = ` ${clause} `
  const days = new Set<number>()
  const times: Times = []
  const add = (from: number, to: number) => {
    const start = onDay(from)
    const end = to <= start ? to + 24 : to
    times.push({ from: start, to: Math.min(LAST_HOUR, Math.max(start + 1, end)) })
    return ' '
  }
  for (const [words, list] of DAYS)
    rest = rest.replace(words, () => {
      for (const d of list) days.add(d)
      return ' '
    })
  rest = rest.replace(RANGE, (all, h1, _m1, _s1, half1, h2, _m2, _s2, half2) => {
    if (!hasClock(all) || Number(h1) > 24 || Number(h2) > 24) return all
    return add(to24(Number(h1), half1 ?? half2), to24(Number(h2), half2) || 24)
  })
  rest = rest.replace(AFTER, (all, h, _m, _s, half) => {
    if (Number(h) > 24) return all
    const from = onDay(to24(Number(h), half))
    return add(from, Math.max(25, from + 3))
  })
  rest = rest.replace(BEFORE, (all, h, _m, _s, half) =>
    Number(h) > 24 ? all : add(8, Math.max(9, onDay(to24(Number(h), half)))),
  )
  for (const [words, from, to] of PARTS) rest = rest.replace(words, () => add(from, to))
  if (days.size || times.length) rest = rest.replace(JOINING, ' ')
  return { days: [...days], times, rest: rest.replace(/\s+/g, ' ').trim() }
}

/** Reads "weekdays after 9pm, sat afternoon" in English and Portuguese. Two plain numbers may be an age, so they stay. */
export function sayWeek(said: string): SaidWeek {
  const text = said
    .replace(/(?<!after )\b(midnight|meia[- ]noite)\b/gi, '24:00')
    .replace(/\b(noon|midday|meio[- ]dia)\b/gi, '12:00')
  let spans: Span[] = []
  const left: string[] = []
  let waiting: number[] = []
  let last: number[] = []
  const put = (days: number[], times: Times) => {
    for (const t of times) spans.push({ days, ...t })
    last = days
  }
  for (const clause of text.split(/[,;.\n]+/)) {
    let before: Times = []
    for (const part of clause.split(BEFORE_DAY)) {
      const { days, times, rest } = readClause(part)
      left.push(days.length ? rest.replace(EXCEPT, ' ').trim() : rest)
      if (days.length && EXCEPT.test(part))
        spans = spans.map((s) => ({ ...s, days: s.days.filter((d) => !days.includes(d)) }))
      else if (times.length) {
        const on = [...waiting, ...days]
        put(on.length ? on : last.length ? last : ALL_DAYS, times)
        before = times
        waiting = []
      } else waiting.push(...days)
    }
    if (waiting.length && before.length) {
      put(waiting, before)
      waiting = []
    }
  }
  if (waiting.length) spans.push({ days: waiting, from: 8, to: 25 })
  return { spans: tidy(spans), rest: left.filter(Boolean).join(', ') }
}
