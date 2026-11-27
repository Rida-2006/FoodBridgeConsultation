export const TZ = "America/Toronto";
export const fmtSlot = (iso: string) =>
  new Date(iso).toLocaleString("en-CA", { timeZone: TZ, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/** Toronto offset (minutes behind UTC) for a given UTC instant. */
function tzOffset(d: Date) {
  const s = d.toLocaleString("en-US", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
  const [md, hm] = s.split(", ");
  const [m, day, y] = md!.split("/").map(Number);
  const [h, mi] = hm!.split(":").map(Number);
  return (Date.UTC(y!, m! - 1, day!, h!, mi!) - d.getTime()) / 60000;
}
/** UTC instant for a Toronto wall-clock date (YYYY-MM-DD) and hour. */
export function torontoInstant(ymd: string, hour: number) {
  const [y, m, d] = ymd.split("-").map(Number);
  const guess = new Date(Date.UTC(y!, m! - 1, d!, hour));
  return new Date(guess.getTime() - tzOffset(guess) * 60000);
}
/** Next N weekdays (Toronto) as YYYY-MM-DD. */
export function nextWeekdays(n: number, from = new Date()) {
  const out: string[] = [];
  const d = new Date(from);
  while (out.length < n) {
    const ymd = d.toLocaleDateString("en-CA", { timeZone: TZ });
    const wd = new Date(ymd + "T12:00:00Z").getUTCDay();
    if (wd >= 1 && wd <= 5 && !out.includes(ymd)) out.push(ymd);
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}
export const CONSULT_HOURS = [9, 10, 11, 12, 13, 14, 15, 16];
