import { afterAll, beforeAll, beforeEach, expect, it } from 'bun:test'
import { LANGS, openPage, type Page, site, SIZES } from '../scripts/browser.ts'
import type { DuoView } from '../shared/protocol.ts'
import changelog from '../src/i18n/changelog.ts'
import en from '../src/i18n/en.ts'
import legalPt from '../src/i18n/legal.pt-BR.ts'
import pt from '../src/i18n/pt-BR.ts'

let page: Page
beforeAll(async () => {
  page = await openPage()
  await page.resize(1440, 900)
})
afterAll(() => page.view.close())
beforeEach(async () => {
  await page.view.navigate(new URL('/privacy', site).href)
  await page.see(`localStorage.setItem('lang', 'en') ?? true`)
})

type Answer = { status?: number; body?: unknown; ms?: number }
const fake = (answers: Record<string, Answer>) => `(() => {
  const answers = ${JSON.stringify(answers)}
  const real = window.fetch
  window.sent = []
  window.fetch = async (url, init) => {
    const what = (init?.method ?? 'GET') + ' ' + new URL(url, location.href).pathname
    const known = answers[what]
    if (!known) return real(url, init)
    window.sent.push(what)
    await new Promise((ok) => setTimeout(ok, known.ms ?? 0))
    return Response.json(known.body ?? { ok: true }, { status: known.status ?? 200 })
  }
  return true
})()`
const answer = (answers: Record<string, Answer>) => page.see(fake(answers))

async function openWith(address: string, answers: Record<string, Answer>) {
  const { identifier } = await page.view.cdp<{ identifier: string }>(
    'Page.addScriptToEvaluateOnNewDocument',
    {
      source: fake(answers),
    },
  )
  await page.go(address, 'en')
  await page.view.cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier })
}

const says = (text: string) => `document.body.innerText.includes(${JSON.stringify(text)})`
async function soon(what: string, expression: string) {
  for (let i = 0; i < 100; i++) {
    if (await page.see<boolean>(expression)) return
    await Bun.sleep(50)
  }
  throw new Error(
    `${what} did not appear in 5 seconds at ${page.view.url}: ${await page.see('document.body.innerText.slice(0, 400)')}`,
  )
}
const shows = (text: string) => soon(`"${text}"`, says(text))
const write = (selector: string, text: string) =>
  page.see(`(() => {
    document.querySelector(${JSON.stringify(selector)}).focus()
    return document.execCommand('insertText', false, ${JSON.stringify(text)})
  })()`)
const heading = () => page.see<string>(`document.querySelector('h1').innerText.replace(/\\s+/g, ' ')`)
const focused = () =>
  page.see<string>(`document.activeElement.tagName + ' ' + document.activeElement.innerText`)
const sent = (what: string) =>
  page.see<number>(`window.sent.filter((x) => x === ${JSON.stringify(what)}).length`)
const press = (selector: string) =>
  page.see(
    `(() => { const e = document.querySelector(${JSON.stringify(selector)}); e.focus(); e.click(); return true })()`,
  )
async function loadAgain() {
  await page.see(`window.dispatchEvent(new Event('visibilitychange'))`)
  await soon('A new list', `window.sent.includes('GET /api/me')`)
  await Bun.sleep(300)
}

const player = {
  handle: 'kai',
  held: '',
  adult: true,
  flags: [],
  review: null,
  asks: [],
  searches: [],
}
const duo: DuoView = {
  id: 'd1',
  handle: 'nina',
  hidden: false,
  mine: null,
  profile: null,
  game: 'valorant',
  server: 'br',
  session: 2,
  status: 'kept',
  via: null,
  next: null,
}
const INVITE = { handle: 'nina', game: 'valorant', server: 'br', trio: 0 }

it('keeps the question how they played after a no, when the list of duos loads again', async () => {
  await page.go('/duo/d2?data=demo', 'en')
  await answer({
    'POST /api/duos/d2/answer': {},
    'GET /api/me': { body: { ...player, duos: [] } },
  })
  await page.click('no', 'en')
  await page.click('noYes', 'en')
  await shows(en.rate.why)
  await loadAgain()
  expect(await heading()).toBe(en.rate.h)
})

it('does not say that an invite expired when the server is down', async () => {
  await openWith('/i/abc?data=empty', { 'GET /api/invite/abc': { status: 503, body: {} } })
  await shows(en.retry)
  expect(await page.see<boolean>(says(en.invBad))).toBe(false)
})

