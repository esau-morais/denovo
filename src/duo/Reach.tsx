import { type DuoView, UNNAMED } from '../../shared/protocol.ts'
import { useText } from '../i18n/index.ts'
import { Copy } from '../ui/Copy.tsx'

export function Reach({ duo }: { duo: DuoView }) {
  const { t } = useText()
  if (duo.handle === UNNAMED) return null
  return (
    <span className="flex flex-wrap items-center gap-x-6">
      {duo.profile && (
        <a className="link font-semibold" href={duo.profile} target="_blank" rel="noreferrer">
          {t.open}
        </a>
      )}
      <Copy text={duo.handle} label={duo.hidden ? t.copyName : t.copy} />
    </span>
  )
}
