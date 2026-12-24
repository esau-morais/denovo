import { createRootRoute, Outlet, useMatch } from '@tanstack/react-router'
import { Behind } from '../stage/Behind.tsx'

function Root() {
  const onStage = useMatch({ from: '/_stage', shouldThrow: false }) !== undefined
  return (
    <>
      <Behind hidden={!onStage}>
        <Outlet />
      </Behind>
      {!onStage && <Outlet />}
    </>
  )
}

export const Route = createRootRoute({ component: Root })
