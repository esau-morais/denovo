import { Field, FieldDescription, FieldLabel } from '@ui-sdk/react/field'
import { Textarea } from '@ui-sdk/react/textarea'
import { cn } from 'cn'
import { SearchIcon } from 'lucide-react'
import type { FormEvent } from 'react'
import { GAMES } from '../../shared/games.ts'
import { useText } from '../i18n/index.ts'
import { Button } from '../ui/Button.tsx'
import { Confirm } from '../ui/Confirm.tsx'
import { ReserveSpace } from '../ui/ReserveSpace.tsx'
import type { SearchState } from './useSearch.ts'

export function SearchBar({
  search: { game, found, text, setTyped, busy, trouble, search, end, endFailed },
}: {
  search: SearchState
}) {
  const { t, day } = useText()
  const refusals: Record<string, string> = { contact: t.search.contact, slow: t.slow }
  const until = found?.search?.until
  const problem = trouble
    ? (refusals[trouble] ?? t.search.failed)
    : endFailed && (endFailed === 'slow' ? t.slow : t.retry)
  const send = (e: FormEvent) => {
    e.preventDefault()
    search()
  }
  return (
    <search>
      <form onSubmit={send}>
        <Field name="who">
          <FieldLabel className="sr-only">{t.search.h}</FieldLabel>
          <div className="rounded-xl border-2 border-(--line) bg-(--deep) p-1 focus-within:border-(--fg)">
            <Textarea
              id="who"
              rows={1}
              maxLength={200}
              autoComplete="off"
              enterKeyHint="search"
              placeholder={t.search.ph[game]}
              value={text}
              onValueChange={setTyped}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
                e.preventDefault()
                if (!busy) search()
              }}
              className="mb-1.5 block field-sizing-content max-h-41 min-h-17 w-full resize-none bg-transparent px-2 py-2.5 text-base leading-6 font-semibold outline-none [scrollbar-color:var(--thumb)_transparent] [scrollbar-width:thin] placeholder:font-medium placeholder:text-(--soft) @min-[600px]:min-h-11"
            />
            <div className="flex items-center gap-3 pl-2 text-sm leading-snug text-pretty">
              <FieldDescription role="status" className={cn('grow', problem ? 'font-bold' : 'soft')}>
                {problem || (until ? t.search.keep(day(until)) : t.search.why)}
              </FieldDescription>
              {until && (
                <Confirm
                  className="link shrink-0"
                  ask={t.search.endSure}
                  why={t.search.endWhy(GAMES[game].name)}
                  no={t.back_}
                  yes={t.search.end}
                  onYes={end}
                >
                  {t.search.end}
                </Confirm>
              )}
              <Button
                type="submit"
                disabled={busy}
                aria-label={t.search.go}
                className="go grid h-11 min-w-11 shrink-0 cursor-pointer place-items-center rounded-md text-base font-bold @min-[480px]:w-30"
              >
                <SearchIcon aria-hidden className={cn('size-5 @min-[480px]:hidden', busy && 'opacity-40')} />
                <span className="hidden @min-[480px]:block">
                  <ReserveSpace
                    show={busy ? t.search.busy : t.search.go}
                    all={[t.search.go, t.search.busy]}
                  />
                </span>
              </Button>
            </div>
          </div>
        </Field>
      </form>
    </search>
  )
}
