import { afterAll, beforeAll, expect, it } from 'bun:test'
import { type Lang, LANGS, openPage, type Page, site, SIZES } from '../scripts/browser.ts'
import { type Game, GAMES } from '../shared/games.ts'
import en from '../src/i18n/en.ts'
import pt from '../src/i18n/pt-BR.ts'

const TEXTS = { en, 'pt-BR': pt }
const PREFS = {
  empty: {},
  known: { by: { valorant: { server: 'br', mode: 'any', rank: 9, role: 'controller' } } },
  league: { game: 'lol' },
  noName: { hide: true },
  noRank: { by: { valorant: { server: 'br', mode: 'ranked', rank: null, role: 'controller' } } },
}
type Screen = {
  name: string
  at: string
  prefs?: keyof typeof PREFS
  textWrapsAt?: number[]
}
const SIGNED_OUT: Screen[] = [
  { name: 'Home, signed out', at: '/' },
  { name: 'Home in Portuguese', at: '/pt' },
  { name: 'Invite, expired', at: '/i/nothing', textWrapsAt: [320, 768] },
  { name: 'Contact', at: '/contact', textWrapsAt: [320, 390] },
  { name: 'Privacy', at: '/privacy' },
  { name: 'Changelog', at: '/changelog', textWrapsAt: [320, 390] },
  { name: 'Privacy in Portuguese', at: '/pt/privacy' },
]
const SIGNED_IN: Screen[] = [
  { name: 'Home', at: '/' },
  { name: 'Queue, rank', at: '/queue', prefs: 'noRank' },
  { name: 'Search', at: '/queue?data=empty' },
  { name: 'Search results', at: '/queue?data=demo', textWrapsAt: [320] },
  { name: 'Search results, long', at: '/queue?data=worst', textWrapsAt: [320, 390] },
  { name: 'Search without results', at: '/queue?data=one' },
  { name: 'Request', at: '/ask/k1?data=demo', textWrapsAt: [320, 390, 768, 1440] },
  { name: 'Duo, playing', at: '/duo/d2?data=demo', textWrapsAt: [320] },
  { name: 'Duo, kept', at: '/duo/d1?data=demo' },
  { name: 'Duo, agreed', at: '/duo/w4?data=worst', textWrapsAt: [320, 768] },
  { name: 'Duo, waiting', at: '/duo/w5?data=worst', textWrapsAt: [320] },
  { name: 'Duo, third player', at: '/duo/w1?data=worst', textWrapsAt: [1440] },
  { name: 'Profile', at: '/profile?data=empty', textWrapsAt: [320, 390, 768, 1440] },
  { name: 'Duo, without a name yet', at: '/duo/w6?data=worst', textWrapsAt: [320, 390, 768, 1440] },
  { name: 'Share link', at: '/share', prefs: 'known' },
  { name: 'Name', at: '/share', prefs: 'noName', textWrapsAt: [320] },
]

type Click = {
  name: string
  at: string
  click: string
  after?: string[]
  /** What stands below may move. `true` is what was clicked, and a text is a selector. */
  above?: true | string
  prefs?: keyof typeof PREFS
}
const CLICKS: Click[] = [
  { name: 'another game', at: '/?data=empty', click: 'League of Legends' },
  { name: 'copy the in-game name', at: '/duo/w8?data=worst', click: 'copyName' },
  { name: 'an answer that fails', at: '/duo/d2?data=demo', click: 'yes' },
  { name: 'hiding your Discord', at: '/profile?data=empty', click: 'hide', above: true },
  { name: 'report', at: '/duo/d2?data=demo', click: 'report', above: true },
  { name: 'another time', at: '/duo/d1?data=demo', click: 'other' },
  { name: 'another time for a request', at: '/ask/k1?data=demo', click: 'other' },
  { name: 'a name that is not complete', at: '/share', prefs: 'noName', click: 'ageGo' },
  { name: 'the first search', at: '/queue?data=empty', click: 'Search', above: '[role=switch]' },
  { name: 'the switch', at: '/queue?data=demo', click: 'Find someone online' },
  { name: 'the hours', at: '/queue?data=empty', click: 'Any time' },
  {
    name: 'two more schedules',
    at: '/queue?data=demo',
    after: ['Mon to Fri', 'Add more'],
    click: 'Add more',
    above: '[role=dialog] [role=combobox]',
  },
  { name: 'saving the hours', at: '/queue?data=demo', after: ['Mon to Fri', 'Add more'], click: 'Done' },
  { name: 'the filters', at: '/queue?data=demo', click: 'Filters' },
  { name: 'a filter', at: '/queue?data=demo', after: ['Filters', 'Sentinel'], click: 'Done' },
  { name: 'a player', at: '/queue?data=demo', click: 'Platinum 1' },
  { name: 'hiding a player', at: '/queue?data=demo', after: ['Platinum 1'], click: 'Hide' },
  { name: 'undoing it', at: '/queue?data=demo', after: ['Platinum 1', 'Hide'], click: 'Undo' },
  { name: 'the hidden players', at: '/queue?data=worst', click: 'Hidden (', above: true },
]

