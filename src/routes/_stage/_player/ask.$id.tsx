import { createFileRoute, Navigate } from '@tanstack/react-router'
import { usePlayer } from '../../../account/me.ts'
import { AskScreen } from '../../../search/AskScreen.tsx'

export const Route = createFileRoute('/_stage/_player/ask/$id')({
  component: () => {
    const { id } = Route.useParams()
    const ask = usePlayer().asks.find((k) => k.id === id && k.turn)
    return ask ? <AskScreen key={id} ask={ask} /> : <Navigate to="/" replace />
  },
})
