import type { ICON } from '../../components/icons.js';
type IconName = keyof typeof ICON;
const item = (page: string, icon: IconName, label: string) => ({ page, icon, label });
export type LinkItem = ReturnType<typeof item>;
type Group = { key: string; icon: IconName; label: string; children: LinkItem[] };
export const menu: (Group | LinkItem)[] = [
  item('daily', 'cal', '今日安排'),
  item('class', 'room', '课堂'),
  item('students', 'users', '学生名单'),
  item('homework', 'clip', '作业登记'),
  item('honor', 'medal', '班级大屏'),
  {
    key: 'p',
    icon: 'lesson',
    label: '教学计划',
    children: [
      item('timetable', 'cal', '课表'),
      item('progress', 'flag', '教学进度'),
      item('prep', 'prep', '教案设计'),
      item('cw', 'cw', '互动课件'),
    ],
  },
  {
    key: 's',
    icon: 'score',
    label: '学习反馈',
    children: [
      item('scores', 'edit', '成绩录入'),
      item('analysis', 'chart', '成绩分析'),
      item('qwrong', 'wrong', '错题集'),
    ],
  },
  {
    key: 'q',
    icon: 'book',
    label: '出题与批改',
    children: [
      item('qbank', 'layers', '题库'),
      item('qpaper', 'doc', '组题'),
      item('qmark', 'camera', '批改'),
    ],
  },
  item('kb', 'kb', '知识库'),
  item('ai', 'spark', 'AI 助手'),
];
export const settings = item('settings', 'gear', '设置');
export const routes = [
  ...menu.flatMap((entry) => ('children' in entry ? entry.children : [entry])),
  settings,
];
