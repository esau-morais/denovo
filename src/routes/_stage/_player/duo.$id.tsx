import { createFileRoute, Navigate } from '@tanstack/react-router'
import { useState } from 'react'
import type { DuoView } from '../../../../shared/protocol.ts'
import { usePlayer } from '../../../account/me.ts'
import { DuoScreen } from '../../../duo/DuoScreen.tsx'

export const Route = createFileRoute('/_stage/_player/duo/$id')({
  component: () => {
    const { id } = Route.useParams()
    const { duos } = usePlayer()
    const [rated, setRated] = useState<DuoView | null>(null)
    const duo = rated?.id === id ? rated : duos.find((d) => d.id === id)
    if (!duo) return <Navigate to="/" replace />
    return (
      <DuoScreen
        key={`${id}${duo.session}`}
        duo={duo}
        rating={duo === rated}
        setRating={(on) => setRated(on ? duo : null)}
      />
    )
  },
})
