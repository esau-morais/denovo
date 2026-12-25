import { existsSync, readdirSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { $ } from 'bun'
import changelog from '../src/i18n/changelog.ts'
import config from '../wrangler.jsonc'

const PORT = 8791
const LOCAL = `http://127.0.0.1:${PORT}`
/** Cloudflare can serve the old page for a while after a deploy, and an open tab still asks for its old files. */
const KEPT = join(homedir(), '.cache/denovo-assets')

const LAST_DEPLOY = join(homedir(), '.cache/denovo-live')

function stop(why: string): never {
  console.error(`Not deployed: ${why}`)
  process.exit(1)
}

async function testServer() {
  const state = await mkdtemp(join(tmpdir(), 'denovo-'))
  await $`bunx wrangler d1 migrations apply denovo --local --persist-to ${state}`
    .env({ ...process.env, CI: '1' })
    .quiet()
  const server = Bun.spawn(
    [
      'bunx',
      'wrangler',
      'dev',
      '--local',
      '--infer-origin-from-routes=false',
      '--port',
      `${PORT}`,
      '--persist-to',
      state,
      '--var',
      'OFFER_MS:8000',
    ],
    { stdout: 'ignore', stderr: 'ignore' },
  )
  try {
    for (let i = 0; i < 100; i++) {
      if (
        await fetch(LOCAL).then(
          (r) => r.ok,
          () => false,
        )
      )
        break
      await Bun.sleep(300)
    }
    const { exitCode } = await $`bun run test:server`.env({ ...process.env, URL: LOCAL }).nothrow()
    return exitCode === 0
  } finally {
    server.kill()
    await server.exited
    await rm(state, { recursive: true, force: true })
  }
}

/** Cloudflare takes up to a minute to have a new file everywhere, and until then answers 404 now and then. */
async function untilEverywhere(files: string[]) {
  const giveUpAt = Date.now() + 5 * 60_000
  let missedAt = Date.now()
  while (Date.now() - missedAt < 30_000) {
    if (Date.now() > giveUpAt) stop('the new files are still not everywhere. The old page is up and works.')
    const answers = await Promise.all(
      files.map((file) =>
        fetch(`${config.vars.SITE}/assets/${file}?${Date.now()}`, { method: 'HEAD' }).then(
          (r) => r.ok,
          () => false,
        ),
      ),
    )
    if (answers.includes(false)) missedAt = Date.now()
    await Bun.sleep(500)
  }
}

if ('DEV_LOGIN' in config.vars) stop('DEV_LOGIN is in wrangler.jsonc. It lets anyone sign in as anyone.')
const undated = changelog.filter(({ date }) => !date).map(({ id }) => id)
if (undated.length)
  stop(`src/i18n/changelog.ts has no date for ${undated.join(', ')}. Set the day it goes live.`)
const isTaken = await fetch(LOCAL).then(
  () => true,
  () => false,
)
if (isTaken) stop(`port ${PORT} is in use, so the tests could reach another server.`)
const secrets: { name: string }[] = await $`bunx wrangler secret list`.json()
if (secrets.some((x) => x.name === 'DEV_LOGIN'))
  stop('DEV_LOGIN is a secret of the live site. Delete it first.')

await $`bun run verify`
await $`bun run build`
await $`mkdir -p ${KEPT}`
await $`cp -r dist/assets/. ${KEPT}`
await $`find ${KEPT} -type f -mtime +14 -delete`
await $`cp -r ${KEPT}/. dist/assets`
if (!(await testServer())) stop('a server test failed.')
if (process.argv.includes('--dry')) stop('this was a dry run, and every check passed.')

await $`bunx wrangler d1 migrations apply denovo --remote`.env({ ...process.env, CI: '1' })
const newFiles = readdirSync('dist/assets').filter((file) => !existsSync(join(LAST_DEPLOY, 'assets', file)))
if (existsSync(LAST_DEPLOY) && newFiles.length) {
  console.log(`First the old page with ${newFiles.length} new files.`)
  const both = await mkdtemp(join(tmpdir(), 'denovo-'))
  await $`cp -r ${LAST_DEPLOY}/. ${both}`
  await $`cp -r dist/assets/. ${both}/assets`
  await $`bunx wrangler deploy --assets ${both}`
  await rm(both, { recursive: true, force: true })
  await untilEverywhere(newFiles)
}
await $`bunx wrangler deploy`
await $`rsync -a --delete dist/ ${LAST_DEPLOY}`
