import { useMutation } from '@tanstack/react-query'
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@ui-sdk/react/dialog'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import { Radio, RadioGroup, RadioIndicator } from '@ui-sdk/react/radio'
import { Textarea } from '@ui-sdk/react/textarea'
import { cn } from 'cn'
import { FlagIcon } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { REPORT_REASONS } from '../../shared/protocol.ts'
import { refreshMe } from '../account/me.ts'
import { useText } from '../i18n/index.ts'
import { api } from '../lib/api.ts'
import { queryClient } from '../lib/query.ts'
import { Button } from '../ui/Button.tsx'
import { dialogLook } from '../ui/dialogLook.ts'

const SENDING = ['report']

function keepNoteInView(list: HTMLDivElement) {
  const resized = new ResizeObserver(() => {
    const at = document.activeElement
    if (at instanceof HTMLTextAreaElement && list.contains(at)) at.scrollIntoView({ block: 'nearest' })
  })
  resized.observe(list)
  return () => resized.disconnect()
}

export function Report({ id }: { id: string }) {
  const { t } = useText()
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState(false)
  const report = useMutation({
    mutationKey: SENDING,
    mutationFn: (f: FormData) => api(`/duos/${id}/report`, { reason: f.get('reason'), note: f.get('note') }),
    onSuccess: async () => {
      await refreshMe()
      setOpen(false)
    },
  })
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!queryClient.isMutating({ mutationKey: SENDING })) report.mutate(new FormData(e.currentTarget))
  }
  return (
    <Dialog open={open} onOpenChange={setOpen} dismissible={!report.isPending} closeOnOutsidePress={!typed}>
      <DialogTrigger className="link mt-4 flex min-h-11 items-center gap-2 font-semibold">
        <FlagIcon aria-hidden className="size-4 shrink-0" />
        {t.report}
      </DialogTrigger>
      <DialogBackdrop className={dialogLook.backdrop} />
      <DialogContent
        keepMounted
        className={cn(
          dialogLook.card,
          'top-(--visual-viewport-top) bottom-(--keyboard-inset) overflow-hidden outline-none',
        )}
      >
        <form
          className="flex max-h-[calc(var(--visual-viewport-height,100dvh)-44px)] flex-col"
          onSubmit={submit}
        >
          <div
            ref={keepNoteInView}
            className="min-h-0 overflow-y-auto overscroll-contain [scrollbar-width:thin] px-5 pt-5 pb-2"
          >
            <DialogTitle className={dialogLook.title}>{t.report}</DialogTitle>
            <DialogDescription className={dialogLook.why}>{t.reportWhy}</DialogDescription>
            <RadioGroup name="reason" required aria-label={t.report} className="mt-2">
              {REPORT_REASONS.map((r) => (
                <label
                  key={r}
                  className="flex min-h-11 cursor-pointer items-center gap-3 text-base sm:pointer-fine:min-h-9"
                >
                  <Radio
                    value={r}
                    className="grid size-5 shrink-0 place-items-center rounded-full border-2 border-current"
                  >
                    <RadioIndicator className="size-2.5 rounded-full bg-current" />
                  </Radio>
                  {t.reasons[r]}
                </label>
              ))}
            </RadioGroup>
            <Field name="note" className="mt-2 text-base font-semibold">
              <FieldLabel>{t.note}</FieldLabel>
              <Textarea
                maxLength={280}
                rows={3}
                onChange={(e) => setTyped(e.currentTarget.value !== '')}
                className="mt-2 block w-full scroll-mb-2 resize-none rounded-md border-2 border-(--line) bg-transparent p-3 font-normal"
              />
            </Field>
          </div>
          <div className="px-5 pb-5">
            <p role="alert" className="min-h-6 py-1 text-sm leading-snug font-semibold">
              {report.error && (report.error.message === 'slow' ? t.slow : t.retry)}
            </p>
            <div className="flex gap-2 sm:justify-end">
              <DialogClose
                className={cn(dialogLook.button, 'key shrink-0 max-sm:px-2')}
                disabled={report.isPending}
              >
                {t.cancel}
              </DialogClose>
              <Button
                type="submit"
                className={cn(dialogLook.button, 'go leading-tight max-sm:grow max-sm:px-2')}
                disabled={report.isPending}
              >
                {t.send}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
