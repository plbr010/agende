import type { NextConfig } from "next";
import { resolveHosting } from "./src/lib/deployment/hosting";

const hosting = resolveHosting(process.env);

const nextConfig: NextConfig = {
  experimental: {
    // 4 MiB image + multipart overhead, below Vercel's 4.5 MB function cap
    // and Netlify's 6 MB cap (which counts the base64 form, about 5.6 MiB).
    serverActions: { bodySizeLimit: "4300kb" },
  },
  // Public deployment class is baked into both server and browser bundles.
  // A local build defaults to development; NODE_ENV=production is not approval
  // to connect to the production database.
  env: {
    NEXT_PUBLIC_AGENDE_DEPLOYMENT_ENV: hosting.deploymentEnv,
    // Netlify does not expose CONTEXT or DEPLOY_* to functions at runtime, so the
    // platform and its own addresses are baked too. Empty outside Netlify.
    AGENDE_HOSTING: hosting.platform,
    AGENDE_NETLIFY_ORIGIN: hosting.netlifyOrigin,
    AGENDE_NETLIFY_HOSTS: hosting.netlifyHosts,
  },
  turbopack: {
    root: process.cwd(),
  },
};

export default nextConfig;
