import type { AppProps } from 'next/app'
import { createContext, useCallback, useContext } from 'react'
import { useRouter } from 'next/router'
import { NextIntlClientProvider } from 'next-intl'
import '../styles/globals.css'
import { useToast } from '../hooks/useToast'
import { useWallet } from '../hooks/useWallet'
import { useQueueHandler } from '../hooks/useTransactionQueue'
import { ToastContainer } from '../components/atoms/toast'
import { ErrorBoundary } from '../components/atoms/error-boundary'
import { defaultLocale, getMessages } from '../i18n/messages'
import { initSentryClient } from '../shared/sentry-client'
import { registerServiceWorker } from '../shared/service-worker'
import type { CreateGigEscrowInput } from '../shared/escrow-contract'

// Runs once per client bundle load. `window` is undefined during SSR, so
// this is a no-op on the server — matching the pattern Sentry's own
// `sentry.client.config.ts` convention uses for the Pages Router.
initSentryClient()
registerServiceWorker()

// Create a context for global toast access
interface ToastContextValue {
  success: (message: string) => void
  error: (message: string) => void
  warning: (message: string) => void
  info: (message: string) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

export function useGlobalToast() {
  const context = useContext(ToastContext)
  if (!context) {
    throw new Error('useGlobalToast must be used within ToastProvider')
  }
  return context
}

/**
 * Registers the replay handler for `create_gig_escrow` queue entries at the
 * app level (rather than on the create-gig page) so a gig queued while
 * offline still gets created once the app reconnects, even if the user has
 * already navigated elsewhere — `createGigEscrow` rebuilds the transaction
 * from scratch against the account's current sequence number and re-signs
 * it via the currently-connected wallet each time it's called, so simply
 * calling it again on replay is already the correct "re-sign against the
 * current ledger sequence" behavior. Renders nothing; only runs hooks.
 *
 * Imports shared/escrow-contract.ts (and the @stellar/stellar-sdk it pulls
 * in) dynamically rather than at module scope — that module is otherwise
 * only loaded by the create-gig page, and a static import here would bundle
 * it into the shared _app chunk loaded on every single page.
 */
function GigEscrowQueueHandler() {
  const { signTransaction } = useWallet()
  const { success: toastSuccess, error: toastError } = useGlobalToast()

  const handler = useCallback(
    async (payload: CreateGigEscrowInput) => {
      try {
        const { createGigEscrow } = await import('../shared/escrow-contract')
        const { escrowId } = await createGigEscrow(payload, signTransaction)
        toastSuccess(`Gig created and escrow #${escrowId} funded successfully (synced after reconnecting).`)
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to create gig escrow'
        toastError(`Queued gig creation failed to sync: ${message}`)
        throw err
      }
    },
    [signTransaction, toastSuccess, toastError],
  )

  useQueueHandler('create_gig_escrow', handler)
  return null
}

function MyApp({ Component, pageProps }: AppProps) {
  const { toasts, dismiss, success, error, warning, info } = useToast()
  const { locale } = useRouter()
  const activeLocale = locale ?? defaultLocale

  return (
    <NextIntlClientProvider
      locale={activeLocale}
      messages={getMessages(activeLocale)}
      timeZone="UTC"
    >
      <ToastContext.Provider value={{ success, error, warning, info }}>
        <GigEscrowQueueHandler />
        <ErrorBoundary
          fallback={
            <main className="min-h-screen flex items-center justify-center px-6 text-center bg-gray-50 dark:bg-gray-950">
              <div>
                <div className="text-4xl mb-3">⚠️</div>
                <h1 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                  Something went wrong
                </h1>
                <p className="text-sm text-gray-600 dark:text-gray-400 max-w-md">
                  The app hit an unexpected error. Please refresh the page and try again.
                </p>
              </div>
            </main>
          }
        >
          <Component {...pageProps} />
        </ErrorBoundary>
        <ToastContainer toasts={toasts} onDismiss={dismiss} />
      </ToastContext.Provider>
    </NextIntlClientProvider>
  )
}

export default MyApp
