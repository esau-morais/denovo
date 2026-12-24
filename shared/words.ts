import { type Game, GAMES, hasPlatforms, type Lang, type Mode, MOST_LANGS, type Platform } from './games.ts'
import type { Filters } from './match.ts'
import { sayWeek } from './sayWeek.ts'
import type { Span } from './time.ts'

export type Wish = {
  text: string
  week: Span[]
  filters: Filters
  mode: Mode
  platform: Platform | null
  langs: Lang[]
}
export type Understood = {
  week: Span[]
  filters: Filters
  mode: Mode | null
  platform: Platform | null
  langs: Lang[]
  about: string
  wishes: string[]
  refused: string[]
}

const word = (words: string, flags = 'giu') =>
  new RegExp(`(?<![\\p{L}\\d])(?:${words})(?![\\p{L}\\d])`, flags)
const ONLY = '(?:only|just|solo|no|not|an?|s[oó]|somente|apenas|sem|nada de|uma?)'
const group = (words: string) => word(`(?:${ONLY} )?(?:${words})(?: (?:only|apenas))?`)
const alone = (words: string) =>
  word(`${ONLY} (?:${words})|(?:${words}) (?:only|apenas)|(?:${words})(?=\\s*(?:$|[,;.]))`)
const AGE = "(?:years?(?: old)?|y/?o|anos|'?s)"

/** What the rules refuse in any sentence. The model names the rest, in every language. */
const REFUSED = [
  group(
    'e-?girls?|e-?kittens?|(?:gamer )?girls?(?: gamers?)?|girlies|females?|fem|wom[ae]n|lad(?:y|ies)|gals?|chicks?|she/her|he/him|males?|meninas?|garotas?|mulher(?:es)?|mulherada|minas?|gurias?|novinhas?|gatinhas?|mo[cç]as?|homens?|homem|machos?|chicas?|mujer(?:es)?|hombres?|feminin[oa]|masculin[oa]|namorad[oa]',
  ),
  word(
    `${ONLY} (?:guys?|dudes?|boys?|m[ae]n|caras?|garotos?|meninos?|manos?)|(?:guys?|dudes?|boys?|m[ae]n) only`,
  ),
  word('(?:in )?(?:your |their |my |early |mid |late )*(?:\\d0s|twenties|thirties|forties)'),
  word(
    `(?<!(?:from|between|after|das?|entre|dos?) )\\d\\d ?(?:to|-|a|até) ?\\d\\d ?${AGE}?(?!\\s*(?:h|am|pm|:))`,
  ),
  word(
    `(?:aged? |idade |entre |around |uns )\\d\\d(?: ?(?:to|-|a|e|and) ?\\d\\d)?(?: ${AGE})?(?! ?(?:h|am|pm|:|lp|pdl))`,
  ),
  /(?<![\p{L}\d])(?:\d\d ?\+(?!\p{L})|\+ ?(?:de )?\d\d(?!\d))/giu,
  word(
    `(?:over|under|above|below|older than|younger than|acima de|abaixo de|mais de|menos de|maior(?:es)? de|menor(?:es)? de) \\d\\d(?: ?${AGE})?(?! ?(?:lp|pdl))`,
  ),
  word(`\\d\\d ?${AGE}(?: (?:pra|para) cima)?|\\d\\d (?:pra|para) cima`),
  word(
    `(?:${ONLY} )?(?:de maior|(?:de )?maior(?:es)? de idade|(?:de )?menor(?:es)? de idade|adults?|adult[oa]s?|kids?|child(?:ren)?|minors?|teen(?:ager)?s?|crian[cç]as?|adolescentes?|(?:my own|my|same|minha|mesma) (?:age|idade))(?: only)?`,
  ),
  group(
    'brazilians?|americans?|argentin(?:ian|e|o|a)s?|mexican[oa]?s?|canadians?|colombian[oa]?s?|chilean[oa]?s?|chilen[oa]s?|peruvians?|peruan[oa]s?|venezuelan[oa]?s?|uruguai[oa]s?|french|germans?|turkish|poles|koreans?|japanese|chinese|thais?|vietnamese|indonesians?|italians?|swedish|swedes?|dutch|british|brits?|english(?:m[ae]n|wom[ae]n)|spaniards?|franc[eê]s(?:es|as?)?|alem(?:[aã]o|[aã]es|[aã]s?)|ingles[ae]s|inglesa|espanh(?:[oó]is|olas?)|portugues(?:es|as?)|polon[eê]s(?:es|as?)?|corean[oa]s?|japon[eê]s(?:es|as?)?|chin[eê]s(?:es|as?)?|italian[oa]s?|paraguai[oa]s?|bolivian[oa]?s?|russians?|ukrainians?|romanians?|turks?|arabs?|indians?|pakistanis?|filipin[oa]s?|asians?|africans?|europeans?|brasileir[oa]s?|american[oa]s?|estrangeir[oa]s?|russ[oa]s?|turc[oa]s?|asi[aá]tic[oa]s?|african[oa]s?|europe(?:u|ia)s?|gring[oa]s?|hermanos?|portugas?|nordestin[oa]s?|baian[oa]s?|paulistas?|cariocas?|latin[oa]s?',
  ),
  word(`${ONLY} br|br only|br apenas`),
  group(
    'christians?|catholics?|muslims?|jews?|jewish|hindus?|atheists?|crist[aã]os?|crist[aã]s?|cat[oó]lic[oa]s?|evang[eé]lic[oa]s?|crentes?|mu[cç]ulman[oa]s?|judeus?|judias?|ateus?',
  ),
  group(
    'gays?|lesbians?|l[eé]sbicas?|bisexuals?|bissexua(?:l|is)|heteros?|h[eé]teros?|heterosexuals?|trans(?:gender)?|lgbt\\w*(?! friendly)|autis(?:ts?|tas?|tic)|disabled|deficientes?|depressed|depressiv[oa]s?|adhd|tdah',
  ),
  group(
    'whites?|blacks?|branc[oa]s?|negr[oa]s?|loir[oa]s?|moren[oa]s?|ruiv[oa]s?|blondes?|bonit[oa]s?|cute|gat[oa]s?',
  ),
  alone('straight|hot|pretty|sexy|bi'),
]

