import { XIcon } from 'lucide-react'
import { askToNotify, useNotify } from '../account/push.ts'
import { useText } from '../i18n/index.ts'
import { Button } from '../ui/Button.tsx'
import { focusSoon } from '../ui/focusSoon.ts'
import { labelOf } from './label.ts'
import type { SearchState } from './useSearch.ts'

export function Nobody({ search: { game, found, wish, drop } }: { search: SearchState }) {
  const text = useText()
  const { t } = text
  const notify = useNotify()
  const ways = found?.drop ?? []
  return (
    <div className="border-t-2 border-(--line) pt-5">
      <h2 className="text-2xl leading-snug font-bold">
        {ways.length ? t.search.nobodyFits : t.search.nobody}
      </h2>
      {ways.length > 0 && (
        <>
          <p className="mt-1 text-base">{t.search.without}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {ways.map((kind) => (
              <Button
                key={kind}
                className="key flex min-h-11 max-w-full cursor-pointer items-center gap-2 rounded-md px-3 text-left text-base font-bold"
                onClick={() => {
                  drop(kind)
                  focusSoon(kind === 'when' ? 'hours' : 'filters')
                }}
              >
                {labelOf(text, game, kind, wish)}
                <XIcon aria-hidden className="size-4 shrink-0" />
              </Button>
            ))}
          </div>
        </>
      )}
      {notify === 'ask' && (
        <Button className="btn line mt-5" onClick={askToNotify}>
          {t.notify}
        </Button>
      )}
    </div>
  )
}