it('keeps the invite on the screen when accepting it fails', async () => {
  await openWith('/i/abc?data=empty', {
    'GET /api/invite/abc': { body: INVITE },
    'POST /api/invite/abc/accept': { status: 503, body: {} },
  })
  await page.click('invGo', 'en')
  await shows(en.retry)
  expect(await heading()).toBe(en.invH('nina'))
})

it('accepts an invite once when it is pressed twice', async () => {
  await openWith('/i/abc?data=empty', {
    'GET /api/invite/abc': { body: INVITE },
    'POST /api/invite/abc/accept': { ms: 500, status: 503, body: {} },
  })
  await press('main :is([role=checkbox], input[type=checkbox])')
  await press('main .btn')
  await Bun.sleep(100)
  await press('main .btn')
  await Bun.sleep(800)
  expect(await sent('POST /api/invite/abc/accept')).toBe(1)
})

it('asks for the in-game name after the match, and sends it once when it is pressed twice', async () => {
  await page.go('/duo/w7?data=worst', 'en')
  await answer({ 'POST /api/duos/w7/name': { ms: 500 } })
  await write('input[name=name]', 'Kai#BR1')
  await press('main form [type=submit]')
  await Bun.sleep(100)
  await press('main form [type=submit]')
  await Bun.sleep(800)
  expect(await sent('POST /api/duos/w7/name')).toBe(1)
})

it('can report from the screen that asks for the in-game name', async () => {
  await page.go('/duo/w7?data=worst', 'en')
  await answer({ 'POST /api/duos/w7/report': {}, 'POST /api/duos/w7/name': {} })
  await page.click('report', 'en')
  await soon('The report', reportOpen)
  await page.click('They may be under 18', 'en')
  await page.click('Send report and block', 'en')
  await soon('The end of the report', reportClosed)
  expect(await sent('POST /api/duos/w7/report')).toBe(1)
  expect(await sent('POST /api/duos/w7/name')).toBe(0)
})

const REPORT = '/api/duos/d2/report'
const reportOpen = `!!document.querySelector('[role=dialog][data-open] form')`
const reportClosed = `!document.querySelector('[role=dialog]')?.checkVisibility()`
const noteText = () => page.see<string>(`document.querySelector('textarea[name=note]').value`)
async function openReport(reply: Answer = {}) {
  await page.go('/duo/d2?data=demo', 'en')
  await answer({ [`POST ${REPORT}`]: reply })
  await page.click('report', 'en')
  await soon('The report', reportOpen)
  await Bun.sleep(250)
}
const pressOutside = () => page.view.click(5, 5)
const pageHeight = () => page.see<number>('document.documentElement.scrollHeight')

it('sends a report once when it is pressed twice, with the reason and the note', async () => {
  await openReport({ ms: 300 })
  await page.see(`(() => {
    const fake = window.fetch
    window.bodies = []
    window.fetch = (url, init) => (init?.body && window.bodies.push(JSON.parse(init.body)), fake(url, init))
    return true
  })()`)
  await page.click('Cheating', 'en')
  await write('textarea[name=note]', 'He said "wall"')
  await page.see(`(() => {
    const go = document.querySelector('main form [type=submit]')
    go.click()
    go.click()
    return true
  })()`)
  await Bun.sleep(100)
  await press('main form [type=submit]')
  await page.view.press('Escape')
  await pressOutside()
  expect(await page.see<boolean>(reportOpen)).toBe(true)
  await soon('The end of the report', reportClosed)
  expect(await sent(`POST ${REPORT}`)).toBe(1)
  expect(await page.see<unknown>('window.bodies')).toEqual([{ reason: 'cheating', note: 'He said "wall"' }])
})

it('goes home after a report, and leaves the page usable', async () => {
  await openReport()
  await answer({ [`POST ${REPORT}`]: {}, 'GET /api/me': { body: { ...player, duos: [] } } })
  await page.click('Hate speech', 'en')
  await press('main form [type=submit]')
  await soon('The home page', `location.pathname === '/'`)
  await Bun.sleep(300)
  expect(await page.see<string>(`document.querySelector('[inert]')?.outerHTML.slice(0, 80) ?? ''`)).toBe('')
  expect(await page.see<string>('getComputedStyle(document.documentElement).overflowY')).not.toBe('hidden')
  await page.click('League of Legends', 'en')
})

