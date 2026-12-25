import { queryOptions, useQuery } from '@tanstack/react-query'
import type { Me } from '../../shared/protocol.ts'
import { remember } from '../home/lastVisit.ts'
import { api } from '../lib/api.ts'
import { queryClient } from '../lib/query.ts'

export type Player = NonNullable<Me>

let visit = `?from=${new URLSearchParams(globalThis.location?.search).get('utm_source') ?? ''}`

declare global {
  /** The account, which `index.html` asks for before this code has loaded. No answer there means asking again here. */
  var firstMe: Promise<Me | undefined> | undefined
}

/** One failed request must not make a signed-in player look signed out. */
const ask = (path: string, tries = 3): Promise<Me> =>
  api<Me>(path).catch(async (e) => {
    if (tries === 1) throw e
    await new Promise((ok) => setTimeout(ok, 500))
    return ask('/me', tries - 1)
  })

export const meQuery = queryOptions({
  queryKey: ['me'],
  retryOnMount: false,
  queryFn: async () => {
    const first = await globalThis.firstMe
    globalThis.firstMe = undefined
    const path = `/me${visit}`
    visit = ''
    const me = first !== undefined ? first : await ask(path)
    remember(me)
    return me
  },
})

/** When no try got an answer, the page works as if signed out. */
export function useMe(): Me | undefined {
  const { data, isLoadingError } = useQuery(meQuery)
  return isLoadingError ? null : data
}
export const useNoAnswer = () => useQuery(meQuery).isLoadingError

export function usePlayer(): Player {
  const me = useMe()
  if (!me) throw new Error('This screen needs a signed-in player')
  return me
}

export const useMeEvery = (ms: number | false) =>
  useQuery({ ...meQuery, refetchInterval: ms, refetchOnWindowFocus: ms ? 'always' : false })

export const refreshMe = () => queryClient.invalidateQueries({ queryKey: meQuery.queryKey })

const configQuery = queryOptions({
  queryKey: ['config'],
  queryFn: () => api<{ donate: string | null; push: string | null }>('/config'),
})
export const useConfig = () => useQuery(configQuery).data
