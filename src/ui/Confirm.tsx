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
import { dialogLook } from './dialogLook.ts'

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
      <AlertDialogBackdrop className={dialogLook.backdrop} />
      <AlertDialogContent
        className={cn(dialogLook.card, 'max-h-[calc(100dvh-40px)] overflow-y-auto overscroll-contain p-5')}
      >
        <AlertDialogTitle className={dialogLook.title}>{ask}</AlertDialogTitle>
        <AlertDialogDescription className={dialogLook.why}>{why}</AlertDialogDescription>
        <div className="mt-5 grid grid-cols-2 gap-2 sm:flex sm:justify-end">
          <AlertDialogClose className={cn(dialogLook.button, 'key')}>{no}</AlertDialogClose>
          <AlertDialogClose
            className={cn(dialogLook.button, 'go')}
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
