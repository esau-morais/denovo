import { Toggle, ToggleGroup } from '@ui-sdk/react/toggle'

type Props = {
  label: string
  options: { value: string; label: string; disabled?: boolean }[]
  value: string[]
  many?: boolean
  pick: (value: string[]) => void
}

export function Choice({ label, options, value, many, pick }: Props) {
  return (
    <ToggleGroup
      multiple={many}
      aria-label={label}
      value={value}
      onValueChange={(v) => pick(v as string[])}
      className="flex flex-wrap gap-2"
    >
      {options.map((o) => (
        <Toggle
          key={o.value}
          value={o.value}
          disabled={o.disabled}
          className="key min-h-11 cursor-pointer rounded-md px-3.5 text-base font-bold"
        >
          {o.label}
        </Toggle>
      ))}
    </ToggleGroup>
  )
}
