import { apron } from './apron';
import { inOrbit, type Site } from './catalog';
import { buildSurface } from './habitat';
import { buildPort } from './ports';

export function buildSite(site: Site) {
  const model = inOrbit(site) ? buildPort(site) : buildSurface(site);
  model.root.add(apron(site, true));
  model.root.name = site.name;
  return model;
}
