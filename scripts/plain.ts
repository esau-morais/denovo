import { addressIn } from '../shared/addresses.ts'
import { dayName, liveDays } from '../src/i18n/changelog.ts'
import en, { type Messages } from '../src/i18n/en.ts'
import { LEGAL } from '../src/i18n/index.ts'
import type { Pages } from '../src/i18n/legal.en.ts'

const esc = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
const langOf = (t: Messages) => (t === en ? 'en' : 'pt-BR')
const link = (t: Messages, path: string, name: string) =>
  `<a class="link" href="${addressIn(langOf(t), path)}">${esc(name)}</a>`

const section = (t: Messages, heading: string, body: string) =>
  `<section class="mt-8"><h2 class="text-xl font-bold">${esc(heading)}</h2><p class="mt-1 whitespace-pre-line leading-relaxed">${esc(body).replaceAll('/contact', link(t, '/contact', '/contact'))}</p></section>`

const plain = (t: Messages, title: string, parts: string[]) => `<noscript>
      <main class="stage mx-auto max-w-[760px] px-5 py-8">
        <p class="wide brand text-2xl">denovo</p>
        <h1 class="wide mt-12" style="font-size: 40px">${esc(title)}</h1>
        ${parts.join('\n        ')}
        <nav class="mt-12 flex flex-wrap gap-x-7">${link(t, '/', 'denovo')} ${link(t, '/privacy', t.privacy)} ${link(t, '/terms', t.terms)} ${link(t, '/contact', t.contact)} ${link(t, '/changelog', t.changelog)}</nav>
        <p class="mt-6 text-xs leading-relaxed italic">${esc(LEGAL)}</p>
      </main>
    </noscript>`

const line = (text: string) => `<p class="mt-4 leading-relaxed">${esc(text)}</p>`

export const plainHome = (t: Messages) =>
  plain(t, t.h1, [
    line(t.noScript),
    line(t.sub),
    line(t.summary),
    ...t.faq.map(([question, answer]) => section(t, question, answer)),
  ])

export const plainLegal = (t: Messages, legal: Pages, page: 'privacy' | 'terms') =>
  plain(t, t[page], [
    line(legal.updated),
    ...legal[page][1].map(([heading, body]) => section(t, heading, body)),
  ])

export const plainContact = (t: Messages) => plain(t, t.contactH, [line(t.contactWhy), line(t.noScript)])

export const plainChangelog = (t: Messages) => {
  const lang = langOf(t)
  return plain(
    t,
    t.changelog,
    liveDays().map(
      ([date, entries]) =>
        `<section class="mt-8"><h2><time datetime="${date}">${dayName(date, lang)}</time></h2>${entries
          .map(
            ({ id, title, text }) =>
              `<article id="${id}" class="mt-4 mb-8"><h3 class="text-xl font-bold">${esc(title[lang])}</h3><p class="mt-1 leading-relaxed">${esc(text[lang])}</p></article>`,
          )
          .join('')}</section>`,
    ),
  )
}

export const plainApp = (t: Messages) => plain(t, t.noScript, [])
