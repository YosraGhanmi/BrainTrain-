// YouTube links a course may use instead of an uploaded video. Only these
// hosts are accepted, and the id must have YouTube's 11-character shape, so
// whatever reaches the page can only ever embed a YouTube video.
const HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be']);
const ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;

// { id, short } for a watch, youtu.be, Shorts or embed link; null otherwise.
// Shorts are vertical, every other link is horizontal.
export function parseYouTubeUrl(url: string): { id: string; short: boolean } | null {
  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return null;
  }
  if ((parsed.protocol !== 'https:' && parsed.protocol !== 'http:') || !HOSTS.has(parsed.hostname)) return null;

  const [first, second] = parsed.pathname.split('/').filter(Boolean);
  let id: string | null | undefined;
  let short = false;
  if (parsed.hostname === 'youtu.be') id = first;
  else if (first === 'watch') id = parsed.searchParams.get('v');
  else if (first === 'shorts') {
    id = second;
    short = true;
  } else if (first === 'embed') id = second;

  return id && ID_PATTERN.test(id) ? { id, short } : null;
}

// The player, from the no-cookie domain: no tracking cookies until playback
export function youTubeEmbedUrl(id: string): string {
  return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`;
}

export function youTubeThumbnailUrl(id: string): string {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}
