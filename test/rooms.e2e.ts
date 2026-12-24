import { expect, test } from 'bun:test'

const SITE = process.env.URL ?? 'http://127.0.0.1:8787'
const run = Math.random().toString(36).slice(2, 7)

async function player(name: string) {
  const login = await fetch(`${SITE}/auth/login?as=${name}-${run}`, { redirect: 'manual' })
  const cookie = login.headers.getSetCookie()[0].split(';')[0]
  return (server: string) => {
    const q = `game=valorant&role=fill&server=${server}&mode=ranked&rank=9&langs=en&mic=1&hide=0`
    const socket = new WebSocket(`${SITE.replace('http', 'ws')}/api/queue?${q}`, {
      headers: { cookie, origin: SITE },
    } as never)
    let offers = 0
    socket.onmessage = (e) => {
      const { t } = JSON.parse(e.data)
      if (t === 'offer') offers++
      if (t === 'back') offers--
    }
    return { open: () => offers > 0 && socket.readyState === WebSocket.OPEN, close: () => socket.close() }
  }
}

test.failing('one player is never in two offers, also with two servers open in two tabs', async () => {
  const [a, b, c] = await Promise.all(['r1', 'r2', 'r3'].map(player))
  const first = [a('kr'), b('kr')]
  await Bun.sleep(1500)
  const second = [a('eu'), c('eu')]
  await Bun.sleep(1500)
  const open = [first[0], second[0]].filter((s) => s.open()).length
  for (const s of [...first, ...second]) s.close()
  expect(open).toBeLessThan(2)
})
