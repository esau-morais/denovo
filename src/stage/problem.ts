import { useNavigate } from '@tanstack/react-router'
import { useCallback } from 'react'
import type { Messages } from '../i18n/en.ts'
import { store } from '../lib/store.ts'

export type Problem = keyof Messages &
  ('loginFailed' | 'blocked' | 'under' | 'banned' | 'held' | 'retry' | 'slow' | 'noPage')

function fromSignIn(): Problem | null {
  const why = new URLSearchParams(location.search).get('login')
  if (!why) return null
  return why === 'blocked' || why === 'slow' ? why : 'loginFailed'
}

const problem = store(fromSignIn)
export const useProblem = problem.use
export const clearProblem = () => problem.set(null)
export const pageMissing = () => problem.set('noPage')

export function useFail() {
  const navigate = useNavigate()
  return useCallback(
    (why: Problem) => {
      navigate({ to: '/', replace: true })
      problem.set(why)
    },
    [navigate],
  )
}
