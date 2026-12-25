/** Pages that search engines may list. Each has one address in English and one in Portuguese. */
export const OPEN_PAGES = ['/', '/privacy', '/terms', '/contact', '/changelog']

export function openPageAt(path: string) {
  const inPortuguese = path === '/pt' || path.startsWith('/pt/')
  const page = inPortuguese ? path.slice('/pt'.length) || '/' : path
  return OPEN_PAGES.includes(page) ? ({ page, lang: inPortuguese ? 'pt-BR' : 'en' } as const) : null
}

export function addressIn(lang: 'en' | 'pt-BR', path: string) {
  const page = openPageAt(path)?.page
  if (!page) return path
  if (lang === 'en') return page
  return page === '/' ? '/pt' : `/pt${page}`
}
