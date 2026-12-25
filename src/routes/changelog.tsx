import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/changelog')({
  component: lazyRouteComponent(() => import('../pages/ChangelogScreen.tsx'), 'ChangelogScreen'),
})
