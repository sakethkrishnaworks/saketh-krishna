import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  serverExternalPackages: ['pdfjs-dist/legacy/build/pdf.mjs', '@napi-rs/canvas'],
  outputFileTracingIncludes: {
    '/api/cookbook-preview': ['./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs', './node_modules/pdfjs-dist/standard_fonts/**', './node_modules/@napi-rs/canvas-*/**'],
  },
};

export default nextConfig;
