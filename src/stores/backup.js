import { prepareResources } from '../services/resources.js';
import { backupMediaLimit } from '../config/distribution.js';
import { IMG } from '../services/images.js';
import { ASSET } from '../services/assets.js';
import { looksV11 } from '../stores/legacy.js';
import { S, replaceState, save } from './session.js';
import { migrate } from './schema.js';
export async function createBackup() {
  await prepareResources('backup');
  S.settings.lastBackup = Date.now();
  await save(true);
  const data = structuredClone(S);
  const images = IMG.pack();
  if (Object.keys(images).length) data.qimg = images;
  // 课件包超过 60 MiB 时跳过视频，界面会提示单独导出。
  const { assets, skipped } = await ASSET.pack(
    Object.keys(ASSET.used()).filter((id) => !ASSET.meta[id]?.fixed),
    backupMediaLimit,
  );
  if (Object.keys(assets).length) data.cwa = assets;
  return { data, skipped };
}
export function inspectBackup(raw) {
  const data = JSON.parse(raw);
  const v11 = data && looksV11(data);
  if (!data?.settings || (!v11 && !Array.isArray(data.classes))) throw Error('备份格式有误');
  const groups = v11 ? [data] : data.classes;
  return {
    data,
    v11,
    classes: groups.length,
    students: groups.reduce((n, c) => n + (c.students || []).length, 0),
  };
}
export async function restoreBackup({ qimg, cwa, ...data }) {
  await prepareResources('backup');
  const state = migrate(data);
  delete state.from;
  state.settings.onboarded = true;
  replaceState(state);
  for (const [k, v] of Object.entries(qimg || {})) IMG.put(k, v);
  ASSET.unpack(cwa);
  return save(true);
}
