export const POLL_TIME_ZONE = 'America/Toronto';

const deadlineFormatters = new Map<string, Intl.DateTimeFormat>();

export function formatPollDeadline(value: string, locale = 'en-US') {
  let formatter = deadlineFormatters.get(locale);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZone: POLL_TIME_ZONE,
      timeZoneName: 'short',
    });
    deadlineFormatters.set(locale, formatter);
  }
  return formatter.format(new Date(value));
}

// A datetime-local field has no timezone. Interpret it as Montreal wall time
// even when the administrator's phone is in Japan. Trying both Eastern offsets
// also rejects the missing hour at the spring daylight-saving transition.
// During the repeated fall hour, select its first (daylight-time) occurrence.
export function montrealDateTimeToUtc(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const wallTime = Date.parse(`${value}:00Z`);
  if (!Number.isFinite(wallTime)) return null;
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: POLL_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  for (const offset of [4, 5]) {
    const date = new Date(wallTime + offset * 60 * 60 * 1000);
    const parts = Object.fromEntries(
      formatter.formatToParts(date).map((part) => [part.type, part.value]),
    );
    if (
      `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}` ===
      value
    ) {
      return date.toISOString();
    }
  }
  return null;
}
