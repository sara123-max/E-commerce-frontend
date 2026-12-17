import { env } from '@/lib/env'
import type { ProblemDetails } from '@/types/api'

/** Error raised for every failed API call. `status` is 0 when the server could not be reached. */
export class ApiError extends Error {
  readonly status: number
  readonly problem?: ProblemDetails

  constructor(status: number, message: string, problem?: ProblemDetails) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.problem = problem
  }

  /** Validation messages per field (empty when the error is not a validation error). */
  get fieldErrors(): Record<string, string[]> {
    return this.problem?.errors ?? {}
  }
}

type AccessTokenProvider = () => string | null

let getAccessToken: AccessTokenProvider = () => null

/**
 * Lets the authentication layer (Phase 2) supply the current access token.
 * The token is kept in memory only; the refresh token will live in an HttpOnly cookie.
 */
export function setAccessTokenProvider(provider: AccessTokenProvider) {
  getAccessToken = provider
}

interface RequestOptions {
  body?: unknown
  signal?: AbortSignal
  headers?: HeadersInit
}

const NETWORK_ERROR_MESSAGE =
  'Impossible de contacter le serveur. Vérifiez votre connexion et réessayez.'
const GENERIC_ERROR_MESSAGE =
  'Une erreur inattendue est survenue. Veuillez réessayer.'

function buildUrl(path: string) {
  return `${env.apiBaseUrl}${path.startsWith('/') ? path : `/${path}`}`
}

async function toApiError(response: Response): Promise<ApiError> {
  let problem: ProblemDetails | undefined

  if (response.headers.get('content-type')?.includes('json')) {
    try {
      problem = (await response.json()) as ProblemDetails
    } catch {
      problem = undefined
    }
  }

  const message = problem?.detail ?? problem?.title ?? GENERIC_ERROR_MESSAGE
  return new ApiError(response.status, message, problem)
}

async function request<T>(
  method: string,
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const headers = new Headers(options.headers)
  headers.set('Accept', 'application/json')

  let body: BodyInit | undefined
  if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json')
    body = JSON.stringify(options.body)
  }

  const token = getAccessToken()
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  let response: Response
  try {
    response = await fetch(buildUrl(path), {
      method,
      headers,
      body,
      signal: options.signal,
      // Sends/receives cookies (the HttpOnly refresh-token cookie in Phase 2).
      credentials: 'include',
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error
    }
    throw new ApiError(0, NETWORK_ERROR_MESSAGE)
  }

  if (!response.ok) {
    throw await toApiError(response)
  }

  if (
    response.status === 204 ||
    !response.headers.get('content-type')?.includes('json')
  ) {
    return undefined as T
  }

  return (await response.json()) as T
}

/** Typed HTTP client for the TuniShop API. Paths are relative to VITE_API_BASE_URL. */
export const apiClient = {
  get: <T>(path: string, options?: Omit<RequestOptions, 'body'>) =>
    request<T>('GET', path, options),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>('POST', path, { ...options, body }),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>('PUT', path, { ...options, body }),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>('PATCH', path, { ...options, body }),
  delete: <T>(path: string, options?: Omit<RequestOptions, 'body'>) =>
    request<T>('DELETE', path, options),
}
