function readEnvBase(): string | undefined {
  const env: unknown = import.meta.env;
  if (typeof env !== 'object' || env === null) {
    return undefined;
  }
  const value = (env as Record<string, unknown>).BASE_URL;
  return typeof value === 'string' ? value : undefined;
}

function isSchemeAbsolute(path: string): boolean {
  return /^[a-z][a-z0-9+.-]*:/i.test(path);
}

function normalizeBase(base: string): string {
  const trimmed = base.trim();
  if (trimmed === '') {
    return '/';
  }
  const withLeading = trimmed.startsWith('/') || isSchemeAbsolute(trimmed) ? trimmed : `/${trimmed}`;
  return `${withLeading.replace(/\/+$/, '')}/`;
}

function normalizePath(path: string): string {
  let out = path.trim();
  while (out.startsWith('./')) {
    out = out.slice(2);
  }
  out = out.replace(/\/{2,}/g, '/');
  while (out.startsWith('/')) {
    out = out.slice(1);
  }
  return out;
}

/**
 * Resolves a runtime asset URL against the app base.
 * Works for `BASE_URL === '/'` and for subpath deployments such as
 * `/aurora-noel/`, always joining with exactly one slash.
 * @param path asset path relative to the public root, e.g. `audio/x.mp3`
 * @param base optional base override, mainly for tests
 */
export function assetUrl(path: string, base?: string): string {
  const resolvedBase = base ?? readEnvBase() ?? '/';
  const trimmed = path.trim();
  if (isSchemeAbsolute(trimmed)) {
    return trimmed;
  }
  return `${normalizeBase(resolvedBase)}${normalizePath(trimmed)}`;
}