const NOT =
  "(?<!(?<!\\p{L})(?:no|not|non|don't want|sem|menos|except|exceto|não|nao|não quero)(?: an?| um)? )"

const SPOKEN: Record<Lang, string> = {
  en: 'english|ingl[eê]s|eng',
  pt: 'portuguese|portugu[eê]s|pt-?br',
  es: 'spanish|espanhol|espa[nñ]ol|castellano',
  fr: 'french|franc[eê]s|français',
  de: 'german|alem[aã]o|alemán|deutsch',
  tr: 'turkish|turco|türkçe',
  ru: 'russian|russo|ruso|русский',
  pl: 'polish|polon[eê]s|polaco|polski',
  ar: 'arabic|[aá]rabe',
  ko: 'korean|coreano',
  ja: 'japanese|japon[eê]s',
  zh: 'chinese|mandarin|mandarim|chin[eê]s',
  th: 'thai|tailand[eê]s',
  vi: 'vietnamese|vietnamita',
  id: 'indonesian|indon[eé]si[oa]|bahasa',
}
const listOf = (words: string) => `(?:${words})(?:(?:\\s*[,/&+]\\s*| (?:and|or|e|ou|y|o) )(?:${words}))*`
const ANY_LANG = listOf(Object.values(SPOKEN).join('|'))
const SPEAKING = '(?:speak(?:s|ing)?|fluent(?: in)?|fal(?:a|e|ar|am|em|ando)|habl(?:a|e|ar|an|en)|in|em)'
const I_SPEAK = word(`(?:eu )?(?:falo|hablo|i(?: can| also)? speak) (?:[\\p{L}]+ ){0,2}?${ANY_LANG}`)
/** "French" alone may be a nationality, so it needs "speaks" or "speaker" next to it. These do not. */
const LANG_ALONE = listOf([SPOKEN.en, SPOKEN.pt, SPOKEN.es, 'arabic|mandarin|mandarim'].join('|'))
const THEY_SPEAK = [
  `${SPEAKING} (?:(?:only|just|good|fluent|some|s[oó]|bem|bom|um pouco de) )?${ANY_LANG}(?: (?:only|too|também|speakers?|speaking))?`,
  `(?:(?:only|just|native|fluent|s[oó]) )?${ANY_LANG}[- ](?:speakers?|speaking)(?: only)?`,
  `(?<!${SPEAKING} )(?:(?:only|just|s[oó]|apenas) )?${LANG_ALONE}(?: only)?`,
].map((x) => word(`${NOT}${x}`))

