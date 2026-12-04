import assert from "node:assert/strict";
import test from "node:test";
import { resolveHosting } from "./hosting";

const netlify = {
  NETLIFY: "true",
  URL: "https://agendeapp.online",
  DEPLOY_PRIME_URL: "https://deploy-preview-1--agende.netlify.app",
  DEPLOY_URL: "https://abc--agende.netlify.app",
};

test("Vercel and local builds keep their previous deployment class", () => {
  assert.deepEqual(resolveHosting({ VERCEL: "1", VERCEL_ENV: "production" }),
    { platform: "vercel", deploymentEnv: "production", netlifyOrigin: "", netlifyHosts: "" });
  assert.equal(resolveHosting({ VERCEL: "1", VERCEL_ENV: "preview" }).deploymentEnv, "preview");
  assert.equal(resolveHosting({}).deploymentEnv, "development");
  // CONTEXT alone is a common variable name and must never mean production.
  assert.equal(resolveHosting({ CONTEXT: "production" }).deploymentEnv, "development");
});

test("Netlify production uses the site address and previews use their own", () => {
  const production = resolveHosting({ ...netlify, CONTEXT: "production" });
  assert.equal(production.deploymentEnv, "production");
  assert.equal(production.netlifyOrigin, "https://agendeapp.online");
  for (const CONTEXT of ["deploy-preview", "branch-deploy"]) {
    const preview = resolveHosting({ ...netlify, CONTEXT });
    assert.equal(preview.deploymentEnv, "preview");
    assert.equal(preview.netlifyOrigin, netlify.DEPLOY_PRIME_URL);
    assert.doesNotMatch(preview.netlifyHosts, /agendeapp[.]online/);
  }
  for (const CONTEXT of ["dev", "", undefined]) {
    assert.equal(resolveHosting({ ...netlify, CONTEXT }).deploymentEnv, "development");
  }
});