type Focus = { name: string; at: string; clicks: string[]; lands: string }
const HOURS = { at: '/queue?data=demo', lands: 'addHours' }
const FOCUS: Focus[] = [
  { name: 'hiding a player', at: '/queue?data=demo', clicks: ['Platinum 1', 'Hide'], lands: 'p2' },
  { name: 'removing hours', ...HOURS, clicks: ['Mon to Fri', 'Add more', 'Remove these'] },
  { name: 'any time', ...HOURS, clicks: ['Mon to Fri', 'Any time'] },
]

type Box = { what: string; x: number; y: number }
const HEADER = 'header :is(a, button, span:not(:has(*)))'
const FORM =
  'main :is(.frame, .frame button, input:not([aria-hidden]), textarea, .go, .btn, #hours, #filters, [role=switch], li)'
const boxes = (selector: string) => `[...document.querySelectorAll(${JSON.stringify(selector)})]
  .filter((e) => e.checkVisibility({ visibilityProperty: true }) && !e.closest('nav'))
  .filter((e) => !e.matches('main .btn') || e === document.querySelector('main .btn'))
  .map((e, i) => {
    const { x, y } = e.getBoundingClientRect()
    return { what: i + ' ' + e.tagName.toLowerCase(), x: Math.round(x), y: Math.round(y + scrollY) }
  })`

const PARTS = {
  header: 'header a',
  title: 'main h1',
  picture: '.scene [data-on] img[data-ready]',
  disc: '.piece :is(canvas.opacity-100, img[data-ready])',
  list: 'main li button',
}
type Part = keyof typeof PARTS
const WATCH = `{
  const drawn = window.drawn = []
  const seen = (e) => {
    if (!e?.checkVisibility()) return false
    for (let at = e; at; at = at.parentElement) if (getComputedStyle(at).opacity < 0.99) return false
    return true
  }
  const look = () => {
    const parts = Object.entries(${JSON.stringify(PARTS)}).filter(([, s]) => seen(document.querySelector(s))).map(([p]) => p)
    const button = document.querySelector('main :is(.go, .btn)')
    if (seen(document.querySelector('.halo')) && !parts.includes('disc')) parts.push('an empty ring')
    if (button) parts.push(getComputedStyle(button).backgroundColor)
    const now = parts.length ? [...parts, document.title, document.querySelector('main')?.innerText.length].join(' ') : 'nothing'
    if (drawn.at(-1) !== now) drawn.push(now)
    requestAnimationFrame(look)
  }
  requestAnimationFrame(look)
}`

async function reloads(at: string, prefs: keyof typeof PREFS, lang?: Lang, last: Part = 'disc', before = '') {
  const drawn: string[] = []
  for (const [width, height] of SIZES.filter(([w]) => w === 390 || w === 1440)) {
    await page.resize(width, height)
    await page.see(`delete sessionStorage.disc`)
    await open(at, prefs, lang)
    if (last === 'disc') await page.until('The picture of the disc', `!!sessionStorage.disc`)
    else await page.until(last, `!!document.querySelector(${JSON.stringify(PARTS[last])})`)
    const { identifier } = (await page.view.cdp('Page.addScriptToEvaluateOnNewDocument', {
      source: before + WATCH,
    })) as { identifier: string }
    await page.view.reload()
    await page.until('The disc', `!!document.querySelector('.piece canvas.opacity-100')`)
    await Bun.sleep(300)
    drawn.push(...(await page.see<string[]>('window.drawn')).map((d) => `${width}px: ${d}`))
    await page.view.cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier })
  }
  expect(drawn).toEqual(
    [390, 1440].map((w) => expect.stringContaining(`${w}px: header title picture ${last}`)),
  )
}

