import { and, eq, gt, lt, sql } from 'drizzle-orm'
import { type Facts, MIN_RECORD, type ReportReason, SAID } from '../shared/protocol.ts'
import { db, inList } from './db.ts'
import { answers, reports, users } from './schema.ts'

const DAY = 86_400_000
const DUOS_THAT_MUST_AGREE = 3
const FLAG_MS = 182 * DAY
const DISCORD_EPOCH = 1_420_070_400_000

export function discordAge(id: string, now = Date.now()): Facts['since'] {
  if (!/^\d{15,20}$/.test(id)) return null
  const made = Number(BigInt(id) >> 22n) + DISCORD_EPOCH
  const days = Math.floor((now - made) / DAY)
  return days < 0 ? null : days < 30 ? { days } : { year: new Date(made).getUTCFullYear() }
}

export const flags = (uid: string) =>
  db
    .select({
      reason: sql<ReportReason>`${reports.reason}`,
      until: sql<number>`MAX(${reports.upheld_at}) + ${FLAG_MS}`,
    })
    .from(reports)
    .where(and(eq(reports.target, uid), gt(reports.upheld_at, Date.now() - FLAG_MS)))
    .groupBy(reports.reason)

const inOrder = (got: string[]) => SAID.filter((x) => got.includes(x))
const eachTag = sql`json_each(${answers.tags}) t`
const tag = sql<string>`t.value`

export async function saidOf(uids: string[]) {
  const agreed = await db
    .select({ about: answers.about, tag })
    .from(answers)
    .innerJoin(eachTag, sql`true`)
    .where(and(inList(answers.about, uids), lt(answers.created_at, Date.now() - DAY)))
    .groupBy(answers.about, tag)
    .having(sql`COUNT(DISTINCT ${answers.user_id}) >= ${DUOS_THAT_MUST_AGREE}`)
  return new Map(uids.map((u) => [u, inOrder(agreed.filter((r) => r.about === u).map((r) => r.tag))]))
}

export async function likesOf(uid: string) {
  const liked = await db
    .select({ tag })
    .from(answers)
    .innerJoin(eachTag, sql`true`)
    .where(and(eq(answers.user_id, uid), eq(answers.again, true)))
    .groupBy(tag)
    .having(sql`COUNT(DISTINCT ${answers.about}) >= 2`)
  return inOrder(liked.map((r) => r.tag))
}

export async function factsForOthers(uid: string): Promise<Facts> {
  const [[record], [discord]] = await db.batch([
    db
      .select({
        again: sql<number>`SUM(${answers.again})`.as('again'),
        total: sql<number>`COUNT(*)`.as('total'),
      })
      .from(answers)
      .where(and(eq(answers.about, uid), lt(answers.created_at, Date.now() - DAY))),
    db
      .select({ id: users.provider_id })
      .from(users)
      .where(and(eq(users.id, uid), eq(users.provider, 'discord'))),
  ])
  return {
    record: record.total >= MIN_RECORD ? record : null,
    said: (await saidOf([uid])).get(uid)!,
    since: discord ? discordAge(discord.id) : null,
    flags: (await flags(uid)).map((f) => f.reason),
  }
}
