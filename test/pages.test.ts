/// <reference types="node" />
import { expect, it } from 'bun:test'
import { existsSync, globSync, readFileSync } from 'node:fs'
import { env } from 'cloudflare:workers'
import { pages } from '../scripts/pages.ts'
import changelog, { dayName } from '../src/i18n/changelog.ts'
import en from '../src/i18n/en.ts'
import legal from '../src/i18n/legal.en.ts'
import legalPt from '../src/i18n/legal.pt-BR.ts'
import pt from '../src/i18n/pt-BR.ts'
import redirect from '../worker/redirect.ts'

const SITE = 'https://denovo.test'
const source = readFileSync('index.html', 'utf8')
const built = pages(source, SITE)
const listed = [...built['sitemap.xml'].matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => url)
const fileOf = (path: string) => (path === '/' ? 'index.html' : `${path.slice(1)}.html`)
const all = (html: string, pattern: RegExp) => [...html.matchAll(pattern)].map(([, found]) => found)
const titleOf = (html: string) => all(html, /<title>(.*?)<\/title>/g)
const redirects = readFileSync('public/_redirects', 'utf8')
  .trim()
  .split('\n')
  .map((line) => line.split(' '))

it('has a page for every address, because any other address answers 404', () => {
  const screens = globSync('src/routes/**/*.tsx')
    .map((f) => f.slice('src/routes'.length, -'.tsx'.length))
    .filter((f) => !/(^|\/)_\w+$/.test(f) && f !== '/$')
    .map(
      (f) =>
        f
          .replace(/\/_\w+/g, '')
          .replaceAll('.', '/')
          .replace(/\/index$/, '') || '/',
    )
  const hidden = redirects.map(([from]) => from)
  const known = (path: string) => listed.includes(SITE + path) || hidden.includes(path.replace(/\$\w+/, '*'))
  expect(screens.filter((path) => !known(path))).toEqual([])
  for (const [, to] of redirects) expect(built).toHaveProperty([fileOf(to)])
})

it('gives every page in the sitemap its own title and its own address', () => {
  const heads = listed.map((url) => built[fileOf(url.slice(SITE.length))])
  expect(heads.map((html) => all(html, /rel="canonical" href="(.*?)"/g))).toEqual(listed.map((url) => [url]))
  expect(listed).toHaveLength(10)
  expect(new Set(heads.flatMap(titleOf)).size).toBe(listed.length)
  expect(heads.filter((html) => html.includes('noindex'))).toEqual([])
})

it('keeps private screens out of search, and lets search engines read that', () => {
  for (const [, to] of redirects) {
    expect(built[fileOf(to)]).toContain('<meta name="robots" content="noindex" />')
    expect(titleOf(built[fileOf(to)])).toEqual(['denovo'])
  }
  expect(built['robots.txt']).not.toContain('Disallow')
})

it('points the two languages of a page at each other', () => {
  for (const page of ['', 'privacy', 'terms', 'contact', 'changelog']) {
    const english = built[fileOf(`/${page}`)]
    const portuguese = built[fileOf(page ? `/pt/${page}` : '/pt')]
    const versions = [`en ${SITE}/${page}`, `pt ${SITE}/pt${page && `/${page}`}`, `x-default ${SITE}/${page}`]
    for (const html of [english, portuguese])
      expect([...html.matchAll(/hreflang="(\S+)" href="(\S+)"/g)].map(([, l, url]) => `${l} ${url}`)).toEqual(
        versions,
      )
    expect(english).toContain('<html lang="en">')
    expect(portuguese).toContain('<html lang="pt-BR">')
    expect(all(portuguese, /<a class="link" href="(.*?)"/g).filter((to) => !/^\/pt(\/|$)/.test(to))).toEqual(
      [],
    )
  }
})

it('leads pt. to the Portuguese pages, and any other address to itself', () => {
  Object.assign(env, { SITE })
  const from = (url: string) => {
    const to = new URL(redirect.fetch(new Request(url)).headers.get('location')!)
    return to.origin === SITE && to.pathname + to.search
  }
  const pages = {
    '/': '/pt',
    '/?utm_source=x&a=%20': '/pt?utm_source=x&a=%20',
    '/privacy?a=1': '/pt/privacy?a=1',
    '/terms': '/pt/terms',
    '/contact': '/pt/contact',
    '/pt': '/pt',
    '/pt/privacy': '/pt/privacy',
    '/i/abc?a=1': '/i/abc?a=1',
    '/queue': '/queue',
  }
  for (const [path, to] of Object.entries(pages)) expect(from(`https://pt.denovo.test${path}`)).toBe(to)
  for (const path of ['/', '/pt', '/privacy?a=1']) expect(from(`https://www.denovo.test${path}`)).toBe(path)
})

it('gives every page one card, with its picture at the full address', () => {
  for (const [file, html] of Object.entries(built).filter(([f]) => f.endsWith('.html'))) {
    const pictures = all(html, /property="og:image" content="(.*?)"/g)
    expect([file, pictures]).toEqual([file, [`${SITE}/${file.startsWith('pt') ? 'og-pt' : 'og'}.png`]])
    expect(existsSync(`public${new URL(pictures[0]).pathname}`)).toBe(true)
    expect([file, all(html, /property="og:title" content="(.*?)"/g).length]).toEqual([file, 1])
  }
})

it('takes the address of the site from wrangler.jsonc and nowhere else', () => {
  const { host } = new URL(JSON.parse(readFileSync('wrangler.jsonc', 'utf8')).vars.SITE)
  const code = globSync('{index.html,*.config.ts,public/*.*,public/_*,{src,worker,shared,scripts}/**/*.ts*}')
  expect(code.length).toBeGreaterThan(80)
  expect(code.filter((f) => readFileSync(f, 'utf8').includes(host))).toEqual([])
})

it('gives people and agents that run no script the same text as the app', () => {
  const plainOf = (file: string) => all(built[file], /<noscript>(.*?)<\/noscript>/gs).join()
  const textOf = (html: string) =>
    html
      .replace(/<[^>]+>/g, '')
      .replaceAll('&lt;', '<')
      .replaceAll('&amp;', '&')
  const news = (lang: 'en' | 'pt-BR') =>
    changelog.flatMap(({ date, title, text }) => (date ? [dayName(date, lang), title[lang], text[lang]] : []))
  const said = {
    'index.html': [en.h1, en.sub, ...en.faq.flat()],
    'pt.html': [pt.h1, pt.sub, ...pt.faq.flat()],
    'privacy.html': legal.privacy[1].flat(),
    'terms.html': legal.terms[1].flat(),
    'contact.html': [en.contactH, en.contactWhy],
    'changelog.html': [en.changelog, ...news('en')],
    'pt/privacy.html': legalPt.privacy[1].flat(),
    'pt/terms.html': legalPt.terms[1].flat(),
    'pt/contact.html': [pt.contactH, pt.contactWhy],
    'pt/changelog.html': [pt.changelog, ...news('pt-BR')],
  }
  for (const [file, texts] of Object.entries(said)) {
    const text = textOf(plainOf(file))
    expect([file, texts.filter((t) => !text.includes(t))]).toEqual([file, []])
  }
  for (const [, to] of redirects) expect(plainOf(fileOf(to))).toContain(en.noScript)
})

it('gives every public page a description of its own', () => {
  const said = listed.map((url) =>
    all(built[fileOf(url.slice(SITE.length))], /<meta name="description" content="([^"]{50,})"/g),
  )
  expect(said.map((s) => s.length)).toEqual(listed.map(() => 1))
  expect(new Set(said.flat()).size).toBe(listed.length)
})
