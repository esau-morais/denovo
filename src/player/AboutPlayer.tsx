import { type OfferCard, RED_FLAGS } from '../../shared/protocol.ts'
import { useText } from '../i18n/index.ts'

export function AboutPlayer({ other }: { other: OfferCard }) {
  const { t } = useText()
  const { since } = other
  const seen = other.said.filter((x) => !RED_FLAGS.includes(x))
  const facts = [
    other.open.length > 0 && t.about.open(other.open.join(', ')),
    seen.length > 0 && t.about.past(seen.map((x) => t.traits[x]).join(', ')),
    other.record ? `${t.record(other.record.again, other.record.total)}.` : null,
    since && 'year' in since && t.about.since(since.year),
  ]
  return (
    <>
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
