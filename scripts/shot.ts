import { mkdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { addressIn } from '../shared/addresses.ts'
import { type Lang, LANGS, openPage, site, SIZES } from './browser.ts'

const HELP = `bun scripts/shot.ts <address> [--as <player> | --out] [--click <text>]... [--wait <seconds>]

  bun scripts/shot.ts '/queue?data=demo' --click 'plays smokes'
  bun scripts/shot.ts / --out --click invite

--out shows the page signed out.
--click takes a piece of the text on a button, or the name of that text in src/i18n/en.ts.
--wait waits before each picture, for a screen that arrives later.
docs/SCREENS.md lists the addresses.`

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    as: { type: 'string', default: 'shot' },
    out: { type: 'boolean', default: false },
    click: { type: 'string', multiple: true, default: [] },
    wait: { type: 'string', default: '1.5' },
  },
})
const address = positionals[0]
if (!address?.startsWith('/')) {
  console.log(HELP)
  process.exit(1)
}

const name = process.argv.slice(2).join(' ').replace(/\W+/g, '-').replace(/^-|-$/g, '') || 'home'
const folder = join(homedir(), '.cache/denovo-shots', name)
await mkdir(folder, { recursive: true })
const page = await openPage()
const { view, problems, see } = page

async function picture(lang: Lang, width: number, height: number) {
  await view.cdp('Storage.clearDataForOrigin', { origin: site.origin, storageTypes: 'local_storage' })
  await page.resize(width, height)
  const url = new URL(address, site)
  url.pathname = addressIn(lang, url.pathname)
  await page.go(url.href, lang)
  for (const text of values.click) await page.click(text, lang)
  await Bun.sleep(Number(values.wait) * 1000)
  const tooWide = await see<number>('document.documentElement.scrollWidth - innerWidth')
  if (tooWide > 0) problems.add(`${lang} ${width}px: the page scrolls ${tooWide}px sideways`)
  return save(`${lang}-${width}`)
}

async function save(name: string) {
  const { cssContentSize } = await view.cdp<{ cssContentSize: object }>('Page.getLayoutMetrics')
  const { data } = await view.cdp<{ data: string }>('Page.captureScreenshot', {
    captureBeyondViewport: true,
    clip: { ...cssContentSize, scale: 1 },
  })
  const file = join(folder, `${name}.png`)
  await Bun.write(file, Buffer.from(data, 'base64'))
  return file
}

if (!values.out) await page.signIn(values.as)
const rows: string[] = []
for (const lang of LANGS) {
  const files: string[] = []
  for (const [width, height] of SIZES) files.push(await picture(lang, width, height))
  rows.push(files.map((f) => `<img src="${pathToFileURL(f)}">`).join(''))
}

const sheet = join(folder, 'all.html')
await Bun.write(
  sheet,
  `<style>body{margin:0;zoom:.6;background:#888}div{display:flex;gap:20px;padding:10px;align-items:start}</style>${rows.map((r) => `<div>${r}</div>`).join('')}`,
)
await page.resize(1580, 900)
await view.navigate(pathToFileURL(sheet).href)
console.log(await save('all'))
view.close()
if (problems.size) {
  console.error([...problems].join('\n'))
  process.exit(1)
}
