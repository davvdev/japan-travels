// Reuse language rules, never formatted visitor data. Constructing Intl
// objects for every row/search keystroke adds avoidable work to long journals.
const publishedDates = new Map<string, Intl.DateTimeFormat>();
const tripDates = new Map<string, Intl.DateTimeFormat>();
const countries = new Map<string, Intl.DisplayNames>();

function formatterFor<T>(
  cache: Map<string, T>,
  locale: string,
  create: () => T,
): T {
  const cached = cache.get(locale);
  if (cached) return cached;
  const formatter = create();
  // Keep the cache bounded even if another caller supplies arbitrary locales.
  if (cache.size >= 8) cache.delete(cache.keys().next().value!);
  cache.set(locale, formatter);
  return formatter;
}

export function formatPublishedDate(value: string, locale = 'en-US') {
  return formatterFor(
    publishedDates,
    locale,
    () =>
      new Intl.DateTimeFormat(locale, {
        day: '2-digit',
        month: 'short',
        timeZone: 'UTC',
        year: 'numeric',
      }),
  )
    .format(new Date(value))
    .toUpperCase();
}

export function formatTripDates(
  start: string | null,
  end: string | null,
  locale = 'en-US',
) {
  if (!start || !end) return null;

  const formatter = formatterFor(
    tripDates,
    locale,
    () =>
      new Intl.DateTimeFormat(locale, {
        day: 'numeric',
        month: 'long',
        timeZone: 'UTC',
        year: 'numeric',
      }),
  );
  const startLabel = formatter.format(new Date(`${start}T00:00:00Z`));

  if (start === end) return startLabel;

  return `${startLabel} — ${formatter.format(new Date(`${end}T00:00:00Z`))}`;
}

export function countryName(countryCode: string, locale = 'en') {
  return (
    formatterFor(
      countries,
      locale,
      () => new Intl.DisplayNames([locale], { type: 'region' }),
    ).of(countryCode) ?? countryCode
  );
}
