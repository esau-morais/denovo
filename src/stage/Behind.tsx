import { type ReactNode, Suspense, use, useLayoutEffect, useRef } from 'react'

const never = new Promise<never>(() => {})

/** React hides what a suspended boundary already drew, but keeps its state and its useEffect effects alive. */
function Hold({ when, children }: { when: boolean; children: ReactNode }) {
  if (when) use(never)
  return children
}

/** React stops layout effects when a suspended boundary is hidden and runs them again when it is shown. */
function KeepPlace() {
  const at = useRef(0)
  const focused = useRef<Element | null>(null)
  useLayoutEffect(() => {
    if (focused.current instanceof HTMLElement) focused.current.focus({ preventScroll: true })
    scrollTo(0, at.current)
    return () => {
      at.current = scrollY
      focused.current = document.activeElement
    }
  }, [])
  return null
}

export function Behind({ hidden, children }: { hidden: boolean; children: ReactNode }) {
  return (
    <Suspense>
      <Hold when={hidden}>
        <KeepPlace />
        {children}
      </Hold>
    </Suspense>
  )
}
