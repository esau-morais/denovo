import * as SelectPrimitive from '@ui-sdk/react/select'
import { cn } from 'cn'
import { CheckIcon } from 'lucide-react'
import type * as React from 'react'
import { Caret } from './Caret.tsx'

const Select = SelectPrimitive.Select

function SelectGroup({ className, ...props }: React.ComponentProps<typeof SelectPrimitive.SelectGroup>) {
  return <SelectPrimitive.SelectGroup className={className} {...props} />
}

function SelectValue({ className, ...props }: React.ComponentProps<typeof SelectPrimitive.SelectValue>) {
  return <SelectPrimitive.SelectValue className={cn('text-left', className)} {...props} />
}

function SelectTrigger({
  className,
  children,
  ...props
}: Omit<React.ComponentProps<typeof SelectPrimitive.SelectTrigger>, 'children'> & {
  children?: React.ReactNode
}) {
  return (
    <SelectPrimitive.SelectTrigger
      className={cn(
        'group/trigger flex cursor-pointer items-baseline gap-[0.22em] border-b-3 border-current leading-[1.35] font-bold whitespace-nowrap outline-hidden select-none hover:bg-(--deep) data-open:bg-(--deep) data-open:not-focus-visible:text-(--fg) focus-visible:border-(--fg) focus-visible:bg-(--fg) focus-visible:text-(--bg) focus-visible:shadow-[-0.12em_0_0_var(--fg)]',
        className,
      )}
      {...props}
    >
      {children}
      <Caret className="mx-0.5" />
    </SelectPrimitive.SelectTrigger>
  )
}

function SelectContent({
  className,
  side = 'bottom',
  sideOffset = 4,
  align = 'center',
  alignOffset = 0,
  alignItemWithTrigger = true,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.SelectContent>) {
  return (
    <SelectPrimitive.SelectContent
      side={side}
      sideOffset={sideOffset}
      align={align}
      alignOffset={alignOffset}
      alignItemWithTrigger={alignItemWithTrigger}
      data-align-trigger={alignItemWithTrigger}
      className={cn(
        'card z-50 text-left font-normal whitespace-normal overflow-y-auto overscroll-contain py-2 outline-none [scrollbar-width:thin]',
        'data-[presentation=popover]:max-h-[min(24rem,var(--available-height))] data-[presentation=popover]:min-w-[max(12rem,var(--anchor-width))] data-[presentation=popover]:origin-(--transform-origin)',
        'data-[presentation=popover]:transition-[opacity,scale] data-[presentation=popover]:duration-150 data-[presentation=popover]:data-starting-style:scale-96 data-[presentation=popover]:data-starting-style:opacity-0 data-[presentation=popover]:data-ending-style:opacity-0',
        'data-[presentation=sheet]:max-h-[min(70dvh,var(--available-height))] data-[presentation=sheet]:pt-3 data-[presentation=sheet]:before:mx-auto data-[presentation=sheet]:before:mb-2 data-[presentation=sheet]:before:block data-[presentation=sheet]:before:h-1 data-[presentation=sheet]:before:w-10 data-[presentation=sheet]:before:rounded-full data-[presentation=sheet]:before:bg-(--pop-ring) data-[presentation=sheet]:pb-[max(1rem,env(safe-area-inset-bottom))]',
        className,
      )}
      {...props}
    />
  )
}

function SelectLabel({ className, ...props }: React.ComponentProps<typeof SelectPrimitive.SelectGroupLabel>) {
  return (
    <SelectPrimitive.SelectGroupLabel
      className={cn('px-5 py-1 text-xs text-(--soft)', className)}
      {...props}
    />
  )
}

function SelectItem({
  className,
  children,
  icon,
  ...props
}: Omit<React.ComponentProps<typeof SelectPrimitive.SelectItem>, 'children'> & {
  children?: React.ReactNode
  icon?: React.ReactNode
}) {
  return (
    <SelectPrimitive.SelectItem
      className={cn(
        'relative flex min-h-10 w-full cursor-pointer scroll-my-2 items-center py-1.5 pr-12 pl-5 text-sm font-bold tracking-[0.06em] text-(--soft) uppercase outline-hidden select-none data-highlighted:bg-(--deep) data-highlighted:not-aria-selected:text-(--text) aria-selected:text-(--fg) in-data-[modality=keyboard]:data-highlighted:inset-ring-2 in-data-[modality=keyboard]:data-highlighted:inset-ring-(--fg) data-disabled:pointer-events-none data-disabled:opacity-50 in-data-[presentation=sheet]:min-h-12',
        className,
      )}
      {...props}
    >
      {icon && (
        <SelectPrimitive.SelectItemIcon className="mr-1 flex text-3xl">{icon}</SelectPrimitive.SelectItemIcon>
      )}
      <SelectPrimitive.SelectItemText className="flex flex-1 shrink-0 gap-2 whitespace-nowrap">
        {/* UI SDK's SelectItemText renders text only, so anything else has to go in as a function. */}
        {typeof children === 'string' ? children : () => children}
      </SelectPrimitive.SelectItemText>
      <SelectPrimitive.SelectItemIndicator className="pointer-events-none absolute right-5 flex size-4 items-center justify-center">
        <CheckIcon strokeWidth={3} className="pointer-events-none size-4" />
      </SelectPrimitive.SelectItemIndicator>
    </SelectPrimitive.SelectItem>
  )
}

function SelectSeparator({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.SelectSeparator>) {
  return (
    <SelectPrimitive.SelectSeparator
      className={cn('pointer-events-none mx-5 my-1.5 h-px bg-(--hair)', className)}
      {...props}
    />
  )
}

export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
}
