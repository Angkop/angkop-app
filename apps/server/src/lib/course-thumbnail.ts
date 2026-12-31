const YOUTUBE_VIDEO_ID = /^[\w-]{11}$/
const YOUTUBE_VIDEO_PATH = /^\/(?:embed|live|shorts)\/([^/]+)/

function youtubeVideoId(url: URL): string | null {
  const host = url.hostname.replace(/^(?:www|m)\./, '')
  if (host === 'youtu.be') return url.pathname.slice(1)
  if (host !== 'youtube.com') return null
  return url.searchParams.get('v') ?? YOUTUBE_VIDEO_PATH.exec(url.pathname)?.[1] ?? null
}

// A YouTube video's thumbnail has a fixed address built from its id, so no request is needed.
// Playlists and channels have none, and anything that isn't a YouTube video gives null.
export function youtubeThumbnail(rawUrl: string): string | null {
  if (!URL.canParse(rawUrl)) return null
  const id = youtubeVideoId(new URL(rawUrl))
  return id && YOUTUBE_VIDEO_ID.test(id) ? `https://i.ytimg.com/vi/${id}/mqdefault.jpg` : null
}

// A catalog's image link, kept only when it is https on the host the web app is allowed to load.
export function catalogThumbnail(rawUrl: string | null, allowedHost: string): string | null {
  if (!rawUrl || !URL.canParse(rawUrl)) return null
  const url = new URL(rawUrl)
  return url.protocol === 'https:' && url.hostname === allowedHost ? url.toString() : null
}
