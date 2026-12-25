import { type ReactNode, useEffect, useLayoutEffect } from 'react'
import { LangSwitch } from '../ui/LangSwitch.tsx'
import { Logo } from '../ui/Logo.tsx'
import { Title } from '../ui/Title.tsx'

export function Sheet({ title, children }: { title: string; children?: ReactNode }) {
  useLayoutEffect(() => {
    const linked = document.getElementById(location.hash.slice(1))
    if (linked) linked.scrollIntoView()
    else scrollTo(0, 0)
  }, [])
  useEffect(() => {
    const was = document.title
    document.title = `${title} | denovo`
    return () => {
      document.title = was
    }
  }, [title])
  return (
    <div className="stage min-h-dvh">
      <main className="mx-auto max-w-[760px] px-5 py-8 md:py-14">
        <div className="flex items-center justify-between">
          <Logo />
          <LangSwitch />
        </div>
        <div className="@container">
          <Title className="mt-12" size="clamp(40px, 12cqw, 56px)">
            {title}
          </Title>
          {children}
        </div>
      </main>
    </div>
  )
}
