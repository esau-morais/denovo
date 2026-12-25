import type { Game } from '../../shared/games.ts'
import { useText } from '../i18n/index.ts'
import { Button } from '../ui/Button.tsx'
import { hiddenName, usePrefs } from './prefs.ts'

export function SeenAs({ game, change }: { game: Game; change: () => void }) {
  const { t } = useText()
  const name = hiddenName(usePrefs(), game)
  if (!name) return null
  return (
    <p className="mt-3 max-w-[44ch] text-sm leading-relaxed">
      {t.seen(name)}{' '}
      <Button className="link py-1 font-semibold" onClick={change}>
        {t.change}
      </Button>
    </p>
  )
}
