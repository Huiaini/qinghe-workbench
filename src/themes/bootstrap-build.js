import postcss from 'postcss';
import { readFile } from 'node:fs/promises';

// Keep Bootstrap's reboot, modal, navigation and animation rules out of the classroom.
const components =
  /^(?:\.btn(?:-primary|-danger|-light|-sm)?|\.form-control|\.form-select|\.card(?:-title)?|\.badge|\.table(?:-hover)?)(?=$|[:> ])/;

export async function bootstrapCSS(shared) {
  const utilities = new Set(
    postcss
      .parse(shared)
      .nodes.filter((n) => n.type === 'rule')
      .map((n) => n.selector),
  );
  const css = await readFile('node_modules/bootstrap/dist/css/bootstrap.min.css', 'utf8');
  const source = postcss.parse(css);
  const output = postcss.root();
  output.append(source.nodes.find((n) => n.type === 'comment').clone());
  for (const rule of source.nodes) {
    if (rule.type !== 'rule') continue;
    const selectors = rule.selectors.filter((s) => s === ':root' || components.test(s) || utilities.has(s));
    if (!selectors.length) continue;
    const selected = rule.clone({ selector: selectors.join(',') });
    // Feature styles can still refine layout for narrow windows and full-screen mode.
    if (selectors.every((s) => utilities.has(s)))
      selected.walkDecls((d) => {
        d.important = false;
      });
    output.append(selected);
  }
  return output.toString();
}
