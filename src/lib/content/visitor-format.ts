export function formatPublishedDate(value: string, locale = 'en-US') {
  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: 'short',
    timeZone: 'UTC',
    year: 'numeric',
  })
    .format(new Date(value))
    .toUpperCase();
}

export function formatTripDates(
  start: string | null,
  end: string | null,
  locale = 'en-US',
) {
  if (!start || !end) return null;

  const formatter = new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
    year: 'numeric',
  });
  const startLabel = formatter.format(new Date(`${start}T00:00:00Z`));

  if (start === end) return startLabel;

  return `${startLabel} — ${formatter.format(new Date(`${end}T00:00:00Z`))}`;
}

export function countryName(countryCode: string, locale = 'en') {
  return (
    new Intl.DisplayNames([locale], { type: 'region' }).of(countryCode) ??
    countryCode
  );
}