async function caller(as: string) {
  const login = await fetch(new URL(`/auth/login?as=${as}`, site), { redirect: 'manual' })
  const cookie = login.headers.getSetCookie()[0].split(';')[0]
  return async (path: string, body: object, method = 'POST') =>
    (
      await fetch(new URL(`/api${path}`, site), {
        method,
        headers: { cookie, origin: site.origin, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      })
    ).json()
}

let page: Page
beforeAll(async () => {
  page = await openPage()
  await page.view.navigate(new URL('/privacy', site).href)
})
afterAll(() => page.view.close())

async function settled(selector: string) {
  let last = ''
  for (let i = 0; i < 40; i++) {
    const now = JSON.stringify(await page.see<Box[]>(boxes(selector)))
    if (now === last) return JSON.parse(now) as Box[]
    last = now
    await Bun.sleep(60)
  }
  throw new Error(`${page.view.url} does not come to rest`)
}

async function open(at: string, prefs: keyof typeof PREFS = 'empty', lang: Lang = 'en') {
  const saved = JSON.stringify({ lang, 'prefs.2': JSON.stringify(PREFS[prefs]) })
  await page.see(`Object.assign(localStorage, ${saved}) && true`)
  await page.go(at, lang)
  await page.until('A control', `!!document.querySelector('main :is(.btn, .go, input, textarea, h2)')`)
}

async function choose(lang: Lang) {
  await page.see(`document.querySelector('[role=radio][lang="${lang}"]').click()`)
  await page.until(lang, `document.documentElement.lang === '${lang}'`)
}

function moved(before: Box[], after: Box[]) {
  if (before.length !== after.length) return [`${before.length} parts, then ${after.length}`]
  return before.flatMap((b, i) => {
    const [x, y] = [after[i].x - b.x, after[i].y - b.y]
    return x || y ? [`${b.what} by ${x}, ${y}`] : []
  })
}

async function changesLanguage({ at, prefs, textWrapsAt = [] }: Screen) {
  const wrong: string[] = []
  await page.resize(1440, 900)
  await open(at, prefs)
  for (const [width, height] of SIZES) {
    await page.resize(width, height)
    const selector = textWrapsAt.includes(width) ? `${HEADER}, h1` : `${HEADER}, h1, ${FORM}`
    const seen: Box[][] = []
    for (const lang of LANGS) {
      await choose(lang)
      seen.push(await settled(selector))
    }
    wrong.push(...moved(seen[0], seen[1]).map((m) => `${width}px: ${m}`))
  }
  expect(wrong).toEqual([])
}

type AxNode = { ignored: boolean; role?: { value: string }; name?: { value: string } }
const FIELDS = ['checkbox', 'combobox', 'radiogroup', 'spinbutton', 'switch', 'textbox']
const CONTROLS = [...FIELDS, 'button', 'link', 'radio']
const COVERED = `(() => {
  const controls = 'main :is(a, button, input, textarea):not([aria-hidden])'
  return [...document.querySelectorAll(controls)].flatMap((e) => {
    const { left, right, top, height } = e.getBoundingClientRect()
    return [left + 3, right - 3].flatMap((x) => {
      const over = document.elementFromPoint(x, top + height / 2)?.closest(controls)
      return !over || over.contains(e) || e.contains(over) ? [] : [over.textContent + ' covers ' + e.outerHTML.slice(0, 80)]
    })
  })
})()`

async function separatesControls({ at, prefs }: Screen) {
  await page.resize(1440, 900)
  await open(at, prefs)
  await settled(FORM)
  const { nodes } = await page.view.cdp<{ nodes: AxNode[] }>('Accessibility.getFullAXTree')
  const named = (roles: string[]) =>
    nodes
      .filter((n) => !n.ignored && roles.includes(n.role?.value ?? ''))
      .map((n) => n.name?.value.trim() || `a ${n.role?.value} without a name`)
  const fields = named(FIELDS)
  expect(named(CONTROLS).filter((name) => name.endsWith('without a name'))).toEqual([])
  expect(fields.filter((name, i) => fields.indexOf(name) !== i)).toEqual([])
  expect(await page.see<string[]>(COVERED)).toEqual([])
}

for (const screen of SIGNED_OUT)
  it(`keeps its place when the language changes: ${screen.name}`, () => changesLanguage(screen))
for (const screen of SIGNED_OUT)
  it(`gives every control its own name and place: ${screen.name}`, () => separatesControls(screen))

it('plays the opening once per tab, also for people who are signed out', async () => {
  const motion = (value: string) =>
    page.view.cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value }] })
  await motion('no-preference')
  await page.see('delete sessionStorage.intro')
  await open('/', 'known')
  expect(await page.see<string>('sessionStorage.intro')).toBe('seen')
  await page.view.reload()
  await page.until('The title', `!!document.querySelector('main h1')`)
  expect(await page.see<boolean>(`document.documentElement.classList.contains('intro')`)).toBe(false)
  await motion('reduce')
})
it.each(['empty', 'league'] as const)('shows only the 3D disc during the opening: %s', async (prefs) => {
  const motion = (value: string) =>
    page.view.cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value }] })
  await motion('no-preference')
  const { identifier } = (await page.view.cdp('Page.addScriptToEvaluateOnNewDocument', {
    source: `window.early = []
      const look = () => {
        const isOn = document.documentElement?.classList.contains('intro')
        if (isOn && !document.querySelector('.piece canvas.opacity-100'))
          for (const e of document.querySelectorAll('.piece img'))
            if (e.checkVisibility({ visibilityProperty: true }) && getComputedStyle(e).opacity > 0.1) early.push(e.getAttribute('src'))
        requestAnimationFrame(look)
      }
      requestAnimationFrame(look)`,
  })) as { identifier: string }
  for (const [width, height] of SIZES.filter(([w]) => w === 390 || w === 1440)) {
    await page.resize(width, height)
    await page.see('sessionStorage.clear() ?? true')
    await open('/', prefs)
    await page.until('The end of the opening', `!document.documentElement.classList.contains('intro')`)
    expect(await page.see<string[]>('[...new Set(early)]')).toEqual([])
  }
  await page.view.cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier })
  await motion('reduce')
})

