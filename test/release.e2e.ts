import { afterAll, beforeAll, expect, it } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { openPage, type Page } from '../scripts/browser.ts'

const csp = readFileSync('dist/_headers', 'utf8').match(/Content-Security-Policy: (.*)/)![1]
const KEEP = 'public, max-age=0, stale-while-revalidate=31536000'
let isMissing = (_file: string) => false
const server = Bun.serve({
  port: 0,
  fetch(request) {
    const { pathname } = new URL(request.url)
    if (pathname.startsWith('/api/')) return Response.json(pathname === '/api/me' ? null : {})
    const file = `dist${pathname === '/' ? '/index.html' : pathname}`
    const headers = { 'content-security-policy': csp, 'cache-control': KEEP }
    if (!existsSync(file) || isMissing(pathname)) return new Response('no', { status: 404, headers })
    return new Response(Bun.file(file), {
      headers: file.endsWith('.html') ? { ...headers, 'cache-control': 'no-cache' } : headers,
    })
  },
})
let page: Page
beforeAll(async () => {
  page = await openPage()
})
afterAll(() => {
  page.view.close()
  server.stop(true)
})

const inUse = () => [...readFileSync('dist/index.html', 'utf8').matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)]

it.serial.each([
  ['the main script', (file: string) => /\/index-.*\.js$/.test(file)],
  ['a file that the main script needs', (file: string) => file.startsWith('/assets/Logo-')],
  ['the styles', (file: string) => file.endsWith('.css')],
])(
  'opens by itself when %s comes late, and is missing now and then',
  async (_, isLate) => {
    expect(inUse().filter(([, file]) => isLate(file))).toHaveLength(1)
    const opened = Date.now()
    let asked = 0
    isMissing = (file) => isLate(file) && (Date.now() - opened < 5000 || asked++ % 2 === 1)
    await page.view.cdp('Network.clearBrowserCache')
    await page.view.navigate(server.url.href)
    const isOpen = `!!document.querySelector('h1') && getComputedStyle(document.body).margin === '0px'`
    while (Date.now() - opened < 15_000) {
      if (await page.see<boolean>(isOpen).catch(() => false)) break
      await Bun.sleep(100)
    }
    expect(await page.see<boolean>(isOpen)).toBe(true)
    expect(Date.now() - opened).toBeGreaterThan(5000)
  },
  25_000,
)
