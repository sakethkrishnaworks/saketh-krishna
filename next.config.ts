import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  async redirects() {
    return [
      {source:'/consultation', destination:'/coaching', permanent:true},
      {source:'/consultation/confirmation', destination:'/coaching/confirmation', permanent:true},
      {source:'/train-with-ak', destination:'/coaching?coach=akash', permanent:true},
    ];
  },
  serverExternalPackages: ['pdfjs-dist/legacy/build/pdf.mjs', '@napi-rs/canvas'],
  outputFileTracingIncludes: {
    '/api/application': ['./public/brand/logo-128.png'],
    '/api/verify-payment': ['./public/brand/logo-128.png'],
    '/api/training/verify': ['./public/brand/logo-128.png'],
    '/api/razorpay/webhook': ['./public/brand/logo-128.png'],
    '/api/member/billing': ['./public/brand/logo-128.png'],
    '/api/admin/receipts': ['./public/brand/logo-128.png'],
    '/api/admin/guide': ['./private/FitKaizen-Illustrated-Admin-Guide.pdf'],
    '/api/cookbook-preview': ['./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs', './node_modules/pdfjs-dist/standard_fonts/**', './node_modules/@napi-rs/canvas-*/**'],
  },
};

export default nextConfig;
