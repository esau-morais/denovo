import { type OfferCard, RED_FLAGS, type Said } from '../../shared/protocol.ts'
import { useText } from '../i18n/index.ts'

export function AboutPlayer({ other }: { other: OfferCard }) {
  const { t, locale } = useText()
  const names = (l: Said[]) => l.map((x) => t.traits[x]).join(', ')
  const { since } = other
  const seen = other.said.filter((x) => !RED_FLAGS.includes(x))
  const red = other.said.filter((x) => RED_FLAGS.includes(x))
  const warn = [
    ...other.flags.map((r) => t.about.flag(t.reasons[r].toLocaleLowerCase(locale))),
    other.no.length > 0 && t.about.no(other.no.join(', ')),
    red.length > 0 && t.about.past(names(red)),
    since && 'days' in since && t.about.young(since.days),
  ].filter((x) => x !== false && x !== null)
  const facts = [
    other.open.length > 0 && t.about.open(other.open.join(', ')),
    seen.length > 0 && t.about.past(names(seen)),
    other.record ? `${t.record(other.record.again, other.record.total)}.` : null,
    since && 'year' in since && t.about.since(since.year),
  ]
  return (
    <>
      {warn.length > 0 && (
        <ul className="mt-3 max-w-[460px] space-y-1 rounded-md bg-(--fg) px-4 py-3 text-base leading-snug font-bold text-(--on)">
          {warn.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}
      {other.yes.length > 0 && (
        <p className="mt-3 max-w-[36ch] text-xl leading-relaxed font-bold">
          {t.about.yes(other.yes.join(', '))}
        </p>
      )}
      {other.back > 0 && (
        <p className="mt-1 max-w-[40ch] text-lg leading-relaxed font-medium">{t.about.back}</p>
      )}
      {facts.some(Boolean) && (
        <p className="mt-3 max-w-[44ch] text-base leading-relaxed">{facts.filter(Boolean).join(' ')}</p>
      )}
      {other.hidden && <p className="mt-2 max-w-[40ch] text-base">{t.theyHide}</p>}
    </>
  )
}