it('needs a reason for a report', async () => {
  await openReport()
  await press('main form [type=submit]')
  await Bun.sleep(200)
  expect(await sent(`POST ${REPORT}`)).toBe(0)
  expect(await page.see<boolean>(reportOpen)).toBe(true)
})

it('keeps the report and says so when it was not sent', async () => {
  for (const [status, body, text] of [
    [503, {}, en.retry],
    [429, { error: 'slow' }, en.slow],
  ] as const) {
    await openReport({ status, body })
    await page.click('Cheating', 'en')
    await write('textarea[name=note]', 'half a story')
    await press('main form [type=submit]')
    await soon(
      'The error',
      `document.querySelector('[role=dialog] [role=alert]').innerText === ${JSON.stringify(text)}`,
    )
    expect(await noteText()).toBe('half a story')
    expect(
      await page.see<string>(
        `document.querySelector('[role=dialog] [role=radio][data-checked]').closest('label').innerText`,
      ),
    ).toBe('Cheating')
  }
})

it('closes a report with Escape, Cancel and a press outside, and gives the focus back', async () => {
  const ways = [() => page.view.press('Escape'), () => page.click('cancel', 'en'), pressOutside]
  for (const close of ways) {
    await openReport()
    await close()
    await soon('The page', reportClosed)
    expect(await focused()).toBe(`BUTTON ${en.report}`)
  }
})

it('does not lose the text of a report to a press outside or to Escape', async () => {
  await openReport()
  await write('textarea[name=note]', 'half a story')
  await pressOutside()
  await Bun.sleep(300)
  expect(await page.see<boolean>(reportOpen)).toBe(true)
  expect(await noteText()).toBe('half a story')
  await page.view.press('Escape')
  await soon('The page', reportClosed)
  await page.click('report', 'en')
  await soon('The report', reportOpen)
  expect(await noteText()).toBe('half a story')
})

it('keeps the height of the page when a report opens and closes', async () => {
  try {
    for (const [width, height] of [...SIZES, [568, 320]]) {
      await page.resize(width, height)
      await page.go('/duo/d2?data=demo', 'en')
      const before = await pageHeight()
      await page.click('report', 'en')
      await soon('The report', reportOpen)
      const during = await pageHeight()
      await page.view.press('Escape')
      await soon('The page', reportClosed)
      await Bun.sleep(250)
      expect([during, await pageHeight()]).toEqual([before, before])
    }
  } finally {
    await page.resize(1440, 900)
  }
})

it('keeps the send button of a report above the keyboard of a small phone', async () => {
  const KEYBOARD = 260
  await page.view.cdp('Emulation.setTouchEmulationEnabled', { enabled: true })
  try {
    for (const lang of LANGS) {
      await page.see(`localStorage.setItem('lang', '${lang}') ?? true`)
      await page.resize(320, 568)
      await page.go('/duo/d2?data=demo', lang)
      await page.click('report', lang)
      await soon('The report', reportOpen)
      await page.see(`(() => {
        document.querySelector('textarea[name=note]').focus()
        Object.defineProperty(visualViewport, 'height', { configurable: true, get: () => innerHeight - ${KEYBOARD} })
        visualViewport.dispatchEvent(new Event('resize'))
        return true
      })()`)
      await Bun.sleep(400)
      const [send, note, sideways] = await page.see<number[]>(`(() => {
        const bottom = (s) => document.querySelector(s).getBoundingClientRect().bottom
        const list = document.querySelector('[role=dialog] form > div')
        const seen = Math.min(bottom('textarea[name=note]'), list.getBoundingClientRect().bottom)
        return [
          bottom('main form [type=submit]'),
          seen - document.querySelector('textarea[name=note]').getBoundingClientRect().top,
          list.scrollWidth - list.clientWidth,
        ]
      })()`)
      expect(send).toBeLessThanOrEqual(568 - KEYBOARD)
      expect(note).toBeGreaterThan(40)
      expect(sideways).toBe(0)
    }
  } finally {
    await page.view.cdp('Emulation.setTouchEmulationEnabled', { enabled: false })
    await page.resize(1440, 900)
  }
})

