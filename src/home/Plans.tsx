import { useNavigate } from '@tanstack/react-router'
import { cn } from 'cn'
import { Trash2Icon } from 'lucide-react'
import { type Game, GAMES } from '../../shared/games.ts'
import type { Player } from '../account/me.ts'
import { needsYou, statusLine } from '../duo/status.ts'
import { useText } from '../i18n/index.ts'
import { changePrefs } from '../player/prefs.ts'
import { useDropSearch } from '../search/useDropSearch.ts'
import { Button } from '../ui/Button.tsx'
import { Confirm } from '../ui/Confirm.tsx'
import { NameWrap } from '../ui/NameWrap.tsx'
import { Status } from '../ui/Status.tsx'

type RowProps = { name: string; game: Game; say: string; loud?: boolean; open: () => void }

function Row({ name, game, say, loud, open }: RowProps) {
  return (
    <li className="row-hover border-b-2 border-(--hair)">
      <Button
        className="flex min-h-14 w-full cursor-pointer flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 py-2 text-left text-base"
        onClick={open}
      >
        <span className="min-w-0 flex-1 basis-28">
          <span className="line-clamp-3 leading-snug font-bold break-words">
            <NameWrap>{name}</NameWrap>
          </span>
          <span className="soft block text-xs">{GAMES[game].name}</span>
        </span>
        <span
          className={cn('shrink-0', loud && 'rounded bg-(--fg) px-2.5 py-1 text-sm font-bold text-(--on)')}
        >
          {say}
        </span>
      </Button>
    </li>
  )
}

type SearchRowProps = { game: Game; until: string; busy: boolean; open: () => void; drop: () => void }

function SearchRow({ game, until, busy, open, drop }: SearchRowProps) {
  const { t } = useText()
  const { name } = GAMES[game]
  return (
    <li className={cn('row-hover flex border-b-2 border-(--hair)', busy && 'opacity-50')}>
      <Button
        className="min-h-14 min-w-0 grow cursor-pointer py-2 pl-3 text-left text-base"
        disabled={busy}
        onClick={open}
      >
        <span className="block leading-snug font-bold">{name}</span>
        <span className="soft block text-xs">{`${t.search.mine}, ${t.search.until(until)}`}</span>
      </Button>
      <Confirm
        label={`${t.search.end}: ${name}`}
        className="flex w-14 shrink-0 cursor-pointer items-center justify-end pr-3 text-(--soft) hover:text-(--fg) focus-visible:text-(--fg)"
        disabled={busy}
        ask={t.search.endSure}
        why={t.search.endWhy(name)}
        no={t.back_}
        yes={t.search.end}
        onYes={drop}
      >
        <Trash2Icon aria-hidden className="size-5" />
      </Confirm>
    </li>
  )
}

export function Plans({ me }: { me: Player }) {
  const text = useText()
  const { t, day, when } = text
  const drop = useDropSearch()
  const navigate = useNavigate()
  const search = (game: Game) => {
    changePrefs({ game })
    navigate({ to: '/queue' })
  }
  return (
    <div className="mb-10 max-w-md">
      <h2 id="plans" tabIndex={-1} className="text-lg font-bold outline-none">
        {t.duos}
      </h2>
      <ul className="mt-2 border-t-2 border-(--line)">
        {me.asks
          .filter((k) => k.turn)
          .map((k) => (
            <Row
              key={k.id}
              name={t.search.row}
              game={k.game}
              say={when(k.at)}
              loud
              open={() => navigate({ to: '/ask/$id', params: { id: k.id } })}
            />
          ))}
        {me.duos.map((d) => (
          <Row
            key={d.id}
            name={d.handle}
            game={d.game}
            say={statusLine(text, d)}
            loud={needsYou(d)}
            open={() => navigate({ to: '/duo/$id', params: { id: d.id } })}
          />
        ))}
        {me.asks
          .filter((k) => !k.turn)
          .map((k) => (
            <Row key={k.id} name={t.st.waiting} game={k.game} say={when(k.at)} open={() => search(k.game)} />
          ))}
        {me.searches.map((x) => (
          <SearchRow
            key={x.game}
            game={x.game}
            until={day(x.until)}
            busy={drop.isPending && drop.variables === x.game}
            open={() => search(x.game)}
            drop={() => drop.mutate(x.game)}
          />
        ))}
      </ul>
      {drop.error && (
        <Status className="mt-2 text-sm font-bold">{drop.error.message === 'slow' ? t.slow : t.retry}</Status>
      )}
    </div>
  )
}
