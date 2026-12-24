import { createFileRoute } from '@tanstack/react-router'
import { Stage } from '../stage/Stage.tsx'

export const Route = createFileRoute('/_stage')({ component: Stage })