it('says so when the account could not be deleted', async () => {
  await page.go('/profile?data=empty', 'en')
  await answer({ 'DELETE /api/me': { status: 503, body: {} } })
  await page.click('del', 'en')
  await page.click(en.search.end, 'en')
  await shows(en.retry)
})

it('deletes a search in the list on the home page, and says so when that fails', async () => {
  const left = { ...player, duos: [], searches: [{ game: 'lol', until: Date.now() + 1e9 }] }
  await page.go('/?data=demo', 'en')
  await answer({ 'DELETE /api/search/valorant': { status: 503, body: {} } })
  const bin = '[aria-label="Delete: Valorant"]'
  const drop = async () => {
    await soon('The bin', `!!document.querySelector('${bin}:not([data-disabled])')`)
    await press(bin)
    await soon('The dialog', `!!document.querySelector('[role=alertdialog] .go')`)
    await press('[role=alertdialog] .go')
  }
  await drop()
  await shows(en.retry)
  await answer({ 'DELETE /api/search/valorant': {}, 'GET /api/me': { body: left } })
  await drop()
  await soon('One row', `!document.querySelector('${bin}')`)
  await soon('The other row', `!!document.querySelector('[aria-label="Delete: League of Legends"]')`)
  expect(await sent('DELETE /api/search/valorant')).toBe(1)
  await soon('The focus', `document.activeElement.id === 'plans'`)
})

it('deletes a search from the whole list, and keeps the focus there', async () => {
  const left = { ...player, duos: [], searches: [{ game: 'lol', until: Date.now() + 1e9 }] }
  const bin = '[role=dialog] [aria-label="Delete: League of Legends"]'
  const drop = async () => {
    await soon('The bin', `!!document.querySelector('${bin}:not([data-disabled])')`)
    await press(bin)
    await soon('The question', `!!document.querySelector('[role=alertdialog] .go')`)
    await press('[role=alertdialog] .go')
  }
  await page.go('/?data=worst', 'en')
  await answer({ 'DELETE /api/search/lol': { status: 503, body: {} } })
  await page.click('showAll', 'en')
  await drop()
  await soon('The reason', `document.querySelector('[role=dialog]').innerText.includes('${en.retry}')`)
  const duos = Array.from({ length: 5 }, (_, i) => ({ ...duo, id: `d${i}`, handle: `player_${i}` }))
  await answer({ 'DELETE /api/search/lol': {}, 'GET /api/me': { body: { ...left, duos, searches: [] } } })
  await drop()
  await soon('Five rows', `document.querySelectorAll('[role=dialog] li').length === 5`)
  await soon('The focus', `document.activeElement.id === 'all-plans'`)
})

it('sees without a reload that notifications are allowed again', async () => {
  /** Chrome without a window always calls the permission denied, but it does send the event for a change. */
  const set = async (setting: string, permission: string) => {
    await page.see(
      `!!Object.defineProperty(Notification, 'permission', { configurable: true, get: () => '${permission}' })`,
    )
    await page.view.cdp('Browser.setPermission', {
      permission: { name: 'notifications' },
      setting,
      origin: site.origin,
    })
  }
  try {
    await page.go('/profile?data=demo', 'en')
    await set('denied', 'denied')
    await shows(en.profile.blocked.address)
    await set('prompt', 'default')
    await shows(en.profile.turnOn)
    await set('granted', 'granted')
    await shows(en.profile.on)
  } finally {
    await page.view.cdp('Browser.resetPermissions', {})
  }
})

it('says so when signing out fails', async () => {
  await page.go('/profile?data=empty', 'en')
  await answer({ 'POST /api/logout': { status: 503, body: {} } })
  await page.click('signOut', 'en')
  await shows(en.retry)
})

it('gives the focus to the new plan when the time that was pressed is gone', async () => {
  await page.go('/duo/d1?data=demo', 'en')
  const next = { at: Date.now() + 26 * 3_600_000, mine: true, ok: false }
  await answer({
    'POST /api/duos/d1/next': {},
    'GET /api/me': { body: { ...player, duos: [{ ...duo, next }] } },
  })
  await page.click('send_', 'en')
  await shows('Waiting for nina.')
  await Bun.sleep(100)
  expect(await focused()).toStartWith('P You suggested')
})

