import { SegmentedControl, SegmentedControlItem } from '@ui-sdk/react/segmented-control'
import { cn } from 'cn'
import { chooseLang, UI_LANGS, type UiLang, useText } from '../i18n/index.ts'

export function LangSwitch({ className }: { className?: string }) {
  const { lang, t } = useText()
  return (
    <SegmentedControl
      aria-label={t.siteLang}
      value={lang}
      onValueChange={(l) => {
        chooseLang(l as UiLang)
      }}
      className={cn('-my-2 flex rounded-full text-sm font-semibold max-[22.5rem]:bg-(--bg)/85', className)}
    >
      {(Object.keys(UI_LANGS) as UiLang[]).map((l) => (
        <SegmentedControlItem
          key={l}
          value={l}
          lang={l}
          aria-label={`${UI_LANGS[l].short}, ${UI_LANGS[l].name}`}
          className="relative cursor-pointer px-1.5 py-2 before:absolute before:inset-x-0 before:-inset-y-1 underline-offset-4 hover:underline data-checked:underline data-checked:decoration-2"
        >
          {UI_LANGS[l].short}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  )
}
