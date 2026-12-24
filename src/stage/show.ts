import { useEffect, useLayoutEffect } from 'react'
import type { Game } from '../../shared/games.ts'
import type { Face } from '../disc/disc.ts'
import { store } from '../lib/store.ts'

export type Show = {
  game?: Game
  turned?: boolean
  back?: Face
  searching?: boolean
  centred?: boolean
  tabTitle?: string
  tabMark?: string
}

/** The first drawing after a reload would otherwise have the colours and the disc of another screen. */
function beforeReload(): Show {
  try {
    const { at, show } = JSON.parse(sessionStorage.stage)
    return at === location.pathname ? show : {}
  } catch {
    return {}
  }
}

const current = store(beforeReload)
export const useShow = current.use

export function useStage(show: Show) {
  const key = JSON.stringify(show)
  useLayoutEffect(() => {
    const show: Show = JSON.parse(key)
    current.set(show)
    try {
      sessionStorage.stage = JSON.stringify({ at: location.pathname, show })
    } catch {}
  }, [key])
  useEffect(() => {
    scrollTo(0, 0)
  }, [])
}
