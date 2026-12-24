import { env } from 'cloudflare:workers'
import { addressIn } from '../shared/addresses.ts'

/** A second, very small Worker: `www.` and `pt.` lead to the one address of the site. */
export default {
  fetch(request: Request) {
    const { hostname, pathname, search } = new URL(request.url)
    const path = hostname.startsWith('pt.') ? addressIn('pt-BR', pathname) : pathname
    return Response.redirect(`${env.SITE}${path}${search}`, 301)
  },
}
