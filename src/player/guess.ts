import { type Game, GAMES, isLang, type Lang } from '../../shared/games.ts'

export const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

const BRAZIL =
  /^Brazil\/|\/(Sao_Paulo|Bahia|Fortaleza|Recife|Manaus|Belem|Cuiaba|Maceio|Porto_Velho|Campo_Grande|Araguaina|Santarem|Boa_Vista|Rio_Branco|Porto_Acre|Eirunepe|Noronha)$/

const NEAR: [RegExp, string[]][] = [
  [BRAZIL, ['br']],
  [/\/(Santiago|Punta_Arenas|Buenos_Aires|Montevideo|Asuncion|La_Paz)$|\/Argentina\//, ['las', 'latam']],
  [
    /\/(Mexico_City|Monterrey|Tijuana|Cancun|Merida|Chihuahua|Ciudad_Juarez|Hermosillo|Mazatlan|Matamoros|Ojinaga|Bahia_Banderas|Bogota|Lima|Guayaquil|Caracas|Panama|Costa_Rica|Guatemala|El_Salvador|Tegucigalpa|Managua|Havana|Santo_Domingo)$/,
    ['lan', 'latam'],
  ],
  [/^America\/|^US\/|^Canada\/|^Pacific\/Honolulu$/, ['na', 'americas']],
  [
    /\/(Warsaw|Prague|Bratislava|Budapest|Belgrade|Zagreb|Ljubljana|Sarajevo|Skopje|Bucharest|Sofia|Athens|Kiev|Kyiv|Chisinau|Vilnius|Riga|Tallinn|Helsinki|Stockholm|Oslo|Copenhagen)$/,
    ['eune'],
  ],
  [/\/(Riyadh|Dubai|Kuwait|Qatar|Bahrain|Muscat|Baghdad|Amman|Beirut)$/, ['me', 'eu']],
  [/\/(Kolkata|Calcutta|Colombo|Dhaka|Kathmandu|Karachi)$/, ['sea', 'ap']],
  [/\/Tokyo$/, ['jp', 'ap']],
  [/\/Seoul$/, ['kr']],
  [/\/Taipei$/, ['tw']],
  [/\/(Ho_Chi_Minh|Saigon)$/, ['vn']],
  [/\/Istanbul$|^Turkey$/, ['tr']],
  [
    /\/(Moscow|Kaliningrad|Samara|Saratov|Volgograd|Astrakhan|Ulyanovsk|Kirov|Yekaterinburg|Omsk|Novosibirsk|Novokuznetsk|Barnaul|Tomsk|Krasnoyarsk|Irkutsk|Chita|Yakutsk|Vladivostok|Khabarovsk|Sakhalin|Magadan|Kamchatka)$/,
    ['ru'],
  ],
  [/^(Australia|Pacific)\//, ['oce', 'ap']],
]

const LANG_OF: Record<string, Lang> = {
  br: 'pt',
  lan: 'es',
  las: 'es',
  latam: 'es',
  kr: 'ko',
  jp: 'ja',
  tr: 'tr',
  ru: 'ru',
  tw: 'zh',
  vn: 'vi',
  na: 'en',
  oce: 'en',
}
const firstLang = (browser: string) => browser.split('-')[0]
const langOfPlace = (tz: string) => LANG_OF[NEAR.find(([where]) => where.test(tz))?.[1][0] ?? '']

/** `navigator.languages` is no use here: Chrome adds English to it for almost everyone. */
export function guessLangs(server: string, tz = zone(), browser = navigator.language): Lang[] {
  const [first, place, played] = [firstLang(browser), langOfPlace(tz), LANG_OF[server]]
  const spoken = [first, place && (played ?? place) === place ? place : ''].filter(isLang)
  return spoken.length ? [...new Set(spoken)] : ['en']
}

/** Pages before December 2026 saved one language, and it was this one when nobody had picked. */
export function langsFromOldPage(lang: Lang, usual: Lang[], tz = zone(), browser = navigator.language) {
  const guessed = BRAZIL.test(tz) ? 'pt' : isLang(firstLang(browser)) ? firstLang(browser) : 'en'
  return lang === guessed && usual.includes(lang) ? usual : [lang]
}

export const nearLangs = (server: string, own: Lang[]) => {
  const played = LANG_OF[server]
  return [...new Set<Lang>([...own, ...guessLangs(server), ...(played ? [played] : []), 'en'])]
}

function hoursFromUtc(tz: string) {
  const now = new Date()
  const read = (timeZone: string) => Date.parse(now.toLocaleString('en-US', { timeZone }))
  return (read(tz) - read('UTC')) / 3_600_000
}

export function guessServer(game: Game, tz = zone()) {
  const { servers } = GAMES[game]
  const near = NEAR.find(([where]) => where.test(tz))?.[1].find((s) => s in servers)
  if (near) return near
  const mine = hoursFromUtc(tz)
  const area = tz.split('/')[0]
  const cost = ([, z]: [string, string]) =>
    (z === tz ? -9 : Math.abs(hoursFromUtc(z) - mine)) + (z.startsWith(area) ? 0 : 4)
  return Object.entries(servers)
    .filter(([s]) => s !== 'br')
    .sort((x, y) => cost(x) - cost(y))[0][0]
}
