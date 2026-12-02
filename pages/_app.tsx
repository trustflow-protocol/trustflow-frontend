import type { AppProps } from 'next/app'
import { createContext, useContext } from 'react'
import { useRouter } from 'next/router'
import { NextIntlClientProvider } from 'next-intl'
import '../styles/globals.css'
import { useToast } from '../hooks/useToast'
import { ToastContainer } from '../components/atoms/toast'
import { ErrorBoundary } from '../components/atoms/error-boundary'
import { defaultLocale, getMessages } from '../i18n/messages'
import { initSentryClient } from '../shared/sentry-client'

// Runs once per client bundle load. `window` is undefined during SSR, so
// this is a no-op on the server — matching the pattern Sentry's own
// `sentry.client.config.ts` convention uses for the Pages Router.
initSentryClient()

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
