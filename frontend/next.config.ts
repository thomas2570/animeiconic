import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'luciferdonghua.in',
      },
      {
        protocol: 'https',
        hostname: 'www.dailymotion.com',
      },
      {
        protocol: 'https',
        hostname: 'static1.dmcdn.net',
      },
      {
        protocol: 'https',
        hostname: 's1.dmcdn.net',
      },
      {
        protocol: 'https',
        hostname: 's2.dmcdn.net',
      },
      {
        protocol: 'https',
        hostname: 's3.dmcdn.net',
      },
      {
        protocol: 'https',
        hostname: 's4.dmcdn.net',
      },
      {
        protocol: 'http',
        hostname: 'localhost',
        port: '5000',
      },
      {
        protocol: 'http',
        hostname: '127.0.0.1',
        port: '5000',
      },
      {
        protocol: 'https',
        hostname: 'www.dailymotion.com',
      },
      {
        protocol: 'https',
        hostname: 'geo.dailymotion.com',
      },
      {
        protocol: 'https',
        hostname: 'donghuafun.com',
      },
      {
        protocol: 'https',
        hostname: 'img2.doubanio.com',
      },
      {
        protocol: 'https',
        hostname: 'img3.doubanio.com',
      },
      {
        protocol: 'https',
        hostname: 'img1.doubanio.com',
      },
      {
        protocol: 'https',
        hostname: 'img9.doubanio.com',
      },
      {
        protocol: 'https',
        hostname: 'puui.qpic.cn',
      },
      {
        protocol: 'https',
        hostname: 'vfiles.gtimg.cn',
      },
      {
        protocol: 'https',
        hostname: 'cdn.myanimelist.net',
      },
      {
        protocol: 'https',
        hostname: 'pics.dmm.co.jp',
      },
      {
        protocol: 'https',
        hostname: 'donghuastream.org',
      },
      {
        protocol: 'https',
        hostname: 'donghuaworld.com',
      },
      {
        protocol: 'https',
        hostname: 'img.animeschedule.net',
      },
      {
        protocol: 'https',
        hostname: 'img.nga.178.com',
      },
      {
        protocol: 'https',
        hostname: 'liangcang-material.alicdn.com',
      },
      {
        protocol: 'https',
        hostname: 'myanimelist.net',
      },
      {
        protocol: 'https',
        hostname: 'pic.baike.soso.com',
      },
      {
        protocol: 'https',
        hostname: 'pic0.iqiyipic.com',
      },
      {
        protocol: 'https',
        hostname: 'seatv24.xyz',
      },
      {
        protocol: 'https',
        hostname: '*.doubanio.com',
      },
      {
        protocol: 'https',
        hostname: '*.iqiyipic.com',
      },
      {
        protocol: 'https',
        hostname: '*.qpic.cn',
      },
      {
        protocol: 'https',
        hostname: '*.alicdn.com',
      },
      {
        protocol: 'https',
        hostname: '*.soso.com',
      },
      {
        protocol: 'https',
        hostname: '*.gtimg.cn',
      },
      {
        protocol: 'https',
        hostname: 'image.tmdb.org',
      },
      {
        protocol: 'https',
        hostname: '*.tmdb.org',
      },
      {
        protocol: 'https',
        hostname: 's4.anilist.co',
      },
      {
        protocol: 'https',
        hostname: '*.anilist.co',
      },
      {
        protocol: 'https',
        hostname: '*.wixmp.com',
      },
    ],
  },
  turbopack: {
    root: '.',
  },
  async rewrites() {
    const backend = process.env.BACKEND_URL || process.env.BACKEND_API_URL || process.env.NEXT_PUBLIC_API_URL;
    if (backend && !backend.startsWith('/')) {
      const base = backend.replace(/\/api\/?$/, '');
      return [
        {
          source: '/api/:path*',
          destination: `${base}/api/:path*`,
        },
      ];
    }
    return [];
  },
};

export default nextConfig;
