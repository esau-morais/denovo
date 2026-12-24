import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'
import { loadLegal } from '../pages/legalQuery.ts'

export const Route = createFileRoute('/terms')({
  loader: loadLegal,
  component: lazyRouteComponent(() => import('../pages/TermsScreen.tsx'), 'TermsScreen'),
})
