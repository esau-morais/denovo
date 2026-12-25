import { Field, FieldError, FieldLabel } from '@ui-sdk/react/field'
import { Input } from '@ui-sdk/react/input'
import { type FormEvent, useState } from 'react'
import { type Game, gameName, GAMES } from '../../shared/games.ts'
import { useText } from '../i18n/index.ts'
import { Button } from '../ui/Button.tsx'
import { Place } from '../ui/Place.tsx'
import { Title } from '../ui/Title.tsx'
import { changeName, changePrefs, hiddenName, usePrefs } from './prefs.ts'

const EXAMPLE = { 'Riot ID': 'Kai#BR1', BattleTag: 'Kai#11234' }

type Props = {
  game: Game
  server: string
  busy?: boolean
  back: () => void
  done?: (name: string | undefined) => void
}

export function AskName({ game, server, busy = false, back, done }: Props) {
  const { t } = useText()
  const { nameKind } = GAMES[game]
  const old = hiddenName(usePrefs(), game)
  const [bad, setBad] = useState(false)
  const send = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const typed = gameName(game, new FormData(e.currentTarget).get('name'))
    if (!typed) return setBad(true)
    changeName(game, typed)
    done?.(typed)
  }
  return (
    <form noValidate onSubmit={send}>
      <Place game={game} server={server} />
      <Title className="mt-2 max-w-[11ch]">{t.askName(nameKind)}</Title>
      <p className="mt-6 max-w-[42ch] text-lg leading-relaxed @max-[440px]:min-h-[4lh]">{t.askNameWhy}</p>
      <Field name="name" invalid={bad || undefined} className="mt-6">
        <FieldLabel className="sr-only">{nameKind}</FieldLabel>
        <Input
          defaultValue={old}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          maxLength={30}
          placeholder={EXAMPLE[nameKind]}
          onValueChange={() => setBad(false)}
          className="block w-full max-w-[380px] rounded-md border-2 border-(--line) bg-transparent px-4 py-3 text-2xl font-bold placeholder:font-medium placeholder:text-(--soft)"
        />
        <div className="mt-2 min-h-[1.5em] font-semibold">
          {bad && <FieldError match>{t.nameBad(EXAMPLE[nameKind])}</FieldError>}
        </div>
      </Field>
      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-1">
        <Button type="submit" className="btn" disabled={busy}>
          {t.ageGo}
        </Button>
        <Button
          className="link font-semibold"
          disabled={busy}
          onClick={() => {
            changePrefs({ hide: false })
            done?.(undefined)
          }}
        >
          {t.showInstead}
        </Button>
        <Button className="link font-semibold" onClick={back}>
          {t.back_}
        </Button>
      </div>
    </form>
  )
}
