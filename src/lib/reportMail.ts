// "Rapportera fel uppgift": a plain mailto, no backend and no tracking. The
// line name and slug always come from the verified catalogue (the caller passes
// record fields), never from anything a visitor typed.

export const CONTACT_EMAIL = "support@mittpsyke.se";

/** Shown next to every report link. Mail is not anonymous, so never say it is. */
export const REPORT_NOTICE =
  "Mejlet visar din avsändaradress för mottagaren, så skriv inte känsliga uppgifter om dig själv. Vid akut fara: ring 112.";

export interface ReportedLine {
  name: string;
  slug: string;
}

export function reportMailto(line?: ReportedLine): string {
  const subject = line ? `Fel uppgift: ${line.name}` : "Fel uppgift på Stödlinjer.se";
  const body = [
    line ? `Stödlinje: ${line.name} (/stodlinjer/${line.slug}/)` : "Stödlinje eller sida:",
    "",
    "Vilken uppgift är fel? (telefonnummer, öppettider, länk eller annat)",
    "",
    "Vad är korrekt?",
    "",
    "Länk till källan (gärna):",
    "",
  ].join("\r\n");
  // encodeURIComponent, not URLSearchParams: mail clients read "+" literally.
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
