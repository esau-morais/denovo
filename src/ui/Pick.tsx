import { Fragment } from 'react'
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from './Select.tsx'

type Option = { value: string; label: string; line?: boolean; icon?: string | null }
type Props = {
  label: string
  value: string | null
  onChange: (v: string) => void
  options: Option[]
  placeholder?: string
  note?: string
  disabled?: boolean
  className: string
}

function Icon({ src }: { src: string | null }) {
  if (src)
    return (
      <img
        key={src}
        src={src}
        alt=""
        width={28}
        height={28}
        onError={(e) => (e.currentTarget.style.visibility = 'hidden')}
        className="size-[1.1em] shrink-0 object-contain"
      />
    )
  return (
    <span aria-hidden className="grid size-[1.1em] shrink-0 place-items-center">
      <span className="size-[0.55em] rounded-full border-2 border-current opacity-50" />
    </span>
  )
}

export function Pick({ label, value, onChange, options, placeholder, note, disabled, className }: Props) {
  const icon = options.find((o) => o.value === value)?.icon
  return (
    <Select
      items={options}
      value={value}
      placeholder={placeholder}
      presentation="auto"
      onValueChange={(v) => {
        if (v !== null) onChange(v)
      }}
    >
      <SelectTrigger aria-label={label} disabled={disabled} className={className}>
        {icon !== undefined && (
          <span className="mr-[0.08em] inline-grid self-center rounded-[0.25em] bg-(--deep) p-[0.12em] text-(--text)">
            <Icon src={icon} />
          </span>
        )}
        <SelectValue className="min-w-0 grow truncate" />
      </SelectTrigger>
      <SelectContent align="start" alignItemWithTrigger={false} sideOffset={8} aria-label={label}>
        {options.map((o) => (
          <Fragment key={o.value}>
            {o.line && <SelectSeparator />}
            <SelectItem value={o.value} icon={o.icon !== undefined && <Icon src={o.icon} />}>
              {o.label}
            </SelectItem>
          </Fragment>
        ))}
        {note && (
          <p role="presentation" className="max-w-[17rem] px-5 pt-2 pb-3 text-xs leading-snug text-(--soft)">
            {note}
          </p>
        )}
      </SelectContent>
    </Select>
  )
}
