import { appendFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import type { Plugin } from 'vite'
import { addressIn, OPEN_PAGES } from '../shared/addresses.ts'
import { ABOUT } from '../src/i18n/changelog.ts'
import en, { type Messages } from '../src/i18n/en.ts'
import legalEn, { type Pages } from '../src/i18n/legal.en.ts'
import legalPt from '../src/i18n/legal.pt-BR.ts'
import pt from '../src/i18n/pt-BR.ts'
import { plainApp, plainChangelog, plainContact, plainHome, plainLegal } from './plain.ts'

const TITLE = '<title>denovo</title>'
const ROOT = '<div id="root"></div>'
const esc = (text: string) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;')

/** Discord and X read only the HTML that the server sends, so every page needs its own file. */
export function pages(html: string, site: string): Record<string, string> {
  if (!html.includes(TITLE)) throw new Error(`index.html has no ${TITLE} to replace.`)
  if (!html.includes(ROOT)) throw new Error(`index.html has no ${ROOT} to add the plain text to.`)
  const page = (lang: string, tags: string[], text: string) =>
    html
      .replace('<html lang="en">', `<html lang="${lang}">`)
      .replace(TITLE, () => tags.join('\n    '))
      .replace(ROOT, () => `${ROOT}\n    ${text}`)
  const card = (title: string, about?: string, picture = 'og.png') => [
    `<meta property="og:title" content="${esc(title)}" />`,
    ...(about ? [`<meta property="og:description" content="${esc(about)}" />`] : []),
    `<meta property="og:image" content="${site}/${picture}" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    '<meta name="twitter:card" content="summary_large_image" />',
  ]
  const listed = (lang: 'en' | 'pt-BR', path: string, title: string, about: string, text: string) =>
    page(
      lang,
      [
        `<title>${esc(title)}</title>`,
        `<link rel="canonical" href="${site}${addressIn(lang, path)}" />`,
        `<meta name="description" content="${esc(about)}" />`,
        `<link rel="alternate" hreflang="en" href="${site}${path}" />`,
        `<link rel="alternate" hreflang="pt" href="${site}${addressIn('pt-BR', path)}" />`,
        `<link rel="alternate" hreflang="x-default" href="${site}${path}" />`,
        ...card(title, about, lang === 'en' ? 'og.png' : 'og-pt.png'),
      ],
      text,
    )
  const home = (lang: 'en' | 'pt-BR', t: Messages) => listed(lang, '/', t.title, t.summary, plainHome(t))
  const sheets = (lang: 'en' | 'pt-BR', t: Messages, legal: Pages) => {
    const sheet = (path: string, name: string, about: string, text: string) =>
      listed(lang, path, `${name} | denovo`, about, text)
    return {
      privacy: sheet('/privacy', t.privacy, legal.privacy[1][0][1], plainLegal(t, legal, 'privacy')),
      terms: sheet('/terms', t.terms, legal.terms[1][0][1], plainLegal(t, legal, 'terms')),
      contact: sheet('/contact', t.contact, t.contactWhy, plainContact(t)),
      changelog: sheet('/changelog', t.changelog, ABOUT[lang], plainChangelog(t)),
    }
  }
  const inEnglish = sheets('en', en, legalEn)
  const inPortuguese = sheets('pt-BR', pt, legalPt)
  const name = { '@context': 'https://schema.org', '@type': 'WebSite', name: 'denovo', url: `${site}/` }
  const hidden = [TITLE, '<meta name="robots" content="noindex" />']
  const app = page('en', [...hidden, ...card(en.title, en.summary)], plainApp(en))
  const open = OPEN_PAGES.flatMap((path) => [path, addressIn('pt-BR', path)])

  return {
    'index.html': home('en', en).replace(
      '</title>',
      () => `</title>\n    <script type="application/ld+json">${JSON.stringify(name)}</script>`,
    ),
    'pt.html': home('pt-BR', pt),
    'privacy.html': inEnglish.privacy,
    'terms.html': inEnglish.terms,
    'contact.html': inEnglish.contact,
    'changelog.html': inEnglish.changelog,
    'pt/privacy.html': inPortuguese.privacy,
    'pt/terms.html': inPortuguese.terms,
    'pt/contact.html': inPortuguese.contact,
    'pt/changelog.html': inPortuguese.changelog,
    'invite.html': page('en', [...hidden, ...card('Want to play? Bora jogar?')], plainApp(en)),
    'app.html': app,
    '404.html': app,
    'robots.txt': `User-agent: *\nAllow: /\nContent-Signal: search=yes, ai-input=yes, ai-train=no\n\nSitemap: ${site}/sitemap.xml\n`,
    'sitemap.xml': `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${open.map((path) => `  <url><loc>${site}${path}</loc></url>`).join('\n')}\n</urlset>\n`,
  }
}

/** A rule for `/assets/*` would also cover a file that is missing, and browsers would keep that answer for a year. */
export const assetHeaders = (files: string[]) =>
  files
    .map((file) => `/assets/${file}\n  Cache-Control: public, max-age=0, stale-while-revalidate=31536000\n`)
    .join('')

export function writePages(): Plugin {
  return {
    name: 'write-pages',
    apply: 'build',
    writeBundle: {
      order: 'post',
      handler({ dir }) {
        const { vars } = JSON.parse(readFileSync('wrangler.jsonc', 'utf8'))
        const html = readFileSync(`${dir}/index.html`, 'utf8')
        appendFileSync(`${dir}/_headers`, assetHeaders(readdirSync(`${dir}/assets`)))
        mkdirSync(`${dir}/pt`, { recursive: true })
        for (const [file, text] of Object.entries(pages(html, vars.SITE)))
          writeFileSync(`${dir}/${file}`, text)
      },
    },
  }
}
