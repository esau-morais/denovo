import { Link } from '@tanstack/react-router'
import { cn } from 'cn'
import { useConfig, useMe } from '../account/me.ts'
import { Faq } from '../home/Faq.tsx'
import { LEGAL, useText } from '../i18n/index.ts'

export function Footer() {
  const { t, lang } = useText()
  const me = useMe()
  const donate = useConfig()?.donate
  return (
    <footer className="deep relative z-20">
      <div className="mx-auto max-w-[1320px] page-sides pt-10 pb-20">
        {!me && <Faq />}
        {/* The router writes the address of a link once, so another language needs new links. */}
        <nav key={lang} className={cn('flex flex-wrap gap-x-7 gap-y-1 font-semibold', !me && 'mt-16')}>
          {donate && (
            <a className="link" href={donate}>
              {t.donate}
            </a>
          )}
          <Link className="link" to="/privacy">
            {t.privacy}
          </Link>
          <Link className="link" to="/terms">
            {t.terms}
          </Link>
          <Link className="link" to="/contact">
            {t.contact}
          </Link>
        </nav>
        <p className="mt-6 max-w-[90ch] text-xs leading-relaxed text-(--soft)">{LEGAL}</p>
      </div>
    </footer>
  )
}
