export function formatPublishedDate(value: string) {
  return new Intl.DateTimeFormat('en-US', {
    day: '2-digit',
    month: 'short',
    timeZone: 'UTC',
    year: 'numeric',
  })
    .format(new Date(value))
    .toUpperCase();
}

export function formatTripDates(start: string | null, end: string | null) {
  if (!start || !end) return null;

  const formatter = new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
    year: 'numeric',
  });
  const startLabel = formatter.format(new Date(`${start}T00:00:00Z`));

  if (start === end) return startLabel;

  return `${startLabel} — ${formatter.format(new Date(`${end}T00:00:00Z`))}`;
}

export function countryName(countryCode: string) {
  return (
    new Intl.DisplayNames(['en'], { type: 'region' }).of(countryCode) ??
    countryCode
  );
}