it('ends the opening in time on a computer that draws 5 pictures a second', async () => {
  const media = (value: string) =>
    page.view.cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value }] })
  await media('no-preference')
  await page.see('delete sessionStorage.intro')
  const { identifier } = (await page.view.cdp('Page.addScriptToEvaluateOnNewDocument', {
    source: `requestAnimationFrame = (draw) => setTimeout(() => draw(performance.now()), 200)
      cancelAnimationFrame = clearTimeout`,
  })) as { identifier: string }
  await open('/', 'known')
  const is = (name: string) => `document.documentElement.classList.contains('${name}')`
  await page.until('The disc on its way', is('launch'))
  await Bun.sleep(2000)
  expect(await page.see<boolean>(is('intro'))).toBe(false)
  expect(await page.see<string>(`document.querySelector('.piece canvas').style.transform`)).toBe('')
  await page.view.cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier })
  await media('reduce')
}, 30_000)

it('draws the whole page at once after a reload: Home, signed out', () => reloads('/', 'known'))
it('draws the whole page at once after a reload: Home in Portuguese', () => reloads('/pt', 'known'))

it('draws the whole page at once without a picture of the disc from before', () =>
  reloads('/', 'league', 'en', 'disc', 'delete sessionStorage.disc;'))

type Seen = { list: boolean; at: string; at_ms: number }
const account = (over: object) => ({
  handle: 'kai',
  held: '',
  adult: true,
  flags: [],
  review: null,
  asks: [],
  duos: [],
  searches: [],
  ...over,
})
const until = Date.now() + 9 * 86_400_000
const LISTED = account({ searches: [{ game: 'lol', until }] })
const LONGER = account({ searches: ['lol', 'tft', 'valorant'].map((game) => ({ game, until })) })
/** `null` is signed out, and `'none'` a server that does not answer. */
type Account = ReturnType<typeof account> | null | 'none'
const LATE = 2500
/** Hands the page another account, and later than it waits. */
const answers = (me: Account, ms: number) => `{
  let give
  const me = ${JSON.stringify(me)}
  Object.defineProperty(window, 'gotMe', {
    get: () => () => setTimeout(() => give(me === 'none' ? undefined : me), ${ms}),
    set: (f) => { give = f },
  })
  const real = window.fetch
  window.fetch = (url, init) => String(url).startsWith('/api/me')
    ? Promise.resolve(Response.json(me, { status: me === 'none' ? 500 : 200 }))
    : real(url, init)
  const seen = window.seen = []
  const look = () => {
    const [title, start] = ['main h1', '#start'].map((s) => document.querySelector(s))
    if (title) {
      const at = [title, start].map((e) => Math.round(e.getBoundingClientRect().y)).join()
      const list = !!document.querySelector('#plans')
      if (seen.at(-1)?.at !== at || seen.at(-1).list !== list) seen.push({ list, at, at_ms: performance.now() })
    }
    requestAnimationFrame(look)
  }
  requestAnimationFrame(look)
}`

const LATE_ACCOUNTS: {
  name: string
  before?: Account
  now: Account
  list: boolean
  says: string
  press?: true
}[] = [
  { name: 'a first visit', now: null, list: false, says: en.login },
  {
    name: 'a first visit that has a list after all',
    now: LISTED,
    list: false,
    says: `${en.duos} (1)`,
    press: true,
  },
  { name: 'a list', before: LISTED, now: LISTED, list: true, says: 'League of Legends' },
  { name: 'a list that is empty now', before: LISTED, now: account({}), list: true, says: en.noPlans },
  { name: 'a list that got longer', before: LISTED, now: LONGER, list: true, says: en.showAll },
  { name: 'a list and a sign-in that ended', before: LISTED, now: null, list: true, says: en.login },
  { name: 'a list and no answer', before: LISTED, now: 'none', list: true, says: en.retry, press: true },
  { name: 'no list and no answer', before: account({}), now: 'none', list: false, says: en.find },
  { name: 'signed out', before: null, now: null, list: false, says: en.login },
]
it.each(LATE_ACCOUNTS)(
  'draws the right view first and moves nothing when the account is late: $name',
  async (c) => {
    for (const [width, height] of SIZES.filter(([w]) => w === 390 || w === 1440)) {
      await page.resize(width, height)
      await page.see(`sessionStorage.clear() ?? localStorage.clear() ?? true`)
      const load = async (me: Account, ms: number) => {
        const { identifier } = (await page.view.cdp('Page.addScriptToEvaluateOnNewDocument', {
          source: answers(me, ms),
        })) as { identifier: string }
        await page.go('/', 'en')
        await page.view.cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier })
      }
      if (c.before !== undefined) await load(c.before, 0)
      if (c.before !== undefined) await page.until('The memory of this tab', `!!sessionStorage.home`)
      await load(c.now, LATE)
      await page.until(c.says, `document.querySelector('main').innerText.includes(${JSON.stringify(c.says)})`)
      await page.until('The account', `performance.now() > ${LATE + 500}`)
      const seen = await page.see<Seen[]>('window.seen')
      expect(seen).toEqual([{ list: c.list, at: expect.any(String), at_ms: expect.any(Number) }])
      expect(seen[0].at_ms).toBeLessThan(LATE)
      if (!c.press) continue
      await page.see(
        `[...document.querySelectorAll('main button')].find((b) => b.innerText.includes(${JSON.stringify(c.says)})).click() ?? true`,
      )
      await page.until('The focus on the list', `document.activeElement.id === 'plans'`)
    }
    await page.see(`sessionStorage.clear() ?? localStorage.clear() ?? true`)
  },
)

