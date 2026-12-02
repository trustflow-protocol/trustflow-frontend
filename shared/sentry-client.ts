import * as Sentry from '@sentry/react'

let initialized = false

/**
 * Initializes the Sentry browser client for error tracking.
 *
 * No-ops on the server (SSR/build, where `window` is undefined) and when
 * `NEXT_PUBLIC_SENTRY_DSN` isn't set, so local development and CI never send
 * events unless a DSN is explicitly configured. Safe to call more than
 * once — only the first call takes effect.
 */
export function initSentryClient(): void {
  if (initialized || typeof window === 'undefined') return

  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN
  if (!dsn) return

  Sentry.init({
    dsn,
    environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT || 'development',
  })

  initialized = true
}

/** Whether the Sentry client has been initialized (i.e. a DSN was configured). */
export function isSentryClientEnabled(): boolean {
  return initialized
}

/**
 * Reports a client-side error to Sentry, optionally tagged with extra
 * context (e.g. a React component stack). No-ops when Sentry hasn't been
 * initialized, so call sites never need to guard on `isSentryClientEnabled`
 * themselves.
 */
export function captureClientException(error: unknown, extra?: Record<string, unknown>): void {
  if (!initialized) return
  Sentry.captureException(error, extra ? { extra } : undefined)
}
