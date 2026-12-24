import { createFileRoute } from '@tanstack/react-router'
import { ShareScreen } from '../../../invite/ShareScreen.tsx'

export const Route = createFileRoute('/_stage/_player/share/')({ component: () => <ShareScreen /> })
