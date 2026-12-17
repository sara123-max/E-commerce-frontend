/**
 * Error body returned by the API (RFC 9457 ProblemDetails, produced by ASP.NET Core).
 * Validation errors list messages per field in `errors`.
 */
export interface ProblemDetails {
  type?: string
  title?: string
  status?: number
  detail?: string
  instance?: string
  errors?: Record<string, string[]>
}
