import { QueryClientProvider } from '@tanstack/react-query'
import { createRouter, RouterProvider } from '@tanstack/react-router'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { openPageAt } from '../shared/addresses.ts'
import { meQuery } from './account/me.ts'
import { showing } from './disc/splash.ts'
import { lastVisit, longWait } from './home/lastVisit.ts'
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
account.catch(() => {})
const answered = globalThis.firstMe?.then((first) => (first === undefined ? undefined : account)) ?? account

/** The home page can draw without the account when it knows which view is right. `index.html` has the same rule. */
const isSure = openPageAt(location.pathname)?.page === '/' && lastVisit() !== 'unsure'
const patience = isSure ? Math.max(50, 500 - performance.now()) : 1500

const [me] = await Promise.all([
  within(answered, patience),
  within(document.fonts.load("800 1em 'Archivo Variable'"), 3000),
  router.load(),
])
if (me === undefined) setTimeout(() => longWait.set(true), 3000)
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
