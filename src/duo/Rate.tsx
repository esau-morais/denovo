import { Toggle, ToggleGroup } from '@ui-sdk/react/toggle'
import { useState } from 'react'
import { SAID, type Said } from '../../shared/protocol.ts'
import { useText } from '../i18n/index.ts'
import { Button } from '../ui/Button.tsx'
import { Title } from '../ui/Title.tsx'

export function Rate({ busy, done }: { busy: boolean; done: (tags: Said[]) => Promise<void> }) {
  const { t } = useText()
  const [tags, setTags] = useState<Said[]>([])
  return (
    <>
      <Title className="mt-2 max-w-[12ch]">{t.rate.h}</Title>
      <p className="mt-6 max-w-[42ch] text-lg leading-relaxed">{t.rate.why}</p>
      <ToggleGroup
        multiple
        aria-label={t.rate.h}
        value={tags}
        onValueChange={(v) => setTags(v as Said[])}
        className="mt-6 flex max-w-[460px] flex-wrap gap-2.5"
      >
        {SAID.map((x) => (
          <Toggle
            key={x}
            value={x}
            className="key min-h-12 cursor-pointer rounded-md px-4 text-base font-bold"
          >
            {t.traits[x]}
          </Toggle>
        ))}
      </ToggleGroup>
      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-1">
        <Button className="btn" disabled={busy || !tags.length} onClick={() => done(tags)}>
          {t.rate.send}
        </Button>
        <Button className="link font-semibold" disabled={busy} onClick={() => done([])}>
          {t.rate.skip}
        </Button>
      </div>
    </>
  )
}
