import { getRequestHeader } from "@tanstack/start-server-core";

const hits = new Map<string, number[]>();

// Small in-memory limit against password guessing and email flooding.
export function limitAttempts(key: string, max: number, minutes: number) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((time) => time > now - minutes * 60_000);
  if (recent.length >= max) {
    throw new Error("Too many attempts. Please wait a while and try again.");
  }
  hits.set(key, [...recent, now]);
  if (hits.size > 5000) {
    for (const [name, times] of hits) {
      if ((times.at(-1) ?? 0) < now - 3_600_000) hits.delete(name);
    }
  }
}

// The last address is the one our own web server added, so visitors cannot fake it.
export function visitorAddress() {
  const forwarded = getRequestHeader("x-forwarded-for") ?? "";
  return forwarded.split(",").at(-1)?.trim() || "unknown";
}
