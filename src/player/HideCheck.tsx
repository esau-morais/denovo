import { Checkbox, CheckboxIndicator } from '@ui-sdk/react/checkbox'
import { cn } from 'cn'
import { CheckIcon } from 'lucide-react'
import { useText } from '../i18n/index.ts'
import { changePrefs, usePrefs } from './prefs.ts'

export function HideCheck({ className }: { className?: string }) {
  const { t } = useText()
  const { hide } = usePrefs()
  return (
    <label className={cn('flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-medium', className)}>
      <Checkbox
        checked={hide}
        onCheckedChange={(on) => changePrefs({ hide: on === true })}
        className="group relative -m-0.5 grid size-6 shrink-0 place-items-center rounded-md focus-visible:outline-offset-1"
      >
        <span className="grid size-5 place-items-center rounded-[4px] border-2 border-current group-data-checked:bg-(--fg) group-data-checked:text-(--on)">
          <CheckboxIndicator>
            <CheckIcon aria-hidden strokeWidth={4} className="size-3.5" />
          </CheckboxIndicator>
        </span>
      </Checkbox>
      {t.hide}
    </label>
  )
}
