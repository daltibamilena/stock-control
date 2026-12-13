/** R$ as an exact decimal string, e.g. "89.90". */
export type Money = string

export function errorMessage(err: unknown): string {
  return err instanceof ApiError ? err.message : 'Something went wrong. Try again.'
}

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** The Reseller an Admin is acting for; sent on every request so Inventory calls reach their stock. */
let actingFor: string | null = null
export function setActingFor(resellerId: string | null) {
  actingFor = resellerId
}

export async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (actingFor) headers['X-Act-For'] = actingFor
  const res = await fetch(`/api${path}`, {
    method,
    credentials: 'same-origin',
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { message?: unknown } | null
    const raw = data?.message
    const message = Array.isArray(raw) ? raw.join('. ') : typeof raw === 'string' ? raw : res.statusText
    throw new ApiError(res.status, message)
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T)
}
