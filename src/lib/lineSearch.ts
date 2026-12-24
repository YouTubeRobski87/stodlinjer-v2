// Free-text search over the support-line cards on the homepage.
//
// People rarely type the words the catalogue uses. SYNONYMS maps everyday words
// to topics that already exist on a record (helpsWith), so a synonym can only
// surface a line that says it helps with that topic. It never adds a line, and
// a subject nobody covers still gives no hits.

import { foldSwedish, matchesToken, tokenize } from "./searchText.ts";

/** Words are folded (å/ä → a, ö → o) and match as whole words. */
export const SYNONYMS: { words: string[]; topics: string[] }[] = [
  {
    words: ["misshandel", "misshandlad", "misshandlas", "misshandlar", "slagen", "slar", "slog", "sparkar", "sparkad"],
    topics: ["vald-i-nara-relation", "hot-och-vald", "vald-och-krankningar", "krankningar", "utsatt-for-brott"],
  },
  { words: ["hotad", "hotar", "hotas", "stalkad", "stalkas", "forfoljd", "forfoljer"], topics: ["hot-och-vald", "hot", "kontroll-och-hot", "utsatt-for-brott"] },
  { words: ["valdtagen", "ofredad", "sexovergrepp", "antastad", "tafsad"], topics: ["valdtakt", "sexuella-overgrepp", "sexuellt-vald", "sexuella-trauman"] },
  { words: ["hedersfortryck", "hedersvald", "tvangsgift", "bortgift", "tvangsaktenskap"], topics: ["heder", "kontroll-och-hot"] },
  { words: ["ranad", "ran", "inbrott", "lurad", "bedragen", "bedrageri", "stold"], topics: ["utsatt-for-brott", "brottsutsatthet"] },
  { words: ["mobbad", "mobbas", "mobbar", "mobbning", "mobbing", "utfryst"], topics: ["vald-och-krankningar", "skola"] },
  { words: ["rasism", "rasistisk", "diskriminerad", "sexism"], topics: ["diskriminering"] },
  {
    words: ["deprimerad", "depression", "deprimerat", "deppig", "nedstamd", "ledsen", "nere"],
    topics: ["nedstamdhet", "psykiskt-daligt-maende", "psykiskt-maende", "psykisk-ohalsa", "tunga-tankar"],
  },
  {
    words: ["sjalvmord", "sjalvmordsbenagen", "sjalvmordstankar", "suicid", "suicidal", "do", "livet"],
    topics: ["sjalvmordstankar", "akut-psykisk-kris", "suicidtankar", "hopploshet", "tunga-tankar", "sorg-efter-suicid"],
  },
  { words: ["panikattack", "panikattacker", "panik", "angestattack"], topics: ["panikangest", "angest"] },
  { words: ["skar", "skara", "sjalvskada", "sjalvskadar", "sjalvskador"], topics: ["sjalvskadebeteende"] },
  { words: ["anorexi", "anorexia", "bulimi", "bulimia", "hetsater", "hetsatning", "ortorexi", "svalter"], topics: ["atstorningar"] },
  {
    words: ["alkoholist", "alkoholism", "alkis", "dricker", "dricka", "supa", "super", "full", "nykter"],
    topics: ["alkoholberoende", "alkoholism", "alkoholvanor", "riskbruk", "nykterhet", "anhorig-till-alkoholist"],
  },
  {
    words: ["knark", "knarkar", "narkotika", "cannabis", "hasch", "gras", "kokain", "amfetamin", "heroin", "tramadol", "drogmissbruk"],
    topics: ["droganvandning", "drogberoende", "drogfrihet", "beroendeframkallande-lakemedel"],
  },
  {
    words: ["spelmissbruk", "spelmissbrukare", "casino", "kasino", "betting", "bettar", "natcasino", "gambling", "spelar"],
    topics: ["spelberoende", "spelproblem", "oro-for-nagon-annans-spelande"],
  },
  { words: ["orolig", "oroad"], topics: ["oro-for-nagon-annan", "oro-for-barn", "oro-for-narstaende", "oro"] },
  { words: ["ensam", "ensamt", "ensamma", "isolerad"], topics: ["ensamhet"] },
  { words: ["dodsfall", "sorjer", "sorja", "begravning", "ankling"], topics: ["sorg", "forlust-av-narstaende", "familj-i-sorg", "efterlevandestod"] },
  { words: ["skilsmassa", "skilja", "skild", "uppbrott"], topics: ["separation"] },
  {
    words: ["homosexuell", "bisexuell", "lesbisk", "gay", "bog", "queer", "hbtq", "hbtqi"],
    topics: ["hbtqia-fragor", "hbtqia-stod", "stod-for-hbtqi-personer", "komma-ut"],
  },
  { words: ["overdos", "overdoserat", "forgiftad", "gift"], topics: ["forgiftning", "misstankt-forgiftning", "giftinformation", "ambulans"] },
  { words: ["pedofil", "pedofili"], topics: ["oonskad-sexualitet", "oro-for-att-skada-andra"] },
];

