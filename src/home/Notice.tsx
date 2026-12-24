import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { useMe } from '../account/me.ts'
import { useText } from '../i18n/index.ts'
import { type Problem, useProblem } from '../stage/problem.ts'

const APPEAL: Problem[] = ['held', 'banned', 'blocked', 'under']

function Box({ alert, appeal, children }: { alert?: boolean; appeal: boolean; children: ReactNode }) {
  const { t, lang } = useText()
  return (
    <p
      role={alert ? 'alert' : undefined}
      className="mb-6 max-w-md rounded-md bg-(--fg) px-4 py-3 text-sm font-semibold text-(--on)"
    >
      {children}
      {appeal && (
        <>
          {' '}
          <Link key={lang} className="link" to="/contact">
            {t.appeal}
          </Link>
        </>
      )}
    </p>
  )
}

export function Notice() {
  const { t, locale, day } = useText()
  const problem = useProblem()
  const me = useMe()
  if (problem)
    return (
      <Box alert appeal={APPEAL.includes(problem)}>
        {t[problem]}
      </Box>
    )
  return me?.flags.map((f) => (
    <Box key={f.reason} appeal>
      {t.flagged(t.reasons[f.reason].toLocaleLowerCase(locale), day(f.until))}
    </Box>
  ))
}
