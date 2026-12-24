import { Link } from '@tanstack/react-router'
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '@ui-sdk/react/collapsible'
import { cn } from 'cn'
import { ChevronDownIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Person } from '../../shared/protocol.ts'
import { readWords } from '../../shared/words.ts'
import { usePlayer } from '../account/me.ts'
import { useText } from '../i18n/index.ts'
import { usePrefs } from '../player/prefs.ts'
import { Button } from '../ui/Button.tsx'
import { Place } from '../ui/Place.tsx'
import { Title } from '../ui/Title.tsx'
import { Narrow } from './Narrow.tsx'
import { Nobody } from './Nobody.tsx'
import { HiddenPeople, People } from './People.tsx'
import { SearchBar } from './SearchBar.tsx'
import type { SearchState } from './useSearch.ts'

type Props = { search: SearchState; live: ReactNode; shown?: string; show: (p: Person) => void }

export function OwnSearch({ search, live, shown, show }: Props) {
  const { t, rankName } = useText()
  const { game, server, mode, rank } = usePrefs()
  const asks = usePlayer().asks.filter((k) => !k.turn && k.game === game)
  const { found, rows, hidden, failed, refresh, showFailed, keepText } = search
  const own = found?.search
  const unread = own?.asks === null && readWords(game, own.text).wishes.length > 0
  return (
    <div
      className={cn(
        '@container mx-auto w-full max-w-[720px] page-sides pt-20 pb-10 md:pt-[max(5.5rem,11dvh)] min-[1400px]:col-start-2 min-[1400px]:px-0',
        shown && 'max-[1399px]:hidden',
      )}
    >
      <div className="text-center">
        <div className="flex flex-wrap items-baseline justify-center gap-x-4">
          <Place game={game} server={server} />
          {mode !== 'casual' && (
            <Link to="/profile" className="link -my-2.5 font-semibold" onClick={keepText}>
              {rank === null ? t.rankLabel : rankName(game, rank)}
            </Link>
          )}
        </div>
        <Title quiet className="mt-2" size="max(min(8.6vw, 32px), min(3vw, 42px))">
          {t.search.h}
        </Title>
      </div>
      <div className="mt-6">
        <SearchBar search={search} />
      </div>
      <Narrow search={search} />
      <div className="mt-3">{live}</div>
      {own && own.skip.length > 0 && (
        <p className="mt-4 rounded-md bg-(--fg) px-4 py-3 text-sm leading-snug font-semibold text-(--on)">
          {t.search.skipped(own.skip.map((x) => `"${x}"`).join(', '))}
        </p>
      )}
      {unread && <p className="mt-4 text-sm leading-snug">{t.search.unread}</p>}
      {failed && (
        <p role="alert" className="mt-6">
          <Button className="link text-left font-semibold" onClick={() => refresh()}>
            {t.search.reload}
          </Button>
        </p>
      )}
      {(own || asks.length > 0) && (
        <div className="mt-10">
          {asks.length + rows.length > 0 ? (
            <People search={search} asks={asks} shown={shown} show={show} />
          ) : (
            <Nobody search={search} />
          )}
        </div>
      )}
      {hidden.length > 0 && (
        <Collapsible className="mt-3">
          <CollapsibleTrigger
            id="hidden"
            className="group flex min-h-11 cursor-pointer items-center gap-1.5 text-sm font-semibold"
          >
            {t.search.hiddenOnes(hidden.length)}
            <ChevronDownIcon
              aria-hidden
              className="size-4 transition-transform duration-150 group-data-open:rotate-180"
            />
          </CollapsibleTrigger>
          <CollapsiblePanel>
            <HiddenPeople search={search} />
          </CollapsiblePanel>
        </Collapsible>
      )}
      {showFailed && (
        <p role="alert" className="mt-2 text-sm font-bold">
          {showFailed === 'slow' ? t.slow : t.retry}
        </p>
      )}
    </div>
  )
}
