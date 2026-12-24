import { cn } from 'cn'
import { ClockIcon, SlidersHorizontalIcon } from 'lucide-react'
import { useText } from '../i18n/index.ts'
import { Pop } from '../ui/Pop.tsx'
import { FilterForm } from './FilterForm.tsx'
import { HoursForm } from './HoursForm.tsx'
import { isFixed, kindsOf, labelOf } from './label.ts'
import type { SearchState } from './useSearch.ts'

const BOX = 'key flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-3 text-sm font-bold'

export function Narrow({ search: { game, wish, edit, saveEdits } }: { search: SearchState }) {
  const text = useText()
  const { t } = text
  const hours = labelOf(text, game, 'when', wish)!
  const filters = kindsOf(game)
    .filter((kind) => !isFixed(kind))
    .flatMap((kind) => labelOf(text, game, kind, wish) ?? [])
    .join(', ')
  return (
    <div className="mt-6 grid gap-3 @min-[600px]:grid-cols-2">
      <Pop
        id="hours"
        title={t.search.when}
        label={`${t.search.when} ${hours}`}
        className={cn(BOX, 'min-w-0')}
        trigger={
          <>
            <ClockIcon aria-hidden className="size-4 shrink-0" />
            <span className="truncate">{hours}</span>
          </>
        }
        closed={saveEdits}
      >
        <HoursForm week={wish.week} change={(week) => edit({ week })} />
      </Pop>
      <Pop
        id="filters"
        title={t.search.filters}
        label={filters ? `${t.search.filters}: ${filters}` : undefined}
        className={cn(BOX, 'min-w-0')}
        trigger={
          <>
            <SlidersHorizontalIcon aria-hidden className="size-4 shrink-0" />
            <span className="truncate">{filters || t.search.filters}</span>
          </>
        }
        closed={saveEdits}
      >
        <FilterForm game={game} wish={wish} edit={edit} />
      </Pop>
    </div>
  )
}