it('signs in', () => page.signIn('shot'))

it('draws the whole page at once after a reload: Home', () => reloads('/', 'known', 'pt-BR'))
it('draws the whole page at once after a reload: Queue, rank', () => reloads('/queue', 'noRank'))
for (const screen of SIGNED_IN)
  it(`keeps its place when the language changes: ${screen.name}`, () => changesLanguage(screen))
for (const screen of SIGNED_IN)
  it(`gives every control its own name and place: ${screen.name}`, () => separatesControls(screen))

for (const { name, at, prefs, after = [], click, above } of CLICKS)
  it(`keeps its place after a click: ${name}`, async () => {
    const wrong: string[] = []
    for (const [width, height] of SIZES.filter(([w]) => w === 390 || w === 1440)) {
      await page.resize(width, height)
      await open(at, prefs)
      for (const first of after) {
        await page.click(first, 'en')
        await Bun.sleep(300)
      }
      await settled('main *')
      await page.see(`document.addEventListener('click', (e) => {
        const all = [...document.querySelectorAll('header a, header button, h1, main :is(a, button, input, textarea, li, [role=switch])')].filter((e) => e.checkVisibility())
        const last = ${above === undefined ? 'all.length' : `all.indexOf(${above === true ? 'e.target.closest("button, a")' : `document.querySelector('${above}')`})`}
        window.still = all.slice(0, last + 1).map((e) => [e, e.getBoundingClientRect().x, e.getBoundingClientRect().y + scrollY])
      }, { capture: true, once: true })`)
      await page.click(click, 'en')
      await Bun.sleep(400)
      wrong.push(
        ...(await page.see<
          string[]
        >(`window.still.filter(([e]) => e.isConnected && e.checkVisibility()).flatMap(([e, x, y]) => {
          const now = e.getBoundingClientRect()
          const by = [now.x - x, now.y + scrollY - y].map(Math.round)
          return by[0] || by[1] ? ['${width}px: ' + e.textContent.slice(0, 20) + ' by ' + by] : []
        })`)),
      )
    }
    expect(wrong).toEqual([])
  })

type Fit = Record<'top' | 'right' | 'bottom' | 'left' | 'border' | 'outer' | 'inner' | 'height', number>
const fit = (box: string, part: string) =>
  page.see<Fit>(`(() => {
    const [box, part] = ${JSON.stringify([box, part])}.map((s) => document.querySelector(s))
    const [b, p] = [box, part].map((e) => e.getBoundingClientRect())
    const [outer, inner] = [box, part].map((e) => parseFloat(getComputedStyle(e).borderTopLeftRadius))
    const border = parseFloat(getComputedStyle(box).borderTopWidth)
    const gaps = { top: p.top - b.top, right: b.right - p.right, bottom: b.bottom - p.bottom, left: p.left - b.left }
    for (const side in gaps) gaps[side] = Math.round((gaps[side] - border) * 10) / 10
    return { ...gaps, border, outer, inner, height: b.height }
  })()`)
const BAR = ['main form div:has(> textarea)', 'main form .go'] as const
const LIVE = ['main div:has(> [role=switch])', 'main [role=switch]'] as const
const THUMB = ['main [role=switch]', 'main [role=switch] > *'] as const
const oneHeight = (seen: Fit[]) => new Set(seen.map((f) => f.height)).size === 1

it('keeps the search button at the bottom right, below the text and its scroll bar, with corners that follow the gap', async () => {
  const wrong: string[] = []
  const empty = new Map<number, Fit[]>(SIZES.map(([width]) => [width, []]))
  for (const lang of LANGS)
    for (const game of Object.keys(GAMES) as Game[]) {
      await open(`/queue?data=empty&game=${game}`, 'empty', lang)
      await page.until(
        game,
        `document.querySelector('main textarea')?.placeholder === ${JSON.stringify(TEXTS[lang].search.ph[game])}`,
      )
      for (const text of ['', 'one\ntwo\nthree', 'line\n'.repeat(9)]) {
        await page.see(`(() => {
          const field = document.querySelector('main textarea')
          Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(field, ${JSON.stringify(text)})
          field.dispatchEvent(new Event('input', { bubbles: true }))
        })()`)
        for (const [width, height] of SIZES) {
          await page.resize(width, height)
          const f = await fit(...BAR)
          const field = await page.see<{ scrolls: boolean; bar: string; room: number }>(`(() => {
            const [field, go] = ['main textarea', 'main form .go'].map((s) => document.querySelector(s))
            return {
              scrolls: field.scrollHeight > field.clientHeight,
              bar: getComputedStyle(field).scrollbarWidth,
              room: go.getBoundingClientRect().top - field.getBoundingClientRect().bottom,
            }
          })()`)
          if (!text) empty.get(width)!.push(f)
          if (
            field.scrolls !== text.startsWith('line') ||
            field.bar !== 'thin' ||
            field.room < 0 ||
            f.bottom !== f.right ||
            f.outer !== f.inner + f.right + f.border
          )
            wrong.push(`${width}px, ${lang}, ${game}, "${text}": ${JSON.stringify({ ...f, ...field })}`)
        }
      }
    }
  for (const [width, seen] of empty)
    if (!oneHeight(seen)) wrong.push(`${width}px: ${seen.map((f) => f.height)} tall`)
  expect(wrong).toEqual([])
})

