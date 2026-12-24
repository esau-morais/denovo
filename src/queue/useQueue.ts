import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { ClientMsg, Prefs, ServerMsg } from '../../shared/protocol.ts'
import { currentText } from '../i18n/index.ts'
import { sentName } from '../player/prefs.ts'

export type OpenOffer = Omit<Extract<ServerMsg, { t: 'offer' }>, 't'> & { accepted: boolean }
type Note = 'again' | 'back' | null
type Stopped = 'removed' | 'lost' | 'replaced' | null

const TRIES = 6

function address(p: Prefs) {
  const q = new URLSearchParams({
    game: p.game,
    server: p.server,
    mode: p.mode,
    rank: String(p.rank ?? ''),
    role: p.role,
    langs: p.langs.join(),
    mic: p.mic ? '1' : '0',
    hide: p.hide ? '1' : '0',
  })
  return `${location.origin.replace('http', 'ws')}/api/queue?${q}`
}

function chime() {
  try {
    const audio = new AudioContext()
    for (const [i, pitch] of [523, 784].entries()) {
      const tone = audio.createOscillator()
      const volume = audio.createGain()
      const at = audio.currentTime + i * 0.14
      tone.frequency.value = pitch
      tone.type = 'triangle'
      volume.gain.setValueAtTime(0.22, at)
      volume.gain.exponentialRampToValueAtTime(0.001, at + 0.35)
      tone.connect(volume).connect(audio.destination)
      tone.start(at)
      tone.stop(at + 0.36)
    }
    setTimeout(() => audio.close(), 1000)
  } catch {}
}

function tell() {
  chime()
  if (!document.hidden || !('Notification' in window) || Notification.permission !== 'granted') return
  const n = new Notification('denovo', { body: currentText().t.found })
  n.onclick = () => {
    focus()
    n.close()
  }
}

export function useQueue(prefs: Prefs, active: boolean, onDuo: (id: string) => void) {
  const [count, setCount] = useState(1)
  const [offer, setOffer] = useState<OpenOffer | null>(null)
  const [note, setNote] = useState<Note>(null)
  const [stopped, setStopped] = useState<Stopped>(null)
  const ws = useRef<WebSocket | null>(null)
  const told = useRef<number | null>(null)

  const send = (msg: ClientMsg) => {
    if (ws.current?.readyState !== WebSocket.OPEN) return false
    ws.current.send(JSON.stringify(msg))
    return true
  }
  const latestPrefs = useEffectEvent(() => prefs)
  const met = useEffectEvent(onDuo)
  const tellRank = useEffectEvent((rank: number | null) => {
    if (rank !== null && rank !== told.current && send({ t: 'rank', rank })) told.current = rank
  })
  useEffect(() => tellRank(prefs.rank), [prefs.rank])

  const { mode } = prefs
  const on = active && !stopped
  useEffect(() => {
    if (!on) return
    setOffer(null)
    setNote(null)
    setCount(1)
    let over = false
    let tries = 0
    let timer = 0
    const stop = (why: Stopped) => {
      over = true
      setOffer(null)
      setStopped(why)
    }
    const hear = (m: ServerMsg) => {
      switch (m.t) {
        case 'count':
          setCount(m.n)
          if (tries) setNote(null)
          tries = 0
          break
        case 'back':
          setOffer(null)
          setNote('back')
          break
        case 'removed':
        case 'replaced':
          stop(m.t)
          break
        case 'duo':
          over = true
          met(m.id)
          break
        case 'offer':
          setNote(null)
          setOffer({ ...m, accepted: false })
          tell()
      }
    }
    const connect = () => {
      const prefs = latestPrefs()
      told.current = prefs.rank
      const socket = new WebSocket(address({ ...prefs, mode }))
      ws.current = socket
      socket.onopen = () => tellRank(latestPrefs().rank)
      socket.onmessage = (e) => hear(JSON.parse(e.data))
      socket.onclose = () => {
        if (over) return
        if (tries >= TRIES) return stop('lost')
        setOffer(null)
        setNote('again')
        timer = window.setTimeout(connect, Math.min(15_000, 1000 * 2 ** tries++))
      }
    }
    connect()
    return () => {
      over = true
      clearTimeout(timer)
      ws.current?.close(1000)
    }
  }, [on, mode])

  const accept = () => {
    if (offer && send({ t: 'accept', id: offer.id, name: sentName(prefs, prefs.game) }))
      setOffer({ ...offer, accepted: true })
  }
  const decline = () => {
    if (offer) send({ t: 'decline', id: offer.id })
  }
  const searched = () => {
    send({ t: 'search' })
  }
  return { count, offer, note, stopped, resume: () => setStopped(null), accept, decline, searched }
}
export type QueueState = ReturnType<typeof useQueue>
