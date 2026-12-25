const TEXT = {
  en: {
    ask: (g, w) => [`Someone wants to play ${g}`, w],
    time: (g, w) => [`They suggested another time for ${g}`, w],
    yes: (g, w) => ['They said yes', `${g}, ${w}`],
    fit: (g) => [`Someone new fits your ${g} search`, ''],
    soon: (g, w) => [`You play ${g} soon`, w],
    review: (n) => [n === 1 ? 'Urgent report waiting' : `${n} urgent reports waiting`, ''],
    none: ['denovo', 'Something new for you'],
  },
  'pt-BR': {
    ask: (g, w) => [`Chamaram você para jogar ${g}`, w],
    time: (g, w) => [`Sugeriram outro horário para ${g}`, w],
    yes: (g, w) => ['A pessoa aceitou', `${g}, ${w}`],
    fit: (g) => [`Alguém novo combina com sua busca de ${g}`, ''],
    soon: (g, w) => [`Seu jogo de ${g} é daqui a pouco`, w],
    review: (n) => [n === 1 ? 'Denúncia urgente esperando' : `${n} denúncias urgentes esperando`, ''],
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
      const review = note?.k === 'review'
      const [title, body] = review
        ? TEXT[lang].review(note.n)
        : note && TEXT[lang][note.k]
          ? TEXT[lang][note.k](GAME[note.game], at)
          : TEXT[lang].none
      await self.registration.showNotification(title, {
        body,
        icon: '/icon.svg',
        tag: review ? 'review' : `${note?.k}${note?.game}`,
        renotify: review,
        data: review ? '/review' : note?.k === 'fit' ? '/queue' : '/',
      })
    })(),
  ),
)
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  e.waitUntil(
    (async () => {
      const to = e.notification.data
      const windows = await self.clients.matchAll({ type: 'window' })
      const open = to === '/review' ? windows.find((w) => new URL(w.url).pathname === to) : windows[0]
      if (!open) return self.clients.openWindow(to)
      await open.focus()
    })(),
  )
})
