import { Link } from '@tanstack/react-router'
import { cn } from 'cn'
import { useText } from '../i18n/index.ts'

export function Logo({ className, onClick }: { className?: string; onClick?: () => void }) {
  const { lang } = useText()
  return (
    <Link
      key={lang}
      to="/"
      activeOptions={{ exact: true }}
      onClick={onClick}
      translate="no"
      className={cn('wide brand relative text-2xl before:absolute before:-inset-2', className)}
    >
      denovo
    </Link>
  )
}
