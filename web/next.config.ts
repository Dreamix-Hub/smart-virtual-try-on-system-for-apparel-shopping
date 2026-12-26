import type { NextConfig } from "next";
import { backendUrl } from "./src/lib/env";

const nextConfig: NextConfig = {
  images: {
    // Try-on inputs and results are hosted on Cloudinary.
    remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com" }],
  },
  async rewrites() {
    // Same-origin proxy to FastAPI: the browser calls /api/..., so the backend's
    // httpOnly session cookie belongs to this site and no CORS is involved.
    return [{ source: "/api/:path*", destination: `${backendUrl}/api/:path*` }];
  },
};

export default nextConfig;
