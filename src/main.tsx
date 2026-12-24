import { QueryClientProvider } from '@tanstack/react-query'
import { createRouter, RouterProvider } from '@tanstack/react-router'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { meQuery } from './account/me.ts'
import { showing } from './disc/splash.ts'
import { detect, followAddress, publicAddress, setLang } from './i18n/index.ts'
import { queryClient } from './lib/query.ts'
import { routeTree } from './routeTree.gen.ts'
import { clearProblem } from './stage/problem.ts'
import './styles.css'

setLang(detect())

if (import.meta.env.DEV && new URLSearchParams(location.search).has('data'))
  (await import('./dev/data.ts')).install()

const router = createRouter({
  routeTree,
  rewrite: publicAddress,
  defaultPreload: 'viewport',
  scrollRestoration: () => false,
})
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
router.history.subscribe(({ location }) => followAddress(location.pathname))
router.subscribe('onBeforeNavigate', ({ fromLocation, pathChanged }) => {
  if (pathChanged && fromLocation?.pathname === '/') clearProblem()
})

const within = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p.catch(() => undefined), new Promise<undefined>((ok) => setTimeout(ok, ms))])

if (showing()) void import('./disc/run.ts')

const account = queryClient.fetchQuery(meQuery)
const answered = globalThis.firstMe?.then((first) => (first === undefined ? undefined : account)) ?? account

const [me] = await Promise.all([
  within(answered, 1500),
  within(document.fonts.load("800 1em 'Archivo Variable'"), 3000),
  router.load(),
])
const root = createRoot(document.getElementById('root')!)
flushSync(() =>
  root.render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  ),
)

try {
  sessionStorage.removeItem('again')
} catch {}
if (me || showing())
  try {
    sessionStorage.intro = 'seen'
  } catch {}
