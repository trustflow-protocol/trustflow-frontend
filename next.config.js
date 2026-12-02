let setupDevPlatform = () => {}
if (process.env.NODE_ENV === 'development') {
  try {
    const mod = require('@cloudflare/next-on-pages/next-dev')
    setupDevPlatform = mod.setupDevPlatform
  } catch {
    // Cloudflare dev platform not available — dev server works without it.
  }
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Cloudflare Pages runs on the edge runtime which doesn't support the
  // Node.js-based i18n middleware Next.js uses internally. We keep the
  // locale list here for `useRouter().locale` support in the Pages Router
  // and handle locale detection via a Cloudflare Pages _middleware instead.
  i18n: {
    locales: ['en', 'es'],
    defaultLocale: 'en',
  },
  images: {
    // Serve WebP (and AVIF where supported) instead of the original format.
    formats: ['image/avif', 'image/webp'],
    // Breakpoints used when generating responsive srcsets.
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'ipfs.io',
      },
    ],
  },
  async headers() {
    return [
      {
        // The service worker file itself must always be revalidated — a
        // long-lived cache here would stop clients from ever picking up a
        // new one, since the browser only checks for updates when it
        // re-fetches this exact file.
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache' },
          { key: 'Service-Worker-Allowed', value: '/' },
        ],
      },
    ]
  },
};

setupDevPlatform();

module.exports = nextConfig;
