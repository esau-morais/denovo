import { useNavigate } from '@tanstack/react-router'
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@ui-sdk/react/menu'
import { EllipsisIcon } from 'lucide-react'
import type { DuoView } from '../../shared/protocol.ts'
import { useText } from '../i18n/index.ts'
import { saveShareImage } from './shareImage.ts'

const ITEM =
  'flex min-h-12 cursor-pointer items-center px-5 text-base font-semibold outline-hidden select-none data-highlighted:bg-(--deep) data-disabled:opacity-50 in-data-[modality=keyboard]:data-highlighted:inset-ring-2 in-data-[modality=keyboard]:data-highlighted:inset-ring-(--fg) sm:pointer-fine:min-h-10'

type Props = {
  duo: DuoView
  me: string
  busy: boolean
  another?: () => void
  start?: () => void
  reveal?: () => void
}

export function More({ duo, me, busy, another, start, reveal }: Props) {
  const { t } = useText()
  const navigate = useNavigate()
  return (
    <Menu presentation="auto">
      <MenuTrigger
        aria-label={t.more}
        className="key grid size-14 shrink-0 cursor-pointer place-items-center rounded-md"
      >
        <EllipsisIcon aria-hidden className="size-6" />
      </MenuTrigger>
      <MenuContent
        align="start"
        sideOffset={8}
        className="card z-40 py-2 outline-none transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 data-[presentation=popover]:min-w-60 data-[presentation=sheet]:pb-[max(1rem,env(safe-area-inset-bottom))]"
      >
        {another && (
          <MenuItem className={ITEM} disabled={busy} onSelect={another}>
            {t.other}
          </MenuItem>
        )}
        {start && (
          <MenuItem className={ITEM} disabled={busy} onSelect={start}>
            {t.start}
          </MenuItem>
        )}
        <MenuItem
          className={ITEM}
          onSelect={() => {
            navigate({ to: '/share/$duo', params: { duo: duo.id } })
          }}
        >
          {t.bring}
        </MenuItem>
        {reveal && (
          <MenuItem className={ITEM} disabled={busy} onSelect={reveal}>
            {t.reveal}
          </MenuItem>
        )}
        <MenuItem className={ITEM} onSelect={() => saveShareImage(me, duo.session + 1, t.shareLine)}>
          {t.share}
        </MenuItem>
      </MenuContent>
    </Menu>
  )
}
