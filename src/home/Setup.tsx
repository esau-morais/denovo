import { SegmentedControl, SegmentedControlItem } from '@ui-sdk/react/segmented-control'
import { cn } from 'cn'
import type { ReactNode } from 'react'
import { type Game, GAMES, type Mode, modesOf } from '../../shared/games.ts'
import { useText } from '../i18n/index.ts'
import { changePrefs, usePrefs } from '../player/prefs.ts'
import { Pick } from '../ui/Pick.tsx'

export const SHORT: Record<Game, string> = {
  valorant: 'Valorant',
  lol: 'LoL',
  tft: 'TFT',
  overwatch: 'Overwatch',
}
const CELL =
  'h-[clamp(58px,8.4dvh,68px)] w-full items-center px-2 pt-5 text-[clamp(15px,3.2cqw,18px)] font-medium @min-[330px]:px-3 @min-[480px]:px-4'
const PICK = cn('peer border-b-0 focus-visible:shadow-none', CELL)

export function Setup() {
  const { t, serverName, roleName } = useText()
  const p = usePrefs()
  const game = GAMES[p.game],
    roles = game.roles.length > 0
  return (
    <div className="frame relative mt-[clamp(16px,3.2dvh,32px)] overflow-hidden rounded-lg">
      <SegmentedControl
        aria-label={t.s.game}
        value={p.game}
        onValueChange={(g) => changePrefs({ game: g as Game })}
        className="grid grid-cols-[1.2fr_0.7fr_0.7fr_1.35fr]"
      >
        {(Object.keys(GAMES) as Game[]).map((g) => (
          <SegmentedControlItem
            key={g}
            value={g}
            aria-label={GAMES[g].name}
            className="-mr-px -mb-px grid min-h-[clamp(49px,7dvh,59px)] cursor-pointer place-items-center text-[clamp(15px,3.2cqw,18px)] font-semibold transition-colors duration-120 ease-out focus-visible:outline-2 focus-visible:-outline-offset-6 focus-visible:outline-current data-checked:bg-(--fg) data-checked:text-(--on) data-unchecked:hover:bg-(--fg)/10"
          >
            {SHORT[g]}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
      <div className="relative grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] border-t-2 border-(--line)">
        <Cell label={t.s.server}>
          <Pick
            className={PICK}
            label={t.s.server}
            value={p.server}
            onChange={(v) => changePrefs({ server: v })}
            options={Object.keys(game.servers).map((v) => ({ value: v, label: serverName(v) }))}
          />
        </Cell>
        <Cell at="border-l" label={t.s.mic}>
          <Pick
            className={PICK}
            label={t.s.mic}
            value={p.mic ? '1' : '0'}
            onChange={(v) => changePrefs({ mic: v === '1' })}
            options={[
              { value: '1', label: t.s.on },
              { value: '0', label: t.s.off },
            ]}
          />
        </Cell>
      </div>
      <div className={cn('grid border-t border-(--hair)', roles && 'grid-cols-2')}>
        <Cell label={t.s.mode}>
          <Pick
            className={PICK}
            label={t.s.mode}
            value={p.mode}
            onChange={(v) => changePrefs({ mode: v as Mode })}
            options={modesOf(p.game).map((m) => ({ value: m, label: t.modes[m] }))}
          />
        </Cell>
        {roles && (
          <Cell at="border-l" label={t.s.role}>
            <Pick
              className={PICK}
              label={t.s.role}
              value={p.role}
              onChange={(v) => changePrefs({ role: v })}
              options={game.roles.map((r) => ({ value: r, label: roleName(r) }))}
            />
          </Cell>
        )}
      </div>
    </div>
  )
}

function Cell({ label, at, children }: { label: string; at?: string; children: ReactNode }) {
  return (
    <div className={cn('relative min-w-0 border-(--hair)', at)}>
      {children}
      <span
        aria-hidden
        className="pointer-events-none absolute top-[clamp(7px,1.2dvh,11px)] left-2 text-xs leading-tight text-(--soft) peer-focus-visible:text-(--bg) @min-[330px]:left-3 @min-[480px]:left-4"
      >
        {label}
      </span>
    </div>
  )
}
