import { createFileRoute, Navigate } from '@tanstack/react-router'
import { pageMissing } from '../stage/problem.ts'

export const Route = createFileRoute('/$')({
  beforeLoad: () => pageMissing(),
  component: () => <Navigate to="/" replace />,
})
