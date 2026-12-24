import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@ui-sdk/react/alert-dialog'
import { cn } from 'cn'
import type { ReactNode } from 'react'

const BUTTON = 'min-h-11 cursor-pointer rounded-md px-4 text-sm font-bold sm:pointer-fine:min-h-9'

type Props = {
  children: ReactNode
  label?: string
  className: string
  disabled?: boolean
  ask: string
  why: string
  no: string
  yes: string
  onYes: () => unknown
}

export function Confirm({ children, label, className, disabled, ask, why, no, yes, onYes }: Props) {
  return (
    <AlertDialog>
      <AlertDialogTrigger aria-label={label} className={className} disabled={disabled}>
        {children}
      </AlertDialogTrigger>
      <AlertDialogBackdrop className="fixed inset-0 bg-black/60 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
      <AlertDialogContent className="card fixed inset-0 m-auto h-fit max-h-[calc(100dvh-40px)] w-[min(400px,100vw-40px)] overflow-y-auto overscroll-contain p-5 transition-[opacity,translate] duration-150 ease-out data-ending-style:opacity-0 data-starting-style:translate-y-2 data-starting-style:opacity-0">
        <AlertDialogTitle className="text-lg leading-tight font-extrabold tracking-[0.04em] uppercase">
          {ask}
        </AlertDialogTitle>
        <AlertDialogDescription className="mt-1.5 text-sm leading-snug break-words text-(--soft)">
          {why}
        </AlertDialogDescription>
        <div className="mt-5 grid grid-cols-2 gap-2 sm:flex sm:justify-end">
          <AlertDialogClose className={cn(BUTTON, 'key')}>{no}</AlertDialogClose>
          <AlertDialogClose
            className={cn(BUTTON, 'go')}
            value="confirm"
            onClick={() => {
              onYes()
            }}
          >
            {yes}
          </AlertDialogClose>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  )
}
