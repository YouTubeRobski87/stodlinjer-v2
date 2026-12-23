import { defineCollection, reference, z } from "astro:content";
import { glob, file } from "astro/loaders";

// ─────────────────────────────────────────────────────────────
// Shared primitives
// ─────────────────────────────────────────────────────────────

// The 13 category colour names actually used in the data. The token
// layer (tokens.css) maps each of these to an HSL value; the schema
// only guarantees the name is one the design system knows about.
const categoryColor = z.enum([
  "red",
  "green",
  "rose",
  "sky",
  "teal",
  "lime",
  "amber",
  "pink",
  "blue",
  "violet",
  "cyan",
  "indigo",
  "orange",
]);

const weekday = z.enum(["mon", "tue", "wed", "thu", "fri", "sat", "sun"]);

const openingHours = z.object({
  days: z.array(weekday).nonempty(),
  open: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  close: z.string().regex(/^(?:(?:[01]\d|2[0-3]):[0-5]\d|24:00)$/),
  timezone: z.literal("Europe/Stockholm").default("Europe/Stockholm"),
  note: z.string().optional(),
}).refine(h => h.open !== h.close, "Använd 00:00–24:00 för ett helt dygn");

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(
  value => !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value,
  "Ogiltigt kalenderdatum",
);
const evidence = z.object({ sourceUrl: z.string().url(), verifiedAt: isoDate });
const monthDay = z.string().regex(/^\d{2}-\d{2}$/).refine(
  value => !Number.isNaN(Date.parse(`2000-${value}`)) && new Date(`2000-${value}`).toISOString().slice(5, 10) === value,
  "Ogiltig säsongsgräns",
);
const schedule = z.object({
  evidence: evidence.optional(),
  kind: z.enum(["staffed", "message"]).optional(),
  uncertainty: z.string().optional(),
  yearRound: evidence.optional(),
  holidays: z.object({ hours: z.array(openingHours), evidence }).optional(),
  seasons: z.array(z.object({
    from: monthDay, through: monthDay, hours: z.array(openingHours), evidence, note: z.string(),
  })).optional(),
  exceptions: z.array(z.object({
    from: isoDate, through: isoDate, hours: z.array(openingHours).nullable(), evidence, note: z.string(),
  }).refine(p => p.from <= p.through, "Omvänd datumperiod")).optional(),
  lastAdmission: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/).optional(),
}).superRefine((s, ctx) => {
  const periods = s.exceptions ?? [];
  for (let i = 0; i < periods.length; i++) for (let j = i + 1; j < periods.length; j++) {
    if (periods[i].from <= periods[j].through && periods[j].from <= periods[i].through) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Överlappande datumundantag" });
    }
  }
});

// Who answers a chat. Only a verified value may be published or used for
// filtering: "human", "automated" and "mixed" each need an official source and a
// verification date. "unknown" (also the default when the field is absent) means
// nobody has checked, and nothing downstream may claim human staffing then.
// "No chat" is not a value: it is a record without a chat contact method.
const chatStaffing = z
  .object({
    value: z.enum(["human", "automated", "mixed", "unknown"]),
    sourceUrl: z.string().url().optional(),
    verifiedAt: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
  })
  .refine((s) => s.value === "unknown" || (Boolean(s.sourceUrl) && Boolean(s.verifiedAt)), {
    message: "staffing other than 'unknown' needs sourceUrl and verifiedAt",
  });

const contactMethod = z
  .object({
    id: z.string(),
    channel: z.enum(["phone", "chat", "sms", "email", "web"]),
    label: z.string(),
    value: z.string().optional(), // phone/sms/email have value; web/chat use url
    url: z.string().url().optional(),
    note: z.string().optional(),
    openingHours: z.array(openingHours).default([]),
    schedule: schedule.optional(),
    // Per-channel overrides of accessibility.anonymous / accessibility.free.
    // Absent = the line-level value applies. Set only when the official source
    // says this channel differs (e.g. anonymous by phone, not by email).
    anonymous: z.boolean().optional(),
    free: z.boolean().optional(),
    staffing: chatStaffing.optional(),
  })
  .refine((m) => m.staffing === undefined || m.channel === "chat", {
    message: "staffing is only valid on chat contact methods",
  });

