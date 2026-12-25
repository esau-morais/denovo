import { forget } from '../home/lastVisit.ts'
import { api } from '../lib/api.ts'
import { unsubscribe } from './push.ts'

export function signIn(back: string) {
  forget()
  const q = new URLSearchParams({ back })
  const from = new URLSearchParams(location.search).get('utm_source')
  if (from) q.set('from', from)
  const testPlayer = new URLSearchParams(location.search).get('as')
  if (testPlayer) q.set('as', testPlayer)
  location.href = `/auth/login?${q}`
}

async function leave(path: string, method: string) {
  await api(path, {}, method)
  forget()
  try {
    sessionStorage.clear()
    sessionStorage.intro = 'seen'
  } catch {}
  location.href = '/'
}
export async function signOut() {
  await unsubscribe()
  await leave('/logout', 'POST')
}
export const deleteAccount = () => leave('/me', 'DELETE')
