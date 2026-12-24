import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'
import { loadLegal } from '../pages/legalQuery.ts'

export const Route = createFileRoute('/privacy')({
  loader: loadLegal,
  component: lazyRouteComponent(() => import('../pages/PrivacyScreen.tsx'), 'PrivacyScreen'),
})