it('suggests the day and the hour that someone picks, once', async () => {
  await page.go('/duo/d1?data=demo', 'en')
  await answer({ 'POST /api/duos/d1/next': { ms: 300 } })
  await page.see(`(() => {
    const fake = window.fetch
    window.bodies = []
    window.fetch = (url, init) => (init?.body && window.bodies.push(JSON.parse(init.body)), fake(url, init))
    return true
  })()`)
  await page.click('other', 'en')
  await soon('The picker', `document.activeElement.role === 'gridcell'`)
  const wanted = await page.see<number>(`(() => {
    const day = [...document.querySelectorAll('[role=gridcell]:not([data-disabled])')].at(-2)
    day.click()
    return new Date(day.dataset.value + 'T20:00').getTime()
  })()`)
  await press('[role=dialog] [role=combobox]')
  await soon('The hours', `!!document.querySelector('[role=option][aria-selected=true]')`)
  await page.see(
    `([...document.querySelectorAll('[role=option]')].find((e) => /^(20:00|8:00.PM)$/.test(e.innerText.trim())).click(), true)`,
  )
  await soon(
    'The picked hour',
    `/20:00|8:00/.test(document.querySelector('[role=dialog] [role=combobox]').innerText)`,
  )
  await page.see(`(() => {
    const go = document.querySelector('[role=dialog] .go')
    go.click()
    go.click()
    return true
  })()`)
  await soon('The page', `!document.querySelector('[role=dialog]')?.checkVisibility()`)
  expect(await page.see<unknown>('window.bodies')).toEqual([{ at: wanted }])
})

it('leaves an agreed time alone when someone opens the picker and changes nothing', async () => {
  await page.go('/duo/w4?data=worst', 'en')
  const at = Math.ceil(Date.now() / 1_800_000) * 1_800_000 + 50 * 3_600_000
  const agreed = { ...duo, id: 'w4', next: { at, mine: true, ok: true } }
  await answer({ 'POST /api/duos/w4/next': {}, 'GET /api/me': { body: { ...player, duos: [agreed] } } })
  await loadAgain()
  await page.click(en.more, 'en')
  await page.click('other', 'en')
  await soon('The picker', `document.activeElement.role === 'gridcell'`)
  await press('[role=dialog] .go')
  await soon('The page', `!document.querySelector('[role=dialog]')?.checkVisibility()`)
  expect(await sent('POST /api/duos/w4/next')).toBe(0)
})

it('offers a new time when the suggested one has passed', async () => {
  await page.go('/duo/w2?data=worst', 'en')
  const late = { ...duo, id: 'w2', next: { at: Date.now() - 3_600_000, mine: false, ok: false } }
  await answer({ 'GET /api/me': { body: { ...player, duos: [late] } } })
  await loadAgain()
  await shows(en.plan.none('nina'))
  expect(await page.see<boolean>(says(en.agree))).toBe(false)
})

it('gives the focus back when the time picker closes, also when it came from the menu', async () => {
  const picker = `!!document.querySelector('[role=dialog][data-open] [role=grid]')`
  const closed = `!document.querySelector('[role=dialog]')?.checkVisibility()`
  const MENU = 'main [aria-haspopup=menu]'
  for (const [at, clicks, back] of [
    ['/duo/d1?data=demo', ['other'], en.other],
    ['/duo/w4?data=worst', [en.more, 'other'], en.more],
    ['/ask/k1?data=demo', ['other'], en.other],
  ] as const)
    for (const close of [() => page.view.press('Escape'), () => page.click('cancel', 'en'), pressOutside]) {
      await page.go(at, 'en')
      if (clicks.length > 1) await soon('The menu button', `!!document.querySelector('${MENU}')`)
      for (const click of clicks) {
        await page.click(click, 'en')
        await Bun.sleep(250)
      }
      await soon('The picker', picker)
      await close()
      await soon('The page', closed)
      await soon(
        back,
        `(document.activeElement.ariaLabel ?? document.activeElement.innerText) === ${JSON.stringify(back)}`,
      )
    }
})

it('copies the name when it opens Discord, and says so without moving anything', async () => {
  await page.go('/duo/d2?data=demo', 'en')
  await page.see(`(() => {
    window.copied = []
    navigator.clipboard.writeText = async (text) => void window.copied.push(text)
    document.addEventListener('click', (e) => e.target.closest('a')?.target === '_blank' && e.preventDefault())
    return true
  })()`)
  const before = await pageHeight()
  await page.click('open', 'en')
  await shows(en.copiedDiscord)
  expect(await page.see<string[]>('window.copied')).toEqual(['leo'])
  expect(await pageHeight()).toBe(before)
})

