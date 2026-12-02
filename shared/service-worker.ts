/**
 * Registers public/sw.js so the app becomes installable and the dashboard
 * shell is available offline. See docs/OFFLINE_PWA.md.
 *
 * Skipped outside production: a service worker caching dev-mode bundles
 * would fight Next's Fast Refresh and make rebuilds appear stuck on stale
 * code, and Jest/Cypress never hit this path since it's guarded on
 * `window` + `navigator.serviceWorker`.
 */
export function registerServiceWorker(): void {
  if (typeof window === 'undefined') return
  if (process.env.NODE_ENV !== 'production') return
  if (!('serviceWorker' in navigator)) return

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.error('Service worker registration failed:', err)
    })
  })
}
