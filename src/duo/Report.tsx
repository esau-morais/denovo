import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '@ui-sdk/react/collapsible'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import { Radio, RadioGroup, RadioIndicator } from '@ui-sdk/react/radio'
import { Textarea } from '@ui-sdk/react/textarea'
import { type FormEvent, useState } from 'react'
import { REPORT_REASONS } from '../../shared/protocol.ts'
import { useText } from '../i18n/index.ts'
import { Button } from '../ui/Button.tsx'
import type { Send } from './DuoScreen.tsx'

export function Report({ busy, send }: { busy: boolean; send: Send }) {
  const { t } = useText()
  const [open, setOpen] = useState(false)
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    send('report', { reason: f.get('reason'), note: f.get('note') })
  }
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="mt-4 max-w-md">
      <CollapsibleTrigger className="soft link block text-sm">{t.report}</CollapsibleTrigger>
      <CollapsiblePanel>
        <form className="border-t-2 border-(--line) pt-3" onSubmit={submit}>
          <RadioGroup name="reason" required aria-label={t.report}>
            {REPORT_REASONS.map((r) => (
              <label key={r} className="flex min-h-11 cursor-pointer items-center gap-3 text-base">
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
          <Field name="note" className="mt-3 text-base font-semibold">
            <FieldLabel>{t.note}</FieldLabel>
            <Textarea
              maxLength={280}
              rows={3}
              className="mt-2 block w-full rounded-md border-2 border-(--line) bg-transparent p-3 font-normal"
            />
          </Field>
          <div className="mt-3 flex flex-wrap items-center gap-6">
            <Button type="submit" className="btn" disabled={busy}>
              {t.send}
            </Button>
            <Button className="link" onClick={() => setOpen(false)}>
              {t.cancel}
            </Button>
          </div>
        </form>
      </CollapsiblePanel>
    </Collapsible>
  )
}