it('gives the focus to the answer when a message was sent', async () => {
  await page.go('/contact', 'en')
  await answer({ 'POST /api/contact': {} })
  await write('textarea[name=body]', 'Hello')
  await press('main form [type=submit]')
  await shows(en.contactOk)
  await Bun.sleep(100)
  expect(await focused()).toBe(`P ${en.contactOk}`)
})

it('asks for a message in the page when it is empty, and moves nothing', async () => {
  await page.go('/contact', 'en')
  await answer({ 'POST /api/contact': {} })
  const error = `(document.querySelector('textarea[name=body]').getAttribute('aria-describedby') ?? '')
    .split(' ').map((id) => document.getElementById(id)?.innerText ?? '').join('')`
  const replyTop = () => page.see<number>(`document.querySelector('input[name=reply]').offsetTop`)
  const before = await replyTop()
  for (const text of ['', '   ']) {
    if (text) await write('textarea[name=body]', text)
    expect(await page.see<string>(error)).toBe('')
    await press('main form [type=submit]')
    await soon('The error', `${error} === ${JSON.stringify(en.messageEmpty)}`)
    expect(await page.see<string>('document.activeElement.name')).toBe('body')
    expect(await replyTop()).toBe(before)
  }
  expect(await sent('POST /api/contact')).toBe(0)
})

it('keeps the focus on the button when a message was not sent, and sends once for two presses of Enter', async () => {
  await page.go('/contact', 'en')
  await answer({ 'POST /api/contact': { ms: 300, status: 503, body: {} } })
  await write('textarea[name=body]', 'Hello')
  await press('main form [type=submit]')
  await shows(en.retry)
  await Bun.sleep(100)
  expect(await focused()).toBe(`BUTTON ${en.contactSend}`)
  await write('input[name=reply]', 'kai')
  await page.view.press('Enter')
  await Bun.sleep(100)
  await page.view.press('Enter')
  await Bun.sleep(600)
  expect(await sent('POST /api/contact')).toBe(2)
})

it('goes to the new duo when someone opens the link', async () => {
  await openWith('/share?data=empty', { 'POST /api/invite': { body: { code: 'abc' } } })
  await shows('/i/abc')
  await answer({
    'GET /api/me': { body: { ...player, duos: [{ ...duo, id: 'new', status: 'playing' }] } },
  })
  await loadAgain()
  await soon('The duo', `location.pathname === '/duo/new'`)
})

it('draws the disc again after the browser took its graphics away', async () => {
  const brightness = () =>
    page.see<number>(`(() => {
      const small = Object.assign(document.createElement('canvas'), { width: 40, height: 40 }).getContext('2d')
      small.drawImage(document.querySelector('canvas'), 0, 0, 40, 40)
      const dots = small.getImageData(0, 0, 40, 40).data
      return dots.reduce((sum, n, i) => (i % 4 ? sum : sum + n), 0) / 1600
    })()`)
  await page.see('delete sessionStorage.disc')
  await page.go('/duo/d1?data=demo', 'en')
  await soon('The kept picture of the disc', '!!sessionStorage.disc')
  const before = await brightness()
  await page.see(`(() => {
    window.gl = document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context')
    gl.loseContext()
    return true
  })()`)
  const picture = `document.querySelector('.piece img[data-ready]')`
  await soon('The picture of the disc', `!!${picture}`)
  await page.see('gl.restoreContext() ?? true')
  await soon('The disc', `!${picture}`)
  await Bun.sleep(1500)
  expect(Math.abs((await brightness()) - before)).toBeLessThan(3)
})

it('keeps a player signed in when the first requests for the account fail', async () => {
  await page.signIn('shot')
  await page.go('/', 'en')
  await page.until('The memory of this tab', `!!sessionStorage.home`)
  const urls = ['*/api/me?from=*']
  await page.view.cdp('Network.enable')
  await page.view.cdp('Network.setBlockedURLs', { urls })
  await page.go('/', 'en')
  expect(await page.see<boolean>(says(en.login))).toBe(false)
  await shows('shot')
  await page.view.cdp('Network.setBlockedURLs', { urls: [] })
})

