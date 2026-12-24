import { Button as Base } from '@ui-sdk/react/button'
import type { ComponentProps } from 'react'
import { useText } from '../i18n/index.ts'

export function Button(props: ComponentProps<typeof Base>) {
  const { t } = useText()
  return <Base focusableWhenDisabled pendingAnnouncement={t.busy} {...props} />
}
