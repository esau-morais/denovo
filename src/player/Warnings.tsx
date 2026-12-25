import { type OfferCard, RED_FLAGS } from '../../shared/protocol.ts'
import { useText } from '../i18n/index.ts'

export function Warnings({ other }: { other: OfferCard }) {
  const { t, locale } = useText()
  const { since } = other
  const red = other.said.filter((x) => RED_FLAGS.includes(x)).map((x) => t.traits[x])
  const warn = [
    ...other.flags.map((r) => t.about.flag(t.reasons[r].toLocaleLowerCase(locale))),
    other.no.length > 0 && t.about.no(other.no.join(', ')),
    red.length > 0 && t.about.past(red.join(', ')),
    since && 'days' in since && t.about.young(since.days),
  ].filter((x) => x !== false && x !== null)
  if (warn.length === 0) return null
  return (
    <ul className="mt-3 max-w-[460px] space-y-1 rounded-md bg-(--fg) px-4 py-3 text-base leading-snug font-bold text-(--on)">
      {warn.map((w) => (
        <li key={w}>{w}</li>
      ))}
    </ul>
  )
}