it('keeps the in-game name when you press Change, until you continue with another one', async () => {
  const saved = () =>
    page.see<string>(`JSON.parse(localStorage.getItem('prefs.2')).names['Riot ID'] ?? 'nothing'`)
  const name = `document.querySelector('input[name=name]')`
  const change = async () => {
    await page.click('change', 'en')
    await soon('The name', `${name}?.value === 'Kai#BR1'`)
  }
  await page.signIn('shot')
  await page.see(
    `localStorage.setItem('prefs.2', JSON.stringify({ hide: true, names: { 'Riot ID': 'Kai#BR1' } })) ?? true`,
  )
  await openWith('/share', { 'POST /api/invite': { body: { code: 'abc' } } })
  await shows('Kai#BR1')
  await change()
  expect(await saved()).toBe('Kai#BR1')
  await page.click('back_', 'en')
  await shows(en.seen('Kai#BR1'))
  expect(await sent('POST /api/invite')).toBe(1)
  await change()
  await page.see(`${name}.select() ?? true`)
  await write('input[name=name]', 'Nova#EUW')
  await press('main form [type=submit]')
  await shows(en.seen('Nova#EUW'))
  expect(await saved()).toBe('Nova#EUW')
  await soon('A link with the new name', `window.sent.filter((x) => x === 'POST /api/invite').length === 2`)
  await page.see(`localStorage.removeItem('prefs.2') ?? true`)
})

const inLanguage = (path: string, lang: string) =>
  soon(`${path} in ${lang}`, `location.pathname + document.documentElement?.lang === '${path}${lang}'`)
const saveLang = (lang: string | null) =>
  page.see(`(${lang ? `localStorage.setItem('lang', '${lang}')` : `localStorage.removeItem('lang')`}, true)`)
const click = (what: string) =>
  soon(what, `(e => !!e && (e.click(), true))(document.querySelector('${what}'))`)
const pick = (lang: string) => click(`[role=radio][lang="${lang}"]`)
const follow = (path: string) => click(`a[href="${path}"]`)
async function reload() {
  await page.view.cdp('Page.reload', {})
  await Bun.sleep(300)
}

it('stays in Portuguese after someone came in through /pt with a browser in English', async () => {
  await saveLang(null)
  await page.go('/pt', 'en')
  await follow('/pt/privacy')
  await inLanguage('/pt/privacy', 'pt-BR')
  await shows(legalPt.privacy[1][0][0])
  await reload()
  await inLanguage('/pt/privacy', 'pt-BR')
  await shows(legalPt.privacy[1][0][0])
  await page.go('/queue?data=empty', 'en')
  await inLanguage('/queue', 'pt-BR')
})

it('reads the language of a public page from its address, and keeps the one you picked', async () => {
  await page.go('/pt/terms', 'en')
  await inLanguage('/pt/terms', 'pt-BR')
  expect(await page.see<string>('localStorage.lang')).toBe('en')
  await page.go('/', 'pt-BR')
  await inLanguage('/', 'en')
  await saveLang('pt-BR')
  await page.go('/terms', 'en')
  await inLanguage('/terms', 'en')
  await page.go('/?utm_source=x#start', 'en')
  await inLanguage('/pt', 'pt-BR')
  expect(await page.see<string>('location.search + location.hash')).toBe('?utm_source=x#start')
  await saveLang(null)
  await page.go('/', 'pt-BR')
  await inLanguage('/pt', 'pt-BR')
})

it('opens the changelog from the footer, and a link to one entry at that entry', async () => {
  const last = changelog.at(-1)!
  await page.resize(390, 300)
  await page.go(`/changelog#${last.id}`, 'en')
  await soon(
    'The entry in view',
    `document.getElementById('${last.id}').getBoundingClientRect().top < innerHeight && scrollY > 0`,
  )
  await page.resize(1440, 900)
  await page.go('/', 'en')
  await follow('/changelog')
  await inLanguage('/changelog', 'en')
  await shows(last.text.en)
})

it('leads any wrong address home and says that the page does not exist', async () => {
  for (const [lang, home, t] of [
    ['en', '/', en],
    ['pt-BR', '/pt', pt],
  ] as const) {
    await saveLang(lang)
    await page.go('/zzz', lang)
    await inLanguage(home, lang)
    await soon(
      'The notice',
      `document.querySelector('main [role=alert]')?.innerText === ${JSON.stringify(t.noPage)}`,
    )
    expect(await heading()).toBe(t.h1)
  }
})

