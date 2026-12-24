import { useMutation, useQuery } from '@tanstack/react-query'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { type Drop, type Found, type Person, type Prefs, setupOf } from '../../shared/protocol.ts'
import { changeWords, type Wish } from '../../shared/words.ts'
import { usePlayer } from '../account/me.ts'
import { api } from '../lib/api.ts'
import { queryClient } from '../lib/query.ts'
import { zone } from '../player/guess.ts'
import { changePrefs, needsRank } from '../player/prefs.ts'
import { focusSoon } from '../ui/focusSoon.ts'
import { without } from './label.ts'

const SAVING = ['search']

/** What this tab showed before a reload, until the new answer comes a moment later. */
function beforeReload(at: string): Found | undefined {
  try {
    const kept = JSON.parse(sessionStorage.found)
    return kept.at === at ? kept.found : undefined
  } catch {}
}

export function useSearch(prefs: Prefs, active: boolean, saved: () => void) {
  const { game } = prefs
  const queryKey = ['search', game]
  const at = `${usePlayer().handle} ${game}`
  const {
    data: found,
    isError,
    isPlaceholderData,
    refetch,
  } = useQuery({
    queryKey,
    queryFn: () => api<Found>(`/search/${game}`),
    staleTime: 60_000,
    gcTime: 0,
    enabled: active,
    refetchInterval: 300_000,
    refetchOnWindowFocus: true,
    placeholderData: () => beforeReload(at),
  })
  useEffect(() => {
    if (!found || isPlaceholderData) return
    try {
      sessionStorage.found = JSON.stringify({ at, found })
    } catch {}
  }, [at, found, isPlaceholderData])
  const setFound = async (next: Found) => {
    await queryClient.cancelQueries({ queryKey })
    queryClient.setQueryData(queryKey, next)
  }

  const own = found?.search
  const [typed, setTyped] = useState<string | null>(null)
  const [draft, setDraft] = useState<Partial<Wish>>({})
  const [edited, setEdited] = useState(false)
  const [waits, setWaits] = useState(false)
  /** They keep their row until the next search, so nothing moves and the undo stays in reach. */
  const [justHid, setJustHid] = useState<{ person: Person; row: number }[]>([])
  const wish: Wish = {
    text: own?.text ?? '',
    week: own?.week ?? prefs.week,
    filters: own?.filters ?? {},
    mode: prefs.mode,
    platform: prefs.platform,
    langs: own?.langs ?? prefs.langs,
    ...draft,
  }
  const text = typed ?? own?.text ?? prefs.text

  const save = useMutation({
    mutationKey: SAVING,
    scope: { id: 'search' },
    mutationFn: (next: Wish) => {
      const { server, role, mic, hide } = prefs
      const rank = next.mode === 'casual' ? null : prefs.rank
      return api<Found>('/search', { game, server, rank, role, mic, hide, ...next, tz: zone() }, 'PUT')
    },
    onSuccess: async (next) => {
      setJustHid([])
      await setFound(next)
      saved()
    },
  })
  /** A save that failed is not sent again until something changes. */
  const tried = useRef('')
  const put = (next: Wish) => {
    tried.current = ''
    const { mode, platform, ...rest } = next
    setDraft(rest)
    setEdited(false)
    const blocked = needsRank({ ...prefs, mode })
    setWaits(blocked)
    if (!blocked)
      save.mutate(next, {
        onSuccess: () => {
          setDraft((now) => (now === rest ? {} : now))
          setTyped((now) => (now === next.text ? null : now))
        },
      })
    changePrefs({ mode, platform, text: next.text, week: next.week })
  }

  const setup = setupOf(prefs)
  const behind = waits || (!isPlaceholderData && own !== undefined && own !== null && own.setup !== setup)
  const unsaved = behind && !needsRank(prefs) && !save.isPending ? setup : ''
  const saveAgain = useEffectEvent((unsaved: string) => {
    if (!unsaved || tried.current === unsaved || queryClient.isMutating({ mutationKey: SAVING })) return
    put(wish)
    tried.current = unsaved
  })
  useEffect(() => saveAgain(unsaved), [unsaved])

  const remove = useMutation({
    mutationFn: () => api(`/search/${game}`, {}, 'DELETE'),
    onSuccess: async () => {
      setDraft({})
      setTyped('')
      changePrefs({ text: '' })
      setJustHid([])
      await setFound({ search: null, people: [], hidden: [], drop: [] })
      saved()
      focusSoon('who')
    },
  })
  const people = found?.people ?? []
  const stillHid = justHid.filter((h) => people.every((p) => p.id !== h.person.id))
  const rows = people.map((person) => ({ person, hidden: false }))
  for (const { person, row } of stillHid.toSorted((a, b) => a.row - b.row))
    rows.splice(row, 0, { person, hidden: true })
  const hide = async (person: Person) => {
    const next = await api<Found>('/asks', { to: person.id, skip: true })
    setJustHid([...stillHid, { person, row: rows.findIndex((r) => r.person.id === person.id) }])
    await setFound(next)
  }
  const unhide = useMutation({
    mutationFn: (id: string) => api<Found>(`/search/${game}/hidden/${id}`, {}, 'DELETE'),
    onSuccess: async (next, id) => {
      await setFound(next)
      setJustHid((all) => all.filter((h) => h.person.id !== id))
    },
  })
  return {
    game,
    found,
    rows,
    hidden: (found?.hidden ?? []).filter((x) => stillHid.every((h) => h.person.id !== x.id)),
    hide,
    showAgain: unhide.mutateAsync,
    failed: isError && !found,
    refresh: refetch,
    setFound,
    text,
    setTyped,
    keepText: () => changePrefs({ text }),
    wish,
    busy: save.isPending,
    trouble: save.error?.message,
    search: () => put(changeWords(game, wish, text, prefs.langs)),
    edit: (part: Partial<Wish>) => {
      setDraft({ ...draft, ...part })
      setEdited(true)
      if (part.langs) changePrefs({ langs: part.langs })
    },
    saveEdits: () => {
      if (own && edited) put(wish)
    },
    drop: (kind: Drop) => {
      if (own) put(without(wish, kind))
      else setDraft({ ...draft, ...without(wish, kind) })
    },
    end: () => remove.mutate(),
    endFailed: remove.error?.message,
    showFailed: unhide.error?.message,
  }
}
export type SearchState = ReturnType<typeof useSearch>
