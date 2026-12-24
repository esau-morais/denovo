import { $ } from 'bun'
import { QUESTIONS } from './questions.ts'

const where = process.argv.includes('--live') ? '--remote' : '--local'
for (const [question, sql] of Object.entries(QUESTIONS)) {
  const [{ results, meta }] = await $`bunx wrangler d1 execute denovo ${where} --json --command ${sql}`.json()
  console.log(`\n${question} (${meta.rows_read ?? '?'} rows read)`)
  if (results.length) console.table(results)
  else console.log('Nothing yet.')
}
