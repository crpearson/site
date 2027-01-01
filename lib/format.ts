import type { ValueFormat } from "@/lib/types";

/** Milliohms with a third decimal when it is not zero, so 2.875 stays 2.875 and 0.65 stays 0.65. */
export function formatIr(n: number): string {
  const thousandths = n.toFixed(3);
  if (thousandths.endsWith("00")) return n.toFixed(1);
  if (thousandths.endsWith("0")) return n.toFixed(2);
  return thousandths;
}

export function formatValue(kind: ValueFormat, n: number): string {
  if (kind === "volt") return n.toFixed(3);
  if (kind === "ir") return formatIr(n);
  return Math.round(n).toString();
}

export function formatAxis(kind: ValueFormat, n: number): string {
  if (kind === "volt") return n.toFixed(2);
  if (kind === "ir") return n.toFixed(2);
  return Math.round(n).toString();
}

export function usd(n: number): string {
  return `$${n.toFixed(2)}`;
}

/** Volts with trailing zeros trimmed, keeping at least two decimals. */
export function volts(n: number): string {
  const fixed = n.toFixed(3);
  return fixed.endsWith("0") ? n.toFixed(2) : fixed;
}

/** Internal night id from the log catalog, such as S263. Not a calendar date. */
export function isSessionId(id: string): boolean {
  return /^S\d+$/.test(id.trim());
}

/**
 * One night, for a label. A session id is not a date. None of these ids carry
 * a calendar date in the record, so the public label is "undated".
 */
export function publicSession(id: string): string {
  if (isSessionId(id)) return "undated";
  return id;
}

/**
 * A span that was stored with a session id as its start. Drop that start.
 * "until {end}" when the end is a real date. "since earliest records" when
 * there is no end date. Never invent a date.
 */
export function occupancyLabel(start: string, end: string | null): string {
  const startDate = isSessionId(start) ? null : start;
  const endIsId = end != null && isSessionId(end);
  const endDate = end == null || endIsId ? null : end;
  if (!startDate) {
    if (endDate) return `until ${endDate}`;
    return "since earliest records";
  }
  if (endIsId) return `${startDate} → undated`;
  return `${startDate} → ${endDate ?? "present"}`;
}

/**
 * A session id used as a date. Prefer another field on the same row when that
 * field is a calendar date. Otherwise "undated".
 */
export function shownWhen(primary: string, alternate?: string): string {
  if (!isSessionId(primary)) return primary;
  if (alternate && !isSessionId(alternate)) return alternate;
  return "undated";
}

/**
 * Plain-language pass for recorded notes that readers see on pack pages.
 * Only wording changes: abbreviations are spelled out, units are written the
 * way the rest of the site writes them, and arrows between numbers become "to".
 * Numbers, dates and pack labels are left as recorded.
 */
const PLAIN_WORDS: [RegExp, string][] = [
  [/\[130-line charge-per-cell mAh; was mislabelled mOhm\]/g, "(from the old charge-taken reading in mAh, which had been mislabeled as mΩ)"],
  [/\bday-0 = storage_end of short\b/g, "day 0 is the end of a short"],
  [/\bstorage_end\b/g, "storage end"],
  [/\bcharge_mode individual\b/g, "charged on its own"],
  [/\bcharge_mode\b/g, "charge mode"],
  [/\bS_R\b/g, "whole-pack IR"],
  [/\bmOhm\b/g, "mΩ"],
  [/\bCell([1-6])\b/g, "Cell $1"],
  [/\blowest cell Cell\b/g, "lowest cell, Cell"],
  [/\bimb\b/g, "imbalance"],
  [/\bSD\b/g, "self-discharge"],
  [/\bFP\b/g, "fingerprint"],
  [/\bEYE\b/g, "watch"],
  [/\bspr\b/g, "spread"],
  [/\bvs\b/g, "vs."],
  [/\bvs\.\./g, "vs."],
  [/(\d)\s*(?:→|->)\s*(\d)/g, "$1 to $2"],
  [/([A-Za-z])->([A-Za-z])/g, "$1, then $2"],
  [/\s(?:→|->)\s/g, ", then "],
  [/(\d+(?:\.\d+)?\s*(?:mV|V)) or more more than\b/g, "at least $1 more than"],
  [/\btravelling\b/g, "traveling"],
  [/\bbehaviour\b/g, "behavior"],
  [/\bageing\b/g, "aging"],
  [/\bjudgement\b/g, "judgment"],
  [/\bfloor EYE floor\b/g, "floor watch: floor"],
  [/\bEYE\b/g, "watch"],
  [/\bvs\. eve\b/g, "vs. the evening"],
  [/self-discharge≥(\d+)/g, "self-discharge (threshold $1)"],
  [/\bbake-off\b/g, "brand comparison"],
];

export function plainNote(text: string): string {
  let out = text;
  for (const [pattern, replacement] of PLAIN_WORDS) out = out.replace(pattern, replacement);
  return out;
}

/**
 * Prose stays verbatim except an internal session id is not shown.
 * Session ids are S plus exactly three digits (S071 through S413), so a model
 * number such as the Chargery S1500 is left alone.
 */
export function publicProse(text: string): string {
  const withoutLists = text.replace(/\(\s*S\d{3}(?:\s*\/\s*S\d{3})+\s*\)/g, "");
  const replaced = withoutLists.replace(/\bS\d{3}\b/g, "an undated night");
  return plainNote(replaced.replace(/[ \t]{2,}/g, " ").replace(/\s+([,.;:])/g, "$1").trim());
}

export function shortSession(id: string): string {
  if (isSessionId(id)) return publicSession(id);
  if (id === "2026-09-26-eve") return "09-26e";
  if (id.endsWith("-restday0")) return `${id.slice(5, 10)}r`;
  if (id.endsWith("-charge")) return `${id.slice(5, 10)}c`;
  if (id.startsWith("2026-")) return id.slice(5);
  return id;
}
