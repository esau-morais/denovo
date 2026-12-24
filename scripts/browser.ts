import { exists, mkdir, readdir, rm } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { Cookie } from 'bun'
import en from '../src/i18n/en.ts'
import pt from '../src/i18n/pt-BR.ts'

const CHROME = join(homedir(), '.cache/denovo-checks/chrome')
const TEXTS = { en, 'pt-BR': pt }
export type Lang = keyof typeof TEXTS
export const LANGS = Object.keys(TEXTS) as Lang[]
export const SIZES = [
  [320, 568],
  [390, 844],
  [768, 1024],
  [1440, 900],
] as const

export const site = new URL(process.env.URL ?? 'http://localhost:5173')
if (!['localhost', '127.0.0.1'].includes(site.hostname)) throw new Error(`${site} is not a local server.`)

/** Chrome leaves 40 MB behind for each run, and /tmp is in memory here. So each run deletes what finished runs left. */
async function profile() {
  const all = join(homedir(), '.cache/denovo-checks/profiles')
  await mkdir(all, { recursive: true })
  for (const pid of await readdir(all))
    if (!(await exists(`/proc/${pid}`))) await rm(join(all, pid), { recursive: true, force: true })
  return join(all, String(process.pid))
}

export type Page = Awaited<ReturnType<typeof openPage>>

export async function openPage() {
  const problems = new Set<string>()
  const view = new Bun.WebView({
    backend: { type: 'chrome', path: (await exists(CHROME)) ? CHROME : undefined },
    dataStore: { directory: await profile() },
    console: (type, ...said) => {
      if (type === 'error') problems.add(said.join(' ').slice(0, 200))
    },
  })
  await view.navigate('about:blank')
  await view.cdp('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
  })
  const see = <T>(expression: string) => view.evaluate<T>(expression)

  async function until(what: string, expression: string) {
    for (let i = 0; i < 200; i++) {
      if (await see<boolean>(expression)) return
      await Bun.sleep(50)
    }
    throw new Error(`${what} did not appear at ${view.url}`)
  }

  async function signIn(as: string) {
    const answer = await fetch(new URL(`/auth/login?as=${encodeURIComponent(as)}`, site), {
      redirect: 'manual',
    })
    const sent = answer.headers.getSetCookie()
    if (!sent.length) throw new Error(`${site} does not let ${as} in. Set DEV_LOGIN=1 in .dev.vars.`)
    for (const { name, value } of sent.map((c) => Cookie.parse(c)))
      await view.cdp('Network.setCookie', { name, value, url: site.origin })
  }

  const resize = (width: number, height: number) =>
    view.cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })

  async function go(address: string, lang: Lang) {
    await view.cdp('Emulation.setUserAgentOverride', { userAgent: 'denovo-shot', acceptLanguage: lang })
    await view.navigate(new URL(address, site).href)
    await until('A heading', `!!document.querySelector('h1')`)
    await see(
      `document.head.insertAdjacentHTML('beforeend', '<style>body > nav { display: none !important }</style>')`,
    )
    await see('document.fonts.ready.then(() => true)')
  }

  async function click(wanted: string, lang: Lang) {
    const known: unknown = (TEXTS[lang] as Record<string, unknown>)[wanted]
    const text = typeof known === 'string' ? known : wanted
    const mark = `[...document.querySelectorAll('a, button, summary, label, [role]')]
      .filter((e) => e.checkVisibility() && (e.ariaLabel ?? e.textContent).includes(${JSON.stringify(text)}))
      .at(-1)?.setAttribute('data-shot', '') === undefined && !!document.querySelector('[data-shot]')`
    await until(`"${text}"`, mark)
    await view.scrollTo('[data-shot]')
    await view.click('[data-shot]', { timeout: 5000 })
    await see(`document.querySelector('[data-shot]')?.removeAttribute('data-shot')`)
  }

  return { view, problems, see, until, signIn, resize, go, click }
}
