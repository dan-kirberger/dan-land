/** Browser-safe URL for artwork (proxied via Tautulli's pms_image_proxy). */
export function tautulliImageUrl(thumb: string, width = 240): string {
  return `/api/tautulli/image?img=${encodeURIComponent(thumb)}&w=${width}`;
}