// ─────────────────────────────────────────────────────────────
// Categories — one shared reference file (categories.json)
// A small, stable lookup table; not split per-entry.
// ─────────────────────────────────────────────────────────────

const categories = defineCollection({
  loader: file("src/content/categories.json"),
  schema: z.object({
    id: z.string(),
    label: z.string(),
    description: z.string(),
    icon: z.string(), // Nightingale icon name without the "ni-" prefix.
    color: categoryColor,
    priority: z.number().int(),
    keywords: z.array(z.string()).default([]),
  }),
});

// ─────────────────────────────────────────────────────────────
// Support lines — one file per line in src/content/support-lines/
// Schema mirrors the existing JSON shape exactly.
// ─────────────────────────────────────────────────────────────

const supportLines = defineCollection({
  loader: glob({ pattern: "**/*.json", base: "./src/content/support-lines" }),
  schema: z.object({
    id: z.string(),
    slug: z.string(),
    name: z.string(),
    organization: z.string(),
    type: z.enum([
      "direct_line",
      "support_organization",
      "organization_contact",
      "public_service",
    ]),
    status: z.enum(["active", "paused", "retired"]).default("active"),
    category: reference("categories"),

    shortDescription: z.string(),
    longDescription: z.string(),

    // Free-form, high-cardinality facets — kept as open string arrays,
    // not enums (194 / 71 distinct values in the data).
    helpsWith: z.array(z.string()).default([]),
    targetGroups: z.array(z.string()).default([]),

    contactMethods: z.array(contactMethod).nonempty(),

    accessibility: z.object({
      anonymous: z.boolean(),
      free: z.boolean(),
      languages: z.array(z.string()).default(["svenska"]),
      region: z.string().default("sweden"),
      notes: z.string().optional(),
    }),

    // Drives the unified crisis banner. See CRISIS_BANNER note below.
    urgency: z.object({
      level: z.enum(["emergency", "urgent", "standard"]),
      showEmergencyNotice: z.boolean().default(false),
      emergencyText: z.string().optional(),
    }),

    source: z.object({
      primaryUrl: z.string().url(),
      secondaryUrl: z.string().url().optional(),
      checkedAt: z.string(), // ISO date
      sourceUpdatedAt: z.string().optional(),
      confidence: z.enum(["high", "medium", "low"]),
    }),

    display: z.object({
      featured: z.boolean().default(false),
      priority: z.number().int().default(0),
      primaryLabel: z.string(),
      availabilityLabel: z.string(),
    }),

    metadata: z.object({
      lastVerified: z.string(),
      nextReview: z.string(),
      resourceKind: z.string().optional(),
      supportLine: z.boolean().optional(),
    }),
  }),
});

// ─────────────────────────────────────────────────────────────
// Articles & guides — ONE collection, distinguished by `type`.
// Markdown body + frontmatter mirroring the existing template.
// ─────────────────────────────────────────────────────────────

const articles = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/articles" }),
  schema: z.object({
    // Authored files omit this; they're all articles. Default keeps them valid
    // while still letting a piece opt into "guide".
    type: z.enum(["article", "guide"]).default("article"),
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    updated: z.coerce.date().optional(),
    author: z.string().optional(),
    collection: z.string(), // topic area, e.g. "rattigheter-och-stod"
    tags: z.array(z.string()).default([]),
    readingTime: z.string().optional(),
    references: z.array(z.string()).default([]),

    // Article-to-article links authored in frontmatter ({ title, url }).
    relatedArticles: z
      .array(z.object({ title: z.string(), url: z.string() }))
      .default([]),

    // NEW: lets an article render live support-line cards inline.
    relatedSupportLines: z.array(reference("supportLines")).default([]),

    // NEW: part of the unified crisis-banner trigger (see below).
    crisisBanner: z.boolean().default(false),

    draft: z.boolean().default(false),
  }),
});

export const collections = { categories, supportLines, articles };

// ─────────────────────────────────────────────────────────────
// CRISIS_BANNER — one shared rule, two data sources.
// A piece of content shows the crisis banner when ANY of:
//   • support line:  urgency.level === "emergency" || urgency.showEmergencyNotice
//   • article/guide: crisisBanner === true || tags include an acute tag
// Centralise this in a helper (src/lib/crisis.ts) so the same
// <CrisisBanner /> component fires identically in both places.
// ─────────────────────────────────────────────────────────────
