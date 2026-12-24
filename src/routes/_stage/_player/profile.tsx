import { createFileRoute } from '@tanstack/react-router'
import { ProfileScreen } from '../../../account/ProfileScreen.tsx'

export const Route = createFileRoute('/_stage/_player/profile')({ component: ProfileScreen })
