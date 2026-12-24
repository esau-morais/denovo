import { createFileRoute } from '@tanstack/react-router'
import { HomeScreen } from '../../home/HomeScreen.tsx'

export const Route = createFileRoute('/_stage/')({ component: HomeScreen })
