export type Game = 'valorant' | 'lol' | 'tft' | 'overwatch'
type Rules = {
  name: string
  /** TFT's Double Up puts both players on one team and has no rank limit, unlike standard ranked. */
  double?: true
  nameKind: 'Riot ID' | 'BattleTag'
  ranks: string[]
  servers: Record<string, string>
  roles: string[]
  canQueue: (low: number, high: number, server: string) => boolean
  rolesClash: (a: string, b: string) => boolean
}

const steps = (tiers: string[], divisions: string[]) =>
  tiers.flatMap((t) => divisions.map((d) => `${t} ${d}`))
const LOL_TIERS = ['Iron', 'Bronze', 'Silver', 'Gold', 'Platinum', 'Emerald', 'Diamond']
const LOL_STEPS = steps(LOL_TIERS, ['IV', 'III', 'II', 'I'])
const at = (rank: string) => LOL_STEPS.indexOf(rank)
const MASTER = LOL_STEPS.length

/** https://support.riotgames.com/en-us/valorant/gameplay/valorant-competitive-mode-faq */
function valorant(low: number, high: number) {
  const tier = (r: number) => Math.floor(r / 3)
  if (tier(low) <= 1) return tier(high) <= 2
  if (tier(low) <= 3) return tier(high) <= tier(low) + 1
  return high - low <= 3
}

/** https://support.riotgames.com/en-us/league-of-legends/gameplay/ranked-tiers-divisions-and-queues Where its rows disagree, the stricter one counts. */
function lol(low: number, high: number, server: string) {
  if (server === 'kr' && high >= MASTER) return false
  if (high > MASTER) return low === high
  if (high === MASTER) return low >= at('Diamond I')
  if (high === at('Diamond I')) return low >= at('Diamond III')
  if (high >= at('Diamond IV'))
    return low >= at('Emerald II') && !(low <= at('Emerald I') && high > at('Diamond III'))
  const tier = Math.floor(high / 4)
  return tier <= 2 || Math.floor(low / 4) >= tier - 1
}

/** Blizzard lets wider groups queue too, but they wait longer and earn less rank progress. */
function overwatch(low: number, high: number) {
  const tier = Math.floor(high / 5)
  return high - low <= (tier === 8 ? 1 : tier >= 6 ? 2 : 5)
}

/** https://support.riotgames.com/en-us/tft/account/teamfight-tactics-ranked-faq Its 400 LP limit from Master up needs LP, which players do not give here. */
function tft(low: number, high: number) {
  const tier = (r: number) => (r < MASTER ? Math.floor(r / 4) : LOL_TIERS.length + r - MASTER)
  if (high > MASTER) return low === high
  return tier(high) <= LOL_TIERS.indexOf('Gold') || tier(high) - tier(low) <= 1
}

const RIOT_SERVERS = {
  na: 'America/Chicago',
  euw: 'Europe/Paris',
  eune: 'Europe/Warsaw',
  br: 'America/Sao_Paulo',
  lan: 'America/Mexico_City',
  las: 'America/Santiago',
  kr: 'Asia/Seoul',
  jp: 'Asia/Tokyo',
  oce: 'Australia/Sydney',
  tr: 'Europe/Istanbul',
  ru: 'Europe/Moscow',
  me: 'Asia/Dubai',
  sea: 'Asia/Singapore',
  tw: 'Asia/Taipei',
  vn: 'Asia/Ho_Chi_Minh',
}

