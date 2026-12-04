/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // React Flow ships ESM; keep webpack from choking on it in Next 12.
  webpack: (config) => {
    config.resolve.fallback = { ...config.resolve.fallback, fs: false };
    return config;
  },
};

module.exports = nextConfig;
