import { type Game, GAMES, hasPlatforms, isGame, isLang, type Lang, type Mode } from '../../shared/games.ts'
import type { Prefs } from '../../shared/protocol.ts'
import { store } from '../lib/store.ts'
import { guessLangs, guessServer, langsFromOldPage } from './guess.ts'

const KEY = 'prefs.2'

type PerGame = Pick<Prefs, 'server' | 'mode' | 'rank' | 'role'>
type Saved = Omit<Prefs, keyof PerGame | 'langs'> & {
  by: Partial<Record<Game, PerGame>>
  langs?: Lang[]
  lang?: Lang
}

function read(): Saved {
  const base: Saved = {
    game: 'valorant',
    mic: true,
    hide: false,
    names: {},
    text: '',
    week: [],
    platform: 'pc',
    live: true,
    by: {},
  }
  try {
    const saved = { ...base, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
    return {
      ...saved,
      game: isGame(saved.game) ? saved.game : base.game,
      lang: isLang(saved.lang) ? saved.lang : undefined,
      langs: saved.langs?.length && saved.langs.every(isLang) ? saved.langs : undefined,
    }
  } catch {
    return base
  }
}

export function hasPrefs() {
  try {
    return localStorage.getItem(KEY) !== null
  } catch {
    return false
  }
}

function expand({ by, langs, lang, ...shared }: Saved): Prefs {
  const { game } = shared
  const { roles } = GAMES[game]
  const own = by[game]
  const mode: Mode = 'any'
  const server = own?.server ?? guessServer(game)
  const usual = guessLangs(server)
  return {
    server,
    mode,
    rank: null,
    ...own,
    role: own && roles.includes(own.role) ? own.role : (roles[0] ?? ''),
    ...shared,
    langs: langs ?? (lang ? langsFromOldPage(lang, usual) : usual),
    platform: hasPlatforms(game) ? shared.platform : null,
  }
}

const prefs = store(() => expand(read()))
export const usePrefs = prefs.use

function write(saved: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved))
  } catch {}
  prefs.set(expand(saved))
}

export function changePrefs(change: Partial<Prefs>) {
  const old = read()
  if (change.game && change.game !== old.game) old.game = change.game
  else {
    const { game, server, mode, rank, role, platform, langs, ...shared } = { ...expand(old), ...change }
    Object.assign(old, shared, platform && { platform }, change.langs && { langs })
    old.by[game] = { server, mode, rank, role }
  }
  write(old)
}

export const useRankOf = (game: Game) => {
  usePrefs()
  return expand({ ...read(), game }).rank
}

export function changeRank(game: Game, rank: number) {
  const old = read()
  const { server, mode, role } = expand({ ...old, game })
  old.by[game] = { server, mode, rank, role }
  write(old)
}

export const changeName = (game: Game, name: string | undefined) =>
  changePrefs({ names: { ...prefs.get().names, [GAMES[game].nameKind]: name } })

export const rankOf = (p: Prefs) => (p.mode === 'casual' ? null : p.rank)
export const needsRank = (p: Prefs) => p.mode === 'ranked' && p.rank === null

export const hiddenName = (p: Prefs, game: Game) => (p.hide ? p.names[GAMES[game].nameKind] : undefined)
/** An empty name says that they hide their Discord, and the duo page asks for the name later. */
export const sentName = (p: Prefs, game: Game) => (p.hide ? (hiddenName(p, game) ?? '') : undefined)
export const needsName = (p: Prefs, game: Game) => p.hide && !hiddenName(p, game)
