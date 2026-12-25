import { cn } from 'cn'
import { XIcon } from 'lucide-react'
import { useRef, useState } from 'react'
import type { Player } from '../account/me.ts'
import { useText } from '../i18n/index.ts'
import { usePrefs } from '../player/prefs.ts'
import { Button } from '../ui/Button.tsx'
import { DiscordMark } from '../ui/DiscordMark.tsx'
import { answerInvite, DISCORD_URL, playedTogether, useInviteAnswer } from './discord.ts'

export function DiscordInvite({ duos }: Pick<Player, 'duos'>) {
  const { t } = useText()
  const { hide } = usePrefs()
  const answer = useInviteAnswer()
  const [shown] = useState(answer === null && playedTogether({ duos }))
  const place = useRef<HTMLElement>(null)
  if (!shown) return null

  const closed = answer === 'closed'
  const close = () => {
    answerInvite('closed')
    place.current?.focus({ preventScroll: true })
  }
  return (
    <aside
      ref={place}
      tabIndex={-1}
      aria-label={t.community.label}
      className={cn(
        'discord-invite absolute inset-x-0 z-30 mx-auto w-fit max-w-[calc(100vw-24px)] outline-none',
        closed && 'pointer-events-none',
      )}
    >
      <div
        inert={closed}
        className={cn(
          'pill flex h-12 items-center rounded-full bg-(--pop) pr-0.5 pl-5 text-sm leading-tight ring-1 ring-(--pop-ring) transition-opacity duration-150 ease-out max-[350px]:pl-4',
          closed && 'opacity-0',
        )}
      >
        <DiscordMark className="mr-3 size-5 shrink-0 max-md:hidden" />
        <p className="min-w-0">
          <strong className="block font-bold xl:inline">{t.community.h}</strong>{' '}
          <span className="soft block xl:inline">{hide ? t.community.hidden : t.community.seen}</span>
        </p>
        <a
          href={DISCORD_URL}
          target="_blank"
          rel="noreferrer"
          onClick={() => answerInvite('joined')}
          className="join ml-3 grid h-11 shrink-0 place-items-center font-bold max-[350px]:ml-1.5"
        >
          <span className="grid h-8 place-items-center rounded-full bg-(--title) px-3.5 text-(--bg) max-[350px]:px-3">
            {t.community.join}
          </span>
        </a>
        <Button
          aria-label={t.community.close}
          onClick={close}
          className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-(--soft) hover:text-(--text)"
        >
          <XIcon aria-hidden className="size-5" />
        </Button>
      </div>
      <p role="status" className="sr-only">
        {closed && t.community.closed}
      </p>
    </aside>
  )
}
