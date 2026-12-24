import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/review')({
  component: lazyRouteComponent(() => import('../pages/ReviewScreen.tsx'), 'ReviewScreen'),
})
