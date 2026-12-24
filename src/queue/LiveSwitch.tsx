import { Field, FieldLabel } from '@ui-sdk/react/field'
import { Switch, SwitchThumb } from '@ui-sdk/react/switch'
import { useText } from '../i18n/index.ts'
import { changePrefs, usePrefs } from '../player/prefs.ts'
import type { QueueState } from './useQueue.ts'

export function LiveSwitch({ queue, searched }: { queue: QueueState; searched: boolean }) {
  const { t } = useText()
  const { live } = usePrefs()
  const { count, note, stopped, resume } = queue
  const status = () => {
    if (stopped) return t.online[stopped]
    if (!live) return t.online.off
    if (!searched) return t.online.before
    if (note) return t.online[note]
    return count < 2 ? t.online.alone : t.online.others(count - 1)
  }
  return (
    <Field
      name="online"
      className="relative flex items-center justify-between gap-2 rounded-xl border-2 border-(--hair) px-3 py-1.5 @min-[480px]:pr-1.5"
    >
      <span className="min-w-0 grow @min-[480px]:flex @min-[480px]:items-baseline @min-[480px]:gap-4">
        <FieldLabel className="block shrink-0 cursor-pointer text-sm leading-5 font-bold before:absolute before:-inset-0.5">
          {t.online.label}
        </FieldLabel>
        <span role="status" className="soft block min-h-5 truncate text-xs leading-5">
          {status()}
        </span>
      </span>
      <Switch
        checked={live && !stopped}
        onCheckedChange={(on) => {
          changePrefs({ live: on })
          if (on) resume()
        }}
        className="relative flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border-2 border-(--line) p-0.5 transition-colors duration-120 data-checked:border-(--fg) data-checked:bg-(--fg)"
      >
        <SwitchThumb className="size-5 rounded-full bg-(--text) transition-[translate] duration-120 data-checked:translate-x-5 data-checked:bg-(--on)" />
      </Switch>
    </Field>
  )
}
