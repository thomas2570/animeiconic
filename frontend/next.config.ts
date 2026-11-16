import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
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
    ],
  },
  turbopack: {
    root: '.',
  },
};

export default nextConfig;
