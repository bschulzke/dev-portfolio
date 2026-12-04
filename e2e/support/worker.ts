// The Worker the browser tests and screenshots run against: the built site
// under wrangler dev, on its own port and state, in B-Bot's mock mode with
// test-only variables (e2e/worker.env) instead of .dev.vars.
export const workerServer = {
  command:
    'npx wrangler dev --port 8789 --ip 127.0.0.1 --persist-to .wrangler/e2e-state --env-file e2e/worker.env',
  url: 'http://127.0.0.1:8789',
  // Never test a stale Worker left running from an earlier run.
  reuseExistingServer: false,
}
