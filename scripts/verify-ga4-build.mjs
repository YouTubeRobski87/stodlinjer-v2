import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const EXPECTED_MEASUREMENT_ID = "G-333BFW1N0N";
const CLIENT_DIRECTORY = path.resolve("dist", "client");
const TAG_LOADER_PREFIX = "https://www.googletagmanager.com/gtag/js?id=";

async function findHtmlFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map((entry) => {
      const entryPath = path.join(directory, entry.name);
      if (entry.isDirectory()) return findHtmlFiles(entryPath);
      return entry.isFile() && entry.name.endsWith(".html") ? [entryPath] : [];
    }),
  );

  return nested.flat();
}

function count(text, search) {
  return text.split(search).length - 1;
}

const htmlFiles = await findHtmlFiles(CLIENT_DIRECTORY);
if (htmlFiles.length < 2 || !htmlFiles.includes(path.join(CLIENT_DIRECTORY, "analytics-frame.html"))) {
  throw new Error("No generated HTML found under dist/client. Run the Astro build first.");
}

const failures = [];

for (const filePath of htmlFiles) {
  const html = await readFile(filePath, "utf8");
  const relativePath = path.relative(process.cwd(), filePath);
  const unexpectedIds = [...html.matchAll(/\bG-[A-Z0-9]+\b/g)]
    .map(([id]) => id)
    .filter((id) => id !== EXPECTED_MEASUREMENT_ID);

  // The neutral frame has no static tag, even on a direct visit.
  if (/<(?:script|link|iframe|img)\b[^>]*(?:src|href)\s*=\s*["']?[^>\s]*?(?:googletagmanager|google-analytics|doubleclick|analytics-frame\.html)/i.test(html)) {
    failures.push(relativePath + ": unconditional analytics resource");
  }

  if (filePath === path.join(CLIENT_DIRECTORY, "analytics-frame.html")) {
    const guard = html.indexOf('localStorage.getItem("cookie-consent") !== "granted"');
    const deny = html.indexOf('gtag("consent", "default"');
    const grant = html.indexOf('gtag("consent", "update"');
    const config = html.indexOf('gtag("config"');
    const view = html.indexOf('gtag("event", "page_view")');
    const loader = html.indexOf(TAG_LOADER_PREFIX);
    if (!(guard >= 0 && guard < deny && deny < grant && grant < config && config < view && view < loader)
      || !html.includes('event.source !== parent') || !html.includes('event.origin !==')
      || !html.includes('analytics_storage: "denied"') || !html.includes('analytics_storage: "granted"')
      || !html.includes('send_page_view: false') || !html.includes('page_referrer: ""')
      || !html.includes('page_location: "https://www.stodlinjer.se/"')
      || !html.includes('page_title: "Stödlinjer"')
      || !html.includes("connect-src https://*.google-analytics.com/g/collect;")
      || count(html, EXPECTED_MEASUREMENT_ID) !== 1 || count(html, TAG_LOADER_PREFIX) !== 1
      || count(html, 'gtag("config"') !== 1 || count(html, 'gtag("event"') !== 1) {
      failures.push(relativePath + ": invalid consent gate, tag or page view");
    }
  } else if (/(?:googletagmanager\.com|google-analytics\.com|\bgtag\s*\()/i.test(html)
    || count(html, "/analytics-frame.html") !== 1 || count(html, 'id="analytics-settings"') !== 1
    || count(html, 'data-consent="granted"') !== 1 || count(html, 'data-consent="denied"') !== 1
    || !html.includes("cookie-consent") || !html.includes("ga-disable-" + EXPECTED_MEASUREMENT_ID)) {
    failures.push(relativePath + ": missing consent controls or unexpected direct tracking");
  }
  if (unexpectedIds.length > 0) {
    failures.push(`${relativePath}: unexpected measurement ID(s): ${[...new Set(unexpectedIds)].join(", ")}`);
  }
}

if (failures.length > 0) {
  throw new Error(`GA4 build verification failed:\n${failures.join("\n")}`);
}

console.log(
  `GA4 build verification passed for ${htmlFiles.length} generated pages (${EXPECTED_MEASUREMENT_ID}).`,
);
