import { testDatabase } from './d1.ts'

export const counted: AnalyticsEngineDataPoint[] = []
const COUNTS = { writeDataPoint: (point: AnalyticsEngineDataPoint) => void counted.push(point) }
const roomy = { limit: async () => ({ success: true }) }
export const env = {
  DB: testDatabase(),
  SESSION_SECRET: 'test',
  COUNTS,
  ADDRESS_LIMIT: roomy,
  PLAYER_LIMIT: roomy,
}
export const waitUntil = (work: Promise<unknown>) => void work
export class DurableObject {}
