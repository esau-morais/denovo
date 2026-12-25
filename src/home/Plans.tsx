import { useNavigate } from '@tanstack/react-router'
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@ui-sdk/react/dialog'
import { cn } from 'cn'
import { ChevronRightIcon, Trash2Icon, XIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { type Game, GAMES } from '../../shared/games.ts'
import type { Player } from '../account/me.ts'
import { inOrder, isReadable, standsOut, statusLine } from '../duo/status.ts'
import { useText } from '../i18n/index.ts'
import { changePrefs } from '../player/prefs.ts'
import { useDropSearch } from '../search/useDropSearch.ts'
import { Button } from '../ui/Button.tsx'
import { Confirm } from '../ui/Confirm.tsx'
import { dialogLook } from '../ui/dialogLook.ts'
import { NameWrap } from '../ui/NameWrap.tsx'
import { Status } from '../ui/Status.tsx'
import { SHORT } from './Setup.tsx'

const ON_PHONE = 3
const ON_COMPUTER = 4

const ROW = 'min-h-14 min-w-0 grow cursor-pointer py-2 pl-3 text-left text-base'
const END = 'grid size-7 shrink-0 place-items-center'

type RowProps = { name: string; game: Game; say: string; loud?: boolean; open: () => void }

function Row({ name, game, say, loud, open }: RowProps) {
  return (
    <Button className={cn(ROW, 'flex w-full items-center gap-3 pr-3')} onClick={open}>
      <span className="min-w-0 grow">
        <span className="block truncate leading-snug font-bold in-[[role=dialog]]:break-words in-[[role=dialog]]:whitespace-normal">
          <NameWrap>{name}</NameWrap>
        </span>
        <span className="soft block text-xs">
          {SHORT[game]} · <span className={cn(loud && 'font-bold text-(--fg)')}>{say}</span>
        </span>
      </span>
      <span aria-hidden className={cn(END, loud ? 'rounded-full bg-(--fg) text-(--on)' : 'soft')}>
        <ChevronRightIcon strokeWidth={loud ? 3 : 2} className={loud ? 'size-4' : 'size-5'} />
      </span>
    </Button>
  )
}

type SearchRowProps = { game: Game; until: string; busy: boolean; open: () => void; drop: () => void }

function SearchRow({ game, until, busy, open, drop }: SearchRowProps) {
  const { t } = useText()
  const { name } = GAMES[game]
  return (
    <div className={cn('flex', busy && 'opacity-50')}>
      <Button className={ROW} disabled={busy} onClick={open}>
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
        <span className={END}>
          <Trash2Icon aria-hidden className="size-5" />
        </span>
      </Confirm>
    </div>
  )
}

const Line = ({ className, children }: { className?: string; children: ReactNode }) => (
  <li className={cn('row-hover border-b-2 border-(--hair)', className)}>{children}</li>
)

export function Plans({ me }: { me: Player }) {
  const text = useText()
  const { t, day, when } = text
  const drop = useDropSearch()
  const navigate = useNavigate()
  const search = (game: Game) => {
    changePrefs({ game })
    navigate({ to: '/queue' })
  }
  const rows = [
    ...me.asks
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
      )),
    ...inOrder(me.duos).map((d) => (
      <Row
        key={d.id}
        name={isReadable(d.handle) ? d.handle : t.unnamed}
        game={d.game}
        say={statusLine(text, d)}
        loud={standsOut(d)}
        open={() => navigate({ to: '/duo/$id', params: { id: d.id } })}
      />
    )),
    ...me.asks
      .filter((k) => !k.turn)
      .map((k) => (
        <Row key={k.id} name={t.search.sent} game={k.game} say={when(k.at)} open={() => search(k.game)} />
      )),
    ...me.searches.map((x) => (
      <SearchRow
        key={x.game}
        game={x.game}
        until={day(x.until)}
        busy={drop.isPending && drop.variables === x.game}
        open={() => search(x.game)}
        drop={() => drop.mutate(x.game)}
      />
    )),
  ]
  const failed = drop.error && (
    <Status className="mt-2 text-sm font-bold">{drop.error.message === 'slow' ? t.slow : t.retry}</Status>
  )
  return (
    <div className="mb-8">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="plans" tabIndex={-1} className="text-lg font-bold outline-none">
          {t.duos}
        </h2>
        {rows.length > ON_PHONE && (
          <Dialog>
            <DialogTrigger
              className={cn(
                'link -my-2.5 shrink-0 text-sm font-medium',
                rows.length <= ON_COMPUTER && 'md:hidden',
              )}
            >
              {t.showAll}
              <span className="@max-[300px]:hidden"> ({rows.length})</span>
            </DialogTrigger>
            <DialogBackdrop className={dialogLook.backdrop} />
            <DialogContent
              initialFocus="content"
              className={cn(
                dialogLook.card,
                'flex max-h-[calc(100dvh-40px)] w-[min(520px,100vw-40px)] flex-col overflow-hidden outline-none',
              )}
            >
              <div className="flex items-center justify-between gap-4 py-2 pr-2 pl-5">
                <DialogTitle id="all-plans" tabIndex={-1} className="text-lg font-bold outline-none">
                  {t.duos}
                </DialogTitle>
                <DialogClose
                  aria-label={t.close}
                  className="grid size-11 shrink-0 cursor-pointer place-items-center text-(--soft) hover:text-(--fg)"
                >
                  <XIcon aria-hidden className="size-5" />
                </DialogClose>
              </div>
              <div className="min-h-0 overflow-y-auto overscroll-contain [scrollbar-width:thin] px-2 pb-2">
                <ul className="border-t-2 border-(--line)">
                  {rows.map((row) => (
                    <Line key={row.key}>{row}</Line>
                  ))}
                </ul>
              </div>
              {failed && <div className="px-5 pb-3">{failed}</div>}
            </DialogContent>
          </Dialog>
        )}
      </div>
      <ul className="mt-2 border-t-2 border-(--line) [&_wbr]:hidden">
        {rows.slice(0, ON_COMPUTER).map((row, i) => (
          <Line key={row.key} className={cn(i >= ON_PHONE && 'max-md:hidden')}>
            {row}
          </Line>
        ))}
      </ul>
      {failed}
    </div>
  )
}
