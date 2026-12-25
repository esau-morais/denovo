import { useMutation } from '@tanstack/react-query'
import { Field, FieldError, FieldLabel } from '@ui-sdk/react/field'
import { Input } from '@ui-sdk/react/input'
import { Textarea } from '@ui-sdk/react/textarea'
import { type FormEvent, useState } from 'react'
import { CONTACT_KINDS, type ContactKind } from '../../shared/protocol.ts'
import { useText } from '../i18n/index.ts'
import { api } from '../lib/api.ts'
import { Button } from '../ui/Button.tsx'
import { Pick } from '../ui/Pick.tsx'
import { Status } from '../ui/Status.tsx'
import { Sheet } from './Sheet.tsx'

const FIELD = 'mt-1 block w-full rounded-md border-2 border-(--line) bg-transparent px-3 py-2.5 text-base'

export function ContactScreen() {
  const { t } = useText()
  const [kind, setKind] = useState<ContactKind>('privacy')
  const [empty, setEmpty] = useState(false)
  const contact = useMutation({
    mutationFn: (f: FormData) => api('/contact', { kind, body: f.get('body'), reply: f.get('reply') }),
  })
  const send = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const letter = new FormData(e.currentTarget)
    if (String(letter.get('body')).trim()) return contact.mutate(letter)
    setEmpty(true)
    e.currentTarget.querySelector<HTMLTextAreaElement>('[name=body]')?.focus()
  }
  return (
    <Sheet title={t.contactH}>
      {contact.isSuccess ? (
        <Status className="mt-6 text-xl font-semibold">{t.contactOk}</Status>
      ) : (
        <form noValidate className="mt-4 max-w-[560px]" onSubmit={send}>
          <p className="text-base leading-relaxed">{t.contactWhy}</p>
          <div className="mt-6 text-base font-semibold">
            <span className="block">{t.kind}</span>
            <Pick
              className="relative mt-1 w-full px-2 py-1.5 before:absolute before:inset-x-0 before:-inset-y-2.5"
              label={t.kind}
              value={kind}
              onChange={(v) => setKind(v as ContactKind)}
              options={CONTACT_KINDS.map((k) => ({ value: k, label: t.kinds[k] }))}
            />
          </div>
          <Field name="body" invalid={empty || undefined} className="mt-6 font-semibold">
            <FieldLabel>{t.message}</FieldLabel>
            <Textarea
              required
              maxLength={2000}
              rows={6}
              onValueChange={() => setEmpty(false)}
              className={FIELD}
            />
            <div className="mt-1 min-h-[1.5em]">
              {empty && <FieldError match>{t.messageEmpty}</FieldError>}
            </div>
          </Field>
          <Field name="reply" className="mt-3 font-semibold">
            <FieldLabel>{t.replyTo}</FieldLabel>
            <Input
              maxLength={120}
              autoComplete="email"
              autoCapitalize="off"
              spellCheck={false}
              className={FIELD}
            />
          </Field>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <Button type="submit" className="btn" disabled={contact.isPending}>
              {t.contactSend}
            </Button>
            <p role="alert" className="font-semibold">
              {contact.error && (contact.error.message === 'slow' ? t.slow : t.retry)}
            </p>
          </div>
        </form>
      )}
    </Sheet>
  )
}
