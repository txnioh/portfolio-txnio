/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  compiler: {
    styledComponents: true,
  },
  turbopack: {},
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'is1-ssl.mzstatic.com',
      },
    ],
  },
  async headers() {
    return [
      {
        source: '/music/:path*',
        headers: [
          {
            key: 'Cache-Control',
            // Music URLs are not content-hashed: use a bounded lifetime rather
            // than immutable caching, so replacing a track can take effect.
            value: 'public, max-age=3600, must-revalidate',
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
