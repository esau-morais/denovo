/// <reference types="node" />
import { expect, it } from 'bun:test'
import { globSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { LANGS } from '../shared/games.ts'
import en from '../src/i18n/en.ts'
import pt from '../src/i18n/pt-BR.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const files = (pattern: string) => globSync(pattern, { cwd: root }).sort()
const read = (path: string) => readFileSync(root + path, 'utf8')
const code = files('{src,worker,shared,test,scripts,lint}/**/*.{ts,tsx,css}')
const routes = files('src/routes/**/*.tsx').filter((f) => !f.endsWith('__root.tsx'))

it('writes folders in lower case, because Windows and macOS do not see the difference', () => {
  const folders = code.map((f) => f.slice(0, f.lastIndexOf('/')))
  expect(folders.filter((f) => f !== f.toLowerCase())).toEqual([])
})

it('ends the name of what an address opens in Screen, and of nothing else', () => {
  const opened = new Set<string>()
  for (const f of routes)
    for (const [, name] of read(f).matchAll(/import\(?[^'\n]*'[./]+\/([\w/]+)\.tsx'/g)) opened.add(name)
  opened.delete('stage/Stage')
  const screens = files('src/**/*Screen.tsx').map((f) => f.slice('src/'.length, -'.tsx'.length))
  expect([...opened].sort()).toEqual(screens)
})

it('allows an effect only in the files that still have one', () => {
  const lists = [...read('bunfig.toml').matchAll(/excludeFiles = \[([^\]]*)\]/g)]
  const allowed = lists.flatMap(([, list]) => [...list.matchAll(/"([^"]+)"/g)].map(([, f]) => f))
  expect(allowed).not.toEqual([])
  expect(allowed.filter((f) => !/\buse(Layout)?Effect\(/.test(read(f)))).toEqual([])
})

it('sets text sizes with the steps in styles.css, or in relation to the window or the text around', () => {
  const fixed: string[] = []
  for (const f of files('src/**/*.tsx'))
    for (const [size] of read(f).matchAll(/\btext-\[(?!clamp|min)[^\]]*(px|rem)\]/g))
      fixed.push(`${f}: ${size}`)
  expect(fixed).toEqual([])
})

it('describes every folder, worker file and address in docs', () => {
  const [structure, screens] = [read('docs/STRUCTURE.md'), read('docs/SCREENS.md')]
  const folders = files('src/*/**/*.*').map((f) => f.split('/')[1])
  const workerFiles = files('worker/*.ts').map((f) => f.slice('worker/'.length))
  const known = [...new Set(folders), ...workerFiles].filter((x) => x !== 'dev')
  expect(known.filter((x) => !structure.includes(`\`${x}\``))).toEqual([])
  const addresses = routes
    .map((f) => f.slice('src/routes'.length, -'.tsx'.length))
    .filter((f) => !/(^|\/)_\w+$/.test(f))
    .map(
      (f) =>
        f
          .replace(/\/_\w+/g, '')
          .replaceAll('.', '/')
          .replace(/\/index$/, '') || '/',
    )
  expect(addresses.filter((a) => !screens.includes(`\`${a}\``))).toEqual([])
})

const NAMES =
  /^(Agenda|AI|Calendar|Challenger|Competitiv[ea]|Desafiante|Diamante|Diamond|Discord|Double|Flex|Fri|Gold|Google|I|IA|ID|Immortal|Imortal|JavaScript|LoL|Master|Mestre|NOVO|Ouro|Overwatch|PC|Platina|Platinum|Ranked|Ranqueada|Solo\/Duo|TFT|Up)$/
const texts = (x: unknown): string[] => {
  if (typeof x === 'string') return [x]
  if (typeof x === 'function') return [...String(x).matchAll(/(['`])(.*?)\1/g)].map((m) => m[2])
  return typeof x === 'object' && x ? Object.values(x).flatMap(texts) : []
}

it('uses capitals only at the start of a sentence and in names', () => {
  const said = [en, pt].flatMap(({ servers: _, tiers: __, ...rest }) => texts(rest))
  const loud = said.filter((t) =>
    [...t.matchAll(/(?<=[\p{L},;] )\p{Lu}[\p{L}/]*/gu)].some(([word]) => !NAMES.test(word)),
  )
  expect(loud).toEqual([])
})

it('offers only languages that exist', () => {
  const nameOf = new Intl.DisplayNames('en', { type: 'language', fallback: 'none' })
  expect(Object.keys(LANGS).filter((l) => !/^[a-z]{2}$/.test(l) || !nameOf.of(l))).toEqual([])
})

it('ties both ends of every arrow in the drawings to a shape, so moving a box moves its arrows', () => {
  type Shape = { id: string; type: string; boundElements?: { id: string }[] | null }
  type Arrow = Shape & Record<'startBinding' | 'endBinding', { elementId: string } | null>
  const loose: string[] = []
  for (const f of files('docs/drawings/*.excalidraw')) {
    const { elements } = JSON.parse(read(f)) as { elements: Arrow[] }
    const holds = (arrow: string, shape?: string) =>
      elements.some((e) => e.id === shape && e.boundElements?.some((b) => b.id === arrow))
    for (const { id, type, startBinding, endBinding } of elements)
      if (type === 'arrow' && !(holds(id, startBinding?.elementId) && holds(id, endBinding?.elementId)))
        loose.push(`${f}: ${id}`)
  }
  expect(loose).toEqual([])
})
