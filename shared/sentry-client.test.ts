jest.mock('@sentry/react', () => ({
  init: jest.fn(),
  captureException: jest.fn(),
}))

describe('sentry-client', () => {
  const originalEnv = process.env

  // `jest.resetModules()` gives every module (mocked or not) a fresh
  // instance, so `@sentry/react` and `./sentry-client` must be re-required
  // together after each reset — otherwise assertions check a stale mock
  // object that the freshly-required sentry-client never touches.
  function loadModules() {
    const Sentry = require('@sentry/react')
    const sentryClient = require('./sentry-client')
    return { Sentry, ...sentryClient }
  }

  beforeEach(() => {
    jest.resetModules()
    process.env = { ...originalEnv }
    delete process.env.NEXT_PUBLIC_SENTRY_DSN
    delete process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT
  })

  afterAll(() => {
    process.env = originalEnv
  })

  it('does not initialize Sentry when NEXT_PUBLIC_SENTRY_DSN is unset', () => {
    const { Sentry, initSentryClient, isSentryClientEnabled } = loadModules()
    initSentryClient()
    expect(Sentry.init).not.toHaveBeenCalled()
    expect(isSentryClientEnabled()).toBe(false)
  })

  it('initializes Sentry with the configured DSN and environment', () => {
    process.env.NEXT_PUBLIC_SENTRY_DSN = 'https://example-public-key@o0.ingest.sentry.io/0'
    process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT = 'production'

    const { Sentry, initSentryClient, isSentryClientEnabled } = loadModules()
    initSentryClient()

    expect(Sentry.init).toHaveBeenCalledWith({
      dsn: 'https://example-public-key@o0.ingest.sentry.io/0',
      environment: 'production',
    })
    expect(isSentryClientEnabled()).toBe(true)
  })

  it('defaults the environment to "development" when unset', () => {
    process.env.NEXT_PUBLIC_SENTRY_DSN = 'https://example-public-key@o0.ingest.sentry.io/0'

    const { Sentry, initSentryClient } = loadModules()
    initSentryClient()

    expect(Sentry.init).toHaveBeenCalledWith(
      expect.objectContaining({ environment: 'development' }),
    )
  })

  it('only initializes once even if called multiple times', () => {
    process.env.NEXT_PUBLIC_SENTRY_DSN = 'https://example-public-key@o0.ingest.sentry.io/0'

    const { Sentry, initSentryClient } = loadModules()
    initSentryClient()
    initSentryClient()
    initSentryClient()

    expect(Sentry.init).toHaveBeenCalledTimes(1)
  })

  it('does not report exceptions before initialization', () => {
    const { Sentry, captureClientException } = loadModules()
    captureClientException(new Error('boom'))
    expect(Sentry.captureException).not.toHaveBeenCalled()
  })

  it('reports exceptions with extra context once initialized', () => {
    process.env.NEXT_PUBLIC_SENTRY_DSN = 'https://example-public-key@o0.ingest.sentry.io/0'

    const { Sentry, initSentryClient, captureClientException } = loadModules()
    initSentryClient()

    const error = new Error('boom')
    captureClientException(error, { componentStack: 'at Foo' })

    expect(Sentry.captureException).toHaveBeenCalledWith(error, {
      extra: { componentStack: 'at Foo' },
    })
  })

  it('omits the capture context entirely when no extra data is given', () => {
    process.env.NEXT_PUBLIC_SENTRY_DSN = 'https://example-public-key@o0.ingest.sentry.io/0'

    const { Sentry, initSentryClient, captureClientException } = loadModules()
    initSentryClient()

    const error = new Error('boom')
    captureClientException(error)

    expect(Sentry.captureException).toHaveBeenCalledWith(error, undefined)
  })
})