it('opens the same public page in the other language and keeps what you chose', async () => {
  await page.go('/?utm_source=x', 'en')
  await page.click('League of Legends', 'en')
  await page.see('(window.same = true)')
  await pick('pt-BR')
  await inLanguage('/pt', 'pt-BR')
  expect(await page.see<string>('location.search + document.documentElement.dataset.game')).toBe(
    '?utm_source=xlol',
  )
  await follow('/pt/contact')
  await inLanguage('/pt/contact', 'pt-BR')
  await soon('The form', `!!document.querySelector('form textarea[name=body]')`)
  await write('[name=body]', 'half a message')
  await pick('en')
  await inLanguage('/contact', 'en')
  await shows(en.contactH)
  expect(await page.see<string>(`document.querySelector('[name=body]').value`)).toBe('half a message')
  await page.see('history.back() ?? true')
  await inLanguage('/pt', 'pt-BR')
  await page.see('history.forward() ?? true')
  await inLanguage('/contact', 'en')
  await follow('/')
  await inLanguage('/', 'en')
  expect(await page.see<boolean>('window.same')).toBe(true)
})

it('changes only the text on an invite and on a screen for signed-in players', async () => {
  for (const path of ['/i/nothing', '/profile']) {
    await saveLang('en')
    await page.go(`${path}?data=empty`, 'en')
    await inLanguage(path, 'en')
    await pick('pt-BR')
    await inLanguage(path, 'pt-BR')
    await reload()
    await inLanguage(path, 'pt-BR')
    await follow('/pt')
    await inLanguage('/pt', 'pt-BR')
  }
})

it('starts a new line with Shift and Enter, and searches with Enter alone', async () => {
  await page.go('/queue?data=empty', 'en')
  await answer({ 'PUT /api/search': { status: 503, body: {} } })
  await write('#who', 'calm')
  await page.view.press('Enter', { modifiers: ['Shift'] })
  await page.view.type('plays smokes')
  expect(await page.see<string>(`document.querySelector('#who').value`)).toBe('calm\nplays smokes')
  expect(await sent('PUT /api/search')).toBe(0)
  await page.view.press('Enter')
  await shows(en.search.failed)
  expect(await sent('PUT /api/search')).toBe(1)
  expect(await page.see<string>(`document.querySelector('#who').value`)).toBe('calm\nplays smokes')
})

it('keeps Accept, Skip and the countdown on the screen next to who the player is', async () => {
  const { identifier } = await page.view.cdp<{ identifier: string }>(
    'Page.addScriptToEvaluateOnNewDocument',
    {
      source: `{
        const real = window.setTimeout
        window.setTimeout = (f, ms, ...rest) => real(f, ms >= 2500 ? ms / 10 : ms, ...rest)
      }`,
    },
  )
  try {
    for (const lang of LANGS) {
      await saveLang(lang)
      await page.resize(375, 812)
      await page.go('/queue?data=worst', lang)
      await page.see('scrollTo(0, 400) ?? true')
      await soon('The offer', `!!document.querySelector('main .btn.line')`)
      for (const [width, height] of [...SIZES, [375, 812], [812, 375]]) {
        await page.resize(width, height)
        await Bun.sleep(100)
        const [top, title, report, warnings, bar, skip, seconds] = await page.see<number[]>(`(() => {
          const box = (s) => document.querySelector(s).getBoundingClientRect()
          const fade = parseFloat(getComputedStyle(document.querySelector('main .sticky'), '::before').height)
          return [box('h1').top, box('h1').bottom, box('main ul li').bottom, box('main ul').bottom,
            box('main .sticky').top - fade, box('main .btn.line').bottom, box('main .tabular-nums').bottom].map(Math.round)
        })()`)
        const hidden = {
          title: top < 0 || title > bar,
          report: height > 500 && report > bar,
          warnings: height > 600 && warnings > bar,
          buttons: skip > height,
          countdown: seconds > height,
        }
        const lost = Object.entries(hidden).filter(([, is]) => is)
        expect([lang, width, height, ...lost.map(([what]) => what)]).toEqual([lang, width, height])
      }
    }
  } finally {
    await page.view.cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier })
    await saveLang(null)
    await page.resize(1440, 900)
  }
})
