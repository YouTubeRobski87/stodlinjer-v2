import redirects from "../data/legacyRedirects.json" with { type: "json" };

export const LEGACY_REDIRECTS: Readonly<Record<string, string>> = Object.freeze(redirects);

// Exact, reviewed aliases only. Never infer a destination from arbitrary words
// or send an unknown article to the homepage. Decode URL-encoded characters
// before comparing; invalid escapes stay unresolved.
export function legacyRedirect(pathname: string): string | null {
  let path: string;
  try { path = decodeURIComponent(pathname).replace(/\/+$/, "") || "/"; }
  catch { return null; }
  return Object.hasOwn(LEGACY_REDIRECTS, path) ? LEGACY_REDIRECTS[path] : null;
}
