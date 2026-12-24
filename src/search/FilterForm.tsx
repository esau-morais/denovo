import { useState } from 'react'
import {
  type Game,
  GAMES,
  type Lang,
  LANGS,
  type Mode,
  modesOf,
  MOST_LANGS,
  type Platform,
  PLATFORMS,
} from '../../shared/games.ts'
import type { Filters } from '../../shared/match.ts'
import type { Wish } from '../../shared/words.ts'
import { useText } from '../i18n/index.ts'
import { nearLangs } from '../player/guess.ts'
import { usePrefs } from '../player/prefs.ts'
import { rankIcon } from '../player/rankIcon.ts'
import { Button } from '../ui/Button.tsx'
import { Choice } from '../ui/Choice.tsx'
import { focusSoon } from '../ui/focusSoon.ts'
import { Pick } from '../ui/Pick.tsx'
import { type Kind, kindsOf, langLabel } from './label.ts'

const ANY = 'any'

type Props = { game: Game; wish: Wish; edit: (part: Partial<Wish>) => void }

function Ranks({ game, wish: { filters }, edit }: Props) {
  const { t, rankName } = useText()
  const { ranks } = GAMES[game]
  const last = ranks.length - 1
  const [low, high] = filters.ranks ?? [0, last]
  const tier = (r: number) => ranks[r].split(' ')[0]
  const set = (from: number, to: number) => {
    const { ranks: _, ...rest } = filters
    edit({ filters: from === 0 && to === last ? rest : { ...rest, ranks: [from, to] } })
  }
  const options = (from: number, to: number) => [
    { value: ANY, label: t.modes.any },
    ...ranks.slice(from, to + 1).map((_, i) => ({
      value: String(from + i),
      label: rankName(game, from + i),
      icon: rankIcon(game, from + i),
      line: i === 0 || tier(from + i) !== tier(from + i - 1),
    })),
  ]
  return (
    <div className="flex items-center gap-2 text-base font-semibold max-sm:text-sm">
      <Pick
        className="min-h-11 min-w-0 flex-1 items-center border-b-2 px-1 sm:px-2"
        label={t.search.lowest}
        value={low === 0 ? ANY : String(low)}
        onChange={(v) => set(v === ANY ? 0 : Number(v), high)}
        options={options(1, high)}
      />
      <span className="soft">{t.search.rankBetween}</span>
      <Pick
        className="min-h-11 min-w-0 flex-1 items-center border-b-2 px-1 sm:px-2"
        label={t.search.highest}
        value={high === last ? ANY : String(high)}
        onChange={(v) => set(low, v === ANY ? last : Number(v))}
        options={options(low, last - 1)}
      />
    </div>
  )
}

function Langs({ wish: { langs }, edit }: Props) {
  const text = useText()
  const { t } = text
  const { server, langs: own } = usePrefs()
  const [near] = useState(() => nearLangs(server, [...langs, ...own]))
  const [all, setAll] = useState(false)
  const choice = (group: Lang[]) => (
    <Choice
      many
      label={t.s.lang}
      value={langs}
      pick={(picked) => {
        const next = [...langs, ...group.filter((l) => !langs.includes(l))].filter(
          (l) => !group.includes(l) || picked.includes(l),
        )
        if (next.length) edit({ langs: next })
      }}
      options={group.map((l) => ({
        value: l,
        label: langLabel(text, l),
        disabled: langs.length >= MOST_LANGS && !langs.includes(l),
      }))}
    />
  )
  return (
    <>
      {choice(near)}
      {all ? (
        <div id="langs" tabIndex={-1} className="mt-2 outline-none">
          {choice((Object.keys(LANGS) as Lang[]).filter((l) => !near.includes(l)))}
        </div>
      ) : (
        <Button
          className="link mt-2 min-h-11 text-base font-semibold"
          onClick={() => {
            setAll(true)
            focusSoon('langs')
          }}
        >
          {t.search.moreLangs}
        </Button>
      )}
    </>
  )
}

function Part({ kind, ...props }: Props & { kind: Kind }) {
  const { t, roleName } = useText()
  const { game, wish, edit } = props
  const { roles, mic, ...rest } = wish.filters
  const filter = (part: Partial<Filters>) => edit({ filters: { ...rest, ...part } })
  switch (kind) {
    case 'ranks':
      return <Ranks {...props} />
    case 'roles':
      return (
        <Choice
          many
          label={t.s.role}
          value={roles ?? []}
          pick={(v) => filter({ mic, ...(v.length > 0 && { roles: v }) })}
          options={GAMES[game].roles
            .filter((r) => r !== 'fill')
            .map((r) => ({ value: r, label: roleName(r) }))}
        />
      )
    case 'mic':
      return (
        <Choice
          label={t.s.mic}
          value={mic === undefined ? [] : [String(mic)]}
          pick={([v]) => filter({ roles, ...(v && { mic: v === 'true' }) })}
          options={[
            { value: 'true', label: t.search.withMic },
            { value: 'false', label: t.search.noMic },
          ]}
        />
      )
    case 'mode':
      return (
        <Choice
          label={t.s.mode}
          value={wish.mode === 'any' ? [] : [wish.mode]}
          pick={([v]) => edit({ mode: (v as Mode | undefined) ?? 'any' })}
          options={modesOf(game)
            .filter((m) => m !== 'any')
            .map((m) => ({ value: m, label: t.modes[m] }))}
        />
      )
    case 'platform':
      return (
        <Choice
          label={t.search.platform}
          value={wish.platform ? [wish.platform] : []}
          pick={([v]) => v && edit({ platform: v as Platform })}
          options={PLATFORMS.map((p) => ({ value: p, label: t.search.platforms[p] }))}
        />
      )
    case 'langs':
      return <Langs {...props} />
  }
}

export function FilterForm(props: Props) {
  const { t } = useText()
  const names: Record<Kind, string> = {
    ranks: t.search.rank,
    roles: t.s.role,
    mic: t.s.mic,
    mode: t.s.mode,
    platform: t.search.platform,
    langs: t.s.lang,
  }
  return kindsOf(props.game).map((kind) => (
    <section key={kind} className="mt-5 first-of-type:mt-0">
      <h3 className="mb-2 text-xs font-bold tracking-[0.06em] text-(--soft) uppercase">{names[kind]}</h3>
      <Part kind={kind} {...props} />
    </section>
  ))
}
