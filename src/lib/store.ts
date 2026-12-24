import { useSyncExternalStore } from 'react'

export function store<T>(first: () => T) {
  const heard = new Set<() => void>()
  let held: { value: T } | null = null
  const get = () => {
    held ??= { value: first() }
    return held.value
  }
  const listen = (f: () => void) => {
    heard.add(f)
    return () => heard.delete(f)
  }
  return {
    get,
    set(next: T) {
      held = { value: next }
      for (const f of heard) f()
    },
    use: () => useSyncExternalStore(listen, get),
  }
}
