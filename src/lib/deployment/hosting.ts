// Read at build time by next.config.ts. Kept free of imports so it can run there.
type Env = Record<string, string | undefined>;

export type Hosting = {
  platform: "netlify" | "vercel" | "";
  deploymentEnv: string;
  /** Address of this Netlify deploy: the site URL in production, the deploy URL in previews. */
  netlifyOrigin: string;
  /** Other hosts that serve this same Netlify deploy, comma separated. */
  netlifyHosts: string;
};

function host(value: string | undefined): string | null {
  try {
    return value ? new URL(value).host : null;
  } catch {
    return null;
  }
}

export function resolveHosting(env: Env): Hosting {
  if (env.NETLIFY !== "true") {
    return {
      platform: env.VERCEL === "1" ? "vercel" : "",
      deploymentEnv: env.VERCEL_ENV ?? "development",
      netlifyOrigin: "",
      netlifyHosts: "",
    };
  }
  const production = env.CONTEXT === "production";
  const preview = env.CONTEXT === "deploy-preview" || env.CONTEXT === "branch-deploy";
  const hosts = [production ? env.URL : undefined, env.DEPLOY_PRIME_URL, env.DEPLOY_URL].map(host);
  return {
    platform: "netlify",
    deploymentEnv: production ? "production" : preview ? "preview" : "development",
    netlifyOrigin: (production ? env.URL : env.DEPLOY_PRIME_URL) ?? "",
    netlifyHosts: [...new Set(hosts.filter((value) => value !== null))].join(","),
  };
}
