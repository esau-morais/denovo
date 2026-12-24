import { Link } from '@tanstack/react-router'
import { UserIcon } from 'lucide-react'
import { useMe } from '../account/me.ts'
import { useText } from '../i18n/index.ts'
import { LangSwitch } from '../ui/LangSwitch.tsx'
import { Logo } from '../ui/Logo.tsx'
import { clearProblem } from './problem.ts'

export function Header() {
  const { t } = useText()
  const me = useMe()
  return (
    <header className="absolute inset-x-0 top-0 z-20 mx-auto flex w-full max-w-[1320px] flex-wrap items-center gap-3 page-sides pt-5 md:flex-nowrap md:gap-6">
      <Logo className="py-1 md:mr-auto" onClick={clearProblem} />
      {me && (
        <span className="flex min-w-0 items-center gap-6 text-sm max-md:order-last max-md:ml-auto">
          {me.review !== null && (
            <Link className="link -my-2 hidden whitespace-nowrap md:inline" to="/review">
              Review ({me.review})
            </Link>
          )}
          <Link
            to="/profile"
            aria-label={`${t.profile.h}, ${me.handle}`}
            className="link over -my-2 flex min-w-0 items-center gap-2 font-semibold"
          >
            <UserIcon aria-hidden className="size-4 shrink-0" />
            <span className="max-w-20 truncate max-[380px]:hidden md:max-w-64">{me.handle}</span>
          </Link>
        </span>
      )}
      <LangSwitch />
    </header>
  )
}
