export const teachers = { F: { name: '李老师', label: '女老师' }, M: { name: '王老师', label: '男老师' } };
export const stages = ['小学', '初中', '高中'];
const gender: keyof typeof teachers = 'F';
export const defaults = {
  gender: gender as keyof typeof teachers,
  name: teachers[gender].name,
  mode: 'demo',
  subject: '数学',
  stage: '初中',
  per: 2,
  classes: '',
  homeroom: true,
};
export const display = {
  avatarSize: 28,
  maxTags: 3,
  lowSubmission: 0.8,
  birthdayWindow: 7,
  homeworkPreview: 4,
  taskLength: 160,
};
