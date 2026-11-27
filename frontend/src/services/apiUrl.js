export function resolveApiBaseUrl(configuredApiUrl, { isProduction, pageOrigin }) {
  const configured = configuredApiUrl?.trim().replace(/\/+$/, '');

  if (isProduction) {
    const appUrl = new URL(pageOrigin);
    if (appUrl.protocol !== 'https:') {
      throw new Error('The ATM application must be served over HTTPS in production.');
    }

    const apiUrl = new URL(configured || '/api', appUrl);
    if (apiUrl.protocol !== 'https:') {
      throw new Error('The ATM API must use HTTPS in production.');
    }
  }

  if (!configured) return '/api';
  return configured.endsWith('/api') ? configured : `${configured}/api`;
}
