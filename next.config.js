const createNextIntlPlugin = require('next-intl/plugin');

const withNextIntl = createNextIntlPlugin('./i18n/request.ts');

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  experimental: {
    serverActions: {
      // Photos straight from a phone camera are often 3-8 MB; the default
      // is 1 MB. Nginx allows a little more (see DEPLOY_VPS.md).
      bodySizeLimit: '10mb',
    },
  },
  async headers() {
    return [
      {
        // Baseline production headers on every route. No CSP here — the app
        // has inline scripts (JSON-LD, gsap/lenis) that would need a full
        // script-source audit before a CSP could be added without breaking them.
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          // Browsers ignore this over plain HTTP, so local development is unaffected
          { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
        ],
      },
      {
        // The admin panel: never indexed, never framed, and no admin address
        // (with its ids and filters) sent to other sites. Listed after the
        // baseline so its values win.
        source: '/admin/:path*',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'same-origin' },
        ],
      },
    ];
  },
};

module.exports = withNextIntl(nextConfig);
