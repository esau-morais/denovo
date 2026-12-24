import type { ReactNode } from 'react'
import { type Game, GAMES } from '../../shared/games.ts'
import { useText } from '../i18n/index.ts'

export function Place({ game, server, children }: { game: Game; server: string; children?: ReactNode }) {
  const { t, serverName } = useText()
  return (
    <p className="text-base font-semibold">
      {t.invGame(GAMES[game].name, serverName(server))}
      {children}
    </p>
  )
}
