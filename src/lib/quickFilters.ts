// "Öppet nu" for the homepage quick filters. All rules about hours, holidays
// and temporary closures live in schedule.ts; this file only asks it, so the
// filter can never disagree with the status printed on the card.
import { scheduleStatus, type Hours, type Schedule } from "./schedule.ts";

export type Contact = { channel: string; value?: string | null; url?: string | null; openingHours?: Hours[]; schedule?: Schedule };
type LiveContact = { entries: Hours[]; schedule?: Schedule };

/** Channels where a person answers. Mail and web forms are never "open". */
const LIVE_CHANNELS = ["phone", "chat", "sms"];

/** What a card carries for the filter: every live contact, not just the headline one. */
export function liveContacts(contacts: Contact[]): string {
  const live = contacts
    .filter((c) => LIVE_CHANNELS.includes(c.channel))
    .map((c) => ({ entries: c.openingHours ?? [], schedule: c.schedule }));
  // Notes and sources are shown elsewhere and would only make the page heavier.
  return JSON.stringify(live, (key, value) => (key === "note" || key === "evidence" ? undefined : value));
}

export function parseContacts(raw: string | undefined): LiveContact[] {
  try {
    const value = JSON.parse(raw ?? "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

/** Only a confirmed "open" counts. Closed, uncertain and unknown do not. */
export const isAnyOpen = (contacts: LiveContact[], now: Date): boolean =>
  contacts.some((c) => scheduleStatus(c.entries, c.schedule, now).tone === "open");
