import { cn } from 'cn'
import { ChevronRightIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Game } from '../../shared/games.ts'
import type { Ask, Person } from '../../shared/protocol.ts'
import { useText } from '../i18n/index.ts'
import { who } from '../player/describe.ts'
import { rankIcon } from '../player/rankIcon.ts'
import { Button } from '../ui/Button.tsx'
import { focusSoon } from '../ui/focusSoon.ts'
import type { SearchState } from './useSearch.ts'

const ROW =
  'flex min-h-[72px] w-full items-center gap-1 px-2 py-2.5 text-left @min-[330px]:gap-3 @min-[330px]:px-3'
const LINE = 'mt-0.5 block text-sm leading-snug'

type LineProps = { game: Game; rank: number | null; role: string; children: ReactNode }

function About({ game, rank, role, children }: LineProps) {
  const text = useText()
  const src = rank === null ? null : rankIcon(game, rank)
  return (
    <>
      <span className="grid size-9 shrink-0 place-items-center">
        {src && (
          <img
            key={src}
            src={src}
            alt=""
            width={36}
            height={36}
            onError={(e) => (e.currentTarget.style.visibility = 'hidden')}
            className="size-9 object-contain"
          />
        )}
      </span>
      <span className="min-w-0 grow">
        <span className="block text-base leading-tight font-bold">{who(text, game, { rank, role })}</span>
        {children}
      </span>
    </>
  )
}

function Fits({ yes, at }: { yes: string[]; at: number }) {
  const { t, soon } = useText()
  return (
    <>
      {yes.length > 0 && <span className={cn(LINE, 'font-semibold break-words')}>{yes.join(', ')}</span>}
      <span className={cn(LINE, 'soft')}>{t.search.free(soon(at))}</span>
    </>
  )
}

const NONE: Ask[] = []
type Props = { search: SearchState; asks?: Ask[]; shown?: string; show: (p: Person) => void }

export function People({ search: { game, rows, showAgain }, asks = NONE, shown, show }: Props) {
  const text = useText()
  const { t, soon } = text
  return (
    <ul className="border-t-2 border-(--line)">
      {asks.map(({ id, at, other }) => (
        <li key={id} className="border-b-2 border-(--hair)">
          <div className={ROW}>
            <About game={game} rank={other.rank} role={other.role}>
              <span className={cn(LINE, 'soft')}>{t.search.waiting(soon(at))}</span>
            </About>
          </div>
        </li>
      ))}
      {rows.map(({ person: p, hidden }) => {
        const { rank, role, yes } = p.other
        const row = (
          <>
            <About game={game} rank={rank} role={role}>
              <span className="relative block">
                <span className={cn('block', hidden && 'invisible')}>
                  <Fits yes={yes} at={p.slots[0]} />
                </span>
                {hidden && (
                  <span className={cn(LINE, 'absolute top-0 flex items-baseline gap-3')}>
                    <span className="soft">{t.search.hidden}</span>
                    <Button
                      id={p.id}
                      aria-label={`${t.search.undo}, ${who(text, game, p.other)}`}
                      className="link relative font-semibold before:absolute before:-inset-3"
                      onClick={async () => {
                        await showAgain(p.id)
                        focusSoon(p.id, 'filters')
                      }}
                    >
                      {t.search.undo}
                    </Button>
                  </span>
                )}
              </span>
            </About>
            <ChevronRightIcon aria-hidden className={cn('size-5 shrink-0', hidden && 'invisible')} />
          </>
        )
        return (
          <li key={p.id} className={cn('border-b-2 border-(--hair)', !hidden && 'row-hover')}>
            {hidden ? (
              <div className={ROW}>{row}</div>
            ) : (
              <Button
                id={p.id}
                aria-pressed={p.id === shown}
                className={cn(ROW, 'cursor-pointer')}
                onClick={() => show(p)}
              >
                {row}
              </Button>
            )}
          </li>
        )
      })}
    </ul>
  )
}

export function HiddenPeople({ search: { game, hidden, showAgain } }: { search: SearchState }) {
  const text = useText()
  const { t } = text
  return (
    <ul className="border-t-2 border-(--hair)">
      {hidden.map((p) => (
        <li key={p.id} className={cn(ROW, 'border-b-2 border-(--hair)')}>
          <About game={game} rank={p.rank} role={p.role}>
            <Fits yes={p.yes} at={p.at} />
          </About>
          <Button
            aria-label={`${t.search.showAgain}, ${who(text, game, p)}`}
            className="link -my-3 shrink-0 py-3 text-sm font-semibold"
            onClick={async () => {
              await showAgain(p.id)
              focusSoon(p.id, 'hidden', 'filters')
            }}
          >
            {t.search.showAgain}
          </Button>
        </li>
      ))}
    </ul>
  )
}
