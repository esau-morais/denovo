import { cn } from 'cn'
export function ReserveSpace({ show, all }: { show: string; all: string[] }) {
  return (
    <span className="inline-grid [text-decoration:inherit]">
      {[...new Set([show, ...all])].map((s) => (
        <span key={s} className={cn('[grid-area:1/1] [text-decoration:inherit]', s !== show && 'invisible')}>
          {s}
        </span>
      ))}
    </span>
  )
}
