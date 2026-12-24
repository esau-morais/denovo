import { createFileRoute, redirect } from '@tanstack/react-router'
import { pageMissing } from '../stage/problem.ts'

export const Route = createFileRoute('/$')({
  beforeLoad: () => {
    pageMissing()
    throw redirect({ to: '/', replace: true })
  },
})
