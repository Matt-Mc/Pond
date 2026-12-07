const CANONICAL_PRODUCTION_ORIGIN = 'https://pondsocial.ca';

function parseRootHttpsUrl(value, label) {
  let url;
  try { url = new URL(value); }
  catch { throw new Error(`${label} must be a valid HTTPS origin URL.`); }
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash || url.port) {
    throw new Error(`${label} must be a clean HTTPS origin without credentials, path, query, or fragment.`);
  }
  return url;
}

export function validateProductionSmokeEvidence({ status, environment, ref, sha, trustedBaseUrl, deploymentUrl }) {
  if (status !== 'success' || environment !== 'Production' || !['main', 'refs/heads/main'].includes(ref) || !/^[a-f0-9]{40}$/i.test(sha || '')) {
    throw new Error('Production smoke requires a successful Production deployment of a full main-branch commit SHA.');
  }

  const trusted = parseRootHttpsUrl(trustedBaseUrl, 'Configured production URL');
  if (trusted.origin !== CANONICAL_PRODUCTION_ORIGIN) {
    throw new Error('Configured production URL must be the canonical pondsocial.ca origin.');
  }
  const deployed = parseRootHttpsUrl(deploymentUrl, 'Deployment status URL');
  if (deployed.hostname !== 'pondsocial.ca' && !deployed.hostname.endsWith('.vercel.app')) {
    throw new Error('Deployment status URL must use the canonical production or Vercel deployment host.');
  }

  return { trustedOrigin: trusted.origin, deploymentUrl: deployed.origin, commitSha: sha };
}

export function isTrustedReadOnlyRequest(requestUrl, method, trustedOrigin) {
  if (!['GET', 'HEAD'].includes(method)) return false;
  try {
    const url = new URL(requestUrl);
    return !url.username && !url.password && url.origin === trustedOrigin;
  }
  catch { return false; }
}
