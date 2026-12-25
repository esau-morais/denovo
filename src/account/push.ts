import { currentText } from '../i18n/index.ts'
import { api } from '../lib/api.ts'
import { store } from '../lib/store.ts'

const works = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

type Notify = 'ask' | 'on' | 'blocked' | 'none'
function notifyState(): Notify {
  if (!works) return 'none'
  if (Notification.permission === 'denied') return 'blocked'
  return Notification.permission === 'granted' ? 'on' : 'ask'
}

const state = store(notifyState)
export const useNotify = state.use
const look = () => state.set(notifyState())
if (works) {
  addEventListener('focus', look)
  navigator.permissions
    ?.query({ name: 'notifications' })
    .then((permission) => permission.addEventListener('change', look))
    .catch(() => {})
}
export async function askToNotify() {
  await Notification.requestPermission()
  look()
}

/** No browser lets a page open its settings, so the text has to say where they are. */
export function whereToAllow(): 'iphone' | 'safari' | 'address' {
  if (
    /iPhone|iPad/.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
  )
    return 'iphone'
  return /^((?!Chrom|Android|Firefox).)*Safari/.test(navigator.userAgent) ? 'safari' : 'address'
}

const bytes = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

/** Says whether this browser now gets notifications. */
export async function subscribe(key: string | null | undefined) {
  if (!key || notifyState() !== 'on') return false
  try {
    const reg = await navigator.serviceWorker.register(`/sw.js?lang=${currentText().lang}`)
    await navigator.serviceWorker.ready
    const sub =
      (await reg.pushManager.getSubscription()) ??
      (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) }))
    await api('/push', { endpoint: sub.endpoint })
    return true
  } catch {
    return false
  }
}

export async function unsubscribe() {
  if (!works) return
  try {
    const sub = await (await navigator.serviceWorker.getRegistration('/'))?.pushManager.getSubscription()
    if (!sub) return
    await api('/push', { endpoint: sub.endpoint }, 'DELETE')
    await sub.unsubscribe()
  } catch {}
}
