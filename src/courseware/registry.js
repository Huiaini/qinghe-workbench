import { CW_PARTS } from './runtime.js';
import './general.js';
import './math.js';
import { features } from '../config/distribution.js';

// The sample workspace uses geometry presets even without opening the editor.
export const CW = {};
for (const part of CW_PARTS) part(CW);
export const CW_GAMES = Object.create(null);
export const CW_MEDIA = Object.create(null);
const pending = new Map();
const ready = new Set();
const pageFiles = new Map(
  Object.values(features).flatMap(({ file, pages }) => pages.map((page) => [page, file])),
);

// Classic scripts also work under file://. No fetch, eval or global loader required.
export function prepareFeature(page, registerMedia) {
  const file = pageFiles.get(page);
  if (!file || ready.has(file)) return null;
  if (pending.has(file)) return pending.get(file);
  const script = document.createElement('script');
  script.src = './dist/' + file;
  const task = new Promise((resolve, reject) => {
    script.onerror = () => reject(new Error(file));
    script.onload = () => {
      try {
        const { parts, media, games } = script.feature;
        for (const part of parts) part(CW);
        CW_PARTS.push(...parts);
        Object.assign(CW_GAMES, games);
        Object.assign(CW_MEDIA, media);
        registerMedia(media);
        document.getElementById('cw-css')?.remove();
        CW.injectCSS();
        ready.add(file);
        resolve();
      } catch (error) {
        reject(error);
      }
    };
    document.head.appendChild(script);
  }).finally(() => {
    pending.delete(file);
    script.remove();
  });
  pending.set(file, task);
  return task;
}
