import { themes } from '../config/distribution.js';
const key = 'workstation-style';
function apply(theme) {
  if (!Object.hasOwn(themes, theme)) return;
  const link = document.getElementById('theme-sheet');
  link.href = './dist/' + theme + '.css';
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(key, theme);
  } catch {
    /* 仅在当前窗口生效 */
  }
}

export function themePicker() {
  const options = Object.entries(themes).map(
    ([key, label]) =>
      '<option value="' +
      key +
      '"' +
      (key === document.documentElement.dataset.theme ? ' selected' : '') +
      '>' +
      label +
      '</option>',
  );
  return (
    '<label class="theme-picker">界面样式<select class="form-select" data-theme-picker>' +
    options.join('') +
    '</select></label>'
  );
}

export function initTheme() {
  let current = 'bootstrap';
  try {
    const saved = localStorage.getItem(key);
    if (Object.hasOwn(themes, saved)) current = saved;
  } catch {
    /* 仍可切换当前页面的样式 */
  }

  apply(current);
  document.addEventListener('change', (event) => {
    if (event.target.matches('[data-theme-picker]')) apply(event.target.value);
  });
}
