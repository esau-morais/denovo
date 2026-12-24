import { cn } from 'cn'

export function Caret({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 10 6"
      className={cn(
        'pointer-events-none h-auto w-2 shrink-0 self-center fill-current transition-transform duration-150 group-data-open/trigger:rotate-180',
        className,
      )}
    >
      <path d="M0 0h10L5 6z" />
    </svg>
  )
}
