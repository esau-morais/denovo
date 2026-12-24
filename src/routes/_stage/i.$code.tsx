import { createFileRoute } from '@tanstack/react-router'
import { InviteScreen } from '../../invite/InviteScreen.tsx'

export const Route = createFileRoute('/_stage/i/$code')({
  component: () => {
    const { code } = Route.useParams()
    return <InviteScreen key={code} code={code} />
  },
})
