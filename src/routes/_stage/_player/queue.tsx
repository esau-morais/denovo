import { createFileRoute } from '@tanstack/react-router'
import { QueueScreen } from '../../../queue/QueueScreen.tsx'

export const Route = createFileRoute('/_stage/_player/queue')({ component: QueueScreen })