function takeLangs(text: string) {
  const langs = new Set<Lang>()
  const aboutMe: string[] = []
  let rest = text.replace(I_SPEAK, (said) => {
    aboutMe.push(said.trim())
    return ' '
  })
  for (const cue of THEY_SPEAK)
    rest = rest.replace(cue, (said) => {
      for (const [lang, names] of Object.entries(SPOKEN)) if (word(names).test(said)) langs.add(lang as Lang)
      return ' '
    })
  return { langs: [...langs].slice(0, MOST_LANGS), aboutMe, rest }
}

function refuse(text: string) {
  const refused: string[] = []
  let rest = text
  for (const bad of REFUSED)
    rest = rest.replace(bad, (said) => {
      refused.push(said.trim())
      return ' '
    })
  return { refused, rest }
}
export const tidyText = (text: string) =>
  text
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
export const allowed = (text: string) => refuse(text).rest.replace(/\s+/g, ' ').trim()

const TIERS: Record<string, string> = {
  Iron: 'iron|ferro',
  Bronze: 'bronze',
  Silver: 'silver|prata',
  Gold: 'gold|ouro',
  Platinum: 'platinum|plat|platina',
  Emerald: 'emerald|esmeralda|esme',
  Diamond: 'diamond|diamante|dima|dia(?= ?\\d)',
  Ascendant: 'ascendant|ascendente|asc',
  Immortal: 'immortal|imortal|immo?',
  Radiant: 'radiant|radiante',
  Master: 'master|mestre',
  Grandmaster: 'grandmaster|gr[aã]o[- ]mestre|gm',
  Challenger: 'challenger|desafiante|chall',
  Champion: 'champion|campe[aã]o',
}
const ROLES: Record<string, string> = {
  top: 'top(?: lane)?|topo',
  jungle: 'jungler?|jg|selva|ca[cç]ador',
  mid: 'mid(?: lane)?|meio',
  bot: 'bot(?: lane)?|adc|atirador',
  support: 'support|supp?|suporte|healer|curandeiro',
  tank: 'tank|tanque',
  damage: 'damage|dps|dano',
  duelist: 'duelist|duelista',
  initiator: 'initiator|iniciador',
  controller: 'controller|controlador|smoker',
  sentinel: 'sentinel|sentinela',
}
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V']
const UP = '\\+| (?:or|and|ou|e) (?:up|above|higher|acima|mais)| (?:pra|para) cima'
const DOWN = ' (?:or|and|ou|e) (?:down|below|lower|abaixo|menos)| (?:pra|para) baixo'
const ABOUT_ME = word(
  "(?:i(?:'| a)?m|i (?:play|main|have|use)|(?:eu )?(?:sou|tenho|uso|jogo (?:de|como))|main)(?=\\s)[^,;.]*?(?=$|[,;.]| (?:looking|lf|need|want|searching|procuro|procurando|quero|busco|preciso))",
)

const FILLER = word(
  "i(?:'?m| am)?|want|need|looking for|lf|someone|somebody|an?|the|who|that|with|and|or|to|only|just|plays?|is|main|please|player|partner|duo|near|around|from|on|quero|procuro|busco|algu[eé]m|que|uma?|com|sem|e|ou|joga|jogar|jogue|se(?:r|ja)|n(?:ão)?|s[oó]|pr[ao]|para|é|de|do|da|n[oa]|os|as|o|a|na faixa|elo|rank|perto",
)
const BEFORE_A_WISH =
  /^(?:(?:and|or|who|that|an?|e|ou|que|uma?|i|someone|algu[eé]m|want|need|looking for|lf|quero|procuro|busco) )+/i

