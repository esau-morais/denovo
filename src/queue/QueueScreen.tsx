import { useNavigate } from '@tanstack/react-router'
import { useEffect, useEffectEvent, useState } from 'react'
import type { Person } from '../../shared/protocol.ts'
import { refreshMe, usePlayer } from '../account/me.ts'
import { useText } from '../i18n/index.ts'
import { needsRank, usePrefs } from '../player/prefs.ts'
import { AskPerson } from '../search/AskPerson.tsx'
import { OwnSearch } from '../search/OwnSearch.tsx'
import { useSearch } from '../search/useSearch.ts'
import { useFail } from '../stage/problem.ts'
import { useStage } from '../stage/show.ts'
import { focusSoon } from '../ui/focusSoon.ts'
import { AskRank } from './AskRank.tsx'
import { LiveSwitch } from './LiveSwitch.tsx'
import { Offer } from './Offer.tsx'
import { useQueue } from './useQueue.ts'

const BESIDE = matchMedia('(min-width: 1400px)')

export function QueueScreen() {
  const { t } = useText()
  const { held } = usePlayer()
  const prefs = usePrefs()
  const navigate = useNavigate()
  const fail = useFail()
  const [person, setPerson] = useState<Person | null>(null)
  const home = () => navigate({ to: '/', replace: true })

  const ready = !needsRank(prefs)
  const search = useSearch(prefs, !held, () => {
    queue.searched()
    refreshMe()
  })
  const searched = Boolean(search.found?.search)
  const queue = useQueue(prefs, prefs.live && searched && ready && !held, async (id) => {
    await refreshMe()
    navigate({ to: '/duo/$id', params: { id }, replace: true })
  })
  const { offer } = queue

  useStage({
    turned: Boolean(offer),
    searching: searched && !offer,
    centred: ready && !offer,
    tabTitle: offer ? t.found : t.search.mine,
    tabMark: offer ? '!' : undefined,
  })
  useEffect(() => {
    if (held) fail(held)
  }, [held, fail])

  const show = (next: Person) => {
    setPerson(next)
    if (!BESIDE.matches) scrollTo(0, 0)
  }
  const close = () => {
    setPerson(null)
    focusSoon(person?.id ?? '', 'filters')
  }

  const escape = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === 'Escape' && !e.defaultPrevented) close()
  })
  const open = person !== null
  useEffect(() => {
    if (!open) return
    addEventListener('keydown', escape)
    return () => removeEventListener('keydown', escape)
  }, [open])

  if (held) return null
  if (offer) return <Offer offer={offer} accept={queue.accept} decline={queue.decline} />
  if (needsRank(prefs)) return <AskRank back={home} />
  return (
    <div className="grid grid-cols-1 min-[1400px]:grid-cols-[minmax(0,1fr)_640px_minmax(0,1fr)] min-[1400px]:gap-x-6">
      <OwnSearch
        search={search}
        live={<LiveSwitch queue={queue} searched={searched} />}
        shown={person?.id}
        show={show}
      />
      {person && (
        <section
          aria-label={t.search.askWhen}
          className="aside @container mx-auto w-full max-w-[720px] page-sides pt-20 pb-10 min-[1400px]:sticky min-[1400px]:top-20 min-[1400px]:col-start-3 min-[1400px]:row-start-1 min-[1400px]:mt-20 min-[1400px]:mr-0 min-[1400px]:min-h-[calc(100dvh-5rem)] min-[1400px]:max-w-[480px] min-[1400px]:self-start min-[1400px]:rounded-tl-lg min-[1400px]:bg-(--pop) min-[1400px]:px-7 min-[1400px]:pt-6 min-[1400px]:ring-1 min-[1400px]:ring-(--pop-ring)"
        >
          <AskPerson
            key={person.id}
            person={person}
            back={close}
            hide={async () => {
              await search.hide(person)
              close()
            }}
            gone={() => {
              close()
              search.refresh()
            }}
            done={async (found) => {
              await search.setFound(found)
              close()
              refreshMe()
            }}
          />
        </section>
      )}
    </div>
  )
}