export const GAMES: Record<Game, Rules> = {
  valorant: {
    name: 'Valorant',
    nameKind: 'Riot ID',
    canQueue: valorant,
    roles: ['fill', 'duelist', 'initiator', 'controller', 'sentinel'],
    rolesClash: () => false,
    ranks: [
      ...steps(
        ['Iron', 'Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Ascendant', 'Immortal'],
        ['1', '2', '3'],
      ),
      'Radiant',
    ],
    servers: {
      na: 'America/Chicago',
      latam: 'America/Bogota',
      br: 'America/Sao_Paulo',
      eu: 'Europe/Paris',
      kr: 'Asia/Seoul',
      ap: 'Asia/Singapore',
    },
  },
  lol: {
    name: 'League of Legends',
    nameKind: 'Riot ID',
    canQueue: lol,
    servers: RIOT_SERVERS,
    roles: ['fill', 'top', 'jungle', 'mid', 'bot', 'support'],
    rolesClash: (a, b) => a === b && a !== 'fill',
    ranks: [...LOL_STEPS, 'Master under 200 LP', 'Master over 200 LP'],
  },
  tft: {
    name: 'Teamfight Tactics',
    nameKind: 'Riot ID',
    double: true,
    roles: [],
    rolesClash: () => false,
    canQueue: tft,
    servers: RIOT_SERVERS,
    ranks: [...LOL_STEPS, 'Master', 'Grandmaster', 'Challenger'],
  },
  overwatch: {
    name: 'Overwatch',
    nameKind: 'BattleTag',
    canQueue: overwatch,
    servers: { americas: 'America/Chicago', europe: 'Europe/Paris', asia: 'Asia/Seoul' },
    roles: ['fill', 'tank', 'damage', 'support'],
    rolesClash: (a, b) => a === 'tank' && b === 'tank',
    ranks: steps(
      ['Bronze', 'Silver', 'Gold', 'Platinum', 'Emerald', 'Diamond', 'Master', 'Grandmaster', 'Champion'],
      ['5', '4', '3', '2', '1'],
    ),
  },
}
export const isGame = (g: string): g is Game => Object.hasOwn(GAMES, g)
export const isRoom = (game: string, server: string): game is Game =>
  isGame(game) && Object.hasOwn(GAMES[game].servers, server)
export const canQueue = (game: Game, server: string, a: number, b: number) =>
  GAMES[game].canQueue(Math.min(a, b), Math.max(a, b), server)

const NAME = {
  'Riot ID': /^(?:[^#\p{C}\p{Z}/:@<>]| ){3,16}#[\p{L}\p{N}]{3,5}$/u,
  BattleTag: /^\p{L}[\p{L}\p{N}]{2,11}#\d{4,8}$/u,
}
export function gameName(game: Game, typed: unknown) {
  const name = String(typed ?? '')
    .normalize('NFC')
    .trim()
    .replace(/\s*#\s*/, '#')
  return NAME[GAMES[game].nameKind].test(name) ? name : null
}
/** Someone who hides their Discord may type their in-game name after the match. Until then it is empty. */
export const lateName = (game: Game, typed: unknown) => (typed === '' ? '' : gameName(game, typed))

export const MODES = ['any', 'double', 'ranked', 'casual'] as const
export type Mode = (typeof MODES)[number]
export const PLATFORMS = ['pc', 'console'] as const
export type Platform = (typeof PLATFORMS)[number]
export const hasPlatforms = (game: Game) => game === 'overwatch'
export const modesOf = (game: Game) => MODES.filter((m) => m !== 'double' || GAMES[game].double)

export function isSetup(game: Game, mode: Mode, rank: number | null, role: string) {
  const { ranks, roles } = GAMES[game]
  const knownRank = rank === null ? mode !== 'ranked' : Object.hasOwn(ranks, rank)
  return modesOf(game).includes(mode) && knownRank && (roles.length === 0 || roles.includes(role))
}

export const LANGS = {
  en: 'English',
  pt: 'Português',
  es: 'Español',
  fr: 'Français',
  de: 'Deutsch',
  tr: 'Türkçe',
  ru: 'Русский',
  pl: 'Polski',
  ar: 'العربية',
  ko: '한국어',
  ja: '日本語',
  zh: '中文',
  th: 'ไทย',
  vi: 'Tiếng Việt',
  id: 'Indonesia',
} as const
export type Lang = keyof typeof LANGS
export const MOST_LANGS = 3
export const isLang = (l: string): l is Lang => Object.hasOwn(LANGS, l)
