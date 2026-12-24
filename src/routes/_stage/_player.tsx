import { createFileRoute, Navigate, Outlet } from '@tanstack/react-router'
import { useMe } from '../../account/me.ts'

export const Route = createFileRoute('/_stage/_player')({
  component: () => {
    const me = useMe()
    if (me === undefined) return null
    return me ? <Outlet /> : <Navigate to="/" replace />
  },
})
