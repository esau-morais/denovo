import { unlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { $ } from 'bun'

const CONFIG = 'wrangler.jsonc'
const NO_ID = '00000000-0000-0000-0000-000000000000'
const read = () => Bun.file(CONFIG).text()
const set = async (key: string, value: string) => {
  await Bun.write(
    CONFIG,
    (await read()).replace(new RegExp(`("${key}": )"[^"]*"`), (_, k) => `${k}${JSON.stringify(value)}`),
  )
}
const get = async (key: string) => (await read()).match(new RegExp(`"${key}": "([^"]*)"`))![1]
const local = Object.fromEntries(
  (
    await Bun.file('.dev.vars')
      .text()
      .catch(() => '')
  )
    .split('\n')
    .filter((l) => l.includes('='))
    .map((l) => [
      l.slice(0, l.indexOf('=')),
      l
        .slice(l.indexOf('=') + 1)
        .trim()
        .replace(/^["']|["']$/g, ''),
    ]),
)
const say = (s: string) => console.log(`\n${s}`)
const json = (s: string) => JSON.parse(s.slice(s.indexOf('[')))

if ((await $`bunx wrangler whoami`.nothrow().text()).includes('not authenticated'))
  await $`bunx wrangler login`

if ((await get('database_id')) === NO_ID) {
  const find = async () =>
    json(await $`bunx wrangler d1 list --json`.text()).find((d: { name: string }) => d.name === 'denovo')
      ?.uuid
  if (!(await find())) await $`bunx wrangler d1 create denovo`.quiet()
  const id = await find()
  if (!id) throw new Error('The denovo database was not created. Run: bunx wrangler d1 create denovo')
  await set('database_id', id)
}
await $`bun run build && bunx wrangler d1 migrations apply denovo --remote`.env({ ...process.env, CI: '1' })

async function deploy(secrets: Record<string, string>) {
  const file = `${tmpdir()}/denovo-${crypto.randomUUID()}.json`
  await writeFile(file, JSON.stringify(secrets), { mode: 0o600 })
  try {
    const out =
      await $`bunx wrangler deploy ${Object.keys(secrets).length ? ['--secrets-file', file] : []}`.text()
    return out.match(/https:\/\/[^\s]+\.workers\.dev/)?.[0]
  } finally {
    await unlink(file)
  }
}
const listed = await $`bunx wrangler secret list --format json`.nothrow().quiet().text()
const has = (name: string) => listed.includes(`"${name}"`)
const vapidKey = async () =>
  JSON.stringify(
    await crypto.subtle.exportKey(
      'jwk',
      (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']))
        .privateKey,
    ),
  )
const url = await deploy({
  ...(has('SESSION_SECRET')
    ? {}
    : { SESSION_SECRET: Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('hex') }),
  ...(has('VAPID_KEY') ? {} : { VAPID_KEY: await vapidKey() }),
})
if (!url)
  throw new Error('Deployed, but wrangler printed no workers.dev address. Check the Cloudflare dashboard.')
say(`Live at ${url}`)
if (!(await read()).includes('custom_domain')) await set('SITE', url)

if (!(await get('DISCORD_CLIENT_ID')) || !has('DISCORD_CLIENT_SECRET')) {
  say(
    `Login needs a Discord app. Create one at https://discord.com/developers/applications, open OAuth2 and add this redirect:\n${url}/auth/callback`,
  )
  const id = local.DISCORD_CLIENT_ID || prompt('\nClient ID:')?.trim()
  const secret = local.DISCORD_CLIENT_SECRET || prompt('Client secret:')?.trim()
  if (!id || !secret) {
    say('Stopped. Run this again when you have both.')
    process.exit(1)
  }
  await set('DISCORD_CLIENT_ID', id)
  await deploy({ DISCORD_CLIENT_SECRET: secret })
}
const res = await fetch(`${url}/auth/login`, { redirect: 'manual' })
say(
  res.headers.get('location')?.startsWith('https://discord.com/')
    ? `Done. Open ${url} and sign in.`
    : `Deployed, but ${url}/auth/login did not lead to Discord. Check the client ID in ${CONFIG}.`,
)
