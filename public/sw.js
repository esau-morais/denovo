const TEXT = {
  en: {
    ask: (g, w) => [`Someone wants to play ${g}`, w],
    time: (g, w) => [`They suggested another time for ${g}`, w],
    yes: (g, w) => ['They said yes', `${g}, ${w}`],
    fit: (g) => [`Someone new fits your ${g} search`, ''],
    soon: (g, w) => [`You play ${g} soon`, w],
    none: ['denovo', 'Something new for you'],
  },
  'pt-BR': {
    ask: (g, w) => [`Chamaram você para jogar ${g}`, w],
    time: (g, w) => [`Sugeriram outro horário para ${g}`, w],
    yes: (g, w) => ['A pessoa aceitou', `${g}, ${w}`],
    fit: (g) => [`Alguém novo combina com sua busca de ${g}`, ''],
    soon: (g, w) => [`Seu jogo de ${g} é daqui a pouco`, w],
    none: ['denovo', 'Tem novidade para você'],
  },
}
const GAME = { valorant: 'Valorant', lol: 'League of Legends', tft: 'TFT', overwatch: 'Overwatch' }
const lang =
  new URL(location.href).searchParams.get('lang') in TEXT
    ? new URL(location.href).searchParams.get('lang')
    : 'en'

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('push', (e) =>
  e.waitUntil(
    (async () => {
      let note = null
      try {
        const sub = await self.registration.pushManager.getSubscription()
        const res = await fetch('/api/push/note', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        })
        if (res.ok) note = await res.json()
      } catch {}
      const at = note?.at
        ? new Intl.DateTimeFormat(lang, {
            weekday: 'short',
            day: 'numeric',
            month: 'short',
            hour: 'numeric',
            minute: '2-digit',
          }).format(note.at)
        : ''
      const [title, body] =
        note && TEXT[lang][note.k] ? TEXT[lang][note.k](GAME[note.game], at) : TEXT[lang].none
      await self.registration.showNotification(title, {
        body,
        icon: '/icon.svg',
        tag: `${note?.k}${note?.game}`,
        data: note?.k === 'fit' ? '/queue' : '/',
      })
    })(),
  ),
)
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  e.waitUntil(
    (async () => {
      const [open] = await self.clients.matchAll({ type: 'window' })
      if (!open) return self.clients.openWindow(e.notification.data)
      await open.focus()
    })(),
  )
})
