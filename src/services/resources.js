import { features } from '../config/distribution.js';
import { IMG } from './images.js';
import { ASSET } from './assets.js';
import { prepareFeature } from '../courseware/registry.js';

const loading = new WeakMap();
const mediaPages = new Set(['backup', 'settings', ...Object.values(features).flatMap(({ pages }) => pages)]);
function ensure(resource) {
  if (!loading.has(resource)) {
    loading.set(
      resource,
      resource.load().finally(() => loading.delete(resource)),
    );
  }
  return loading.get(resource);
}

export function prepareResources(page) {
  const jobs = [];
  if (page === 'backup' || page === 'kb' || page.startsWith('q')) {
    if (!IMG.loaded) jobs.push(ensure(IMG));
  }
  const feature = prepareFeature(page, ASSET.fixed);
  if (feature) jobs.push(feature);
  if (mediaPages.has(page)) {
    if (!ASSET.loaded) jobs.push(ensure(ASSET));
  }
  return jobs.length ? Promise.all(jobs) : null;
}
