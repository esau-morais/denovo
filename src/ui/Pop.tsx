import { Popover, PopoverClose, PopoverContent, PopoverTitle, PopoverTrigger } from '@ui-sdk/react/popover'
import { cn } from 'cn'
import type { ReactNode } from 'react'
import { useText } from '../i18n/index.ts'
import { Caret } from './Caret.tsx'

type Props = {
  id?: string
  title: string
  label?: string
  className: string
  trigger: ReactNode
  closed: () => void
  children: ReactNode
}

export function Pop({ id, title, label, className, trigger, closed, children }: Props) {
  const { t } = useText()
  return (
    <Popover presentation="auto" modal="trap-focus" onOpenChange={(open) => !open && closed()}>
      <PopoverTrigger id={id} aria-label={label} className={cn('group/trigger', className)}>
        {trigger}
        <Caret className="ml-auto" />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={8}
        className="card z-40 overflow-y-auto [scrollbar-gutter:stable] [scrollbar-width:thin] overscroll-contain p-5 outline-none transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 data-[presentation=popover]:max-h-(--available-height) data-[presentation=popover]:w-[min(440px,calc(100vw-2rem))] data-[presentation=sheet]:max-h-[85dvh] data-[presentation=sheet]:pb-[max(1.25rem,env(safe-area-inset-bottom))]"
      >
        <div className="mb-4 flex items-center justify-between gap-4">
          <PopoverTitle className="text-lg font-extrabold tracking-[0.04em] uppercase">{title}</PopoverTitle>
          <PopoverClose className="link -my-2 shrink-0 text-base font-semibold">{t.search.done}</PopoverClose>
        </div>
        {children}
      </PopoverContent>
    </Popover>
  )
}
