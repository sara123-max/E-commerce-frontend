import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, apiClient, setAccessTokenProvider } from '@/lib/api-client'

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function mockFetch(response: Response | Error) {
  const fetchMock = vi.fn<typeof fetch>()
  if (response instanceof Error) {
    fetchMock.mockRejectedValue(response)
  } else {
    fetchMock.mockResolvedValue(response)
  }
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

/** Awaits a request that must fail and returns its ApiError (typed, unlike `catch((e) => e)`). */
async function captureApiError(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise
  } catch (error) {
    if (error instanceof ApiError) {
      return error
    }
    throw error
  }
  throw new Error('The request was expected to fail')
}

afterEach(() => {
  vi.unstubAllGlobals()
  setAccessTokenProvider(() => null)
})

describe('apiClient', () => {
  it('calls the configured API base URL and returns the JSON body', async () => {
    const fetchMock = mockFetch(jsonResponse({ id: 1, name: 'Fashion' }))

    const result = await apiClient.get<{ id: number; name: string }>(
      '/stores/1'
    )

    expect(result).toEqual({ id: 1, name: 'Fashion' })
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('http://api.test/api/v1/stores/1')
    expect(init?.method).toBe('GET')
    expect(init?.credentials).toBe('include')
  })

  it('sends the body as JSON', async () => {
    const fetchMock = mockFetch(jsonResponse({ ok: true }, 201))

    await apiClient.post('/auth/login', { email: 'a@b.tn' })

    const init = fetchMock.mock.calls[0][1]
    expect(init?.body).toBe(JSON.stringify({ email: 'a@b.tn' }))
    expect(new Headers(init?.headers).get('Content-Type')).toBe(
      'application/json'
    )
  })

  it('adds the access token when one is available', async () => {
    const fetchMock = mockFetch(jsonResponse({}))
    setAccessTokenProvider(() => 'token-123')

    await apiClient.get('/account/me')

    const headers = new Headers(fetchMock.mock.calls[0][1]?.headers)
    expect(headers.get('Authorization')).toBe('Bearer token-123')
  })

  it('does not send an Authorization header without a token', async () => {
    const fetchMock = mockFetch(jsonResponse({}))

    await apiClient.get('/plans')

    const headers = new Headers(fetchMock.mock.calls[0][1]?.headers)
    expect(headers.has('Authorization')).toBe(false)
  })

  it('turns a ProblemDetails response into an ApiError with field errors', async () => {
    mockFetch(
      jsonResponse(
        {
          title: 'One or more validation errors occurred.',
          status: 400,
          errors: { Email: ["L'e-mail est invalide."] },
        },
        400
      )
    )

    const error = await captureApiError(apiClient.post('/auth/register', {}))

    expect(error.status).toBe(400)
    expect(error.fieldErrors).toEqual({ Email: ["L'e-mail est invalide."] })
  })

  it('reports an unreachable server with status 0 and a French message', async () => {
    mockFetch(new TypeError('Failed to fetch'))

    const error = await captureApiError(apiClient.get('/plans'))

    expect(error.status).toBe(0)
    expect(error.message).toContain('Impossible de contacter le serveur')
  })

  it('returns undefined for 204 No Content', async () => {
    mockFetch(new Response(null, { status: 204 }))

    await expect(apiClient.delete('/sessions/1')).resolves.toBeUndefined()
  })
})
