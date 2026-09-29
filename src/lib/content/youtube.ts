const youtubeIdPattern = /^[A-Za-z0-9_-]{11}$/;

export type YouTubeReference = {
  externalId: string;
  startSeconds: number;
};

function parseTimestamp(value: string | null) {
  if (!value) {
    return 0;
  }

  if (/^\d+$/.test(value)) {
    return Number(value);
  }

  const match = value.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i);

  if (!match || !match.slice(1).some(Boolean)) {
    return 0;
  }

  return (
    Number(match[1] ?? 0) * 3600 +
    Number(match[2] ?? 0) * 60 +
    Number(match[3] ?? 0)
  );
}

export function parseYouTubeReference(value: string): YouTubeReference | null {
  const trimmed = value.trim();

  if (youtubeIdPattern.test(trimmed)) {
    return { externalId: trimmed, startSeconds: 0 };
  }

  let url: URL;

  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }

  const hostname = url.hostname.toLowerCase().replace(/^www\./, '');
  let externalId: string | null = null;

  if (hostname === 'youtu.be') {
    externalId = url.pathname.split('/').filter(Boolean)[0] ?? null;
  } else if (
    hostname === 'youtube.com' ||
    hostname === 'm.youtube.com' ||
    hostname === 'youtube-nocookie.com'
  ) {
    if (url.pathname === '/watch') {
      externalId = url.searchParams.get('v');
    } else {
      const [route, id] = url.pathname.split('/').filter(Boolean);

      if (['embed', 'shorts', 'live'].includes(route)) {
        externalId = id ?? null;
      }
    }
  }

  if (!externalId || !youtubeIdPattern.test(externalId)) {
    return null;
  }

  return {
    externalId,
    startSeconds: parseTimestamp(
      url.searchParams.get('t') ?? url.searchParams.get('start'),
    ),
  };
}

export function youtubeEmbedUrl(reference: YouTubeReference) {
  const query = reference.startSeconds
    ? `?start=${reference.startSeconds}`
    : '';

  return `https://www.youtube-nocookie.com/embed/${reference.externalId}${query}`;
}
