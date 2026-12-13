import { S, reindex } from './session.js';
// 始终读取当前会话，恢复备份后不会再修改旧数组。由调用方在一次业务操作结束后统一保存。
function collection(key) {
  return {
    add(item) {
      S[key].push(item);
      reindex();
    },
    prepend(item) {
      S[key].unshift(item);
      reindex();
    },
    removeWhere(matches) {
      S[key] = S[key].filter((item) => !matches(item));
      reindex();
    },
  };
}
export const records = {
  changes: collection('changes'),
  chats: collection('chats'),
  classes: collection('classes'),
  cw: collection('cw'),
  exams: collection('exams'),
  honor: collection('honor'),
  hw: collection('hw'),
  marks: collection('marks'),
  papers: collection('papers'),
  points: collection('points'),
  prep: collection('prep'),
  qb: collection('qb'),
  records: collection('records'),
  todos: collection('todos'),
};