it('keeps the same gap around the switch, whatever it says', async () => {
  const wrong: string[] = []
  for (const lang of LANGS) {
    const { label: _, others, ...said } = TEXTS[lang].online
    await open('/queue?data=demo', 'known', lang)
    for (const [width, height] of SIZES) {
      await page.resize(width, height)
      const seen: Fit[] = []
      for (const on of [true, false]) {
        await page.see(`document.querySelector('${LIVE[1]}[aria-checked=${!on}]')?.click()`)
        await page.until('The switch', `!!document.querySelector('${LIVE[1]}[aria-checked=${on}]')`)
        await Bun.sleep(200)
        const thumb = await fit(...THUMB)
        const side = on ? thumb.right : thumb.left
        if (thumb.top !== side || thumb.bottom !== side)
          wrong.push(`${width}px, thumb ${on ? 'on' : 'off'}: ${JSON.stringify(thumb)}`)
        for (const text of [...Object.values(said), others(1284)]) {
          const cut = await page.see<boolean>(`(() => {
            const said = document.querySelector('${LIVE[0]} [role=status]')
            said.firstChild.data = ${JSON.stringify(text)}
            return said.scrollWidth > said.clientWidth
          })()`)
          const f = await fit(...LIVE)
          seen.push(f)
          if ((cut && width > 320) || f.top !== f.right || f.bottom !== f.right || f.height < 44)
            wrong.push(`${width}px, "${text}"${cut ? ' is cut' : ''}: ${JSON.stringify(f)}`)
        }
      }
      if (!oneHeight(seen)) wrong.push(`${width}px: ${seen.map((f) => f.height)} tall`)
      const corner = await page.see<string>(
        `getComputedStyle(document.querySelector('${BAR[0]}')).borderRadius`,
      )
      if (corner !== `${seen[0].outer}px`)
        wrong.push(`${width}px: the corner is ${seen[0].outer}, the search bar has ${corner}`)
    }
  }
  expect(wrong).toEqual([])
})

it('keeps the row with the search button at one height, and "Search" as its only button', async () => {
  const wrong: string[] = []
  for (const lang of LANGS) {
    await open('/queue?data=demo', 'known', lang)
    await page.until('The list', `!!document.querySelector('${PARTS.list}')`)
    for (const [width, height] of SIZES) {
      await page.resize(width, height)
      const row = await page.see<{ others: number; height: number }>(`(() => {
        const row = document.querySelector('search [role=status]').parentElement
        return { others: row.querySelectorAll('button:not(.go)').length, height: row.offsetHeight }
      })()`)
      if (row.others || row.height !== 44) wrong.push(`${width}px, ${lang}: ${JSON.stringify(row)}`)
    }
  }
  expect(wrong).toEqual([])
})

it.each(['demo', 'worst'])(
  'keeps "Find a duo" on the first screen, in line with the list: %s',
  async (data) => {
    const wrong: string[] = []
    for (const [width, height] of [
      [375, 812],
      [1440, 900],
    ])
      for (const lang of LANGS) {
        await page.resize(width, height)
        await open(`/?data=${data}`, 'league', lang)
        await page.until('The list', `!!document.querySelector('main li button')`)
        await settled(FORM)
        const [bottom, ...edges] = await page.see<number[]>(`(() => {
        const box = (s) => document.querySelector(s).getBoundingClientRect()
        const ends = [...document.querySelectorAll('main li')].filter((e) => e.checkVisibility())
          .map((e) => e.querySelector('svg').parentElement.getBoundingClientRect().right)
        const [list, form] = [box('main ul'), box('main .frame')]
        return [box('#start').bottom, list.left - form.left, list.right - form.right, Math.max(...ends) - Math.min(...ends)]
      })()`)
        if (bottom > height || edges.some((e) => Math.abs(e) > 0.5))
          wrong.push(`${lang} ${width}px: ends at ${bottom}, edges ${edges}`)
      }
    expect(wrong).toEqual([])
  },
)

it('shows the whole list in a dialog, and leaves the page as it was', async () => {
  await page.resize(1440, 900)
  await open('/?data=worst', 'league')
  await page.until('The list', `!!document.querySelector('main li button')`)
  const before = await settled('main .frame, main .go')
  await page.click('showAll', 'en')
  await page.until('Every row', `document.querySelectorAll('[role=dialog] li').length === 27`)
  expect(moved(before, await settled('main .frame, main .go'))).toEqual([])
})

