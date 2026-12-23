// Social-preview metadata (Open Graph + Twitter), built in one place so every
// page gets the same complete, absolute-HTTPS set. Pure and framework-free so it
// can be tested without a build. BaseLayout renders the result server-side.

import { SITE_NAME, SITE_URL } from "./structuredData.ts";

export const DEFAULT_OG_IMAGE = "/og-stodlinjer.png";
export const DEFAULT_OG_IMAGE_ALT =
  "Stödlinjer.se: Hitta rätt stöd i Sverige. Telefon, chatt och öppettider. Vid akut fara: ring 112.";
export const OG_LOCALE = "sv_SE";

export type OgType = "website" | "article";

export interface SocialMetaInput {
  title: string;
  description: string;
  /** Absolute canonical URL of the page. */
  url: string;
  type?: OgType;
  /** Path or absolute URL. Defaults to the site preview image. */
  image?: string;
  imageAlt?: string;
}

export interface MetaTag {
  attr: "property" | "name";
  key: string;
  content: string;
}

/** Resolve to an absolute https URL on the canonical host, or throw. */
export function absoluteHttps(pathOrUrl: string): string {
  const u = new URL(pathOrUrl, SITE_URL);
  if (u.protocol !== "https:") {
    throw new Error(`Social metadata needs an https URL, got ${u.href}`);
  }
  return u.href;
}

export function buildSocialMeta(input: SocialMetaInput): MetaTag[] {
  const image = absoluteHttps(input.image ?? DEFAULT_OG_IMAGE);
  const alt = input.imageAlt ?? DEFAULT_OG_IMAGE_ALT;
  const url = absoluteHttps(input.url);
  const og = (key: string, content: string): MetaTag => ({ attr: "property", key, content });
  const tw = (key: string, content: string): MetaTag => ({ attr: "name", key, content });
  return [
    og("og:type", input.type ?? "website"),
    og("og:site_name", SITE_NAME),
    og("og:locale", OG_LOCALE),
    og("og:url", url),
    og("og:title", input.title),
    og("og:description", input.description),
    og("og:image", image),
    og("og:image:alt", alt),
    tw("twitter:card", "summary_large_image"),
    tw("twitter:title", input.title),
    tw("twitter:description", input.description),
    tw("twitter:image", image),
    tw("twitter:image:alt", alt),
  ];
}
