import { dayName, liveDays } from '../i18n/changelog.ts'
import { useText } from '../i18n/index.ts'
import { Sheet } from './Sheet.tsx'

export function ChangelogScreen() {
  const { t, lang } = useText()
  return (
    <Sheet title={t.changelog}>
      {liveDays().map(([date, entries]) => (
        <section key={date} className="mt-8">
          <h2 className="soft text-base">
            <time dateTime={date}>{dayName(date, lang)}</time>
          </h2>
          {entries.map(({ id, title, text }) => (
            <article key={id} id={id} className="mt-4 mb-8">
              <h3 className="text-xl font-bold">{title[lang]}</h3>
              <p className="mt-1 max-w-[62ch] text-base leading-relaxed">{text[lang]}</p>
            </article>
          ))}
        </section>
      ))}
    </Sheet>
  )
}
