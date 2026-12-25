import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { cn } from 'cn'
import type { ReactNode } from 'react'
import { type AdminView, URGENT_CONTACT } from '../../shared/protocol.ts'
import { useConfig } from '../account/me.ts'
import { askToNotify, subscribe, useNotify, whereToAllow } from '../account/push.ts'
import { useText } from '../i18n/index.ts'
import { api } from '../lib/api.ts'
import { Button } from '../ui/Button.tsx'
import { Confirm } from '../ui/Confirm.tsx'
import { Sheet } from './Sheet.tsx'

const BUTTON =
  'min-h-11 cursor-pointer rounded-md border-2 border-(--line) px-4 font-bold hover:bg-(--fg) hover:text-(--on)'

type Act = (path: string, body?: object) => Promise<unknown>

function Block({ name, n, children }: { name: string; n: number; children: ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="border-b-2 border-(--line) pb-2 text-2xl font-bold">
        {name} ({n})
      </h2>
      {n ? <ul>{children}</ul> : <p className="mt-3">Nothing here.</p>}
    </section>
  )
}

function Report({ report: r, act }: { report: AdminView['reports'][number]; act: Act }) {
  const { when } = useText()
  const answer = (how: 'clear' | 'warn' | 'ban' | 'hold') => act(`report/${r.id}`, { act: how })
  return (
    <li className="border-b-2 border-(--hair) py-5">
      <p className="text-lg font-bold">
        {r.urgent ? 'Urgent. ' : ''}
        {r.handle ?? 'Deleted account'}
        {r.name && ` (shown as ${r.name})`}
        {r.banned ? ', banned' : ''}: {r.reason}
      </p>
      <p className="mt-1">
        {when(r.at)}. From {r.sender ?? 'a deleted account'}, met by {r.source ?? 'a pair since deleted'}
        {r.game ? ` in ${r.game}` : ''}. Open reports from {r.people} {r.people === 1 ? 'person' : 'people'}.
        AI sorted it as {r.triage ?? 'nothing yet'}.
      </p>
      {r.note && <p className="mt-2 text-base break-words">"{r.note}"</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button className={BUTTON} onClick={() => answer('clear')}>
          Clear
        </Button>
        {r.handle && r.reason !== 'minor' && (
          <Confirm
            className={BUTTON}
            ask="Confirm this report?"
            why={`${r.handle}'s matches see it (${r.reason}) for 6 months.`}
            no="Cancel"
            yes="Confirm it"
            onYes={() => answer('warn')}
          >
            Confirm report
          </Confirm>
        )}
        <Confirm
          className={BUTTON}
          ask="Ban this account?"
          why={r.handle ?? 'The account has no name.'}
          no="Cancel"
          yes="Ban"
          onYes={() => answer('ban')}
        >
          Ban
        </Confirm>
        <Button className={BUTTON} onClick={() => answer('hold')}>
          {r.hold ? 'Kept as evidence' : 'Keep as evidence'}
        </Button>
      </div>
    </li>
  )
}

function Message({ message: m, act }: { message: AdminView['messages'][number]; act: Act }) {
  const { when } = useText()
  return (
    <li className="border-b-2 border-(--hair) py-5">
      <p className="font-bold">
        {m.kind === URGENT_CONTACT ? 'Urgent. ' : ''}
        {m.kind}, {when(m.at)}
        {m.handle ? `, signed in as ${m.handle}` : ''}
      </p>
      <p className="mt-2 text-base break-words whitespace-pre-line">{m.body}</p>
      <p className="mt-2 break-words">Reply to: {m.reply || 'no address given'}</p>
      <div className="mt-3">
        <Button className={BUTTON} onClick={() => act(`message/${m.id}`)}>
          Done
        </Button>
      </div>
    </li>
  )
}

function Alerts() {
  const { t } = useText()
  const notify = useNotify()
  const key = useConfig()?.push
  const { data: subscribed, refetch } = useQuery({
    queryKey: ['alerts', notify, key],
    queryFn: () => subscribe(key),
    enabled: key !== undefined && notify === 'on',
    staleTime: 0,
    gcTime: 0,
  })
  const on = notify === 'on' && subscribed
  const turnOn = async () => {
    await askToNotify()
    if (notify === 'on') await refetch()
  }
  return (
    <div className="mt-6 min-h-21 text-base">
      {on === true && <p role="status">This browser tells you about urgent reports.</p>}
      {on === false && (
        <>
          <p role="status" className="font-bold">
            Notifications are off in this browser.
          </p>
          {notify === 'blocked' ? (
            <p>{t.profile.blocked[whereToAllow()]}</p>
          ) : notify === 'none' ? (
            <p>
              This browser cannot show them. An iPhone needs iOS 26 and denovo opened from the Home Screen.
            </p>
          ) : (
            <Button className={cn(BUTTON, 'mt-3')} onClick={turnOn}>
              Turn on
            </Button>
          )}
        </>
      )}
    </div>
  )
}

export function ReviewScreen() {
  const queries = useQueryClient()
  const { data, isError } = useQuery({
    queryKey: ['admin'],
    queryFn: () => api<AdminView>('/admin'),
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: true,
  })
  const send = useMutation({
    mutationFn: ({ path, body = {} }: { path: string; body?: object }) => api(`/admin/${path}`, body),
    onSuccess: () => queries.invalidateQueries({ queryKey: ['admin'] }),
  })
  const act: Act = (path, body) => send.mutateAsync({ path, body }).catch(() => {})
  if (isError)
    return (
      <Sheet title="Review">
        <p className="mt-6 text-base">Sign in on the home page with the owner's Discord account first.</p>
      </Sheet>
    )
  if (!data) return <Sheet title="Review" />
  const { reports, messages, banned, stats, lasting } = data
  return (
    <Sheet title="Review">
      <p className="mt-4 text-base">
        {stats.users} accounts. In the last 7 days: {stats.pairs} pairs, {stats.kept} where both said yes.
      </p>
      <Alerts />
      <p role="alert" className="font-bold">
        {send.error && 'That did not work. Try again.'}
      </p>
      <Block name="Reports" n={reports.length}>
        {reports.map((r) => (
          <Report key={r.id} report={r} act={act} />
        ))}
      </Block>
      <Block name="What makes pairs last" n={lasting[0].n}>
        {lasting.map((l) => (
          <li key={l.name} className="flex justify-between gap-4 border-b-2 border-(--hair) py-3">
            <span className="font-bold">{l.name}</span>
            <span className="tabular-nums">
              {l.n
                ? `${l.kept} of ${l.n} ended with two yeses (${Math.round((100 * l.kept) / l.n)}%)`
                : 'no pairs yet'}
            </span>
          </li>
        ))}
      </Block>
      <Block name="Messages" n={messages.length}>
        {messages.map((m) => (
          <Message key={m.id} message={m} act={act} />
        ))}
      </Block>
      <Block name="Banned" n={banned.length}>
        {banned.map((b) => (
          <li key={b.id} className="flex items-center justify-between gap-4 border-b-2 border-(--hair) py-3">
            <span className="min-w-0 truncate font-bold">{b.handle}</span>
            <Button className={BUTTON} onClick={() => act(`unban/${b.id}`)}>
              Unban
            </Button>
          </li>
        ))}
      </Block>
    </Sheet>
  )
}
