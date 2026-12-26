/** Only local ship routes can be a return destination. Keep the fleet
 * unit independent of the article being read or compared. */
export function bridgeLink(value?: string) {
  const [route, query] = (value ?? '').split('?');
  if (route !== '/admiral' && route !== '/ship' && route !== '/vessel' && route !== '/uncharted') return;
  const from = new URLSearchParams(query);
  const to = new URLSearchParams();
  const follow = from.get('follow');
  if (follow && /^(fleet\/)?[a-z0-9-]{1,60}$/.test(follow)) to.set('follow', follow);
  const zoom = from.get('zoom');
  if (zoom && /^\d{1,2}(\.\d{1,5})?$/.test(zoom)) to.set('zoom', zoom);
  if (from.get('board') === 'operations') to.set('board', 'operations');
  return route + (to.size ? '?' + to : '');
}

export function withBridge(page: string, value: string) {
  const link = bridgeLink(value);
  return link ? page + (page.includes('?') ? '&' : '?') + 'bridge=' + encodeURIComponent(link) : page;
}
