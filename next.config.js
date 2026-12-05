/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  typescript: { ignoreBuildErrors: true },
  eslint: { ignoreDuringBuilds: true },
  async headers() {
    return [{ source: '/(.*)', headers: [
      { key: 'X-Frame-Options', value: 'SAMEORIGIN' }, { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }, { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
      { key: 'Permissions-Policy', value: 'camera=(self), microphone=(self), geolocation=(self)' }, { key: 'X-DNS-Prefetch-Control', value: 'off' },
    ] }]
  },
  webpack: (config, { isServer }) => {
    if (isServer) config.externals = [...(config.externals||[]), 'pdfkit','docx','mammoth','pdf-parse']
    return config
  },
}
module.exports = nextConfig
