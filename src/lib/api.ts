export async function api<T = { ok: true }>(
  path: string,
  body?: unknown,
  method = body === undefined ? 'GET' : 'POST',
): Promise<T> {
  const sent =
    body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }
  const res = await fetch(`/api${path}`, { method, ...sent })
  if (!res.ok) {
    const answer = (await res.json().catch(() => null)) as { error?: string } | null
    throw new Error(answer?.error ?? String(res.status))
  }
  return res.json()
}
