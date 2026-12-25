// Security headers for every response: static files, /api and error pages.
//
// The statistics frame is served from Render's own hostname and embedded by
// www.stodlinjer.se, so it needs other framing rules than the rest. It carries
// its own, stricter CSP in a <meta> tag.

const SITE = "https://www.stodlinjer.se";
const STATISTICS_ORIGIN = "https://stodlinjer-v2-e9ei.onrender.com";
const STATISTICS_FRAME = "/analytics-frame.html";

const PAGE_CSP = [
  "default-src 'self'",
  // Astro inlines small scripts and styles, so 'unsafe-inline' is needed. The
  // policy still stops scripts and data going to any other host.
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  `frame-src ${STATISTICS_ORIGIN}`,
  "frame-ancestors 'self'",
  "form-action 'self'",
  "base-uri 'self'",
  "object-src 'none'",
].join("; ");

function pathOf(url) {
  const path = (url ?? "/").split(/[?#]/)[0];
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}

export function securityHeaders(url, protocol) {
  const headers = {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  };
  // 30 days to begin with: a browser that has seen it cannot be told to forget.
  if (protocol === "https") headers["Strict-Transport-Security"] = "max-age=2592000";
  if (pathOf(url) === STATISTICS_FRAME) {
    headers["Content-Security-Policy"] = `frame-ancestors ${SITE}`;
  } else {
    headers["Content-Security-Policy"] = PAGE_CSP;
    headers["X-Frame-Options"] = "SAMEORIGIN";
  }
  return headers;
}
