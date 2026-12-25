import { addressIn, openPageAt } from '../../shared/addresses.ts'
import { type Game, GAMES } from '../../shared/games.ts'
import { store } from '../lib/store.ts'
import en, { type Messages } from './en.ts'
import type { Pages } from './legal.en.ts'
import pt from './pt-BR.ts'

type Language = {
  short: string
  name: string
  t: Messages
  legal: () => Promise<{ default: Pages }>
}
export const UI_LANGS = {
  en: {
    short: 'EN',
    name: 'English',
    t: en,
    legal: () => import('./legal.en.ts'),
  },
  'pt-BR': {
    short: 'PT',
    name: 'Português',
    t: pt,
    legal: () => import('./legal.pt-BR.ts'),
  },
} satisfies Record<string, Language>
export type UiLang = keyof typeof UI_LANGS

const base = (l: string) => l.slice(0, 2).toLowerCase()

function localeOf(lang: UiLang) {
  const own = navigator.languages.find((l) => base(l) === base(lang))
  if (own || lang !== 'en') return own ?? lang
  const { hourCycle } = new Intl.DateTimeFormat(navigator.language, { hour: 'numeric' }).resolvedOptions()
  return new Intl.Locale(lang, { hourCycle }).toString()
}

function textIn(lang: UiLang, t: Messages) {
  const locale = localeOf(lang)
  const time = (ms: number, day: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...day, hour: 'numeric', minute: '2-digit' })
      .format(ms)
      .replace(/\s(?=[AP]M$)/i, '\u00a0')
  const dateInTitle = (options: Intl.DateTimeFormatOptions, ms: number) =>
    new Intl.DateTimeFormat(locale, options).format(ms).replace(/[.,]/g, '').replace(/ de /g, ' ')
  return {
    lang,
    t,
    locale,
    day: (ms: number) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' }).format(ms),
    date: (ms: number) => dateInTitle({ weekday: 'short', day: 'numeric', month: 'short' }, ms),
    hour: (ms: number) => time(ms, {}),
    when: (ms: number) => time(ms, { weekday: 'short', day: 'numeric', month: 'short' }),
    /** The weekday is enough for the next days, and keeps a row on one line. */
    soon: (ms: number) =>
      time(ms, {
        weekday: 'short',
        ...(ms > Date.now() + 6 * 86_400_000 && { day: 'numeric', month: 'short' }),
      }),
    rankName: (game: Game, rank: number) =>
      GAMES[game].ranks[rank].replace(/[A-Za-z]+/g, (w) => t.tiers[w] ?? w),
    serverName: (server: string) => (t.servers as Record<string, string>)[server],
    roleName: (role: string) => (t.roles as Record<string, string>)[role],
    langName: (l: string) => new Intl.DisplayNames(locale, { type: 'language' }).of(l) ?? l,
  }
}
export type Text = ReturnType<typeof textIn>

const text = store<Text>(() => {
  throw new Error('setLang has to finish before anything is drawn')
})
export const useText = text.use
export const currentText = text.get

export const publicAddress = {
  input: ({ url }: { url: URL }) => {
    url.pathname = addressIn('en', url.pathname)
    return url
  },
  output: ({ url }: { url: URL }) => {
    url.pathname = addressIn(currentText().lang, url.pathname)
    return url
  },
}

function saveLang(lang: UiLang) {
  try {
    localStorage.setItem('lang', lang)
  } catch {}
}
function savedLang() {
  try {
    return localStorage.getItem('lang')
  } catch {
    return null
  }
}

function moveTo(lang: UiLang) {
  const path = addressIn(lang, location.pathname)
  if (path !== location.pathname)
    history.replaceState(history.state, '', path + location.search + location.hash)
}

export function detect(): UiLang {
  const saved = savedLang()
  const wanted =
    [saved ?? '', ...navigator.languages]
      .map((l) => (Object.keys(UI_LANGS) as UiLang[]).find((u) => base(u) === base(l)))
      .find((hit) => hit) ?? 'en'
  const here = openPageAt(location.pathname)
  if (!here) return wanted
  // Google's crawler asks for no language, so it still sees English at `/`.
  const lang = here.page === '/' && wanted === 'pt-BR' ? wanted : here.lang
  moveTo(lang)
  if (lang === 'pt-BR' && !saved) saveLang(lang)
  return lang
}

export function setLang(next: UiLang) {
  text.set(textIn(next, UI_LANGS[next].t))
  document.documentElement.lang = next
}

export function followAddress(path: string) {
  const lang = openPageAt(path)?.lang
  if (lang && lang !== currentText().lang) setLang(lang)
}

export function chooseLang(next: UiLang) {
  saveLang(next)
  setLang(next)
  moveTo(next)
}

export const LEGAL =
  "denovo isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc. denovo is not affiliated with or endorsed by Blizzard Entertainment."

// A Vite hot update runs this file again, which would leave the text store empty.
import.meta.hot?.accept(() => location.reload())
