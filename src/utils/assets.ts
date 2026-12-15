export function withBase(relativePath: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const cleanPath = relativePath.replace(/^\/+/, '');
  return `${normalizedBase}${cleanPath}`;
}

export function normalizeBaseAssetUrl(url: string): string {
  if (!url || url.startsWith('data:') || url.startsWith('blob:') || /^https?:\/\//i.test(url)) {
    return url;
  }
  if (url.startsWith('/assets/') || url.startsWith('/audio/')) {
    return withBase(url);
  }
  return url;
}
