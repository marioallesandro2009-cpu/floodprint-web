import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // HP di Wi-Fi yang sama boleh membuka server dev lewat IP laptop (demo /jemput).
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
