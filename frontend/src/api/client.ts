export class ApiError extends Error {
  status: number
  /** Messages keyed by form field, from the API's validation response. */
  fields: Record<string, string>

  constructor(status: number, message: string, fields: Record<string, string> = {}) {
    super(message)
    this.status = status
    this.fields = fields
  }
}

export function toApiError(status: number, body: unknown): ApiError {
  const fields: Record<string, string> = {}
  let message = `The server returned an error (${status}).`
  if (body && typeof body === 'object') {
    for (const [key, value] of Object.entries(body)) {
      const text = Array.isArray(value) ? value.join(' ') : String(value)
      if (key === 'detail' || key === 'non_field_errors') message = text
      else fields[key] = text
    }
    const first = Object.values(fields)[0]
    if (first && message.startsWith('The server')) message = first
  }
  return new ApiError(status, message, fields)
}

export interface Api {
  get<T>(path: string): Promise<T>
  send<T>(method: 'POST' | 'PATCH' | 'DELETE', path: string, body?: unknown): Promise<T>
  download(path: string): Promise<Blob>
}

export function createApi(baseUrl: string, getToken: () => Promise<string>): Api {
  async function request(method: string, path: string, body?: unknown): Promise<Response> {
    const headers: Record<string, string> = { Authorization: `Bearer ${await getToken()}` }
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    let response: Response
    try {
      response = await fetch(`${baseUrl}/api${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      })
    } catch {
      throw new ApiError(0, 'Cannot reach the server. Check that the backend is running.')
    }
    if (!response.ok) throw toApiError(response.status, await response.json().catch(() => null))
    return response
  }

  async function json<T>(response: Response): Promise<T> {
    return (response.status === 204 ? undefined : await response.json()) as T
  }

  return {
    get: async <T>(path: string) => json<T>(await request('GET', path)),
    send: async <T>(method: 'POST' | 'PATCH' | 'DELETE', path: string, body?: unknown) =>
      json<T>(await request(method, path, body)),
    download: async (path) => (await request('GET', path)).blob(),
  }
}