export function readWords(game: Game, text: string): Understood {
  const { ranks, roles, double } = GAMES[game]
  const spoken = takeLangs(text)
  const { refused, rest: clean } = refuse(spoken.rest)
  const said = sayWeek(clean)
  let rest = said.rest
  const take = (words: string, use: (step?: string, up?: string, down?: string) => void) => {
    rest = rest.replace(word(words), (_, ...found: (string | undefined)[]) => {
      use(...found)
      return ' '
    })
  }

  let mode: Mode | null = null
  let platform: Platform | null = null
  if (double) take('double ?up', () => (mode = 'double'))
  take(`${NOT}(?:ranked|comp(?:etitive)?|ranqueadas?|competitiv[oa])`, () => (mode = 'ranked'))
  take(
    `${NOT}(?:casual|unrated|quick ?play|qp|normals?|normais)`,
    () => (mode = mode === 'ranked' ? 'any' : 'casual'),
  )
  if (hasPlatforms(game)) {
    take('(?:on |no )?pc', () => (platform = 'pc'))
    take('(?:on |no )?(?:console|xbox|ps[45]|playstation)', () => (platform = 'console'))
  }

  const aboutMe = spoken.aboutMe
  rest = rest.replace(ABOUT_ME, (x) => {
    aboutMe.push(x.trim())
    return ' '
  })

  const filters: Filters = {}
  const wanted: number[] = []
  for (const tier of new Set(ranks.map((r) => r.split(' ')[0]).reverse()))
    take(
      `${NOT}(?:${TIERS[tier]})s?(?: ?([1-5]|I{1,3}|IV|V)(?![\\p{L}\\d]))?(?:(${UP})|(${DOWN}))?`,
      (step, up, down) => {
        const own = ranks.flatMap((r, i) => (r.split(' ')[0] === tier ? [i] : []))
        const roman = step && (ROMAN[Number(step)] ?? step.toUpperCase())
        const exact = own.filter((i) => step && [step, roman].includes(ranks[i].split(' ')[1]))
        wanted.push(...(exact.length ? exact : own), ...(up ? [ranks.length - 1] : down ? [0] : []))
      },
    )
  if (wanted.length) filters.ranks = [Math.min(...wanted), Math.max(...wanted)]

  const found = new Set<string>()
  for (const role of roles.filter((r) => r in ROLES))
    take(`${NOT}(?:${ROLES[role]})s?`, () => found.add(role))
  if (found.size) filters.roles = roles.filter((r) => found.has(r))

  const mic = 'mic|microphone|voice(?: chat)?|vc|microfone|voz'
  take(`(?:no|without|sem) (?:a )?(?:${mic})`, () => (filters.mic = false))
  take(`(?:(?:has|with|uses|com|usa|tem) (?:a )?)?(?:${mic})`, () => (filters.mic = true))

  const parts = [...aboutMe, ...rest.split(/[,;.\n]+| and | e /i)].map((x) => x.replace(/\s+/g, ' ').trim())
  const meant = parts.filter((x) => x.replace(FILLER, '').replace(/[^\p{L}]/gu, '').length > 2)
  const wishes = meant
    .map((x) => (/^I (?!want|need)/i.test(x) ? x : x.replace(BEFORE_A_WISH, '')))
    .map((x) => (/^(?:I\b|\p{Lu}\p{Lu})/u.test(x) ? x : x[0].toLowerCase() + x.slice(1)))
  return {
    week: said.spans,
    filters,
    mode,
    platform,
    langs: spoken.langs,
    about: meant.join(', '),
    wishes: [...new Set(wishes)].slice(0, 6),
    refused,
  }
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** New words replace what the old words set. What the player set by hand stays. */
export function changeWords(game: Game, old: Wish, text: string, mine: Lang[]): Wish {
  if (text === old.text) return old
  const before = readWords(game, old.text)
  const now = readWords(game, text)
  const byHand = Object.entries(old.filters).filter(([k, v]) => !same(v, before.filters[k as keyof Filters]))
  return {
    text,
    week: now.week.length ? now.week : old.week,
    filters: { ...Object.fromEntries(byHand), ...now.filters },
    mode: now.mode ?? (old.mode === before.mode ? 'any' : old.mode),
    platform: now.platform ?? old.platform,
    langs: now.langs.length ? now.langs : same(old.langs, before.langs) ? mine : old.langs,
  }
}