// Everyday verbs that say nothing about the subject.
const FILLER = new Set(["vill", "blir", "blev", "ska", "mig", "ha", "nar", "behover"]);

const TOPICS_BY_WORD = new Map<string, string[]>();
for (const { words, topics } of SYNONYMS) {
  for (const w of words) TOPICS_BY_WORD.set(w, [...(TOPICS_BY_WORD.get(w) ?? []), ...topics]);
}

function withinEdits(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = row;
  }
  return prev[b.length] <= max;
}

interface Doc {
  folded: string;
  /** Whole whitespace-separated words, so a topic slug stays in one piece. */
  words: Set<string>;
  tokens: string[];
}
const docs = new Map<string, Doc>();
function docOf(text: string): Doc {
  let doc = docs.get(text);
  if (!doc) {
    const folded = foldSwedish(text);
    doc = { folded, words: new Set(folded.split(/\s+/)), tokens: folded.split(/[^a-z0-9]+/).filter(Boolean) };
    docs.set(text, doc);
  }
  return doc;
}

function hitsFor(all: Doc[], token: string): boolean[] {
  const topics = TOPICS_BY_WORD.get(token) ?? [];
  return all.map((d) => matchesToken(d.tokens, token) || topics.some((t) => d.words.has(t)));
}

/** Closest known word for a probable typo. Only long words, where it is safe. */
function correct(all: Doc[], token: string): string | null {
  if (token.length < 6) return null;
  const known = new Set([...TOPICS_BY_WORD.keys(), ...all.flatMap((d) => d.tokens)]);
  for (let edits = 1; edits <= (token.length >= 9 ? 2 : 1); edits++) {
    for (const word of known) {
      if (word.length >= 6 && word[0] === token[0] && withinEdits(token, word, edits)) return word;
    }
  }
  return null;
}

/** One boolean per text: does it match the query? An empty query matches all. */
export function searchLines(texts: string[], query: string): boolean[] {
  const all = texts.map(docOf);
  const phrase = foldSwedish(query).trim();
  if (phrase === "") return texts.map(() => true);

  // What the reader typed, anywhere in the text. This was the whole search before.
  const literal = all.map((d) => d.folded.includes(phrase));

  const perToken: boolean[][] = [];
  for (const token of tokenize(query)) {
    if (FILLER.has(token)) continue;
    let hits = hitsFor(all, token);
    if (!hits.some(Boolean)) {
      const word = correct(all, token);
      if (word) hits = hitsFor(all, word);
    }
    // A word nobody mentions ("pojkvän", "blir") must not empty the result.
    if (hits.some(Boolean)) perToken.push(hits);
  }
  if (perToken.length === 0) return literal;

  const every = all.map((_, i) => literal[i] || perToken.every((h) => h[i]));
  return every.some(Boolean) ? every : all.map((_, i) => perToken.some((h) => h[i]));
}
