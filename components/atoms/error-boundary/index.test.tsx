import { render, screen } from '@testing-library/react'
import { ErrorBoundary } from './index'
import { captureClientException } from '../../../shared/sentry-client'

jest.mock('../../../shared/sentry-client', () => ({
  captureClientException: jest.fn(),
}))

function Thrower(): never {
  throw new Error('boom')
}

describe('ErrorBoundary', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    // React logs the caught error to the console; keep test output clean.
    jest.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('renders children when there is no error', () => {
    render(
      <ErrorBoundary>
        <p>All good</p>
      </ErrorBoundary>,
    )
    expect(screen.getByText('All good')).toBeInTheDocument()
    expect(captureClientException).not.toHaveBeenCalled()
  })

  it('renders the default fallback and reports the error when a child throws', () => {
    render(
      <ErrorBoundary>
        <Thrower />
      </ErrorBoundary>,
    )

    expect(screen.getByText('Something went wrong rendering this section.')).toBeInTheDocument()
    expect(captureClientException).toHaveBeenCalledTimes(1)

    const [error, extra] = (captureClientException as jest.Mock).mock.calls[0]
    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toBe('boom')
    expect(extra).toHaveProperty('componentStack')
  })

  it('renders a custom fallback when provided', () => {
    render(
      <ErrorBoundary fallback={<p>Custom fallback</p>}>
        <Thrower />
      </ErrorBoundary>,
    )
    expect(screen.getByText('Custom fallback')).toBeInTheDocument()
  })
})
