import { useState } from 'react'
import { type Player, useMe, useNoAnswer } from '../account/me.ts'
import { countOf, lastVisit, longWait } from './lastVisit.ts'

type View =
  | { is: 'blank' }
  /** `waiting` is how many plans came too late to take the place of the title. */
  | { is: 'title'; waiting: number; open: () => void }
  /** `room` is how many rows this tab showed, so how many fit without moving the form. */
  | { is: 'plans to come'; room: number }
  | { is: 'plans'; me: Player; room?: number }

/** What the page says before the account is here, from what this tab showed last time. */
function useGuess() {
  const me = useMe()
  const noAnswer = useNoAnswer()
  const waits = me === undefined || noAnswer
  const [last, setLast] = useState(() => (waits ? lastVisit() : null))
  const tooLong = longWait.use()
  if (waits && tooLong && last === 'unsure') setLast('out')
  return { me, noAnswer, waits, last, signedIn: waits ? typeof last === 'number' : me !== null }
}

/** The first view stays when the account comes late: a list keeps its height, and a title keeps its place. */
export function useView() {
  const { me, noAnswer, last, signedIn } = useGuess()
  const [opened, setOpened] = useState(false)
  const [listed, setListed] = useState(false)
  const plans = me ? countOf(me) : 0
  if (plans && !listed) setListed(true)

  function view(): View {
    if (me === undefined && last === 'unsure') return { is: 'blank' }
    const title = (waiting = 0): View => ({ is: 'title', waiting, open: () => setOpened(true) })
    if (typeof last === 'number' && last > 0) {
      if (!me) return { is: 'plans to come', room: last }
      return plans || !listed ? { is: 'plans', me, room: last } : title()
    }
    if (!me || !plans) return title()
    return last === null || last === 'unsure' || opened ? { is: 'plans', me } : title(plans)
  }
  /** Once drawn, "Hide my Discord" and the age line keep their place. Someone this tab knows never gets them late. */
  return {
    noAnswer,
    signedIn,
    forNewPeople: last === 'out' || (!signedIn && typeof last !== 'number'),
    view: view(),
  }
}

export function useSignedOut() {
  const { me, last, signedIn } = useGuess()
  return !signedIn && !(me === undefined && last === 'unsure')
}
