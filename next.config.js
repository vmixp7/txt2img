/** @type {import('next').NextConfig} */
const nextConfig = {
  publicRuntimeConfig: {
    prodApiHost: process.env.API_HOST,
    devApiHost: process.env.DEV_API_HOST || process.env.API_HOST,
    googleApiKey: "AIzaSyC4KNhzUBgTdjICbZY4U7Ni3gkL7Jm4oVs",
    firebase: {
      apiKey: "AIzaSyC4KNhzUBgTdjICbZY4U7Ni3gkL7Jm4oVs",
      authDomain: "txt2img-c11dc.firebaseapp.com",
      projectId: "txt2img-c11dc",
      storageBucket: "txt2img-c11dc.appspot.com",
      messagingSenderId: "871308186906",
      appId: "1:871308186906:web:bbc726123522060766c8a3",
      measurementId: "G-4939Y3NK3S",
    },
  },
  output: "standalone",
  reactStrictMode: true,
  swcMinify: true,
  images: {
    domains: [
      "replicate.com",
      "replicate.delivery",
      "user-images.githubusercontent.com",
      "219.69.20.135",
    ],
  },
  experimental: {
    images: {
      allowFutureImage: true,
    },
  },
  async redirects() {
    return [
      {
        source: "/github",
        destination: "https://github.com/replicate/paint-by-text",
        permanent: false,
      },
      {
        source: "/deploy",
        destination: "https://vercel.com/templates/next.js/paint-by-text",
        permanent: false,
      },
    ];
  },
};

module.exports = nextConfig;