it('gives the scroll bar the colour of the game', async () => {
  const colour = () => page.see<string>('getComputedStyle(document.documentElement).scrollbarColor')
  await open('/?data=empty')
  const valorant = await colour()
  await page.click('League of Legends', 'en')
  await page.until('The other game', `document.documentElement.dataset.game === 'lol'`)
  expect(await colour()).not.toBe(valorant)
})

it('ends the hover colour of a row where its line ends, with room around the text', async () => {
  for (const at of ['/?data=demo', '/queue?data=demo']) {
    await open(at, 'known')
    await page.until('A row', `!!document.querySelector('main .row-hover')`)
    for (const [width, height] of SIZES) {
      await page.resize(width, height)
      const wrong = await page.see<string[]>(`[...document.querySelectorAll('main li button')]
        .filter((b) => b.textContent && b.offsetWidth > 150)
        .flatMap((b) => {
          const row = b.closest('.row-hover')
          const list = b.closest('ul').getBoundingClientRect()
          const box = row?.getBoundingClientRect()
          const fits = box && box.left === list.left && box.right === list.right
          return fits && parseFloat(getComputedStyle(b).paddingLeft) >= 8 ? [] : [b.textContent]
        })`)
      expect(wrong).toEqual([])
    }
  }
})

it("draws every menu and dialog as a flat panel with a bar in the game's colour, next to what opened it", async () => {
  const wrong: string[] = []
  const look = (panel: string, trigger?: string) =>
    page.see<string[]>(`(() => {
      const [panel, trigger] = ${JSON.stringify([panel, trigger])}.map((s) => s && document.querySelector(s))
      const probe = document.body.appendChild(document.createElement('i'))
      probe.style.color = 'var(--fg)'
      const fg = getComputedStyle(probe).color
      probe.remove()
      const p = getComputedStyle(panel)
      const chosen = panel.querySelector('[role=option][aria-selected=true]')
      const bars = panel.dataset.side === 'top' ? '0px 0px 4px' : '4px 0px 0px'
      return Object.entries({
        bar: p.borderWidth === bars && p[panel.dataset.side === 'top' ? 'borderBottomColor' : 'borderTopColor'] === fg,
        corners: p.borderRadius === '2px',
        trigger: !trigger || getComputedStyle(trigger).color === fg,
        chosen: !chosen || getComputedStyle(chosen).color === fg,
        width: panel.scrollWidth <= panel.clientWidth,
      }).flatMap(([name, right]) => (right ? [] : [name]))
    })()`)
  const check = async (what: string, click: string, panel: string, trigger?: string) => {
    await page.until(click, `!!document.querySelector('${click}')`)
    await page.view.click(click, { timeout: 5000 })
    await page.until(panel, `!!document.querySelector('${panel}')`)
    let bad = await look(panel, trigger)
    for (let i = 0; bad.length && i < 30; i++) {
      await Bun.sleep(100)
      bad = await look(panel, trigger)
    }
    if (bad.length) wrong.push(`${what}, ${panel}: ${bad}`)
  }
  for (const game of Object.keys(GAMES) as Game[])
    for (const width of [390, 1440]) {
      await page.resize(width, 900)
      const what = `${game}, ${width}px`
      for (const id of ['#hours', '#filters']) {
        await open(`/queue?data=demo&game=${game}`, 'known')
        await check(what, id, '[role=dialog]', id)
        await check(what, '[role=dialog] [role=combobox]', '[role=listbox]', '[role=combobox][data-open]')
      }
      await open(`/?data=one&game=${game}`, 'known')
      await check(what, 'main [aria-label^="Delete:"]', '[role=alertdialog]')
      const gaps = await page.see<number[]>(`(() => {
        const panel = document.querySelector('[role=alertdialog]')
        const [no, yes] = [...panel.querySelectorAll('button')].map((b) => b.getBoundingClientRect())
        const { right } = panel.getBoundingClientRect()
        return [no.height, yes.height, right - yes.right, yes.left - no.right, innerWidth < 640 ? yes.width - no.width : 0].map(Math.round)
      })()`)
      if (gaps.join() !== (width < 640 ? '44,44,20,8,0' : '36,36,20,8,0'))
        wrong.push(`${what}, buttons of the dialog: ${gaps}`)
    }
  expect(wrong).toEqual([])
})

