import { defineMiddleware } from "astro:middleware";

const CANONICAL_ORIGIN = "https://www.stodlinjer.se";

// One reviewed alias map shared by middleware and regression checks.
import { legacyRedirect } from "./lib/legacyRedirects";

const GONE_PATHS = new Set(["/imgs/web", "/.netlify/functions/chat"]);

// Interna adresser som Astro alltid lägger till men som sajten inte använder.
// Ruttmönstret jämförs i stället för sökvägen, så att kodade varianter följer med.
const UNUSED_ROUTES = new Set(["/_server-islands/[name]", "/_image"]);

function withoutTrailingSlashes(pathname: string): string {
  return pathname.replace(/\/+$/, "") || "/";
}

export const onRequest = defineMiddleware((context, next) => {
  const legacyPath = withoutTrailingSlashes(context.url.pathname);

  if (GONE_PATHS.has(legacyPath)) {
    return new Response(null, { status: 410 });
  }

  if (UNUSED_ROUTES.has(context.routePattern)) {
    return new Response(null, { status: 404 });
  }

  const target = legacyRedirect(context.url.pathname);

  if (target) {
    return Response.redirect(`${CANONICAL_ORIGIN}${target}`, 301);
  }

  return next();
});
