import pkg from '../../package.json' with { type: 'json' };
const VERSION = pkg.version;
/* =========================================================
   CORE · 工具函数、存储、数据模型（多班级）、示例数据、查询与统计
   ========================================================= */
var STORE_KEY = 'bzr-workbench-v2';
/* 旧版本的数据：v1.1 班主任工作台（单个班）、任课教师工作台。第一次打开 v2.0 时自动接过来，旧数据原样保留 */
var LEGACY_KEYS = ['bzr-workbench-v1', 'rk-workbench-v1'];

export { STORE_KEY, LEGACY_KEYS, VERSION };

export const onlineDemo = globalThis.document?.documentElement?.dataset?.storage === 'demo';
