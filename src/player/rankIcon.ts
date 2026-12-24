import { type Game, GAMES } from '../../shared/games.ts'

export function rankIcon(game: Game, rank: number) {
  if (game === 'valorant') return `/ranks/valorant/${rank}.webp`
  const tier = GAMES[game].ranks[rank].split(' ')[0].toLowerCase()
  if (game === 'overwatch') return tier === 'emerald' ? null : `/ranks/overwatch/${tier}.webp`
  return `/ranks/lol/${tier}.svg`
}