it('opens the time picker in the middle of the screen, and as a sheet on a phone', async () => {
  const wrong: string[] = []
  try {
    for (const [width, height, touch] of [
      [320, 568, true],
      [390, 844, true],
      [768, 1024, false],
      [1440, 900, false],
      [1920, 950, false],
    ] as const) {
      await page.view.cdp('Emulation.setTouchEmulationEnabled', { enabled: touch })
      await page.resize(width, height)
      for (const [at, clicks] of [
        ['/duo/d1?data=demo', ['other']],
        ['/duo/w4?data=worst', ['more', 'other']],
        ['/ask/k1?data=demo', ['other']],
        ['/queue?data=demo', ['Platinum 2', 'other']],
      ] as const) {
        await open(at)
        for (const click of clicks) {
          await page.click(click, 'en')
          await Bun.sleep(250)
        }
        await page.until('The picker', `!!document.querySelector('[role=dialog][data-open] [role=grid]')`)
        await Bun.sleep(300)
        const [left, right, top, bottom, fits] = await page.see<number[]>(`(() => {
          const panel = [...document.querySelectorAll('[role=dialog]')].find((e) => e.querySelector('[role=grid]'))
          const { left, right, top, bottom } = panel.getBoundingClientRect()
          const { width } = document.documentElement.getBoundingClientRect()
          return [left, width - right, top, innerHeight - bottom, Number(panel.scrollHeight <= panel.clientHeight)].map(Math.round)
        })()`)
        const centred = Math.abs(left - right) <= 1 && Math.abs(top - bottom) <= 1 && left > 0 && top > 0
        const sheet = left === 0 && right === 0 && Math.abs(bottom) <= 1 && top > 0
        if (!(touch ? sheet : centred) || !fits)
          wrong.push(`${at}, ${width}px: ${[left, right, top, bottom, fits]}`)
      }
    }
  } finally {
    await page.view.cdp('Emulation.setTouchEmulationEnabled', { enabled: false })
  }
  expect(wrong).toEqual([])
}, 60_000)

it('gives every step of a duo one main button, in one row or in one column', async () => {
  const wrong: string[] = []
  const steps = ['d1?data=demo', ...['w2', 'w3', 'w4', 'w8', 'w9'].map((id) => `${id}?data=worst`)]
  for (const step of steps)
    for (const lang of LANGS) {
      await open(`/duo/${step}`, 'empty', lang)
      for (const width of [320, 390, 768, 1024, 1280, 1440, 1920]) {
        await page.resize(width, 900)
        await settled('main .btn')
        const { main, lines, uneven, crowded } = await page.see<{
          main: number
          lines: number
          uneven: boolean
          crowded: boolean
        }>(`(() => {
          const buttons = [...document.querySelectorAll('main .btn')]
          const all = [...buttons, document.querySelector('main [aria-haspopup=menu]')].map((e) => e.getBoundingClientRect())
          const tops = Object.values(Object.groupBy(all, (r) => Math.round(r.top)))
          const [left, right] = [Math.min(...all.map((r) => r.left)), Math.max(...all.map((r) => r.right))]
          return {
            main: buttons.filter((e) => !e.classList.contains('line')).length,
            lines: tops.length === 1 ? 1 : tops.length - buttons.length + 1,
            crowded: all.some((r) => r.height > 60) || tops.some((row) => row.some((r, i) => i && r.left - row[i - 1].right < 11)),
            uneven: tops.length > 1 && tops.some((row) => Math.abs(row[0].left - left) > 1 || Math.abs(row.at(-1).right - right) > 1),
          }
        })()`)
        if (main !== 1 || lines !== 1 || uneven || crowded)
          wrong.push(`${step} ${lang} ${width}px: ${JSON.stringify({ main, lines, uneven, crowded })}`)
      }
    }
  expect(wrong).toEqual([])
}, 60_000)

for (const { name, at, clicks, lands } of FOCUS)
  it(`keeps the keyboard focus after a click: ${name}`, async () => {
    await page.resize(1440, 900)
    await open(at)
    for (const click of clicks) {
      await page.click(click, 'en')
      await Bun.sleep(400)
    }
    expect(await page.see<string>('document.activeElement.id')).toBe(lands)
  })

it('draws the whole page at once after a reload: Search with a list', async () => {
  const own = { game: 'valorant', server: 'br', rank: 9, mic: true, hide: false, text: '', week: [] }
  const wish = { ...own, filters: {}, mode: 'any', platform: 'pc', langs: ['en'], tz: 'America/Sao_Paulo' }
  for (const [as, role] of [
    ['still-friend', 'sentinel'],
    ['still-search', 'controller'],
  ])
    await (
      await caller(as)
    )('/search', { ...wish, role }, 'PUT')
  await page.signIn('still-search')
  await reloads('/queue', 'known', 'en', 'list')
})

it('draws the whole page at once after a reload: Duo of another game', async () => {
  await page.signIn('still-duo')
  const [a, b] = await Promise.all(['still-duo', 'still-friend'].map(caller))
  const { code } = await a('/invite', { game: 'lol', server: 'br' })
  const { id } = await b(`/invite/${code}/accept`, {})
  await reloads(`/duo/${id}`, 'known')
})

it('keeps nothing of a player in the tab after they sign out', async () => {
  await page.signIn('shot')
  await open('/profile', 'known')
  await page.until('The kept screen', '!!sessionStorage.stage')
  await page.see(`sessionStorage.found = 'the list of this player'`)
  const loaded = Promise.withResolvers<string>()
  page.view.onNavigated = loaded.resolve
  await page.see(
    `[...document.querySelectorAll('main button')].find((b) => b.textContent.includes('Sign out')).click()`,
  )
  await loaded.promise
  page.view.onNavigated = null
  await page.until('The sign-in button', `document.body?.innerText.includes('Continue with Discord')`)
  expect(await page.see<string | null>(`sessionStorage.getItem('found')`)).toBeNull()
})
