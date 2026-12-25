import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Fragment } from 'react'
import { LEGAL, useText } from '../i18n/index.ts'
import { legalQuery } from './legalQuery.ts'
import { Sheet } from './Sheet.tsx'

const linked = (text: string) =>
  text.split('/contact').map((part, i) => (
    <Fragment key={i}>
      {i > 0 && (
        <Link className="link" to="/contact">
          /contact
        </Link>
      )}
      {part}
    </Fragment>
  ))

export function Legal({ page }: { page: 'privacy' | 'terms' }) {
  const { t, lang } = useText()
  const { data: pages } = useQuery({ ...legalQuery(lang), placeholderData: keepPreviousData })
  return (
    <Sheet title={t[page]}>
      {pages && (
        <>
          <p className="mt-4">{pages.updated}</p>
          {pages[page][1].map(([heading, body]) => (
            <section key={heading} className="mt-8">
              <h2 className="text-xl font-bold">{heading}</h2>
              <p className="mt-1 max-w-[62ch] whitespace-pre-line text-base leading-relaxed">
                {linked(body)}
              </p>
            </section>
          ))}
          <p className="mt-12 text-xs leading-relaxed italic">{LEGAL}</p>
        </>
      )}
    </Sheet>
  )
}
