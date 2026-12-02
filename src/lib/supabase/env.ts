export function getSupabaseUrl(): string {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL");
  }
  const parsed = new URL(url);
  const deployment = process.env.NEXT_PUBLIC_AGENDE_DEPLOYMENT_ENV;
  const productionBackend = parsed.hostname.replace(/\.$/, "") === "wohimauqgywshbbejjcl.supabase.co";
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname);
  if (parsed.username || parsed.password || parsed.pathname !== "/" || parsed.search || parsed.hash ||
    (parsed.protocol !== "https:" && !(local && parsed.protocol === "http:" && deployment !== "production"))) {
    throw new Error("Invalid Supabase origin configuration");
  }
  if (productionBackend && deployment !== "production") {
    throw new Error("Production Supabase is forbidden outside the production deployment");
  }
  // Server-side runtime must also agree with the build's deployment class. On Netlify
  // the agreement is AGENDE_RUNTIME_ENV, set in the UI for the Production context only.
  if (productionBackend && typeof window === "undefined") {
    const vercelProduction = process.env.VERCEL === "1" && process.env.VERCEL_ENV === "production";
    const netlifyProduction = process.env.AGENDE_HOSTING === "netlify" && process.env.AGENDE_RUNTIME_ENV === "production";
    if (!vercelProduction && !netlifyProduction) {
      throw new Error("Production Supabase is forbidden in this runtime");
    }
  }
  return url;
}

export function getSupabasePublishableKey(): string {
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!key) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  }
  return key;
}

export function getSiteUrl(): string {
  const netlify = process.env.AGENDE_HOSTING === "netlify";
  const deployed = netlify || process.env.VERCEL === "1" || ["production", "preview"].includes(process.env.VERCEL_ENV ?? "");
  // Public values are baked at build time; server callbacks need runtime origins too.
  const configured = (typeof window === "undefined" ? process.env.SITE_URL : undefined)?.trim()
    || process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const platformHost = process.env.VERCEL_ENV === "preview"
    ? process.env.VERCEL_URL
    : process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL;
  const value = configured || (netlify ? process.env.AGENDE_NETLIFY_ORIGIN || null : platformHost ? `https://${platformHost}` : deployed ? null : "http://localhost:3000");
  if (!value) throw new Error("Missing site origin configuration");

  const url = new URL(value);
  const localHttp = !deployed && url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if ((url.protocol !== "https:" && !localHttp) || url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    throw new Error("Invalid site origin configuration");
  }
  return url.origin;
}
